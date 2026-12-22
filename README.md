# Histoire du Québec et du Canada, 4e secondaire

Site de cours pour les élèves, publié avec GitHub Pages à partir de la branche `main`.
Site **statique** : HTML, CSS et JavaScript, sans dépendance externe.

## Modifier la matière

Le texte des quatre pages de période se trouve dans `contenu/periode-1.md` à
`periode-4.md`. Après une modification :

```bash
python3 tools/generer_site.py
```

Ne modifie pas `pages/periode-*.html` ni `pages/documents*.html` à la main : elles
sont réécrites à chaque fois.

| Dans le fichier | Résultat |
|---|---|
| `# Titre` | grande partie |
| `## ancre \| Titre \| Titre court` | section (le titre court va dans le sommaire) |
| `### a \| Énoncé` | connaissance au programme |
| `[[mot\|définition]]` | concept cliquable, ajouté au lexique |
| `fig: 1234 \| Légende` | document de la banque (numéro `fileid`), avec sa source |
| `doc: mots \| Texte du lien` | lien vers une recherche dans la banque |
| `q: choix @a b` | question; `@a b` indique les passages à relire après une erreur |
| `date: 1867 \| Texte` | ligne du temps |

Quatre types de questions : `choix`, `classer`, `ordre` et `trous`. Le plus simple est
de copier une question qui existe déjà.

**Contrôle automatique.** `data/programme.json` contient la liste des 219 connaissances
au programme. Le script s'arrête et dit laquelle manque si une connaissance n'est plus
traitée, si une image n'existe pas dans la banque ou si une question est mal écrite.

## Structure

```
contenu/       matière des quatre périodes (à modifier ici)
data/          programme.json (connaissances), repertoire_images.json (435 documents)
tools/         generer_site.py lance tout; gabarit.py contient la navigation et le pied de page
pages/         pages du site; methode, revision et projet sont écrites à la main
css/ js/       style.css, projet.css; main.js, lecture.js (questions et progression), projet.js
polices/       Barlow Condensed et Atkinson Hyperlegible Next (licence OFL)
gabarits/      cahier-equipe.pptx
```

La progression des élèves est gardée dans leur navigateur (`localStorage`). Rien n'est
envoyé ailleurs.

## Voir le site sur son ordinateur

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Documents d'époque

Les 435 documents viennent de RÉCITUS (Service national du RÉCIT de l'univers social) et
de ses partenaires. Les images sont affichées à partir de `documents.recitus.qc.ca`.
Toujours **indiquer la source** et respecter la **licence** de chaque document.

## Projet : cahier d'étude en réseaux de concepts

La page `pages/projet.html` guide les élèves pendant 4 périodes. Leur travail se fait
dans `gabarits/cahier-equipe.pptx`, qu'ils gardent dans leur OneDrive.

Deux boutons sont cachés tant que leur lien est vide. Pour les activer, colle les
adresses en haut de `js/projet.js`, dans `LIENS_PROJET` :

- `devoirTeams` : le lien du devoir Teams (une copie du cahier par équipe);
- `dossierClasse` : le dossier partagé avec tous les réseaux, pour la période 4.
