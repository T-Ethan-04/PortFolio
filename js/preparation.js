// =====================================================================
//  preparation.js — Prépare la carte graphique pendant que les fichiers
//  arrivent.
//
//  La première fois qu'elle dessine une matière, la carte graphique doit
//  fabriquer un programme : plusieurs dizaines de millisecondes à chaque
//  fois, et le salon en compte une cinquantaine. Plutôt que d'attendre que
//  tout soit téléchargé, chaque objet est préparé dès qu'il est posé, puis
//  dessiné une première fois derrière l'écran de chargement.
//  Utilisé par les deux moteurs d'image (rendu_ordinateur.js et
//  rendu_telephone.js).
// =====================================================================
import * as THREE from 'three';

/** Sorte d'un objet : pour un même matériau, il faut un programme par sorte. */
const sorte = o => [!!o.isInstancedMesh, !!o.instanceColor, !!o.isSkinnedMesh].join();
/** Double d'un objet, habillé d'un autre matériau : sert à préparer ce matériau pour cette sorte d'objet. */
const double = (o, material) => Object.create(o, { material: { value: material }, children: { value: [] } });

/**
 * @param o.cible     () => là où le salon est dessiné (null : l'écran). Les programmes en dépendent.
 * @param o.adapter   (matériau, objet) => … : appelé pour chaque matériau, avant sa préparation
 * @param o.relief    matériau avec lequel tous les objets sont aussi dessinés (ombrage de contact), ou null
 * @param o.dessiner  dessine le salon une fois, ombres comprises
 */
export function creerPreparation({ renderer, scene, camera, cible = () => null, adapter = () => {}, relief = null, dessiner }) {
  // Les ombres : pour les dessiner, three.js a ses propres matériaux, qu'il fabrique en plein dessin, et la page les attend.
  // Ici, chaque sorte d'objet reçoit le sien (identique à celui de three.js), préparé avec les autres.
  const COTE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
  const ombres = new Map(), reliefs = new Set(), horsEcran = new THREE.WebGLRenderTarget(1, 1);
  /** Donne à un objet le matériau de son ombre. Si ce matériau est nouveau, le range dans `aPreparer`. */
  function ombrer(o, aPreparer) {
    const m = o.material;
    if (!o.castShadow || !m || Array.isArray(m) || o.customDepthMaterial) return;
    const decoupe = m.alphaTest > 0, cote = m.shadowSide ?? COTE[m.side], cle = [cote, sorte(o), decoupe && m.uuid].join();
    let d = ombres.get(cle);
    if (!d) {
      d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: cote });
      if (decoupe) { d.map = m.map; d.alphaMap = m.alphaMap; d.alphaTest = m.alphaTest; }
      else Object.defineProperty(d, 'map', { get: () => null, set() {} });   // une image qui ne découpe rien ne compte pas : sans cela, il faudrait deux programmes
      ombres.set(cle, d);
      aPreparer.push(double(o, d));
    }
    o.customDepthMaterial = d;
  }

  const travaux = [];
  async function preparer(objet) {
    objet.traverse(o => [].concat(o.material || []).forEach(m => adapter(m, o)));
    if (objet !== scene) objet.visible = false;   // absent des dessins des autres tant qu'il n'est pas prêt : la page l'attendrait
    const doubles = new THREE.Group();
    objet.traverse(o => {
      if (!o.isMesh) return;
      ombrer(o, doubles.children);
      if (relief && !reliefs.has(sorte(o))) { reliefs.add(sorte(o)); doubles.children.push(double(o, relief)); }
    });
    renderer.setRenderTarget(cible());
    const prets = [renderer.compileAsync(objet, camera, scene)];
    renderer.setRenderTarget(horsEcran);
    prets.push(renderer.compileAsync(doubles, camera, scene));
    renderer.setRenderTarget(null);
    renderer.getContext().flush();                // sans cela, un onglet ouvert en arrière-plan attendrait pour rien
    try { await Promise.all(prets); } catch { /* ce sera fait au premier dessin */ }
    // on lit tout de suite la notice de chaque programme : demandée en plein dessin, la page attendrait la réponse, un programme après l'autre
    for (const p of renderer.info.programs) if (p.isReady()) { p.getUniforms(); p.getAttributes(); }
    objet.visible = true;
    const horsChamp = [];                         // on dessine aussi ce que la caméra ne voit pas encore : rien ne saccadera quand elle tournera
    objet.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; horsChamp.push(o); } });
    dessiner();
    horsChamp.forEach(o => { o.frustumCulled = true; });
  }
  return {
    /** Prépare des objets qui viennent d'être posés dans le salon (ou `scene` : tout ce qui s'y trouve). */
    objets(...liste) { liste.filter(Boolean).forEach(o => travaux.push(preparer(o))); },
    /** Promesse : tout ce qui a été demandé est prêt. */
    fini: () => Promise.all(travaux),
  };
}
