// Moteur « cartes mécaniques » : un lieu réel se lève d'une carte en relief, porté par des mécanismes d'horlogerie.
// Rendu temps réel Three.js (WebGL2), matériaux physiques et textures procédurales, post-production cinéma.
// Règle d'or : renderAt(t) est pur et déterministe (t modulo D) : capture image par image et boucle parfaite.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE, mergeGeometries };

export const VERSION = '0.1.0';

// ───────────────────────────── temps ─────────────────────────────
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
export const smoother = k => { k = clamp(k); return k * k * k * (k * (k * 6 - 15) + 10); };
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const ease = (t, a, b) => smoother(prog(t, a, b));
export const mod = (a, n) => ((a % n) + n) % n;
/** ressort amorti : 0 → 1 sur [a,b] avec un léger dépassement mécanique */
export const spring = (t, a, b, wobble = 2.5) => {
  const k = prog(t, a, b); if (k <= 0) return 0; if (k >= 1) return 1;
  return 1 - Math.cos(k * Math.PI * wobble) * Math.exp(-k * 5) * (1 - k);
};
/** images-clés : [[t, v], ...], v nombre ou tableau, chaque segment adouci (arrêt à chaque clé) */
export function track(keys, t, e = smoother) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) { const k = e((t - t0) / (t1 - t0)); return Array.isArray(v0) ? v0.map((x, j) => lerp(x, v1[j], k)) : lerp(v0, v1, k); }
  }
  return keys[keys.length - 1][1];
}
/** spline de Catmull-Rom périodique en temps (vitesse continue, sans arrêt aux clés) ; la dernière clé doit être à t = D */
export function loopSpline(keys, t, D) {
  t = mod(t, D); const n = keys.length - 1;           // keys[n] = keys[0] décalée de D
  let i = 0; while (i < n - 1 && t > keys[i + 1][0]) i++;
  const K = j => { const q = mod(j, n); const off = Math.floor(j / n) * D; return [keys[q][0] + off, keys[q][1]]; };
  const [t0, p0] = K(i - 1), [t1, p1] = K(i), [t2, p2] = K(i + 1), [t3, p3] = K(i + 2);
  const h = t2 - t1, s = (t - t1) / h, s2 = s * s, s3 = s2 * s;
  return p1.map((_, j) => {
    const m1 = (p2[j] - p0[j]) / (t2 - t0) * h, m2 = (p3[j] - p1[j]) / (t3 - t1) * h;
    return (2 * s3 - 3 * s2 + 1) * p1[j] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * p2[j] + (s3 - s2) * m2;
  });
}

// ─────────────────────── aléatoire et bruit (construction) ───────────────────────
let _seed = 1;
export function seed(n) { _seed = n >>> 0 || 1; }
export function rnd() { _seed = (_seed + 0x6D2B79F5) >>> 0; let t = _seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const R = (a, b) => a + (b - a) * rnd();
export const pick = arr => arr[Math.floor(rnd() * arr.length)];
function h2(x, y, s) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 1, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, o = 5, s = 0) { let f = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { f += a * vnoise(x, y, s + i * 17); n += a; x = x * 2.03 + 1.7; y = y * 2.03 - 0.9; a *= 0.5; } return f / n; }
export function ridged(x, y, o = 5, s = 0) { let f = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(2 * vnoise(x, y, s + i * 31) - 1); f += a * v * v; n += a; x = x * 2.1 + 3.1; y = y * 2.1 - 1.3; a *= 0.5; } return f / n; }

// ───────────────────────────── textures procédurales ─────────────────────────────
export let ANISO = 8;
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
/** remplit une texture pixel par pixel : fn(u, v, x, y) → [r, g, b] en 0..1 */
export function pixelTex(w, h, fn, { srgb = false, wrap = THREE.RepeatWrapping, draw } = {}) {
  const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = fn(x / w, y / h, x, y), i = (y * w + x) * 4;
    d[i] = clamp(p[0]) * 255; d[i + 1] = clamp(p[1]) * 255; d[i + 2] = clamp(p[2]) * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (draw) draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = wrap; t.anisotropy = ANISO; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
const hex = c => { const v = new THREE.Color(c); return [v.r, v.g, v.b]; };       // composantes sRGB (Color en espace de travail : on convertit)
const srgb = c => { const v = new THREE.Color(c).convertLinearToSRGB(); return [v.r, v.g, v.b]; };
export const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/** métal brossé circulairement (engrenages, disques) : UV = position / (2·S) + 0,5. Renvoie { map, rough, aniso } */
const _metalCache = {};
export function metalMaps(kind = 'circular', base = '#c9a258', tarnish = '#6b5a35', amount = 0.5, size = 1024) {
  const key = kind + base + tarnish + amount + size; if (_metalCache[key]) return _metalCache[key];
  const B = srgb(base), T = srgb(tarnish);
  const map = pixelTex(size, size, (u, v) => {
    const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y);
    const blot = smooth((fbm(u * 6, v * 6, 5, 3) - 0.52) * 4) * amount;
    const fine = fbm(u * 60, v * 60, 3, 9) * 0.08;
    let c = mix3(B, T, blot * 0.8); c = c.map(q => q * (0.94 + fine));
    if (kind === 'circular') { const ring = vnoise(r * 900, 0.5, 4); c = c.map(q => q * (0.97 + ring * 0.05)); }
    return c;
  }, { srgb: true });
  const rough = pixelTex(size, size, (u, v) => {
    const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y), a = Math.atan2(y, x);
    const streak = kind === 'circular' ? vnoise(r * 700, a * 3, 5) * 0.6 + vnoise(r * 2600, a * 9, 6) * 0.4 : vnoise(u * 3, v * 1400, 5) * 0.6 + vnoise(u * 9, v * 4000, 6) * 0.4;
    const blot = smooth((fbm(u * 6, v * 6, 5, 3) - 0.52) * 4) * amount;
    const smudge = fbm(u * 3 + 4, v * 3, 4, 12);
    const g = 0.2 + streak * 0.16 + blot * 0.22 + smudge * 0.08;
    return [1, g, 1];
  });
  const aniso = pixelTex(size, size, (u, v) => {
    if (kind !== 'circular') return [1, 0.5, 1];
    const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y) || 1e-6;
    return [(-y / r) * 0.5 + 0.5, (x / r) * 0.5 + 0.5, 1];
  }, { wrap: THREE.ClampToEdgeWrapping });
  aniso.generateMipmaps = false; aniso.minFilter = THREE.LinearFilter;
  return (_metalCache[key] = { map, rough, aniso });
}

export function metalMat({ color = '#c9a258', tarnish = '#6b5a35', amount = 0.5, kind = 'circular', anisotropy = 0.7, roughness = 1, envBoost = 1, ...o } = {}) {
  const m = metalMaps(kind, color, tarnish, amount);
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: m.map, metalness: 1, roughness, roughnessMap: m.rough,
    anisotropy, anisotropyMap: kind === 'circular' ? m.aniso : null, anisotropyRotation: kind === 'circular' ? 0 : Math.PI / 2,
    envMapIntensity: envBoost, ...o,
  });
}
export const brass = (o = {}) => metalMat({ color: '#d9ad5f', tarnish: '#77603a', amount: 0.45, ...o });
export const oldBrass = (o = {}) => metalMat({ color: '#b98d4a', tarnish: '#4f4429', amount: 0.75, ...o });
export const copper = (o = {}) => metalMat({ color: '#d98b62', tarnish: '#5b6e55', amount: 0.55, ...o });
export const steel = (o = {}) => metalMat({ color: '#8f949a', tarnish: '#4a4640', amount: 0.35, ...o });
export const bluedSteel = (o = {}) => metalMat({ color: '#3a4250', tarnish: '#1e2228', amount: 0.4, anisotropy: 0.4, ...o });
export const bronze = (o = {}) => metalMat({ color: '#a8743e', tarnish: '#3f5a4a', amount: 0.7, anisotropy: 0.2, ...o });

/** marbre blanc veiné (Carrare / San Giuliano), avec un appareil de pierres en relief optionnel */
export function marbleMat({ color = '#ece6da', vein = '#8f8a84', courses = 0, blocks = 0, rough = 0.42, repeat = [1, 1] } = {}) {
  const C = srgb(color), V = srgb(vein), S = 1024;
  const joint = (u, v) => {
    if (!courses) return 0;
    const cv = v * courses, row = Math.floor(cv), fv = cv - row;
    const cu = u * blocks + (row % 2) * 0.5 + vnoise(row, 1, 7) * 0.3, fu = cu - Math.floor(cu);
    const dj = Math.min(fv, 1 - fv) / courses * 60, du = Math.min(fu, 1 - fu) / blocks * 60 * (blocks / courses);
    return 1 - smooth(Math.min(dj, du) * 2.2);
  };
  const map = pixelTex(S, S, (u, v) => {
    const w = fbm(u * 3, v * 3, 6, 21), vv = Math.abs(Math.sin((u * 4 + v * 7 + w * 5) * 3.1));
    const veins = Math.pow(1 - vv, 18) * 0.7 + Math.pow(1 - Math.abs(Math.sin((u * 9 - v * 3 + fbm(u * 8, v * 8, 5, 4) * 4) * 4)), 40) * 0.35;
    const cloud = fbm(u * 5, v * 5, 5, 33);
    const blockTint = courses ? (vnoise(Math.floor(u * blocks + 0.5 * (Math.floor(v * courses) % 2)), Math.floor(v * courses), 13) - 0.5) * 0.06 : 0;
    let c = mix3(C, V, clamp(veins)); c = c.map(q => q * (0.95 + cloud * 0.08 + blockTint));
    const j = joint(u, v); c = c.map(q => q * (1 - j * 0.35));
    return c;
  }, { srgb: true });
  const bump = pixelTex(S, S, (u, v) => { const j = joint(u, v); const g = 0.7 - j * 0.6 + fbm(u * 40, v * 40, 3, 2) * 0.08; return [g, g, g]; });
  const rmap = pixelTex(S, S, (u, v) => { const j = joint(u, v); return [1, rough + fbm(u * 10, v * 10, 4, 8) * 0.18 + j * 0.25, 1]; });
  for (const t of [map, bump, rmap]) t.repeat.set(...repeat);
  return new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.2, roughness: 1, roughnessMap: rmap, sheen: 0.15, sheenRoughness: 0.8, sheenColor: new THREE.Color('#fff4e6') });
}

/** bois (noyer) : veinage */
export function woodMat({ color = '#5a3a22', dark = '#2c1a0e', repeat = [1, 1], rough = 0.5, clearcoat = 0.35 } = {}) {
  const C = srgb(color), K = srgb(dark), S = 1024;
  const grain = (u, v) => { const w = fbm(u * 2, v * 18, 5, 41); const g = Math.sin((v * 40 + w * 9) * Math.PI); return 0.5 + 0.5 * g; };
  const map = pixelTex(S, S, (u, v) => { const g = grain(u, v), f = vnoise(u * 400, v * 8, 3); return mix3(C, K, clamp(Math.pow(g, 3) * 0.7 + f * 0.25)); }, { srgb: true });
  const bump = pixelTex(S, S, (u, v) => { const g = grain(u, v) * 0.3 + vnoise(u * 500, v * 6, 5) * 0.7; return [g, g, g]; });
  for (const t of [map, bump]) t.repeat.set(...repeat);
  return new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 0.6, roughness: rough, clearcoat, clearcoatRoughness: 0.35 });
}

/** feutre (pelouse de la place, fond des écrins) */
export function feltMat(color = '#3f5a2c') {
  const C = srgb(color);
  const map = pixelTex(512, 512, (u, v) => C.map(q => q * (0.85 + fbm(u * 30, v * 30, 4, 77) * 0.3)), { srgb: true });
  const bump = pixelTex(512, 512, (u, v) => { const g = vnoise(u * 300, v * 300, 3); return [g, g, g]; });
  map.repeat.set(3, 3); bump.repeat.set(3, 3);
  return new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 0.8, roughness: 0.95, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(color).multiplyScalar(1.6) });
}

// ───────────────────────────── engrenages ─────────────────────────────
/** forme d'engrenage à développante (angle de pression 20°) ; N dents, module m ; trou central, rayons ajourés */
export function gearShape({ N, m, hole = 0, spokes = 0, rim = 2.2, hub = 0 }) {
  const rp = m * N / 2, ra = rp + m, rf = rp - 1.25 * m, alpha = 20 * Math.PI / 180, rb = rp * Math.cos(alpha);
  const inv = a => Math.tan(a) - a, half = Math.PI / (2 * N) + inv(alpha);
  const psi = r => half - (r > rb ? inv(Math.acos(rb / r)) : 0);
  const r0 = Math.max(rf, rb), pts = [], steps = 6;
  for (let k = 0; k < N; k++) {
    const c = k * 2 * Math.PI / N, c1 = (k + 1) * 2 * Math.PI / N;
    pts.push([rf, c - psi(r0) - 0.0]);
    for (let i = 0; i <= steps; i++) { const r = r0 + (ra - r0) * i / steps; pts.push([r, c - psi(r)]); }
    for (let i = steps; i >= 0; i--) { const r = r0 + (ra - r0) * i / steps; pts.push([r, c + psi(r)]); }
    pts.push([rf, c + psi(r0)]);
    const a0 = c + psi(r0), a1 = c1 - psi(r0);
    for (let i = 1; i < 4; i++) pts.push([rf, a0 + (a1 - a0) * i / 4]);
  }
  const shape = new THREE.Shape(pts.map(([r, a]) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))));
  if (hole) shape.holes.push(circlePath(hole, 48));
  if (spokes) {
    const rOut = rf - rim * m, rIn = Math.max(hub || hole * 1.9, hole + 2 * m), sw = Math.max(1.2 * m, (rOut - rIn) * 0.22);
    if (rOut - rIn > 2 * m) for (let s = 0; s < spokes; s++) {
      const a0 = s * 2 * Math.PI / spokes, a1 = (s + 1) * 2 * Math.PI / spokes;
      const p = new THREE.Path(), n = 24, pad = r => sw / 2 / r;
      for (let i = 0; i <= n; i++) { const a = a0 + pad(rOut) + (a1 - a0 - 2 * pad(rOut)) * i / n; const v = [rOut * Math.cos(a), rOut * Math.sin(a)]; i ? p.lineTo(...v) : p.moveTo(...v); }
      for (let i = n; i >= 0; i--) { const a = a0 + pad(rIn) + (a1 - a0 - 2 * pad(rIn)) * i / n; p.lineTo(rIn * Math.cos(a), rIn * Math.sin(a)); }
      shape.holes.push(p);
    }
  }
  return { shape, rp, ra, rf };
}
function circlePath(r, n = 48, ccw = true) { const p = new THREE.Path(); for (let i = 0; i <= n; i++) { const a = (ccw ? 1 : -1) * i / n * Math.PI * 2; i ? p.lineTo(r * Math.cos(a), r * Math.sin(a)) : p.moveTo(r, 0); } return p; }
export { circlePath };

/** extrude une forme (plan XY) en pièce couchée dans XZ, épaisseur vers +y, chanfreinée ; UV centrées (rayon S) */
export function plate(shape, depth, { bevel = 0.003, S = 1, curve = 10 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: curve, steps: 1 });
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * S) + 0.5, p.getY(i) / (2 * S) + 0.5);
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0); g.computeVertexNormals();
  return g;
}

/** un engrenage complet (roue, moyeu, vis) ; renvoie un Group dont rotation.y est l'angle */
export function gear({ N, m, thick = 0.04, hole, spokes = 5, mat, hubMat, axle = true }) {
  const { shape, rp, ra } = gearShape({ N, m, hole: hole ?? Math.max(0.012, m * 1.6), spokes: N >= 18 ? spokes : 0 });
  const g = new THREE.Group(), wheel = new THREE.Mesh(plate(shape, thick, { S: ra, bevel: Math.min(0.004, thick * 0.12) }), mat);
  wheel.castShadow = wheel.receiveShadow = true; g.add(wheel);
  if (axle) {
    const hr = Math.max(0.018, (hole ?? m * 1.6) * 1.9);
    const hub = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [hr, 0], [hr, thick + 0.012], [hr * 0.85, thick + 0.018], [hr * 0.5, thick + 0.02], [0, thick + 0.02]].map(p => new THREE.Vector2(...p)), 40), hubMat || mat);
    hub.castShadow = true; g.add(hub);
    for (let i = 0; i < 3; i++) {                                    // trois vis à tête fendue
      const a = i * 2 * Math.PI / 3, rr = hr * 0.62, s = screwHead(hr * 0.22, hubMat || mat);
      s.position.set(rr * Math.cos(a), thick + 0.02, -rr * Math.sin(a)); s.rotation.y = a * 1.7; g.add(s);
    }
  }
  g.userData = { N, m, rp, ra, thick };
  return g;
}
export function screwHead(r, mat) {
  const pts = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(r * Math.cos(a), r * 0.55 * Math.sin(a))); }
  pts.push(new THREE.Vector2(0, r * 0.55));
  const head = new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(), 20), mat);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(r * 2.1, r * 0.5, r * 0.28), new THREE.MeshStandardMaterial({ color: '#1a140c', roughness: 0.8 }));
  slot.position.y = r * 0.5; const g = new THREE.Group(); g.add(head, slot); head.castShadow = true; return g;
}
/** chaîne cinématique : le premier engrenage tourne de θ ; chaque suivant engrène le précédent (angles exacts, dents imbriquées) */
export class GearTrain {
  constructor() { this.items = []; }
  /** gear posé en (x,z) ; parent = engrenage engrené (ou null pour le moteur), coaxial = même axe que parent (même angle × 1) */
  add(g, { x = 0, z = 0, y = 0, mesh = null, coaxial = null, ratioSign = 1, internal = false }) {
    g.position.set(x, y, z); const it = { g, mesh, coaxial, internal }; this.items.push(it); return g;
  }
  /** place g engrené avec parent à l'angle beta (sens trigonométrique vu de dessus, nord = −z) */
  addMeshed(g, parent, beta, y = parent.position.y) {
    const d = parent.userData.rp + g.userData.rp;
    g.position.set(parent.position.x + d * Math.cos(beta), y, parent.position.z - d * Math.sin(beta));
    this.items.push({ g, mesh: parent, beta }); return g;
  }
  addCoaxial(g, parent, dy = 0) { g.position.set(parent.position.x, parent.position.y + dy, parent.position.z); this.items.push({ g, coaxial: parent }); return g; }
  /** θ du moteur (premier élément) → tous les angles */
  set(theta) {
    for (const it of this.items) {
      const g = it.g;
      if (!it.mesh && !it.coaxial) g.rotation.y = theta;
      else if (it.coaxial) g.rotation.y = it.coaxial.rotation.y;
      else {
        const p = it.mesh, N1 = p.userData.N, N2 = g.userData.N, a = it.beta;
        g.rotation.y = a + Math.PI - Math.PI / N2 - (N1 / N2) * (p.rotation.y - a);
      }
    }
  }
}

// ───────────────────────────── scène, lumière, post ─────────────────────────────
export let renderer, scene, camera, composer, world, sun, passes = {};
export const LOOK = { exposure: 1.0, env: 0.55, sunColor: '#ffd9a8', sunPower: 3.2, fov: 30, aperture: 0.0016, maxblur: 0.006, bloom: 0.22, grain: 0.035, vignette: 0.32 };
let _updates = [], D = 30, _cam = null, _size = [1280, 720];
export const onUpdate = fn => _updates.push(fn);

const params = new URLSearchParams(location.search);
export const CAPTURE = params.has('capture');

export function setup({ duration = 30, background = '#0c0a08' } = {}) {
  D = duration;
  const W = +(params.get('w') || innerWidth), H = +(params.get('h') || innerHeight), PR = +(params.get('pr') || Math.min(2, devicePixelRatio));
  _size = [W, H];
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAPTURE });
  renderer.setPixelRatio(PR); renderer.setSize(W, H);
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = LOOK.exposure;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  ANISO = renderer.capabilities.getMaxAnisotropy();
  document.body.appendChild(renderer.domElement);

  scene = new THREE.Scene(); scene.background = new THREE.Color(background);
  camera = new THREE.PerspectiveCamera(LOOK.fov, W / H, 0.02, 120);
  world = new THREE.Group(); scene.add(world);

  // environnement : un atelier sombre, une grande boîte à lumière au-dessus, une fenêtre chaude, un contre-jour froid
  const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: '#17110c', side: THREE.BackSide })));
  const panel = (w, h, c, i, pos, look) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(...look); env.add(m); };
  panel(14, 9, '#fff1dc', 2.2, [0, 16, 2], [0, 0, 0]);
  panel(4, 14, '#ffcf96', 5, [-18, 6, -4], [0, 2, 0]);
  panel(3, 10, '#a9c4ff', 1.6, [17, 5, 6], [0, 2, 0]);
  panel(30, 1.5, '#5a4632', 1, [0, 1.5, -22], [0, 1.5, 0]);
  scene.environment = pm.fromScene(env, 0.02).texture; scene.environmentIntensity = LOOK.env;

  sun = new THREE.DirectionalLight(LOOK.sunColor, LOOK.sunPower);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.01; sun.shadow.radius = 4; sun.shadow.blurSamples = 16;
  const sc = sun.shadow.camera; sc.left = -7; sc.right = 7; sc.top = 7; sc.bottom = -7; sc.near = 1; sc.far = 40;
  scene.add(sun, sun.target);
  const fill = new THREE.HemisphereLight('#bcd0ff', '#3a2a1a', 0.18); scene.add(fill);

  // post-production
  const rt = new THREE.WebGLRenderTarget(W * PR, H * PR, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt); composer.setPixelRatio(PR); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  // écrêtage des valeurs aberrantes (NaN, infini, éclats spéculaires) avant AO et bloom : sinon le bloom les étale à tout l'écran
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null }, maxL: { value: 24 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float maxL; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv);
        if (any(isnan(c.rgb)) || any(isinf(c.rgb))) c.rgb = vec3(0.);
        float l = max(max(c.r, c.g), c.b); if (l > maxL) c.rgb *= maxL / l;
        gl_FragColor = vec4(max(c.rgb, 0.), 1.); }`,
  }));
  passes.gtao = new GTAOPass(scene, camera, W * PR, H * PR);
  passes.gtao.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 16 });
  passes.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  passes.gtao.blendIntensity = 1.0;
  composer.addPass(passes.gtao);
  passes.bokeh = new BokehPass(scene, camera, { focus: 3, aperture: LOOK.aperture, maxblur: LOOK.maxblur });
  composer.addPass(passes.bokeh);
  passes.bloom = new UnrealBloomPass(new THREE.Vector2(W, H), LOOK.bloom, 0.6, 0.92);
  composer.addPass(passes.bloom);
  composer.addPass(new OutputPass());
  passes.smaa = new SMAAPass(); composer.addPass(passes.smaa);
  passes.film = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, t: { value: 0 }, grain: { value: LOOK.grain }, vig: { value: LOOK.vignette }, ca: { value: 0.0012 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float t, grain, vig, ca; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec2 d = vUv - .5; float r2 = dot(d,d);
        vec3 c = vec3(texture2D(tDiffuse, vUv - d*ca*r2*4.).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d*ca*r2*4.).b);
        c *= mix(1., smoothstep(.95, .15, r2*2.2), vig);
        float n = h(vUv*vec2(1931.,1117.) + fract(t*7.13)) - .5;
        float l = dot(c, vec3(.299,.587,.114)); c += n * grain * (1. - l*.6);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  composer.addPass(passes.film);
  addEventListener('resize', () => { if (CAPTURE) return; const w = innerWidth, h = innerHeight; renderer.setSize(w, h); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); passes.gtao.setSize(w * PR, h * PR); });
  return { renderer, scene, camera, world };
}

/** caméra : fn(t) → { pos:[x,y,z], target:[x,y,z], fov?, focus? } */
export function cameraPath(fn) { _cam = fn; }
/** soleil : position, couleur */
let _sunFn = null; export function sunPath(fn) { _sunFn = fn; }

const _v = new THREE.Vector3();
export function renderAt(t) {
  t = mod(t, D);
  for (const f of _updates) f(t);
  if (_sunFn) { const s = _sunFn(t); sun.position.set(...s.pos); sun.target.position.set(...(s.target || [0, 0, 0])); if (s.color) sun.color.set(s.color); if (s.power != null) sun.intensity = s.power; }
  if (_cam) {
    const c = _cam(t); camera.position.set(...c.pos); camera.lookAt(_v.set(...c.target));
    if (c.fov && c.fov !== camera.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
    const u = passes.bokeh.uniforms; u.focus.value = c.focus ?? camera.position.distanceTo(_v);
    u.aperture.value = c.aperture ?? LOOK.aperture; u.maxblur.value = LOOK.maxblur;
  }
  passes.film.uniforms.t.value = t;
  composer.render();
}

export function run({ duration } = {}) {
  if (duration) D = duration;
  window.D = D; window.renderAt = t => { renderAt(t); return true; };
  window.ready = true;
  if (CAPTURE) return;
  const t0 = performance.now(), start = +(params.get('t') || 0);
  let paused = false, tp = start, last = performance.now();
  addEventListener('keydown', e => { if (e.code === 'Space') paused = !paused; if (e.code === 'ArrowRight') tp += 1; if (e.code === 'ArrowLeft') tp -= 1; });
  const loop = now => { const dt = (now - last) / 1000; last = now; if (!paused) tp += dt; renderAt(tp); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
