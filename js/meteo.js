// =====================================================================
//  meteo.js — Le temps qui passe dans le salon : jour, nuit, météo et
//  température, plus le thermostat mural qui permet de tout régler.
//
//  • Une journée complète (24 h du salon) dure METEO.dureeJournee secondes.
//    Elle démarre à l'heure réelle du visiteur, puis défile.
//  • Chaque jour, à METEO.changement heures, une nouvelle météo est tirée
//    au hasard (grand soleil, nuageux, pluie ou neige), avec la température
//    du jour qui va avec. On passe d'une météo à l'autre en douceur.
//  • TOUS les réglages sont dans l'objet METEO juste en dessous.
//
//  Pour tester (à ajouter à la fin de l'adresse du site) :
//    ?meteo=soleil · ?meteo=nuageux · ?meteo=pluie · ?meteo=neige   force la météo
//    ?heure=7h30                    heure de départ du salon
//    ?cycle=60                      une journée en 60 s (?cycle=0 : heure réelle, sans défilement)
//  Dans la console du navigateur :
//    __portfolio.meteo('pluie')     change la météo ('auto' = tirage au hasard)
//    __portfolio.heure(19.5)        change l'heure du salon
// =====================================================================
import * as THREE from 'three';

export const METEO = {
  dureeJournee: 240,     // secondes réelles pour 24 h dans le salon (240 = 4 minutes)
  changement: 4,         // heure du salon à laquelle la météo du jour est tirée (4 h du matin)
  transition: 14,        // secondes pour passer d'une météo à l'autre

  // chances de tirage de chaque météo (pas besoin que le total fasse 1)
  chances: { soleil: 0.35, nuageux: 0.25, pluie: 0.25, neige: 0.15 },

  // nom affiché, températures du jour (°C, tirées entre les deux valeurs),
  // couvert : 0 = ciel dégagé, 1 = ciel complètement bouché (soleil caché)
  // brume   : brume en plus (ou en moins) dans la forêt
  types: {
    soleil:  { nom: 'Grand soleil', nomNuit: 'Nuit étoilée', min: [12, 17], max: [24, 30], couvert: 0,    brume: -0.25 },
    nuageux: { nom: 'Nuageux',      nomNuit: 'Nuit nuageuse', min: [7, 11], max: [14, 18], couvert: 0.68, brume: 0.12 },
    pluie:   { nom: 'Pluie',        nomNuit: 'Pluie',         min: [5, 9],  max: [10, 14], couvert: 0.93, brume: 0.32 },
    neige:   { nom: 'Neige',        nomNuit: 'Neige',         min: [-6, -2], max: [-1, 2], couvert: 0.86, brume: 0.18 },
  },

  // particules (qualité haute ; divisées par deux en qualité basse)
  pluie: { gouttes: 1600, vitesse: 7.5, longueur: 0.36, opacite: 0.42 },
  neige: { flocons: 1800, vitesse: 0.55, taille: 0.024, opacite: 0.9 },
};

export const TYPES = ['soleil', 'nuageux', 'pluie', 'neige'];

// Thermostat : heure du salon pour chaque bouton. La ligne du jour, dessous, va de 4 h à 4 h : un quart par bouton.
const MOMENTS = { matin: 7, midi: 13, soir: 19, nuit: 1 };
const DEBUT_JOURNEE = 4;

// icônes (format SVG 24 × 24, traits) : servent au panneau et à l'écran du thermostat
const NUAGE = 'M16.5 14H8a4 4 0 1 1 .7-7.94A5 5 0 0 1 18.4 9 2.6 2.6 0 0 1 16.5 14z';
export const ICONES = {
  soleil: ['M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'],
  lune: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'],
  nuageux: ['M17.5 19H8a5 5 0 1 1 .9-9.92A6 6 0 0 1 20.2 12a3.6 3.6 0 0 1-2.7 7z'],
  pluie: [NUAGE, 'M8 17.5l-1 3M12 17.5l-1 3M16 17.5l-1 3'],
  neige: [NUAGE, 'M8 17.5v.01M7 21v.01M12 18v.01M11 21.5v.01M16 17.5v.01M15 21v.01'],
  thermometre: ['M14 14.76V4.5a2 2 0 0 0-4 0v10.26a4 4 0 1 0 4 0z'],
};
export function iconeSVG(nom, epaisseur = 2) {
  const traits = (ICONES[nom] || []).map(d => `<path d="${d}"/>`).join('');
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${epaisseur}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${traits}</svg>`;
}

// =====================================================================
//  Horloge du salon, météo du jour et température
// =====================================================================
const params = new URLSearchParams(location.search);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Lit une heure écrite librement : "12", "7.5", "7,5", "7h30", "19:45", "7h". */
export function lireHeure(v) {
  if (v == null || v === '') return null;
  const m = String(v).trim().toLowerCase().match(/^(\d{1,2})(?:[.,](\d+))?(?:\s*[h:]\s*(\d{1,2})?)?$/);
  if (!m) return null;
  let h = +m[1];
  if (m[2]) h += parseFloat('0.' + m[2]);
  if (m[3]) h += +m[3] / 60;
  return h >= 0 && h <= 24 ? h % 24 : null;
}
function heureReelle() { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; }

/** Tire une météo au hasard selon METEO.chances (différente de `exclu` si possible). */
function tirerType(exclu) {
  const C = METEO.chances, total = TYPES.reduce((s, k) => s + (C[k] || 0), 0);
  let t = 'soleil';
  for (let essai = 0; essai < 6; essai++) {
    let r = Math.random() * total;
    t = TYPES.find(k => (r -= C[k] || 0) <= 0) || 'soleil';
    if (t !== exclu) break;
  }
  return t;
}

/** Format « 14:20 » d'une heure décimale (arrondie au pas indiqué, en minutes). */
export function formatHeure(h, pas = 1) {
  let m = Math.floor((h * 60) / pas) * pas;
  m = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export class Climat {
  constructor() {
    const fixe = lireHeure(params.get('heure'));
    const cycle = params.get('cycle');
    /** secondes réelles pour 24 h ; 0 = pas de défilement */
    this.duree = cycle === null ? METEO.dureeJournee : Math.max(0, parseFloat(cycle) || 0);
    /** true : le salon suit l'heure réelle du visiteur (?cycle=0 sans ?heure=) */
    this.reelle = this.duree === 0 && fixe === null;
    this.heure = fixe ?? heureReelle();
    this.pause = false;
    const force = params.get('meteo');
    this.auto = !TYPES.includes(force);
    this.type = this.auto ? tirerType() : force;
    this.journee = this.tirerTemperatures(this.type);
    /** mélange en cours des météos (0 à 1 chacune, total 1) : sert aux transitions */
    this.poids = Object.fromEntries(TYPES.map(k => [k, k === this.type ? 1 : 0]));
    this.temperature = this.cibleTemperature();
    this.ecouteurs = [];
  }

  tirerTemperatures(type) {
    const T = METEO.types[type];
    return { min: rnd(...T.min), max: rnd(...T.max) };
  }
  /** Température du moment : la plus basse vers 3 h, la plus haute vers 15 h. */
  cibleTemperature() {
    const { min, max } = this.journee;
    return min + (max - min) * (1 + Math.cos((this.heure - 15) / 24 * 2 * Math.PI)) / 2;
  }

  /** À appeler à chaque image. Le temps est mesuré ici : la journée garde sa durée même si l'ordinateur rame. */
  avancer() {
    const now = performance.now();
    const dt = Math.min(1, Math.max(0, (now - (this.dernier ?? now)) / 1000));   // au retour sur l'onglet : pas de saut
    this.dernier = now;
    if (this.reelle) this.heure = heureReelle();
    else if (!this.pause && this.duree > 0) {
      const pas = dt * 24 / this.duree;
      const avant = (METEO.changement - this.heure + 24) % 24;   // heures restantes avant le tirage
      this.heure = (this.heure + pas) % 24;
      if (this.auto && avant > 0 && avant <= pas) this.changerType(tirerType(this.type));
    }
    const k = 1 - Math.exp(-dt * 4 / METEO.transition);
    for (const t of TYPES) this.poids[t] += ((t === this.type ? 1 : 0) - this.poids[t]) * k;
    this.temperature += (this.cibleTemperature() - this.temperature) * (1 - Math.exp(-dt * 1.2));
  }

  changerType(t) {
    if (!TYPES.includes(t) || t === this.type) return;
    this.type = t;
    this.journee = this.tirerTemperatures(t);
    this.signaler();
  }
  /** Choix du visiteur : 'soleil', 'nuageux', 'pluie', 'neige' ou 'auto'. */
  choisir(t) {
    if (t === 'auto' || t == null) this.auto = true;
    else { this.auto = false; this.changerType(t); }
    this.signaler();
  }
  /** Change l'heure du salon (ex. 19.5 ou "7h30"). */
  regler(h) {
    const v = typeof h === 'number' ? h : lireHeure(h);
    if (v == null || Number.isNaN(v)) return this.heure;
    this.heure = ((v % 24) + 24) % 24;
    this.reelle = false;
    return this.heure;
  }
  /** Le temps s'arrête à cette heure ; sans heure, il passe de nouveau tout seul. */
  arreterA(h) {
    this.pause = h != null;
    if (this.pause) this.regler(h);
    this.signaler();
  }

  get nuit() { return this.heure < 6.4 || this.heure > 20.4; }
  get nom() { const T = METEO.types[this.type]; return this.nuit ? T.nomNuit : T.nom; }
  get icone() { return this.type === 'soleil' && this.nuit ? 'lune' : this.type; }

  /** Ce que la météo change à la lumière (valeurs mélangées pendant les transitions). */
  effets() {
    let couvert = 0, brume = 0;
    for (const t of TYPES) { couvert += this.poids[t] * METEO.types[t].couvert; brume += this.poids[t] * METEO.types[t].brume; }
    return { couvert, brume, soleil: this.poids.soleil, pluie: this.poids.pluie, neige: this.poids.neige };
  }

  onChange(cb) { this.ecouteurs.push(cb); }
  signaler() { for (const cb of this.ecouteurs) cb(this); }
}

// =====================================================================
//  Pluie, neige et gouttes sur la vitre
//  Tout est animé par la carte graphique (aucun calcul par goutte en JS).
// =====================================================================
const finShader = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

export function creerEffetsMeteo(room) {
  const B = room.baie, scene = room.scene;
  // volume dehors, devant la baie (un peu plus large pour les vues de biais)
  const Z = { x0: -8.2, x1: B.xVitre - 0.15, y0: -0.6, y1: 3.6, z0: B.z0 - 2.2, z1: B.z1 + 1.3 };
  const H = Z.y1 - Z.y0;
  const temps = { value: 0 };
  const position = () => [rnd(Z.x0, Z.x1), rnd(Z.y0, Z.y1), rnd(Z.z0, Z.z1)];

  // ---------- pluie : traits fins qui tombent en biais ----------
  const P = METEO.pluie, NP = P.gouttes;
  const posP = new Float32Array(NP * 6), boutP = new Float32Array(NP * 2), graineP = new Float32Array(NP * 2);
  for (let i = 0; i < NP; i++) {
    const p = position(), g = Math.random();
    for (let j = 0; j < 2; j++) { posP.set(p, (i * 2 + j) * 3); boutP[i * 2 + j] = j; graineP[i * 2 + j] = g; }
  }
  const geoP = new THREE.BufferGeometry();
  geoP.setAttribute('position', new THREE.BufferAttribute(posP, 3));
  geoP.setAttribute('aBout', new THREE.BufferAttribute(boutP, 1));
  geoP.setAttribute('aGraine', new THREE.BufferAttribute(graineP, 1));
  const uPluie = {
    uTemps: temps, uQuantite: { value: 0 }, uY0: { value: Z.y0 }, uH: { value: H },
    uLong: { value: P.longueur }, uVitesse: { value: P.vitesse }, uVent: { value: new THREE.Vector2(-0.05, 0.11) },
    uCouleur: { value: new THREE.Color() }, uOpacite: { value: P.opacite },
  };
  const pluie = new THREE.LineSegments(geoP, new THREE.ShaderMaterial({
    uniforms: uPluie, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute float aBout, aGraine;
      uniform float uTemps, uQuantite, uY0, uH, uLong, uVitesse; uniform vec2 uVent;
      varying float vA;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - uTemps * uVitesse * (0.8 + 0.4 * aGraine) - uY0, uH) + uY0 - aBout * uLong;
        p.xz += uVent * (uY0 + uH - p.y);                 // le vent incline la pluie
        vA = mix(0.1, 1.0, aBout);                        // traînée : transparente en haut
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        if (aGraine > uQuantite) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);   // goutte inactive
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCouleur; uniform float uOpacite; varying float vA;
      void main() { gl_FragColor = vec4(uCouleur, uOpacite * vA); ${finShader} }`,
  }));
  pluie.frustumCulled = false; pluie.name = 'pluie'; pluie.visible = false; pluie.renderOrder = 2;

  // ---------- neige : flocons ronds qui tombent en tourbillonnant ----------
  const N = METEO.neige, NN = N.flocons;
  const posN = new Float32Array(NN * 3), graineN = new Float32Array(NN);
  for (let i = 0; i < NN; i++) { posN.set(position(), i * 3); graineN[i] = Math.random(); }
  const geoN = new THREE.BufferGeometry();
  geoN.setAttribute('position', new THREE.BufferAttribute(posN, 3));
  geoN.setAttribute('aGraine', new THREE.BufferAttribute(graineN, 1));
  const uNeige = {
    uTemps: temps, uQuantite: { value: 0 }, uY0: { value: Z.y0 }, uH: { value: H },
    uVitesse: { value: N.vitesse }, uTaille: { value: N.taille }, uDemiHauteur: { value: 500 },
    uCouleur: { value: new THREE.Color() }, uOpacite: { value: N.opacite },
  };
  const neige = new THREE.Points(geoN, new THREE.ShaderMaterial({
    uniforms: uNeige, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute float aGraine;
      uniform float uTemps, uQuantite, uY0, uH, uVitesse, uTaille, uDemiHauteur;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - uTemps * uVitesse * (0.6 + 0.8 * aGraine) - uY0, uH) + uY0;
        p.x += sin(uTemps * 0.7 + aGraine * 40.0) * 0.12;
        p.z += cos(uTemps * 0.5 + aGraine * 23.0) * 0.18 + sin(uTemps * 0.23 + aGraine * 9.0) * 0.1;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uTaille * (0.55 + 0.9 * aGraine) * projectionMatrix[1][1] * uDemiHauteur / -mv.z;
        gl_Position = projectionMatrix * mv;
        if (aGraine > uQuantite) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCouleur; uniform float uOpacite;
      void main() {
        float a = smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5));
        if (a < 0.01) discard;
        gl_FragColor = vec4(uCouleur, a * uOpacite); ${finShader}
      }`,
  }));
  neige.frustumCulled = false; neige.name = 'neige'; neige.visible = false; neige.renderOrder = 2;

  // ---------- vitre : gouttes et coulures (pluie), givre dans les coins (neige) ----------
  const larg = B.z1 - B.z0, haut = B.y1 - B.y0;
  const uVitre = {
    uTemps: temps, uPluie: { value: 0 }, uGivre: { value: 0 },
    uTaille: { value: new THREE.Vector2(larg, haut) }, uLumiere: { value: new THREE.Color() },
  };
  const vitre = new THREE.Mesh(new THREE.PlaneGeometry(larg, haut), new THREE.ShaderMaterial({
    uniforms: uVitre, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTemps, uPluie, uGivre; uniform vec2 uTaille; uniform vec3 uLumiere;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bruit(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * bruit(p); p *= 2.07; a *= 0.5; } return s; }
      // une goutte posée : un peu sombre au centre, reflet clair en haut à gauche
      vec2 goutte(vec2 f, float r) {
        float d = length(f);
        float corps = smoothstep(r, r * 0.55, d);
        float reflet = smoothstep(r * 0.42, 0.0, length(f - vec2(-0.3, 0.35) * r));
        return vec2(corps, reflet);
      }
      void main() {
        vec2 p = vUv * uTaille;                    // en mètres
        float alpha = 0.0; vec3 col = uLumiere;
        if (uPluie > 0.003) {
          // petites gouttes posées, qui apparaissent et s'évaporent
          for (int c = 0; c < 2; c++) {
            float taille = c == 0 ? 0.026 : 0.047;
            vec2 g = p / taille + float(c) * 17.3, id = floor(g), f = fract(g) - 0.5;
            float h = hash(id);
            vec2 o = (vec2(hash(id + 1.3), hash(id + 7.1)) - 0.5) * 0.5;
            float vie = fract(uTemps * (0.04 + 0.05 * h) + h * 7.0);
            float present = step(1.0 - uPluie * (c == 0 ? 0.6 : 0.35), hash(id + 3.3)) * smoothstep(0.0, 0.08, vie) * smoothstep(1.0, 0.75, vie);
            vec2 gt = goutte(f - o, mix(0.12, 0.3, hash(id + 5.9))) * present;
            alpha += gt.x * 0.12 + gt.y * 0.32;
          }
          // coulures : une goutte qui descend en laissant une traînée
          float col_ = p.x / 0.11, cid = floor(col_);
          float hc = hash(vec2(cid, 4.0));
          if (hash(vec2(cid, 9.0)) < uPluie * 0.55) {
            float vitesse = 0.12 + 0.22 * hc;
            float yTete = uTaille.y * (1.0 - fract(uTemps * vitesse / uTaille.y + hc * 5.0));
            float x = (cid + 0.5 + (hc - 0.5) * 0.6) * 0.11 + sin(p.y * 9.0 + hc * 20.0) * 0.004;
            float dx = abs(p.x - x), dy = p.y - yTete;
            float tete = smoothstep(0.0075, 0.004, length(vec2(dx, dy * 0.8)));
            float trainee = smoothstep(0.0022, 0.0006, dx) * step(0.0, dy) * smoothstep(0.35, 0.0, dy);
            alpha += tete * 0.55 + trainee * 0.22;
          }
          alpha *= uPluie;
        }
        if (uGivre > 0.003) {
          // givre qui part des bords de la vitre
          float bord = min(min(vUv.x, 1.0 - vUv.x) * uTaille.x, min(vUv.y, 1.0 - vUv.y) * uTaille.y);
          float n = fbm(p * 7.0), cristaux = fbm(p * 70.0);
          float givre = smoothstep(0.17, 0.0, bord + (n - 0.5) * 0.16) * smoothstep(0.35, 0.75, cristaux + 0.25);
          float a = givre * uGivre * 0.5;
          col = mix(col, vec3(0.9, 0.95, 1.0) * max(0.15, dot(uLumiere, vec3(0.33))), a / max(alpha + a, 1e-3));
          alpha += a;
        }
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85)); ${finShader}
      }`,
  }));
  vitre.position.set(B.xVitre + 0.012, (B.y0 + B.y1) / 2, (B.z0 + B.z1) / 2);
  vitre.rotation.y = Math.PI / 2; vitre.renderOrder = 4; vitre.name = 'vitreMeteo'; vitre.visible = false;

  scene.add(pluie, neige, vitre);
  if (room.noAO) room.noAO.push(pluie, neige, vitre);
  const taille = new THREE.Vector2();

  return {
    objets: [pluie, neige, vitre],
    /**
     * @param m        effets de la météo (Climat.effets())
     * @param lumiere  couleur de la lumière du dehors (pluie, neige)
     * @param interieur couleur de la lumière de la pièce (reflets des gouttes)
     * @param leger    true en qualité basse : deux fois moins de particules
     */
    update(t, renderer, m, lumiere, interieur, leger) {
      temps.value = t;
      const f = leger ? 0.5 : 1;
      uPluie.uQuantite.value = m.pluie * f;
      uNeige.uQuantite.value = m.neige * f;
      pluie.visible = m.pluie > 0.01;
      neige.visible = m.neige > 0.01;
      uPluie.uCouleur.value.copy(lumiere);
      uNeige.uCouleur.value.copy(lumiere);
      renderer.getDrawingBufferSize(taille);
      const fin = renderer.surfinesse || 1;   // très haute définition : le salon est dessiné plus fin que l'image (rendu_ordinateur.js)
      uNeige.uDemiHauteur.value = taille.y / 2 * fin;
      uPluie.uOpacite.value = Math.min(1, P.opacite * fin);   // un trait de pluie fait toujours un pixel de large : plus fin, il paraîtrait plus pâle
      uVitre.uPluie.value = smooth(0.15, 1, m.pluie);
      uVitre.uGivre.value = smooth(0.2, 1, m.neige);
      uVitre.uLumiere.value.copy(interieur);
      vitre.visible = uVitre.uPluie.value > 0.003 || uVitre.uGivre.value > 0.003;
    },
  };
}

// =====================================================================
//  Thermostat : écran du thermostat 3D + panneau (comme le lecteur de musique)
// =====================================================================
/** Couleur d'accent selon la température (bleu glacé → doré → orangé). */
function teinte(temp) {
  const froid = new THREE.Color('#8ec5ff'), doux = new THREE.Color('#ffd08a'), chaud = new THREE.Color('#ff9a5c');
  return temp < 12 ? froid.lerp(doux, smooth(-2, 12, temp)) : doux.lerp(chaud, smooth(16, 28, temp));
}

export function brancherThermostat(climat, room, $) {
  const boite = $('climat'), bouton = $('cliBtn');
  const icone = $('cliIcone'), temp = $('cliTemp'), info = $('cliInfo'), montre = $('cliMontre'), curseur = $('cliHeure');
  const choix = [...boite.querySelectorAll('[data-meteo]')], moments = [...boite.querySelectorAll('[data-moment]')];
  curseur.min = DEBUT_JOURNEE; curseur.max = DEBUT_JOURNEE + 24;
  bouton.insertAdjacentHTML('afterbegin', iconeSVG('thermometre'));
  for (const b of choix) if (b.dataset.meteo !== 'auto') b.insertAdjacentHTML('afterbegin', iconeSVG(b.dataset.meteo));

  // ---------- écran du thermostat (texture dessinée sur un canvas) ----------
  const T = room.thermostat, g = T.canvas.getContext('2d'), W = T.canvas.width, Ht = T.canvas.height;
  const chemins = {};
  for (const [k, v] of Object.entries(ICONES)) chemins[k] = v.map(d => new Path2D(d));
  let cle = '';
  function dessinerEcran(force) {
    const t = Math.round(climat.temperature), ic = climat.icone, hm = formatHeure(climat.heure, 10);
    const k = `${t}|${ic}|${hm}`;
    if (k === cle && !force) return;
    cle = k;
    const accent = '#' + teinte(climat.temperature).getHexString();
    g.fillStyle = '#06080c'; g.fillRect(0, 0, W, Ht);
    const halo = g.createRadialGradient(W / 2, Ht * 0.52, 8, W / 2, Ht * 0.52, W * 0.75);
    halo.addColorStop(0, accent + '40'); halo.addColorStop(1, accent + '00');
    g.fillStyle = halo; g.fillRect(0, 0, W, Ht);
    // anneau de réglage
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 4;
    g.beginPath(); g.arc(W / 2, Ht * 0.52, W * 0.4, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
    g.strokeStyle = accent; g.lineCap = 'round';
    const part = clamp01((climat.temperature + 6) / 36);
    g.beginPath(); g.arc(W / 2, Ht * 0.52, W * 0.4, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * part)); g.stroke();
    // icône météo
    g.save(); g.translate(W / 2 - 18, Ht * 0.12); g.scale(1.5, 1.5);
    g.strokeStyle = accent; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const p of chemins[ic] || []) g.stroke(p);
    g.restore();
    // température et heure
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 70px Inter, system-ui, sans-serif'; g.fillText(`${t}°`, W / 2 + 8, Ht * 0.53);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '500 24px Inter, system-ui, sans-serif';
    g.fillText(hm, W / 2, Ht * 0.86);
    T.texture.needsUpdate = true;
  }
  document.fonts && document.fonts.ready.then(() => dessinerEcran(true));

  // ---------- panneau ----------
  /** Moment de la journée à cette heure : chacun occupe un quart de la ligne du jour. */
  const momentA = h => Object.keys(MOMENTS)[Math.floor(((h - DEBUT_JOURNEE + 24) % 24) / 6)];
  /** Soleil ou lune sur la poignée de la ligne du jour. */
  const astre = nom => `url("data:image/svg+xml,${encodeURIComponent(iconeSVG(nom, 2.4).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"').replace('currentColor', nom === 'lune' ? '#2a3a78' : '#c25a00'))}")`;
  let glisse = false;
  function rafraichir() {
    const t = climat.temperature;
    boite.style.setProperty('--cli', '#' + teinte(t).getHexString());
    if (icone.dataset.nom !== climat.icone) { icone.dataset.nom = climat.icone; icone.innerHTML = iconeSVG(climat.icone); }
    temp.textContent = `${Math.round(t)} °C`;
    info.textContent = `${climat.nom} · ${Math.round(climat.journee.min)}° à ${Math.round(climat.journee.max)}°`;
    const moment = momentA(climat.heure), ciel = climat.nuit ? 'lune' : 'soleil';
    montre.textContent = formatHeure(climat.heure, 5);
    if (!glisse) curseur.value = String(((climat.heure - DEBUT_JOURNEE + 24) % 24 + DEBUT_JOURNEE).toFixed(2));
    curseur.setAttribute('aria-valuetext', `${montre.textContent}, ${moment}`);
    if (curseur.dataset.ciel !== ciel) { curseur.dataset.ciel = ciel; curseur.style.setProperty('--astre', astre(ciel)); }
    for (const b of choix) b.setAttribute('aria-pressed', String(b.dataset.meteo === (climat.auto ? 'auto' : climat.type)));
    for (const b of moments) b.setAttribute('aria-pressed', String(b.dataset.moment === (climat.pause ? moment : 'auto')));
  }
  climat.onChange(rafraichir);

  const ouvert = () => !boite.hidden;
  function ouvrir(oui) {
    boite.hidden = !oui;
    bouton.classList.toggle('on', oui); bouton.setAttribute('aria-expanded', String(oui));
    document.body.classList.toggle('climat-ouvert', oui);
    if (oui) rafraichir();
  }
  const montrer = () => ouvrir(true), cacher = () => ouvrir(false);
  const basculer = () => (ouvert() ? cacher() : montrer());
  bouton.addEventListener('click', basculer);
  $('cliFermer').addEventListener('click', cacher);
  for (const b of choix) b.addEventListener('click', () => climat.choisir(b.dataset.meteo));
  for (const b of moments) b.addEventListener('click', () => climat.arreterA(MOMENTS[b.dataset.moment]));
  curseur.addEventListener('input', () => { glisse = true; climat.arreterA(+curseur.value); });
  curseur.addEventListener('change', () => { glisse = false; });
  curseur.addEventListener('pointerup', () => { glisse = false; });

  let attente = 0;
  return {
    montrer, cacher, basculer,
    update(dt) {
      dessinerEcran();
      if ((attente -= dt) > 0 || !ouvert()) return;
      attente = 0.25;
      rafraichir();
    },
  };
}
