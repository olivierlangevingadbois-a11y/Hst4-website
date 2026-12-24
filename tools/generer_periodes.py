#!/usr/bin/env python3
"""Fabrique pages/periode-1..4.html à partir de contenu/periode-1..4.md.

Format du contenu
  # Titre                      partie (trois ou quatre par page)
  ## ancre | Titre | Court     réalité à connaître
  ### a | Énoncé               énoncé du programme (data/programme.json)
  (les mots du lexique deviennent cliquables tout seuls : contenu/lexique.md)
  tab: Légende                 tableau; les lignes suivantes commencent par |
  fig: 942 | Légende           image de la banque (numéro fileid de RÉCITUS)
  doc: mots | Texte du lien    recherche dans la banque de documents
  q: type @a,b                 question (voir tools/questions.py); @ = énoncés à relire en cas d'erreur
  date: 1840 | Fait            ligne du temps

Le script s'arrête si un énoncé du programme manque, si une image ou une
recherche ne donne rien, si une question est mal formée ou si un mot du
lexique n'apparaît pas dans le passage qui doit l'expliquer.
"""
import json
import os
import re

from gabarit import PERIODES, RACINE, esc, page
from lexique import LEXIQUE, Liens
from questions import BANQUE, Redacteur, erreur, lire, nb_resultats, normaliser

PROGRAMME = json.loads(lire("data", "programme.json"))


class Page(Redacteur):
    def __init__(self, numero):
        self.n = numero
        self.liens = Liens(numero)
        self.mots = {m.cle: m for m in LEXIQUE[numero]}
        self.meta = {}
        self.parties = []      # [titre, [sections]]
        self.dates = []
        self.nb_questions = 0

    def concept(self, forme, cle):
        mot = self.mots[cle]
        nom = "" if normaliser(mot.nom) == normaliser(forme).replace("’", "'") else f' data-nom="{self.attribut(mot.nom)}"'
        return f'<button type="button" class="mot"{nom} data-def="{self.attribut(mot.definition)}">{forme}</button>'

    def question_de_lecture(self, section, entete, corps):
        m = re.match(r"q: (\w+)(?: @([a-h,]+))?$", entete)
        if not m:
            erreur(f"question mal formée : {entete}")
        genre, refs = m.group(1), (m.group(2) or "a").split(",")
        for r in refs:
            if r not in section["lettres"]:
                erreur(f"{section['ancre']} : la question renvoie à l'énoncé {r}, qui n'existe pas")
        section["nq"] += 1
        self.nb_questions += 1
        ident = f"q-{section['ancre']}-{section['nq']}"
        return self.question(ident, genre, corps, " ".join(f"{section['ancre']}-{r}" for r in refs), f"{self.n}{ident}")

    # ---------- lecture du fichier ----------
    def charger(self):
        lignes = lire("contenu", f"periode-{self.n}.md").split("\n")
        i = 0
        while lignes[i].strip():
            cle, val = lignes[i].split(":", 1)
            self.meta[cle] = val.strip()
            i += 1
        section = None
        sortie = None  # liste où l'on ajoute le HTML courant
        item = None
        passage = ""   # ancre de l'énoncé courant, par exemple « aanb-c »

        def lier(s):
            return self.ligne(self.liens.poser(s, passage) if passage else s)

        while i < len(lignes):
            l = lignes[i].rstrip()
            i += 1
            if not l:
                continue
            if l.startswith("# "):
                if l == "# Dates à retenir":
                    section = None
                else:
                    self.parties.append([l[2:], []])
                continue
            if l.startswith("## "):
                ancre, titre, court = [x.strip() for x in l[3:].split("|")]
                section = {"ancre": ancre, "titre": titre, "court": court, "intro": [], "items": [], "lettres": "", "q": [], "nq": 0}
                self.parties[-1][1].append(section)
                sortie = section["intro"]
                passage = ancre
                continue
            if l.startswith("### "):
                lettre, titre = [x.strip() for x in l[4:].split("|")]
                item = {"l": lettre, "titre": titre, "html": []}
                section["items"].append(item)
                section["lettres"] += lettre
                sortie = item["html"]
                passage = f'{section["ancre"]}-{lettre}'
                continue
            if l.startswith("date: "):
                an, texte = l[6:].split(" | ")
                self.dates.append((an, texte))
                continue
            if l.startswith("fig: "):
                ident, legende = [x.strip() for x in l[5:].split("|", 1)]
                sortie.append(self.figure(ident, legende))
                continue
            if l.startswith("doc: "):
                requete, texte = [x.strip() for x in l[5:].split("|")]
                nb = nb_resultats(self.n, requete)
                if not nb:
                    erreur(f"période {self.n} : la recherche « {requete} » ne donne rien")
                q = requete.replace(" ", "+")
                sortie.append(f'<p class="vers-docs"><a href="documents-periode-{self.n}.html?q={esc(q)}">{self.ligne(texte)}</a> ({nb})</p>')
                continue
            if l.startswith("q: "):
                bloc = []
                while i < len(lignes) and lignes[i].strip():
                    bloc.append(lignes[i].strip())
                    i += 1
                section["q"].append(self.question_de_lecture(section, l, bloc))
                continue
            if l.startswith("tab: "):
                rangees = []
                while i < len(lignes) and lignes[i].startswith("|"):
                    rangees.append(lignes[i])
                    i += 1
                sortie.append(self.tableau(l[5:], rangees))
                continue
            if l.startswith("- "):
                puces = [l[2:]]
                while i < len(lignes) and lignes[i].startswith("- "):
                    puces.append(lignes[i][2:])
                    i += 1
                sortie.append("<ul>\n" + "\n".join(f"<li>{lier(p)}</li>" for p in puces) + "\n</ul>")
                continue
            sortie.append(f"<p>{lier(l)}</p>")
        self.verifier()

    def verifier(self):
        if self.liens.oublies():
            erreur(f"période {self.n} : mots absents du passage indiqué dans contenu/lexique.md : "
                   + ", ".join(f"{m.nom} ({m.ref})" for m in self.liens.oublies()))
        attendu = PROGRAMME[self.n]
        sections = {s["ancre"]: s for _, ss in self.parties for s in ss}
        if set(sections) != set(attendu):
            erreur(f"période {self.n} : sections manquantes ou en trop {set(sections) ^ set(attendu)}")
        for ancre, enonces in attendu.items():
            trouves = [it["titre"] for it in sections[ancre]["items"]]
            if trouves != enonces:
                erreur(f"période {self.n}, {ancre} : {trouves} au lieu de {enonces}")
            if any(not it["html"] for it in sections[ancre]["items"]):
                erreur(f"période {self.n}, {ancre} : énoncé vide")
            if not sections[ancre]["q"]:
                erreur(f"période {self.n}, {ancre} : aucune question")
        annees = [int(a) for a, _ in self.dates]
        if annees != sorted(annees):
            erreur(f"période {self.n} : dates dans le désordre")

    # ---------- rendu ----------
    def rendre(self):
        n = self.n
        m = self.meta
        sections = [s for _, ss in self.parties for s in ss]
        nb_docs = sum(e["period"] == f"Période {n}" for e in BANQUE)
        nb_enonces = sum(len(v) for v in PROGRAMME[n].values())

        sommaire = []
        for titre, ss in self.parties:
            sommaire.append(f'<li><span class="s-partie">{self.ligne(titre)}</span>\n<ol>')
            sommaire += [f'<li><a href="#{s["ancre"]}" data-section="{s["ancre"]}">{self.ligne(s["court"])}</a></li>' for s in ss]
            sommaire.append("</ol></li>")

        corps = []
        for k, (titre, ss) in enumerate(self.parties, 1):
            corps.append(f'<h2 class="partie" id="partie-{k}">{self.ligne(titre)}</h2>')
            for s in ss:
                corps.append(f'<section class="realite" id="{s["ancre"]}" data-court="{esc(s["court"])}">\n<h3>{self.ligne(s["titre"])}</h3>')
                if s["intro"]:
                    corps.append('<div class="intro">' + "\n".join(s["intro"]) + "</div>")
                for it in s["items"]:
                    corps.append(f'<div class="enonce-prog" id="{s["ancre"]}-{it["l"]}">\n<h4>{self.ligne(it["titre"])}</h4>\n' + "\n".join(it["html"]) + "\n</div>")
                corps.append('<div class="verif">\n<p class="verif-titre">As-tu compris?</p>\n' + "\n".join(s["q"]) + "\n</div>\n</section>")

        savoirs = []
        for s in sections:
            savoirs.append(f'<fieldset><legend><a href="#{s["ancre"]}">{self.ligne(s["titre"])}</a></legend>')
            for it in s["items"]:
                ident = f'{s["ancre"]}-{it["l"]}'
                savoirs.append(f'<label><input type="checkbox" value="{ident}" /> <span>{self.ligne(it["titre"])}</span></label>')
            savoirs.append("</fieldset>")

        lexique = "\n".join(
            f"<dt>{self.ligne(m.titre)}</dt><dd>{self.ligne(m.definition)}</dd>" for m in self.mots.values()
        )
        dates = "\n".join(f'<li><span class="date">{a}</span> <span>{self.ligne(t)}</span></li>' for a, t in self.dates)

        i = int(n)
        prec = (f'<a href="periode-{i-1}.html"><span class="sens">Période précédente</span> {esc(PERIODES[i-2][1])}</a>'
                if i > 1 else '<a href="../index.html"><span class="sens">Retour</span> Accueil</a>')
        suiv = (f'<a class="suivant" href="periode-{i+1}.html"><span class="sens">Période suivante</span> {esc(PERIODES[i][1])}</a>'
                if i < 4 else '<a class="suivant" href="revision.html"><span class="sens">Et maintenant</span> Révision par opérations intellectuelles</a>')

        html = f"""  <div class="entete-periode avec-image">
    <div class="entete-texte">
      <p class="annees">{self.ligne(m["annees"])}</p>
      <h1>{self.ligne(m["titre"])}</h1>
      <p class="accroche">{self.ligne(m["accroche"])}</p>
      <p class="entete-actions"><a class="btn" id="reprendre" href="#{sections[0]["ancre"]}">Commencer la lecture</a>
      <a href="documents-periode-{n}.html">{nb_docs} documents d’époque</a></p>
    </div>
    <figure class="entete-image">
      <img src="../images/bannieres/periode-{n}.webp" alt="" width="1600" height="600" />
      <figcaption>Illustration générée par IA</figcaption>
    </figure>
  </div>

  <main id="contenu-principal" class="layout-cours" data-periode="{n}">
    <details class="sommaire" open>
      <summary>Dans cette période <span class="s-compte"></span></summary>
      <nav aria-label="Sommaire de la période">
      <ol class="s-liste">
{chr(10).join(sommaire)}
        <li><span class="s-partie">Réviser</span>
        <ol><li><a href="#dates">Dates à retenir</a></li>
        <li><a href="#lexique">Lexique</a></li>
        <li><a href="#savoirs">Tout ce que tu dois savoir</a></li>
        <li><a href="#mini-examen">Mini-examen</a></li></ol></li>
      </ol>
      </nav>
      <button type="button" class="effacer-progres" hidden>Effacer ma progression</button>
    </details>

    <article class="article-cours lecture">
      <p class="mode-emploi">Lis une section, puis réponds aux questions qui la suivent. Une erreur? Tu peux relire le bon passage et réessayer. Les <span class="mot-exemple">mots soulignés</span> ont une définition : clique dessus.</p>

{chr(10).join(corps)}

      <section id="dates">
        <h2 class="partie">Dates à retenir</h2>
        <ol class="ligne-temps">
{dates}
        </ol>
        <p class="suite"><a class="btn" href="cartes.html#chapitre-{n}">Mémoriser les mots et les dates</a> <span>avec les cartes éclair de ce chapitre</span></p>
      </section>

      <section id="lexique">
        <h2 class="partie">Lexique de la période</h2>
        <p>Pour te tester, prends les <a href="cartes.html#chapitre-{n}">cartes éclair</a>, ou cache les définitions dans la <a href="lexique.html#chapitre-{n}">page Lexique</a>.</p>
        <details class="lexique"><summary>Afficher les {len(self.mots)} définitions</summary>
        <dl>
{lexique}
        </dl></details>
      </section>

      <section id="savoirs">
        <h2 class="partie">Tout ce que tu dois savoir</h2>
        <p>Voici les {nb_enonces} connaissances au programme pour cette période. Coche celles que tu pourrais expliquer à quelqu’un sans regarder tes notes. <span class="savoirs-compte" role="status"></span></p>
        <div class="savoirs">
{chr(10).join(savoirs)}
        </div>
      </section>

      <section id="mini-examen">
        <h2 class="partie">Mini-examen</h2>
        <p>Dix questions sur ce chapitre seulement, avec un dossier de documents. Chaque question te suggère l’opération intellectuelle à utiliser. La correction vient à la fin, avec des réponses modèles et les passages à relire.</p>
        <p class="suite"><a class="btn" href="mini-examen-{n}.html">Faire le mini-examen</a> <span class="resultat-examen" data-examen-resultat="{n}"></span></p>
        <p>Tu as terminé les quatre chapitres? Passe à l’<a href="examen-blanc.html">examen blanc</a>, qui porte sur toute la matière.</p>
      </section>

      <p class="suite"><a href="revision.html">Pratiquer une opération à la fois</a> <a href="documents-periode-{n}.html">Analyser les documents de la période</a></p>

      <nav class="nav-periodes" aria-label="Navigation entre les périodes">
        {prec}
        {suiv}
      </nav>
    </article>
  </main>"""
        titre = f'{m["titre"]} ({m["annees"]}) | Histoire, 4e secondaire'
        return page(titre, m["description"], html, periode=n, classe=f"p{n}", scripts=("main.js", "questions.js", "lecture.js"))


def generer():
    stats = {}
    for n, *_ in PERIODES:
        p = Page(n)
        p.charger()
        with open(os.path.join(RACINE, "pages", f"periode-{n}.html"), "w", encoding="utf-8") as f:
            f.write(p.rendre())
        nb_sections = sum(len(ss) for _, ss in p.parties)
        nb_enonces = sum(len(v) for v in PROGRAMME[n].values())
        stats[n] = {"sections": nb_sections, "questions": p.nb_questions}
        print(f"periode-{n}.html : {nb_sections} sections, {nb_enonces}/{nb_enonces} énoncés du programme, "
              f"{p.nb_questions} questions, {len(p.mots)} définitions")
    return stats


if __name__ == "__main__":
    generer()
