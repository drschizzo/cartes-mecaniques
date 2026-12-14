// Architecture : tours, colonnades (anneau ou ligne) qui se déploient, arcs en plein cintre, corniches, toits à deux
// pans, absides, coupoles, pinacles. Les répétitions sont instanciées : des milliers de colonnes ne coûtent rien.
import * as THREE from 'three/webgpu';
import { lerp } from './temps.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V2 = (x, y) => new THREE.Vector2(x, y), UP = new THREE.Vector3(0, 1, 0);
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _V = new THREE.Vector3(), _S = new THREE.Vector3();
const rodSteel = new THREE.MeshPhysicalMaterial({ color: '#9aa0a6', metalness: 1, roughness: 0.32 });   // tiges de poussée

export const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(p => V2(p[0], p[1])), seg);
/** maillage qui porte et reçoit les ombres, ajouté à parent */
export function mesh(geo, mat, parent, { x = 0, y = 0, z = 0, ry = 0 } = {}) { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; o.position.set(x, y, z); o.rotation.y = ry; parent?.add(o); return o; }

/** colonne : base attique, fût galbé, chapiteau ; rayon du fût r, hauteur h */
export function columnGeo(r, h, seg = 20) {
  const P = [[0, 0], [1.55, 0], [1.55, 0.03], [1.45, 0.04], [1.38, 0.055], [1.2, 0.065], [1.05, 0.075], [1.0, 0.09], [0.94, 0.84], [0.98, 0.86], [1.15, 0.88], [1.4, 0.93], [1.6, 0.955], [1.6, 1.0], [0, 1.0]];
  const g = lathe(P, seg); g.scale(r, h, r); return g;
}
/** panneau d'arc en plein cintre (dans le plan XY, épaisseur selon z), largeur c, écoinçon `rise` au-dessus de l'arc ; renvoie { g, H } */
export function archGeo(c, rise, thick, { pier = 0.13, pointed = false } = {}) {
  const r = c / 2 - Math.max(0.005, c * pier), H = r * (pointed ? 1.35 : 1) + rise, s = new THREE.Shape();
  s.moveTo(-c / 2, 0); s.lineTo(-r, 0);
  for (let i = 0; i <= 24; i++) { const a = Math.PI - i / 24 * Math.PI; s.lineTo(r * Math.cos(a), r * Math.sin(a) * (pointed ? 1.35 : 1)); }
  s.lineTo(c / 2, 0); s.lineTo(c / 2, H); s.lineTo(-c / 2, H); s.lineTo(-c / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 12 });
  g.translate(0, 0, -thick / 2); return { g, H };
}
/** corniche moulurée en anneau (rIn → rOut), hauteur h */
export function corniceGeo(rIn, rOut, h = 0.04, seg = 128) {
  return lathe([[rIn, h], [rOut * 0.93, h], [rOut * 0.97, h * 0.9], [rOut, h * 0.75], [rOut, h * 0.4], [rOut * 0.985, h * 0.2], [rOut * 0.96, 0], [rIn, 0]], seg);
}

/**
 * Colonnade en anneau (galerie de tour, tambour de coupole, baptistère) : n colonnes sur le rayon rCol, arcs au-dessus.
 * deploy(k) : 0 rentrée (rayon rIn, cachée dans le noyau), 1 en place. engaged : demi-colonnes contre un mur.
 */
export class RingColonnade {
  constructor({ parent, y0 = 0, n = 30, rCol, colR = 0.015, h = 0.3, rise = 0.02, thick = 0.018, rIn, mat, archMat = mat, phase = 0, pointed = false, fixed = false, rodMat = rodSteel }) {
    const c = 2 * Math.PI * rCol / n, A = archGeo(c, rise, thick, { pointed });
    Object.assign(this, { y0, n, rCol, rIn: rIn ?? rCol * 0.6, phase, colH: h - A.H, k: -1 });
    this.cols = new THREE.InstancedMesh(columnGeo(colR, this.colH), mat, n); this.arch = new THREE.InstancedMesh(A.g, archMat, n);
    for (const m of [this.cols, this.arch]) { m.castShadow = m.receiveShadow = true; m.userData.range = true; parent.add(m); }
    this.cols.name = 'colonnade (colonnes)'; this.arch.name = 'colonnade (arcs)';
    this.cols.userData.contact = this.arch;   // les arcs reposent sur les colonnes
    // tiges de poussée : une par colonne, couchée sur le sol de la galerie, elle sort du noyau et pousse la colonne
    // (fixe : fixed = true, la colonnade ne bouge pas et n'a pas de tiges)
    if (!fixed) {
      const L = rCol - this.rIn + colR, rr = Math.max(0.0015, colR * 0.3), g = new THREE.CylinderGeometry(rr, rr, L, 8); g.rotateZ(Math.PI / 2); g.translate(-L / 2, rr + 0.0008, 0);
      this.rods = new THREE.InstancedMesh(g, rodMat, n); this.rods.castShadow = true; this.rods.name = 'tiges de poussée'; this.rods.userData.mecanisme = true; this.rods.userData.range = true; this.rods.userData.contact = this.cols; parent.add(this.rods);
      this.cols.userData.moteur = this.arch.userData.moteur = [this.rods];
    }
    this.fixed = fixed;
    this.deploy(1);
  }
  deploy(k) {
    if (this.fixed && this.k >= 0) return;
    if (Math.abs(this.k - k) < 1e-5) return; this.k = k;
    const r = lerp(this.rIn, this.rCol, k), sx = r / this.rCol;
    if (this.rods) for (let i = 0; i < this.n; i++) { const a = this.phase + i / this.n * Math.PI * 2; _Q.setFromAxisAngle(UP, a); _M.compose(_V.set(r * Math.cos(a), this.y0, -r * Math.sin(a)), _Q, _S.set(1, 1, 1)); this.rods.setMatrixAt(i, _M); }
    if (this.rods) { this.rods.instanceMatrix.needsUpdate = true; this.rods.computeBoundingSphere(); }
    for (let i = 0; i < this.n; i++) {
      const a = this.phase + i / this.n * Math.PI * 2;
      _Q.setFromAxisAngle(UP, a); _M.compose(_V.set(r * Math.cos(a), this.y0, -r * Math.sin(a)), _Q, _S.set(1, 1, 1)); this.cols.setMatrixAt(i, _M);
      const ab = a + Math.PI / this.n, ra = r * Math.cos(Math.PI / this.n); _Q.setFromAxisAngle(UP, ab + Math.PI / 2);
      _M.compose(_V.set(ra * Math.cos(ab), this.y0 + this.colH, -ra * Math.sin(ab)), _Q, _S.set(sx, 1, 1)); this.arch.setMatrixAt(i, _M);
    }
    this.cols.instanceMatrix.needsUpdate = this.arch.instanceMatrix.needsUpdate = true;
    this.cols.computeBoundingSphere(); this.arch.computeBoundingSphere();
  }
}

/**
 * Arcature droite (façade, flanc de nef) : n travées le long de x (centrées), face vers +z.
 * deploy(k) : 0 rentrée (recul de `depthIn` vers −z), 1 en place.
 */
export class LineArcade {
  constructor({ parent, x0 = 0, y0 = 0, z0 = 0, length, n, colR = 0.012, h = 0.2, rise = 0.015, thick = 0.016, mat, archMat = mat, depthIn = 0.08, ry = 0, pointed = false, ends = true, rodMat = rodSteel }) {
    const c = length / n, A = archGeo(c, rise, thick, { pointed });
    this.g = new THREE.Group(); this.g.position.set(x0, y0, z0); this.g.rotation.y = ry; parent.add(this.g);
    Object.assign(this, { n, c, length, depthIn, colH: h - A.H, k: -1, ends });
    const nc = ends ? n + 1 : n - 1;
    this.cols = new THREE.InstancedMesh(columnGeo(colR, this.colH, 14), mat, nc); this.arch = new THREE.InstancedMesh(A.g, archMat, n);
    for (const m of [this.cols, this.arch]) { m.castShadow = m.receiveShadow = true; m.userData.range = true; this.g.add(m); }
    this.g.name = 'arcature'; this.cols.userData.contact = this.arch;
    // tiges de poussée au pied des colonnes, qui sortent du mur (seulement si l'arcature se déploie)
    if (depthIn > 0) {
      const L = depthIn + 0.02, rr = Math.max(0.0015, colR * 0.3), g = new THREE.CylinderGeometry(rr, rr, L, 8); g.rotateX(Math.PI / 2); g.translate(0, rr + 0.0008, -L / 2);
      this.rods = new THREE.InstancedMesh(g, rodMat, nc); this.rods.castShadow = true; this.rods.name = 'tiges de poussée'; this.rods.userData.mecanisme = true; this.rods.userData.range = true; this.rods.userData.contact = this.cols; this.g.add(this.rods);
      this.cols.userData.moteur = this.arch.userData.moteur = [this.rods];
    }
    this.deploy(1);
  }
  deploy(k) {
    if (Math.abs(this.k - k) < 1e-5) return; this.k = k;
    const z = -this.depthIn * (1 - k); let j = 0;
    for (let i = this.ends ? 0 : 1; i <= (this.ends ? this.n : this.n - 1); i++) { _M.makeTranslation(-this.length / 2 + i * this.c, 0, z); this.rods?.setMatrixAt(j, _M); this.cols.setMatrixAt(j++, _M); }
    if (this.rods) { this.rods.instanceMatrix.needsUpdate = true; this.rods.computeBoundingSphere(); }
    for (let i = 0; i < this.n; i++) { _M.makeTranslation(-this.length / 2 + (i + 0.5) * this.c, this.colH, z); this.arch.setMatrixAt(i, _M); }
    this.cols.instanceMatrix.needsUpdate = this.arch.instanceMatrix.needsUpdate = true;
    this.cols.computeBoundingSphere(); this.arch.computeBoundingSphere();
  }
}

/** toit à deux pans, faîtage selon x : longueur L, largeur w, hauteur h ; avec pignons (deux triangles) */
export function gableRoofGeo(L, w, h, over = 0.02) {
  const g = new THREE.BufferGeometry(), x = L / 2 + over, z = w / 2 + over;
  const v = [-x, 0, z, x, 0, z, x, h, 0, -x, h, 0, /* pan sud */ x, 0, -z, -x, 0, -z, -x, h, 0, x, h, 0 /* pan nord */];
  const uv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1].map((q, i) => i % 2 ? q : q * L * 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); g.computeVertexNormals(); return g;
}
/** pignon triangulaire (mur), dans le plan YZ, épaisseur t */
export function gableWallGeo(w, h, t = 0.02) { const s = new THREE.Shape([V2(-w / 2, 0), V2(w / 2, 0), V2(0, h)]); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); g.rotateY(Math.PI / 2); return g; }
/** abside : demi-cylindre (rayon r, hauteur h) et sa demi-coupole, ouverts vers −x */
export function apseGeo(r, h) {
  const wall = new THREE.CylinderGeometry(r, r, h, 40, 1, true, 0, Math.PI); wall.translate(0, h / 2, 0);
  const cap = new THREE.SphereGeometry(r * 1.03, 40, 12, 0, Math.PI, 0, Math.PI / 2); cap.rotateY(Math.PI / 2); cap.translate(0, h, 0);   // la sphère part de +z, le cylindre de +x
  return { wall, cap };
}
/** coupole : calotte (profil elliptique) sur tambour ; renvoie une LatheGeometry */
export function domeGeo(r, h, { seg = 64, lantern = 0.25 } = {}) {
  const P = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI / 2; P.push([r * Math.cos(a), h * Math.sin(a)]); }
  P.push([r * lantern * 0.5, h], [0, h]); return lathe(P, seg);
}
/** pinacle (petite flèche) */
export function pinnacleGeo(r, h) { const g = new THREE.ConeGeometry(r, h, 8); g.translate(0, h / 2, 0); return g; }
/** pose des instances : list = [[x, y, z, ry, sx, sy, sz], ...] */
export function instances(geo, mat, list, parent) {
  const I = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach(([x, y, z, ry = 0, sx = 1, sy = 1, sz = 1], i) => { _Q.setFromAxisAngle(UP, ry); _M.compose(_V.set(x, y, z), _Q, _S.set(sx, sy, sz)); I.setMatrixAt(i, _M); });
  I.castShadow = I.receiveShadow = true; I.computeBoundingSphere(); parent?.add(I); return I;
}

/** multiplie les UV d'une géométrie (pour qu'une texture garde la même taille quelle que soit la pièce) */
export function uvScale(geo, su, sv = su) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); uv.needsUpdate = true; return geo; }
/**
 * Pavé à arêtes arrondies (biseau de rayon r) : une arête vive ne prend jamais la lumière, un biseau de quelques
 * millimètres dessine chaque volume. Centré ; UV métriques par face si unit est donné (texel / unité constant).
 */
export function bevelBox(w, h, d, { r, seg = 2, unit } = {}) {
  r = Math.min(r ?? 0.004, Math.min(w, h, d) * 0.45);
  const g = new RoundedBoxGeometry(w, h, d, seg, r);
  if (unit) {
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], uv = g.attributes.uv, idx = g.index, done = new Set();
    g.groups.forEach((gr, f) => { for (let i = gr.start; i < gr.start + gr.count; i++) { const v = idx ? idx.getX(i) : i; if (done.has(v)) continue; done.add(v); uv.setXY(v, uv.getX(v) * dims[f][0] / unit, uv.getY(v) * dims[f][1] / unit); } });
  }
  g.clearGroups(); return g;
}
/** pavé de pierre biseauté, posé sur y = 0, UV métriques */
export function stoneBox(w, h, d, unit = 0.5, r = 0.004) { const g = bevelBox(w, h, d, { r, unit }); g.translate(0, h / 2, 0); return g; }
/** disque ou tambour à arêtes chanfreinées (plateaux, socles, chatons), posé sur y = 0 */
export function bevelCylinder(r, h, { b = 0.004, seg = 96, rTop = r } = {}) {
  b = Math.min(b, h * 0.4, r * 0.3);
  return lathe([[0, h], [rTop - b, h], [rTop - b * 0.3, h - b * 0.3], [rTop, h - b], [r, b], [r - b * 0.3, b * 0.3], [r - b, 0], [0, 0]], seg);
}

/** cylindre ouvert à UV métriques (tour, tambour, mur d'abside) ; thetaStart/Length en option */
export function stoneCylinder(r, h, { unit = 0.5, seg = 96, open = true, thetaStart = 0, thetaLength = Math.PI * 2, rTop = r } = {}) {
  const g = new THREE.CylinderGeometry(rTop, r, h, seg, 1, open, thetaStart, thetaLength); g.translate(0, h / 2, 0);
  return uvScale(g, r * thetaLength / unit, h / unit);
}

/**
 * Toit à deux pans articulés à l'égout (faîtage selon x, longueur L, largeur w, hauteur h) : chaque pan est une plaque
 * biseautée qui pivote sur le haut de son mur. set(k) : 0 les deux pans debout (le comble ouvert, l'intérieur visible),
 * 1 rabattus en toit. À poser sur l'arase des murs (y = hauteur des murs). Avec des vérins (jackBetween), c'est un
 * assemblage lisible : les murs sont là, puis le toit se ferme.
 */
export function foldingRoof({ L, w, h, over = 0.006, thick = 0.004, mat, uvU = 2 } = {}) {
  const g = new THREE.Group(); g.name = 'toit articulé';
  const final = Math.atan2(h, w / 2), wp = Math.hypot(w / 2, h) + over, hinges = [];
  for (const s of [-1, 1]) {
    const hinge = new THREE.Group(); hinge.position.z = s * w / 2; g.add(hinge);
    const geo = uvScale(bevelBox(L + 2 * over, thick, wp, { r: Math.min(0.002, thick * 0.4) }), L * uvU, 0.5);
    const pan = new THREE.Mesh(geo, mat); pan.castShadow = pan.receiveShadow = true; pan.position.set(0, thick / 2, -s * (wp / 2 - over)); hinge.add(pan);
    hinges.push([hinge, s]);
  }
  g.userData = { hinges, L, w, h, wp, over, thick, set: k => hinges.forEach(([hg, s]) => { hg.rotation.x = s * lerp(Math.PI / 2, final, k); }) };
  g.userData.set(1);
  g.userData.organe = true; return g;
}
