/* ===================================================================
   Page « Projet » : onglets, axe, choix des concepts, atelier de réseau,
   références APA
   Rien n'est envoyé : tout reste dans le navigateur de l'élève.
   =================================================================== */

/* ---------- À REMPLIR PAR L'ENSEIGNANT ----------
   Colle un lien entre les guillemets : le bouton apparaît tout seul.
   Laisse vide ("") pour cacher le bouton.                              */
const LIENS_PROJET = {
  devoirTeams: "",    // lien du devoir Teams (une copie du cahier par équipe)
  dossierClasse: "",  // lien du dossier OneDrive ou SharePoint avec tous les réseaux (période 4)
};

document.addEventListener("DOMContentLoaded", function () {
  const CLE = "projet-cahier";
  let etat = {};
  try { etat = JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { etat = {}; }
  function garder() {
    try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { /* stockage indisponible */ }
  }
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // --- Liens de l'enseignant ---
  Object.keys(LIENS_PROJET).forEach(function (nom) {
    const url = LIENS_PROJET[nom];
    if (!/^https:\/\//.test(url)) return;
    $$('[data-lien="' + nom + '"]').forEach(function (a) { a.href = url; a.hidden = false; });
    $$('[data-si="' + nom + '"]').forEach(function (el) { el.hidden = false; });
  });

  // --- Les onglets se collent sous l'en-tête, dont la hauteur varie ---
  function mesurerEntete() {
    document.documentElement.style.setProperty("--haut-entete", $(".frise").offsetHeight + "px");
  }
  window.addEventListener("resize", mesurerEntete);
  mesurerEntete();

  // --- Onglets : une étape à la fois, adresse partageable (#periode-2) ---
  const etapes = $$(".etape");
  const onglets = $$(".onglets a");
  document.body.classList.add("js-projet");
  function montrer(id, defiler) {
    let cible = document.getElementById(id);
    const etape = cible && cible.closest(".etape");
    const active = etape || etapes[0];
    etapes.forEach(function (s) { s.classList.toggle("active", s === active); });
    onglets.forEach(function (a) {
      const ici = a.getAttribute("href") === "#" + active.id;
      if (!ici) { a.removeAttribute("aria-current"); return; }
      a.setAttribute("aria-current", "step");
      // sur un téléphone, l'onglet actif doit rester visible
      const barre = a.parentNode;
      barre.scrollLeft = a.offsetLeft - (barre.clientWidth - a.offsetWidth) / 2;
    });
    if (active.id === "periode-1") dessiner();
    if (/^realite-\d+$/.test(id)) choisirRealite(id.split("-")[1]);
    if (defiler) {
      window.scrollTo(0, 0);
      active.focus({ preventScroll: true });
    }
  }
  window.addEventListener("hashchange", function () { montrer(location.hash.slice(1), true); });

  // --- Cases à cocher ---
  $$("[data-coche]").forEach(function (c) {
    const k = "coche-" + c.dataset.coche;
    c.checked = !!etat[k];
    c.addEventListener("change", function () { etat[k] = c.checked; garder(); });
  });

  // --- Axe recul / progrès ---
  const MOTS = ["Recul", "Plutôt un recul", "Au milieu", "Plutôt un progrès", "Progrès"];
  const curseurs = $$("[data-axe]");
  function majAxe() {
    curseurs.forEach(function (r) {
      const mot = MOTS[Number(r.value) + 2];
      $("output", r.parentNode).textContent = mot;
      r.setAttribute("aria-valuetext", mot);
    });
    const faits = curseurs.filter(function (r) { return etat["axe-" + r.dataset.axe] !== undefined; });
    $(".retour-axe").textContent = faits.length === curseurs.length
      ? "Compare avec ton voisin. Si vos réponses diffèrent, c’est normal : tout dépend du groupe auquel vous pensez. C’est ça, la perspective."
      : "";
  }
  curseurs.forEach(function (r) {
    const k = "axe-" + r.dataset.axe;
    if (etat[k] !== undefined) r.value = etat[k];
    r.addEventListener("input", majAxe);
    r.addEventListener("change", function () { etat[k] = r.value; garder(); majAxe(); });
  });
  majAxe();

  // --- Choix de la réalité ---
  const choix = $("#choix-realite");
  function choisirRealite(n) {
    choix.value = n || "";
    $$(".fiche").forEach(function (f) { f.hidden = f.id !== "realite-" + choix.value; });
    etat.realite = choix.value;
    garder();
  }
  choix.addEventListener("change", function () { choisirRealite(choix.value); });
  choisirRealite(etat.realite);

  // --- Copier du texte; si le navigateur refuse, on le sélectionne ---
  async function copier(noeud, texte, statut) {
    try {
      if (window.ClipboardItem && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({
          "text/html": new Blob([noeud.innerHTML], { type: "text/html" }),
          "text/plain": new Blob([texte], { type: "text/plain" }),
        })]);
      } else {
        await navigator.clipboard.writeText(texte);
      }
      statut.textContent = "Copié.";
    } catch (e) {
      const plage = document.createRange();
      plage.selectNodeContents(noeud);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(plage);
      statut.textContent = "Texte sélectionné : fais Ctrl+C.";
    }
  }

  // --- Concepts gardés : une branche par concept ---
  const BRANCHES = { causes: "Causes", consequences: "Conséquences", perspectives: "Perspectives" };
  const MINIMUM = 5;
  if (!etat.concepts || typeof etat.concepts !== "object") etat.concepts = {};
  function element(nom, classe, texte) {
    const n = document.createElement(nom);
    if (classe) n.className = classe;
    if (texte) n.textContent = texte;
    return n;
  }
  $$(".fiche").forEach(function (fiche) {
    const numero = fiche.id.split("-")[1];
    const gardes = function () { return etat.concepts[numero] || {}; };
    const lignes = $$("[data-concept]", fiche);
    const panneau = $(".mes-concepts", fiche);
    const compte = element("p", "compte-concepts");
    compte.setAttribute("role", "status");
    const resume = element("div", "resume-concepts");
    const actions = element("p", "boutons");
    const bouton = element("button", "btn-petit", "Copier ma liste");
    bouton.type = "button";
    const statut = element("span", "copie-ok");
    statut.setAttribute("role", "status");
    actions.append(bouton, statut);
    panneau.append(element("h4", "", "Mes concepts"), compte, resume, actions,
      element("p", "note-site", "Colle ta liste dans le cahier d’équipe, puis explique chaque concept dans tes mots."));

    function maj() {
      const g = gardes();
      lignes.forEach(function (li) {
        const branche = g[li.dataset.concept];
        li.classList.toggle("garde", !!branche);
        $$("button", li).forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.branche === branche)); });
      });
      const total = lignes.filter(function (li) { return g[li.dataset.concept]; }).length;
      panneau.hidden = !total;
      compte.textContent = total < MINIMUM
        ? total + (total > 1 ? " concepts gardés." : " concept gardé.") + " Il t’en faut au moins " + MINIMUM + "."
        : total + " concepts gardés. Ajoute maintenant les tiens dans le cahier.";
      resume.textContent = "";
      Object.keys(BRANCHES).forEach(function (cle) {
        const noms = lignes.filter(function (li) { return g[li.dataset.concept] === cle; })
          .map(function (li) { return $("strong", li).textContent; });
        const p = element("p");
        p.append(element("strong", "", BRANCHES[cle] + "\u00a0:"), " " + (noms.join(", ") || "rien pour l’instant"));
        resume.appendChild(p);
      });
      statut.textContent = "";
    }
    lignes.forEach(function (li) {
      li.addEventListener("click", function (e) {
        const b = e.target.closest("button[data-branche]");
        if (!b) return;
        const g = Object.assign({}, gardes());
        if (g[li.dataset.concept] === b.dataset.branche) delete g[li.dataset.concept];
        else g[li.dataset.concept] = b.dataset.branche;
        etat.concepts[numero] = g;
        garder();
        maj();
      });
    });
    bouton.addEventListener("click", function () {
      copier(resume, $$("p", resume).map(function (p) { return p.textContent; }).join("\n"), statut);
    });
    maj();
  });

  // --- Atelier : boîtes à déplacer et flèches avec un verbe ---
  const NOMS = ["René Lévesque", "« Maîtres chez nous » (1962)", "Nationalisation de l’électricité (1963)", "Compagnies privées", "Hydro-Québec", "Cadres et ingénieurs francophones"]
    .map(function (n) { return n.replace("« ", "«\u00a0").replace(" »", "\u00a0»"); });
  const DEPART = window.matchMedia("(max-width: 720px)").matches
    ? [[25, 14], [25, 48], [75, 14], [75, 82], [75, 48], [25, 82]]
    : [[18, 14], [18, 50], [50, 14], [82, 14], [50, 50], [82, 50]];
  const toile = $(".toile");
  const svg = $("svg", toile);
  const liste = $(".phrases");
  const form = $(".ajout-lien");
  const msg = $(".atelier .msg");
  if (!Array.isArray(etat.pos) || etat.pos.length !== NOMS.length) etat.pos = DEPART.map(function (p) { return p.slice(); });
  if (!Array.isArray(etat.fleches)) etat.fleches = [];
  const NS = "http://www.w3.org/2000/svg";

  const boites = NOMS.map(function (nom, i) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "boite";
    b.textContent = nom;
    b.setAttribute("aria-label", nom + ". Flèches du clavier pour déplacer.");
    toile.appendChild(b);
    let decal = null;
    b.addEventListener("pointerdown", function (e) {
      const r = toile.getBoundingClientRect();
      decal = [e.clientX - r.left - (etat.pos[i][0] / 100) * r.width, e.clientY - r.top - (etat.pos[i][1] / 100) * r.height];
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener("pointermove", function (e) {
      if (!decal) return;
      const r = toile.getBoundingClientRect();
      placer(i, ((e.clientX - r.left - decal[0]) / r.width) * 100, ((e.clientY - r.top - decal[1]) / r.height) * 100);
    });
    ["pointerup", "pointercancel"].forEach(function (t) {
      b.addEventListener(t, function () { if (decal) { decal = null; garder(); } });
    });
    b.addEventListener("keydown", function (e) {
      const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[e.key];
      if (!d) return;
      e.preventDefault();
      placer(i, etat.pos[i][0] + d[0], etat.pos[i][1] + d[1]);
      garder();
    });
    return b;
  });

  function placer(i, x, y) {
    const r = toile.getBoundingClientRect();
    const mx = (boites[i].offsetWidth / 2 / r.width) * 100;
    const my = (boites[i].offsetHeight / 2 / r.height) * 100;
    etat.pos[i] = [Math.min(100 - mx, Math.max(mx, x)), Math.min(100 - my, Math.max(my, y))];
    dessiner();
  }

  // Point où le segment vers (x2, y2) sort de la boîte i
  function bord(i, x1, y1, x2, y2) {
    const w = boites[i].offsetWidth / 2 + 3, h = boites[i].offsetHeight / 2 + 3;
    const dx = x2 - x1, dy = y2 - y1;
    const t = Math.min(dx ? w / Math.abs(dx) : Infinity, dy ? h / Math.abs(dy) : Infinity, 1);
    return [x1 + dx * t, y1 + dy * t];
  }
  function el(nom, attrs, texte) {
    const n = document.createElementNS(NS, nom);
    Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (texte) n.textContent = texte;
    return n;
  }
  function dessiner() {
    boites.forEach(function (b, i) { b.style.left = etat.pos[i][0] + "%"; b.style.top = etat.pos[i][1] + "%"; });
    const W = toile.clientWidth, H = toile.clientHeight;
    svg.textContent = "";
    if (!W) return;
    const defs = el("defs", {});
    const m = el("marker", { id: "pointe", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: "auto" });
    m.appendChild(el("path", { d: "M0 0L10 5L0 10z", fill: "#2b2b2b" }));
    defs.appendChild(m);
    svg.appendChild(defs);
    etat.fleches.forEach(function (f) {
      const a = [(etat.pos[f.de][0] / 100) * W, (etat.pos[f.de][1] / 100) * H];
      const b = [(etat.pos[f.vers][0] / 100) * W, (etat.pos[f.vers][1] / 100) * H];
      const p = bord(f.de, a[0], a[1], b[0], b[1]);
      const q = bord(f.vers, b[0], b[1], a[0], a[1]);
      svg.appendChild(el("line", { x1: p[0], y1: p[1], x2: q[0], y2: q[1], stroke: "#2b2b2b", "stroke-width": 1.8, "marker-end": "url(#pointe)" }));
      svg.appendChild(el("text", { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2 + 5, "text-anchor": "middle" }, f.verbe));
    });
  }
  function lister() {
    liste.textContent = "";
    etat.fleches.forEach(function (f, k) {
      const li = document.createElement("li");
      const v = document.createElement("em");
      v.textContent = f.verbe;
      li.append(NOMS[f.de] + " ", v, " " + NOMS[f.vers] + ". ");
      const x = document.createElement("button");
      x.type = "button";
      x.textContent = "Retirer";
      x.setAttribute("aria-label", "Retirer la flèche " + (k + 1));
      x.addEventListener("click", function () { etat.fleches.splice(k, 1); garder(); lister(); dessiner(); });
      li.appendChild(x);
      liste.appendChild(li);
    });
  }
  ["de", "vers"].forEach(function (n, k) {
    NOMS.forEach(function (nom, i) { form.elements[n].add(new Option(nom, i, false, i === (k ? 2 : 0))); });
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const de = Number(form.elements.de.value), vers = Number(form.elements.vers.value);
    const verbe = form.elements.verbe.value.trim();
    if (!verbe) { msg.textContent = "Écris un verbe."; return; }
    if (de === vers) { msg.textContent = "Choisis deux concepts différents."; return; }
    const meme = etat.fleches.find(function (f) { return (f.de === de && f.vers === vers) || (f.de === vers && f.vers === de); });
    if (meme) { msg.textContent = "Ces deux concepts sont déjà reliés. Retire d’abord l’autre flèche."; return; }
    msg.textContent = /^(est |sont )?li[ée]e?s? /i.test(verbe + " ")
      ? "Ajouté, mais « est lié à » est un lien faible. Dis plutôt comment l’un agit sur l’autre."
      : "";
    etat.fleches.push({ de: de, verbe: verbe, vers: vers });
    form.elements.verbe.value = "";
    garder(); lister(); dessiner();
  });
  $(".vider").addEventListener("click", function () {
    etat.fleches = [];
    etat.pos = DEPART.map(function (p) { return p.slice(); });
    msg.textContent = "";
    garder(); lister(); dessiner();
  });
  window.addEventListener("resize", dessiner);
  lister();

  // --- Références APA ---
  const apa = $("#apa");
  const CHAMPS = {
    article: ["auteur", "date", "titre", "lieu", "url"],
    encyclopedie: ["auteur", "date", "titre", "lieu", "url"],
    rapport: ["auteur", "date", "titre", "lieu", "url"],
    film: ["auteur", "date", "titre", "lieu", "url"],
    journal: ["auteur", "date", "titre", "lieu", "page"],
    loi: ["titre", "lieu"],
  };
  const LIEU = { article: "Nom du site", encyclopedie: "Nom de l’encyclopédie", rapport: "Éditeur (s’il est différent de l’auteur)", film: "Producteur", journal: "Nom du journal", loi: "Recueil et chapitre (ex. : RLRQ, c. E-12.001)" };
  const finir = function (s) { return /[.?!]$/.test(s) ? s : s + "."; };
  function majApa() {
    const t = apa.elements.type.value;
    const v = {};
    $$("[data-c]", apa).forEach(function (l) {
      const c = l.dataset.c;
      l.hidden = CHAMPS[t].indexOf(c) === -1;
      v[c] = l.hidden ? "" : apa.elements[c].value.trim();
    });
    $(".nom-lieu").textContent = LIEU[t];
    apa.elements.date.placeholder = t === "journal" ? "1995, 31 octobre" : "2017";
    // Chaque morceau : [texte, italique]
    const m = [];
    const date = "(" + (v.date || "s. d.") + "). ";
    const it = function (s) { m.push([s, true]); }, tx = function (s) { m.push([s, false]); };
    const titre = v.titre || "Titre";
    if (t === "loi") {
      it(titre); tx(", " + finir(v.lieu || "recueil, chapitre"));
    } else {
      if (v.auteur) tx(finir(v.auteur) + " " + date);
      if (t === "article" || t === "encyclopedie") {
        tx(finir(titre) + " "); if (!v.auteur) tx(date);
        if (v.lieu && t === "encyclopedie") tx("Dans ");
        if (v.lieu) { it(v.lieu); tx(". "); }
      } else if (t === "journal") {
        tx(finir(titre) + " "); if (!v.auteur) tx(date);
        it(v.lieu || "Nom du journal"); tx(v.page ? ", " + v.page + "." : ".");
      } else {
        it(titre); tx(t === "film" ? " [Film]. " : ". "); if (!v.auteur) tx(date);
        if (v.lieu && v.lieu !== v.auteur) tx(finir(v.lieu) + " ");
      }
      if (v.url) tx(v.url);
    }
    const sortie = $(".apa-sortie");
    sortie.textContent = "";
    m.forEach(function (x) {
      const n = document.createElement(x[1] ? "em" : "span");
      n.textContent = x[0];
      sortie.appendChild(n);
    });
    const an = (v.date.match(/\d{4}/) || ["s. d."])[0];
    const nom = v.auteur.indexOf(",") > 0 && v.auteur.indexOf(",") < 25 ? v.auteur.split(",")[0] : v.auteur.replace(/\.$/, "");
    $(".apa-texte").textContent = "Dans le réseau et dans le texte : " + (t === "loi" ? "(" + titre + ")" : "(" + (nom || titre) + ", " + an + ")");
    const tout = (v.auteur + " " + v.lieu + " " + v.url).toLowerCase();
    $(".apa-note").textContent = /chatgpt|copilot|gemini|claude\.ai|openai|perplexity/.test(tout)
      ? "Un robot conversationnel n’est pas une source. Trouve la vraie source, et déclare l’outil sous la bibliographie."
      : /wikip/.test(tout) ? "Wikipédia aide à démarrer. Descends au bas de l’article et cite plutôt une de ses sources." : "";
    $(".apa-ok").textContent = "";
  }
  apa.addEventListener("input", majApa);
  apa.addEventListener("submit", function (e) { e.preventDefault(); });
  majApa();
  $(".apa-copier").addEventListener("click", function () {
    const sortie = $(".apa-sortie");
    copier(sortie, sortie.textContent.trim(), $(".apa-ok"));
  });

  montrer(location.hash.slice(1), false);
});
