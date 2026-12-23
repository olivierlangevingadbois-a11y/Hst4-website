"""Page Projet : les 12 fiches de réalité, à partir de contenu/projet.md.

Le reste de pages/projet.html (consignes, exercices, grille) s'écrit à la main.
Le générateur remplace seulement ce qui se trouve entre
<!-- fiches:debut --> et <!-- fiches:fin -->, et la liste du menu déroulant.

Format de contenu/projet.md :

    # 1 | Titre de la réalité | section de la période 4
    Une phrase sur le changement.
    * concept = Mot du lexique | passage        définition reprise du lexique
    * concept | définition | passage            définition propre au projet
    date: 1986 | Texte
    causes: question de recherche
    consequences: question de recherche
    perspectives: un groupe | un autre groupe
    primaire: Titre | adresse
    secondaire: Titre | adresse
    banque: mots à chercher dans les documents de la période 4
"""
import os
import re
from urllib.parse import quote

from gabarit import RACINE, esc
from lexique import LEXIQUE
from questions import Redacteur, erreur, lire, nb_resultats, normaliser

ALLOPROF = ("https://www.alloprof.qc.ca/fr/eleves/bv/histoire/"
            "repertoire-de-revision-histoire-du-quebec-et-du-canada-secondaire-4-h1184")
BRANCHES = [("causes", "Cause"), ("consequences", "Conséquence"), ("perspectives", "Perspective")]
CHAMPS = ("changement", "causes", "consequences", "perspectives")


class Concept:
    def __init__(self, nom, definition, page, passage):
        self.nom, self.definition, self.page, self.passage = nom, definition, page, passage
        self.titre = nom[0].upper() + nom[1:]
        self.cle = re.sub(r"[^a-z0-9]+", "-", normaliser(nom)).strip("-")


class Realite:
    def __init__(self, n, titre, section):
        self.n, self.titre, self.section = n, titre, section
        self.concepts, self.dates = [], []
        self.primaires, self.secondaires = [], []
        self.changement = self.causes = self.consequences = self.perspectives = ""


def du_lexique(nom, ou):
    """Cherche un mot du lexique, d'abord dans la période 4."""
    for chapitre in ("4", "3", "2", "1"):
        for m in LEXIQUE[chapitre]:
            if normaliser(m.nom) == normaliser(nom):
                return m
    erreur(f"{ou} : « {nom} » n'est pas dans contenu/lexique.md")


def charger():
    realites = []
    r = None
    for l in re.sub(r"<!--.*?-->", "", lire("contenu", "projet.md"), flags=re.S).split("\n"):
        l = l.strip()
        if not l:
            continue
        if l.startswith("# "):
            champs = [c.strip() for c in l[2:].split("|")]
            if len(champs) != 3 or champs[0] != str(len(realites) + 1):
                erreur(f"projet : titre mal formé : {l}")
            r = Realite(*champs)
            realites.append(r)
            continue
        ou = f"projet, réalité {r.n}"
        if l.startswith("* "):
            champs = [c.strip() for c in l[2:].split("|")]
            if " = " in champs[0]:
                nom, source = (x.strip() for x in champs[0].split(" = "))
                m = du_lexique(source, ou)
                if len(champs) == 2:
                    page, passage = "4", champs[1]
                else:
                    page, passage = m.chapitre, m.ref
                r.concepts.append(Concept(nom, m.definition, page, passage))
            elif len(champs) == 3:
                r.concepts.append(Concept(champs[0], champs[1], "4", champs[2]))
            else:
                erreur(f"{ou} : concept mal formé : {l}")
            continue
        m = re.match(r"(date|causes|consequences|perspectives|primaire|secondaire|banque): (.+)$", l)
        if not m:
            if r.changement:
                erreur(f"{ou} : ligne inconnue : {l}")
            r.changement = l
            continue
        genre, valeur = m.groups()
        morceaux = [c.strip() for c in valeur.split("|")]
        if genre == "date":
            r.dates.append(tuple(morceaux))
        elif genre == "banque":
            if not nb_resultats("4", valeur):
                erreur(f"{ou} : aucun document pour « {valeur} »")
            r.primaires.append((f"Documents du site : « {valeur} »", f"documents-periode-4.html?q={quote(valeur)}"))
        elif genre in ("primaire", "secondaire"):
            (r.primaires if genre == "primaire" else r.secondaires).append(tuple(morceaux))
        else:
            setattr(r, genre, valeur)
    verifier(realites)
    return realites


def verifier(realites):
    if len(realites) != 12:
        erreur(f"projet : {len(realites)} réalités au lieu de 12")
    ancres = {}
    for r in realites:
        ou = f"projet, réalité {r.n}"
        if len(r.concepts) != 8 or len({c.cle for c in r.concepts}) != 8:
            erreur(f"{ou} : il faut 8 concepts différents")
        if not all(getattr(r, c) for c in CHAMPS) or not r.dates or not r.primaires:
            erreur(f"{ou} : il manque un champ, une date ou une source primaire")
        if len(r.perspectives.split("|")) != 2:
            erreur(f"{ou} : il faut deux perspectives")
        annees = [int(d[0]) for d in r.dates]
        if annees != sorted(annees):
            erreur(f"{ou} : dates dans le désordre")
        cibles = [(f"periode-{c.page}.html", c.passage) for c in r.concepts] + [("periode-4.html", r.section)]
        cibles += [tuple(u.split("#")) for _, u in r.primaires + r.secondaires if "#" in u and "://" not in u]
        for page, ancre in cibles:
            if page not in ancres:
                ancres[page] = set(re.findall(r'\bid="([^"]+)"', lire("pages", page)))
            if ancre not in ancres[page]:
                erreur(f"{ou} : « {ancre} » n'existe pas dans {page}")


class Fiches(Redacteur):
    def lien(self, titre, adresse):
        externe = ' target="_blank" rel="noopener"' if adresse.startswith("https://") else ""
        return f'<li><a href="{esc(adresse)}"{externe}>{self.ligne(titre)}</a></li>'

    def concept_html(self, c):
        nom = self.ligne(c.titre)
        boutons = "".join(f'<button type="button" data-branche="{b}" aria-pressed="false">{t}</button>' for b, t in BRANCHES)
        return f"""            <li data-concept="{c.cle}">
              <p><strong>{nom}</strong> {self.ligne(c.definition)} <a href="periode-{c.page}.html#{c.passage}" aria-label="Lire dans le cours : {self.ligne(c.nom)}">Lire dans le cours</a></p>
              <div class="cats" role="group" aria-label="Ta branche pour : {self.ligne(c.nom)}">{boutons}</div>
            </li>"""

    def fiche(self, r):
        concepts = "\n".join(self.concept_html(c) for c in r.concepts)
        dates = "".join(f'<li><span class="date">{a}</span> <span>{self.ligne(t)}</span></li>' for a, t in r.dates)
        un, autre = (self.ligne(p.strip()) for p in r.perspectives.split("|"))
        primaires = "".join(self.lien(*s) for s in r.primaires)
        secondaires = self.lien("Notes de cours : " + r.titre, "periode-4.html#" + r.section)
        secondaires += "".join(self.lien(*s) for s in r.secondaires)
        return f"""        <article class="fiche" id="realite-{r.n}">
          <h3>{r.n}. {self.ligne(r.titre)}</h3>
          <p class="fiche-changement">{self.ligne(r.changement)}</p>
          <h4>Tes questions de recherche</h4>
          <ul class="pistes">
            <li><strong>Causes</strong> {self.ligne(r.causes)}</li>
            <li><strong>Conséquences</strong> {self.ligne(r.consequences)}</li>
            <li><strong>Perspectives</strong> Compare deux points de vue. D’un côté : {un[0].lower() + un[1:]}. De l’autre : {autre[0].lower() + autre[1:]}.</li>
          </ul>
          <h4>Repères</h4>
          <ol class="reperes">{dates}</ol>
          <h4>Concepts possibles</h4>
          <p class="avec-js">Choisis une branche pour chaque concept que tu gardes. Il n’y a pas une seule bonne réponse : tu devras expliquer ton choix avec un verbe.</p>
          <ul class="concepts">
{concepts}
          </ul>
          <div class="mes-concepts" hidden></div>
          <div class="fiche-sources">
            <div><h4>Sources primaires</h4><ul>{primaires}</ul></div>
            <div><h4>Sources secondaires</h4><ul>{secondaires}<li><a href="{ALLOPROF}" target="_blank" rel="noopener">Alloprof : répertoire de 4<sup>e</sup> secondaire</a> (section {r.n} de la période 1980 à nos jours)</li></ul></div>
          </div>
        </article>"""


def generer():
    realites = charger()
    f = Fiches()
    chemin = os.path.join(RACINE, "pages", "projet.html")
    s = open(chemin, encoding="utf-8").read()
    fiches = "\n".join(f.fiche(r) for r in realites)
    options = "".join(f'<option value="{r.n}">{r.n}. {f.ligne(r.titre)}</option>' for r in realites)
    for motif, neuf in [(r"(<!-- fiches:debut -->\n).*?([ ]*<!-- fiches:fin -->)", fiches + "\n"),
                        (r'(<option value="">Choisir une réalité</option>).*?(</select>)', options)]:
        s, k = re.subn(motif, lambda m: m.group(1) + neuf + m.group(2), s, flags=re.S)
        if k != 1:
            erreur("pages/projet.html : zone à remplacer introuvable")
    open(chemin, "w", encoding="utf-8").write(s)
    propres = len({c.cle for r in realites for c in r.concepts})
    print(f"projet : {len(realites)} réalités, {propres} concepts définis")
    return realites


if __name__ == "__main__":
    generer()
