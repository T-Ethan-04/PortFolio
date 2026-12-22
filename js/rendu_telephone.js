// =====================================================================
//  rendu_telephone.js — L'image du salon sur téléphone et tablette.
//
//  Un écran de téléphone a deux à quatre fois plus de points que ce que
//  l'ancienne chaîne d'effets arrivait à calculer : l'image était agrandie,
//  donc floue. Ici le salon est dessiné directement à l'écran, en une seule
//  fois, ce qui laisse à la carte graphique le temps de calculer une image
//  bien plus fine, contours lissés compris. L'aspect reste celui de
//  l'ordinateur :
//    • vignettage et grain sont calculés en même temps que chaque point ;
//    • les halos des lumières vives sont calculés en tout petit (halos.js),
//      et chaque point y prend sa part ;
//    • la finesse est choisie pendant le chargement, en chronométrant quelques
//      images, puis corrigée en cours de route si le téléphone chauffe.
//
//  Mêmes fonctions que rendu_ordinateur.js, pour main.js.
//  Réglages : objet REGLAGES ci-dessous ; vignettage et grain : cinema.js.
// =====================================================================
import * as THREE from 'three';
import { CINEMA, forces } from './cinema.js';
import { creerHalos, reglagesHalo, GLSL_HALO } from './halos.js';
import { creerPreparation } from './preparation.js';

/** Le navigateur lisse lui-même les contours (réglage demandé à la création de l'image, voir main.js). */
export const LISSAGE_ECRAN = true;

const REGLAGES = {
  crans: [3, 2.6, 2.25, 2, 1.75, 1.5, 1.25, 1],   // finesses possibles : pixels calculés pour un point de l'écran
  temps: 10.5,          // temps de calcul visé pour une image, en ms (à 60 images par seconde, il y en a 16,7 : la marge évite que le téléphone chauffe)
  imagesMin: 50,        // images par seconde : en dessous, la finesse baisse d'un cran
  tailleOmbres: 1024,
  rythmeOmbres: 2,      // une image sur 2, l'ombre d'une seule des deux lumières est recalculée
  rythmeTele: 1 / 32,   // télé en plein écran : secondes entre deux images du fond (l'interface, elle, est affichée par la page)
};
const FORCEES = { haute: 3, moyenne: 2, basse: 1 };   // ?qualite=… : finesse imposée
const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------------
//  Halo, vignettage et grain : ajoutés à la conversion finale des couleurs, que
//  three.js fait pour chaque point dessiné à l'écran. À installer avant la
//  préparation du premier matériau. Ces réglages sont partagés par tous.
// ---------------------------------------------------------------------
const uCinema = { value: { x: 1, y: 1, z: 1, w: CINEMA.vignettage } };   // centre de l'image (pixels), 1 / demi-diagonale, vignettage
const uGrain = { value: { x: CINEMA.grain, y: 0, z: 0, w: 1 } };         // force, décalage dans le temps, 1 = lumières vives seulement (petite image des halos), force du halo
const PARTAGES = { uCinema, uGrain, ...reglagesHalo };
THREE.ShaderChunk.tonemapping_pars_fragment += /* glsl */`
#if defined( TONE_MAPPING )
  #define CINEMA
  uniform vec4 uCinema;
  uniform vec4 uGrain;
  ${GLSL_HALO}
  vec3 toneMapping( vec3 color );
  vec3 cinema( vec3 c ) {
    vec3 h = fract( ( gl_FragCoord.xyx + uGrain.y * ( 1.0 - uGrain.z ) ) * 0.1031 );
    h += dot( h, h.yzx + 33.33 );
    float n = fract( ( h.x + h.y ) * h.z ) - 0.5;
    if ( uGrain.z > 0.5 ) {   // la formule annule la conversion pour l'écran, qui suit
      c = lumieresVives( c, n );
      return mix( pow( c * 0.9478672986 + 0.0521327014, vec3( 2.4 ) ), c * 0.0773993808, vec3( lessThanEqual( c, vec3( 0.04045 ) ) ) );
    }
    float d = distance( gl_FragCoord.xy, uCinema.xy ) * uCinema.z;
    return toneMapping( ( c + halo() * uGrain.w ) * ( 1.0 - uCinema.w * smoothstep( 0.35, 1.05, d ) ) * ( 1.0 + n * uGrain.x * 2.0 ) );
  }
#endif`;
THREE.ShaderChunk.tonemapping_fragment = /* glsl */`
#if defined( TONE_MAPPING )
  gl_FragColor.rgb = cinema( gl_FragColor.rgb );
#endif`;
for (const modele of Object.values(THREE.ShaderLib)) Object.assign(modele.uniforms, PARTAGES);

/**
 * Lumière qui s'ajoute à l'image (faisceau de la lampe, poussière, reflet des yeux). Sur ordinateur,
 * elle s'ajoute avant la conversion des couleurs pour l'écran. Ici l'image est déjà convertie : on ajoute ce
 * que cette lumière change à l'écran sur un fond sombre moyen, sinon elle paraîtrait trop faible ou trop forte.
 */
const AJOUT_A_L_ECRAN = /* glsl */`
  #ifdef TONE_MAPPING
  {
    const vec3 fond = vec3( 0.03, 0.022, 0.016 );
    gl_FragColor.rgb = linearToOutputTexel( vec4( toneMapping( fond + gl_FragColor.rgb ), 1.0 ) ).rgb - linearToOutputTexel( vec4( toneMapping( fond ), 1.0 ) ).rgb;
    gl_FragColor.rgb *= 1.0 - uGrain.z;   // trop faible pour avoir un halo
  }
  #endif`;

const blanc = canal => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.channel = canal; t.needsUpdate = true; return t; };
const BLANC = blanc(0), BLANC_CREUX = blanc(1), decales = new WeakSet();
/**
 * La carte graphique fabrique un programme pour chaque sorte de matière (avec ou sans image, relief, brillance…), et chacun
 * retarde l'ouverture de plusieurs dizaines de millisecondes. Ici, les matières ordinaires d'une même famille reçoivent
 * toutes les mêmes sortes d'images, blanches là où elles n'en ont pas, ce qui ne change rien à leur aspect : un seul
 * programme leur suffit. Deux familles : les surfaces simples et les velours.
 */
function completer(m, o) {
  if (!m.isMeshStandardMaterial || Object.hasOwn(m, 'onBeforeCompile') || o.isInstancedMesh || o.isSkinnedMesh) return;
  if (m.side !== THREE.FrontSide || m.transparent || m.alphaTest > 0 || m.vertexColors || m.bumpMap || m.emissiveMap) return;
  const velours = m.sheen > 0;
  if (m.isMeshPhysicalMaterial && (!velours || m.clearcoat > 0 || m.roughnessMap || m.metalnessMap)) return;
  // l'image des creux (ombrage de contact) passe toujours par le deuxième jeu de repères de l'objet
  if (m.aoMap && m.aoMap.channel === 0) { m.aoMap.channel = 1; decales.add(m.aoMap); }
  if (m.aoMap && decales.has(m.aoMap) && o.geometry.attributes.uv) o.geometry.setAttribute('uv1', o.geometry.attributes.uv);
  if (!m.aoMap) m.aoMap = BLANC_CREUX;
  if (!m.map) m.map = BLANC;
  if (!m.normalMap) { m.normalMap = BLANC; m.normalScale.set(0, 0); }
  if (velours) return;
  if (!m.roughnessMap) m.roughnessMap = BLANC;
  if (!m.metalnessMap) m.metalnessMap = BLANC;
}
/** Prépare un matériau au dessin direct : vignettage et grain pour les programmes maison, règle ci-dessus pour les lumières qui s'ajoutent. */
function preparerMateriau(m, o) {
  if (!params.has('separes')) completer(m, o);
  if (m.userData.direct) return;
  m.userData.direct = true;
  const ajout = m.blending === THREE.AdditiveBlending;
  if (ajout) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneMinusDstColorFactor; m.blendDst = THREE.OneFactor; }   // une lumière se remarque moins sur un fond déjà clair
  if (m.isShaderMaterial) {
    Object.assign(m.uniforms, PARTAGES);
    if (ajout) { m.fragmentShader = m.fragmentShader.replace(/\}\s*$/, AJOUT_A_L_ECRAN + '\n}'); m.needsUpdate = true; }
  } else if (ajout) {
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>', AJOUT_A_L_ECRAN).replace('#include <colorspace_fragment>', ''); };
    m.customProgramCacheKey = () => 'ajout';
    m.needsUpdate = true;
  }
}

/**
 * @param o.mode        () => 'loading' | 'intro' | 'room' | 'flying' | 'tv' | 'tableau' | 'debug'
 * @param o.trop        appelé une fois si le téléphone peine encore à la finesse la plus basse
 * @param o.qualite     qualité forcée (?qualite=…) ou null ; o.auto : corrections automatiques permises
 */
export function creerRendu({ renderer, scene, camera, room, mode, trop, qualite, auto }) {
  const R = REGLAGES, gl = renderer.getContext();
  const halos = creerHalos({ renderer, scene, camera, vives: oui => { uGrain.value.z = oui ? 1 : 0; } });
  for (const l of room.shadowLights) {
    l.shadow.mapSize.set(R.tailleOmbres, R.tailleOmbres);
    l.shadow.autoUpdate = false; l.shadow.needsUpdate = true;
  }

  // ---------- finesse de l'image ----------
  const forcee = FORCEES[qualite] || 0;
  const finesseMax = () => Math.min(devicePixelRatio || 1, R.crans[0]);
  /** Finesses utiles sur cet écran, de la plus fine à la plus légère. */
  const crans = () => { const max = finesseMax(); return [max, ...R.crans.filter(c => c < max - 0.05)]; };
  let finesse = Math.min(forcee || Infinity, finesseMax());
  const taille = new THREE.Vector2();
  /** Taille de l'image, en points de la page, et pixels calculés pour chacun. Un changement efface l'image affichée : toujours suivi d'un dessin. */
  function cadrer(large, haut, pixels) {
    renderer.getSize(taille);
    if (renderer.getPixelRatio() !== pixels) renderer.setPixelRatio(pixels);      // (rien à refaire si rien ne change : réserver une grande image prend du temps)
    if (taille.x !== large || taille.y !== haut) renderer.setSize(large, haut);
    room.atmosphere.setPixelRatio(pixels);
    const l = renderer.domElement.width, h = renderer.domElement.height, c = uCinema.value;
    c.x = l / 2; c.y = h / 2; c.z = 2 / Math.hypot(l, h);
    halos.redimensionner(large, haut);
  }
  function regler(f) { finesse = Math.min(f, finesseMax()); cadrer(innerWidth, innerHeight, finesse); }
  regler(finesse);

  // ---------- une image ----------
  let tour = 0, ombresFigees = false, depuisGrain = 0;
  /** `complete` : avec les ombres et les halos ; sinon ils restent tels quels. */
  function image(complete = true) {
    if (complete && !ombresFigees && ++tour % R.rythmeOmbres === 0) {   // les ombres bougent lentement : chacune est refaite de temps en temps, à tour de rôle
      const l = room.shadowLights[(tour / R.rythmeOmbres) % room.shadowLights.length];
      if (l.intensity > 0) l.shadow.needsUpdate = true;
    }
    halos.viser();
    renderer.render(scene, camera);
    if (complete) halos.suivre();
  }

  // ---------- chronomètre ----------
  const pixel = new Uint8Array(4);
  const attendre = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);   // lire un point oblige la carte graphique à finir ce qu'elle dessine
  /** Temps de calcul d'une image, en ms : le meilleur de plusieurs essais, pendant `duree` ms environ. */
  function chronometrer(duree) {
    renderer.setRenderTarget(null); attendre();
    const debut = performance.now();
    let mieux = Infinity, essais = 0, t0 = debut;
    do {
      image(); image(); attendre();
      const t1 = performance.now();
      mieux = Math.min(mieux, (t1 - t0) / 2); t0 = t1;
    } while (++essais < 2 || t0 - debut < duree);
    return mieux;
  }
  /** Choisit la finesse : la plus grande dont une image se calcule assez vite. Une mesure donne une idée des finesses suivantes. */
  function choisirFinesse() {
    const liste = crans(), notes = [];
    regler(liste[0]); chronometrer(50);   // mise en route : la carte graphique tourne au ralenti quand elle n'a rien à faire
    for (let k = 0; ;) {
      const t = chronometrer(50), c0 = liste[k];
      notes.push(`${t.toFixed(1)} ms à ${c0.toFixed(2)}×`);
      if (t <= R.temps || k === liste.length - 1) break;
      const suivante = liste.findIndex((c, i) => i > k && t * (0.35 + 0.65 * (c * c) / (c0 * c0)) <= R.temps);   // les deux tiers du temps environ suivent la surface de l'image
      k = suivante < 0 ? liste.length - 1 : suivante;
      regler(liste[k]);
    }
    api.mesures = notes;
    console.info(`[téléphone] ${notes.join(', ')} → finesse ${finesse.toFixed(2)}`);
  }

  // ---------- surveillance (avant de dessiner : changer la finesse efface l'image) ----------
  let cumul = 0, nombre = 0, attente = 2, essai = null, bride = false, calme = 0, prochain = 8, faible = 0;
  function oublierMesures() { cumul = 0; nombre = 0; attente = 1.5; essai = null; calme = 0; }
  function surveiller(reel) {
    if (!auto || forcee || document.hidden || mode() === 'intro' || mode() === 'loading') return;
    if (attente > 0) { attente -= reel; return; }
    cumul += reel; nombre++;
    if (cumul < 1.5) return;
    const ips = nombre / cumul, liste = crans(), i = liste.findIndex(c => c <= finesse + 0.01);
    cumul = 0; nombre = 0;
    if (essai) {   // on vient de baisser la finesse : est-ce que ça a servi ?
      const avant = essai; essai = null;
      if (ips < avant.ips * 1.12) {   // non : c'est le téléphone qui limite (mode économie d'énergie : 30 images par seconde). On remet l'image nette, une fois pour toutes.
        regler(avant.finesse); bride = true;
        console.info(`[téléphone] ${ips.toFixed(0)} images/s quelle que soit la finesse → on garde ${finesse.toFixed(2)}`);
        return;
      }
    }
    if (ips < R.imagesMin) {
      calme = 0;
      if (bride && ips > 24) return;
      if (i >= 0 && i < liste.length - 1) {
        essai = { finesse, ips };
        regler(liste[i + 1]); attente = 0.4;
        console.info(`[téléphone] ${ips.toFixed(0)} images/s → finesse ${finesse.toFixed(2)}`);
      } else if (!ombresFigees) { ombresFigees = true; attente = 1; }
      else if (ips < 24 && ++faible === 2) trop();
      return;
    }
    // tout va bien : on regarde quelques fois s'il y a de la marge pour une image plus fine (le téléphone était peut-être occupé pendant le chargement)
    bride = false; calme += 1.5;
    if (i > 0 && calme >= prochain && prochain < 60 && mode() === 'room') {
      calme = 0; prochain *= 2;
      const t = chronometrer(0), f = liste[i - 1];
      if (t * (f * f) / (finesse * finesse) < R.temps) { regler(f); console.info(`[téléphone] ${t.toFixed(1)} ms par image → finesse ${f.toFixed(2)}`); }
    }
  }

  // ---------- préparation pendant le chargement ----------
  const toutesOmbres = () => room.shadowLights.forEach(l => { l.shadow.needsUpdate = true; });
  const preparation = creerPreparation({
    renderer, scene, camera, adapter: preparerMateriau,
    dessiner() { toutesOmbres(); image(false); halos.calculer(); },
  });

  let depuisTele = 0;
  const api = {
    halos, mesures: null, chronometrer, image, cadrer, reglerFinesse: regler,   // pour les outils de mesure
    get qualite() { return 'téléphone ' + finesse.toFixed(2); },
    regler(nom) { if (FORCEES[nom]) regler(FORCEES[nom]); },
    /** Pixels calculés pour un point de l'écran quand la télé est en plein écran : tous, l'interface y est affichée par la page (tele_page.js). */
    finesseTele: () => Math.min(devicePixelRatio || 1, 4),
    /** Prépare des objets qui viennent d'être posés (voir preparation.js). */
    preparerObjets: preparation.objets,
    /** Tout est en place : choisit la finesse et calcule une première image complète, derrière l'écran de chargement. */
    async preparer() {
      await preparation.fini();
      const mur = room.backWall.visible;
      room.backWall.visible = false;             // on chronomètre la vue du salon
      if (forcee) regler(forcee); else choisirFinesse();
      room.backWall.visible = mur;
      toutesOmbres(); image(); halos.calculer(); image();
    },
    arriverTele() { oublierMesures(); },
    quitterTele() { oublierMesures(); toutesOmbres(); },
    retourSalon() { oublierMesures(); },
    arriverTableau() { oublierMesures(); },
    quitterTableau() { oublierMesures(); },
    redimensionner() { regler(finesse); },
    /**
     * Dessine une image. `reel` : temps écoulé depuis la précédente ; `surTele` : on regarde la télé de près ;
     * `pageDevant` : l'interface de la télé est affichée par la page ('calme' ou 'occupee' si elle défile ou s'anime).
     */
    dessiner(dt, reel, surTele, pageDevant) {
      const f = forces(surTele), k = 1 - Math.exp(-dt * 3);
      uCinema.value.w += (f.vignettage - uCinema.value.w) * k;
      uGrain.value.x += (f.grain - uGrain.value.x) * k;
      if ((depuisGrain += dt) > 0.04) { depuisGrain = 0; uGrain.value.y = Math.random() * 512; }   // comme sur une pellicule : 24 grains par seconde
      if (pageDevant) {
        // il ne reste que le fond de la télé et un peu de mur autour : on laisse la carte graphique à l'interface
        depuisTele += dt;
        if (pageDevant === 'occupee' || depuisTele < R.rythmeTele) return;
        uGrain.value.w = Math.max(0, uGrain.value.w - depuisTele * 5);   // le halo du texte de la télé s'efface : la page l'affiche sans
        depuisTele = 0;
        image(false);
        return;
      }
      uGrain.value.w = Math.min(1, uGrain.value.w + dt * 5);
      if (reel < 3) surveiller(reel);   // vrai temps écoulé (ignore un retour d'onglet)
      image();
    },
    oublierMesures,
  };
  return api;
}
