/* ═══════════════════════════════════════════════════════════════════
   SANSAGENTS — POINTS D'INTÉRÊT (4 pages avec carte)
   - Transports, commerces, santé, parcs, supérieur : OpenStreetMap via Geoapify.
   - Écoles, collèges, lycées : annuaire officiel de l'Éducation nationale.
   Un arrêt = un seul point (les quais sont regroupés), avec ses lignes ; les
   lieux sans nom et les activités sans rapport avec la vie quotidienne sont
   écartés. Geoapify compte 1 crédit par tranche de 20 résultats : on ne
   redemande donc pas une zone déjà chargée.
   ═══════════════════════════════════════════════════════════════════ */
window.SAPOI = (function () {
  const COUCHES = {
    transports: [
      { id: "train", nom: "Gare", pl: "gares", couleur: "#1f2937", icone: "ti-train", cat: "public_transport.train" },
      { id: "metro", nom: "Métro", pl: "stations de métro", couleur: "#0b5cad", lettre: "M", cat: "public_transport.subway,public_transport.light_rail" },
      { id: "tram", nom: "Tram", pl: "arrêts de tram", couleur: "#7c3aed", lettre: "T", cat: "public_transport.tram" },
      { id: "bus", nom: "Bus", pl: "arrêts de bus", couleur: "#c27803", icone: "ti-bus", cat: "public_transport.bus", petit: true, maxKm2: 22 }
    ],
    commerces: [
      { id: "super", nom: "Supermarché", pl: "supermarchés", couleur: "#15803d", icone: "ti-shopping-cart", cat: "commercial.supermarket" },
      { id: "marche", nom: "Marché", pl: "marchés", couleur: "#0f766e", icone: "ti-basket", cat: "commercial.marketplace" },
      { id: "boulangerie", nom: "Boulangerie", pl: "boulangeries", couleur: "#b45309", icone: "ti-bread", cat: "commercial.food_and_drink.bakery", petit: true, maxKm2: 22 },
      { id: "epicerie", nom: "Épicerie", pl: "épiceries", couleur: "#4d7c0f", icone: "ti-building-store", cat: "commercial.convenience", petit: true, maxKm2: 22 }
    ],
    sante: [
      { id: "hopital", nom: "Hôpital ou clinique", pl: "hôpitaux et cliniques", couleur: "#be123c", icone: "ti-building-hospital", cat: "healthcare.hospital" },
      { id: "pharmacie", nom: "Pharmacie", pl: "pharmacies", couleur: "#16803c", icone: "ti-pill", cat: "healthcare.pharmacy" },
      { id: "medecin", nom: "Médecin ou centre de santé", pl: "médecins et centres de santé", couleur: "#e0245e", icone: "ti-stethoscope", cat: "healthcare.clinic_or_praxis.general", petit: true },
      { id: "dentiste", nom: "Dentiste", pl: "dentistes", couleur: "#0e7490", icone: "ti-dental", cat: "healthcare.dentist", petit: true }
    ],
    parcs: [{ id: "parc", nom: "Parc ou jardin", pl: "parcs et jardins", couleur: "#2b9e6f", icone: "ti-trees", cat: "leisure.park" }],
    universites: [{ id: "sup", nom: "Enseignement supérieur", pl: "établissements supérieurs", couleur: "#7c3aed", icone: "ti-building-bank", cat: "education.university,education.college" }],
    ecoles: [
      { id: "ecole", nom: "École", pl: "écoles", couleur: "#1e6abf", icone: "ti-school", petit: true },
      { id: "college", nom: "Collège", pl: "collèges", couleur: "#0e7490", lettre: "C" },
      { id: "lycee", nom: "Lycée", pl: "lycées", couleur: "#1e3a8a", lettre: "L" }
    ]
  };
  const KM2_MAX = 130, esc = function (s) { return SA.escapeHtml(String(s)); };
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
      if (!nom || !t || !g) return;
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

  async function ecoles(s, w, n, e) {
    const q = "in_bbox(position," + [s, w, n, e].map(function (x) { return x.toFixed(5); }).join(",") + ") and type_etablissement in ('Ecole','Collège','Lycée') and etat='OUVERT'";
    const d = await json("https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-annuaire-education/exports/json?limit=600&select=" +
      encodeURIComponent("nom_etablissement,type_etablissement,statut_public_prive,ecole_maternelle,ecole_elementaire,voie_generale,voie_technologique,voie_professionnelle,latitude,longitude") + "&where=" + encodeURIComponent(q));
    const T = COUCHES.ecoles, vrai = function (v) { return v === 1 || v === "1"; };
    const lieux = d.filter(function (r) { return r.latitude && r.longitude && r.nom_etablissement; }).map(function (r) {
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
    return { lieux: lieux, complet: d.length < 600 };
  }

  function style() {
    if (document.getElementById("saPoiCss")) return;
    const st = document.createElement("style"); st.id = "saPoiCss";
    st.textContent = ".sapoi{box-sizing:border-box;height:24px;min-width:24px;border-radius:12px;padding:0 4px;display:inline-flex;align-items:center;justify-content:center;color:#fff;font:800 11.5px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.28);white-space:nowrap;position:absolute;left:0;top:0;transform:translate(-50%,-50%)}" +
      ".sapoi i{font-size:13px}.sapoi.p{height:19px;min-width:19px;padding:0 2px;border-width:1.5px}.sapoi.p i{font-size:10.5px}" +
      ".sapoi-pop{font:13px/1.45 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#333}.sapoi-pop b{display:block;font-size:14px;color:#111}" +
      ".sapoi-l{display:inline-block;background:#eef0f3;color:#222;border-radius:5px;padding:1px 6px;margin:4px 4px 0 0;font-weight:700;font-size:12px}" +
      ".sapoi-info{font:500 11.5px/1.45 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#666;margin-top:8px;padding-top:8px;border-top:1px solid #eee;max-width:190px}.sapoi-info:empty{display:none}" +
      ".sapoi-pres{margin-top:14px;border:1px solid #ececef;border-radius:14px;overflow:hidden}.sapoi-pres:empty{display:none}.sapoi-pres h3{font-size:14px;margin:0;padding:13px 16px;background:#fafafa;border-bottom:1px solid #f0f0f2;color:#111}" +
      ".sapoi-li{display:flex;align-items:center;gap:12px;padding:10px 16px;border-bottom:1px solid #f3f3f5;font-size:13.5px;line-height:1.4;color:#222}.sapoi-li .sapoi{position:static;transform:none;box-shadow:none;flex-shrink:0}.sapoi-li span.t{flex:1;min-width:0}.sapoi-li small{display:block;color:#777;font-size:12px}.sapoi-li em{font-style:normal;color:#444;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}" +
      ".sapoi-pres p{margin:0;padding:10px 16px;font-size:11.5px;line-height:1.5;color:#777}";
    st.textContent += ".sapoi-titre{display:flex;align-items:center;gap:6px;width:100%;border:none;background:none;padding:0;margin:0 0 6px;font:700 12.5px/1.3 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#222;cursor:pointer;text-align:left;min-height:28px;white-space:nowrap}@media(max-width:768px){.leaflet-bottom .sapoi-grand{margin-bottom:42px!important}.sapoi-titre{font-size:12px;gap:4px}}.sapoi-titre i{font-size:15px;color:#E84533}.sapoi-titre i:last-child{margin-left:auto;color:#555;transition:transform .15s}.sapoi-plie .sapoi-titre{margin:0}.sapoi-plie .sapoi-titre i:last-child{transform:rotate(180deg)}.sapoi-plie>:not(.sapoi-titre){display:none!important}" +
      ".sapoi-oeil{display:none;align-items:center;gap:6px;width:100%;margin-top:8px;padding:7px 9px;border:1px solid #dcdde1;border-radius:8px;background:#fff;color:#333;font-weight:600;font-size:12px;line-height:1.3;text-align:left;font-family:inherit;cursor:pointer}.sapoi-oeil.oui{display:flex}" +
      ".sapoi-grand{display:flex!important;align-items:center;gap:6px;height:38px;padding:0 13px;border:none;border-radius:10px;background:#fff;color:#222;font:700 12.5px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;box-shadow:0 2px 10px rgba(15,20,25,.25);cursor:pointer}.sapoi-grand i{font-size:17px}.sapoi-grand:hover{color:#E84533}" +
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
      c.lieux.forEach(function (l) {
        if (ids.indexOf(l.type.id) < 0 || !b.contains([l.lat, l.lng])) return;
        if (map.getBounds().contains([l.lat, l.lng])) vus[l.type.id] = (vus[l.type.id] || 0) + 1;
        L.marker([l.lat, l.lng], { icon: L.divIcon({ className: "", html: pastille(l), iconSize: [0, 0] }), title: l.nom, zIndexOffset: l.type.petit ? -200 : 0 })
          .bindPopup(fiche(l), { closeButton: false, offset: [0, -6], autoPan: false }).addTo(c.groupe);
      });
      const liste = COUCHES[key].filter(function (t) { return vus[t.id]; }).map(function (t) { return vus[t.id] + " " + (vus[t.id] > 1 ? t.pl : t.nom.toLowerCase()); });
      const caches = COUCHES[key].filter(function (t) { return ids.indexOf(t.id) < 0; });
      c.texte = (liste.length ? liste.join(", ") : caches.length ? "" : "Aucun résultat ici (" + COUCHES[key][0].pl + ")") + (c.complet ? "" : " (liste partielle, zoomez)") +
        (caches.length ? (liste.length ? ". " : "") + "Zoomez pour voir : " + caches.map(function (t) { return t.pl; }).join(", ") : "");
      dire();
    }
    async function charger(key) {
      const c = actives[key]; if (!c) return;
      const b = map.getBounds(), surface = km2(b);
      if (surface > KM2_MAX) { c.groupe.clearLayers(); c.texte = "Zoomez pour voir les " + COUCHES[key][0].pl; c.types = []; return dire(); }
      const types = COUCHES[key].filter(function (t) { return !t.maxKm2 || surface <= t.maxKm2; }), ids = types.map(function (t) { return t.id; });
      const couvert = c.zone && c.zone.contains(b) && (c.complet || c.surface <= surface) && ids.every(function (i) { return c.charges.indexOf(i) >= 0; });
      c.types = ids;
      if (couvert) return dessiner(key);
      const z = b.pad(0.2), tour = ++c.tour, r = [z.getSouth(), z.getWest(), z.getNorth(), z.getEast()];
      try {
        const res = key === "ecoles" ? await ecoles(r[0], r[1], r[2], r[3])
          : await geoapify(key, "rect:" + [r[1], r[0], r[3], r[2]].map(function (x) { return x.toFixed(5); }).join(","), types, 500);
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
        actives[key] = { groupe: L.layerGroup().addTo(map), lieux: [], charges: [], types: [], tour: 0, texte: "Chargement…", complet: true };
        masquer(false);
        dire();
        if (key === "ecoles") map.attributionControl.addAttribution("Éducation nationale");
        if (map.getZoom() < 14 && avantZoom) { avantZoom(); map.setView(map.getCenter(), 14, { animate: false }); }
        charger(key);
      }
    };
  }

  // Fiche annonce : les lieux les plus proches, calculés depuis le centre de la
  // zone affichée (jamais l'adresse exacte). Chargé seulement quand on y arrive.
  function proximite(el, lat, lng) {
    if (!el) return;
    style();
    const lancer = async function () {
      const pt = lng.toFixed(4) + "," + lat.toFixed(4), cercle = function (m) { return "circle:" + pt + "," + m; }, T = COUCHES;
      const dl = 2 / 111, dg = dl / Math.cos(lat * Math.PI / 180);
      const g = function (key, ids, rayon, n) { return geoapify(key, cercle(rayon), T[key].filter(function (t) { return ids.indexOf(t.id) >= 0; }), n || 20, pt).then(function (r) { return r.lieux; }); };
      const rep = await Promise.all([
        g("transports", ["train"], 10000), g("transports", ["metro", "tram"], 1500), g("transports", ["bus"], 1200),
        ecoles(lat - dl, lng - dg, lat + dl, lng + dg).then(function (r) { return r.lieux; }),
        g("commerces", ["super"], 3000), g("commerces", ["boulangerie"], 2000), g("sante", ["pharmacie"], 3000)
      ].map(function (p) { return p.catch(function () { return []; }); }));
      const tous = [].concat.apply([], rep);
      tous.forEach(function (l) { l.m = metres(lat, lng, l.lat, l.lng); });
      const choix = ["train", "metro", "tram", "bus", "ecole", "college", "lycee", "super", "boulangerie", "pharmacie"].map(function (id) {
        return tous.filter(function (l) { return l.type.id === id; }).sort(function (a, b) { return a.m - b.m; })[0];
      }).filter(Boolean);
      if (!choix.length) return;
      const dist = function (m) { return m < 1000 ? "≈ " + Math.max(100, Math.round(m / 100) * 100) + " m" : "≈ " + (m / 1000).toFixed(1).replace(".", ",") + " km"; };
      el.innerHTML = "<h3>Le plus proche du secteur</h3>" + choix.map(function (l) {
        const plus = [l.type.nom + (l.detail ? " (" + l.detail + ")" : ""), l.lignes.length ? (l.lignes.length > 1 ? "lignes " : "ligne ") + l.lignes.slice(0, 8).join(", ") : ""].filter(Boolean).join(" · ");
        return '<div class="sapoi-li">' + pastille({ type: l.type, lignes: [] }) + '<span class="t">' + esc(l.nom) + "<small>" + esc(plus) + "</small></span><em>" + dist(l.m) + "</em></div>";
      }).join("") + "<p>Distances à vol d'oiseau depuis le centre de la zone affichée, car l'adresse exacte n'est pas publique. Sources : annuaire de l'Éducation nationale pour les écoles, OpenStreetMap via Geoapify pour le reste. À vérifier sur place.</p>";
    };
    if (!("IntersectionObserver" in window)) return lancer();
    const o = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { o.disconnect(); lancer(); } }, { rootMargin: "300px" });
    o.observe(el.parentElement);
  }
  return { attacher: attacher, proximite: proximite };
})();
