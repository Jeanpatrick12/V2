/* ═══════════════════════════════════════════════════════════════════
   SANSAGENTS — POINTS D'INTÉRÊT (4 pages avec carte)
   - Transports, commerces, santé, parcs, supérieur : OpenStreetMap via Geoapify.
   - Écoles, collèges, lycées : annuaire officiel de l'Éducation nationale.
   Un arrêt = un seul point (les quais sont regroupés), avec ses lignes ; les
   lieux sans nom et les activités sans rapport avec la vie quotidienne sont
   écartés. Geoapify compte 1 crédit par tranche de 20 résultats : on ne
   redemande donc pas une zone déjà chargée.
   maxKm2 = surface de carte au-delà de laquelle un type n'est plus affiché :
   large pour ce qu'on accepte d'aller chercher loin (lycée, gare, hôpital),
   petite pour ce qui ne sert qu'à pied (arrêt de bus).
   ═══════════════════════════════════════════════════════════════════ */
window.SAPOI = (function () {
  const COUCHES = {
    transports: [
      { id: "train", nom: "Gare", pl: "gares", couleur: "#1f2937", icone: "ti-train", cat: "public_transport.train", maxKm2: 12000 },
      { id: "metro", nom: "Métro", pl: "stations de métro", couleur: "#0b5cad", lettre: "M", cat: "public_transport.subway,public_transport.light_rail", maxKm2: 400 },
      { id: "tram", nom: "Tram", pl: "arrêts de tram", couleur: "#7c3aed", lettre: "T", cat: "public_transport.tram", maxKm2: 400 },
      { id: "bus", nom: "Bus", pl: "arrêts de bus", couleur: "#c27803", icone: "ti-bus", cat: "public_transport.bus", petit: true, maxKm2: 60 }
    ],
    commerces: [
      { id: "super", nom: "Supermarché", pl: "supermarchés", couleur: "#15803d", icone: "ti-shopping-cart", cat: "commercial.supermarket", maxKm2: 1500 },
      { id: "marche", nom: "Marché", pl: "marchés", couleur: "#0f766e", icone: "ti-basket", cat: "commercial.marketplace", maxKm2: 1500 },
      { id: "boulangerie", nom: "Boulangerie", pl: "boulangeries", couleur: "#b45309", icone: "ti-bread", cat: "commercial.food_and_drink.bakery", petit: true, maxKm2: 400 },
      { id: "epicerie", nom: "Épicerie", pl: "épiceries", couleur: "#4d7c0f", icone: "ti-building-store", cat: "commercial.convenience", petit: true, maxKm2: 150 }
    ],
    sante: [
      { id: "hopital", nom: "Hôpital ou clinique", pl: "hôpitaux et cliniques", couleur: "#be123c", icone: "ti-building-hospital", cat: "healthcare.hospital", maxKm2: 12000 },
      { id: "pharmacie", nom: "Pharmacie", pl: "pharmacies", couleur: "#16803c", icone: "ti-pill", cat: "healthcare.pharmacy", maxKm2: 1500 },
      { id: "medecin", nom: "Médecin ou centre de santé", pl: "médecins et centres de santé", couleur: "#e0245e", icone: "ti-stethoscope", cat: "healthcare.clinic_or_praxis.general", petit: true, maxKm2: 150 },
      { id: "dentiste", nom: "Dentiste", pl: "dentistes", couleur: "#0e7490", icone: "ti-dental", cat: "healthcare.dentist", petit: true, maxKm2: 100 }
    ],
    parcs: [{ id: "parc", nom: "Parc ou jardin", pl: "parcs et jardins", couleur: "#2b9e6f", icone: "ti-trees", cat: "leisure.park", maxKm2: 200 }],
    universites: [{ id: "sup", nom: "Enseignement supérieur", pl: "établissements supérieurs", couleur: "#7c3aed", icone: "ti-building-bank", cat: "education.university,education.college", maxKm2: 12000 }],
    ecoles: [
      { id: "ecole", nom: "École", pl: "écoles", couleur: "#1e6abf", icone: "ti-school", petit: true, maxKm2: 900 },
      { id: "college", nom: "Collège", pl: "collèges", couleur: "#0e7490", lettre: "C", maxKm2: 2500 },
      { id: "lycee", nom: "Lycée", pl: "lycées", couleur: "#1e3a8a", lettre: "L", maxKm2: 12000 }
    ]
  };
  const esc = function (s) { return SA.escapeHtml(String(s)); };
  const SUPERIEUR = /universit|facult|\bufr\b|\biut\b|polytech|sciences po|\binsa\b|\biae\b|\binsp[ée]|arts et m[ée]tiers|[ée]cole (nationale |r[ée]gionale )?sup[ée]rieure|institut (national|sup[ée]rieur|catholique)|beaux-arts|grande [ée]cole/i;
  const PAS_SANTE = /hypno|sophro|naturo|ost[ée]o|r[ée]flexo|bien-[êe]tre|massage|psych|magn[ée]t|[ée]nerg/i;

  function metres(a, b, c, d) {
    const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) * r / 2), y = (c - a) * r;
    return Math.sqrt(x * x + y * y) * 6371000;
  }
  const plat = function (s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); };

  // "B → MOLIERE;B → SAINT SERGE" ou "5;12" → ["B"] / ["5","12"]
  function lignes(raw) {
    const out = [];
    String(raw.route_ref || raw.lines || "").split(/[;,]/).forEach(function (x) {
      const l = x.split(/→|->|:/)[0].trim();
      if (/^[A-Za-z0-9+]{1,5}$/.test(l) && !/^sens$/i.test(l) && out.indexOf(l) < 0) out.push(l);
    });
    return out;
  }
  const tri = function (a, b) { return a.localeCompare(b, "fr", { numeric: true }); };

  async function json(url) {
    const ctrl = new AbortController(), t = setTimeout(function () { ctrl.abort(); }, 15000);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      if (!r.ok) throw new Error("http " + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  function type(key, cats, types) {
    for (const t of types) if (t.cat.split(",").some(function (c) { return cats.indexOf(c) >= 0; })) return t;
    return null;
  }

  // Résultats Geoapify → lieux uniques, nommés et utiles.
  function nettoyer(key, features, types) {
    const lieux = [];
    features.forEach(function (f) {
      const p = f.properties || {}, raw = (p.datasource && p.datasource.raw) || {}, nom = (p.name || "").trim();
      const t = type(key, p.categories || [], types), g = f.geometry && f.geometry.coordinates;
      if (!nom || !t || !g || (p.country_code && p.country_code !== "fr")) return;
      if (Object.keys(raw).some(function (k) { return /^(disused|abandoned|construction|proposed):/.test(k); })) return;
      if (key === "universites" && !(raw["ref:UAI"] || SUPERIEUR.test(nom))) return;
      if (key === "sante" && t.id !== "hopital" && t.id !== "pharmacie" && PAS_SANTE.test(nom)) return;
      if (t.id === "train" && raw.railway === "subway_entrance") return;
      const ls = key === "transports" ? lignes(raw) : [], lat = g[1], lng = g[0], n = plat(nom);
      // Même nom, même type, tout près : ce sont les deux quais ou les deux
      // entrées d'un même lieu.
      const rayon = t.id === "train" ? 700 : key === "transports" ? 300 : key === "parcs" ? 400 : 120;
      const d = lieux.find(function (o) { return o.type === t && o.cle === n && metres(o.lat, o.lng, lat, lng) < rayon; });
      if (d) {
        d.lat = (d.lat * d.n + lat) / (d.n + 1); d.lng = (d.lng * d.n + lng) / (d.n + 1); d.n++;
        ls.forEach(function (l) { if (d.lignes.indexOf(l) < 0) d.lignes.push(l); });
      } else lieux.push({ type: t, cle: n, nom: nom, lat: lat, lng: lng, n: 1, lignes: ls, detail: "" });
    });
    lieux.forEach(function (l) { l.lignes.sort(tri); });
    return lieux;
  }

  async function geoapify(key, filtre, types, limite, biais) {
    const d = await json("https://api.geoapify.com/v2/places?categories=" + types.map(function (t) { return t.cat; }).join(",") +
      "&filter=" + filtre + (biais ? "&bias=proximity:" + biais : "") + "&limit=" + limite + "&lang=fr&apiKey=" + SA_CONFIG.geoapifyKey);
    const f = d.features || [];
    return { lieux: nettoyer(key, f, types), complet: f.length < limite };
  }

  const CHAMPS = "nom_etablissement,type_etablissement,statut_public_prive,ecole_maternelle,ecole_elementaire,voie_generale,voie_technologique,voie_professionnelle,latitude,longitude";
  async function ecoles(s, w, n, e, ids) {
    const noms = { ecole: "Ecole", college: "Collège", lycee: "Lycée" };
    const q = "in_bbox(position," + [s, w, n, e].map(function (x) { return x.toFixed(5); }).join(",") + ") and type_etablissement in (" + ids.map(function (i) { return "'" + noms[i] + "'"; }).join(",") + ") and etat='OUVERT'";
    const d = await json("https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-annuaire-education/exports/json?limit=2000&select=" +
      encodeURIComponent(CHAMPS) + "&where=" + encodeURIComponent(q));
    return { lieux: lireEcoles(d), complet: d.length < 2000 };
  }
  function lireEcoles(d) {
    const T = COUCHES.ecoles, vrai = function (v) { return v === 1 || v === "1"; };
    return d.filter(function (r) { return r.latitude && r.longitude && r.nom_etablissement; }).map(function (r) {
      const t = r.type_etablissement === "Collège" ? T[1] : r.type_etablissement === "Lycée" ? T[2] : T[0], det = [];
      if (t === T[0]) {
        if (vrai(r.ecole_maternelle)) det.push("maternelle");
        if (vrai(r.ecole_elementaire)) det.push("élémentaire");
      } else if (t === T[2]) {
        if (vrai(r.voie_generale)) det.push("général");
        if (vrai(r.voie_technologique)) det.push("technologique");
        if (vrai(r.voie_professionnelle)) det.push("professionnel");
      }
      const statut = r.statut_public_prive === "Privé" ? "privé" : r.statut_public_prive === "Public" ? "public" : "";
      return { type: t, nom: r.nom_etablissement, lat: r.latitude, lng: r.longitude, lignes: [], detail: [det.join(" et "), statut].filter(Boolean).join(", ") };
    });
  }
  // L'établissement le plus proche, sans limite de commune (50 km).
  async function ecoleProche(nom, lat, lng) {
    const pt = "geom'POINT(" + lng.toFixed(5) + " " + lat.toFixed(5) + ")'";
    const d = await json("https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-annuaire-education/records?limit=3&select=" + encodeURIComponent(CHAMPS) +
      "&where=" + encodeURIComponent("type_etablissement='" + nom + "' and etat='OUVERT' and within_distance(position, " + pt + ", 50km)") + "&order_by=" + encodeURIComponent("distance(position, " + pt + ")"));
    return lireEcoles(d.results || []);
  }

  function style() {
    if (document.getElementById("saPoiCss")) return;
    const st = document.createElement("style"); st.id = "saPoiCss";
    st.textContent = ".sapoi{box-sizing:border-box;height:24px;min-width:24px;border-radius:12px;padding:0 4px;display:inline-flex;align-items:center;justify-content:center;color:#fff;font:800 11.5px/1 Figtree,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.28);white-space:nowrap;position:absolute;left:0;top:0;transform:translate(-50%,-50%)}" +
      ".sapoi i{font-size:13px}.sapoi.p{height:19px;min-width:19px;padding:0 2px;border-width:1.5px}.sapoi.p i{font-size:10.5px}" +
      ".sapoi-pop{font:13px/1.45 Figtree,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#333}.sapoi-pop b{display:block;font-size:14px;color:#111}" +
      ".sapoi-l{display:inline-block;background:#eef0f3;color:#222;border-radius:5px;padding:1px 6px;margin:4px 4px 0 0;font-weight:700;font-size:12px}" +
      ".sapoi-info{font:500 11.5px/1.45 Figtree,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#666;margin-top:8px;padding-top:8px;border-top:1px solid #eee;max-width:190px}.sapoi-info:empty{display:none}" +
      ".sapoi-pres{margin-top:14px;border:1px solid #e6e7ea;border-radius:16px;overflow:hidden auto;background:#fff}.sapoi-pres:empty{display:none}.sapoi-pres h3{font-size:13px;font-weight:700;margin:0;padding:16px 18px 6px;color:#5f646d}" +
      "button.sapoi-li{width:100%;border:none;background:none;font-family:inherit;text-align:left;cursor:pointer}button.sapoi-li:hover{background:#f6f7f9}button.sapoi-li.on{background:#eaf1ff}button.sapoi-li:focus-visible{outline:2px solid #1d4ed8;outline-offset:-2px}" +
      ".sapoi-li{display:flex;align-items:center;gap:12px;padding:9px 18px;font-size:14px;font-weight:600;line-height:1.35;color:#16181d}.sapoi-li .sapoi{position:static;transform:none;box-shadow:none;border:none;flex-shrink:0;width:30px;height:30px;padding:0;border-radius:9px;font-size:13px}.sapoi-li .sapoi i{font-size:15px}" +
      ".sapoi-li span.t{flex:1;min-width:0}.sapoi-li small{display:block;font-size:13px;font-weight:400;color:#5f646d;margin-top:1px}.sapoi-li em{font-style:normal;text-align:right;white-space:nowrap;flex-shrink:0}.sapoi-li em .d{display:flex;align-items:center;gap:6px;line-height:1.5}.sapoi-li em .d i{font-size:15px;color:#5f646d}.sapoi-li em .d b{min-width:44px;text-align:left}.sapoi-li em .d small{margin:0;min-width:44px;text-align:right}.sapoi-li em b{font-size:14px;font-weight:700}" +
      ".sapoi-iso{padding:4px 18px 14px;background:#f6f7f9;border-bottom:1px solid #e6e7ea}.sapoi-iso .q{font-size:14px;font-weight:700;color:#16181d;margin-bottom:8px}.sapoi-iso .m,.sapoi-iso .n{display:flex;gap:6px;margin-bottom:6px}.sapoi-iso button{flex:1;min-width:0;height:36px;border:1px solid #cfd2d8;border-radius:10px;background:#fff;color:#16181d;font:600 13px/1 inherit;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;padding:0 4px}.sapoi-iso button:hover{border-color:#16181d}.sapoi-iso button.on{background:#1d4ed8;border-color:#1d4ed8;color:#fff}.sapoi-iso button:focus-visible{outline:2px solid #1d4ed8;outline-offset:2px}.sapoi-pres p.i{padding:0;margin:4px 0 0;font-size:13px;line-height:1.45;color:#3a3e46}.sapoi-pres p.i:empty{display:none}.sapoi-choisi:not(:empty){border-bottom:1px solid #e6e7ea;padding-bottom:8px}.sapoi-tps{margin-top:6px}.sapoi-tps .d{display:flex;align-items:center;gap:6px;margin-top:2px}.sapoi-tps .d b{display:inline;margin:0}.sapoi-tps small{color:#5f646d;font-size:13px}" +
      ".sapoi-moi{padding:16px 18px 12px;background:#f6f7f9;position:relative}.sapoi-moi label{display:block;font-size:14px;font-weight:700;color:#16181d;margin-bottom:8px}.sapoi-moi .c{display:flex;align-items:center;gap:9px;background:#fff;border:1.5px solid #cfd2d8;border-radius:11px;padding:0 13px}.sapoi-moi .c:focus-within{border-color:#1d4ed8}.sapoi-moi .c i{color:#5f646d;font-size:15.5px}" +
      ".sapoi-moi input{flex:1;min-width:0;border:none;outline:none;background:none;font-family:inherit;font-size:16px;height:44px;color:#16181d}.sapoi-moi input::placeholder{color:#6b7079}.sapoi-moi .s button{display:block;width:100%;text-align:left;border:none;background:#fff;border-bottom:1px solid #eee;padding:11px 13px;font-family:inherit;font-size:13.5px;color:#16181d;cursor:pointer}.sapoi-moi .s button:hover{background:#eaf1ff}.sapoi-moi .s p{padding:9px 0 0}" +
      ".sapoi-moi .r{display:flex;align-items:center;margin:6px -18px 0}.sapoi-moi .r:empty{display:none}.sapoi-moi .r .sapoi-li{flex:1;min-width:0;padding-right:6px}.sapoi-moi .r .t{overflow-wrap:anywhere}.sapoi-moi .x{border:none;background:none;padding:10px 14px 10px 4px;color:#5f646d;cursor:pointer;font-size:15px}" +
      ".sapoi-pres p{margin:0;padding:12px 18px 16px;font-size:13px;line-height:1.5;color:#5f646d}";
    st.textContent += ".sapoi-titre{display:flex;align-items:center;gap:6px;width:100%;border:none;background:none;padding:0;margin:0 0 6px;font:700 12.5px/1.3 Figtree,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#222;cursor:pointer;text-align:left;min-height:28px;white-space:nowrap}@media(max-width:768px){.leaflet-bottom .sapoi-grand{margin-bottom:42px!important}.sapoi-titre{font-size:12px;gap:4px}}.sapoi-titre i{font-size:14px;color:#E84533}.sapoi-titre i:last-child{margin-left:auto;color:#555;transition:transform .15s}.sapoi-plie .sapoi-titre{margin:0}.sapoi-plie .sapoi-titre i:last-child{transform:rotate(180deg)}.sapoi-plie>:not(.sapoi-titre){display:none!important}" +
      ".sapoi-oeil{display:none;align-items:center;gap:6px;width:100%;margin-top:8px;padding:7px 9px;border:1px solid #dcdde1;border-radius:8px;background:#fff;color:#333;font-weight:600;font-size:12px;line-height:1.3;text-align:left;font-family:inherit;cursor:pointer}.sapoi-oeil.oui{display:flex}" +
      ".sapoi-grand{display:flex!important;align-items:center;gap:6px;height:38px;padding:0 13px;border:none;border-radius:10px;background:#fff;color:#222;font:700 12.5px/1 Figtree,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;box-shadow:0 2px 10px rgba(15,20,25,.25);cursor:pointer}.sapoi-grand i{font-size:15.5px}.sapoi-grand:hover{color:#E84533}" +
      ".sapoi-plein{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;min-height:0!important;margin:0!important;border:none!important;border-radius:0!important;z-index:100000!important;background:#eef1f3}.sapoi-plein .leaflet-container{height:100%!important}body.sapoi-fixe{overflow:hidden!important}";
    document.head.appendChild(st);
  }
  function pastille(l) {
    const t = l.type, txt = (t.id === "tram" || t.id === "metro") && l.lignes.length ? esc(l.lignes.slice(0, 3).join(" ")) : t.lettre;
    return '<div class="sapoi' + (t.petit ? " p" : "") + '" style="background:' + t.couleur + '">' + (txt || '<i class="ti ' + t.icone + '"></i>') + "</div>";
  }
  function fiche(l) {
    return '<div class="sapoi-pop"><b>' + esc(l.nom) + "</b>" + esc(l.type.nom) + (l.detail ? " · " + esc(l.detail) : "") +
      (l.lignes.length ? "<div>" + l.lignes.map(function (x) { return '<span class="sapoi-l">' + esc(x) + "</span>"; }).join("") + "</div>" : "") + "</div>";
  }

  // Bouton "Agrandir" : la zone passe par-dessus toute la page. On n'utilise pas
  // l'API plein écran du navigateur, absente sur iPhone. La zone est déplacée
  // dans <body> le temps de l'agrandissement pour échapper aux blocs parents.
  function agrandir(map, zone, position, zoomPlein) {
    const ctl = L.control({ position: position }); let repere = null, zoomAvant = 0, cran = 0, b;
    function libelle() {
      b.innerHTML = repere ? '<i class="ti ti-x"></i> Fermer' : '<i class="ti ti-arrows-maximize"></i> Agrandir';
      b.setAttribute("aria-label", repere ? "Fermer la grande carte" : "Agrandir la carte");
    }
    function basculer() {
      if (!repere) {
        repere = document.createElement("div"); repere.style.height = zone.offsetHeight + "px";
        zone.parentNode.insertBefore(repere, zone); document.body.appendChild(zone);
      } else {
        repere.parentNode.replaceChild(zone, repere); repere = null;
      }
      zone.classList.toggle("sapoi-plein", !!repere); document.body.classList.toggle("sapoi-fixe", !!repere);
      libelle(); map.invalidateSize({ animate: false });
      // Grand écran : on se rapproche d'un cran pour lire les rues, puis on
      // revient au cadrage de départ si la personne n'a pas zoomé entre-temps.
      if (repere) { zoomAvant = map.getZoom(); if (zoomPlein) { cran = zoomPlein + (innerWidth > 2100 ? 1 : 0); map.setZoom(zoomAvant + cran, { animate: false }); } }
      else if (zoomPlein && map.getZoom() === zoomAvant + cran) map.setZoom(zoomAvant, { animate: false });
      if (!repere) zone.scrollIntoView({ block: "nearest" });
      b.focus({ preventScroll: true });
    }
    ctl.onAdd = function () {
      b = document.createElement("button"); b.type = "button"; b.className = "sapoi-grand leaflet-control"; libelle();
      L.DomEvent.disableClickPropagation(b); b.addEventListener("click", basculer); return b;
    };
    ctl.addTo(map);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && repere) basculer(); });
  }

  // Zoom à la molette, sans bloquer la page : il ne s'active que lorsque la
  // souris bouge sur la carte. Faire défiler la page par-dessus la carte ne
  // déclenche donc rien.
  function molette(map) {
    const el = map.getContainer(); let x = null, y = null;
    map.scrollWheelZoom.disable();
    el.addEventListener("mousemove", function (e) {
      if (x !== null && (Math.abs(e.screenX - x) + Math.abs(e.screenY - y)) > 2) map.scrollWheelZoom.enable();
      x = e.screenX; y = e.screenY;
    });
    el.addEventListener("mouseleave", function () { x = y = null; map.scrollWheelZoom.disable(); });
  }

  // Titre du panneau : un vrai bouton qui replie ou déplie la liste.
  function plier(panneau, replie) {
    const titre = panneau.querySelector("[class*=-title]"); if (!titre) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "sapoi-titre";
    b.innerHTML = '<i class="ti ti-map-pins"></i> À proximité <i class="ti ti-chevron-up"></i>';
    titre.parentNode.replaceChild(b, titre);
    const poser = function (x) { panneau.classList.toggle("sapoi-plie", x); b.setAttribute("aria-expanded", String(!x)); };
    b.addEventListener("click", function () { poser(!panneau.classList.contains("sapoi-plie")); });
    poser(!!replie);
  }

  // Branche les cases à cocher d'une carte. "panneau" reçoit la ligne d'information.
  function attacher(map, panneau, avantZoom, options) {
    style();
    const actives = {}, opt = options || {}; let info = null, minuterie = null, oeil = null, masque = false;
    if (panneau) plier(panneau.closest(".sa-map-panel,.m-map-panel") || panneau, opt.replie);
    agrandir(map, opt.zone || map.getContainer().parentNode, opt.position || "topright", opt.zoomPlein || 0);
    molette(map);
    if (panneau) { info = document.createElement("div"); info.className = "sapoi-info"; info.setAttribute("aria-live", "polite"); panneau.appendChild(info);
      oeil = document.createElement("button"); oeil.type = "button"; oeil.className = "sapoi-oeil"; panneau.appendChild(oeil);
      oeil.addEventListener("click", function () { masquer(!masque); });
    }
    // Cache ou réaffiche les icônes sans perdre les cases cochées.
    function masquer(x) {
      masque = x;
      Object.keys(actives).forEach(function (k) { if (x) map.removeLayer(actives[k].groupe); else actives[k].groupe.addTo(map); });
      if (!oeil) return;
      oeil.classList.toggle("oui", Object.keys(actives).length > 0);
      oeil.innerHTML = x ? '<i class="ti ti-eye"></i> Afficher les icônes' : '<i class="ti ti-eye-off"></i> Masquer les icônes';
    }
    function dire() {
      if (!info) return;
      info.innerHTML = Object.keys(actives).map(function (k) { return actives[k].texte; }).filter(Boolean).map(esc).join("<br>");
    }
    function km2(b) { return metres(b.getSouth(), b.getWest(), b.getSouth(), b.getEast()) * metres(b.getSouth(), b.getWest(), b.getNorth(), b.getWest()) / 1e6; }
    function dessiner(key) {
      const c = actives[key], b = map.getBounds().pad(0.15), vus = {}, ids = c.types;
      c.groupe.clearLayers();
      // Vue large : on n'empile pas les icônes. Les lieux importants passent
      // d'abord, ceux qui les recouvriraient attendent le zoom suivant.
      const places = [], centre = map.getCenter(); let caches2 = 0;
      c.lieux.slice().sort(function (x, y) {
        return (x.type.petit ? 1 : 0) - (y.type.petit ? 1 : 0) || metres(centre.lat, centre.lng, x.lat, x.lng) - metres(centre.lat, centre.lng, y.lat, y.lng);
      }).forEach(function (l) {
        if (ids.indexOf(l.type.id) < 0 || !b.contains([l.lat, l.lng])) return;
        if (map.getBounds().contains([l.lat, l.lng])) vus[l.type.id] = (vus[l.type.id] || 0) + 1;
        const q = map.latLngToContainerPoint([l.lat, l.lng]);
        if (map.getZoom() < 16 && places.some(function (o) { return Math.abs(o.x - q.x) < 22 && Math.abs(o.y - q.y) < 22; })) { caches2++; return; }
        places.push(q);
        L.marker([l.lat, l.lng], { icon: L.divIcon({ className: "", html: pastille(l), iconSize: [0, 0] }), title: l.nom, zIndexOffset: l.type.petit ? -200 : 0 })
          .bindPopup(fiche(l), { closeButton: false, offset: [0, -6], autoPan: false }).on("click", function () { if (map.saChoisir) map.saChoisir(l, this); }).addTo(c.groupe);
      });
      const liste = COUCHES[key].filter(function (t) { return vus[t.id]; }).map(function (t) { return vus[t.id] + " " + (vus[t.id] > 1 ? t.pl : t.nom.toLowerCase()); });
      const caches = COUCHES[key].filter(function (t) { return ids.indexOf(t.id) < 0; });
      c.texte = (liste.length ? liste.join(", ") : caches.length ? "" : "Aucun résultat ici (" + COUCHES[key][0].pl + ")") + (c.complet ? "" : " (liste partielle, zoomez)") +
        (caches.length ? (liste.length ? ". " : "") + "Zoomez pour voir : " + caches.map(function (t) { return t.pl; }).join(", ") : "") +
        (caches2 > 5 ? ". Zoomez pour toutes les voir" : "");
      dire();
      // Fiche annonce : rien autour du bien ? On élargit tout seul.
      if (c.chercher && !liste.length && map.getZoom() > 9) map.setZoom(map.getZoom() - 1);
      else c.chercher = false;
    }
    async function charger(key) {
      const c = actives[key]; if (!c) return;
      const b = map.getBounds(), surface = km2(b);
      if (!COUCHES[key].some(function (t) { return surface <= t.maxKm2; })) { c.groupe.clearLayers(); c.texte = "Zoomez pour voir les " + COUCHES[key][0].pl; c.types = []; return dire(); }
      const types = COUCHES[key].filter(function (t) { return surface <= t.maxKm2; }), ids = types.map(function (t) { return t.id; });
      const couvert = c.zone && c.zone.contains(b) && (c.complet || c.surface <= surface) && ids.every(function (i) { return c.charges.indexOf(i) >= 0; });
      c.types = ids;
      if (couvert) return dessiner(key);
      const z = b.pad(0.2), tour = ++c.tour, r = [z.getSouth(), z.getWest(), z.getNorth(), z.getEast()];
      try {
        const res = key === "ecoles" ? await ecoles(r[0], r[1], r[2], r[3], ids)
          : await geoapify(key, "rect:" + [r[1], r[0], r[3], r[2]].map(function (x) { return x.toFixed(5); }).join(","), types, 400, map.getCenter().lng.toFixed(4) + "," + map.getCenter().lat.toFixed(4));
        if (actives[key] !== c || tour !== c.tour) return;
        c.lieux = res.lieux; c.complet = res.complet; c.zone = z; c.surface = surface; c.charges = ids;
        dessiner(key);
      } catch (e) {
        if (actives[key] !== c || tour !== c.tour) return;
        c.texte = "Données indisponibles pour le moment"; dire();
      }
    }
    map.on("moveend", function () {
      clearTimeout(minuterie);
      minuterie = setTimeout(function () { Object.keys(actives).forEach(charger); }, 250);
    });
    return {
      basculer: function (key, oui) {
        if (!oui) {
          if (actives[key]) { map.removeLayer(actives[key].groupe); delete actives[key]; dire(); masquer(masque && Object.keys(actives).length > 0); }
          if (key === "ecoles") map.attributionControl.removeAttribution("Éducation nationale");
          return;
        }
        if (actives[key]) return;
        actives[key] = { groupe: L.layerGroup().addTo(map), lieux: [], charges: [], types: [], tour: 0, chercher: !!opt.elargir, texte: "Chargement…", complet: true };
        masquer(false);
        dire();
        if (key === "ecoles") map.attributionControl.addAttribution("Éducation nationale");
        if (map.getZoom() < 11 && avantZoom) { avantZoom(); map.setView(map.getCenter(), 12, { animate: false }); }
        charger(key);
      }
    };
  }

  // Itinéraires : service public de l'IGN (gratuit, sans clé, environ 10 appels
  // par seconde) : trois à la fois au plus.
  const file = []; let encours = 0;
  function suivant() {
    if (encours >= 3 || !file.length) return;
    const x = file.shift(); encours++;
    json(x.url).then(x.ok, x.ko).then(function () { encours--; suivant(); });
  }
  function trajet(de, vers, mode) {
    return new Promise(function (ok, ko) {
      file.push({ ok: ok, ko: ko, url: "https://data.geopf.fr/navigation/itineraire?resource=bdtopo-osrm&profile=" + mode + "&optimization=fastest&getSteps=false&distanceUnit=meter&timeUnit=second&start=" +
        de[1].toFixed(5) + "," + de[0].toFixed(5) + "&end=" + vers[1].toFixed(5) + "," + vers[0].toFixed(5) });
      suivant();
    });
  }
  const duree = function (s) { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : ""); };
  const distance = function (m) { return m < 950 ? Math.max(100, Math.round(m / 100) * 100) + " m" : (m / 1000).toFixed(m < 9950 ? 1 : 0).replace(".", ",") + " km"; };

  // Fiche annonce : le plus proche de chaque type, avec le temps de trajet, et
  // le trajet vers une adresse choisie par le visiteur. Départ = centre de la
  // zone affichée (jamais l'adresse exacte).
  function proximite(el, lat, lng, map) {
    if (!el) return;
    style();
    const ici = [lat, lng], CLE = "sa_mon_adresse"; let trace = null, ouvert = null;
    function montrer(l, bouton, surPlace) {
      if (!map) return;
      if (trace) { map.removeLayer(trace); trace = null; }
      if (ouvert) { ouvert.classList.remove("on"); ouvert.setAttribute("aria-pressed", "false"); }
      if (ouvert === bouton) { ouvert = null; map.setView(ici, 14); return; }
      ouvert = bouton; bouton.classList.add("on"); bouton.setAttribute("aria-pressed", "true");
      trace = L.featureGroup().addTo(map);
      if (l.trace) { L.geoJSON(l.trace, { interactive: false, style: { color: "#fff", weight: 9, opacity: .9 } }).addTo(trace); L.geoJSON(l.trace, { interactive: false, style: { color: "#1d4ed8", weight: 5, dashArray: l.pied ? "2 9" : null } }).addTo(trace); }
      L.circleMarker(ici, { radius: 7, color: "#fff", weight: 3, fillColor: "#E84533", fillOpacity: 1, interactive: false }).addTo(trace);
      L.marker([l.lat, l.lng], { icon: L.divIcon({ className: "", html: pastille({ type: l.type, lignes: [] }), iconSize: [0, 0] }), zIndexOffset: 900 }).bindPopup(fiche(l), { closeButton: false, offset: [0, -6], autoPan: false }).addTo(trace);
      if (surPlace) return;
      map.fitBounds(trace.getBounds(), { padding: [50, 50], maxZoom: 16 });
      const z = map.getContainer(), r = z.getBoundingClientRect();
      if (r.bottom < 120 || r.top > innerHeight - 120) z.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    // À pied (jusqu'à 2,5 km) ET en voiture ; la carte dessine le plus logique des deux.
    function calculer(l, em, toujoursVoiture) {
      const m = metres(lat, lng, l.lat, l.lng), vers = [l.lat, l.lng]; l.pied = !toujoursVoiture && m < 1300;
      const un = function (mode) { return trajet(ici, vers, mode).then(function (r) { return r && isFinite(r.duration) && r.geometry ? r : null; }).catch(function () { return null; }); };
      const ecrire = function (r, icone, nom) { return r ? '<span class="d" title="' + nom + '"><i class="ti ' + icone + '" role="img" aria-label="' + nom + '"></i><b>' + duree(r.duration) + "</b><small>" + distance(r.distance) + "</small></span>" : ""; };
      return Promise.all([m < 2500 ? un("pedestrian") : null, un("car")]).then(function (r) {
        const p = r[0], v = r[1];
        if (!p && !v) { em.innerHTML = "<b>" + distance(m) + "</b><small>en ligne droite</small>"; return; }
        l.pied = !!p && (l.pied || !v); l.trace = (l.pied ? p : v).geometry;
        em.innerHTML = ecrire(p, "ti-walk", "À pied") + ecrire(v, "ti-car", "En voiture");
        return em.innerHTML;
      });
    }
    function ligne(l) {
      const b = document.createElement("button"); b.type = "button"; b.className = "sapoi-li"; b.setAttribute("aria-pressed", "false"); b.title = "Voir le trajet sur la carte";
      const plus = l.type.nom + (l.detail ? " (" + l.detail + ")" : "") + (l.lignes.length ? " · " + (l.lignes.length > 1 ? "lignes " : "ligne ") + l.lignes.slice(0, 6).join(", ") : "");
      b.innerHTML = pastille({ type: l.type, lignes: [] }) + '<span class="t">' + esc(l.nom) + "<small>" + esc(plus) + "</small></span><em><small>calcul…</small></em>";
      b.addEventListener("click", function () { montrer(l, b); });
      return b;
    }
    // Icône cliquée sur la carte : le lieu, ses temps et son trajet s'affichent à droite.
    const choisi = document.createElement("div"); choisi.className = "sapoi-choisi";
    if (map) map.saChoisir = function (l, repere) {
      if (trace) { map.removeLayer(trace); trace = null; }
      if (ouvert) { ouvert.classList.remove("on"); ouvert.setAttribute("aria-pressed", "false"); ouvert = null; }
      const b = ligne(l), h = document.createElement("h3"); h.textContent = "Lieu choisi sur la carte";
      choisi.innerHTML = ""; choisi.appendChild(h); choisi.appendChild(b);
      if (getComputedStyle(el).overflowY !== "visible") el.scrollTop = Math.max(0, choisi.offsetTop - el.offsetTop - 60);
      calculer(l, b.querySelector("em")).then(function (temps) {
        if (b.parentNode !== choisi) return;
        montrer(l, b, true);
        if (repere && temps) { repere.setPopupContent(fiche(l) + '<div class="sapoi-pop sapoi-tps">' + temps + "</div>"); if (repere._map) repere.openPopup(); }
      });
    };
    // « Jusqu'où va-t-on en 15 minutes ? » : zone réellement accessible par la route (isochrone IGN).
    function zone() {
      const f = document.createElement("div"); f.className = "sapoi-iso";
      f.innerHTML = '<div class="q" id="sapoiIsoQ">Jusqu\'où va-t-on ?</div><div class="m" role="group" aria-label="Moyen de transport"><button type="button" data-p="pedestrian"><i class="ti ti-walk"></i> À pied</button><button type="button" data-p="car"><i class="ti ti-car"></i> En voiture</button></div><div class="n" role="group" aria-label="Durée du trajet">' +
        [5, 10, 15, 20, 30].map(function (n) { return '<button type="button" data-n="' + n + '">' + n + " min</button>"; }).join("") + '</div><p class="i" aria-live="polite"></p>';
      const info = f.querySelector(".i"), garde = {}; let mode = "car", min = 0, calque = null, tour = 0;
      function etat() { f.querySelectorAll("button").forEach(function (b) { const oui = b.dataset.p ? b.dataset.p === mode : +b.dataset.n === min; b.classList.toggle("on", oui); b.setAttribute("aria-pressed", oui); }); }
      function dessinerZone() {
        const n = ++tour; etat();
        if (calque) { map.removeLayer(calque); calque = null; }
        if (!min) { info.textContent = ""; map.setView(ici, 14); return; }
        const cle = mode + min; info.textContent = "Calcul de la zone…";
        (garde[cle] || (garde[cle] = json("https://data.geopf.fr/navigation/isochrone?resource=bdtopo-valhalla&costType=time&timeUnit=second&distanceUnit=meter&direction=departure&crs=EPSG:4326&profile=" + mode + "&costValue=" + min * 60 + "&point=" + lng.toFixed(5) + "," + lat.toFixed(5)))).then(function (r) {
          if (n !== tour) return;
          calque = L.geoJSON(r.geometry, { interactive: false, style: { color: "#1d4ed8", weight: 2.5, fillColor: "#1d4ed8", fillOpacity: .12 } }).addTo(map); calque.bringToBack();
          map.fitBounds(calque.getBounds(), { padding: [24, 24] });
          const z = map.getContainer(), q = z.getBoundingClientRect();
          if (q.bottom < 200 || q.top > innerHeight - 200) z.scrollIntoView({ behavior: "smooth", block: "center" });
          info.textContent = "En bleu : tout ce qu'on atteint en " + min + " min " + (mode === "car" ? "en voiture, sans les bouchons." : "à pied.");
        }).catch(function () { if (n === tour) { delete garde[cle]; info.textContent = "Calcul indisponible pour le moment."; } });
      }
      f.addEventListener("click", function (e) {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.p) { mode = b.dataset.p; if (!min) min = 15; } else min = +b.dataset.n === min ? 0 : +b.dataset.n;
        dessinerZone();
      });
      etat(); return f;
    }
    function adresse() {
      const MOI = { id: "moi", nom: "Votre adresse", couleur: "#1d4ed8", icone: "ti-briefcase" };
      const f = document.createElement("div"); f.className = "sapoi-moi";
      f.innerHTML = '<label for="sapoiAdr">Votre trajet</label><div class="c"><i class="ti ti-briefcase"></i><input id="sapoiAdr" type="text" autocomplete="off" maxlength="120" placeholder="Adresse du travail, de la famille…"></div><div class="s"></div><div class="r"></div>';
      const champ = f.querySelector("input"), sug = f.querySelector(".s"), res = f.querySelector(".r"); let t = null, tour = 0;
      function choisir(x, garder) {
        sug.innerHTML = ""; champ.value = ""; res.innerHTML = "";
        const l = { type: MOI, nom: x.nom, lat: x.lat, lng: x.lng, lignes: [], detail: "" }, b = ligne(l), o = document.createElement("button");
        b.querySelector(".t small").textContent = "Gardée sur cet appareil pour les autres annonces";
        o.type = "button"; o.className = "x"; o.setAttribute("aria-label", "Retirer cette adresse"); o.innerHTML = '<i class="ti ti-x"></i>';
        o.addEventListener("click", function () { if (ouvert === b) montrer(l, b); res.innerHTML = ""; try { localStorage.removeItem(CLE); } catch (e) {} });
        res.appendChild(b); res.appendChild(o);
        if (garder) try { localStorage.setItem(CLE, JSON.stringify(x)); } catch (e) {}
        return calculer(l, b.querySelector("em"), true).then(function () { if (garder) montrer(l, b); });
      }
      champ.addEventListener("input", function () {
        clearTimeout(t); const q = champ.value.trim(), n = ++tour; if (q.length < 4) { sug.innerHTML = ""; return; }
        t = setTimeout(function () {
          json("https://data.geopf.fr/geocodage/search?limit=5&autocomplete=1&q=" + encodeURIComponent(q)).then(function (d) {
            if (n !== tour) return; sug.innerHTML = "";
            (d.features || []).forEach(function (g) {
              const b = document.createElement("button"), p = g.properties || {}; b.type = "button"; b.textContent = p.label + (p.type === "municipality" && p.postcode ? " (" + p.postcode + ")" : "");
              b.addEventListener("click", function () { choisir({ nom: b.textContent, lat: g.geometry.coordinates[1], lng: g.geometry.coordinates[0] }, true); });
              sug.appendChild(b);
            });
            if (!sug.children.length) sug.innerHTML = "<p>Adresse introuvable. Ajoutez la ville.</p>";
          }).catch(function () { if (n === tour) sug.innerHTML = "<p>Recherche indisponible pour le moment.</p>"; });
        }, 300);
      });
      champ.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); const b = sug.querySelector("button"); if (b) b.click(); } });
      let garde = null; try { garde = JSON.parse(localStorage.getItem(CLE)); } catch (e) {}
      if (garde && garde.nom && isFinite(garde.lat) && isFinite(garde.lng)) choisir({ nom: String(garde.nom), lat: +garde.lat, lng: +garde.lng }, false);
      return f;
    }
    const lancer = async function () {
      const pt = lng.toFixed(4) + "," + lat.toFixed(4);
      el.innerHTML = ""; el.appendChild(adresse()); if (map) el.appendChild(zone()); el.appendChild(choisi);
      const att = document.createElement("p"); att.textContent = "Recherche des lieux les plus proches…"; el.appendChild(att);
      // Les 20 plus proches de chaque type, aussi loin qu'il le faut à la campagne.
      const g = function (key, ids, km) { return geoapify(key, "circle:" + pt + "," + km * 1000, COUCHES[key].filter(function (t) { return ids.indexOf(t.id) >= 0; }), 20, pt).then(function (r) { return r.lieux; }); };
      const rep = await Promise.all([
        ecoleProche("Ecole", lat, lng), ecoleProche("Collège", lat, lng), ecoleProche("Lycée", lat, lng), g("universites", ["sup"], 60),
        g("commerces", ["super"], 30), g("commerces", ["boulangerie"], 20), g("sante", ["pharmacie"], 30), g("sante", ["medecin"], 20), g("sante", ["hopital"], 60),
        g("transports", ["train"], 60), g("transports", ["metro", "tram"], 2), g("transports", ["bus"], 3)
      ].map(function (p) { return p.catch(function () { return []; }); }));
      const tous = [].concat.apply([], rep);
      tous.forEach(function (l) { l.m = metres(lat, lng, l.lat, l.lng); });
      tous.sort(function (a, b) { return a.m - b.m; });
      att.remove();
      [["Écoles et études", ["ecole", "college", "lycee", "sup"]], ["Courses et santé", ["super", "boulangerie", "pharmacie", "medecin", "hopital"]], ["Transports", ["metro", "tram", "bus", "train"]]].forEach(function (gr) {
        const choix = gr[1].map(function (id) { return tous.find(function (l) { return l.type.id === id; }); }).filter(Boolean);
        if (!choix.length) return;
        const h = document.createElement("h3"); h.textContent = gr[0]; el.appendChild(h);
        choix.forEach(function (l) { const b = ligne(l); el.appendChild(b); calculer(l, b.querySelector("em")); });
      });
      const p = document.createElement("p");
      p.textContent = "Cliquez sur un lieu pour voir le trajet. Temps estimés à pied et en voiture, sans les bouchons ni le stationnement, depuis le centre de la zone affichée, car l'adresse exacte n'est pas publique. Sources : Éducation nationale, OpenStreetMap via Geoapify, itinéraires IGN.";
      el.appendChild(p);
    };
    if (!("IntersectionObserver" in window)) return lancer();
    const o = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { o.disconnect(); lancer(); } }, { rootMargin: "300px" });
    o.observe(el.parentElement);
  }
  return { attacher: attacher, proximite: proximite };
})();
