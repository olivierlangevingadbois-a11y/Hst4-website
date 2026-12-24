"""Ce que les pages de période et la page de révision ont en commun :
mise en forme du texte, documents, tableaux et questions interactives.

Types de questions (« q: type ») et format des lignes qui suivent
  choix     énoncé; « + » bonne réponse, « - » mauvaise, « // » rétroaction
  classer   énoncé; « = A = B » catégories; « * élément // numéro de catégorie »
  ordre     énoncé; « 1. élément // date » dans le bon ordre
  trous     {bonne/autre/autre} dans la phrase
  docs      énoncé; « + 1 // raison » document à garder, « - 2 // raison » à écarter
  chaine    énoncé; « 1. maillon // note » dans l'ordre, « 0. intrus // raison »
  carte     énoncé; « lieux: A, B » (carte du Québec); « 1. indice // réponse »
  rediger   énoncé; « ? pastille | mots à repérer »; « = modèle »; « * critère »
« > » donne une explication affichée une fois la question réussie.
"""
import json
import os
import random
import re
import sys
import unicodedata

from gabarit import RACINE, esc

LETTRES = "abcdefgh"
TYPES = {
    "choix": "Choisis la bonne réponse",
    "classer": "Classe chaque élément",
    "ordre": "Clique sur les éléments, du premier au dernier",
    "trous": "Choisis dans les listes",
    "docs": "Choisis tous les bons documents",
    "chaine": "Choisis les bons maillons, dans l’ordre. Attention aux intrus.",
    "carte": "Clique sur la carte",
    "rediger": "Écris ta réponse",
}


def erreur(msg):
    sys.exit("ERREUR : " + msg)


def lire(*chemin):
    with open(os.path.join(RACINE, *chemin), encoding="utf-8") as f:
        return f.read()


BANQUE = json.loads(lire("data", "repertoire_images.json"))
PAR_ID = {}
for _e in BANQUE:
    _m = re.search(r"fileid=(\d+)", _e.get("image_url") or "")
    if _m:
        PAR_ID.setdefault(_m.group(1), _e)


def normaliser(s):
    return "".join(c for c in unicodedata.normalize("NFD", (s or "").lower()) if not unicodedata.combining(c))


def nb_resultats(periode, requete):
    mots = normaliser(requete).split()
    n = 0
    for e in BANQUE:
        if e["period"] != f"Période {periode}":
            continue
        texte = normaliser(" ".join(e.get(k) or "" for k in ("title", "image_source", "excerpt")))
        n += all(m in texte for m in mots)
    return n


def reconnaitre(texte, motifs):
    """Même règle que js/questions.js : la pastille s'allume-t-elle pour ce texte?"""
    t = re.sub(r"\s+", " ", normaliser(texte).replace("’", "'"))
    for motif in motifs.split("/"):
        m = re.match(r"(.+?)(?:\*(\d))?$", motif)
        mot, fois = m.group(1), int(m.group(2) or 1)
        regle = r"\b(1[6-9]|20)\d\d\b" if mot == "annee" else r"\best\b" if mot == "est" else r"\b" + re.escape(mot)
        if len(re.findall(regle, t)) >= fois:
            return True
    return False


def verifier_equilibre(nom, genres):
    """Documents écrits (citations, résumés) et visuels (images, cartes, graphiques, tableaux) :
    on vise la moitié de chaque sorte, et jamais moins du tiers."""
    visuels = sum(g in ("fig", "tab", "graph") for g in genres)
    if not len(genres) <= 3 * visuels <= 2 * len(genres):
        erreur(f"{nom} : {visuels} documents visuels sur {len(genres)}; il en faut entre le tiers et les deux tiers")
    return f"{visuels} documents visuels sur {len(genres)}"


class Redacteur:
    """Transforme le texte de contenu/ en HTML."""

    n = ""  # numéro de la période, s'il y a lieu
    docs_partiels = False  # vrai si une question « docs » peut ne proposer qu'une partie du dossier

    # ---------- texte ----------
    def concept(self, forme, cle):
        """Mot cliquable; les pages de période ajoutent la définition (tools/lexique.py)."""
        return forme

    def ligne(self, s, concepts=True):
        s = esc(s).replace("&#x27;", "’").replace("&quot;", '"')
        s = s.replace("'", "’")
        s = re.sub(r"\[\[(.+?)\|(.+?)\]\]", lambda m: self.concept(m.group(1), m.group(2)) if concepts else m.group(1), s)
        s = re.sub(r"\*\*\*(.+?)\*\*\*", r"<strong><em>\1</em></strong>", s)
        s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
        s = re.sub(r"\*(.+?)\*", r"<em>\1</em>", s)
        s = re.sub(r"\^(.+?)\^", r"<sup>\1</sup>", s)
        s = re.sub(r"~(.+?)~", r"<sub>\1</sub>", s)
        s = re.sub(r"« ", "«\u00a0", s)
        s = re.sub(r" ([»:%$])", "\u00a0\\1", s)
        s = re.sub(r"(\d) (\d{3})\b", "\\1\u00a0\\2", s)
        return s

    def attribut(self, s):
        """Rétroaction HTML rangée dans un attribut."""
        return self.ligne(s, False).replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;").replace(">", "&gt;")

    # ---------- documents ----------
    def figure(self, ident, legende, numero="", description="", note=""):
        """description : ce que montre l'image, pour qui ne la voit pas. note : aide visible, comme une traduction."""
        e = PAR_ID.get(ident) or erreur(f"période {self.n} : image {ident} absente de la banque")
        if self.n and e["period"] != f"Période {self.n}":
            print(f"  note : l'image {ident} vient de {e['period']}")
        credit = re.sub(r"\s+", " ", e.get("image_source") or "").replace(" ,", ",").replace(" .", ".").strip()
        if not credit:
            erreur(f"image {ident} sans source")
        url = esc(e["image_url"].replace("http://", "https://"))
        titre = f'<span class="doc-titre">{self.ligne(legende)}</span>' if numero else self.ligne(legende)
        note = f' <span class="doc-aide">{self.ligne(note)}</span>' if note else ""
        alt = esc(re.sub(r"[*^]", "", description or legende))
        return (f'<figure class="document">\n<img loading="lazy" src="{url}" alt="{alt}" />\n'
                f'<figcaption>{numero}{titre}{note} <span class="source">{esc(credit)}</span></figcaption>\n</figure>')

    def tableau(self, legende, lignes, numero=""):
        rangees = [[c.strip() for c in l.strip().strip("|").split("|")] if l.count("|") > 2 else [] for l in lignes]
        n = len(rangees[0])
        h = [f'<div class="tableau-wrap"><table>\n<caption>{numero}{self.ligne(legende)}</caption>\n<thead><tr>'
             + "".join(f'<th scope="col">{self.ligne(c)}</th>' if c else "<td></td>" for c in rangees[0]) + "</tr></thead>\n<tbody>"]
        entete_ligne = rangees[0][0] in ("", "Idéologie", "Loi")
        for r in rangees[1:]:
            r += [""] * (n - len(r))
            cellules = [f'<th scope="row">{self.ligne(c)}</th>' if k == 0 and entete_ligne else f"<td>{self.ligne(c)}</td>"
                        for k, c in enumerate(r)]
            h.append("<tr>" + "".join(cellules) + "</tr>")
        h.append("</tbody></table></div>")
        return "\n".join(h)

    # ---------- questions ----------
    def question(self, ident, genre, corps, cibles, graine=None, titres=(), longue=False):
        """cibles : passages à relire. titres : titres des documents de l'exercice."""
        if genre not in TYPES:
            erreur(f"{ident} : type de question inconnu, {genre}")
        hasard = random.Random(graine or ident)
        explication = next((l[2:] for l in corps if l.startswith("> ")), "")
        corps = [l for l in corps if not l.startswith("> ")]
        enonce, h = getattr(self, "_" + genre)(ident, corps, hasard, list(titres), longue)
        return (f'<div class="verif-q" id="{ident}" data-type="{genre}" data-relire="{cibles}"'
                + (f' data-explication="{self.attribut(explication)}"' if explication else "") + ">\n"
                f'<p class="consigne">{TYPES[genre]}</p>\n'
                f'<p class="enonce">{self.ligne(enonce, False)}</p>\n' + "\n".join(h)
                + '\n<div class="retour" role="status"></div>\n</div>')

    def _choix(self, ident, corps, hasard, titres, longue):
        options = corps[1:]
        bonnes = [o for o in options if o.startswith("+ ")]
        if len(bonnes) != 1 or len(options) < 3 or any(" // " not in o for o in options):
            erreur(f"{ident} : il faut une seule bonne réponse et une rétroaction par choix")
        h = ['<ul class="choix">']
        for o in options:
            texte, retour = o[2:].split(" // ", 1)
            bon = ' data-bon="1"' if o[0] == "+" else ""
            h.append(f'<li><button type="button"{bon} data-retour="{self.attribut(retour)}">{self.ligne(texte, False)}</button></li>')
        return corps[0], h + ["</ul>"]

    def _classer(self, ident, corps, hasard, titres, longue):
        cats = [c.strip() for c in corps[1].split("=") if c.strip()]
        elements = [l[2:].split(" // ") for l in corps[2:] if l.startswith("* ")]
        if len(cats) < 2 or any(int(v) not in range(1, len(cats) + 1) for _, v in elements):
            erreur(f"{ident} : catégories invalides")
        if {int(v) for _, v in elements} != set(range(1, len(cats) + 1)):
            erreur(f"{ident} : une catégorie ne sert pas")
        h = ['<ul class="classer">']
        for i, (texte, v) in enumerate(elements, 1):
            m = re.match(r"Document (\d+)$", texte)
            if m and titres:
                texte = f"{texte} : {titres[int(m.group(1)) - 1]}"
            h.append(f'<li data-bon="{v}"><span class="element" id="{ident}-{i}">{self.ligne(texte, False)}</span>'
                     f'<span class="cats" role="group" aria-labelledby="{ident}-{i}">'
                     + "".join(f'<button type="button" data-v="{k}" aria-pressed="false">{self.ligne(c, False)}</button>'
                               for k, c in enumerate(cats, 1)) + "</span></li>")
        return corps[0], h + ["</ul>"]

    def _ordre(self, ident, corps, hasard, titres, longue):
        elements = [re.match(r"(\d+)\. (.+?) // (.+)$", l) or erreur(f"{ident} : {l}") for l in corps[1:]]
        if [int(e.group(1)) for e in elements] != list(range(1, len(elements) + 1)):
            erreur(f"{ident} : numérotation")
        melange = elements[:]
        while melange == elements:
            hasard.shuffle(melange)
        h = ['<ul class="ordre">']
        for e in melange:
            h.append(f'<li><button type="button" data-rang="{e.group(1)}" data-info="{self.attribut(e.group(3))}">'
                     f'<span class="rang" aria-hidden="true"></span><span class="t">{self.ligne(e.group(2), False)}</span></button></li>')
        return corps[0], h + ["</ul>"]

    def _trous(self, ident, corps, hasard, titres, longue):
        def trou(m, compteur):
            compteur[0] += 1
            choix = m.group(1).split("/")
            if len(choix) < 3:
                erreur(f"{ident} : trois choix par trou")
            bon, melange = choix[0], choix[:]
            hasard.shuffle(melange)
            return (f'<select data-bon="{bon}" aria-label="Mot manquant {compteur[0]}"><option value="">…</option>'
                    + "".join(f'<option value="{c}">{c}</option>' for c in melange) + "</select>")

        texte = self.ligne(corps[0], False)
        if "{" not in texte:
            erreur(f"{ident} : aucun trou")
        compte = [0]
        texte = re.sub(r"\{(.+?)\}", lambda m: trou(m, compte), texte)
        return "Complète le texte.", [f'<p class="trous">{texte}</p>']

    def _docs(self, ident, corps, hasard, titres, longue):
        options = [re.match(r"([+-]) (\d+) // (.+)$", l) or erreur(f"{ident} : {l}") for l in corps[1:]]
        nums = [int(o.group(2)) for o in options]
        if nums != sorted(set(nums)) or nums[-1] > len(titres) or (len(nums) < len(titres) and not self.docs_partiels):
            erreur(f"{ident} : il faut une ligne par document")
        if not any(o.group(1) == "+" for o in options) or all(o.group(1) == "+" for o in options):
            erreur(f"{ident} : il faut des documents à garder et d'autres à écarter")
        h = ['<ul class="docs">']
        for o in options:
            bon = ' data-bon="1"' if o.group(1) == "+" else ""
            i = int(o.group(2))
            h.append(f'<li><button type="button" aria-pressed="false" data-num="{i}"{bon} data-retour="{self.attribut(o.group(3))}">'
                     f'<span class="num">{i}</span> <span class="t">{self.ligne(titres[i - 1], False)}</span></button></li>')
        return corps[0], h + ["</ul>"]

    def _chaine(self, ident, corps, hasard, titres, longue):
        elements = [re.match(r"(\d+)\. (.+?) // (.+)$", l) or erreur(f"{ident} : {l}") for l in corps[1:]]
        rangs = [int(e.group(1)) for e in elements]
        nb = max(rangs)
        if sorted(r for r in rangs if r) != list(range(1, nb + 1)) or not rangs.count(0):
            erreur(f"{ident} : il faut des maillons numérotés et au moins un intrus (0)")
        hasard.shuffle(elements)
        h = ['<ol class="maillons">'] + [f'<li><span class="case">Maillon {i}</span></li>' for i in range(1, nb + 1)] + ["</ol>",
             '<ul class="reserve" aria-label="Maillons possibles">']
        for e in elements:
            h.append(f'<li><button type="button" data-rang="{e.group(1)}" data-info="{self.attribut(e.group(3))}">{self.ligne(e.group(2), False)}</button></li>')
        return corps[0], h + ["</ul>"]

    def _rediger(self, ident, corps, hasard, titres, longue):
        pastilles = [[x.strip() for x in l[2:].rsplit("|", 1)] for l in corps if l.startswith("? ")]
        modele = next((l[2:] for l in corps if l.startswith("= ")), "") or erreur(f"{ident} : réponse modèle manquante")
        criteres = [l[2:] for l in corps if l.startswith("* ")]
        if not pastilles or not criteres:
            erreur(f"{ident} : il faut des pastilles et des critères")
        for nom, motifs in pastilles:
            if not reconnaitre(re.sub(r"[*^]", "", modele), motifs):
                erreur(f"{ident} : le modèle n'allume pas la pastille « {nom} »")
        h = [f'<ul class="pastilles" id="{ident}-recette" aria-label="Ce que ta réponse doit contenir">'
             + "".join(f'<li data-motifs="{esc(normaliser(m))}">{self.ligne(p, False)}</li>' for p, m in pastilles) + "</ul>",
             f'<textarea rows="{10 if longue else 3}" lang="fr-CA" aria-label="Ta réponse" aria-describedby="{ident}-recette"></textarea>',
             '<div class="corrige" hidden>',
             f'<div class="reponse-modele"><span class="etiquette">Une réponse possible</span><p>{self.ligne(modele, False)}</p></div>',
             '<fieldset class="criteres"><legend>Relis ta réponse. Coche ce qui est vrai.</legend>'
             + "".join(f'<label><input type="checkbox" /> <span>{self.ligne(c, False)}</span></label>' for c in criteres) + "</fieldset>",
             "</div>"]
        return corps[0], h

    def _carte(self, ident, corps, hasard, titres, longue):
        erreur(f"{ident} : carte offerte seulement dans la révision")
