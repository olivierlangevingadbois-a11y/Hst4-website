# Plan de mise à niveau du site

> **Comment reprendre le travail** (si la session est interrompue) :
> branche `claude/keen-volta-m2nq66` · chaque étape = 1 commit · cocher la case
> de l'étape dans ce fichier **dans le même commit** que l'étape elle-même.
> Les pages `documents*.html` sont GÉNÉRÉES : modifier `tools/generer_documents.py`
> puis relancer `python3 tools/generer_documents.py` (ne pas éditer ces pages à la main).
> ⛔ Contrainte permanente : n'utiliser QUE des documents libres de droits
> (domaine public ou Creative Commons) correctement attribués. Les documents
> de la banque proviennent de RÉCITUS. Ne jamais intégrer de document dont la
> licence est inconnue (sites d'images repartagées) ni de matériel d'évaluation
> sous restriction : vérifier la source AVANT d'ajouter une image.

## État d'avancement

- [x] **Étape 0 — Ce plan** : commit du plan de mise à niveau.
- [x] **Étape 1 — Moteur de quiz v2** (`js/main.js`, `css/style.css`, `pages/revision.html`) :
  compteur de score par série, barre de progression, mélange des choix à l'affichage,
  bouton « Recommencer », meilleur score conservé (`localStorage`), un seul essai
  compté par question.
- [x] **Étape 2 — Banque de documents : recherche + visionneuse**
  (`tools/generer_documents.py` puis régénération, `js/main.js`, `css/style.css`) :
  champ de recherche par mots-clés + filtre par dossier sur chaque page de période;
  visionneuse (lightbox) avec légende et navigation clavier au lieu d'ouvrir
  l'image brute dans un nouvel onglet.
- [x] **Étape 3 — Pratique de réponse longue** (`pages/revision.html` ou nouvelle page) :
  2-3 questions à développement par période (reformulées, jamais copiées), avec
  démarche par étapes et réponse modèle repliable (`<details>`) pour l'autocorrection.
- [x] **Étape 4 — Maillage des pages de période** (`pages/periode-*.html`) :
  encarts « Pratique cette période » (liens vers documents filtrés + quiz),
  styles d'impression pour réviser sur papier.
- [x] **Étape 5 — Accessibilité et confort** (`css/style.css`, toutes pages) :
  lien d'évitement « Aller au contenu », états `:focus-visible`,
  `prefers-reduced-motion`, contrastes vérifiés, favicon SVG, page `404.html`.
- [x] **Étape 6 — SEO / partage** : balises Open Graph sur toutes les pages
  (générateur inclus). `robots.txt` bloque volontairement l'indexation tant que
  le site doit rester discret (voir le fichier pour le rouvrir); pas de sitemap
  d'ici là.
- [x] **Étape 7 — Contrôle qualité final** : vérification des liens internes,
  imbrication HTML, poids des images; mise à jour de la description du PR #1.

- [x] **Étape 8 — Quiz par OI selon les recettes** (`pages/revision.html`) :
  3 questions par opération intellectuelle (27 au total), chacune construite sur
  la « façon de répondre » de la page Méthode (recettes : « est : », « parce que : »,
  « cela entraîne », « tandis que », « en accord/désaccord concernant », etc.),
  organisées en 9 séries avec leur propre tableau de bord.
- [x] **Étape 9 — Matière des chapitres selon le programme ministériel**
  (`pages/periode-1..4.html`) : combler les manques par rapport aux précisions des
  connaissances du programme HQC de 4e secondaire (voir liste des manques dans le
  commit de l'étape).
- [x] **Étape 10 — Images d'illustration** : prompts fournis à l'utilisateur pour
  génération externe (bannières de période stylisées, schémas). Ne JAMAIS générer
  de fausses « photos historiques » : les documents d'époque viennent de la banque.
  Intégration au retour des fichiers.

- [x] **Étape 11 : projet « Notre cahier d'étude »** (`pages/projet.html`,
  `css/projet.css`, `js/projet.js`, `gabarits/cahier-equipe.pptx`) : consignes par
  période, 12 fiches de départ, atelier de réseau, références APA. Lien direct vers
  une recherche dans la banque de documents (`?q=mots`). Ne jamais publier les
  corrigés ou le guide de l'enseignant dans ce dépôt : le site est public.

- [x] **Étape 12 : matière complète et lecture interactive** (`contenu/`,
  `data/programme.json`, `tools/generer_periodes.py`, `js/lecture.js`) : les 219
  connaissances au programme sont traitées, avec un contrôle automatique qui remplace
  la vérification à l'œil de l'étape 9. 98 questions dans le texte (choix, classer,
  ordre, trous), définitions cliquables, progression gardée dans le navigateur.
- [x] **Étape 13 : nouveau visuel** (`css/style.css`, `tools/gabarit.py`) : couleurs
  tirées des illustrations, frise des quatre périodes toujours visible, polices
  hébergées dans le dépôt. `python3 tools/generer_site.py` régénère tout le site.

- [x] **Étape 14 : révision refaite** (`contenu/revision.md`,
  `tools/generer_revision.py`, `tools/questions.py`, `js/questions.js`,
  `js/revision.js`) : remplace les étapes 1, 3 et 8. Dix ateliers (reconnaître la
  consigne, puis un par opération), 63 exercices et 67 questions (68 et 72 depuis
  l'étape 18), les quatre périodes dans chaque atelier. Réponses à écrire avec repérage de la recette, chaînes de
  causalité, dossiers avec intrus, cartes, série mélangée. Un seul moteur de questions
  pour tout le site.

- [x] **Étape 15 : lexique et mini-examens** (`contenu/lexique.md`,
  `contenu/examen-1..4.md`, `tools/lexique.py`, `tools/generer_lexique.py`,
  `tools/generer_examens.py`, `js/lexique.js`, `js/examen.js`) : 194 définitions, dont
  les 166 mots de la liste de l'enseignant, cliquables dans le cours et réunies sur une
  page avec recherche. Un mini-examen original par chapitre : 8 documents, 10 questions,
  30 points, l'opération suggérée à chaque question et la correction à la fin.
- [x] **Étape 16 : page Projet et cartes éclair** (`contenu/projet.md`,
  `tools/generer_projet.py`, `tools/generer_cartes.py`, `js/cartes.js`, `js/projet.js`) :
  chaque réalité a ses questions de recherche, ses dates et huit concepts définis, que
  l'élève classe dans une branche et copie dans le cahier d'équipe. 357 cartes éclair
  (mots, dates, concepts du projet) avec répétition espacée. Page Projet corrigée pour
  le téléphone.
- [x] **Étape 17 : examen blanc** (`contenu/examen-blanc.md`, `tools/generer_examens.py`,
  `js/examen.js`) : examen de pratique original sur les quatre périodes. 20 documents,
  20 questions, 60 points, le même poids pour chaque période. L'opération est cachée
  jusqu'à la correction. Chronomètre de 2 h ou 2 h 40 avec pause, résultat par période et
  par opération, version à imprimer.
- [x] **Étape 18 : équilibre entre écrits et visuels** (`contenu/examen-*.md`,
  `contenu/revision.md`, `tools/questions.py`, `js/main.js`) : 10 documents visuels sur 20
  dans l'examen blanc, 4 sur 8 dans chaque mini-examen, 30 sur 77 dans la révision. Les
  scripts s'arrêtent si l'un des deux types passe sous le tiers. Cinq exercices ajoutés pour
  lire une carte, une caricature, une affiche. Bouton « Agrandir » avec zoom, description à
  la place d'une image qui ne se charge pas, dossier imprimé sur deux colonnes.

## Idées pour la suite

Rien n'est commencé. À choisir avant de commencer.

- **Étudier** : plan d'étude avant l'examen de fin d'année; deuxième version de l'examen
  blanc, avec d'autres documents.
- **Enseigner** : bilan que l'élève copie dans Teams; lien direct vers un exercice;
  mode projection pour la classe. Les corrigés restent hors du dépôt.
- **Matière** : frise des quatre périodes à parcourir par thème; fils conducteurs
  (Premiers Peuples et Inuits, femmes, langue); rappel de la 3e secondaire.
- **Documents** : méthode pour critiquer une source; vérification régulière des images
  de RÉCITUS.
- **Accessibilité** : lecture à voix haute; taille du texte et contraste au choix.
- **Technique** : consultation sans réseau; contrôles automatiques à chaque
  modification; indexation par Google.

## Notes de contexte

- 435 documents dans la banque (`data/repertoire_images.json`), tous d'origine
  RÉCITUS (domaine public ou Creative Commons, attribution complète).
- 98 questions dans les pages de période, 72 dans `pages/revision.html`, 40 dans les
  mini-examens et 20 dans l'examen blanc.
- Le site est servi par GitHub Pages; la mise en privé se fait dans les
  réglages GitHub (hors de portée des outils de cette session).
