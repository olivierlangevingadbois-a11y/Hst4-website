#!/usr/bin/env python3
"""Fabrique les pages d'examen :
  pages/mini-examen-1..4.html à partir de contenu/examen-1..4.md
  pages/examen-blanc.html     à partir de contenu/examen-blanc.md

Le dossier vient en premier, avec les mêmes lignes que contenu/revision.md :
  cit:, texte:, fig:, tab: (« Titre | Source » puis le tableau), graph:

Puis les questions (dix dans un mini-examen, vingt dans l'examen blanc) :
  q: type | points | opération (1 à 9) | passages à relire | documents à consulter
  (énoncé et réponses : voir tools/questions.py)
Dans « q: rediger », il n'y a pas de pastilles. Chaque critère vaut des points :
  * 2 | Critère que l'élève vérifie dans sa réponse

Dans un mini-examen, l'opération suggérée est affichée. Dans l'examen blanc,
l'élève doit la reconnaître : il peut ouvrir l'aide, et le nom apparaît à la
correction. La période d'une question vient de ses passages à relire; si elle en
touche plusieurs, ses points vont dans « Plusieurs périodes ».

Le script s'arrête si le total n'est pas le bon (30 ou 60 points), si une des neuf
opérations manque, si les quatre périodes de l'examen blanc n'ont pas le même
poids, si les critères ne donnent pas le total de la question, si une réponse
modèle ne suit pas la recette de son opération ou si moins du tiers des documents
sont visuels (image, carte, graphique, tableau), ou moins du tiers écrits.
"""
import hashlib
import os
import random
import re

from gabarit import PERIODES, RACINE, page
from generer_revision import PROGRAMME, Revision
from questions import erreur, lire, verifier_equilibre

CONSIGNES = {
    "choix": "Choisis la bonne réponse.",
    "classer": "Choisis une case pour chaque élément.",
    "ordre": "Clique sur les événements, du plus ancien au plus récent. Clique de nouveau pour en retirer un.",
    "docs": "Choisis tous les bons documents. Un document de trop fait perdre des points.",
    "chaine": "Choisis trois maillons, dans l’ordre. Il y a deux intrus.",
    "rediger": "Écris ta réponse.",
}
MOTS_CLES = {"2": ["est :"], "4": ["parce que :"], "6": ["tandis qu/tout comme"], "7": ["concernant"], "9": ["est :", "parce que :"]}


def ateliers():
    """Nom, recette et fiche de chaque opération, pris dans contenu/revision.md."""
    t = lire("contenu", "revision.md")
    return {num: {"titre": titre.strip(), "fiche": fiche.strip(), "recette": recette}
            for num, titre, fiche, recette in
            re.findall(r"^# oi-\d \| (\d) \| (.+?) \| (.+?) \| .+?$.*?^recette: (.+?)$", t, flags=re.M | re.S)}


class Examen(Revision):
    """Le mini-examen d'un chapitre."""
    docs_partiels = True
    total = 30
    periodes = ""  # périodes permises dans les passages à relire

    def __init__(self, n):
        super().__init__()
        self.n = self.periodes = n
        self.source = f"examen-{n}.md"
        self.fichier = f"mini-examen-{n}.html"
        self.docs = []
        self.genres = []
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
            if not any(m in re.sub(r"\*", "", modele) for m in mot.split("/")):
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
        relire, touchees = [], set()
        for r in champs[3].split():
            m = re.match(rf"([{self.periodes}]):(.+)-([a-h])$", r) or erreur(f"examen {self.n}, question {num} : renvoi {r}")
            p = m.group(1)
            enonces = PROGRAMME[p].get(m.group(2)) or erreur(f"examen {self.n} : section inconnue, {r}")
            k = "abcdefgh".index(m.group(3))
            if k >= len(enonces):
                erreur(f"examen {self.n} : énoncé inconnu, {r}")
            touchees.add(p)
            relire.append(f'<a href="periode-{p}.html#{r[2:]}">{self.ligne(enonces[k])}</a>')
        if not relire:
            erreur(f"examen {self.n}, question {num} : aucun passage à relire")
        periode = touchees.pop() if len(touchees) == 1 else "0"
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
        self.questions.append({"points": self.points, "oi": self.oi, "periode": periode, "html": f"""<section class="q-exam verif" id="{ident}" data-num="{num}" data-type="{genre}" data-points="{self.points}" data-oi="{self.oi}" data-periode="{periode}">
<h2>Question {num} <span class="pts">{self.points} point{s}</span></h2>
<details class="voir-recette"><summary>{self.aide(self.ligne(op["titre"]))}</summary>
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

    def figure(self, *champs):
        """Les images d'un dossier se chargent tout de suite : l'élève peut l'imprimer sans l'avoir parcouru."""
        return super().figure(*champs).replace(' loading="lazy"', "")

    def aide(self, operation):
        return f"Opération suggérée : <strong>{operation}</strong>"

    def charger(self):
        lignes = re.sub(r"<!--.*?-->", "", lire("contenu", self.source), flags=re.S).split("\n")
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
            self.genres.append(genre)
            while genre == "tab" and i < len(lignes) and lignes[i].startswith("|"):
                suite.append(lignes[i])
                i += 1
            k = len(self.docs) + 1
            self.docs.append(f'<div class="doc" id="doc-{k}" tabindex="-1">'
                             + self.document(genre, champs, suite, f'<span class="doc-num">Document {k}</span> ') + "</div>")
            self.titres.append(champs[1] if genre == "fig" else champs[0])
        if sum(q["points"] for q in self.questions) != self.total:
            erreur(f"examen {self.n} : {sum(q['points'] for q in self.questions)} points au lieu de {self.total}")
        if {q["oi"] for q in self.questions} != set(OPERATIONS):
            erreur(f"examen {self.n} : une opération manque")
        self.equilibre = verifier_equilibre(f"examen {self.n}", self.genres)

    # ---------- rendu ----------
    def rendre(self):
        n = self.n
        _, titre, annees, _, _ = PERIODES[int(n) - 1]
        nb = len(self.questions)
        html = self.gabarit(
            f"""      <p class="annees">Chapitre {n}, {annees}</p>
      <h1>Mini-examen</h1>
      <p class="accroche">{self.ligne(titre)}. {nb} questions sur {self.total} points et un dossier de {len(self.docs)} documents. Prévois environ une heure.</p>
      <p class="entete-actions"><a href="periode-{n}.html">Revoir le chapitre avant de commencer</a> <button type="button" class="lien imprimer" hidden>Imprimer</button></p>""",
            """        <p>Chaque question te suggère une opération intellectuelle. Ouvre-la si tu as besoin de la recette. La correction apparaît seulement à la fin, et tu peux changer tes réponses jusque-là.</p>
        <p>Tes réponses restent sur cet appareil. Rien n’est envoyé à ton enseignant.</p>""",
            f'data-nom="le mini-examen" data-suite="periode-{n}.html" data-suite-nom="Revoir le chapitre"')
        return page(f"Mini-examen du chapitre {n} | Histoire, 4e secondaire",
                    f"Mini-examen d’histoire de 4e secondaire, {annees} : {nb} questions, un dossier de documents et une correction guidée.",
                    html, actif="examen", periode=n, classe=f"p{n}", scripts=("main.js", "questions.js", "examen.js"))

    def barre(self, numeros):
        return f'<nav class="numeros" aria-label="Questions"><ol>{numeros}</ol></nav>'

    def gabarit(self, entete, consignes, donnees):
        corps = "\n\n".join(q["html"] for q in self.questions)
        # la période n'entre pas dans la version : elle ne change rien aux réponses déjà données
        version = hashlib.md5(re.sub(r' data-periode="\d"', "", corps).encode()).hexdigest()[:8]
        numeros = "".join(f'<li><a href="#q{k}" aria-label="Question {k}">{k}</a></li>' for k in range(1, len(self.questions) + 1))
        resumes = '<p class="note-docs">Les textes sans source sont des résumés rédigés pour ce site.</p>' if "texte" in self.genres else ""
        noms = " ".join(f'data-oi-{k}="{self.attribut(v["titre"])}"' for k, v in OPERATIONS.items())
        return f"""  <div class="entete-periode">
    <div class="contenu">
{entete}
      <p class="nom-eleve">Nom : <span></span> Groupe : <span></span> Résultat : <span></span> / {self.total}</p>
    </div>
  </div>

  <main id="contenu-principal" class="layout-examen lecture" data-examen="{self.n}" data-version="{version}" {donnees} {noms}>
    <aside class="dossier-examen" id="dossier" aria-label="Dossier documentaire" tabindex="-1">
      <details open><summary>Dossier documentaire</summary>
<div class="docs-dossier">
{chr(10).join(self.docs)}
</div>
      {resumes}</details>
    </aside>

    <div class="questions-examen">
      <noscript><p class="encadre attention">Active JavaScript pour répondre à l’écran et voir la correction. Tu peux aussi imprimer cette page.</p></noscript>
      <div class="consignes-examen">
{consignes}
      </div>
      <section class="bilan" id="bilan" tabindex="-1" aria-label="Résultat" hidden></section>
      {self.barre(numeros)}

{corps}

      <div class="fin-examen" hidden>
        <div class="reste" role="status"></div>
        <button type="button" class="btn terminer">Terminer et corriger</button>
      </div>
    </div>
  </main>"""


class ExamenBlanc(Examen):
    """L'examen de pratique sur les quatre périodes, avec un chronomètre."""
    total = 60
    minutes = 120

    def __init__(self):
        super().__init__("blanc")
        self.periodes = "1234"
        self.source = "examen-blanc.md"
        self.fichier = "examen-blanc.html"

    def figure(self, *champs):
        n, self.n = self.n, ""  # une image de n'importe quelle période convient
        try:
            return super().figure(*champs)
        finally:
            self.n = n

    def aide(self, operation):
        return ('<span class="avant-correction">Besoin d’aide? Voir la recette</span>'
                f'<span class="apres-correction">Opération : <strong>{operation}</strong></span>')

    def charger(self):
        super().charger()
        poids = {p: sum(q["points"] for q in self.questions if q["periode"] == p) for p in "1234"}
        if len(set(poids.values())) != 1:
            erreur(f"examen blanc : les périodes n'ont pas le même poids, {poids}")

    def barre(self, numeros):
        return f"""<div class="barre-examen">
        <div class="chrono" hidden><span class="chrono-nom">Temps restant</span> <span class="chrono-temps" role="timer"></span> <button type="button" class="btn-petit">Pause</button></div>
        <p class="chrono-avis" role="status"></p>
        {super().barre(numeros)}
      </div>"""

    def rendre(self):
        nb = len(self.questions)
        tiers = self.minutes * 4 // 3
        def duree(m):
            return f"{m // 60} h" + (f" {m % 60:02d}" if m % 60 else "")
        html = self.gabarit(
            f"""      <p class="annees">De 1840 à aujourd’hui</p>
      <h1>Examen blanc</h1>
      <p class="accroche">{nb} questions sur {self.total} points et un dossier de {len(self.docs)} documents. Les quatre périodes ont le même poids. Prévois {self.minutes // 60} heures.</p>
      <p class="entete-actions"><a href="revision.html">Pratiquer d’abord une opération à la fois</a> <button type="button" class="lien imprimer" hidden>Imprimer</button></p>""",
            f"""        <p>Cette fois, le nom de l’opération n’est pas donné : lis bien la consigne pour la reconnaître. Si tu bloques, ouvre la recette. Certaines questions demandent aussi des connaissances qui ne sont pas dans le dossier.</p>
        <p>La correction apparaît seulement à la fin, et tu peux changer tes réponses jusque-là. Tes réponses restent sur cet appareil. Rien n’est envoyé à ton enseignant.</p>
        <fieldset class="choix-temps" hidden>
          <legend>Veux-tu te chronométrer?</legend>
          <label><input type="radio" name="temps" value="{self.minutes}" checked> {duree(self.minutes)}</label>
          <label><input type="radio" name="temps" value="{tiers}"> {duree(tiers)}, si tu as droit au tiers de temps</label>
          <button type="button" class="btn-petit demarrer">Démarrer le chronomètre</button>
          <p>Tu peux faire une pause. Le chronomètre s’arrête aussi quand tu fermes la page.</p>
        </fieldset>""",
            'data-nom="l’examen blanc" data-suite="revision.html" data-suite-nom="Aller aux ateliers de révision" '
            + " ".join(f'data-periode-{p}="{annees}"' for p, _, annees, _, _ in PERIODES))
        return page("Examen blanc | Histoire, 4e secondaire",
                    f"Examen blanc d’histoire de 4e secondaire, de 1840 à aujourd’hui : {nb} questions, un dossier de {len(self.docs)} documents, un chronomètre et une correction guidée.",
                    html, actif="examen", classe="blanc", scripts=("main.js", "questions.js", "examen.js"))


OPERATIONS = ateliers()


def generer():
    if set(OPERATIONS) != set("123456789"):
        erreur("mini-examens : les neuf opérations sont introuvables dans contenu/revision.md")
    for e in [Examen(n) for n, *_ in PERIODES] + [ExamenBlanc()]:
        e.charger()
        with open(os.path.join(RACINE, "pages", e.fichier), "w", encoding="utf-8") as f:
            f.write(e.rendre())
        print(f"{e.fichier} : {len(e.questions)} questions, {e.total} points, {e.equilibre}")
    return {"questions": len(e.questions), "documents": len(e.docs)}


if __name__ == "__main__":
    generer()
