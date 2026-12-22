/* ===================================================================
   Page Lexique : recherche, choix du chapitre, définitions cachées.
   Sans JavaScript, la page montre simplement tous les mots.
   =================================================================== */
(function () {
  "use strict";

  const main = document.querySelector(".page-lexique");
  if (!main) return;
  const outils = main.querySelector(".outils-lexique");
  const champ = document.getElementById("recherche-mot");
  const compte = main.querySelector(".compte-resultats");
  const cacher = main.querySelector(".cacher");
  const filtres = Array.from(main.querySelectorAll(".filtres [data-n]"));
  const sections = Array.from(main.querySelectorAll(".chapitre-lexique"));
  outils.hidden = false;

  function normaliser(t) {
    return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").replace(/\u00a0/g, " ").trim();
  }

  const entrees = Array.from(main.querySelectorAll(".entree")).map(function (e) {
    return {
      e: e,
      n: e.closest("section").dataset.n,
      nom: normaliser(e.querySelector("dt").textContent),
      def: normaliser(e.querySelector(".definition").textContent),
    };
  });
  let chapitre = "";

  function montrer() {
    const mots = normaliser(champ.value).split(/\s+/).filter(Boolean);
    function contient(texte) {
      return mots.every(function (m) { return texte.indexOf(m) !== -1; });
    }
    const visibles = entrees.filter(function (x) { return !chapitre || x.n === chapitre; });
    // Le mot lui-même d'abord; sinon, on cherche dans les définitions
    const parNom = visibles.filter(function (x) { return contient(x.nom); });
    const trouves = !mots.length ? visibles : parNom.length ? parNom : visibles.filter(function (x) { return contient(x.nom + " " + x.def); });
    entrees.forEach(function (x) { x.e.hidden = trouves.indexOf(x) === -1; });
    sections.forEach(function (s) { s.hidden = !s.querySelector(".entree:not([hidden])"); });
    compte.textContent = !mots.length ? visibles.length + " mots"
      : trouves.length ? trouves.length + (trouves.length > 1 ? " mots trouvés" : " mot trouvé") + (parNom.length ? "" : " dans les définitions")
      : "Aucun mot trouvé" + (chapitre ? " dans ce chapitre" : "") + ".";
  }

  function choisir(n) {
    chapitre = n;
    filtres.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.n === n)); });
    montrer();
  }

  filtres.forEach(function (b) {
    b.addEventListener("click", function () { choisir(b.dataset.n); });
  });
  champ.addEventListener("input", montrer);
  main.querySelector(".imprimer").addEventListener("click", function () { window.print(); });

  // ---------- Se tester : la définition apparaît seulement quand on la demande ----------
  entrees.forEach(function (x) {
    const dd = x.e.querySelector("dd");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "voir";
    b.textContent = "Voir la définition";
    b.setAttribute("aria-label", "Voir la définition : " + x.e.querySelector("dt").textContent);
    b.addEventListener("click", function () {
      x.e.classList.remove("cachee");
      dd.setAttribute("tabindex", "-1");
      dd.focus({ preventScroll: true });
    });
    dd.prepend(b);
  });
  cacher.addEventListener("click", function () {
    const oui = cacher.getAttribute("aria-pressed") !== "true";
    cacher.setAttribute("aria-pressed", String(oui));
    cacher.textContent = oui ? "Montrer les définitions" : "Cacher les définitions pour me tester";
    entrees.forEach(function (x) { x.e.classList.toggle("cachee", oui); });
  });

  // ---------- Adresse : lexique.html#chapitre-2 ou #mot-2-krach ----------
  function selonAdresse() {
    const m = location.hash.match(/^#chapitre-([1-4])$/);
    if (m) choisir(m[1]);
    else {
      const cible = location.hash && document.getElementById(location.hash.slice(1));
      if (cible && cible.classList.contains("entree")) {
        champ.value = "";
        choisir("");
        cible.scrollIntoView({ block: "center", behavior: "instant" });
      }
    }
  }
  montrer();
  selonAdresse();
  window.addEventListener("hashchange", selonAdresse);
})();
