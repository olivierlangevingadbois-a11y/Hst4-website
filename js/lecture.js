/* ===================================================================
   Lecture interactive : questions dans le texte, définitions, progression.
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

  function el(balise, classe, texte) {
    const e = document.createElement(balise);
    if (classe) e.className = classe;
    if (texte) e.textContent = texte;
    return e;
  }

  const main = document.querySelector("main[data-periode]");
  if (main) pageDePeriode(main);
  document.querySelectorAll(".verif-q[data-demo]").forEach(function (q) {
    brancher(q, function () {});
  });
  accueil();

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
        const t = mot.textContent;
        bulle.appendChild(el("strong", "", t.charAt(0).toUpperCase() + t.slice(1)));
        document.body.appendChild(bulle);
        bulle.appendChild(document.createTextNode(mot.dataset.def));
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

  // ---------- Questions ----------
  function brancher(q, reussite, dejaReussie) {
    const retour = q.querySelector(".retour");
    let erreurs = 0;

    function relire() {
      const ids = (q.dataset.relire || "").split(" ").filter(function (id) { return document.getElementById(id); });
      if (!ids.length) return null;
      const b = el("button", "btn-petit clair", ids.length > 1 ? "Relire les passages" : "Relire le passage");
      b.type = "button";
      b.addEventListener("click", function () { montrerPassage(q, ids); });
      return b;
    }

    function dire(juste, verdict, detail) {
      retour.className = "retour " + (juste ? "juste" : "faux");
      retour.textContent = "";
      const p = el("p", "");
      p.appendChild(el("span", "verdict", verdict + " "));
      const d = el("span");
      d.innerHTML = detail || "";
      p.appendChild(d);
      retour.appendChild(p);
      if (juste && q.dataset.explication) {
        const x = el("p");
        x.innerHTML = q.dataset.explication;
        retour.appendChild(x);
      }
      const barre = el("div", "actions");
      if (!juste) {
        const r = relire();
        if (r) barre.appendChild(r);
      }
      if (barre.children.length) retour.appendChild(barre);
    }

    function reussir(verdict, detail) {
      dire(true, verdict || (erreurs ? "Voilà!" : "Bravo!"), detail);
      q.dataset.reussie = "1";
      if (!dejaReussie || !erreurs) reussite(erreurs === 0);
      dejaReussie = true;
      const recommencer = el("button", "btn-petit clair", "Refaire la question");
      recommencer.type = "button";
      recommencer.addEventListener("click", function () {
        erreurs = 0;
        retour.className = "retour";
        retour.textContent = "";
        delete q.dataset.reussie;
        moteurs[q.dataset.type].vider();
        const premier = q.querySelector("button, select");
        if (premier) premier.focus();
      });
      const barre = el("div", "actions");
      barre.appendChild(recommencer);
      retour.appendChild(barre);
    }

    function barreVerifier(action) {
      const barre = el("div", "actions");
      const b = el("button", "btn-petit", "Vérifier");
      b.type = "button";
      b.disabled = true;
      b.addEventListener("click", action);
      barre.appendChild(b);
      q.insertBefore(barre, retour);
      return b;
    }

    function melanger(liste) {
      const enfants = Array.from(liste.children);
      for (let i = enfants.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = enfants[i];
        enfants[i] = enfants[j];
        enfants[j] = t;
      }
      enfants.forEach(function (e) { liste.appendChild(e); });
    }

    const moteurs = {
      choix: (function () {
        const liste = q.querySelector(".choix");
        if (!liste) return null;
        const boutons = Array.from(liste.querySelectorAll("button"));
        melanger(liste);
        boutons.forEach(function (b) {
          b.addEventListener("click", function () {
            if (b.dataset.bon) {
              b.classList.add("bon");
              boutons.forEach(function (x) { x.disabled = true; });
              reussir("", b.dataset.retour.replace(/^Exact\. ?/, ""));
            } else {
              erreurs++;
              b.classList.add("mauvais");
              b.disabled = true;
              dire(false, "Pas tout à fait.", b.dataset.retour);
            }
          });
        });
        return {
          vider: function () {
            boutons.forEach(function (b) { b.disabled = false; b.classList.remove("bon", "mauvais"); });
            melanger(liste);
          },
        };
      })(),

      classer: (function () {
        const liste = q.querySelector(".classer");
        if (!liste) return null;
        const rangees = Array.from(liste.children);
        rangees.forEach(function (li) {
          const boutons = Array.from(li.querySelectorAll("button"));
          boutons.forEach(function (b) {
            b.addEventListener("click", function () {
              boutons.forEach(function (x) { x.classList.remove("mauvais"); x.setAttribute("aria-pressed", "false"); });
              b.setAttribute("aria-pressed", "true");
              if (b.dataset.v === li.dataset.bon) {
                b.classList.add("bon");
                li.classList.add("reussi");
                boutons.forEach(function (x) { x.disabled = true; });
                const reste = rangees.filter(function (r) { return !r.classList.contains("reussi"); }).length;
                if (!reste) reussir(erreurs ? "Tout est classé." : "Sans faute!", "");
                else {
                  retour.className = "retour";
                  retour.textContent = "";
                  const suivant = rangees.find(function (r) { return !r.classList.contains("reussi"); });
                  if (document.activeElement === document.body || document.activeElement === b) {
                    suivant.querySelector("button").focus({ preventScroll: true });
                  }
                }
              } else {
                erreurs++;
                b.classList.add("mauvais");
                b.disabled = true;
                const texte = li.querySelector(".element").innerHTML;
                dire(false, "À revoir :", texte);
              }
            });
          });
        });
        return {
          vider: function () {
            rangees.forEach(function (li) {
              li.classList.remove("reussi");
              li.querySelectorAll("button").forEach(function (b) {
                b.disabled = false;
                b.classList.remove("bon", "mauvais");
                b.setAttribute("aria-pressed", "false");
              });
            });
          },
        };
      })(),

      ordre: (function () {
        const liste = q.querySelector(".ordre");
        if (!liste) return null;
        const boutons = Array.from(liste.querySelectorAll("button"));
        let suite = [];
        const verifier = barreVerifier(function () {
          const juste = suite.every(function (b, i) { return Number(b.dataset.rang) === i + 1; });
          verifier.disabled = true;
          if (juste) {
            boutons.forEach(function (b) {
              b.disabled = true;
              b.classList.add("bon");
              const info = el("span", "info");
              info.innerHTML = b.dataset.info;
              b.appendChild(info);
              liste.appendChild(b.parentNode);
            });
            suite.forEach(function (b) { liste.appendChild(b.parentNode); });
            reussir(erreurs ? "C’est le bon ordre." : "Sans faute!", "");
          } else {
            erreurs++;
            let bien = 0;
            while (bien < suite.length && Number(suite[bien].dataset.rang) === bien + 1) bien++;
            suite.slice(bien).forEach(function (b) { b.classList.add("mauvais"); });
            suite = suite.slice(0, bien);
            numeroter();
            dire(false, "Pas encore.", bien
              ? (bien === 1 ? "Le premier élément est bien placé. " : "Les " + bien + " premiers éléments sont bien placés. ") + "Reprends à partir de là."
              : "Cherche d’abord l’élément qui vient en premier.");
          }
        });
        function numeroter() {
          boutons.forEach(function (b) {
            const i = suite.indexOf(b);
            const rang = b.querySelector(".rang");
            if (i === -1) {
              rang.textContent = "";
              delete b.dataset.place;
              b.removeAttribute("aria-label");
            } else {
              rang.textContent = i + 1;
              b.dataset.place = i + 1;
              b.setAttribute("aria-label", "Position " + (i + 1) + " : " + b.querySelector(".t").textContent);
            }
          });
          verifier.disabled = suite.length !== boutons.length;
        }
        boutons.forEach(function (b) {
          b.addEventListener("click", function () {
            boutons.forEach(function (x) { x.classList.remove("mauvais"); });
            const i = suite.indexOf(b);
            if (i === -1) suite.push(b);
            else suite.splice(i, 1);
            numeroter();
          });
        });
        return {
          vider: function () {
            suite = [];
            boutons.forEach(function (b) {
              b.disabled = false;
              b.classList.remove("bon", "mauvais");
              const info = b.querySelector(".info");
              if (info) info.remove();
            });
            melanger(liste);
            numeroter();
          },
        };
      })(),

      trous: (function () {
        const texte = q.querySelector(".trous");
        if (!texte) return null;
        const listes = Array.from(texte.querySelectorAll("select"));
        const verifier = barreVerifier(function () {
          const fautes = listes.filter(function (s) {
            const bon = s.value === s.dataset.bon;
            s.classList.toggle("bon", bon);
            s.classList.toggle("mauvais", !bon);
            if (bon) s.disabled = true;
            return !bon;
          });
          verifier.disabled = true;
          if (!fautes.length) reussir(erreurs ? "Tout est juste maintenant." : "Sans faute!", "");
          else {
            erreurs++;
            dire(false, fautes.length === 1 ? "Il reste un mot à corriger." : "Il reste " + fautes.length + " mots à corriger.", "");
          }
        });
        listes.forEach(function (s) {
          s.addEventListener("change", function () {
            s.classList.remove("mauvais");
            verifier.disabled = listes.some(function (x) { return !x.value; });
          });
        });
        return {
          vider: function () {
            listes.forEach(function (s) { s.disabled = false; s.value = ""; s.classList.remove("bon", "mauvais"); });
            verifier.disabled = true;
          },
        };
      })(),
    };

    if (dejaReussie) {
      retour.className = "retour juste";
      retour.appendChild(el("span", "verdict", "Déjà réussie."));
      retour.appendChild(document.createTextNode(" Tu peux la refaire pour réviser."));
    }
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
