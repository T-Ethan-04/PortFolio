// =====================================================================
//  rendu_ordinateur.js — L'image du salon sur ordinateur : une chaîne
//  d'effets (contours lissés, ombres de contact, halos lumineux, vignettage
//  et grain) et trois niveaux de qualité. En qualité haute, le salon est
//  dessiné plus fin que l'écran quand la carte graphique le permet
//  (TRES_FIN). La qualité baisse quand l'ordinateur peine, et remonte dès
//  qu'il respire de nouveau (surveiller).
//  Téléphones et tablettes : voir rendu_telephone.js, qui offre les mêmes
//  fonctions à main.js.
// =====================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { affinerContacts, createCinematicPass, createSanitizePass, PasseScene } from './effects.js';
import { HALO } from './cinema.js';
import { creerPreparation } from './preparation.js';

// pixelRatio : finesse de l'image du salon (pixels calculés pour un point de la fenêtre).
// pixelRatioTV : finesse quand on regarde la télé ou le tableau de près, pour que le texte et la peinture soient nets.
// msaa : lissage des contours du salon (voir PasseScene dans effects.js).
const QUALITE = {
  haute:   { pixelRatio: 2,    pixelRatioTV: 2, ombres: true,  tailleOmbres: 2048, ao: true,  bloom: true,  msaa: 4, cinema: true,  atmosphere: true },
  moyenne: { pixelRatio: 1.25, pixelRatioTV: 2, ombres: true,  tailleOmbres: 1024, ao: false, bloom: true,  msaa: 2, cinema: true,  atmosphere: true },
  basse:   { pixelRatio: 1,    pixelRatioTV: 1, ombres: false, tailleOmbres: 512,  ao: false, bloom: false, msaa: 0, cinema: false, atmosphere: false },
};
const NIVEAUX = ['haute', 'moyenne', 'basse'];
// Très haute définition (qualité haute) : combien de points dessiner pour un pixel de l'écran, dans chaque sens. La vitesse de la
// carte graphique, mesurée pendant le chargement (etalonner), donne la plus grande finesse qui reste fluide.
const TRES_FIN = {
  max: 2,          // au-delà, l'œil ne voit plus de différence
  pas: 0.25,       // finesses essayées : 1, 1,25, 1,5…
  duree: 13.5,     // temps accordé à une image, en millisecondes (74 images par seconde : deux battements d'un écran à 144 Hz)
  points: 14e6,    // jamais plus de points que cela, pour ne pas remplir la mémoire de la carte graphique
};
const FPS_MIN = 45;     // images par seconde : en dessous, la qualité baisse d'un cran
const FPS_FIN = 49;     // la même limite, en très haute définition

/** Le navigateur ne lisse pas les contours lui-même : PasseScene s'en charge, dans la chaîne d'effets. */
export const LISSAGE_ECRAN = false;

/**
 * @param o.mode        () => 'loading' | 'intro' | 'room' | 'flying' | 'tv' | 'tableau' | 'debug'
 * @param o.cadrerTele  recale la vue de la télé (la finesse a changé pendant qu'elle est en plein écran)
 * @param o.trop        appelé une fois si l'ordinateur peine encore à la qualité la plus basse
 * @param o.qualite     qualité forcée (?qualite=…) ou null ; o.auto : baisse automatique permise
 * @param o.finesse     très haute définition forcée (?finesse=1 à 2), ou 0 : choisie selon la carte graphique
 * @param o.menuMax     largeur maximale de l'image du menu, en pixels
 */
export function creerRendu({ renderer, scene, camera, room, mode, cadrerTele, trop, qualite, auto, finesse: finesseForcee = 0, menuMax }) {
  const composer = new EffectComposer(renderer);
  const passeScene = new PasseScene(scene, camera);   // le salon, contours lissés
  composer.addPass(passeScene);
  const gtao = new GTAOPass(scene, camera, innerWidth / 2, innerHeight / 2);
  const gtaoSetSize = gtao.setSize.bind(gtao);   // occlusion calculée en demi-résolution (plus rapide)
  gtao.setSize = (w, h) => gtaoSetSize(Math.ceil(w / 2), Math.ceil(h / 2));
  const gtaoHide = gtao.overrideVisibility.bind(gtao);   // le faisceau lumineux ne doit pas créer d'ombre
  gtao.overrideVisibility = () => { gtaoHide(); room.noAO.forEach(o => { o.visible = false; }); };
  gtao.updateGtaoMaterial({ radius: 0.32, distanceExponent: 1.2, thickness: 1.2, scale: 1, samples: 16, distanceFallOff: 1 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 16 });
  gtao.blendIntensity = 0.8;
  affinerContacts(gtao);
  composer.addPass(gtao);
  const propre = createSanitizePass();   // évite les blocs noirs sur Safari
  composer.addPass(propre);
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), HALO.salon, HALO.rayon, HALO.seuil);
  composer.addPass(bloom);
  const cinema = createCinematicPass();
  composer.addPass(cinema);
  const sortie = new OutputPass();
  composer.addPass(sortie);

  let quality = QUALITE[qualite] ? qualite : 'haute';
  let netteteTV = true;   // image plus fine quand on regarde la télé ou le tableau de près (abandonnée si l'ordinateur peine)
  /** Finesse de l'image : pixels calculés pour un point de la fenêtre, dans le salon ou de près (télé, tableau). */
  function finesse(pres) {
    const q = QUALITE[quality];
    return Math.min(devicePixelRatio || 1, pres && netteteTV ? q.pixelRatioTV : q.pixelRatio);
  }
  let plafond = Math.min(TRES_FIN.max, Math.max(1, finesseForcee || (auto ? TRES_FIN.max : 1)));   // finesse maximale permise
  // Vitesse de la carte graphique (etalonner), en millisecondes par million de pixels : `fixe`, plus `point` multiplié par la finesse au carré.
  let vitesse = finesseForcee || !auto ? null : { fixe: 0, point: Infinity };   // pas encore mesurée : finesse de l'écran
  /** Très haute définition : points dessinés pour un pixel de l'image, quand celle-ci en compte `pr` par point de la fenêtre. (`v` à null : sans tenir compte de la carte graphique) */
  function surfinesse(pr, tele = mode() === 'tv', v = vitesse) {
    if (quality !== 'haute') return 1;
    const pixels = innerWidth * innerHeight * pr * pr / 1e6;
    let f = Math.min(plafond, Math.sqrt(TRES_FIN.points / 1e6 / pixels));
    if (tele) f = Math.min(f, menuMax * 1.1 / pr / Math.min(innerWidth, innerHeight * 16 / 9));   // pas plus fin que ce que l'image du menu peut suivre (1.1 : marge autour de la télé, voir tvView dans main.js)
    if (v) f = Math.min(f, Math.sqrt(Math.max(0, TRES_FIN.duree / pixels - v.fixe) / v.point));
    return Math.max(1, Math.floor(f / TRES_FIN.pas + 0.01) * TRES_FIN.pas);
  }
  const dePres = () => mode() === 'tv' || mode() === 'tableau';
  function appliquerFinesse() {
    const pr = finesse(dePres()), f = surfinesse(pr);
    passeScene.setFinesse(f); renderer.surfinesse = f;   // (surfinesse : lu par la neige, dont les flocons se mesurent en points)
    renderer.setPixelRatio(pr); composer.setPixelRatio(pr);
    room.atmosphere.setPixelRatio(pr * f);
    reglerOmbres();
  }
  /** En très haute définition, l'ombre du soleil, qui s'étire sur le sol, est deux fois plus fine : son bord n'est plus en dents de scie. */
  function reglerOmbres() {
    const fine = surfinesse(finesse(false), false) > 1;   // celle du salon : devant la télé, on ne refait pas les ombres
    for (const l of room.shadowLights) {
      const taille = QUALITE[quality].tailleOmbres * (fine && l.isDirectionalLight ? 2 : 1);
      if (l.shadow.mapSize.x === taille) continue;
      l.shadow.mapSize.set(taille, taille);
      if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }
    }
  }
  function applyQuality(name) {
    if (!QUALITE[name]) return;
    quality = name;
    const q = QUALITE[name];
    appliquerFinesse();
    if (renderer.shadowMap.enabled !== q.ombres) {
      renderer.shadowMap.enabled = q.ombres;
      scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
    }
    passeScene.setLissage(q.msaa);
    bloom.enabled = q.bloom;
    cinema.enabled = q.cinema;
    gtao.enabled = q.ao && mode() !== 'tv';
    room.atmosphere.setEnabled(q.atmosphere);
    composer.setSize(innerWidth, innerHeight);
    if (mode() === 'tv') cadrerTele();
  }
  applyQuality(quality);

  // Les programmes des effets se fabriquent pendant le chargement, tous en même temps. Sinon, à la première image, la page les attendrait un par un.
  sortie.material.defines = { SRGB_TRANSFER: '', ACES_FILMIC_TONE_MAPPING: '' };   // ce que OutputPass choisira
  const effets = [passeScene.copie.material, passeScene.reduction.material, propre.material, sortie.material, cinema.enabled && cinema.material,
    ...(gtao.enabled ? [gtao.gtaoMaterial, gtao.pdMaterial, gtao.copyMaterial, gtao.blendMaterial] : []),
    ...(bloom.enabled ? [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial] : [])];
  for (const m of effets.filter(Boolean)) {
    renderer.setRenderTarget(m === sortie.material ? null : composer.readBuffer);
    renderer.compile(new THREE.Mesh(undefined, m), camera);
  }
  renderer.setRenderTarget(null);

  // ---------- vitesse de la carte graphique ----------
  const gl = renderer.getContext(), pixel = new Uint8Array(4);
  /** Lire un pixel oblige à attendre que la carte graphique ait tout fini. */
  const attendre = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
  /** Temps de calcul d'une image, en millisecondes : moyenne de `n` images d'affilée. */
  function chrono(n) {
    attendre();
    const debut = performance.now();
    for (let i = 0; i < n; i++) composer.render(0);
    attendre();
    return (performance.now() - debut) / n;
  }
  /**
   * Choisit la finesse de la très haute définition : quelques images à la finesse de l'écran, puis quelques autres au plus fin,
   * derrière l'écran de chargement. Un ordinateur lent s'arrête à la première mesure, et garde la finesse de l'écran.
   */
  function etalonner() {
    if (!auto || finesseForcee || quality !== 'haute') return;
    /** La première image, toujours lente, ne compte pas (la carte graphique se réveille). */
    const mesurer = () => {
      const premiere = chrono(1); if (premiere > 200) return premiere;
      const essai = chrono(2); if (essai > TRES_FIN.duree * 3) return essai;
      return Math.min(chrono(4), chrono(4));
    };
    const pr = finesse(false), pixels = innerWidth * innerHeight * pr * pr / 1e6;
    vitesse = { fixe: 0, point: Infinity }; appliquerFinesse();
    const simple = mesurer() / pixels;
    vitesse = null; if (simple * pixels < TRES_FIN.duree) appliquerFinesse();
    const f = passeScene.finesse, point = f > 1 ? Math.max(0.01, (mesurer() / pixels - simple) / (f * f - 1)) : simple / 2;
    vitesse = { point, fixe: Math.max(0, simple - point) }; appliquerFinesse();
  }

  // ---------- rythme ----------
  // Certains écrans affichent 120 ou 144 images par seconde : plus que la carte graphique n'en calcule en très haute définition.
  // Plutôt que d'en manquer quelques-unes au hasard, ce qui rend le mouvement irrégulier, on dessine toujours une image sur deux (ou sur trois).
  /** Temps de calcul d'une image, en millisecondes, d'après la mesure (0 : inconnu). */
  function cout() {
    if (!vitesse || quality !== 'haute') return 0;
    const pr = renderer.getPixelRatio(), f = passeScene.finesse;
    return innerWidth * innerHeight * pr * pr / 1e6 * (vitesse.fixe + vitesse.point * f * f);
  }
  let ecran = 17, appel = 0, derniere = 0;   // temps entre deux images de l'écran (ms) ; heure du dernier appel, et de la dernière image dessinée
  /** L'écran demande une image : est-il trop tôt pour la dessiner ? */
  function tropTot(heure) {
    const d = Math.min(heure - appel, 50); appel = heure;
    if (d > 2) ecran += (d - ecran) * (d < ecran ? 0.5 : 0.01);
    const pas = Math.ceil(cout() / ecran - 0.15);
    if (pas > 1 && pas * ecran < 17.5 && heure - derniere < (pas - 0.5) * ecran) return true;   // (17,5 : jamais moins de 57 images par seconde)
    derniere = heure;
    return false;
  }

  // ---------- surveillance de la fluidité ----------
  // L'image saccade : la qualité baisse d'un cran. L'ordinateur respire de nouveau : elle remonte. Un ralentissement passager
  // (un autre logiciel au travail) ne doit pas laisser une image grossière jusqu'à la fin de la visite.
  const crans = [];                  // réglages quittés en baissant, du plus beau au dernier
  let repos = 10, attente = repos;   // secondes entre deux essais de remontée, et avant le prochain
  let revoir = 8;                    // secondes de salon avant de vérifier la mesure faite au chargement
  let fpsAcc = 0, fpsFrames = 0, lents = 0, fpsWait = 2, prevenu = false;
  function resetFps() { fpsAcc = 0; fpsFrames = 0; lents = 0; fpsWait = 2; }
  const reglages = () => ({ quality, plafond, netteteTV });
  function reprendre(r) {
    plafond = r.plafond; netteteTV = r.netteteTV;
    if (r.quality !== quality) applyQuality(r.quality);
    else { appliquerFinesse(); if (mode() === 'tv') cadrerTele(); }
  }
  /** Le réglage juste en dessous : la très haute définition s'en va d'abord, puis l'image plus fine de la télé et du tableau, puis toute la qualité baisse. */
  function dessous() {
    const r = reglages();
    if (passeScene.finesse > 1) r.plafond = Math.max(1, passeScene.finesse - 0.5);
    else if (dePres() && netteteTV && finesse(true) > finesse(false)) r.netteteTV = false;
    else if (quality !== 'basse') r.quality = NIVEAUX[NIVEAUX.indexOf(quality) + 1];
    else return null;   // déjà au plus léger
    return r;
  }
  /** Un cran de plus, gardé seulement si l'image se calcule assez vite. */
  function remonter() {
    if (chrono(2) > TRES_FIN.duree * 0.8) { attente = repos; return; }   // pas de marge : l'ordinateur est encore occupé
    const bas = reglages(), haut = crans.pop();
    reprendre(haut); chrono(1);
    if (chrono(2) < TRES_FIN.duree * 1.3) { repos = 10; attente = 4; noter('remonte'); }
    else { crans.push(haut); reprendre(bas); composer.render(0); repos = Math.min(repos * 2, 160); attente = repos; }   // trop tôt : le prochain essai attendra plus longtemps
    resetFps();
  }
  const noter = quoi => console.info(`[qualité] ${quoi} : ${quality}, finesse ${passeScene.finesse}`);
  function surveiller(dt) {
    if (!auto || mode() === 'intro' || mode() === 'loading' || document.hidden) return;
    if (fpsWait > 0) { fpsWait -= dt; return; }
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc < 2) return;
    const fps = fpsFrames / fpsAcc;
    attente -= fpsAcc; revoir -= fpsAcc; fpsAcc = 0; fpsFrames = 0;
    if (fps >= (passeScene.finesse > 1 ? FPS_FIN : FPS_MIN)) {
      lents = 0;
      if (mode() === 'flying') return;
      if (crans.length) { if (attente <= 0) remonter(); }
      else if (revoir <= 0 && mode() === 'room' && vitesse) {
        // pendant le chargement, l'ordinateur est parfois occupé ailleurs : s'il est en fait bien plus rapide, on refait la mesure
        revoir = Infinity;
        if (surfinesse(finesse(false), false, null) > passeScene.finesse && chrono(1) < 0.7 * cout()) { etalonner(); composer.render(0); noter('nouvelle mesure'); resetFps(); }
      }
      return;
    }
    if (++lents < 2) return;
    lents = 0;
    const bas = dessous();
    if (!bas && (prevenu || fps >= 24)) return;   // plus rien à alléger
    if (chrono(1) < 100 && chrono(2) < 500 / fps) { resetFps(); fpsWait = 10; return; }   // c'est le navigateur qui se bride (économie d'énergie, fenêtre cachée) : une image plus légère n'y changerait rien
    if (!bas) { prevenu = true; trop(); return; }
    crans.push(reglages()); reprendre(bas); composer.render(0);
    attente = repos; noter(`${fps.toFixed(0)} images par seconde, baisse`); resetFps();
  }

  const preparation = creerPreparation({
    renderer, scene, camera,
    cible: () => (passeScene.cible.samples ? passeScene.cible : composer.readBuffer),   // là où le salon est vraiment dessiné : ailleurs, ses programmes seraient fabriqués deux fois
    relief: gtao.enabled ? gtao.normalMaterial : null,
    dessiner: () => composer.render(),
  });

  return {
    composer, passeScene, gtao, bloom, cinema,   // pour mesurer le coût de chaque étape
    get qualite() { return quality; },
    regler: applyQuality,
    /** Points dessinés pour un point de la fenêtre quand la télé est en plein écran. */
    finesseTele: () => { const pr = finesse(true); return pr * surfinesse(pr, true); },
    /** Très haute définition : points dessinés pour un pixel, et vitesse mesurée de la carte graphique. */
    get finesse() { return { finesse: passeScene.finesse, plafond, vitesse }; },
    /** Prépare des objets qui viennent d'être posés (voir preparation.js). */
    preparerObjets: preparation.objets,
    /** Tout est en place : calcule une première image complète, derrière l'écran de chargement. */
    async preparer() {
      await preparation.fini();
      if (chrono(1) > 1000) return;   // ordinateur très lent : mesurer sa vitesse ne ferait que retarder l'ouverture
      etalonner(); composer.render();
    },
    /** La télé vient d'arriver en plein écran. */
    arriverTele() { gtao.enabled = false; bloom.strength = HALO.tele; appliquerFinesse(); resetFps(); },
    /** On quitte la télé (début du vol de retour). */
    quitterTele() { bloom.strength = HALO.salon; appliquerFinesse(); resetFps(); },
    /** De retour dans le salon (fin du vol). */
    retourSalon() { gtao.enabled = QUALITE[quality].ao; },
    /** Arrivée devant le tableau, et départ : la finesse change comme pour la télé, le reste de l'image est celui du salon. */
    arriverTableau() { appliquerFinesse(); resetFps(); },
    quitterTableau() { appliquerFinesse(); resetFps(); },
    /** La fenêtre a changé de taille (ou de finesse : zoom du navigateur, autre écran). */
    redimensionner() {
      appliquerFinesse();
      renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
    },
    tropTot,
    /** Dessine une image. `reel` : temps écoulé depuis la précédente ; `surTele` : on regarde la télé de près. */
    dessiner(dt, reel, surTele) {
      cinema.tick(dt, camera.aspect, surTele);
      composer.render(dt);
      if (reel < 3) surveiller(reel);   // vrai temps écoulé (ignore un retour d'onglet)
    },
    oublierMesures: resetFps,
  };
}
