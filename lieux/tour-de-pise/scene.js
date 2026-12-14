// PISE, LA PLACE DES MIRACLES — la tour, la cathédrale et le baptistère se lèvent de la carte de la plaine de l'Arno.
//
// DOCUMENTATION
//  · Campanile : 8 niveaux (rez-de-chaussée à 15 arcs aveugles, 6 galeries de 30 colonnes, chambre des cloches à 7 cloches) ;
//    commencé en 1173, achevé vers 1372 ; ≈ 56 m de haut, ≈ 15,5 m de diamètre à la base ; il penche vers le sud
//    (≈ 3,97° après les travaux de stabilisation de 1990-2001). Il se dresse à l'est du chevet de la cathédrale.
//  · Cathédrale Santa Maria Assunta (commencée en 1063, Buscheto ; façade de Rainaldo) : croix latine, nef à doubles
//    bas-côtés, transept à absides, coupole elliptique sur la croisée ; marbre blanc à bandes gris sombre ; façade :
//    arcature aveugle à trois portails au rez-de-chaussée, puis quatre étages de loggias ; toits couverts de plomb.
//  · Baptistère San Giovanni (1152, Diotisalvi ; parties gothiques des Pisano) : arcature aveugle en bas, loggia gothique
//    à gâbles et pinacles, coupole tronconique couverte pour moitié de tuiles rouges (est) et pour moitié de plomb (ouest),
//    surmontée d'une calotte et d'une statue.
//  · Pise est sur l'Arno, à ≈ 10 km de la mer Ligure ; la place est au nord-ouest de la ville, contre les remparts ;
//    Lucques est au nord-est derrière le Monte Pisano ; Livourne au sud, sur la côte ; la forêt de San Rossore au bord de mer.
//  · Libertés : échelles comprimées (la cathédrale ≈ moitié de sa longueur relative, le baptistère moins haut que la tour),
//    relief et distances stylisés ; le mécanisme est imaginaire.
//
// BOUCLE (48 s) — un seul moteur : la manivelle d'une croix de Malte, qui tourne à vitesse constante de 4,0 à 16,8 s
//   0.0  survol de la carte ; diaphragmes et trappes fermés
//   1.6  le diaphragme de la tour s'ouvre ; 4.0 la manivelle démarre : la tour sort d'un cran par tour, les six
//        galeries puis le rez-de-chaussée ; à chaque arrêt la galerie sortie déploie ses colonnes ; 16.6 les cloches
//   8.6  la trappe de la cathédrale s'ouvre ; 10.0 elle monte sur quatre vis-mères ; 16.2 des vérins rabattent les
//        toits, la coupole et les loggias sortent
//  10.4  le baptistère monte ; 17.4 sa calotte monte sur la vis centrale ; 18.4 les seize fuseaux se referment
//  12.2  le Camposanto monte ; 18.4 ses toits se rabattent sur leurs vérins
//  22.0  la tour prend son inclinaison ; 25–30 les cloches sonnent
//  30.6–47.4 tout se range dans l'ordre inverse (la manivelle repart en arrière de 32,4 à 45,2 s) ; 47.4 la carte est refermée
import {
  THREE, setup, run, onUpdate, cameraPath, sunPath, look,
  lerp, smooth, ease, hold, spring, loopSpline, seed, fbm, ridged, segDist, polyDist,
  brass, oldBrass, copper, steel, bluedSteel, bronze, gilt, iron, marbleMat, woodMat, feltMat, tileRoofMat, leadRoofMat,
  gear, GearTrain, crownGear, circlePath, governor, balance, cyc, iris, slidingDoors, well, racks, rackPinions, engravedBrass, engrave,
  genevaDrive, genevaSteps, leadScrew, jackBetween, umbrella, flight, prog,
  reliefMap, mapFrame, scatterTowns, scatterTrees, cityWall,
  lathe, mesh, bevelBox, bevelCylinder, archGeo, corniceGeo, RingColonnade, LineArcade, gableRoofGeo, gableWallGeo, apseGeo, domeGeo, pinnacleGeo, instances, stoneBox, stoneCylinder, uvScale,
} from 'cartes';

const D = 48;
const { world } = await setup({ duration: D });
seed(1173);
const MOD = 0.0265;
const DECK = 0.0055;                                   // plan des engrenages : juste au-dessus du feutre de la place (0 → 0,005)

// ═══════════════════════════════ MATIÈRES ═══════════════════════════════
const marble = marbleMat({ repeat: [2, 1] });
const marbleWall = marbleMat({ courses: 10, blocks: 26, joint: 0.12 });
const marbleCore = marbleMat({ courses: 7, blocks: 18, joint: 0.12, color: '#ebe4d6', s: 1 });
const striped = marbleMat({ courses: 16, blocks: 10, stripes: 16, band: '#9b958c', joint: 0.1, s: 2 });             // bandes pisanes (unité 0,5)
const lead = leadRoofMat({ repeat: [5, 2] }), tiles = tileRoofMat({ repeat: [6, 3] });
const dark = new THREE.MeshStandardMaterial({ color: '#1b140e', roughness: 0.9 });
const art = (draw, S = 1.15) => { const m = engravedBrass({ S, draw }); m.userData.S = S; return m; };

// ═══════════════════════════════ IMPLANTATION ═══════════════════════════════
// nord = −z, est = +x. La tour au centre, la cathédrale à l'ouest, le baptistère au bout de l'axe.
const TOWER = { x: 0, z: 0, r: 0.92 }, BAPT = { x: -6.3, z: 0, r: 0.66 }, DUOMO = { x: -3.4, z: 0, w: 2.95, d: 2.1 }, CAMPO = { x: -3.55, z: -2.8, w: 3.0, d: 0.95 };
const piazza = (x, z, pad = 0) => x > -7.35 - pad && x < 1.5 + pad && z > -3.42 - pad && z < 1.35 + pad;

// ═══════════════════════════════ ENGRENAGES ═══════════════════════════════
const train = new GearTrain();
const towerArt = art((g, K) => {
  engrave.ring(g, K, 0.81, 5); engrave.ring(g, K, 0.785, 2); engrave.ring(g, K, 0.6, 3); engrave.ring(g, K, 0.585, 1.5); engrave.ring(g, K, 0.875, 2); engrave.ring(g, K, 1.0, 2);
  engrave.ticks(g, K, 0.885); engrave.labels(g, K, 0.98, ['N', 'XXX', 'LX', 'E', 'CXX', 'CL', 'S', 'CCX', 'CCXL', 'O', 'CCC', 'CCCXXX']);
  engrave.circleText(g, K, 0.695, ' CAMPANILE · DELLA · CATTEDRALE · DI · PISA · ANNO · DOMINI · MCLXXIII · AD · MCCCLXXII · OPVS · MIRABILE ·');
  engrave.rose(g, K, 0.58);
});
const crown = train.add(crownGear({ N: 80, m: MOD, rIn: TOWER.r - 0.05, mat: towerArt }), { y: DECK });
const gA = train.addMeshed(gear({ N: 24, m: MOD, mat: brass(), hubMat: steel() }), crown, 58 * Math.PI / 180, DECK);
const gB = train.addMeshed(gear({ N: 14, m: MOD, thick: 0.035, mat: steel(), axle: false }), gA, 100 * Math.PI / 180, DECK);
const gC = train.addMeshed(gear({ N: 36, m: MOD, spokes: 6, mat: copper(), hubMat: steel() }), crown, -18 * Math.PI / 180, DECK);
const gD = gear({ N: 12, m: MOD, mat: bluedSteel(), axle: false }); train.addCoaxial(gD, gC, 0.045);
const gE = train.addMeshed(gear({ N: 30, m: MOD, thick: 0.035, spokes: 5, mat: oldBrass(), hubMat: steel() }), gD, -62 * Math.PI / 180, DECK + 0.045);
const gF = train.addMeshed(gear({ N: 20, m: MOD, mat: brass(), hubMat: bluedSteel() }), crown, 285 * Math.PI / 180, DECK);
const gG = train.addMeshed(gear({ N: 44, m: MOD, spokes: 6, mat: oldBrass(), hubMat: steel() }), gF, 320 * Math.PI / 180, DECK);
// la croix de Malte : un pignon de 8 dents engrène la roue gA et porte la manivelle ; l'étoile à 8 fentes avance d'un
// cran par tour. Un tour de l'étoile = la tour entière : 6 galeries, puis le rez-de-chaussée en deux crans.
const gGen = train.addMeshed(gear({ N: 8, m: MOD, mat: steel(), axle: false }), gA, 10 * Math.PI / 180, DECK);
const GEN_PSI = -30 * Math.PI / 180, geneva = genevaDrive({ n: 8, C: 0.32 });
geneva.position.set(gGen.position.x, DECK + 0.05, gGen.position.z); geneva.rotation.y = GEN_PSI; geneva.name = 'croix de Malte';
{ const sx = gGen.position.x + 0.32 * Math.cos(GEN_PSI), sz = gGen.position.z - 0.32 * Math.sin(GEN_PSI);
  mesh(bevelCylinder(0.016, DECK + 0.05, { b: 0.002, seg: 32 }), steel(), world, { x: sx, z: sz }).name = 'pilier de l\'étoile'; }
// la chaîne court vers l'ouest au nord de la trappe, puis une roue intermédiaire calculée attaque la couronne du baptistère
const mats = [oldBrass(), brass(), copper(), steel(), brass()];
const chain1 = train.route(crown, -1.15, -1.58, { sizes: [18, 14, 16], mats });
const chain2 = train.route(chain1.at(-1), -5.5, -1.58, { sizes: [18, 14, 16, 12, 18, 14], mats, maxGears: 20 });
const baptArt = art((g, K) => {
  engrave.ring(g, K, 0.6, 4); engrave.ring(g, K, 0.58, 1.5); engrave.ring(g, K, 0.4, 2); engrave.ticks(g, K, 0.64, 120, 10, 5);
  engrave.circleText(g, K, 0.5, ' BAPTISTERIVM · SANCTI · IOHANNIS · MCLII · DEOTISALVI · MAGISTER ·', 0.05); engrave.rose(g, K, 0.38, 8);
}, 0.85);
const baptCrown = crownGear({ N: 58, m: MOD, rIn: BAPT.r - 0.05, mat: baptArt, S: 0.85, screws: 18 });
baptCrown.position.set(BAPT.x, DECK, BAPT.z);
const idler = train.link(chain2.at(-1), baptCrown, { mat: copper(), side: 'north' });
const allGears = [crown, gA, gB, gC, gD, gE, gF, gG, gGen, ...chain1, ...chain2, idler, baptCrown];
allGears.forEach(g => world.add(g)); world.add(geneva);
{ const p = mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.05, 24), steel(), world); p.position.set(gE.position.x, 0.024, gE.position.z); }
const GEN_STAR = [gGen.position.x + 0.32 * Math.cos(GEN_PSI), gGen.position.z - 0.32 * Math.sin(GEN_PSI)];
const nearGear = (x, z, pad = 0.06) => allGears.some(g => Math.hypot(x - g.position.x, z - g.position.z) < g.userData.ra + pad) || Math.max(Math.abs(x - GEN_STAR[0]), Math.abs(z - GEN_STAR[1])) < 0.43 + pad;
// le train n'a qu'un moteur : la manivelle de la croix. θ (angle de la couronne) pour u tours de manivelle
train.set(0); const gen0 = gGen.rotation.y; train.set(1); const genK = gGen.rotation.y - gen0;
const thetaFor = u => (2 * Math.PI * (u - 0.5) + GEN_PSI - gen0) / genK;

// ═══════════════════════════════ LA CARTE ═══════════════════════════════
const MW = 24, MH = 16;
const coastX = z => -9.3 + (fbm(3.1, z * 0.16 + 5, 4, 2) - 0.5) * 1.6 + 0.3 * Math.sin(z * 0.45 + 1);
const ARNO = [[12.6, 3.0], [10, 2.2], [7.6, 2.9], [5.2, 2.0], [2.8, 2.6], [0.6, 2.3], [-1.6, 2.7], [-3.6, 2.2], [-5.8, 2.6], [-7.6, 2.3], [-10, 2.5]];
const alongRiver = (P, k) => {                                      // point et direction à l'abscisse k (0..1) d'une polyligne
  const L = []; let tot = 0; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); L.push(l); tot += l; }
  let d = k * tot; for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { const u = d / L[i]; return { x: lerp(P[i][0], P[i + 1][0], u), z: lerp(P[i][1], P[i + 1][1], u), a: Math.atan2(-(P[i + 1][1] - P[i][1]), P[i + 1][0] - P[i][0]) }; } d -= L[i]; }
};
// trois ponts dans la ville, loin de la mécanique, espacés
const BRIDGES = [];
for (const k of [0.36, 0.4, 0.44, 0.48, 0.52, 0.56, 0.6, 0.32]) { const p = alongRiver(ARNO, k); if (BRIDGES.length < 3 && !allGears.some(g => Math.hypot(p.x - g.position.x, p.z - g.position.z) < g.userData.ra + 0.35) && BRIDGES.every(q => Math.abs(q - k) > 0.05)) BRIDGES.push(k); }
BRIDGES.sort();
const nearBridge = (x, z, pad = 0.12) => BRIDGES.some(k => { const p = alongRiver(ARNO, k); return Math.hypot(x - p.x, z - p.z) < 0.17 + pad; });
const SERCHIO = [[2.5, -8.5], [0.6, -6.6], [-1.8, -5.3], [-4.0, -4.4], [-6.4, -3.6], [-10, -3.3]];
const ROADS = [[[1.5, -2.3], [4.5, -4.2], [6.6, -6.6], [8.5, -8]], [[-1, 4.5], [-3, 6.2], [-5.2, 7.3], [-7, 8]], [[5.6, 1.4], [9, 0.6], [12, 0.9]], [[-7.2, -1.6], [-8.4, -1.9]]];
const WALLS = [[-7.6, -3.56], [1.9, -3.56], [4.6, -1.4], [5.7, 1.2], [5.3, 4.3], [1.4, 4.5], [-3.6, 4.1], [-7.2, 1.5]];
function insidePoly(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
const terrain = (x, z) => {
  const dc = x - coastX(z), land = smooth((dc + 0.05) / 0.22);
  const dPiazza = Math.max(Math.abs(x + 2.5) - 5.4, Math.abs(z - 0.6) - 4.2, 0), flat = smooth((dPiazza - 0.3) / 1.8);
  const edge = smooth(Math.min(MW / 2 - Math.abs(x), MH / 2 - Math.abs(z)) / 1.4);
  const mp = Math.exp(-(segDist(x, z, 4.4, -3.8, 9.4, -7.0) ** 2) / (2 * 1.2 ** 2));
  const ap = Math.exp(-(Math.hypot(x + 2.5, z + 9.6) ** 2) / (2 * 3.2 ** 2)) + Math.exp(-(Math.hypot(x - 10.8, z + 8.8) ** 2) / (2 * 2.2 ** 2)) * 0.8;
  const cp = Math.exp(-(Math.hypot(x - 7.8, z - 6.6) ** 2) / (2 * 2.8 ** 2));
  let hl = (mp * 0.66 + ap * 1.2) * Math.pow(ridged(x * 0.62, z * 0.62, 6, 7), 1.25) + cp * 0.3 * fbm(x * 0.6, z * 0.6, 5, 9) + 0.03 * fbm(x * 0.5, z * 0.5, 4, 11);
  hl *= flat * edge;
  let h = lerp(-0.045 - 0.02 * smooth(-dc / 3), hl, land);
  const rd = polyDist(ARNO, x, z + (fbm(x * 0.9, 7, 3, 6) - 0.5) * 0.3), sd = polyDist(SERCHIO, x, z + (fbm(x * 0.8, 1, 3, 8) - 0.5) * 0.3);
  const water = Math.max(1 - smooth((rd - 0.05) / 0.025), 1 - smooth((sd - 0.032) / 0.02)) * land;
  h = lerp(h, -0.03, water);
  const forest = smooth((fbm(x * 0.3, z * 0.3, 4, 61) - 0.5) * 6) * (x < -6.6 && dc > 0.4 ? 1 : 0.35) * (1 - smooth((h - 0.6) / 0.3)) * (piazza(x, z, 0.6) || insidePoly(WALLS, x, z) ? 0 : 1);
  return { h, land, dc, water, forest };
};
const map = reliefMap({
  size: [MW, MH], terrain, roads: ROADS, holes: [TOWER, BAPT, DUOMO, CAMPO],
  draw(ctx, A) {
    A.label('MARE LIGVSTICVM', -10.9, 0.2, 0.42, { rot: -Math.PI / 2, spacing: 0.45 });
    A.label('Pisa', 3.1, 3.55, 0.4); A.label('Piazza dei Miracoli', -3.1, 1.75, 0.17);
    A.label('Lucca', 7.6, -7.25, 0.32); A.label('Livorno', -6.9, 7.3, 0.3);
    A.label('Arnus fl.', 8.2, 3.5, 0.22, { rot: 0.16 }); A.label('Auser fl.', 0.2, -6.1, 0.2, { rot: 0.5 });
    A.label('MONTE PISANO', 6.6, -4.2, 0.26, { rot: -0.6, italic: false, spacing: 0.35 }); A.label('ALPI APVANE', -2.4, -7.0, 0.24, { italic: false, spacing: 0.4 });
    A.label('Silva S. Rossore', -7.9, -0.6, 0.17, { rot: -Math.PI / 2 }); A.label('Marina', -8.6, 3.2, 0.16); A.label('Via Aurelia', -4.4, 6.9, 0.14, { rot: 0.55 });
    A.cartouche(8.6, 6.3, 5.6, 2.1, [['PLATEA MIRACVLORVM', 0.34, { italic: false, spacing: 0.25 }], ['Turris · Ecclesia Maior · Baptisterium', 0.17, {}], ['Planities Arni fluminis · Pisae', 0.15, {}]]);
    A.compass(-10.3, -5.6, 1.0); A.scale(5.6, 7.4, 4, 'Milliaria Pisana');
  },
});
world.add(map.mesh, mapFrame([MW, MH]));

// diaphragmes, trappe, puits, crémaillères
const towerIris = iris({ r: TOWER.r, mat: towerArt }); world.add(towerIris);
const TRACKS = [Math.PI / 2, Math.PI / 2 + 2.094, Math.PI / 2 + 4.189], BRACKS = [0.3, 2.4, 4.5];
world.add(well({ r: TOWER.r, depth: 3.8 }), racks({ r: TOWER.r, depth: 3.8, angles: TRACKS }));
const baptIris = iris({ r: BAPT.r, mat: baptArt }); baptIris.position.set(BAPT.x, 0, BAPT.z); world.add(baptIris);
{ const w = well({ r: BAPT.r, depth: 2.4 }), rk = racks({ r: BAPT.r, depth: 2.4, angles: BRACKS }); w.position.set(BAPT.x, 0, BAPT.z); rk.position.copy(w.position); world.add(w, rk); }
const doors = slidingDoors({ w: DUOMO.d, d: DUOMO.w, mat: oldBrass({ kind: 'linear', anisotropy: 0.3, matte: 0.45 }) }); doors.position.set(DUOMO.x, 0, DUOMO.z); doors.rotation.y = Math.PI / 2; world.add(doors);
{ const w = well({ w: DUOMO.w, d: DUOMO.d, depth: 1.6 }); w.position.set(DUOMO.x, 0, DUOMO.z); world.add(w); }
/** cadre de laiton riveté autour d'une trappe rectangulaire */
function trapFrame(R) {
  const g = new THREE.Group(); g.name = 'cadre de trappe'; world.add(g);
  const fm = oldBrass({ kind: 'linear', anisotropy: 0.15, matte: 0.6 }), t = 0.07;
  // chaque barre est brossée dans sa longueur (modelée selon x, puis tournée) : un brossage en travers étire le reflet
  // sur toute la barre ; plate, car une haute tranche verticale renverrait elle aussi un reflet blanc
  for (const [L, x, z, ry] of [[R.w + 2 * t, 0, -R.d / 2 - t / 2, 0], [R.w + 2 * t, 0, R.d / 2 + t / 2, 0], [R.d, -R.w / 2 - t / 2, 0, Math.PI / 2], [R.d, R.w / 2 + t / 2, 0, Math.PI / 2]])
    mesh(bevelBox(L, 0.014, t, { r: 0.005, unit: 0.3 }), fm, g, { x: R.x + x, y: 0.007, z: R.z + z, ry });
  const heads = [], nx = Math.round(R.w / 0.12), nz = Math.round(R.d / 0.17);
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) heads.push([R.x - R.w / 2 + i * R.w / nx, 0.013, R.z + s * (R.d / 2 + 0.035)]);
  for (let i = 1; i < nz; i++) for (const s of [-1, 1]) heads.push([R.x + s * (R.w / 2 + 0.035), 0.013, R.z - R.d / 2 + i * R.d / nz]);
  instances(new THREE.SphereGeometry(0.009, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), steel(), heads, g);
}
trapFrame(DUOMO); trapFrame(CAMPO);

// ═══════════════════════════════ LA TOUR ═══════════════════════════════
const Rt = 0.42;
// l'inclinaison : le fût pivote sur une charnière au bord sud de son socle, deux vérins soulèvent le bord nord
const RE = Rt * 1.17;                                                    // rayon du socle
const towerLift = new THREE.Group(), towerHinge = new THREE.Group(), towerTilt = new THREE.Group(); world.add(towerLift); towerLift.add(towerHinge); towerHinge.add(towerTilt); towerLift.name = 'tour'; towerTilt.name = 'fût';
towerHinge.position.set(0, 0.008, RE); towerTilt.position.set(0, -0.008, -RE);
const towerPlate = mesh(bevelCylinder(TOWER.r - 0.07, 0.06, { seg: 96 }), oldBrass(), towerLift, { y: -0.06 });
const towerFelt = mesh(bevelCylinder(TOWER.r - 0.1, 0.008, { seg: 96 }), feltMat('#4a6430'), towerLift, { y: 0 });
const towerPinions = rackPinions({ r: TOWER.r, angles: TRACKS, parent: towerLift });
let y = 0.008;
const towerSocle = mesh(lathe([[0, 0.066], [Rt * 1.06, 0.066], [Rt * 1.06, 0.044], [Rt * 1.115, 0.044], [Rt * 1.115, 0.022], [Rt * 1.17, 0.022], [Rt * 1.17, 0], [0, 0]]), marble, towerTilt, { y });
// charnière (axe d'acier le long du bord sud) et vérins logés dans le plateau, l'œil sous le socle
{ const ax = mesh(bevelCylinder(0.009, 0.36, { b: 0.002, seg: 24 }), steel(), towerLift, { y: 0.017, z: RE + 0.004 }); ax.geometry.translate(0, -0.18, 0); ax.rotation.z = Math.PI / 2; ax.userData.range = [towerSocle, towerFelt]; }
const tiltJacks = [-0.17, 0.17].map(x => { const an = new THREE.Object3D(); an.position.set(x, 0.002, -RE * 0.8); towerTilt.add(an);
  return { an, A: new THREE.Vector3(x, -0.035, -RE * 0.8) }; });
y += 0.066;
const towerRings = [], H0 = 0.52, HG6 = 0.3, RB = Rt * 0.62;
mesh(stoneCylinder(Rt * 0.98, H0, { unit: 0.5 }), marbleWall, towerTilt, { y });
// colonnes engagées du rez-de-chaussée : fixes (collées au mur, aucune tige ne pourrait se voir)
towerRings.push(new RingColonnade({ parent: towerTilt, y0: y, n: 15, rCol: Rt * 0.985 + 0.012, colR: 0.026, h: H0 - 0.01, rise: 0.022, thick: 0.02, rIn: Rt * 0.8, mat: marble, fixed: true }));
y += H0; mesh(corniceGeo(Rt * 0.6, Rt * 1.075), marble, towerTilt, { y }); y += 0.04;
const doorList = [];
for (let k = 0; k < 6; k++) {
  mesh(stoneCylinder(Rt * 0.74, HG6, { unit: 0.4 }), marbleCore, towerTilt, { y });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + k * 0.4; doorList.push([Rt * 0.742 * Math.cos(a), y + 0.08, -Rt * 0.742 * Math.sin(a), a]); }
  towerRings.push(new RingColonnade({ parent: towerTilt, y0: y, n: 30, rCol: Rt, colR: 0.0145, h: HG6, rise: 0.02, thick: 0.018, rIn: k === 5 ? Rt * 0.69 : Rt * 0.5, mat: marble, phase: k % 2 ? Math.PI / 30 : 0 }));   // la dernière galerie loge aussi la chambre des cloches : ses colonnes rentrent moins
  y += HG6; mesh(corniceGeo(k === 5 ? RB + 0.003 : Rt * 0.6, Rt * 1.07), marble, towerTilt, { y }); y += 0.04;
}
instances(bevelBox(0.004, 0.16, 0.06), dark, doorList, towerTilt);
const yBell = y, HB = 0.3;
const bell = new THREE.Group(); towerTilt.add(bell); bell.name = 'chambre des cloches'; bell.userData.range = true;   // rangée dans la dernière galerie
const darkWood = woodMat({ color: '#3a2618', dark: '#1a0f08', repeat: [2, 1] }), inner = marbleCore.clone(); inner.side = THREE.BackSide;
for (let i = 0; i < 6; i++) {
  const ts = i * Math.PI / 3 + 0.2, tl = Math.PI / 3 - 0.4;
  mesh(stoneCylinder(RB, HB, { unit: 0.4, seg: 24, thetaStart: ts, thetaLength: tl }), marbleWall, bell);
  mesh(stoneCylinder(RB - 0.02, HB, { unit: 0.4, seg: 24, thetaStart: ts, thetaLength: tl }), inner, bell);
  const A = archGeo(2 * RB * Math.sin(0.2) * 1.02, 0.03, 0.022), aa = i * Math.PI / 3;
  mesh(A.g, marble, bell, { x: RB * Math.cos(0.2) * Math.sin(aa), y: HB - A.H, z: RB * Math.cos(0.2) * Math.cos(aa), ry: aa });
}
// la chambre monte sur une vis-mère centrale qui tourne dans un écrou au sol de la dernière galerie ; un palier
// d'acier bleui porte les jougs autour de la vis
const bellScrew = leadScrew({ r: 0.03, h: HB + 0.33, pitch: 0.03 }); bellScrew.position.y = -0.34; bell.add(bellScrew); bell.userData.moteur = [bellScrew];
mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.03, 32), bluedSteel(), bell, { y: HB * 0.62 + 0.007 });
// jougs : une poutre de chêne du palier au mur pour chaque cloche (elles y sont suspendues)
instances(bevelBox(RB - 0.057, 0.014, 0.018), darkWood, Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2 + 0.3, r = (0.045 + RB - 0.012) / 2; return [r * Math.cos(a), HB * 0.62 + 0.007, -r * Math.sin(a), a]; }), bell);
const bells = [], bellJacks = [];
{ const bg = lathe([[0, 0.058], [0.004, 0.058], [0.004, 0.05], [0.012, 0.048], [0.017, 0.042], [0.018, 0.03], [0.024, 0.014], [0.03, 0.006], [0.028, 0], [0, 0]], 32), bm = bronze();
  const lever = new THREE.CylinderGeometry(0.0016, 0.0016, 0.062, 8); lever.rotateX(Math.PI / 2); lever.translate(0, 0, 0.031);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3, piv = new THREE.Group(); piv.position.set(RB * 0.78 * Math.cos(a), HB * 0.62, -RB * 0.78 * Math.sin(a)); piv.rotation.y = a; bell.add(piv); mesh(bg, bm, piv, { y: -0.06 }); bells.push(piv);
    // chaque cloche est mise en branle par une tige qui tire sur un levier de son axe
    mesh(lever, steel(), piv); const an = new THREE.Object3D(); an.position.set(0, 0, 0.06); piv.add(an);
    const A = new THREE.Vector3(piv.position.x + 0.06 * Math.sin(a), 0.023, piv.position.z + 0.06 * Math.cos(a));
    bellJacks.push(jackBetween(bell, A, an, k => { piv.rotation.x = (2 * k - 1) * 0.36; }, { r: 0.0018 })); piv.rotation.x = 0; } }
mesh(lathe([[0, 0.032], [RB * 1.08, 0.032], [RB * 1.15, 0.026], [RB * 1.15, 0.012], [RB * 1.12, 0], [0, 0]]), marble, bell, { y: HB });
{ const rail = mesh(new THREE.TorusGeometry(RB * 1.08, 0.004, 8, 96), iron(), bell); rail.rotation.x = Math.PI / 2; rail.position.y = HB + 0.07;
  instances(new THREE.CylinderGeometry(0.003, 0.003, 0.04, 6), iron(), Array.from({ length: 28 }, (_, i) => [RB * 1.08 * Math.cos(i / 28 * 6.283), HB + 0.052, RB * 1.08 * Math.sin(i / 28 * 6.283)]), bell); }
mesh(bevelCylinder(RB, 0.02, { seg: 48 }), marbleCore, bell, { y: 0 });
const SINK_T = yBell + HB + 0.24;

// ═══════════════════════════════ LE BAPTISTÈRE ═══════════════════════════════
const Rb = 0.56;
const baptLift = new THREE.Group(); baptLift.position.set(BAPT.x, 0, BAPT.z); world.add(baptLift); baptLift.name = 'baptistère';
mesh(bevelCylinder(BAPT.r - 0.07, 0.06, { seg: 80 }), oldBrass(), baptLift, { y: -0.06 });
mesh(bevelCylinder(BAPT.r - 0.1, 0.008, { seg: 80 }), feltMat('#4a6430'), baptLift, { y: 0 });
const baptPinions = rackPinions({ r: BAPT.r, angles: BRACKS, parent: baptLift });
const baptRings = []; let yb = 0.008;
mesh(lathe([[0, 0.05], [Rb * 1.02, 0.05], [Rb * 1.02, 0.025], [Rb * 1.055, 0.025], [Rb * 1.055, 0], [0, 0]]), marble, baptLift, { y: yb }); yb += 0.05;
mesh(stoneCylinder(Rb, 0.42, { unit: 0.5 }), striped, baptLift, { y: yb });
baptRings.push(new RingColonnade({ parent: baptLift, y0: yb, n: 20, rCol: Rb + 0.012, colR: 0.02, h: 0.4, rise: 0.02, thick: 0.02, rIn: Rb * 0.8, mat: marble, phase: Math.PI / 20, fixed: true }));
mesh(bevelBox(0.02, 0.2, 0.1), bronze(), baptLift, { x: Rb + 0.014, y: yb + 0.1 });     // portail, face à la cathédrale
yb += 0.42; mesh(corniceGeo(Rb * 0.6, Rb * 1.06, 0.035), marble, baptLift, { y: yb }); yb += 0.035;
mesh(stoneCylinder(Rb * 0.9, 0.24, { unit: 0.4 }), marbleCore, baptLift, { y: yb });
baptRings.push(new RingColonnade({ parent: baptLift, y0: yb, n: 60, rCol: Rb, colR: 0.007, h: 0.17, rise: 0.008, thick: 0.012, rIn: Rb * 0.7, mat: marble, pointed: true }));
const gables = new THREE.Group(); baptLift.add(gables); gables.name = 'gâbles'; gables.position.y = yb + 0.17; const yGables = gables.position.y;
{
  const gw = 2 * Math.PI * Rb / 20, ring = (n, r, off, y = 0, rot = true) => Array.from({ length: n }, (_, i) => { const a = (i + off) / n * Math.PI * 2; return [r * Math.cos(a), y, -r * Math.sin(a), rot ? a : 0]; });
  instances(gableWallGeo(gw * 0.9, 0.09, 0.014), marble, ring(20, Rb, 0.5), gables);
  instances(pinnacleGeo(0.012, 0.07), marble, ring(20, Rb, 0, 0, false), gables);
  instances(new THREE.SphereGeometry(0.008, 8, 6), gilt(), ring(20, Rb, 0, 0.075, false), gables);
}
yb += 0.24; mesh(corniceGeo(Rb * 0.5, Rb * 0.98, 0.03), marble, baptLift, { y: yb }); yb += 0.03;
mesh(stoneCylinder(Rb * 0.88, 0.2, { unit: 0.5 }), striped, baptLift, { y: yb });
instances(bevelBox(0.004, 0.08, 0.03), dark, Array.from({ length: 20 }, (_, i) => { const a = (i + 0.5) / 20 * Math.PI * 2; return [Rb * 0.882 * Math.cos(a), yb + 0.07, -Rb * 0.882 * Math.sin(a), a]; }), baptLift);
yb += 0.2; mesh(corniceGeo(Rb * 0.4, Rb * 0.93, 0.03), marble, baptLift, { y: yb }); yb += 0.03;
// coupole tronconique : tuiles à l'est (+x), plomb à l'ouest ; calotte et statue
const dome = new THREE.Group(); dome.position.y = yb; baptLift.add(dome); dome.name = 'coupole'; const yDome = yb;
const coneTop = Rb * 0.42, coneH = 0.36;
// seize fuseaux articulés sur la corniche : droits en couronne pendant la montée, une vis centrale et ses vérins les
// rabattent ; la calotte et la statue montent d'abord sur la vis jusqu'au sommet
const umb = umbrella({ r0: Rb * 0.9, r1: coneTop, h: coneH, n: 16, matFor: a => Math.cos(a) > 0 ? tiles : lead, uv: [0.5, 2] }); dome.add(umb);
// la calotte attend à mi-hauteur sur la vis, au-dessus des vérins, et monte au sommet avant que les fuseaux se ferment
const cap = new THREE.Group(); dome.add(cap); cap.name = 'calotte'; cap.userData.range = [umb.userData.screw]; cap.userData.moteur = [umb.userData.screw];
mesh(domeGeo(coneTop * 1.02, 0.13, { lantern: 0.3 }), lead, cap);
mesh(lathe([[0, 0.09], [0.012, 0.09], [0.02, 0.05], [0.03, 0.02], [0.03, 0], [0, 0]], 24), bronze(), cap, { y: 0.12 });
const SINK_B = yb + coneH + 0.27;

// ═══════════════════════════════ LA CATHÉDRALE ═══════════════════════════════
// repère local : x = axe de la nef (façade à −x, chevet à +x), z = transept
const duomoLift = new THREE.Group(); duomoLift.position.set(DUOMO.x, 0, DUOMO.z); world.add(duomoLift); duomoLift.name = 'cathédrale';
mesh(bevelBox(DUOMO.w - 0.03, 0.06, DUOMO.d - 0.03), oldBrass({ kind: 'linear' }), duomoLift, { y: -0.03 });
mesh(bevelBox(DUOMO.w - 0.1, 0.008, DUOMO.d - 0.1), feltMat('#4a6430', 6), duomoLift, { y: 0.004 });
// quatre vis-mères filetées portent le plateau (visibles dans la trappe pendant la montée)
const screws = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => { const v = leadScrew({ r: 0.035, h: 1.6, pitch: 0.05 }); v.position.set(sx * (DUOMO.w / 2 - 0.12), -1.66, sz * (DUOMO.d / 2 - 0.12)); duomoLift.add(v); return v; });
duomoLift.userData.moteur = screws;   // le plateau monte sur ses quatre vis-mères
const duomo = new THREE.Group(); duomo.position.y = 0.008; duomoLift.add(duomo);
const XF = -1.3, XC = 0.42, XE = 1.0, NAVE_W = 0.34, AISLE_W = 0.2, NAVE_H = 0.62, AISLE_H = 0.38, TR_W = 0.36, TR_H = 0.56, TR_L = 0.7, naveLen = XE - XF;
mesh(stoneBox(naveLen, NAVE_H, NAVE_W, 0.5), striped, duomo, { x: (XF + XE) / 2 });
const roofs = [], roofJacks = [], aisleJacks = [];
for (const s of [-1, 1]) {
  mesh(stoneBox(naveLen - 0.02, AISLE_H, AISLE_W * 2, 0.5), striped, duomo, { x: (XF + XE) / 2 + 0.01, z: s * (NAVE_W / 2 + AISLE_W) });
  // pan du toit de la nef, articulé à l'égout : debout pendant la montée, il se rabat ensuite
  const wp = Math.hypot(NAVE_W / 2, 0.12) + 0.012;
  // deux tronçons : de la façade (son dos est à XF + 0,03) au transept, du transept au chevet
  for (const [x0, x1] of [[XF + 0.034, XC - TR_W / 2 - 0.004], [XC + TR_W / 2 + 0.004, XE + 0.015]]) {
    const hinge = new THREE.Group(); hinge.position.set((x0 + x1) / 2, NAVE_H + 0.0045, s * NAVE_W / 2); duomo.add(hinge); hinge.name = 'toit de la nef';   // le pan passe au-dessus de l'arase
    const pan = mesh(uvScale(bevelBox(x1 - x0, 0.008, wp), (x1 - x0) * 2.2, 0.5), lead, hinge, { z: -s * wp / 2 });
    hinge.userData = { s, from: Math.PI / 2, final: Math.atan2(0.12, NAVE_W / 2) }; roofs.push(hinge);
    // deux vérins posés sur l'arase de la nef rabattent le pan (cachés sous le toit une fois fermé)
    for (const u of [-0.28, 0.28]) { const dx = u * (x1 - x0) + s * 0.025, an = new THREE.Object3D(); an.position.set(dx, -0.009, -s * 0.55 * wp); hinge.add(an);
      roofJacks.push({ an, A: new THREE.Vector3((x0 + x1) / 2 + dx, NAVE_H + 0.008, -s * 0.03), hinge }); }
  }
  // toit en appentis du bas-côté : articulé contre le mur de la nef, il se rabat aussi
  // la charnière est écartée du mur de 26 mm (les colonnettes de l'arcature passent devant), une bande de plomb fixe
  // couvre l'écart
  const HZ = NAVE_W / 2 + 0.026, run = NAVE_W / 2 + 2 * AISLE_W - HZ, wa = Math.hypot(run, 0.1) + 0.03, YA = AISLE_H + 0.105;
  for (const [x0, x1, us] of [[XF + 0.034, XC - TR_W / 2 - 0.004, [-0.32, 0, 0.32]], [XC + TR_W / 2 + 0.004, XE - 0.004, [-0.25, 0.25]]]) {
    const L = x1 - x0, hinge = new THREE.Group(); hinge.position.set((x0 + x1) / 2, YA, s * HZ); duomo.add(hinge); hinge.name = 'toit du bas-côté';
    mesh(uvScale(bevelBox(L, 0.007, wa), L * 2.2, 0.6), lead, hinge, { z: s * wa / 2 });
    mesh(uvScale(bevelBox(L - 0.01, 0.006, 0.03), L * 2.2, 0.05), lead, duomo, { x: (x0 + x1) / 2, y: YA, z: s * (NAVE_W / 2 + 0.013) });
    hinge.userData = { s, from: -Math.PI / 2, final: Math.atan2(YA - AISLE_H - 0.005, run) }; roofs.push(hinge);   // debout le long de la nef → rabattu
    // côté chevet, le bout de l'appentis est ouvert : un mur triangulaire le ferme, sous le pan rabattu
    if (x1 > XC) { const zi = NAVE_W / 2, zo = NAVE_W / 2 + 2 * AISLE_W, V = (z, y) => new THREE.Vector2(s * z, y);
      const tri = new THREE.ExtrudeGeometry(new THREE.Shape([V(zi, AISLE_H), V(zo, AISLE_H), V(zi, YA - 0.006)]), { depth: 0.01, bevelEnabled: false }); tri.rotateY(-Math.PI / 2);
      mesh(uvScale(tri, 2, 2), striped, duomo, { x: x1 - 0.002 }); }
    for (const u of us) { const an = new THREE.Object3D(); an.position.set(u * L, -0.011, s * 0.5 * wa); hinge.add(an);
      aisleJacks.push({ an, A: new THREE.Vector3((x0 + x1) / 2 + u * L, AISLE_H + 0.007, s * (NAVE_W / 2 + 0.06)), hinge }); }
  }
}
// pignon du chevet, sous les pans (un peu plus bas et plus étroit qu'eux : il ne les traverse pas)
mesh(gableWallGeo(NAVE_W - 0.004, 0.112, 0.02), striped, duomo, { x: XE - 0.012, y: NAVE_H });
// transept : deux bras à abside, de part et d'autre de la croisée
const arms = [];
for (const s of [-1, 1]) {
  const arm = new THREE.Group(); arm.position.set(XC, 0, s * (NAVE_W / 2 - 0.01)); arm.userData.s = s; duomo.add(arm); arm.name = 'transept'; arms.push(arm);
  mesh(stoneBox(TR_W, TR_H, TR_L, 0.5), striped, arm, { z: s * TR_L / 2 });
  mesh(gableRoofGeo(TR_L, TR_W, 0.11), lead, arm, { y: TR_H, z: s * TR_L / 2, ry: Math.PI / 2 });
  const { wall, cap } = apseGeo(0.11, TR_H * 0.8), ry = s > 0 ? -Math.PI / 2 : Math.PI / 2;
  mesh(uvScale(wall, 0.8, 1), striped, arm, { z: s * TR_L, ry }); mesh(cap, lead, arm, { z: s * TR_L, ry });
  mesh(gableWallGeo(TR_W, 0.11, 0.02), striped, arm, { y: TR_H, z: s * TR_L, ry: Math.PI / 2 });
}
// abside du chevet : la demi-coupole reste sous l'égout de la nef
{ const { wall, cap } = apseGeo(0.17, NAVE_H * 0.7); mesh(uvScale(wall, 1, 1.2), striped, duomo, { x: XE }); mesh(cap, lead, duomo, { x: XE }); }   // ouverte vers −x : elle sort du chevet vers +x
// coupole elliptique sur tambour à colonnettes
const cupola = new THREE.Group(); cupola.position.set(XC, NAVE_H + 0.04, 0); duomo.add(cupola); cupola.name = 'coupole';
mesh(stoneCylinder(0.15, 0.1, { unit: 0.4, seg: 48 }), striped, cupola);
const drumCols = new RingColonnade({ parent: cupola, y0: 0, n: 24, rCol: 0.155, colR: 0.006, h: 0.1, rise: 0.005, thick: 0.008, rIn: 0.1, mat: marble, fixed: true });
mesh(corniceGeo(0.08, 0.17, 0.02), marble, cupola, { y: 0.1 });
mesh(domeGeo(0.155, 0.17, { lantern: 0.25 }), lead, cupola, { y: 0.12 }).scale.set(1.18, 1, 1);
mesh(lathe([[0, 0.07], [0.02, 0.07], [0.025, 0.05], [0.03, 0.03], [0.03, 0], [0, 0]], 16), marble, cupola, { y: 0.29 });
mesh(new THREE.SphereGeometry(0.012, 12, 8), gilt(), cupola, { y: 0.37 });
// arcatures des flancs (bas-côtés) et galerie de la nef haute
const sideArcades = [];
for (const s of [-1, 1]) {
  const L = XC - TR_W / 2 - XF - 0.04, x0 = XF + 0.02 + L / 2, ry = s > 0 ? 0 : Math.PI;
  sideArcades.push(new LineArcade({ parent: duomo, x0, y0: 0, z0: s * (NAVE_W / 2 + AISLE_W * 2 + 0.006), length: L, n: 10, colR: 0.011, h: AISLE_H - 0.03, rise: 0.015, thick: 0.014, mat: marble, ry, depthIn: 0.05 }));
  sideArcades.push(new LineArcade({ parent: duomo, x0, y0: AISLE_H + 0.112, z0: s * (NAVE_W / 2 + 0.006), length: L, n: 12, colR: 0.006, h: NAVE_H - AISLE_H - 0.13, rise: 0.01, thick: 0.01, mat: marble, ry, depthIn: 0 }));   // arcature aveugle, fixe
}
// façade : arcature aveugle à trois portails, puis quatre étages de loggias qui sortent du mur
const facade = new THREE.Group(); facade.position.x = XF - 0.03; duomo.add(facade); facade.name = 'façade';
const FW = NAVE_W + AISLE_W * 4;
mesh(stoneBox(0.06, AISLE_H + 0.02, FW, 0.5), striped, facade, { x: 0.03 });
mesh(gableWallGeo(FW, 0.2, 0.06), striped, facade, { x: 0.03, y: AISLE_H });
mesh(stoneBox(0.06, NAVE_H - AISLE_H + 0.02, NAVE_W + 0.04, 0.5), striped, facade, { x: 0.03, y: AISLE_H });
mesh(gableWallGeo(NAVE_W + 0.08, 0.13, 0.06), striped, facade, { x: 0.03, y: NAVE_H });
for (const [z, w, h] of [[0, 0.1, 0.2], [-0.3, 0.07, 0.15], [0.3, 0.07, 0.15]]) mesh(bevelBox(0.012, h, w), bronze(), facade, { x: -0.004, y: h / 2 + 0.02, z });
// les loggias se tiennent à 2 cm devant le mur ; rentrées dedans pendant la montée, leurs tiges les poussent dehors
const tier = (y0, length, n, h, colR) => new LineArcade({ parent: facade, x0: -0.02, y0, z0: 0, length, n, colR, h, rise: 0.007, thick: 0.01, mat: marble, ry: -Math.PI / 2, depthIn: 0.08 });
const facadeTiers = [
  new LineArcade({ parent: facade, x0: 0, y0: 0, z0: 0, length: FW - 0.02, n: 7, colR: 0.014, h: AISLE_H - 0.03, rise: 0.018, thick: 0.018, mat: marble, ry: -Math.PI / 2, depthIn: 0.0 }),
    // étages empilés sans chevauchement ; les deux derniers tiennent dans le pignon (largeur du pignon à leur sommet)
  tier(AISLE_H, FW - 0.06, 19, 0.1, 0.006), tier(AISLE_H + 0.1, NAVE_W + 0.04, 11, 0.09, 0.0055), tier(AISLE_H + 0.19, NAVE_W + 0.02, 8, 0.07, 0.005), tier(AISLE_H + 0.26, 0.13, 4, 0.06, 0.0045),
];
instances(new THREE.SphereGeometry(0.014, 12, 8), gilt(), [[0.03, NAVE_H + 0.14, 0], [0.03, AISLE_H + 0.2, -FW / 2 + 0.02], [0.03, AISLE_H + 0.2, FW / 2 - 0.02]], facade);
const SINK_D = NAVE_H + 0.56;
const setRoofs = k => roofs.forEach(h => { h.rotation.x = h.userData.s * lerp(h.userData.from, h.userData.final, k); });
roofJacks.forEach(j => { Object.assign(j, jackBetween(duomo, j.A, j.an, setRoofs, { r: 0.0055 })); });
aisleJacks.forEach(j => { Object.assign(j, jackBetween(duomo, j.A, j.an, setRoofs, { r: 0.004 })); roofJacks.push(j); });

// ═══════════════════════════════ LE CAMPOSANTO ═══════════════════════════════
// cloître rectangulaire fermé (≈ 126 × 52 m) : mur extérieur à arcature aveugle, préau intérieur à grandes baies,
// toits de plomb en appentis tournés vers le préau, petit tabernacle à coupole au-dessus de la porte est.
const campoDoors = slidingDoors({ w: CAMPO.w, d: CAMPO.d, mat: oldBrass({ kind: 'linear', anisotropy: 0.3, matte: 0.45 }) }); campoDoors.position.set(CAMPO.x, 0, CAMPO.z); world.add(campoDoors);
{ const w = well({ w: CAMPO.w, d: CAMPO.d, depth: 1.0 }); w.position.set(CAMPO.x, 0, CAMPO.z); world.add(w); }
const campoLift = new THREE.Group(); campoLift.position.set(CAMPO.x, 0, CAMPO.z); world.add(campoLift); campoLift.name = 'Camposanto';
mesh(bevelBox(CAMPO.w - 0.04, 0.06, CAMPO.d - 0.04), oldBrass({ kind: 'linear' }), campoLift, { y: -0.03 });
// six vis-mères sous le plateau (comme la cathédrale) : on les voit tourner dans la trappe pendant la montée
const campoScrews = [-1.2, 0, 1.2].flatMap(x => [-1, 1].map(sz => { const v = leadScrew({ r: 0.03, h: 0.5, pitch: 0.05 }); v.position.set(x, -0.56, sz * (CAMPO.d / 2 - 0.12)); campoLift.add(v); return v; }));
campoLift.userData.moteur = campoScrews;
const CL = CAMPO.w - 0.22, CD = CAMPO.d - 0.2, CH = 0.2, CT = 0.035, CG = 0.13;        // longueur, largeur, hauteur, épaisseur des murs, galerie
const campoRoofs = [], campoJacks = [];
{
  const g = new THREE.Group(); g.position.y = 0.0; campoLift.add(g);
  // mur extérieur
  mesh(stoneBox(CL, CH, CT, 0.5), marbleWall, g, { z: -CD / 2 + CT / 2 }); mesh(stoneBox(CL, CH, CT, 0.5), marbleWall, g, { z: CD / 2 - CT / 2 });
  mesh(stoneBox(CT, CH, CD - 2 * CT, 0.5), marbleWall, g, { x: -CL / 2 + CT / 2 }); mesh(stoneBox(CT, CH, CD - 2 * CT, 0.5), marbleWall, g, { x: CL / 2 - CT / 2 });
  // arcature aveugle sur la façade sud (côté cathédrale) et nord
  for (const s of [-1, 1]) new LineArcade({ parent: g, z0: s * (CD / 2 + 0.002), ry: s > 0 ? 0 : Math.PI, length: CL - 0.04, n: 30, colR: 0.007, h: CH * 0.82, rise: 0.008, thick: 0.01, mat: marble, depthIn: 0 });
  // préau : murs intérieurs à grandes baies, pelouse
  const ix = CL / 2 - CT - CG, iz = CD / 2 - CT - CG;
  for (const s of [-1, 1]) {
    new LineArcade({ parent: g, z0: s * iz, ry: s > 0 ? Math.PI : 0, length: 2 * ix, n: 16, colR: 0.008, h: CH * 0.8, rise: 0.012, thick: 0.014, mat: marble, depthIn: 0 });
    new LineArcade({ parent: g, x0: s * ix, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2, length: 2 * iz, n: 4, colR: 0.008, h: CH * 0.8, rise: 0.012, thick: 0.014, mat: marble, depthIn: 0 });
  }
  mesh(bevelBox(2 * ix - 0.02, 0.006, 2 * iz - 0.02), feltMat('#5d7a3a', 4), g, { y: 0.003 });
  mesh(bevelBox(CL, 0.004, CD), marbleCore, g, { y: 0.002 }).scale.set(1, 1, 1);
  // toits en appentis : du mur extérieur (haut) vers le préau (bas) ; repliés debout pendant la montée.
  // Les quatre pans se rejoignent en noue aux angles (bouts coupés à 45° en plan), la charnière est sur l'arête
  // extérieure du mur, et un chaperon en biseau suit la pente sous le pan (le mur ne traverse pas le plomb).
  const pitch = Math.atan2(0.05, CG + CT), tp = Math.tan(pitch), cp = Math.cos(pitch), T = 0.007, wr = CG + CT + 0.025;
  const HY = CH + 0.0015 + T / 2 / cp + CT * tp;                     // charnière : dessous du pan 1,5 mm au-dessus du chaperon
  const GAP = 0.17, MG = 0.004;                                      // porche est ; jeu de la noue
  // pan de x = a à x = b (repère du côté), bouts coupés en noue (ma, mb) ou droits
  const panGeo = (a, b, ma, mb) => {
    const e = 0.0012, z1 = wr - e, P = [[a + (ma ? MG : 0) + e, e], [b - (mb ? MG : 0) - e, e], [b - (mb ? MG + z1 * cp : 0) - e, z1], [a + (ma ? MG + z1 * cp : 0) + e, z1]];
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, z))), { depth: T - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 1 });
    g.rotateX(Math.PI / 2); g.translate(0, T / 2 - e, 0); return uvScale(g, 2.2, 2.6);
  };
  // chaperon : prisme triangulaire (arête extérieure à CT·tan p − 1 mm, rien à la face intérieure)
  const copeGeo = L => { const h = CT * tp - 0.001, g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, h), new THREE.Vector2(-CT, 0)]), { depth: L, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-L / 2, 0, 0); return g; };
  const sides = [
    { L: CL, x: 0, z: -CD / 2, ry: 0, segs: [[-CL / 2, CL / 2, 1, 1, [-0.3, 0, 0.3].map(u => u * CL)]] },
    { L: CL, x: 0, z: CD / 2, ry: Math.PI, segs: [[-CL / 2, CL / 2, 1, 1, [-0.3, 0, 0.3].map(u => u * CL)]] },
    { L: CD, x: -CL / 2, z: 0, ry: Math.PI / 2, segs: [[-CD / 2, CD / 2, 1, 1, [-0.165, 0.165]]] },
    { L: CD, x: CL / 2, z: 0, ry: -Math.PI / 2, segs: [[-CD / 2, -GAP / 2, 1, 0, [-0.2]], [GAP / 2, CD / 2, 0, 1, [0.2]]] },
  ];
  for (const { L, x, z, ry, segs } of sides) {
    mesh(copeGeo(L - 0.001), marbleWall, g, { x, y: CH, z, ry });
    const holder = new THREE.Group(); holder.position.set(x, HY, z); holder.rotation.y = ry; g.add(holder);
    for (const [a, b, ma, mb, js] of segs) {
      const hinge = new THREE.Group(); holder.add(hinge); hinge.name = 'toit du Camposanto';
      mesh(panGeo(a, b, ma, mb), lead, hinge);
      hinge.userData = { from: -Math.PI / 2 + 0.02, final: pitch, holder }; campoRoofs.push(hinge);
      // vérins contre la face intérieure du mur extérieur
      for (const xj of js) { const an = new THREE.Object3D(); an.position.set(xj, -0.008, wr * 0.5); hinge.add(an); campoJacks.push({ an, A: new THREE.Vector3(xj, -0.07, CT + 0.009), holder }); }
    }
  }
  // noues : une gouttière de plomb sous la fente, de l'angle intérieur des murs au bout des pans
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const d0 = CT, d1 = wr * cp, len = (d1 - d0) * Math.SQRT2, slope = Math.atan(tp / Math.SQRT2), dm = (d0 + d1) / 2;
    const gut = mesh(bevelBox(len, 0.002, 0.014), lead, g, { x: sx * (CL / 2 - dm), y: CH + 0.0005 + (CT - dm) * tp - 0.0015, z: sz * (CD / 2 - dm) });
    gut.rotation.order = 'YXZ'; gut.rotation.y = Math.atan2(sz, -sx) ; gut.rotation.z = -slope;
  }
  // tabernacle à coupole au-dessus de la porte est
  mesh(stoneBox(CT + CG + 0.02, 0.05, GAP - 0.012, 0.4), marbleWall, g, { x: CL / 2 - (CT + CG + 0.02) / 2, y: CH - 0.03 });   // porche
  const tab = new THREE.Group(); tab.position.set(CL / 2 - 0.09, CH + 0.02, 0); g.add(tab); tab.name = 'tabernacle';
  mesh(stoneCylinder(0.055, 0.07, { unit: 0.3, seg: 32 }), marble, tab, { y: -0.01 });
  mesh(domeGeo(0.06, 0.06, { lantern: 0.3 }), lead, tab, { y: 0.06 });
  mesh(new THREE.SphereGeometry(0.008, 10, 6), gilt(), tab, { y: 0.125 });
  for (const s of [-1, 1]) mesh(bevelBox(0.012, 0.09, 0.05), bronze(), g, { x: s * (CL / 2 + 0.004) - (s > 0 ? 0 : 0), y: 0.045, z: 0 });
}
const SINK_C = CH + 0.25;
const setCampoRoofs = k => campoRoofs.forEach(h => { h.rotation.x = lerp(h.userData.from, h.userData.final, k); });
campoJacks.forEach(j => { Object.assign(j, jackBetween(j.holder, j.A, j.an, setCampoRoofs, { r: 0.003 })); });

// ═══════════════════════════════ LA VILLE ET LA CAMPAGNE ═══════════════════════════════
const avoid = (x, z) => nearGear(x, z) || piazza(x, z, 0.05);
world.add(cityWall(map, WALLS, { avoid: (x, z) => nearGear(x, z, 0.1) }));
world.add(scatterTowns(map, [
  { x: 0.5, z: 1.6, r: 5.3, n: 1600 },
  { x: 7.6, z: -7.0, r: 0.8, n: 260 }, { x: -6.6, z: 6.7, r: 0.9, n: 260 }, { x: -8.6, z: 2.9, r: 0.3, n: 40 }, { x: 3.4, z: 6.4, r: 0.4, n: 50 }, { x: 9.2, z: 1.2, r: 0.5, n: 70 }, { x: -3.6, z: -4.0, r: 0.35, n: 40 },
], { avoid: (x, z) => avoid(x, z) || nearBridge(x, z) || (Math.hypot(x - 0.5, z - 1.6) < 5.4 && !insidePoly(WALLS, x, z)) }));
world.add(scatterTrees(map, { avoid: (x, z) => avoid(x, z) || insidePoly(WALLS, x, z) }));
{ // la pelouse de la place : un feutre de 5 mm posé sur la carte, découpé autour des ouvertures et du cadre de la trappe
  const P = [[-7.35, -3.42], [1.45, -3.42], [1.45, 1.35], [-7.35, 1.35]], sh = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const o of [TOWER, BAPT]) sh.holes.push(circlePath(o.r, 96, o.x, -o.z));
  for (const R of [DUOMO, CAMPO]) { const t = 0.075, x0 = R.x - R.w / 2 - t, x1 = R.x + R.w / 2 + t, z0 = R.z - R.d / 2 - t, z1 = R.z + R.d / 2 + t; sh.holes.push(new THREE.Path([[x0, -z0], [x0, -z1], [x1, -z1], [x1, -z0]].map(([x, y]) => new THREE.Vector2(x, y)))); }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: false, curveSegments: 48 }); geo.rotateX(-Math.PI / 2);
  uvScale(geo, 1.2, 1.2);
  const lawn = mesh(geo, feltMat('#556b34', 1), world); lawn.castShadow = false; lawn.name = 'pelouse';
}

// ═══════════════════════════════ L'HORLOGERIE ═══════════════════════════════
// régulateur à boules sur l'axe de la petite roue d'acier ; balancier sous son pont, dans un coin libre de la place
const gov = governor({ h: 0.22 }); gov.position.set(gB.position.x, gB.position.y + gB.userData.thick + 0.004, gB.position.z); world.add(gov);   // son socle sert de moyeu
const freeSpot = (cands, r) => cands.find(([x, z]) => piazza(x, z, -r) && !map.inHole(x, z, r + 0.1) && !allGears.some(g => Math.hypot(x - g.position.x, z - g.position.z) < g.userData.ra + r + 0.05) && !(gov && Math.hypot(x - gov.position.x, z - gov.position.z) < r + 0.1));
const balSpot = freeSpot([[1.1, 0.95], [1.05, -1.3], [0.9, 1.0], [1.15, -0.2], [-1.4, -2.7], [-6.6, -2.4]], 0.2);
const bal = balance({ r: 0.1 }); if (balSpot) { bal.position.set(balSpot[0], DECK, balSpot[1]); bal.rotation.y = 0.4; world.add(bal); }

// ═══════════════════════════════ L'ARNO : PONTS ET BATEAUX ═══════════════════════════════
const bridgeStone = marbleMat({ color: '#d8c3a0', vein: '#b49c78', courses: 4, blocks: 10, joint: 0.2, s: 5 });
for (const k of BRIDGES) {
  const p = alongRiver(ARNO, k), b = new THREE.Group(); b.position.set(p.x, -0.03, p.z); b.rotation.y = p.a + Math.PI / 2; world.add(b); b.name = 'pont'; b.userData.ancre = true;
  const span = 0.34, A = archGeo(span / 3, 0.012, 0.05, { pier: 0.16 });
  for (let i = 0; i < 3; i++) mesh(A.g, bridgeStone, b, { x: -span / 3 + i * span / 3 });
  mesh(stoneBox(span + 0.04, 0.012, 0.056, 0.3), bridgeStone, b, { y: A.H });
  for (const s of [-1, 1]) mesh(stoneBox(span + 0.04, 0.012, 0.006, 0.3), bridgeStone, b, { y: A.H + 0.012, z: s * 0.025 });
}
// bateaux : chacun va et vient entre deux ponts (ou hors de la ville), sans jamais passer sous une arche
const boats = [], hull = new THREE.SphereGeometry(1, 16, 8); hull.scale(0.045, 0.012, 0.014);
const deckGeo = bevelBox(0.05, 0.004, 0.016), sailGeo = new THREE.PlaneGeometry(0.028, 0.04);
const hullMat = woodMat({ color: '#6a4228', dark: '#3a2414', repeat: [2, 1] }), sailMat = new THREE.MeshPhysicalMaterial({ color: '#efe4cc', roughness: 0.9, side: THREE.DoubleSide, sheen: 0.3 });
const SEGS = [0.05, ...BRIDGES, 0.9].flatMap((k, i, a) => i ? [[a[i - 1] + (i > 1 ? 0.018 : 0), k - (i < a.length - 1 ? 0.018 : 0)]] : []);
for (const [k0, k1, ph] of [...SEGS.map((s, i) => [...s, i * 0.37]), [SEGS[0][0], SEGS[0][1], 0.55], [SEGS.at(-1)[0], SEGS.at(-1)[1], 0.8]]) {
  const b = new THREE.Group(); world.add(b); b.name = 'bateau'; b.userData.ancre = true; b.userData.moteur = 'vent';
  mesh(hull, hullMat, b, { y: 0 }); mesh(deckGeo, hullMat, b, { y: 0.004 });
  const mast = mesh(bevelCylinder(0.0012, 0.05, { seg: 6 }), hullMat, b, { y: 0.005 });
  const sail = mesh(sailGeo, sailMat, b, { x: -0.006, y: 0.032 }); sail.rotation.y = Math.PI / 2 + 0.3; sail.castShadow = true;
  boats.push({ b, k0, k1, ph });
}

// ═══════════════════════════════ ANIMATION ═══════════════════════════════
// Un seul moteur : la manivelle de la croix de Malte tourne à vitesse constante pendant l'assemblage (huit tours), et
// tout le train tourne avec elle. La tour monte cran par cran ; à chaque arrêt, la galerie sortie déploie ses colonnes.
/** 0 → 1 sur [a, b] à vitesse constante, accélération et freinage sur r secondes (trapèze de vitesse) */
const trap = (t, a, b, r = 0.6) => { const T = b - a, x = Math.min(Math.max(t - a, 0), T), v = 1 / (T - r); if (x < r) return v * x * x / (2 * r); if (x > T - r) { const y = T - x; return 1 - v * y * y / (2 * r); } return v * (x - r / 2); };
const crank = t => 8 * (trap(t, 4.0, 16.8) - trap(t, 32.4, 45.2));
const oT = t => hold(t, 1.6, 3.0, 46.0, 47.4), e0T = t => hold(t, 2.6, 4.0, 45.2, 46.2), bT = t => hold(t, 16.6, 17.8, 31.6, 32.4);
const tilt = t => spring(t, 22.0, 24.2, 3) - ease(t, 30.6, 31.6);
const oB = t => hold(t, 10.4, 11.8, 40.4, 41.8), lB = t => hold(t, 11.6, 17.4, 35.6, 40.6), capT = t => hold(t, 17.4, 18.6, 34.8, 35.8), umbT = t => hold(t, 18.4, 20.4, 33.4, 35.0);
const oD = t => hold(t, 8.6, 10.2, 40.6, 42.2), lD = t => hold(t, 10.0, 16.0, 36.0, 40.8);
const oC = t => hold(t, 12.2, 13.6, 38.4, 39.8), lC = t => hold(t, 13.4, 18.2, 34.0, 38.6), rC = t => hold(t, 18.4, 19.8, 33.0, 34.0);
const roofT = t => hold(t, 16.2, 17.6, 35.0, 36.0), facT = t => hold(t, 16.0, 18.6, 34.6, 35.8);
const TILT = 3.97 * Math.PI / 180, GAL = HG6 + 0.04, BASE_STEP = (yBell - 6 * GAL) / 2, S0 = SINK_T - yBell;
tiltJacks.forEach(j => { Object.assign(j, jackBetween(towerLift, j.A, j.an, k => { towerHinge.rotation.x = TILT * 1.08 * k; }, { r: 0.009 })); j.jack.userData.range = [towerPlate, towerFelt, towerSocle]; });
towerHinge.rotation.x = 0;
const stepLift = st => Math.min(st, 6) * GAL + Math.max(0, st - 6) * BASE_STEP;
const drive = t => thetaFor(crank(t));
onUpdate(t => {
  bal.userData.set(cyc(t, 24, D));
  for (const { b, k0, k1, ph } of boats) {
    const u = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / D + ph)), p = alongRiver(ARNO, lerp(k0, k1, u)), dir = Math.sin(2 * Math.PI * (t / D + ph)) >= 0 ? 0 : Math.PI;
    b.position.set(p.x, -0.032, p.z); b.rotation.y = p.a + dir;
  }
  const U = crank(t), st = genevaSteps(U, 8);
  train.set(drive(t)); geneva.userData.set(U);
  // la tour : iris, montée cachée jusqu'à affleurer, puis un cran par tour de manivelle
  towerIris.userData.set(oT(t));
  const ly = -SINK_T + S0 * e0T(t) + stepLift(st); towerLift.position.y = ly; towerPinions.set(ly);
  towerHinge.rotation.x = TILT * tilt(t); tiltJacks.forEach(j => j.update());
  // la galerie j (en partant du haut) est sortie au cran j + 1 : elle déploie ses colonnes pendant l'arrêt qui suit
  for (let j = 0; j < 6; j++) towerRings[6 - j].deploy(smooth((U - (j + 0.69)) / 0.5));
  const b = bT(t); bell.position.y = yBell - (HB + 0.02) * (1 - b); bellScrew.userData.set(bell.position.y);
  const swing = ease(t, 25.0, 26.0) * (1 - ease(t, 29.4, 30.4));
  bells.forEach((p, i) => { p.rotation.x = swing * Math.sin(t * 3.4 + i * 1.3) * 0.35; }); bellJacks.forEach(j => j.update());
  // le baptistère : la calotte monte sur la vis, puis les seize fuseaux se rabattent
  baptIris.userData.set(oB(t));
  const by = -SINK_B * (1 - lB(t)); baptLift.position.y = by; baptPinions.set(by);
  baptRings.forEach(r => r.deploy(smooth((r.y0 + by + 0.3) / 0.25)));
  const kc = capT(t); cap.position.y = coneH * lerp(0.52, 1, kc);
  umb.userData.set(umbT(t));
  { const sc = umb.userData.screw; sc.rotation.y += 2 * Math.PI * cap.position.y / sc.userData.pitch * 0.25; }   // la vis tourne aussi pendant que la calotte monte
  // la cathédrale : vis-mères, toits rabattus par leurs vérins, coupole, loggias
  doors.userData.set(oD(t));
  const dy = -SINK_D * (1 - lD(t)); duomoLift.position.y = dy; screws.forEach((v, i) => v.userData.set(dy * (i % 2 ? 1 : -1)));
  setRoofs(roofT(t)); roofJacks.forEach(j => j.update());
  const f = facT(t); facadeTiers.forEach((ft, i) => { if (i) ft.deploy(smooth(f * 5 - (i - 1) * 0.9)); });
  // le Camposanto
  campoDoors.userData.set(oC(t)); const cy = -SINK_C * (1 - lC(t)); campoLift.position.y = cy; campoScrews.forEach((v, i) => v.userData.set(cy * (i % 2 ? 1 : -1)));
  setCampoRoofs(rC(t)); campoJacks.forEach(j => j.update());
});

// après le train (le régulateur tourne avec la petite roue d'acier et s'ouvre avec la vitesse de la manivelle)
onUpdate(t => { const w = Math.abs(crank(t + 0.05) - crank(t - 0.05)) / 0.1; gov.userData.set(gB.rotation.y, smooth(w / 0.7)); });

// ═══════════════════════════════ LUMIÈRE ET CAMÉRA ═══════════════════════════════
const warm = new THREE.Color('#ffd9a8'), late = new THREE.Color('#ffbf86');
// soleil de direction fixe (des ombres stables) ; seule sa couleur glisse vers le soir et revient
sunPath(t => {
  const k = Math.sin(2 * Math.PI * t / D), az = -2.25, el = 0.52, d = 16;
  return { pos: [d * Math.cos(el) * Math.cos(az) - 1.5, d * Math.sin(el), -d * Math.cos(el) * Math.sin(az)], target: [-1.5, 0.5, 0], color: warm.clone().lerp(late, (1 - k) / 2) };
});
look(t => ({ exposure: 1.0 + 0.06 * Math.sin(2 * Math.PI * t / D) }));
// un seul mouvement d'ensemble autour de la place, dans un seul sens, une clé toutes les 5 à 6 s ; flight() lisse le
// tout (pas d'arrêt aux clés, rotation du regard bornée). La caméra arrive sur chaque monument quand il s'assemble.
const CAM = [
  [0, [7.4, 6.4, 9.6, -1.5, 0.0, 0.4]],
  [5, [3.8, 2.0, 4.6, 0.1, 0.5, -0.2]],          // la tour sort cran par cran
  [10.5, [3.3, 1.3, 0.9, 0.5, 0.8, -0.4]],       // la croix de Malte et la tour, depuis l'est
  [15.5, [-1.6, 1.5, 3.1, -3.3, 0.4, -0.2]],     // la cathédrale rabat ses toits
  [20.5, [-4.3, 1.15, 2.0, -6.2, 0.75, 0.0]],    // le baptistère referme sa coupole
  [26, [3.0, 1.2, 0.5, 0.0, 1.0, 0.0]],          // travelling vers l'est : la tour s'incline, de profil
  [31, [2.2, 0.95, 1.6, 0.0, 1.35, 0.0]],        // les cloches, en contre-plongée
  [37, [5.0, 2.8, 4.4, -1.8, 0.3, -0.4]],
  [42.5, [6.6, 5.2, 8.4, -1.5, 0.0, 0.4]],
  [48, [7.4, 6.4, 9.6, -1.5, 0.0, 0.4]],
];
const override = new URLSearchParams(location.search).get('cam'), path = flight(CAM, D, { blur: 1.3 });
cameraPath(t => {
  if (override) { const c = override.split(',').map(Number); return { pos: c.slice(0, 3), target: c.slice(3, 6) }; }
  const c = path(t); return { pos: c.slice(0, 3), target: c.slice(3, 6) };
});

run({ duration: D });
