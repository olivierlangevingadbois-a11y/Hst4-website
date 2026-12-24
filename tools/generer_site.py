#!/usr/bin/env python3
"""Régénère tout le site : python3 tools/generer_site.py

1. pages de période      (contenu/periode-N.md, data/programme.json)
2. banque de documents   (data/repertoire_images.json)
3. révision              (contenu/revision.md, data/cartes.json)
4. lexique               (contenu/lexique.md)
5. mini-examens, examen blanc (contenu/examen-N.md, contenu/examen-blanc.md)
6. page Projet           (contenu/projet.md, entre les repères « fiches »)
7. cartes éclair         (lexique, dates des périodes et concepts du projet)
8. navigation et pied de page des pages écrites à la main (tools/gabarit.py)
"""
import os
import re

import generer_cartes
import generer_documents
import generer_examens
import generer_lexique
import generer_periodes
import generer_projet
import generer_revision
from gabarit import RACINE, maj_page_fixe

stats = generer_periodes.generer()
generer_documents.generer()
revision = generer_revision.generer()
lexique = generer_lexique.generer()
blanc = generer_examens.generer()
realites = generer_projet.generer()
cartes = generer_cartes.generer(realites)

for chemin, actif, dans_pages in [("index.html", "", False), ("404.html", "", False),
                                  ("pages/methode.html", "methode", True),
                                  ("pages/projet.html", "projet", True)]:
    maj_page_fixe(chemin, actif, dans_pages)

# Accueil : nombre de sections, de questions et d'exercices
accueil = os.path.join(RACINE, "index.html")
s = open(accueil, encoding="utf-8").read()
for n, st in stats.items():
    s, k = re.subn(rf'(<p class="avancement" data-avancement="{n}">).*?(</p>)',
                   rf'\g<1>{st["sections"]} sections, {st["questions"]} questions de lecture\2', s, flags=re.S)
    if k != 1:
        raise SystemExit(f"index.html : zone d'avancement {n} introuvable")
s, k = re.subn(r'(<p data-revision>).*?(</p>)',
               rf'\g<1>{revision["exercices"]} exercices sur les neuf façons de répondre, dont {revision["ecrites"]} réponses à écrire et à comparer avec un modèle.\2', s, flags=re.S)
if k != 1:
    raise SystemExit("index.html : description de la révision introuvable")
s, k = re.subn(r'(<p data-lexique>).*?(</p>)', rf'\g<1>{lexique["mots"]} mots du cours avec une définition courte. Cache les définitions pour te tester.\2', s, flags=re.S)
if k != 1:
    raise SystemExit("index.html : description du lexique introuvable")
s, k = re.subn(r'(<p data-cartes>).*?(</p>)', rf'\g<1>{cartes["cartes"]} cartes : les mots et les dates du cours, et les concepts du projet. Celles que tu rates reviennent plus vite.\2', s, flags=re.S)
if k != 1:
    raise SystemExit("index.html : description des cartes introuvable")
s, k = re.subn(r'(<span data-blanc>).*?(</span>)', rf'\g<1>{blanc["questions"]} questions sur les quatre périodes, un dossier de {blanc["documents"]} documents et un chronomètre. Prévois deux heures.\2', s, flags=re.S)
if k != 1:
    raise SystemExit("index.html : description de l'examen blanc introuvable")
open(accueil, "w", encoding="utf-8").write(s)
print("navigation et pied de page à jour")
