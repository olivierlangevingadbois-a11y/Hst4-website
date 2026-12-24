/* ===================================================================
   Pages de période et accueil : progression, définitions, relecture.
   Les questions elles-mêmes sont dans js/questions.js, chargé avant.
   La progression reste dans le navigateur de l'élève (localStorage) :
   rien n'est envoyé ailleurs.
   =================================================================== */
(function () {
  "use strict";

  // ---------- Mémoire ----------
  const CLE = "hqc-lecture";
  let memoire = {};
  try {
    memoire = JSON.parse(localStorage.getItem(CLE)) || {};
  } catch (e) {
    memoire = {};
  }

  function enregistrer() {
    try {
      localStorage.setItem(CLE, JSON.stringify(memoire));
    } catch (e) {
      /* navigation privée : la page fonctionne, sans mémoire */
    }
  }

  const el = window.HQC.el;

  /* « Relire le passage » : ici, le passage est plus haut dans la même page. */
  function brancher(q, reussite, dejaReussie) {
    window.HQC.brancher(q, {
      reussite: reussite,
      dejaReussie: dejaReussie,
      relire: function () {
        const ids = (q.dataset.relire || "").split(" ").filter(function (id) { return document.getElementById(id); });
        if (!ids.length) return null;
        const b = el("button", "btn-petit clair", ids.length > 1 ? "Relire les passages" : "Relire le passage");
        b.type = "button";
        b.addEventListener("click", function () { montrerPassage(q, ids); });
        return b;
      },
    });
  }

  const main = document.querySelector("main[data-periode]");
  if (main) pageDePeriode(main);
  accueil();
  examens();

  // ---------- Mini-examens : résultat gardé par js/examen.js ----------
  function examens() {
    let resultats = {};
    try {
      resultats = JSON.parse(localStorage.getItem("hqc-examens")) || {};
    } catch (e) { /* aucun résultat à montrer */ }
    document.querySelectorAll("[data-examen-resultat]").forEach(function (zone) {
      const x = resultats[zone.dataset.examenResultat];
      if (!x) return;
      const scores = [x.score, x.meilleur].filter(function (s) { return typeof s === "number"; });
      if (scores.length) zone.textContent = "Meilleur résultat : " + String(Math.max.apply(null, scores)).replace(".", ",") + " sur " + (zone.dataset.sur || 30);
      else if (x.fini) zone.textContent = "Il te reste des réponses à évaluer.";
      else if (x.faites) zone.textContent = "En cours : " + x.faites + (x.faites > 1 ? " questions répondues" : " question répondue") + " sur " + (zone.dataset.questions || 10);
    });
  }

  // ---------- Accueil : où en est l'élève ----------
  function accueil() {
    document.querySelectorAll("[data-avancement]").forEach(function (zone) {
      const m = memoire[zone.dataset.avancement];
      if (!m || !m.total) return;
      const faits = Object.keys(m.sections || {}).length;
      if (!faits && !m.ici) return;
      zone.textContent = faits + " section" + (faits > 1 ? "s" : "") + " sur " + m.total + " réussie" + (faits > 1 ? "s" : "");
      const jauge = el("span", "jauge");
      const remplie = el("span");
      remplie.style.width = (100 * faits) / m.total + "%";
      jauge.appendChild(remplie);
      zone.appendChild(jauge);
    });

    const bouton = document.querySelector("[data-reprendre]");
    if (!bouton) return;
    let dernier = null;
    Object.keys(memoire).forEach(function (n) {
      const m = memoire[n];
      if (m && m.ici && (!dernier || m.quand > dernier.quand)) dernier = { n: n, ici: m.ici, titre: m.titre, quand: m.quand };
    });
    if (dernier) {
      bouton.href = "pages/periode-" + dernier.n + ".html#" + dernier.ici;
      bouton.textContent = "Reprendre : " + dernier.titre;
    }
  }

  // ---------- Page de période ----------
  function pageDePeriode(main) {
    const n = main.dataset.periode;
    const m = (memoire[n] = memoire[n] || {});
    m.reponses = m.reponses || {};
    m.sections = m.sections || {};
    m.savoirs = m.savoirs || {};
    const sections = Array.from(main.querySelectorAll(".realite"));
    m.total = sections.length;

    const sommaire = main.querySelector(".sommaire");
    if (window.matchMedia("(max-width: 860px)").matches) {
      sommaire.open = false;
      sommaire.addEventListener("click", function (e) {
        if (e.target.closest("a")) sommaire.open = false;
      });
    }

    const effacer = main.querySelector(".effacer-progres");

    function lien(id) {
      return sommaire.querySelector('a[data-section="' + id + '"]');
    }

    function majProgres() {
      sections.forEach(function (s) {
        const questions = Array.from(s.querySelectorAll(".verif-q"));
        const fini = questions.every(function (q) { return m.reponses[q.id]; });
        const a = lien(s.id);
        if (fini) {
          m.sections[s.id] = 1;
          a.dataset.fait = "1";
          a.setAttribute("aria-label", a.textContent + " (section réussie)");
        } else {
          delete m.sections[s.id];
          delete a.dataset.fait;
          a.removeAttribute("aria-label");
        }
      });
      const faits = Object.keys(m.sections).length;
      sommaire.querySelector(".s-compte").textContent = "(" + faits + " sur " + sections.length + ")";
      effacer.hidden = !Object.keys(m.reponses).length && !Object.keys(m.savoirs).length;
      enregistrer();
    }

    main.querySelectorAll(".verif-q").forEach(function (q) {
      const deja = m.reponses[q.id];
      brancher(q, function (premierEssai) {
        m.reponses[q.id] = premierEssai ? 1 : 2;
        majProgres();
      }, Boolean(deja));
    });

    effacer.addEventListener("click", function () {
      if (!window.confirm("Effacer tes réponses et tes cases cochées pour cette période?")) return;
      delete memoire[n];
      enregistrer();
      location.hash = "";
      location.reload();
    });

    // Cases « Tout ce que tu dois savoir »
    const cases = Array.from(main.querySelectorAll(".savoirs input"));
    const compte = main.querySelector(".savoirs-compte");
    function majSavoirs() {
      const k = cases.filter(function (c) { return c.checked; }).length;
      compte.textContent = k ? k + " sur " + cases.length + "." : "";
    }
    cases.forEach(function (c) {
      c.checked = Boolean(m.savoirs[c.value]);
      c.addEventListener("change", function () {
        if (c.checked) m.savoirs[c.value] = 1;
        else delete m.savoirs[c.value];
        majSavoirs();
        majProgres();
      });
    });
    majSavoirs();

    // Reprendre où l'élève était
    const bouton = document.getElementById("reprendre");
    if (m.ici && document.getElementById(m.ici) && m.ici !== sections[0].id) {
      bouton.href = "#" + m.ici;
      bouton.textContent = "Reprendre : " + m.titre;
    }

    // Section en cours de lecture
    if ("IntersectionObserver" in window) {
      const vues = new Set();
      const guetteur = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (e) {
          if (e.isIntersecting) vues.add(e.target);
          else vues.delete(e.target);
        });
        const courante = sections.find(function (s) { return vues.has(s); });
        sommaire.querySelectorAll("a[aria-current]").forEach(function (a) { a.removeAttribute("aria-current"); });
        if (!courante) return;
        lien(courante.id).setAttribute("aria-current", "true");
        m.ici = courante.id;
        m.titre = courante.dataset.court;
        m.quand = Date.now();
        enregistrer();
      }, { rootMargin: "-20% 0px -70% 0px" });
      sections.forEach(function (s) { guetteur.observe(s); });
    }

    majProgres();
    definitions(main);
  }

  // ---------- Définitions ----------
  function definitions(zone) {
    let bulle = null;
    let source = null;

    function fermer(rendreFocus) {
      if (!bulle) return;
      bulle.remove();
      source.setAttribute("aria-expanded", "false");
      source.removeAttribute("aria-describedby");
      if (rendreFocus) source.focus();
      bulle = source = null;
    }

    zone.querySelectorAll(".mot").forEach(function (mot) {
      mot.setAttribute("aria-expanded", "false");
      mot.addEventListener("click", function (e) {
        e.stopPropagation();
        const meme = source === mot;
        fermer(false);
        if (meme) return;
        source = mot;
        bulle = el("div", "bulle");
        bulle.id = "bulle-definition";
        bulle.setAttribute("role", "status");
        const t = mot.dataset.nom || mot.textContent;
        bulle.appendChild(el("strong", "", t.charAt(0).toUpperCase() + t.slice(1)));
        document.body.appendChild(bulle);
        const definition = el("span");
        definition.innerHTML = mot.dataset.def;
        bulle.appendChild(definition);
        mot.setAttribute("aria-expanded", "true");
        mot.setAttribute("aria-describedby", bulle.id);
        const r = mot.getClientRects()[0];
        const largeur = document.documentElement.clientWidth;
        const x = Math.max(16, Math.min(r.left, largeur - bulle.offsetWidth - 16));
        const dessous = mot.getBoundingClientRect().bottom + 8;
        const place = dessous + bulle.offsetHeight < window.innerHeight;
        const y = place ? dessous : r.top - bulle.offsetHeight - 8;
        bulle.style.left = x + window.scrollX + "px";
        bulle.style.top = y + window.scrollY + "px";
      });
    });
    document.addEventListener("click", function (e) {
      if (bulle && !bulle.contains(e.target)) fermer(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") fermer(true);
    });
    window.addEventListener("resize", function () { fermer(false); });
  }

  // ---------- Relire le passage, puis revenir ----------
  let boutonRetour = null;
  function montrerPassage(q, ids) {
    document.querySelectorAll(".a-relire").forEach(function (e) { e.classList.remove("a-relire"); });
    if (boutonRetour) boutonRetour.remove();
    ids.forEach(function (id) { document.getElementById(id).classList.add("a-relire"); });
    const premier = document.getElementById(ids[0]);
    premier.setAttribute("tabindex", "-1");
    premier.focus({ preventScroll: true });
    premier.scrollIntoView({ block: "start" });
    boutonRetour = el("button", "btn-petit revenir", "Revenir à la question");
    boutonRetour.type = "button";
    boutonRetour.addEventListener("click", function () {
      boutonRetour.remove();
      boutonRetour = null;
      document.querySelectorAll(".a-relire").forEach(function (e) { e.classList.remove("a-relire"); });
      q.scrollIntoView({ block: "center" });
      const suivant = q.querySelector("button:enabled, select:enabled");
      if (suivant) suivant.focus({ preventScroll: true });
    });
    document.body.appendChild(boutonRetour);
  }
})();
