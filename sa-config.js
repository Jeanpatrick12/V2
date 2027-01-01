// sa-config.js — Remplissez les deux lignes ci-dessous
// (copiées depuis Supabase > Project Settings > API)
window.SA_CONFIG = {
  url:     "https://hnbxkiazozknxfhcplaw.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYnhraWF6b3prbnhmaGNwbGF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIzNzczNzUsImV4cCI6MjA5Nzk1MzM3NX0.P5DQEmtb1ie_cbNP_ESC3UDNHMAPTxU8byFWHtRLd-Q",
  // Cle API Geoapify (gratuite) : utilisee pour afficher les points d'interet
  // (ecoles, commerces, transports...) sur la carte des annonces.
  geoapifyKey: "ec26545074284f04a8a5f940f25eaa1f",
  // IBAN du compte SansAgents pour le reglement des commissions par virement
  // (affiche et copie depuis accord.html). A REMPLIR avec le vrai IBAN.
  iban: "FR76 XXXX XXXX XXXX XXXX XXXX XXX",
  // Offre de lancement : toute annonce publiee AVANT cette date est
  // definitivement exoneree de la commission de 1%, meme si la vente se
  // conclut apres cette date. Format AAAA-MM-JJ.
  // Regle imperative : cette date ne peut etre que reportee (repoussee dans
  // le temps), jamais avancee. Un utilisateur qui a publie sous l'offre de
  // lancement doit pouvoir en beneficier quoi qu'il arrive.
  //
  // Fin de l'offre : rien a modifier ailleurs dans le code. Une fois cette
  // date passee, tout le site (textes "0%", bandeau, tableau de prix, FAQ...)
  // repasse automatiquement a l'affichage normal a 1% - c'est deja pilote
  // par cette seule valeur (voir SA.isLaunchFree() dans sa-shared.js).
  commissionFreeUntil: "2028-06-01",
  // Mise en avant payante des annonces ("Mettre en avant" dans mes-annonces) :
  // desactivee pour le moment, le temps d'avoir assez de trafic pour que ce
  // soit interessant pour les vendeurs/loueurs. Remettre a true pour
  // reactiver le bouton partout (desktop + mobile + section admin) sans
  // aucun autre changement de code.
  boostsEnabled: false,
  // Lien de soutien libre au projet (page a-propos). Vide = le bloc reste cache.
  // Doit commencer par https://
  soutienUrl: ""
};
