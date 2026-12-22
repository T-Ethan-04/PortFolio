// =====================================================================
//  rendu_ordinateur.js — L'image du salon sur ordinateur : une chaîne
//  d'effets (contours lissés, ombres de contact, halos lumineux, vignettage
//  et grain), trois niveaux de qualité, et une baisse automatique quand
//  l'ordinateur peine.
//  Téléphones et tablettes : voir rendu_telephone.js, qui offre les mêmes
//  fonctions à main.js.
// =====================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createCinematicPass, createSanitizePass, PasseScene } from './effects.js';
import { HALO } from './cinema.js';
import { creerPreparation } from './preparation.js';

// pixelRatio : finesse de l'image du salon (pixels calculés pour un point de la fenêtre).
// pixelRatioTV : finesse quand la télé est en plein écran, pour que le texte du menu soit net.
// msaa : lissage des contours du salon (voir PasseScene dans effects.js).
const QUALITE = {
  haute:   { pixelRatio: 2,    pixelRatioTV: 2, ombres: true,  tailleOmbres: 2048, ao: true,  bloom: true,  msaa: 4, cinema: true,  atmosphere: true },
  moyenne: { pixelRatio: 1.25, pixelRatioTV: 2, ombres: true,  tailleOmbres: 1024, ao: false, bloom: true,  msaa: 2, cinema: true,  atmosphere: true },
  basse:   { pixelRatio: 1,    pixelRatioTV: 1, ombres: false, tailleOmbres: 512,  ao: false, bloom: false, msaa: 0, cinema: false, atmosphere: false },
};
const NIVEAUX = ['haute', 'moyenne', 'basse'];
const FPS_MIN = 45;     // en dessous, la qualité baisse d'un cran

/** Le navigateur ne lisse pas les contours lui-même : PasseScene s'en charge, dans la chaîne d'effets. */
export const LISSAGE_ECRAN = false;

/**
 * @param o.mode        () => 'loading' | 'intro' | 'room' | 'flying' | 'tv' | 'debug'
 * @param o.cadrerTele  recale la vue de la télé (la finesse a changé pendant qu'elle est en plein écran)
 * @param o.trop        appelé une fois si l'ordinateur peine encore à la qualité la plus basse
 * @param o.qualite     qualité forcée (?qualite=…) ou null ; o.auto : baisse automatique permise
 */
export function creerRendu({ renderer, scene, camera, room, mode, cadrerTele, trop, qualite, auto }) {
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
  let netteteTV = true;   // image plus fine quand la télé est en plein écran (abandonnée si l'ordinateur peine)
  /** Finesse de l'image : pixels calculés pour un point de la fenêtre, dans le salon ou télé en plein écran. */
  function finesse(surTV) {
    const q = QUALITE[quality];
    return Math.min(devicePixelRatio || 1, surTV && netteteTV ? q.pixelRatioTV : q.pixelRatio);
  }
  function appliquerFinesse() {
    const pr = finesse(mode() === 'tv');
    renderer.setPixelRatio(pr); composer.setPixelRatio(pr);
    room.atmosphere.setPixelRatio(pr);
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
    for (const l of room.shadowLights) {
      if (l.shadow.mapSize.x !== q.tailleOmbres) {
        l.shadow.mapSize.set(q.tailleOmbres, q.tailleOmbres);
        if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }
      }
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
  const effets = [passeScene.copie.material, propre.material, sortie.material, cinema.enabled && cinema.material,
    ...(gtao.enabled ? [gtao.gtaoMaterial, gtao.pdMaterial, gtao.copyMaterial, gtao.blendMaterial] : []),
    ...(bloom.enabled ? [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial] : [])];
  for (const m of effets.filter(Boolean)) {
    renderer.setRenderTarget(m === sortie.material ? null : composer.readBuffer);
    renderer.compile(new THREE.Mesh(undefined, m), camera);
  }
  renderer.setRenderTarget(null);

  // ---------- surveillance des FPS ----------
  let fpsAcc = 0, fpsFrames = 0, lowCount = 0, fpsWait = 2;
  function resetFps() { fpsAcc = 0; fpsFrames = 0; lowCount = 0; fpsWait = 2; }
  function monitorFps(dt) {
    if (!auto || mode() === 'intro' || mode() === 'loading' || document.hidden) return;
    if (fpsWait > 0) { fpsWait -= dt; return; }
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc < 2) return;
    const fps = fpsFrames / fpsAcc;
    fpsAcc = 0; fpsFrames = 0;
    if (fps >= FPS_MIN) { lowCount = 0; return; }
    if (++lowCount < 2) return;
    if (mode() === 'tv' && netteteTV && finesse(true) > finesse(false)) {
      // avant de baisser toute la qualité : renoncer à l'image plus fine de la télé
      netteteTV = false; appliquerFinesse(); cadrerTele();
      console.info(`[qualité] ${fps.toFixed(0)} FPS → télé moins fine`);
      resetFps();
      return;
    }
    const i = NIVEAUX.indexOf(quality);
    if (i < NIVEAUX.length - 1) {
      applyQuality(NIVEAUX[i + 1]);
      console.info(`[qualité] ${fps.toFixed(0)} FPS → qualité ${quality}`);
      resetFps();
    } else if (fps < 24) {
      trop();
      lowCount = -1e9;   // une seule fois
    }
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
    /** Pixels calculés pour un point de la fenêtre quand la télé est en plein écran. */
    finesseTele: () => finesse(true),
    /** Prépare des objets qui viennent d'être posés (voir preparation.js). */
    preparerObjets: preparation.objets,
    /** Tout est en place : calcule une première image complète, derrière l'écran de chargement. */
    async preparer() { await preparation.fini(); composer.render(); },
    /** La télé vient d'arriver en plein écran. */
    arriverTele() { gtao.enabled = false; bloom.strength = HALO.tele; appliquerFinesse(); resetFps(); },
    /** On quitte la télé (début du vol de retour). */
    quitterTele() { bloom.strength = HALO.salon; appliquerFinesse(); resetFps(); },
    /** De retour dans le salon (fin du vol). */
    retourSalon() { gtao.enabled = QUALITE[quality].ao; },
    /** La fenêtre a changé de taille (ou de finesse : zoom du navigateur, autre écran). */
    redimensionner() {
      appliquerFinesse();
      renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
    },
    /** Dessine une image. `reel` : temps écoulé depuis la précédente ; `surTele` : on regarde la télé de près. */
    dessiner(dt, reel, surTele) {
      cinema.tick(dt, camera.aspect, surTele);
      composer.render(dt);
      if (reel < 3) monitorFps(reel);   // vrai temps écoulé (ignore un retour d'onglet)
    },
    oublierMesures: resetFps,
  };
}
