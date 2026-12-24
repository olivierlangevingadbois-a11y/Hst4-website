"""Fabrique pages/cartes.html : les cartes éclair.

Aucun contenu propre à cette page. Les cartes viennent de :
- contenu/lexique.md      (mot et définition)
- contenu/periode-N.md    (lignes « date: ANNÉE | Texte »)
- contenu/projet.md       (concepts des 12 réalités)

Une carte garde le même identifiant tant que le mot ou l'année ne change pas :
la progression des élèves (dans leur navigateur) survit aux corrections de texte.
"""
import os
import re

import generer_projet
from gabarit import PERIODES, RACINE, page
from lexique import LEXIQUE
from questions import Redacteur, erreur, lire


def dates_du_chapitre(n):
    dates = re.findall(r"^date: (\d{4}) \| (.+)$", lire("contenu", f"periode-{n}.md"), flags=re.M)
    if not dates:
        erreur(f"cartes : aucune date dans contenu/periode-{n}.md")
    return dates


def paquets(realites):
    r = Redacteur()
    tous = []
    for n, titre, annees, _, _ in PERIODES:
        mots = [(f"m{n}-{m.cle}", "mot", r.ligne(m.titre), r.ligne(m.definition), f"periode-{n}.html#{m.ref}") for m in LEXIQUE[n]]
        dates = [(f"d{n}-{an}", "date", r.ligne(texte), an, f"periode-{n}.html#dates") for an, texte in dates_du_chapitre(n)]
        tous.append((f"chapitre-{n}", f"Chapitre {n}", r.ligne(titre), annees, mots + dates))
    concepts = {}
    for realite in realites:
        for c in realite.concepts:
            concepts.setdefault(c.cle, (f"p-{c.cle}", "mot", r.ligne(c.titre), r.ligne(c.definition), f"periode-{c.page}.html#{c.passage}"))
    tous.append(("projet", "Projet", "Les concepts des 12 réalités", "1980 à nos jours", list(concepts.values())))
    ids = [c[0] for *_, cartes in tous for c in cartes]
    if len(ids) != len(set(ids)):
        erreur(f"cartes : identifiant en double, {sorted({i for i in ids if ids.count(i) > 1})}")
    return tous


def generer(realites=None):
    tous = paquets(realites or generer_projet.charger())
    total = sum(len(p[4]) for p in tous)
    sections = []
    for ident, nom, titre, annees, cartes in tous:
        lignes = "\n".join(
            f'<li data-carte="{i}" data-genre="{genre}" data-cours="{cours}"><span class="recto">{recto}</span> <span class="verso">{verso}</span></li>'
            for i, genre, recto, verso, cours in cartes)
        nb_dates = sum(c[1] == "date" for c in cartes)
        contenu = f"{len(cartes) - nb_dates} mots" + (f" et {nb_dates} dates" if nb_dates else "")
        sections.append(f"""      <section class="paquet" id="{ident}">
        <div class="paquet-tete">
          <div>
            <h2>{nom} : {titre} <span class="quand">{annees}</span></h2>
            <p class="paquet-etat">{contenu}</p>
          </div>
          <button type="button" class="btn avec-js commencer">Commencer <span class="hors-ecran">: {nom}</span></button>
        </div>
        <details data-sans-impression><summary>Voir toutes les cartes</summary>
          <p class="avec-js"><button type="button" class="btn-petit clair imprimer-paquet">Imprimer ces cartes</button></p>
          <ul class="liste-cartes">
{lignes}
          </ul>
        </details>
      </section>""")

    def groupe(titre, nom, choix):
        boutons = "".join(f'<button type="button" data-valeur="{v}" aria-pressed="{"true" if k == 0 else "false"}">{t}</button>' for k, (v, t) in enumerate(choix))
        return f'<div class="filtres" role="group" aria-label="{titre}" data-option="{nom}"><span class="filtres-titre">{titre}</span> {boutons}</div>'

    html = f"""  <div class="entete-periode">
    <div class="contenu">
      <h1>Cartes éclair</h1>
      <p class="accroche">Lis la carte, réponds dans ta tête, puis retourne-la. Les cartes que tu rates reviennent plus vite que les autres.</p>
    </div>
  </div>

  <main id="contenu-principal" class="contenu page-cartes">
    <section class="seance" aria-label="Série de cartes" hidden></section>

    <div class="choix-cartes">
      <div class="reglages avec-js">
        {groupe("Je révise", "genre", [("", "Mots et dates"), ("mot", "Mots"), ("date", "Dates")])}
        {groupe("On me montre", "sens", [("recto", "Le mot ou l’événement"), ("verso", "La définition ou l’année")])}
        {groupe("Une série compte", "nombre", [("10", "10 cartes"), ("20", "20 cartes"), ("0", "Tout le paquet")])}
      </div>

      <section class="paquet paquet-tous avec-js" id="tous">
        <div class="paquet-tete">
          <div>
            <h2>Les quatre chapitres mélangés <span class="quand">1840 à nos jours</span></h2>
            <p class="paquet-etat"></p>
          </div>
          <button type="button" class="btn commencer">Commencer <span class="hors-ecran">: les quatre chapitres</span></button>
        </div>
      </section>
{chr(10).join(sections)}

      <details class="aide-cartes avec-js"><summary>Quand est-ce qu’une carte revient?</summary>
        <p>Une carte ratée revient quelques cartes plus loin, puis le lendemain. Une carte sue revient après 2 jours, puis 4, 8 et 16 jours. Quelques minutes par jour valent donc mieux qu’une longue séance la veille de l’examen.</p>
        <p>Ta progression reste dans ce navigateur, sur cet appareil. Rien n’est envoyé.</p>
        <p><button type="button" class="btn-petit clair effacer-cartes">Effacer ma progression</button> <span class="effacer-etat" role="status"></span></p>
      </details>
    </div>
  </main>"""
    with open(os.path.join(RACINE, "pages", "cartes.html"), "w", encoding="utf-8") as f:
        f.write(page("Cartes éclair | Histoire, 4e secondaire",
                     f"{total} cartes éclair pour mémoriser les mots et les dates du cours d’histoire du Québec et du Canada, 4e secondaire.",
                     html, classe="sans-js", scripts=("main.js", "cartes.js")))
    print(f"cartes.html : {total} cartes " + str({p[0]: len(p[4]) for p in tous}))
    return {"cartes": total}


if __name__ == "__main__":
    generer()
