# Histoire du Québec et du Canada — Secondaire 4

Site web de cours pour le programme d'**Histoire du Québec et du Canada de 4ᵉ secondaire**
(de 1840 à aujourd'hui), destiné aux élèves et publié sur
[courshistoire.com](https://www.courshistoire.com).

## Contenu

Le site couvre les **quatre périodes** du programme du ministère de l'Éducation :

1. **La formation du régime fédéral canadien** (1840–1896)
2. **Les nationalismes et l'autonomie du Canada** (1896–1945)
3. **La modernisation du Québec et la Révolution tranquille** (1945–1980)
4. **Les choix de société dans le Québec contemporain** (1980 à aujourd'hui)

S'ajoutent une page de **méthode historique** et une page de **quiz de révision**
interactifs.

## Structure du projet

```
.
├── index.html                   Page d'accueil
├── pages/
│   ├── periode-1.html           Notes de cours 1840–1896
│   ├── periode-2.html           Notes de cours 1896–1945
│   ├── periode-3.html           Notes de cours 1945–1980
│   ├── periode-4.html           Notes de cours 1980 à aujourd'hui
│   ├── documents.html           Hub des dossiers documentaires
│   ├── documents-periode-1.html Galerie de documents (124)
│   ├── documents-periode-2.html Galerie de documents (112)
│   ├── documents-periode-3.html Galerie de documents (119)
│   ├── documents-periode-4.html Galerie de documents (80)
│   ├── methode.html             Méthode historique
│   ├── revision.html            Quiz de révision interactifs
│   └── projet.html              Projet d'équipe : cahier d'étude en réseaux
├── css/
│   └── style.css                Feuille de style (responsive)
├── js/
│   └── main.js                  Menu mobile, quiz, année dynamique
├── images/
│   └── hero.svg                 Image de bannière
├── data/
│   └── repertoire_images.json   Source des 435 documents (RÉCITUS)
└── tools/
    └── generer_documents.py     Génère les pages de galerie depuis le JSON
```

## Dossiers documentaires (galeries générées)

Les pages `pages/documents-periode-*.html` et `pages/documents.html` sont
**générées automatiquement** à partir de `data/repertoire_images.json` (435 documents
issus de RÉCITUS — Service national du RÉCIT de l'univers social — et partenaires).
Les images sont affichées directement depuis `documents.recitus.qc.ca` (aucun fichier
n'est copié dans le dépôt). Pour régénérer après une mise à jour du JSON :

```bash
python3 tools/generer_documents.py
```

## Projet : cahier d'étude en réseaux de concepts

La page `pages/projet.html` guide les élèves pendant 4 périodes. Elle utilise
`css/projet.css` et `js/projet.js`. Le travail des élèves se fait dans
`gabarits/cahier-equipe.pptx`, qu'ils gardent dans leur OneDrive : le site
n'envoie ni n'enregistre aucune donnée d'élève.

Deux boutons sont cachés tant que leur lien est vide. Pour les activer, colle les
adresses en haut de `js/projet.js`, dans `LIENS_PROJET` :

- `devoirTeams` : le lien du devoir Teams (une copie du cahier par équipe);
- `dossierClasse` : le dossier partagé avec tous les réseaux, pour la période 4.

## Technologies

Site **statique** : HTML5, CSS3 et JavaScript sans dépendance externe. Il peut être
servi par n'importe quel hébergeur de fichiers statiques.

## Développement local

Aucune compilation n'est nécessaire. Pour prévisualiser localement :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Illustrations des pages de notes

Chaque page de notes (`pages/periode-*.html`) contient des `<figure>` illustrées par
des images de RÉCITUS, avec **légende et mention de source** (auteur, dépôt d'archives
et licence) dans le `<figcaption>`. Pour remplacer ou ajouter une image, modifie le
`src` (un lien `documents.recitus.qc.ca/...?fileid=NNNN`) et la légende.

> ⚠️ Toujours **créditer la source** et respecter la **licence** de chaque document.

## Pistes d'amélioration

- Ajouter des cartes historiques et des GIF/images d'archives de BAnQ (voir ci-dessus).
- Enrichir les quiz et ajouter un calcul de score.
- Ajouter des fiches PDF imprimables par période.
- Compléter les encadrés « Façon de répondre » de la page Méthode pour chaque opération intellectuelle.
