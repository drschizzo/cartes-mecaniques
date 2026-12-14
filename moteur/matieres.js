// Textures procédurales et matériaux physiques : laiton, cuivre, acier, bronze, marbre (uni, rayé à la pisane, appareillé),
// tuiles, plomb, noyer, feutre. Chaque texture est calculée une fois (cache par paramètres).
import * as THREE from 'three/webgpu';
import { clamp, lerp, smooth, fbm, vnoise, hash2, rnd, R, seed } from './temps.js';

export const ANISO = 16;
const cache = new Map();
const memo = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
/** texture remplie pixel par pixel : fn(u, v, x, y) → [r, g, b] (0..1) ; draw(ctx, w, h) dessine ensuite par-dessus */
export function pixelTex(w, h, fn, { srgb = false, wrap = THREE.RepeatWrapping, draw, mip = true } = {}) {
  const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = fn(x / w, y / h, x, y), i = (y * w + x) * 4;
    d[i] = clamp(p[0]) * 255; d[i + 1] = clamp(p[1]) * 255; d[i + 2] = clamp(p[2]) * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (draw) draw(ctx, w, h);
  return canvasTex(c, { srgb, wrap, mip });
}
export function canvasTex(c, { srgb = false, wrap = THREE.RepeatWrapping, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = wrap; t.anisotropy = ANISO; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  return t;
}
/** couleur CSS → composantes sRGB 0..1 (pour écrire dans un canvas) */
export const srgb = c => { const v = new THREE.Color(c); v.convertLinearToSRGB(); return [v.r, v.g, v.b]; };
export const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ───────────────────────────── métaux ─────────────────────────────
/** cartes d'un métal brossé. kind 'circular' : UV centrées (pièces tournées : engrenages, disques) ; 'linear' : brossage selon u */
export function metalMaps(kind = 'circular', base = '#c9a258', tarnish = '#6b5a35', amount = 0.5, size = 1024, s = 0) {
  return memo(['metal', kind, base, tarnish, amount, size, s].join(), () => {
    const B = srgb(base), T = srgb(tarnish), H = mix3(B, [1, 0.97, 0.9], 0.35);
    const blotAt = (u, v) => smooth((fbm(u * 5 + s, v * 5, 5, 3 + s) - 0.5) * 4.5) * amount;
    const map = pixelTex(size, size, (u, v) => {
      const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y), blot = blotAt(u, v);
      const fine = fbm(u * 60, v * 60, 3, 9) * 0.07, grime = Math.pow(fbm(u * 14, v * 14, 4, 21 + s), 3) * amount * 0.5;
      let c = mix3(B, T, blot * 0.85); c = mix3(c, H, Math.pow(fbm(u * 2.5, v * 2.5, 3, 40 + s), 4) * 0.5);
      c = mul3(c, 0.95 + fine - grime);
      if (kind === 'circular') c = mul3(c, 0.97 + vnoise(r * 900, 0.5, 4) * 0.05);
      return c;
    }, { srgb: true });
    const rough = pixelTex(size, size, (u, v) => {
      const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y), a = Math.atan2(y, x);
      const streak = kind === 'circular' ? vnoise(r * 700, a * 3, 5) * 0.6 + vnoise(r * 2600, a * 9, 6) * 0.4 : vnoise(u * 3, v * 1400, 5) * 0.6 + vnoise(u * 9, v * 4000, 6) * 0.4;
      const g = 0.16 + streak * 0.14 + blotAt(u, v) * 0.28 + fbm(u * 3 + 4, v * 3, 4, 12) * 0.1;
      return [1, g, 1];
    }, {
      draw(ctx, w, h) {                                     // rayures fines : la lumière rasante les fait vivre
        seed(911 + s); ctx.lineCap = 'round';
        for (let i = 0; i < 220; i++) {
          const x = R(0, w), y = R(0, h), a = R(0, Math.PI * 2), l = R(8, 90) * w / 1024;
          ctx.strokeStyle = `rgba(255,255,255,${R(0.08, 0.3)})`; ctx.lineWidth = R(0.6, 1.6);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a + 0.3) * l * 0.5, y + Math.sin(a + 0.3) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
        }
      }
    });
    const aniso = pixelTex(size / 2, size / 2, (u, v) => {
      if (kind !== 'circular') return [1, 0.5, 1];
      const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y) || 1e-6;
      return [(-y / r) * 0.5 + 0.5, (x / r) * 0.5 + 0.5, 1];
    }, { wrap: THREE.ClampToEdgeWrapping, mip: false });
    return { map, rough, aniso };
  });
}
export function metalMat({ color = '#c9a258', tarnish = '#6b5a35', amount = 0.5, kind = 'circular', anisotropy = 0.7, variant = 0, ...o } = {}) {
  const m = metalMaps(kind, color, tarnish, amount, 1024, variant);
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: m.map, metalness: 1, roughness: 1, roughnessMap: m.rough,
    anisotropy, anisotropyMap: kind === 'circular' ? m.aniso : null, anisotropyRotation: kind === 'circular' ? 0 : Math.PI / 2, ...o,
  });
}
export const brass = (o = {}) => metalMat({ color: '#e0b468', tarnish: '#7a6038', amount: 0.42, ...o });
export const oldBrass = (o = {}) => metalMat({ color: '#c39550', tarnish: '#4c4127', amount: 0.75, variant: 1, ...o });
export const gilt = (o = {}) => metalMat({ color: '#f0c46a', tarnish: '#a07a3a', amount: 0.2, variant: 2, ...o });
export const copper = (o = {}) => metalMat({ color: '#e0906a', tarnish: '#4f6d58', amount: 0.55, variant: 3, ...o });
export const steel = (o = {}) => metalMat({ color: '#a2a7ad', tarnish: '#55504a', amount: 0.3, variant: 4, ...o });
export const bluedSteel = (o = {}) => metalMat({ color: '#38425a', tarnish: '#1a1e26', amount: 0.4, anisotropy: 0.4, variant: 5, ...o });
export const bronze = (o = {}) => metalMat({ color: '#b07a40', tarnish: '#3c5a4a', amount: 0.7, anisotropy: 0.2, variant: 6, ...o });
export const iron = (o = {}) => metalMat({ color: '#4a4640', tarnish: '#2a221c', amount: 0.6, anisotropy: 0.1, variant: 7, ...o });

// ───────────────────────────── pierre ─────────────────────────────
/**
 * Marbre ou pierre. courses/blocks : appareil en relief (rangs, blocs par rang) ; stripes : bandes sombres horizontales
 * (marbre bicolore pisan, toscan) par rang ; tint : teinte de base ; repeat : répétition des UV.
 */
export function marbleMat({ color = '#f1ece2', vein = '#a39d94', band = '#6f6a66', stripes = 0, courses = 0, blocks = 0, rough = 0.38, repeat = [1, 1], joint = 0.18, s = 0 } = {}) {
  const key = ['marble', color, vein, band, stripes, courses, blocks, rough, joint, s].join();
  const T = memo(key, () => {
    const C = srgb(color), V = srgb(vein), Bd = srgb(band), S = 1024;
    const jointAt = (u, v) => {
      if (!courses) return 0;
      const cv = v * courses, row = Math.floor(cv), fv = cv - row;
      const cu = u * blocks + (row % 2) * 0.5 + hash2(row, 1, 7 + s) * 0.3, fu = cu - Math.floor(cu);
      const dj = Math.min(fv, 1 - fv) / courses, du = Math.min(fu, 1 - fu) / blocks;
      return 1 - smooth(Math.min(dj, du) * S / 2.2);
    };
    const bandAt = (u, v) => stripes ? (Math.floor(v * stripes) % 2 === 1 ? 1 : 0) : 0;
    const map = pixelTex(S, S, (u, v) => {
      const w = fbm(u * 3, v * 3, 6, 21 + s), vv = Math.abs(Math.sin((u * 4 + v * 7 + w * 5) * 3.1));
      const veins = Math.pow(1 - vv, 22) * 0.55 + Math.pow(1 - Math.abs(Math.sin((u * 9 - v * 3 + fbm(u * 8, v * 8, 5, 4) * 4) * 4)), 50) * 0.3;
      const cloud = fbm(u * 5, v * 5, 5, 33 + s);
      const row = courses ? Math.floor(v * courses) : 0, blk = courses ? Math.floor(u * blocks + 0.5 * (row % 2)) : 0;
      const tint = courses ? (hash2(blk, row, 13 + s) - 0.5) * 0.07 : 0, warm = courses ? (hash2(blk, row, 29 + s) - 0.5) * 0.06 : 0;
      let c = mix3(C, Bd, bandAt(u, v) * (0.85 + cloud * 0.15));
      c = mix3(c, V, clamp(veins) * (1 - bandAt(u, v) * 0.6));
      c = [c[0] * (0.96 + cloud * 0.07 + tint + warm), c[1] * (0.96 + cloud * 0.07 + tint), c[2] * (0.96 + cloud * 0.07 + tint - warm)];
      const dirt = Math.pow(fbm(u * 2, v * 6, 4, 50 + s), 2.5) * 0.18;
      c = mul3(c, 1 - dirt - jointAt(u, v) * joint);
      return c;
    }, { srgb: true });
    const bump = pixelTex(S, S, (u, v) => { const g = 0.7 - jointAt(u, v) * 0.55 + fbm(u * 40, v * 40, 3, 2 + s) * 0.06 + vnoise(u * 300, v * 300, 3) * 0.03; return [g, g, g]; });
    const rmap = pixelTex(S, S, (u, v) => [1, rough + fbm(u * 10, v * 10, 4, 8 + s) * 0.2 + jointAt(u, v) * 0.3 + bandAt(u, v) * 0.05, 1]);
    return { map, bump, rmap };
  });
  const clone = t => { const c = t.clone(); c.repeat.set(...repeat); c.needsUpdate = true; return c; };
  return new THREE.MeshPhysicalMaterial({
    map: clone(T.map), bumpMap: clone(T.bump), bumpScale: 1.0, roughness: 1, roughnessMap: clone(T.rmap),
    sheen: 0.25, sheenRoughness: 0.7, sheenColor: new THREE.Color('#fff6ea'), specularIntensity: 0.6,
  });
}

// ───────────────────────────── toitures ─────────────────────────────
/** tuiles canal (coppi) : colonnes de tuiles bombées selon u, rangs selon v */
export function tileRoofMat({ color = '#b0603a', repeat = [8, 4] } = {}) {
  const T = memo('tiles' + color, () => {
    const C = srgb(color), S = 512;
    const prof = (u, v) => { const fu = (u * 16) % 1, row = Math.floor(v * 10), fv = (v * 10) % 1; const bulge = Math.sin(fu * Math.PI); return { bulge, fv, col: Math.floor(u * 16), row }; };
    const map = pixelTex(S, S, (u, v) => { const p = prof(u, v), k = 0.75 + p.bulge * 0.25 - (p.fv > 0.9 ? 0.2 : 0) + (hash2(p.col, p.row, 3) - 0.5) * 0.22 + fbm(u * 30, v * 30, 3, 5) * 0.1; const moss = Math.pow(fbm(u * 6, v * 6, 4, 9), 3) * 0.6; return mix3(mul3(C, k), [0.35, 0.34, 0.22], moss * 0.4); }, { srgb: true });
    const bump = pixelTex(S, S, (u, v) => { const p = prof(u, v), g = p.bulge * 0.8 - (p.fv > 0.92 ? 0.3 : 0) + 0.1; return [g, g, g]; });
    return { map, bump };
  });
  const clone = t => { const c = t.clone(); c.repeat.set(...repeat); c.needsUpdate = true; return c; };
  return new THREE.MeshPhysicalMaterial({ map: clone(T.map), bumpMap: clone(T.bump), bumpScale: 2, roughness: 0.78 });
}
/** plomb (couvertures des grandes églises) : feuilles avec tasseaux */
export function leadRoofMat({ repeat = [6, 2] } = {}) {
  const T = memo('lead', () => {
    const S = 512, C = srgb('#7d8286');
    const map = pixelTex(S, S, (u, v) => { const seam = Math.abs(((u * 8) % 1) - 0.5) > 0.47 ? 0.75 : 1, k = 0.85 + fbm(u * 8, v * 8, 4, 3) * 0.25; const white = Math.pow(fbm(u * 4, v * 12, 4, 7), 2) * 0.3; return mix3(mul3(C, k * seam), [0.85, 0.86, 0.84], white); }, { srgb: true });
    const bump = pixelTex(S, S, (u, v) => { const g = Math.abs(((u * 8) % 1) - 0.5) > 0.46 ? 1 : 0.4 + fbm(u * 40, v * 40, 3, 4) * 0.1; return [g, g, g]; });
    return { map, bump };
  });
  const clone = t => { const c = t.clone(); c.repeat.set(...repeat); c.needsUpdate = true; return c; };
  return new THREE.MeshPhysicalMaterial({ map: clone(T.map), bumpMap: clone(T.bump), bumpScale: 1.5, metalness: 0.35, roughness: 0.55 });
}

// ───────────────────────────── bois, tissus ─────────────────────────────
export function woodMat({ color = '#5a3a22', dark = '#2c1a0e', repeat = [1, 1], rough = 0.45, clearcoat = 0.4 } = {}) {
  const T = memo('wood' + color + dark, () => {
    const C = srgb(color), K = srgb(dark), S = 1024;
    const grain = (u, v) => { const w = fbm(u * 2, v * 18, 5, 41); return 0.5 + 0.5 * Math.sin((v * 40 + w * 9) * Math.PI); };
    const map = pixelTex(S, S, (u, v) => { const g = grain(u, v), f = vnoise(u * 400, v * 8, 3); return mix3(C, K, clamp(Math.pow(g, 3) * 0.7 + f * 0.25)); }, { srgb: true });
    const bump = pixelTex(S, S, (u, v) => { const g = grain(u, v) * 0.3 + vnoise(u * 500, v * 6, 5) * 0.7; return [g, g, g]; });
    return { map, bump };
  });
  const clone = t => { const c = t.clone(); c.repeat.set(...repeat); c.needsUpdate = true; return c; };
  return new THREE.MeshPhysicalMaterial({ map: clone(T.map), bumpMap: clone(T.bump), bumpScale: 0.6, roughness: rough, clearcoat, clearcoatRoughness: 0.3 });
}
export function feltMat(color = '#3f5a2c', repeat = 3) {
  const C = srgb(color);
  const T = memo('felt' + color, () => ({
    map: pixelTex(512, 512, (u, v) => mul3(C, 0.82 + fbm(u * 30, v * 30, 4, 77) * 0.3 + (vnoise(u * 400, v * 400, 3) - 0.5) * 0.1), { srgb: true }),
    bump: pixelTex(512, 512, (u, v) => { const g = vnoise(u * 300, v * 300, 3); return [g, g, g]; }),
  }));
  const clone = t => { const c = t.clone(); c.repeat.set(repeat, repeat); c.needsUpdate = true; return c; };
  return new THREE.MeshPhysicalMaterial({ map: clone(T.map), bumpMap: clone(T.bump), bumpScale: 0.8, roughness: 0.95, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(color).multiplyScalar(1.8) });
}
/** enduit / plâtre peint (maisons miniatures), avec couleur par instance */
export const plasterMat = () => new THREE.MeshPhysicalMaterial({ roughness: 0.85, sheen: 0.3, sheenColor: new THREE.Color('#fff') });
/** émail lumineux (fenêtres éclairées, braises) */
export const glowMat = (color = '#ffb35a', intensity = 3) => new THREE.MeshStandardMaterial({ color: '#201008', emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 0.6 });
