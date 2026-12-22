#!/usr/bin/env python3
"""Fabrique pages/periode-1..4.html à partir de contenu/periode-1..4.md.

Format du contenu
  # Titre                      partie (trois ou quatre par page)
  ## ancre | Titre | Court     réalité à connaître
  ### a | Énoncé               énoncé du programme (data/programme.json)
  [[mot|définition]]           concept cliquable
  tab: Légende                 tableau; les lignes suivantes commencent par |
  fig: 942 | Légende           image de la banque (numéro fileid de RÉCITUS)
  doc: mots | Texte du lien    recherche dans la banque de documents
  q: type @a,b                 question; @ = énoncés à relire en cas d'erreur
     choix    « + » bonne réponse, « - » mauvaise, « // » rétroaction
     classer  « = A = B » catégories, « * élément // numéro de catégorie »
     ordre    « 1. élément // date » dans le bon ordre
     trous    {bonne/autre/autre} dans la phrase
     « > »    explication affichée à la fin
  date: 1840 | Fait            ligne du temps

Le script s'arrête si un énoncé du programme manque, si une image ou une
recherche ne donne rien, ou si une question est mal formée.
"""
import json
import os
import random
import re
import sys
import unicodedata

from gabarit import PERIODES, RACINE, esc, page

LETTRES = "abcdefgh"
TYPES = {
    "choix": "Choisis la bonne réponse",
    "classer": "Classe chaque élément",
    "ordre": "Clique sur les éléments, du premier au dernier",
    "trous": "Complète le texte",
}


def erreur(msg):
    sys.exit("ERREUR : " + msg)


def lire(*chemin):
    with open(os.path.join(RACINE, *chemin), encoding="utf-8") as f:
        return f.read()


BANQUE = json.loads(lire("data", "repertoire_images.json"))
PROGRAMME = json.loads(lire("data", "programme.json"))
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


class Page:
    def __init__(self, numero):
        self.n = numero
        self.meta = {}
        self.parties = []      # [titre, [sections]]
        self.dates = []
        self.lexique = {}
        self.nb_questions = 0

    # ---------- texte ----------
    def ligne(self, s, concepts=True):
        s = esc(s).replace("&#x27;", "’").replace("&quot;", '"')
        s = s.replace("'", "’")

        def concept(m):
            mot, definition = m.group(1), m.group(2)
            if not concepts:
                return mot
            self.lexique.setdefault(mot, definition)
            return (f'<button type="button" class="mot" data-def="{esc(definition)}">{mot}</button>')

        s = re.sub(r"\[\[(.+?)\|(.+?)\]\]", concept, s)
        s = re.sub(r"\*\*\*(.+?)\*\*\*", r"<strong><em>\1</em></strong>", s)
        s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
        s = re.sub(r"\*(.+?)\*", r"<em>\1</em>", s)
        s = re.sub(r"\^(.+?)\^", r"<sup>\1</sup>", s)
        s = re.sub(r"« ", "«\u00a0", s)
        s = re.sub(r" ([»:%$])", "\u00a0\\1", s)
        s = re.sub(r"(\d) (\d{3})\b", "\\1\u00a0\\2", s)
        return s

    def attribut(self, s):
        """Rétroaction HTML rangée dans un attribut."""
        return self.ligne(s, False).replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;").replace(">", "&gt;")

    # ---------- blocs ----------
    def figure(self, ident, legende):
        e = PAR_ID.get(ident) or erreur(f"période {self.n} : image {ident} absente de la banque")
        if e["period"] != f"Période {self.n}":
            print(f"  note : l'image {ident} vient de {e['period']}")
        credit = re.sub(r"\s+", " ", e.get("image_source") or "").replace(" ,", ",").replace(" .", ".").strip()
        if not credit:
            erreur(f"image {ident} sans source")
        url = esc(e["image_url"].replace("http://", "https://"))
        return (f'<figure class="document">\n<img loading="lazy" src="{url}" alt="{esc(re.sub(r"[*^]", "", legende))}" />\n'
                f'<figcaption>{self.ligne(legende)} <span class="source">{esc(credit)}</span></figcaption>\n</figure>')

    def question(self, section, entete, corps):
        m = re.match(r"q: (\w+)(?: @([a-h,]+))?$", entete)
        if not m or m.group(1) not in TYPES:
            erreur(f"question mal formée : {entete}")
        genre, refs = m.group(1), (m.group(2) or "a").split(",")
        for r in refs:
            if r not in section["lettres"]:
                erreur(f"{section['ancre']} : la question renvoie à l'énoncé {r}, qui n'existe pas")
        section["nq"] += 1
        self.nb_questions += 1
        ident = f"q-{section['ancre']}-{section['nq']}"
        hasard = random.Random(f"{self.n}{ident}")
        explication = next((l[2:] for l in corps if l.startswith("> ")), "")
        corps = [l for l in corps if not l.startswith("> ")]
        h = []

        if genre == "choix":
            enonce, options = corps[0], corps[1:]
            bonnes = [o for o in options if o.startswith("+ ")]
            if len(bonnes) != 1 or len(options) < 3 or any(" // " not in o for o in options):
                erreur(f"{ident} : il faut une seule bonne réponse et une rétroaction par choix")
            h.append('<ul class="choix">')
            for o in options:
                texte, retour = o[2:].split(" // ", 1)
                bon = ' data-bon="1"' if o[0] == "+" else ""
                h.append(f'<li><button type="button"{bon} data-retour="{self.attribut(retour)}">{self.ligne(texte, False)}</button></li>')
            h.append("</ul>")

        elif genre == "classer":
            enonce = corps[0]
            cats = [c.strip() for c in corps[1].split("=") if c.strip()]
            elements = [l[2:].split(" // ") for l in corps[2:] if l.startswith("* ")]
            if len(cats) < 2 or any(int(v) not in range(1, len(cats) + 1) for _, v in elements):
                erreur(f"{ident} : catégories invalides")
            if {int(v) for _, v in elements} != set(range(1, len(cats) + 1)):
                erreur(f"{ident} : une catégorie ne sert pas")
            h.append('<ul class="classer">')
            for i, (texte, v) in enumerate(elements, 1):
                h.append(f'<li data-bon="{v}"><span class="element" id="{ident}-{i}">{self.ligne(texte, False)}</span>'
                         f'<span class="cats" role="group" aria-labelledby="{ident}-{i}">'
                         + "".join(f'<button type="button" data-v="{k}" aria-pressed="false">{self.ligne(c, False)}</button>'
                                   for k, c in enumerate(cats, 1)) + "</span></li>")
            h.append("</ul>")

        elif genre == "ordre":
            enonce = corps[0]
            elements = [re.match(r"(\d+)\. (.+?) // (.+)$", l) or erreur(f"{ident} : {l}") for l in corps[1:]]
            if [int(e.group(1)) for e in elements] != list(range(1, len(elements) + 1)):
                erreur(f"{ident} : numérotation")
            melange = elements[:]
            while melange == elements:
                hasard.shuffle(melange)
            h.append('<ul class="ordre">')
            for e in melange:
                h.append(f'<li><button type="button" data-rang="{e.group(1)}" data-info="{self.attribut(e.group(3))}">'
                         f'<span class="rang" aria-hidden="true"></span><span class="t">{self.ligne(e.group(2), False)}</span></button></li>')
            h.append("</ul>")

        else:  # trous
            enonce = "Complète le texte avec les bons mots."

            def trou(m, compteur=[0]):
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
            # chaque trou reste collé à la ponctuation qui le suit
            compte = [0]
            texte = re.sub(r"\{(.+?)\}", lambda m: trou(m, compte), texte)
            h.append(f'<p class="trous">{texte}</p>')

        cibles = " ".join(f"{section['ancre']}-{r}" for r in refs)
        return (f'<div class="verif-q" id="{ident}" data-type="{genre}" data-relire="{cibles}"'
                + (f' data-explication="{self.attribut(explication)}"' if explication else "") + ">\n"
                f'<p class="consigne">{TYPES[genre]}</p>\n'
                f'<p class="enonce">{self.ligne(enonce, False)}</p>\n' + "\n".join(h)
                + '\n<div class="retour" role="status"></div>\n</div>')

    # ---------- lecture du fichier ----------
    def charger(self):
        lignes = lire("contenu", f"periode-{self.n}.md").split("\n")
        i = 0
        while lignes[i].strip():
            cle, val = lignes[i].split(":", 1)
            self.meta[cle] = val.strip()
            i += 1
        section = None
        sortie = None  # liste où l'on ajoute le HTML courant
        item = None
        while i < len(lignes):
            l = lignes[i].rstrip()
            i += 1
            if not l:
                continue
            if l.startswith("# "):
                if l == "# Dates à retenir":
                    section = None
                else:
                    self.parties.append([l[2:], []])
                continue
            if l.startswith("## "):
                ancre, titre, court = [x.strip() for x in l[3:].split("|")]
                section = {"ancre": ancre, "titre": titre, "court": court, "intro": [], "items": [], "lettres": "", "q": [], "nq": 0}
                self.parties[-1][1].append(section)
                sortie = section["intro"]
                continue
            if l.startswith("### "):
                lettre, titre = [x.strip() for x in l[4:].split("|")]
                item = {"l": lettre, "titre": titre, "html": []}
                section["items"].append(item)
                section["lettres"] += lettre
                sortie = item["html"]
                continue
            if l.startswith("date: "):
                an, texte = l[6:].split(" | ")
                self.dates.append((an, texte))
                continue
            if l.startswith("fig: "):
                ident, legende = [x.strip() for x in l[5:].split("|", 1)]
                sortie.append(self.figure(ident, legende))
                continue
            if l.startswith("doc: "):
                requete, texte = [x.strip() for x in l[5:].split("|")]
                nb = nb_resultats(self.n, requete)
                if not nb:
                    erreur(f"période {self.n} : la recherche « {requete} » ne donne rien")
                q = requete.replace(" ", "+")
                sortie.append(f'<p class="vers-docs"><a href="documents-periode-{self.n}.html?q={esc(q)}">{self.ligne(texte)}</a> ({nb})</p>')
                continue
            if l.startswith("q: "):
                bloc = []
                while i < len(lignes) and lignes[i].strip():
                    bloc.append(lignes[i].strip())
                    i += 1
                section["q"].append(self.question(section, l, bloc))
                continue
            if l.startswith("tab: "):
                rangees = []
                while i < len(lignes) and lignes[i].startswith("|"):
                    rangees.append([c.strip() for c in lignes[i].strip().strip("|").split("|")] if lignes[i].count("|") > 2 else [])
                    i += 1
                n = len(rangees[0])
                h = [f'<div class="tableau-wrap"><table>\n<caption>{self.ligne(l[5:])}</caption>\n<thead><tr>'
                     + "".join(f'<th scope="col">{self.ligne(c)}</th>' if c else "<td></td>" for c in rangees[0]) + "</tr></thead>\n<tbody>"]
                entete_ligne = rangees[0][0] in ("", "Idéologie", "Loi")
                for r in rangees[1:]:
                    r += [""] * (n - len(r))
                    cellules = [f'<th scope="row">{self.ligne(c)}</th>' if k == 0 and entete_ligne else f"<td>{self.ligne(c)}</td>"
                                for k, c in enumerate(r)]
                    h.append("<tr>" + "".join(cellules) + "</tr>")
                h.append("</tbody></table></div>")
                sortie.append("\n".join(h))
                continue
            if l.startswith("- "):
                puces = [l[2:]]
                while i < len(lignes) and lignes[i].startswith("- "):
                    puces.append(lignes[i][2:])
                    i += 1
                sortie.append("<ul>\n" + "\n".join(f"<li>{self.ligne(p)}</li>" for p in puces) + "\n</ul>")
                continue
            sortie.append(f"<p>{self.ligne(l)}</p>")
        self.verifier()

    def verifier(self):
        attendu = PROGRAMME[self.n]
        sections = {s["ancre"]: s for _, ss in self.parties for s in ss}
        if set(sections) != set(attendu):
            erreur(f"période {self.n} : sections manquantes ou en trop {set(sections) ^ set(attendu)}")
        for ancre, enonces in attendu.items():
            trouves = [it["titre"] for it in sections[ancre]["items"]]
            if trouves != enonces:
                erreur(f"période {self.n}, {ancre} : {trouves} au lieu de {enonces}")
            if any(not it["html"] for it in sections[ancre]["items"]):
                erreur(f"période {self.n}, {ancre} : énoncé vide")
            if not sections[ancre]["q"]:
                erreur(f"période {self.n}, {ancre} : aucune question")
        annees = [int(a) for a, _ in self.dates]
        if annees != sorted(annees):
            erreur(f"période {self.n} : dates dans le désordre")

    # ---------- rendu ----------
    def rendre(self):
        n = self.n
        m = self.meta
        sections = [s for _, ss in self.parties for s in ss]
        nb_docs = sum(e["period"] == f"Période {n}" for e in BANQUE)
        nb_enonces = sum(len(v) for v in PROGRAMME[n].values())

        sommaire = []
        for titre, ss in self.parties:
            sommaire.append(f'<li><span class="s-partie">{self.ligne(titre)}</span>\n<ol>')
            sommaire += [f'<li><a href="#{s["ancre"]}" data-section="{s["ancre"]}">{self.ligne(s["court"])}</a></li>' for s in ss]
            sommaire.append("</ol></li>")

        corps = []
        for k, (titre, ss) in enumerate(self.parties, 1):
            corps.append(f'<h2 class="partie" id="partie-{k}">{self.ligne(titre)}</h2>')
            for s in ss:
                corps.append(f'<section class="realite" id="{s["ancre"]}" data-court="{esc(s["court"])}">\n<h3>{self.ligne(s["titre"])}</h3>')
                if s["intro"]:
                    corps.append('<div class="intro">' + "\n".join(s["intro"]) + "</div>")
                for it in s["items"]:
                    corps.append(f'<div class="enonce-prog" id="{s["ancre"]}-{it["l"]}">\n<h4>{self.ligne(it["titre"])}</h4>\n' + "\n".join(it["html"]) + "\n</div>")
                corps.append('<div class="verif">\n<p class="verif-titre">As-tu compris?</p>\n' + "\n".join(s["q"]) + "\n</div>\n</section>")

        savoirs = []
        for s in sections:
            savoirs.append(f'<fieldset><legend><a href="#{s["ancre"]}">{self.ligne(s["titre"])}</a></legend>')
            for it in s["items"]:
                ident = f'{s["ancre"]}-{it["l"]}'
                savoirs.append(f'<label><input type="checkbox" value="{ident}" /> <span>{self.ligne(it["titre"])}</span></label>')
            savoirs.append("</fieldset>")

        lexique = "\n".join(
            f"<dt>{mot[0].upper() + mot[1:]}</dt><dd>{d}</dd>"
            for mot, d in sorted(self.lexique.items(), key=lambda x: normaliser(x[0]))
        )
        dates = "\n".join(f'<li><span class="date">{a}</span> <span>{self.ligne(t)}</span></li>' for a, t in self.dates)

        i = int(n)
        prec = (f'<a href="periode-{i-1}.html"><span class="sens">Période précédente</span> {esc(PERIODES[i-2][1])}</a>'
                if i > 1 else '<a href="../index.html"><span class="sens">Retour</span> Accueil</a>')
        suiv = (f'<a class="suivant" href="periode-{i+1}.html"><span class="sens">Période suivante</span> {esc(PERIODES[i][1])}</a>'
                if i < 4 else '<a class="suivant" href="revision.html"><span class="sens">Et maintenant</span> Révision par opérations intellectuelles</a>')

        html = f"""  <div class="entete-periode avec-image">
    <div class="entete-texte">
      <p class="annees">{self.ligne(m["annees"])}</p>
      <h1>{self.ligne(m["titre"])}</h1>
      <p class="accroche">{self.ligne(m["accroche"])}</p>
      <p class="entete-actions"><a class="btn" id="reprendre" href="#{sections[0]["ancre"]}">Commencer la lecture</a>
      <a href="documents-periode-{n}.html">{nb_docs} documents d’époque</a></p>
    </div>
    <figure class="entete-image">
      <img src="../images/bannieres/periode-{n}.webp" alt="" width="1600" height="600" />
      <figcaption>Illustration générée par IA</figcaption>
    </figure>
  </div>

  <main id="contenu-principal" class="layout-cours" data-periode="{n}">
    <details class="sommaire" open>
      <summary>Dans cette période <span class="s-compte"></span></summary>
      <nav aria-label="Sommaire de la période">
      <ol class="s-liste">
{chr(10).join(sommaire)}
        <li><span class="s-partie">Réviser</span>
        <ol><li><a href="#dates">Dates à retenir</a></li>
        <li><a href="#lexique">Lexique</a></li>
        <li><a href="#savoirs">Tout ce que tu dois savoir</a></li></ol></li>
      </ol>
      </nav>
      <button type="button" class="effacer-progres" hidden>Effacer ma progression</button>
    </details>

    <article class="article-cours lecture">
      <p class="mode-emploi">Lis une section, puis réponds aux questions qui la suivent. Une erreur? Tu peux relire le bon passage et réessayer. Les <span class="mot-exemple">mots soulignés</span> ont une définition : clique dessus.</p>

{chr(10).join(corps)}

      <section id="dates">
        <h2 class="partie">Dates à retenir</h2>
        <ol class="ligne-temps">
{dates}
        </ol>
      </section>

      <section id="lexique">
        <h2 class="partie">Lexique de la période</h2>
        <details class="lexique"><summary>Afficher les {len(self.lexique)} définitions</summary>
        <dl>
{lexique}
        </dl></details>
      </section>

      <section id="savoirs">
        <h2 class="partie">Tout ce que tu dois savoir</h2>
        <p>Voici les {nb_enonces} connaissances au programme pour cette période. Coche celles que tu pourrais expliquer à quelqu’un sans regarder tes notes. <span class="savoirs-compte" role="status"></span></p>
        <div class="savoirs">
{chr(10).join(savoirs)}
        </div>
      </section>

      <p class="suite"><a class="btn" href="revision.html">Pratiquer les opérations intellectuelles</a> <a href="documents-periode-{n}.html">Analyser les documents de la période</a></p>

      <nav class="nav-periodes" aria-label="Navigation entre les périodes">
        {prec}
        {suiv}
      </nav>
    </article>
  </main>"""
        titre = f'{m["titre"]} ({m["annees"]}) | Histoire, 4e secondaire'
        return page(titre, m["description"], html, periode=n, classe=f"p{n}", scripts=("main.js", "lecture.js"))


def generer():
    stats = {}
    for n, *_ in PERIODES:
        p = Page(n)
        p.charger()
        with open(os.path.join(RACINE, "pages", f"periode-{n}.html"), "w", encoding="utf-8") as f:
            f.write(p.rendre())
        nb_sections = sum(len(ss) for _, ss in p.parties)
        nb_enonces = sum(len(v) for v in PROGRAMME[n].values())
        stats[n] = {"sections": nb_sections, "questions": p.nb_questions}
        print(f"periode-{n}.html : {nb_sections} sections, {nb_enonces}/{nb_enonces} énoncés du programme, "
              f"{p.nb_questions} questions, {len(p.lexique)} définitions")
    return stats


if __name__ == "__main__":
    generer()
