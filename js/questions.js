/* ===================================================================
   Questions interactives, partagées par les pages de période, l'accueil
   et la révision. Chaque question est un .verif-q produit par
   tools/questions.py; data-type choisit le moteur.
   =================================================================== */
(function () {
  "use strict";

  function el(balise, classe, texte) {
    const e = document.createElement(balise);
    if (classe) e.className = classe;
    if (texte) e.textContent = texte;
    return e;
  }

  // ---------- Repérer les mots de la recette (même règle dans tools/questions.py) ----------
  function nettoyer(texte) {
    return texte.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").replace(/\s+/g, " ");
  }

  function reconnaitre(texte, motifs) {
    return motifs.split("/").some(function (motif) {
      const m = motif.match(/^(.+?)(?:\*(\d))?$/);
      const regle = m[1] === "annee" ? "\\b(?:1[6-9]|20)\\d\\d\\b"
        : m[1] === "est" ? "\\best\\b"
        : "\\b" + m[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return (texte.match(new RegExp(regle, "g")) || []).length >= Number(m[2] || 1);
    });
  }

  // ---------- Questions ----------
  /* options : reussite(premierEssai), appelée quand la question est réussie;
     dejaReussie, vrai si l'élève l'a réussie lors d'une visite précédente;
     relire(), qui rend le bouton « Relire le passage » ou null. */
  function brancher(q, options) {
    const retour = q.querySelector(".retour");
    const reussite = options.reussite;
    const relire = options.relire || function () { return null; };
    let dejaReussie = Boolean(options.dejaReussie);
    let erreurs = 0;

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
      docs: (function () {
        const liste = q.querySelector(".docs");
        if (!liste) return null;
        const boutons = Array.from(liste.querySelectorAll("button"));
        const verifier = barreVerifier(function () {
          const choisis = boutons.filter(function (b) { return b.getAttribute("aria-pressed") === "true"; });
          const deTrop = choisis.filter(function (b) { return !b.dataset.bon; });
          const manquants = boutons.filter(function (b) { return b.dataset.bon && choisis.indexOf(b) === -1; }).length;
          if (!deTrop.length && !manquants) {
            verifier.disabled = true;
            boutons.forEach(function (b) {
              b.disabled = true;
              b.classList.toggle("bon", Boolean(b.dataset.bon));
              const info = el("span", "info");
              info.innerHTML = b.dataset.retour;
              b.appendChild(info);
            });
            reussir(erreurs ? "Voilà le bon regroupement." : "Sans faute!", "");
            return;
          }
          erreurs++;
          verifier.disabled = true;
          let detail = deTrop.map(function (b) {
            b.classList.add("mauvais");
            return "Le document " + b.dataset.num + " est de trop. " + b.dataset.retour;
          }).join("<br>");
          if (manquants) {
            detail += (detail ? "<br>" : "") + (manquants === 1 ? "Il manque un document." : "Il manque " + manquants + " documents.");
          }
          dire(false, "Pas encore.", detail);
        });
        boutons.forEach(function (b) {
          b.addEventListener("click", function () {
            b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true");
            b.classList.remove("mauvais");
            verifier.disabled = !boutons.some(function (x) { return x.getAttribute("aria-pressed") === "true"; });
          });
        });
        return {
          vider: function () {
            boutons.forEach(function (b) {
              b.disabled = false;
              b.setAttribute("aria-pressed", "false");
              b.classList.remove("bon", "mauvais");
              const info = b.querySelector(".info");
              if (info) info.remove();
            });
            verifier.disabled = true;
          },
        };
      })(),

      /* Chaîne de causalité : les maillons choisis montent dans la chaîne. */
      chaine: (function () {
        const chaine = q.querySelector(".maillons");
        if (!chaine) return null;
        const reserve = q.querySelector(".reserve");
        const cases = Array.from(chaine.children);
        const vides = cases.map(function (c) { return c.innerHTML; });
        const boutons = Array.from(reserve.querySelectorAll("button"));
        const places = cases.map(function () { return null; });
        const verifier = barreVerifier(function () {
          verifier.disabled = true;
          if (places.every(function (b, i) { return Number(b.dataset.rang) === i + 1; })) {
            places.forEach(function (b) {
              b.disabled = true;
              b.classList.add("bon");
              const info = el("span", "info");
              info.innerHTML = b.dataset.info;
              b.appendChild(info);
            });
            reserve.hidden = true;
            reussir(erreurs ? "La chaîne tient." : "Sans faute!", "");
            return;
          }
          erreurs++;
          const intrus = places.filter(function (b) { return b.dataset.rang === "0"; });
          if (intrus.length) {
            const detail = "« " + intrus[0].textContent + " » n’est pas un maillon. " + intrus[0].dataset.info;
            intrus.forEach(retirer);
            dessiner();
            dire(false, "Un intrus s’est glissé.", detail);
          } else {
            let bien = 0;
            while (Number(places[bien].dataset.rang) === bien + 1) bien++;
            places.slice(bien).forEach(retirer);
            dessiner();
            dire(false, "Les bons maillons, mais pas le bon ordre.", bien
              ? "Garde le début et reprends au maillon " + (bien + 1) + "."
              : "Demande-toi ce qui arrive en premier.");
          }
        });
        function retirer(b) {
          places[places.indexOf(b)] = null;
        }
        function dessiner() {
          cases.forEach(function (c, i) {
            if (places[i]) c.replaceChildren(places[i]);
            else c.innerHTML = vides[i];
          });
          boutons.forEach(function (b) {
            if (places.indexOf(b) === -1) reserve.querySelector('li[data-place="' + boutons.indexOf(b) + '"]').appendChild(b);
          });
          reserve.querySelectorAll("li").forEach(function (li) { li.hidden = !li.firstChild; });
          verifier.disabled = places.indexOf(null) !== -1;
        }
        boutons.forEach(function (b, i) {
          b.parentNode.dataset.place = i;
          b.addEventListener("click", function () {
            if (places.indexOf(b) !== -1) retirer(b);
            else {
              const libre = places.indexOf(null);
              if (libre === -1) return;
              places[libre] = b;
            }
            dessiner();
            b.focus({ preventScroll: true });
          });
        });
        return {
          vider: function () {
            places.fill(null);
            boutons.forEach(function (b) {
              b.disabled = false;
              b.classList.remove("bon");
              const info = b.querySelector(".info");
              if (info) info.remove();
            });
            reserve.hidden = false;
            dessiner();
          },
        };
      })(),

      carte: (function () {
        const carte = q.querySelector(".carte");
        if (!carte) return null;
        const zones = Array.from(carte.querySelectorAll(".zone"));
        const petits = Array.from(carte.querySelectorAll("[data-aussi]"));
        const indices = Array.from(q.querySelectorAll(".indices li"));
        let rendu = 0;
        function pointer() {
          indices.forEach(function (li, i) {
            if (i === rendu) li.setAttribute("aria-current", "true");
            else li.removeAttribute("aria-current");
          });
        }
        function colorer(v, oui) {
          zones.concat(petits).forEach(function (z) {
            if ((z.dataset.v || z.dataset.aussi) === v) z.classList.toggle("trouvee", oui);
          });
        }
        function choisir(z) {
          if (rendu >= indices.length || z.classList.contains("trouvee")) return;
          const li = indices[rendu];
          if (z.dataset.v === li.dataset.bon) {
            colorer(z.dataset.v, true);
            if (z.classList.contains("point")) z.setAttribute("aria-label", li.dataset.nom);
            li.classList.add("trouve");
            li.appendChild(el("span", "nom-lieu", " " + li.dataset.nom));
            rendu++;
            pointer();
            if (rendu === indices.length) reussir(erreurs ? "Tout est placé." : "Sans faute!", "");
            else {
              retour.className = "retour";
              retour.textContent = "";
            }
          } else {
            erreurs++;
            z.classList.add("ratee");
            window.setTimeout(function () { z.classList.remove("ratee"); }, 900);
            dire(false, "Ce n’est pas là.", z.classList.contains("point")
              ? "Relis l’indice : quelle région décrit-il?"
              : "Tu as cliqué sur : " + z.getAttribute("aria-label") + ".");
          }
        }
        zones.forEach(function (z) {
          if (z.classList.contains("point")) z.dataset.lettre = z.getAttribute("aria-label");
          z.addEventListener("click", function () { choisir(z); });
          z.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              choisir(z);
            }
          });
        });
        pointer();
        return {
          vider: function () {
            rendu = 0;
            zones.forEach(function (z) {
              colorer(z.dataset.v, false);
              if (z.dataset.lettre) z.setAttribute("aria-label", z.dataset.lettre);
            });
            indices.forEach(function (li) {
              li.classList.remove("trouve");
              const nom = li.querySelector(".nom-lieu");
              if (nom) nom.remove();
            });
            pointer();
          },
        };
      })(),

      /* Réponse écrite : le site repère les mots de la recette, l'élève juge ses idées. */
      rediger: (function () {
        const zone = q.querySelector("textarea");
        if (!zone) return null;
        const cle = "hqc-brouillon-" + q.id;
        const pastilles = Array.from(q.querySelectorAll(".pastilles li"));
        const corrige = q.querySelector(".corrige");
        const criteres = Array.from(corrige.querySelectorAll("input"));
        const comparer = barreVerifier(function () {
          corrige.hidden = false;
          comparer.hidden = true;
          juger();
          corrige.scrollIntoView({ block: "nearest" });
          reussite(true);
        });
        comparer.textContent = "Comparer avec un modèle";
        const aide = el("span", "aide", "Écris d’abord ta réponse.");
        comparer.after(aide);

        function relireRecette() {
          const texte = nettoyer(zone.value);
          pastilles.forEach(function (p) {
            const oui = reconnaitre(texte, p.dataset.motifs);
            p.classList.toggle("allumee", oui);
          });
          const court = texte.trim().split(/\s+/).length < 6;
          comparer.disabled = court;
          aide.hidden = !court;
          try {
            if (zone.value) sessionStorage.setItem(cle, zone.value);
            else sessionStorage.removeItem(cle);
          } catch (e) { /* sans mémoire, le texte reste à l'écran */ }
        }
        function juger() {
          if (corrige.hidden) return;
          const reste = criteres.filter(function (c) { return !c.checked; }).length;
          const eteintes = pastilles.filter(function (p) { return !p.classList.contains("allumee"); })
            .map(function (p) { return "« " + p.textContent.replace(/\s*:$/, "") + " »"; });
          retour.className = "retour" + (reste ? "" : " juste");
          retour.textContent = "";
          if (reste) {
            if (eteintes.length) retour.appendChild(el("p", "", "Je ne repère pas encore dans ton texte : " + eteintes.join(", ") + "."));
            else retour.appendChild(el("p", "", "Ta recette est complète. Vérifie maintenant tes idées avec la liste."));
          } else {
            const p = el("p");
            p.appendChild(el("span", "verdict", "Bien! "));
            p.appendChild(document.createTextNode("Ta réponse fait tout ce qu’on lui demande."));
            retour.appendChild(p);
          }
        }
        zone.addEventListener("input", function () { relireRecette(); juger(); });
        criteres.forEach(function (c) { c.addEventListener("change", juger); });
        try {
          zone.value = sessionStorage.getItem(cle) || "";
        } catch (e) { /* rien à reprendre */ }
        relireRecette();
        return { vider: function () {} };
      })(),
    };

    if (dejaReussie && q.dataset.type !== "rediger") {
      retour.className = "retour juste";
      retour.appendChild(el("span", "verdict", "Déjà réussie."));
      retour.appendChild(document.createTextNode(" Tu peux la refaire pour réviser."));
    }
  }

  // Questions isolées (accueil, projet) : aucune progression à retenir
  document.querySelectorAll(".verif-q[data-demo]").forEach(function (q) {
    brancher(q, { reussite: function () {} });
  });

  window.HQC = { el: el, brancher: brancher };
})();
