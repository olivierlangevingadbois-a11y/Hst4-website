#!/usr/bin/env python3
"""Fabrique pages/revision.html à partir de contenu/revision.md.

Format du contenu
  # ancre | numéro | Titre | fiche de methode.html | Question courte
  recette: A + cle:B + rouge:C      la recette de la Boîte à OI
  piege: …                          le piège à éviter
  ex: 2 | Titre | 2:guerre-1-c      exercice : période, titre, passages à relire
  cit: Titre | « … » | Source       citation; elle doit se trouver mot pour mot dans la banque
  texte: Titre | …                  résumé rédigé pour le site
  fig: 1206 | Légende | Ce qu'on voit | Note
                                    image de la banque; la description sert à qui ne voit pas
                                    l'image, et la note (facultative) s'affiche sous le titre
  tab: Titre                        tableau (lignes suivantes : | … |)
  graph: Titre | an=valeur | … | Source
  q: type                           question (voir tools/questions.py); « q: rediger long »

Le script s'arrête si une citation ne correspond pas à la banque, si un passage
à relire n'existe pas, si une réponse modèle ne respecte pas sa propre recette ou
si moins du tiers des documents sont visuels, ou moins du tiers écrits.
"""
import json
import os
import re
from collections import Counter

from gabarit import PERIODES, RACINE, esc, page
from questions import BANQUE, Redacteur, erreur, lire, normaliser, verifier_equilibre

PROGRAMME = json.loads(lire("data", "programme.json"))
CARTES = json.loads(lire("data", "cartes.json"))
ANNEES = {n: annees for n, _, annees, _, _ in PERIODES}
NOMS = {"QC": "Québec", "ON": "Ontario", "MB": "Manitoba", "SK": "Saskatchewan", "AB": "Alberta", "BC": "Colombie-Britannique",
        "NB": "Nouveau-Brunswick", "NS": "Nouvelle-Écosse", "PE": "Île-du-Prince-Édouard", "NF": "Terre-Neuve-et-Labrador",
        "YT": "Yukon", "NT": "Territoires du Nord-Ouest", "NU": "Nunavut"}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", normaliser(re.sub(r"[*^’']", " ", s))).strip("-")


def mots(s):
    s = re.sub(r"[«»“”\"]", " ", normaliser(s).replace("’", "'"))
    return re.sub(r" ([.,;:])", r"\1", re.sub(r"\s+", " ", s)).strip()


EXTRAITS = [mots(re.sub(r"\[[^\]]*\]", " ", e.get("excerpt") or "")) for e in BANQUE]


class Revision(Redacteur):
    def __init__(self):
        super().__init__()
        self.ateliers = []
        self.compte = Counter()

    # ---------- documents ----------
    def citation(self, titre, texte, source, numero):
        brut = re.sub(r"\[(?!…)[^\]]*\]", " ", texte)
        for morceau in brut.split("[…]"):
            m = mots(morceau).strip(" .")
            if m and not any(m in e for e in EXTRAITS):
                erreur(f"citation introuvable dans la banque : {morceau.strip()}")
        return (f'<figure class="doc-texte citation"><blockquote>{numero}<span class="doc-titre">{self.ligne(titre)}</span>'
                f'<p>{self.ligne(texte)}</p></blockquote>\n<figcaption class="source">{self.ligne(source)}</figcaption></figure>')

    def graphique(self, champs, numero):
        titre, points, source = champs[0], [c.split("=") for c in champs[1:-1]], champs[-1]
        valeurs = [float(v.replace(",", ".")) for _, v in points]

        def dire(v):
            return f"{int(v):,}".replace(",", "\u00a0") if re.fullmatch(r"\d+", v) else v
        cols = "".join(
            f'<div class="col"><span class="val">{dire(v)}</span><span class="bande" style="height:{100 * x / max(valeurs):.1f}%"></span>'
            f'<span class="an">{an}</span></div>' for (an, v), x in zip(points, valeurs))
        lecture = "; ".join(f"{an} : {dire(v)}" for an, v in points)
        return (f'<figure class="graphe"><figcaption>{numero}<span class="doc-titre">{self.ligne(titre)}</span></figcaption>\n'
                f'<div class="colonnes" role="img" aria-label="{esc(titre)}. {lecture}">{cols}</div>\n'
                f'<p class="source">{self.ligne(source)}</p></figure>')

    # ---------- cartes ----------
    def _carte(self, ident, corps, hasard, titres, longue):
        genre = self.carte_demandee
        lieux = next((re.split(r",\s*", l[7:]) for l in corps if l.startswith("lieux: ")), [])
        indices = [re.match(r"\d+\. (.+?) // (.+)$", l) or erreur(f"{ident} : {l}") for l in corps[1:] if not l.startswith("lieux: ")]
        svg, noms = self.carte_canada(ident) if genre == "canada" else self.carte_quebec(ident, lieux)
        h = [f'<div class="carte" data-carte="{genre}">{svg}</div>', '<ol class="indices">']
        for m in indices:
            if m.group(2) not in noms:
                erreur(f"{ident} : {m.group(2)} n'est pas sur la carte")
            h.append(f'<li data-bon="{esc(m.group(2))}" data-nom="{esc(noms[m.group(2)])}">{self.ligne(m.group(1), False)}</li>')
        return corps[0], h + ["</ol>"]

    def carte_canada(self, ident):
        c = CARTES["canada"]
        zones = ("QC", "ON", "MB", "SK", "AB", "BC", "NF")
        fond = "".join(f'<path class="fond" d="{c["p"][k]}"/>' for k in ("YT", "NT", "NU"))
        for k in ("NB", "NS", "PE"):  # trop petites ici : on les choisit dans l'encadré
            fond += f'<path class="fond petit" data-aussi="{k}" d="{c["p"][k]}"/>'

        def zone(k, d):
            x, y = c["centres"][k]
            return (f'<g class="zone" role="button" tabindex="0" data-v="{k}" aria-label="{NOMS[k]}"><path d="{d}"/>'
                    f'<text x="{x}" y="{y}">{NOMS[k]}</text></g>')
        x, y, l, ht = c["cadre"]
        sx, sy, sl, sh = c["source"]
        return (f'<svg viewBox="0 40 800 {y + ht - 30}" role="group" aria-label="Carte du Canada d’aujourd’hui">{fond}'
                + "".join(zone(k, c["p"][k]) for k in zones)
                + f'<rect class="cadre" x="{sx}" y="{sy}" width="{sl}" height="{sh}"/>'
                f'<path class="cadre" d="M{sx} {sy + sh}L{x + l} {y + ht}M{sx} {sy + sh}L{x + l} {y}"/>'
                f'<rect class="encart" x="{x}" y="{y}" width="{l}" height="{ht}"/>'
                + "".join(zone(k, c["zoom"][k]) for k in ("NB", "NS", "PE")) + "</svg>"
                '<p class="source">Frontières d’aujourd’hui. Natural Earth, domaine public.</p>', NOMS)

    def carte_quebec(self, ident, lieux):
        c = CARTES["quebec"]
        # décalage de la pastille quand le lieu touche un repère
        ecart = {"Oka": (-26, -24)}
        h = [f'<svg viewBox="0 0 {c["w"]} {c["h"]}" role="group" aria-label="Carte du Québec"><image href="../images/carte-quebec.svg" width="{c["w"]}" height="{c["h"]}"/>']
        for nom, dx, dy, ancre in (("Montréal", 9, 16, "start"), ("Québec", 9, -3, "start")):
            x, y = c["lieux"][nom]
            h.append(f'<circle class="repere" cx="{x}" cy="{y}" r="3.5"/><text class="repere" x="{x + dx}" y="{y + dy}" text-anchor="{ancre}">{nom}</text>')
        ordre = sorted(lieux, key=lambda v: (c["lieux"].get(v) or erreur(f"{ident} : lieu inconnu, {v}"))[1])
        for lettre, nom in zip("ABCDEFGH", ordre):
            x, y = c["lieux"][nom]
            dx, dy = ecart.get(nom, (0, 0))
            trait = f'<path class="trait" d="M{x} {y}L{x + dx:g} {y + dy:g}"/><circle class="repere" cx="{x}" cy="{y}" r="3"/>' if dx or dy else ""
            cote, bout = (-19, "end") if x > 380 or nom in ("Shawinigan", "Oka") else (19, "start")
            h.append(f'{trait}<g class="zone point" role="button" tabindex="0" data-v="{esc(nom)}" aria-label="Point {lettre}">'
                     f'<circle class="cible" cx="{x + dx:g}" cy="{y + dy:g}" r="18"/><circle cx="{x + dx:g}" cy="{y + dy:g}" r="13"/>'
                     f'<text class="lettre" x="{x + dx:g}" y="{y + dy:g}">{lettre}</text>'
                     f'<text class="nom" x="{x + dx + cote:g}" y="{y + dy + 5:g}" style="text-anchor:{bout}">{nom}</text></g>')
        h.append('</svg><p class="source">Frontières d’aujourd’hui. Natural Earth, domaine public.</p>')
        return "".join(h), {n: n for n in lieux}

    def fond_quebec(self):
        c = CARTES["quebec"]
        autres = "".join(f'<path fill="#cdd8df" d="{d}"/>' for k, d in c["p"].items() if k != "QC")
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {c["w"]} {c["h"]}"><g stroke="#8497a4" stroke-width=".8" stroke-linejoin="round">'
               f'{autres}<path fill="#fffdf6" stroke="#4c5d69" d="{c["p"]["QC"]}"/></g></svg>\n')
        with open(os.path.join(RACINE, "images", "carte-quebec.svg"), "w", encoding="utf-8") as f:
            f.write(svg)

    # ---------- lecture du fichier ----------
    def charger(self):
        lignes = lire("contenu", "revision.md").split("\n")
        atelier = ex = None
        i = 0
        vus = set()
        while i < len(lignes):
            l = lignes[i].rstrip()
            i += 1
            if not l:
                continue
            if l.startswith("# "):
                ancre, num, titre, fiche, courte = [x.strip() for x in l[2:].split("|")]
                atelier = {"ancre": ancre, "num": num, "titre": titre, "fiche": fiche, "courte": courte, "recette": "", "piege": "", "ex": []}
                self.ateliers.append(atelier)
            elif l.startswith("recette: "):
                atelier["recette"] = self.recette(l[9:])
            elif l.startswith("piege: "):
                atelier["piege"] = l[7:]
            elif l.startswith("ex: "):
                p, titre, *refs = [x.strip() for x in l[4:].split("|")]
                refs = refs[0].split() if refs else []
                for r in refs:
                    m = re.match(r"([1-4]):(.+)-([a-h])$", r) or erreur(f"{titre} : renvoi {r}")
                    enonces = PROGRAMME[m.group(1)].get(m.group(2)) or erreur(f"{titre} : section inconnue, {r}")
                    if "abcdefgh".index(m.group(3)) >= len(enonces):
                        erreur(f"{titre} : énoncé inconnu, {r}")
                if p != "0" and not refs:
                    erreur(f"{titre} : aucun passage à relire")
                ident = f'{atelier["ancre"]}-{slug(titre)}'
                if ident in vus:
                    erreur(f"deux exercices s'appellent {titre}")
                vus.add(ident)
                ex = {"id": ident, "p": p, "titre": titre, "docs": [], "titres": [], "q": [], "nq": 0, "ecrit": False, "resume": False,
                      "refs": " ".join(f'periode-{r[0]}.html#{r[2:]}' for r in refs)}
                atelier["ex"].append(ex)
            elif l.startswith("q: "):
                bloc = []
                while i < len(lignes) and lignes[i].strip():
                    bloc.append(lignes[i].strip())
                    i += 1
                genre, *option = l[3:].split()
                self.carte_demandee = option[0] if option and genre == "carte" else ""
                ex["nq"] += 1
                ex["ecrit"] |= genre == "rediger"
                self.compte[genre] += 1
                ex["q"].append(self.question(f'{ex["id"]}-q{ex["nq"]}', genre, bloc, ex["refs"], titres=ex["titres"], longue="long" in option))
            else:
                genre, reste = l.split(": ", 1)
                champs = [x.strip() for x in reste.split(" | ")]
                suite = []
                if genre == "tab":
                    while i < len(lignes) and lignes[i].startswith("|"):
                        suite.append(lignes[i])
                        i += 1
                if genre not in ("cit", "texte", "fig", "tab", "graph"):
                    erreur(f"ligne incomprise : {l}")
                ex["docs"].append((genre, champs, suite))
                ex["titres"].append(champs[1] if genre == "fig" else champs[0])
        self.equilibre = verifier_equilibre("révision", [d[0] for a in self.ateliers for e in a["ex"] for d in e["docs"]])
        for a in self.ateliers:
            for e in a["ex"]:
                e["docs"] = self.documents(e)
                if not e["q"]:
                    erreur(f'{e["id"]} : aucune question')
            manque = set("1234") - {e["p"] for e in a["ex"]}
            if a["num"] != "0" and manque:
                erreur(f'{a["titre"]} : aucun exercice pour la période {manque}')

    def recette(self, texte):
        h = []
        for k, etape in enumerate(texte.split(" + "), 1):
            m = re.match(r"(?:(cle|rouge):)?(.+)$", etape)
            if k > 1:
                h.append('<span class="plus" aria-hidden="true">+</span>')
            h.append(f'<span class="chip{" " + m.group(1) if m.group(1) else ""}">{self.ligne(m.group(2))}</span>')
        return "".join(h)

    def document(self, genre, champs, suite, numero):
        if genre == "cit":
            return self.citation(*champs, numero)
        if genre == "texte":
            return f'<div class="doc-texte">{numero}<span class="doc-titre">{self.ligne(champs[0])}</span><p>{self.ligne(champs[1])}</p></div>'
        if genre == "fig":
            return self.figure(champs[0], champs[1], numero, *champs[2:4])
        if genre == "tab":
            source = f'<p class="source">{self.ligne(champs[1])}</p>' if len(champs) > 1 else ""
            return self.tableau(champs[0], suite, numero).replace("</table></div>", f"</table>{source}</div>")
        return self.graphique(champs, numero)

    def documents(self, ex):
        docs, h = ex["docs"], []
        for k, (genre, champs, suite) in enumerate(docs, 1):
            numero = f'<span class="doc-num">Document {k}</span> ' if len(docs) > 1 else ""
            h.append(self.document(genre, champs, suite, numero))
            ex["resume"] |= genre == "texte"
        if not h:
            return ""
        note = '<p class="note-docs">Les textes sans source sont des résumés rédigés pour ce site.</p>\n' if ex["resume"] else ""
        return f'<div class="dossier-ex{" seul" if len(h) == 1 else ""}">\n' + "\n".join(h) + f"\n</div>\n{note}"

    # ---------- rendu ----------
    def rendre(self):
        nb_ex = sum(len(a["ex"]) for a in self.ateliers)
        nb_q = sum(self.compte.values())
        liste = "\n".join(
            f'        <li><a href="#{a["ancre"]}" data-section="{a["ancre"]}">{a["num"] + ". " if a["num"] != "0" else ""}{self.ligne(a["titre"])}</a></li>'
            for a in self.ateliers)
        corps = []
        for k, a in enumerate(self.ateliers):
            nom = f'{a["num"]}. {a["titre"]}' if a["num"] != "0" else a["titre"]
            corps.append(f'<section class="atelier" id="{a["ancre"]}" data-num="{a["num"]}" data-nom="{esc(a["titre"])}">\n'
                         f'<h2 class="partie" tabindex="-1">{self.ligne(nom)}</h2>\n<p class="courte">{self.ligne(a["courte"])}</p>')
            if a["recette"]:
                corps.append(f'<div class="recette">{a["recette"]}</div>\n<p class="vers-fiche"><a href="methode.html#{a["fiche"]}">Revoir la fiche et son exemple</a></p>')
            if a["piege"]:
                corps.append(f'<p class="piege"><strong>Le piège.</strong> {self.ligne(a["piege"])}</p>')
            for e in a["ex"]:
                corps.append(f'<article class="exercice" id="{e["id"]}" data-periode="{e["p"]}"{" data-ecrit" if e["ecrit"] else ""}>\n'
                             f'<h3>{self.ligne(e["titre"])}' + (f' <span class="quand">{ANNEES[e["p"]]}</span>' if e["p"] != "0" else "") + "</h3>\n"
                             + e["docs"] + '<div class="verif">\n' + "\n".join(e["q"]) + "\n</div>\n</article>")
            if k + 1 < len(self.ateliers):
                s = self.ateliers[k + 1]
                corps.append(f'<p class="suite"><a class="btn" href="#{s["ancre"]}">Atelier suivant : {self.ligne(s["titre"])}</a></p>')
            else:
                corps.append('<p class="suite"><a class="btn" href="#melange">Terminer avec une série mélangée</a></p>')
            corps.append("</section>")
        filtres = '<button type="button" data-p="" aria-pressed="true">Toutes</button>' + "".join(
            f'<button type="button" data-p="{n}" aria-pressed="false">{an}</button>' for n, an in ANNEES.items())
        examens = "".join(f'<li><a href="mini-examen-{n}.html">Mini-examen {n}, {an}</a></li>' for n, an in ANNEES.items())
        html = f"""  <div class="entete-periode">
    <div class="contenu">
      <h1>Révision par opérations intellectuelles</h1>
      <p class="accroche">Un atelier pour chacune des neuf façons de répondre. Exerce-toi sur des documents, puis écris tes propres réponses.</p>
      <p class="entete-actions"><a class="btn" id="reprendre" href="#{self.ateliers[0]["ancre"]}">Commencer</a>
      <a href="#melange">Série mélangée de dix questions</a></p>
    </div>
  </div>

  <main id="contenu-principal" class="layout-cours revision">
    <details class="sommaire" open>
      <summary>Les ateliers <span class="s-compte"></span></summary>
      <nav aria-label="Ateliers de révision">
      <ol class="s-liste">
{liste}
        <li><a href="#melange" data-melange>Série mélangée</a></li>
        <li><span class="s-partie">Examens de pratique</span>
        <ol>{examens}<li><a href="examen-blanc.html">Examen blanc, quatre périodes</a></li></ol></li>
      </ol>
      </nav>
      <button type="button" class="effacer-progres" hidden>Effacer ma progression</button>
    </details>

    <article class="article-cours lecture">
      <noscript><p class="encadre attention">Active JavaScript pour répondre aux questions.</p></noscript>
      <div class="filtres" role="group" aria-label="Choisir une période" hidden>
        <span class="filtres-titre">Période</span>
        {filtres}
        <button type="button" class="imprimer">Imprimer</button>
      </div>

{chr(10).join(corps)}

<section class="atelier" id="melange" data-nom="Série mélangée" hidden>
<h2 class="partie" tabindex="-1">Série mélangée</h2>
<p class="courte">Quelle recette choisir? À toi de voir.</p>
<p>Dix questions tirées au hasard dans les ateliers. Le nom de l’opération apparaît seulement après ta réponse. Seul ton premier essai compte.</p>
<div class="tirage"></div>
</section>
    </article>
  </main>"""
        description = (f"{nb_ex} exercices sur les neuf opérations intellectuelles d’histoire de 4e secondaire : "
                       "documents, cartes, chaînes de causalité et réponses à écrire.")
        print(f"revision.html : {nb_ex} exercices, {nb_q} questions, {self.equilibre} " + str(dict(self.compte)))
        return page("Révision par opérations intellectuelles | Histoire, 4e secondaire", description, html,
                    actif="revision", scripts=("main.js", "questions.js", "revision.js"))


def generer():
    r = Revision()
    r.charger()
    r.fond_quebec()
    with open(os.path.join(RACINE, "pages", "revision.html"), "w", encoding="utf-8") as f:
        f.write(r.rendre())
    return {"exercices": sum(len(a["ex"]) for a in r.ateliers), "questions": sum(r.compte.values()), "ecrites": r.compte["rediger"]}


if __name__ == "__main__":
    generer()
