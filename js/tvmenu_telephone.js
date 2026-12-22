// =====================================================================
//  tvmenu_telephone.js — Le menu de la télé, redessiné pour le téléphone.
//
//  Mêmes écrans, même contenu et mêmes couleurs que sur ordinateur (tvmenu.js),
//  mais tout est plus gros : le dessin est pensé en 1120 × 630 au lieu de
//  1920 × 1080. Les textes longs ne sont pas coupés : l'écran défile au doigt.
//  main.js choisit ce format sur un écran tactile, quand la télé en plein écran
//  reste petite (voir TACTILE). Jamais sur ordinateur.
//
//  Chaque fonction de « parties » remplace celle du même nom dans TVMenu :
//  `this` est donc le menu. Ce qui n'est pas ici (étiquettes, animations…)
//  est commun aux deux formats.
// =====================================================================
import { pageParagraphs, elementLink } from './content.js';
import { maintenant } from './eclairage.js';
import { font, rr, drawIcon, wrap, clampLines, ellipsize, fitFont, fitWrap, decouper, iconeDuLien, libelleDuLien, initials } from './dessin.js';

const W = 1120, H = 630, MARGE = 40;
const ZONE = { x: MARGE, y: 128, w: W - 2 * MARGE, h: 486 };   // zone de contenu, sous la barre de titre

export const TELEPHONE = {
  nom: 'telephone', W, H, ZONE,
  barre: W - 22,          // barre de défilement
  largeurTitre: 960,      // place du titre pendant le lancement d'une section
  etiquettes: { colonnes: 2, tailles: [1] },
  parties: { drawHeader() {}, drawFooter() {}, drawHome, drawSectionHeader, page_profil, page_cartes, page_frise, page_contact, drawDetail },
};

// ---------------------------------------------------------------------
//  Petits morceaux communs
// ---------------------------------------------------------------------
/** Flèche ronde « retour », en haut à gauche. La zone qui réagit au doigt est plus grande que le dessin. */
function fleche(menu, genre, largeur = 108) {
  const g = menu.g, cx = 68, cy = 62, vif = menu.isHover(genre, 0) || menu.appui === genre + ':0';
  g.fillStyle = vif ? 'rgba(255,255,255,.3)' : 'rgba(10,20,50,.55)';
  g.beginPath(); g.arc(cx, cy, 28, 0, 7); g.fill();
  g.strokeStyle = `rgba(255,255,255,${vif ? .8 : .35})`; g.lineWidth = 2; g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(cx + 6, cy - 12); g.lineTo(cx - 6, cy); g.lineTo(cx + 6, cy + 12); g.stroke();
  menu.regions.push({ kind: genre, index: 0, x: cx - 56, y: 0, w: largeur, h: 118 });
}

/** Carré arrondi rempli du dégradé d'une section, avec son icône. */
function pastille(menu, x, y, t, s) {
  const g = menu.g, pg = g.createLinearGradient(x, y, x + t, y + t);
  pg.addColorStop(0, s.couleurs[0]); pg.addColorStop(1, s.couleurs[1]);
  g.fillStyle = pg; rr(g, x, y, t, t, t * 0.24); g.fill();
  drawIcon(g, s.icone, x + t / 2, y + t / 2, t / 43, 1.7, '#fff');
}

/** Bouton blanc, en haut à droite. Retourne son cadre. */
function boutonDroit(menu, texte, genre, choisi) {
  const g = menu.g, vif = menu.isHover(genre, 0) || menu.appui === genre + ':0';
  g.font = font(700, 23);
  const w = g.measureText(texte).width + 52, x = W - MARGE - w, y = 34, h = 56;
  g.fillStyle = vif ? '#d5def6' : '#e8edfb'; rr(g, x, y, w, h, 28); g.fill();
  if (choisi) { g.strokeStyle = '#fff'; g.lineWidth = 3; rr(g, x - 6, y - 6, w + 12, h + 12, 34); g.stroke(); }
  g.fillStyle = '#07122b'; g.textAlign = 'center'; g.fillText(texte, x + w / 2, y + h / 2 + 1); g.textAlign = 'left';
  menu.regions.push({ kind: genre, index: 0, x: x - 12, y: 0, w: w + 12 + MARGE, h: 114 });
  return { x, y, w, h, r: 28, icone: 1.1 };
}

/** Voile sombre derrière le contenu : les textes restent lisibles sur les fonds clairs. */
function voile(menu, force) { menu.g.fillStyle = `rgba(5,10,26,${force})`; menu.g.fillRect(0, -40, W, H + 80); }

// ---------------------------------------------------------------------
//  Accueil : qui je suis, ce que je cherche, et les vignettes
// ---------------------------------------------------------------------
function drawHome() {
  const g = this.g, P = this.profil, N = this.sections.length, large = W - 2 * MARGE;
  fleche(this, 'salon', 200);
  g.fillStyle = '#fff'; g.font = font(600, 26); g.fillText('Salon', 110, 63);
  g.fillStyle = '#d7e3ff'; g.font = font(500, 26); g.textAlign = 'right';
  g.fillText(maintenant().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), W - MARGE, 63);
  g.textAlign = 'left';

  g.fillStyle = '#fff'; g.font = font(800, fitFont(g, P.nom, 800, 80, large, 48));
  g.fillText(ellipsize(g, P.nom, large), MARGE - 3, 170);
  g.fillStyle = '#d7e3ff'; g.font = font(400, fitFont(g, P.titre, 400, 31, large, 24));
  g.fillText(ellipsize(g, P.titre, large), MARGE, 235);
  if (P.recherche) {
    g.font = font(600, fitFont(g, P.recherche, 600, 25, large - 56, 20));
    const t = ellipsize(g, P.recherche, large - 56), bw = g.measureText(t).width + 56;
    g.fillStyle = 'rgba(42,212,154,.16)'; rr(g, MARGE, 270, bw, 56, 28); g.fill();
    g.strokeStyle = 'rgba(42,212,154,.5)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#b8f5df'; g.fillText(t, MARGE + 28, 299);
  }

  const ecart = 20, t = Math.min(170, (large - ecart * (N - 1)) / N), y = 552 - t;
  this.cadresVignettes = [];
  this.sections.forEach((s, i) => {
    const x = MARGE + i * (t + ecart);
    const appui = this.appui === 'tile:' + i || this.isHover('tile', i);
    const plein = this.tactile ? 1 : this.w[i];   // au doigt, toutes les vignettes sont en couleur ; au clavier, seulement celle qu'on a choisie
    this.cadresVignettes[i] = { x, y, w: t, h: t, r: 26, icone: t / 57 };
    this.a(1 - plein);
    g.fillStyle = 'rgba(8,16,40,.5)'; rr(g, x, y, t, t, 26); g.fill();
    g.strokeStyle = `rgba(255,255,255,${appui ? .6 : .2})`; g.lineWidth = 2; g.stroke();
    if (plein > 0.01) {
      this.a(plein);
      g.save(); this.ombre('rgba(0,0,0,.4)', 26, 8);
      const tg = g.createLinearGradient(x, y, x + t, y + t);
      tg.addColorStop(0, s.couleurs[0]); tg.addColorStop(1, s.couleurs[1]);
      g.fillStyle = tg; rr(g, x, y, t, t, 26); g.fill(); g.restore();
      const reflet = g.createLinearGradient(x, y, x, y + t * 0.6);
      reflet.addColorStop(0, 'rgba(255,255,255,.2)'); reflet.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = reflet; rr(g, x, y, t, t, 26); g.fill();
      if (!this.tactile || appui) { g.strokeStyle = '#fff'; g.lineWidth = 5; rr(g, x - 7, y - 7, t + 14, t + 14, 32); g.stroke(); }
    }
    this.a(1);
    drawIcon(g, s.icone, x + t / 2, y + t / 2, t / 57, 1.6, '#fff');
    g.fillStyle = '#fff'; g.font = font(600, 24); g.textAlign = 'center';
    g.fillText(ellipsize(g, s.label, t + ecart - 6), x + t / 2, 584);
    g.textAlign = 'left';
    this.regions.push({ kind: 'tile', index: i, x: x - ecart / 2, y: y - 10, w: t + ecart, h: H - y + 10 });
  });
}

// ---------------------------------------------------------------------
//  Barre de titre d'une section (ou d'un projet)
// ---------------------------------------------------------------------
function drawSectionHeader(s) {
  const g = this.g;
  voile(this, .4);
  fleche(this, 'accueil');
  pastille(this, 116, 32, 60, s);
  let droite = W - MARGE;
  this.cadreBouton = null;
  if (s.bouton) {
    this.cadreBouton = boutonDroit(this, s.bouton.texte, 'bouton', this.focus === 'bouton' && !this.tactile);
    droite = this.cadreBouton.x - 26;
  }
  const x = 196, place = droite - x;
  g.fillStyle = '#fff'; g.font = font(800, fitFont(g, s.titre, 800, 40, place, 28));
  g.fillText(ellipsize(g, s.titre, place), x, s.sousTitre ? 48 : 63);
  if (s.sousTitre) { g.fillStyle = '#d7e3ff'; g.font = font(400, 23); g.fillText(ellipsize(g, s.sousTitre, place), x, 86); }
}

// ---------- "profil" ----------
function page_profil(s) {
  const g = this.g, P = this.profil, n = s.elements.length, accent = this.teinte(s);
  this.cols = 1;
  const x0 = ZONE.x, y0 = ZONE.y, cw = 316, ch = ZONE.h, cx = x0 + cw / 2;
  g.fillStyle = 'rgba(10,20,50,.4)'; rr(g, x0, y0, cw, ch, 24); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.5; g.stroke();
  // photo ou initiales
  const R = 72, py = y0 + 106;
  g.save(); g.beginPath(); g.arc(cx, py, R, 0, 7); g.closePath();
  if (this.portrait && this.portrait.ok) {
    g.clip();
    const im = this.portrait.el, k = Math.max(2 * R / im.width, 2 * R / im.height);
    g.drawImage(im, cx - im.width * k / 2, py - im.height * k / 2, im.width * k, im.height * k);
  } else {
    const pg = g.createLinearGradient(cx - R, py - R, cx + R, py + R);
    pg.addColorStop(0, s.couleurs[0]); pg.addColorStop(1, s.couleurs[1]);
    g.fillStyle = pg; g.fill();
    g.fillStyle = '#fff'; g.font = font(800, 54); g.textAlign = 'center'; g.fillText(initials(P.nom), cx, py + 3);
  }
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, py, R + 8, 0, 7); g.stroke();
  g.textAlign = 'center';
  // ce que je recherche (pastille verte), puis le lieu
  let y = y0 + 208;
  if (P.recherche) {
    g.font = font(600, 22);
    const lignes = clampLines(wrap(g, P.recherche, cw - 70), 5);
    const bw = Math.min(cw - 28, Math.max(...lignes.map(l => g.measureText(l).width)) + 40), bh = lignes.length * 29 + 26;
    g.fillStyle = 'rgba(42,212,154,.16)'; rr(g, cx - bw / 2, y, bw, bh, 22); g.fill();
    g.strokeStyle = 'rgba(42,212,154,.5)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#b8f5df';
    lignes.forEach((l, k) => g.fillText(l, cx, y + 28 + k * 29));
    y += bh;
  }
  const lieu = [P.localisation, P.permis].filter(Boolean).join(' · ');
  if (lieu) {
    g.fillStyle = 'rgba(215,227,255,.9)'; g.font = font(400, 21);
    const lignes = clampLines(wrap(g, lieu, cw - 44), 3), haut = lignes.length * 28;
    const c = y + (y0 + ch - y - haut) / 2 + 14;
    lignes.forEach((l, k) => g.fillText(l, cx, c + k * 28));
  }
  g.textAlign = 'left';

  // points clés
  const x = x0 + cw + 28, w = ZONE.x + ZONE.w - x;
  const M = s.elements.map(el => {
    g.font = font(700, 29); const t = wrap(g, el.texte, w - 66);
    g.font = font(400, 25); const d = wrap(g, el.detail || '', w - 66);
    return { t, d, h: t.length * 38 + (d.length ? 6 + d.length * 34 : 0) };
  });
  const blanc = n ? Math.max(26, (ZONE.h - M.reduce((a, m) => a + m.h, 0)) / n) : 0;   // les lignes se partagent la hauteur
  y = ZONE.y;
  M.forEach((m, i) => {
    const el = s.elements[i], hh = m.h + blanc, focus = this.aLeFocus(i), action = this.actionDe(el, i);
    this.fondLigne(x, y + 4, w, hh - 8, focus);
    if (i > 0 && !focus && !this.aLeFocus(i - 1)) { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x + 14, y - 1, w - 28, 2); }
    let ty = y + (hh - m.h) / 2;
    g.fillStyle = accent; g.beginPath(); g.arc(x + 20, ty + 19, 6, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = font(700, 29);
    for (const l of m.t) { g.fillText(l, x + 42, ty + 20); ty += 38; }
    if (m.d.length) { ty += 6; g.fillStyle = '#dbe5ff'; g.font = font(400, 25); for (const l of m.d) { g.fillText(l, x + 42, ty + 17); ty += 34; } }
    if (action) { g.fillStyle = 'rgba(255,255,255,.8)'; g.font = font(600, 32); g.textAlign = 'right'; g.fillText(action === 'lien' ? '↗' : '›', x + w - 8, y + hh / 2); g.textAlign = 'left'; }
    this.zoneItem(i, x, y, w, hh);
    y += hh;
  });
  return Math.max(ch, y - ZONE.y);
}

// ---------- "cartes" : deux par ligne, aussi hautes que leur texte ----------
function page_cartes(s) {
  const g = this.g, n = s.elements.length, accent = this.teinte(s);
  const cols = n <= 1 ? 1 : 2, ecart = 20, w = (ZONE.w - ecart * (cols - 1)) / cols;
  this.cols = cols;
  const M = s.elements.map((el, i) => (el.dossier ? mesurerDossier(this, el, w) : mesurerCarte(this, el, i, w)));
  const rangees = [];
  M.forEach((m, i) => { const r = Math.floor(i / cols); rangees[r] = Math.max(rangees[r] || 0, m.h); });
  let y = ZONE.y;
  s.elements.forEach((el, i) => {
    const r = Math.floor(i / cols), m = M[i], x = ZONE.x + (i % cols) * (w + ecart), h = rangees[r];
    if (i > 0 && i % cols === 0) y += rangees[r - 1] + ecart;
    this.fondCarte(x, y, w, h, this.aLeFocus(i));
    if (el.dossier) dessinerDossier(this, el, i, m, x, y, w, h);
    else {
      g.fillStyle = accent; rr(g, x + 26, y + 30, 6, 32, 3); g.fill();
      g.fillStyle = '#fff'; g.font = font(700, 30);
      m.t.forEach((l, k) => g.fillText(l, x + 46, y + 47 + k * 38));
      g.fillStyle = '#dbe5ff'; g.font = font(400, 25);
      m.d.forEach((l, k) => g.fillText(l, x + 28, y + 28 + m.t.length * 38 + 28 + k * 34));
      if (m.action) { g.fillStyle = accent; g.font = font(700, 23); g.fillText(m.action, x + 28, y + h - 36); }
    }
    this.zoneItem(i, x, y, w, h);
  });
  return rangees.reduce((a, h) => a + h, 0) + ecart * (rangees.length - 1);
}

function mesurerCarte(menu, el, i, w) {
  const g = menu.g, a = menu.actionDe(el, i);
  g.font = font(700, 30); const t = wrap(g, el.texte, w - 72);
  g.font = font(400, 25); const d = wrap(g, el.detail || pageParagraphs(el)[0] || '', w - 54);
  const action = a === 'lien' ? elementLink(el).texte + '  ↗' : a ? 'Ouvrir la fiche  ›' : '';
  return { t, d, action, h: 28 + t.length * 38 + (d.length ? 10 + d.length * 34 : 0) + (action ? 50 : 0) + 18 };
}

/** Carte d'un projet : sa pastille et son nom, puis tout son texte. */
function mesurerDossier(menu, el, w) {
  const g = menu.g, D = el.dossier, large = w >= 700, p = large ? 132 : 76, gx = large ? 28 + p + 28 : 28;
  g.font = font(700, large ? 38 : 30); const t = wrap(g, el.texte, w - (28 + p + 24) - 26), lt = large ? 46 : 38;
  g.font = font(500, 25); const st = D.sousTitre ? wrap(g, D.sousTitre, w - gx - 28) : [];
  g.font = font(400, 25); const d = wrap(g, el.detail || '', w - gx - 28);
  const entete = large ? t.length * lt : Math.max(p, t.length * lt) + 14;
  const corps = entete + (st.length ? st.length * 34 + 8 : 0) + d.length * 35;
  return { large, p, gx, t, lt, st, d, entete, h: Math.max(28 + corps, 28 + p) + 62 };
}
function dessinerDossier(menu, el, i, m, x, y, w, h) {
  const g = menu.g, D = el.dossier, px = x + 28, py = y + 28;
  pastille(menu, px, py, m.p, D);
  menu.pastilles[i] = { x: px, y: py, w: m.p, h: m.p, r: m.p * 0.24, icone: m.p / 43 };
  const c0 = m.large ? py + 20 : py + Math.max(m.p, m.t.length * m.lt) / 2 - (m.t.length - 1) * m.lt / 2;
  g.fillStyle = '#fff'; g.font = font(700, m.large ? 38 : 30);
  m.t.forEach((l, k) => g.fillText(l, px + m.p + (m.large ? 28 : 24), c0 + k * m.lt));
  let ty = py + m.entete;
  g.fillStyle = menu.teinte(D); g.font = font(500, 25);
  m.st.forEach((l, k) => g.fillText(l, x + m.gx, ty + 17 + k * 34));
  if (m.st.length) ty += m.st.length * 34 + 8;
  g.fillStyle = '#eef2ff'; g.font = font(400, 25);
  m.d.forEach((l, k) => g.fillText(l, x + m.gx, ty + 18 + k * 35));
  g.fillStyle = menu.teinte(D); g.font = font(700, 24); g.fillText('Ouvrir le projet  ›', x + m.gx, y + h - 34);
}

// ---------- "frise" : la date au-dessus de l'intitulé ----------
function page_frise(s) {
  const g = this.g, n = s.elements.length, accent = this.teinte(s);
  this.cols = 1;
  const xl = ZONE.x + 16, xt = ZONE.x + 58, wt = ZONE.x + ZONE.w - xt - 44;
  const M = s.elements.map((el, i) => {
    const m = decouper(el.texte);
    g.font = font(700, 30); m.t = wrap(g, m.titre, wt); m.tw = g.measureText(m.t[m.t.length - 1] || '').width;
    g.font = font(500, 28); const suite = m.suite ? '  ·  ' + m.suite : '';
    m.enLigne = suite && m.tw + g.measureText(suite).width <= wt ? suite : '';
    m.dessous = suite && !m.enLigne ? wrap(g, m.suite, wt) : [];
    g.font = font(400, 25); m.d = wrap(g, el.detail || '', wt);
    m.action = this.actionDe(el, i);
    m.h = 14 + (m.date ? 32 : 0) + m.t.length * 39 + m.dessous.length * 35 + (m.d.length ? 4 + m.d.length * 34 : 0) + 16;
    return m;
  });
  const total = M.reduce((a, m) => a + m.h, 0), ecart = n > 1 ? Math.max(6, Math.min(26, (ZONE.h - total) / (n - 1))) : 0;
  let y = ZONE.y;
  const ys = M.map(m => { const c = y + 14 + (m.date ? 16 : 20); y += m.h + ecart; return c; });
  if (n > 1) { g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3; g.beginPath(); g.moveTo(xl, ys[0]); g.lineTo(xl, ys[n - 1]); g.stroke(); }
  y = ZONE.y;
  M.forEach((m, i) => {
    this.fondLigne(xt - 20, y, ZONE.x + ZONE.w - xt + 20, m.h, this.aLeFocus(i));
    g.fillStyle = '#0b1a3c'; g.beginPath(); g.arc(xl, ys[i], 14, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = accent; g.beginPath(); g.arc(xl, ys[i], 7, 0, 7); g.fill();
    let ty = y + 14;
    if (m.date) { g.fillStyle = accent; g.font = font(700, 23); g.fillText(m.date, xt, ty + 17); ty += 32; }
    g.fillStyle = '#fff'; g.font = font(700, 30);
    m.t.forEach((l, k) => g.fillText(l, xt, ty + 20 + k * 39)); ty += m.t.length * 39;
    g.fillStyle = accent; g.font = font(500, 28);
    if (m.enLigne) g.fillText(m.enLigne, xt + m.tw, ty - 19);
    m.dessous.forEach((l, k) => g.fillText(l, xt, ty + 16 + k * 35)); ty += m.dessous.length * 35;
    g.fillStyle = '#dbe5ff'; g.font = font(400, 25);
    m.d.forEach((l, k) => g.fillText(l, xt, ty + 4 + 17 + k * 34));
    if (m.action) { g.fillStyle = 'rgba(255,255,255,.8)'; g.font = font(600, 32); g.textAlign = 'right'; g.fillText(m.action === 'lien' ? '↗' : '›', ZONE.x + ZONE.w - 10, y + m.h / 2); g.textAlign = 'left'; }
    this.zoneItem(i, ZONE.x, y, ZONE.w, m.h);
    y += m.h + ecart;
  });
  return total + ecart * (n - 1);
}

// ---------- "contact" : de grandes touches, deux par ligne ----------
function page_contact(s) {
  const g = this.g, n = s.elements.length, cols = Math.min(2, Math.max(1, n)), rangs = Math.ceil(n / cols), ecart = 24;
  const w = (ZONE.w - ecart * (cols - 1)) / cols, h = Math.max(200, Math.min(300, (ZONE.h - ecart * (rangs - 1)) / rangs)), R = 36;
  this.cols = cols;
  s.elements.forEach((el, i) => {
    const x = ZONE.x + (i % cols) * (w + ecart), y = ZONE.y + Math.floor(i / cols) * (h + ecart), cx = x + w / 2;
    const lien = elementLink(el), action = this.actionDe(el, i), note = el.detail || (action ? libelleDuLien(lien) : '');
    const f = fitWrap(g, el.texte, 700, 30, 22, w - 44, 2);
    let ty = y + (h - (2 * R + 20 + f.lines.length * 38 + (note ? 40 : 0))) / 2;
    this.fondCarte(x, y, w, h, this.aLeFocus(i));
    g.beginPath(); g.arc(cx, ty + R, R, 0, 7);
    if (action) {   // dégradé de la section si la touche ouvre quelque chose, verre sinon
      const pg = g.createLinearGradient(cx - R, ty, cx + R, ty + 2 * R);
      pg.addColorStop(0, s.couleurs[0]); pg.addColorStop(1, s.couleurs[1]);
      g.fillStyle = pg; g.fill();
    } else { g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; g.stroke(); }
    drawIcon(g, el.icone || iconeDuLien(lien), cx, ty + R, 1.55, 1.7, '#fff');
    ty += 2 * R + 20;
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = font(700, f.size);
    f.lines.forEach((l, k) => g.fillText(l.replace(/ ·$/, ''), cx, ty + 19 + k * 38));   // pas de point médian seul en bout de ligne
    ty += f.lines.length * 38;
    if (note) {
      g.fillStyle = action ? 'rgba(255,255,255,.88)' : 'rgba(215,227,255,.8)'; g.font = font(action ? 600 : 400, 24);
      g.fillText(ellipsize(g, note + (action === 'lien' ? '  ↗' : action ? '  ›' : ''), w - 44), cx, ty + 24);
    }
    g.textAlign = 'left';
    this.zoneItem(i, x, y, w, h);
  });
  return rangs * h + (rangs - 1) * ecart;
}

// ---------------------------------------------------------------------
//  Fiche : le texte sur toute la largeur, puis l'image en grand
// ---------------------------------------------------------------------
function drawDetail() {
  const g = this.g, d = this.detail, el = d.el, s = d.section, link = elementLink(el);
  g.save();
  this.a(this.fade);
  g.translate(0, (1 - this.fade) * 20);
  voile(this, .5);
  fleche(this, 'dback');
  d.buttons = [];
  let droite = W - MARGE;
  if (link) {
    d.buttons.push({ kind: 'dlink', label: link.texte + '  ↗', url: link.url });
    droite = boutonDroit(this, link.texte + '  ↗', 'dlink', !this.tactile && d.btn === 0).x - 26;
  }
  d.buttons.push({ kind: 'dback', label: '←  Retour' });
  const titre = (el.page && el.page.titre) || el.texte, place = droite - 118;
  g.fillStyle = this.teinte(s); g.font = font(600, 22); g.fillText(ellipsize(g, s.label, place), 118, 41);
  g.fillStyle = '#fff'; g.font = font(800, fitFont(g, titre, 800, 40, place, 28)); g.fillText(ellipsize(g, titre, place), 118, 80);

  // tout ce qui défile : textes, puis image
  const haut = 122, vue = H - haut, large = ZONE.w - 24, blocs = [];
  if (el.page && el.page.titre && el.texte !== el.page.titre) blocs.push({ f: font(700, 30), c: '#ffffff', t: el.texte, lh: 41 });
  if (el.detail) blocs.push({ f: font(500, 28), c: '#d7e3ff', t: el.detail, lh: 40 });
  pageParagraphs(el).forEach(p => blocs.push({ f: font(400, 28), c: '#f1f4ff', t: p, lh: 41 }));
  const image = el.page && el.page.image ? this.getImage(el.page.image) : null;
  let iw = 0, ih = 0;
  if (image && image.ok) {   // aussi large que possible, mais visible en entier une fois en bas
    const forme = image.el.height / image.el.width;
    iw = Math.round(Math.min(large, (vue - 44) / forme)); ih = Math.round(iw * forme);
  }
  let total = 14;
  for (const b of blocs) { g.font = b.f; b.lignes = wrap(g, b.t, large); b.y = total; total += b.lignes.length * b.lh + 20; }
  const yImage = total + 6, xImage = MARGE + (large - iw) / 2;
  if (ih) total = yImage + ih;
  total += 30;
  d.maxScroll = Math.max(0, total - vue);
  d.scroll = Math.min(Math.max(0, d.scroll), d.maxScroll);
  g.save(); g.beginPath(); g.rect(0, haut, W, vue); g.clip();
  const y0 = haut - d.scroll;
  for (const b of blocs) {
    g.font = b.f; g.fillStyle = b.c;
    b.lignes.forEach((l, k) => { const y = y0 + b.y + (k + 0.5) * b.lh; if (y > haut - 40 && y < H + 40) g.fillText(l, MARGE, y); });
  }
  if (ih) { g.save(); rr(g, xImage, y0 + yImage, iw, ih, 18); g.clip(); g.drawImage(image.el, xImage, y0 + yImage, iw, ih); g.restore(); }
  g.restore();
  if (d.maxScroll > 0) {   // barre de défilement
    const h = vue - 28, th = Math.max(50, h * vue / total);
    g.fillStyle = 'rgba(255,255,255,.15)'; rr(g, TELEPHONE.barre, haut + 8, 6, h, 3); g.fill();
    g.fillStyle = '#fff'; rr(g, TELEPHONE.barre, haut + 8 + (h - th) * d.scroll / d.maxScroll, 6, th, 3); g.fill();
  }
  if (!this.tactile && d.buttons[d.btn] && d.buttons[d.btn].kind === 'dback') { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(68, 62, 34, 0, 7); g.stroke(); }
  g.restore();
}
