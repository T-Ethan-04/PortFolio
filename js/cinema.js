// =====================================================================
//  cinema.js — Réglages du rendu « cinéma », les mêmes partout :
//  sur ordinateur ils sont appliqués par rendu_ordinateur.js et effects.js,
//  sur téléphone par rendu_telephone.js et halos.js.
// =====================================================================
export const CINEMA = {
  vignettage: 0.42,   // assombrissement des coins (0 = aucun)
  grain: 0.028,       // grain de pellicule (0 = aucun)
  aberration: 0.0018, // décalage des couleurs sur les bords (0 = aucun ; ordinateur seulement)
};

/** Halo autour des lumières vives : force dans le salon et sur la télé (plus faible : texte plus net), étendue, clarté à partir de laquelle il apparaît. */
export const HALO = { salon: 0.28, tele: 0.14, rayon: 0.45, seuil: 1.05 };

/** Force des effets selon ce qu'on regarde : atténués sur l'écran de la télé, pour la lisibilité. */
export const forces = surTele => (surTele
  ? { vignettage: 0.12, grain: CINEMA.grain * 0.4, aberration: 0 }
  : CINEMA);
