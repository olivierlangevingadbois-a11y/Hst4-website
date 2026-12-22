#!/usr/bin/env python3
"""Fabrique pages/documents.html et documents-periode-1..4.html à partir de
data/repertoire_images.json. Ne pas modifier ces pages à la main."""
import collections
import json
import os
import re

from gabarit import PERIODES, RACINE, esc, page

SOURCE = os.path.join(RACINE, "data", "repertoire_images.json")


def clean(s):
    return re.sub(r"\s+", " ", s or "").strip()


def slug(s):
    # Ces ancres sont utilisées par methode.html et projet.html : ne pas changer la règle.
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def https(url):
    # éviter le contenu mixte (vignettes YouTube en http://)
    return (url or "").replace("http://", "https://")


def carte(e):
    video = e.get("type") == "video"
    cible = https(e.get("video_url") if video else e.get("image_url"))
    vignette = https(e.get("preview_url") or e.get("image_url"))
    titre = clean(e.get("title"))
    source = clean(e.get("image_source"))
    extrait = clean(e.get("excerpt"))
    # ne pas répéter le titre au début de l'extrait
    if extrait and titre and extrait.startswith(titre):
        extrait = extrait[len(titre):].strip(" :–-")
    h = [f'      <article class="doc-carte{" video" if video else ""}">',
         f'        <a class="vignette" href="{esc(cible)}" target="_blank" rel="noopener">',
         f'          <img loading="lazy" src="{esc(vignette)}" alt="{esc(e.get("alt") or titre)}" />',
         "        </a>",
         '        <div class="doc-corps">',
         f"          <h3>{esc(titre)}</h3>"]
    if source:
        h.append(f'          <p class="doc-source">{esc(source)}</p>')
    if extrait:
        h.append(f'          <p class="doc-extrait">{esc(extrait)}</p>')
    h += ["        </div>", "      </article>"]
    return "\n".join(h)


def ecrire(nom, contenu):
    with open(os.path.join(RACINE, "pages", nom), "w", encoding="utf-8") as f:
        f.write(contenu)


def generer():
    donnees = json.load(open(SOURCE, encoding="utf-8"))
    comptes = {}
    for n, titre, annees, _, _ in PERIODES:
        dossiers = collections.OrderedDict()
        for e in donnees:
            if e.get("period") == f"Période {n}":
                dossiers.setdefault(clean(e.get("dossier")) or "Autres documents", []).append(e)
        total = sum(map(len, dossiers.values()))
        comptes[n] = total
        options = "\n".join(f'        <option value="{slug(d)}">{esc(d)}</option>' for d in dossiers)
        liste = "\n".join(f'        <li><a href="#{slug(d)}">{esc(d)}</a> ({len(items)})</li>' for d, items in dossiers.items())
        sections = "\n".join(
            f'    <section class="dossier" id="{slug(d)}">\n'
            f'      <h2>{esc(d)} <span class="compte-docs">({len(items)})</span></h2>\n'
            '      <div class="doc-grid">\n' + "\n".join(map(carte, items)) + "\n      </div>\n    </section>"
            for d, items in dossiers.items())
        i = int(n)
        prec = (f'<a href="documents-periode-{i-1}.html"><span class="sens">Période précédente</span> Documents {PERIODES[i-2][2]}</a>'
                if i > 1 else '<a href="documents.html"><span class="sens">Retour</span> Tous les documents</a>')
        suiv = (f'<a class="suivant" href="documents-periode-{i+1}.html"><span class="sens">Période suivante</span> Documents {PERIODES[i][2]}</a>'
                if i < 4 else '<a class="suivant" href="methode.html"><span class="sens">Pour les analyser</span> Méthode</a>')
        corps = f"""  <div class="entete-periode">
    <div class="contenu">
      <p class="fil-ariane"><a href="documents.html">Documents d'époque</a></p>
      <span class="annees">{annees}</span>
      <h1>{esc(titre)}</h1>
    </div>
  </div>

  <main id="contenu-principal" class="contenu page-banque">
    <p>{total} documents. Clique sur une image pour la voir en grand et lire sa source. Pour le contexte, va lire <a href="periode-{n}.html">la matière de cette période</a>.</p>

    <div class="barre-recherche" role="search">
      <input type="search" id="recherche-docs" placeholder="Chercher : usine, Riel, caricature…"
             aria-label="Rechercher un document par mots-clés" />
      <select id="filtre-dossier" aria-label="Filtrer par dossier">
        <option value="">Tous les dossiers</option>
{options}
      </select>
      <span class="compte-resultats" role="status"></span>
    </div>

    <nav class="encadre" aria-label="Liste des dossiers">
      <span class="titre-encadre">Dossiers</span>
      <ul class="liste-dossiers">
{liste}
      </ul>
    </nav>

{sections}

    <nav class="nav-periodes" aria-label="Navigation entre les périodes">
      {prec}
      {suiv}
    </nav>
  </main>"""
        ecrire(f"documents-periode-{n}.html", page(
            f"Documents d'époque, {annees} | Histoire, 4e secondaire",
            f"Photos, gravures, caricatures, cartes et vidéos de la période {annees}, à analyser en classe.",
            corps, actif="documents", periode=n, classe=f"p{n}"))
        print(f"documents-periode-{n}.html : {total} documents")

    chapitres = "\n".join(f"""      <li class="p{n}">
        <span class="annees">{annees}</span>
        <h2><a href="documents-periode-{n}.html">{esc(titre)}</a></h2>
        <p>{comptes[n]} documents</p>
      </li>""" for n, titre, annees, _, _ in PERIODES)
    ecrire("documents.html", page(
        "Documents d'époque | Histoire du Québec et du Canada, 4e secondaire",
        "Banque de documents historiques (photos, gravures, caricatures, cartes, vidéos) classés par période.",
        f"""  <div class="entete-periode">
    <div class="contenu">
      <h1>Documents d'époque</h1>
    </div>
  </div>

  <main id="contenu-principal" class="contenu page-banque">
    <p>{sum(comptes.values())} photos, gravures, caricatures, cartes et vidéos pour pratiquer l'analyse de documents. Ils viennent de RÉCITUS (Service national du RÉCIT de l'univers social) et de ses partenaires, et chacun indique sa source.</p>

    <ol class="chapitres" style="margin-top:2rem">
{chapitres}
    </ol>
  </main>""", actif="documents"))
    print(f"documents.html : {sum(comptes.values())} documents")
    return comptes


if __name__ == "__main__":
    generer()
