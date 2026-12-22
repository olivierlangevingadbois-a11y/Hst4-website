#!/usr/bin/env python3
"""Fabrique pages/mini-examen-1..4.html à partir de contenu/examen-1..4.md.

Le dossier vient en premier, avec les mêmes lignes que contenu/revision.md :
  cit:, texte:, fig:, tab: (« Titre | Source » puis le tableau), graph:

Puis les dix questions :
  q: type | points | opération (1 à 9) | passages à relire | documents à consulter
  (énoncé et réponses : voir tools/questions.py)
Dans « q: rediger », il n'y a pas de pastilles. Chaque critère vaut des points :
  * 2 | Critère que l'élève vérifie dans sa réponse

Le script s'arrête si le total n'est pas de 30 points, si une des neuf
opérations manque, si les critères ne donnent pas le total de la question ou
si une réponse modèle ne suit pas la recette de son opération.
"""
import hashlib
import os
import random
import re

from gabarit import PERIODES, RACINE, page
from generer_revision import PROGRAMME, Revision
from questions import erreur, lire

TOTAL = 30
CONSIGNES = {
    "choix": "Choisis la bonne réponse.",
    "classer": "Choisis une case pour chaque élément.",
    "ordre": "Clique sur les événements, du plus ancien au plus récent. Clique de nouveau pour en retirer un.",
    "docs": "Choisis tous les bons documents. Un document de trop fait perdre des points.",
    "chaine": "Choisis trois maillons, dans l’ordre. Il y a deux intrus.",
    "rediger": "Écris ta réponse.",
}
MOTS_CLES = {"2": ["est :"], "4": ["parce que :"], "6": ["tandis qu"], "7": ["concernant"], "9": ["est :", "parce que :"]}


def ateliers():
    """Nom, recette et fiche de chaque opération, pris dans contenu/revision.md."""
    t = lire("contenu", "revision.md")
    return {num: {"titre": titre.strip(), "fiche": fiche.strip(), "recette": recette}
            for num, titre, fiche, recette in
            re.findall(r"^# oi-\d \| (\d) \| (.+?) \| (.+?) \| .+?$.*?^recette: (.+?)$", t, flags=re.M | re.S)}


class Examen(Revision):
    docs_partiels = True

    def __init__(self, n):
        super().__init__()
        self.n = n
        self.docs = []
        self.titres = []
        self.questions = []

    # ---------- réponses ----------
    def _choix(self, ident, corps, hasard, titres, longue):
        options = corps[1:]
        hasard.shuffle(options)
        return super()._choix(ident, [corps[0]] + options, hasard, titres, longue)

    def _rediger(self, ident, corps, hasard, titres, longue):
        modele = next((l[2:] for l in corps if l.startswith("= ")), "") or erreur(f"{ident} : réponse modèle manquante")
        criteres = [re.match(r"\* (\d) \| (.+)$", l) or erreur(f"{ident} : {l}") for l in corps[1:] if l.startswith("*")]
        if sum(int(c.group(1)) for c in criteres) != self.points:
            erreur(f"{ident} : les critères ne donnent pas {self.points} points")
        for mot in MOTS_CLES.get(self.oi, []):
            if mot not in re.sub(r"\*", "", modele):
                erreur(f"{ident} : le modèle ne contient pas « {mot} »")
        h = [f'<textarea rows="{12 if longue else 4}" lang="fr-CA" aria-label="Ta réponse"></textarea>',
             '<div class="corrige" hidden>',
             f'<div class="reponse-modele"><span class="etiquette">Une réponse possible</span><p>{self.ligne(modele)}</p></div>',
             '<div class="criteres"><p class="legende">Compare avec ta réponse, puis donne-toi tes points.</p>']
        for k, c in enumerate(criteres, 1):
            pts = int(c.group(1))
            boutons = [(pts, "Oui")] + [(1, "En partie")] * (pts == 2) + [(0, "Non")]
            h.append(f'<div class="critere"><span class="element" id="{ident}-c{k}">{self.ligne(c.group(2))} <span class="pts">{pts} point{"s" if pts > 1 else ""}</span></span>'
                     f'<span class="cats" role="group" aria-labelledby="{ident}-c{k}">'
                     + "".join(f'<button type="button" data-v="{v}" aria-pressed="false">{t}</button>' for v, t in boutons) + "</span></div>")
        return corps[0], h + ["</div>", "</div>"]

    # ---------- lecture du fichier ----------
    def une_question(self, entete, corps):
        champs = [c.strip() for c in entete[3:].split("|")] + [""]
        genre, *option = champs[0].split()
        self.points, self.oi = int(champs[1]), champs[2]
        if genre not in CONSIGNES or self.oi not in OPERATIONS:
            erreur(f"examen {self.n} : question mal formée, {entete}")
        num = len(self.questions) + 1
        ident = f"q{num}"
        relire = []
        for r in champs[3].split():
            m = re.match(rf"{self.n}:(.+)-([a-h])$", r) or erreur(f"examen {self.n}, question {num} : renvoi {r}")
            enonces = PROGRAMME[self.n].get(m.group(1)) or erreur(f"examen {self.n} : section inconnue, {r}")
            k = "abcdefgh".index(m.group(2))
            if k >= len(enonces):
                erreur(f"examen {self.n} : énoncé inconnu, {r}")
            relire.append(f'<a href="periode-{self.n}.html#{r[2:]}">{self.ligne(enonces[k])}</a>')
        consulter = [int(d) for d in champs[4].split()]
        if any(d not in range(1, len(self.docs) + 1) for d in consulter):
            erreur(f"examen {self.n}, question {num} : document inconnu")
        explication = next((l[2:] for l in corps if l.startswith("> ")), "")
        corps = [l for l in corps if not l.startswith("> ")]
        enonce, h = getattr(self, "_" + genre)(ident, corps, random.Random(f"{self.n}{ident}"), self.titres, "long" in option)
        op = OPERATIONS[self.oi]
        lien_docs = ("" if not consulter else '<p class="a-consulter">À consulter : ' + " ".join(
            f'<a href="#doc-{d}" data-doc="{d}">Document {d}</a>' for d in consulter) + "</p>\n")
        if genre == "docs":
            lien_docs = '<p class="a-consulter">À consulter : <a href="#dossier" data-dossier>tout le dossier</a></p>\n'
        s = "s" if self.points > 1 else ""
        self.questions.append({"points": self.points, "oi": self.oi, "genre": genre, "html": f"""<section class="q-exam verif" id="{ident}" data-num="{num}" data-type="{genre}" data-points="{self.points}" data-oi="{self.oi}">
<h2>Question {num} <span class="pts">{self.points} point{s}</span></h2>
<details class="voir-recette"><summary>Opération suggérée : <strong>{self.ligne(op["titre"])}</strong></summary>
<div class="recette">{self.recette(op["recette"])}</div>
<p><a href="methode.html#{op["fiche"]}">Revoir la fiche et son exemple</a></p></details>
<p class="enonce">{self.ligne(enonce)}</p>
{lien_docs}<p class="consigne">{CONSIGNES[genre]}</p>
{chr(10).join(h)}
<div class="correction" hidden>
<div class="retour-exam"></div>
{f'<p class="explication">{self.ligne(explication)}</p>' if explication else ""}
<p class="relire-liens">À relire : {", ".join(relire)}.</p>
</div>
</section>"""})

    def charger(self):
        lignes = re.sub(r"<!--.*?-->", "", lire("contenu", f"examen-{self.n}.md"), flags=re.S).split("\n")
        i = 0
        while i < len(lignes):
            l = lignes[i].rstrip()
            i += 1
            if not l:
                continue
            if l.startswith("q: "):
                bloc = []
                while i < len(lignes) and lignes[i].strip():
                    bloc.append(lignes[i].strip())
                    i += 1
                self.une_question(l, bloc)
                continue
            genre, reste = l.split(": ", 1)
            if genre not in ("cit", "texte", "fig", "tab", "graph"):
                erreur(f"examen {self.n} : ligne incomprise, {l}")
            champs, suite = [x.strip() for x in reste.split(" | ")], []
            while genre == "tab" and i < len(lignes) and lignes[i].startswith("|"):
                suite.append(lignes[i])
                i += 1
            k = len(self.docs) + 1
            self.docs.append(f'<div class="doc" id="doc-{k}" tabindex="-1">'
                             + self.document(genre, champs, suite, f'<span class="doc-num">Document {k}</span> ') + "</div>")
            self.titres.append(champs[1] if genre == "fig" else champs[0])
        if sum(q["points"] for q in self.questions) != TOTAL:
            erreur(f"examen {self.n} : {sum(q['points'] for q in self.questions)} points au lieu de {TOTAL}")
        if {q["oi"] for q in self.questions} != set(OPERATIONS):
            erreur(f"examen {self.n} : une opération manque")

    # ---------- rendu ----------
    def rendre(self):
        n = self.n
        _, titre, annees, _, _ = PERIODES[int(n) - 1]
        nb = len(self.questions)
        corps = "\n\n".join(q["html"] for q in self.questions)
        version = hashlib.md5(corps.encode()).hexdigest()[:8]
        numeros = "".join(f'<li><a href="#q{k}" aria-label="Question {k}">{k}</a></li>' for k in range(1, nb + 1))
        noms = " ".join(f'data-oi-{k}="{self.attribut(v["titre"])}"' for k, v in OPERATIONS.items())
        html = f"""  <div class="entete-periode">
    <div class="contenu">
      <p class="annees">Chapitre {n}, {annees}</p>
      <h1>Mini-examen</h1>
      <p class="accroche">{self.ligne(titre)}. {nb} questions sur {TOTAL} points et un dossier de {len(self.docs)} documents. Prévois environ une heure.</p>
      <p class="entete-actions"><a href="periode-{n}.html">Revoir le chapitre avant de commencer</a> <button type="button" class="lien imprimer" hidden>Imprimer</button></p>
    </div>
  </div>

  <main id="contenu-principal" class="layout-examen lecture" data-examen="{n}" data-version="{version}" {noms}>
    <aside class="dossier-examen" id="dossier" aria-label="Dossier documentaire" tabindex="-1">
      <details open><summary>Dossier documentaire</summary>
{chr(10).join(self.docs)}
      <p class="note-docs">Les textes sans source sont des résumés rédigés pour ce site.</p></details>
    </aside>

    <div class="questions-examen">
      <noscript><p class="encadre attention">Active JavaScript pour répondre à l’écran et voir la correction. Tu peux aussi imprimer cette page.</p></noscript>
      <div class="consignes-examen">
        <p>Chaque question te suggère une opération intellectuelle. Ouvre-la si tu as besoin de la recette. La correction apparaît seulement à la fin, et tu peux changer tes réponses jusque-là.</p>
        <p>Tes réponses restent sur cet appareil. Rien n’est envoyé à ton enseignant.</p>
      </div>
      <section class="bilan" id="bilan" tabindex="-1" aria-label="Résultat" hidden></section>
      <nav class="numeros" aria-label="Questions"><ol>{numeros}</ol></nav>

{corps}

      <div class="fin-examen" hidden>
        <div class="reste" role="status"></div>
        <button type="button" class="btn terminer">Terminer et corriger</button>
      </div>
    </div>
  </main>"""
        return page(f"Mini-examen du chapitre {n} | Histoire, 4e secondaire",
                    f"Mini-examen d’histoire de 4e secondaire, {annees} : {nb} questions, un dossier de documents et une correction guidée.",
                    html, actif="examen", periode=n, classe=f"p{n}", scripts=("main.js", "questions.js", "examen.js"))


OPERATIONS = ateliers()


def generer():
    if set(OPERATIONS) != set("123456789"):
        erreur("mini-examens : les neuf opérations sont introuvables dans contenu/revision.md")
    for n, *_ in PERIODES:
        e = Examen(n)
        e.charger()
        with open(os.path.join(RACINE, "pages", f"mini-examen-{n}.html"), "w", encoding="utf-8") as f:
            f.write(e.rendre())
        print(f"mini-examen-{n}.html : {len(e.questions)} questions, {TOTAL} points, {len(e.docs)} documents")


if __name__ == "__main__":
    generer()
