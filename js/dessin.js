// =====================================================================
//  dessin.js — Petits outils de dessin et de texte du menu de la télé.
//  Partagés par tvmenu.js (ordinateur) et tvmenu_telephone.js (téléphone).
// =====================================================================
import { iconPath } from './icons.js';

export const FONT = 'Inter, system-ui, -apple-system, Segoe UI, sans-serif';
export const font = (weight, size) => `${weight} ${size}px ${FONT}`;

export function creerToile(largeur, hauteur) { const c = document.createElement('canvas'); c.width = largeur; c.height = hauteur; return c; }
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }

export function drawIcon(g, name, cx, cy, scale, lw, color) {
  g.save();
  g.translate(cx - 12 * scale, cy - 12 * scale); g.scale(scale, scale);
  g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  g.stroke(new Path2D(iconPath(name)));
  g.restore();
}

export function wrap(g, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (line && g.measureText(test).width > maxW) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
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

export function initials(name) {
  return String(name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
}
