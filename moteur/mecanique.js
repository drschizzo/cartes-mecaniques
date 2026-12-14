// Mécanique : engrenages à développante, chaînes cinématiques exactes, diaphragmes, trappes, puits, crémaillères,
// laiton gravé. Tout mouvement mécanique dérive d'un angle moteur : les dents s'engrènent vraiment.
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
const rbox = (w, h, d, r = 0.004) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45));
import { clamp, lerp, smooth } from './temps.js';
import { metalMaps, metalMat, steel, bluedSteel, oldBrass, brass, gilt, canvas, canvasTex } from './matieres.js';

let _ruby; const RUBY = () => _ruby ||= new THREE.MeshPhysicalMaterial({ color: '#9a0f22', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, specularIntensity: 1, sheen: 0 });

const V2 = (x, y) => new THREE.Vector2(x, y);
export function circlePath(r, n = 48, cx = 0, cy = 0) { const p = new THREE.Path(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; i ? p.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)) : p.moveTo(cx + r, cy); } return p; }

/** forme d'engrenage à développante (20°) : N dents, module m ; trou central, rayons ajourés */
export function gearShape({ N, m, hole = 0, spokes = 0, rim = 2.2, hub = 0 }) {
  const rp = m * N / 2, ra = rp + m, rf = rp - 1.25 * m, alpha = 20 * Math.PI / 180, rb = rp * Math.cos(alpha);
  const inv = a => Math.tan(a) - a, half = Math.PI / (2 * N) + inv(alpha);
  const psi = r => half - (r > rb ? inv(Math.acos(rb / r)) : 0);
  const r0 = Math.max(rf, rb), pts = [], steps = 6;
  for (let k = 0; k < N; k++) {
    const c = k * 2 * Math.PI / N, c1 = (k + 1) * 2 * Math.PI / N;
    pts.push([rf, c - psi(r0)]);
    for (let i = 0; i <= steps; i++) { const r = r0 + (ra - r0) * i / steps; pts.push([r, c - psi(r)]); }
    for (let i = steps; i >= 0; i--) { const r = r0 + (ra - r0) * i / steps; pts.push([r, c + psi(r)]); }
    pts.push([rf, c + psi(r0)]);
    const a0 = c + psi(r0), a1 = c1 - psi(r0);
    for (let i = 1; i < 4; i++) pts.push([rf, a0 + (a1 - a0) * i / 4]);
  }
  const shape = new THREE.Shape(pts.map(([r, a]) => V2(r * Math.cos(a), r * Math.sin(a))));
  if (hole) shape.holes.push(circlePath(hole, 48));
  if (spokes) {
    const rOut = rf - rim * m, rIn = Math.max(hub || hole * 1.9, hole + 2 * m), sw = Math.max(1.2 * m, (rOut - rIn) * 0.22);
    if (rOut - rIn > 2 * m) for (let s = 0; s < spokes; s++) {
      const a0 = s * 2 * Math.PI / spokes, a1 = (s + 1) * 2 * Math.PI / spokes, p = new THREE.Path(), n = 24, pad = r => sw / 2 / r;
      for (let i = 0; i <= n; i++) { const a = a0 + pad(rOut) + (a1 - a0 - 2 * pad(rOut)) * i / n; i ? p.lineTo(rOut * Math.cos(a), rOut * Math.sin(a)) : p.moveTo(rOut * Math.cos(a), rOut * Math.sin(a)); }
      for (let i = n; i >= 0; i--) { const a = a0 + pad(rIn) + (a1 - a0 - 2 * pad(rIn)) * i / n; p.lineTo(rIn * Math.cos(a), rIn * Math.sin(a)); }
      shape.holes.push(p);
    }
  }
  return { shape, rp, ra, rf };
}

/** extrude une forme du plan XY en pièce couchée (plan XZ, épaisseur vers +y), chanfreinée ; UV = position / (2S) + 0,5 */
export function plate(shape, depth, { bevel = 0.003, S = 1, curve = 10 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: curve, steps: 1 });
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * S) + 0.5, p.getY(i) / (2 * S) + 0.5);
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0); g.computeVertexNormals();
  return g;
}

/** vis à tête bombée fendue */
const slotMat = new THREE.MeshStandardMaterial({ color: '#16110a', roughness: 0.8 });
export function screwHead(r, mat = steel()) {
  const pts = []; for (let i = 0; i <= 8; i++) { const a = (8 - i) / 8 * Math.PI / 2; pts.push(V2(r * Math.cos(a), r * 0.55 * Math.sin(a))); }
  pts.unshift(V2(0, r * 0.55)); const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), mat); head.castShadow = true;
  const slot = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, r * 0.5, r * 0.28), slotMat); slot.position.y = r * 0.5;
  g.add(head, slot); return g;
}

/** engrenage complet (roue, moyeu, trois vis) ; Group dont rotation.y est l'angle ; userData { N, m, rp, ra } */
export function gear({ N, m, thick = 0.04, hole, spokes = 5, mat, hubMat, axle = true }) {
  const h = hole ?? Math.max(0.012, m * 1.6);
  const { shape, rp, ra } = gearShape({ N, m, hole: h, spokes: N >= 18 ? spokes : 0 });
  const g = new THREE.Group(), wheel = new THREE.Mesh(plate(shape, thick, { S: ra, bevel: Math.min(0.004, thick * 0.12) }), mat);
  wheel.castShadow = wheel.receiveShadow = true; g.add(wheel);
  if (axle) {
    const hr = Math.max(0.018, h * 1.9), hm = hubMat || mat;
    const hub = new THREE.Mesh(new THREE.LatheGeometry([[0, thick + 0.02], [hr * 0.5, thick + 0.02], [hr * 0.85, thick + 0.018], [hr, thick + 0.012], [hr, 0], [0, 0]].map(p => V2(...p)), 40), hm);
    hub.castShadow = true; g.add(hub);
    for (let i = 0; i < 3; i++) { const a = i * 2 * Math.PI / 3, rr = hr * 0.62, s = screwHead(hr * 0.22, hm); s.position.set(rr * Math.cos(a), thick + 0.02, -rr * Math.sin(a)); s.rotation.y = a * 1.7; g.add(s); }
    // pierre de rubis sertie au centre (chaton)
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.32, hr * 0.36, 0.004, 24), gilt()); ch.position.y = thick + 0.022; g.add(ch);
    const jw = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), RUBY()); jw.position.y = thick + 0.024; g.add(jw);
  }
  g.userData = { N, m, rp, ra, thick }; g.name = `roue N${N}`;
  g.userData.organe = true; g.userData.mecanisme = true; return g;
}

/**
 * Chaîne cinématique. add(g) : la roue motrice ; addMeshed(g, parent, beta) : engrène parent, posée à l'angle beta
 * (sens trigonométrique vu de dessus, nord = −z) ; addCoaxial(g, parent, dy) : même axe. set(θ) calcule tous les angles.
 */
export class GearTrain {
  constructor() { this.items = []; }
  add(g, { x = 0, y = 0, z = 0 } = {}) { g.position.set(x, y, z); this.items.push({ g }); return g; }
  addMeshed(g, parent, beta, y = parent.position.y) {
    const d = parent.userData.rp + g.userData.rp;
    g.position.set(parent.position.x + d * Math.cos(beta), y, parent.position.z - d * Math.sin(beta));
    this.items.push({ g, mesh: parent, beta }); return g;
  }
  addCoaxial(g, parent, dy = 0) { g.position.set(parent.position.x, parent.position.y + dy, parent.position.z); this.items.push({ g, coaxial: parent }); return g; }
  set(theta) {
    for (const it of this.items) {
      const g = it.g;
      if (it.coaxial) g.rotation.y = it.coaxial.rotation.y;
      else if (!it.mesh) g.rotation.y = theta;
      else { const p = it.mesh, N1 = p.userData.N, N2 = g.userData.N, a = it.beta; g.rotation.y = a + Math.PI - Math.PI / N2 - (N1 / N2) * (p.rotation.y - a); }
    }
  }
  /** chaîne d'engrenages qui va de `from` vers le point (x, z) : renvoie les roues ajoutées (la dernière arrive près du point) */
  route(from, x, z, { sizes = [22, 14, 30, 18, 26], m = from.userData.m, mats, y = from.position.y, thick = 0.04, maxGears = 12, stopAt = 0 } = {}) {
    const out = []; let cur = from;
    for (let i = 0; i < maxGears; i++) {
      const N = sizes[i % sizes.length], rp = m * N / 2, dx = x - cur.position.x, dz = z - cur.position.z, d = Math.hypot(dx, dz);
      if (d < cur.userData.rp + rp + stopAt) break;
      const beta = Math.atan2(-dz, dx), g = gear({ N, m, thick, mat: mats ? mats[i % mats.length] : oldBrass(), hubMat: steel() });
      this.addMeshed(g, cur, beta, y); out.push(g); cur = g;
    }
    return out;
  }
  /**
   * relie `from` à une roue `to` déjà posée (position fixe) par une roue intermédiaire calculée pour engrener les deux :
   * ferme exactement une chaîne. side : 'north' | 'south' (côté où passe l'intermédiaire). Renvoie l'intermédiaire.
   */
  link(from, to, { mat = oldBrass(), hubMat = steel(), minN = 12, side = 'north', y = from.position.y, thick = 0.04 } = {}) {
    const m = from.userData.m, px = from.position.x, pz = from.position.z, dx = to.position.x - px, dz = to.position.z - pz, d = Math.hypot(dx, dz);
    const r1 = from.userData.rp, r2 = to.userData.rp, N = Math.max(minN, Math.ceil(((d - r1 - r2) / 2 + 0.03) * 2 / m)), ri = m * N / 2;
    const a = r1 + ri, b = r2 + ri, x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)), ux = dx / d, uz = dz / d;
    const c1 = [px + ux * x - uz * h, pz + uz * x + ux * h], c2 = [px + ux * x + uz * h, pz + uz * x - ux * h];
    const q = (side === 'north') === (c1[1] < c2[1]) ? c1 : c2;
    const idler = gear({ N, m, thick, mat, hubMat });
    this.addMeshed(idler, from, Math.atan2(-(q[1] - pz), q[0] - px), y);
    this.items.push({ g: to, mesh: idler, beta: Math.atan2(-(to.position.z - idler.position.z), to.position.x - idler.position.x) });
    return idler;
  }
}

/** laiton gravé : draw(g, K) dessine à l'encre (#3a2810) sur un disque de rayon S (K = pixels par unité, origine au centre) */
export function engravedBrass({ S = 1.15, draw, base = ['#e0b468', '#7a6038', 0.42], size = 2048 } = {}) {
  const m = metalMaps('circular', base[0], base[1], base[2], size), W = size, C = W / 2, K = C / S;
  const ink = canvas(W, W), g = ink.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, W); g.translate(C, C); g.strokeStyle = g.fillStyle = '#3a2810';
  draw(g, K);
  const over = (src, fn) => { const c = canvas(W, W), x = c.getContext('2d'); x.drawImage(src, 0, 0, W, W); fn(x); return c; };
  const map = canvasTex(over(m.map.image, x => { x.globalCompositeOperation = 'multiply'; x.globalAlpha = 0.9; x.drawImage(ink, 0, 0); }), { srgb: true });
  const rough = canvasTex(over(m.rough.image, x => { x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.5; x.filter = 'invert(1)'; x.drawImage(ink, 0, 0); }));
  const bump = canvasTex(over(ink, x => { x.filter = 'blur(1.5px)'; x.drawImage(ink, 0, 0); }));
  return new THREE.MeshPhysicalMaterial({ map, metalness: 1, roughness: 1, roughnessMap: rough, bumpMap: bump, bumpScale: 1.6, anisotropy: 0.7, anisotropyMap: m.aniso });
}
/** décors de gravure réutilisables (à appeler dans draw) */
export const engrave = {
  ring(g, K, r, w = 2) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r * K, 0, Math.PI * 2); g.stroke(); },
  ticks(g, K, r, n = 180, long = 15, mid = 5) { for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, L = i % long === 0 ? 0.075 : i % mid === 0 ? 0.05 : 0.03; g.lineWidth = i % mid === 0 ? 3 : 1.6; g.beginPath(); g.moveTo(Math.cos(a) * r * K, Math.sin(a) * r * K); g.lineTo(Math.cos(a) * (r + L) * K, Math.sin(a) * (r + L) * K); g.stroke(); } },
  circleText(g, K, r, txt, size = 0.06) { g.font = `${size * K}px "Liberation Serif", "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < txt.length; i++) { g.save(); g.rotate(-Math.PI / 2 + i / txt.length * Math.PI * 2); g.translate(r * K, 0); g.rotate(Math.PI / 2); g.fillText(txt[i], 0, 0); g.restore(); } },
  labels(g, K, r, list, size = 0.045) { g.font = `${size * K}px "Liberation Serif", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; list.forEach((s, i) => { g.save(); g.rotate(i * 2 * Math.PI / list.length - Math.PI / 2); g.translate(r * K, 0); g.rotate(Math.PI / 2); g.fillText(s, 0, 0); g.restore(); }); },
  rose(g, K, r, points = 16) {
    for (let i = 0; i < points; i++) {
      const a = i * 2 * Math.PI / points - Math.PI / 2, L = (i % 4 === 0 ? 1 : i % 2 === 0 ? 0.72 : 0.52) * r * K, w = (i % 4 === 0 ? 0.13 : 0.085) * r * K;
      const tip = [Math.cos(a) * L, Math.sin(a) * L], l = [Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w], rr = [-l[0], -l[1]];
      g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(...l); g.lineTo(...tip); g.lineTo(...rr); g.closePath(); g.stroke();
      g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(...l); g.lineTo(...tip); g.closePath(); g.clip(); g.lineWidth = 1.2;
      for (let s = -40; s <= 40; s++) { const q = s * 0.014 * r * K, R2 = r * K * 1.2; g.beginPath(); g.moveTo(Math.cos(a) * -R2 + Math.cos(a + Math.PI / 2) * q, Math.sin(a) * -R2 + Math.sin(a + Math.PI / 2) * q); g.lineTo(Math.cos(a) * R2 + Math.cos(a + Math.PI / 2) * q, Math.sin(a) * R2 + Math.sin(a + Math.PI / 2) * q); g.stroke(); }
      g.restore();
    }
    g.beginPath(); g.arc(0, 0, 0.1 * r * K, 0, Math.PI * 2); g.fill();
  },
};

/** couronne dentée (anneau à denture extérieure) autour d'une ouverture de rayon rIn ; roue motrice d'une GearTrain */
export function crownGear({ N = 80, m = 0.0265, rIn, thick = 0.045, mat, screws = 24, S = 1.15 }) {
  const sh = gearShape({ N, m, hole: rIn }), g = new THREE.Group();
  const w = new THREE.Mesh(plate(sh.shape, thick, { S, bevel: 0.004 }), mat); w.castShadow = w.receiveShadow = true; g.add(w);
  for (let i = 0; i < screws; i++) { const a = i * 2 * Math.PI / screws, s = screwHead(0.011, steel()); s.position.set((rIn + 0.025) * Math.cos(a), thick + 0.008, -(rIn + 0.025) * Math.sin(a)); s.rotation.y = a * 3.1; g.add(s); }
  g.userData = { N, m, rp: sh.rp, ra: sh.ra, thick, rIn }; g.name = `couronne N${N}`;
  g.userData.organe = true; g.userData.mecanisme = true; return g;
}

/**
 * Diaphragme : n lames (secteurs) sous la surface, qui reculent le long de leur bissectrice et disparaissent sous la carte.
 * set(k) : 0 fermé, 1 ouvert. Les lames portent la gravure `mat` (UV dans le repère fermé, rayon S).
 */
export function iris({ r, n = 6, mat, thick = 0.016, y = -0.004 }) {
  const group = new THREE.Group(), blades = [];
  for (let i = 0; i < n; i++) {
    const a0 = i * 2 * Math.PI / n + 0.004, a1 = (i + 1) * 2 * Math.PI / n - 0.004, mid = (a0 + a1) / 2, sh = new THREE.Shape();
    sh.moveTo(0.004 * Math.cos(mid), 0.004 * Math.sin(mid));
    for (let k = 0; k <= 24; k++) { const a = a0 + (a1 - a0) * k / 24; sh.lineTo((r + 0.05) * Math.cos(a), (r + 0.05) * Math.sin(a)); }
    const m = new THREE.Mesh(plate(sh, thick, { S: mat.userData?.S ?? 1.15, bevel: 0.002 }), mat); m.castShadow = m.receiveShadow = true;
    const h = new THREE.Group(); h.add(m); h.position.y = y - thick - 0.0015 - (i % 2 ? 0 : thick * 1.1); /* dessus à −1,5 mm : sous la carte, pas de plan commun avec elle */ h.userData.dir = mid; group.add(h); blades.push(h);
  }
  group.userData.set = k => blades.forEach(h => { const d = (r + 0.1) * k, a = h.userData.dir; h.position.x = d * Math.cos(a); h.position.z = -d * Math.sin(a); });
  group.userData.set(0); group.name = 'diaphragme';
  group.userData.organe = true; group.userData.mecanisme = true; return group;
}

/** trappe rectangulaire à deux vantaux qui glissent sous la carte (axe x local) ; set(k) 0 fermée → 1 ouverte */
export function slidingDoors({ w, d, mat, thick = 0.016, y = -0.004 }) {
  const group = new THREE.Group(), leaves = [];
  for (const s of [-1, 1]) {
    // deux vantaux au même niveau, joint de 1 mm : une marche entre eux ferait une arête verticale qui prend le soleil
    // sur toute la longueur (ligne blanche parasite)
    const geo = rbox(w / 2 + 0.04 - 0.0005, thick, d + 0.08, 0.005); geo.translate(s * (w / 4 + 0.02 + 0.00025), 0, 0);
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.position.y = y - thick / 2;
    group.add(m); leaves.push([m, s]);
  }
  group.userData.set = k => leaves.forEach(([m, s]) => { m.position.x = s * (w / 2 + 0.08) * k; }); group.name = 'trappe';
  group.userData.organe = true; group.userData.mecanisme = true; return group;
}

/**
 * rideau : un seul vantail (plaque gravée, sans joint ni marche) qui coulisse sous la carte, comme un obturateur.
 * Il glisse selon le x local : tourne le groupe (rotation.y) pour choisir la direction. Le vantail fait w × d ; il
 * recule de `travel` (par défaut w + 0,04). La carte doit rester au niveau 0 sur toute sa course : c'est le mécanisme
 * à choisir quand le terrain autour du puits est plus bas d'un côté (une grève, un plan d'eau), là où les lames d'un
 * diaphragme dépasseraient. .userData.set(k) : 0 fermé, 1 ouvert.
 */
export function shutter({ r, w, d, mat, thick = 0.012, y = -0.004, S, travel, railMat = steel({ kind: 'linear' }) }) {
  // r : puits rond. La plaque est en D (arrondie à l'arrière, droite à l'avant) : ses coins ne débordent pas de la
  // couronne plate autour du puits quand elle est fermée. Sinon w × d (puits rectangulaire).
  const R0 = r ? r + 0.05 : 0; w = r ? 2 * R0 : w; d = r ? 2 * R0 : d; S = S ?? Math.max(w, d) / 2; travel = travel ?? w + 0.04;
  const g = new THREE.Group(), sh = new THREE.Shape();
  if (r) { sh.moveTo(0, -R0); sh.lineTo(R0, -R0); sh.lineTo(R0, R0); sh.lineTo(0, R0); sh.absarc(0, 0, R0, Math.PI / 2, 3 * Math.PI / 2, false); }
  else [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].forEach(([x, z], i) => i ? sh.lineTo(x, z) : sh.moveTo(x, z));
  const leaf = new THREE.Mesh(plate(sh, thick, { bevel: 0.002, S, curve: 64 }), mat); leaf.castShadow = leaf.receiveShadow = true;
  const y0 = y - thick - 0.004; leaf.position.y = y0; g.add(leaf);
  // deux glissières d'acier sous les bords de la plaque, sur toute la course (cachées sous la carte)
  for (const s of [-1, 1]) { const rail = new THREE.Mesh(rbox(travel + w, 0.008, 0.02, 0.003), railMat); rail.position.set(travel / 2, y0 - 0.004, s * (d / 2 - 0.03)); g.add(rail); }
  g.userData.set = k => { leaf.position.x = travel * k; }; g.name = 'rideau';
  g.userData.organe = true; g.userData.mecanisme = true; return g;
}

/** puits cylindrique ou rectangulaire sous une ouverture de la carte : parois d'acier bleui, fond */
// acier sombre et mat, peu de reflets d'environnement : le fond d'un puits doit rester dans l'ombre
const wellMat = () => metalMat({ color: '#2c3038', tarnish: '#14161a', amount: 0.7, kind: 'linear', anisotropy: 0.15, side: THREE.DoubleSide, envMapIntensity: 0.25 });
export function well({ r, w, d, depth = 3.8, mat = wellMat() }) {
  const g = new THREE.Group();
  if (r) {
    // la paroi s'arrête sous la fente des lames du diaphragme (y < −0,045)
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, depth - 0.045, 96, 1, true), mat); wall.position.y = -depth / 2 - 0.0225; wall.receiveShadow = true; g.add(wall);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(r, 64), mat); floor.rotation.x = -Math.PI / 2; floor.position.y = -depth; g.add(floor);
  } else {
    const geo = new THREE.BoxGeometry(w, depth, d), top = geo.groups[2], idx = Array.from(geo.index.array);
    idx.splice(top.start, top.count); geo.setIndex(idx); geo.clearGroups();          // sans couvercle (face +y retirée de l'index)
    const box = new THREE.Mesh(geo, mat); box.position.y = -depth / 2; box.receiveShadow = true; g.add(box);
  }
  g.name = 'puits'; g.userData.ancre = true; return g;
}

/** crémaillères verticales le long d'un puits rond (angles), dents instanciées */
export function racks({ r, depth = 3.8, angles, m = 0.0265 }) {
  const g = new THREE.Group(), n = Math.floor(depth / (Math.PI * m)), mat = steel({ kind: 'linear' });
  const teeth = new THREE.InstancedMesh(rbox(0.03, m * 1.1, 0.07, 0.004), mat, n * angles.length), M = new THREE.Matrix4(); let k = 0;
  for (const a of angles) {
    const bg = rbox(depth, 0.05, 0.09, 0.006); bg.rotateZ(Math.PI / 2);                  // brossée dans sa longueur
    const b = new THREE.Mesh(bg, mat); b.position.set((r - 0.01) * Math.cos(a), -depth / 2 - 0.05, -(r - 0.01) * Math.sin(a)); b.rotation.y = a; b.castShadow = true; g.add(b);
    for (let i = 0; i < n; i++) { M.makeRotationY(a); M.setPosition((r - 0.045) * Math.cos(a), -depth - 0.05 + (i + 0.5) * Math.PI * m, -(r - 0.045) * Math.sin(a)); teeth.setMatrixAt(k++, M); }
  }
  teeth.castShadow = true; g.add(teeth); g.name = 'crémaillères'; return g;
}
/** pignons du plateau qui roulent sur les crémaillères ; set(dy) : déplacement vertical du plateau → rotation */
export function rackPinions({ r, angles, m = 0.0265, parent, y = -0.1 }) {
  const rp = m * 6, list = angles.map(a => {
    const holder = new THREE.Group(); holder.rotation.y = a; holder.position.y = y; holder.userData.organe = true; holder.userData.mecanisme = true; parent.add(holder);
    const axis = new THREE.Group(); axis.position.x = r - 0.08 - rp; axis.rotation.x = Math.PI / 2; holder.add(axis);
    const p = gear({ N: 12, m, thick: 0.06, mat: steel(), axle: false }); p.position.y = -0.03; axis.add(p);
    const arm = new THREE.Mesh(rbox(r * 0.6, 0.05, 0.05, 0.008), bluedSteel()); arm.position.set(r * 0.55, 0.05, 0); arm.castShadow = true; holder.add(arm);
    return p;
  });
  (parent.userData.moteur ||= []).push(...list.map(p => p.parent.parent));   // le plateau est mené par ses pignons
  return { set: dy => list.forEach(p => { p.rotation.y = dy / rp; }) };
}

/**
 * Régulateur à boules (Watt) : axe vertical, deux bras articulés et leurs boules, manchon coulissant.
 * set(angle, k) : rotation de l'axe et écartement des bras (0 au repos, 1 grande vitesse). Posé sur y = 0, hauteur h.
 */
export function governor({ h = 0.24, mat = brass(), steelMat = steel(), ball = gilt() } = {}) {
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin); g.name = 'régulateur';
  const m = (geo, mt, p = spin) => { const o = new THREE.Mesh(geo, mt); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const base = m(new THREE.CylinderGeometry(0.035, 0.045, 0.02, 32), mat, g); base.position.y = 0.01;
  m(new THREE.CylinderGeometry(0.005, 0.005, h, 12), steelMat).position.y = h / 2 + 0.02;
  m(new THREE.SphereGeometry(0.009, 16, 8), mat).position.y = h + 0.02;
  const L = h * 0.42, top = h + 0.005, arms = [], sleeve = m(new THREE.CylinderGeometry(0.011, 0.011, 0.025, 16), mat);
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 0.008, top, 0); spin.add(piv);
    const arm = m(new THREE.CylinderGeometry(0.0025, 0.0025, L, 8), steelMat, piv); arm.position.y = -L / 2;
    const b = m(new THREE.SphereGeometry(0.02, 20, 12), ball, piv); b.position.y = -L;
    const link = new THREE.Group(); spin.add(link); const lk = m(new THREE.CylinderGeometry(0.002, 0.002, L * 0.55, 6), steelMat, link);
    arms.push({ piv, s, link, lk });
  }
  g.userData.set = (angle, k) => {
    spin.rotation.y = angle; const a = 0.25 + 0.75 * clamp(k), l = L * 0.55;   // a : angle des bras avec l'axe
    let ys = top;
    for (const { piv, s, link, lk } of arms) {
      piv.rotation.z = s * a;                                                    // le bras s'écarte vers son côté
      const mx = s * (0.008 + Math.sin(a) * L * 0.5), my = top - Math.cos(a) * L * 0.5, px = s * 0.011;
      ys = my - Math.sqrt(Math.max(1e-6, l * l - (mx - px) ** 2));               // le manchon suit les biellettes
      const vx = mx - px, vy = my - ys;
      link.position.set((mx + px) / 2, (my + ys) / 2, 0); lk.rotation.z = Math.atan2(-vx, vy);
    }
    sleeve.position.y = ys;
  };
  g.userData.set(0, 0);
  g.userData.organe = true; g.userData.mecanisme = true; return g;
}

/**
 * Balancier spiral sous un pont d'acier vissé (le cœur d'une montre) : la roue oscille autour de son axe.
 * set(phase) : phase 0..1 d'une oscillation complète. Posé sur y = 0.
 */
export function balance({ r = 0.12, mat = gilt(), bridgeMat = steel({ kind: 'linear' }), spring = steel() } = {}) {
  const g = new THREE.Group(); g.name = 'balancier';
  const m = (geo, mt, p = g) => { const o = new THREE.Mesh(geo, mt); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const wheel = new THREE.Group(); wheel.position.y = 0.035; g.add(wheel);
  const rim = m(new THREE.TorusGeometry(r, 0.006, 10, 96), mat, wheel); rim.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) { const sp = m(new THREE.BoxGeometry(r * 2, 0.004, 0.007), mat, wheel); sp.rotation.y = i * Math.PI / 3; }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, sc = m(new THREE.CylinderGeometry(0.004, 0.004, 0.008, 10), mat, wheel); sc.position.set((r + 0.007) * Math.cos(a), 0, (r + 0.007) * Math.sin(a)); sc.rotation.z = Math.PI / 2; sc.rotation.y = -a; }
  // spiral : courbe plate d'Archimède
  const pts = []; for (let i = 0; i <= 400; i++) { const a = i / 400 * Math.PI * 2 * 9, rr = 0.008 + (r * 0.55) * i / 400; pts.push(new THREE.Vector3(rr * Math.cos(a), 0.01, rr * Math.sin(a))); }
  m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 800, 0.0012, 5), spring, wheel);
  m(new THREE.CylinderGeometry(0.004, 0.004, 0.064, 16), steel(), wheel).position.y = -0.003;   // l'axe s'arrête au socle
  // pont : barre coudée vissée de part et d'autre, chaton et rubis au-dessus de l'axe
  const L = r * 2 + 0.16, bar = m(rbox(L, 0.012, 0.045, 0.004), bridgeMat); bar.position.y = 0.068;
  for (const s of [-1, 1]) {
    const foot = m(rbox(0.045, 0.068, 0.045, 0.006), bridgeMat); foot.position.set(s * (L / 2 - 0.0225), 0.034, 0);
    const sh = screwHead(0.009, steel()); sh.position.set(s * (L / 2 - 0.0225), 0.074, 0); g.add(sh);
  }
  m(new THREE.CylinderGeometry(0.012, 0.012, 0.006, 24), gilt()).position.y = 0.077;
  m(new THREE.SphereGeometry(0.006, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), RUBY()).position.y = 0.08;
  g.userData.set = phase => { wheel.rotation.y = Math.sin(phase * Math.PI * 2) * 2.4; };
  g.userData.organe = true; g.userData.mecanisme = true; return g;
}

// ═══════════════ mouvements intermittents, vis, vérins : ce qui assemble un monument pièce à pièce ═══════════════

/**
 * Croix de Malte (mécanisme de Genève) : la manivelle tourne d'un mouvement continu (u tours), l'étoile à n fentes
 * avance d'un cran (2π/n) à chaque tour puis reste verrouillée. genevaSteps(u, n) : nombre de crans franchis, continu
 * (palier, montée douce, palier) : c'est l'horloge d'un assemblage « étage par étage ». Le cran se fait pendant
 * (π − 2π/n)/2π du tour (n = 6 : un tiers du tour), centré sur la demi-tour.
 */
export function genevaAngle(u, n = 6) {
  const k = Math.floor(u), al = 2 * Math.PI * (u - k - 0.5), lim = Math.PI / 2 - Math.PI / n, s = Math.sin(Math.PI / n);
  let g;
  if (al <= -lim) g = Math.PI / n; else if (al >= lim) g = -Math.PI / n;
  else { g = Math.atan2(s * Math.sin(al), s * Math.cos(al) - 1) - Math.PI; g = Math.atan2(Math.sin(g), Math.cos(g)); }
  return -k * 2 * Math.PI / n + g;                                // l'étoile tourne en sens inverse de la manivelle
}
export const genevaSteps = (u, n = 6) => (-genevaAngle(u, n) + Math.PI / n) / (2 * Math.PI / n);

/**
 * Croix de Malte complète, posée à plat sur y = 0 : manivelle (disque de verrouillage échancré, bras, doigt) à l'origine,
 * étoile à n fentes à x = C. set(u) : u tours de manivelle. .userData : { C, n, driver, star }.
 */
export function genevaDrive({ n = 6, C = 0.3, thick = 0.02, mat = steel(), starMat = bluedSteel(), pinMat = gilt() } = {}) {
  const g = new THREE.Group(); g.name = 'croix de Malte';
  const Rc = C * Math.sin(Math.PI / n), Rs = C * Math.cos(Math.PI / n), w = Math.max(0.006, Rc * 0.09), rl = Rs * 0.62;
  // étoile : fentes radiales, arcs concaves où vient s'appuyer le disque de verrouillage
  const st = new THREE.Shape(), arcR = rl + 0.004, cut = (phi, cx, cy, R) => {
    const ux = Math.cos(phi), uy = Math.sin(phi), b = ux * cx + uy * cy, c2 = cx * cx + cy * cy - R * R, disc = b * b - c2;
    if (disc < 0) return Infinity; const r = b - Math.sqrt(disc); return r > 0 ? r : Infinity;   // seulement devant (sinon le disque déborde du côté opposé)
  };
  const rin = C - Rc - w * 0.2, first = []; let started = false;
  const P = (x, y) => { if (!started) { st.moveTo(x, y); started = true; first.push(x, y); } else st.lineTo(x, y); };
  const sw = Math.asin(w / Rs);
  for (let i = 0; i < n; i++) {
    const th = Math.PI + i * 2 * Math.PI / n, ex = Math.cos(th), ey = Math.sin(th), nx = -ey, ny = ex, L = Math.sqrt(Rs * Rs - w * w);
    P(ex * L - nx * w, ey * L - ny * w); P(ex * rin - nx * w, ey * rin - ny * w);
    for (let k = 1; k < 8; k++) { const p = k / 8 * Math.PI; P(ex * rin - nx * w * Math.cos(p) - ex * w * Math.sin(p), ey * rin - ny * w * Math.cos(p) - ey * w * Math.sin(p)); }
    P(ex * rin + nx * w, ey * rin + ny * w); P(ex * L + nx * w, ey * L + ny * w);
    const a0 = th + sw, a1 = th + 2 * Math.PI / n - sw, mid = th + Math.PI / n, cx = C * Math.cos(mid), cy = C * Math.sin(mid);
    for (let k = 0; k <= 24; k++) { const phi = a0 + (a1 - a0) * k / 24, r = Math.min(Rs, cut(phi, cx, cy, arcR)); P(r * Math.cos(phi), r * Math.sin(phi)); }
  }
  st.holes.push(circlePath(0.008, 24));
  const star = new THREE.Group(); star.position.x = C; g.add(star);
  const sm = new THREE.Mesh(plate(st, thick, { bevel: 0.0015, S: Rs, curve: 24 }), starMat); sm.castShadow = sm.receiveShadow = true; star.add(sm);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, thick + 0.012, 24), mat); hub.position.y = (thick + 0.012) / 2; hub.castShadow = true; star.add(hub);
  // manivelle : disque de verrouillage échancré en face du doigt (l'étoile y passe pendant le cran), bras, doigt
  const driver = new THREE.Group(); g.add(driver);
  const ds = new THREE.Shape(), clr = Rs + 0.006;
  for (let k = 0; k <= 96; k++) { const phi = k / 96 * Math.PI * 2, r = Math.min(rl, cut(phi, C, 0, clr)); k ? ds.lineTo(r * Math.cos(phi), r * Math.sin(phi)) : ds.moveTo(r * Math.cos(phi), r * Math.sin(phi)); }
  const dm = new THREE.Mesh(plate(ds, thick, { bevel: 0.0015, S: rl, curve: 24 }), mat); dm.castShadow = dm.receiveShadow = true; dm.position.y = 0; driver.add(dm);
  const arm = new THREE.Mesh(rbox(Rc + 0.02, thick * 0.6, w * 2.6, 0.003), mat); arm.position.set((Rc + 0.02) / 2 - 0.01, thick + thick * 0.3, 0); arm.castShadow = true; driver.add(arm);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.85, w * 0.85, thick * 1.6, 20), pinMat); pin.position.set(Rc, thick * 0.6, 0); pin.castShadow = true; driver.add(pin);
  const cap = screwHead(0.009, steel()); cap.position.y = thick * 1.6; driver.add(cap);
  // les pièces tournent dans le plan : en local, l'étoile démarre fente 0 vers la manivelle (angle π)
  g.userData = { C, n, driver, star, Rc, Rs };
  g.userData.set = u => { driver.rotation.y = 2 * Math.PI * (u - 0.5); star.rotation.y = genevaAngle(u, n); };
  g.userData.set(0);
  g.userData.organe = true; g.userData.mecanisme = true; return g;
}

/**
 * Vis-mère (tige filetée) verticale de hauteur h, filet hélicoïdal de pas `pitch`, posée sur y = 0.
 * set(lift) : la tige tourne de 2π·lift/pitch (l'écrou qui la chevauche monte de lift).
 */
export function leadScrew({ r = 0.012, h = 0.5, pitch = 0.012, mat = steel({ kind: 'linear' }), seg = 20 } = {}) {
  const g = new THREE.Group(); g.name = 'vis-mère';
  const core = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.78, h, 24), mat); core.position.y = h / 2; core.castShadow = core.receiveShadow = true; g.add(core);
  const turns = h / pitch, pts = [];
  for (let i = 0; i <= turns * seg; i++) { const a = i / seg * Math.PI * 2; pts.push(new THREE.Vector3(r * 0.86 * Math.cos(a), i / seg * pitch, -r * 0.86 * Math.sin(a))); }
  const thread = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.ceil(turns * seg), r * 0.2, 6), mat); thread.castShadow = true; g.add(thread);
  g.userData = { pitch, h }; g.userData.set = lift => { g.rotation.y = 2 * Math.PI * lift / pitch; };
  g.userData.organe = true; g.userData.mecanisme = true; return g;
}

/**
 * Vérin télescopique entre deux points du repère de son parent : set(a, b), a et b des Vector3.
 * dMin, dMax : écartements extrêmes des œils. Corps, fourreaux (autant que la course l'exige) et tige mesurent
 * chacun ≈ 0,9·dMin : rien ne dépasse jamais par l'arrière du corps. (Forme ancienne { len, rodLen } acceptée.)
 */
const _up = new THREE.Vector3(0, 1, 0), _dv = new THREE.Vector3();
export function jack({ dMin, dMax, len, rodLen, r = 0.0045, mat = steel({ kind: 'linear' }), rodMat = steel(), eyeMat = bluedSteel() } = {}) {
  // course de dMin à dMax (distance entre les deux œils). Ancienne forme { len, rodLen } : convertie.
  if (dMin == null) { dMin = len / 0.88; dMax = Math.max(dMin, len + rodLen * 0.85); }
  const L = dMin * 0.88, R = dMin * 0.9, ov = 0.12 * L, span = Math.max(1e-6, dMax - dMin);
  // télescopique : autant de fourreaux que la course l'exige ; aucune pièce ne sort jamais par l'arrière du corps
  const n = Math.max(1, Math.ceil(span / (0.67 * dMin)));
  const g = new THREE.Group(); g.name = 'vérin';
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 16), mat); body.position.y = L / 2; body.castShadow = true; g.add(body);
  const collarGeo = rr => new THREE.CylinderGeometry(rr * 1.25, rr * 1.25, rr * 1.2, 16);
  const collar = new THREE.Mesh(collarGeo(r), eyeMat); collar.position.y = L - r * 0.6; g.add(collar);
  const sleeves = []; for (let i = 1; i < n; i++) {
    const rr = r * (1 - 0.4 * i / n), sl = new THREE.Group(); g.add(sl);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, L, 16), rodMat); m.position.y = L / 2; m.castShadow = true; sl.add(m);
    const c = new THREE.Mesh(collarGeo(rr), eyeMat); c.position.y = L - rr * 0.6; sl.add(c); sleeves.push(sl);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, R, 12), rodMat); rod.castShadow = true; g.add(rod);
  const eye = new THREE.SphereGeometry(r * 1.15, 12, 8), e0 = new THREE.Mesh(eye, eyeMat), e1 = new THREE.Mesh(eye, eyeMat); g.add(e0, e1);
  e0.userData.range = e1.userData.range = true;            // les œils se logent dans leurs chapes (contact voulu)
  g.userData.eyes = [e0, e1];
  g.userData.set = (a, b) => {
    _dv.subVectors(b, a); const d = _dv.length(), x = Math.max(0, d - dMin);
    g.position.copy(a); g.quaternion.setFromUnitVectors(_up, _dv.normalize());
    sleeves.forEach((sl, i) => { sl.position.y = x * (i + 1) / n; });
    rod.position.y = d - R / 2; e1.position.y = d;
  };
  g.userData.organe = true; g.userData.mecanisme = true; return g;
}

/**
 * Coupole « en parapluie » : n fuseaux d'un tronc de cône (rayon r0 en bas, r1 en haut, hauteur h), chacun articulé
 * sur le bord de sa base. Ouverts (k = 0), ils se tiennent droits en couronne (une tulipe : `from` = −φ par défaut, ou
 * un angle de bascule vers l'extérieur, en radians, négatif) ; un manchon monte sur une vis-mère centrale et, par n
 * vérins, les rabat jusqu'à fermer la coupole (k = 1). Le groupe se pose sur y = 0. matFor(a) : matière du fuseau
 * d'angle a (rad, 0 = +x/est) ; uv : échelle des UV d'un fuseau. .userData.set(k) ; .userData.top : hauteur du sommet de la vis.
 */
export function umbrella({ r0, r1, h, n = 16, matFor, from, uv = [1, 1], screwMat = steel({ kind: 'linear' }) } = {}) {
  const g = new THREE.Group(); g.name = 'coupole en parapluie';
  const phi = Math.atan2(r0 - r1, h), slant = Math.hypot(r0 - r1, h), gores = [];
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * Math.PI * 2, piv = new THREE.Group(); piv.rotation.y = a; piv.position.set(r0 * Math.cos(a), 0, -r0 * Math.sin(a)); g.add(piv);
    const fold = new THREE.Group(); piv.add(fold); fold.name = 'fuseau';
    const geo = new THREE.CylinderGeometry(r1, r0, h, 12, 4, true, Math.PI / 2 - Math.PI / n + 0.002, 2 * Math.PI / n - 0.004);
    geo.translate(-r0, h / 2, 0); uvScale(geo, uv[0], uv[1]);
    const m = new THREE.Mesh(geo, matFor(a)); m.castShadow = m.receiveShadow = true; fold.add(m);
    // charnière : un petit cylindre d'acier le long du bord de base
    const hg = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 2 * r0 * Math.sin(Math.PI / n) * 0.8, 8), screwMat); hg.rotation.x = Math.PI / 2; g.add(hg); hg.position.copy(piv.position); hg.rotation.z = 0; hg.rotation.order = 'YXZ'; hg.rotation.y = a;
    const anchor = new THREE.Object3D(); anchor.position.set(-0.45 * slant * Math.sin(phi) - 0.004, 0.45 * h, 0); fold.add(anchor);
    gores.push({ fold, anchor });
  }
  // vis centrale, manchon et vérins (cachés dans la coupole fermée)
  const scr = leadScrew({ r: Math.max(0.006, r1 * 0.12), h: h * 0.92, pitch: 0.01, mat: screwMat }); g.add(scr);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(r1 * 0.3, r1 * 0.3, 0.018, 24), bluedSteel()); collar.castShadow = true; g.add(collar);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), jacks = [];
  // longueurs du vérin : corps un peu plus court que l'écart fermé, tige assez longue pour l'écart ouvert
  const span = k => { g.userData.set(k); return A.distanceTo(B); };
  g.userData.set = k => {
    k = clamp(k); const tilt = (from ?? -phi) * (1 - k);
    gores.forEach(({ fold }) => { fold.rotation.z = tilt; });
    const yc = lerp(h * 0.12, h * 0.5, k); collar.position.y = yc; scr.userData.set(yc);
    g.updateWorldMatrix(true, true);          // parents compris : worldToLocal les met à jour, l'ancre doit suivre le même repère
    gores.forEach(({ anchor }, i) => { A.set(0, yc, 0); B.setFromMatrixPosition(anchor.matrixWorld); g.worldToLocal(B);
      const a = (i + 0.5) / n * Math.PI * 2; A.x += r1 * 0.3 * Math.cos(a); A.z -= r1 * 0.3 * Math.sin(a); jacks[i]?.userData.set(A, B); });
  };
  let dMin = Infinity, dMax = 0; for (let i = 0; i <= 8; i++) { const d = span(i / 8); dMin = Math.min(dMin, d); dMax = Math.max(dMax, d); }
  gores.forEach(() => { const j = jack({ dMin, dMax, r: Math.max(0.0025, r0 * 0.008) }); g.add(j); jacks.push(j); });
  g.userData.top = h * 0.92; g.userData.screw = scr; g.userData.set(1);
  g.userData.organe = true; g.userData.mecanisme = true; return g;
}

/**
 * Vérin posé entre un point fixe A (repère de `parent`) et une pièce mobile (un Object3D `anchor` qui la suit).
 * pose(k) met le mécanisme dans l'état k (0..1) : on mesure l'écart sur toute la course pour dimensionner corps et tige.
 * Renvoie { jack, update() } : appeler update() après avoir posé la pièce, à chaque image.
 */
export function jackBetween(parent, A, anchor, pose, { r = 0.004, samples = 9, ...o } = {}) {
  const B = new THREE.Vector3(), at = () => { parent.updateWorldMatrix(true, true); B.setFromMatrixPosition(anchor.matrixWorld); parent.worldToLocal(B); return B; };
  let dMin = Infinity, dMax = 0;
  for (let i = 0; i < samples; i++) { pose(i / (samples - 1)); const d = at().distanceTo(A); dMin = Math.min(dMin, d); dMax = Math.max(dMax, d); }
  const j = jack({ dMin, dMax, r, ...o }); parent.add(j);
  j.userData.eyes[1].userData.range = [anchor.parent];
  (anchor.userData.moteur ||= []).push(j);   // la pièce menée déclare son vérin (contrôle de causalité)   // l'œil haut se loge dans la chape de la pièce menée
  return { jack: j, update: () => j.userData.set(A, at()) };
}
