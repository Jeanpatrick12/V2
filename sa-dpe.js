/* ═══════════════════════════════════════════════════════════════════
   SANSAGENTS — CALCUL DE L'ÉTIQUETTE DPE 2027 (sans dépendance)
   Électricité : 1 kWh consommé compte 1,7 kWh d'énergie primaire depuis le
   1er janvier 2027 (1,9 en 2026, 2,3 avant) — arrêté du 19 août 2026.
   Les autres énergies comptent pour 1. Les seuils ne changent pas.
   Seuils : arrêté du 31 mars 2021, annexe 5 (version du 25 mars 2024).
   Vérifié sur des DPE réels avec scripts/test-dpe.mjs.
   ═══════════════════════════════════════════════════════════════════ */
(function (root) {
  const COEF_2026 = 1.9, COEF_2027 = 1.7;
  const CLASSES = ["A", "B", "C", "D", "E", "F", "G"];
  // [CEP_a, EGES_a, CEP_b, EGES_b, ... CEP_f, EGES_f] par surface, de 8 à 40 m²
  const SEUILS = {
    8:[146,11,186,16,386,44,505,68,622,90,739,122], 9:[134,11,174,16,355,42,464,65,574,87,685,118],
    10:[124,10,164,15,329,40,428,62,533,84,640,115], 11:[117,10,157,15,311,39,403,61,503,82,607,113],
    12:[112,9,152,14,296,38,381,59,478,81,578,111], 13:[108,9,148,14,283,37,363,58,456,79,554,110],
    14:[104,9,144,14,273,37,348,58,437,78,532,108], 15:[100,8,140,13,263,36,333,56,421,76,514,107],
    16:[97,8,137,13,255,35,325,55,412,76,504,106], 17:[95,8,135,13,248,35,318,55,404,75,496,105],
    18:[92,8,132,13,241,34,311,54,397,75,489,105], 19:[90,8,130,13,235,34,305,54,390,74,482,105],
    20:[88,8,128,13,230,34,300,54,385,74,476,104], 21:[87,8,127,13,225,33,295,53,380,74,471,104],
    22:[85,7,125,12,221,33,291,53,375,73,466,103], 23:[84,7,124,12,217,33,287,53,371,73,462,103],
    24:[82,7,122,12,214,33,284,53,367,73,458,103], 25:[81,7,121,12,210,32,280,52,363,73,454,103],
    26:[80,7,120,12,207,32,277,52,360,72,451,103], 27:[79,7,119,12,204,32,274,52,357,72,447,102],
    28:[78,7,118,12,202,32,272,52,354,72,444,102], 29:[77,7,117,12,199,32,269,52,351,72,442,102],
    30:[76,7,116,12,197,32,267,52,349,72,439,102], 31:[76,7,116,12,195,31,265,51,346,72,437,102],
    32:[75,7,115,12,193,31,263,51,344,71,434,101], 33:[74,7,114,12,191,31,261,51,342,71,432,101],
    34:[74,7,114,12,189,31,259,51,340,71,430,101], 35:[73,7,113,12,188,31,258,51,338,71,428,101],
    36:[72,7,112,12,186,31,256,51,337,71,427,101], 37:[72,7,112,12,185,31,255,51,335,71,425,101],
    38:[71,7,111,12,183,31,253,51,333,71,423,101], 39:[71,7,111,12,182,31,252,51,332,71,422,101],
    40:[70,6,110,11,180,30,250,50,330,70,420,100]
  };

  function seuils(surface, montagne) {
    const s = Math.min(40, Math.max(8, Number(surface) || 40)), lo = Math.floor(s), hi = Math.min(40, lo + 1);
    const t = SEUILS[lo].map(function (v, i) { return v + (SEUILS[hi][i] - v) * (s - lo); });
    if (montagne) { t[8] += 60; t[9] += 10; t[10] += 80; t[11] += 10; }
    return t;
  }
  function rang(valeur, t, decalage) {
    const v = Math.floor(valeur + 1e-6);
    for (let i = 0; i < 6; i++) if (v < t[i * 2 + decalage]) return i;
    return 6;
  }
  // Étiquette = la moins bonne des deux notes (énergie primaire et gaz à effet de serre).
  function classe(cep, eges, surface, montagne) {
    const t = seuils(surface, montagne), e = rang(cep, t, 0), g = rang(eges, t, 1);
    return { classe: CLASSES[Math.max(e, g)], energie: CLASSES[e], climat: CLASSES[g] };
  }

  // Ligne de la base publique de l'ADEME → étiquettes avec 1,9 et 1,7. Renvoie
  // { erreur } quand les données ne permettent pas un calcul sûr : on n'affiche
  // jamais une étiquette devinée.
  function depuisAdeme(r) {
    const surface = Number(r.surface_habitable_logement);
    const eges = Number(r.emission_ges_5_usages_par_m2);
    const ef = Number(r.conso_5_usages_ef);
    if (!/appartement|maison/.test(r.methode_application_dpe || "") || !surface) return { erreur: "immeuble" };
    if (!(eges >= 0) || !(ef > 0)) return { erreur: "incomplet" };
    let elec = 0, total = 0;
    [1, 2, 3].forEach(function (n) {
      const c = Number(r["conso_5_usages_ef_energie_n" + n]) || 0;
      total += c;
      if (r["type_energie_n" + n] === "Électricité") elec += c;
    });
    if (Math.abs(total - ef) > ef * 0.01) return { erreur: "incomplet" };
    const part = elec / ef;
    const montagne = /sup/i.test(r.classe_altitude || "") && ["H1b", "H1c", "H2d"].indexOf(r.zone_climatique) >= 0;
    // La base publie l'énergie primaire avec le coefficient du moment : on le
    // retrouve, puis on convertit (plus précis que de repartir de l'énergie finale).
    const epM2 = Number(r.conso_5_usages_par_m2_ep), epTot = Number(r.conso_5_usages_ep);
    let base = null;
    if (elec < ef * 0.005) base = 1;
    else [COEF_2027, COEF_2026, 2.3].forEach(function (k) { if (Math.abs((epTot - ef) / elec + 1 - k) < 0.04) base = k; });
    if (!base || !(epM2 > 0)) return { erreur: "incomplet" };
    const ep = function (k) { return epM2 * (1 + part * (k - 1)) / (1 + part * (base - 1)); };
    const avant = classe(ep(COEF_2026), eges, surface, montagne), apres = classe(ep(COEF_2027), eges, surface, montagne);
    const fait = String(r.date_etablissement_dpe || "");
    const origine = fait < "2026-01-01" ? classe(ep(2.3), eges, surface, montagne) : fait < "2027-01-01" ? avant : apres;
    return { origine: origine, surface: surface, montagne: montagne, partElec: part, eges: eges, ep2026: ep(COEF_2026), ep2027: ep(COEF_2027),
             avant: avant, apres: apres, gagne: apres.classe < avant.classe };
  }

  // Sans numéro : les deux consommations imprimées sur le DPE (énergie primaire
  // et énergie finale) suffisent à retrouver la part d'électricité.
  function manuel(o) {
    const part = (o.ep / o.ef - 1) / (o.coef - 1);
    if (!(o.ep > 0 && o.ef > 0 && o.eges >= 0 && o.surface > 0) || part < -0.02 || part > 1.03) return { erreur: "incoherent" };
    const p = Math.min(1, Math.max(0, part));
    const ep = function (k) { return o.ep * (1 + p * (k - 1)) / (1 + p * (o.coef - 1)); };
    const f = function (k) { return classe(ep(k), o.eges, o.surface, o.montagne); };
    const avant = f(COEF_2026), apres = f(COEF_2027);
    return { origine: f(o.coef), surface: o.surface, partElec: p, eges: o.eges, ep2026: ep(COEF_2026), ep2027: ep(COEF_2027), avant: avant, apres: apres, gagne: apres.classe < avant.classe };
  }

  root.SADPE = { seuils: seuils, classe: classe, depuisAdeme: depuisAdeme, manuel: manuel, CLASSES: CLASSES };
})(typeof window !== "undefined" ? window : globalThis);
