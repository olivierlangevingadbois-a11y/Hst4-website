#!/usr/bin/env python3
"""Régénère tout le site : python3 tools/generer_site.py

1. pages de période      (contenu/periode-N.md, data/programme.json)
2. banque de documents   (data/repertoire_images.json)
3. navigation et pied de page des pages écrites à la main (tools/gabarit.py)
"""
import os
import re

import generer_documents
import generer_periodes
from gabarit import RACINE, maj_page_fixe

stats = generer_periodes.generer()
generer_documents.generer()

for chemin, actif, dans_pages in [("index.html", "", False), ("404.html", "", False),
                                  ("pages/methode.html", "methode", True),
                                  ("pages/revision.html", "revision", True),
                                  ("pages/projet.html", "projet", True)]:
    maj_page_fixe(chemin, actif, dans_pages)

# Accueil : nombre de sections et de questions par période
accueil = os.path.join(RACINE, "index.html")
s = open(accueil, encoding="utf-8").read()
for n, st in stats.items():
    s, k = re.subn(rf'(<p class="avancement" data-avancement="{n}">).*?(</p>)',
                   rf'\g<1>{st["sections"]} sections, {st["questions"]} questions de lecture\2', s, flags=re.S)
    if k != 1:
        raise SystemExit(f"index.html : zone d'avancement {n} introuvable")
open(accueil, "w", encoding="utf-8").write(s)
print("navigation et pied de page à jour")
