/* ════════════════════════════════════════════════════════════════
   SansAgents — module partagé v2 (Supabase)
   Remplace le localStorage par une vraie base de données.
   Toutes les pages doivent charger dans cet ordre :
     1. @supabase/supabase-js (CDN)
     2. sa-config.js          (vos clés Supabase)
     3. ce fichier            (sa-shared.js)
   ════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  const TYPE_LABELS = { maison: "Maison", appartement: "Appartement", studio: "Studio", loft: "Loft / Atelier" };
  const TYPE_ICONS  = { maison: "ti-home", appartement: "ti-building", studio: "ti-door", loft: "ti-tools" };

  /* ── Données de démonstration (restent côté client, non modifiables) ── */
  const DEMO_LISTINGS = [
    { id:"d1",  type:"appartement", transaction:"vente",    title:"Appartement 3 pièces — Lyon 7e",        ville:"Lyon",       postal:"69007", lat:45.7485, lng:4.8467, price:245000, charges:0,   surface:68,  pieces:3, chambres:2, dpe:"C", meuble:null,    img:"lyon",     desc:"Bel appartement traversant, cuisine équipée, proche transports et commerces.", createdAt:1700000001, contactPrenom:"Élodie", contactNom:"Marchand", equipements:["Ascenseur","Cave","Digicode"] },
    { id:"d2",  type:"maison",      transaction:"vente",    title:"Maison avec jardin — Bordeaux",          ville:"Bordeaux",   postal:"33000", lat:44.8412, lng:-0.5731, price:385000, charges:0,   surface:120, pieces:5, chambres:4, dpe:"D", meuble:null,    img:"bordeaux", desc:"Maison familiale avec jardin clos, garage et belle exposition sud.", createdAt:1700000002, contactPrenom:"Nicolas", contactNom:"Berthier", equipements:["Jardin privatif","Garage individuel","Terrasse"] },
    { id:"d3",  type:"studio",      transaction:"location", title:"Studio meublé — Paris 11e",              ville:"Paris",      postal:"75011", lat:48.8631, lng:2.3708, price:850,    charges:60,  surface:24,  pieces:1, chambres:0, dpe:"E", meuble:"meuble",img:"paris",    desc:"Studio meublé, lumineux, à deux pas du métro, idéal jeune actif.", createdAt:1700000003, contactPrenom:"Camille", contactNom:"Roy", equipements:["Ascenseur","Interphone"] },
    { id:"d4",  type:"loft",        transaction:"vente",    title:"Loft atelier d'artiste — Lille",         ville:"Lille",      postal:"59000", lat:50.6365, lng:3.0635, price:310000, charges:0,   surface:95,  pieces:4, chambres:2, dpe:"D", meuble:null,    img:"lille",    desc:"Ancien atelier industriel reconverti, volumes exceptionnels, cachet préservé.", createdAt:1700000004, contactPrenom:"Hugo", contactNom:"Lambert", equipements:["Parking privé","Cave"] },
    { id:"d5",  type:"appartement", transaction:"location", title:"Appartement 2 pièces — Marseille 6e",    ville:"Marseille",  postal:"13006", lat:43.2932, lng:5.3811, price:720,    charges:60,  surface:50,  pieces:2, chambres:1, dpe:"D", meuble:"vide",  img:"p4",       desc:"Appartement calme et lumineux, proche commerces et écoles.", createdAt:1700000005, contactPrenom:"Sarah", contactNom:"Benamar", equipements:["Balcon","Cave"] },
    { id:"d6",  type:"maison",      transaction:"vente",    title:"Maison contemporaine — Nantes",          ville:"Nantes",     postal:"44000", lat:47.2181, lng:-1.5528, price:295000, charges:0,   surface:110, pieces:4, chambres:3, dpe:"B", meuble:null,    img:"p5",       desc:"Maison récente basse consommation, belle terrasse, quartier recherché.", createdAt:1700000006, contactPrenom:"Julien", contactNom:"Faure", equipements:["Terrasse","Garage individuel","Point de recharge VE"] },
    { id:"d7",  type:"studio",      transaction:"vente",    title:"Studio rénové — Toulouse centre",        ville:"Toulouse",   postal:"31000", lat:43.6045, lng:1.4442, price:98000,  charges:0,   surface:22,  pieces:1, chambres:0, dpe:"D", meuble:null,    img:"p6",       desc:"Studio entièrement rénové en plein centre-ville, idéal investissement.", createdAt:1700000007, contactPrenom:"Laura", contactNom:"Petit", equipements:["Digicode"] },
    { id:"d8",  type:"appartement", transaction:"vente",    title:"Appartement avec balcon — Strasbourg",   ville:"Strasbourg", postal:"67000", lat:48.5833, lng:7.7458, price:215000, charges:0,   surface:75,  pieces:3, chambres:2, dpe:"C", meuble:null,    img:"p7",       desc:"Appartement avec balcon filant, double exposition, cave et parking.", createdAt:1700000008, contactPrenom:"Thomas", contactNom:"Weber", equipements:["Balcon","Cave","Parking extérieur"] },
    { id:"d9",  type:"maison",      transaction:"location", title:"Villa avec vue mer — Nice",              ville:"Nice",       postal:"06000", lat:43.6959, lng:7.2716, price:1450,   charges:90,  surface:95,  pieces:4, chambres:3, dpe:"C", meuble:"meuble",img:"p1",       desc:"Villa meublée avec vue mer dégagée, terrasse et piscine partagée.", createdAt:1700000009, contactPrenom:"Anaïs", contactNom:"Giordano", equipements:["Terrasse","Piscine","Vue mer / lac / montagne"] },
    { id:"d10", type:"loft",        transaction:"location", title:"Loft industriel — Paris 19e",            ville:"Paris",      postal:"75019", lat:48.8859, lng:2.3833, price:1600,   charges:0,   surface:80,  pieces:2, chambres:1, dpe:"E", meuble:"vide",  img:"p2",       desc:"Loft open space avec verrière, idéal télétravail, quartier en plein essor.", createdAt:1700000010, contactPrenom:"Maxime", contactNom:"Girard", equipements:["Cave"] },
    { id:"d11", type:"appartement", transaction:"vente",    title:"Appartement lumineux — Rennes",          ville:"Rennes",     postal:"35000", lat:48.1147, lng:-1.6794, price:178000, charges:0,   surface:58,  pieces:3, chambres:2, dpe:"B", meuble:null,    img:"p3",       desc:"Appartement refait à neuf, proche métro, faibles charges de copropriété.", createdAt:1700000011, contactPrenom:"Pauline", contactNom:"Morel", equipements:["Ascenseur","Local à vélos sécurisé"] },
    { id:"d12", type:"maison",      transaction:"vente",    title:"Maison de ville — Lille",                ville:"Lille",      postal:"59000", lat:50.6250, lng:3.0450, price:340000, charges:0,   surface:130, pieces:5, chambres:4, dpe:"E", meuble:null,    img:"p0",       desc:"Maison de ville avec cour, proche centre, à rafraîchir partiellement.", createdAt:1700000012, contactPrenom:"Olivier", contactNom:"Renard", equipements:["Cave","Grenier / Combles aménageables"] },
    { id:"d13", type:"studio",      transaction:"location", title:"Studio étudiant — Lyon 3e",              ville:"Lyon",       postal:"69003", lat:45.7580, lng:4.8590, price:580,    charges:40,  surface:20,  pieces:1, chambres:0, dpe:"D", meuble:"meuble",img:"p4",       desc:"Studio meublé idéal étudiant, proche universités et tramway.", createdAt:1700000013, contactPrenom:"Inès", contactNom:"Dubois", equipements:["Ascenseur","Digicode"] },
    { id:"d14", type:"appartement", transaction:"location", title:"Appartement familial — Bordeaux",        ville:"Bordeaux",   postal:"33000", lat:44.8280, lng:-0.5900, price:980,    charges:70,  surface:65,  pieces:3, chambres:2, dpe:"C", meuble:"vide",  img:"p5",       desc:"Appartement familial avec balcon, proche écoles et tramway.", createdAt:1700000014, contactPrenom:"Marie", contactNom:"Lefort", equipements:["Balcon","Parking en sous-sol"] }
  ];

  const DEMO_PROS = [
    { id:"pr1",  name:"Maître Sophie Lefebvre",     job:"Notaire",            cat:"immobilier", city:"Lyon",      rating:4.9, reviews:127, color:"#2563eb", icon:"ti-rubber-stamp",        desc:"Spécialiste des actes de vente entre particuliers, accompagnement complet jusqu'à la signature.", verified:false,  longDesc:"Notaire installée à Lyon depuis plus de 15 ans, Maître Lefebvre accompagne chaque année plusieurs centaines de transactions entre particuliers.", services:["Rédaction et relecture de compromis de vente","Signature d'acte authentique","Vérification des diagnostics obligatoires","Séquestre et sécurisation des fonds","Conseil en succession et donation"], zone:"Lyon et métropole", siret:"", phone:"04 78 00 00 00", email:"contact@lefebvre-notaire.fr" },
    { id:"pr2",  name:"Cabinet Roussel & Associés", job:"Notaire",            cat:"immobilier", city:"Paris",     rating:4.7, reviews:203, color:"#2563eb", icon:"ti-rubber-stamp",        desc:"Étude notariale familiale, plus de 20 ans d'expérience en transactions immobilières.", verified:false,  longDesc:"Étude familiale fondée il y a plus de 20 ans, le Cabinet Roussel & Associés intervient sur l'ensemble de la région parisienne.", services:["Compromis et actes de vente","Successions et donations","Conseil patrimonial","Vérification d'urbanisme"], zone:"Paris et Île-de-France", siret:"", phone:"01 42 00 00 00", email:"contact@roussel-notaires.fr" },
    { id:"pr3",  name:"Julie Marchand",             job:"Diagnostiqueur DPE", cat:"immobilier", city:"Paris",     rating:5.0, reviews:52,  color:"#1a8c4e", icon:"ti-ruler-2",      desc:"Diagnostics DPE, amiante, plomb et électricité réalisés en 48h, rapport détaillé fourni.", verified:false,  longDesc:"Diagnostiqueuse certifiée, Julie réalise l'ensemble des diagnostics obligatoires en moins de 48h.", services:["Diagnostic de performance énergétique (DPE)","Diagnostic amiante","Diagnostic plomb (CREP)","Diagnostic électricité et gaz","Mesurage loi Carrez / Boutin"], zone:"Paris et petite couronne", siret:"", phone:"06 00 00 00 01", email:"julie.marchand@diag-paris.fr" },
    { id:"pr4",  name:"Marc Dubreuil",              job:"Diagnostiqueur DPE", cat:"immobilier", city:"Nantes",    rating:4.6, reviews:38,  color:"#1a8c4e", icon:"ti-ruler-2",      desc:"Diagnostics immobiliers complets, certifié, intervention rapide sur Nantes et alentours.", verified:false, longDesc:"Diagnostiqueur certifié intervenant sur Nantes et sa périphérie.", services:["DPE","Diagnostic amiante et plomb","Diagnostic termites","Mesurage loi Carrez"], zone:"Nantes, Saint-Herblain, Rezé", siret:"", phone:"06 00 00 00 02", email:"marc.dubreuil@diagnostics44.fr" },
    { id:"pr5",  name:"Camille Faure",              job:"Géomètre",           cat:"immobilier", city:"Toulouse",  rating:4.8, reviews:45,  color:"#7c3aed", icon:"ti-map-2",        desc:"Bornage, division de terrain et levés topographiques pour particuliers et notaires.", verified:false,  longDesc:"Géomètre-expert basée à Toulouse, Camille intervient pour les particuliers comme pour les notaires.", services:["Bornage contradictoire","Division de terrain","Levé topographique","Implantation de construction"], zone:"Toulouse et Haute-Garonne", siret:"", phone:"06 00 00 00 03", email:"camille.faure@geometre31.fr" },
    { id:"pr6",  name:"Karim Benali",               job:"Électricien",        cat:"travaux",    city:"Bordeaux",  rating:4.8, reviews:84,  color:"#E84533", icon:"ti-bulb",         desc:"Mise aux normes, rénovation électrique complète, devis gratuit sous 24h.", verified:false,  longDesc:"Électricien indépendant depuis 12 ans, Karim réalise la mise aux normes et la rénovation électrique complète.", services:["Mise aux normes NF C 15-100","Rénovation électrique complète","Tableau électrique","Recherche de panne","Installation de bornes de recharge VE"], zone:"Bordeaux et métropole", siret:"", phone:"06 00 00 00 04", email:"karim.benali@elec-bordeaux.fr" },
    { id:"pr7",  name:"Thomas Petit",               job:"Carreleur",          cat:"travaux",    city:"Lille",     rating:4.7, reviews:63,  color:"#9333ea", icon:"ti-wall",        desc:"Pose de carrelage et faïence, salles de bain et cuisines, finitions soignées.", verified:false, longDesc:"Carreleur de métier, Thomas réalise la pose de carrelage et de faïence.", services:["Pose de carrelage sol et mur","Pose de faïence","Rénovation de salle de bain","Chape et ragréage"], zone:"Lille et métropole", siret:"", phone:"06 00 00 00 05", email:"thomas.petit@carrelage-lille.fr" },
    { id:"pr8",  name:"Nadia Cherif",               job:"Plaquiste",          cat:"travaux",    city:"Marseille", rating:4.5, reviews:41,  color:"#0891b2", icon:"ti-layout-board", desc:"Cloisons, faux plafonds et isolation, intervention rapide sur tout le département.", verified:false,  longDesc:"Plaquiste expérimentée, Nadia intervient sur tout le département.", services:["Cloisons placo","Faux plafonds","Isolation thermique et phonique","Doublage de mur"], zone:"Marseille et Bouches-du-Rhône", siret:"", phone:"06 00 00 00 06", email:"nadia.cherif@plaquiste13.fr" },
    { id:"pr9",  name:"Vincent Roy",                job:"Peintre",            cat:"travaux",    city:"Lyon",      rating:4.6, reviews:57,  color:"#d97706", icon:"ti-paint",        desc:"Peinture intérieure et extérieure, ravalement de façade, devis personnalisé.", verified:false, longDesc:"Peintre en bâtiment, Vincent réalise les travaux de peinture intérieure et extérieure.", services:["Peinture intérieure","Peinture extérieure","Ravalement de façade","Pose de revêtements muraux"], zone:"Lyon et région", siret:"", phone:"06 00 00 00 07", email:"vincent.roy@peinture-lyon.fr" },
    { id:"pr10", name:"Antoine Garcia",             job:"Plombier",           cat:"travaux",    city:"Toulouse",  rating:4.9, reviews:96,  color:"#0d9488", icon:"ti-droplet",      desc:"Dépannage, installation sanitaire et chauffage, disponible 7j/7 pour les urgences.", verified:false,  longDesc:"Plombier-chauffagiste disponible 7j/7 pour les urgences.", services:["Dépannage plomberie urgent","Installation sanitaire complète","Installation et entretien chaudière","Détection de fuite"], zone:"Toulouse et Haute-Garonne", siret:"", phone:"06 00 00 00 08", email:"antoine.garcia@plomberie31.fr" },
    { id:"pr11", name:"Bâti Rénov Atlantique",      job:"Entreprise tous corps d'état", cat:"travaux", city:"Nantes", rating:4.7, reviews:71, color:"#444", icon:"ti-tools", desc:"Rénovation complète clé en main : un seul interlocuteur pour tous les corps de métier.", verified:false, longDesc:"Entreprise tous corps d'état, Bâti Rénov Atlantique coordonne l'ensemble des artisans.", services:["Rénovation complète clé en main","Coordination de chantier","Gros œuvre et second œuvre","Devis global unique"], zone:"Nantes et Loire-Atlantique", siret:"", phone:"06 00 00 00 09", email:"contact@batirenov-atlantique.fr" }
  ];

  /* ── Cache mémoire (données chargées au démarrage) ─────────────── */
  const _cache = {
    user:          null,
    dbListings:    [],
    dbPros:        [],
    favorites:     [],
    favoritesData: [],
    conversations: [],
    searches:      _readLocalJSON("sa_searches_v1", []),
    boostRequests: [],
    initialized:   false
  };

  let _sb = null;
  let _initPromise = null;
  let _msgChannel = null;

  /* ── Utilitaires locaux ─────────────────────────────────────────── */
  function _readLocalJSON(key, fallback) {
    try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch (e) { return fallback; }
  }
  function _writeLocalJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function hashStr(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) { h = (h << 5) - h + s.charCodeAt(i); h |= 0; }
    return h;
  }
  function uid() { return "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // Envoie un evenement GA4. Sur les pages /m/*.html (chargees dans l'iframe
  // du shell mobile), window.gtag n'existe pas car Analytics est initialise
  // uniquement sur la page parente avant qu'elle ne soit videe ; on reutilise
  // alors son contexte encore actif via window.top.gtag.
  function _track(eventName, params) {
    try {
      var g = (typeof window.gtag === "function") ? window.gtag
        : (window.top && typeof window.top.gtag === "function") ? window.top.gtag
        : null;
      if (g) g("event", eventName, params || {});
    } catch (e) {}
  }

  // Banniere de consentement cookies (RGPD). Tant que l'utilisateur n'a pas
  // choisi, gtag('consent','default', ...) reste sur 'denied' (cf. <head> de
  // chaque page) : Analytics ne collecte quasiment rien sans cette bannière.
  // S'affiche sur desktop ET dans l'iframe /m/*.html (même localStorage,
  // origine identique) ; le "Accepter" met à jour le consentement via
  // window.top.gtag depuis l'iframe, comme pour _track ci-dessus.
  function _initCookieBanner() {
    if (/\/cookies(\.html)?$/.test(location.pathname)) return;
    var already;
    try { already = localStorage.getItem("sa_consent_analytics"); } catch (e) { return; }
    if (already !== null) return;
    if (document.getElementById("saCookieBanner")) return;

    var style = document.createElement("style");
    style.textContent =
      "#saCookieBanner{position:fixed;left:50%;bottom:20px;transform:translateX(-50%) translateY(12px);opacity:0;transition:opacity .35s ease,transform .35s ease;z-index:999999;width:calc(100% - 32px);max-width:400px;background:#fff;border-radius:16px;box-shadow:0 12px 40px rgba(17,17,17,.16),0 0 0 1px rgba(17,17,17,.05);padding:22px 22px 18px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}" +
      "#saCookieBanner.sa-cb-in{opacity:1;transform:translateX(-50%) translateY(0)}" +
      "#saCookieBanner .sa-cb-icon{width:38px;height:38px;border-radius:10px;background:#fdeceb;color:#c93a2a;display:flex;align-items:center;justify-content:center;font-size:17px;margin-bottom:12px}" +
      "#saCookieBanner h3{margin:0 0 6px;font-size:14px;font-weight:700;color:#16181d}" +
      "#saCookieBanner p{margin:0;color:#5f646d;font-size:13px;line-height:1.55}" +
      "#saCookieBanner a{color:#c93a2a;text-decoration:underline}" +
      "#saCookieBanner .sa-cb-actions{display:flex;gap:8px;margin-top:16px}" +
      "#saCookieBanner button{flex:1;border:none;border-radius:10px;padding:11px 16px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;font-family:inherit;transition:background .15s ease}" +
      "#saCookieBanner .sa-cb-refuse{background:#f6f7f9;color:#3a3e46}" +
      "#saCookieBanner .sa-cb-refuse:hover{background:#e7e7e7}" +
      "#saCookieBanner .sa-cb-accept{background:#D93B29;color:#fff}" +
      "#saCookieBanner .sa-cb-accept:hover{background:#c93a2a}" +
      "@media(max-width:480px){#saCookieBanner{bottom:12px;padding:20px 18px 16px}}";
    document.head.appendChild(style);

    var el = document.createElement("div");
    el.id = "saCookieBanner";
    el.innerHTML =
      '<div class="sa-cb-icon"><i class="ti ti-cookie"></i></div>' +
      "<h3>Votre vie privée</h3>" +
      "<p>Nous utilisons des cookies de mesure d'audience pour comprendre comment le site est utilisé et l'améliorer. <a href=\"/cookies\">En savoir plus</a></p>" +
      '<div class="sa-cb-actions">' +
        '<button type="button" class="sa-cb-refuse">Refuser</button>' +
        '<button type="button" class="sa-cb-accept">Accepter</button>' +
      "</div>";
    document.body.appendChild(el);
    requestAnimationFrame(function() { requestAnimationFrame(function() { el.classList.add("sa-cb-in"); }); });

    function resolve(granted) {
      try { localStorage.setItem("sa_consent_analytics", granted ? "granted" : "denied"); } catch (e) {}
      try {
        var g = (typeof window.gtag === "function") ? window.gtag
          : (window.top && typeof window.top.gtag === "function") ? window.top.gtag
          : null;
        if (g && granted) g("consent", "update", { analytics_storage: "granted" });
      } catch (e) {}
      el.remove();
    }
    el.querySelector(".sa-cb-refuse").addEventListener("click", function() { resolve(false); });
    el.querySelector(".sa-cb-accept").addEventListener("click", function() { resolve(true); });
  }

  /* ── Normalisation des données venant de la DB ────────────────────
     Tout ce qui vient d'un autre utilisateur est neutralisé ici, une fois
     pour toutes : quelqu'un peut écrire ce qu'il veut dans la base sans
     passer par nos formulaires, et plusieurs pages construisent leur HTML
     par concaténation. */
  function _clean(v) {
    if (typeof v === "string") return v.replace(/</g, "‹").replace(/>/g, "›").replace(/"/g, "”");
    if (Array.isArray(v)) return v.map(_clean);
    if (v && typeof v === "object") {
      const out = {};
      Object.keys(v).forEach((k) => { out[_clean(k)] = _clean(v[k]); });
      return out;
    }
    return v;
  }
  function _cleanId(v) { return String(v == null ? "" : v).replace(/[^\w./-]/g, ""); }
  function _cleanUrl(u) {
    u = String(u || "");
    if (!/^(https:\/\/|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(u)) return "";
    return u.replace(/["<>\\\s]/g, encodeURIComponent).replace(/'/g, "%27").replace(/\(/g, "%28").replace(/\)/g, "%29");
  }
  function _cleanPhotos(list) {
    return (Array.isArray(list) ? list : []).map((p) => {
      if (p && typeof p === "object") { const u = _cleanUrl(p.url); return u ? Object.assign(_clean(p), { url: u }) : null; }
      return _cleanUrl(p) || null;
    }).filter(Boolean);
  }
  // Position volontairement arrondie (~1 km) : l'adresse exacte reste privée.
  function _approx(v) { return v == null || v === "" ? null : Math.round(parseFloat(v) * 100) / 100; }
  function _normListing(raw) {
    const row = _clean(raw);
    return {
      id:                row.id,
      owner_id:          row.owner_id,
      type:              row.type,
      transaction:       row.transaction,
      title:             row.title || "",
      ville:             row.ville || "",
      postal:            String(row.postal || "").replace(/[^0-9A-Za-z]/g, ""),
      adresse:           row.adresse || "",
      lat:               _approx(row.lat),
      lng:               _approx(row.lng),
      price:             parseFloat(row.price),
      charges:           parseFloat(row.charges || 0),
      surface:           parseFloat(row.surface),
      pieces:            row.pieces,
      chambres:          row.chambres,
      sdb:               row.sdb,
      dpe:               row.dpe,
      ges:               row.ges,
      factureEnergie:    row.facture_energie != null ? parseFloat(row.facture_energie) : null,
      meuble:            row.meuble,
      etage:             row.etage,
      anneeConstruction: row.annee_construction,
      etatGeneral:       row.etat_general,
      terrain:           row.terrain != null ? parseFloat(row.terrain) : null,
      niveauxMaison:     row.niveaux_maison,
      hauteurPlafond:    row.hauteur_plafond != null ? parseFloat(row.hauteur_plafond) : null,
      origineBatiment:   row.origine_batiment,
      chauffageMode:     row.chauffage_mode,
      sourceEnergie:     row.source_energie,
      chauffage:         row.chauffage,
      eauChaude:         row.eau_chaude,
      configMaison:      row.config_maison,
      img:               row.img || "p0",
      photos:            _cleanPhotos(raw.photos),
      plans:             _cleanPhotos(raw.plans),
      equipements:       Array.isArray(row.equipements) ? row.equipements : [],
      desc:              row.description || "",
      contactPrenom:     row.contact_prenom || "",
      contactNom:        row.contact_nom || "",
      contactEmail:      row.contact_email || "",
      contactTel:        row.contact_tel || "",
      status:            row.status || "active",
      isDemo:            !!row.is_demo,
      featuredUntil:     row.featured_until ? new Date(row.featured_until).getTime() : null,
      viewsCount:        row.views_count || 0,
      createdAt:         row.created_at ? new Date(row.created_at).getTime() : Date.now(),
      isUserListing:     true
    };
  }
  function _normPro(raw) {
    const row = _clean(raw);
    return {
      id:        row.id,
      owner_id:  row.owner_id,
      name:      row.name,
      job:       row.job,
      cat:       row.cat,
      city:      row.city,
      zone:      row.zone,
      siret:     row.siret,
      phone:     row.phone,
      email:     row.email,
      website:   row.website || "",
      desc:      row.description || "",
      longDesc:  row.long_desc || "",
      services:  Array.isArray(row.services) ? row.services : [],
      rating:    parseFloat(row.rating || 0),
      reviews:   parseInt(row.reviews || 0, 10),
      color:     /^#[0-9a-f]{3,8}$/i.test(row.color || "") ? row.color : "#E84533",
      icon:      /^ti-[a-z0-9-]+$/.test(row.icon || "") ? row.icon : "ti-briefcase",
      logo:      _cleanUrl(raw.logo) || null,
      verified:  !!row.verified,
      suspended: !!row.suspended,
      suspendedReason: row.suspended_reason || "",
      googleRating: row.google_rating !== undefined && row.google_rating !== null ? parseFloat(row.google_rating) : null,
      createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
      isUserPro: true
    };
  }
  function _normConvo(raw) {
    const row = _clean(raw);
    return {
      id:                 row.id,
      listingId:          _cleanId(row.listing_id),
      listingTitle:       row.listing_title || "Annonce",
      contactName:        row.contact_name || "L'annonceur",
      contactShared:      !!row.contact_shared,
      buyerConfirmedSale: !!row.buyer_confirmed_sale,
      buyerConfirmedAt:   row.buyer_confirmed_at,
      buyer_id:           row.buyer_id,
      seller_id:          row.seller_id,
      lastMessageAt:      row.last_message_at ? new Date(row.last_message_at).getTime() : null,
      lastReadAt:         row.last_read_at,
      createdAt:          row.created_at ? new Date(row.created_at).getTime() : Date.now(),
      messages:           Array.isArray(row.messages) ? row.messages.map(_normMsg).sort((a,b) => a.createdAt - b.createdAt) : []
    };
  }
  function _normSearch(row) {
    return {
      id:          row.id,
      label:       row.label,
      criteria:    row.criteria || {},
      emailAlerts: row.email_alerts !== false,
      createdAt:   row.created_at ? new Date(row.created_at).getTime() : Date.now()
    };
  }
  function _normMsg(row) {
    return {
      id:        row.id,
      from:      row.from_role,
      senderId:  row.sender_id || null,
      text:      _clean(row.text),
      createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now()
    };
  }

  /* ── Upload photo vers Supabase Storage ────────────────────────── */
  async function _uploadPhoto(dataUrl) {
    if (!_sb || !_cache.user) return null;
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const ext  = blob.type === "image/png" ? "png" : "jpg";
      const path = _cache.user.id + "/" + Date.now() + "." + ext;
      const { error } = await _sb.storage.from("listings-photos").upload(path, blob, { contentType: blob.type });
      if (error) { console.error("Upload photo:", error); return null; }
      return _sb.storage.from("listings-photos").getPublicUrl(path).data.publicUrl;
    } catch (e) { console.error("Upload photo:", e); return null; }
  }

  /* ── Upload pièce jointe vers le bucket privé commission-proofs ───
     Bucket non public : le chemin commence par l'id utilisateur pour que
     les policies storage.objects (voir supabase-schema.sql) réservent la
     lecture au déposant et à l'admin — jamais d'URL publique. */
  async function _uploadClaimFile(file, label) {
    if (!_sb || !_cache.user) return null;
    const ext = (file.name && file.name.includes(".")) ? file.name.split(".").pop().replace(/[^a-z0-9]/gi, "").slice(0, 5) || "jpg" : "jpg";
    const path = _cache.user.id + "/" + Date.now() + "-" + label + "." + ext;
    const { error } = await _sb.storage.from("commission-proofs").upload(path, file, { contentType: file.type });
    if (error) throw error;
    return path;
  }

  /* ── Documents locaux ──────────────────────────────────────────── */
  // Purge unique : les documents mélangés entre comptes (ancien bug) sont
  // supprimés du stockage local une fois pour toutes chez chaque visiteur.
  try {
    if (!localStorage.getItem("sa_docs_purge_v1")) {
      Object.keys(localStorage).forEach(function(k) {
        if (k.indexOf("sa_user_docs") === 0) localStorage.removeItem(k);
      });
      localStorage.setItem("sa_docs_purge_v1", "1");
    }
  } catch(e) {}

  function _docsKey(uid) { return uid ? "sa_user_docs_" + uid : "sa_user_docs_guest"; }
  function _getLocalDocs(uid) {
    try { return JSON.parse(localStorage.getItem(_docsKey(uid)) || "[]"); } catch(e) { return []; }
  }
  function _setLocalDocs(docs, uid) {
    localStorage.setItem(_docsKey(uid), JSON.stringify(docs));
  }

  // Les documents acheteur et vendeur partagent des noms de type identiques
  // (offre, visite, acceptation, contre...) : on préfixe la clé de stockage
  // par rôle pour qu'un même utilisateur puisse avoir les deux sans collision.
  function _storageType(doc) {
    var key = (doc && doc.id) || (doc && doc.type);
    return (doc && doc.role === "acheteur" ? "acheteur_" : "") + key;
  }

  async function saveDoc(doc) {
    if (!doc || !doc.type) return;
    var user = getUser();
    var uid = user && user.id;
    var docs = _getLocalDocs(uid);
    var st = _storageType(doc);
    docs = docs.filter(function(d) { return _storageType(d) !== st; });
    docs.unshift(doc);
    if (docs.length > 20) docs = docs.slice(0, 20);
    _setLocalDocs(docs, uid);
    mountNavAuth();
    if (user && _sb) {
      try {
        await _sb.from("user_documents").upsert(
          { user_id: user.id, doc_type: st, doc_data: doc, updated_at: new Date().toISOString() },
          { onConflict: "user_id,doc_type" }
        );
      } catch(e) {}
    }
  }

  async function deleteDoc(docType, role) {
    var user = getUser();
    var uid = user && user.id;
    var st = (role === "acheteur" ? "acheteur_" : "") + docType;
    var docs = _getLocalDocs(uid);
    docs = docs.filter(function(d) { return _storageType(d) !== st; });
    _setLocalDocs(docs, uid);
    mountNavAuth();
    if (user && _sb) {
      try {
        await _sb.from("user_documents").delete().eq("user_id", user.id).eq("doc_type", st);
      } catch(e) {}
    }
  }

  function getDocs(role) {
    var uid = _cache.user && _cache.user.id;
    var all = _getLocalDocs(uid);
    return role === "acheteur" ? all.filter(function(d) { return d.role === "acheteur"; })
                                : all.filter(function(d) { return d.role !== "acheteur"; });
  }

  /* ── Chargement des données utilisateur (après login) ──────────── */
  async function _loadUserData(userId) {
    const [favRes, convoRes, soldRes, docsRes, searchesRes, boostRes, privRes] = await Promise.all([
      _sb.from("favorites").select("item_id,item_type").eq("user_id", userId),
      _sb.from("conversations")
        .select("id,listing_id,listing_title,contact_name,contact_shared,buyer_confirmed_sale,buyer_confirmed_at,buyer_id,seller_id,last_message_at,last_read_at,created_at,messages(id,from_role,sender_id,text,created_at)")
        .or("buyer_id.eq." + userId + ",seller_id.eq." + userId)
        .order("created_at", { ascending: false }),
      _sb.from("listings")
        .select("id,owner_id,type,transaction,title,ville,postal,adresse,lat,lng,price,charges,surface,pieces,chambres,sdb,dpe,ges,facture_energie,meuble,etage,annee_construction,etat_general,terrain,niveaux_maison,hauteur_plafond,origine_batiment,chauffage_mode,source_energie,chauffage,eau_chaude,config_maison,img,photos,plans,equipements,description,contact_prenom,contact_nom,contact_email,contact_tel,status,is_demo,featured_until,views_count,created_at")
        .eq("owner_id", userId),
      _sb.from("user_documents").select("doc_type,doc_data,updated_at").eq("user_id", userId).order("updated_at", { ascending: false }),
      _sb.from("saved_searches").select("id,label,criteria,email_alerts,created_at").eq("user_id", userId).order("created_at", { ascending: false }),
      _sb.from("boost_requests").select("id,listing_id,duration_days,amount_eur,status,created_at").eq("owner_id", userId).order("created_at", { ascending: false }),
      // Adresse exacte et coordonnées de mes propres annonces (table privée).
      _sb.from("listing_private").select("listing_id,adresse,contact_nom,contact_email,contact_tel")
    ]);
    const privById = {};
    (privRes.data || []).forEach((p) => { privById[p.listing_id] = p; });
    _cache.favorites     = (favRes.data || []).map(f => f.item_id);
    _cache.favoritesData = (favRes.data || []);
    _cache.searches       = (searchesRes.data || []).map(_normSearch);
    _cache.boostRequests  = boostRes.data || [];
    _cache.conversations = (convoRes.data || []).map(_normConvo);
    // Pour les conversations où je suis vendeur, récupérer le prénom/nom de l'acheteur
    const sellerConvos = _cache.conversations.filter(c => c.seller_id === userId && c.buyer_id);
    if (sellerConvos.length > 0) {
      const buyerIds = [...new Set(sellerConvos.map(c => c.buyer_id))];
      const { data: buyerProfiles } = await _sb.from("profiles_public").select("id,prenom,nom").in("id", buyerIds);
      if (buyerProfiles) {
        const pm = {};
        buyerProfiles.forEach(p => { pm[p.id] = _clean(p); });
        _cache.conversations.forEach(c => {
          if (c.seller_id === userId && c.buyer_id && pm[c.buyer_id]) {
            const p = pm[c.buyer_id];
            c.contactName = ((p.prenom || '') + ' ' + (p.nom || '')).trim() || "L'acheteur";
          }
        });
      }
    }
    const ownerListings  = (soldRes.data || []).map((row) => {
      const priv = privById[row.id] || {};
      return _normListing(Object.assign({}, row, {
        adresse:       row.adresse || priv.adresse,
        contact_nom:   row.contact_nom || priv.contact_nom,
        contact_email: row.contact_email || priv.contact_email,
        contact_tel:   row.contact_tel || priv.contact_tel
      }));
    });
    const existingIds = new Set(_cache.dbListings.map(l => l.id));
    ownerListings.forEach(l => { if (!existingIds.has(l.id)) _cache.dbListings.push(l); });
    // Sync documents: Supabase is authoritative. Merge only THIS user's unsynced local cache.
    const sbDocs = (docsRes.data || []).map(function(r) { return r.doc_data; }).filter(Boolean);
    const localDocs = _getLocalDocs(userId);
    const sbTypes = new Set(sbDocs.map(_storageType));
    localDocs.forEach(function(d) {
      const st = _storageType(d);
      if (!sbTypes.has(st)) {
        sbDocs.push(d);
        _sb.from("user_documents").upsert(
          { user_id: userId, doc_type: st, doc_data: d, updated_at: new Date().toISOString() },
          { onConflict: "user_id,doc_type" }
        ).then(function() {});
      }
    });
    if (sbDocs.length || localDocs.length) {
      _setLocalDocs(sbDocs, userId);
      if (typeof window.loadDocs === "function") window.loadDocs();
    }
  }

  /* ── INIT — point d'entrée principal de chaque page ─────────────
     Appeler SA.init() (ou await SA.init()) en haut de chaque page.
     La fonction est idempotente : plusieurs appels ne rechargent pas. */
  async function _doInit() {
    if (!window.SA_CONFIG || !window.SA_CONFIG.url || window.SA_CONFIG.url.startsWith("COLLER")) {
      console.error("SansAgents : remplissez sa-config.js avec vos clés Supabase.");
      _cache.initialized = true;
      mountNavAuth();
      return;
    }

    _sb = window.supabase.createClient(SA_CONFIG.url, SA_CONFIG.anonKey);

    const [sessionRes, listingsRes, prosRes] = await Promise.all([
      _sb.auth.getSession(),
      _sb.from("listings")
        .select("id,owner_id,type,transaction,title,ville,postal,lat,lng,price,charges,surface,pieces,chambres,sdb,dpe,ges,facture_energie,meuble,etage,annee_construction,etat_general,terrain,niveaux_maison,hauteur_plafond,origine_batiment,chauffage_mode,source_energie,chauffage,eau_chaude,config_maison,img,photos,plans,equipements,description,contact_prenom,status,is_demo,featured_until,views_count,created_at")
        .eq("status", "active")
        .order("created_at", { ascending: false }),
      _sb.from("pros")
        .select("id,owner_id,name,job,cat,city,zone,siret,phone,email,description,long_desc,services,rating,reviews,color,icon,logo,verified,suspended,suspended_reason,created_at")
        .order("created_at", { ascending: false })
    ]);

    _cache.dbListings = (listingsRes.data || []).map(_normListing);
    _cache.dbPros     = (prosRes.data || []).map(_normPro);

    const session = sessionRes.data && sessionRes.data.session;
    if (session) {
      let { data: profile } = await _sb.from("profiles").select("*").eq("id", session.user.id).single();
      // Profil manquant (trigger raté à l'inscription) → on le crée maintenant
      if (!profile) {
        const meta = session.user.user_metadata || {};
        const fallbackPrenom = meta.prenom || session.user.email.split("@")[0];
        await _sb.from("profiles").upsert({
          id:     session.user.id,
          email:  session.user.email,
          prenom: fallbackPrenom,
          nom:    meta.nom || ""
        });
        const { data: created } = await _sb.from("profiles").select("*").eq("id", session.user.id).single();
        profile = created;
      }
      _cache.user = profile || null;
      if (_cache.user) {
        await _loadUserData(_cache.user.id);
        _subscribeRealtimeMessages();
      }
    }

    _cache.initialized = true;
    mountNavAuth();
  }

  function init() {
    if (!_initPromise) _initPromise = _doInit();
    return _initPromise;
  }

  /* ── Offre de lancement (commission 0% avant une date, cf. sa-config.js) ── */
  function launchFreeUntilDate() {
    var iso = (window.SA_CONFIG && window.SA_CONFIG.commissionFreeUntil) || null;
    if (!iso) return null;
    var d = new Date(iso + "T23:59:59");
    return isNaN(d.getTime()) ? null : d;
  }
  function launchFreeUntilLabel() {
    var d = launchFreeUntilDate();
    if (!d) return "";
    var day = d.getDate();
    var rest = d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    return (day === 1 ? "1er" : day) + " " + rest;
  }
  // Une annonce publiée avant la date de l'offre de lancement reste gratuite
  // à vie, même si la vente se conclut après cette date. Sans date fournie,
  // on se base sur aujourd'hui (ex. écran de dépôt d'une nouvelle annonce).
  function isLaunchFree(publishedAt) {
    var cutoff = launchFreeUntilDate();
    if (!cutoff) return false;
    var ref = publishedAt ? new Date(publishedAt) : new Date();
    return ref.getTime() <= cutoff.getTime();
  }

  /* ── Utilitaires publics (synchrones, inchangés) ────────────────── */
  function fmtPrice(n) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    return Math.round(n).toLocaleString("fr-FR") + " €";
  }
  function fmtPriceTransaction(listing) {
    return listing.transaction === "vente" ? fmtPrice(listing.price) : fmtPrice(listing.price) + "/mois";
  }
  function capitalizeVille(v) {
    if (!v) return v;
    return v.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, sep, letter) => sep + letter.toUpperCase());
  }
  function parseAddress(address) {
    if (!address) return { ville: "—", postal: "" };
    const m = String(address).match(/(\d{5})\s*,?\s*([^,]+)$/);
    if (m) return { postal: m[1], ville: capitalizeVille(m[2].trim()) };
    const parts = String(address).split(",");
    return { postal: "", ville: capitalizeVille(parts[parts.length - 1].trim() || address.trim()) };
  }
  async function geocodeAddress(address) {
    if (!address) return null;
    try {
      const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=fr&q=" + encodeURIComponent(address);
      const res = await fetch(url, { headers: { "Accept-Language": "fr" } });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !data[0]) return null;
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    } catch (e) { return null; }
  }
  function distanceKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function piecesFromSelect(val) {
    if (!val) return null;
    const m = String(val).match(/^(\d+)/);
    return m ? parseInt(m[1], 10) : null;
  }
  function dpeLetterFrom(val) {
    if (!val) return null;
    return String(val).trim().charAt(0).toUpperCase();
  }
  function escapeHtml(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  // Valeur insérée dans une chaîne '...' d'un attribut onclick="...".
  function jsArg(v) { return escapeHtml(String(v == null ? "" : v).replace(/[\\']/g, "\\$&").replace(/[\r\n]+/g, " ")); }
  // Pour un paramètre d'URL placé entre apostrophes : encodeURIComponent les laisse passer.
  function urlArg(v) { return encodeURIComponent(v == null ? "" : v).replace(/'/g, "%27"); }
  // Après connexion, on ne renvoie que vers une page de SansAgents.
  function safeRedirect(target, fallback) {
    try {
      const u = new URL(target || "", location.origin + "/");
      if (target && u.origin === location.origin) return u.pathname + u.search + u.hash;
    } catch (e) {}
    return fallback || "/";
  }

  /* ── Fond de carte (partagé par les 4 pages qui en ont une) ───────
     Remplace CARTO, qui exige une clé depuis septembre 2026. Même style
     clair, fourni par Geoapify avec la clé déjà utilisée pour les commerces
     et écoles. Si ce fond ne répond plus (quota, clé), on bascule tout seul
     sur le plan officiel de l'IGN, gratuit et sans clé. */
  function addBaseMap(map) {
    const ign = () => L.tileLayer("https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}", {
      attribution: "&copy; IGN — Géoplateforme", maxZoom: 19, className: "sa-tiles-ign"
    });
    if (!document.getElementById("saTilesCss")) {
      const st = document.createElement("style");
      st.id = "saTilesCss";
      st.textContent = ".sa-tiles-ign{filter:grayscale(.85) brightness(1.06) contrast(.92)}.sa-tiles{filter:saturate(.55) brightness(1.03)}";
      document.head.appendChild(st);
    }
    const key = window.SA_CONFIG && SA_CONFIG.geoapifyKey;
    if (!key) return ign().addTo(map);
    const base = L.tileLayer("https://maps.geoapify.com/v1/tile/klokantech-basic/{z}/{x}/{y}{r}.png?apiKey=" + key, {
      attribution: 'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a> | &copy; OpenMapTiles &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      maxZoom: 19, className: "sa-tiles"
    });
    let errors = 0;
    base.on("tileerror", () => {
      if (++errors !== 3) return;
      map.removeLayer(base);
      ign().addTo(map);
    });
    return base.addTo(map);
  }
  // Fiche annonce : une zone, jamais un point précis.
  function addApproxArea(map, l) {
    return L.circle([l.lat, l.lng], { radius: 900, color: "#E84533", weight: 1.5, fillColor: "#E84533", fillOpacity: 0.07, interactive: false }).addTo(map);
  }
  function _loadScript(src, integrity) {
    return new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src; el.integrity = integrity; el.crossOrigin = "anonymous";
      el.onload = resolve; el.onerror = reject;
      document.head.appendChild(el);
    });
  }
  function _loadCss(href, integrity) {
    const el = document.createElement("link");
    el.rel = "stylesheet"; el.href = href; el.integrity = integrity; el.crossOrigin = "anonymous";
    document.head.appendChild(el);
  }
  let _leafletPromise = null, _clusterPromise = null;
  function loadLeaflet(withClusters) {
    if (!_leafletPromise) {
      _loadCss("https://unpkg.com/leaflet@1.9.4/dist/leaflet.css", "sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H");
      _leafletPromise = _loadScript("https://unpkg.com/leaflet@1.9.4/dist/leaflet.js", "sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH");
    }
    if (!withClusters) return _leafletPromise;
    if (!_clusterPromise) {
      _loadCss("https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css", "sha384-pmjIAcz2bAn0xukfxADbZIb3t8oRT9Sv0rvO+BR5Csr6Dhqq+nZs59P0pPKQJkEV");
      _loadCss("https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css", "sha384-wgw+aLYNQ7dlhK47ZPK7FRACiq7ROZwgFNg0m04avm4CaXS+Z9Y7nMu8yNjBKYC+");
      _clusterPromise = _leafletPromise.then(() => _loadScript("https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js", "sha384-eXVCORTRlv4FUUgS/xmOyr66XBVraen8ATNLMESp92FKXLAMiKkerixTiBvXriZr"));
    }
    return _clusterPromise;
  }
  function titleFor(type, pieces, ville, meuble) {
    let base = TYPE_LABELS[type] || "Bien";
    if ((type === "appartement" || type === "maison") && pieces) base += " " + pieces + " pièces";
    let suffix = meuble === "meuble" ? " meublé" : "";
    return base + suffix + " — " + ville;
  }
  function containsContactInfo(text) {
    const emailRe = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
    const phoneRe = /(?:\+33|0033|0)\s*[1-9](?:[\s.\-]?\d{2}){4}/;
    const digitsOnly = text.replace(/[^\d]/g, "");
    const longDigitRun = /(\d[\s.\-]?){9,}/.test(text) && digitsOnly.length >= 9;
    return emailRe.test(text) || phoneRe.test(text) || longDigitRun;
  }
  function hasEquip(listing, keywords) {
    const list = (listing.equipements || []).map((e) => String(e).toLowerCase());
    if (!list.length) return false;
    return keywords.some((k) => list.some((e) => e.indexOf(String(k).toLowerCase()) !== -1));
  }
  function compressImageFile(file, maxDim, quality) {
    maxDim = maxDim || 1280; quality = quality || 0.72;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("read-failed"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("decode-failed"));
        img.onload = () => {
          let w = img.naturalWidth, h = img.naturalHeight;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round(h * (maxDim / w)); w = maxDim; }
            else { w = Math.round(w * (maxDim / h)); h = maxDim; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          try { resolve(canvas.toDataURL("image/jpeg", quality)); } catch (e) { reject(e); }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ── Annonces ──────────────────────────────────────────────────── */
  // Les annonces de démonstration ne sont plus affichées, ni dans les listes ni
  // par lien direct ; leur auteur les garde dans "Mes annonces". Rien n'est
  // supprimé. Pour les remontrer : MASQUER_DEMOS = false.
  // Aperçu pour l'équipe : /?apercu=1 remontre les exemples sur cet appareil
  // seulement, /?apercu=0 (ou "Quitter") les remasque.
  const MASQUER_DEMOS = !_apercu();
  function _apercu() {
    try {
      const v = new URLSearchParams(window.location.search).get("apercu");
      if (v === "1") localStorage.setItem("sa_apercu", "1");
      if (v === "0") localStorage.removeItem("sa_apercu");
      return localStorage.getItem("sa_apercu") === "1";
    } catch (e) { return false; }
  }
  function _bandeauApercu() {
    if (MASQUER_DEMOS || !document.body || (window === window.top && window.innerWidth <= 768 && document.querySelector("iframe"))) return;
    const d = document.createElement("div");
    d.className = "sa-apercu";
    d.style.cssText = "position:fixed;left:12px;bottom:" + (window.innerWidth <= 768 ? 84 : 14) + "px;z-index:5000;display:flex;align-items:center;gap:12px;background:#16181d;color:#fff;border-radius:10px;padding:9px 10px 9px 15px;font:500 13px/1.35 var(--font,sans-serif);box-shadow:0 6px 24px rgba(0,0,0,.25)";
    d.innerHTML = '<span>Aperçu avec des exemples, visible sur cet appareil seulement</span><button type="button" style="border:none;border-radius:10px;background:#fff;color:#16181d;font:600 13px var(--font,sans-serif);padding:7px 12px;cursor:pointer">Quitter</button>';
    d.querySelector("button").addEventListener("click", function () {
      try { localStorage.removeItem("sa_apercu"); } catch (e) {}
      window.top.location.href = "/";
    });
    document.body.appendChild(d);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", _bandeauApercu); else _bandeauApercu();
  function getAllListings() {
    const toutes = DEMO_LISTINGS.concat(_cache.dbListings);
    return toutes.filter((l) => !isDemoListing(l.id) || (!MASQUER_DEMOS && l.photos && l.photos.length));
  }
  function getListingById(id) {
    return getAllListings().find((l) => l.id === id) || getUserListings().find((l) => l.id === id) || null;
  }
  // Invitation à publier, tant qu'il y a peu d'annonces.
  function inviterAPublier(el) {
    if (!el || getAllListings().length >= 8) return;
    el.insertAdjacentHTML("beforeend", '<div class="sa-invite" style="flex:1 1 280px;min-width:0;box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:8px;background:#f6f7f9;border-radius:16px;padding:26px 28px">' +
      '<strong style="font-size:20px;line-height:1.3;color:#16181d">Soyez parmi les premiers à publier</strong>' +
      '<span style="font-size:15px;line-height:1.5;color:#3a3e46">SansAgents démarre. La publication est gratuite' + (isLaunchFree() ? ", sans aucune commission pendant l'offre de lancement" : "") + '.</span>' +
      '<a href="/deposer" target="_top" style="margin-top:8px;background:#D93B29;color:#fff;text-decoration:none;font-size:15px;font-weight:700;padding:13px 20px;border-radius:10px">Déposer mon annonce</a></div>');
  }
  function isDemoListing(id) {
    if (DEMO_LISTINGS.some((l) => l.id === id)) return true;
    const l = _cache.dbListings.find((x) => x.id === id);
    return !!(l && l.isDemo);
  }
  function getUserListings() { return _cache.dbListings.filter(l => _cache.user && l.owner_id === _cache.user.id); }

  /* ── Mise en avant ("boost") ──────────────────────────────────────
     featuredUntil est fixé uniquement par un admin (cf. trigger SQL
     protect_featured_until) après confirmation manuelle d'un virement. */
  function isFeatured(listingOrId) {
    const l = typeof listingOrId === "string" ? getListingById(listingOrId) : listingOrId;
    return !!(l && l.featuredUntil && l.featuredUntil > Date.now());
  }
  const BOOST_PRICES = { 7: 9, 30: 19 };
  async function requestBoost(listingId, durationDays) {
    if (!_cache.user) throw new Error("auth-required");
    const amount = BOOST_PRICES[durationDays];
    if (!amount) throw new Error("duree-invalide");
    const { data, error } = await _sb.from("boost_requests").insert({
      listing_id: listingId, owner_id: _cache.user.id, duration_days: durationDays, amount_eur: amount
    }).select().single();
    if (error) throw error;
    _cache.boostRequests.unshift(data);
    return data;
  }
  function getBoostRequestForListing(listingId) {
    return _cache.boostRequests.find((r) => r.listing_id === listingId && r.status === "pending") || null;
  }
  async function getAllBoostRequestsAdmin() {
    const { data, error } = await _sb.from("boost_requests").select("*").order("created_at", { ascending: false });
    if (error) { console.error("getAllBoostRequestsAdmin error:", error); return []; }
    const rows = data || [];
    const ownerIds = [...new Set(rows.map((r) => r.owner_id))];
    if (ownerIds.length) {
      const { data: profs } = await _sb.from("profiles_public").select("id,prenom,nom").in("id", ownerIds);
      const pm = {};
      (profs || []).forEach((p) => { pm[p.id] = p; });
      rows.forEach((r) => {
        const p = pm[r.owner_id];
        r.ownerName = p ? ((p.prenom || "") + " " + (p.nom || "")).trim() : "";
      });
    }
    return rows;
  }
  async function incrementListingViews(listingId) {
    try { await _sb.rpc("increment_listing_views", { p_listing_id: listingId }); } catch (e) { /* silencieux : un compteur de vues ne doit jamais bloquer l'affichage */ }
  }
  async function confirmBoostRequest(id, listingId, durationDays) {
    const until = new Date(Date.now() + durationDays * 86400000).toISOString();
    const { error: e1 } = await _sb.from("listings").update({ featured_until: until }).eq("id", listingId);
    if (e1) throw e1;
    const { error: e2 } = await _sb.from("boost_requests").update({ status: "confirmed", confirmed_at: new Date().toISOString() }).eq("id", id);
    if (e2) throw e2;
  }
  async function rejectBoostRequest(id) {
    const { error } = await _sb.from("boost_requests").update({ status: "rejected" }).eq("id", id);
    if (error) throw error;
  }

  async function addListing(data) {
    if (!_cache.user) throw new Error("auth-required");
    // Traitement des photos : convertir base64 → URLs Supabase Storage
    const uploadedPhotos = [];
    for (const photo of (Array.isArray(data.photos) ? data.photos : [])) {
      const raw = photo && (photo.url || photo);
      if (raw && typeof raw === "string" && raw.startsWith("data:")) {
        const url = await _uploadPhoto(raw);
        if (url) uploadedPhotos.push({ url });
      } else if (raw) {
        uploadedPhotos.push(photo);
      }
    }
    const addr = parseAddress(data.adresse);
    const coords = (await geocodeAddress(data.adresse)) || (addr.ville ? await geocodeAddress(addr.ville) : null);
    const row = {
      owner_id:          _cache.user.id,
      type:              data.type,
      transaction:       data.transaction,
      title:             titleFor(data.type, data.pieces, addr.ville, data.meuble),
      ville:             addr.ville,
      postal:            addr.postal,
      adresse:           capitalizeVille(data.adresse) || "",
      lat:               coords ? coords.lat : null,
      lng:               coords ? coords.lng : null,
      price:             data.price,
      charges:           data.charges || 0,
      surface:           data.surface,
      pieces:            data.pieces,
      chambres:          data.chambres != null ? data.chambres : null,
      sdb:               data.sdb != null ? data.sdb : null,
      dpe:               data.dpe || null,
      ges:               data.ges || null,
      facture_energie:   data.factureEnergie != null ? data.factureEnergie : null,
      meuble:            data.meuble || null,
      etage:             data.etage != null ? data.etage : null,
      annee_construction:data.anneeConstruction || null,
      etat_general:      data.etatGeneral || null,
      terrain:           data.terrain != null ? data.terrain : null,
      niveaux_maison:    data.niveauxMaison || null,
      hauteur_plafond:   data.hauteurPlafond != null ? data.hauteurPlafond : null,
      origine_batiment:  data.origineBatiment || null,
      chauffage_mode:    data.chauffageMode || null,
      source_energie:    data.sourceEnergie || null,
      chauffage:         data.chauffage || null,
      eau_chaude:        data.eauChaude || null,
      config_maison:     data.configMaison || null,
      img:               "p" + (Math.abs(hashStr(_cache.user.id)) % 8),
      photos:            uploadedPhotos,
      plans:             Array.isArray(data.plans) ? data.plans : [],
      equipements:       Array.isArray(data.equipements) ? data.equipements : [],
      description:       data.desc || "",
      contact_prenom:    data.contactPrenom || "",
      contact_nom:       data.contactNom || "",
      contact_email:     data.contactEmail || "",
      contact_tel:       data.contactTel || "",
      status:            "active"
    };
    const { data: inserted, error } = await _sb.from("listings").insert(row).select().single();
    if (error) throw error;
    // La base range ces champs dans une table privée et les renvoie vides.
    const normalized = _normListing(Object.assign({}, inserted, {
      adresse: row.adresse, contact_nom: row.contact_nom, contact_email: row.contact_email, contact_tel: row.contact_tel
    }));
    _cache.dbListings.unshift(normalized);
    return normalized;
  }

  async function updateListing(id, patch) {
    const dbPatch = {};
    if (patch.status !== undefined)             dbPatch.status = patch.status;
    if (patch.price !== undefined)              dbPatch.price = patch.price;
    if (patch.desc !== undefined)               dbPatch.description = patch.desc;
    if (patch.contactTel !== undefined)         dbPatch.contact_tel = patch.contactTel;
    if (patch.contactEmail !== undefined)       dbPatch.contact_email = patch.contactEmail;
    if (patch.surface !== undefined)            dbPatch.surface = patch.surface;
    if (patch.pieces !== undefined)             dbPatch.pieces = patch.pieces;
    if (patch.chambres !== undefined)           dbPatch.chambres = patch.chambres;
    if (patch.sdb !== undefined)                dbPatch.sdb = patch.sdb;
    if (patch.sallesEau !== undefined)          dbPatch.salles_eau = patch.sallesEau;
    if (patch.anneeConstruction !== undefined)  dbPatch.annee_construction = patch.anneeConstruction;
    if (patch.etatGeneral !== undefined)        dbPatch.etat_general = patch.etatGeneral;
    if (patch.factureEnergie !== undefined)     dbPatch.facture_energie = patch.factureEnergie;
    if (patch.dpe !== undefined)                dbPatch.dpe = patch.dpe;
    if (patch.ges !== undefined)                dbPatch.ges = patch.ges;
    if (patch.equipements !== undefined)        dbPatch.equipements = patch.equipements;
    if (patch.adresse !== undefined) {
      const addr = parseAddress(patch.adresse);
      const coords = (await geocodeAddress(patch.adresse)) || (addr.ville ? await geocodeAddress(addr.ville) : null);
      dbPatch.adresse = capitalizeVille(patch.adresse) || "";
      dbPatch.ville = addr.ville;
      dbPatch.postal = addr.postal;
      dbPatch.lat = coords ? coords.lat : null;
      dbPatch.lng = coords ? coords.lng : null;
      const current = _cache.dbListings.find(l => l.id === id);
      const curType = patch.type !== undefined ? patch.type : (current && current.type);
      const curPieces = patch.pieces !== undefined ? patch.pieces : (current && current.pieces);
      const curMeuble = patch.meuble !== undefined ? patch.meuble : (current && current.meuble);
      dbPatch.title = titleFor(curType, curPieces, addr.ville, curMeuble);
      patch = Object.assign({}, patch, { ville: addr.ville, postal: addr.postal, lat: _approx(dbPatch.lat), lng: _approx(dbPatch.lng), title: dbPatch.title });
    }
    // Photos : upload les nouvelles (base64) et conserver les URLs existantes
    if (patch.photos !== undefined) {
      const uploadedPhotos = [];
      for (const photo of patch.photos) {
        const raw = photo && (photo.url || photo);
        if (raw && typeof raw === "string" && raw.startsWith("data:")) {
          const url = await _uploadPhoto(raw);
          if (url) uploadedPhotos.push({ url });
        } else if (raw) {
          uploadedPhotos.push(photo);
        }
      }
      dbPatch.photos = uploadedPhotos;
      patch = Object.assign({}, patch, { photos: uploadedPhotos });
    }
    if (Object.keys(dbPatch).length) {
      const { error } = await _sb.from("listings").update(dbPatch).eq("id", id);
      if (error) throw error;
    }
    const idx = _cache.dbListings.findIndex(l => l.id === id);
    if (idx !== -1) Object.assign(_cache.dbListings[idx], patch);
    return true;
  }

  /* ── Favoris ────────────────────────────────────────────────────── */
  function getFavorites() { return _cache.favorites.slice(); }
  function getFavoritesData() { return _cache.favoritesData.slice(); }
  function isFavorite(id) { return _cache.favorites.indexOf(id) !== -1; }

  async function toggleFavorite(id) {
    const idx = _cache.favorites.indexOf(id);
    const nowFav = idx === -1;
    if (nowFav) {
      _cache.favorites.push(id);
      if (_sb && _cache.user) {
        await _sb.from("favorites").insert({ user_id: _cache.user.id, item_id: id });
      }
    } else {
      _cache.favorites.splice(idx, 1);
      if (_sb && _cache.user) {
        await _sb.from("favorites").delete().eq("user_id", _cache.user.id).eq("item_id", id);
      }
    }
    mountFavBadge();
    return nowFav;
  }

  async function toggleFavoriteUI(btn, id) {
    const nowFav = await toggleFavorite(id);
    btn.classList.toggle("active", nowFav);
    const i = btn.querySelector("i");
    i.className = "ti " + (nowFav ? "ti-heart-filled" : "ti-heart");
    if (typeof window.refreshGrid === "function") window.refreshGrid();
    toast(nowFav ? "Ajouté à vos favoris" : "Retiré de vos favoris", nowFav ? "ti-heart-filled" : "ti-heart");
  }

  /* ── Recherches enregistrées (par utilisateur, avec alertes email) ── */
  function getSavedSearches() { return _cache.searches.slice(); }
  async function addSavedSearch(criteria) {
    if (!_cache.user) throw new Error("auth-required");
    const critStr = JSON.stringify(criteria);
    if (_cache.searches.some(s => JSON.stringify(s.criteria) === critStr)) {
      throw new Error("duplicate-search");
    }
    const label = _labelForSearch(criteria);
    const { data, error } = await _sb.from("saved_searches")
      .insert({ user_id: _cache.user.id, label: label, criteria: criteria })
      .select("id,label,criteria,email_alerts,created_at").single();
    if (error) throw error;
    const search = _normSearch(data);
    _cache.searches.unshift(search);
    return search;
  }
  function removeSavedSearch(id) {
    _cache.searches = _cache.searches.filter(s => s.id !== id);
    if (_sb) _sb.from("saved_searches").delete().eq("id", id).then(() => {});
  }
  function toggleSearchAlerts(id, enabled) {
    const search = _cache.searches.find(s => s.id === id);
    if (search) search.emailAlerts = !!enabled;
    if (_sb) _sb.from("saved_searches").update({ email_alerts: !!enabled }).eq("id", id).then(() => {});
  }
  function _labelForSearch(c) {
    const bits = [];
    bits.push(c.transaction === "location" ? "Location" : c.transaction === "vente" ? "Vente" : "Tous biens");
    if (c.types && c.types.length) bits.push(c.types.map(t => TYPE_LABELS[t]).join(", "));
    if (c.ville) bits.push(c.ville);
    if (c.prixMin || c.prixMax) {
      const fmtN = n => Number(n).toLocaleString("fr-FR");
      bits.push(fmtN(c.prixMin || 0) + "–" + (c.prixMax ? fmtN(c.prixMax) : "∞") + " €");
    }
    if (c.equip && c.equip.length) bits.push(c.equip.length + " équipement(s)");
    return bits.join(" · ");
  }

  /* ── Confiance vendeur particulier ──────────────────────────────── */
  async function getSellerTrustInfo(ownerId) {
    if (!ownerId || !_sb) return null;
    try {
      const [{ data: profile }, { data: stats }] = await Promise.all([
        _sb.from("profiles_public").select("created_at,email_verified").eq("id", ownerId).single(),
        _sb.rpc("get_response_stats", { target_user_id: ownerId })
      ]);
      if (!profile) return null;
      const s = Array.isArray(stats) ? stats[0] : stats;
      return {
        memberSince: profile.created_at ? new Date(profile.created_at) : null,
        emailVerified: !!profile.email_verified,
        responseRate: s && s.response_rate != null ? Math.round(s.response_rate) : null,
        avgResponseHours: s && s.avg_response_hours != null ? parseFloat(s.avg_response_hours) : null,
        totalConversations: s ? parseInt(s.total_conversations, 10) || 0 : 0
      };
    } catch (e) { return null; }
  }

  /* ── Compteur public (annonces vendues / louées) ────────────────── */
  async function getPublicStats() {
    if (!_sb) return null;
    try {
      const { data, error } = await _sb.rpc("get_public_stats");
      if (error || !data) return null;
      const s = Array.isArray(data) ? data[0] : data;
      if (!s) return null;
      return {
        sold: parseInt(s.sold_count, 10) || 0,
        rented: parseInt(s.rented_count, 10) || 0
      };
    } catch (e) { return null; }
  }

  /* ── Capture visiteurs (newsletter / rappel) ─────────────────────── */
  async function submitLead(email, source) {
    if (!_sb) return { ok: false, reason: "offline" };
    email = (email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, reason: "invalid" };
    try {
      const { error } = await _sb.from("leads").insert({ email: email, source: source || "" });
      if (error) {
        // contrainte d'unicite sur l'email = deja inscrit, ce n'est pas un echec cote utilisateur
        if (error.code === "23505") return { ok: true, already: true };
        return { ok: false, reason: "error" };
      }
      return { ok: true };
    } catch (e) { return { ok: false, reason: "error" }; }
  }

  // Branche un <form> de capture d'email standard (voir .sa-lead-*/.m-lead-*
  // dans les pages guide-*/estimer-son-bien, desktop et mobile) : cherche
  // .sa-lead-input, .sa-lead-btn et .sa-lead-msg à l'intérieur du formulaire.
  // En cas de succès, la carte entière (icône/titre/sous-titre) bascule
  // dans un état "confirmé" plutôt que d'ajouter une ligne de texte sous
  // le formulaire, qui cassait visuellement la carte.
  function wireLeadForm(formEl, source) {
    if (!formEl) return;
    formEl.addEventListener("submit", function(e) {
      e.preventDefault();
      var input = formEl.querySelector(".sa-lead-input");
      var btn = formEl.querySelector(".sa-lead-btn");
      var msg = formEl.querySelector(".sa-lead-msg");
      btn.disabled = true;
      msg.className = "sa-lead-msg";
      msg.textContent = "";
      submitLead(input.value, source).then(function(res) {
        if (!res.ok) {
          btn.disabled = false;
          msg.className = "sa-lead-msg err";
          msg.textContent = res.reason === "invalid" ? "Adresse email invalide." : "Une erreur est survenue, réessayez.";
          return;
        }
        var card = formEl.closest(".sa-lead-card, .m-lead-card");
        var icon = card && card.querySelector(".sa-lead-icon, .m-lead-icon");
        var title = card && card.querySelector(".sa-lead-title, .m-lead-title");
        var sub = card && card.querySelector(".sa-lead-sub, .m-lead-sub");
        if (icon) { icon.innerHTML = '<i class="ti ti-check"></i>'; icon.style.background = "#1a8c4e"; }
        if (title) title.textContent = res.already ? "Déjà inscrit(e) !" : "Inscription confirmée !";
        if (sub) sub.textContent = res.already ? "Votre adresse était déjà enregistrée — c'est toujours noté." : "Vous recevrez nos prochains conseils par email.";
        formEl.style.display = "none";
      });
    });
  }

  /* ── Messagerie ─────────────────────────────────────────────────── */
  function getConversations() { return _cache.conversations.slice(); }
  function getConversation(id) { return _cache.conversations.find(c => c.id === id) || null; }
  function getConversationByListing(listingId) { return _cache.conversations.find(c => c.listingId === listingId) || null; }
  function hasConversation(listingId) { return !!getConversationByListing(listingId); }
  function isMessageFromOther(m, convo) {
    if (!m || m.from === "system") return false;
    const myId = _cache.user && _cache.user.id;
    if (m.senderId) return m.senderId !== myId;
    const isBuyer = !!(myId && convo && convo.buyer_id === myId);
    return isBuyer ? m.from !== "me" : m.from === "me";
  }
  function getUnreadMessageCount() {
    return _cache.conversations.reduce((n, c) => {
      const unread = (c.messages || []).some(m => isMessageFromOther(m, c) && m.createdAt > (new Date(c.lastReadAt || 0).getTime()));
      return n + (unread ? 1 : 0);
    }, 0);
  }

  // Ecoute en direct les nouveaux messages (Postgres Changes Supabase) pour
  // que la messagerie se mette a jour sans recharger la page. Ignore tout
  // message qui n'appartient pas a une conversation deja connue de cet
  // utilisateur (protection cote client en plus des policies RLS).
  function _subscribeRealtimeMessages() {
    if (!_sb || !_cache.user || _msgChannel) return;
    _msgChannel = _sb.channel("messages-" + _cache.user.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        const row = payload.new;
        const convo = _cache.conversations.find(c => c.id === row.conversation_id);
        if (!convo) return;
        if (convo.messages.some(m => m.id === row.id)) return;
        const msg = _normMsg(row);
        convo.messages.push(msg);
        convo.lastMessageAt = msg.createdAt;
        mountMsgBadge();
        window.dispatchEvent(new CustomEvent("sa:newMessage", { detail: { conversationId: convo.id, message: msg } }));
      })
      .subscribe();
  }

  async function sendMessage(listingId, text) {
    text = String(text || "").trim();
    if (!text) return null;
    if (containsContactInfo(text)) {
      return { blocked: true, reason: "Pour la sécurité de tous, les numéros de téléphone et e-mails ne peuvent pas être envoyés directement dans un message. Utilisez le bouton « Partager mes coordonnées » si vous souhaitez les transmettre." };
    }
    if (!_cache.user) return { blocked: true, reason: "Vous devez être connecté pour envoyer un message." };

    const listing = getListingById(listingId);
    let convo = getConversationByListing(listingId);
    const isFirstContact = !convo;
    const contactName = listing ? ((listing.contactPrenom || "") + " " + (listing.contactNom || "")).trim() || "L'annonceur" : "L'annonceur";

    if (!convo) {
      // Trouver le seller_id (owner du listing en DB, null pour les démos)
      const sellerId = listing && listing.owner_id ? listing.owner_id : null;
      const { data: newConvo, error: ce } = await _sb.from("conversations").insert({
        listing_id:    listingId,
        listing_title: listing ? listing.title : "Annonce",
        contact_name:  contactName,
        buyer_id:      _cache.user.id,
        seller_id:     sellerId,
        last_read_at:  new Date().toISOString()
      }).select("id,listing_id,listing_title,contact_name,contact_shared,buyer_confirmed_sale,buyer_confirmed_at,buyer_id,seller_id,last_message_at,last_read_at,created_at").single();
      if (ce) throw ce;
      convo = _normConvo(newConvo);
      convo.messages = [];
      _cache.conversations.unshift(convo);
    }

    const { data: msg, error: me } = await _sb.from("messages").insert({
      conversation_id: convo.id,
      from_role:       "me",
      sender_id:       _cache.user.id,
      text:            text
    }).select("id,from_role,sender_id,text,created_at").single();
    if (me) {
      if (me.message && me.message.includes("CONTACT_INFO_BLOCKED")) {
        return { blocked: true, reason: "Pour la sécurité de tous, les coordonnées de contact ne peuvent pas être partagées directement dans un message." };
      }
      throw me;
    }

    convo.messages.push(_normMsg(msg));
    _track("message_envoye", { premier_contact: isFirstContact });

    // Mise à jour last_message_at
    await _sb.from("conversations").update({ last_message_at: new Date().toISOString() }).eq("id", convo.id);
    convo.lastMessageAt = Date.now();

    mountMsgBadge();
    return convo;
  }

  async function setContactShared(convoId, shared) {
    const convo = _cache.conversations.find(c => c.id === convoId);
    if (!convo) return null;
    const { error } = await _sb.from("conversations").update({ contact_shared: !!shared }).eq("id", convoId);
    if (error) throw error;
    convo.contactShared = !!shared;
    const myName = _cache.user ? ((_cache.user.prenom || '') + ' ' + (_cache.user.nom || '')).trim() || "L'annonceur" : "L'annonceur";
    const systemText = shared
      ? myName + " a choisi de partager ses coordonnées avec vous."
      : myName + " a retiré le partage de ses coordonnées.";
    await _sb.from("messages").insert({ conversation_id: convoId, from_role: "system", text: systemText });
    convo.messages.push({ from: "system", text: systemText, createdAt: Date.now() });
    return convo;
  }

  async function setBuyerConfirmedSale(convoId, confirmed) {
    const convo = _cache.conversations.find(c => c.id === convoId);
    if (!convo) return null;
    const now = new Date().toISOString();
    const { error } = await _sb.from("conversations").update({ buyer_confirmed_sale: !!confirmed, buyer_confirmed_at: now }).eq("id", convoId);
    if (error) throw error;
    convo.buyerConfirmedSale = !!confirmed;
    convo.buyerConfirmedAt   = now;
    return convo;
  }

  async function markConversationRead(id) {
    const convo = _cache.conversations.find(c => c.id === id);
    if (!convo) return;
    const now = new Date().toISOString();
    await _sb.from("conversations").update({ last_read_at: now }).eq("id", id);
    convo.lastReadAt = now;
    mountMsgBadge();
  }

  async function deleteConversation(id) {
    await _sb.from("conversations").delete().eq("id", id);
    _cache.conversations = _cache.conversations.filter(c => c.id !== id);
    mountMsgBadge();
  }

  /* ── Annuaire professionnels ─────────────────────────────────────── */
  // Les professionnels suspendus (commission impayée, voir
  // enforce-pro-commissions) restent en base mais disparaissent de
  // l'annuaire public — getAllProsAdmin() ci-dessous les garde visibles
  // pour que l'admin puisse les gérer/réactiver.
  // Professionnels de démonstration (avis fictifs) masqués : voir MASQUER_DEMOS.
  const _demoPros = MASQUER_DEMOS ? [] : DEMO_PROS;
  function getAllPros() { return _demoPros.concat(_cache.dbPros.filter((p) => !p.suspended)); }
  function getAllProsAdmin() { return _demoPros.concat(_cache.dbPros); }
  // Invitation aux professionnels, tant que l'annuaire est vide.
  function inviterPros(el) {
    if (!el) return;
    el.innerHTML = '<div class="sa-invite-pro" style="box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;gap:8px;background:#f6f7f9;border-radius:16px;padding:26px 28px;text-align:left">' +
      '<strong style="font-size:20px;line-height:1.3;color:#16181d">Notaire, diagnostiqueur, artisan : rejoignez l\'annuaire</strong>' +
      '<span style="font-size:15px;line-height:1.5;color:#3a3e46">L\'annuaire vient d\'ouvrir et les premiers professionnels sont attendus. L\'inscription est gratuite, et il n\'y a aucune commission sur les contrats de moins de 3 000 €.</span>' +
      '<a href="/inscription-pro" target="_top" style="margin-top:8px;background:#D93B29;color:#fff;text-decoration:none;font-size:15px;font-weight:700;padding:13px 20px;border-radius:10px">Inscrire mon activité</a></div>';
  }
  function getProById(id) { return getAllPros().find(p => p.id === id) || null; }
  function isDemoPro(id) { return DEMO_PROS.some((p) => p.id === id); }
  function getUserPros() { return _cache.dbPros.filter(p => _cache.user && p.owner_id === _cache.user.id); }

  async function addPro(data) {
    if (!_cache.user) throw new Error("auth-required");
    const siret = String(data.siret || "").replace(/\s/g, "");
    if (!/^\d{14}$/.test(siret)) throw new Error("siret-invalid");
    const row = {
      owner_id:    _cache.user.id,
      name:        data.name || "",
      job:         data.job || "",
      cat:         data.cat || "immobilier",
      city:        data.city || "",
      zone:        data.zone || "",
      siret:       siret,
      phone:       data.phone || "",
      email:       data.email || "",
      website:     data.website || "",
      description: data.desc || "",
      long_desc:   data.longDesc || data.desc || "",
      services:    Array.isArray(data.services) ? data.services : [],
      color:       "#E84533",
      icon:        data.icon || "ti-briefcase",
      logo:        data.logo || null,
      verified:    false
    };
    const { data: inserted, error } = await _sb.from("pros").insert(row).select().single();
    if (error) throw error;
    const normalized = _normPro(inserted);
    _cache.dbPros.unshift(normalized);
    return normalized;
  }

  async function setProVerified(id, verified) {
    const { error } = await _sb.from("pros").update({ verified: !!verified }).eq("id", id);
    if (error) throw error;
    const pro = _cache.dbPros.find(p => p.id === id);
    if (pro) pro.verified = !!verified;
  }
  async function setProGoogleRating(id, rating) {
    const val = rating === null || rating === "" ? null : Math.max(0, Math.min(5, parseFloat(rating)));
    const { error } = await _sb.from("pros").update({ google_rating: val }).eq("id", id);
    if (error) throw error;
    const pro = _cache.dbPros.find(p => p.id === id);
    if (pro) pro.googleRating = val;
  }
  function proGoogleMapsUrl(p) {
    if (!p) return "";
    const q = [p.name, p.job, p.city].filter(Boolean).join(" ");
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  }
  function proWebsiteUrl(p) {
    if (!p || !p.website) return "";
    return /^https?:\/\//i.test(p.website) ? p.website : "https://" + p.website;
  }

  /* ── Avis (pro / vendeur / acheteur / général) ──────────────────── */
  async function submitReview(payload) {
    if (!getUser()) throw new Error("CONNEXION_REQUISE");
    const row = {
      type:        payload.type || "general",
      target_id:   payload.target_id || "",
      note:        payload.note,
      role:        payload.role || "",
      titre:       payload.titre || null,
      commentaire: payload.commentaire || "",
      auteur:      payload.auteur || "Anonyme"
    };
    const { error } = await _sb.from("avis").insert(row);
    if (error) throw error;
  }

  // Un seul avis par membre et par annonce ou professionnel (règle tenue par la base).
  const AVIS_DEJA = "Vous avez déjà donné votre avis ici. Un seul avis par membre.";
  async function avisDejaLaisse(cible) {
    if (!getUser()) return false;
    const { data, error } = await _sb.rpc("avis_deja_laisse", { cible: cible });
    return !error && data === true;
  }
  const messageAvis = (err) => /AVIS_DEJA_LAISSE/.test((err && err.message) || "") ? AVIS_DEJA : "L'envoi a échoué. Réessayez dans un instant.";

  async function getReviews(type, targetId) {
    const { data, error } = await _sb.from("avis").select("*")
      .eq("type", type).eq("target_id", targetId).eq("status", "approved")
      .order("created_at", { ascending: false });
    if (error) { console.error("getReviews error:", error); return []; }
    return _clean(data || []);
  }

  async function getReviewsForListing(listingId) {
    const { data, error } = await _sb.from("avis").select("*")
      .eq("target_id", listingId).in("type", ["vendeur", "acheteur"]).eq("status", "approved")
      .order("created_at", { ascending: false });
    if (error) { console.error("getReviewsForListing error:", error); return []; }
    return _clean(data || []);
  }

  // Étoiles cliquables sur place : une note, un mot, c'est envoyé.
  // choix = [{ type, cible, titre, autre }] ; "autre" est le lien qui bascule vers ce choix.
  function noterIci(el, choix) {
    if (!el || !choix.length) return;
    const MOTS = ["", "Mauvais", "Décevant", "Correct", "Bien", "Excellent"];
    if (!document.getElementById("sa-noter-css")) {
      const s = document.createElement("style"); s.id = "sa-noter-css";
      s.textContent = ".sa-noter{background:#f6f7f9;border-radius:16px;padding:18px 20px;margin-top:14px}.sa-noter-q{font-size:15px;font-weight:700;color:#16181d}.sa-noter-e{display:flex;align-items:center;gap:2px;margin:6px 0 0 -6px}.sa-noter-e button{background:none;border:none;padding:6px;cursor:pointer;font-size:34px;line-height:1;color:#b9bdc5}.sa-noter-e button.on{color:#f59e0b}.sa-noter-e button:focus-visible{outline:2px solid #1d4ed8;border-radius:10px}.sa-noter-m{font-size:14px;color:#3a3e46;margin-left:8px;font-weight:600}.sa-noter-f{margin-top:10px;display:flex;flex-direction:column;gap:10px}.sa-noter-f[hidden]{display:none}.sa-noter-f textarea,.sa-noter-f input{width:100%;box-sizing:border-box;border:1px solid #cfd2d8;border-radius:10px;background:#fff;padding:11px 13px;font-family:inherit;font-size:16px;color:#16181d}.sa-noter-f textarea{height:92px;resize:vertical}.sa-noter-f>button{align-self:flex-start;background:#D93B29;color:#fff;border:none;border-radius:10px;padding:12px 20px;font-family:inherit;font-size:15px;font-weight:700;cursor:pointer}.sa-noter-f>button:disabled{opacity:.6}.sa-noter-c{margin-top:10px}.sa-noter-c a{display:inline-block;margin-top:10px;background:#D93B29;color:#fff;border-radius:10px;padding:12px 20px;font-size:15px;font-weight:700;text-decoration:none}.sa-noter-i{font-size:13px;color:#5f646d;line-height:1.5;margin:0}.sa-noter-i.err{color:#b42318;font-weight:600}.sa-noter-a{background:none;border:none;padding:8px 0 0;font-family:inherit;font-size:13px;color:#5f646d;text-decoration:underline;cursor:pointer}";
      document.head.appendChild(s);
    }
    let i = 0, note = 0;
    el.innerHTML = '<div class="sa-noter"><div class="sa-noter-q"></div><div class="sa-noter-e">' + [1, 2, 3, 4, 5].map((n) => '<button type="button" data-n="' + n + '" aria-label="' + n + " étoile" + (n > 1 ? "s" : "") + " sur 5 : " + MOTS[n] + '" aria-pressed="false"><i class="ti ti-star-filled"></i></button>').join("") + '<span class="sa-noter-m" aria-live="polite"></span></div>' +
      '<form class="sa-noter-f" hidden><textarea maxlength="1000" aria-label="Votre avis" placeholder="Racontez en quelques mots (10 caractères minimum)"></textarea><input maxlength="50" aria-label="Votre prénom" placeholder="Votre prénom (facultatif)"><p class="sa-noter-i">Chaque avis est relu avant d\'être publié.</p><button type="submit">Publier mon avis</button></form>' +
      (choix.length > 1 ? '<button type="button" class="sa-noter-a"></button>' : "") + "</div>";
    // Un avis demande un compte. La note choisie est gardée le temps de se connecter.
    const connexion = () => {
      try { localStorage.setItem("sa_avis_brouillon", JSON.stringify({ type: choix[i].type, cible: choix[i].cible, note: note, le: Date.now() })); } catch (e) {}
      if (el.querySelector(".sa-noter-c")) return;
      const p = window.top.location, c = document.createElement("div"); c.className = "sa-noter-c";
      c.innerHTML = '<p class="sa-noter-i">Connectez-vous pour publier votre avis. C\'est gratuit et votre note est gardée.</p><a target="_top" href="/connexion?redirect=' + encodeURIComponent(p.pathname + p.search) + '">Se connecter ou créer un compte</a>';
      f.before(c);
    };
    const $ = (q) => el.querySelector(q), bs = [...el.querySelectorAll(".sa-noter-e button")], f = $("form"), info = $(".sa-noter-i");
    const voir = (n) => { bs.forEach((b) => { b.classList.toggle("on", +b.dataset.n <= n); b.setAttribute("aria-pressed", +b.dataset.n === note); }); $(".sa-noter-m").textContent = MOTS[n]; };
    const ouvrir = () => {
      f.hidden = false;
      avisDejaLaisse(choix[i].cible).then((oui) => { if (oui) el.innerHTML = '<div class="sa-noter"><div class="sa-noter-q">Merci, votre avis est bien enregistré</div><p class="sa-noter-i" style="margin-top:6px">' + AVIS_DEJA + "</p></div>"; });
    };
    const titres = () => { $(".sa-noter-q").textContent = choix[i].titre; if (choix.length > 1) $(".sa-noter-a").textContent = choix[1 - i].autre; };
    const dire = (t, err) => { info.textContent = t; info.classList.toggle("err", !!err); };
    bs.forEach((b) => {
      b.addEventListener("mouseenter", () => voir(+b.dataset.n));
      b.addEventListener("mouseleave", () => voir(note));
      b.addEventListener("click", () => { note = +b.dataset.n; voir(note); if (getUser()) ouvrir(); else connexion(); });
    });
    if (choix.length > 1) $(".sa-noter-a").addEventListener("click", () => { i = 1 - i; titres(); if (note && !getUser()) connexion(); });
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const mot = $("textarea").value.trim(), ok = f.querySelector("button");
      if (mot.length < 10) { dire("Écrivez au moins 10 caractères.", true); $("textarea").focus(); return; }
      ok.disabled = true; dire("Envoi…");
      submitReview({ type: choix[i].type, target_id: choix[i].cible, note: note, commentaire: mot, auteur: f.querySelector("input").value.trim() || "Anonyme" })
        .then(() => { el.innerHTML = '<div class="sa-noter"><div class="sa-noter-q">Merci pour votre avis !</div><p class="sa-noter-i" style="margin-top:6px">Il sera relu, puis publié.</p></div>'; })
        .catch((err) => { console.error("noterIci:", err); ok.disabled = false; dire(messageAvis(err), true); });
    });
    try {
      const b = JSON.parse(localStorage.getItem("sa_avis_brouillon") || "null"), k = b ? choix.findIndex((c) => c.type === b.type && c.cible === b.cible) : -1;
      if (k >= 0 && getUser()) {
        localStorage.removeItem("sa_avis_brouillon");
        if (Date.now() - b.le < 864e5 && b.note >= 1 && b.note <= 5) { i = k; note = b.note; voir(note); ouvrir(); setTimeout(() => el.scrollIntoView({ block: "center" }), 800); }
      }
    } catch (e) {}
    titres();
  }
  function noterAnnonce(el, id) {
    noterIci(el, [
      { type: "vendeur", cible: id, titre: "Vous avez visité ce bien ? Notez le vendeur", autre: "Vous avez visité ce bien ? Notez plutôt le vendeur" },
      { type: "acheteur", cible: id, titre: "Vous êtes le vendeur ? Notez l'acheteur", autre: "Vous êtes le vendeur ? Notez plutôt l'acheteur" }
    ]);
  }
  // Mention exigée dans l'annonce : article R. 125-25 du code de l'environnement.
  const MENTION_RISQUES = 'Les informations sur les risques auxquels ce bien est exposé sont disponibles sur le site Géorisques : <a href="https://www.georisques.gouv.fr" target="_blank" rel="noopener" style="color:inherit">www.georisques.gouv.fr</a>.';
  function risquesIndisponibles(el, relancer) {
    el.innerHTML = '<p style="font-size:15px;line-height:1.55;color:#3a3e46;margin:0 0 10px">Le service public Géorisques ne répond pas en ce moment. Ce n\'est pas lié à cette annonce.</p><button type="button" style="background:#fff;color:#16181d;border:1px solid #cfd2d8;border-radius:10px;padding:10px 16px;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer">Réessayer</button>';
    el.querySelector("button").addEventListener("click", relancer);
  }

  function timeAgo(input) {
    if (!input) return "";
    var ts = typeof input === "number" ? input : new Date(input).getTime();
    if (!ts || ts < 1e12) return ""; // annonces de démonstration : date fictive
    var day = 86400000;
    var d = Math.floor((Date.now() - ts) / day);
    if (d <= 0) return "Aujourd'hui";
    if (d === 1) return "Hier";
    if (d < 7) return "Il y a " + d + " jours";
    if (d < 30) { var w = Math.floor(d / 7); return "Il y a " + w + " semaine" + (w > 1 ? "s" : ""); }
    if (d < 365) { var m = Math.floor(d / 30); return "Il y a " + m + " mois"; }
    var y = Math.floor(d / 365); return "Il y a " + y + " an" + (y > 1 ? "s" : "");
  }

  /* ── Signalements (agences déguisées, profils suspects) ─────────── */
  async function submitReport(payload) {
    const row = {
      type:    payload.type || "annonce",
      target:  payload.target || "",
      raison:  payload.raison || "",
      email:   payload.email || null
    };
    const { error } = await _sb.from("signalements").insert(row);
    if (error) throw error;
  }

  /* ── Contacts professionnels (suivi des demandes de devis) ────────
     Remplace le mailto: direct sur la fiche pro par un envoi trace, pour
     pouvoir facturer une commission sur les devis signes sans dependre
     de la parole du partenaire. */
  async function submitProContact(payload) {
    const row = {
      pro_id:       String(payload.proId || ""),
      sender_name:  (payload.senderName || "").slice(0, 200),
      sender_email: (payload.senderEmail || "").slice(0, 200),
      message:      (payload.message || "").slice(0, 3000)
    };
    if (!row.pro_id || !row.sender_email || !row.message) throw new Error("champs-manquants");
    const { error } = await _sb.from("pro_contacts").insert(row);
    if (error) throw error;
  }
  async function getProContactCountsAdmin() {
    const { data, error } = await _sb.from("pro_contacts").select("pro_id");
    if (error) { console.error("getProContactCountsAdmin error:", error); return {}; }
    const counts = {};
    (data || []).forEach((r) => { counts[r.pro_id] = (counts[r.pro_id] || 0) + 1; });
    return counts;
  }

  /* ── Contrats signés avec un professionnel ─────────────────────────
     Le professionnel paie 3% du contrat signé, rien en dessous de 3 000 €,
     1 500 € au maximum. La moitié revient au particulier qui déclare son
     contrat : c'est ce qui permet de savoir qu'un contrat a été signé. Elle
     n'est versée qu'une fois la commission reçue du professionnel. Mêmes
     règles dans guard_commission_claims côté base. */
  const COMMISSION_PRO_RATE     = 0.03;
  const COMMISSION_PRO_MAX      = 1500;
  const COMMISSION_MIN_CONTRACT = 3000;
  const COMMISSION_CLIENT_SHARE = 0.5;
  // Délai laissé au professionnel pour régler sa commission après
  // vérification du signalement (voir enforce-pro-commissions).
  const COMMISSION_PRO_PAYMENT_GRACE_DAYS = 15;

  function computeProCommission(contractAmount) {
    const amount = Number(contractAmount) || 0;
    if (amount < COMMISSION_MIN_CONTRACT) return 0;
    return Math.min(COMMISSION_PRO_MAX, Math.round(amount * COMMISSION_PRO_RATE * 100) / 100);
  }

  function computeCommissionReward(contractAmount) {
    return Math.round(computeProCommission(contractAmount) * COMMISSION_CLIENT_SHARE * 100) / 100;
  }

  // Validation IBAN par la cle MOD-97 standard (norme ISO 7064) — repere une
  // faute de frappe (chiffre manquant, inverse...) avant meme d'enregistrer
  // la reclamation, plutot que de decouvrir l'erreur au moment du virement.
  // Le calcul se fait par blocs pour rester dans les entiers surs de JS,
  // un IBAN complet convertit en chiffres depassant largement 2^53.
  function isValidIban(iban) {
    if (!iban) return false;
    const s = String(iban).replace(/\s+/g, "").toUpperCase();
    if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(s)) return false;
    const rearranged = s.slice(4) + s.slice(0, 4);
    const numeric = rearranged.replace(/[A-Z]/g, (c) => (c.charCodeAt(0) - 55).toString());
    let remainder = numeric;
    while (remainder.length > 9) {
      const block = remainder.slice(0, 9);
      remainder = (parseInt(block, 10) % 97).toString() + remainder.slice(block.length);
    }
    return parseInt(remainder, 10) % 97 === 1;
  }

  // Notaires et diagnostiqueurs ne peuvent pas rémunérer un intermédiaire
  // (art. L271-6 et R271-3 du CCH pour les diagnostics) : jamais de commission.
  // Même règle dans guard_commission_claims côté base.
  function isCommissionExempt(job) { return /nota(ire|rial)|diagnosti/i.test(job || ""); }

  async function submitCommissionClaim(payload) {
    if (!_cache.user) throw new Error("auth-required");
    const pro = getProById(String(payload.proId || ""));
    if (pro && isCommissionExempt(pro.job)) throw new Error("pro-exempte");
    const amount = Number(payload.contractAmount);
    if (!amount || amount < COMMISSION_MIN_CONTRACT) throw new Error("montant-invalide");
    if (!payload.invoiceFile) throw new Error("fichiers-manquants");
    if (!payload.ibanHolder || !isValidIban(payload.iban)) throw new Error("iban-invalide");

    const invoicePath = await _uploadClaimFile(payload.invoiceFile, "facture");

    const row = {
      pro_id: String(payload.proId || ""),
      claimant_id: _cache.user.id,
      contract_amount: amount,
      reward_amount: computeCommissionReward(amount),
      pro_commission_amount: computeProCommission(amount),
      invoice_path: invoicePath,
      iban: payload.iban.replace(/\s+/g, "").toUpperCase(),
      iban_holder_name: payload.ibanHolder.trim()
    };
    const { error } = await _sb.from("commission_claims").insert(row);
    if (error) throw error;
  }
  async function getAllCommissionClaimsAdmin() {
    const { data, error } = await _sb.from("commission_claims").select("*").order("created_at", { ascending: false });
    if (error) { console.error("getAllCommissionClaimsAdmin error:", error); return []; }
    const rows = _clean(data || []).map((r) => Object.assign(r, {
      pro_id: _cleanId(r.pro_id), invoice_path: _cleanId(r.invoice_path), payment_proof_path: _cleanId(r.payment_proof_path)
    }));
    const claimantIds = [...new Set(rows.map((r) => r.claimant_id))];
    if (claimantIds.length) {
      const { data: profs } = await _sb.from("profiles_public").select("id,prenom,nom").in("id", claimantIds);
      const pm = {};
      (profs || []).forEach((p) => { pm[p.id] = p; });
      rows.forEach((r) => {
        const p = pm[r.claimant_id];
        r.claimantName = p ? ((p.prenom || "") + " " + (p.nom || "")).trim() : "";
      });
    }
    return rows;
  }
  async function getCommissionClaimFileUrl(path) {
    const { data, error } = await _sb.storage.from("commission-proofs").createSignedUrl(path, 300);
    if (error) { console.error("getCommissionClaimFileUrl error:", error); return null; }
    return data.signedUrl;
  }
  async function updateCommissionClaimStatus(id, status) {
    const patch = { status: status, reviewed_at: new Date().toISOString() };
    // Dès que le dossier du client est validé, le compte à rebours de
    // paiement du professionnel démarre (voir enforce-pro-commissions).
    if (status === "approved") {
      const due = new Date();
      due.setDate(due.getDate() + COMMISSION_PRO_PAYMENT_GRACE_DAYS);
      patch.pro_payment_due_at = due.toISOString();
    }
    const { error } = await _sb.from("commission_claims").update(patch).eq("id", id);
    if (error) throw error;
  }
  async function confirmProCommissionReceived(id) {
    const { error } = await _sb.from("commission_claims").update({ pro_commission_received: true, pro_commission_received_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
  }
  // Dette de commission par professionnel : somme des réclamations
  // approuvées mais pas encore réglées par le pro, pour l'affichage admin
  // et pour décider s'il faut relancer / suspendre (voir aussi la fonction
  // planifiée enforce-pro-commissions qui fait le même calcul côté serveur).
  async function getProCommissionDebtsAdmin() {
    const { data, error } = await _sb
      .from("commission_claims")
      .select("pro_id,pro_commission_amount,pro_payment_due_at")
      .eq("status", "approved")
      .eq("pro_commission_received", false);
    if (error) { console.error("getProCommissionDebtsAdmin error:", error); return []; }
    const byPro = {};
    (data || []).forEach((r) => {
      r.pro_id = _cleanId(r.pro_id);
      if (!byPro[r.pro_id]) byPro[r.pro_id] = { proId: r.pro_id, owed: 0, claimsCount: 0, earliestDueAt: null };
      const d = byPro[r.pro_id];
      d.owed += Number(r.pro_commission_amount) || 0;
      d.claimsCount += 1;
      if (r.pro_payment_due_at && (!d.earliestDueAt || r.pro_payment_due_at < d.earliestDueAt)) {
        d.earliestDueAt = r.pro_payment_due_at;
      }
    });
    const debts = Object.values(byPro);
    debts.forEach((d) => {
      d.owed = Math.round(d.owed * 100) / 100;
      d.daysOverdue = d.earliestDueAt ? Math.floor((Date.now() - new Date(d.earliestDueAt).getTime()) / 86400000) : null;
    });
    const pros = getAllProsAdmin();
    debts.forEach((d) => {
      const p = pros.find((x) => x.id === d.proId);
      d.proName = p ? p.name : "Professionnel inconnu";
      d.suspended = p ? !!p.suspended : false;
    });
    debts.sort((a, b) => (b.daysOverdue || 0) - (a.daysOverdue || 0));
    return debts;
  }
  async function suspendProAdmin(id, reason) {
    const { error } = await _sb.from("pros").update({ suspended: true, suspended_at: new Date().toISOString(), suspended_reason: reason || "Commission impayée" }).eq("id", id);
    if (error) throw error;
  }
  async function reactivateProAdmin(id) {
    const { error } = await _sb.from("pros").update({ suspended: false, suspended_at: null, suspended_reason: null, commission_reminder_count: 0, commission_reminder_last_sent_at: null }).eq("id", id);
    if (error) throw error;
  }

  /* ── Modération (réservé aux comptes profiles.role = 'admin') ────── */
  async function getAllAvisAdmin() {
    const { data, error } = await _sb.from("avis").select("*").order("created_at", { ascending: false });
    if (error) { console.error("getAllAvisAdmin error:", error); return []; }
    // Compte qui a écrit l'avis : lisible par les administrateurs seulement.
    const { data: qui } = await _sb.from("avis_auteurs").select("avis_id,email");
    const par = {}; (qui || []).forEach((q) => { par[q.avis_id] = q.email; });
    return _clean((data || []).map((r) => ({ ...r, compte: par[r.id] || "" })));
  }

  async function updateAvisStatus(id, status) {
    const { error } = await _sb.from("avis").update({ status: status }).eq("id", id);
    if (error) throw error;
  }

  async function getAllSignalementsAdmin() {
    const { data, error } = await _sb.from("signalements").select("*").order("created_at", { ascending: false });
    if (error) { console.error("getAllSignalementsAdmin error:", error); return []; }
    return _clean(data || []);
  }

  async function updateSignalementStatus(id, status) {
    const { error } = await _sb.from("signalements").update({ status: status }).eq("id", id);
    if (error) throw error;
  }

  /* ── Authentification ───────────────────────────────────────────── */
  function getUser() { return _cache.user; }
  function isAdmin() { return !!(_cache.user && _cache.user.role === "admin"); }

  async function login(email, password) {
    const { data, error } = await _sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const { data: profile } = await _sb.from("profiles").select("*").eq("id", data.user.id).single();
    _cache.user = profile;
    if (profile) await _loadUserData(profile.id);
    mountNavAuth();
    return _cache.user;
  }

  async function signup(data) {
    // Appel REST direct (pas de client Supabase → jamais de blocage)
    const res = await fetch(SA_CONFIG.url + "/auth/v1/signup", {
      method: "POST",
      headers: { "apikey": SA_CONFIG.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: data.email,
        password: data.password,
        data: { prenom: data.prenom || "", nom: data.nom || "" }
      })
    });
    const j = await res.json().catch(function() { return {}; });
    if (!res.ok) {
      let msg = j.msg || j.error_description || j.message || "Erreur lors de la création du compte.";
      if (/already/i.test(msg)) msg = "Un compte existe déjà avec cet email.";
      else if (/rate limit|too many/i.test(msg)) msg = "Trop de demandes — patientez quelques minutes puis réessayez.";
      else if (/invalid.*email|email.*invalid/i.test(msg)) msg = "Adresse email invalide.";
      else if (/password/i.test(msg)) msg = "Le mot de passe doit contenir au moins 8 caractères.";
      else msg = msg.charAt(0).toUpperCase() + msg.slice(1);
      throw new Error(msg);
    }
    _track("compte_cree");
    // Pas de session renvoyée → confirmation email requise
    if (!j.access_token) {
      const err = new Error("Compte créé ! Vérifiez votre boîte email pour confirmer votre adresse.");
      err.code = "email-confirmation-required";
      throw err;
    }
    // Session immédiate (confirmation désactivée) → connexion classique
    await init().catch(function() {});
    return await login(data.email, data.password);
  }

  async function forgotPassword(email) {
    // Appel REST direct (pas de client Supabase → jamais de blocage)
    const res = await fetch(SA_CONFIG.url + "/auth/v1/recover?redirect_to=" + encodeURIComponent("https://sansagents.fr/reset-password"), {
      method: "POST",
      headers: { "apikey": SA_CONFIG.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email })
    });
    if (!res.ok) {
      let msg = "Erreur lors de l'envoi de l'email.";
      try {
        const j = await res.json();
        msg = j.msg || j.error_description || j.message || msg;
        if (/rate limit|security purposes/i.test(msg)) msg = "Trop de demandes — patientez une minute puis réessayez.";
      } catch(e) {}
      throw new Error(msg);
    }
  }

  async function updatePassword(newPassword) {
    const { error } = await _sb.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }

  async function getRecoverySession() {
    const { data: { session } } = await _sb.auth.getSession();
    return session;
  }

  async function logout() {
    await _sb.auth.signOut();
    _cache.user          = null;
    _cache.favorites     = [];
    _cache.favoritesData = [];
    _cache.conversations = [];
    _cache.searches      = [];
    mountNavAuth();
  }

  async function updateUser(patch) {
    if (!_cache.user) return null;
    const dbPatch = {};
    if (patch.prenom !== undefined) dbPatch.prenom = patch.prenom;
    if (patch.nom    !== undefined) dbPatch.nom    = patch.nom;
    if (patch.email  !== undefined) dbPatch.email  = patch.email;
    if (patch.phone  !== undefined) dbPatch.phone  = patch.phone;
    if (patch.photo  !== undefined && patch.photo && patch.photo.startsWith("data:")) {
      const url = await _uploadPhoto(patch.photo);
      if (url) dbPatch.photo = url;
    } else if (patch.photo !== undefined) {
      dbPatch.photo = patch.photo;
    }
    const { error } = await _sb.from("profiles").update(dbPatch).eq("id", _cache.user.id);
    if (error) throw error;
    Object.assign(_cache.user, dbPatch);
    mountNavAuth();
    return _cache.user;
  }

  /* ── Coordonnées (endpoint sécurisé) ─────────────────────────────── */
  async function getListingContact(listingId) {
    if (!_sb || !_cache.user) return null;
    const { data } = await _sb.rpc("get_listing_contact", { p_listing_id: listingId });
    return data && data[0] ? _clean(data[0]) : null;
  }

  /* ── Toast ──────────────────────────────────────────────────────── */
  function ensureToastRoot() {
    let root = document.getElementById("saToastRoot");
    if (root) return root;
    root = document.createElement("div");
    root.id = "saToastRoot";
    root.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none;width:calc(100% - 32px);max-width:380px";
    document.body.appendChild(root);
    return root;
  }
  function toast(msg, icon) {
    const root = ensureToastRoot();
    const el = document.createElement("div");
    el.style.cssText = "background:#111;color:white;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:1.45;padding:12px 16px;border-radius:16px;box-shadow:0 6px 24px rgba(0,0,0,0.25);display:flex;align-items:flex-start;gap:9px;opacity:0;transition:opacity .2s, transform .2s;transform:translateY(8px);max-width:100%;box-sizing:border-box";
    el.innerHTML = (icon ? '<i class="ti ' + icon + '" style="color:#ff7a68;font-size:14px;flex-shrink:0;margin-top:1px"></i>' : "") + "<span>" + escapeHtml(msg) + "</span>";
    root.appendChild(el);
    requestAnimationFrame(() => { el.style.opacity = "1"; el.style.transform = "translateY(0)"; });
    setTimeout(() => { el.style.opacity = "0"; el.style.transform = "translateY(8px)"; setTimeout(() => el.remove(), 250); }, 2400);
  }

  /* ── Carte d'annonce ────────────────────────────────────────────── */
  const IMG_GRADIENTS = {
    lyon:"linear-gradient(135deg,#4f6d9e,#7890b8)",bordeaux:"linear-gradient(135deg,#8b5a5a,#b87070)",
    paris:"linear-gradient(135deg,#4a7c6b,#6aaa90)",lille:"linear-gradient(135deg,#6b6b8b,#9090b0)",
    p0:"linear-gradient(135deg,#4f6d9e,#7890b8)",p1:"linear-gradient(135deg,#8b5a5a,#b87070)",
    p2:"linear-gradient(135deg,#4a7c6b,#6aaa90)",p3:"linear-gradient(135deg,#6b6b8b,#9090b0)",
    p4:"linear-gradient(135deg,#9e7d4f,#c4a878)",p5:"linear-gradient(135deg,#5a8b7a,#7fb8a3)",
    p6:"linear-gradient(135deg,#7a5a8b,#a378b8)",p7:"linear-gradient(135deg,#8b7a4f,#c4ab78)"
  };
  function cardHTML(listing) {
    const fav = isFavorite(listing.id);
    const photos = Array.isArray(listing.photos) ? listing.photos : [];
    const mainPhoto = photos[0] ? (photos[0].url || photos[0]) : null;
    const grad = IMG_GRADIENTS[listing.img] || IMG_GRADIENTS.p0;
    const icon = TYPE_ICONS[listing.type] || "ti-home";
    const badgeClass = listing.transaction === "vente" ? "vente" : "location";
    const badgeLabel = listing.transaction === "vente" ? "Vente" : "Location";
    return (
      '<div class="sa-listing-card" onclick="SA.openListing(\'' + listing.id + '\')">' +
        '<div class="sa-listing-img" style="' + (mainPhoto ? "background-image:url('" + mainPhoto + "');background-size:cover;background-position:center" : "background:" + grad) + '">' +
          '<span class="sa-listing-badge ' + badgeClass + '">' + badgeLabel + "</span>" +
          '<button class="sa-listing-fav' + (fav ? " active" : "") + '" onclick="event.stopPropagation();SA.toggleFavoriteUI(this,\'' + listing.id + "')\"><i class=\"ti ti-heart" + (fav ? "-filled" : "") + '"></i></button>' +
          (mainPhoto ? "" : '<i class="ti ' + icon + '"></i>') +
        "</div>" +
        '<div class="sa-listing-body">' +
          '<div class="sa-listing-price">' + fmtPriceTransaction(listing) + "</div>" +
          '<div class="sa-listing-title">' + escapeHtml(listing.title) + "</div>" +
          '<div class="sa-listing-meta"><span><i class="ti ti-ruler-2"></i> ' + listing.surface + ' m²</span><span><i class="ti ti-door"></i> ' + (listing.pieces || "—") + " pièce" + (listing.pieces > 1 ? "s" : "") + "</span></div>" +
        "</div>" +
      "</div>"
    );
  }

  /* ── Modale / Navigation ────────────────────────────────────────── */
  // Retire les accents avant de remplacer les caracteres non alphanumeriques :
  // sans ca, "Maître" devenait "ma-tre" (le î isole transforme en tiret) au
  // lieu de "maitre" dans les URLs /annonce/... et /pro/....
  function _slugPart(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/gi, "-").toLowerCase();
  }
  function listingSlug(l) {
    if (!l) return "";
    var parts = [];
    if (l.transaction) parts.push(l.transaction === "vente" ? "vente" : "location");
    if (l.type) parts.push(_slugPart(l.type.replace(/\s*\/.*/, "")));
    if (l.ville) parts.push(_slugPart(l.ville));
    if (l.postal) parts.push(l.postal);
    parts.push(l.id.substring(0, 8));
    return parts.join("-");
  }
  function proSlug(p) {
    if (!p) return "";
    var parts = [];
    if (p.name) parts.push(_slugPart(p.name));
    if (p.job) parts.push(_slugPart(p.job));
    if (p.city) parts.push(_slugPart(p.city));
    parts.push(p.id.length > 8 ? p.id.substring(0, 8) : p.id);
    return parts.join("-");
  }
  function openListing(id, slug) {
    window.top.location.href = slug ? "/annonce/" + slug : "/annonce?id=" + encodeURIComponent(id);
  }
  function closeListing() {
    const root = document.getElementById("saListingModalRoot");
    if (root) root.innerHTML = "";
  }
  async function toggleFavoriteModal(btn, id) {
    const nowFav = await toggleFavorite(id);
    btn.classList.toggle("active", nowFav);
    btn.querySelector("i").className = "ti " + (nowFav ? "ti-heart-filled" : "ti-heart");
    if (typeof window.refreshGrid === "function") window.refreshGrid();
    toast(nowFav ? "Ajouté à vos favoris" : "Retiré de vos favoris", nowFav ? "ti-heart-filled" : "ti-heart");
  }
  function revealContact(btn) {
    const info = document.getElementById("saContactInfo");
    if (info) info.classList.add("show");
    if (btn) btn.style.display = "none";
  }
  function mockContact() {
    toast("Cette annonce de démonstration n'a pas de propriétaire réel.", "ti-info-circle");
  }

  /* ── Badges / navigation ────────────────────────────────────────── */
  function mountFavBadge() {
    document.querySelectorAll("[data-nav-fav-badge]").forEach(b => {
      const n = _cache.favorites.length;
      b.textContent = n > 9 ? "9+" : String(n);
      b.style.display = n > 0 ? "flex" : "none";
    });
    mountMobileMenuBadges();
  }
  function mountMsgBadge() {
    document.querySelectorAll("[data-nav-msg-badge]").forEach(b => {
      const n = getUnreadMessageCount();
      b.textContent = n > 9 ? "9+" : String(n);
      b.style.display = n > 0 ? "flex" : "none";
    });
    mountMobileMenuBadges();
  }
  function mountSearchBadge() {
    document.querySelectorAll("[data-nav-search-badge]").forEach(b => {
      const n = getSavedSearches().length;
      b.textContent = n > 9 ? "9+" : String(n);
      b.style.display = n > 0 ? "flex" : "none";
    });
    mountMobileMenuBadges();
  }
  function mountMobileMenuBadges() {
    let docsN = getDocs().length + getDocs("acheteur").length;
    const counts = {
      "/recherches": getSavedSearches().length,
      "/favoris": _cache.favorites.length,
      "/mes-annonces": getUserListings().length,
      "/messages": getUnreadMessageCount(),
      "/documents": docsN,
    };
    document.querySelectorAll(".m-menu-item").forEach(btn => {
      const oc = btn.getAttribute("onclick") || "";
      const path = Object.keys(counts).find(p => oc.indexOf("'" + p + "'") !== -1 || oc.indexOf('"' + p + '"') !== -1);
      const existing = btn.querySelector(".m-menu-badge");
      if (existing) existing.remove();
      const n = path ? counts[path] : 0;
      if (n > 0) {
        const span = document.createElement("span");
        span.className = "m-menu-badge";
        span.textContent = n > 9 ? "9+" : String(n);
        btn.appendChild(span);
      }
    });
  }
  function mountNavAuth() {
    const user = _cache.user;
    document.querySelectorAll("[data-nav-account]").forEach(wrap => {
      if (wrap.dataset.saDefault === undefined) wrap.dataset.saDefault = wrap.innerHTML;
      wrap.innerHTML = wrap.dataset.saDefault;
      const btn      = wrap.querySelector(".sa-nav-icon-btn");
      if (!btn) return;
      const icon     = btn.querySelector("i");
      const label    = btn.querySelector(".sa-nav-icon-label");
      const dropdown = wrap.querySelector(".sa-account-dropdown");
      if (user) {
        if (user.photo) {
          icon.outerHTML = '<span class="sa-nav-avatar" style="background-image:url(\'' + user.photo + '\');background-size:cover;background-position:center"></span>';
        } else {
          icon.outerHTML = '<span class="sa-nav-avatar">' + escapeHtml((user.prenom || "?").charAt(0).toUpperCase()) + "</span>";
        }
        label.textContent = user.prenom || "Mon compte";
        btn.onclick = function(e) { e.stopPropagation(); dropdown.classList.toggle("show"); };
        dropdown.innerHTML =
          '<div class="sa-account-dropdown-email"><i class="ti ti-user-circle"></i> ' + escapeHtml(user.email || "") + "</div>" +
          '<button class="sa-account-dropdown-logout" style="color:#3a3e46" onclick="window.top.location.href=\'profil\'"><i class="ti ti-user-circle"></i> Mon profil</button>' +
          '<button class="sa-account-dropdown-logout" style="color:#3a3e46" onclick="window.top.location.href=\'mes-annonces\'"><i class="ti ti-home"></i> Mes annonces' + (getUserListings().length > 0 ? ' <span style="margin-left:6px;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:#E84533;color:white;font-size:10px;font-weight:700;min-width:16px;max-width:16px;min-height:16px;max-height:16px;border-radius:10px;box-sizing:border-box;padding:1px 0 2px">' + getUserListings().length + '</span>' : '') + '</button>' +
          '<button class="sa-account-dropdown-logout" style="color:#3a3e46" onclick="window.top.location.href=\'documents\'"><i class="ti ti-files"></i> Mes documents' + (function(){ var n = getDocs().length + getDocs("acheteur").length; return n > 0 ? ' <span style="margin-left:6px;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:#E84533;color:white;font-size:10px;font-weight:700;min-width:16px;max-width:16px;min-height:16px;max-height:16px;border-radius:10px;box-sizing:border-box;padding:1px 0 2px">' + n + '</span>' : ''; })() + '</button>' +
          '<button class="sa-account-dropdown-logout" onclick="SA.logout()"><i class="ti ti-logout"></i> Se déconnecter</button>';
      } else {
        btn.onclick = function() {
          window.top.location.href = "/connexion?redirect=" + encodeURIComponent(window.location.pathname.split("/").pop() || "./");
        };
      }
    });
    mountFavBadge();
    mountMsgBadge();
    mountSearchBadge();
  }
  document.addEventListener("click", function(e) {
    document.querySelectorAll(".sa-account-dropdown.show").forEach(d => {
      if (!d.parentElement.contains(e.target)) d.classList.remove("show");
    });
  });

  /* ── Pied de page commun (ordinateur et pages sans version téléphone) ── */
  function mountFooter() {
    if (window !== window.top || /^\/m\//.test(location.pathname)) return;
    if (!document.querySelector('link[href*="sa-page.css"]') || document.querySelector("footer.sf")) return;
    if (document.querySelector('iframe[src^="/m/"]')) return;
    var page = location.pathname.replace(/^\//, "").replace(/\.html$/, "");
    if (/^(admin|deposer|deposer-gate|connexion|reset-password|messages)$/.test(page)) return;
    var cols = [
      ["Acheter ou louer", [["Annonces à vendre", "annonces?transaction=vente"], ["Annonces à louer", "annonces?transaction=location"], ["Guide acheteur", "guide-acheteur"], ["Documents acheteur", "acheteur"]]],
      ["Propriétaires", [["Déposer une annonce", "deposer"], ["Guide vendeur", "guide-vendeur"], ["Guide bailleur", "guide-loueur"], ["Estimer son bien", "estimer-son-bien"], ["DPE 2027", "dpe-2027"], ["Documents obligatoires", "aide-documents"]]],
      ["Professionnels", [["Trouver un pro", "professionnels"], ["Inscrire mon activité", "inscription-pro"]]],
      ["Mon compte", [["Mes annonces", "mes-annonces"], ["Messages", "messages"], ["Favoris", "favoris"], ["Mes recherches", "recherches"], ["Mes documents", "documents"], ["Mon profil", "profil"]]],
      ["SansAgents", [["À propos", "a-propos"], ["Contact", "contact"], ["Signaler un abus", "aide-signaler"], ["CGU", "cgu"], ["Confidentialité", "confidentialite"], ["Cookies", "cookies"], ["Mentions légales", "mentions-legales"]]]
    ];
    var f = document.createElement("footer");
    f.className = "sf";
    f.innerHTML = '<div class="sf-in"><div class="sf-top"><div><a class="sf-brand" href="/"><i class="ti ti-key"></i><b>Sans<span>Agents</span></b></a>' +
      "<p>Vendre, louer ou acheter entre particuliers. L'argent de l'agence reste dans votre poche.</p></div>" +
      cols.map(function(c) {
        return "<div><h4>" + c[0] + "</h4><ul>" + c[1].map(function(l) { return '<li><a href="/' + l[1] + '">' + l[0] + "</a></li>"; }).join("") + "</ul></div>";
      }).join("") +
      '</div><div class="sf-end">© 2027 SansAgents</div></div>';
    document.body.appendChild(f);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountFooter); else mountFooter();

  /* ── Navigation mobile (bottom tab bar + hamburger droit) ──────── */
  function initMobileNav() {
    if (window.innerWidth > 768) return;
    if (document.querySelector(".sa-bottom-nav")) return;
    // Pages au design mobile dédié (m/) : elles ont leur propre navigation
    if (document.querySelector(".m-nav") || document.querySelector(".m-bottom-nav")) return;
    // Page "conteneur" wrappée par le mloader (son body a été vidé et remplacé par
    // une iframe vers /m/...) : la vraie navigation vit DANS l'iframe, il ne faut
    // surtout pas en injecter une deuxième par-dessus dans le document extérieur
    // (elle se retrouverait au-dessus du contenu de l'iframe, cachant des boutons).
    if (document.querySelector('iframe[src^="/m/"]')) return;

    var user = _cache.user;
    var msgN = getUnreadMessageCount();
    var favN = _cache.favorites.length;
    var searchN = getSavedSearches().length;
    var path = window.location.pathname;

    function isActive(href) {
      if (href === "./") return path === "/" || path === "/index.html" || path === "./";
      return path.indexOf(href.replace("./","")) !== -1;
    }

    // ── Bottom nav ──
    var bar = document.createElement("nav");
    bar.className = "sa-bottom-nav";
    bar.innerHTML =
      _navTab("./", "ti-home", "Accueil", isActive("./")) +
      _navTab("annonces", "ti-building-estate", "Annonces", isActive("annonces")) +
      '<button class="sa-bottom-nav-cta" onclick="window.top.location.href=\'deposer\'">' +
        '<div class="sa-bottom-nav-cta-circle"><i class="ti ti-plus"></i></div>' +
        '<span>Déposer</span>' +
      '</button>' +
      _navTabBadge("messages", "ti-message-2", "Messages", isActive("messages"), msgN) +
      _navTabUser(user, isActive("profil") || isActive("connexion"));
    document.body.appendChild(bar);
    document.body.classList.add("sa-has-bottom-nav");

    // ── Hamburger bouton (top-right) ──
    var nav = document.querySelector(".sa-nav");
    if (nav && !document.querySelector(".sa-hamburger")) {
      var btn = document.createElement("button");
      btn.className = "sa-hamburger";
      btn.setAttribute("aria-label", "Menu");
      btn.innerHTML = "<span></span><span></span><span></span>";
      nav.appendChild(btn);

      // Overlay
      var overlay = document.createElement("div");
      overlay.className = "sa-mobile-menu-overlay";
      document.body.appendChild(overlay);

      // Menu panneau droit
      var menu = document.createElement("div");
      menu.className = "sa-mobile-menu";
      menu.innerHTML =
        '<div class="sa-mobile-menu-section">Navigation</div>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'./\'"><i class="ti ti-home"></i> Accueil</button>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'annonces\'"><i class="ti ti-building-estate"></i> Annonces</button>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'guides\'"><i class="ti ti-book-2"></i> Guides</button>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'estimer-son-bien\'"><i class="ti ti-calculator"></i> Estimer son bien</button>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'dpe-2027\'"><i class="ti ti-leaf"></i> Vérifier son DPE 2027</button>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'professionnels\'"><i class="ti ti-briefcase"></i> Professionnels</button>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'a-propos\'"><i class="ti ti-info-circle"></i> À propos</button>' +
        '<div class="sa-mobile-menu-divider"></div>' +
        '<div class="sa-mobile-menu-section">Mon espace</div>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'favoris\'"><i class="ti ti-heart"></i> Favoris' + (favN > 0 ? ' <span style="margin-left:auto;background:#D93B29;color:white;font-size:10px;font-weight:700;padding:1px 6px;border-radius:99px">' + favN + '</span>' : '') + '</button>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'messages\'"><i class="ti ti-message-2"></i> Messages' + (msgN > 0 ? ' <span style="margin-left:auto;background:#D93B29;color:white;font-size:10px;font-weight:700;padding:1px 6px;border-radius:99px">' + msgN + '</span>' : '') + '</button>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'recherches\'"><i class="ti ti-search"></i> Mes recherches' + (searchN > 0 ? ' <span style="margin-left:auto;background:#D93B29;color:white;font-size:10px;font-weight:700;padding:1px 6px;border-radius:99px">' + searchN + '</span>' : '') + '</button>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'mes-annonces\'"><i class="ti ti-home-edit"></i> Mes annonces</button>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'documents\'"><i class="ti ti-files"></i> Mes documents</button>' +
        '<div class="sa-mobile-menu-divider"></div>' +
        '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'contact\'"><i class="ti ti-mail"></i> Nous contacter</button>' +
        '<div class="sa-mobile-menu-divider"></div>' +
        (user
          ? '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'profil\'"><i class="ti ti-user-circle"></i> ' + escapeHtml(user.prenom || "Mon profil") + '</button>' +
            '<button class="sa-mobile-menu-item" style="color:#b42318" onclick="SA.logout()"><i class="ti ti-logout" style="color:#b42318"></i> Se déconnecter</button>'
          : '<button class="sa-mobile-menu-item" onclick="window.top.location.href=\'connexion\'"><i class="ti ti-login-2"></i> Se connecter</button>'
        );
      document.body.appendChild(menu);

      function openMenu() {
        btn.classList.add("open");
        menu.classList.add("open");
        overlay.classList.add("open");
        document.body.style.overflow = "hidden";
      }
      function closeMenu() {
        btn.classList.remove("open");
        menu.classList.remove("open");
        overlay.classList.remove("open");
        document.body.style.overflow = "";
      }
      btn.addEventListener("click", function() {
        menu.classList.contains("open") ? closeMenu() : openMenu();
      });
      overlay.addEventListener("click", closeMenu);
      menu.querySelectorAll(".sa-mobile-menu-item").forEach(function(item) {
        item.addEventListener("click", closeMenu);
      });
    }
  }

  function _navTab(href, icon, label, active) {
    return '<button class="sa-bottom-nav-tab' + (active ? ' active' : '') + '" onclick="window.top.location.href=\'' + href + '\'">' +
      '<i class="ti ' + icon + '"></i><span>' + label + '</span></button>';
  }
  function _navTabBadge(href, icon, label, active, count) {
    return '<button class="sa-bottom-nav-tab' + (active ? ' active' : '') + '" onclick="window.top.location.href=\'' + href + '\'">' +
      '<div style="position:relative;display:inline-flex">' +
        '<i class="ti ' + icon + '"></i>' +
        (count > 0 ? '<span class="sa-bottom-nav-badge">' + count + '</span>' : '') +
      '</div><span>' + label + '</span></button>';
  }
  function _navTabUser(user, active) {
    if (user) {
      return '<button class="sa-bottom-nav-tab' + (active ? ' active' : '') + '" onclick="window.top.location.href=\'profil\'">' +
        '<div class="sa-bottom-nav-avatar">' + escapeHtml((user.prenom || "U").charAt(0).toUpperCase()) + '</div>' +
        '<span>Profil</span></button>';
    }
    return '<button class="sa-bottom-nav-tab' + (active ? ' active' : '') + '" onclick="window.top.location.href=\'connexion\'">' +
      '<i class="ti ti-user"></i><span>Connexion</span></button>';
  }

  /* ── API publique ────────────────────────────────────────────────── */
  window.SA = {
    TYPE_LABELS, TYPE_ICONS, DEMO_LISTINGS, DEMO_PROS: _demoPros, IMG_GRADIENTS,
    fmtPrice, fmtPriceTransaction, parseAddress, capitalizeVille, piecesFromSelect, dpeLetterFrom, escapeHtml, jsArg, urlArg, safeRedirect, addBaseMap, addApproxArea, loadLeaflet, titleFor, listingSlug, proSlug,
    compressImageFile, hasEquip, containsContactInfo,
    geocodeAddress, distanceKm,
    launchFreeUntilDate, launchFreeUntilLabel, isLaunchFree,
    init,
    // Annonces
    getAllListings, getListingById, inviterAPublier, getUserListings, addListing, updateListing,
    isFeatured, requestBoost, getBoostRequestForListing, getAllBoostRequestsAdmin, confirmBoostRequest, rejectBoostRequest, incrementListingViews,
    // Favoris
    getFavorites, getFavoritesData, isFavorite, toggleFavorite, toggleFavoriteUI,
    // Recherches
    getSavedSearches, addSavedSearch, removeSavedSearch, toggleSearchAlerts,
    // Confiance
    getSellerTrustInfo, getPublicStats, submitLead, wireLeadForm,
    // Messagerie
    getConversations, getConversation, getConversationByListing, hasConversation,
    sendMessage, setContactShared, setBuyerConfirmedSale,
    markConversationRead, deleteConversation, getUnreadMessageCount, isMessageFromOther,
    getListingContact,
    // Pros
    noterIci, noterAnnonce, avisDejaLaisse, messageAvis, MENTION_RISQUES, risquesIndisponibles,
    getAllPros, getAllProsAdmin, inviterPros, getProById, getUserPros, addPro, setProVerified, setProGoogleRating, proGoogleMapsUrl, proWebsiteUrl, submitReview, getReviews, getReviewsForListing, timeAgo, submitReport, isDemoListing, isDemoPro,
    submitProContact, getProContactCountsAdmin,
    computeProCommission, computeCommissionReward, isValidIban, isCommissionExempt, submitCommissionClaim, getAllCommissionClaimsAdmin, getCommissionClaimFileUrl, updateCommissionClaimStatus, confirmProCommissionReceived,
    getProCommissionDebtsAdmin, suspendProAdmin, reactivateProAdmin,
    COMMISSION_MIN_CONTRACT,
    getAllAvisAdmin, updateAvisStatus, getAllSignalementsAdmin, updateSignalementStatus,
    // Documents
    saveDoc, getDocs, deleteDoc,
    // Auth
    getUser, isAdmin, login, signup, logout, updateUser, forgotPassword, updatePassword, getRecoverySession,
    // UI
    toast, cardHTML, openListing, closeListing, toggleFavoriteModal,
    revealContact, mockContact, mountNavAuth, mountFavBadge, mountMsgBadge, mountSearchBadge,
    initMobileNav
  };

  // Ctrl+clic / clic milieu sur les boutons de nav → ouvre dans un nouvel onglet
  // Phase de capture (true) = s'exécute AVANT le onclick inline du bouton
  document.addEventListener("click", function(e) {
    if (!e.ctrlKey && !e.metaKey) return;
    var btn = e.target.closest(".sa-nav-link[onclick],.sa-nav-cta[onclick]");
    if (!btn) return;
    var m = btn.getAttribute("onclick").match(/href=['"]([^'"]+)['"]/);
    if (!m) return;
    e.stopPropagation();
    e.preventDefault();
    window.open(m[1], "_blank");
  }, true);
  document.addEventListener("auxclick", function(e) {
    if (e.button !== 1) return;
    var btn = e.target.closest(".sa-nav-link[onclick],.sa-nav-cta[onclick]");
    if (!btn) return;
    var m = btn.getAttribute("onclick").match(/href=['"]([^'"]+)['"]/);
    if (!m) return;
    e.preventDefault();
    window.open(m[1], "_blank");
  }, true);

  // Démarre automatiquement (sans bloquer le rendu de la page)
  document.addEventListener("DOMContentLoaded", function() {
    _initCookieBanner();
    init().then(function() { initMobileNav(); });
  });

  // Restaure la position de scroll au retour arrière (au lieu de remonter en haut)
  (function () {
    var KEY = "sa_scroll_" + location.pathname + location.search;
    try { history.scrollRestoration = "manual"; } catch (e) {}
    window.addEventListener("pageshow", function () {
      var saved = sessionStorage.getItem(KEY);
      if (saved == null) return;
      var y = parseInt(saved, 10) || 0;
      var tries = 0;
      (function attempt() {
        window.scrollTo(0, y);
        tries++;
        if (tries < 10 && document.documentElement.scrollHeight - window.innerHeight < y) {
          setTimeout(attempt, 100);
        }
      })();
    });
    var saveTimer;
    function saveScroll() { sessionStorage.setItem(KEY, window.scrollY); }
    window.addEventListener("scroll", function () {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveScroll, 150);
    }, { passive: true });
    window.addEventListener("pagehide", saveScroll);
  })();
})();
