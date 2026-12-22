// =====================================================================
//  tele_page.js — La télé en plein écran, sur téléphone et tablette.
//
//  Dans le salon, l'interface de la télé est une image collée sur un objet
//  en 3D. En plein écran, c'est la page elle-même qui l'affiche, posée au
//  millimètre par-dessus la télé en 3D : un point du menu = un point de
//  l'écran du téléphone, donc un texte aussi net que celui d'une page web.
//  Et faire défiler le menu ne demande plus rien à l'image en 3D : c'est
//  fluide.
//
//  Le fond animé et le mur autour restent dessinés en 3D, derrière.
// =====================================================================
const ARRIVEE = 0.16;   // secondes : l'interface de la page apparaît par-dessus celle de la 3D…
const RELAIS = 0.1;     // … puis celle de la 3D s'efface
const DEPART = 0.12;    // en repartant, l'interface de la page s'efface (celle de la 3D est déjà revenue dessous)

/**
 * @param menu   TVMenu (tvmenu.js) : son canvas est montré tel quel
 * @param salon  canvas de l'image en 3D : l'interface se place juste au-dessus, sous les boutons de la page
 */
export function creerTelePage(menu, salon) {
  const boite = document.createElement('div'), u = menu.uniforms;
  boite.id = 'tele'; boite.setAttribute('aria-hidden', 'true');   // le contenu est lu à voix haute par les annonces de main.js
  boite.style.cssText = 'position:fixed;left:0;top:0;transform-origin:0 0;pointer-events:none';
  boite.hidden = true;
  menu.canvas.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none';
  boite.append(menu.canvas);
  salon.after(boite);

  let etat = 'cachee', t = 0;   // 'cachee' | 'arrive' | 'devant' | 'part'
  let force = 0, forceDepart = 1;
  const opacite = v => { force = v; boite.style.opacity = v; };

  /**
   * Pose l'interface sur la télé.
   * @param v  vue calculée par tvView() : `menu` (taille en pixels de l'écran), `finesse` (pixels par point), `roulis` (télé tournée d'un quart de tour)
   */
  function placer(v) {
    const l = v.menu.w / v.finesse, h = v.menu.h / v.finesse;           // en points de la page
    const [large, haut] = v.roulis ? [h, l] : [l, h];                    // place prise à l'écran
    const net = x => Math.round(x * v.finesse) / v.finesse;              // bord posé entre deux pixels
    const x = net((innerWidth - large) / 2), y = net((innerHeight - haut) / 2);
    boite.style.width = l + 'px'; boite.style.height = h + 'px';
    boite.style.transform = v.roulis ? `matrix(0,1,-1,0,${x + h},${y})` : `matrix(1,0,0,1,${x},${y})`;
    menu.setTaille(v.menu.w, v.menu.h);
  }

  return {
    boite,
    /** L'interface est-elle affichée par la page ? Renvoie false, 'calme', ou 'occupee' quand elle défile ou s'anime. */
    get devant() { return etat === 'devant' && (menu.anime ? 'occupee' : 'calme'); },
    /** La caméra est arrivée devant la télé. */
    montrer(v) {
      if (!v.menu) return;                 // fenêtre minuscule : on garde l'interface en 3D
      menu.dansLaPage = true;
      placer(v);
      etat = 'arrive'; t = 0;
      opacite(0); boite.hidden = false;
    },
    /** La fenêtre a changé (le téléphone a tourné, la barre d'adresse est apparue…). */
    replacer(v) { if (etat !== 'cachee' && etat !== 'part' && v.menu) placer(v); },
    /** On quitte la télé : l'interface revient dans l'image en 3D avant que la caméra ne bouge. */
    cacher() {
      if (etat === 'cachee' || etat === 'part') return;
      menu.dansLaPage = false;
      menu.texture.dispose();
      menu.setTaille(); menu.dirty = true;
      u.uInterface.value = 1;
      etat = 'part'; t = 0; forceDepart = force;
    },
    /** À appeler à chaque image, avant le dessin du salon. */
    update(dt) {
      if (etat === 'cachee' || etat === 'devant') return;
      t += dt;
      if (etat === 'arrive') {
        opacite(Math.min(1, t / ARRIVEE));
        u.uInterface.value = Math.min(1, Math.max(0, 1 - (t - ARRIVEE) / RELAIS));
        if (t >= ARRIVEE + RELAIS) etat = 'devant';
      } else {
        opacite(Math.max(0, forceDepart * (1 - t / DEPART)));
        if (t >= DEPART) { etat = 'cachee'; boite.hidden = true; }
      }
    },
  };
}
