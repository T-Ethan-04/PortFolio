// =====================================================================
//  tvmenu.js — Le menu "façon console" affiché sur la télé.
//
//  Trois écrans, comme sur une console :
//   1. ACCUEIL : une rangée de vignettes (une par section de content.json)
//      avec leur nom. On en choisit une et on la « lance ».
//   2. SECTION : la vignette grandit, remplit l'écran, puis la section
//      s'ouvre sur son propre écran. Sa mise en page dépend de "affichage"
//      dans content.json :
//         "profil"      carte d'identité + points clés
//         "cartes"      grandes cartes (projets) — utilisé par défaut
//         "etiquettes"  groupes d'étiquettes (compétences)
//         "frise"       frise chronologique (expériences, formation)
//         "contact"     grandes touches (email, LinkedIn, CV…)
//   3. FICHE : un élément qui a une "page" s'ouvre en grand (texte, image, lien).
//
//  Un élément qui contient lui-même des "elements" est un DOSSIER (un projet,
//  par exemple) : il se lance comme une section et s'ouvre sur son propre écran,
//  à l'intérieur de la section. Échap remonte d'un niveau.
//
//  • L'interface est dessinée sur un canvas transparent, pensé en 1920×1080 ;
//    sa taille réelle suit celle de la télé à l'écran (setTaille) pour rester
//    nette. Le fond animé (vagues de lumière, scintillements) est calculé par
//    un shader.
//  • Sur téléphone, la télé est petite : tvmenu_telephone.js redessine les mêmes écrans
//    en plus gros (setFormat), et le contenu défile au doigt.
//  • Toutes les données viennent de content.json.
//  • Réglages (taille des vignettes, durée du lancement) : objet MENU ci-dessous.
//
//  Navigation :  ← → ↑ ↓  se déplacer   Entrée  ouvrir   Échap  revenir
//  Au doigt :    toucher pour ouvrir, glisser pour faire défiler
// =====================================================================
import * as THREE from 'three';
import { pageParagraphs, elementLink } from './content.js';
import { maintenant } from './eclairage.js';
import { font, creerToile, rr, drawIcon, wrap, equilibrer, clampLines, ellipsize, fitFont, fitWrap, decouper, iconeDuLien, libelleDuLien, initials, foncer, photoRonde } from './dessin.js';
import { TELEPHONE } from './tvmenu_telephone.js';

const W = 1920, H = 1080;

/** Réglages du menu (tailles en pixels de l'écran 1920 × 1080, durées en secondes). */
export const MENU = {
  vignette: { petite: 220, grande: 300, ecart: 30, bas: 552 },   // vignettes de l'accueil
  lancement: 0.85,   // animation quand on lance une section
  fermeture: 0.38,   // retour à l'accueil
  // Télé en plein écran : clarté maximale des couleurs d'une section dans le fond animé (0 à 1). Un orange ou un vert clair
  // y est assombri jusque-là : toutes les sections ont ainsi la même profondeur, et les textes blancs s'y lisent aussi bien.
  // Là où les rubans de lumière se croisent, leur éclat est retenu (plus « croisement » est grand, plus il l'est).
  clarte: { fond: 0.18, rubans: 0.26, croisement: 8 },
};
const MARGE = 80;
const ZONE = { x: MARGE, y: 306, w: W - 2 * MARGE, h: 676 };   // zone de contenu d'un écran de section
/** Format de dessin normal (ordinateur, tablette). Le format « téléphone » est décrit dans tvmenu_telephone.js. */
const ORDINATEUR = {
  nom: 'ordinateur', W, H, ZONE,
  fondProfond: true,      // voir MENU.clarte (le format téléphone, lui, pose un voile sombre derrière ses textes)
  barre: W - 46,          // barre de défilement d'une section
  largeurTitre: 1500,     // place du titre pendant le lancement d'une section
  etiquettes: { colonnes: 3, tailles: [1.14, 1.08, 1.02, 0.97, 0.93, 0.89, 0.85, 0.82] },
};
const AFFICHAGES = ['profil', 'cartes', 'etiquettes', 'frise', 'contact'];
const TOUCHES = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Escape', 'Backspace', 'Home', 'End'];

const clamp01 = x => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class TVMenu {
  /**
   * @param {object} content  données normalisées (content.js)
   * @param {object} opts     { onAction(action), onAnnounce(texte), onSound(nom), onSection(section), onSortie(), onNiveau() }
   */
  constructor(content, opts = {}) {
    this.profil = content.profil;
    this.sections = content.sections;
    const V = MENU.vignette;
    const capacite = Math.floor((W - 2 * MARGE - V.grande) / (V.petite + V.ecart)) + 1;   // vignettes qui tiennent à l'écran
    this.maxVisible = Math.max(3, Math.min(capacite, content.reglages.vignettesVisibles || 6));
    this.onAction = opts.onAction || (() => {});
    this.onAnnounce = opts.onAnnounce || (() => {});
    this.onSound = opts.onSound || (() => {});
    this.onSection = opts.onSection || (() => {});
    this.onSortie = opts.onSortie || (() => {});   // flèche « Salon » du format téléphone
    this.onNiveau = opts.onNiveau || (() => {});   // on a ouvert ou refermé un écran (voir profondeur)
    this.instant = !!opts.reducedMotion;
    this.F = opts.telephone ? TELEPHONE : ORDINATEUR;   // format de dessin (setFormat)
    this.tactile = !!opts.tactile;   // au doigt : pas d'élément « sélectionné », seulement celui qu'on touche
    this.appui = null;               // zone sous le doigt
    this.elan = 0;                   // vitesse de défilement gardée quand le doigt se lève (pixels du menu par seconde)

    this.canvas = creerToile(W, H);   // taille de départ ; setTaille() la règle ensuite sur l'écran réel
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.material = createScreenMaterial(this.texture);
    this.uniforms = this.material.uniforms;
    this.dansLaPage = false;   // vrai quand la page affiche elle-même le canvas (tele_page.js) : l'image du salon n'a plus à le suivre

    const start = this.sections.findIndex(s => s.id === content.reglages.sectionDepart);
    this.sel = Math.max(0, start);   // vignette sélectionnée (accueil)
    this.offset = 0;                 // première vignette visible (défilement)
    this.vue = 'accueil';            // 'accueil' | 'section'
    this.ouverte = this.sel;         // section lancée
    this.pile = [];                  // dossiers ouverts dans la section, du premier au plus profond
    this.focus = 'elements';         // dans une section : 'elements' | 'bouton'
    this.item = 0;                   // élément focalisé
    this.cols = 1;                   // colonnes de la mise en page affichée (navigation ← →)
    this.cadres = [];                // emplacement des éléments (pour le défilement)
    this.pastilles = [];             // emplacement de la pastille des dossiers (départ de leur lancement)
    this.coupes = new Set();         // éléments dont le texte ne tient pas : ils s'ouvrent en fiche
    this.cadresVignettes = [];       // emplacement des vignettes (départ de l'animation de lancement)
    this.cadreBouton = null;
    this.detail = null;              // fiche ouverte
    this.trans = null;               // animation en cours (lancement / retour à l'accueil)
    this.hover = null;               // zone survolée à la souris
    this.regions = [];               // zones cliquables du dernier dessin
    this.images = new Map();
    this.teintes = new Map();
    this.base = 1;                   // opacité du calque en cours de dessin

    // animation
    this.w = this.sections.map((_, i) => (i === this.sel ? 1 : 0));   // grossissement des vignettes
    this.scroll = 0; this.scrollTarget = 0;                            // défilement des vignettes
    this.defil = 0; this.defilCible = 0; this.defilMax = 0; this.suivre = false;   // défilement d'une section
    this.fade = 1; this.hoverTV = 0; this.hoverTarget = 0; this.proche = 0;
    this.dirty = true;
    this.targetA = new THREE.Color(); this.targetB = new THREE.Color();
    this.setSectionColors(true);

    // photo de profil facultative (content.json → profil.photo)
    if (this.profil.photo) this.portrait = this.getImage(this.profil.photo);

    this.draw();
  }

  /** Section sélectionnée sur l'accueil (c'est aussi celle qui est ouverte). */
  get section() { return this.sections[this.sel]; }

  /** Écran affiché quand une section est lancée : la section, ou le dossier ouvert à l'intérieur. */
  get ecran() { return this.pile.length ? this.pile[this.pile.length - 1].ecran : this.sections[this.ouverte]; }

  /** Nombre d'écrans ouverts par-dessus l'accueil : section, dossiers, fiche. */
  get profondeur() { return this.vue === 'section' ? 1 + this.pile.length + (this.detail ? 1 : 0) : 0; }

  /** Format de dessin : celui du téléphone (tout en plus gros) ou celui de l'ordinateur. */
  setFormat(telephone) {
    const F = telephone ? TELEPHONE : ORDINATEUR;
    if (F === this.F) return;
    this.F = F;
    this.approcher(this.proche);
    this.finirAnimation();   // une animation commencée dans l'autre format s'arrête net
    this.hover = this.appui = null; this.elan = 0; this.suivre = true;
    this.draw();
  }

  finirAnimation() {
    if (!this.trans) return;
    const fin = this.trans.fin;
    this.trans = null;
    if (fin) fin();
  }

  /** Dessine un morceau de l'écran : dans sa version « téléphone » si ce format est actif et s'il en a une, sinon dans sa version normale. */
  partie(nom, ...args) { return ((this.F.parties && this.F.parties[nom]) || this[nom]).apply(this, args); }

  /** Le fond de la télé et l'ambiance du salon prennent les couleurs de l'écran `s`. */
  setSectionColors(immediate, s = this.section) {
    if (!s) return;
    this.targetA.set(s.couleurs[0]); this.targetB.set(s.couleurs[1]);
    if (immediate) { this.uniforms.uColA.value.copy(this.targetA); this.uniforms.uColB.value.copy(this.targetB); }
    this.onSection(s);
  }

  /** Télé vue du canapé (0) ou en plein écran (1) : en s'approchant, le fond gagne en profondeur (voir MENU.clarte). */
  approcher(k) { this.proche = k; this.uniforms.uProfond.value = this.F.fondProfond ? k : 0; }

  /** Survol de la télé depuis le salon (léger halo). */
  setHover(on) { this.hoverTarget = on ? 1 : 0; }

  /**
   * Taille réelle de l'image du menu, en pixels. Le dessin reste pensé en 1920 × 1080 : il est
   * simplement tracé plus fin ou plus gros. main.js donne ici la taille exacte que l'écran de la
   * télé occupe à l'écran de l'ordinateur : le menu s'affiche alors point pour point, sans le flou
   * d'une image agrandie ou réduite. Sans argument : retour à la taille de base (1920 × 1080).
   * @param {boolean} grosPoints  chaque point du menu couvre plusieurs pixels entiers (écrans géants)
   */
  setTaille(largeur = W, hauteur = H, grosPoints = false) {
    const l = Math.max(64, Math.round(largeur)), h = Math.max(36, Math.round(hauteur));
    const filtre = grosPoints ? THREE.NearestFilter : THREE.LinearFilter;
    if (l === this.canvas.width && h === this.canvas.height && filtre === this.texture.magFilter) return;
    if (this.cliche) {   // la photo de l'écran qu'on quitte (animation en cours) suit la nouvelle taille
      const ancienne = this.cliche;
      this.cliche = creerToile(l, h);
      this.cliche.getContext('2d').drawImage(ancienne, 0, 0, l, h);
    }
    this.canvas.width = l; this.canvas.height = h;
    this.texture.magFilter = filtre;
    if (!this.dansLaPage) this.texture.dispose();   // une image envoyée à la carte graphique ne change pas de taille : elle est recréée au prochain dessin
    this.draw();
  }

  /** Ombre portée. Les ombres d'un canvas ne suivent pas l'échelle du dessin : on la leur applique ici. */
  ombre(couleur, flou, decalageY) {
    const g = this.g, k = this.canvas.height / this.F.H;
    g.shadowColor = couleur; g.shadowBlur = flou * k; g.shadowOffsetY = decalageY * k;
  }

  /** À appeler à chaque image : anime le fond, les vignettes, les fondus et les lancements. */
  update(dt) {
    const u = this.uniforms;
    u.uTime.value += dt;
    const kc = 1 - Math.exp(-dt * 4);
    u.uColA.value.lerp(this.targetA, kc); u.uColB.value.lerp(this.targetB, kc);
    this.hoverTV += (this.hoverTarget - this.hoverTV) * (1 - Math.exp(-dt * 8));
    u.uHover.value = this.hoverTV;

    let animating = false;
    const kw = this.instant ? 1 : 1 - Math.exp(-dt * 15);
    for (let i = 0; i < this.w.length; i++) {
      const tgt = i === this.sel ? 1 : 0, d = tgt - this.w[i];
      if (Math.abs(d) > 0.002) { this.w[i] += d * kw; animating = true; } else this.w[i] = tgt;
    }
    if (Math.abs(this.scrollTarget - this.scroll) > 0.5) { this.scroll += (this.scrollTarget - this.scroll) * kw; animating = true; }
    else this.scroll = this.scrollTarget;
    if (this.elan) {   // le défilement continue un peu quand le doigt se lève
      if (this.trans || Math.abs(this.elan) < 25 || !this.defilerDe(this.elan * dt)) this.elan = 0;
      else { this.elan *= Math.exp(-dt * 3.4); animating = true; }
    }
    if (Math.abs(this.defilCible - this.defil) > 0.5) { this.defil += (this.defilCible - this.defil) * kw; animating = true; }
    else this.defil = this.defilCible;
    if (this.fade < 0.995) { this.fade = this.instant ? 1 : this.fade + (1 - this.fade) * (1 - Math.exp(-dt * 9)); animating = true; }
    else this.fade = 1;
    if (this.trans) {
      this.trans.p += dt / this.trans.duree;
      if (this.trans.p >= 1) { const fin = this.trans.fin; this.trans = null; if (fin) fin(); }
      animating = true;
    }
    this.anime = animating;   // l'interface bouge (défilement, lancement…)
    if (animating || this.dirty) this.draw();
  }

  // ------------------------------------------------------------------
  //  Dessin
  // ------------------------------------------------------------------
  /** Opacité : toujours passer par ici (les écrans se fondent l'un dans l'autre pendant les animations). */
  a(v = 1) { this.g.globalAlpha = clamp01(this.base * v); }

  draw() {
    const g = this.g;
    this.dirty = false;
    this.regions = [];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.save();
    g.scale(this.canvas.width / this.F.W, this.canvas.height / this.F.H);   // tout ce qui suit se dessine en 1920 × 1080 (1120 × 630 au format téléphone)
    g.imageSmoothingQuality = 'high';                          // photos réduites proprement
    g.textBaseline = 'middle'; g.textAlign = 'left';
    this.base = 1; this.a();
    if (!this.sections.length) {
      g.fillStyle = '#fff'; g.font = font(700, 56);
      g.fillText('Ajoute une section dans content.json', MARGE, 520);
    } else if (this.trans) this.drawTransition();
    else if (this.detail) this.partie('drawDetail');
    else if (this.vue === 'section') this.drawSection();
    else this.partie('drawHome');
    this.base = 1; this.a();
    this.partie('drawHeader');
    g.restore();
    if (this.trans) this.regions = [];   // aucun clic pendant une animation
    if (!this.dansLaPage) this.texture.needsUpdate = true;
  }

  /** Barre du haut : profil à gauche, état (wifi, manette, heure) à droite. */
  drawHeader() {
    const g = this.g;
    g.save();
    if (this.portrait && this.portrait.ok) photoRonde(g, this.portrait.el, 110, 80, 30, this.canvas.height / this.F.H);
    else {
      g.beginPath(); g.arc(110, 80, 30, 0, 7); g.closePath();
      g.fillStyle = foncer('#3d8bff', 0.1); g.fill();
      g.fillStyle = '#fff'; g.font = font(700, 24); g.textAlign = 'center';
      g.fillText(initials(this.profil.nom), 110, 81);
    }
    g.restore();
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = font(600, 28); g.fillText(this.profil.nom, 156, 81);
    const d = maintenant();   // heure du salon
    g.textAlign = 'right'; g.fillStyle = '#d7e3ff'; g.font = font(500, 28);
    g.fillText(d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), W - MARGE, 81);
    g.textAlign = 'left';
    drawIcon(g, 'gamepad', 1700, 81, 1.25, 2, 'rgba(215,227,255,.85)');
    g.strokeStyle = 'rgba(215,227,255,.85)'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(1640, 95, 8 + i * 8, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke(); }
    g.fillStyle = 'rgba(215,227,255,.85)'; g.beginPath(); g.arc(1640, 95, 3, 0, 7); g.fill();
  }

  /** Aide du clavier, en bas à droite : des touches et ce qu'elles font, [[touches], texte]. Au doigt, elle n'a pas lieu d'être. */
  drawFooter(...aides) {
    if (this.tactile) return;
    const g = this.g, y = 1038, h = 36, entre = 34;
    const M = aides.filter(Boolean).map(([touches, texte]) => {
      g.font = font(600, 20);
      const T = touches.map(t => ({ t, w: Math.max(h, g.measureText(t).width + 24) }));
      g.font = font(500, 24);
      return { T, texte, w: T.reduce((a, c) => a + c.w + 6, 6) + g.measureText(texte).width };
    });
    let x = W - MARGE - M.reduce((a, m) => a + m.w, 0) - entre * (M.length - 1);
    for (const m of M) {
      g.font = font(600, 20); g.textAlign = 'center'; g.lineWidth = 1.5;
      for (const { t, w } of m.T) {
        g.fillStyle = 'rgba(10,20,50,.4)'; rr(g, x, y - h / 2, w, h, 9); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.4)'; g.stroke();
        g.fillStyle = '#fff'; g.fillText(t, x + w / 2, y + 1);
        x += w + 6;
      }
      x += 6; g.textAlign = 'left';
      g.fillStyle = '#d7e3ff'; g.font = font(500, 24); g.fillText(m.texte, x, y + 1);
      x += g.measureText(m.texte).width + entre;
    }
  }

  // ------------------------------------------------------------------
  //  1. ACCUEIL : les vignettes et leur nom, puis la section choisie
  // ------------------------------------------------------------------
  drawHome() {
    const g = this.g, s = this.section, N = this.sections.length, V = MENU.vignette;
    this.ensureVisible();

    // --- vignettes (grossissement animé, défilement fluide) ---
    const xs = [], sizes = [];
    let x = MARGE;
    for (let i = 0; i < N; i++) {
      const sz = lerp(V.petite, V.grande, this.w[i]);
      xs.push(x); sizes.push(sz);
      x += sz + V.ecart;
    }
    this.scrollTarget = xs[this.offset] - MARGE;
    if (Number.isNaN(this.scroll)) this.scroll = this.scrollTarget;
    this.cadresVignettes = [];
    for (let i = 0; i < N; i++) {
      const t = this.sections[i], w = this.w[i], sz = sizes[i];
      const tx = xs[i] - this.scroll, ty = V.bas - sz;
      this.cadresVignettes[i] = { x: tx, y: ty, w: sz, h: sz, r: 26, icone: 3.4 + 1.6 * w };
      if (tx > W || tx + sz < 0) continue;
      const hov = this.isHover('tile', i);
      // vignette au repos (verre sombre)
      this.a(1 - w);
      g.fillStyle = `rgba(8,16,40,${hov ? .36 : .5})`; rr(g, tx, ty, sz, sz, 26); g.fill();
      g.strokeStyle = `rgba(255,255,255,${hov ? .55 : .16})`; g.lineWidth = 2; g.stroke();
      // vignette sélectionnée (dégradé de la section)
      if (w > 0.01) {
        this.a(w);
        g.save(); this.ombre('rgba(0,0,0,.5)', 46, 16);
        const tg = g.createLinearGradient(tx, ty, tx + sz, ty + sz);
        tg.addColorStop(0, t.couleurs[0]); tg.addColorStop(1, t.couleurs[1]);
        g.fillStyle = tg; rr(g, tx, ty, sz, sz, 26); g.fill(); g.restore();
        const sh = g.createLinearGradient(tx, ty, tx, ty + sz * 0.6);   // reflet
        sh.addColorStop(0, 'rgba(255,255,255,.2)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = sh; rr(g, tx, ty, sz, sz, 26); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 6; rr(g, tx - 8, ty - 8, sz + 16, sz + 16, 33); g.stroke();
      }
      this.a(1);
      drawIcon(g, t.icone, tx + sz / 2, ty + sz / 2, 3.4 + 1.6 * w, 1.5, '#fff');
      // le nom, sous la vignette
      this.a(0.85 + 0.15 * w);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = font(w > 0.5 ? 700 : 500, 25 + 5 * w);
      g.fillText(ellipsize(g, t.label, sz + V.ecart - 10), tx + sz / 2, V.bas + 46);
      g.textAlign = 'left';
      this.a(1);
      this.regions.push({ kind: 'tile', index: i, x: tx, y: ty, w: sz, h: sz + 66 });
    }
    const end = Math.min(N, this.offset + this.maxVisible);
    if (this.offset > 0) this.drawChevron(40, V.bas - V.petite / 2, '‹', 'prev');
    if (end < N) this.drawChevron(W - 40, V.bas - V.petite / 2, '›', 'next');

    // --- la section sélectionnée : son titre, sa phrase, et le bouton qui la lance ---
    g.save();
    g.translate(0, (1 - this.fade) * 22);
    this.a(this.fade);
    g.fillStyle = '#fff'; g.font = font(800, fitFont(g, s.titre, 800, 88, 1500, 52));
    g.fillText(ellipsize(g, s.titre, 1500), MARGE, 746);
    g.fillStyle = '#d7e3ff'; g.font = font(400, 34);
    g.fillText(ellipsize(g, s.sousTitre, 1500), MARGE + 2, 816);
    const hov = this.isHover('lancer', 0), bw = 236, by = 872;
    g.fillStyle = hov ? '#d5def6' : '#e8edfb'; rr(g, MARGE, by, bw, 76, 38); g.fill();
    g.fillStyle = '#07122b'; g.font = font(700, 30); g.textAlign = 'center';
    g.fillText('Ouvrir', MARGE + bw / 2 - 12, by + 39); g.textAlign = 'left';
    g.strokeStyle = '#07122b'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(MARGE + bw - 62, by + 27); g.lineTo(MARGE + bw - 50, by + 38); g.lineTo(MARGE + bw - 62, by + 49); g.stroke();
    g.restore();
    this.regions.push({ kind: 'lancer', index: 0, x: MARGE, y: by, w: bw, h: 76 });

    this.drawFooter([['Entrée'], 'Ouvrir'], [['Échap'], 'Retour au salon'], [['←', '→'], 'Choisir']);
  }

  drawChevron(cx, cy, ch, kind) {
    const g = this.g, hov = this.isHover(kind, 0);
    g.fillStyle = hov ? 'rgba(255,255,255,.4)' : 'rgba(10,20,50,.6)';
    g.beginPath(); g.arc(cx, cy, 26, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fff'; g.font = font(700, 40); g.textAlign = 'center'; g.fillText(ch, cx, cy - 3); g.textAlign = 'left';
    this.regions.push({ kind, index: 0, x: cx - 30, y: cy - 30, w: 60, h: 60 });
  }

  // ------------------------------------------------------------------
  //  Lancement d'une section (la vignette remplit l'écran) et retour
  // ------------------------------------------------------------------
  drawTransition() {
    const g = this.g, T = this.trans, p = clamp01(T.p), { W, H, largeurTitre } = this.F;
    if (T.type === 'ouvre') {
      const s = T.ecran, o = T.origine;
      // l'écran de départ s'efface
      const a0 = 1 - smooth(0, 0.28, p);
      if (a0 > 0.01) { g.globalAlpha = a0; g.drawImage(this.cliche, 0, 0, W, H); }
      // la vignette grandit jusqu'à remplir l'écran…
      const e = ease(clamp01(p / 0.46)), aS = (1 - smooth(0.6, 0.92, p)) * smooth(0, 0.06, p);
      const aI = 1 - smooth(0.52, 0.68, p);   // l'icône et le titre partent avant l'arrivée du contenu
      const x = lerp(o.x, 0, e), y = lerp(o.y, 0, e), w = lerp(o.w, W, e), h = lerp(o.h, H, e);
      g.globalAlpha = aS;
      const tg = g.createLinearGradient(x, y, x + w, y + h);
      tg.addColorStop(0, s.couleurs[0]); tg.addColorStop(1, s.couleurs[1]);
      g.fillStyle = tg; rr(g, x, y, w, h, lerp(o.r, 0, e)); g.fill();
      const lum = g.createRadialGradient(x + w / 2, y + h * 0.42, 0, x + w / 2, y + h * 0.42, Math.max(w, h) * 0.6);
      lum.addColorStop(0, 'rgba(255,255,255,.2)'); lum.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lum; rr(g, x, y, w, h, lerp(o.r, 0, e)); g.fill();
      g.globalAlpha = aS * aI;
      drawIcon(g, s.icone, x + w / 2, y + h / 2 - 96 * e, lerp(o.icone, 8.5, e), lerp(1.5, 1.2, e), '#fff');
      // … avec le nom de la section, comme l'écran-titre d'un jeu
      const aT = smooth(0.24, 0.46, p);
      g.globalAlpha = aS * aI * aT; g.textAlign = 'center';
      g.fillStyle = '#fff'; g.font = font(800, fitFont(g, s.titre, 800, 84, largeurTitre, 52));
      g.fillText(s.titre, W / 2, H / 2 + 104 + (1 - aT) * 22);
      g.fillStyle = 'rgba(255,255,255,.88)'; g.font = font(400, 34);
      g.fillText(ellipsize(g, s.sousTitre, largeurTitre), W / 2, H / 2 + 176 + (1 - aT) * 22);
      g.textAlign = 'left';
      // puis l'écran de la section arrive
      const aC = smooth(0.64, 1, p);
      if (aC > 0.01) { g.save(); g.translate(0, (1 - aC) * 34); this.base = aC; this.a(); this.drawSection(); g.restore(); }
    } else {
      // retour en arrière : l'écran qu'on quitte recule et s'efface, le précédent revient (l'accueil, ou l'écran d'où venait le dossier)
      const a0 = 1 - smooth(0, 0.6, p), k = 1 - 0.05 * smooth(0, 1, p);
      if (a0 > 0.01) {
        g.save(); g.translate(W / 2, H / 2); g.scale(k, k); g.translate(-W / 2, -H / 2);
        g.globalAlpha = a0; g.drawImage(this.cliche, 0, 0, W, H); g.restore();
      }
      const a1 = smooth(0.25, 1, p);
      if (a1 > 0.01) {
        g.save(); g.translate(0, (1 - a1) * -16); this.base = a1; this.a();
        if (T.vers === 'section') this.drawSection(); else this.partie('drawHome');
        g.restore();
      }
    }
  }

  /** Démarre une animation ; `fin` est appelé quand elle se termine. */
  transition(type, opts = {}) {
    if (this.instant) { this.dirty = true; if (opts.fin) opts.fin(); return; }
    const l = this.canvas.width, h = this.canvas.height;
    if (!this.cliche || this.cliche.width !== l || this.cliche.height !== h) this.cliche = creerToile(l, h);
    const pg = this.cliche.getContext('2d');
    pg.clearRect(0, 0, l, h); pg.drawImage(this.canvas, 0, 0);   // photo de l'écran qu'on quitte, à la même taille
    this.trans = { type, p: 0, duree: type === 'ouvre' ? MENU.lancement : MENU.fermeture, ...opts };
  }

  // ------------------------------------------------------------------
  //  2. SECTION : un écran par section
  // ------------------------------------------------------------------
  affichage(s) {
    return AFFICHAGES.includes(s.affichage) ? s.affichage : 'cartes';
  }

  drawSection() {
    const g = this.g, s = this.ecran, { W, ZONE, barre } = this.F;
    if (!s) return;
    g.save();
    g.translate(0, (1 - this.fade) * 22);
    const base = this.base; this.base = base * this.fade; this.a();
    this.partie('drawSectionHeader', s);

    // contenu (défile si tout ne tient pas à l'écran)
    this.cadres = []; this.pastilles = []; this.coupes = new Set();
    g.save();
    g.beginPath(); g.rect(0, ZONE.y - 14, W, ZONE.h + 28); g.clip();
    g.translate(0, -this.defil);
    const type = this.affichage(s);
    let hauteur = 0;
    if (s.elements.length || type === 'profil') hauteur = this.partie('page_' + type, s);
    else this.cols = 1;   // section vide : seuls l'en-tête et le bouton s'affichent
    g.restore();
    this.defilMax = Math.max(0, Math.ceil(hauteur - ZONE.h));
    if (this.defilCible > this.defilMax) this.defilCible = this.defilMax;
    if (this.suivre) {   // garde l'élément focalisé à l'écran
      this.suivre = false;
      const c = this.focus === 'elements' ? this.cadres[this.item] : null;
      if (c) {
        const haut = c.y - ZONE.y, bas = c.y + c.h - ZONE.y;
        if (haut < this.defilCible) this.defilCible = Math.max(0, haut - 12);
        else if (bas > this.defilCible + ZONE.h) this.defilCible = Math.min(this.defilMax, bas + 12 - ZONE.h);
      }
    }
    if (this.defilMax > 0) {   // barre de défilement
      const bx = barre, th = ZONE.h * ZONE.h / (ZONE.h + this.defilMax);
      this.a(1);
      g.fillStyle = 'rgba(255,255,255,.15)'; rr(g, bx, ZONE.y, 6, ZONE.h, 3); g.fill();
      g.fillStyle = '#fff'; rr(g, bx, ZONE.y + (ZONE.h - th) * clamp01(this.defil / this.defilMax), 6, th, 3); g.fill();
    }
    this.base = base;
    g.restore();
    const el = s.elements[this.item], ouvre = this.focus === 'bouton' ? s.bouton : el && this.actionDe(el, this.item);
    this.partie('drawFooter', ouvre && [['Entrée'], 'Ouvrir'], [['Échap'], this.pile.length ? 'Retour' : 'Accueil'], [['←', '→', '↑', '↓'], 'Se déplacer']);
  }

  /** En-tête d'un écran (section ou dossier) : flèche de retour, pastille, titre, bouton de l'écran. */
  drawSectionHeader(s) {
    const g = this.g;
    // retour d'un niveau : vers l'accueil, ou vers l'écran d'où vient le dossier
    const hov = this.isHover('accueil', 0);
    g.fillStyle = hov ? 'rgba(255,255,255,.3)' : 'rgba(10,20,50,.5)';
    g.beginPath(); g.arc(110, 205, 31, 0, 7); g.fill();
    g.strokeStyle = `rgba(255,255,255,${hov ? .75 : .3})`; g.lineWidth = 2; g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(116, 191); g.lineTo(102, 205); g.lineTo(116, 219); g.stroke();
    this.regions.push({ kind: 'accueil', index: 0, x: 72, y: 167, w: 76, h: 76 });
    // pastille de la section
    const bx = 168, by = 157, bs = 96;
    const pg = g.createLinearGradient(bx, by, bx + bs, by + bs);
    pg.addColorStop(0, s.couleurs[0]); pg.addColorStop(1, s.couleurs[1]);
    g.save(); this.ombre('rgba(0,0,0,.4)', 30, 10);
    g.fillStyle = pg; rr(g, bx, by, bs, bs, 24); g.fill(); g.restore();
    drawIcon(g, s.icone, bx + bs / 2, by + bs / 2, 2.1, 1.7, '#fff');
    // bouton de la section (en haut à droite)
    let droite = W - MARGE;
    this.cadreBouton = null;
    if (s.bouton) {
      g.font = font(700, 28);
      const w = Math.max(250, g.measureText(s.bouton.texte).width + 96), x = W - MARGE - w, y = 169;
      const focused = this.focus === 'bouton', hb = this.isHover('bouton', 0);
      g.fillStyle = hb && !focused ? '#d5def6' : '#e8edfb'; rr(g, x, y, w, 72, 36); g.fill();
      if (focused) { g.strokeStyle = '#fff'; g.lineWidth = 4; rr(g, x - 7, y - 7, w + 14, 86, 43); g.stroke(); }
      g.fillStyle = '#07122b'; g.textAlign = 'center'; g.fillText(s.bouton.texte, x + w / 2, y + 37); g.textAlign = 'left';
      this.regions.push({ kind: 'bouton', index: 0, x, y, w, h: 72 });
      this.cadreBouton = { x, y, w, h: 72, r: 36, icone: 1.2 };
      droite = x - 44;
    }
    // titre et sous-titre
    const maxW = droite - 296;
    g.fillStyle = '#fff'; g.font = font(800, fitFont(g, s.titre, 800, 62, maxW, 40));
    g.fillText(ellipsize(g, s.titre, maxW), 294, 188);
    g.fillStyle = '#d7e3ff'; g.font = font(400, 30);
    g.fillText(ellipsize(g, s.sousTitre, maxW), 296, 243);
  }

  /** Enregistre l'emplacement d'un élément (clic, survol, défilement). Coordonnées du contenu. */
  zoneItem(i, x, y, w, h) {
    const { ZONE } = this.F;
    this.cadres[i] = { x, y, w, h };
    const y0 = Math.max(y - this.defil, ZONE.y - 10), y1 = Math.min(y + h - this.defil, ZONE.y + ZONE.h + 10);
    if (y1 > y0) this.regions.push({ kind: 'item', index: i, x, y: y0, w, h: y1 - y0 });
  }

  aLeFocus(i) {
    if (this.tactile) return this.appui === 'item:' + i;
    return this.focus === 'elements' && this.item === i && !this.detail;
  }

  /** Ce que fait Entrée sur un élément : 'dossier', 'fiche', 'lien', 'suite' (texte coupé) ou null. */
  actionDe(el, i) {
    if (el.dossier) return 'dossier';
    if (el.page) return 'fiche';
    if (elementLink(el)) return 'lien';
    return this.coupes.has(i) ? 'suite' : null;
  }

  /** Couleur claire tirée de celle de la section (dates, petits accents). */
  teinte(s) {
    if (!this.teintes.has(s.id)) this.teintes.set(s.id, '#' + new THREE.Color(s.couleurs[0]).lerp(new THREE.Color('#ffffff'), 0.5).getHexString());
    return this.teintes.get(s.id);
  }

  /** Fond d'une carte : verre sombre ; un peu éclairé, avec un anneau blanc, quand elle a le focus. */
  fondCarte(x, y, w, h, focus) {
    const g = this.g;
    g.fillStyle = 'rgba(10,20,50,.4)'; rr(g, x, y, w, h, 24); g.fill();
    if (focus) {
      g.fillStyle = 'rgba(255,255,255,.1)'; g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 4; rr(g, x - 6, y - 6, w + 12, h + 12, 30); g.stroke();
    } else { g.strokeStyle = 'rgba(255,255,255,.11)'; g.lineWidth = 1.5; g.stroke(); }
  }

  /** Une ligne sans cadre : le même verre éclairé qu'une carte, seulement quand elle a le focus. */
  fondLigne(x, y, w, h, focus) {
    if (!focus) return;
    const g = this.g;
    g.fillStyle = 'rgba(10,20,50,.4)'; rr(g, x, y, w, h, 20); g.fill();
    g.fillStyle = 'rgba(255,255,255,.1)'; g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
  }

  // ---------- "profil" : carte d'identité à gauche, points clés à droite ----------
  page_profil(s) {
    const g = this.g, P = this.profil, n = s.elements.length;
    this.cols = 1;
    const x0 = ZONE.x, y0 = ZONE.y, cw = 520, ch = ZONE.h, cx = x0 + cw / 2;
    g.fillStyle = 'rgba(10,20,50,.4)'; rr(g, x0, y0, cw, ch, 28); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.5; g.stroke();
    // photo ou initiales
    const R = 112, py = y0 + 178;
    g.save();
    if (this.portrait && this.portrait.ok) photoRonde(g, this.portrait.el, cx, py, R, this.canvas.height / this.F.H);
    else {
      g.beginPath(); g.arc(cx, py, R, 0, 7); g.closePath();
      const pg = g.createLinearGradient(cx - R, py - R, cx + R, py + R);
      pg.addColorStop(0, foncer(s.couleurs[0])); pg.addColorStop(1, foncer(s.couleurs[1]));
      g.fillStyle = pg; g.fill();
      g.fillStyle = '#fff'; g.font = font(800, 82); g.textAlign = 'center'; g.fillText(initials(P.nom), cx, py + 5);
    }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, py, R + 10, 0, 7); g.stroke();
    g.textAlign = 'center';
    let y = y0 + 346;
    // ce que je recherche (pastille verte)
    if (P.recherche) {
      g.font = font(600, 25);
      const lignes = clampLines(wrap(g, P.recherche, cw - 120), 4);
      const bw = Math.min(cw - 50, Math.max(...lignes.map(l => g.measureText(l).width)) + 64), bh = lignes.length * 34 + 32;
      g.fillStyle = 'rgba(42,212,154,.16)'; rr(g, cx - bw / 2, y, bw, bh, Math.min(28, bh / 2)); g.fill();
      g.strokeStyle = 'rgba(42,212,154,.5)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#b8f5df';
      lignes.forEach((l, k) => g.fillText(l, cx, y + 34 + k * 34));
    }
    // lieu
    const lieu = [P.localisation, P.permis].filter(Boolean).join(' · ');
    if (lieu) {
      g.fillStyle = 'rgba(215,227,255,.85)'; g.font = font(400, 24);
      const lignes = clampLines(wrap(g, lieu, cw - 70), 2);
      lignes.forEach((l, k) => g.fillText(l, cx, y0 + ch - 50 - (lignes.length - 1 - k) * 33));
    }
    g.textAlign = 'left';

    // points clés : des lignes séparées par un filet (pas de cadres)
    const x = x0 + cw + 44, w = ZONE.x + ZONE.w - x, accent = this.teinte(s);
    const M = s.elements.map(el => {
      g.font = font(700, 32); const t = clampLines(wrap(g, el.texte, w - 120), 2);
      g.font = font(400, 26); const d = clampLines(wrap(g, el.detail || '', w - 120), 3);
      return { t, d, h: t.length * 44 + (d.length ? 8 + d.length * 37 : 0) };
    });
    const naturel = M.reduce((a, m) => a + m.h + 52, 0);
    const marge = n ? Math.max(0, Math.min(90, (ZONE.h - naturel) / n)) : 0;   // les lignes se partagent la hauteur de la carte
    y = ZONE.y;
    M.forEach((m, i) => {
      const el = s.elements[i], hh = m.h + 52 + marge, focus = this.aLeFocus(i), action = this.actionDe(el, i);
      const haut = i > 0 ? 4 : 0, bas = i < n - 1 ? 4 : 0;   // la première et la dernière s'alignent sur la carte de gauche
      this.fondLigne(x, y + haut, w, hh - haut - bas, focus);
      if (i > 0 && !focus && !this.aLeFocus(i - 1)) { g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x + 30, y - 1, w - 60, 2); }
      let ty = y + (hh - m.h) / 2;
      g.fillStyle = accent; g.beginPath(); g.arc(x + 40, ty + 22, 7, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = font(700, 32);
      for (const l of m.t) { g.fillText(l, x + 68, ty + 22); ty += 44; }
      if (m.d.length) {
        ty += 8; g.fillStyle = '#dbe5ff'; g.font = font(400, 26);
        for (const l of m.d) { g.fillText(l, x + 68, ty + 18); ty += 37; }
      }
      if (action) { g.fillStyle = 'rgba(255,255,255,.75)'; g.font = font(600, 34); g.textAlign = 'right'; g.fillText(action === 'lien' ? '↗' : '›', x + w - 30, y + hh / 2); g.textAlign = 'left'; }
      this.zoneItem(i, x, y, w, hh);
      y += hh;
    });
    return Math.max(ch, y - ZONE.y);
  }

  // ---------- "cartes" : grandes cartes (titre, texte, ce qu'ouvre Entrée) ----------
  // Sur un même écran, toutes ont la même taille de texte (la plus grande pour laquelle rien n'est coupé) ; sur une
  // même ligne, les textes partent de la même hauteur.
  page_cartes(s) {
    const g = this.g, n = s.elements.length, accent = this.teinte(s);
    const cols = n <= 1 ? 1 : n <= 4 || s.elements.some(el => el.dossier) ? 2 : 3, rows = Math.ceil(n / cols), gap = 28;   // des projets : deux par ligne au plus
    const w = (ZONE.w - gap * (cols - 1)) / cols, vis = Math.max(1, Math.min(rows, 2));
    const h = Math.min(400, (ZONE.h - gap * (vis - 1)) / vis);
    this.cols = cols;
    let M;
    for (const k of [1, 0.96, 0.93, 0.9, 0.87, 0.84, 0.81]) { M = this.mesurerCartes(s, w, h, cols, k); if (M.tient) break; }
    s.elements.forEach((el, i) => {
      const x = ZONE.x + (i % cols) * (w + gap), rangee = Math.floor(i / cols), y = ZONE.y + rangee * (h + gap), focus = this.aLeFocus(i);
      this.fondCarte(x, y, w, h, focus);
      if (el.dossier) { this.carteDossier(el, i, x, y, h, M.cartes[i]); this.zoneItem(i, x, y, w, h); return; }
      const { titre, texte, max } = M.cartes[i], xt = x + M.gauche, yt = y + M.haut;
      g.fillStyle = accent; rr(g, x + 36, yt + 4, 6, titre.length * M.lhT - 8, 3); g.fill();   // trait de couleur, aussi haut que le titre
      g.fillStyle = '#fff'; g.font = font(700, M.fT);
      titre.forEach((l, k) => g.fillText(l, xt, yt + (k + 0.5) * M.lhT));
      if (texte.length > max) this.coupes.add(i);
      g.fillStyle = '#dbe5ff'; g.font = font(400, M.fD);
      const yd = yt + M.titres[rangee] * M.lhT + M.entre;
      clampLines(texte, max).forEach((l, k) => g.fillText(l, xt, yd + (k + 0.5) * M.lhD));
      const action = this.actionDe(el, i);
      if (action) {
        g.fillStyle = focus ? '#fff' : accent; g.font = font(600, 25);
        const libelle = action === 'lien' ? (el.texteLien || libelleDuLien(elementLink(el))) + '  ↗'   // « texteLien » de l'élément, sinon « Ouvrir le PDF », « Voir le profil »…
          : { fiche: 'Ouvrir la fiche  ›', suite: 'Lire la suite  ›' }[action];
        g.fillText(libelle, xt, y + h - 42);
      }
      this.zoneItem(i, x, y, w, h);
    });
    return rows * h + (rows - 1) * gap;
  }

  /** Mesure les cartes à l'échelle k : lignes de chaque titre et de chaque texte, et si tout tient. */
  mesurerCartes(s, w, h, cols, k) {
    const g = this.g, R = v => Math.round(v * k), M = { fT: R(36), lhT: R(46), fD: R(27), lhD: R(38), gauche: 60, haut: 36, entre: R(14), tient: true };
    const large = w - M.gauche - 34, cartes = s.elements.filter(el => !el.dossier);
    g.font = font(700, M.fT);
    const titres = s.elements.map(el => (cartes.includes(el) ? clampLines(wrap(g, el.texte, large), 2) : []));
    M.titres = [];   // sur chaque ligne de cartes, le nombre de lignes du titre le plus long
    titres.forEach((t, i) => { const r = Math.floor(i / cols); M.titres[r] = Math.max(M.titres[r] || 0, t.length); });
    M.cartes = s.elements.map((el, i) => {
      if (el.dossier) { const D = this.mesurerDossier(el, w, h, k); if (!D.tient) M.tient = false; return D; }
      g.font = font(700, M.fT);
      const deux = M.titres[Math.floor(i / cols)] === 2 && g.measureText(el.texte).width > large * 0.6;   // un titre assez long se met sur deux lignes comme ses voisins
      const titre = deux && wrap(g, el.texte, large).length <= 2 ? equilibrer(g, el.texte, large, 2) : titres[i];
      g.font = font(400, M.fD);
      const texte = wrap(g, el.detail || pageParagraphs(el)[0] || '', large);
      const place = pied => Math.max(1, Math.floor((h - M.haut - M.titres[Math.floor(i / cols)] * M.lhT - M.entre - pied) / M.lhD));
      let max = place(30);
      if (el.page || elementLink(el) || texte.length > max) max = place(66);   // il faut la place d'une ligne « Ouvrir »
      if (texte.length > max) M.tient = false;
      return { titre, texte, max };
    });
    return M;
  }

  /**
   * Mesure la carte d'un dossier à l'échelle k. Seul à l'écran, il a une grande pastille, et ses textes à droite ;
   * à plusieurs, une petite pastille à côté du nom, et le texte dessous, sur toute la largeur.
   */
  mesurerDossier(el, w, h, k) {
    const g = this.g, D = el.dossier, R = v => Math.round(v * k), seul = w >= 1200;
    const marge = seul ? 44 : 36, t = seul ? Math.min(h - 88, Math.round(w * 0.26)) : R(88);
    const fT = R(seul ? 46 : 36), fS = R(seul ? 28 : 26), C = { seul, marge, t, fT, lhT: fT + 10, fS, lhS: fS + 9, fD: R(27), lhD: R(seul ? 39 : 38) };
    C.xn = marge + t + (seul ? 48 : 24);   // le nom et la phrase : à droite de la pastille
    const wn = w - C.xn - (seul ? 50 : marge);
    g.font = font(700, fT); C.nom = clampLines(wrap(g, el.texte, wn), 2).map(l => ellipsize(g, l, wn));
    g.font = font(500, fS); C.phrase = D.sousTitre ? clampLines(wrap(g, D.sousTitre, wn), 2).map(l => ellipsize(g, l, wn)) : [];
    const noms = C.nom.length * C.lhT, phrases = C.phrase.length * C.lhS;
    if (seul) {   // calés sur le haut de la pastille ; « Ouvrir » est posé sur son bas
      const cap = Math.round(fT * 0.36);   // demi-hauteur d'une majuscule
      C.yn = marge + cap; C.ys = C.yn + noms - C.lhT + cap + 24;
      C.xd = C.xn; C.yd = C.ys + (phrases && phrases + 10); C.pied = marge + t - 9;
    } else {      // centrés sur la pastille ; « Ouvrir » est au pied de la carte, comme sur les autres
      const haut = marge + Math.max(0, (t - noms - phrases) / 2);
      C.yn = haut + C.lhT / 2; C.ys = haut + noms;
      C.xd = marge; C.yd = marge + Math.max(t, noms + phrases) + R(20); C.pied = h - 42;
    }
    g.font = font(400, C.fD); C.texte = wrap(g, el.detail || '', w - C.xd - (seul ? 50 : marge));
    C.max = Math.max(0, Math.floor((C.pied - (seul ? 28 : 34) - C.yd) / C.lhD));
    C.tient = C.texte.length <= C.max;
    return C;
  }

  /** Carte d'un dossier : sa pastille (son icône sur son dégradé, comme une vignette de l'accueil), son nom, sa phrase et son texte. */
  carteDossier(el, i, x, y, h, C) {
    const g = this.g, D = el.dossier, accent = this.teinte(D), { t } = C;
    const px = x + C.marge, py = y + C.marge, r = Math.round(t * 0.2), ech = t / (C.seul ? 60 : 44);
    const pg = g.createLinearGradient(px, py, px + t, py + t);
    pg.addColorStop(0, D.couleurs[0]); pg.addColorStop(1, D.couleurs[1]);
    g.save(); this.ombre('rgba(0,0,0,.4)', 30, 10);
    g.fillStyle = pg; rr(g, px, py, t, t, r); g.fill(); g.restore();
    const reflet = g.createLinearGradient(px, py, px, py + t * 0.6);
    reflet.addColorStop(0, 'rgba(255,255,255,.2)'); reflet.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = reflet; rr(g, px, py, t, t, r); g.fill();
    drawIcon(g, D.icone, px + t / 2, py + t / 2, ech, C.seul ? 1.5 : 1.7, '#fff');
    this.pastilles[i] = { x: px, y: py, w: t, h: t, r, icone: ech };

    g.fillStyle = '#fff'; g.font = font(700, C.fT);
    C.nom.forEach((l, k) => g.fillText(l, x + C.xn, y + C.yn + k * C.lhT));
    g.fillStyle = accent; g.font = font(500, C.fS);
    C.phrase.forEach((l, k) => g.fillText(l, x + C.xn, y + C.ys + (k + 0.5) * C.lhS));
    g.fillStyle = '#dbe5ff'; g.font = font(400, C.fD);
    if (C.max) clampLines(C.texte, C.max).forEach((l, k) => g.fillText(l, x + C.xd, y + C.yd + 20 + k * C.lhD));
    g.fillStyle = this.aLeFocus(i) ? '#fff' : accent; g.font = font(600, 25);
    g.fillText('Ouvrir  ›', x + C.xd, y + C.pied);
  }

  // ---------- "etiquettes" : un titre et ses étiquettes (le détail est découpé aux « · ») ----------
  // Les groupes forment une grille, trois par ligne (deux sur téléphone) et dans l'ordre du fichier : sur une même
  // ligne, ils partent de la même hauteur et font la même taille. La taille des étiquettes
  // s'adapte pour que tout tienne à l'écran ; au-delà, la section défile.
  page_etiquettes(s) {
    const g = this.g, n = s.elements.length, accent = this.teinte(s), { ZONE, etiquettes } = this.F;
    const cols = Math.min(etiquettes.colonnes, n), gapX = 30, w = (ZONE.w - gapX * (cols - 1)) / cols;
    this.cols = cols;
    let L;
    for (const k of etiquettes.tailles) {   // la plus grande taille qui tient à l'écran
      L = this.mesurerEtiquettes(s, w, cols, k);
      if (L.hauteur <= ZONE.h) break;
    }
    const k = L.k;
    s.elements.forEach((el, i) => {
      const G = L.groupes[i], rangee = Math.floor(i / cols);
      const x = ZONE.x + (i % cols) * (w + gapX), y = ZONE.y + L.hauts[rangee], h = L.rangees[rangee];
      this.fondLigne(x, y, w, h, this.aLeFocus(i));
      g.fillStyle = '#fff'; g.font = font(700, fitFont(g, el.texte, 700, L.fT, w - 56, 22));
      g.fillText(ellipsize(g, el.texte, w - 56), x + 28, y + Math.round(40 * k));
      g.fillStyle = accent; rr(g, x + 28, y + Math.round(66 * k), Math.round(54 * k), Math.max(3, Math.round(5 * k)), 3); g.fill();
      if (G.lignes) {   // pas de liste : un simple texte
        g.fillStyle = '#dbe5ff'; g.font = font(400, L.fP);
        G.lignes.forEach((l, j) => g.fillText(l, x + 28, y + L.haut + L.lh / 2 + j * L.lh));
      } else {
        g.font = font(500, L.fC);
        for (const c of G.puces) {
          const cx = x + 28 + c.x, cy = y + L.haut + c.rang * (L.ch + L.gc);
          g.fillStyle = 'rgba(10,20,50,.4)'; rr(g, cx, cy, c.w, L.ch, L.ch / 2); g.fill();   // verre sombre, comme les cartes
          g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 1.5; g.stroke();
          g.fillStyle = '#f2f5ff'; g.fillText(ellipsize(g, c.t, c.w - L.pad + 6), cx + L.pad / 2, cy + L.ch / 2 + 1);
        }
      }
      const action = this.actionDe(el, i);
      if (action) { g.fillStyle = 'rgba(255,255,255,.75)'; g.font = font(600, L.fT); g.textAlign = 'right'; g.fillText(action === 'lien' ? '↗' : '›', x + w - 26, y + Math.round(40 * k)); g.textAlign = 'left'; }
      this.zoneItem(i, x, y, w, h);
    });
    return L.hauteur;
  }

  /** Mesure les groupes d'étiquettes à l'échelle k, puis la hauteur de chaque ligne de la grille. */
  mesurerEtiquettes(s, w, cols, k) {
    const g = this.g, R = v => Math.round(v * k), large = w - 56;
    const L = { k, fT: R(31), fC: R(23), fP: R(25), lh: R(36), ch: R(46), gc: R(10), pad: R(32), haut: R(90), bas: R(12), ecart: R(16) };
    L.groupes = s.elements.map(el => {
      const mots = String(el.detail || '').split(/\s+·\s+/).filter(Boolean);
      if (mots.length <= 1) {
        g.font = font(400, L.fP);
        const lignes = wrap(g, el.detail || '', large);
        return { lignes, h: L.haut + lignes.length * L.lh + L.bas };
      }
      g.font = font(500, L.fC);
      let x = 0, rang = 0;
      const puces = mots.map(t => {
        const cw = Math.min(g.measureText(t).width + L.pad, large);
        if (x > 0 && x + cw > large) { x = 0; rang++; }
        const p = { t, x, rang, w: cw };
        x += cw + L.gc;
        return p;
      });
      return { puces, h: L.haut + (rang + 1) * (L.ch + L.gc) - L.gc + L.bas };
    });
    L.rangees = [];   // hauteur de chaque ligne de la grille : celle de son groupe le plus haut
    L.groupes.forEach((G, i) => { const r = Math.floor(i / cols); L.rangees[r] = Math.max(L.rangees[r] || 0, G.h); });
    L.hauts = [];     // où commence chaque ligne, depuis le haut de la zone
    let y = 0;
    for (const h of L.rangees) { L.hauts.push(y); y += h + L.ecart; }
    L.hauteur = Math.max(0, y - L.ecart);
    return L;
  }

  // ---------- "frise" : frise chronologique (la date est la fin du texte, après le dernier « · ») ----------
  page_frise(s) {
    const g = this.g, n = s.elements.length, accent = this.teinte(s);
    this.cols = 1;
    const xLigne = ZONE.x + 330, xTexte = xLigne + 58, x1 = ZONE.x + ZONE.w, wTexte = x1 - xTexte - 40;
    // on resserre un peu la mise en page si tout ne tient pas à l'écran
    let M = [], total = 0, ecart = 10;
    for (const k of [1, 0.93, 0.86]) {
      const fT = Math.round(32 * k), fD = Math.round(25 * k), lh = Math.round(36 * k), pad = Math.round(22 * k);
      ecart = Math.round(10 * k);
      M = s.elements.map(el => {
        g.font = font(400, fD);
        const lignes = wrap(g, el.detail || '', wTexte);
        return { ...decouper(el.texte), lignes, fT, fD, lh, pad, hT: fT + 14, h: pad * 2 + fT + 14 + (lignes.length ? 6 + lignes.length * lh : 0) };
      });
      total = M.reduce((a, m) => a + m.h, 0) + Math.max(0, n - 1) * ecart;
      if (total <= ZONE.h) break;
    }
    if (n > 1 && total < ZONE.h) { const plus = Math.min(26, (ZONE.h - total) / (n - 1)); ecart += plus; total += plus * (n - 1); }   // on aère s'il reste de la place
    // trait vertical, du premier au dernier point
    let y = ZONE.y;
    const ys = M.map(m => { const c = y + m.pad + m.hT / 2; y += m.h + ecart; return c; });
    if (n > 1) { g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 3; g.beginPath(); g.moveTo(xLigne, ys[0]); g.lineTo(xLigne, ys[n - 1]); g.stroke(); }
    y = ZONE.y;
    M.forEach((m, i) => {
      const el = s.elements[i], focus = this.aLeFocus(i), cy = ys[i], action = this.actionDe(el, i);
      this.fondLigne(xTexte - 30, y, x1 - xTexte + 30, m.h, focus);
      // date
      g.textAlign = 'right'; g.fillStyle = focus ? '#fff' : accent; g.font = font(600, Math.round(m.fT * 0.82));
      g.fillText(ellipsize(g, m.date, 290), xLigne - 32, cy + 1); g.textAlign = 'left';
      // point sur la frise
      g.fillStyle = '#0b1a3c'; g.beginPath(); g.arc(xLigne, cy, 16, 0, 7); g.fill();
      g.strokeStyle = focus ? '#fff' : 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = focus ? '#fff' : accent; g.beginPath(); g.arc(xLigne, cy, 8, 0, 7); g.fill();
      // intitulé : le début en gras, la suite (entreprise, école…) plus légère
      const place = wTexte - (action ? 50 : 0);
      g.fillStyle = '#fff'; g.font = font(700, m.fT);
      const t = ellipsize(g, m.titre, place), tw = g.measureText(t).width;
      g.fillText(t, xTexte, cy + 1);
      if (m.suite && tw < place - 80) {
        g.fillStyle = accent; g.font = font(500, m.fT);
        g.fillText(ellipsize(g, '  ·  ' + m.suite, place - tw), xTexte + tw, cy + 1);
      }
      if (action) { g.fillStyle = 'rgba(255,255,255,.75)'; g.font = font(600, m.fT); g.textAlign = 'right'; g.fillText(action === 'lien' ? '↗' : '›', x1 - 26, cy); g.textAlign = 'left'; }
      // texte
      g.fillStyle = '#dbe5ff'; g.font = font(400, m.fD);
      m.lignes.forEach((l, k) => g.fillText(l, xTexte, y + m.pad + m.hT + 6 + m.lh / 2 + k * m.lh));
      this.zoneItem(i, ZONE.x, y, ZONE.w, m.h);
      y += m.h + ecart;
    });
    return total;
  }

  // ---------- "contact" : de grandes touches (icône, texte, ce qu'ouvre Entrée) ----------
  page_contact(s) {
    const g = this.g, n = s.elements.length;
    const cols = Math.max(1, Math.min(n, 4)), rows = Math.ceil(n / cols), gap = 28;
    const w = (ZONE.w - gap * (cols - 1)) / cols, vis = Math.max(1, Math.min(rows, 2));
    const h = Math.min(430, (ZONE.h - gap * (vis - 1)) / vis);
    const haut = rows * h + (rows - 1) * gap, y0 = ZONE.y + Math.max(0, (ZONE.h - haut) * 0.4);
    this.cols = cols;
    s.elements.forEach((el, i) => {
      const x = ZONE.x + (i % cols) * (w + gap), y = y0 + Math.floor(i / cols) * (h + gap);
      const lien = elementLink(el), action = this.actionDe(el, i), cx = x + w / 2, cy = y + h * 0.3, R = Math.min(64, h * 0.17);
      this.fondCarte(x, y, w, h, this.aLeFocus(i));
      // pastille : dégradé de la section si la touche ouvre quelque chose, verre sinon
      g.beginPath(); g.arc(cx, cy, R, 0, 7);
      if (action) {
        const pg = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
        pg.addColorStop(0, s.couleurs[0]); pg.addColorStop(1, s.couleurs[1]);
        g.fillStyle = pg; g.fill();
      } else { g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.stroke(); }
      drawIcon(g, el.icone || iconeDuLien(lien), cx, cy, R / 23, 1.7, '#fff');
      // texte (réduit s'il est long : adresse email, lien…)
      const f = fitWrap(g, el.texte, 700, 30, 20, w - 52, 3);
      g.fillStyle = '#fff'; g.font = font(700, f.size); g.textAlign = 'center';
      f.lines.forEach((l, k) => g.fillText(l, cx, y + h * 0.57 + k * (f.size + 10)));
      const note = el.detail || (action ? libelleDuLien(lien) : '');
      if (note) {
        g.fillStyle = action ? 'rgba(255,255,255,.85)' : 'rgba(215,227,255,.7)'; g.font = font(action ? 600 : 400, 23);
        g.fillText(ellipsize(g, note + (action === 'lien' ? '  ↗' : action ? '  ›' : ''), w - 50), cx, y + h - 48);
      }
      g.textAlign = 'left';
      this.zoneItem(i, x, y, w, h);
    });
    return (y0 - ZONE.y) + haut;
  }

  // ------------------------------------------------------------------
  //  3. FICHE : texte long, image, lien externe
  // ------------------------------------------------------------------
  drawDetail() {
    const g = this.g, d = this.detail, el = d.el, s = d.section;
    g.save();
    this.a(this.fade);
    g.fillStyle = 'rgba(4,10,28,.35)'; g.fillRect(0, 0, W, H);   // voile pour la lisibilité
    g.translate(0, (1 - this.fade) * 26);
    // fil d'Ariane (un clic dessus revient à la section)
    g.font = font(600, 26);
    const bw = g.measureText(s.label).width + 90;
    const pg = g.createLinearGradient(MARGE, 140, MARGE + bw, 190);
    pg.addColorStop(0, foncer(s.couleurs[0], 0.12)); pg.addColorStop(1, foncer(s.couleurs[1], 0.12));
    g.fillStyle = pg; rr(g, MARGE, 140, bw, 52, 26); g.fill();
    drawIcon(g, s.icone, 112, 166, 1.05, 2.2, '#fff');
    g.fillStyle = '#fff'; g.fillText(s.label, 140, 167);
    this.regions.push({ kind: 'dback', index: 1, x: MARGE, y: 140, w: bw, h: 52 });

    // titre
    const title = (el.page && el.page.titre) || el.texte;
    g.font = font(800, 60);
    const tl = clampLines(wrap(g, title, ZONE.w), 2);
    tl.forEach((l, k) => g.fillText(l, MARGE, 262 + k * 72));
    const bodyTop = 262 + tl.length * 72 + 10;

    // image (optionnelle)
    const img = el.page && el.page.image ? this.getImage(el.page.image) : null;
    const hasImg = img && img.ok;
    const bodyW = hasImg ? 900 : 1500;
    const bodyBottom = 900;
    if (hasImg) {
      const ix = 1060, iy = bodyTop + 10, iw = 780, ih = bodyBottom - iy;
      g.save(); rr(g, ix, iy, iw, ih, 24); g.clip();
      const k = Math.max(iw / img.el.width, ih / img.el.height);
      const dw = img.el.width * k, dh = img.el.height * k;
      g.drawImage(img.el, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
      g.restore();
    }

    // corps (défilant)
    const blocks = [];
    if (el.page && el.page.titre && el.texte !== el.page.titre) blocks.push({ f: font(600, 34), c: '#ffffff', t: el.texte, lh: 46 });
    if (el.detail) blocks.push({ f: font(400, 34), c: '#d7e3ff', t: el.detail, lh: 48 });
    pageParagraphs(el).forEach(p => blocks.push({ f: font(400, 30), c: '#eef2ff', t: p, lh: 44 }));
    const lines = [];
    blocks.forEach((b, bi) => {
      g.font = b.f;
      wrap(g, b.t, bodyW).forEach(l => lines.push({ ...b, t: l }));
      if (bi < blocks.length - 1) lines.push({ spacer: 22 });
    });
    const total = lines.reduce((h, l) => h + (l.spacer || l.lh), 0);
    const viewH = bodyBottom - bodyTop;
    d.maxScroll = Math.max(0, total + 12 - viewH);   // + 12 : tout en bas, la dernière ligne n'est plus dans la zone où le texte s'efface
    d.scroll = Math.min(Math.max(0, d.scroll), d.maxScroll);
    let y = bodyTop + 26 - d.scroll;
    for (const l of lines) {   // en haut et en bas, une ligne s'efface en entier au lieu d'être coupée au milieu
      if (l.spacer) { y += l.spacer; continue; }
      const visible = Math.min(1, (y - bodyTop + 12) / 34, (bodyBottom + 6 - y) / 34);
      if (visible > 0) { this.a(this.fade * visible); g.font = l.f; g.fillStyle = l.c; g.fillText(l.t, MARGE, y); }
      y += l.lh;
    }
    this.a(this.fade);
    if (d.maxScroll > 0) { // barre de défilement
      const bx = MARGE + bodyW + 30, th = viewH * viewH / total;
      g.fillStyle = 'rgba(255,255,255,.15)'; rr(g, bx, bodyTop, 6, viewH, 3); g.fill();
      g.fillStyle = '#fff'; rr(g, bx, bodyTop + (viewH - th) * d.scroll / d.maxScroll, 6, th, 3); g.fill();
    }

    // boutons
    const link = elementLink(el);
    d.buttons = [];
    if (link) d.buttons.push({ kind: 'dlink', label: link.texte + '  ↗', url: link.url });
    d.buttons.push({ kind: 'dback', label: '←  Retour' });
    let bx = MARGE;
    d.buttons.forEach((b, i) => {
      g.font = font(700, 30);
      const w = Math.max(260, g.measureText(b.label).width + 90), by = 940;
      const focused = !this.tactile && d.btn === i, hov = this.isHover(b.kind, 0);
      const primary = b.kind === 'dlink';
      g.fillStyle = primary ? (hov ? '#d5def6' : '#e8edfb') : `rgba(255,255,255,${hov ? .26 : .14})`;
      rr(g, bx, by, w, 72, 36); g.fill();
      if (focused) { g.strokeStyle = '#fff'; g.lineWidth = 4; rr(g, bx - 7, by - 7, w + 14, 86, 43); g.stroke(); }
      g.fillStyle = primary ? '#07122b' : '#fff'; g.textAlign = 'center'; g.fillText(b.label, bx + w / 2, by + 37); g.textAlign = 'left';
      this.regions.push({ kind: b.kind, index: 0, x: bx, y: by, w, h: 72 });
      bx += w + 28;
    });
    g.restore();
    this.drawFooter(link && [['Entrée'], 'Ouvrir'], [['Échap'], 'Retour'], d.maxScroll > 0 && [['↑', '↓'], 'Défiler']);
  }

  getImage(src) {
    if (!this.images.has(src)) {
      const rec = { el: new Image(), ok: false };
      rec.el.onload = () => { rec.ok = true; this.dirty = true; };
      rec.el.onerror = () => console.warn('[menu] image introuvable :', src);
      rec.el.src = src;
      this.images.set(src, rec);
    }
    return this.images.get(src);
  }

  // ------------------------------------------------------------------
  //  Navigation clavier — retourne 'exit' pour quitter la télé
  // ------------------------------------------------------------------
  handleKey(key) {
    if (this.tactile && TOUCHES.includes(key)) { this.tactile = false; this.dirty = true; }   // clavier branché : l'élément sélectionné se voit de nouveau
    if (!this.sections.length) return key === 'Escape' || key === 'Backspace' ? 'exit' : false;
    if (this.trans) return TOUCHES.includes(key);   // on attend la fin de l'animation
    if (this.detail) return this.keyDetail(key);
    if (this.vue === 'section') return this.keySection(key);
    switch (key) {
      case 'ArrowRight': this.moveSection(1); return true;
      case 'ArrowLeft': this.moveSection(-1); return true;
      case 'Enter': case ' ': this.lancer(); return true;
      case 'ArrowDown': case 'ArrowUp': this.onSound('limit'); return true;
      case 'Home': this.select(0); return true;
      case 'End': this.select(this.sections.length - 1); return true;
      case 'Escape': case 'Backspace': return 'exit';
    }
    return false;
  }

  keySection(key) {
    const s = this.ecran, n = s.elements.length, cols = Math.max(1, this.cols);
    const surElements = this.focus === 'elements';
    switch (key) {
      case 'ArrowRight':
        if (surElements && this.item % cols < cols - 1 && this.item + 1 < n) this.setFocus('elements', this.item + 1);
        else this.onSound('limit');
        return true;
      case 'ArrowLeft':
        if (surElements && this.item % cols > 0) this.setFocus('elements', this.item - 1);
        else this.onSound('limit');
        return true;
      case 'ArrowDown':
        if (!surElements) { if (n) this.setFocus('elements', Math.min(this.item, n - 1)); else this.onSound('limit'); }
        else if (this.item + cols < n) this.setFocus('elements', this.item + cols);
        else if (Math.floor((n - 1) / cols) > Math.floor(this.item / cols)) this.setFocus('elements', n - 1);
        else if (this.defilCible < this.defilMax - 1) { this.defilCible = Math.min(this.defilMax, this.defilCible + 160); this.onSound('focus'); }
        else this.onSound('limit');
        return true;
      case 'ArrowUp':
        if (surElements && this.item - cols >= 0) this.setFocus('elements', this.item - cols);
        else if (surElements && s.bouton) this.setFocus('bouton');
        else if (this.defilCible > 1) { this.defilCible = 0; this.onSound('focus'); }
        else this.onSound('limit');
        return true;
      case 'Enter': case ' ':
        if (surElements) this.activateItem(this.item); else this.activateButton();
        return true;
      case 'Home': if (n) this.setFocus('elements', 0); return true;
      case 'End': if (n) this.setFocus('elements', n - 1); return true;
      case 'Escape': case 'Backspace': this.retour(); return true;
    }
    return false;
  }

  keyDetail(key) {
    const d = this.detail;
    switch (key) {
      case 'ArrowDown': if (d.scroll < d.maxScroll) { d.scroll += 90; this.dirty = true; this.onSound('focus'); } else this.onSound('limit'); return true;
      case 'ArrowUp': if (d.scroll > 0) { d.scroll -= 90; this.dirty = true; this.onSound('focus'); } else this.onSound('limit'); return true;
      case 'ArrowLeft': if (d.btn > 0) { d.btn--; this.dirty = true; this.onSound('move'); this.announceDetailButton(); } else this.onSound('limit'); return true;
      case 'ArrowRight': if (d.btn < d.buttons.length - 1) { d.btn++; this.dirty = true; this.onSound('move'); this.announceDetailButton(); } else this.onSound('limit'); return true;
      case 'Enter': case ' ': this.activateDetailButton(d.buttons[d.btn]); return true;
      case 'Escape': case 'Backspace': this.closeDetail(); return true;
    }
    return false;
  }

  // ------------------------------------------------------------------
  //  Souris / tactile (coordonnées UV de l'écran)
  // ------------------------------------------------------------------
  regionAt(uv) {
    const x = uv.x * this.F.W, y = (1 - uv.y) * this.F.H;
    for (let i = this.regions.length - 1; i >= 0; i--) {
      const r = this.regions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
    }
    return null;
  }

  /** Survol : retourne true si la zone est cliquable. */
  hoverAt(uv) {
    const r = uv && !this.trans ? this.regionAt(uv) : null;
    const key = r ? r.kind + ':' + r.index : null;
    if (uv && this.tactile) { this.tactile = false; this.dirty = true; }   // une souris prend le relais du doigt
    if (key !== this.hover) { this.hover = key; this.dirty = true; }
    if (!r) return false;
    if (r.kind === 'item') {   // dans une section, le focus suit la souris
      if (this.focus !== 'elements' || this.item !== r.index) { this.focus = 'elements'; this.item = r.index; this.dirty = true; }
      return !!this.actionDe(this.ecran.elements[r.index], r.index);
    }
    return true;
  }

  clickAt(uv) {
    if (this.trans) return;
    const r = this.regionAt(uv);
    if (!r) return;
    switch (r.kind) {
      case 'tile': this.lancer(r.index); break;
      case 'lancer': this.lancer(); break;
      case 'prev': this.moveSection(-1); break;
      case 'next': this.moveSection(1); break;
      case 'accueil': this.retour(); break;
      case 'salon': this.onSortie(); break;
      case 'item': this.focus = 'elements'; this.item = r.index; this.dirty = true; this.activateItem(r.index, true); break;
      case 'bouton': this.focus = 'bouton'; this.dirty = true; this.activateButton(); break;
      case 'dlink': case 'dback': this.activateDetailButton(this.detail.buttons.find(b => b.kind === r.kind)); break;
    }
  }

  wheel(dy) {
    if (this.trans) return;
    if (this.detail) { this.detail.scroll += dy; this.dirty = true; }
    else if (this.vue === 'section' && this.defilMax > 0) this.defilCible = Math.min(this.defilMax, Math.max(0, this.defilCible + dy));
  }

  // --- au doigt : main.js donne la zone touchée, puis le déplacement en pixels du menu ---
  /** Le doigt se pose : le défilement en cours s'arrête, et ce qu'on touche s'éclaire. */
  poserDoigt(uv) {
    this.tactile = true; this.elan = 0;
    const r = uv && !this.trans ? this.regionAt(uv) : null;
    const ouvre = r && (r.kind !== 'item' || this.actionDe(this.ecran.elements[r.index], r.index));
    this.appui = ouvre ? r.kind + ':' + r.index : null;
    this.dirty = true;
  }

  /** Le doigt glisse (ou s'en va) : ce n'est plus un appui. */
  lacherAppui() { if (this.appui) { this.appui = null; this.dirty = true; } }

  /** Fait défiler l'écran affiché de `dy` pixels, tout de suite (le contenu suit le doigt). Retourne false si on est déjà au bout. */
  defilerDe(dy) {
    const d = this.detail;
    if (d) {
      const y = Math.min(d.maxScroll, Math.max(0, d.scroll + dy)), bouge = y !== d.scroll;
      d.scroll = y; this.dirty = this.dirty || bouge;
      return bouge;
    }
    if (this.vue !== 'section') return false;
    const y = Math.min(this.defilMax, Math.max(0, this.defil + dy)), bouge = y !== this.defil;
    this.defil = this.defilCible = y; this.dirty = this.dirty || bouge;
    return bouge;
  }

  // ------------------------------------------------------------------
  //  Actions
  // ------------------------------------------------------------------
  /** Sélectionne une vignette de l'accueil. */
  select(i, silent = false) {
    const N = this.sections.length;
    if (!N) return;
    if (this.vue === 'section') { this.annoncerSection(); return; }
    const prev = this.sel;
    this.sel = ((i % N) + N) % N;
    if (prev !== this.sel) { this.fade = 0; if (!silent) this.onSound('move'); this.setSectionColors(); }
    this.dirty = true;
    const s = this.section;
    this.onAnnounce(`${s.label} (${this.sel + 1} sur ${N}). ${s.titre}. ${s.sousTitre}. Entrée pour ouvrir.`);
  }

  moveSection(d) { this.select(this.sel + d); }

  /** Lance une section : la vignette (ou le bouton d'où l'on vient) grandit et remplit l'écran. */
  lancer(i = this.sel, origine = null) {
    const s = this.sections[i];
    if (!s || this.trans) return;
    const { W, H } = this.F;
    const o = origine || this.cadresVignettes[i] || { x: W / 2 - 150, y: H / 2 - 150, w: 300, h: 300, r: 26, icone: 5 };
    this.sel = i; this.ouverte = i; this.vue = 'section'; this.pile = [];
    this.item = 0; this.focus = s.elements.length ? 'elements' : 'bouton';
    this.detail = null; this.hover = null; this.fade = 1;
    this.defil = this.defilCible = 0; this.suivre = false;
    this.transition('ouvre', { ecran: s, origine: o, fin: () => { this.dirty = true; this.annoncerSection(); } });
    this.setSectionColors();
    this.onSound('launch');
    this.dirty = true;
    this.onNiveau();
  }

  /** Retour à l'accueil. */
  fermerSection() {
    if (this.vue !== 'section' || this.trans) return;
    const s = this.section;
    this.transition('ferme', { fin: () => { this.dirty = true; } });
    if (this.pile.length) { this.pile = []; this.setSectionColors(); }
    this.vue = 'accueil'; this.detail = null; this.hover = null; this.focus = 'elements'; this.fade = 1;
    this.onSound('back');
    this.dirty = true;
    this.onAnnounce(`Accueil. ${s.label} (${this.sel + 1} sur ${this.sections.length}). Flèches gauche et droite pour choisir, Entrée pour ouvrir.`);
    this.onNiveau();
  }

  /** Ouvre un dossier (un projet…) : sa pastille grandit et remplit l'écran, comme une vignette de l'accueil. */
  ouvrirDossier(i) {
    const el = this.ecran.elements[i], D = el && el.dossier;
    if (!D || this.trans) return;
    const p = this.pastilles[i] || this.cadres[i], { W, H } = this.F;
    const o = p ? { r: 24, icone: 2, ...p, y: p.y - this.defil } : { x: W / 2 - 150, y: H / 2 - 150, w: 300, h: 300, r: 26, icone: 5 };
    this.pile.push({ ecran: D, item: i, defil: this.defilCible });   // de quoi retrouver l'écran d'où l'on vient
    this.item = 0; this.focus = D.elements.length ? 'elements' : 'bouton';
    this.detail = null; this.hover = null; this.fade = 1;
    this.defil = this.defilCible = 0; this.suivre = false;
    this.transition('ouvre', { ecran: D, origine: o, fin: () => { this.dirty = true; this.annoncerSection(); } });
    this.setSectionColors(false, D);
    this.onSound('launch');
    this.dirty = true;
    this.onNiveau();
  }

  /** Referme le dossier affiché et revient à l'écran d'où il vient, sur la carte qui l'a ouvert. */
  fermerDossier() {
    if (!this.pile.length || this.trans) return;
    this.transition('ferme', { vers: 'section', fin: () => { this.dirty = true; } });
    const d = this.pile.pop(), s = this.ecran;
    this.item = d.item; this.focus = 'elements';
    this.detail = null; this.hover = null; this.fade = 1;
    this.defil = this.defilCible = d.defil; this.suivre = true;
    this.setSectionColors(false, s);
    this.onSound('back');
    this.dirty = true;
    this.onAnnounce(`Retour à ${s.label}. ${d.ecran.label}. Entrée pour ouvrir.`);
    this.onNiveau();
  }

  /** Remonte d'un niveau : du dossier vers l'écran d'où il vient, sinon de la section vers l'accueil. */
  retour() {
    if (this.pile.length) this.fermerDossier(); else this.fermerSection();
  }

  /** Remonte jusqu'à ce qu'il ne reste que `n` écrans ouverts par-dessus l'accueil (bouton « retour » du téléphone). */
  remonter(n) {
    while (this.profondeur > n) {
      this.finirAnimation();
      if (this.detail) this.closeDetail(); else this.retour();
    }
  }

  /** Ouvre directement une section (bouton « Me contacter », « Voir mes projets »…). */
  goToSection(id) {
    const i = this.sections.findIndex(s => s.id === id);
    if (i < 0 || (this.vue === 'section' && i === this.ouverte && !this.pile.length)) return;
    this.lancer(i, this.vue === 'section' ? this.cadreBouton : null);
  }

  annoncerSection() {
    const s = this.ecran, n = s.elements.length;
    const noms = [s.label, s.titre, s.sousTitre].filter((t, k, a) => t && a.indexOf(t) === k).join('. ');
    this.onAnnounce(`${noms}. ${n} élément${n > 1 ? 's' : ''}. Flèches pour lire, Échap pour revenir ${this.pile.length ? 'en arrière' : "à l'accueil"}.`);
  }

  setFocus(focus, item = this.item, silent = false) {
    this.focus = focus; this.item = item;
    this.suivre = true; this.dirty = true;
    if (focus === 'bouton') this.defilCible = 0;
    if (!silent) this.onSound('focus');
    const s = this.ecran;
    if (focus === 'elements') {
      const el = s.elements[item];
      if (!el) return;
      const action = this.actionDe(el, item);
      const aide = { dossier: 'Entrée pour ouvrir.', lien: 'Entrée pour ouvrir le lien.', fiche: 'Entrée pour ouvrir la fiche.', suite: 'Entrée pour ouvrir la fiche.' }[action] || '';
      this.onAnnounce(`${el.texte}. ${el.detail || ''} ${aide}`);
    } else if (s.bouton) this.onAnnounce(`Bouton : ${s.bouton.texte}`);
  }

  activateItem(i, silent = false) {
    const el = this.ecran.elements[i];
    if (!el) return;
    const action = this.actionDe(el, i);
    if (action === 'dossier') this.ouvrirDossier(i);
    else if (action === 'lien') { this.onSound('open'); this.onAction({ type: 'url', url: elementLink(el).url }); }
    else if (action) this.openDetail(el);
    else if (!silent) this.onSound('limit');
  }

  activateButton() {
    const b = this.ecran.bouton;
    if (!b) return;
    if (b.action === 'section') this.goToSection(b.cible);
    else { this.onSound('open'); this.onAction({ type: 'bouton', bouton: b }); }
  }

  openDetail(el) {
    this.detail = { el, section: this.ecran, scroll: 0, maxScroll: 0, btn: 0, buttons: [] };
    this.hover = null; this.fade = 0; this.dirty = true;
    this.onSound('open');
    const paras = pageParagraphs(el).join(' ');
    this.onAnnounce(`Fiche : ${(el.page && el.page.titre) || el.texte}. ${el.detail || ''} ${paras} Échap pour revenir.`);
    this.onNiveau();
  }

  closeDetail() {
    this.detail = null; this.hover = null; this.fade = 0; this.dirty = true;
    this.onSound('back');
    this.onAnnounce((this.pile.length ? 'Retour à ' : 'Retour à la section ') + this.ecran.label);
    this.onNiveau();
  }

  activateDetailButton(b) {
    if (!b) return;
    if (b.kind === 'dlink') { this.onSound('open'); this.onAction({ type: 'url', url: b.url }); }
    else this.closeDetail();
  }

  announceDetailButton() {
    const b = this.detail.buttons[this.detail.btn];
    if (b) this.onAnnounce('Bouton : ' + b.label.replace(/[↗←]/g, '').trim());
  }

  /** Garde la vignette sélectionnée dans la fenêtre visible. */
  ensureVisible() {
    const N = this.sections.length, k = this.maxVisible;
    if (N <= k) { this.offset = 0; return; }
    if (this.sel < this.offset) this.offset = this.sel;
    if (this.sel >= this.offset + k) this.offset = this.sel - k + 1;
    this.offset = Math.max(0, Math.min(this.offset, N - k));
  }

  isHover(kind, index) { return this.hover === kind + ':' + index; }
}

// ---------------------------------------------------------------------
//  Matériau de l'écran : fond animé (shader) + interface (canvas)
// ---------------------------------------------------------------------
function createScreenMaterial(uiTexture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uUI: { value: uiTexture },
      uTime: { value: 0 },
      uColA: { value: new THREE.Color('#3d8bff') },
      uColB: { value: new THREE.Color('#7c5cff') },
      uBg0: { value: new THREE.Color('#061027') },
      uBg1: { value: new THREE.Color('#0f3170') },
      uBg2: { value: new THREE.Color('#0a1d45') },
      uBoost: { value: 1.12 },
      uHover: { value: 0 },
      uProfond: { value: 0 },     // 0 = télé vue du canapé, 1 = en plein écran (voir TVMenu.approcher)
      uInterface: { value: 1 },   // téléphone : 0 quand la page affiche elle-même l'interface (tele_page.js)
      uBrut: { value: 0 },        // téléphone : 1 = l'interface garde ses couleurs exactes, comme dans la page ; 0 = couleurs vues du canapé
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uUI; uniform float uTime, uBoost, uHover, uProfond, uInterface, uBrut;
      uniform vec3 uColA, uColB, uBg0, uBg1, uBg2;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      /** En plein écran : même couleur, sans dépasser cette clarté. */
      vec3 profonde(vec3 c, float clarte) { return c * mix(1.0, min(1.0, clarte / dot(c + 1e-4, vec3(0.2126, 0.7152, 0.0722))), uProfond); }
      void main() {
        vec3 couleur = profonde(uColA, ${MENU.clarte.fond.toFixed(3)}), rubanA = profonde(uColA, ${MENU.clarte.rubans.toFixed(3)}), rubanB = profonde(uColB, ${MENU.clarte.rubans.toFixed(3)});
        vec2 uv = vUv, p = vec2(uv.x * 1.778, uv.y);
        float t = uTime;
        // dégradé de fond (comme le prototype)
        float g = clamp(uv.x * 0.76 + (1.0 - uv.y) * 0.24, 0.0, 1.0);
        vec3 col = g < 0.55 ? mix(uBg0, uBg1, g / 0.55) : mix(uBg1, uBg2, (g - 0.55) / 0.45);
        // nappes de couleur lentes
        float n = noise(p * 1.4 + vec2(t * 0.045, -t * 0.03)) * 0.6 + noise(p * 2.9 - vec2(t * 0.035, t * 0.02)) * 0.4;
        col += couleur * 0.09 * smoothstep(0.35, 0.95, n);
        // halo en haut à droite
        vec2 q = (uv - vec2(0.78, 0.86)) * vec2(1.778, 1.0);
        col += couleur * 0.28 * exp(-dot(q, q) * 2.6);
        // rubans de lumière ondulants
        vec3 rubans = vec3(0.0);
        for (int i = 0; i < 4; i++) {
          float fi = float(i);
          float yy = 0.24 + 0.06 * fi + 0.055 * sin(p.x * 1.6 + t * (0.19 + 0.05 * fi) + fi * 1.9) + 0.02 * sin(p.x * 4.1 - t * 0.31 + fi * 2.7);
          float d = uv.y - yy;
          float along = 0.5 + 0.5 * sin(p.x * 2.0 - t * 0.45 + fi * 1.3);
          vec3 c = mix(rubanA, rubanB, 0.5 + 0.5 * sin(fi * 1.7 + p.x * 0.8));
          rubans += c * (exp(-d * d * 7000.0) * 0.20 + exp(-d * d * 200.0) * 0.035) * along;
        }
        col += rubans / (1.0 + uProfond * ${MENU.clarte.croisement.toFixed(1)} * dot(rubans, vec3(0.2126, 0.7152, 0.0722)));
        // scintillements
        vec2 gp = uv * vec2(178.0, 100.0); vec2 id = floor(gp); float h = hash(id);
        float tw = step(0.993, h) * pow(0.5 + 0.5 * sin(t * (0.8 + h * 2.0) + h * 80.0), 6.0);
        col += vec3(0.6, 0.75, 1.0) * tw * smoothstep(0.35, 0.0, length(fract(gp) - 0.5)) * 0.45;
        // interface dessinée sur le canvas
        vec4 ui = texture2D(uUI, vUv);
        #ifdef CINEMA
          ui.a *= uInterface; vec3 fond = col;
        #endif
        // en plein écran, les parties transparentes se mélangent au fond comme dans une page web (sinon un voile blanc léger devient gris)
        vec3 commeUnePage = pow(mix(pow(max(col, 0.0), vec3(1.0 / 2.2)), pow(ui.rgb, vec3(1.0 / 2.2)), ui.a), vec3(2.2));
        col = mix(mix(col, ui.rgb, ui.a), commeUnePage, uProfond);
        col *= uBoost * (1.0 + 0.12 * uHover);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef CINEMA
          // téléphone (rendu_telephone.js) : en approchant de la télé, l'interface prend l'aspect exact qu'elle aura dans la page
          vec3 seul = linearToOutputTexel(vec4(cinema(fond * uBoost), 1.0)).rgb;
          vec3 page = mix(seul, linearToOutputTexel(vec4(ui.rgb, 1.0)).rgb, ui.a);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, page, uBrut * (1.0 - uGrain.z));   // (sauf dans la petite image des halos, qui ne retient que les lumières vives)
        #endif
      }`,
  });
}
