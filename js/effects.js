// =====================================================================
//  effects.js — Rendu "cinéma" : vignettage, grain, aberration
//  chromatique légère sur les bords. Très peu coûteux (une seule passe).
//  Et le dessin du salon avec lissage des contours (PasseScene).
// =====================================================================
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

// ---------------------------------------------------------------------
//  Dessin du salon, contours lissés (MSAA). Seule cette étape a besoin du
//  lissage : le salon est donc dessiné dans son propre tampon lissé, puis
//  recopié dans la chaîne d'effets, qui travaille sans lissage. (Avant,
//  chaque effet repassait par un tampon lissé : du travail perdu pour la
//  carte graphique.) Le temps gagné sert à calculer l'image à la pleine
//  finesse de l'écran.
// ---------------------------------------------------------------------
export class PasseScene extends RenderPass {
  constructor(scene, camera) {
    super(scene, camera);
    this.cible = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
    this.copie = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
      vertexShader: CopyShader.vertexShader, fragmentShader: CopyShader.fragmentShader,
      depthTest: false, depthWrite: false,
    }));
  }
  /** Lissage des contours : 4, 2 ou 0 (aucun : le salon est alors dessiné directement dans la chaîne d'effets). */
  setLissage(n) {
    if (this.cible.samples !== n) { this.cible.samples = n; this.cible.dispose(); }
  }
  setSize(w, h) { this.cible.setSize(w, h); }
  render(renderer, writeBuffer, readBuffer, dt, masque) {
    if (!this.cible.samples || this.renderToScreen) return super.render(renderer, writeBuffer, readBuffer, dt, masque);
    super.render(renderer, writeBuffer, this.cible, dt, masque);
    this.copie.material.uniforms.tDiffuse.value = this.cible.texture;
    renderer.setRenderTarget(readBuffer);
    this.copie.render(renderer);
  }
  dispose() { this.cible.dispose(); this.copie.material.dispose(); this.copie.dispose(); }
}

export const CINEMA = {
  vignettage: 0.42,   // assombrissement des coins (0 = aucun)
  grain: 0.028,       // grain de pellicule (0 = aucun)
  aberration: 0.0018, // décalage des couleurs sur les bords (0 = aucun)
};

const CinematicShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: CINEMA.vignettage },
    uGrain: { value: CINEMA.grain },
    uCA: { value: CINEMA.aberration },
    uAspect: { value: 1 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uVignette, uGrain, uCA, uAspect;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 dir = vUv - 0.5;
      float d = length(dir * vec2(uAspect, 1.0)) / length(vec2(uAspect, 1.0) * 0.5);
      vec2 off = dir * uCA * d * d;
      vec4 c = texture2D(tDiffuse, vUv);
      c.r = texture2D(tDiffuse, vUv + off).r;
      c.b = texture2D(tDiffuse, vUv - off).b;
      c.rgb *= 1.0 - uVignette * smoothstep(0.35, 1.05, d);
      float n = hash(vUv * vec2(1931.0, 1373.0) + fract(uTime * 7.31)) - 0.5;
      c.rgb *= 1.0 + n * uGrain * 2.0;
      gl_FragColor = c;
    }`,
};

export function createCinematicPass() {
  const pass = new ShaderPass(CinematicShader);
  pass.targets = { vignette: CINEMA.vignettage, grain: CINEMA.grain, ca: CINEMA.aberration };
  /** Ajuste en douceur l'effet (atténué sur l'écran de la télé pour la lisibilité). */
  pass.tick = (dt, aspect, onTV) => {
    const u = pass.uniforms, k = 1 - Math.exp(-dt * 3);
    u.uTime.value += dt;
    u.uAspect.value = aspect;
    u.uVignette.value += ((onTV ? 0.12 : pass.targets.vignette) - u.uVignette.value) * k;
    u.uCA.value += ((onTV ? 0 : pass.targets.ca) - u.uCA.value) * k;
    u.uGrain.value += ((onTV ? pass.targets.grain * 0.4 : pass.targets.grain) - u.uGrain.value) * k;
  };
  return pass;
}

// ---------------------------------------------------------------------
//  Sécurité Safari : certaines cartes graphiques Apple produisent parfois
//  des valeurs invalides (NaN) qui deviennent de grands blocs noirs une fois
//  étalées par le halo lumineux. Cette passe les neutralise avant le halo.
// ---------------------------------------------------------------------
const SanitizeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 64.0), c.a);
    }`,
};
export function createSanitizePass() { return new ShaderPass(SanitizeShader); }
