/* ===================================================================
   Mini-examens et examen blanc : rien n'est corrigé avant la fin.
   Les questions fermées sont corrigées par la page; l'élève s'accorde
   lui-même les points de ses réponses écrites, critère par critère.
   Tout reste dans le navigateur (localStorage) : rien n'est envoyé.
   =================================================================== */
(function () {
  "use strict";

  const main = document.querySelector("main[data-examen]");
  if (!main) return;
  const el = window.HQC.el;
  const n = main.dataset.examen;

  // ---------- Mémoire ----------
  const CLE = "hqc-examens";
  let memoire = {};
  try {
    memoire = JSON.parse(localStorage.getItem(CLE)) || {};
  } catch (e) {
    memoire = {};
  }
  function neuf(ancien) {
    return { version: main.dataset.version, rep: {}, points: {}, fini: false, score: null, faites: 0, meilleur: ancien ? ancien.meilleur : null };
  }
  // Si les questions ont changé depuis la dernière visite, les anciennes réponses ne valent plus
  if (!memoire[n] || memoire[n].version !== main.dataset.version) memoire[n] = neuf(memoire[n]);
  let m = memoire[n];
  function enregistrer() {
    try {
      localStorage.setItem(CLE, JSON.stringify(memoire));
    } catch (e) {
      /* navigation privée : la page fonctionne, sans mémoire */
    }
  }

  // ---------- Petits outils ----------
  function demi(x) { return Math.floor(x * 2 + 1e-9) / 2; } // demi-point inférieur
  function nombre(x) { return String(x).replace(".", ","); }
  function points(x) { return nombre(x) + (x >= 2 ? " points" : " point"); }
  function presser(b, oui) { b.setAttribute("aria-pressed", String(oui)); }
  function estPresse(b) { return b.getAttribute("aria-pressed") === "true"; }
  function info(b) {
    const s = el("span", "info");
    s.innerHTML = b.dataset.info || b.dataset.retour;
    return s;
  }
  function paragraphe(html) {
    const p = el("p");
    p.innerHTML = html;
    return p;
  }

  /* Plus longue suite d'éléments déjà dans le bon ordre */
  function suiteCroissante(rangs) {
    const longueurs = [];
    const avant = [];
    let fin = -1;
    rangs.forEach(function (r, i) {
      longueurs[i] = 1;
      avant[i] = -1;
      for (let j = 0; j < i; j++) {
        if (rangs[j] < r && longueurs[j] + 1 > longueurs[i]) {
          longueurs[i] = longueurs[j] + 1;
          avant[i] = j;
        }
      }
      if (fin === -1 || longueurs[i] > longueurs[fin]) fin = i;
    });
    const bons = [];
    for (let i = fin; i !== -1; i = avant[i]) bons.push(rangs[i]);
    return bons;
  }

  /* ---------- Moteurs ----------
     lire()      réponse à garder en mémoire
     mettre(r)   remet une réponse à l'écran
     etat()      "vide", "partiel" ou "complet"
     corriger()  verrouille, montre la bonne réponse et rend les points (null : à évaluer) */
  const moteurs = {
    ordre: function (q, change) {
      const liste = q.querySelector(".ordre");
      const boutons = Array.from(liste.querySelectorAll("button"));
      let suite = [];
      function numeroter() {
        boutons.forEach(function (b) {
          const i = suite.indexOf(b);
          b.querySelector(".rang").textContent = i === -1 ? "" : i + 1;
          if (i === -1) {
            delete b.dataset.place;
            b.removeAttribute("aria-label");
          } else {
            b.dataset.place = i + 1;
            b.setAttribute("aria-label", "Position " + (i + 1) + " : " + b.querySelector(".t").textContent);
          }
        });
      }
      boutons.forEach(function (b) {
        b.addEventListener("click", function () {
          const i = suite.indexOf(b);
          if (i === -1) suite.push(b);
          else suite.splice(i, 1);
          numeroter();
          change();
        });
      });
      return {
        lire: function () { return suite.map(function (b) { return boutons.indexOf(b); }); },
        mettre: function (r) { suite = r.map(function (i) { return boutons[i]; }); numeroter(); },
        etat: function () { return !suite.length ? "vide" : suite.length < boutons.length ? "partiel" : "complet"; },
        corriger: function (retour, max) {
          const bons = suiteCroissante(suite.map(function (b) { return Number(b.dataset.rang); }));
          boutons.slice().sort(function (a, b) { return a.dataset.rang - b.dataset.rang; }).forEach(function (b) {
            b.disabled = true;
            if (suite.indexOf(b) !== -1) b.classList.add(bons.indexOf(Number(b.dataset.rang)) !== -1 ? "bon" : "mauvais");
            b.appendChild(info(b));
            liste.appendChild(b.parentNode);
          });
          if (suite.length) {
            retour.appendChild(paragraphe(bons.length === boutons.length ? "Tout est dans le bon ordre."
              : "Voici le bon ordre. Le chiffre montre la place que tu avais choisie."));
          } else retour.appendChild(paragraphe("Voici le bon ordre."));
          return bons.length ? demi((max * (bons.length - 1)) / (boutons.length - 1)) : 0;
        },
      };
    },

    classer: function (q, change) {
      const rangees = Array.from(q.querySelectorAll(".classer > li"));
      function choisi(li) { return Array.from(li.querySelectorAll("button")).find(estPresse); }
      rangees.forEach(function (li) {
        const boutons = Array.from(li.querySelectorAll("button"));
        boutons.forEach(function (b) {
          b.addEventListener("click", function () {
            const deja = estPresse(b);
            boutons.forEach(function (x) { presser(x, x === b && !deja); });
            change();
          });
        });
      });
      return {
        lire: function () { return rangees.map(function (li) { const b = choisi(li); return b ? b.dataset.v : ""; }); },
        mettre: function (r) {
          rangees.forEach(function (li, i) {
            li.querySelectorAll("button").forEach(function (b) { presser(b, b.dataset.v === r[i]); });
          });
        },
        etat: function () {
          const faits = rangees.filter(choisi).length;
          return !faits ? "vide" : faits < rangees.length ? "partiel" : "complet";
        },
        corriger: function (retour, max) {
          let bons = 0;
          rangees.forEach(function (li) {
            const c = choisi(li);
            li.querySelectorAll("button").forEach(function (b) {
              b.disabled = true;
              if (b.dataset.v === li.dataset.bon) {
                b.classList.add(b === c ? "bon" : "attendu");
                if (b === c) bons++;
              } else if (b === c) b.classList.add("mauvais");
            });
          });
          retour.appendChild(paragraphe(bons + " sur " + rangees.length + (bons > 1 ? " bien classés." : " bien classé.")
            + (bons < rangees.length ? " La bonne case est encadrée en vert." : "")));
          return demi((max * bons) / rangees.length);
        },
      };
    },

    docs: function (q, change) {
      const boutons = Array.from(q.querySelectorAll(".docs button"));
      boutons.forEach(function (b) {
        b.addEventListener("click", function () { presser(b, !estPresse(b)); change(); });
      });
      return {
        lire: function () { return boutons.filter(estPresse).map(function (b) { return b.dataset.num; }); },
        mettre: function (r) { boutons.forEach(function (b) { presser(b, r.indexOf(b.dataset.num) !== -1); }); },
        etat: function () { return boutons.some(estPresse) ? "complet" : "vide"; },
        corriger: function (retour, max) {
          let bons = 0;
          let deTrop = 0;
          let total = 0;
          boutons.forEach(function (b) {
            const choisi = estPresse(b);
            b.disabled = true;
            if (b.dataset.bon) {
              total++;
              if (choisi) bons++;
              b.classList.add(choisi ? "bon" : "attendu");
            } else if (choisi) {
              deTrop++;
              b.classList.add("mauvais");
            }
            const s = info(b);
            if (b.dataset.bon && !choisi) s.prepend(el("strong", "", "À choisir. "));
            b.appendChild(s);
          });
          const phrases = [bons + " sur " + total + (total > 1 ? " bons documents trouvés." : " bon document trouvé.")];
          if (deTrop) phrases.push(deTrop + (deTrop > 1 ? " documents de trop." : " document de trop."));
          retour.appendChild(paragraphe(phrases.join(" ")));
          return demi((max * Math.max(0, bons - deTrop)) / total);
        },
      };
    },

    choix: function (q, change) {
      const boutons = Array.from(q.querySelectorAll(".choix button"));
      boutons.forEach(function (b) {
        presser(b, false);
        b.addEventListener("click", function () {
          boutons.forEach(function (x) { presser(x, x === b); });
          change();
        });
      });
      return {
        lire: function () { return boutons.findIndex(estPresse); },
        mettre: function (r) { boutons.forEach(function (b, i) { presser(b, i === r); }); },
        etat: function () { return boutons.some(estPresse) ? "complet" : "vide"; },
        corriger: function (retour, max) {
          const c = boutons.find(estPresse);
          boutons.forEach(function (b) {
            b.disabled = true;
            if (b.dataset.bon) b.classList.add(b === c ? "bon" : "attendu");
            else if (b === c) b.classList.add("mauvais");
            if (b.dataset.bon || b === c) b.appendChild(info(b));
          });
          return c && c.dataset.bon ? max : 0;
        },
      };
    },

    chaine: function (q, change) {
      const reserve = q.querySelector(".reserve");
      const cases = Array.from(q.querySelectorAll(".maillons > li"));
      const vides = cases.map(function (c) { return c.innerHTML; });
      const boutons = Array.from(reserve.querySelectorAll("button"));
      const origine = boutons.map(function (b) { return b.parentNode; });
      let places = cases.map(function () { return null; });
      function dessiner() {
        cases.forEach(function (c, i) {
          if (places[i]) c.replaceChildren(places[i]);
          else c.innerHTML = vides[i];
        });
        boutons.forEach(function (b, i) {
          if (places.indexOf(b) === -1) origine[i].appendChild(b);
          origine[i].hidden = !origine[i].firstChild;
        });
      }
      boutons.forEach(function (b) {
        b.addEventListener("click", function () {
          const i = places.indexOf(b);
          if (i !== -1) places[i] = null;
          else {
            const libre = places.indexOf(null);
            if (libre === -1) return;
            places[libre] = b;
          }
          dessiner();
          b.focus({ preventScroll: true });
          change();
        });
      });
      return {
        lire: function () { return places.map(function (b) { return boutons.indexOf(b); }); },
        mettre: function (r) { places = r.map(function (i) { return i === -1 ? null : boutons[i]; }); dessiner(); },
        etat: function () {
          const mis = places.filter(Boolean).length;
          return !mis ? "vide" : mis < places.length ? "partiel" : "complet";
        },
        corriger: function (retour, max) {
          let bons = 0;
          boutons.forEach(function (b) { b.disabled = true; });
          places.forEach(function (b, i) {
            if (!b) return;
            const juste = Number(b.dataset.rang) === i + 1;
            if (juste) bons++;
            b.classList.add(juste ? "bon" : "mauvais");
            if (juste || b.dataset.rang === "0") {
              const s = info(b);
              if (!juste) s.prepend(el("strong", "", "Intrus. "));
              b.appendChild(s);
            } else b.appendChild(el("span", "info", "Un vrai maillon, mais pas à cette place."));
          });
          reserve.hidden = true;
          if (bons < places.length) {
            retour.appendChild(paragraphe("<strong>La chaîne attendue</strong>"));
            const ol = el("ol", "chaine-attendue");
            boutons.filter(function (b) { return b.dataset.rang !== "0"; })
              .sort(function (a, b) { return a.dataset.rang - b.dataset.rang; })
              .forEach(function (b) {
                const li = el("li");
                const i = b.querySelector(".info");
                if (i) i.remove();
                li.innerHTML = b.innerHTML + " <span class=\"info\">" + b.dataset.info + "</span>";
                if (i) b.appendChild(i);
                ol.appendChild(li);
              });
            retour.appendChild(ol);
          }
          return demi((max * bons) / places.length);
        },
      };
    },

    rediger: function (q, change) {
      const zone = q.querySelector("textarea");
      const corrige = q.querySelector(".corrige");
      const criteres = Array.from(q.querySelectorAll(".critere"));
      zone.addEventListener("input", change);
      function valeurs() {
        return criteres.map(function (c) {
          const b = Array.from(c.querySelectorAll("button")).find(estPresse);
          return b ? Number(b.dataset.v) : null;
        });
      }
      criteres.forEach(function (c) {
        const boutons = Array.from(c.querySelectorAll("button"));
        boutons.forEach(function (b) {
          b.addEventListener("click", function () {
            boutons.forEach(function (x) { presser(x, x === b); });
            m.points[q.id] = valeurs();
            noter(q);
            resultat();
          });
        });
      });
      return {
        lire: function () { return zone.value; },
        mettre: function (r) { zone.value = r; },
        etat: function () { return zone.value.trim() ? "complet" : "vide"; },
        corriger: function (retour) {
          zone.readOnly = true;
          corrige.hidden = false;
          if (!zone.value.trim()) {
            corrige.querySelector(".criteres").hidden = true;
            retour.appendChild(paragraphe("Tu n’as pas répondu à cette question."));
            return 0;
          }
          const garde = m.points[q.id] || [];
          criteres.forEach(function (c, i) {
            c.querySelectorAll("button").forEach(function (b) { presser(b, garde[i] === Number(b.dataset.v)); });
          });
          return null;
        },
        evaluer: function () {
          if (!zone.value.trim()) return 0;
          const v = valeurs();
          return v.indexOf(null) !== -1 ? null : v.reduce(function (a, b) { return a + b; }, 0);
        },
      };
    },
  };

  // ---------- Questions ----------
  const numeros = {};
  main.querySelectorAll(".numeros a").forEach(function (a) { numeros[a.getAttribute("href").slice(1)] = a; });
  const questions = Array.from(main.querySelectorAll(".q-exam")).map(function (section) {
    const q = { id: section.id, num: section.dataset.num, oi: section.dataset.oi, periode: section.dataset.periode, max: Number(section.dataset.points), e: section };
    q.moteur = moteurs[section.dataset.type](section, function () {
      m.rep[q.id] = q.moteur.lire();
      avancer();
    });
    if (q.id in m.rep) q.moteur.mettre(m.rep[q.id]);
    return q;
  });
  const total = questions.reduce(function (s, q) { return s + q.max; }, 0);
  const fin = main.querySelector(".fin-examen");
  const reste = main.querySelector(".reste");
  const terminer = main.querySelector(".terminer");
  const bilan = document.getElementById("bilan");
  const nav = main.querySelector(".numeros");
  const chrono = preparerChrono();
  fin.hidden = false;

  function liens(liste) {
    const s = el("span", "liens-questions");
    liste.forEach(function (q, i) {
      if (i) s.appendChild(document.createTextNode(", "));
      const a = el("a", "", q.num);
      a.href = "#" + q.id;
      a.setAttribute("aria-label", "Question " + q.num);
      s.appendChild(a);
    });
    return s;
  }

  function avancer() {
    let faites = 0;
    questions.forEach(function (q) {
      const etat = q.moteur.etat();
      if (etat === "complet") faites++;
      numeros[q.id].dataset.etat = etat;
      numeros[q.id].setAttribute("aria-label", "Question " + q.num + (etat === "complet" ? ", répondue" : etat === "partiel" ? ", incomplète" : ""));
    });
    m.faites = faites;
    if (faites || Object.keys(m.rep).length) enregistrer();
    terminer.textContent = "Terminer et corriger";
    delete terminer.dataset.confirme;
    reste.textContent = "";
  }

  terminer.addEventListener("click", function () {
    const manque = questions.filter(function (q) { return q.moteur.etat() !== "complet"; });
    if (manque.length && !terminer.dataset.confirme) {
      const p = el("p", "", manque.length > 1 ? "Ces questions sont vides ou incomplètes : " : "Cette question est vide ou incomplète : ");
      p.appendChild(liens(manque));
      p.appendChild(document.createTextNode(". Après la correction, tu ne pourras plus changer tes réponses."));
      reste.replaceChildren(p);
      terminer.textContent = "Corriger quand même";
      terminer.dataset.confirme = "1";
      return;
    }
    m.fini = true;
    if (chrono) chrono.arreter();
    corriger();
    bilan.focus({ preventScroll: true });
    bilan.scrollIntoView({ block: "start", behavior: "instant" });
  });

  // ---------- Correction ----------
  const obtenus = {};
  function noter(q) {
    const question = q.moteur ? q : questions.find(function (x) { return x.e === q; });
    if (question.moteur.evaluer) obtenus[question.id] = question.moteur.evaluer();
    const pts = obtenus[question.id];
    const zone = question.e.querySelector("h2 .pts");
    zone.textContent = pts === null ? "à évaluer, sur " + points(question.max) : nombre(pts) + " sur " + points(question.max);
    zone.dataset.note = pts === null ? "attente" : pts === question.max ? "plein" : pts ? "partiel" : "zero";
    const a = numeros[question.id];
    a.dataset.etat = zone.dataset.note;
    a.setAttribute("aria-label", "Question " + question.num + " : " + zone.textContent);
  }

  function corriger() {
    main.classList.add("corrige-ouvert");
    fin.hidden = true;
    questions.forEach(function (q) {
      const correction = q.e.querySelector(".correction");
      obtenus[q.id] = q.moteur.corriger(correction.querySelector(".retour-exam"), q.max);
      correction.hidden = false;
      noter(q);
    });
    resultat();
  }

  function resultat() {
    const attente = questions.filter(function (q) { return obtenus[q.id] === null; });
    const somme = questions.reduce(function (s, q) { return s + (obtenus[q.id] || 0); }, 0);
    m.score = attente.length ? null : somme;
    enregistrer();

    bilan.hidden = false;
    bilan.textContent = "";
    if (attente.length) {
      const surQuoi = total - attente.reduce(function (s, q) { return s + q.max; }, 0);
      bilan.appendChild(el("h2", "", "Pour l’instant : " + nombre(somme) + " sur " + surQuoi));
      const p = el("p", "", "Il te reste à évaluer " + (attente.length > 1 ? "ces réponses écrites : " : "cette réponse écrite : "));
      p.appendChild(liens(attente));
      p.appendChild(document.createTextNode(". Compare-les avec le modèle et sois honnête avec toi-même."));
      bilan.appendChild(p);
    } else {
      bilan.appendChild(el("h2", "", "Ton résultat : " + nombre(somme) + " sur " + total));
      if (m.meilleur !== null && m.meilleur !== undefined) bilan.appendChild(el("p", "", "Ton meilleur résultat jusqu’ici : " + nombre(m.meilleur) + " sur " + total + "."));
    }

    if (chrono) bilan.appendChild(el("p", "", chrono.bilan()));

    const cles = Object.keys(main.dataset).sort();
    const periodes = cles.filter(function (k) { return /^periode-?\d$/.test(k); }).map(function (k) {
      const num = k.slice(-1);
      return { nom: main.dataset[k], siennes: function (q) { return q.periode === num; }, verbe: "Revoir", lien: "periode-" + num + ".html" };
    });
    if (periodes.length) {
      periodes.push({ nom: "Plusieurs périodes à la fois", siennes: function (q) { return q.periode === "0"; } });
      bilan.appendChild(tableau("Résultat par période", periodes));
    }
    bilan.appendChild(tableau("Résultat par opération", cles.filter(function (k) { return /^oi-?\d$/.test(k); }).map(function (k) {
      const num = k.slice(-1);
      return { nom: main.dataset[k], siennes: function (q) { return q.oi === num; }, verbe: "Pratiquer", lien: "revision.html#oi-" + num };
    })));

    const barre = el("div", "actions");
    const b = el("button", "btn-petit clair", "Recommencer " + main.dataset.nom);
    b.type = "button";
    b.addEventListener("click", function () {
      const scores = [m.score, m.meilleur].filter(function (x) { return x !== null && x !== undefined; });
      memoire[n] = neuf({ meilleur: scores.length ? Math.max.apply(null, scores) : null });
      enregistrer();
      history.replaceState(null, "", location.pathname);
      window.scrollTo(0, 0);
      location.reload();
    });
    barre.appendChild(b);
    const cours = el("a", "", main.dataset.suiteNom);
    cours.href = main.dataset.suite;
    barre.appendChild(cours);
    bilan.appendChild(barre);
  }

  /* Une ligne par opération ou par période, avec un lien quand le résultat est sous 60 % */
  function tableau(titre, lignes) {
    const table = el("table");
    const corps = el("tbody");
    table.appendChild(el("caption", "", titre));
    lignes.forEach(function (l) {
      const siennes = questions.filter(l.siennes);
      const max = siennes.reduce(function (s, q) { return s + q.max; }, 0);
      const manque = siennes.some(function (q) { return obtenus[q.id] === null; });
      const pts = siennes.reduce(function (s, q) { return s + (obtenus[q.id] || 0); }, 0);
      const tr = el("tr");
      const th = el("th", "", l.nom);
      th.scope = "row";
      tr.appendChild(th);
      tr.appendChild(el("td", "note", manque ? "à évaluer" : nombre(pts) + " / " + max));
      const td = el("td");
      if (l.lien && !manque && pts < 0.6 * max) {
        const a = el("a", "", l.verbe);
        a.href = l.lien;
        a.setAttribute("aria-label", l.verbe + " : " + l.nom);
        td.appendChild(a);
      }
      tr.appendChild(td);
      corps.appendChild(tr);
    });
    table.appendChild(corps);
    return table;
  }

  // ---------- Chronomètre (examen blanc) ----------
  function preparerChrono() {
    const zone = main.querySelector(".chrono");
    if (!zone) return null;
    const choix = main.querySelector(".choix-temps");
    const nom = zone.querySelector(".chrono-nom");
    const temps = zone.querySelector(".chrono-temps");
    const pause = zone.querySelector("button");
    const avis = main.querySelector(".chrono-avis");
    let dernier = 0;
    let horloge = null;
    let finAvis = Infinity;

    function duree(secondes) {
      const min = Math.floor(secondes / 60);
      if (min < 60) return min + " min";
      return Math.floor(min / 60) + " h" + (min % 60 ? " " + String(min % 60).padStart(2, "0") : "");
    }
    function restant() { return m.chrono.total - m.chrono.ecoule; }
    function afficher() {
      const r = restant();
      nom.textContent = m.chrono.pause ? "En pause" : r > 0 ? "Temps restant" : r > -60 ? "Temps écoulé" : "Temps dépassé";
      temps.textContent = r > 0 ? (r < 60 ? "moins d’une minute" : duree(Math.ceil(r / 60) * 60)) : r > -60 ? "" : duree(-r);
      zone.dataset.etat = r <= 0 ? "fini" : r <= 600 ? "bientot" : "";
      pause.textContent = m.chrono.pause ? "Reprendre" : "Pause";
    }
    // Un avis reste 30 secondes à l'écran, pour ne pas cacher les questions
    function annoncer(texte) {
      avis.textContent = texte;
      finAvis = texte ? m.chrono.ecoule + 30 : Infinity;
    }
    function avertir(avant, apres) {
      [[1800, "Il te reste 30 minutes."], [600, "Il te reste 10 minutes."],
        [0, "Le temps est écoulé. Termine ta réponse, puis va corriger ton examen."]].forEach(function (a) {
        if (avant > a[0] && apres <= a[0]) annoncer(a[1]);
      });
    }
    function battre() {
      const maintenant = Date.now();
      const passe = (maintenant - dernier) / 1000;
      dernier = maintenant;
      // Un grand trou veut dire que l'appareil était en veille : ce temps ne compte pas
      if (passe < 0 || passe > 150) return;
      const avant = restant();
      m.chrono.ecoule += passe;
      if (m.chrono.ecoule > finAvis) annoncer("");
      avertir(avant, restant());
      afficher();
      enregistrer();
    }
    function lancer() {
      dernier = Date.now();
      clearInterval(horloge);
      horloge = setInterval(battre, 1000);
    }
    function geler() {
      if (horloge === null) return;
      battre();
      clearInterval(horloge);
      horloge = null;
    }
    function montrer() {
      choix.hidden = true;
      zone.hidden = false;
      afficher();
    }

    main.querySelector(".demarrer").addEventListener("click", function () {
      m.chrono = { total: 60 * Number(choix.querySelector("input:checked").value), ecoule: 0, pause: false };
      enregistrer();
      montrer();
      lancer();
      annoncer("Le chronomètre est parti. Bon examen!");
      pause.focus({ preventScroll: true });
    });
    pause.addEventListener("click", function () {
      if (!m.chrono.pause) geler();
      m.chrono.pause = !m.chrono.pause;
      annoncer("");
      if (!m.chrono.pause) lancer();
      afficher();
      enregistrer();
    });
    window.addEventListener("pagehide", geler);
    window.addEventListener("pageshow", function (e) {
      if (e.persisted && m.chrono && !m.chrono.pause && !m.fini) lancer();
    });

    // La barre change de hauteur : les liens vers les questions en tiennent compte
    new ResizeObserver(function (e) {
      main.style.setProperty("--haut-barre", Math.ceil(e[0].borderBoxSize[0].blockSize) + "px");
    }).observe(main.querySelector(".barre-examen"));

    if (!m.fini) {
      choix.hidden = Boolean(m.chrono);
      if (m.chrono) {
        montrer();
        if (!m.chrono.pause) lancer();
      }
    }
    return {
      arreter: function () {
        geler();
        zone.hidden = true;
        avis.textContent = "";
      },
      bilan: function () {
        if (!m.chrono) return "Tu as répondu sans chronomètre.";
        const trop = -restant();
        return "Temps utilisé : " + duree(Math.max(60, m.chrono.ecoule)) + " sur " + duree(m.chrono.total) + "."
          + (trop >= 60 ? " Tu as dépassé le temps de " + duree(trop) + "." : "");
      },
    };
  }

  // ---------- Consulter un document ----------
  const large = window.matchMedia("(min-width: 961px)");
  let fenetre = null;
  function ouvrirDocument(num) {
    const doc = document.getElementById("doc-" + num);
    if (large.matches) {
      const details = doc.closest("details");
      details.open = true;
      main.querySelectorAll(".doc.montre").forEach(function (d) { d.classList.remove("montre"); });
      doc.classList.add("montre");
      const colonne = main.querySelector(".dossier-examen");
      colonne.scrollTop += doc.getBoundingClientRect().top - colonne.getBoundingClientRect().top - 48;
      doc.focus({ preventScroll: true });
      return;
    }
    if (!fenetre) {
      fenetre = el("dialog", "relecture");
      fenetre.setAttribute("aria-label", "Document");
      fenetre.addEventListener("click", function (e) { if (e.target === fenetre) fenetre.close(); });
      document.body.appendChild(fenetre);
    }
    const contenu = el("div", "relecture-contenu lecture");
    const copie = doc.cloneNode(true);
    copie.removeAttribute("id");
    copie.removeAttribute("tabindex");
    contenu.appendChild(copie);
    const barre = el("div", "relecture-barre");
    const fermer = el("button", "btn-petit", "Revenir à la question");
    fermer.type = "button";
    fermer.addEventListener("click", function () { fenetre.close(); });
    barre.appendChild(fermer);
    fenetre.replaceChildren(contenu, barre);
    fenetre.showModal();
    fermer.focus({ preventScroll: true });
  }
  main.querySelectorAll("[data-doc]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      ouvrirDocument(a.dataset.doc);
    });
  });
  main.querySelectorAll("[data-dossier]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (!large.matches) return; // sur un petit écran, le lien remonte au dossier
      e.preventDefault();
      const colonne = main.querySelector(".dossier-examen");
      colonne.scrollTop = 0;
      colonne.focus({ preventScroll: true });
    });
  });

  const imprimer = document.querySelector(".imprimer");
  imprimer.hidden = false;
  imprimer.addEventListener("click", function () { window.imprimerPage(); });

  if (m.fini) corriger();
  else avancer();
  nav.classList.add("actif");
})();
