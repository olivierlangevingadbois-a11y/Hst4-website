"""Lexique du cours : contenu/lexique.md, une seule source pour toutes les pages.

Dans une page de période, un mot du lexique devient cliquable à deux endroits :
la première fois qu'il apparaît, et dans le passage qui l'explique.
"""
import re

from gabarit import PERIODES
from questions import erreur, lire, normaliser


class Mot:
    def __init__(self, chapitre, ligne):
        self.extra = ligne.startswith("+ ")
        champs = [c.strip() for c in ligne.lstrip("+ ").split("|")]
        if len(champs) != 4 or not (champs[0] and champs[1] and champs[3]):
            erreur(f"lexique : ligne mal formée : {ligne}")
        self.chapitre = chapitre
        self.nom, self.definition, formes, self.ref = champs
        self.titre = self.nom[0].upper() + self.nom[1:]
        self.formes = [f.strip() for f in formes.split(";") if f.strip()] or [self.nom]
        self.cle = re.sub(r"[^a-z0-9]+", "-", normaliser(self.nom)).strip("-")

    def __repr__(self):
        return self.nom


def charger():
    mots = {n: [] for n, *_ in PERIODES}
    chapitre = None
    for l in re.sub(r"<!--.*?-->", "", lire("contenu", "lexique.md"), flags=re.S).split("\n"):
        if l.startswith("# "):
            chapitre = l[2:].strip()
        elif l.strip():
            mots[chapitre].append(Mot(chapitre, l.strip()))
    for n, liste in mots.items():
        cles = [m.cle for m in liste]
        if len(set(cles)) != len(cles):
            erreur(f"lexique {n} : mot en double, {[c for c in cles if cles.count(c) > 1]}")
        liste.sort(key=lambda m: normaliser(m.nom))
    return mots


LEXIQUE = charger()


class Liens:
    """Pose les liens vers les définitions pendant la lecture d'un chapitre."""

    def __init__(self, n):
        self.mots = LEXIQUE[n]
        formes = {}
        for m in self.mots:
            for f in m.formes:
                formes[normaliser(f.replace("’", "'"))] = m
        self.formes = formes
        motif = "|".join(re.escape(f).replace("'", "['’]") for f in
                         sorted({f for m in self.mots for f in m.formes}, key=len, reverse=True))
        self.regle = re.compile(rf"(?<![\w-])(?:{motif})(?![\w-])", re.I)
        self.vus = set()
        self.expliques = set()

    def poser(self, texte, passage):
        def lien(m):
            mot = self.formes[normaliser(m.group(0).replace("’", "'"))]
            ici = mot.ref == passage and mot.cle not in self.expliques
            if not ici and mot.cle in self.vus:
                return m.group(0)
            self.vus.add(mot.cle)
            if mot.ref == passage:
                self.expliques.add(mot.cle)
            return f"[[{m.group(0)}|{mot.cle}]]"

        return self.regle.sub(lien, texte)

    def oublies(self):
        return [m for m in self.mots if m.cle not in self.expliques]
