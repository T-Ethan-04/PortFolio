// =====================================================================
//  halos.js — Le halo des lumières vives sur téléphone : bandeau LED,
//  ampoule, soleil au sol, ciel derrière la baie…
//
//  Sur ordinateur, il est calculé sur l'image entière, à chaque image. Ici,
//  on dessine de temps en temps une toute petite image du salon où seules
//  les lumières vives apparaissent, puis on la floute (même calcul et mêmes
//  réglages que sur l'ordinateur, voir cinema.js). Chaque point du salon
//  ajoute ensuite à sa couleur le halo qui tombe sur lui (voir cinema() dans
//  rendu_telephone.js). Un halo est flou : rien ne montre qu'il a été calculé
//  en petit. Et comme il est accroché au mur de la télé, il suit la vue entre
//  deux calculs.
// =====================================================================
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { HALO } from './cinema.js';

const FINESSE = 0.6;     // pixels de la petite image pour un point de l'écran
const MARGE = 1.12;      // elle déborde un peu de l'écran, pour rester bonne quand la vue tourne
const RYTHME = 4;        // refaite une image sur 4…
const ANGLE = 0.015;     // … ou dès que la vue a tourné d'autant (en radians)
const MUR_TELE = -3.45;  // position du mur de la télé
const PLAGE = 32;        // lumière la plus vive que retient la petite image (1 = le blanc de l'écran)
const FLOUS = [[3, 1], [5, 0.8], [7, 0.6], [9, 0.4], [11, 0.2]];   // cinq flous superposés, de plus en plus larges : rayon et part de chacun (ceux d'UnrealBloomPass, sur ordinateur)

/** Réglages partagés par tous les matériaux du salon (installés par rendu_telephone.js). Le halo est dans un tableau : three.js en copie l'adresse, pas l'image. */
export const reglagesHalo = { tHalo: { value: [null] }, uHaloVue: { value: new Float32Array(9) } };
export const GLSL_HALO = /* glsl */`
  uniform sampler2D tHalo[ 1 ];
  uniform mat3 uHaloVue;
  /** Halo qui tombe sur ce point de l'écran. */
  vec3 halo() { vec3 p = uHaloVue * vec3( gl_FragCoord.xy, 1.0 ); return texture2D( tHalo[ 0 ], p.xy / p.z ).rgb; }
  /** Ce que retient la petite image : les lumières vives seulement, ramenées entre 0 et 1. n : grain, qui évite les paliers. */
  vec3 lumieresVives( vec3 c, float n ) {
    return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) > ${HALO.seuil.toFixed(3)} ? min( c / ${PLAGE.toFixed(1)}, 1.0 ) + n / 255.0 : vec3( 0.0 );
  }`;

/** @param o.vives  vives(true) : le salon ne montre que ses lumières vives (voir lumieresVives) */
export function creerHalos({ renderer, scene, camera, vives }) {
  // Même format que l'écran, et « isXRRenderTarget » (three.js y dessine alors comme à l'écran) : la carte graphique
  // réutilise les programmes déjà préparés. Dans un autre format, elle les préparerait une seconde fois au chargement.
  const petite = new THREE.WebGLRenderTarget(4, 4, { samples: renderer.lissageEcran });
  petite.isXRRenderTarget = true; petite.texture.colorSpace = THREE.SRGBColorSpace; petite.texture.internalFormat = 'RGBA8';
  const toile = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  const flous = FLOUS.map(([rayon]) => ({ rayon, h: toile(), v: toile() })), resultat = toile();
  reglagesHalo.tHalo.value[0] = resultat.texture;

  const passe = (uniforms, fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms, fragmentShader, depthTest: false, depthWrite: false,
    vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`,
  }));
  const flouter = passe({ tImage: { value: null }, uPas: { value: new THREE.Vector2() }, uRayon: { value: 3 } }, /* glsl */`
    uniform sampler2D tImage; uniform vec2 uPas; uniform float uRayon; varying vec2 vUv;
    void main() {
      vec3 total = texture2D( tImage, vUv ).rgb; float poids = 1.0;
      for ( float i = 1.0; i < uRayon; i += 1.0 ) {
        float p = exp( -0.5 * i * i / ( uRayon * uRayon ) );
        total += ( texture2D( tImage, vUv + uPas * i ).rgb + texture2D( tImage, vUv - uPas * i ).rgb ) * p;
        poids += 2.0 * p;
      }
      gl_FragColor = vec4( total / poids, 1.0 );
    }`);
  const reunir = passe({
    tFlous: { value: flous.map(f => f.v.texture) },
    uParts: { value: FLOUS.map(([, part]) => PLAGE * HALO.salon * THREE.MathUtils.lerp(part, 1.2 - part, HALO.rayon)) },
  }, /* glsl */`
    uniform sampler2D tFlous[ 5 ]; uniform float uParts[ 5 ]; varying vec2 vUv;
    void main() {
      gl_FragColor = vec4( texture2D( tFlous[ 0 ], vUv ).rgb * uParts[ 0 ] + texture2D( tFlous[ 1 ], vUv ).rgb * uParts[ 1 ]
        + texture2D( tFlous[ 2 ], vUv ).rgb * uParts[ 2 ] + texture2D( tFlous[ 3 ], vUv ).rgb * uParts[ 3 ] + texture2D( tFlous[ 4 ], vUv ).rgb * uParts[ 4 ], 1.0 );
    }`);
  const dessiner = (p, cible) => { renderer.setRenderTarget(cible); p.render(renderer); };

  const oeil = new THREE.PerspectiveCamera(), sens = new THREE.Quaternion();
  oeil.matrixAutoUpdate = false;
  for (const [p, cible] of [[flouter, flous[0].h], [reunir, resultat]]) {   // ces deux programmes sont fabriqués en même temps que ceux du salon
    renderer.setRenderTarget(cible); renderer.compile(new THREE.Mesh(undefined, p.material), oeil);
  }
  renderer.setRenderTarget(null);
  // Rectangle que remplit la petite image, à la distance du mur de la télé : son centre, sa largeur et sa hauteur (vecteurs).
  const centre = new THREE.Vector3(), largeur = new THREE.Vector3(1, 0, 0), hauteur = new THREE.Vector3(0, 1, 0);
  const droite = new THREE.Vector3(), haut = new THREE.Vector3(), arriere = new THREE.Vector3(), ecart = new THREE.Vector3(), taille = new THREE.Vector2();
  const rectangle = new THREE.Matrix3(), rayons = new THREE.Matrix3(), cadre = new THREE.Matrix3().set(1, 0, 0.5, 0, 1, 0.5, 0, 0, 1);
  let images = 0;

  /** À appeler juste avant chaque image du salon : pour chaque pixel, dit où regarder dans le halo (calculé pour une vue un peu plus ancienne). */
  function viser() {
    camera.updateMatrixWorld();
    const e = camera.projectionMatrix.elements;
    camera.matrixWorld.extractBasis(droite, haut, arriere);
    ecart.setFromMatrixPosition(camera.matrixWorld).sub(centre).negate();
    renderer.getDrawingBufferSize(taille);
    droite.divideScalar(e[0]); haut.divideScalar(e[5]);
    const x = 2 / taille.x, y = 2 / taille.y;
    rayons.set(   // direction du regard pour le pixel (x, y)
      droite.x * x, haut.x * y, -droite.x - haut.x - arriere.x,
      droite.y * x, haut.y * y, -droite.y - haut.y - arriere.y,
      droite.z * x, haut.z * y, -droite.z - haut.z - arriere.z);
    rectangle.set(largeur.x, hauteur.x, ecart.x, largeur.y, hauteur.y, ecart.y, largeur.z, hauteur.z, ecart.z).invert();
    reglagesHalo.uHaloVue.value.set(rectangle.multiply(rayons).premultiply(cadre).elements);
  }

  /** Refait le halo, tel que vu maintenant. */
  function calculer() {
    images = 0;
    // la vue de la caméra, un peu plus large
    camera.updateMatrixWorld();
    oeil.matrix.copy(camera.matrixWorld); oeil.updateMatrixWorld(true);
    oeil.projectionMatrix.copy(camera.projectionMatrix);
    const e = oeil.projectionMatrix.elements;
    e[0] /= MARGE; e[5] /= MARGE;
    oeil.projectionMatrixInverse.copy(oeil.projectionMatrix).invert();
    sens.copy(camera.quaternion);
    camera.matrixWorld.extractBasis(largeur, hauteur, arriere);
    centre.setFromMatrixPosition(camera.matrixWorld);
    const d = THREE.MathUtils.clamp(arriere.z > 0.1 ? (centre.z - MUR_TELE) / arriere.z : 1, 0.5, 9);
    centre.addScaledVector(arriere, -d);
    largeur.multiplyScalar(2 * d / e[0]); hauteur.multiplyScalar(2 * d / e[5]);

    vives(true);
    renderer.setRenderTarget(petite); renderer.render(scene, oeil);
    vives(false);
    let image = petite;
    const u = flouter.material.uniforms;
    for (const f of flous) {
      u.uRayon.value = f.rayon;
      u.tImage.value = image.texture; u.uPas.value.set(1 / f.h.width, 0); dessiner(flouter, f.h);
      u.tImage.value = f.h.texture; u.uPas.value.set(0, 1 / f.h.height); dessiner(flouter, f.v);
      image = f.v;
    }
    dessiner(reunir, resultat);
    renderer.setRenderTarget(null);
  }

  return {
    calculer, viser, petite, resultat,
    /** À appeler après chaque image du salon. */
    suivre() {
      if (++images >= RYTHME || sens.angleTo(camera.quaternion) > ANGLE) calculer();
    },
    /** Taille de l'écran, en points de la page. */
    redimensionner(large, haut) {
      const k = FINESSE * MARGE, l = Math.max(8, Math.round(large * k)), h = Math.max(8, Math.round(haut * k));
      if (petite.width === l && petite.height === h) return;
      petite.setSize(l, h); resultat.setSize(l, h);
      flous.forEach((f, i) => { const n = 2 ** i; for (const t of [f.h, f.v]) t.setSize(Math.max(1, Math.round(l / n)), Math.max(1, Math.round(h / n))); });
      images = RYTHME;
    },
  };
}
