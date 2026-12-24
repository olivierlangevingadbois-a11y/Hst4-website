"""Gabarit commun à toutes les pages : <head>, barre d'outils, frise des périodes, pied de page.

Modifier la navigation ici, puis lancer : python3 tools/generer_site.py
"""
import html
import os
import re

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PERIODES = [
    # numéro, titre complet, années, année de départ, nom court (frise)
    ("1", "La formation du régime fédéral canadien", "1840–1896", "1840", "Régime fédéral"),
    ("2", "Les nationalismes et l'autonomie du Canada", "1896–1945", "1896", "Nationalismes"),
    ("3", "La modernisation du Québec et la Révolution tranquille", "1945–1980", "1945", "Modernisation"),
    ("4", "Les choix de société dans le Québec contemporain", "1980 à nos jours", "1980", "Choix de société"),
]

OUTILS = [("documents", "Documents"), ("methode", "Méthode"), ("revision", "Révision"), ("lexique", "Lexique"), ("projet", "Projet")]


def esc(s):
    return html.escape(s or "", quote=True)


def entete(actif="", periode="", dans_pages=True):
    """Barre du haut et frise. actif : documents, methode, revision, lexique, projet. periode : 1 à 4."""
    racine = "../" if dans_pages else ""
    pages = "" if dans_pages else "pages/"

    def courant(oui):
        return ' aria-current="page"' if oui else ""

    outils = "\n".join(
        f'        <a href="{pages}{cle}.html"{courant(cle == actif)}>{nom}</a>' for cle, nom in OUTILS
    )
    segments = "\n".join(
        f'    <a class="p{n}" href="{pages}periode-{n}.html"'
        + (courant(True) if n == periode and not actif else ' data-courant="1"' if n == periode else "")
        + f'><span class="an">{debut}</span> <span class="nom">{court}</span></a>'
        for n, _, _, debut, court in PERIODES
    )
    return f"""<header class="site-header">
    <div class="barre">
      <a class="marque" href="{racine}index.html">Histoire du Québec et du Canada <span>4<sup>e</sup> secondaire</span></a>
      <nav class="outils" aria-label="Outils">
{outils}
      </nav>
    </div>
  </header>
  <nav class="frise" aria-label="Les quatre périodes">
{segments}
  </nav>"""


def pied(dans_pages=True):
    racine = "../" if dans_pages else ""
    pages = "" if dans_pages else "pages/"
    periodes = "\n".join(
        f'        <li><a href="{pages}periode-{n}.html">{esc(titre)}</a> <span>{annees}</span></li>'
        for n, titre, annees, _, _ in PERIODES
    )
    return f"""<footer class="site-footer">
    <div class="pied">
      <nav aria-label="Périodes">
        <h2>Les périodes</h2>
        <ul>
{periodes}
        </ul>
      </nav>
      <nav aria-label="Outils de travail">
        <h2>Les outils</h2>
        <ul>
          <li><a href="{pages}documents.html">Documents d'époque</a></li>
          <li><a href="{pages}methode.html">Méthode et opérations intellectuelles</a></li>
          <li><a href="{pages}revision.html">Révision</a></li>
          <li><a href="{pages}examen-blanc.html">Examen blanc</a></li>
          <li><a href="{pages}lexique.html">Lexique</a></li>
          <li><a href="{pages}cartes.html">Cartes éclair</a></li>
          <li><a href="{pages}projet.html">Projet : cahier d'étude</a></li>
        </ul>
      </nav>
    </div>
    <p class="copyright">Cours d’histoire du Québec et du Canada, 4<sup>e</sup> secondaire, <span class="annee-courante">2026</span>. Documents : RÉCITUS et ses partenaires. Illustrations des en-têtes générées par IA.</p>
  </footer>"""


def page(titre, description, corps, actif="", periode="", classe="", scripts=("main.js",)):
    """Page complète située dans pages/."""
    balises = "\n".join(f'  <script src="../js/{s}"></script>' for s in scripts)
    attr = f' class="{classe}"' if classe else ""
    return f"""<!DOCTYPE html>
<html lang="fr-CA">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{esc(titre)}</title>
  <meta name="description" content="{esc(description)}" />
  <meta property="og:title" content="{esc(titre)}" />
  <meta property="og:description" content="{esc(description)}" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="fr_CA" />
  <link rel="icon" type="image/svg+xml" href="../images/favicon.svg" />
  <link rel="preload" href="../polices/barlow-condensed-600.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="../css/style.css" />
</head>
<body{attr}>
  <a class="evitement" href="#contenu-principal">Aller au contenu</a>
  {entete(actif, periode)}

{corps}

  {pied()}

{balises}
</body>
</html>
"""


def maj_page_fixe(chemin, actif="", dans_pages=True):
    """Remplace la navigation et le pied de page d'une page écrite à la main."""
    complet = os.path.join(RACINE, chemin)
    s = open(complet, encoding="utf-8").read()
    s = re.sub(r'<header class="site-header">.*?</header>(\s*<nav class="frise".*?</nav>)?',
               lambda _: entete(actif, "", dans_pages), s, count=1, flags=re.S)
    s = re.sub(r'<footer class="site-footer">.*?</footer>', lambda _: pied(dans_pages), s, count=1, flags=re.S)
    open(complet, "w", encoding="utf-8").write(s)
