# Histoire du Québec et du Canada, 4e secondaire

Site de cours pour les élèves, publié avec GitHub Pages à partir de la branche `main`.
Site **statique** : HTML, CSS et JavaScript, sans dépendance externe.

## Modifier la matière

Le texte des quatre pages de période se trouve dans `contenu/periode-1.md` à
`periode-4.md`, les exercices de la page Révision dans `contenu/revision.md`, les
mini-examens dans `contenu/examen-1.md` à `examen-4.md`, l'examen blanc dans
`contenu/examen-blanc.md`, les définitions dans
`contenu/lexique.md` et les fiches du projet dans `contenu/projet.md`. Après une
modification :

```bash
python3 tools/generer_site.py
```

Ne modifie pas à la main `pages/periode-*.html`, `mini-examen-*.html`, `examen-blanc.html`,
`revision.html`, `lexique.html`, `cartes.html` ni `documents*.html` : elles sont réécrites à chaque fois.
Dans `projet.html`, seules les 12 fiches sont réécrites, entre `fiches:debut` et
`fiches:fin`.

| Dans le fichier | Résultat |
|---|---|
| `# Titre` | grande partie |
| `## ancre \| Titre \| Titre court` | section (le titre court va dans le sommaire) |
| `### a \| Énoncé` | connaissance au programme |
| `fig: 1234 \| Légende` | document de la banque (numéro `fileid`), avec sa source |
| `doc: mots \| Texte du lien` | lien vers une recherche dans la banque |
| `q: choix @a b` | question; `@a b` indique les passages à relire après une erreur |
| `date: 1867 \| Texte` | ligne du temps |

Quatre types de questions : `choix`, `classer`, `ordre` et `trous`. Le plus simple est
de copier une question qui existe déjà.

**Contrôle automatique.** `data/programme.json` contient la liste des 219 connaissances
au programme. Le script s'arrête et dit laquelle manque si une connaissance n'est plus
traitée, si une image n'existe pas dans la banque ou si une question est mal écrite.

## Ajouter ou corriger une définition

Une ligne par mot dans `contenu/lexique.md`, sous le numéro de son chapitre :

```
Mot | Définition | formes à reconnaître dans le texte (facultatif) | passage du cours
```

Le mot devient cliquable la première fois qu'il apparaît dans le chapitre, et il s'ajoute
à la page Lexique. Un `+` au début indique un mot qui ne vient pas de la liste de base.
Le script s'arrête si un mot est absent du passage indiqué.

## Cartes éclair

`pages/cartes.html` n'a pas de contenu à elle : les cartes viennent du lexique, des
lignes `date:` des périodes et des concepts du projet. Corrige le texte à la source,
puis relance le script. Une carte ratée revient dans la même série, puis le lendemain;
une carte sue revient après 2, 4, 8 et 16 jours (`DELAIS`, en haut de `js/cartes.js`).

Lien direct vers un paquet : `cartes.html#chapitre-2` ou `cartes.html#projet`.

## Modifier un mini-examen ou l'examen blanc

Chaque fichier `contenu/examen-N.md` contient un dossier de 8 documents, puis 10 questions
qui valent 30 points et couvrent les neuf opérations :

```
q: type | points | opération (1 à 9) | passages à relire | documents à consulter
```

Dans une réponse écrite, `* 2 | Texte` est un critère de 2 points que l'élève vérifie
lui-même. Le script s'arrête si le total n'est pas de 30, si une opération manque ou si
une réponse modèle ne suit pas sa recette. Quand une question change, les réponses déjà
gardées sur les appareils des élèves pour ce mini-examen sont effacées.

L'examen blanc (`contenu/examen-blanc.md`) s'écrit de la même façon, avec 20 documents et
20 questions qui valent 60 points. Le passage à relire commence par le numéro de la période
(`3:syndicats-a`). Le script s'arrête si les quatre périodes n'ont pas le même poids. Le nom
de l'opération reste caché jusqu'à la correction. La durée du chronomètre (120 minutes, plus
le tiers de temps) est dans `minutes`, dans `tools/generer_examens.py`.

Les bonnes réponses se trouvent dans le code de la page : c'est un outil de pratique, pas
une évaluation notée.

### Documents écrits et documents visuels

Vise la moitié de documents visuels (image, affiche, caricature, carte, graphique, tableau).
Le script affiche le compte de chaque dossier et s'arrête si les écrits ou les visuels
passent sous le tiers. La même règle vaut pour l'ensemble de la page Révision.

```
fig: 932 | Titre du document | Description de l'image | Note affichée sous le titre
```

Les deux derniers champs sont facultatifs. La description est lue aux élèves qui ne voient
pas l'image, et elle s'affiche si l'image ne se charge pas : elle dit ce qu'on voit, sans
donner la réponse. La note sert à traduire les mots anglais ou à préciser un détail.

## Modifier la révision

`contenu/revision.md` contient un atelier par opération intellectuelle. Les questions
s'écrivent comme dans les pages de période, avec quelques éléments de plus :

| Dans le fichier | Résultat |
|---|---|
| `# oi-4 \| 4 \| Titre \| fiche \| Question courte` | atelier (la fiche est l'ancre de la page Méthode) |
| `recette: Texte + cle:Texte + rouge:Texte` | recette de réponse (`cle:` en jaune, `rouge:` en rouge) |
| `piege: Texte` | mise en garde au début de l'atelier |
| `ex: 2 \| Titre \| 2:guerre-1-c` | exercice de la période 2, avec le passage du cours à relire |
| `cit: Titre \| « Citation » \| Source` | citation; elle doit exister mot pour mot dans la banque |
| `texte:`, `fig:`, `tab:`, `graph:` | résumé, image de la banque, tableau, graphique à barres |
| `q: docs` | choisir les bons documents dans un dossier |
| `q: chaine` | placer des maillons dans l'ordre (`0.` pour un intrus) |
| `q: carte canada` ou `q: carte quebec` | cliquer sur le bon endroit |
| `q: rediger` | réponse écrite : `?` élément repéré, `=` modèle, `*` à cocher |

Le script s'arrête si une citation est modifiée, si un renvoi au cours n'existe pas, si
un atelier oublie une période ou si une réponse modèle ne suit pas sa propre recette.

## Structure

```
contenu/       matière, lexique, examens de pratique, révision et fiches du projet (à modifier ici)
data/          programme.json (connaissances), repertoire_images.json (435 documents), cartes.json
tools/         generer_site.py lance tout; gabarit.py contient la navigation et le pied de page
pages/         pages du site; methode est écrite à la main, projet aussi, sauf ses 12 fiches
css/ js/       style.css, projet.css; questions.js (tous les types de questions), lecture.js
               (pages de période), examen.js (examens de pratique), revision.js (ateliers), lexique.js,
               cartes.js, main.js, projet.js
polices/       Barlow Condensed et Atkinson Hyperlegible Next (licence OFL)
gabarits/      cahier-equipe.pptx
```

La progression des élèves, leurs cartes éclair, leurs concepts du projet et leurs réponses
aux examens de pratique sont gardés dans leur navigateur (`localStorage`). Les brouillons de
la page Révision disparaissent à la fermeture de l'onglet (`sessionStorage`). Rien n'est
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

Les cartes viennent de Natural Earth (domaine public).

## Projet : cahier d'étude en réseaux de concepts

La page `pages/projet.html` guide les élèves pendant 4 périodes. Leur travail se fait
dans `gabarits/cahier-equipe.pptx`, qu'ils gardent dans leur OneDrive.

Les 12 fiches (questions de recherche, dates, huit concepts définis, sources) sont dans
`contenu/projet.md`. Un concept reprend la définition du lexique (`* déficit = Mot du
lexique`) ou a la sienne (`* déficit | Définition | passage du cours`). Le format complet
est décrit au début de `tools/generer_projet.py`.

Deux boutons sont cachés tant que leur lien est vide. Pour les activer, colle les
adresses en haut de `js/projet.js`, dans `LIENS_PROJET` :

- `devoirTeams` : le lien du devoir Teams (une copie du cahier par équipe);
- `dossierClasse` : le dossier partagé avec tous les réseaux, pour la période 4.
