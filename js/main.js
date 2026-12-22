// =====================================================================
//  main.js — Chef d'orchestre : chargement, caméra, intro, interactions,
//  son et boucle de rendu. L'image elle-même (effets, finesse, qualité
//  adaptative) est faite par rendu_ordinateur.js ou rendu_telephone.js.
//
//  Paramètres d'adresse utiles :
//    ?qualite=haute|moyenne|basse   force une qualité
//    ?finesse=2                     très haute définition forcée (de 1 à 2)
//    ?auto=0                        qualité et finesse ne bougent plus toutes seules
//    ?rendu=ordinateur|telephone    force l'un des deux moteurs d'image
//    ?intro=0                       saute l'intro
//    ?pose                          fige l'animation de l'avatar
//    ?heure=12 · ?heure=23 · ?heure=7h30   force l'heure de l'éclairage
//    ?cycle=60                      fait défiler une journée en 60 s
//    ?3d                            sur téléphone : ouvre le salon (sans lui, on arrive sur simple.html)
// =====================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { isMobile, surTelephone, contenu, moduleRendu, suivre } from './fichiers.js';   // les fichiers lourds se téléchargent déjà
import { loadContent } from './content.js';
import { buildRoom, chargerSalon, LAYOUT } from './scene.js';
import { lecteurDeModeles, lireAvatar, createAvatar, MANETTE_FICHIER } from './avatar.js';
import { TVMenu } from './tvmenu.js';
import { UISound } from './sound.js';
import { creerEclairage } from './eclairage.js';
import { Musique, brancherLecteur } from './musique.js';
import { brancherThermostat } from './meteo.js';
import { creerTelePage } from './tele_page.js';

// ---------------------------------------------------------------------
//  Réglages
// ---------------------------------------------------------------------
const ROOM_POS = new THREE.Vector3(1.25, 1.85, 4.55);   // vue de dos (prototype)
const ROOM_TGT = new THREE.Vector3(0.0, 1.12, -2.6);
const ROOM_POS_PORTRAIT = new THREE.Vector3(0.45, 1.95, 4.75);   // écran vertical (téléphone)
const roomPos = () => (enHauteur() ? ROOM_POS_PORTRAIT : ROOM_POS).clone();
const CAMERA_Y_MAX = 2.7;   // la caméra reste sous le plafond (3 m) : pas de vue « par-dessus » le salon
const INTRO = { pause: 0.9, duree: 3.2, regard: [1.5, 2.3] };   // secondes ; regard : l'avatar regarde le visiteur jusqu'au premier instant, a retrouvé son écran au second
const PENCHER = { x: 0.34, y: 0.2 };   // tableau vu de près : déplacement de la caméra quand la souris traverse l'écran (mètres)
const MENU_LARGEUR_MAX = 3840;   // largeur maximale de l'image du menu, en pixels (écrans géants : ses points sont doublés)
// Télé en plein écran sur un écran tactile (tailles en points de la fenêtre).
const TACTILE = {
  marge: 1.04,         // marge autour de la télé (1.1 sur ordinateur)
  menuEnGros: 820,     // télé moins large que ça : le menu passe au format « téléphone » (tvmenu_telephone.js)
  quartDeTour: 560,    // téléphone tenu droit : si la télé y serait moins large que ça, elle s'affiche tournée, comme une vidéo
  appui: 12,           // le doigt peut bouger un peu sans que ce soit un glissement (6 à la souris)
  elanMax: 5000,       // vitesse maximale du défilement quand le doigt se lève (pixels du menu par seconde)
};

const params = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const enHauteur = () => innerWidth / innerHeight < 0.8;   // téléphone tenu droit
/** La télé en plein écran s'affiche-t-elle tournée d'un quart de tour ? */
const teleTournee = () => isMobile && innerHeight > innerWidth && innerWidth / TACTILE.marge < TACTILE.quartDeTour;
/** La télé en plein écran est-elle petite ? Le menu passe alors au format « téléphone ». Jamais sur ordinateur. */
function menuEnGros() {
  const [l, h] = teleTournee() ? [innerHeight, innerWidth] : [innerWidth, innerHeight];
  return isMobile && Math.min(l, h * LAYOUT.screenSize.w / LAYOUT.screenSize.h) / TACTILE.marge < TACTILE.menuEnGros;
}

// ---------------------------------------------------------------------
//  Écran de chargement
// ---------------------------------------------------------------------
const progress = { recu: 0, pret: 0 };   // part des fichiers reçue, part de l'installation faite (0 à 1)
let progresAffiche = -Infinity;
function showProgress(label, pret) {
  if (pret) progress.pret = pret;
  if (!label && performance.now() - progresAffiche < 100) return;   // les fichiers arrivent par petits morceaux : dix affichages par seconde suffisent
  progresAffiche = performance.now();
  const p = progress.recu * 0.8 + progress.pret * 0.2;
  $('anneauDroite').style.transform = `rotate(${Math.min(180, 360 * p).toFixed(1)}deg)`;
  $('anneauGauche').style.transform = `rotate(${Math.max(0, 360 * p - 180).toFixed(1)}deg)`;
  $('anneauBout').style.transform = `rotate(${(360 * p).toFixed(1)}deg)`;
  $('loaderPct').textContent = Math.round(p * 100) + ' %';
  if (label) $('loaderText').textContent = label;
}
function showFatal(msg) {
  $('loaderText').textContent = 'Oups';
  const err = $('loaderError');
  err.hidden = false;
  err.querySelector('p').textContent = msg;
}
function hideLoader() {
  const l = $('loader'); l.classList.add('done');
  setTimeout(() => l.remove(), 1000);
}
function announce(text) {
  const sr = $('sr'); sr.textContent = '';
  setTimeout(() => { sr.textContent = text.replace(/\s+/g, ' ').trim(); }, 30);
}

// ---------------------------------------------------------------------
//  Démarrage
// ---------------------------------------------------------------------
main().catch(e => { console.error(e); showFatal('Erreur inattendue : ' + e.message); });

async function main() {
  if (window.__versSimple) return;   // téléphone : la version simple est en train de s'ouvrir (voir index.html)
  showProgress('Lecture du contenu');
  suivre(part => { progress.recu = part; showProgress(); });
  let content;
  try { content = await loadContent('content.json', contenu); }
  catch (e) { showFatal(e.message); return; }
  const P = content.profil;
  document.title = `${P.nom} · Portfolio`;
  $('brandName').textContent = P.nom;
  $('brandTitle').textContent = P.titre || 'Portfolio';
  $('loaderName').textContent = P.nom;
  $('loaderInitials').textContent = P.nom.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  $('introName').textContent = P.nom;
  $('introRole').textContent = P.titre;
  $('introSeek').textContent = P.recherche;
  showProgress('Construction du salon', 0.1);

  // ---------- son ----------
  const sound = new UISound(content.reglages.son !== false);
  const soundBtn = $('soundBtn');
  const refreshSoundBtn = () => {
    soundBtn.setAttribute('aria-pressed', String(sound.enabled));
    soundBtn.title = sound.enabled ? 'Couper le son (M)' : 'Activer le son (M)';
    soundBtn.classList.toggle('off', !sound.enabled);
  };
  refreshSoundBtn();
  // musique de l'enceinte : rien ne démarre tout seul (clic sur l'enceinte ou sur ♪)
  const musique = new Musique(content.musique);
  const lecteur = brancherLecteur(musique, $);
  musique.setMuet(!sound.enabled);
  musique.onChange(e => {
    if (e.joue && !sound.enabled) { sound.setEnabled(true); refreshSoundBtn(); musique.setMuet(false); }   // lancer la musique = vouloir du son
  });
  const toggleSound = () => { sound.setEnabled(!sound.enabled); refreshSoundBtn(); musique.setMuet(!sound.enabled); sound.play('focus'); };
  soundBtn.addEventListener('click', toggleSound);
  const unlockAudio = () => { if (sound.enabled) sound.unlock(); };
  addEventListener('pointerdown', unlockAudio, { capture: true });
  addEventListener('pointerup', unlockAudio, { capture: true });   // au doigt, le son n'est autorisé qu'une fois le doigt levé
  addEventListener('keydown', unlockAudio, { capture: true });

  // ---------- rendu ----------
  const { creerRendu, LISSAGE_ECRAN } = await moduleRendu;   // avant de construire le salon : le moteur du téléphone adapte les matériaux
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: LISSAGE_ECRAN, powerPreference: 'high-performance' });
  } catch (e) { location.replace('simple.html?raison=webgl'); return; }
  { const gl = renderer.getContext(); renderer.lissageEcran = LISSAGE_ECRAN ? gl.getParameter(gl.SAMPLES) : 0; }   // lu par les cheveux de l'avatar
  renderer.debug.checkShaderErrors = params.has('verifier');   // ?verifier : signale les erreurs dans les programmes graphiques (l'ouverture est plus lente)
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;    // ombres douces
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Salon en 3D : ${P.nom} joue à la console. Le portfolio s'affiche sur la télévision. Appuie sur Entrée pour l'ouvrir.`);
  document.body.prepend(canvas);
  canvas.addEventListener('webglcontextlost', () => location.replace('simple.html?raison=webgl'));

  // ---------- menu télé + salon ----------
  let room = null, avatar = null, mode = 'loading';   // 'loading' | 'intro' | 'room' | 'flying' | 'tv' | 'tableau' | 'debug'
  const menu = new TVMenu(content, {
    onAction: a => runAction(a, P),
    onAnnounce: announce,
    onSound: name => sound.play(name),
    onSection: s => { room && room.setAmbience(s.couleurs[0]); avatar && avatar.setLightColor(s.couleurs[0]); },
    onSortie: () => leaveTV(),
    onNiveau: () => suivreNiveau(),
    reducedMotion, tactile: isMobile, telephone: menuEnGros(),
  });
  document.body.classList.toggle('tel', menuEnGros());
  room = buildRoom(renderer, menu.material);
  room.setAmbience(menu.section ? menu.section.couleurs[0] : '#3d8bff');
  const { scene } = room;
  const eclairage = creerEclairage(room, renderer);   // lumière selon l'heure du salon et la météo
  const thermostat = brancherThermostat(eclairage.climat, room, $);
  document.fonts && document.fonts.addEventListener('loadingdone', () => { menu.dirty = true; });   // la police arrive après : les textes sont redessinés
  const telePage = surTelephone ? creerTelePage(menu, canvas) : null;   // au doigt, la télé en plein écran est affichée par la page
  // horloge de la télé : l'heure du salon défile vite, et le thermostat peut la changer d'un coup
  const horlogeTele = () => { if (!telePage || mode === 'tv') menu.dirty = true; };
  let reglage = 0;
  setInterval(horlogeTele, 4000);
  eclairage.climat.onChange(() => { clearTimeout(reglage); reglage = setTimeout(horlogeTele, 200); });
  showProgress('Arrivée des meubles', 0.3);

  // ---------- caméra ----------
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.05, 50);
  camera.position.copy(roomPos());
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(ROOM_TGT);
  Object.assign(controls, {
    enableDamping: true, dampingFactor: 0.06, enablePan: false, rotateSpeed: 0.5,
    minDistance: 4.6, maxDistance: 7.8, minPolarAngle: 1.2, maxPolarAngle: 1.52,
    minAzimuthAngle: -0.38, maxAzimuthAngle: 0.5,
  });
  controls.enabled = false;
  controls.update();
  function fitFov() {   // écran en portrait : on élargit le champ
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? Math.min(64, 42 + (1 - camera.aspect) * 34) : 42;
    camera.updateProjectionMatrix();
  }
  fitFov();

  // ---------- image (effets, finesse, qualité adaptative) ----------
  const rendu = creerRendu({
    renderer, scene, camera, room, mode: () => mode, cadrerTele: () => cadrerTV(),
    trop: () => { $('slowToast').hidden = false; },   // même au plus léger, l'appareil peine : on propose la version simple
    qualite: params.get('qualite'), auto: params.get('auto') !== '0', finesse: +params.get('finesse') || 0, menuMax: MENU_LARGEUR_MAX,
  });

  // ---------- installation : chaque élément est mis en place, et la carte graphique s'y prépare, dès qu'il est arrivé ----------
  rendu.preparerObjets(scene);
  const lireModele = lecteurDeModeles(renderer);
  let poserAvatar;
  const avatarPose = new Promise(ok => { poserAvatar = ok; });
  const salon = chargerSalon(room, renderer, { lireModele, pret: objet => rendu.preparerObjets(objet), avatarPose });
  const [personnage, coqueManette] = await Promise.all([
    lireAvatar(lireModele),
    lireModele(MANETTE_FICHIER).catch(() => null),   // coque de la manette
    salon.canape,                                    // avant l'avatar : l'assise est détectée
  ]);
  showProgress('Installation dans le canapé', 0.5);
  avatar = createAvatar(personnage, scene, room.M, room, coqueManette);
  if (menu.section) avatar.setLightColor(menu.section.couleurs[0]);
  room.onEnvironment(env => avatar.setEnvironment(env));
  rendu.preparerObjets(avatar.root, avatar.controller);
  poserAvatar();
  await salon.tout;

  // animations fournies dans le fichier GLB : proposées dans un menu
  if (avatar.clips.length) {
    const sel = $('anim');
    avatar.clips.forEach(c => sel.add(new Option(c.name, c.name)));
    sel.parentElement.hidden = false;
    sel.addEventListener('change', () => avatar.playClip(sel.value || null));
  }

  showProgress('Préparation de la scène', 0.8);
  await rendu.preparer();

  // ---------- intro : de trois-quarts face → vue de dos ----------
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let intro = null;
  const body = document.body;
  function startIntro() {
    if (params.get('intro') === '0' || reducedMotion) return endIntro();
    mode = 'intro';
    const head = avatar.headPosition();
    const pivot = head.clone().add(new THREE.Vector3(0, -0.08, 0));
    const end = roomPos().sub(pivot);
    const a0 = Math.atan2(0.57, -0.82), a1 = Math.atan2(end.x, end.z);    // 3/4 face (côté droit) → dos
    // on vise un peu à gauche du visage : le sujet se place sur le tiers droit, le titre à gauche
    const look = pivot.clone().add(new THREE.Vector3(0.82, 0, 0.57).multiplyScalar(innerWidth / innerHeight > 1 ? 0.34 : 0.05)).add(new THREE.Vector3(0, -0.06, 0));
    intro = { time: 0, pivot, head: look, a0, a1, r0: 1.7, r1: Math.hypot(end.x, end.z), y0: 0.02, y1: end.y, titled: false, untitled: false };
    // dès la première image, l'avatar regarde vers la caméra (là où elle sera placée)
    avatar.regarderVers(new THREE.Vector3(pivot.x + Math.sin(a0) * intro.r0, pivot.y + intro.y0, pivot.z + Math.cos(a0) * intro.r0), 1);
    $('skip').hidden = false;
    $('hint').classList.add('off');
    body.classList.add('intro');
    announce(`${P.nom}, portfolio. Introduction en cours, appuie sur Échap pour passer.`);
  }
  function updateIntro(dt) {
    const I = intro;
    I.time += dt;   // temps cumulé : un ralentissement ne fait pas sauter l'intro
    if (!I.titled && I.time > 0.35) { I.titled = true; body.classList.add('intro-title'); }
    if (!I.untitled && I.time > INTRO.pause + INTRO.duree * 0.62) { I.untitled = true; body.classList.remove('intro-title'); }
    const u = THREE.MathUtils.clamp((I.time - INTRO.pause) / INTRO.duree, 0, 1), k = ease(u);
    const a = THREE.MathUtils.lerp(I.a0, I.a1, k), r = THREE.MathUtils.lerp(I.r0, I.r1, k);
    camera.position.set(I.pivot.x + Math.sin(a) * r, I.pivot.y + THREE.MathUtils.lerp(I.y0, I.y1, k), I.pivot.z + Math.cos(a) * r);
    controls.target.lerpVectors(I.head, ROOM_TGT, k);
    camera.lookAt(controls.target);
    if (enHauteur() && camera.position.z > 4.2) room.backWall.visible = false;   // téléphone : la caméra passe derrière le tableau de ce mur, qui cacherait tout
    avatar.regarderVers(camera.position, 1 - THREE.MathUtils.smoothstep(I.time, INTRO.regard[0], INTRO.regard[1]));   // puis il retourne à son écran
    if (u >= 1) endIntro();
  }
  function endIntro() {
    intro = null; mode = 'room';
    avatar.regarderVers(null);
    room.backWall.visible = false;
    camera.position.copy(roomPos()); controls.target.copy(ROOM_TGT);
    controls.enabled = true; controls.update();
    look.x = look.y = look.tx = look.ty = 0;
    $('skip').hidden = true;
    $('hint').classList.remove('off');
    body.classList.remove('intro', 'intro-title');
    lastInput = performance.now();
    rendu.oublierMesures();
  }
  $('skip').addEventListener('click', endIntro);

  // ---------- zoom sur la télé ----------
  let tween = null;
  const back = $('back'), hintText = $('hintText');
  const invitation = $('tourne') || document.createElement('div');   // « Tourne ton téléphone » (absente d'une page gardée en mémoire par le navigateur avant cet ajout)
  const roomHint = isMobile ? 'Touche la télé · glisse pour tourner' : 'Clique sur la télé ou appuie sur Entrée · glisse pour tourner';
  hintText.textContent = roomHint;
  if (isMobile) {   // au doigt, la bulle d'aide est aussi un bouton
    const hint = $('hint');
    hint.classList.add('bouton'); hint.setAttribute('role', 'button'); hint.querySelector('i').textContent = '▶';
    hint.addEventListener('click', () => enterTV());
  }
  let roulis = 0;      // inclinaison de la caméra : 0, ou un quart de tour quand la télé s'affiche tournée
  let teleHaut = 1;    // hauteur de l'écran de la télé dans la page, en points (pour suivre le doigt)
  function incliner(a) { roulis = a; camera.up.set(-Math.sin(a), Math.cos(a), 0); }
  /**
   * Vue « télé en plein écran ». Le recul laisse 10 % de marge autour de l'écran, puis il est retouché
   * d'un rien (l'écran rétrécit de 1,5 % au plus, ou de 24 pixels dans une petite fenêtre) pour que
   * l'écran de la télé tombe pile sur les pixels de la fenêtre. Le menu, dessiné exactement à cette
   * taille (`menu`), s'affiche alors point pour point : texte net.
   * Sur un téléphone tenu droit, la télé est tournée d'un quart de tour (`roulis`) : sa largeur suit
   * la hauteur du téléphone, et la marge est plus petite. Au doigt, le menu est affiché par la page
   * (tele_page.js), à cette même place et avec tous les pixels de l'écran.
   */
  function tvView() {
    const tourne = teleTournee(), marge = isMobile ? TACTILE.marge : 1.1;
    const champ = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), { w, h } = LAYOUT.screenSize;
    const t = tourne ? champ * camera.aspect : champ, aspect = tourne ? 1 / camera.aspect : camera.aspect;   // la vue, dans le sens de la télé
    const tgt = room.screen.getWorldPosition(new THREE.Vector3());   // centre réel de l'écran
    let d = Math.max(h * marge / t, w * marge / (t * aspect)), menuTV = null;
    const [large, haut] = tourne ? [innerHeight, innerWidth] : [innerWidth, innerHeight];
    const pr = rendu.finesseTele(), lb = Math.floor(large * pr), hb = Math.floor(haut * pr);   // pixels calculés, télé en plein écran
    if (lb >= 64 && hb >= 64) {
      const lx0 = w * lb / (t * aspect * d);                     // largeur de l'écran de la télé, en pixels, à ce recul
      const forme = (h * hb * aspect) / (w * lb);                // sa hauteur ÷ sa largeur, en pixels
      const mini = Math.max(32, lx0 - Math.max(lx0 * 0.015, 24));
      let mieux = null, lx = Math.floor(lx0);
      if ((lx - lb) % 2) lx--;                                    // même parité que la fenêtre : les bords tombent entre deux pixels
      for (; lx >= mini; lx -= 2) {
        const ly = lx * forme, n = hb - 2 * Math.round((hb - ly) / 2), ecart = Math.abs(ly - n);
        if (!mieux || ecart < mieux.ecart) mieux = { lx, n, ecart };   // on garde la largeur dont la hauteur tombe le plus juste
        if (ecart < 0.02) break;
      }
      if (mieux) {
        d = w * lb / (t * aspect * mieux.lx);
        const div = Math.ceil(mieux.lx / MENU_LARGEUR_MAX);
        menuTV = { w: mieux.lx / div, h: mieux.n / div, grosPoints: div > 1 && mieux.lx % div === 0 && mieux.n % div === 0 };
      }
    }
    return { pos: new THREE.Vector3(tgt.x, tgt.y, tgt.z + d), tgt, menu: menuTV, finesse: pr, roulis: tourne ? Math.PI / 2 : 0, haut: haut * h / (t * d) };
  }
  /** Règle l'image du menu sur la taille réelle de l'écran de la télé, et recale la caméra (ou le vol en cours). */
  function cadrerTV() {
    const v = tvView();
    if (telePage) telePage.replacer(v);
    else if (v.menu) menu.setTaille(v.menu.w, v.menu.h, v.menu.grosPoints); else menu.setTaille();
    teleHaut = v.haut;
    if (mode === 'tv') {
      camera.position.copy(v.pos);
      if (v.roulis !== roulis) { incliner(v.roulis); camera.lookAt(v.tgt); }   // le téléphone vient de tourner
    } else if (tween && tween.versTV) { tween.p1.copy(v.pos); tween.r1 = v.roulis; }
    if (!v.roulis) invitation.classList.remove('on');
    return v;
  }
  function fly(pos, tgt, done, versRoulis = 0) {
    tween = { proche: menu.proche, brut: menu.uniforms.uBrut.value, p0: camera.position.clone(), t0: controls.target.clone(), r0: roulis, p1: pos, t1: tgt, r1: versRoulis, start: performance.now(), dur: 1500, done };
  }
  function enterTV() {
    if (mode !== 'room') return;
    mode = 'flying'; controls.enabled = false;
    menu.setHover(false);
    sound.play('enter');
    musique.setAttenuation(true); body.classList.add('tv-mode'); lecteur.rafraichir();
    menu.dirty = true;      // l'heure affichée est à jour
    const v = cadrerTV();   // le menu prend sa taille définitive dès le départ du vol
    fly(v.pos, v.tgt, () => {
      mode = 'tv'; rendu.arriverTele();   // texte plus net sur l'écran
      if (telePage) telePage.montrer(tvView());
      back.classList.add('on');
      hintText.textContent = isMobile ? 'Touche une vignette ou un élément' : 'Flèches pour naviguer · Entrée pour ouvrir · Échap pour revenir';
      menu.select(menu.sel);
    }, v.roulis);
    tween.versTV = true;
    if (v.roulis) {   // télé tournée : on invite à tourner le téléphone
      invitation.classList.add('on');
      setTimeout(() => invitation.classList.remove('on'), 3600);
    }
    suivreNiveau();
  }
  function leaveTV() {
    if (mode !== 'tv' && !(tween && tween.versTV)) return;   // on peut aussi faire demi-tour pendant le vol
    mode = 'flying';
    rendu.quitterTele();   // retour à la finesse du salon
    menu.hoverAt(null);
    if (telePage) telePage.cacher();
    musique.setAttenuation(false); body.classList.remove('tv-mode'); lecteur.rafraichir();
    invitation.classList.remove('on');
    revenir(() => {
      rendu.retourSalon();
      menu.setTaille();   // vu du canapé, le menu reprend sa taille de base
    });
  }
  /** Vol de retour vers le canapé. `arrive` : ce qu'il reste à remettre en place une fois arrivé. */
  function revenir(arrive) {
    mode = 'flying'; back.classList.remove('on');
    sound.play('leave');
    suivreNiveau();
    fly(roomPos(), ROOM_TGT.clone(), () => {
      mode = 'room'; controls.enabled = true;
      arrive();
      look.x = look.y = look.tx = look.ty = 0;
      hintText.textContent = roomHint;
      lastInput = performance.now();
      announce('Retour au salon.');
    });
  }
  back.addEventListener('click', () => { if (body.classList.contains('tableau')) quitterTableau(); else leaveTV(); });

  // ---------- le tableau, vu de près ----------
  let vueDePres = null;   // caméra devant le tableau : { pos, tgt }
  /** Vue bien de face : la toile, son cadre et sa liseuse, le plus grand possible sans passer sous le bouton « Retour au salon ». */
  function cadrerTableau() {
    const { centre, largeur, hauteur, epaisseur, liseuse } = room.tableau;
    const petit = Math.min(innerWidth, innerHeight) < 560, aCote = innerWidth > innerHeight * 1.25;   // aCote : le bouton tient à gauche du tableau
    const M = petit ? { haut: 14, bas: aCote ? 16 : 72, cote: 24 } : { haut: 28, bas: aCote ? 44 : 88, cote: 60 };   // marges, en points de la fenêtre
    const champ = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);   // hauteur vue à un mètre
    const d = Math.max((hauteur + liseuse) * innerHeight / ((innerHeight - M.haut - M.bas) * champ), largeur * innerHeight / ((innerWidth - 2 * M.cote) * champ));
    const y = centre.y + liseuse / 2 - (M.bas - M.haut) / 2 * champ * d / innerHeight;
    vueDePres = { pos: new THREE.Vector3(centre.x, y, centre.z + epaisseur + d), tgt: new THREE.Vector3(centre.x, y, centre.z + epaisseur) };
    if (mode === 'tableau') { camera.position.copy(vueDePres.pos); controls.target.copy(vueDePres.tgt); camera.lookAt(vueDePres.tgt); }
    else if (tween && tween.versTableau) { tween.p1.copy(vueDePres.pos); tween.t1.copy(vueDePres.tgt); }
    return vueDePres;
  }
  function voirTableau() {
    if (mode !== 'room') return;
    mode = 'flying'; controls.enabled = false;
    menu.setHover(false);
    sound.play('enter');
    body.classList.add('tableau');   // il n'y a plus que lui : les boutons s'effacent
    const v = cadrerTableau();
    fly(v.pos.clone(), v.tgt.clone(), () => {
      mode = 'tableau'; rendu.arriverTableau();
      look.x = look.y = look.tx = look.ty = 0;
      back.classList.add('on');
      canvas.style.cursor = 'zoom-out';
      announce('Le tableau, vu de près. Échap pour revenir au salon.');
    });
    tween.versTableau = true;
    suivreNiveau();
  }
  function quitterTableau() {
    if (mode !== 'tableau' && !(tween && tween.versTableau)) return;
    mode = 'flying';
    rendu.quitterTableau();
    body.classList.remove('tableau');
    survol = null; canvas.style.cursor = 'default';
    revenir(() => {});
  }

  // ---------- bouton ou geste « retour » du téléphone : remonte d'un écran au lieu de quitter le site ----------
  // Chaque écran ouvert a sa page dans l'historique du navigateur : 0 le salon, 1 l'accueil de la télé (ou le tableau), 2 une section, 3 une fiche…
  const niveau = () => (body.classList.contains('tableau') ? 1 : body.classList.contains('tv-mode') ? 1 + menu.profondeur : 0);
  let page = (history.state && history.state.niveau) || 0;   // page où se trouve le navigateur
  let enRoute = 0, remontee = false;                          // un déplacement est demandé au navigateur (heure) ; le visiteur remonte
  /** Met l'historique d'accord avec les écrans ouverts, un déplacement à la fois. */
  function suivreNiveau() {
    if (!isMobile || remontee || (enRoute && performance.now() - enRoute < 800)) return;
    const n = niveau();
    while (page < n) history.pushState({ niveau: ++page }, '');
    if (page > n) { enRoute = performance.now(); history.go(n - page); }
  }
  addEventListener('popstate', e => {
    if (!isMobile) return;
    const parNous = enRoute > 0;
    enRoute = 0; page = (e.state && e.state.niveau) || 0;
    if (!parNous && page < niveau()) {   // « retour » demandé par le visiteur
      remontee = true;
      if (page > 0) menu.remonter(page - 1); else if (body.classList.contains('tableau')) quitterTableau(); else leaveTV();
      remontee = false;
    }
    suivreNiveau();
  });

  // ---------- souris / tactile ----------
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let lastInput = performance.now();
  function pick(e) {
    ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    return ray.intersectObject(room.screen)[0];
  }
  function pickZones(e, zones) {
    ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    return ray.intersectObjects(zones, false)[0];
  }
  /** Objets du salon qui réagissent (en plus de la télé), et ce que dit la bulle d'aide quand la souris passe dessus. */
  const OBJETS = {
    enceinte: () => 'Clique sur une enceinte pour ' + (!lecteur.ouvert() ? 'lancer la musique' : musique.joue ? 'arrêter la musique' : 'fermer le lecteur'),
    thermostat: () => "Clique sur le thermostat pour changer la météo et l'heure",
    tableau: () => 'Clique sur le tableau pour le voir de près',
  };
  const objetSous = e => Object.keys(OBJETS).find(nom => pickZones(e, room[nom].zones)) || null;
  let survol = null;   // objet sous la souris
  const aider = () => { hintText.textContent = survol ? OBJETS[survol]() : roomHint; };
  musique.onChange(() => { if (survol === 'enceinte') aider(); });   // texte d'aide à jour si la souris est sur l'enceinte
  let downAt = null, dragging = false;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };   // parallaxe : la caméra suit légèrement la souris
  const aBouge = e => !downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > (e.pointerType === 'mouse' ? 6 : TACTILE.appui);
  canvas.addEventListener('pointerdown', e => {
    downAt = [e.clientX, e.clientY]; dragging = true; lastInput = performance.now();
    if (mode === 'tv' && e.pointerType !== 'mouse') poserDoigt(e);
  });
  addEventListener('pointerup', () => { dragging = false; });

  // Doigt posé sur la télé en plein écran : le contenu le suit, puis continue un peu sur sa lancée.
  let doigt = null;   // { id, pos, t, vitesse, glisse }
  /** Position du doigt dans la hauteur de la télé, en pixels du menu (vers le haut de la télé = plus grand). */
  const hauteurDoigt = e => (roulis ? e.clientX : -e.clientY) * menu.F.H / teleHaut;
  function poserDoigt(e) {
    const hit = pick(e);
    menu.poserDoigt(hit ? hit.uv : null);
    doigt = { id: e.pointerId, pos: hauteurDoigt(e), t: e.timeStamp, vitesse: 0, glisse: false };
    invitation.classList.remove('on');
  }
  function glisserDoigt(e) {
    const pos = hauteurDoigt(e), dt = Math.max(4, e.timeStamp - doigt.t) / 1000;
    if (!doigt.glisse) {
      if (!aBouge(e)) return;
      doigt.glisse = true; menu.lacherAppui();   // ce n'est plus un appui : on fait défiler
    } else {
      menu.defilerDe(pos - doigt.pos);
      doigt.vitesse += ((pos - doigt.pos) / dt - doigt.vitesse) * 0.35;
    }
    doigt.pos = pos; doigt.t = e.timeStamp;
  }
  function leverDoigt(e) {
    if (!doigt || e.pointerId !== doigt.id) return;
    if (doigt.glisse && e.type === 'pointerup' && e.timeStamp - doigt.t < 90) menu.elan = THREE.MathUtils.clamp(doigt.vitesse, -TACTILE.elanMax, TACTILE.elanMax);
    menu.lacherAppui();
    doigt = null;
  }
  canvas.addEventListener('pointercancel', leverDoigt);
  // Télé tournée : glisser depuis le bord ferait « page précédente » sur iPhone.
  canvas.addEventListener('touchstart', e => { if (mode === 'tv' && roulis) e.preventDefault(); }, { passive: false });

  canvas.addEventListener('pointerup', e => {
    leverDoigt(e);
    if (aBouge(e)) return;
    downAt = null;
    if (mode === 'intro') return endIntro();
    if (mode === 'tableau') return quitterTableau();
    const objet = mode === 'room' ? objetSous(e) : null;
    if (objet === 'enceinte') { lecteur.basculer(); aider(); return; }
    if (objet === 'thermostat') { thermostat.basculer(); sound.play('focus'); return; }
    if (objet === 'tableau') return voirTableau();
    const hit = pick(e);
    if (!hit) return;
    if (mode === 'room') enterTV();
    else if (mode === 'tv') menu.clickAt(hit.uv);
  });
  canvas.addEventListener('pointermove', e => {
    lastInput = performance.now();
    if (doigt && e.pointerId === doigt.id) { glisserDoigt(e); return; }
    if (e.pointerType === 'touch') return;
    if (!dragging) { look.tx = e.clientX / innerWidth - 0.5; look.ty = e.clientY / innerHeight - 0.5; }
    const hit = mode === 'room' || mode === 'tv' ? pick(e) : null;
    let pointer = false;
    if (mode === 'tv') pointer = menu.hoverAt(hit ? hit.uv : null);
    else if (mode === 'room') { pointer = !!hit; menu.setHover(pointer); }
    const objet = mode === 'room' && !hit ? objetSous(e) : null;
    if (objet !== survol) { survol = objet; if (mode === 'room') aider(); }
    canvas.style.cursor = objet === 'tableau' ? 'zoom-in' : pointer || objet ? 'pointer' : { room: 'grab', tableau: 'zoom-out' }[mode] || 'default';
  });
  canvas.addEventListener('pointerleave', () => menu.setHover(false));
  canvas.addEventListener('wheel', e => { lastInput = performance.now(); if (mode === 'tv') { menu.wheel(e.deltaY); e.preventDefault(); } }, { passive: false });

  // ---------- clavier ----------
  // Un bouton cliqué à la souris rend le clavier au salon : Entrée ouvre la télé, comme le dit la bulle d'aide, au lieu de
  // rappuyer sur ce bouton. Au clavier (Tab, puis Entrée), il garde la main.
  addEventListener('click', e => { const bouton = e.detail > 0 && e.target.closest('button'); if (bouton) bouton.blur(); });
  addEventListener('keydown', e => {
    lastInput = performance.now();
    const tag = e.target && e.target.type !== 'range' && e.target.tagName;   // une ligne à glisser n'a pas besoin d'Entrée
    if (['A', 'BUTTON', 'SELECT', 'INPUT', 'TEXTAREA'].includes(tag) && (e.key === 'Enter' || e.key === ' ')) return;
    if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey) { toggleSound(); return; }
    if (mode === 'intro') {
      if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); endIntro(); }
    } else if (mode === 'room') {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enterTV(); }
      else if (e.key === 'Escape') { thermostat.cacher(); lecteur.fermer(); aider(); }
    } else if (mode === 'tableau' || (tween && tween.versTableau)) {
      if (['Escape', 'Backspace', 'Enter', ' '].includes(e.key)) { e.preventDefault(); quitterTableau(); }
    } else if (mode === 'tv') {
      const r = menu.handleKey(e.key);
      if (r) e.preventDefault();
      if (r === 'exit') leaveTV();
    }
  });

  let etaitEnHauteur = enHauteur();
  addEventListener('resize', () => {
    fitFov();
    rendu.redimensionner();   // la finesse de l'écran change aussi avec le zoom du navigateur ou d'un écran à l'autre
    menu.setFormat(menuEnGros()); body.classList.toggle('tel', menuEnGros());
    if (mode === 'tv' || (tween && tween.versTV)) cadrerTV();
    if (mode === 'tableau' || (tween && tween.versTableau)) cadrerTableau();
    if (isMobile && enHauteur() !== etaitEnHauteur) {   // le téléphone vient de tourner : le salon se recadre
      etaitEnHauteur = enHauteur();
      if (mode === 'room') { camera.position.copy(roomPos()); controls.update(); }
      else if (tween && !tween.versTV && !tween.versTableau) tween.p1.copy(roomPos());
    }
  });

  // ---------- boucle ----------
  const clock = new THREE.Clock();
  const UP = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
  let derive = 0;   // temps écoulé depuis que la caméra bouge toute seule
  let appel = 0, image = 0, rapides = 0;   // téléphone : heure du dernier appel, de la dernière image, et indice d'un écran rapide
  /** Écran de téléphone à 120 images par seconde : on en dessine une sur deux, pour qu'il ne chauffe pas. */
  function uneDeTrop(t) {
    rapides = Math.min(40, Math.max(0, rapides + (t - appel < 10.5 ? 1 : -1))); appel = t;
    if (rapides > 20 && t - image < 12) return true;
    image = t;
    return false;
  }
  function loop(heure) {
    requestAnimationFrame(loop);
    if (surTelephone ? uneDeTrop(heure) : rendu.tropTot(heure)) return;
    const raw = clock.getDelta(), dt = Math.min(raw, 0.1), t = clock.elapsedTime;
    avatar.update(dt, t);
    menu.update(dt);
    eclairage.update(dt, t);
    thermostat.update(dt);
    room.enceinte.pulser(musique.niveau(), musique.joue);
    room.update(dt, t);
    if (intro) updateIntro(dt);
    else if (tween) {
      const k = ease(Math.min((performance.now() - tween.start) / tween.dur, 1));
      camera.position.lerpVectors(tween.p0, tween.p1, k); controls.target.lerpVectors(tween.t0, tween.t1, k);
      if (tween.r0 !== tween.r1) incliner(THREE.MathUtils.lerp(tween.r0, tween.r1, k));   // téléphone tenu droit : la télé tourne en arrivant
      menu.approcher(THREE.MathUtils.lerp(tween.proche, tween.versTV ? 1 : 0, k));
      if (telePage) menu.uniforms.uBrut.value = THREE.MathUtils.lerp(tween.brut, tween.versTV ? 1 : 0, k);   // l'interface prend peu à peu l'aspect qu'elle a dans la page
      camera.lookAt(controls.target);
      if (k >= 1) { const d = tween.done; tween = null; d && d(); }
    } else if (mode === 'room') {
      // caméra qui dérive doucement quand personne ne touche à rien
      if (!reducedMotion && performance.now() - lastInput > 7000) {
        derive += dt;
        // écran en hauteur : un léger balancement (4° de part et d'autre), sinon l'avatar sort de l'image
        const vitesse = enHauteur() ? -Math.cos(derive * 0.25) * 0.0175 * Math.min(1, derive / 2) : Math.sin(t * 0.1) * 0.03;
        tmp.copy(camera.position).sub(controls.target).applyAxisAngle(UP, vitesse * dt);
        camera.position.copy(controls.target).add(tmp);
      } else derive = 0;
      if (!reducedMotion && !dragging) {
        const kl = 1 - Math.exp(-dt * 2.5);
        look.x += (look.tx - look.x) * kl; look.y += (look.ty - look.y) * kl;
        controls.target.set(ROOM_TGT.x + look.x * 0.5, ROOM_TGT.y - look.y * 0.22, ROOM_TGT.z);
      }
      // vue plongeante limitée selon le recul, pour que la caméra ne passe jamais au-dessus du plafond
      const recul = camera.position.distanceTo(controls.target);
      controls.minPolarAngle = Math.max(1.2, Math.acos(Math.min(1, (CAMERA_Y_MAX - controls.target.y) / recul)));
      controls.update();
      if (camera.position.y > CAMERA_Y_MAX) { camera.position.y = CAMERA_Y_MAX; camera.lookAt(controls.target); }
    } else if (mode === 'tableau' && !reducedMotion) {   // la caméra suit un peu la souris : on voit le relief de la peinture et l'épaisseur du cadre
      const kl = 1 - Math.exp(-dt * 2.5);
      look.x += (look.tx - look.x) * kl; look.y += (look.ty - look.y) * kl;
      camera.position.set(vueDePres.pos.x + look.x * PENCHER.x, vueDePres.pos.y - look.y * PENCHER.y, vueDePres.pos.z);
      camera.lookAt(vueDePres.tgt);
    }
    const onTV = mode === 'tv' || !!(tween && tween.versTV);
    if (telePage) telePage.update(dt);
    rendu.dessiner(dt, raw, onTV, telePage && telePage.devant);
  }

  hideLoader();
  window.__portfolio = {
    scene, camera, avatar, menu, renderer, room, sound, eclairage, musique, rendu, telePage,
    /** Change l'heure du salon (ex. 19.5 ou "7h30"). */
    heure: h => eclairage.heure(h),
    /** Change la météo : 'soleil', 'nuageux', 'pluie', 'neige' ou 'auto'. */
    meteo: t => eclairage.meteo(t),
    climat: eclairage.climat, thermostat,
    get mode() { return mode; }, get quality() { return rendu.qualite; }, applyQuality: rendu.regler, enterTV, leaveTV, voirTableau, quitterTableau, endIntro,
    /** Débogage : place la caméra librement (console du navigateur). */
    vue(pos, tgt) { mode = 'debug'; intro = null; camera.position.set(...pos); controls.target.set(...tgt); camera.lookAt(controls.target); },
  };
  startIntro();
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------
//  Actions des boutons du menu
// ---------------------------------------------------------------------
function runAction(a, profil) {
  if (a.type === 'url') return openUrl(a.url);
  const b = a.bouton;
  if (b.action === 'cv') openUrl(profil.cv);
  else if (b.action === 'email') { if (profil.email) openUrl('mailto:' + profil.email); }
  else if (b.action === 'lien') openUrl(b.cible || b.lien);
}
function openUrl(url) {
  if (!url) return;
  if (/^(mailto|tel):/i.test(url)) { location.href = url; return; }
  if (!isMobile) { window.open(url, '_blank', 'noopener'); return; }
  // téléphone : certaines applis (LinkedIn, Instagram…) refusent les nouveaux onglets ; la page s'ouvre alors à la place du salon
  const onglet = window.open(url, '_blank');
  if (onglet) onglet.opener = null; else location.href = url;
}
