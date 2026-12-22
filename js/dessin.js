// =====================================================================
//  dessin.js — Petits outils de dessin et de texte du menu de la télé.
//  Partagés par tvmenu.js (ordinateur) et tvmenu_telephone.js (téléphone).
// =====================================================================
import { iconPath } from './icons.js';

export const FONT = 'Inter, system-ui, -apple-system, Segoe UI, sans-serif';
export const font = (weight, size) => `${weight} ${size}px ${FONT}`;

export function creerToile(largeur, hauteur) { const c = document.createElement('canvas'); c.width = largeur; c.height = hauteur; return c; }
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }

/** L'image, ronde et à la taille voulue (diamètre en pixels). Elle est réduite par moitiés : d'un seul coup, le navigateur saute des points, et un visage paraît pixelisé. */
function arrondie(image, taille) {
  const pretes = image.arrondies || (image.arrondies = new Map());
  if (pretes.has(taille)) return pretes.get(taille);
  let cote = Math.min(image.width, image.height), toile = creerToile(cote, cote);
  toile.getContext('2d').drawImage(image, (cote - image.width) / 2, (cote - image.height) / 2);   // le carré du milieu
  do {
    cote = Math.max(taille, Math.ceil(cote / 2));
    const petite = creerToile(cote, cote), g = petite.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(toile, 0, 0, cote, cote);
    toile = petite;
  } while (cote > taille);
  const g = toile.getContext('2d');
  g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.arc(taille / 2, taille / 2, taille / 2, 0, 7); g.fill();   // bord lissé
  if (pretes.size > 7) pretes.clear();   // la fenêtre a souvent changé de taille
  pretes.set(taille, toile);
  return toile;
}
/** Dessine une photo ronde de rayon `r`, posée pile sur les pixels. `k` : pixels du menu pour une unité de dessin. */
export function photoRonde(g, image, cx, cy, r, k) {
  const taille = Math.max(1, Math.round(2 * r * k)), pile = v => Math.round((v - r) * k) / k;
  g.drawImage(arrondie(image, taille), pile(cx), pile(cy), taille / k, taille / k);
}

export function drawIcon(g, name, cx, cy, scale, lw, color) {
  g.save();
  g.translate(cx - 12 * scale, cy - 12 * scale); g.scale(scale, scale);
  g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  g.stroke(new Path2D(iconPath(name)));
  g.restore();
}

/** Les mots d'un texte. Restent ensemble : « Brauman & K », « 200 000 », et un signe (« · », « : », « ? »…) avec le mot qui le précède. */
function mots(text) {
  const M = [];
  for (const mot of String(text || '').split(/\s+/).filter(Boolean)) {
    const avant = M[M.length - 1] || '';
    if (avant && (/^[&·:;?!»€%]$/.test(mot) || /(^|\s)[&«]$/.test(avant) || (/\d$/.test(avant) && /^\d{3}(\D|$)/.test(mot)))) M[M.length - 1] = avant + ' ' + mot;
    else M.push(mot);
  }
  return M;
}

export function wrap(g, text, maxW) {
  const words = mots(text), lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (line && g.measureText(test).width > maxW) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Texte sur `lignes` lignes au plus, de longueurs proches (pas de mot tout seul sur la dernière). */
export function equilibrer(g, text, maxW, lignes) {
  let lo = 0, hi = maxW;
  for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (wrap(g, text, m).length <= lignes) hi = m; else lo = m; }
  return wrap(g, text, hi);
}

export function clampLines(lines, max) {
  if (lines.length <= max) return lines;
  const out = lines.slice(0, Math.max(1, max));
  out[out.length - 1] = out[out.length - 1].replace(/\s*\S*$/, '') + ' …';
  return out;
}

export function ellipsize(g, text, maxW) {
  text = String(text || '');
  if (g.measureText(text).width <= maxW) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (g.measureText(text.slice(0, mid) + '…').width <= maxW) lo = mid; else hi = mid - 1; }
  return text.slice(0, lo).trimEnd() + '…';
}

/** Plus grande taille de police (entre min et size) pour que le texte tienne sur une ligne. */
export function fitFont(g, text, weight, size, maxW, min = 48) {
  let s = size;
  g.font = font(weight, s);
  while (s > min && g.measureText(text).width > maxW) { s -= 2; g.font = font(weight, s); }
  return s;
}

/** Texte sur plusieurs lignes, dont la police est réduite jusqu'à ce qu'il tienne. */
export function fitWrap(g, text, weight, size, min, maxW, maxLines) {
  for (let s = size; ; s -= 2) {
    g.font = font(weight, s);
    const lines = wrap(g, text, maxW);
    if (s <= min || (lines.length <= maxLines && lines.every(l => g.measureText(l).width <= maxW))) {
      return { size: s, lines: clampLines(lines, maxLines).map(l => ellipsize(g, l, maxW)) };
    }
  }
}

/** « Poste · Entreprise · 2024 – 2026 » → intitulé, suite et date (la date est le dernier morceau s'il contient un chiffre). */
export function decouper(texte) {
  const parts = String(texte || '').split(/\s+·\s+/);
  const date = parts.length > 1 && /\d/.test(parts[parts.length - 1]) ? parts.pop() : '';
  return { titre: parts[0], suite: parts.slice(1).join(' · '), date };
}

export function iconeDuLien(lien) {
  const u = lien ? lien.url : '';
  if (/^mailto:/i.test(u)) return 'mail';
  if (/^tel:/i.test(u)) return 'phone';
  if (/\.pdf($|[?#])/i.test(u)) return 'file';
  return u ? 'link' : 'globe';
}

export function libelleDuLien(lien) {
  const u = lien ? lien.url : '';
  if (/^mailto:/i.test(u)) return 'Écrire un email';
  if (/^tel:/i.test(u)) return 'Appeler';
  if (/\.pdf($|[?#])/i.test(u)) return 'Ouvrir le PDF';
  if (/linkedin\.com/i.test(u)) return 'Voir le profil';
  if (/github\.com/i.test(u)) return 'Voir sur GitHub';
  return 'Ouvrir le lien';
}

const palette = document.createElement('canvas').getContext('2d');
/** La même couleur, assombrie si besoin pour qu'un texte blanc s'y lise bien (clarté : 0 = noir, 1 = blanc). */
export function foncer(couleur, clarte = 0.15) {
  palette.fillStyle = couleur;   // « orange » ou « #f80 » deviennent #rrggbb
  const hex = palette.fillStyle;
  if (hex[0] !== '#') return couleur;   // couleur transparente : laissée telle quelle
  const c = [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  const k = Math.min(1, clarte / (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] + 1e-6));
  return '#' + c.map(v => Math.round((v * k) ** (1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
}

export function initials(name) {
  return String(name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
}
