#!/usr/bin/env python3
"""Fabrique pages/lexique.html à partir de contenu/lexique.md (format : tools/lexique.py)."""
import os

from gabarit import PERIODES, RACINE, esc, page
from lexique import LEXIQUE
from questions import Redacteur


def generer():
    r = Redacteur()
    total = sum(len(v) for v in LEXIQUE.values())
    sections = []
    for n, titre, annees, _, _ in PERIODES:
        mots = "\n".join(
            f'<div class="entree" id="mot-{n}-{m.cle}"><dt>{r.ligne(m.titre)}</dt>\n'
            f'<dd><span class="definition">{r.ligne(m.definition)}</span> <a href="periode-{n}.html#{m.ref}" aria-label="Lire dans le cours : {esc(m.nom)}">Lire dans le cours</a></dd></div>'
            for m in LEXIQUE[n])
        sections.append(f'<section class="chapitre-lexique" id="chapitre-{n}" data-n="{n}">\n<h2>Chapitre {n} : {r.ligne(titre)} <span class="quand">{annees}</span></h2>\n'
                        f'<dl class="glossaire">\n{mots}\n</dl>\n</section>')
    filtres = '<button type="button" data-n="" aria-pressed="true">Tous</button>' + "".join(
        f'<button type="button" data-n="{n}" aria-pressed="false">Chapitre {n}</button>' for n, *_ in PERIODES)
    html = f"""  <div class="entete-periode">
    <div class="contenu">
      <h1>Lexique</h1>
      <p class="accroche">Les {total} mots à maîtriser, chapitre par chapitre. Chaque définition renvoie au passage du cours qui l’explique.</p>
      <p class="entete-actions"><a class="btn" href="cartes.html">Réviser avec les cartes éclair</a></p>
    </div>
  </div>

  <main id="contenu-principal" class="contenu page-lexique lecture">
    <div class="outils-lexique" hidden>
      <div class="barre-recherche" role="search">
        <input type="search" id="recherche-mot" placeholder="Chercher un mot : tutelle, krach…" aria-label="Chercher un mot du lexique" autocomplete="off" />
      </div>
      <div class="filtres" role="group" aria-label="Choisir un chapitre">
        {filtres}
        <button type="button" class="imprimer">Imprimer</button>
      </div>
      <p class="mode-test"><button type="button" class="btn-petit clair cacher" aria-pressed="false">Cacher les définitions pour me tester</button> <span class="compte-resultats" role="status"></span></p>
    </div>

{chr(10).join(sections)}
  </main>"""
    with open(os.path.join(RACINE, "pages", "lexique.html"), "w", encoding="utf-8") as f:
        f.write(page("Lexique | Histoire, 4e secondaire",
                     f"Les {total} mots importants d’histoire du Québec et du Canada, 4e secondaire, avec une définition courte et le passage du cours à lire.",
                     html, actif="lexique", scripts=("main.js", "lexique.js")))
    print(f"lexique.html : {total} mots " + str({n: len(v) for n, v in LEXIQUE.items()}))
    return {"mots": total}


if __name__ == "__main__":
    generer()
