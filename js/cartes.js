/* ===================================================================
   Page Cartes éclair
   Les cartes sont dans la page (listes .liste-cartes). Ce script pige une
   série, montre une carte à la fois et espace les révisions.

   Chaque carte connue a une boîte (1 à 5) et un jour de retour :
     ratée : boîte 1, demain (et de nouveau dans la même série)
     sue   : boîte suivante, dans 2, 4, 8 ou 16 jours
   Tout reste dans le navigateur de l'élève (clé hqc-cartes).
   =================================================================== */
document.addEventListener("DOMContentLoaded", function () {
  const CLE = "hqc-cartes";
  const DELAIS = [0, 1, 2, 4, 8, 16]; // jours d'attente selon la boîte
  const BIEN_SUE = 4;
  const RETOUR = 3; // une carte ratée revient trois cartes plus loin

  let memoire = {};
  try { memoire = JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { memoire = {}; }
  if (!memoire.cartes || typeof memoire.cartes !== "object") memoire.cartes = {};
  if (!memoire.options || typeof memoire.options !== "object") memoire.options = {};
  function garder() {
    try { localStorage.setItem(CLE, JSON.stringify(memoire)); } catch (e) { /* stockage indisponible */ }
  }

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  function el(nom, classe, texte) {
    const n = document.createElement(nom);
    if (classe) n.className = classe;
    if (texte) n.textContent = texte;
    return n;
  }
  function bouton(classe, texte, action) {
    const b = el("button", classe, texte);
    b.type = "button";
    b.addEventListener("click", action);
    return b;
  }
  const pluriel = (n, un, plusieurs) => n + "\u00a0" + (n > 1 ? plusieurs : un);
  function melanger(t) {
    for (let i = t.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [t[i], t[j]] = [t[j], t[i]];
    }
    return t;
  }
  // Numéro du jour, à l'heure de l'élève
  function aujourdhui() {
    const d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }

  document.body.classList.remove("sans-js");
  const zoneChoix = $(".choix-cartes");
  const seance = $(".seance");

  // ---------- Les cartes, lues dans la page ----------
  const paquets = {};
  $$(".paquet").forEach(function (section) {
    const nom = $("h2", section).firstChild.textContent.trim();
    paquets[section.id] = {
      section: section,
      nom: nom,
      cartes: $$("li[data-carte]", section).map(function (li) {
        return {
          id: li.dataset.carte,
          genre: li.dataset.genre,
          cours: li.dataset.cours,
          paquet: section.id === "projet" ? "projet" : nom.split(" :")[0].toLowerCase(),
          recto: $(".recto", li).innerHTML,
          verso: $(".verso", li).innerHTML,
        };
      }),
    };
  });
  // Un mot peut revenir dans deux chapitres : on le garde une seule fois.
  const vus = new Set();
  paquets.tous.cartes = Object.keys(paquets)
    .filter(function (id) { return id.indexOf("chapitre-") === 0; })
    .reduce(function (t, id) { return t.concat(paquets[id].cartes); }, [])
    .filter(function (c) {
      const cle = c.recto + "|" + c.verso;
      if (vus.has(cle)) return false;
      vus.add(cle);
      return true;
    });

  // ---------- Réglages ----------
  const options = { genre: "", sens: "recto", nombre: "10" };
  $$("[data-option]").forEach(function (groupe) {
    const nom = groupe.dataset.option;
    const boutons = $$("button", groupe);
    function choisir(valeur) {
      options[nom] = valeur;
      boutons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.valeur === valeur)); });
    }
    const connu = memoire.options[nom];
    if (boutons.some(function (b) { return b.dataset.valeur === connu; })) choisir(connu);
    boutons.forEach(function (b) {
      b.addEventListener("click", function () {
        choisir(b.dataset.valeur);
        memoire.options[nom] = b.dataset.valeur;
        garder();
        majPaquets();
      });
    });
  });

  // ---------- État de chaque paquet ----------
  function trier(cartes) {
    const jour = aujourdhui();
    const t = { nouvelles: [], dues: [], attente: [], sues: 0, prochain: Infinity };
    cartes.forEach(function (c) {
      if (options.genre && c.genre !== options.genre) return;
      const m = memoire.cartes[c.id];
      if (!m) { t.nouvelles.push(c); return; }
      if (m[0] >= BIEN_SUE) t.sues++;
      if (m[1] <= jour) t.dues.push(c);
      else { t.attente.push(c); t.prochain = Math.min(t.prochain, m[1]); }
    });
    t.total = t.nouvelles.length + t.dues.length + t.attente.length;
    return t;
  }
  function majPaquets() {
    Object.keys(paquets).forEach(function (id) {
      const p = paquets[id];
      const t = trier(p.cartes);
      const etat = [pluriel(t.total, "carte", "cartes")];
      if (t.dues.length) etat.push(t.dues.length + "\u00a0à revoir aujourd’hui");
      if (t.nouvelles.length && t.nouvelles.length < t.total) etat.push(pluriel(t.nouvelles.length, "jamais vue", "jamais vues"));
      if (t.sues) etat.push(pluriel(t.sues, "bien sue", "bien sues"));
      if (t.total && !t.dues.length && !t.nouvelles.length) etat.push("rien à revoir aujourd’hui");
      $(".paquet-etat", p.section).textContent = t.total ? etat.join(", ") : "Ce paquet n’a pas de dates.";
      $(".commencer", p.section).disabled = !t.total;
      p.section.classList.toggle("a-revoir", t.dues.length > 0);
    });
  }

  // ---------- Une série ----------
  let serie = null;

  function commencer(id, cartes) {
    const p = paquets[id];
    let pige = cartes;
    if (!pige) {
      const t = trier(p.cartes);
      const max = Number(options.nombre) || Infinity;
      // d'abord les cartes à revoir, puis les nouvelles; sinon, les plus proches de leur retour
      pige = melanger(t.dues).concat(melanger(t.nouvelles)).slice(0, max);
      if (!pige.length) {
        pige = melanger(t.attente)
          .sort(function (a, b) { return memoire.cartes[a.id][1] - memoire.cartes[b.id][1]; })
          .slice(0, max);
      }
    }
    serie = { id: id, file: melanger(pige.slice()), total: pige.length, faites: 0, sues: 0, ratees: [] };
    zoneChoix.hidden = true;
    seance.hidden = false;
    montrer();
    seance.scrollIntoView({ block: "start", behavior: "instant" });
  }

  // Quand la définition sert de question, elle ne doit pas donner le mot.
  function masquer(definition, mot) {
    const brut = mot.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return definition.replace(new RegExp("(^|[^\\p{L}])" + brut + "s?(?!\\p{L})", "giu"), "$1_____");
  }

  function montrer() {
    const c = serie.file[0];
    const inverse = options.sens === "verso";
    seance.textContent = "";

    const tete = el("div", "seance-tete");
    tete.append(el("p", "seance-ou", paquets[serie.id].nom), bouton("lien-bouton", "Arrêter", terminer));
    const barre = el("progress");
    barre.max = serie.total;
    barre.value = serie.faites;
    barre.setAttribute("aria-label", "Cartes réglées");

    const carte = el("div", "carte-eclair");
    const consigne = c.genre === "date"
      ? (inverse ? "Que s’est-il passé cette année-là?" : "En quelle année?")
      : (inverse ? "Quel est ce mot?" : "Que veut dire ce mot?");
    const quoi = c.genre === "date" ? "Date" : "Mot";
    carte.appendChild(el("p", "carte-genre", quoi + (c.paquet === "projet" ? " du projet" : " du " + c.paquet)));
    const devant = inverse ? (c.genre === "mot" ? masquer(c.verso, c.recto) : c.verso) : c.recto;
    const long = inverse && c.genre === "mot";
    const question = el("p", "carte-question" + (long ? " longue" : ""));
    question.innerHTML = devant;
    question.id = "carte-question";
    carte.append(question, el("p", "carte-consigne", consigne));

    const reponse = el("div", "carte-reponse");
    reponse.hidden = true;
    reponse.tabIndex = -1;
    const texte = el("p", "carte-verso" + ((inverse && c.genre === "mot") || (!inverse && c.genre === "date") ? " court" : ""));
    texte.innerHTML = inverse ? c.recto : c.verso;
    const cours = el("a", "", "Lire dans le cours");
    cours.href = c.cours;
    cours.target = "_blank";
    cours.rel = "noopener";
    const lien = el("p", "carte-cours");
    lien.appendChild(cours);
    reponse.append(texte, lien);
    carte.appendChild(reponse);

    const actions = el("div", "carte-actions");
    const tourner = bouton("btn", "Retourner la carte", retourner);
    tourner.setAttribute("aria-describedby", "carte-question");
    actions.appendChild(tourner);
    const aide = el("p", "carte-touches", "Au clavier : Entrée retourne la carte, 1 veut dire « À revoir » et 2 « Je le savais ».");

    seance.append(tete, barre, carte, actions, aide);
    tourner.focus({ preventScroll: true });

    function retourner() {
      reponse.hidden = false;
      actions.textContent = "";
      actions.append(
        bouton("btn btn-secondaire", "À revoir", function () { repondre(false); }),
        bouton("btn", "Je le savais", function () { repondre(true); })
      );
      serie.ouverte = true;
      reponse.focus({ preventScroll: true });
      const bas = actions.getBoundingClientRect().bottom;
      if (bas > window.innerHeight) window.scrollBy({ top: bas - window.innerHeight + 16, behavior: "instant" });
    }
    serie.ouverte = false;
  }

  function repondre(sue) {
    const c = serie.file.shift();
    const dejaRatee = serie.ratees.indexOf(c) !== -1;
    const jour = aujourdhui();
    if (!sue) {
      memoire.cartes[c.id] = [1, jour + DELAIS[1]];
      if (!dejaRatee) serie.ratees.push(c);
      serie.file.splice(Math.min(RETOUR, serie.file.length), 0, c);
    } else {
      serie.faites++;
      if (!dejaRatee) {
        const avant = memoire.cartes[c.id];
        // une carte revue avant son jour ne monte pas de boîte
        if (!avant || avant[1] <= jour) {
          const boite = Math.min(DELAIS.length - 1, (avant ? avant[0] : 1) + 1);
          memoire.cartes[c.id] = [boite, jour + DELAIS[boite]];
        }
        serie.sues++;
      }
    }
    garder();
    if (serie.file.length) montrer();
    else terminer();
  }

  // ---------- Bilan ----------
  function terminer() {
    const s = serie;
    serie = null;
    const vues = s.sues + s.ratees.length;
    if (!vues) { fermer(); return; }
    seance.textContent = "";
    const bilan = el("div", "bilan-cartes");
    const titre = el("h2", "", s.ratees.length
      ? pluriel(s.sues, "carte sue", "cartes sues") + " du premier coup sur " + vues
      : vues > 1 ? "Les " + vues + " cartes sues du premier coup" : "Une carte sue du premier coup");
    titre.tabIndex = -1;
    bilan.appendChild(titre);
    if (s.ratees.length) {
      bilan.appendChild(el("p", "", s.ratees.length > 1 ? "Ces cartes reviendront demain :" : "Cette carte reviendra demain :"));
      const liste = el("dl", "ratees");
      s.ratees.forEach(function (c) {
        const ligne = el("div");
        const dt = el("dt"), dd = el("dd");
        dt.innerHTML = c.recto;
        dd.innerHTML = c.verso + " ";
        const a = el("a", "", "Lire dans le cours");
        a.href = c.cours;
        dd.appendChild(a);
        ligne.append(dt, dd);
        liste.appendChild(ligne);
      });
      bilan.appendChild(liste);
    } else {
      bilan.appendChild(el("p", "", "Elles reviendront dans quelques jours, pour vérifier que tu t’en souviens encore."));
    }
    const actions = el("div", "carte-actions");
    if (s.ratees.length) actions.appendChild(bouton("btn", "Refaire les cartes ratées", function () { commencer(s.id, s.ratees); }));
    const reste = trier(paquets[s.id].cartes);
    if (reste.dues.length || reste.nouvelles.length) {
      actions.appendChild(bouton(s.ratees.length ? "btn btn-secondaire" : "btn", "Continuer ce paquet", function () { commencer(s.id); }));
    }
    actions.appendChild(bouton("btn btn-secondaire", "Choisir un autre paquet", fermer));
    bilan.appendChild(actions);
    seance.appendChild(bilan);
    majPaquets();
    titre.focus({ preventScroll: true });
    seance.scrollIntoView({ block: "start", behavior: "instant" });
  }
  function fermer() {
    seance.hidden = true;
    seance.textContent = "";
    zoneChoix.hidden = false;
    majPaquets();
    zoneChoix.scrollIntoView({ block: "start", behavior: "instant" });
  }

  $$(".commencer").forEach(function (b) {
    b.addEventListener("click", function () { commencer(b.closest(".paquet").id); });
  });
  document.addEventListener("keydown", function (e) {
    if (!serie || !serie.ouverte || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key === "1") repondre(false);
    else if (e.key === "2") repondre(true);
    else return;
    e.preventDefault();
  });

  // Lien vers un paquet (cartes.html#projet) suivi pendant l'affichage d'un bilan
  window.addEventListener("hashchange", function () {
    const cible = document.getElementById(location.hash.slice(1));
    if (serie || seance.hidden || !cible || !cible.matches(".paquet")) return;
    fermer();
    cible.scrollIntoView({ block: "start", behavior: "instant" });
  });

  // ---------- Imprimer un paquet ----------
  $$(".imprimer-paquet").forEach(function (b) {
    b.addEventListener("click", function () {
      const section = b.closest(".paquet");
      section.classList.add("a-imprimer");
      document.body.classList.add("imprime-paquet");
      window.print();
    });
  });
  window.addEventListener("afterprint", function () {
    document.body.classList.remove("imprime-paquet");
    $$(".a-imprimer").forEach(function (s) { s.classList.remove("a-imprimer"); });
  });

  // ---------- Effacer ----------
  const effacer = $(".effacer-cartes");
  let sur = false;
  effacer.addEventListener("click", function () {
    if (!sur) {
      sur = true;
      effacer.textContent = "Oui, tout effacer";
      $(".effacer-etat").textContent = "Tu recommenceras toutes les cartes à zéro.";
      return;
    }
    sur = false;
    memoire.cartes = {};
    garder();
    majPaquets();
    effacer.textContent = "Effacer ma progression";
    $(".effacer-etat").textContent = "C’est effacé.";
  });

  majPaquets();
});
