// La carte en relief : parchemin gravé posé sur une table, relief déplacé, mer hachurée, rivières, parcelles, routes,
// écritures. Puis la campagne miniature : villes (maisons, clochers, remparts) et arbres posés sur le relief.
import * as THREE from 'three/webgpu';
import { clamp, lerp, smooth, fbm, vnoise, voronoi, hash2, polyDist, seed, R, rnd, pick } from './temps.js';
import { pixelTex, srgb, mix3, woodMat, brass, plasterMat } from './matieres.js';

const FONT = '"Liberation Serif", "Times New Roman", serif';
export const PALETTE = {
  paper: '#dccba3', ink: '#33200f', sea: '#9ea896', seaDeep: '#7d8a80', river: '#5f7680', high: '#b3a074', field: ['#cdbd8c', '#c2b583', '#d3c497', '#bcb07a', '#c9b98a', '#b8ad86'], forest: '#8f9468', grid: '#8a4a32',
};

/**
 * reliefMap({ size, terrain, holes, roads, rivers, draw, ... })
 *   terrain(x, z) → { h, land (0..1), dc (distance signée à la côte, > 0 à terre), water (0..1 : rivière, lac), forest (0..1) }
 *   holes : [{ x, z, r }] ou [{ x, z, w, d }] (ouvertures des puits, la carte y est plate et percée)
 *   roads : polylignes [[x, z], ...] gravées en double trait ; draw(ctx, api) : écritures, cartouche, rose des vents
 * Renvoie { mesh, heightAt, landAt, waterAt, forestAt, size }.
 */
export function reliefMap({ size = [24, 16], grid = [1536, 1024], tex = [3072, 2048], segments = [768, 512], terrain, holes = [], roads = [], fields = true, palette = {}, draw } = {}) {
  const P = { ...PALETTE, ...palette }, [MW, MH] = size, [GW, GH] = grid;
  const inHole = (x, z, pad = 0) => holes.some(o => o.r ? Math.hypot(x - o.x, z - o.z) < o.r + pad : Math.abs(x - o.x) < o.w / 2 + pad && Math.abs(z - o.z) < o.d / 2 + pad);
  const A = { h: new Float32Array(GW * GH), land: new Float32Array(GW * GH), dc: new Float32Array(GW * GH), water: new Float32Array(GW * GH), forest: new Float32Array(GW * GH) };
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = (i + 0.5) / GW * MW - MW / 2, z = (j + 0.5) / GH * MH - MH / 2, T = terrain(x, z), k = j * GW + i;
    A.h[k] = T.h; A.land[k] = T.land ?? 1; A.dc[k] = T.dc ?? 9; A.water[k] = T.water ?? 0; A.forest[k] = T.forest ?? 0;
  }
  const sample = (arr, x, z) => {
    const fx = clamp((x + MW / 2) / MW * GW - 0.5, 0, GW - 1.001), fz = clamp((z + MH / 2) / MH * GH - 0.5, 0, GH - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * GW + i;
    return lerp(lerp(arr[k], arr[k + 1], u), lerp(arr[k + GW], arr[k + GW + 1], u), v);
  };
  const heightAt = (x, z) => inHole(x, z, 0.12) ? 0 : sample(A.h, x, z);
  const [TW, TH] = tex, PAPER = srgb(P.paper), INK = srgb(P.ink), SEA = srgb(P.sea), DEEP = srgb(P.seaDeep), RIVER = srgb(P.river), HIGH = srgb(P.high), FIELDS = P.field.map(srgb), FOREST = srgb(P.forest), GRID = srgb(P.grid);
  const ink = new Float32Array(TW * TH), roadD = (x, z) => roads.length ? Math.min(...roads.map(r => polyDist(r, x, z))) : 9;
  const map = pixelTex(TW, TH, (u, v, px, py) => {
    const x = u * MW - MW / 2, z = v * MH - MH / 2;
    const h = sample(A.h, x, z), land = sample(A.land, x, z), dc = sample(A.dc, x, z), water = sample(A.water, x, z), forest = sample(A.forest, x, z);
    const e = 0.02, gx = (sample(A.h, x + e, z) - sample(A.h, x - e, z)) / (2 * e), gz = (sample(A.h, x, z + e) - sample(A.h, x, z - e)) / (2 * e);
    const shade = clamp(1 + (-gx * 0.75 - gz * 0.75) * 0.6, 0.5, 1.4);
    const stain = fbm(u * 7, v * 5, 6, 91), foxing = Math.pow(fbm(u * 40, v * 30, 3, 17), 6) * 2, edge = Math.min(u, 1 - u, v * MH / MW, (1 - v) * MH / MW);
    let c = PAPER.map(q => q * (0.86 + stain * 0.2 - foxing * 0.25) * (0.7 + 0.3 * smooth(edge * 10)));
    // parcelles cultivées dans la plaine (Voronoï étiré), bois et forêts
    if (fields) {
      const vo = voronoi(x * 2.2 + fbm(x, z, 2, 3) * 0.6, z * 3.0, 5), plain = land * (1 - smooth((h - 0.05) / 0.12)) * (1 - water);
      const fc = FIELDS[Math.floor(vo.id * FIELDS.length)], hedge = 1 - smooth((vo.d2 - vo.d1) / 0.06);
      c = mix3(c, mix3(c, fc, 0.6), plain * 0.85);
      c = mix3(c, mix3(c, FOREST, 0.7), hedge * plain * 0.45);
      const furrow = Math.abs(Math.sin((x * Math.cos(vo.id * 6) + z * Math.sin(vo.id * 6)) * 90)) > 0.85 ? 1 : 0; c = c.map(q => q * (1 - furrow * plain * 0.06));
    }
    c = mix3(c, mix3(FOREST, c, 0.3), clamp(forest) * land * 0.7);
    c = mix3(c, mix3(mix3(SEA, DEEP, smooth(-dc / 5)), c, 0.25), 1 - land);
    c = mix3(c, HIGH, clamp(h * 0.9) * land);
    c = c.map(q => q * lerp(1, shade, land));
    let k = 0;
    if (land < 0.5) {                               // mer : lignes de rivage gravées puis hachures horizontales
      const d = -dc, rip = Math.abs(((d * 7.5 + fbm(x * 0.6, z * 0.6, 3, 4) * 0.4) % 1) - 0.5);
      k = Math.max(k, (1 - smooth((rip - 0.03) / 0.03)) * (1 - smooth((d - 0.2) / 2.2)) * 0.6);
      const hz = Math.abs(((z * 11) % 1 + 1) % 1 - 0.5); k = Math.max(k, (1 - smooth((hz - 0.05) / 0.05)) * 0.22 * smooth((d - 1) / 1.5));
    }
    k = Math.max(k, (1 - smooth((Math.abs(dc) - 0.014) / 0.014)) * 0.95);             // trait de côte
    if (land > 0.5 && h > 0.06) { const cl = Math.abs(((h / 0.07) % 1) - 0.5); k = Math.max(k, (1 - smooth((0.5 - cl - 0.035) / 0.03)) * 0.5); }
    if (land > 0.5 && h > 0.1) {                    // hachures de pente, dans le sens de la plus grande pente
      const s = Math.hypot(gx, gz), a = Math.atan2(gz, gx), hh = Math.abs(((x * -Math.sin(a) + z * Math.cos(a)) * 30) % 1);
      k = Math.max(k, (hh < 0.2 ? 1 : 0) * clamp(s * 0.3) * 0.5);
    }
    c = mix3(c, RIVER, clamp(water) * land); k = Math.max(k, (1 - smooth(Math.abs(water - 0.5) / 0.15)) * land * 0.9);
    const rd = roadD(x, z); k = Math.max(k, (1 - smooth((Math.abs(rd - 0.022) - 0.004) / 0.005)) * 0.7 * land);
    const gxl = Math.abs(((x / 2) % 1 + 1) % 1 - 0.5), gzl = Math.abs(((z / 2) % 1 + 1) % 1 - 0.5);
    const grid = (1 - smooth((0.5 - Math.max(gxl, gzl) - 0.0025) / 0.002)) * 0.22;
    c = mix3(c, GRID, grid); c = mix3(c, INK, k);
    ink[py * TW + px] = Math.max(k, grid * 0.5);
    return c;
  }, {
    srgb: true, wrap: THREE.ClampToEdgeWrapping, draw(ctx, W, H) {
      const S = W / MW, Pp = (x, z) => [(x + MW / 2) / MW * W, (z + MH / 2) / MH * H];
      const api = {
        S, P: Pp,
        label(txt, x, z, size, { rot = 0, italic = true, spacing = 0.12, color = 'rgba(48,30,14,0.92)', weight = '', align = 'center' } = {}) {
          ctx.save(); const [px, py] = Pp(x, z); ctx.translate(px, py); ctx.rotate(rot);
          ctx.font = `${italic ? 'italic ' : ''}${weight} ${size * S}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
          if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing * size * S}px`;
          ctx.fillText(txt, 0, 0); ctx.restore();
        },
        cartouche(x, z, w, h, lines) {
          const [cx, cy] = Pp(x, z); ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = 'rgba(240,226,190,0.55)'; ctx.fillRect(-w / 2 * S, -h / 2 * S, w * S, h * S);
          ctx.strokeStyle = 'rgba(48,30,14,0.85)'; ctx.lineWidth = 3; ctx.strokeRect(-w / 2 * S, -h / 2 * S, w * S, h * S); ctx.lineWidth = 1.2; ctx.strokeRect((-w / 2 + 0.1) * S, (-h / 2 + 0.1) * S, (w - 0.2) * S, (h - 0.2) * S);
          for (const s of [-1, 1]) for (const t of [-1, 1]) { ctx.beginPath(); ctx.arc(s * (w / 2 - 0.1) * S, t * (h / 2 - 0.1) * S, 0.12 * S, 0, Math.PI * 2); ctx.stroke(); }
          ctx.restore(); let yy = z - h / 2 + 0.38; for (const [txt, size, o] of lines) { api.label(txt, x, yy, size, o); yy += size * 1.45; }
        },
        compass(x, z, r = 1) {
          const [rx, ry] = Pp(x, z); ctx.save(); ctx.translate(rx, ry); ctx.strokeStyle = 'rgba(48,30,14,0.85)'; ctx.fillStyle = 'rgba(48,30,14,0.75)';
          ctx.lineWidth = 2; for (const rr of [1.05, 0.95]) { ctx.beginPath(); ctx.arc(0, 0, rr * r * S, 0, Math.PI * 2); ctx.stroke(); }
          for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.95 * r * S, Math.sin(a) * 0.95 * r * S); ctx.lineTo(Math.cos(a) * 1.05 * r * S, Math.sin(a) * 1.05 * r * S); ctx.stroke(); }
          for (let i = 0; i < 16; i++) {
            const a = i * Math.PI / 8 - Math.PI / 2, L = (i % 4 === 0 ? 1.0 : i % 2 === 0 ? 0.7 : 0.45) * r * S, w = (i % 4 === 0 ? 0.12 : 0.07) * r * S;
            const tip = [Math.cos(a) * L, Math.sin(a) * L], l = [Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w], rr = [-l[0], -l[1]];
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(...l); ctx.lineTo(...tip); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(...rr); ctx.lineTo(...tip); ctx.closePath(); ctx.stroke();
          }
          ctx.font = `${0.3 * r * S}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('N', 0, -1.28 * r * S); ctx.restore();
        },
        scale(x, z, units, label) {
          const [px, py] = Pp(x, z); ctx.save(); ctx.translate(px, py); ctx.strokeStyle = ctx.fillStyle = 'rgba(48,30,14,0.85)'; ctx.lineWidth = 2;
          for (let i = 0; i < units; i++) { if (i % 2 === 0) ctx.fillRect(i * S, -0.05 * S, S, 0.1 * S); ctx.strokeRect(i * S, -0.05 * S, S, 0.1 * S); }
          ctx.restore(); api.label(label, x + units / 2, z + 0.28, 0.16);
        },
      };
      draw?.(ctx, api);
    }
  });
  const bump = pixelTex(TW / 2, TH / 2, (u, v, px, py) => { const k = ink[(py * 2) * TW + px * 2]; const g = 0.6 - k * 0.35 + (vnoise(u * 900, v * 600, 3) - 0.5) * 0.12 + (fbm(u * 120, v * 80, 3, 4) - 0.5) * 0.15; return [g, g, g]; }, { wrap: THREE.ClampToEdgeWrapping });
  const rough = pixelTex(TW / 2, TH / 2, (u, v, px, py) => { const k = ink[(py * 2) * TW + px * 2], sea = 1 - sample(A.land, u * MW - MW / 2, v * MH - MH / 2); return [1, 0.84 - k * 0.32 - sea * 0.25 + fbm(u * 30, v * 20, 3, 5) * 0.1, 1]; }, { wrap: THREE.ClampToEdgeWrapping });
  const mask = pixelTex(2048, Math.round(2048 * MH / MW), () => [1, 1, 1], {
    wrap: THREE.ClampToEdgeWrapping, draw(ctx, W, H) {
      ctx.fillStyle = '#000';
      for (const o of holes) { const cx = (o.x + MW / 2) / MW * W, cy = (o.z + MH / 2) / MH * H; ctx.beginPath(); if (o.r) ctx.ellipse(cx, cy, o.r / MW * W, o.r / MH * H, 0, 0, Math.PI * 2); else ctx.rect(cx - o.w / 2 / MW * W, cy - o.d / 2 / MH * H, o.w / MW * W, o.d / MH * H); ctx.fill(); }
    }
  });
  const geo = new THREE.PlaneGeometry(MW, MH, ...segments); geo.rotateX(-Math.PI / 2);
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i))); geo.computeVertexNormals(); }
  // les ouvertures sont aussi retirées de la géométrie (triangles entièrement dedans) : sinon l'ombre et la profondeur
  // (SSGI, SSR) verraient encore la carte au-dessus des puits ; le masque alpha garde le bord net
  if (holes.length) {
    const p = geo.attributes.position, idx = geo.index.array, keep = [], inside = i => inHole(p.getX(i), p.getZ(i));
    for (let t = 0; t < idx.length; t += 3) if (!(inside(idx[t]) && inside(idx[t + 1]) && inside(idx[t + 2]))) keep.push(idx[t], idx[t + 1], idx[t + 2]);
    geo.setIndex(keep);
  }
  const mat = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 1.1, roughness: 1, roughnessMap: rough, alphaMap: mask, alphaTest: 0.5, sheen: 0.4, sheenRoughness: 0.9, sheenColor: new THREE.Color('#fff2d8'), side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = mesh.castShadow = true;
  return { mesh, heightAt, landAt: (x, z) => sample(A.land, x, z), waterAt: (x, z) => sample(A.water, x, z), forestAt: (x, z) => sample(A.forest, x, z), inHole, size };
}

/** cadre de noyer mouluré, filet de laiton, table */
export function mapFrame([MW, MH], { border = 0.7 } = {}) {
  const g = new THREE.Group(), walnut = woodMat({ color: '#4a2e1a', dark: '#1f120a', repeat: [6, 1] }), fil = brass({ kind: 'linear', anisotropy: 0.6 });
  const prof = new THREE.Shape(); const d = border;
  [[-d / 2, -0.25], [d / 2, -0.25], [d / 2, 0.06], [d / 2 - 0.06, 0.1], [d / 2 - 0.18, 0.15], [-d / 2 + 0.12, 0.17], [-d / 2 + 0.05, 0.12], [-d / 2 + 0.02, 0.05], [-d / 2, 0.05]].forEach((p, i) => i ? prof.lineTo(...p) : prof.moveTo(...p));
  const sides = [[MW + 2 * d, 0, -MH / 2 - d / 2, 0], [MW + 2 * d, 0, MH / 2 + d / 2, Math.PI], [MH + 2 * d, -MW / 2 - d / 2, 0, -Math.PI / 2], [MH + 2 * d, MW / 2 + d / 2, 0, Math.PI / 2]];
  for (const [len, x, z, ry] of sides) {
    const geo = new THREE.ExtrudeGeometry(prof, { depth: len, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 });
    geo.translate(0, 0, -len / 2); geo.rotateY(Math.PI / 2);         // profil : x local → −z ; longueur selon x
    const m = new THREE.Mesh(geo, walnut); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m);
    const f = new THREE.Mesh(new THREE.BoxGeometry(len - 2 * d, 0.02, 0.035), fil); f.position.set(x, 0.01, z); f.rotation.y = ry; f.translateZ(d / 2 - 0.03); g.add(f);
  }
  const table = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), woodMat({ color: '#2a1a10', dark: '#120a05', repeat: [12, 4], rough: 0.55, clearcoat: 0.25 }));
  table.rotation.x = -Math.PI / 2; table.position.y = -0.25; table.receiveShadow = true; g.add(table);
  return g;
}

/**
 * Villes miniatures : towns = [{ x, z, r, n, tower? }] ; maisons enduites à toits de tuiles (deux pans), quelques clochers.
 * avoid(x, z) → true pour exclure un point (engrenages, monuments, puits).
 */
export function scatterTowns(map, towns, { avoid = () => false, plaster = ['#e8dcc2', '#d9c09a', '#e2c79e', '#cfae84', '#efe6d4', '#d7b48c', '#c99f74', '#e6cfa8'], tiles = ['#a4532f', '#b4643a', '#8e4426', '#9c5a36', '#b8704a', '#c27a50'], scale = 1, maxSlope = 0.12, seedN = 7 } = {}) {
  seed(seedN);
  const body = new THREE.BoxGeometry(1, 1, 1); body.translate(0, 0.5, 0);
  const roof = new THREE.BufferGeometry(), rv = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0, 0.5, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, 0, 0.5, 0.5];
  roof.setAttribute('position', new THREE.Float32BufferAttribute(rv, 3)); roof.setIndex([0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4, 0, 1, 4, 0, 4, 3]); roof.computeVertexNormals();
  const N = towns.reduce((s, t) => s + t.n, 0) + 10, walls = new THREE.InstancedMesh(body, plasterMat(), N), roofs = new THREE.InstancedMesh(roof, new THREE.MeshPhysicalMaterial({ roughness: 0.75 }), N);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), V = new THREE.Vector3(), Sv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let k = 0; const placed = [];
  for (const t of towns) {
    let tries = 0, c = 0; const grain = R(0, Math.PI);
    while (c < t.n && tries++ < t.n * 30 && k < N) {
      const a = R(0, Math.PI * 2), d = t.r * Math.sqrt(rnd()), x = t.x + d * Math.cos(a), z = t.z + d * Math.sin(a);
      if ((t.rMin && d < t.rMin) || avoid(x, z) || map.inHole(x, z, 0.15) || map.landAt(x, z) < 0.92 || map.waterAt(x, z) > 0.05) continue;
      const y0 = map.heightAt(x, z), slope = Math.abs(map.heightAt(x + 0.05, z) - map.heightAt(x - 0.05, z)) + Math.abs(map.heightAt(x, z + 0.05) - map.heightAt(x, z - 0.05));
      if (slope > maxSlope || placed.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < pr)) continue;
      const w = R(0.035, 0.07) * scale, dd = R(0.035, 0.06) * scale, tall = rnd() < 0.05, h = (tall ? R(0.11, 0.17) : R(0.03, 0.055)) * scale;
      const ry = grain + Math.round(R(0, 3)) * Math.PI / 2 + R(-0.12, 0.12);
      q.setFromAxisAngle(UP, ry); M.compose(V.set(x, y0 - 0.004, z), q, Sv.set(tall ? w * 0.5 : w, h, tall ? w * 0.5 : dd)); walls.setMatrixAt(k, M); walls.setColorAt(k, col.set(pick(plaster)));
      M.compose(V.set(x, y0 - 0.004 + h, z), q, Sv.set((tall ? w * 0.55 : w * 1.1), Math.min(w, dd) * (tall ? 0.9 : 0.55), (tall ? w * 0.55 : dd * 1.1))); roofs.setMatrixAt(k, M); roofs.setColorAt(k, col.set(pick(tiles)).multiplyScalar(R(0.85, 1.1)));
      placed.push([x, z, Math.min(w, dd) * 0.55]); k++; c++;
    }
  }
  walls.count = roofs.count = k;
  for (const m of [walls, roofs]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); }
  const g = new THREE.Group(); g.add(walls, roofs); g.userData.placed = placed; return g;
}

/** arbres : cyprès (fuseaux), pins parasols, feuillus ; densité selon forestAt, altitude, ou fonction density(x, z) */
export function scatterTrees(map, { tries = 30000, avoid = () => false, density, greens = ['#2f4a26', '#3a5a2c', '#2a3f22', '#4a6332', '#35502a', '#56693a'], seedN = 11 } = {}) {
  seed(seedN);
  const [MW, MH] = map.size;
  const cyp = new THREE.ConeGeometry(0.5, 1, 10, 3); cyp.translate(0, 0.5, 0);
  const pin = new THREE.IcosahedronGeometry(0.5, 2); pin.scale(1, 0.42, 1); pin.translate(0, 1, 0);
  const oak = new THREE.IcosahedronGeometry(0.5, 2); oak.translate(0, 0.75, 0);
  const trunk = new THREE.CylinderGeometry(0.06, 0.09, 1, 6); trunk.translate(0, 0.5, 0);
  const leaf = new THREE.MeshPhysicalMaterial({ roughness: 0.92, sheen: 0.7, sheenRoughness: 0.6, sheenColor: new THREE.Color('#a8bb84'), flatShading: true });
  const N = 9000, I = { cyp: new THREE.InstancedMesh(cyp, leaf, N), pin: new THREE.InstancedMesh(pin, leaf, N), oak: new THREE.InstancedMesh(oak, leaf, N), trunk: new THREE.InstancedMesh(trunk, new THREE.MeshPhysicalMaterial({ color: '#4a3524', roughness: 0.9 }), 2 * N) };
  const n = { cyp: 0, pin: 0, oak: 0, trunk: 0 }, M = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), V = new THREE.Vector3(), Sv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const put = (kind, x, y, z, sx, sy, sz, c) => { if (n[kind] >= I[kind].count) return; q.setFromAxisAngle(UP, R(0, 6.28)); M.compose(V.set(x, y, z), q, Sv.set(sx, sy, sz)); I[kind].setMatrixAt(n[kind], M); if (c) I[kind].setColorAt(n[kind], c); n[kind]++; };
  for (let i = 0; i < tries; i++) {
    const x = R(-MW / 2 + 0.2, MW / 2 - 0.2), z = R(-MH / 2 + 0.2, MH / 2 - 0.2);
    if (avoid(x, z) || map.inHole(x, z, 0.15) || map.landAt(x, z) < 0.95 || map.waterAt(x, z) > 0.02) continue;
    const h = map.heightAt(x, z), f = map.forestAt(x, z), d = density ? density(x, z, h, f) : 0.04 + f * 0.9 + (h > 0.08 ? 0.4 * (1 - smooth((h - 0.7) / 0.4)) : 0);
    if (rnd() > d) continue;
    const s = R(0.7, 1.35); col.set(pick(greens)).multiplyScalar(R(0.8, 1.15));
    const kind = f > 0.5 && h < 0.08 ? (rnd() < 0.85 ? 'pin' : 'oak') : h > 0.08 ? (rnd() < 0.6 ? 'oak' : 'pin') : (rnd() < 0.45 ? 'cyp' : 'oak');
    if (kind === 'cyp') put('cyp', x, h - 0.003, z, 0.022 * s, 0.1 * s, 0.022 * s, col);
    else { const ht = 0.07 * s, w = (kind === 'pin' ? 0.075 : 0.06) * s; put(kind, x, h, z, w, kind === 'pin' ? ht : w, w, col); put('trunk', x, h, z, 0.1, kind === 'pin' ? ht : w * 0.8, 0.1); }
  }
  const g = new THREE.Group();
  for (const k in I) { I[k].count = n[k]; I[k].castShadow = I[k].receiveShadow = true; I[k].computeBoundingSphere(); g.add(I[k]); }
  return g;
}

/** rempart : polyligne fermée de murs crénelés et de tours, posée sur le relief */
export function cityWall(map, pts, { h = 0.07, t = 0.025, towerEvery = 0.45, color = '#c9a57c', avoid = () => false } = {}) {
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.85 }), g = new THREE.Group(), seg = [], towers = [];
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0); const tw = new THREE.CylinderGeometry(0.5, 0.55, 1, 10); tw.translate(0, 0.5, 0);
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 0.12));
    for (let j = 0; j < n; j++) {
      const x = lerp(ax, bx, (j + 0.5) / n), z = lerp(az, bz, (j + 0.5) / n); if (avoid(x, z) || map.inHole(x, z, 0.1)) continue;
      seg.push([x, map.heightAt(x, z), z, L / n * 1.04, Math.atan2(-(bz - az), bx - ax)]);
    }
    const nt = Math.max(1, Math.round(L / towerEvery)); for (let j = 0; j < nt; j++) { const x = lerp(ax, bx, j / nt), z = lerp(az, bz, j / nt); if (!avoid(x, z) && !map.inHole(x, z, 0.1)) towers.push([x, map.heightAt(x, z), z]); }
  }
  const W = new THREE.InstancedMesh(box, mat, seg.length), T = new THREE.InstancedMesh(tw, mat, towers.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  seg.forEach(([x, y, z, L, a], i) => { q.setFromAxisAngle(UP, a); M.compose(new THREE.Vector3(x, y - 0.01, z), q, new THREE.Vector3(L, h, t)); W.setMatrixAt(i, M); });
  towers.forEach(([x, y, z], i) => { M.compose(new THREE.Vector3(x, y - 0.01, z), new THREE.Quaternion(), new THREE.Vector3(t * 2.4, h * 1.45, t * 2.4)); T.setMatrixAt(i, M); });
  for (const m of [W, T]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); }
  return g;
}
