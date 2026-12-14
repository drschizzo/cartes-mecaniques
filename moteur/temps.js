// Temps, interpolation, aléatoire déterministe et bruit.
// Tout ce qui dépend du temps se calcule à partir de t seul : renderAt(t) reste pur et la boucle parfaite.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const mod = (a, n) => ((a % n) + n) % n;
export const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
export const smoother = k => { k = clamp(k); return k * k * k * (k * (k * 6 - 15) + 10); };
/** 0 → 1 sur [a, b] */
export const prog = (t, a, b) => clamp((t - a) / (b - a));
/** 0 → 1 sur [a, b], départ et arrivée doux */
export const ease = (t, a, b) => smoother(prog(t, a, b));
/** 0 → 1 sur [a, b], départ doux, arrivée franche (une pièce qui vient buter) */
export const easeIn = (t, a, b) => { const k = prog(t, a, b); return k * k * k; };
/** 0 → 1 sur [a, b], départ franc, arrivée douce */
export const easeOut = (t, a, b) => { const k = 1 - prog(t, a, b); return 1 - k * k * k; };
/** 0 → 1 sur [a, b] avec un rebond amorti à l'arrivée (ressort, mécanisme qui se cale) */
export const spring = (t, a, b, wobble = 2.5) => {
  const k = prog(t, a, b); if (k <= 0) return 0; if (k >= 1) return 1;
  return 1 - Math.cos(k * Math.PI * wobble) * Math.exp(-k * 5) * (1 - k);
};
/** monte sur [a, b], tient, redescend sur [c, d] : la forme de presque toutes les animations d'une boucle */
export const hold = (t, a, b, c, d, e = ease) => e(t, a, b) - e(t, c, d);

/** images-clés [[t, v], ...] (v nombre ou tableau) ; chaque segment adouci (arrêt à chaque clé) */
export function track(keys, t, e = smoother) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) { const k = e((t - t0) / (t1 - t0)); return Array.isArray(v0) ? v0.map((x, j) => lerp(x, v1[j], k)) : lerp(v0, v1, k); }
  }
  return keys[keys.length - 1][1];
}
/** spline de Catmull-Rom périodique en temps : vitesse continue, aucun arrêt aux clés. La dernière clé doit être à t = D et égale à la première. */
export function loopSpline(keys, t, D) {
  t = mod(t, D); const n = keys.length - 1;
  let i = 0; while (i < n - 1 && t > keys[i + 1][0]) i++;
  const K = j => { const q = mod(j, n); const off = Math.floor(j / n) * D; return [keys[q][0] + off, keys[q][1]]; };
  const [t0, p0] = K(i - 1), [t1, p1] = K(i), [t2, p2] = K(i + 1), [t3, p3] = K(i + 2);
  const h = t2 - t1, s = (t - t1) / h, s2 = s * s, s3 = s2 * s;
  return p1.map((_, j) => {
    const m1 = (p2[j] - p0[j]) / (t2 - t0) * h, m2 = (p3[j] - p1[j]) / (t3 - t1) * h;
    return (2 * s3 - 3 * s2 + 1) * p1[j] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * p2[j] + (s3 - s2) * m2;
  });
}
/** nombre entier de cycles par boucle : phase 0..1 */
export const cyc = (t, n, D) => mod(t * n / D, 1);

// ── aléatoire déterministe (à la construction uniquement) ──
let _seed = 1;
export function seed(n) { _seed = n >>> 0 || 1; }
export function rnd() { _seed = (_seed + 0x6D2B79F5) >>> 0; let t = _seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const R = (a, b) => a + (b - a) * rnd();
export const pick = arr => arr[Math.floor(rnd() * arr.length)];

// ── bruit de valeur 2D ──
export function hash2(x, y, s = 0) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s + 1, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, o = 5, s = 0) { let f = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { f += a * vnoise(x, y, s + i * 17); n += a; x = x * 2.03 + 1.7; y = y * 2.03 - 0.9; a *= 0.5; } return f / n; }
export function ridged(x, y, o = 5, s = 0) { let f = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(2 * vnoise(x, y, s + i * 31) - 1); f += a * v * v; n += a; x = x * 2.1 + 3.1; y = y * 2.1 - 1.3; a *= 0.5; } return f / n; }
/** cellules de Voronoï : { d1, d2, id } (parcelles, pavés, craquelures) */
export function voronoi(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, px = cx + hash2(cx, cy, s), py = cy + hash2(cx, cy, s + 7), d = Math.hypot(x - px, y - py);
    if (d < d1) { d2 = d1; d1 = d; id = hash2(cx, cy, s + 13); } else if (d < d2) d2 = d;
  }
  return { d1, d2, id };
}
/** distance d'un point à un segment, puis à une polyligne */
export const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - ax - k * dx, z - az - k * dz); };
export const polyDist = (P, x, z) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, segDist(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1])); return d; };

/**
 * Trajectoire de caméra « de cinéma » : clés [[t, [x, y, z, cx, cy, cz]], ...] (dernière clé à t = D, égale à la
 * première). Chaque clé est convertie en orbite autour de sa cible (cible, azimut, élévation, log de la distance) :
 * on interpole ces grandeurs, si bien que la caméra tourne autour de ce qu'elle regarde sans jamais traverser sa cible
 * ni se retourner. L'azimut est déroulé (le plus court chemin d'une clé à l'autre ; un tour complet sur la boucle est
 * permis). Le tout est lissé dans le temps (noyau gaussien d'écart-type `blur` secondes) : virages arrondis,
 * accélérations étalées, pas d'arrêt aux clés. Espacer les clés de 5 à 6 s ; `npm run audit` mesure le résultat.
 */
export function flight(keys, D, { blur = 1.1, samples = 13 } = {}) {
  // clés en orbite : [cx, cy, cz, az, el, ln d]
  const orb = keys.map(([t, c]) => { const dx = c[0] - c[3], dy = c[1] - c[4], dz = c[2] - c[5], d = Math.hypot(dx, dy, dz); return [t, [c[3], c[4], c[5], Math.atan2(dz, dx), Math.asin(dy / d), Math.log(d)]]; });
  for (let i = 1; i < orb.length; i++) { const p = orb[i - 1][1][3]; let a = orb[i][1][3]; while (a - p > Math.PI) a -= 2 * Math.PI; while (a - p < -Math.PI) a += 2 * Math.PI; orb[i][1][3] = a; }
  const drift = orb.at(-1)[1][3] - orb[0][1][3];                  // 0, ou ±2π si la caméra fait le tour
  for (const [t, v] of orb) v[3] -= drift * t / D;
  const W = []; let sw = 0;
  for (let i = 0; i < samples; i++) { const u = (i / (samples - 1) - 0.5) * 6 * blur, w = Math.exp(-u * u / (2 * blur * blur)); W.push([u, w]); sw += w; }
  return t => {
    const acc = [0, 0, 0, 0, 0, 0];
    for (const [u, w] of W) { const p = loopSpline(orb, t + u, D); p[3] += drift * (t + u) / D; for (let j = 0; j < 6; j++) acc[j] += p[j] * w / sw; }
    const [cx, cy, cz, az, el, ld] = acc, d = Math.exp(ld);
    return [cx + d * Math.cos(el) * Math.cos(az), cy + d * Math.sin(el), cz + d * Math.cos(el) * Math.sin(az), cx, cy, cz];
  };
}
/** clé de caméra en orbite : cible [x, y, z], azimut et élévation en degrés (azimut 0 = +x/est, 90 = +z/sud), distance */
export const orbitKey = (c, az, el, d) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [c[0] + d * Math.cos(e) * Math.cos(a), c[1] + d * Math.sin(e), c[2] + d * Math.cos(e) * Math.sin(a), ...c]; };
