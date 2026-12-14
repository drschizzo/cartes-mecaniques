// Mécanique : engrenages à développante, chaînes cinématiques exactes, diaphragmes, trappes, puits, crémaillères,
// laiton gravé. Tout mouvement mécanique dérive d'un angle moteur : les dents s'engrènent vraiment.
import * as THREE from 'three/webgpu';
import { clamp, lerp, smooth } from './temps.js';
import { metalMaps, steel, bluedSteel, oldBrass, canvas, canvasTex } from './matieres.js';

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
  }
  g.userData = { N, m, rp, ra, thick };
  return g;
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
  g.userData = { N, m, rp: sh.rp, ra: sh.ra, thick };
  return g;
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
    const h = new THREE.Group(); h.add(m); h.position.y = y - thick - (i % 2 ? 0 : thick * 1.1); h.userData.dir = mid; group.add(h); blades.push(h);
  }
  group.userData.set = k => blades.forEach(h => { const d = (r + 0.1) * k, a = h.userData.dir; h.position.x = d * Math.cos(a); h.position.z = -d * Math.sin(a); });
  group.userData.set(0);
  return group;
}

/** trappe rectangulaire à deux vantaux qui glissent sous la carte (axe x local) ; set(k) 0 fermée → 1 ouverte */
export function slidingDoors({ w, d, mat, thick = 0.016, y = -0.004 }) {
  const group = new THREE.Group(), leaves = [];
  for (const s of [-1, 1]) {
    const geo = new THREE.BoxGeometry(w / 2 + 0.04, thick, d + 0.08); geo.translate(s * (w / 4 + 0.02), 0, 0);
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.position.y = y - thick / 2 - (s > 0 ? thick * 1.1 : 0);
    group.add(m); leaves.push([m, s]);
  }
  group.userData.set = k => leaves.forEach(([m, s]) => { m.position.x = s * (w / 2 + 0.08) * k; });
  return group;
}

/** puits cylindrique ou rectangulaire sous une ouverture de la carte : parois d'acier bleui, fond */
export function well({ r, w, d, depth = 3.8, mat = bluedSteel({ kind: 'linear', side: THREE.DoubleSide }) }) {
  const g = new THREE.Group();
  if (r) {
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, depth, 96, 1, true), mat); wall.position.y = -depth / 2; wall.receiveShadow = true; g.add(wall);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(r, 64), mat); floor.rotation.x = -Math.PI / 2; floor.position.y = -depth; g.add(floor);
  } else {
    const geo = new THREE.BoxGeometry(w, depth, d), top = geo.groups[2], idx = Array.from(geo.index.array);
    idx.splice(top.start, top.count); geo.setIndex(idx); geo.clearGroups();          // sans couvercle (face +y retirée de l'index)
    const box = new THREE.Mesh(geo, mat); box.position.y = -depth / 2; box.receiveShadow = true; g.add(box);
  }
  return g;
}

/** crémaillères verticales le long d'un puits rond (angles), dents instanciées */
export function racks({ r, depth = 3.8, angles, m = 0.0265 }) {
  const g = new THREE.Group(), n = Math.floor(depth / (Math.PI * m)), mat = steel({ kind: 'linear' });
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, m * 1.1, 0.07), mat, n * angles.length), M = new THREE.Matrix4(); let k = 0;
  for (const a of angles) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, depth, 0.09), mat); b.position.set((r - 0.01) * Math.cos(a), -depth / 2, -(r - 0.01) * Math.sin(a)); b.rotation.y = a; b.castShadow = true; g.add(b);
    for (let i = 0; i < n; i++) { M.makeRotationY(a); M.setPosition((r - 0.045) * Math.cos(a), -depth + (i + 0.5) * Math.PI * m, -(r - 0.045) * Math.sin(a)); teeth.setMatrixAt(k++, M); }
  }
  teeth.castShadow = true; g.add(teeth); return g;
}
/** pignons du plateau qui roulent sur les crémaillères ; set(dy) : déplacement vertical du plateau → rotation */
export function rackPinions({ r, angles, m = 0.0265, parent, y = -0.1 }) {
  const rp = m * 6, list = angles.map(a => {
    const holder = new THREE.Group(); holder.rotation.y = a; holder.position.y = y; parent.add(holder);
    const axis = new THREE.Group(); axis.position.x = r - 0.08 - rp; axis.rotation.x = Math.PI / 2; holder.add(axis);
    const p = gear({ N: 12, m, thick: 0.06, mat: steel(), axle: false }); p.position.y = -0.03; axis.add(p);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(r * 0.6, 0.05, 0.05), bluedSteel()); arm.position.set(r * 0.55, 0.05, 0); arm.castShadow = true; holder.add(arm);
    return p;
  });
  return { set: dy => list.forEach(p => { p.rotation.y = dy / rp; }) };
}
