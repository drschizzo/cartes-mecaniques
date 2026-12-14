// __TITRE__ — __SOUS_TITRE__
//
// DOCUMENTATION   (à remplir AVANT de modéliser : chaque chiffre vient d'une source, citée ici)
//  · Monument principal : plan, hauteur, diamètre ou emprise, étages, matériaux, couleurs, date(s).
//  · Monuments secondaires : position relative (orientation, distances), silhouette, toitures.
//  · Géographie : côte, fleuves, reliefs, villes voisines et leur direction ; nord = −z, est = +x.
//  · Libertés assumées : échelles comprimées, relief stylisé ; le mécanisme est imaginaire.
//
// BOUCLE (D s)   (le synopsis, seconde par seconde ; la fin rejoint exactement le début)
//   0.0  survol de la carte fermée
//   2.0  le diaphragme s'ouvre ; 3.5 le monument monte de son puits ; 8 ses galeries se déploient
//   6.0  la trappe s'ouvre ; 7.5 le second bâtiment monte, son toit se rabat
//  12–22 gros plans, mécanismes en marche
//  22–30 tout se range dans l'ordre inverse ; 30 la carte est refermée
//
// Ce fichier est un modèle qui tourne tel quel : un phare (monument rond) et un entrepôt (monument rectangulaire) sur
// une côte imaginaire. Remplace chaque bloc par le lieu réel, en gardant la structure.
import {
  THREE, setup, run, onUpdate, cameraPath, sunPath, look,
  lerp, smooth, ease, hold, loopSpline, seed, fbm, ridged, polyDist,
  brass, oldBrass, copper, steel, bluedSteel, marbleMat, feltMat, tileRoofMat, glowMat,
  gear, GearTrain, crownGear, iris, slidingDoors, well, racks, rackPinions, engravedBrass, engrave,
  reliefMap, mapFrame, scatterTowns, scatterTrees,
  lathe, mesh, corniceGeo, RingColonnade, LineArcade, gableRoofGeo, instances, stoneBox, stoneCylinder,
} from 'cartes';

const D = 30;
const { world } = await setup({ duration: D });
seed(1);
const MOD = 0.0265;                                    // module des engrenages : le même partout pour qu'ils engrènent

// ═══════════════════════════════ MATIÈRES ═══════════════════════════════
const stone = marbleMat({ color: '#e9e1d0', vein: '#b8ab95', repeat: [2, 1] });
const stoneWall = marbleMat({ color: '#e4dac6', vein: '#b5a68c', courses: 10, blocks: 24, joint: 0.14, s: 1 });
const tiles = tileRoofMat({ repeat: [5, 3] });
const art = (draw, S = 1.15) => { const m = engravedBrass({ S, draw }); m.userData.S = S; return m; };

// ═══════════════════════════════ IMPLANTATION ═══════════════════════════════
const MAIN = { x: 0, z: 0, r: 0.8 }, SECOND = { x: -3.2, z: 0.2, w: 1.6, d: 1.1 };

// ═══════════════════════════════ ENGRENAGES ═══════════════════════════════
const train = new GearTrain();
const mainArt = art((g, K) => {
  engrave.ring(g, K, 0.81, 5); engrave.ring(g, K, 0.6, 3); engrave.ring(g, K, 1.0, 2);
  engrave.ticks(g, K, 0.885); engrave.labels(g, K, 0.98, ['N', 'E', 'S', 'O']);
  engrave.circleText(g, K, 0.7, ' __DEVISE__ ·');
  engrave.rose(g, K, 0.58);
});
const crown = train.add(crownGear({ N: 72, m: MOD, rIn: MAIN.r - 0.06, mat: mainArt }), { x: MAIN.x, y: 0.003, z: MAIN.z });
const gA = train.addMeshed(gear({ N: 24, m: MOD, mat: brass(), hubMat: steel() }), crown, 40 * Math.PI / 180, 0.003);
const gB = train.addMeshed(gear({ N: 14, m: MOD, thick: 0.035, mat: steel(), hubMat: bluedSteel() }), gA, 90 * Math.PI / 180, 0.003);
const gC = train.addMeshed(gear({ N: 36, m: MOD, spokes: 6, mat: copper(), hubMat: steel() }), crown, -30 * Math.PI / 180, 0.003);
const gD = gear({ N: 12, m: MOD, mat: bluedSteel(), axle: false }); train.addCoaxial(gD, gC, 0.045);
const gE = train.addMeshed(gear({ N: 30, m: MOD, thick: 0.035, mat: oldBrass(), hubMat: steel() }), gD, -70 * Math.PI / 180, 0.048);
// une chaîne court vers le second bâtiment, au nord de sa trappe
const chain = train.route(crown, SECOND.x + SECOND.w / 2, SECOND.z - SECOND.d / 2 - 0.4, { sizes: [26, 16, 24, 18], mats: [oldBrass(), brass(), copper(), steel()] });
const allGears = [crown, gA, gB, gC, gD, gE, ...chain];
allGears.forEach(g => world.add(g));
const nearGear = (x, z, pad = 0.06) => allGears.some(g => Math.hypot(x - g.position.x, z - g.position.z) < g.userData.ra + pad);

// ═══════════════════════════════ LA CARTE ═══════════════════════════════
const MW = 20, MH = 13;
const coastZ = x => 3.6 + (fbm(x * 0.18, 2.3, 4, 2) - 0.5) * 1.8;                     // la mer au sud
const RIVER = [[9.5, -5.5], [6.5, -3.6], [4.2, -2.6], [2.4, -1.6], [1.6, 0.2], [2.2, 2.4], [1.8, 4.5]];
const ROADS = [[[-1.2, -0.9], [-4.5, -2.6], [-8, -3.4]], [[0.9, 0.8], [4.2, 1.6], [8.5, 1.2]]];
const flatZone = (x, z) => Math.max(Math.abs(x + 1.5) - 3.4, Math.abs(z) - 1.6, 0);
const terrain = (x, z) => {
  const dc = coastZ(x) - z, land = smooth((dc + 0.05) / 0.22);
  const flat = smooth((flatZone(x, z) - 0.2) / 1.5), edge = smooth(Math.min(MW / 2 - Math.abs(x), MH / 2 - Math.abs(z)) / 1.2);
  const hills = Math.exp(-(Math.hypot(x + 1, z + 5) ** 2) / 18) * 1.1 * Math.pow(ridged(x * 0.6, z * 0.6, 6, 7), 1.3) + 0.04 * fbm(x * 0.5, z * 0.5, 4, 11);
  let h = lerp(-0.045, hills * flat * edge, land);
  const water = (1 - smooth((polyDist(RIVER, x, z) - 0.05) / 0.025)) * land;
  h = lerp(h, -0.03, water);
  const forest = smooth((fbm(x * 0.3, z * 0.3, 4, 61) - 0.5) * 6) * (1 - flat < 0.5 ? 0.5 : 0);
  return { h, land, dc, water, forest };
};
const map = reliefMap({
  size: [MW, MH], terrain, roads: ROADS, holes: [MAIN, SECOND],
  draw(ctx, A) {
    A.label('MARE NOSTRVM', 0, 5.4, 0.4, { italic: false, spacing: 0.45 });
    A.label('__LIEU__', MAIN.x, MAIN.z + 1.15, 0.2);
    A.cartouche(6.6, -4.4, 5.0, 1.9, [['__CARTOUCHE__', 0.32, { italic: false, spacing: 0.25 }], ['__SOUS_TITRE__', 0.16, {}]]);
    A.compass(-8.2, -4.4, 0.9); A.scale(-8.8, 5.2, 3, 'Milliaria');
  },
});
world.add(map.mesh, mapFrame([MW, MH]));
const busy = (x, z, pad = 0.25) => map.inHole(x, z, pad) || nearGear(x, z) || flatZone(x, z) < 0.05;
scatterTowns(map, [{ x: 4.6, z: 0.4, r: 1.1, n: 260 }, { x: -6.5, z: -1.5, r: 0.8, n: 140 }], { avoid: busy });
scatterTrees(map, { avoid: busy });

// diaphragme, trappe, puits, crémaillères
const mainIris = iris({ r: MAIN.r, mat: mainArt }); world.add(mainIris);
const TRACKS = [Math.PI / 2, Math.PI / 2 + 2.094, Math.PI / 2 + 4.189];
world.add(well({ r: MAIN.r, depth: 3.2 }), racks({ r: MAIN.r, depth: 3.2, angles: TRACKS }));
const doors = slidingDoors({ w: SECOND.w, d: SECOND.d, mat: oldBrass({ kind: 'linear', anisotropy: 0.5 }) }); doors.position.set(SECOND.x, 0, SECOND.z); world.add(doors);
{ const w = well({ w: SECOND.w, d: SECOND.d, depth: 1.4 }); w.position.set(SECOND.x, 0, SECOND.z); world.add(w); }

// ═══════════════════════════════ LE MONUMENT PRINCIPAL ═══════════════════════════════
// une tour ronde à trois étages de galeries, une lanterne allumée
const R = 0.36, lift = new THREE.Group(); world.add(lift);
mesh(new THREE.CylinderGeometry(MAIN.r - 0.015, MAIN.r - 0.015, 0.06, 96), oldBrass(), lift, { y: -0.03 });
mesh(new THREE.CylinderGeometry(MAIN.r - 0.06, MAIN.r - 0.06, 0.008, 96), feltMat('#4a6430'), lift, { y: 0.004 });
const pinions = rackPinions({ r: MAIN.r, angles: TRACKS, parent: lift });
let y = 0.008;
mesh(lathe([[0, 0.06], [R * 1.15, 0.06], [R * 1.15, 0.03], [R * 1.22, 0.03], [R * 1.22, 0], [0, 0]]), stone, lift, { y }); y += 0.06;
mesh(stoneCylinder(R, 0.5, { unit: 0.5 }), stoneWall, lift, { y }); y += 0.5;
const rings = [];
for (let k = 0; k < 3; k++) {
  mesh(corniceGeo(R * 0.6, R * 1.08), stone, lift, { y }); y += 0.035;
  const r = R * (0.92 - k * 0.08);
  mesh(stoneCylinder(r * 0.75, 0.24, { unit: 0.4 }), stoneWall, lift, { y });
  rings.push(new RingColonnade({ parent: lift, y0: y, n: 24 - k * 4, rCol: r, colR: 0.014, h: 0.24, rise: 0.02, thick: 0.018, rIn: r * 0.6, mat: stone }));
  y += 0.24;
}
mesh(corniceGeo(R * 0.4, R * 0.88), stone, lift, { y }); y += 0.035;
const lantern = mesh(new THREE.CylinderGeometry(R * 0.32, R * 0.32, 0.16, 32), glowMat('#ffcf7a', 4), lift, { y: y + 0.08 });
mesh(lathe([[0, 0.14], [0.02, 0.12], [R * 0.42, 0.0], [0, 0]], 48), copper(), lift, { y: y + 0.16 });
const SINK = y + 0.3;

// ═══════════════════════════════ LE SECOND BÂTIMENT ═══════════════════════════════
const lift2 = new THREE.Group(); lift2.position.set(SECOND.x, 0, SECOND.z); world.add(lift2);
const BW = SECOND.w * 0.82, BD = SECOND.d * 0.6, BH = 0.34;
mesh(new THREE.BoxGeometry(SECOND.w - 0.02, 0.05, SECOND.d - 0.02), oldBrass(), lift2, { y: -0.025 });
mesh(stoneBox(BW, BH, BD, 0.5), stoneWall, lift2);
const arcade = new LineArcade({ parent: lift2, z0: BD / 2 + 0.03, length: BW, n: 9, h: BH * 0.75, mat: stone });
const roof = new THREE.Group(); roof.position.y = BH; lift2.add(roof);
mesh(gableRoofGeo(BW + 0.04, BD + 0.06, 0.18), tiles, roof);
instances(new THREE.BoxGeometry(0.05, 0.12, 0.05), stone, [[-BW / 3, 0.1, 0], [BW / 3, 0.1, 0]], roof);
const SINK2 = BH + 0.3;

// ═══════════════════════════════ ANIMATION ═══════════════════════════════
const oM = t => hold(t, 2.0, 3.4, 25.5, 27.0), lM = t => hold(t, 3.5, 8.5, 22.0, 25.5);
const oS = t => hold(t, 6.0, 7.2, 24.5, 26.0), lS = t => hold(t, 7.5, 11.0, 21.5, 24.0), rS = t => hold(t, 10.5, 12.0, 21.0, 22.0);
onUpdate(t => {
  const o = oM(t), L = lM(t), os = oS(t), Ls = lS(t), r = rS(t);
  train.set((0.3 * o + 1.2 * L + 0.3 * os + 0.8 * Ls) * Math.PI * 2);
  mainIris.userData.set(o);
  const ly = -SINK * (1 - L); lift.position.y = ly; pinions.set(ly);
  rings.forEach(rg => rg.deploy(smooth((rg.y0 + ly - 0.03) / 0.3)));
  lantern.material.emissiveIntensity = 4 * ease(t, 9, 10) * (1 - ease(t, 21, 22));
  doors.userData.set(os);
  lift2.position.y = -SINK2 * (1 - Ls);
  arcade.deploy(smooth((lift2.position.y + 0.2) / 0.2));
  roof.scale.y = Math.max(0.001, r);
});

// ═══════════════════════════════ LUMIÈRE ET CAMÉRA ═══════════════════════════════
const warm = new THREE.Color('#ffd9a8'), late = new THREE.Color('#ffbf86');
sunPath(t => {
  const k = Math.sin(2 * Math.PI * t / D), az = -2.25 + 0.5 * k, el = 0.5, d = 16;
  return { pos: [d * Math.cos(el) * Math.cos(az), d * Math.sin(el), -d * Math.cos(el) * Math.sin(az)], target: [-1, 0.4, 0], color: warm.clone().lerp(late, (1 - k) / 2) };
});
look(t => ({ exposure: 1.0 + 0.05 * Math.sin(2 * Math.PI * t / D) }));
// [t, [x, y, z, cible x, y, z]] ; la dernière clé (t = D) répète la première pour boucler
const CAM = [
  [0, [6.4, 5.6, 8.2, -1.0, 0.0, 0.3]],
  [4, [2.8, 1.6, 3.4, 0.0, 0.3, 0.0]],
  [8, [1.6, 0.9, 2.0, 0.0, 0.8, 0.0]],
  [12, [-1.6, 1.2, 2.6, -2.6, 0.4, 0.2]],
  [16, [-4.6, 1.0, 1.8, -3.0, 0.3, 0.2]],
  [20, [-1.0, 2.4, -2.6, -1.2, 0.6, 0.0]],
  [25, [4.2, 3.4, 4.8, -0.8, 0.3, 0.0]],
  [30, [6.4, 5.6, 8.2, -1.0, 0.0, 0.3]],
];
const override = new URLSearchParams(location.search).get('cam');
cameraPath(t => {
  if (override) { const c = override.split(',').map(Number); return { pos: c.slice(0, 3), target: c.slice(3, 6) }; }
  const c = loopSpline(CAM, t, D); return { pos: c.slice(0, 3), target: c.slice(3, 6) };
});

run({ duration: D });
