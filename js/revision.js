/* ===================================================================
   Révision : un atelier à la fois, filtre par période, série mélangée,
   relecture du cours dans une fenêtre. La progression et les brouillons
   restent dans le navigateur de l'élève : rien n'est envoyé ailleurs.
   =================================================================== */
(function () {
  "use strict";

  const main = document.querySelector("main.revision");
  if (!main) return;
  const el = window.HQC.el;

  // ---------- Mémoire ----------
  const CLE = "hqc-revision";
  let m = {};
  try {
    m = JSON.parse(localStorage.getItem(CLE)) || {};
  } catch (e) {
    m = {};
  }
  m.reponses = m.reponses || {};

  function enregistrer() {
    try {
      localStorage.setItem(CLE, JSON.stringify(m));
    } catch (e) {
      /* navigation privée : la page fonctionne, sans mémoire */
    }
  }

  const ateliers = Array.from(main.querySelectorAll(".atelier"));
  const exercices = Array.from(main.querySelectorAll(".exercice"));
  const sommaire = main.querySelector(".sommaire");
  const effacer = main.querySelector(".effacer-progres");
  const filtres = main.querySelector(".filtres");
  const boutonImprimer = filtres.querySelector(".imprimer");
  const petitEcran = window.matchMedia("(max-width: 860px)");
  const ateliersNotes = ateliers.filter(function (a) { return a.id !== "melange"; });

  // copie intacte de chaque exercice, pour la série mélangée
  const intacts = {};
  exercices.forEach(function (x) { intacts[x.id] = x.outerHTML; });

  function lien(id) {
    return sommaire.querySelector('a[href="#' + id + '"]');
  }

  // ---------- Progression ----------
  function majProgres() {
    let finis = 0;
    ateliersNotes.forEach(function (a) {
      const questions = Array.from(a.querySelectorAll(".verif-q"));
      const faites = questions.filter(function (q) { return m.reponses[q.id]; }).length;
      const l = lien(a.id);
      let nb = l.querySelector(".s-nb");
      if (!nb) {
        nb = el("span", "s-nb");
        l.appendChild(nb);
      }
      nb.textContent = faites && faites < questions.length ? faites + " sur " + questions.length : "";
      if (faites === questions.length) {
        finis++;
        l.dataset.fait = "1";
        nb.textContent = "terminé";
      } else delete l.dataset.fait;
    });
    sommaire.querySelector(".s-compte").textContent = "(" + finis + " sur " + ateliersNotes.length + ")";
    effacer.hidden = !Object.keys(m.reponses).length;
    enregistrer();
  }

  // ---------- Relire le passage du cours dans une fenêtre ----------
  const pages = {};
  function chercherPage(adresse) {
    if (!pages[adresse]) {
      pages[adresse] = fetch(adresse).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      }).then(function (t) { return new DOMParser().parseFromString(t, "text/html"); });
      pages[adresse].catch(function () { delete pages[adresse]; });
    }
    return pages[adresse];
  }

  let fenetre = null;
  function ouvrirPassage(cibles) {
    Promise.all(cibles.map(function (c) {
      const morceaux = c.split("#");
      return chercherPage(morceaux[0]).then(function (doc) {
        const passage = doc.getElementById(morceaux[1]);
        if (!passage) throw new Error(c);
        return { adresse: c, section: passage.closest(".realite").querySelector("h3").textContent, passage: document.importNode(passage, true) };
      });
    })).then(function (passages) {
      if (!fenetre) {
        fenetre = el("dialog", "relecture");
        fenetre.setAttribute("aria-label", "Passage du cours");
        fenetre.addEventListener("click", function (e) { if (e.target === fenetre) fenetre.close(); });
        document.body.appendChild(fenetre);
      }
      fenetre.textContent = "";
      const contenu = el("div", "relecture-contenu lecture");
      const fermer = el("button", "btn-petit", "Revenir à la question");
      fermer.type = "button";
      fermer.addEventListener("click", function () { fenetre.close(); });
      let section = "";
      passages.forEach(function (p) {
        if (p.section !== section) contenu.appendChild(el("h2", "", p.section));
        section = p.section;
        p.passage.removeAttribute("id");
        const definitions = el("dl", "relecture-mots");
        p.passage.querySelectorAll(".mot").forEach(function (mot) {
          const t = mot.dataset.nom || mot.textContent;
          definitions.appendChild(el("dt", "", t.charAt(0).toUpperCase() + t.slice(1)));
          const definition = el("dd");
          definition.innerHTML = mot.dataset.def;
          definitions.appendChild(definition);
          mot.replaceWith(el("strong", "", mot.textContent));
        });
        contenu.appendChild(p.passage);
        if (definitions.children.length) contenu.appendChild(definitions);
      });
      const vers = el("a", "", "Ouvrir cette section du cours");
      vers.href = passages[0].adresse;
      const barre = el("div", "relecture-barre");
      barre.appendChild(fermer);
      barre.appendChild(vers);
      fenetre.appendChild(contenu);
      fenetre.appendChild(barre);
      fenetre.showModal();
      fenetre.scrollTop = contenu.scrollTop = 0;
      fermer.focus({ preventScroll: true });
    }).catch(function () {
      location.href = cibles[0];
    });
  }

  function brancher(q, reussite, deja) {
    window.HQC.brancher(q, {
      reussite: reussite,
      dejaReussie: deja,
      relire: function () {
        const cibles = (q.dataset.relire || "").split(" ").filter(Boolean);
        if (!cibles.length) return null;
        const b = el("button", "btn-petit clair", "Relire le cours");
        b.type = "button";
        b.addEventListener("click", function () { ouvrirPassage(cibles); });
        return b;
      },
    });
  }

  exercices.forEach(function (x) {
    x.querySelectorAll(".verif-q").forEach(function (q) {
      brancher(q, function (premierEssai) {
        m.reponses[q.id] = premierEssai ? 1 : 2;
        majProgres();
      }, Boolean(m.reponses[q.id]));
    });
  });

  // ---------- Filtre par période ----------
  const boutonsPeriode = Array.from(filtres.querySelectorAll("[data-p]"));
  function filtrer() {
    boutonsPeriode.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.p === (m.periode || ""))); });
    exercices.forEach(function (x) {
      x.hidden = Boolean(m.periode) && x.dataset.periode !== "0" && x.dataset.periode !== m.periode;
    });
  }
  boutonsPeriode.forEach(function (b) {
    b.addEventListener("click", function () {
      m.periode = b.dataset.p;
      enregistrer();
      filtrer();
      if (!document.getElementById("melange").hidden) nouvelleSerie();
    });
  });
  boutonImprimer.addEventListener("click", function () { window.imprimerPage(); });

  // ---------- Un atelier à la fois ----------
  function montrer(id, bouger) {
    const cible = document.getElementById(id);
    const atelier = cible && cible.closest(".atelier");
    if (!atelier) return false;
    if (cible !== atelier && cible.closest("[hidden]")) {
      m.periode = "";
      filtrer();
    }
    ateliers.forEach(function (a) { a.hidden = a !== atelier; });
    sommaire.querySelectorAll("a[aria-current]").forEach(function (a) { a.removeAttribute("aria-current"); });
    lien(atelier.id).setAttribute("aria-current", "true");
    filtres.hidden = atelier.dataset.num === "0";
    boutonImprimer.hidden = atelier.id === "melange";
    if (atelier.id === "melange") {
      if (!atelier.querySelector(".tirage").children.length) nouvelleSerie();
    } else {
      m.ici = atelier.id;
      enregistrer();
    }
    if (bouger) {
      if (cible === atelier) {
        const titre = atelier.querySelector("h2");
        titre.focus({ preventScroll: true });
        (filtres.hidden ? titre : filtres).scrollIntoView({ block: "start", behavior: "instant" });
      } else cible.scrollIntoView({ block: "start", behavior: "instant" });
    }
    return true;
  }

  const anciens = { "serie-mixte": "melange", "reponses-longues": "oi-9" };
  function suivreAdresse(bouger) {
    let id = decodeURIComponent(location.hash.slice(1));
    id = anciens[id] || id;
    return Boolean(id) && montrer(id, bouger);
  }
  window.addEventListener("hashchange", function () { suivreAdresse(true); });
  // un lien vers l'atelier déjà ouvert doit quand même y remonter
  main.parentNode.addEventListener("click", function (e) {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.getAttribute("href") === location.hash) {
      e.preventDefault();
      suivreAdresse(true);
    }
  });

  if (petitEcran.matches) {
    sommaire.open = false;
    sommaire.addEventListener("click", function (e) { if (e.target.closest("a")) sommaire.open = false; });
  }

  effacer.addEventListener("click", function () {
    if (!window.confirm("Effacer toutes tes réponses de la page Révision?")) return;
    try {
      localStorage.removeItem(CLE);
      Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf("hqc-brouillon-") === 0) sessionStorage.removeItem(k); });
    } catch (e) { /* rien à effacer */ }
    history.replaceState(null, "", location.pathname);
    location.reload();
  });

  // ---------- Série mélangée ----------
  const LONGUEUR = 10;
  const tirage = main.querySelector(".tirage");

  function melanger(liste) {
    for (let i = liste.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = liste[i];
      liste[i] = liste[j];
      liste[j] = t;
    }
    return liste;
  }

  // un exercice par opération, puis un deuxième tour, jusqu'à dix
  function tirer() {
    const paquets = ateliersNotes.filter(function (a) { return a.dataset.num !== "0"; }).map(function (a) {
      return melanger(Array.from(a.querySelectorAll(".exercice")).filter(function (x) {
        return !x.hasAttribute("data-ecrit") && (!m.periode || x.dataset.periode === m.periode);
      }).map(function (x) { return { id: x.id, atelier: a }; }));
    });
    const serie = [];
    for (let tour = 0; serie.length < LONGUEUR && tour < 8; tour++) {
      melanger(paquets).forEach(function (p) {
        if (p[tour] && serie.length < LONGUEUR) serie.push(p[tour]);
      });
    }
    return melanger(serie);
  }

  function nouvelleSerie() {
    const serie = tirer();
    const resultats = [];
    let rang = 0;

    function question() {
      tirage.textContent = "";
      if (rang === serie.length) {
        bilan();
        return;
      }
      const carte = serie[rang];
      const etat = el("p", "tirage-etat", "Question " + (rang + 1) + " sur " + serie.length);
      etat.setAttribute("tabindex", "-1");
      tirage.appendChild(etat);
      const boite = el("div");
      boite.innerHTML = intacts[carte.id].replace(/\b(id|aria-labelledby|aria-describedby)="/g, '$1="t-');
      const x = boite.firstElementChild;
      x.hidden = false;
      tirage.appendChild(x);

      const suite = el("div", "tirage-suite");
      const bouton = el("button", "btn-petit clair", "Passer cette question");
      bouton.type = "button";
      bouton.addEventListener("click", function () {
        if (resultats.length === rang) resultats.push(false);
        rang++;
        question();
        const debut = tirage.firstElementChild;
        debut.focus({ preventScroll: true });
        debut.scrollIntoView({ block: "start", behavior: "instant" });
      });
      suite.appendChild(bouton);
      tirage.appendChild(suite);

      brancher(x.querySelector(".verif-q"), function (premierEssai) {
        if (resultats.length > rang) return;
        resultats.push(premierEssai);
        const original = x.querySelector(".verif-q").id.slice(2);
        if (!m.reponses[original]) m.reponses[original] = premierEssai ? 1 : 2;
        majProgres();
        const p = el("p", "tirage-oi", "L’opération : ");
        const a = el("a", "", carte.atelier.dataset.nom);
        a.href = "#" + carte.atelier.id;
        p.appendChild(a);
        suite.insertBefore(p, bouton);
        bouton.className = "btn-petit";
        bouton.textContent = rang + 1 === serie.length ? "Voir mon résultat" : "Question suivante";
      }, false);
    }

    function bilan() {
      const bonnes = resultats.filter(Boolean).length;
      const titre = el("p", "tirage-etat", bonnes + " sur " + serie.length + " au premier essai");
      titre.setAttribute("tabindex", "-1");
      tirage.appendChild(titre);
      const vus = {};
      const revoir = serie.filter(function (c, i) {
        if (resultats[i] || vus[c.atelier.id]) return false;
        vus[c.atelier.id] = true;
        return true;
      });
      if (revoir.length) {
        tirage.appendChild(el("p", "", "À retravailler :"));
        const ul = el("ul");
        revoir.forEach(function (c) {
          const li = el("li");
          const a = el("a", "", c.atelier.dataset.nom);
          a.href = "#" + c.atelier.id;
          li.appendChild(a);
          ul.appendChild(li);
        });
        tirage.appendChild(ul);
      } else tirage.appendChild(el("p", "", "Tu choisis la bonne recette à chaque fois. Passe aux réponses écrites, dans l’atelier 9."));
      const encore = el("button", "btn-petit", "Tirer une nouvelle série");
      encore.type = "button";
      encore.addEventListener("click", function () {
        nouvelleSerie();
        tirage.firstElementChild.focus({ preventScroll: true });
      });
      const barre = el("div", "tirage-suite");
      barre.appendChild(encore);
      tirage.appendChild(barre);
    }

    question();
  }

  // ---------- Départ ----------
  const ici = m.ici && document.getElementById(m.ici) ? m.ici : "";
  if (ici && ici !== ateliersNotes[0].id) {
    const bouton = document.getElementById("reprendre");
    bouton.href = "#" + ici;
    bouton.textContent = "Reprendre : " + document.getElementById(ici).dataset.nom;
  }
  filtrer();
  majProgres();
  if (!suivreAdresse(true)) montrer(ici || ateliersNotes[0].id, false);
})();
