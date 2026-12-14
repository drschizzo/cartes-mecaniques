// LA TOUR DE PISE — preuve de concept du moteur « cartes mécaniques ».
// Une carte en relief de la plaine de l'Arno (Pise, Lucques, Livourne, le Monte Pisano, la mer Ligure) ; au centre, un
// diaphragme en laiton gravé s'ouvre, la tour se lève sur ses crémaillères, ses galeries se déploient, la chambre des
// cloches sort du sommet, puis la tour prend son inclinaison (≈ 4° vers le sud). Elle redescend et le diaphragme se referme.
//
// Repères : tour de 8 niveaux (rez-de-chaussée à arcature aveugle de 15 arcs, 6 galeries de 30 colonnes, chambre des
// cloches à 7 cloches) ; construite de 1173 à 1372 ; ≈ 56 m de haut, ≈ 15,5 m de diamètre à la base ; inclinaison
// ramenée à ≈ 3,97° après les travaux de 1990-2001. Le reste (relief, distances) est comprimé et stylisé.
//
// BOUCLE (33 s)
//   0.0  survol de la carte ; le diaphragme est fermé
//   2.6  le diaphragme s'ouvre (la couronne dentée et ses satellites tournent)
//   4.4  la tour monte du puits sur trois crémaillères ; chaque galerie déploie sa colonnade en sortant
//  13.0  la chambre des cloches sort du sommet
//  14.8  la tour s'incline au sud (ressort amorti)
//  15–24 lumière rasante, gros plans sur les galeries
//  23.6  elle se redresse, la chambre des cloches rentre, la tour redescend, le diaphragme se referme (32.2)
import {
  THREE, setup, run, onUpdate, cameraPath, sunPath, LOOK,
  clamp, lerp, smooth, ease, spring, loopSpline, seed, R, rnd, pick, fbm, ridged, vnoise, mix3,
  pixelTex, metalMaps, metalMat, brass, oldBrass, copper, steel, bluedSteel, bronze, marbleMat, woodMat, feltMat,
  gear, gearShape, plate, GearTrain, circlePath, screwHead, mergeGeometries,
} from 'cartes';

const D = 33;
const { scene, world } = setup({ duration: D });
seed(1173)

// ═══════════════════════════════ LA CARTE EN RELIEF ═══════════════════════════════
const MW = 24, MH = 16, HR = 0.92;                 // carte 24 × 16, trou central (puits) de rayon 0,92
const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - ax - k * dx, z - az - k * dz); };
const coastX = z => -4.7 + (fbm(3.1, z * 0.16 + 5, 4, 2) - 0.5) * 1.8 + 0.35 * Math.sin(z * 0.45 + 1);
const ARNO = [[12.6, 2.9], [10, 2.1], [7.6, 2.8], [5.4, 2.0], [3.2, 2.7], [1.0, 2.3], [-1.2, 2.75], [-3.0, 2.2], [-4.6, 2.45], [-6, 2.4]];
const SERCHIO = [[3.5, -8.5], [2.2, -6.4], [0.4, -5.0], [-1.6, -4.2], [-3.4, -3.4], [-6, -3.2]];
const polyDist = (P, x, z) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, segDist(x, z, ...P[i], ...P[i + 1])); return d; };
function terrain(x, z) {
  const dc = x - coastX(z), land = smooth((dc + 0.05) / 0.22), r = Math.hypot(x, z), flat = smooth((r - 2.3) / 1.6);
  const mp = Math.exp(-(segDist(x, z, 3.2, -2.9, 8.2, -6.6) ** 2) / (2 * 1.15 ** 2));
  const ap = Math.exp(-(Math.hypot(x + 0.8, z + 9.4) ** 2) / (2 * 2.9 ** 2)) + Math.exp(-(Math.hypot(x - 10.5, z + 8.6) ** 2) / (2 * 2.2 ** 2)) * 0.8;
  const cp = Math.exp(-(Math.hypot(x - 7.5, z - 6.4) ** 2) / (2 * 2.6 ** 2));
  const rg = ridged(x * 0.62, z * 0.62, 6, 7);
  const rd = polyDist(ARNO, x + (fbm(x * 0.5, 3, 3, 5) - 0.5) * 0.0, z + (fbm(x * 0.9, 7, 3, 6) - 0.5) * 0.35);
  const sd = polyDist(SERCHIO, x, z + (fbm(x * 0.8, 1, 3, 8) - 0.5) * 0.3);
  let hl = (mp * 0.62 + ap * 1.15) * Math.pow(rg, 1.25) + cp * 0.28 * fbm(x * 0.6, z * 0.6, 5, 9) + 0.035 * fbm(x * 0.5, z * 0.5, 4, 11);
  hl *= flat * smooth(Math.min(MW / 2 - Math.abs(x), MH / 2 - Math.abs(z)) / 1.4);
  let h = lerp(-0.045 - 0.02 * smooth(-dc / 3), hl, land);
  const rm = (1 - smooth((rd - 0.045) / 0.05)) * land, sm = (1 - smooth((sd - 0.03) / 0.04)) * land;
  h = lerp(h, -0.03, Math.max(rm, sm));
  return { h, land, dc, rd: Math.min(rd, sd + 0.015), mtn: hl };
}
// grille de hauteurs (sert à la géométrie, à la texture, à la pose des arbres et maisons)
const GW = 1536, GH = 1024, HG = new Float32Array(GW * GH), LG = new Float32Array(GW * GH), DCG = new Float32Array(GW * GH), RDG = new Float32Array(GW * GH);
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
  const x = (i + 0.5) / GW * MW - MW / 2, z = (j + 0.5) / GH * MH - MH / 2, T = terrain(x, z), k = j * GW + i;
  HG[k] = T.h; LG[k] = T.land; DCG[k] = T.dc; RDG[k] = T.rd;
}
const sample = (A, x, z) => {
  const fx = clamp((x + MW / 2) / MW * GW - 0.5, 0, GW - 1.001), fz = clamp((z + MH / 2) / MH * GH - 0.5, 0, GH - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * GW + i;
  return lerp(lerp(A[k], A[k + 1], u), lerp(A[k + GW], A[k + GW + 1], u), v);
};
const heightAt = (x, z) => sample(HG, x, z);

// texture de la carte : parchemin, gravure à l'encre sépia, hachures de la mer, courbes de niveau, ombrage
const TW = 3072, TH = 2048;
const PAPER = [0.86, 0.79, 0.64], INK = [0.2, 0.13, 0.07], SEA = [0.6, 0.64, 0.6], RIVER = [0.36, 0.45, 0.5], HIGH = [0.66, 0.6, 0.45];
const inkAt = new Float32Array(TW * TH);
const mapTex = pixelTex(TW, TH, (u, v, px, py) => {
  const x = u * MW - MW / 2, z = v * MH - MH / 2;
  const h = sample(HG, x, z), land = sample(LG, x, z), dc = sample(DCG, x, z), rd = sample(RDG, x, z);
  const e = 0.02, gx = (sample(HG, x + e, z) - sample(HG, x - e, z)) / (2 * e), gz = (sample(HG, x, z + e) - sample(HG, x, z - e)) / (2 * e);
  const shade = clamp(1 + (-gx * 0.7 - gz * 0.7) * 0.55, 0.55, 1.35);
  const stain = fbm(u * 7, v * 5, 6, 91), edge = Math.min(u, 1 - u, v * 1.5, (1 - v) * 1.5);
  let c = PAPER.map(q => q * (0.9 + stain * 0.16) * (0.78 + 0.22 * smooth(edge * 9)));
  c = mix3(c, mix3(SEA, c, 0.35), 1 - land);
  c = mix3(c, HIGH, clamp(h * 1.1) * land);
  c = c.map(q => q * lerp(1, shade, land));
  let ink = 0;
  if (land < 0.5) {                                               // mer : lignes de rivage gravées, puis hachures horizontales
    const d = -dc, rip = Math.abs(((d * 7.5 + fbm(x * 0.6, z * 0.6, 3, 4) * 0.4) % 1) - 0.5);
    ink = Math.max(ink, (1 - smooth((rip - 0.03) / 0.03)) * (1 - smooth((d - 0.2) / 1.8)) * 0.55);
    const hz = Math.abs(((z * 11) % 1 + 1) % 1 - 0.5); ink = Math.max(ink, (1 - smooth((hz - 0.06) / 0.05)) * 0.16 * smooth((d - 0.8) / 1.5));
  }
  ink = Math.max(ink, (1 - smooth((Math.abs(dc) - 0.012) / 0.014)) * 0.95);   // trait de côte
  if (land > 0.5 && h > 0.06) { const cl = Math.abs(((h / 0.075) % 1) - 0.5); ink = Math.max(ink, (1 - smooth((0.5 - cl - 0.035) / 0.03)) * 0.45); }
  if (land > 0.5 && h > 0.12) {                                   // hachures de relief dans la pente
    const ang = Math.atan2(gz, gx), s = Math.hypot(gx, gz), hh = Math.abs(((x * Math.cos(ang) + z * Math.sin(ang)) * 0 + (x * -Math.sin(ang) + z * Math.cos(ang)) * 28) % 1);
    ink = Math.max(ink, (hh < 0.18 ? 1 : 0) * clamp(s * 0.25) * 0.4);
  }
  const rv = 1 - smooth((rd - 0.04) / 0.012), rb = (1 - smooth((Math.abs(rd - 0.05) - 0.006) / 0.006));
  c = mix3(c, RIVER, rv * land); ink = Math.max(ink, rb * land * 0.85);
  const gxl = Math.abs(((x / 2) % 1 + 1) % 1 - 0.5), gzl = Math.abs(((z / 2) % 1 + 1) % 1 - 0.5);
  const grid = (1 - smooth((0.5 - Math.max(gxl, gzl) - 0.0025) / 0.002)) * 0.22;
  c = mix3(c, [0.55, 0.25, 0.15], grid);
  c = mix3(c, INK, ink);
  inkAt[py * TW + px] = Math.max(ink, grid * 0.5);
  return c;
}, {
  srgb: true, wrap: THREE.ClampToEdgeWrapping, draw(ctx, W, H) {
    const P = (x, z) => [(x + MW / 2) / MW * W, (z + MH / 2) / MH * H], S = W / MW;
    const label = (txt, x, z, size, { rot = 0, italic = true, spacing = 0.12, color = 'rgba(52,32,16,0.9)', weight = '' } = {}) => {
      ctx.save(); const [px, py] = P(x, z); ctx.translate(px, py); ctx.rotate(rot);
      ctx.font = `${italic ? 'italic ' : ''}${weight} ${size * S}px "Liberation Serif", "Times New Roman", serif`; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing * size * S}px`;
      ctx.fillText(txt, 0, 0); ctx.restore();
    };
    label('MARE LIGVSTICVM', -8.6, 0.2, 0.42, { rot: -Math.PI / 2, spacing: 0.45 });
    label('Pisa', 1.35, 1.6, 0.34, {});
    label('Lucca', 6.6, -6.45, 0.3, {});
    label('Livorno', -2.35, 7.15, 0.28, {});
    label('Arnus fl.', 7.6, 3.45, 0.22, { rot: 0.18 });
    label('Auser fl.', 1.0, -5.9, 0.2, { rot: 0.5 });
    label('MONTE PISANO', 5.5, -3.2, 0.26, { rot: -0.64, italic: false, spacing: 0.35 });
    label('ALPI APVANE', -0.6, -6.75, 0.24, { italic: false, spacing: 0.4 });
    label('Marina di Pisa', -3.6, 3.15, 0.17, {});
    label('S. Rossore', -2.4, -1.4, 0.17, {});
    // cartouche
    const [cx, cy] = P(8.9, 6.2); ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(52,32,16,0.85)'; ctx.lineWidth = 3; ctx.strokeRect(-2.6 * S, -0.9 * S, 5.2 * S, 1.8 * S); ctx.lineWidth = 1.2; ctx.strokeRect(-2.5 * S, -0.8 * S, 5.0 * S, 1.6 * S); ctx.restore();
    label('TVRRIS PISANA', 8.9, 5.85, 0.36, { italic: false, spacing: 0.3 });
    label('Campanile della Cattedrale · MCLXXIII – MCCCLXXII', 8.9, 6.42, 0.16, {});
    label('Planities Arni fluminis', 8.9, 6.75, 0.14, {});
    // rose des vents
    const [rx, ry] = P(-9.4, -5.4); ctx.save(); ctx.translate(rx, ry); ctx.strokeStyle = 'rgba(52,32,16,0.85)'; ctx.fillStyle = 'rgba(52,32,16,0.75)';
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 1.05 * S, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 0.95 * S, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8 - Math.PI / 2, L = (i % 4 === 0 ? 1.0 : i % 2 === 0 ? 0.7 : 0.45) * S, w = (i % 4 === 0 ? 0.12 : 0.07) * S;
      const tip = [Math.cos(a) * L, Math.sin(a) * L], l = [Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w], r = [-l[0], -l[1]];
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(...l); ctx.lineTo(...tip); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(...r); ctx.lineTo(...tip); ctx.closePath(); ctx.stroke();
    }
    ctx.font = `${0.3 * S}px "Liberation Serif", serif`; ctx.textAlign = 'center'; ctx.fillText('N', 0, -1.25 * S); ctx.restore();
  }
});
// relief gravé (bump) et brillance de l'encre
const mapBump = pixelTex(TW / 2, TH / 2, (u, v, px, py) => { const k = inkAt[(py * 2) * TW + px * 2]; const g = 0.6 - k * 0.35 + (vnoise(u * 900, v * 600, 3) - 0.5) * 0.12 + (fbm(u * 120, v * 80, 3, 4) - 0.5) * 0.15; return [g, g, g]; }, { wrap: THREE.ClampToEdgeWrapping });
const mapRough = pixelTex(TW / 2, TH / 2, (u, v, px, py) => { const k = inkAt[(py * 2) * TW + px * 2]; const sea = 1 - sample(LG, u * MW - MW / 2, v * MH - MH / 2); return [1, 0.82 - k * 0.3 - sea * 0.25 + fbm(u * 30, v * 20, 3, 5) * 0.1, 1]; }, { wrap: THREE.ClampToEdgeWrapping });
const holeMask = pixelTex(2048, 1366, u => [1, 1, 1], {
  wrap: THREE.ClampToEdgeWrapping, draw(ctx, W, H) { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse((MW / 2) / MW * W, (MH / 2) / MH * H, HR / MW * W, HR / MH * H, 0, 0, Math.PI * 2); ctx.fill(); }
});
const mapGeo = new THREE.PlaneGeometry(MW, MH, 768, 512); mapGeo.rotateX(-Math.PI / 2);
{ const p = mapGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.hypot(p.getX(i), p.getZ(i)) < HR + 0.1 ? 0 : heightAt(p.getX(i), p.getZ(i))); mapGeo.computeVertexNormals(); }
const mapMat = new THREE.MeshPhysicalMaterial({ map: mapTex, bumpMap: mapBump, bumpScale: 1.1, roughness: 1, roughnessMap: mapRough, alphaMap: holeMask, alphaTest: 0.5, sheen: 0.4, sheenRoughness: 0.9, sheenColor: new THREE.Color('#fff2d8'), side: THREE.DoubleSide });
const map = new THREE.Mesh(mapGeo, mapMat); map.receiveShadow = map.castShadow = true; world.add(map);

// cadre en noyer, filets de laiton, table
const walnut = woodMat({ color: '#4a2e1a', dark: '#1f120a', repeat: [6, 1] });
const frameBrass = brass({ kind: 'linear', anisotropy: 0.6 });
for (const [w, d, x, z, rot] of [[MW + 1.4, 0.7, 0, -MH / 2 - 0.35, 0], [MW + 1.4, 0.7, 0, MH / 2 + 0.35, 0], [MH, 0.7, -MW / 2 - 0.35, 0, 1], [MH, 0.7, MW / 2 + 0.35, 0, 1]]) {
  const prof = new THREE.Shape(); prof.moveTo(-d / 2, -0.25); prof.lineTo(d / 2, -0.25); prof.lineTo(d / 2, 0.05); prof.lineTo(d / 2 - 0.08, 0.12); prof.lineTo(-d / 2 + 0.1, 0.16); prof.lineTo(-d / 2 + 0.03, 0.1); prof.lineTo(-d / 2, 0.06); prof.lineTo(-d / 2, -0.25);
  const g = new THREE.ExtrudeGeometry(prof, { depth: w, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
  const m = new THREE.Mesh(g, walnut); m.position.set(x, 0, z); if (rot) m.rotation.y = Math.PI / 2; if (z > 0 && !rot) m.rotation.y = Math.PI; if (x > 0 && rot) m.rotation.y = -Math.PI / 2;
  m.castShadow = m.receiveShadow = true; world.add(m);
  const fil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.02, 0.03), frameBrass); fil.position.set(x, 0.012, z); fil.rotation.y = m.rotation.y; fil.translateZ(0.33); world.add(fil);
}
const table = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), woodMat({ color: '#2a1a10', dark: '#120a05', repeat: [10, 3], rough: 0.6, clearcoat: 0.2 }));
table.rotation.x = -Math.PI / 2; table.position.y = -0.25; table.receiveShadow = true; world.add(table);

// ═══════════════════════════════ LE PUITS ET LE DIAPHRAGME ═══════════════════════════════
const DEPTH = 3.75;
const wellMat = bluedSteel({ kind: 'linear', side: THREE.DoubleSide });
const well = new THREE.Mesh(new THREE.CylinderGeometry(HR, HR, DEPTH, 96, 1, true), wellMat); well.position.y = -DEPTH / 2; well.receiveShadow = true; world.add(well);
const wellFloor = new THREE.Mesh(new THREE.CircleGeometry(HR, 64), wellMat); wellFloor.rotation.x = -Math.PI / 2; wellFloor.position.y = -DEPTH; world.add(wellFloor);
// trois crémaillères le long du puits
const RACKA = [Math.PI / 2, Math.PI / 2 + 2 * Math.PI / 3, Math.PI / 2 + 4 * Math.PI / 3], MOD = 0.0265;
{
  const toothG = new THREE.BoxGeometry(0.03, MOD * 1.1, 0.07); const n = Math.floor(DEPTH / (Math.PI * MOD)), teeth = new THREE.InstancedMesh(toothG, steel({ kind: 'linear' }), n * 3);
  const bar = new THREE.BoxGeometry(0.05, DEPTH, 0.09), M = new THREE.Matrix4(); let k = 0;
  for (const a of RACKA) {
    const b = new THREE.Mesh(bar, steel({ kind: 'linear' })); b.position.set((HR - 0.01) * Math.cos(a), -DEPTH / 2, -(HR - 0.01) * Math.sin(a)); b.rotation.y = a; b.castShadow = true; world.add(b);
    for (let i = 0; i < n; i++) { M.makeRotationY(a); M.setPosition((HR - 0.045) * Math.cos(a), -DEPTH + (i + 0.5) * Math.PI * MOD, -(HR - 0.045) * Math.sin(a)); teeth.setMatrixAt(k++, M); }
  }
  teeth.castShadow = true; world.add(teeth);
}

// gravure commune au diaphragme et à la couronne : rose des vents, inscription, graduations
const S_ART = 1.15;
function engravedBrass() {
  const base = metalMaps('circular', '#d9ad5f', '#77603a', 0.45, 2048), W = 2048, C = W / 2, K = C / S_ART;
  const ink = document.createElement('canvas'); ink.width = ink.height = W; const g = ink.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, W); g.translate(C, C); g.strokeStyle = g.fillStyle = '#3a2810';
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r * K, 0, Math.PI * 2); g.stroke(); };
  ring(0.81, 5); ring(0.785, 2); ring(0.6, 3); ring(0.585, 1.5); ring(0.25, 3); ring(0.235, 1.5); ring(0.875, 2); ring(1.0, 2);
  for (let i = 0; i < 180; i++) { const a = i * Math.PI / 90, L = i % 15 === 0 ? 0.075 : i % 5 === 0 ? 0.05 : 0.03; g.lineWidth = i % 5 === 0 ? 3 : 1.6; g.beginPath(); g.moveTo(Math.cos(a) * 0.885 * K, Math.sin(a) * 0.885 * K); g.lineTo(Math.cos(a) * (0.885 + L) * K, Math.sin(a) * (0.885 + L) * K); g.stroke(); }
  g.font = `${0.045 * K}px "Liberation Serif", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const rom = ['N', 'XXX', 'LX', 'E', 'CXX', 'CL', 'S', 'CCX', 'CCXL', 'O', 'CCC', 'CCCXXX'];
  for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6 - Math.PI / 2); g.translate(0.98 * K, 0); g.rotate(Math.PI / 2); g.fillText(rom[i], 0, 0); g.restore(); }
  const txt = ' CAMPANILE · DELLA · CATTEDRALE · DI · PISA · ANNO · DOMINI · MCLXXIII · AD · MCCCLXXII · OPVS · MIRABILE ·';
  g.font = `${0.06 * K}px "Liberation Serif", serif`;
  for (let i = 0; i < txt.length; i++) { g.save(); g.rotate(-Math.PI / 2 + i / txt.length * Math.PI * 2); g.translate(0.695 * K, 0); g.rotate(Math.PI / 2); g.fillText(txt[i], 0, 0); g.restore(); }
  for (let i = 0; i < 16; i++) {                                  // rose des vents à 16 branches, une moitié hachurée
    const a = i * Math.PI / 8 - Math.PI / 2, L = (i % 4 === 0 ? 0.58 : i % 2 === 0 ? 0.42 : 0.3) * K, w = (i % 4 === 0 ? 0.075 : 0.05) * K;
    const tip = [Math.cos(a) * L, Math.sin(a) * L], l = [Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w], r = [-l[0], -l[1]];
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(...l); g.lineTo(...tip); g.lineTo(...r); g.closePath(); g.stroke();
    g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(...l); g.lineTo(...tip); g.closePath(); g.clip(); g.lineWidth = 1.2;
    for (let s = -40; s <= 40; s++) { const q = s * 0.008 * K; g.beginPath(); g.moveTo(Math.cos(a) * -K + Math.cos(a + Math.PI / 2) * q, Math.sin(a) * -K + Math.sin(a + Math.PI / 2) * q); g.lineTo(Math.cos(a) * K + Math.cos(a + Math.PI / 2) * q, Math.sin(a) * K + Math.sin(a + Math.PI / 2) * q); g.stroke(); }
    g.restore();
  }
  g.beginPath(); g.arc(0, 0, 0.06 * K, 0, Math.PI * 2); g.fill();
  const mix = (src, fn) => { const c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d'); x.drawImage(src, 0, 0, W, W); fn(x); const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t; };
  const map = mix(base.map.image, x => { x.globalCompositeOperation = 'multiply'; x.globalAlpha = 0.9; x.drawImage(ink, 0, 0); });
  map.colorSpace = THREE.SRGBColorSpace;
  const rough = mix(base.rough.image, x => { x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.5; x.filter = 'invert(1)'; x.drawImage(ink, 0, 0); });
  const bump = mix(ink, x => { x.filter = 'blur(1.5px)'; x.drawImage(ink, 0, 0); });
  return new THREE.MeshPhysicalMaterial({ map, metalness: 1, roughness: 1, roughnessMap: rough, bumpMap: bump, bumpScale: 1.5, anisotropy: 0.7, anisotropyMap: base.aniso });
}
const artMat = engravedBrass();

// six lames du diaphragme (secteurs) : elles glissent sous la carte
const blades = [];
for (let i = 0; i < 6; i++) {
  const a0 = i * Math.PI / 3 + 0.004, a1 = (i + 1) * Math.PI / 3 - 0.004, sh = new THREE.Shape(); sh.moveTo(0.004 * Math.cos((a0 + a1) / 2), 0.004 * Math.sin((a0 + a1) / 2));
  for (let k = 0; k <= 24; k++) { const a = a0 + (a1 - a0) * k / 24; sh.lineTo((HR + 0.05) * Math.cos(a), (HR + 0.05) * Math.sin(a)); }
  const m = new THREE.Mesh(plate(sh, 0.016, { S: S_ART, bevel: 0.002 }), artMat); m.castShadow = m.receiveShadow = true;
  const holder = new THREE.Group(); holder.add(m); holder.position.y = i % 2 ? -0.022 : -0.04; holder.userData.dir = (a0 + a1) / 2; world.add(holder); blades.push(holder);
}

// couronne dentée autour du puits, et ses satellites posés sur la carte
const train = new GearTrain();
const ringShape = gearShape({ N: 80, m: MOD, hole: 0.84 });
const ring = new THREE.Group(); ring.userData = { N: 80, m: MOD, rp: ringShape.rp, ra: ringShape.ra, thick: 0.045 };
{ const m = new THREE.Mesh(plate(ringShape.shape, 0.045, { S: S_ART, bevel: 0.004 }), artMat); m.castShadow = m.receiveShadow = true; ring.add(m); }
for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, s = screwHead(0.011, steel()); s.position.set(0.865 * Math.cos(a), 0.053, -0.865 * Math.sin(a)); s.rotation.y = a * 3.1; ring.add(s); }
world.add(train.add(ring, {}));
const gA = train.addMeshed(gear({ N: 24, m: MOD, thick: 0.04, mat: brass(), hubMat: steel() }), ring, 160 * Math.PI / 180, 0.003);
const gB = train.addMeshed(gear({ N: 14, m: MOD, thick: 0.035, mat: steel(), hubMat: bluedSteel() }), gA, 105 * Math.PI / 180, 0.003);
const gC = train.addMeshed(gear({ N: 36, m: MOD, thick: 0.04, spokes: 6, mat: copper(), hubMat: steel() }), ring, 35 * Math.PI / 180, 0.003);
const gD = gear({ N: 12, m: MOD, thick: 0.04, mat: bluedSteel(), axle: false }); gD.userData.N = 12; train.addCoaxial(gD, gC, 0.045);
const gE = train.addMeshed(gear({ N: 30, m: MOD, thick: 0.035, spokes: 5, mat: oldBrass(), hubMat: steel() }), gD, 70 * Math.PI / 180, 0.048);
const gF = train.addMeshed(gear({ N: 20, m: MOD, thick: 0.04, mat: brass(), hubMat: bluedSteel() }), ring, 250 * Math.PI / 180, 0.003);
const gG = train.addMeshed(gear({ N: 44, m: MOD, thick: 0.04, spokes: 6, mat: oldBrass(), hubMat: steel() }), gF, 200 * Math.PI / 180, 0.003);
for (const g of [gA, gB, gC, gD, gE, gF, gG]) world.add(g);
// colonne du pignon surélevé E (et socles des axes)
{ const p = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.05, 24), steel()); p.position.set(gE.position.x, 0.024, gE.position.z); p.castShadow = true; world.add(p); }

// ═══════════════════════════════ LA TOUR ═══════════════════════════════
const Rt = 0.42;
const marble = marbleMat({ repeat: [2, 1] });
const marbleWall = marbleMat({ courses: 10, blocks: 26, repeat: [1, 1] });
const marbleCore = marbleMat({ courses: 7, blocks: 18, repeat: [1, 1], color: '#e6dfd1' });
const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const mesh = (g, m, parent) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

const towerLift = new THREE.Group(), towerTilt = new THREE.Group(); world.add(towerLift); towerLift.add(towerTilt);
// plateau de laiton (ferme le puits en haut), pelouse de feutre (la place des Miracles), trois pignons sur les crémaillères
mesh(new THREE.CylinderGeometry(HR - 0.015, HR - 0.015, 0.06, 96), oldBrass(), towerLift).position.y = -0.03;
const lawn = mesh(new THREE.CylinderGeometry(HR - 0.06, HR - 0.06, 0.008, 96), feltMat('#46602e'), towerLift); lawn.position.y = 0.004;
const pinions = RACKA.map(a => {
  const holder = new THREE.Group(); holder.rotation.y = a; holder.position.y = -0.1; towerLift.add(holder);
  const axis = new THREE.Group(); axis.position.x = HR - 0.045 - 0.035 - 0.159; axis.rotation.x = Math.PI / 2; holder.add(axis);
  const p = gear({ N: 12, m: MOD, thick: 0.06, mat: steel(), axle: false }); p.position.y = -0.03; axis.add(p);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), bluedSteel()); arm.position.set(HR - 0.5, 0.05, 0); holder.add(arm);
  return p;
});

let y = 0.008;
// soubassement à trois degrés
mesh(lathe([[0, 0], [Rt * 1.17, 0], [Rt * 1.17, 0.022], [Rt * 1.115, 0.022], [Rt * 1.115, 0.044], [Rt * 1.06, 0.044], [Rt * 1.06, 0.066], [0, 0.066]]), marble, towerTilt).position.y = y;
y += 0.066;
const cornice = (y0, rIn, rOut) => mesh(lathe([[rIn, 0], [rOut * 0.96, 0], [rOut * 0.985, 0.008], [rOut, 0.016], [rOut, 0.03], [rOut * 0.97, 0.036], [rOut * 0.93, 0.04], [rIn, 0.04]]), marble, towerTilt).position.y = y0;

// colonne (lathe, unité : rayon du fût 1, hauteur 1) puis arcade (panneau à arc en plein cintre)
function columnGeo(r, h) {
  const P = [[0, 0], [1.55, 0], [1.55, 0.03], [1.45, 0.04], [1.38, 0.055], [1.2, 0.065], [1.05, 0.075], [1.0, 0.09], [0.94, 0.84], [0.98, 0.86], [1.15, 0.88], [1.4, 0.93], [1.6, 0.955], [1.6, 1.0], [0, 1.0]];
  const g = lathe(P, 20); g.scale(r, h, r); return g;
}
function archGeo(c, rise, thick) {
  const r = c / 2 - Math.max(0.006, c * 0.13), H = r + rise, s = new THREE.Shape();
  s.moveTo(-c / 2, 0); s.lineTo(-r, 0); for (let i = 0; i <= 20; i++) { const a = Math.PI - i / 20 * Math.PI; s.lineTo(r * Math.cos(a), r * Math.sin(a)); }
  s.lineTo(c / 2, 0); s.lineTo(c / 2, H); s.lineTo(-c / 2, H); s.lineTo(-c / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 12 });
  g.translate(0, 0, -thick / 2); g.scale(1, 1, 1); g.computeBoundingBox(); return { g, H };
}
const floors = [];
function colonnade({ y0, n, rCol, colR, h, rise, thick, rCore, engaged = false, parent = towerTilt, phase = 0 }) {
  const c = 2 * Math.PI * rCol / n, A = archGeo(c, rise, thick), colH = h - A.H;
  const cols = new THREE.InstancedMesh(columnGeo(colR, colH), marble, n), arch = new THREE.InstancedMesh(A.g, marble, n);
  cols.castShadow = cols.receiveShadow = arch.castShadow = arch.receiveShadow = true; parent.add(cols, arch);
  const f = { y0, n, rCol, rIn: engaged ? rCore - colR * 0.2 : rCore * 0.72, colH, cols, arch, phase, deploy: -1 };
  floors.push(f); return f;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function setDeploy(f, k) {
  if (Math.abs(f.deploy - k) < 1e-5) return; f.deploy = k;
  const r = lerp(f.rIn, f.rCol, k), sx = r / f.rCol;
  for (let i = 0; i < f.n; i++) {
    const a = f.phase + i / f.n * Math.PI * 2;
    Q.setFromAxisAngle(UP, a); M4.compose(V.set(r * Math.cos(a), f.y0, -r * Math.sin(a)), Q, Sv.set(1, 1, 1)); f.cols.setMatrixAt(i, M4);
    const ab = a + Math.PI / f.n; Q.setFromAxisAngle(UP, ab + Math.PI / 2);
    const ra = r * Math.cos(Math.PI / f.n);
    M4.compose(V.set(ra * Math.cos(ab), f.y0 + f.colH, -ra * Math.sin(ab)), Q, Sv.set(sx, 1, 1)); f.arch.setMatrixAt(i, M4);
  }
  f.cols.instanceMatrix.needsUpdate = f.arch.instanceMatrix.needsUpdate = true;
  f.cols.computeBoundingSphere(); f.arch.computeBoundingSphere();
}
// rez-de-chaussée : mur plein, 15 arcs aveugles sur demi-colonnes
const H0 = 0.52;
{ const core = mesh(new THREE.CylinderGeometry(Rt * 0.98, Rt * 0.98, H0, 128, 1, true), marbleWall, towerTilt); core.position.y = y + H0 / 2; }
colonnade({ y0: y, n: 15, rCol: Rt * 0.985 + 0.012, colR: 0.026, h: H0 - 0.01, rise: 0.022, thick: 0.02, rCore: Rt * 0.98, engaged: true });
y += H0; cornice(y, Rt * 0.6, Rt * 1.075); y += 0.04;
// six galeries de trente colonnes autour d'un noyau
const HG6 = 0.3, galleryBase = [], RB0 = Rt * 0.62;
for (let k = 0; k < 6; k++) {
  const core = mesh(new THREE.CylinderGeometry(Rt * 0.74, Rt * 0.74, HG6, 96, 1, true), marbleCore, towerTilt); core.position.y = y + HG6 / 2;
  colonnade({ y0: y, n: 30, rCol: Rt * 1.0, colR: 0.0145, h: HG6, rise: 0.02, thick: 0.018, rCore: Rt * 0.74, phase: k % 2 ? Math.PI / 30 : 0 });
  galleryBase.push(y);
  y += HG6; cornice(y, k === 5 ? RB0 + 0.003 : Rt * 0.6, Rt * 1.07); y += 0.04;
}
const yBell = y;
// chambre des cloches : sort du sommet ; murs percés de six baies, sept cloches
const bell = new THREE.Group(); towerTilt.add(bell);
const HB = 0.3, RB = RB0, marbleInner = marbleCore.clone(); marbleInner.side = THREE.BackSide;
for (let i = 0; i < 6; i++) {
  const g = new THREE.CylinderGeometry(RB, RB, HB, 24, 1, true, i * Math.PI / 3 + 0.2, Math.PI / 3 - 0.4); const w = mesh(g, marbleWall, bell); w.position.y = HB / 2;
  const gi = new THREE.CylinderGeometry(RB - 0.02, RB - 0.02, HB, 24, 1, true, i * Math.PI / 3 + 0.2, Math.PI / 3 - 0.4); const wi = mesh(gi, marbleInner, bell); wi.position.y = HB / 2;
  const ab = i * Math.PI / 3 + 0.2 - 0.2 + Math.PI / 2, c = 2 * RB * Math.sin(0.2) * 1.02, A = archGeo(c, 0.03, 0.02), arch = mesh(A.g, marble, bell);
  const aa = i * Math.PI / 3; arch.position.set(RB * Math.cos(0.2) * Math.sin(aa), HB - A.H, RB * Math.cos(0.2) * Math.cos(aa)); arch.rotation.y = aa;
}
mesh(new THREE.CylinderGeometry(RB * 0.55, RB * 0.55, HB, 48), woodMat({ color: '#3a2618', dark: '#1a0f08', repeat: [2, 1] }), bell).position.y = HB / 2;
{
  const bellGeo = lathe([[0, 0], [0.028, 0], [0.03, 0.006], [0.024, 0.014], [0.018, 0.03], [0.017, 0.042], [0.012, 0.048], [0.004, 0.05], [0.004, 0.058], [0, 0.058]], 32);
  const bm = bronze();
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3, b = mesh(bellGeo, bm, bell); b.position.set(RB * 0.78 * Math.cos(a), HB * 0.42, -RB * 0.78 * Math.sin(a)); b.userData.bell = i; }
}
mesh(lathe([[0, 0], [RB * 1.12, 0], [RB * 1.15, 0.012], [RB * 1.15, 0.026], [RB * 1.08, 0.032], [0, 0.032]]), marble, bell).position.y = HB;
{ const rail = mesh(new THREE.TorusGeometry(RB * 1.08, 0.004, 8, 96), steel(), bell); rail.rotation.x = Math.PI / 2; rail.position.y = HB + 0.06; }
for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, p = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 6), steel(), bell); p.position.set(RB * 1.08 * Math.cos(a), HB + 0.047, RB * 1.08 * Math.sin(a)); }
mesh(new THREE.CylinderGeometry(RB, RB, 0.02, 48), marbleCore, bell).position.y = 0.01;
const bellBells = bell.children.filter(c => c.userData.bell != null);
const TOWER_H = yBell + HB + 0.1, SINK = TOWER_H + 0.14;

// ═══════════════════════════════ LA CAMPAGNE MINIATURE ═══════════════════════════════
const gearSpots = [gA, gB, gC, gE, gF, gG].map(g => [g.position.x, g.position.z, g.userData.ra + 0.06]);
const free = (x, z, pad = 0) => Math.hypot(x, z) > 1.2 + pad && gearSpots.every(([gx, gz, r]) => Math.hypot(x - gx, z - gz) > r + pad) && Math.abs(x) < MW / 2 - 0.2 && Math.abs(z) < MH / 2 - 0.2;
{ // maisons (enduit varié, toits de tuiles), autour de Pise, à Lucques, à Livourne
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const roof = new THREE.CylinderGeometry(0.5, 0.5, 1, 3, 1); roof.rotateZ(Math.PI / 2); roof.rotateX(Math.PI / 2); roof.scale(1, 0.55, 1); roof.translate(0, 0.27, 0); roof.rotateY(Math.PI / 2);
  const wallsM = new THREE.MeshPhysicalMaterial({ roughness: 0.85, sheen: 0.3, sheenColor: new THREE.Color('#fff') }), roofM = new THREE.MeshPhysicalMaterial({ roughness: 0.75 });
  const N = 1300, walls = new THREE.InstancedMesh(box, wallsM, N), roofs = new THREE.InstancedMesh(roof, roofM, N);
  const towns = [[0, 0, 3.3, 650], [6.6, -6.9, 0.75, 260], [-3.4, 6.6, 0.8, 260], [-3.9, 2.9, 0.3, 40], [3.2, 4.4, 0.4, 50], [-1.0, -2.2, 0.35, 40]];
  const plaster = ['#e8dcc2', '#d9c09a', '#e2c79e', '#cfae84', '#efe6d4', '#d7b48c', '#c99f74'], tiles = ['#a4532f', '#b4643a', '#8e4426', '#9c5a36', '#b8704a'];
  let k = 0; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (const [tx, tz, rad, cnt] of towns) {
    let tries = 0, placed = 0;
    while (placed < cnt && tries++ < cnt * 20 && k < N) {
      const a = R(0, Math.PI * 2), d = rad * Math.sqrt(rnd()) * (tx || tz ? 1 : 1), x = tx + d * Math.cos(a), z = tz + d * Math.sin(a);
      if (!tx && !tz && Math.hypot(x, z) < 1.9) continue;
      if (!free(x, z, 0.08) || sample(LG, x, z) < 0.9 || sample(RDG, x, z) < 0.12 || heightAt(x, z) > 0.12) continue;
      const w = R(0.035, 0.07), dd = R(0.035, 0.06), h = R(0.03, 0.055) * (rnd() < 0.08 ? 1.8 : 1), ry = Math.round(R(0, 4)) * Math.PI / 2 + R(-0.08, 0.08), y0 = heightAt(x, z) - 0.004;
      q.setFromAxisAngle(UP, ry); M.compose(V.set(x, y0, z), q, Sv.set(w, h, dd)); walls.setMatrixAt(k, M); walls.setColorAt(k, col.set(pick(plaster)));
      M.compose(V.set(x, y0 + h, z), q, Sv.set(w * 1.12, Math.min(w, dd) * 0.9, dd * 1.12)); roofs.setMatrixAt(k, M); roofs.setColorAt(k, col.set(pick(tiles)).multiplyScalar(R(0.85, 1.1)));
      k++; placed++;
    }
  }
  walls.count = roofs.count = k; walls.castShadow = walls.receiveShadow = roofs.castShadow = roofs.receiveShadow = true; world.add(walls, roofs);
}
{ // arbres : cyprès, pins parasols (San Rossore), chênes sur les pentes
  const cyp = new THREE.ConeGeometry(0.5, 1, 9, 2); cyp.translate(0, 0.5, 0);
  const pin = new THREE.SphereGeometry(0.5, 12, 8); pin.scale(1, 0.45, 1); pin.translate(0, 1, 0);
  const trunk = new THREE.CylinderGeometry(0.06, 0.08, 1, 6); trunk.translate(0, 0.5, 0);
  const leafM = new THREE.MeshPhysicalMaterial({ roughness: 0.9, sheen: 0.6, sheenColor: new THREE.Color('#9fb27a') }), barkM = new THREE.MeshPhysicalMaterial({ color: '#4a3524', roughness: 0.9 });
  const N = 5000, A = new THREE.InstancedMesh(cyp, leafM, N), P = new THREE.InstancedMesh(pin, leafM, N), T = new THREE.InstancedMesh(trunk, barkM, N);
  const greens = ['#2f4a26', '#3a5a2c', '#2a3f22', '#4a6332', '#35502a'];
  let na = 0, np = 0, nt = 0; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (let i = 0; i < 26000 && (na < N && np < N); i++) {
    const x = R(-MW / 2, MW / 2), z = R(-MH / 2, MH / 2), h = heightAt(x, z), forest = fbm(x * 0.35, z * 0.35, 4, 61), pine = x < -2.2 && x > coastX(z) + 0.4;
    if (!free(x, z, 0.05) || sample(LG, x, z) < 0.95 || sample(RDG, x, z) < 0.09) continue;
    const dens = pine ? 0.75 : h > 0.08 ? 0.55 * (1 - smooth((h - 0.6) / 0.4)) : 0.12;
    if (rnd() > dens * smooth((forest - 0.35) * 5) * (pine ? 1.4 : 1)) continue;
    const s = R(0.7, 1.3), ry = R(0, 6.28); q.setFromAxisAngle(UP, ry); col.set(pick(greens)).multiplyScalar(R(0.8, 1.15));
    if (pine || (h > 0.08 && rnd() < 0.5)) {
      const ht = 0.07 * s, w = (pine ? 0.07 : 0.055) * s;
      M.compose(V.set(x, h, z), q, Sv.set(w, ht, w)); P.setMatrixAt(np, M); P.setColorAt(np++, col);
      M.compose(V.set(x, h, z), q, Sv.set(0.1, ht, 0.1)); T.setMatrixAt(nt++, M);
    } else {
      M.compose(V.set(x, h - 0.003, z), q, Sv.set(0.022 * s, 0.09 * s, 0.022 * s)); A.setMatrixAt(na, M); A.setColorAt(na++, col);
    }
  }
  A.count = na; P.count = np; T.count = nt;
  for (const m of [A, P, T]) { m.castShadow = m.receiveShadow = true; world.add(m); }
}
{ // remparts de Lucques et forteresse de Livourne, en relief
  const wallM = new THREE.MeshPhysicalMaterial({ color: '#b98a64', roughness: 0.8 });
  const lw = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.03, 6, 6), wallM); lw.rotation.x = -Math.PI / 2; lw.position.set(6.6, heightAt(6.6, -6.9) + 0.012, -6.9); lw.scale.set(1, 0.8, 0.6); lw.castShadow = true; world.add(lw);
  const fort = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.06, 5), wallM); fort.position.set(-3.95, heightAt(-3.95, 7.1) + 0.02, 7.1); fort.castShadow = true; world.add(fort);
}

// ═══════════════════════════════ ANIMATION ═══════════════════════════════
const open = t => ease(t, 2.6, 4.6) - ease(t, 30.2, 32.2);
const lift = t => ease(t, 4.4, 13.0) - ease(t, 25.6, 30.3);
const bellUp = t => ease(t, 13.0, 14.4) - ease(t, 24.6, 25.6);
const tilt = t => spring(t, 14.8, 17.2, 3) - ease(t, 23.6, 24.8);
const TILT = 3.97 * Math.PI / 180;

onUpdate(t => {
  const o = open(t), L = lift(t), b = bellUp(t), ti = tilt(t);
  // diaphragme : chaque lame recule le long de sa bissectrice et pivote un peu
  blades.forEach((h, i) => { const d = (HR + 0.08) * o, a = h.userData.dir; h.position.x = d * Math.cos(a); h.position.z = -d * Math.sin(a); h.rotation.y = o * 0.12 * (i % 2 ? 1 : -1) * 0; });
  // tout le train d'engrenages est entraîné par la couronne
  const theta = (0.35 * o + 1.4 * L + 0.08 * ti + 0.05 * b) * Math.PI * 2;
  train.set(theta);
  // la tour monte sur ses crémaillères
  const ly = -SINK * (1 - L); towerLift.position.y = ly;
  pinions.forEach(p => { p.rotation.y = (ly + SINK) / (0.159) ; });
  towerTilt.rotation.x = TILT * ti;
  // chaque galerie se déploie quand elle sort du puits
  for (const f of floors) setDeploy(f, smooth((f.y0 + ly - 0.03) / 0.32));
  bell.position.y = yBell - HB * (1 - b) - 0.002;
  bellBells.forEach((bb, i) => { bb.rotation.z = b * Math.sin(t * 3.4 + i) * 0.25 * ease(t, 14, 15) * (1 - ease(t, 22, 23.5)); });
});

// ═══════════════════════════════ LUMIÈRE ET CAMÉRA ═══════════════════════════════
sunPath(t => {
  const az = -2.35 + 0.55 * Math.sin(2 * Math.PI * t / D), el = 0.52 + 0.08 * Math.cos(2 * Math.PI * t / D), d = 14;
  return { pos: [d * Math.cos(el) * Math.cos(az), d * Math.sin(el), -d * Math.cos(el) * Math.sin(az)], target: [0, 0.6, 0] };
});
const CAM = [
  [0, [7.8, 6.2, 9.4, 0.0, 0.0, 0.6]],
  [3.6, [3.4, 2.2, 4.4, 0.0, 0.0, 0.0]],
  [7.2, [1.8, 0.55, 2.5, 0.0, 0.5, 0.0]],
  [10.6, [-1.2, 1.25, 2.35, 0.0, 1.25, 0.0]],
  [14.2, [-2.5, 2.4, 1.1, 0.0, 1.9, 0.05]],
  [17.4, [-1.0, 2.3, -1.45, 0.0, 2.15, 0.1]],
  [20.2, [1.25, 3.0, -1.05, 0.0, 2.6, 0.15]],
  [23.2, [3.6, 3.5, 2.4, 0.0, 1.5, 0.1]],
  [26.8, [4.6, 1.6, 4.6, 0.0, 0.8, 0.0]],
  [30.0, [6.6, 4.8, 8.0, 0.0, 0.2, 0.4]],
  [33, [7.8, 6.2, 9.4, 0.0, 0.0, 0.6]],
];
const override = new URLSearchParams(location.search).get('cam');
cameraPath(t => {
  if (override) { const c = override.split(',').map(Number); return { pos: c.slice(0, 3), target: c.slice(3, 6) }; }
  const c = loopSpline(CAM, t, D); return { pos: c.slice(0, 3), target: c.slice(3, 6) };
});

run({ duration: D });
