// =====================================================================
//  cheveux.js — Coupe de cheveux en volume (mi-long dégradé).
//
//  Dans le fichier du personnage, les cheveux sont peints sur le crâne : vue de dos, la tête a la forme
//  d'un œuf. Ici, de vrais cheveux sont posés par-dessus. La zone des cheveux peints est repérée sur
//  l'image de la tête, puis coiffée :
//   - un « fond » sombre, décollé du crâne, donne le volume de la coupe ;
//   - des milliers de mèches fines poussent du crâne, groupées en touffes : longues et texturées sur le
//     dessus (relevées au-dessus du front, ramenées vers l'arrière), puis de plus en plus courtes en
//     descendant derrière la tête et sur les côtés.
//  Là où les cheveux sont très courts (bas des côtés, nuque), on voit la coupe courte de la photo, avec sa
//  nuque naturelle : les mèches s'y fondent peu à peu (même teinte, mêmes reflets), et la photo est ombrée
//  sous les cheveux longs, de moins en moins vers le bas. Il n'y a donc pas de limite visible entre les deux.
//
//  ► Pour changer la coupe, modifie uniquement l'objet COUPE ci-dessous. Longueurs en mètres.
// =====================================================================
import * as THREE from 'three';

export const COUPE = {
  // --- longueur des cheveux (m) ---
  devant: 0.042,         // mèche de devant, relevée au-dessus du front
  dessus: 0.070,         // dessus de la tête, ramené vers l'arrière
  couronne: 0.055,       // arrière du dessus
  coins: 0.040,          // passage entre le dessus long et les côtés courts
  cotes: 0.011,          // haut des côtés
  bas: 0.005,            // près des oreilles et de la nuque
  bord: 0.0045,          // tout au bord de la chevelure : mèches très courtes qui adoucissent la limite avec les cheveux peints
  // --- arrière de la tête : du dessus jusqu'à la nuque, les cheveux raccourcissent régulièrement (hauteurs en m, par rapport aux yeux) ---
  dosHaut: 0.085,        // au-dessus de cette hauteur, la longueur de l'arrière du dessus ; en dessous, elle diminue peu à peu (pas de « marche »)
  dosBas: -0.040,        // ... jusqu'à la longueur `bas`, atteinte à cette hauteur derrière les oreilles (-0.05 = bas des oreilles)
  creuxNuque: 0.020,     // au milieu de la nuque, les cheveux descendent plus bas que derrière les oreilles, de cette hauteur (m) : pas de limite horizontale, « au bol »
  nuque: -0.060,         // sous cette hauteur, plus de mèches : on voit la coupe courte de la photo et sa nuque naturelle. null = mèches jusqu'au bord
  nuqueFondu: 0.055,     // hauteur du dégradé au-dessus : les mèches y deviennent peu à peu plus courtes et plus rares (m)
  calmeDos: 0.7,         // désordre gardé à l'arrière de la tête (1 = autant que sur le dessus) : les cheveux y tombent plus sagement
  // --- pattes (devant les oreilles) ---
  pattes: 0.004,          // devant l'oreille, les cheveux s'arrêtent à cette hauteur (m, par rapport aux yeux ; 0.004 = haut de l'oreille, donc pas de pattes). null = laisser les pattes de la photo
  pattesFondu: 0.016,     // hauteur du dégradé au-dessus de cette ligne (m)
  inegal: 0.15,          // longueurs un peu inégales d'un endroit à l'autre (0 = coupe au cordeau)
  inegalTouffes: 0.3,    // mèches longues de longueurs inégales : donne le dessus « texturé »

  // --- où s'arrête le dessus long (degrés : 90 = sommet du crâne, 0 = au-dessus des oreilles) ---
  ligne: 40,             // hauteur où commence le dessus long, sur les côtés
  fondu: 14,             // largeur du passage du long au court
  ligneFloue: 9,         // cette limite ondule un peu autour de la tête (degrés) : pas de coupe « au bol »
  front: 26,             // au-dessus du front, le long commence dès la racine des cheveux (degrés gagnés)
  arriere: 34,           // derrière la tête, le coiffage du dessus descend plus bas (degrés gagnés)

  // --- coiffage, selon l'endroit : mèche de devant, dessus, arrière du dessus, passage, arrière de la tête, côtés ---
  racine: { devant: 60, dessus: 66, couronne: 42, coins: 48, dos: 26, cotes: 18 },       // angle de la racine au-dessus du crâne (degrés) : donne le volume
  pointe: { devant: 6,  dessus: -6, couronne: -4, coins: -4, dos: 0, cotes: 3 },         // angle de la pointe (degrés) : négatif, la mèche revient se poser sur la tête
  couche: { devant: 1.2, dessus: 2.4, couronne: 2.4, coins: 2.4, dos: 2, cotes: 1.5 },   // plus grand = la mèche se couche plus tôt dans le sens du peigne
  debout: { devant: 0.5,  dessus: 0.3, couronne: 0, coins: 0.15, dos: 0, cotes: 0 },      // 0 = la racine monte perpendiculairement au crâne, 1 = à la verticale
  versBas: 0.7,          // sur les côtés, les cheveux partent vers l'arrière et vers le bas
  ecarte: 0.25,          // sur le dessus, ils s'écartent un peu du milieu
  raie: 0.12,            // dessus peigné un peu vers la gauche du personnage (négatif : vers la droite)
  ondule: 0.3,           // le sens du peigne varie doucement d'un endroit à l'autre (radians) : coiffure moins sage

  // --- mèches ---
  brins: 13000,          // nombre de cheveux dessinés
  densiteLong: 0.75,     // les cheveux longs se recouvrent : il en faut moins
  largeur: 0.0013,       // largeur d'un cheveu dessiné, à la racine (m)
  pointe1: 0.55,         // largeur de sa pointe par rapport à la racine
  grosseur: 1.1,         // jamais plus fin que ce nombre de pixels (sinon l'image fourmille)
  touffe: 0.008,         // taille d'une touffe de cheveux courts (m)
  touffeLongue: 0.011,   // taille moyenne d'une mèche de cheveux longs (m)
  serre: 0.4,            // les pointes d'une mèche longue se resserrent (0 = cheveux parallèles)
  fou: 0.3,              // désordre : écart de direction d'une mèche à l'autre (radians)
  frise: 0.09,           // écart propre à chaque cheveu, en part de sa longueur
  fond: 0.45,            // sous les cheveux courts : épaisseur du fond sombre, en part de leur longueur
  photo: [0.004, 0.018], // en dessous de la première longueur (m), on voit la coupe courte de la photo ; au-dessus de la seconde, les mèches ont toute leur teinte
  fondCourt: [0.007, 0.016], // le fond sombre n'existe que sous les mèches assez longues : il apparaît entre ces deux longueurs (m)
  degrade: 0.050,        // sous les cheveux longs, la coupe courte de la photo est ombrée sur cette hauteur (m), de moins en moins vers le bas : dégradé, sans limite nette
  ombre: 0.5,            // clarté de la photo tout en haut de ce dégradé, juste sous les cheveux longs (1 = pas d'ombre)
  fondLong: 0.5,         // sous les cheveux longs : hauteur du fond, en part de la hauteur des mèches

  // --- couleur et reflets ---
  clarte: 4.2,           // clarté des mèches par rapport aux cheveux peints
  gris: 0.5,             // teinte moins rousse que celle du dessin (0 = teinte du dessin, 1 = gris)
  nuance: 0.6,           // écart de clarté d'une mèche à l'autre
  racines: 0.5,          // clarté des racines par rapport aux pointes (ombre entre les cheveux)
  fondSombre: 0.6,       // clarté du fond par rapport aux cheveux peints
  rugosite: 0.6,
  enveloppe: 0,          // la lumière contourne un peu la chevelure (0 = ombre franche ; au-delà, l'ombre de la tête peut faire des taches)
  reflet: 0.10,          // reflet soyeux le long des cheveux (0 = mat)
  finesseReflet: 20,     // plus grand = reflet plus étroit
  refletAmbiance: 0.15,  // part gardée du reflet de la pièce (sinon liseré clair sur les bords)
  refletSansOmbres: 0.25, // en qualité basse (sans ombres), le soleil traverse les murs : part gardée de son reflet, sinon des plaques blanches
};

const S = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, DEG = Math.PI / 180;

/**
 * Ovale qui épouse au mieux un nuage de points du crâne (x = gauche, y = haut, z = avant, en mètres) :
 * a·x² + b·y² + c·z² + d·y + e·z = 1, par moindres carrés. Renvoie son centre et ses demi-axes, ou null.
 */
function ajusterOvale(points) {
  const A = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0, 0, 0]);
  for (const [x, y, z] of points) {
    const f = [100 * x * x, 100 * y * y, 100 * z * z, 10 * y, 10 * z];       // en décimètres : calcul mieux conditionné
    for (let i = 0; i < 5; i++) { A[i][5] += f[i]; for (let j = 0; j < 5; j++) A[i][j] += f[i] * f[j]; }
  }
  for (let c = 0; c < 5; c++) {
    let pivot = c;
    for (let l = c + 1; l < 5; l++) if (Math.abs(A[l][c]) > Math.abs(A[pivot][c])) pivot = l;
    if (Math.abs(A[pivot][c]) < 1e-12) return null;
    [A[c], A[pivot]] = [A[pivot], A[c]];
    for (let l = 0; l < 5; l++) if (l !== c) { const f = A[l][c] / A[c][c]; for (let q = c; q < 6; q++) A[l][q] -= f * A[c][q]; }
  }
  const [a, b, c, d, e] = A.map((l, i) => l[5] / l[i]);
  if (!(a > 0 && b > 0 && c > 0)) return null;
  const k = 1 + d * d / (4 * b) + e * e / (4 * c);
  if (!(k > 0)) return null;
  const axes = [Math.sqrt(k / a) / 10, Math.sqrt(k / b) / 10, Math.sqrt(k / c) / 10], centre = [0, -d / (2 * b) / 10, -e / (2 * c) / 10];
  return axes.every(v => v > 0.05 && v < 0.16) ? { centre, axes } : null;
}

/** Suite de nombres au hasard, toujours la même : la coupe est identique à chaque chargement. */
function suiteHasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------
//  Repérage des cheveux peints sur l'image de la tête
// ---------------------------------------------------------------------
/**
 * Zone sombre de l'image reliée aux points donnés (pris sur le haut du crâne) : les sourcils, les yeux
 * ou la barbe, qui ne touchent pas les cheveux, n'en font pas partie. Renvoie un masque adouci
 * (0 = peau, 1 = cheveux) et la teinte moyenne des cheveux, ou null si l'image est illisible.
 */
function lireCheveuxPeints(texture, graines) {
  const N = 512;
  let d;
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(texture.image, 0, 0, N, N);
    d = g.getImageData(0, 0, N, N).data;
  } catch { return null; }   // image compressée ou protégée : pas de coupe en volume
  const lum = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) lum[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
  const pixel = ([u, v]) => clamp(Math.floor((texture.flipY ? 1 - v : v) * N), 0, N - 1) * N + clamp(Math.floor(u * N), 0, N - 1);
  // seuil : entre la clarté des cheveux (aux points donnés) et celle de la peau
  const aux = graines.map(pixel).map(i => lum[i]).sort((a, b) => a - b);
  const seuil = clamp(aux[Math.floor(aux.length / 2)] * 2.6, 60, 110);
  const pris = new Uint8Array(N * N), pile = [];
  for (const g of graines) { const i = pixel(g); if (lum[i] < seuil && !pris[i]) { pris[i] = 1; pile.push(i); } }
  if (!pile.length) return null;
  while (pile.length) {
    const i = pile.pop(), x = i % N, y = (i - x) / N;
    if (x > 0 && !pris[i - 1] && lum[i - 1] < seuil) { pris[i - 1] = 1; pile.push(i - 1); }
    if (x < N - 1 && !pris[i + 1] && lum[i + 1] < seuil) { pris[i + 1] = 1; pile.push(i + 1); }
    if (y > 0 && !pris[i - N] && lum[i - N] < seuil) { pris[i - N] = 1; pile.push(i - N); }
    if (y < N - 1 && !pris[i + N] && lum[i + N] < seuil) { pris[i + N] = 1; pile.push(i + N); }
  }
  // teinte moyenne, en lumière réelle (sans le fond noir autour du dessin)
  const lin = v => Math.pow(v / 255, 2.2), s = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < N * N; i++) if (pris[i] && lum[i] > 6) { s[0] += lin(d[4 * i]); s[1] += lin(d[4 * i + 1]); s[2] += lin(d[4 * i + 2]); n++; }
  if (!n) return null;
  // bord adouci : deux passes de moyenne glissante, sur R points de chaque côté
  const adoucir = (src, R) => {
    const m = Float32Array.from(src), tmp = new Float32Array(N * N);
    for (let passe = 0; passe < 2; passe++) {
      for (let y = 0; y < N; y++) {
        let a = 0;
        for (let x = -R; x <= R; x++) a += m[y * N + clamp(x, 0, N - 1)];
        for (let x = 0; x < N; x++) { tmp[y * N + x] = a / (2 * R + 1); a += m[y * N + clamp(x + R + 1, 0, N - 1)] - m[y * N + clamp(x - R, 0, N - 1)]; }
      }
      for (let x = 0; x < N; x++) {
        let a = 0;
        for (let y = -R; y <= R; y++) a += tmp[clamp(y, 0, N - 1) * N + x];
        for (let y = 0; y < N; y++) { m[y * N + x] = a / (2 * R + 1); a += tmp[clamp(y + R + 1, 0, N - 1) * N + x] - tmp[clamp(y - R, 0, N - 1) * N + x]; }
      }
    }
    return m;
  };
  const m = adoucir(pris, 5);
  const large = adoucir(pris, 13);     // très adouci : vaut 0,5 au bord de la chevelure et 1 à trois centimètres à l'intérieur
  const teinte = new THREE.Color(s[0] / n, s[1] / n, s[2] / n);
  // clarté adoucie du dessin (hors fond noir) : sombre là où les cheveux sont denses, plus claire dans le dégradé vers la peau
  const flou = (src, poids) => {
    const a = Float32Array.from(src), pa = Float32Array.from(poids), b = new Float32Array(N * N), pb = new Float32Array(N * N), Q = 4;
    for (let passe = 0; passe < 2; passe++) {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let sv = 0, sp = 0;
        for (let k = -Q; k <= Q; k++) { const j = y * N + clamp(x + k, 0, N - 1); sv += a[j]; sp += pa[j]; }
        b[y * N + x] = sv; pb[y * N + x] = sp;
      }
      for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
        let sv = 0, sp = 0;
        for (let k = -Q; k <= Q; k++) { const j = clamp(y + k, 0, N - 1) * N + x; sv += b[j]; sp += pb[j]; }
        a[y * N + x] = sv / (2 * Q + 1) ** 2; pa[y * N + x] = sp / (2 * Q + 1) ** 2;
      }
    }
    for (let i = 0; i < N * N; i++) a[i] = pa[i] > 1e-4 ? a[i] / pa[i] : 255;
    return a;
  };
  const dessin = new Float32Array(N * N), lumDessin = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { dessin[i] = lum[i] > 6 ? 1 : 0; lumDessin[i] = dessin[i] * lum[i]; }
  const doux = flou(lumDessin, dessin);
  const auCoeur = graines.map(pixel).map(i => doux[i]).sort((a, b) => a - b), coeur = auCoeur[Math.floor(auCoeur.length / 2)];
  /** Valeur d'une carte en un point de l'image (interpolée). */
  const lireCarte = carte => (u, v) => {
    const x = clamp(u * N - 0.5, 0, N - 1.001), y = clamp((texture.flipY ? 1 - v : v) * N - 0.5, 0, N - 1.001);
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, k = y0 * N + x0;
    return lerp(lerp(carte[k], carte[k + 1], fx), lerp(carte[k + N], carte[k + N + 1], fx), fy);
  };
  const lire = lireCarte(m), lireDoux = lireCarte(doux), lireLarge = lireCarte(large);
  /** 1 là où les cheveux peints sont denses, 0 là où ils se fondent dans la peau. */
  const plein = (u, v) => 1 - S(lireDoux(u, v), lerp(coeur, seuil, 0.25), seuil);
  /** 0 au bord de la chevelure, 1 loin à l'intérieur. */
  const dedans = (u, v) => S(lireLarge(u, v), 0.5, 0.97);
  return { lire, plein, dedans, teinte, seuil, clarteTeinte: 0.2126 * teinte.r + 0.7152 * teinte.g + 0.0722 * teinte.b };
}

/** Moyenne glissante d'un tableau w × h, sur R points de chaque côté, répétée `passes` fois (bords prolongés). */
function lisser(src, w, h, R, passes = 1) {
  let a = Float32Array.from(src);
  const b = new Float32Array(w * h), k = 1 / (2 * R + 1);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let t = 0;
      for (let x = -R; x <= R; x++) t += a[o + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) { b[o + x] = t * k; t += a[o + clamp(x + R + 1, 0, w - 1)] - a[o + clamp(x - R, 0, w - 1)]; }
    }
    for (let x = 0; x < w; x++) {
      let t = 0;
      for (let y = -R; y <= R; y++) t += b[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) { a[y * w + x] = t * k; t += b[clamp(y + R + 1, 0, h - 1) * w + x] - b[clamp(y - R, 0, h - 1) * w + x]; }
    }
  }
  return a;
}

/**
 * Efface des cheveux peints sur l'image de la tête. `zones` : un tableau de poids par sommet pour chaque endroit à
 * nettoyer (1 = à effacer, 0 = à garder). Dans chaque zone, les points plus sombres que la peau voisine prennent sa
 * couleur ; la peau déjà claire n'est pas touchée. L'image du matériau est remplacée par la copie retouchée.
 */
function effacerCheveuxPeints(texture, geometrie, zones, seuil) {
  const img = texture.image, W = img.width, H = img.height, UV = geometrie.attributes.uv, idx = geometrie.index.array;
  if (!W || !H) return false;
  const MARGE = 96, retouches = [];
  for (const poids of zones) {
    // triangles concernés et place qu'ils occupent dans l'image
    const tris = [];
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      if (poids[a] <= 0.003 && poids[b] <= 0.003 && poids[c] <= 0.003) continue;
      tris.push(a, b, c);
      for (const i of [a, b, c]) {
        const px = UV.getX(i) * W, py = (texture.flipY ? 1 - UV.getY(i) : UV.getY(i)) * H;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
    }
    if (!tris.length) continue;
    x0 = clamp(Math.floor(x0) - MARGE, 0, W - 1); y0 = clamp(Math.floor(y0) - MARGE, 0, H - 1);
    x1 = clamp(Math.ceil(x1) + MARGE, 1, W); y1 = clamp(Math.ceil(y1) + MARGE, 1, H);
    const w = x1 - x0, h = y1 - y0;
    if (w < 8 || h < 8 || w * h > 1.5e6) continue;             // zone anormalement grande : image dépliée autrement, on n'y touche pas
    // poids de chaque point de l'image (interpolé dans chaque triangle)
    let zone = new Float32Array(w * h);
    const couvert = new Float32Array(w * h);
    for (let t = 0; t < tris.length; t += 3) {
      const q = [0, 1, 2].map(j => { const i = tris[t + j]; return [UV.getX(i) * W - x0, (texture.flipY ? 1 - UV.getY(i) : UV.getY(i)) * H - y0, poids[i]]; });
      const [[ax, ay, aw], [bx, by, bw], [cx, cy, cw]] = q;
      const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(den) < 1e-9) continue;
      const xa = clamp(Math.floor(Math.min(ax, bx, cx)) - 1, 0, w - 1), xb = clamp(Math.ceil(Math.max(ax, bx, cx)) + 1, 0, w - 1);
      const ya = clamp(Math.floor(Math.min(ay, by, cy)) - 1, 0, h - 1), yb = clamp(Math.ceil(Math.max(ay, by, cy)) + 1, 0, h - 1);
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        const px = x + 0.5 - cx, py = y + 0.5 - cy;
        const l1 = ((by - cy) * px + (cx - bx) * py) / den, l2 = ((cy - ay) * px + (ax - cx) * py) / den, l3 = 1 - l1 - l2;
        if (l1 < -0.06 || l2 < -0.06 || l3 < -0.06) continue;
        const v = clamp(l1, 0, 1) * aw + clamp(l2, 0, 1) * bw + clamp(l3, 0, 1) * cw, k = y * w + x;
        if (v > zone[k]) zone[k] = Math.min(v, 1);
        couvert[k] = 1;
      }
    }
    // la zone déborde de quelques points là où le dépliage de l'image s'arrête (sinon un liseré sombre resterait), puis ses limites sont adoucies
    const zl = lisser(zone, w, h, 3, 1), cl = lisser(couvert, w, h, 3, 1);
    for (let k = 0; k < w * h; k++) if (!couvert[k] && cl[k] > 1e-3) zone[k] = Math.min(1, zl[k] / cl[k]);
    zone = lisser(zone, w, h, 2, 1);
    // l'image, à cet endroit
    let im;
    try {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const c2 = cv.getContext('2d', { willReadFrequently: true });
      c2.drawImage(img, x0, y0, w, h, 0, 0, w, h);
      im = c2.getImageData(0, 0, w, h);
    } catch { return false; }
    const d = im.data, lum = new Float32Array(w * h), peau = new Float32Array(w * h);
    let sp = 0; const moy = [0, 0, 0];
    for (let k = 0; k < w * h; k++) {
      lum[k] = 0.299 * d[4 * k] + 0.587 * d[4 * k + 1] + 0.114 * d[4 * k + 2];
      peau[k] = zone[k] < 0.02 ? S(lum[k], seuil, seuil * 1.3) : 0;             // peau sûre : hors de la zone, et assez claire
      sp += peau[k]; for (let c = 0; c < 3; c++) moy[c] += d[4 * k + c] * peau[k];
    }
    if (sp < 50) continue;                                       // pas de peau autour : on ne sait pas quoi mettre
    for (let c = 0; c < 3; c++) moy[c] /= sp;
    // couleur de la peau voisine, propagée dans la zone : de près d'abord, de plus loin là où il n'y a pas de peau proche
    // (calculée un point sur deux : elle varie très lentement, et le chargement reste court)
    const w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2), n2 = w2 * h2;
    const dn0 = new Float32Array(n2), nm0 = [0, 1, 2].map(() => new Float32Array(n2)), dansZone = new Uint8Array(n2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x, k2 = (y >> 1) * w2 + (x >> 1), q = peau[k];
      if (zone[k] > 0.003) dansZone[k2] = 1;
      if (q > 0) { dn0[k2] += q * 0.25; for (let c = 0; c < 3; c++) nm0[c][k2] += d[4 * k + c] * q * 0.25; }
    }
    const fond = [0, 1, 2].map(c => new Float32Array(n2).fill(moy[c]));
    for (const R of [24, 12, 5]) {
      const dn = lisser(dn0, w2, h2, R, 3), nm = nm0.map(a => lisser(a, w2, h2, R, 3));
      for (let k2 = 0; k2 < n2; k2++) {
        if (!dansZone[k2] || dn[k2] < 1e-4) continue;
        const f = S(dn[k2], 0.03, 0.25);
        for (let c = 0; c < 3; c++) fond[c][k2] = lerp(fond[c][k2], nm[c][k2] / dn[k2], f);
      }
    }
    // remplacement des points sombres (cheveux, barbe naissante), un peu élargi autour de chacun
    const a = new Float32Array(w * h);
    for (let k = 0; k < w * h; k++) {
      if (zone[k] <= 0.003) continue;
      const x = k % w, k2 = (((k - x) / w) >> 1) * w2 + (x >> 1);
      const lf = 0.299 * fond[0][k2] + 0.587 * fond[1][k2] + 0.114 * fond[2][k2];
      a[k] = zone[k] * (1 - S(lum[k] / Math.max(lf, 1), 0.82, 0.98));
    }
    const autour = lisser(a, w, h, 1, 1);
    let touches = 0;
    for (let k = 0; k < w * h; k++) {
      const f = Math.max(a[k], Math.min(1, autour[k] * 1.6) * Math.min(1, zone[k] * 4));
      if (f <= 0.004) continue;
      touches++;
      const xl = k % w, yl = (k - xl) / w, k2 = (yl >> 1) * w2 + (xl >> 1), x = xl + x0, y = yl + y0;
      // grain de peau : la couleur propagée est lisse, on lui rend de petites variations
      const g1 = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, g2 = Math.sin(Math.floor(x / 5) * 39.346 + Math.floor(y / 5) * 11.135) * 24634.6345;
      const grain = 1 + 0.03 * ((g1 - Math.floor(g1)) * 2 - 1) + 0.018 * ((g2 - Math.floor(g2)) * 2 - 1);
      for (let c = 0; c < 3; c++) d[4 * k + c] = clamp(Math.round(lerp(d[4 * k + c], fond[c][k2] * grain, f)), 0, 255);
    }
    if (touches) retouches.push({ im, x0, y0 });
  }
  if (!retouches.length) return false;
  const tout = document.createElement('canvas'); tout.width = W; tout.height = H;
  const ct = tout.getContext('2d');
  ct.drawImage(img, 0, 0);
  for (const r of retouches) ct.putImageData(r.im, r.x0, r.y0);
  texture.image = tout; texture.needsUpdate = true;
  return true;
}

// ---------------------------------------------------------------------
//  Dessin des cheveux (ajouts au matériau standard)
// ---------------------------------------------------------------------
const GLSL_SOMMET_DEBUT = /* glsl */`
  attribute vec4 brin;      // xyz : direction du cheveu ; w : demi-largeur de la mèche (0 pour le fond)
  attribute vec4 parm;      // x : place le long de la mèche (0 racine, 1 pointe), ou part visible du fond ; y : bord (-1 ou 1), ou assombrissement du fond au-dessus du front ; z : hasard + part de cheveux pleins ; w : profondeur dans la chevelure
  uniform float uPixel;     // angle couvert par un pixel
  uniform vec4 uBrins;      // grosseur mini (pixels), clarté du fond, lumière enveloppante, reflet d'ambiance
  varying vec3 vBrin;
  varying vec4 vParm;
  varying vec2 vCouv;       // x : part du pixel couverte (mèche plus fine qu'un pixel) ; y : 1 pour le fond
`;
// La mèche est un ruban qui se tourne toujours vers la caméra ; trop fine, elle garde la largeur d'un pixel et devient transparente.
const GLSL_SOMMET_RUBAN = /* glsl */`
  vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );
  {
    vec3 brinObjet = brin.xyz;
    #ifdef USE_SKINNING
      brinObjet = vec4( skinMatrix * vec4( brinObjet, 0.0 ) ).xyz;
    #endif
    vec3 tV = ( modelViewMatrix * vec4( brinObjet, 0.0 ) ).xyz;
    float echelleMonde = length( tV );
    tV = echelleMonde > 1e-6 ? tV / echelleMonde : vec3( 0.0, 1.0, 0.0 );
    vBrin = tV;
    vParm = parm;
    vCouv = vec2( 1.0, 1.0 );
    if ( brin.w > 0.0 ) {
      vec3 cote = cross( tV, normalize( -mvPosition.xyz ) );
      float lc = length( cote );
      cote = lc > 1e-3 ? cote / lc : vec3( 1.0, 0.0, 0.0 );
      float demi = brin.w * echelleMonde;
      float mini = 0.5 * uBrins.x * uPixel * max( 0.01, -mvPosition.z );
      float large = max( demi, mini );
      vCouv = vec2( demi / large, 0.0 );
      mvPosition.xyz += cote * ( large * parm.y );
    }
  }
  gl_Position = projectionMatrix * mvPosition;
`;
const GLSL_FRAGMENT_DEBUT = /* glsl */`
  uniform float uLisse;     // 1 : bords fondus (lissage des contours actif)
  uniform float uPleine;    // part du pixel qu'une mèche doit couvrir pour garder ses bords fondus (0 : toutes les gardent)
  uniform float uSoleil;    // part gardée du reflet du soleil et des spots (1 quand les ombres sont calculées)
  uniform float uRugosite;  // rugosité des mèches (celle de la tête vient de son image)
  uniform vec4 uBrins;
  uniform vec4 uAspect;     // nuance, racines, reflet, finesse du reflet
  uniform vec3 uTeinte;
  uniform float uClarteTeinte;
  varying vec3 vBrin;
  varying vec4 vParm;
  varying vec2 vCouv;
  vec3 gBrin;               // direction du cheveu, vue de la caméra
  vec3 gReflet;             // couleur et force du reflet pour cette mèche
  float gPeint;             // 0 : éclairé comme des cheveux ; 1 : comme les cheveux peints sur la tête (là où les mèches se fondent dans la photo)
  float gOmbre;             // ombre des cheveux longs, la même que sur la photo de la tête (1 = aucune)
`;
const GLSL_FRAGMENT_COULEUR = /* glsl */`
  {
    float clarteCarte = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
    float alea = floor( vParm.z ) / 250.0, plein = saturate( ( fract( vParm.z ) - 0.02 ) / 0.96 );
    float a = 1.0, ombre = uBrins.y;
    if ( vCouv.y > 0.5 ) {
      // fond : il s'efface en douceur là où il rejoint le crâne et là où les cheveux sont courts, pour laisser voir les cheveux peints sans ligne nette
      a = smoothstep( 0.0006, 0.002, vParm.w ) * vParm.x;
      float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      if ( uLisse > 0.5 ) { if ( a < 0.999 ) a = clamp( a + ( grain - 0.5 ) * 0.2, 0.0, 1.0 ); if ( a < 0.02 ) discard; }
      else { if ( a < 0.04 + 0.92 * grain ) discard; a = 1.0; }              // sans lissage : points gardés ou non, en trame fine
      ombre = mix( 1.0, uBrins.y, vParm.y );                                    // au-dessus du front : plus sombre que la couleur peinte, sauf là où il touche le crâne
      diffuseColor.rgb *= ombre;
      // sous les cheveux longs, le fond prend la teinte des mèches, dans l'ombre
      float sousLong = smoothstep( 0.004, 0.012, vParm.w ) * plein;
      diffuseColor.rgb = mix( diffuseColor.rgb, uTeinte * uAspect.y * 0.6, sousLong );
      // ailleurs, il reçoit la même ombre que la photo de la tête : là où il s'arrête, il a exactement sa couleur
      gOmbre = mix( vColor.r, 1.0, sousLong );
    } else {
      gOmbre = vColor.r;
      float bord = 1.0 - smoothstep( 0.5, 1.0, abs( vParm.y ) );
      float pointe = 1.0 - smoothstep( 0.84, 1.0, vParm.x );
      a = vCouv.x * bord * pointe;
      if ( uLisse > 0.5 && vCouv.x >= uPleine * ( 0.8 + 0.4 * fract( alea * 17.77 ) ) ) { if ( a < 0.04 ) discard; }
      else { if ( a < 0.12 + 0.6 * fract( alea * 7.13 ) ) discard; a = 1.0; }      // sans lissage, ou mèche trop fine : elle est gardée ou non, sans clignoter
      ombre = mix( uAspect.y, 1.0, smoothstep( 0.0, 0.9, vParm.w ) );                // les racines sont dans l'ombre des cheveux voisins
      vec3 teinte = uTeinte * mix( 1.0, clamp( clarteCarte / uClarteTeinte, 0.7, 1.4 ), 0.5 ) * ( 1.0 + uAspect.x * ( alea - 0.5 ) * 2.0 ) * ombre;
      diffuseColor.rgb = mix( diffuseColor.rgb, teinte, plein );                     // dans le dégradé, la mèche prend la couleur peinte à son pied
      ombre *= plein;
    }
    diffuseColor.a = a;
    gPeint = 1.0 - plein;
    gBrin = normalize( vBrin );
    gReflet = mix( vec3( 1.0 ), uTeinte / max( dot( uTeinte, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-4 ), 0.4 ) * uAspect.z * ombre * ( 0.5 + alea );
  }
`;
// Reflet le long des cheveux (Kajiya-Kay) à la place du reflet « surface lisse », et lumière qui contourne un peu la chevelure.
const GLSL_REFLET = /* glsl */`
  {
    vec3 demi = normalize( directLight.direction + geometryViewDir );
    float tH = dot( gBrin, demi );
    float lobe = pow( max( 0.0, 1.0 - tH * tH ), 0.5 * uAspect.w );
    float eclaire = smoothstep( 0.0, 0.35, dot( geometryNormal, directLight.direction ) );   // rien à contre-jour : l'ombre de la tête y est imprécise
    reflectedLight.directSpecular += directLight.color * eclaire * lobe * gReflet * uSoleil * ( 1.0 - gPeint );
    reflectedLight.directSpecular += gPeint * irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
  }
`;
const GLSL_DIFFUS = /* glsl */`
  {
    float enveloppe = saturate( ( dot( geometryNormal, directLight.direction ) + uBrins.z ) / ( 1.0 + uBrins.z ) );
    reflectedLight.directDiffuse += enveloppe * directLight.color * BRDF_Lambert( material.diffuseColor );
  }
`;
// Lumières en panneau (télé, baie vitrée) : même principe, avec la part du panneau vue depuis le cheveu.
const GLSL_PANNEAU = /* glsl */`
    vec3 partPanneau = LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
    reflectedLight.directDiffuse += lightColor * material.diffuseColor * partPanneau;
    {
      vec3 demi = normalize( normalize( lightPos - position ) + viewDir );
      float tH = dot( gBrin, demi );
      reflectedLight.directSpecular += lightColor * partPanneau * pow( max( 0.0, 1.0 - tH * tH ), 0.5 * uAspect.w ) * gReflet * 3.0 * ( 1.0 - gPeint );
    }
`;

// ---------------------------------------------------------------------
//  Construction de la coupe
// ---------------------------------------------------------------------
/**
 * Crée la chevelure en volume sur la tête d'un personnage au repos (debout, non posé).
 *  - tete : maillage de la tête (cheveux peints sur son image de couleur) ;
 *  - axes : { F, U, L } avant, haut et gauche du personnage dans la scène ;
 *  - yeux : les deux os des yeux (pour situer le visage) ;
 *  - lecture : ce que montre l'image de la tête (où sont les cheveux peints, leur teinte), si le fichier l'a déjà noté.
 *    C'est le cas de celui du téléphone (assets/telephone/avatar.glb), dont l'image n'a déjà plus de pattes : la coupe
 *    y est exactement celle de l'ordinateur, sans rien avoir à calculer. Sinon, l'image est lue ici.
 * Renvoie le maillage des cheveux (déjà attaché au squelette), ou null si la tête ne s'y prête pas.
 */
export function creerCoupe({ tete, axes, yeux, room = null, lecture = null }) {
  const C = COUPE, g = tete && tete.geometry, mat = tete && tete.material;
  if (!g || !tete.isSkinnedMesh || !mat || !mat.map || !mat.map.image || !g.index || !g.attributes.uv || !yeux || yeux.length < 2 || !yeux[0] || !yeux[1]) return null;
  const P = g.attributes.position, Nn = g.attributes.normal, UV = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const os = tete.skeleton.bones, n = P.count;
  const iTete = os.findIndex(b => /head$/i.test(b.name));
  if (iTete < 0) return null;

  // --- repère de la tête, exprimé dans l'espace des sommets ---
  tete.updateWorldMatrix(true, false);
  const versMonde = new THREE.Matrix4().multiplyMatrices(os[iTete].matrixWorld, tete.skeleton.boneInverses[iTete]).multiply(tete.bindMatrix);
  const versTete = versMonde.clone().invert();
  const echelle = new THREE.Vector3().setFromMatrixColumn(versMonde, 0).length();     // mètres par unité du fichier
  const u1 = 1 / echelle;                                                             // unités du fichier par mètre
  const dir = v => v.clone().transformDirection(versTete);                            // direction de la scène → espace des sommets
  const aG = dir(axes.L), aH = dir(axes.U), aF = dir(axes.F);
  const entreYeux = yeux[0].getWorldPosition(new THREE.Vector3()).add(yeux[1].getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5).applyMatrix4(versTete);

  // --- sommets du crâne : ceux qui suivent la tête ou le cou (pas les yeux, les dents, la langue) ---
  const crane = new Uint8Array(n);
  const suitTete = os.map(b => /(head|neck)$/i.test(b.name));
  for (let i = 0; i < n; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (suitTete[SI.getComponent(i, k)]) w += SW.getComponent(i, k);
    crane[i] = w > 0.9 ? 1 : 0;
  }
  // position de chaque sommet dans le repère de la tête (m) : x = gauche, y = haut, z = avant
  const rep = new Float32Array(n * 3), p = new THREE.Vector3();
  let sommet = -Infinity;
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(P, i).sub(entreYeux);
    rep[3 * i] = p.dot(aG) * echelle; rep[3 * i + 1] = p.dot(aH) * echelle; rep[3 * i + 2] = p.dot(aF) * echelle;
    if (crane[i]) sommet = Math.max(sommet, rep[3 * i + 1]);
  }
  // --- cheveux peints : zone sombre de l'image reliée au haut du crâne ---
  const dejaLu = !!lecture && lecture.valeurs.length === 3 * n;
  if (!dejaLu) {
    const graines = [];
    for (let i = 0; i < n; i++) if (crane[i] && rep[3 * i + 1] > sommet - 0.02) graines.push([UV.getX(i), UV.getY(i)]);
    const carte = graines.length ? lireCheveuxPeints(mat.map, graines) : null;
    if (!carte) return null;
    lecture = { valeurs: new Float32Array(3 * n), teinte: carte.teinte.toArray(), seuil: carte.seuil, clarteTeinte: carte.clarteTeinte };
    for (let i = 0; i < n; i++) if (crane[i]) {
      const u = UV.getX(i), v = UV.getY(i);
      lecture.valeurs.set([carte.lire(u, v), carte.plein(u, v), carte.dedans(u, v)], 3 * i);
    }
  }
  const teintePeinte = new THREE.Color().fromArray(lecture.teinte);
  // en chaque sommet : part de cheveux, densité, distance au bord de la chevelure (0 à 1)
  const masque = i => lecture.valeurs[3 * i], dense = i => lecture.valeurs[3 * i + 1], dedans = i => lecture.valeurs[3 * i + 2];

  // --- sommets confondus (coutures de l'image) : mêmes valeurs des deux côtés ---
  const groupe = new Int32Array(n), cles = new Map();
  let nbGroupes = 0;
  for (let i = 0; i < n; i++) {
    const cle = Math.round(P.getX(i) * 2e4) + '_' + Math.round(P.getY(i) * 2e4) + '_' + Math.round(P.getZ(i) * 2e4);
    let k = cles.get(cle);
    if (k === undefined) { k = nbGroupes++; cles.set(cle, k); }
    groupe[i] = k;
  }
  const mG = new Float32Array(nbGroupes), dG = new Float32Array(nbGroupes), eG = new Float32Array(nbGroupes), nG = new Float32Array(nbGroupes * 3), cG = new Uint16Array(nbGroupes);
  for (let i = 0; i < n; i++) {
    const k = groupe[i]; mG[k] += masque(i); dG[k] += dense(i); eG[k] += dedans(i); cG[k]++;
    nG[3 * k] += Nn.getX(i); nG[3 * k + 1] += Nn.getY(i); nG[3 * k + 2] += Nn.getZ(i);
  }
  for (let k = 0; k < nbGroupes; k++) {
    mG[k] /= cG[k]; dG[k] /= cG[k]; eG[k] /= cG[k];
    const l = Math.hypot(nG[3 * k], nG[3 * k + 1], nG[3 * k + 2]) || 1;
    nG[3 * k] /= l; nG[3 * k + 1] /= l; nG[3 * k + 2] /= l;
  }

  // --- dimensions du crâne chevelu, pour situer dessus / côtés / arrière ---
  let arriere = Infinity, demiLargeur = 0;
  for (let i = 0; i < n; i++) if (mG[groupe[i]] > 0.6) { arriere = Math.min(arriere, rep[3 * i + 2]); demiLargeur = Math.max(demiLargeur, Math.abs(rep[3 * i])); }
  if (!isFinite(arriere) || demiLargeur < 0.03) return null;
  // pattes : devant l'oreille (repérée parce qu'elle dépasse du crâne), sous la hauteur C.pattes, il n'y a plus de cheveux
  let oreille = -Infinity;
  for (let i = 0; i < n; i++) {
    if (crane[i] && Math.abs(rep[3 * i]) > demiLargeur + 0.002 && rep[3 * i + 1] > -0.05 && rep[3 * i + 1] < 0.01 && rep[3 * i + 2] > -0.11 && rep[3 * i + 2] < -0.02) oreille = Math.max(oreille, rep[3 * i + 2]);
  }
  if (!isFinite(oreille)) oreille = -0.052 * (sommet / 0.124);
  const sansPattes = C.pattes !== null && C.pattes !== undefined;
  /** 1 devant l'oreille sous la ligne des pattes, 0 ailleurs (x gauche, y haut, z avant, en mètres depuis les yeux). */
  const zonePatte = (x, y, z) => (sansPattes ? S(Math.abs(x), 0.04, 0.055) * S(z, oreille - 0.016, oreille - 0.004) * (1 - S(y, C.pattes, C.pattes + C.pattesFondu)) : 0);
  /** Derrière les oreilles et sur la nuque : 0 là où les mèches gardent leur longueur, 1 là où il n'y en a plus (y haut, z avant, en mètres depuis les yeux). */
  const sansNuque = C.nuque !== null && C.nuque !== undefined;
  const zoneNuque = (y, z) => (sansNuque ? S(oreille - 0.02 - z, 0, 0.03) * (1 - clamp((y - C.nuque) / C.nuqueFondu, 0, 1)) : 0);
  const front = 0.02 * (sommet / 0.115);                         // le front est un peu en avant des yeux
  const rayon = Math.max(demiLargeur, (front - arriere) / 2) * 0.98;
  const centre = [0, sommet - rayon, (front + arriere) / 2];
  // forme du crâne chevelu : un ovale, pour que les mèches longues en suivent la courbure
  const nuage = [], vu = new Uint8Array(nbGroupes);
  for (let i = 0; i < n; i++) if (crane[i] && mG[groupe[i]] > 0.6 && !vu[groupe[i]]) { vu[groupe[i]] = 1; nuage.push([rep[3 * i], rep[3 * i + 1], rep[3 * i + 2]]); }
  const ovale = ajusterOvale(nuage) || { centre, axes: [rayon, rayon, rayon] };
  const ray = new THREE.Vector3();
  /** Hauteur (m) d'un point au-dessus de l'ovale, mesurée depuis son centre ; `ray` reçoit la direction qui s'en éloigne. Point donné dans l'espace des sommets. */
  const auDessus = (px, py, pz) => {
    const dx = px - entreYeux.x, dy = py - entreYeux.y, dz = pz - entreYeux.z;
    const X = (dx * aG.x + dy * aG.y + dz * aG.z) * echelle - ovale.centre[0];
    const Y = (dx * aH.x + dy * aH.y + dz * aH.z) * echelle - ovale.centre[1];
    const Z = (dx * aF.x + dy * aF.y + dz * aF.z) * echelle - ovale.centre[2];
    const d = Math.hypot(X, Y, Z) || 1e-6, q = Math.hypot(X / ovale.axes[0], Y / ovale.axes[1], Z / ovale.axes[2]) || 1e-6;
    ray.set(0, 0, 0).addScaledVector(aG, X / d).addScaledVector(aH, Y / d).addScaledVector(aF, Z / d);
    return d * (1 - 1 / q);
  };
  let ecartOvale = 0;
  for (const [x, y, z] of nuage) {
    const X = x - ovale.centre[0], Y = y - ovale.centre[1], Z = z - ovale.centre[2];
    ecartOvale += Math.abs(Math.hypot(X, Y, Z) * (1 - 1 / Math.hypot(X / ovale.axes[0], Y / ovale.axes[1], Z / ovale.axes[2]))) / nuage.length;
  }

  // --- longueur, sens et port des cheveux en chaque point du crâne ---
  const LG = new Float32Array(nbGroupes), DG = new Float32Array(nbGroupes * 3), TG = new Float32Array(nbGroupes * 3), FG = new Float32Array(nbGroupes * 3);
  const PG = new Float32Array(nbGroupes * 4), cG2 = new Float32Array(nbGroupes), KG = new Float32Array(nbGroupes), fait = new Uint8Array(nbGroupes);       // PG : angle de la racine, angle de la pointe, « couché », « debout »
  const AG = new Float32Array(nbGroupes), OG = new Float32Array(nbGroupes), FR = new Float32Array(nbGroupes);      // part visible du fond, ombre des cheveux longs, « au-dessus du front »
  const N3 = new THREE.Vector3(), D = new THREE.Vector3(), T = new THREE.Vector3(), V = new THREE.Vector3(), B = new THREE.Vector3();
  const hasard = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
  // valeur d'un réglage selon l'endroit : côtés, passage, dessus (avec leur partie arrière), mèche de devant
  const melange = (o, wc, wk, wh, wd, wa) => lerp(wc * o.cotes + wk * lerp(o.coins, o.dos, wa) + wh * lerp(o.dessus, o.couronne, wa), o.devant, wd);
  for (let i = 0; i < n; i++) {
    const k = groupe[i];
    if (fait[k]) continue;
    fait[k] = 1;
    const m = mG[k];
    if (m <= 0.02) continue;
    N3.set(nG[3 * k], nG[3 * k + 1], nG[3 * k + 2]);
    const x = rep[3 * i] - centre[0], y = rep[3 * i + 1] - centre[1], z = rep[3 * i + 2] - centre[2], r = Math.hypot(x, y, z) || 1;
    const el = Math.asin(clamp(y / r, -1, 1)) / DEG, cosAz = z / (Math.hypot(x, z) || 1);
    const avant = S(cosAz, 0.2, 0.9), derriere = S(-cosAz, 0.3, 0.9);
    const flou = 0.6 * Math.sin(rep[3 * i] * 60 + 0.4) + 0.4 * Math.sin(rep[3 * i] * 140 + rep[3 * i + 2] * 90 + 2.1);
    const elA = el + C.front * avant + C.arriere * derriere + C.ligneFloue * flou * (1 - avant);
    const wHaut = S(elA, C.ligne, C.ligne + C.fondu);                          // dessus long
    const wCoin = S(elA, C.ligne - C.fondu, C.ligne) * (1 - wHaut);            // passage du long au court
    const wCote = 1 - wHaut - wCoin;                                           // côtés et nuque, courts
    const wDev = S(cosAz, 0.45, 0.92) * S(elA, 30, 52) * (1 - S(el, 38, 58));  // mèche de devant, au-dessus du front
    const wArr = S(-z, 0.015, 0.06);                                           // en arrière du sommet du crâne
    let longueur = lerp(wCote * lerp(C.bas, C.cotes, S(el, -24, 8)) + wCoin * C.coins + wHaut * lerp(C.dessus, C.couronne, wArr), C.devant, wDev);
    // arrière de la tête, sous le dessus : la longueur diminue régulièrement jusqu'à la nuque. Les pointes ne s'arrêtent
    // donc pas toutes à la même hauteur, et le dessus long ne fait pas de « marche » au-dessus des cheveux courts.
    const Y = rep[3 * i + 1], wDos = derriere * (1 - S(Y, C.dosHaut, C.dosHaut + 0.02));
    const dosBas = C.dosBas - C.creuxNuque * (1 - S(Math.abs(rep[3 * i]), 0.01, 0.065));      // plus bas au milieu de la nuque
    longueur = lerp(longueur, lerp(C.bas, C.couronne, clamp((Y - dosBas) / (C.dosHaut - dosBas), 0, 1)), wDos);
    // dégradé : sur la nuque et les tempes, les cheveux raccourcissent peu à peu jusqu'au bord, où quelques mèches
    // très courtes débordent sur les cheveux peints ; au-dessus du front, ils gardent leur longueur
    const auFront = avant * S(elA, 20, 40);
    longueur *= lerp(S(dG[k], 0.0, 0.85) * (0.05 + 0.95 * eG[k]), 1, auFront);
    longueur = Math.max(longueur, C.bord * (1 - auFront));
    const patte = zonePatte(rep[3 * i], rep[3 * i + 1], rep[3 * i + 2]);
    longueur *= 1 - patte;                                                         // pas de pattes devant l'oreille
    const nuque = zoneNuque(rep[3 * i + 1], rep[3 * i + 2]);
    longueur *= 1 - 0.7 * nuque;                                                   // vers la nuque, les mèches raccourcissent et se raréfient : la coupe courte de la photo prend le relais
    longueur *= S(m, 0.35, 0.8);
    longueur *= 1 + C.inegal * (hasard(rep[3 * i], rep[3 * i + 1], rep[3 * i + 2]) * 2 - 1);
    // sens du peigne : vers l'arrière sur le dessus, vers l'arrière et le bas sur les côtés, vers le bas derrière la tête
    const duCote = rep[3 * i] >= 0 ? 1 : -1, loinDuMilieu = S(Math.abs(rep[3 * i]), 0.008, 0.05);
    // (au-dessus du front, « vers l'arrière » veut dire en remontant le long du crâne ; derrière la tête, en descendant)
    T.copy(aF).multiplyScalar(-1).addScaledVector(aH, 0.25 * avant - 0.25 * (1 - avant) - C.versBas * (wCote + 0.5 * wCoin))
      .addScaledVector(aG, (C.raie * wHaut + C.ecarte * duCote * loinDuMilieu * (wHaut + wCoin)) * (1 - wArr));
    T.multiplyScalar(1 - 0.85 * wDos).addScaledVector(aH, -wDos);                  // à l'arrière de la tête, ils tombent droit vers la nuque (sinon les deux côtés se rejoignent au milieu, comme une couture)
    T.addScaledVector(N3, -T.dot(N3));
    if (T.lengthSq() < 1e-4) T.copy(aH).multiplyScalar(z > 0 ? 1 : -1).addScaledVector(N3, (z > 0 ? -1 : 1) * aH.dot(N3));
    T.normalize();
    // ... et ce sens varie doucement d'un endroit à l'autre, pour une coiffure moins sage
    const vague = Math.sin(rep[3 * i] * 95 + 1.3) * Math.cos(rep[3 * i + 2] * 80 + 0.7) + 0.5 * Math.sin(rep[3 * i + 1] * 120 + rep[3 * i + 2] * 60);
    const tourne = C.ondule * vague * (wHaut + wCoin) * lerp(1, C.calmeDos, wDos);
    V.crossVectors(N3, T);
    T.multiplyScalar(Math.cos(tourne)).addScaledVector(V, Math.sin(tourne)).normalize();
    // port du cheveu : la racine monte (entre la perpendiculaire au crâne et la verticale), puis la mèche se couche dans le sens du peigne
    const a0 = melange(C.racine, wCote, wCoin, wHaut, wDev, wArr) * DEG, a1 = melange(C.pointe, wCote, wCoin, wHaut, wDev, wArr) * DEG;
    const couche = melange(C.couche, wCote, wCoin, wHaut, wDev, wArr), debout = melange(C.debout, wCote, wCoin, wHaut, wDev, wArr);
    B.copy(N3).lerp(aH, debout).normalize();
    D.copy(T).multiplyScalar(Math.cos(a0)).addScaledVector(B, Math.sin(a0)).normalize();
    if (D.dot(N3) < 0.15) D.addScaledVector(N3, 0.15 - D.dot(N3)).normalize();     // jamais sous la peau
    // fond : sous les cheveux courts il glisse le long du crâne ; sous les longs il monte et donne le volume
    let monte = 0;
    for (let j = 0; j < 8; j++) monte += Math.sin(a1 + (a0 - a1) * Math.pow(1 - (j + 0.5) / 8, couche)) / 8;
    monte *= longueur;                                                             // hauteur atteinte par une mèche de cet endroit
    const long = S(longueur, 0.014, 0.03);
    monte *= 1 - 0.5 * wDev;                                                       // au-dessus du front, le fond reste bas : on voit les mèches monter
    // là où les cheveux sont très courts (bas des côtés, nuque), la photo de la tête suffit : le fond sombre s'efface
    // et les mèches, rares, prennent la teinte et les reflets de la photo ; il n'y a donc pas de limite visible
    // (au-dessus du front, rien de tout cela : les mèches gardent leur teinte jusqu'au bord)
    const meches = lerp(S(longueur, C.photo[0], C.photo[1]) * S(1 - nuque, 0.15, 0.75), 1, auFront);
    // ombre des cheveux longs sur la coupe courte de la photo : entière sous les mèches, puis de plus en plus légère en descendant
    // (vers les oreilles sur les côtés, vers la nuque derrière la tête). Elle est posée à la fois sur la photo de la tête et sur le
    // fond, qui ont donc la même couleur là où le fond s'arrête. Rien près du bord de la chevelure, ni sur la peau.
    const yPlein = dosBas + (C.photo[1] - C.bas) / (C.couronne - C.bas) * (C.dosHaut - dosBas);   // hauteur où les mèches de l'arrière ont toute leur teinte
    const limite = C.ligne - C.fondu;
    OG[k] = lerp(S(elA, limite - C.degrade / rayon / DEG, limite), S(Y, yPlein - C.degrade, yPlein), derriere) * S(eG[k], 0.1, 0.8) * S(m, 0.35, 0.8) * (1 - patte);
    LG[k] = longueur; KG[k] = wDos; FR[k] = auFront;
    AG[k] = lerp(S(longueur, C.fondCourt[0], C.fondCourt[1]) * (1 - S(nuque, 0.05, 0.8)), 1, auFront);   // part visible du fond
    cG2[k] = lerp(dG[k], 1, auFront) * meches;
    PG[4 * k] = a0; PG[4 * k + 1] = a1; PG[4 * k + 2] = couche; PG[4 * k + 3] = debout;
    for (let q = 0; q < 3; q++) {
      DG[3 * k + q] = D.getComponent(q); TG[3 * k + q] = T.getComponent(q);
      FG[3 * k + q] = D.getComponent(q) * C.fond * longueur * (1 - long) + B.getComponent(q) * C.fondLong * monte * long;
    }
  }

  /** Ombre des cheveux longs en un point du crâne : part de lumière gardée (1 = aucune ombre). */
  const ombreTete = k => 1 - (1 - C.ombre) * OG[k] * (1 - FR[k]);

  // --- pattes : sur la photo de la tête aussi, la peau remplace les cheveux peints devant l'oreille ---
  let pattesEffacees = dejaLu;
  if (sansPattes && !dejaLu) {
    const gauche = new Float32Array(n), droite = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (!crane[i]) continue;
      const x = rep[3 * i], y = rep[3 * i + 1], z = rep[3 * i + 2];
      // seulement la bande devant l'oreille : ni l'oreille elle-même (qui dépasse du crâne), ni le coin de l'œil, ni la mâchoire
      const v = zonePatte(x, y, z) * (1 - S(z, -0.026, -0.016)) * S(y, -0.075, -0.06) * (1 - S(Math.abs(x), demiLargeur + 0.001, demiLargeur + 0.004));
      if (x > 0) gauche[i] = v; else droite[i] = v;
    }
    pattesEffacees = effacerCheveuxPeints(mat.map, g, [gauche, droite], lecture.seuil);
  }

  // --- triangles du cuir chevelu ---
  const idx = g.index.array, garde = new Int32Array(n).fill(-1), choisis = [], tri = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    if (Math.max(LG[groupe[a]], LG[groupe[b]], LG[groupe[c]]) <= 0) continue;
    for (const v of [a, b, c]) { if (garde[v] < 0) { garde[v] = choisis.length; choisis.push(v); } tri.push(v); }
  }
  const nv = choisis.length, nt = tri.length / 3;
  if (nv < 30) return null;

  // --- racines des mèches, semées sur le cuir chevelu (plus rares là où les cheveux sont très courts) ---
  const hz = suiteHasard(20261218);
  const densite = k => S(LG[k], 0.0015, 0.007) * lerp(0.12, 1, S(cG2[k], 0.1, 0.7)) * lerp(1, C.densiteLong, S(LG[k], 0.02, 0.045));
  const A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), C3 = new THREE.Vector3();
  const aires = new Float32Array(nt);
  let total = 0;
  for (let t = 0; t < nt; t++) {
    const a = tri[3 * t], b = tri[3 * t + 1], c = tri[3 * t + 2];
    A3.fromBufferAttribute(P, a); B3.fromBufferAttribute(P, b).sub(A3); C3.fromBufferAttribute(P, c).sub(A3);
    const aire = B3.cross(C3).length() * 0.5 * echelle * echelle;
    aires[t] = aire * (densite(groupe[a]) + densite(groupe[b]) + densite(groupe[c])) / 3;
    total += aires[t];
  }
  if (total <= 0) return null;
  const parAire = C.brins / total, maxi = Math.ceil(C.brins * 1.25) + 64;
  const rP = new Float32Array(maxi * 3), rN = new Float32Array(maxi * 3), rT = new Float32Array(maxi * 3), rPg = new Float32Array(maxi * 4);
  const rL = new Float32Array(maxi), rPl = new Float32Array(maxi), rK = new Float32Array(maxi), rO = new Float32Array(maxi), rUV = new Float32Array(maxi * 2), rS = new Int32Array(maxi);
  let nr = 0;
  for (let t = 0; t < nt && nr < maxi; t++) {
    const a = tri[3 * t], b = tri[3 * t + 1], c = tri[3 * t + 2], ga = groupe[a], gb = groupe[b], gc = groupe[c];
    const voulu = aires[t] * parAire;
    let nb = Math.floor(voulu);
    if (hz() < voulu - nb) nb++;
    for (let j = 0; j < nb && nr < maxi; j++) {
      let u = hz(), v = hz();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const w = 1 - u - v;
      const L = u * LG[ga] + v * LG[gb] + w * LG[gc];
      if (L < 0.002) continue;
      rL[nr] = L; rPl[nr] = u * cG2[ga] + v * cG2[gb] + w * cG2[gc]; rK[nr] = u * KG[ga] + v * KG[gb] + w * KG[gc];
      rO[nr] = u * OG[ga] * (1 - FR[ga]) + v * OG[gb] * (1 - FR[gb]) + w * OG[gc] * (1 - FR[gc]);      // ombre posée sur la photo, au pied de la mèche
      for (let q = 0; q < 4; q++) rPg[4 * nr + q] = u * PG[4 * ga + q] + v * PG[4 * gb + q] + w * PG[4 * gc + q];
      for (let q = 0; q < 3; q++) {
        rP[3 * nr + q] = u * P.getComponent(a, q) + v * P.getComponent(b, q) + w * P.getComponent(c, q);
        rN[3 * nr + q] = u * nG[3 * ga + q] + v * nG[3 * gb + q] + w * nG[3 * gc + q];
        rT[3 * nr + q] = u * TG[3 * ga + q] + v * TG[3 * gb + q] + w * TG[3 * gc + q];
      }
      for (const tab of [rN, rT]) {
        const l = Math.hypot(tab[3 * nr], tab[3 * nr + 1], tab[3 * nr + 2]) || 1;
        tab[3 * nr] /= l; tab[3 * nr + 1] /= l; tab[3 * nr + 2] /= l;
      }
      rUV[2 * nr] = u * UV.getX(a) + v * UV.getX(b) + w * UV.getX(c);
      rUV[2 * nr + 1] = u * UV.getY(a) + v * UV.getY(b) + w * UV.getY(c);
      rS[nr] = u >= v && u >= w ? a : (v >= w ? b : c);          // la mèche suit l'os du sommet le plus proche
      nr++;
    }
  }
  if (nr < 50) return null;

  // --- touffes : une mèche « guide » de loin en loin (plus espacées dans les cheveux longs), les autres suivent la plus proche ---
  const pasCourt = C.touffe * u1, pasLong = Math.max(C.touffe, C.touffeLongue * 1.45) * u1, cellule = v => Math.floor(v / pasLong);
  const pasMoyen = C.touffeLongue * u1, ecartGuides = i => lerp(pasCourt, Math.min(pasLong, pasMoyen * (0.65 + 0.8 * hz())), S(rL[i], 0.015, 0.04));   // mèches de tailles inégales
  const cleCase = (x, y, z) => (x * 73856093) ^ (y * 19349663) ^ (z * 83492791);
  const ordre = new Int32Array(nr);
  for (let i = 0; i < nr; i++) ordre[i] = i;
  for (let i = nr - 1; i > 0; i--) { const j = Math.floor(hz() * (i + 1)), t = ordre[i]; ordre[i] = ordre[j]; ordre[j] = t; }
  const cases = new Map(), guides = [], rG = new Int32Array(nr).fill(-1);
  const plusProche = i => {
    const x = rP[3 * i], y = rP[3 * i + 1], z = rP[3 * i + 2], cx = cellule(x), cy = cellule(y), cz = cellule(z);
    let mieux = Infinity, qui = -1;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const liste = cases.get(cleCase(cx + dx, cy + dy, cz + dz));
      if (!liste) continue;
      for (const gi of liste) {
        const r = guides[gi].racine, d = (rP[3 * r] - x) ** 2 + (rP[3 * r + 1] - y) ** 2 + (rP[3 * r + 2] - z) ** 2;
        if (d < mieux) { mieux = d; qui = gi; }
      }
    }
    return [qui, mieux];
  };
  for (let o = 0; o < nr; o++) {
    const i = ordre[o], [qui, d2] = plusProche(i), pas = ecartGuides(i);
    if (qui >= 0 && d2 < pas * pas) continue;
    const cle = cleCase(cellule(rP[3 * i]), cellule(rP[3 * i + 1]), cellule(rP[3 * i + 2]));
    if (!cases.has(cle)) cases.set(cle, []);
    cases.get(cle).push(guides.length);
    guides.push({ racine: i });
  }
  for (let i = 0; i < nr; i++) { const [qui] = plusProche(i); rG[i] = qui; }
  // forme de chaque guide : la racine monte, puis la mèche se couche dans le sens du peigne en suivant la courbure du crâne
  const M = 16, R0 = new THREE.Vector3();
  for (const G of guides) {
    const i = G.racine, long = S(rL[i], 0.012, 0.04);
    G.L = rL[i] * (1 + C.inegalTouffes * long * (hz() * 2 - 1));
    const pas = G.L * u1 / M, g = G.pts = new Float32Array((M + 1) * 3);
    N3.set(rN[3 * i], rN[3 * i + 1], rN[3 * i + 2]); T.set(rT[3 * i], rT[3 * i + 1], rT[3 * i + 2]);
    B.copy(N3).lerp(aH, rPg[4 * i + 3]).normalize();
    V.crossVectors(N3, T);                                                       // de côté
    // désordre : racine plus ou moins dressée, pointe plus ou moins relevée, mèche qui part un peu de travers et qui vrille
    const fou = C.fou * lerp(1, C.calmeDos, rK[i]);                                // à l'arrière de la tête, les mèches tombent plus sagement
    const a0 = rPg[4 * i] + 0.5 * fou * (0.2 + 0.8 * long) * (hz() * 2 - 1), a1 = rPg[4 * i + 1] + 0.6 * fou * long * hz(), couche = rPg[4 * i + 2];
    const travers = fou * (0.2 + 0.8 * long) * (hz() * 2 - 1), vrille = 1.5 * fou * long * (hz() * 2 - 1);
    g[0] = rP[3 * i]; g[1] = rP[3 * i + 1]; g[2] = rP[3 * i + 2];
    const e0 = auDessus(g[0], g[1], g[2]);
    R0.copy(ray);
    let x = g[0], y = g[1], z = g[2];
    for (let j = 1; j <= M; j++) {
      const s = (j - 0.5) / M, a = a1 + (a0 - a1) * Math.pow(1 - s, couche);
      D.copy(T).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)).addScaledVector(V, travers + vrille * s).normalize();
      if (j === 1 && D.dot(N3) < 0.15) D.addScaledVector(N3, 0.15 - D.dot(N3)).normalize();
      x += D.x * pas; y += D.y * pas; z += D.z * pas;
      // une mèche qui revient vers la tête s'y pose, sans la traverser
      let hPlat = ((x - g[0]) * R0.x + (y - g[1]) * R0.y + (z - g[2]) * R0.z) * echelle;
      const plancher = Math.min(0.003, 0.1 * (j / M) * G.L);
      if (hPlat < plancher) { const d = (plancher - hPlat) * u1; x += R0.x * d; y += R0.y * d; z += R0.z * d; hPlat = plancher; }
      g[3 * j] = x; g[3 * j + 1] = y; g[3 * j + 2] = z;
      if (long > 0) {
        // la mèche garde, au-dessus du crâne arrondi, la hauteur qu'elle aurait au-dessus d'un crâne plat
        const corrige = (e0 + hPlat - auDessus(x, y, z)) * long * u1;
        g[3 * j] += ray.x * corrige; g[3 * j + 1] += ray.y * corrige; g[3 * j + 2] += ray.z * corrige;
      }
    }
    G.serre = C.serre * long; G.alea = hz();
  }

  // --- nombre de sommets : le fond, puis un ruban par mèche ---
  const segs = new Uint8Array(nr), part = new Float32Array(nr);
  let nSom = nv, nInd = tri.length;
  for (let i = 0; i < nr; i++) {
    const G = guides[rG[i]];
    part[i] = clamp(rL[i] / G.L * (0.84 + 0.22 * hz()), 0.25, 1.15);       // longueur de la mèche par rapport à son guide
    const L = part[i] * G.L;
    segs[i] = L < 0.011 ? 2 : L < 0.021 ? 3 : L < 0.034 ? 4 : L < 0.048 ? 5 : L < 0.062 ? 6 : 7;
    nSom += (segs[i] + 1) * 2; nInd += segs[i] * 6;
  }
  const pos = new Float32Array(nSom * 3), nor = new Float32Array(nSom * 3), uv = new Float32Array(nSom * 2);
  const si = new Uint16Array(nSom * 4), sw = new Float32Array(nSom * 4), brin = new Float32Array(nSom * 4), parm = new Float32Array(nSom * 4);
  const ombreMeche = new Uint8Array(nSom * 3).fill(255);       // ombre des cheveux longs (couleur par sommet) : celle de la photo pour le fond et pour les mèches qui en ont la couleur
  const indices = new Uint32Array(nInd);
  // --- le fond : le cuir chevelu décollé (dessiné en premier, il cache les racines et donne le volume) ---
  for (let j = 0; j < nv; j++) {
    const i = choisis[j], k = groupe[i], h = Math.hypot(FG[3 * k], FG[3 * k + 1], FG[3 * k + 2]);
    for (let q = 0; q < 3; q++) {
      pos[3 * j + q] = P.getComponent(i, q) + FG[3 * k + q] * u1;
      nor[3 * j + q] = Nn.getComponent(i, q);
      brin[4 * j + q] = DG[3 * k + q];
    }
    if (LG[k] <= 0) { brin[4 * j] = nG[3 * k]; brin[4 * j + 1] = nG[3 * k + 1]; brin[4 * j + 2] = nG[3 * k + 2]; }
    uv[2 * j] = UV.getX(i); uv[2 * j + 1] = UV.getY(i);
    for (let q = 0; q < 4; q++) { si[4 * j + q] = SI.getComponent(i, q); sw[4 * j + q] = SW.getComponent(i, q); }
    parm[4 * j] = AG[k];                                                           // part visible du fond
    parm[4 * j + 1] = FR[k] * S(h, 0, 0.004) * clamp(cG2[k], 0, 1);                // au-dessus du front, il s'assombrit dès qu'il décolle du crâne
    parm[4 * j + 2] = 0.02 + 0.96 * clamp(cG2[k], 0, 1); parm[4 * j + 3] = h;
    ombreMeche[3 * j] = ombreMeche[3 * j + 1] = ombreMeche[3 * j + 2] = Math.round(255 * ombreTete(k));   // ailleurs, la même ombre que la photo
  }
  for (let q = 0; q < tri.length; q++) indices[q] = garde[tri[q]];
  // --- les cheveux : chacun suit le guide de sa mèche, d'un peu plus loin à la racine qu'à la pointe ---
  let s0 = nv, i0 = tri.length;
  const pts = new Float32Array(8 * 3), place = new Float32Array(8), J = new THREE.Vector3();
  for (let i = 0; i < nr; i++) {
    const G = guides[rG[i]], K = segs[i], g = G.pts;
    const ox = rP[3 * i] - g[0], oy = rP[3 * i + 1] - g[1], oz = rP[3 * i + 2] - g[2];
    J.set(hz() - 0.5, hz() - 0.5, hz() - 0.5).multiplyScalar(C.frise * G.L * u1);            // petit écart propre à chaque cheveu
    N3.set(rN[3 * i], rN[3 * i + 1], rN[3 * i + 2]);
    for (let k = 0; k <= K; k++) {
      const t = Math.pow(k / K, 1.4), s = part[i] * t, f = 1 - G.serre * Math.pow(Math.min(s, 1), 1.3);     // points plus serrés près de la racine, là où la mèche tourne
      // point du guide à cette place (au-delà de sa pointe, on prolonge tout droit)
      const u = Math.min(s, 1) * M, j0 = Math.min(M - 1, Math.floor(u)), fr = u - j0 + Math.max(0, s - 1) * M;
      let x = g[3 * j0] + (g[3 * j0 + 3] - g[3 * j0]) * fr + ox * f + J.x * s;
      let y = g[3 * j0 + 1] + (g[3 * j0 + 4] - g[3 * j0 + 1]) * fr + oy * f + J.y * s;
      let z = g[3 * j0 + 2] + (g[3 * j0 + 5] - g[3 * j0 + 2]) * fr + oz * f + J.z * s;
      // jamais sous la peau : près de sa racine, le cheveu reste au-dessus du crâne
      const pres = 1 - S(s * G.L, 0.012, 0.03);
      if (k > 0 && pres > 0) {
        const h = (x - rP[3 * i]) * N3.x + (y - rP[3 * i + 1]) * N3.y + (z - rP[3 * i + 2]) * N3.z, mini = (0.0003 + 0.03 * s * G.L) * u1;
        if (h < mini) { x += N3.x * (mini - h) * pres; y += N3.y * (mini - h) * pres; z += N3.z * (mini - h) * pres; }
      }
      pts[3 * k] = x; pts[3 * k + 1] = y; pts[3 * k + 2] = z; place[k] = t;
    }
    // hasard (partie entière : nuance de la mèche, moins marquée sur les cheveux courts, qui sinon paraissent mouchetés) et part de cheveux pleins
    const alea = Math.floor((0.5 + (0.6 * hz() + 0.4 * G.alea - 0.5) * lerp(0.45, 1, S(rL[i], 0.008, 0.03))) * 250) + 0.02 + 0.96 * clamp(rPl[i], 0, 1);
    const demi = 0.5 * C.largeur * (0.7 + 0.6 * hz()) * u1;
    const sj = rS[i], ombreM = Math.round(255 * (1 - (1 - C.ombre) * rO[i] * (1 - clamp(rPl[i], 0, 1))));   // (sinon elles ressortent en clair)
    for (let k = 0; k <= K; k++) {
      const k0 = Math.max(0, k - 1), k1 = Math.min(K, k + 1);
      V.set(pts[3 * k1] - pts[3 * k0], pts[3 * k1 + 1] - pts[3 * k0 + 1], pts[3 * k1 + 2] - pts[3 * k0 + 2]).normalize();
      const t = place[k], large = demi * lerp(1, C.pointe1, Math.pow(t, 1.4));
      for (let cote = 0; cote < 2; cote++) {
        const d = s0 + 2 * k + cote;
        pos[3 * d] = pts[3 * k]; pos[3 * d + 1] = pts[3 * k + 1]; pos[3 * d + 2] = pts[3 * k + 2];
        nor[3 * d] = N3.x; nor[3 * d + 1] = N3.y; nor[3 * d + 2] = N3.z;
        uv[2 * d] = rUV[2 * i]; uv[2 * d + 1] = rUV[2 * i + 1];
        ombreMeche[3 * d] = ombreMeche[3 * d + 1] = ombreMeche[3 * d + 2] = ombreM;
        for (let q = 0; q < 4; q++) { si[4 * d + q] = SI.getComponent(sj, q); sw[4 * d + q] = SW.getComponent(sj, q); }
        brin[4 * d] = V.x; brin[4 * d + 1] = V.y; brin[4 * d + 2] = V.z; brin[4 * d + 3] = large;
        parm[4 * d] = t; parm[4 * d + 1] = cote ? 1 : -1; parm[4 * d + 2] = alea; parm[4 * d + 3] = Math.min(1.2, part[i] * t);
      }
      if (k < K) {
        const v = s0 + 2 * k;
        indices[i0++] = v; indices[i0++] = v + 1; indices[i0++] = v + 2;
        indices[i0++] = v + 1; indices[i0++] = v + 3; indices[i0++] = v + 2;
      }
    }
    s0 += (K + 1) * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(ombreMeche, 3, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.setAttribute('brin', new THREE.BufferAttribute(brin, 4));
  geo.setAttribute('parm', new THREE.BufferAttribute(parm, 4));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  // --- matériau : celui d'une surface mate, complété par le dessin des mèches et le reflet des cheveux ---
  const U = {
    uPixel: { value: 0.001 }, uLisse: { value: 0 }, uPleine: { value: 0 }, uSoleil: { value: 1 }, uRugosite: { value: C.rugosite },
    uBrins: { value: new THREE.Vector4(C.grosseur, C.fondSombre, C.enveloppe, C.refletAmbiance) },
    uAspect: { value: new THREE.Vector4(C.nuance, C.racines, C.reflet, C.finesseReflet) },
    uTeinte: { value: teintePeinte.clone().lerp(new THREE.Color(lecture.clarteTeinte, lecture.clarteTeinte, lecture.clarteTeinte), C.gris).multiplyScalar(C.clarte) },
    uClarteTeinte: { value: lecture.clarteTeinte },
  };
  // (rugosité : celle de la tête et de son image, que le dessin remplace par celle des mèches sauf là où elles se fondent dans la photo)
  const m = new THREE.MeshStandardMaterial({ name: 'cheveux', map: mat.map, roughness: mat.roughness, roughnessMap: mat.roughnessMap || null, metalness: 0, side: THREE.DoubleSide, alphaToCoverage: true, vertexColors: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    const L = THREE.ShaderChunk.lights_physical_pars_fragment;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + GLSL_SOMMET_DEBUT)
      .replace('#include <project_vertex>', GLSL_SOMMET_RUBAN);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_FRAGMENT_DEBUT)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + GLSL_FRAGMENT_COULEUR)
      .replace('#include <color_fragment>', '')                                   // la couleur par sommet sert d'ombre (voir plus bas), elle ne teinte pas l'image
      .replace('#include <opaque_fragment>', 'outgoingLight *= gOmbre;\n#include <opaque_fragment>')
      // les deux faces d'une mèche gardent la normale du crâne
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_physical_pars_fragment>', L
        .replace('reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', GLSL_REFLET)
        .replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', GLSL_DIFFUS)
        .replace('reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );',
          'reflectedLight.directSpecular += gPeint * lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );')
        .replace('reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );', GLSL_PANNEAU))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix( uRugosite, roughnessFactor, gPeint );')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectSpecular *= mix( uBrins.w, 1.0, gPeint );');
  };
  m.customProgramCacheKey = () => 'cheveux-meches';

  // --- la photo de la tête, ombrée sous les cheveux longs : une valeur par sommet, qui réduit toute la lumière renvoyée (couleur et reflets) ---
  const ombres = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) if (crane[i]) ombres[i] = ombreTete(groupe[i]);
  g.setAttribute('ombreCoupe', new THREE.BufferAttribute(ombres, 1));
  if (!mat.userData.ombreCoupe) {
    mat.userData.ombreCoupe = true;
    const dessinAvant = mat.onBeforeCompile, cleAvant = mat.customProgramCacheKey;
    mat.onBeforeCompile = function (sh, renderer) {
      dessinAvant.call(this, sh, renderer);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float ombreCoupe;\nvarying float vOmbreCoupe;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOmbreCoupe = ombreCoupe;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vOmbreCoupe;')
        .replace('#include <opaque_fragment>', 'outgoingLight *= vOmbreCoupe;\n#include <opaque_fragment>');
    };
    mat.customProgramCacheKey = function () { return cleAvant.call(this) + '-coupe'; };
    mat.needsUpdate = true;
  }

  const cheveux = new THREE.SkinnedMesh(geo, m);
  cheveux.name = 'cheveux';
  cheveux.position.copy(tete.position); cheveux.quaternion.copy(tete.quaternion); cheveux.scale.copy(tete.scale);
  tete.parent.add(cheveux);
  cheveux.bind(tete.skeleton, tete.bindMatrix);
  cheveux.frustumCulled = false;
  cheveux.castShadow = false;       // l'ombre de la tête suffit
  cheveux.receiveShadow = true;
  if (room && room.noAO) room.noAO.push(cheveux);   // pas d'ombrage de contact calculé sur les mèches
  const taille = new THREE.Vector2();
  cheveux.onBeforeRender = (renderer, scene, camera) => {
    const cible = renderer.getRenderTarget();
    const h = cible ? cible.height : renderer.getDrawingBufferSize(taille).y;
    U.uPixel.value = 2 / (camera.projectionMatrix.elements[5] * Math.max(1, h));
    U.uLisse.value = (cible ? cible.samples : renderer.lissageEcran || 0) >= 4 ? 1 : 0;   // avec un lissage léger (qualité moyenne), des bords fondus donneraient une trame de points : chaque mèche est alors dessinée pleine
    U.uPleine.value = renderer.lissageEcran ? 0 : 0.7;   // ordinateur : à moitié transparentes, les mèches trop fines entoureraient la tête d'un halo de points
    U.uSoleil.value = renderer.shadowMap.enabled ? 1 : C.refletSansOmbres;
  };
  cheveux.userData.reglages = U;
  cheveux.userData.lecture = lecture;   // recopié dans le fichier du téléphone par brouillons/outils/alleger_telephone.mjs
  cheveux.userData.infos = { meches: nr, touffes: guides.length, sommets: nSom, triangles: nInd / 3, sommet, arriere, demiLargeur, centre, ovale, ecartOvale, teinte: lecture.teinte, echelle, oreille, pattesEffacees };
  return cheveux;
}
