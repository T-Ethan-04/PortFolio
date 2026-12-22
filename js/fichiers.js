// =====================================================================
//  fichiers.js — Les fichiers lourds du salon (modèles 3D, images,
//  éclairage) : téléchargés tous ensemble dès la première seconde, pendant
//  que le reste du site se prépare. (index.html lance ce module en premier ;
//  il n'attend rien ni personne.)
//
//  ► Un fichier ajouté, retiré ou renommé dans /assets doit l'être aussi
//    dans FICHIERS, ci-dessous : un fichier absent de la liste n'est pas
//    cherché, et l'objet garde l'aspect dessiné en code.
//  ► Un fichier remplacé (nouvel avatar, autre canapé…) : le téléphone a sa
//    propre version, allégée. Effacer son poids (le deuxième nombre) lui fait
//    prendre le nouveau fichier, en attendant d'en refaire une version légère.
// =====================================================================
const params = new URLSearchParams(location.search);

/** Téléphone ou tablette : on touche l'écran du doigt. */
export const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
/** Moteur d'image du téléphone (?rendu=ordinateur ou ?rendu=telephone pour forcer l'un des deux). */
export const surTelephone = params.has('rendu') ? params.get('rendu') === 'telephone' : isMobile;

/**
 * Fichiers du salon et leur poids en Ko : [version complète, version du téléphone]. Celle du téléphone est au même endroit
 * dans assets/telephone/ (images en .webp) ; sans deuxième nombre, il prend la version complète.
 * Dans l'ordre où ils sont demandés : d'abord ceux qui donnent le plus de travail une fois arrivés (l'avatar), pour que
 * ce travail se fasse pendant que les autres se téléchargent.
 */
const FICHIERS = {
  'assets/avatar.glb': [2654, 1307],
  'assets/models/canape.glb': [456, 138],   // l'avatar attend le canapé pour s'asseoir, et sa manette
  'assets/models/manette.glb': [198],
  'assets/hdri/salon.exr': [98],
  'assets/models/fauteuil.glb': [857, 321],
  'assets/models/plante.glb': [1496, 556],
  'assets/textures/parquet/couleur.jpg': [428, 134],
  'assets/textures/parquet/rugosite.jpg': [120, 38],
  'assets/textures/parquet/normale.jpg': [79, 14],
  'assets/textures/enduit/couleur.jpg': [83, 22],
  'assets/textures/enduit/rugosite.jpg': [107, 31],
  'assets/textures/enduit/normale.jpg': [47, 27],
  'assets/textures/mur/normale.jpg': [152, 33],
  'assets/textures/chene/couleur.jpg': [122, 44],
  'assets/textures/chene/normale.jpg': [192, 45],
  'assets/textures/bois/normale.jpg': [119, 29],
  'assets/textures/tissu/normale.jpg': [65, 27],
  'assets/textures/tapis/couleur.jpg': [206, 87],
  'assets/textures/tapis/normale.jpg': [83, 73],
  'assets/images/tableau.jpg': [214, 111],
};
const legers = surTelephone && params.get('fichiers') !== 'complets';   // ?fichiers=complets : ceux de l'ordinateur, pour comparer
const poids = url => FICHIERS[url][legers && FICHIERS[url][1] ? 1 : 0];
const adresse = url => (legers && FICHIERS[url] && FICHIERS[url][1] ? url.replace('assets/', 'assets/telephone/').replace(/\.jpg$/, '.webp') : url);
const D_AVANCE = 1500;   // un fichier est demandé quand il reste moins de tant de Ko à recevoir des précédents : ils se suivent, sans temps mort

/** Ce fichier est-il dans la liste ? */
export const existe = url => url in FICHIERS;

const demandes = new Map();                                        // adresse → promesse du contenu
const recus = new Map(Object.keys(FICHIERS).map(url => [url, 0]));   // adresse → part déjà reçue (0 à 1)
const total = Object.keys(FICHIERS).reduce((s, url) => s + poids(url), 0);
const abonnes = new Set();

/** Appelle `cb(part)` à chaque morceau reçu : part du téléchargement déjà faite, de 0 à 1. */
export function suivre(cb) { abonnes.add(cb); cb(partRecue()); }
const partRecue = () => [...recus].reduce((s, [url, part]) => s + part * poids(url), 0) / total;
function noter(url, part) {
  if (!recus.has(url)) return;
  recus.set(url, part); avancer();
  abonnes.forEach(cb => cb(partRecue()));
}

// --- la file d'attente ---
const file = [];         // fichiers pas encore demandés : [adresse, départ]
const enCours = [];
function avancer() {
  const reste = () => enCours.reduce((s, url) => s + (1 - recus.get(url)) * poids(url), 0);
  while (file.length && reste() < D_AVANCE) { const [url, partir] = file.shift(); enCours.push(url); partir(); }
}
const monTour = url => new Promise(partir => { file.push([url, partir]); });

/** Contenu d'un fichier (Blob). La promesse échoue s'il est introuvable. */
export function lire(url) {
  if (!demandes.has(url)) demandes.set(url, telecharger(url).finally(() => noter(url, 1)));
  return demandes.get(url);
}
async function telecharger(url) {
  if (recus.has(url)) await monTour(url);
  const manque = r => !r.ok || (r.headers.get('content-type') || '').includes('text/html');
  let r = await fetch(adresse(url));
  if (manque(r) && adresse(url) !== url) r = await fetch(url);   // pas de version légère : la complète
  if (manque(r)) throw new Error(`${url} introuvable (${r.status})`);
  if (!r.body || !recus.has(url)) return r.blob();
  const lecteur = r.body.getReader(), morceaux = [];   // lu au fil de l'eau, pour suivre l'avancement
  for (let octets = 0; ;) {
    const { done, value } = await lecteur.read();
    if (done) return new Blob(morceaux, { type: r.headers.get('content-type') || '' });
    morceaux.push(value); octets += value.length;
    noter(url, Math.min(0.99, octets / (poids(url) * 1024)));
  }
}

// --- départ immédiat (sauf si la version simple est en train de s'ouvrir à la place, voir index.html) ---
const partir = !window.__versSimple;
/** Le contenu du portfolio (content.json), lu par content.js. */
export const contenu = partir ? fetch('content.json', { cache: 'no-cache' }) : new Promise(() => {});
/** Le moteur d'image : celui du téléphone ou celui de l'ordinateur. */
export const moduleRendu = partir ? import(surTelephone ? './rendu_telephone.js' : './rendu_ordinateur.js') : new Promise(() => {});
if (partir) { Object.keys(FICHIERS).forEach(lire); avancer(); }
for (const p of [contenu, moduleRendu, ...demandes.values()]) p.catch(() => {});   // une erreur est traitée par ceux qui s'en servent
