/* ===================================================================
   Histoire du Québec et du Canada — Secondaire 4
   Scripts communs : recherche dans la banque, visionneuse, impression,
   année dynamique. (Questions : js/questions.js)
   =================================================================== */

document.addEventListener("DOMContentLoaded", function () {
  // --- Année dynamique dans le pied de page ---
  document.querySelectorAll(".annee-courante").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  // --- Impression : déplier les réponses modèles, puis restaurer ---
  window.addEventListener("beforeprint", function () {
    document.querySelectorAll("details:not([open]):not([data-sans-impression])").forEach(function (d) {
      d.dataset.refermer = "1";
      d.open = true;
    });
  });
  window.addEventListener("afterprint", function () {
    document.querySelectorAll("details[data-refermer]").forEach(function (d) {
      d.open = false;
      delete d.dataset.refermer;
    });
  });

  // --- Recherche dans la banque de documents ---
  // Filtre les cartes par mots-clés (sans tenir compte des accents) et par
  // dossier; les sections vides sont masquées.
  const champRecherche = document.getElementById("recherche-docs");
  const filtreDossier = document.getElementById("filtre-dossier");
  if (champRecherche) {
    const compte = document.querySelector(".compte-resultats");

    function normaliser(s) {
      return s
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    }

    // Index construit une seule fois : texte normalisé de chaque carte
    const cartes = Array.from(document.querySelectorAll(".doc-carte")).map(function (carte) {
      return {
        el: carte,
        section: carte.closest(".dossier"),
        texte: normaliser(carte.textContent),
      };
    });

    function filtrer() {
      const mots = normaliser(champRecherche.value).split(/\s+/).filter(Boolean);
      const dossier = filtreDossier ? filtreDossier.value : "";
      let visibles = 0;
      cartes.forEach(function (c) {
        const okDossier = !dossier || (c.section && c.section.id === dossier);
        const okMots = mots.every(function (m) {
          return c.texte.indexOf(m) !== -1;
        });
        const ok = okDossier && okMots;
        c.el.hidden = !ok;
        if (ok) visibles++;
      });
      document.querySelectorAll(".dossier").forEach(function (section) {
        section.hidden = !section.querySelector(".doc-carte:not([hidden])");
      });
      if (compte) {
        compte.textContent =
          mots.length || dossier
            ? (visibles || "Aucun") + (visibles > 1 ? " documents trouvés" : " document trouvé")
            : "";
      }
    }

    champRecherche.addEventListener("input", filtrer);
    if (filtreDossier) filtreDossier.addEventListener("change", filtrer);

    // Lien direct vers une recherche : documents-periode-4.html?q=oka
    const motsAdresse = new URLSearchParams(location.search).get("q");
    if (motsAdresse) {
      champRecherche.value = motsAdresse;
      filtrer();
    }
  }

  // --- Visionneuse d'images ---
  // Ouvre une image en plein écran avec sa légende, un zoom et la navigation
  // au clavier. Les vidéos continuent d'ouvrir leur lien. Les clics sont
  // écoutés sur la page entière : une image copiée dans une fenêtre de
  // relecture s'agrandit elle aussi.
  const CIBLES = ".doc-carte:not(.video) .vignette, figure.document img";
  document.querySelectorAll("figure.document img").forEach(function (img) {
    const cadre = document.createElement("div");
    cadre.className = "cadre-image";
    img.replaceWith(cadre);
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "agrandir";
    bouton.textContent = "Agrandir";
    bouton.setAttribute("aria-label", "Agrandir l’image : " + infosVignette(img, cadre).titre);
    cadre.append(img);
    cadre.closest("figure").querySelector("figcaption").prepend(bouton);
    surveiller(img, cadre);
  });
  const vignettes = Array.from(document.querySelectorAll(CIBLES));
  let visionneuse = null;
  let indexCourant = 0;

  // Les images viennent du site de RÉCITUS. Si l'une d'elles ne se charge pas,
  // on réessaie une fois, puis on affiche sa description à la place.
  function surveiller(img, cadre) {
    let echecs = 0;
    function echec() {
      echecs++;
      if (echecs === 1) {
        setTimeout(function () { img.src = img.src; }, 1500);
      } else if (echecs === 2) {
        const p = document.createElement("p");
        p.className = "image-absente";
        p.textContent = "L’image ne s’affiche pas. Voici ce qu’elle montre : " + img.alt;
        cadre.closest("figure").classList.add("sans-image");
        cadre.append(p);
      }
    }
    img.addEventListener("error", echec);
    if (img.complete && !img.naturalWidth) echec();
  }

  function texteDe(element) {
    return element ? element.textContent.replace(/\s+/g, " ").trim() : "";
  }

  function infosVignette(v, place) {
    const carte = v.closest(".doc-carte");
    if (carte) {
      return { src: v.getAttribute("href"), alt: "", titre: texteDe(carte.querySelector("h3")), source: texteDe(carte.querySelector(".doc-source")) };
    }
    const legende = (place || v).closest("figure").querySelector("figcaption").cloneNode(true);
    const partie = function (nom) {
      const x = legende.querySelector(nom);
      if (x) x.remove();
      return texteDe(x);
    };
    partie(".agrandir");
    const source = partie(".source");
    const aide = partie(".doc-aide");
    const num = partie(".doc-num");
    return { src: v.src, alt: v.alt, titre: (num ? num + ". " : "") + texteDe(legende), aide: aide, source: source };
  }

  function visibles() {
    return vignettes.filter(function (v) {
      return !v.closest("[hidden]");
    });
  }

  function construire() {
    visionneuse = document.createElement("dialog");
    visionneuse.className = "visionneuse";
    visionneuse.setAttribute("aria-label", "Image agrandie");
    visionneuse.innerHTML =
      '<button type="button" class="v-zoom"></button>' +
      '<button type="button" class="v-fermer" aria-label="Fermer (Échap)">×</button>' +
      '<button type="button" class="v-prec" aria-label="Image précédente">‹</button>' +
      '<figure><div class="v-cadre"><img alt="" /></div><figcaption><strong></strong><span class="v-aide"></span><span class="v-source"></span></figcaption></figure>' +
      '<button type="button" class="v-suiv" aria-label="Image suivante">›</button>';
    document.body.appendChild(visionneuse);
    visionneuse.addEventListener("close", function () {
      document.body.style.overflow = "";
    });
    visionneuse.addEventListener("click", function (e) {
      if (e.target === visionneuse || e.target.closest(".v-fermer")) visionneuse.close();
      else if (e.target.closest(".v-prec")) naviguer(-1);
      else if (e.target.closest(".v-suiv")) naviguer(1);
      else if (e.target.closest(".v-zoom, img")) zoomer(!visionneuse.classList.contains("zoom"));
    });
    visionneuse.addEventListener("keydown", function (e) {
      if (visionneuse.classList.contains("zoom")) return;
      if (e.key === "ArrowLeft") naviguer(-1);
      if (e.key === "ArrowRight") naviguer(1);
    });
  }

  function zoomer(grand) {
    const cadre = visionneuse.querySelector(".v-cadre");
    const img = cadre.querySelector("img");
    const largeur = img.clientWidth;
    visionneuse.classList.toggle("zoom", grand);
    img.style.width = grand ? Math.max(largeur * 2.2, img.naturalWidth) + "px" : "";
    cadre.scrollLeft = (cadre.scrollWidth - cadre.clientWidth) / 2;
    const bouton = visionneuse.querySelector(".v-zoom");
    bouton.textContent = grand ? "−" : "+";
    bouton.setAttribute("aria-label", grand ? "Réduire l’image" : "Zoomer sur l’image");
  }

  function afficher(v) {
    const infos = infosVignette(v);
    const img = visionneuse.querySelector("img");
    zoomer(false);
    img.src = infos.src;
    img.alt = infos.alt;
    visionneuse.querySelector("figcaption strong").textContent = infos.titre;
    visionneuse.querySelector(".v-aide").textContent = infos.aide || "";
    visionneuse.querySelector(".v-source").textContent = infos.source;
    const liste = visibles();
    indexCourant = liste.findIndex(function (x) {
      return x === v || (x.src && x.src === v.src);
    });
    visionneuse.querySelector(".v-prec").disabled = indexCourant <= 0;
    visionneuse.querySelector(".v-suiv").disabled = indexCourant < 0 || indexCourant >= liste.length - 1;
  }

  function naviguer(sens) {
    const suivant = visibles()[indexCourant + sens];
    if (suivant) afficher(suivant);
  }

  document.addEventListener("click", function (e) {
    const bouton = e.target.closest(".agrandir");
    const v = bouton ? bouton.closest("figure").querySelector("img") : e.target.closest(CIBLES);
    if (!v) return;
    e.preventDefault();
    if (!visionneuse) construire();
    afficher(v);
    visionneuse.showModal();
    document.body.style.overflow = "hidden";
  });

  // --- Impression : attendre les images avant d'ouvrir la fenêtre ---
  function chargerImages() {
    const images = Array.from(document.querySelectorAll("figure.document img")).filter(function (i) {
      return !i.closest("[hidden]");
    });
    images.forEach(function (i) { i.loading = "eager"; });
    return images;
  }
  window.imprimerPage = function () {
    const images = chargerImages();
    const limite = Date.now() + 5000;
    (function attendre() {
      const pretes = images.every(function (i) { return i.complete; });
      if (pretes || Date.now() > limite) window.print();
      else setTimeout(attendre, 100);
    })();
  };
  window.addEventListener("beforeprint", chargerImages);
});
