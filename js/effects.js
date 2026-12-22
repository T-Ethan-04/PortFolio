// =====================================================================
//  effects.js — Rendu "cinéma" sur ordinateur : vignettage, grain, aberration
//  chromatique légère sur les bords. Très peu coûteux (une seule passe).
//  Et le dessin du salon avec lissage des contours (PasseScene).
//  Réglages dans cinema.js ; sur téléphone, voir rendu_telephone.js.
// =====================================================================
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import { CINEMA, forces } from './cinema.js';

// ---------------------------------------------------------------------
//  Dessin du salon, contours lissés (MSAA). Seule cette étape a besoin du
//  lissage : le salon est donc dessiné dans son propre tampon lissé, puis
//  recopié dans la chaîne d'effets, qui travaille sans lissage. (Avant,
//  chaque effet repassait par un tampon lissé : du travail perdu pour la
//  carte graphique.) Le temps gagné sert à calculer l'image à la pleine
//  finesse de l'écran.
//
//  Très haute définition : quand la carte graphique le permet, le salon est
//  dessiné plus fin que l'écran (`finesse` points par pixel dans chaque
//  sens, jusqu'à 2), puis réduit à la taille de l'image. Chaque pixel devient
//  la moyenne de tout ce qu'il couvre : plus de contours en escalier, et les
//  petits détails (visage, textes, lattes) restent justes. Les effets
//  suivants travaillent à la taille de l'image : ils ne coûtent pas plus cher.
// ---------------------------------------------------------------------
const REDUCTION = /* glsl */`
  uniform sampler2D tImage; uniform vec2 uTaille, uPas;   // taille de l'image fine, et nombre de ses points par pixel
  varying vec2 vUv;
  // La moyenne se fait sur les couleurs telles que l'œil les verra, pas sur la lumière brute : sinon, le bord d'une lampe, bien
  // plus lumineux que le reste, garderait ses escaliers.
  vec3 versOeil(vec3 c) { c = clamp(c, 0.0, 6e4); return sqrt(c / (1.0 + max(c.r, max(c.g, c.b)))); }
  vec3 versLumiere(vec3 c) { c *= c; return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }
  void main() {
    vec2 debut = vUv * uTaille - uPas * 0.5, fin = debut + uPas;   // ce que couvre ce pixel, en points de l'image fine
    ivec2 coin = ivec2(floor(debut + 1e-3)), bord = ivec2(uTaille) - 1;
    vec3 somme = vec3(0.0); float poids = 0.0;
    for (int y = 0; y < 3; y++) for (int x = 0; x < 3; x++) {
      ivec2 i = coin + ivec2(x, y);
      vec2 part = clamp(min(fin, vec2(i) + 1.0) - max(debut, vec2(i)), 0.0, 1.0);   // part de ce point qui tombe dans le pixel
      float p = part.x * part.y;
      if (p < 1e-3) continue;
      somme += versOeil(texelFetch(tImage, clamp(i, ivec2(0), bord), 0).rgb) * p; poids += p;
    }
    gl_FragColor = vec4(versLumiere(somme / poids), 1.0);
  }`;

export class PasseScene extends RenderPass {
  constructor(scene, camera) {
    super(scene, camera);
    this.cible = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
    this.copie = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
      vertexShader: CopyShader.vertexShader, fragmentShader: CopyShader.fragmentShader,
      depthTest: false, depthWrite: false,
    }));
    this.finesse = 1;
    this.reduction = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tImage: { value: null }, uTaille: { value: new THREE.Vector2() }, uPas: { value: new THREE.Vector2() } },
      vertexShader: CopyShader.vertexShader, fragmentShader: REDUCTION,
      depthTest: false, depthWrite: false,
    }));
  }
  /** Lissage des contours : 4, 2 ou 0 (aucun : le salon est alors dessiné directement dans la chaîne d'effets). */
  setLissage(n) {
    if (this.cible.samples !== n) { this.cible.samples = n; this.cible.dispose(); }
  }
  /** Points dessinés pour un pixel de l'image, dans chaque sens (1 à 2). À suivre d'un setSize. */
  setFinesse(f) { this.finesse = f; }
  setSize(w, h) {
    const { uTaille, uPas } = this.reduction.material.uniforms;
    uTaille.value.set(Math.round(w * this.finesse), Math.round(h * this.finesse));
    uPas.value.set(uTaille.value.x / Math.floor(w), uTaille.value.y / Math.floor(h));
    this.cible.setSize(uTaille.value.x, uTaille.value.y);
  }
  render(renderer, writeBuffer, readBuffer, dt, masque) {
    const fine = this.finesse > 1;
    if ((!this.cible.samples && !fine) || this.renderToScreen) return super.render(renderer, writeBuffer, readBuffer, dt, masque);
    super.render(renderer, writeBuffer, this.cible, dt, masque);
    const suite = fine ? this.reduction : this.copie;
    suite.material.uniforms[fine ? 'tImage' : 'tDiffuse'].value = this.cible.texture;
    renderer.setRenderTarget(readBuffer);
    suite.render(renderer);
  }
  dispose() { this.cible.dispose(); for (const q of [this.copie, this.reduction]) { q.material.dispose(); q.dispose(); } }
}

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
  /** Ajuste en douceur l'effet (atténué sur l'écran de la télé pour la lisibilité). */
  pass.tick = (dt, aspect, onTV) => {
    const u = pass.uniforms, k = 1 - Math.exp(-dt * 3), f = forces(onTV);
    u.uTime.value += dt;
    u.uAspect.value = aspect;
    u.uVignette.value += (f.vignettage - u.uVignette.value) * k;
    u.uCA.value += (f.aberration - u.uCA.value) * k;
    u.uGrain.value += (f.grain - u.uGrain.value) * k;
  };
  return pass;
}

// ---------------------------------------------------------------------
//  Ombres de contact (GTAOPass) : elles sont calculées deux fois moins
//  fines que l'image, pour aller vite. Au moment de les poser, chaque pixel
//  prend l'ombre de ceux de ses voisins qui ont sa couleur : elle s'arrête
//  net au contour des objets. Sinon, elle déborde d'un objet sur l'autre et
//  laisse une file de tirets clairs le long des bords.
// ---------------------------------------------------------------------
export function affinerContacts(gtao) {
  const pose = gtao.blendMaterial;
  pose.uniforms.tImage = gtao.copyMaterial.uniforms.tDiffuse;   // l'image, que GTAOPass vient de recopier
  pose.fragmentShader = /* glsl */`
    uniform float intensity; uniform sampler2D tDiffuse, tImage; varying vec2 vUv;
    vec3 teinte(vec2 uv) { vec3 c = clamp(texture2D(tImage, uv).rgb, 0.0, 6e4); return sqrt(c / (1.0 + c)); }
    void main() {
      vec2 n = vec2(textureSize(tDiffuse, 0)), p = vUv * n - 0.5, coin = floor(p), f = p - coin;   // place du pixel entre les quatre ombres voisines
      vec3 ici = teinte(vUv);
      float somme = 0.0, total = 0.0;
      for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
        vec2 uv = (coin + vec2(x, y) + 0.5) / n;
        vec3 ecart = teinte(uv) - ici;
        float poids = (x == 0 ? 1.0 - f.x : f.x) * (y == 0 ? 1.0 - f.y : f.y) * (exp(-40.0 * dot(ecart, ecart)) + 1e-4);
        if (poids > 0.0) { somme += texture2D(tDiffuse, uv).r * poids; total += poids; }
      }
      gl_FragColor = vec4(vec3(mix(1.0, total > 0.0 ? somme / total : 1.0, intensity)), 1.0);
    }`;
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
