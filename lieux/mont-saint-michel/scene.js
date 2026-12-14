// Le Mont-Saint-Michel — la baie et la marée
//
// DOCUMENTATION   (de mémoire, sur des faits sûrs ; chiffres arrondis)
//  · Le Mont : îlot de granite d'environ 960 m de tour (≈ 300 m de diamètre), culminant à 80 m. Flancs nord et ouest
//    abrupts et boisés ; le village (Grande Rue) monte en spirale sur le flanc sud-est, à l'abri des remparts
//    (XIIIᵉ–XVᵉ s. : tours du Roi, de l'Arcade, de la Liberté, Basse, Boucle, du Nord ; tour Gabriel au sud-ouest).
//  · L'abbaye couronne le sommet : église abbatiale à 80 m d'altitude, longue d'environ 80 m, orientée est-ouest
//    (nef romane du XIᵉ s. à bas-côtés, transept, chœur gothique flamboyant de 1446–1521 avec arcs-boutants et
//    pinacles). Sur le flanc nord, la Merveille (1211–1228) : deux corps de trois niveaux à contreforts, le cloître au
//    sommet. Au sud, les logis abbatiaux ; à l'ouest, la terrasse du Saut-Gautier ; à l'est, le Châtelet.
//  · La flèche néogothique (Petitgrand, 1897) porte la statue dorée de saint Michel terrassant le dragon (Frémiet,
//    1897), ailes ouvertes et épée levée ; son sommet est à 157 m (170 m au-dessus de la mer selon les sources).
//    Couvertures d'ardoise et de plomb, granite gris-beige des îles Chausey et de la baie.
//  · La baie : marnage parmi les plus forts d'Europe (jusqu'à 14 m) ; à marée basse, des kilomètres de grève et de
//    sables mouvants, parcourus par les chenaux du Couesnon, de la Sélune et de la Sée ; la mer remonte vite.
//    Tombelaine, rocher granitique à 4 km au nord (un peu à l'ouest). Le Couesnon sépare la Bretagne (ouest) de la
//    Normandie (est) et se jette juste à l'ouest du Mont ; barrage à vannes de la Caserne (2009) en amont.
//  · Alentours : Pontorson au sud (9 km), Avranches sur sa colline à l'est-nord-est, Genêts et la côte du Cotentin
//    jusqu'à Granville (haute ville fortifiée sur la pointe du Roc, phare) au nord-est ; Cancale (huîtres) et la pointe
//    du Grouin à l'ouest ; Dol-de-Bretagne et le Mont-Dol dans les marais au sud-ouest ; moulin de Moidrey. Prés-salés
//    et moutons sur les herbus, bouchots (pieux à moules) devant Le Vivier et Cherrueix.
//  · Libertés : le Mont est grossi et touche la côte au sud (la grève intermédiaire est comprimée sous la mécanique),
//    les distances de la baie sont réduites (1 unité ≈ 1,8 km), le relief est stylisé. Le mécanisme est imaginaire.
//
// BOUCLE (46 s) — la caméra fait un seul tour du Mont, à vitesse constante
//   0.0  survol de la baie à marée basse, la carte fermée
//   2.0  le rideau du Mont coulisse ; 3.2–9.0 le rocher monte de son puits (crémaillères), le grand train tourne
//   4.6  le diaphragme de Tombelaine s'ouvre ; 5.6–9.6 le rocher monte
//   7.6  les courtines, couchées sur la grève, se relèvent une à une de la tour Gabriel à la tour du Nord, les tours
//        sortent ; 8.2 les maisons montent de la roche le long de la Grande Rue
//  10.8–22.8 sur les polders, le barillet entraîne une croix de Malte : six crans, six étapes de l'abbaye — les toits
//        se rabattent, les arcs-boutants basculent contre le chœur, la tour de croisée sort, deux tronçons de flèche,
//        saint Michel ouvre ses ailes
//  15–22 LA MARÉE MONTE : l'eau gagne la grève, les bisquines se redressent et flottent, les vannes se lèvent
//  22–28 pleine mer ; 28–34 la mer se retire
//  26.0–37.6 la croix repart en arrière : l'abbaye se range ; 37.4–40 village et remparts ; 38.6–45.6 Tombelaine,
//        le Mont, le rideau
import {
  THREE, setup, run, onUpdate, cameraPath, sunPath, look,
  lerp, smooth, ease, hold, spring, loopSpline, seed, rnd, R, fbm, ridged, vnoise, polyDist, cyc,
  brass, oldBrass, copper, steel, bluedSteel, gilt, iron, woodMat, feltMat, slateRoofMat, leadRoofMat, graniteMat, glowMat, pixelTex,
  gear, GearTrain, crownGear, circlePath, governor, balance, iris, shutter, well, racks, rackPinions, engravedBrass, engrave, plate, screwHead,
  genevaDrive, genevaSteps, foldingRoof, flight, orbitKey, prog, jackBetween, leadScrew,
  reliefMap, mapFrame, scatterTowns, scatterTrees, cityWall, instanceWave, clamp,
  lathe, mesh, bevelBox, bevelCylinder, gableRoofGeo, gableWallGeo, pinnacleGeo, columnGeo, instances, stoneBox, stoneCylinder,
} from 'cartes';

const D = 46;
const { world } = await setup({ duration: D });
seed(708);
const MOD = 0.0265, DECK = 0.003;

// ═══════════════════════════════ MATIÈRES ═══════════════════════════════
const rockMat = graniteMat({ color: '#88857f', dark: '#33312d', repeat: [5, 5], rough: 0.82, s: 1 }); rockMat.vertexColors = true;
const wallMat = graniteMat({ color: '#a89c88', dark: '#5f574b', courses: 9, blocks: 12, joint: 0.12, s: 2 });
const wallMat2 = graniteMat({ color: '#9b927f', dark: '#575045', courses: 12, blocks: 16, joint: 0.12, s: 3 });
const slate = slateRoofMat({ repeat: [5, 2] }), slateS = slateRoofMat({ repeat: [2, 1] }), lead = leadRoofMat({ repeat: [3, 1] });
const dark = new THREE.MeshStandardMaterial({ color: '#17120d', roughness: 0.85 });
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
const art = (draw, S = 1.15) => { const m = engravedBrass({ S, draw }); m.userData.S = S; return m; };

// ═══════════════════════════════ IMPLANTATION ═══════════════════════════════
// nord = −z, est = +x. Le Mont au centre, posé sur la côte sud de la baie ; Tombelaine au nord-ouest, en pleine grève.
const MONT = { x: 0, z: 0, r: 0.95 }, TOMB = { x: -2.45, z: -2.65, r: 0.42 };
const FLAT = { x0: -1.3, x1: 3.9, z0: 0.8, z1: 3.4 };                         // les polders où roule la mécanique

// ═══════════════════════════════ ENGRENAGES ═══════════════════════════════
const train = new GearTrain();
const montArt = art((g, K) => {
  engrave.ring(g, K, 0.86, 5); engrave.ring(g, K, 0.835, 2); engrave.ring(g, K, 0.64, 3); engrave.ring(g, K, 0.62, 1.5); engrave.ring(g, K, 1.0, 2);
  engrave.ticks(g, K, 0.9, 240, 20, 5); engrave.labels(g, K, 1.02, ['N', 'E', 'S', 'O']);
  engrave.circleText(g, K, 0.74, ' MONS · SANCTI · MICHAELIS · IN · PERICVLO · MARIS · AVBERTVS · EPISCOPVS · ANNO · DCCVIII ·', 0.055);
  engrave.rose(g, K, 0.6, 32);
}, 1.2);
const crown = train.add(crownGear({ N: 82, m: MOD, rIn: MONT.r - 0.05, mat: montArt, S: 1.2, screws: 28 }), { x: MONT.x, y: DECK, z: MONT.z });
const deg = Math.PI / 180;
const gA = train.addMeshed(gear({ N: 24, m: MOD, mat: brass(), hubMat: steel() }), crown, -62 * deg, DECK);
const gB = train.addMeshed(gear({ N: 14, m: MOD, thick: 0.035, mat: steel(), axle: false }), gA, -150 * deg, DECK);
const gC = train.addMeshed(gear({ N: 36, m: MOD, spokes: 6, mat: copper(), hubMat: steel() }), crown, -118 * deg, DECK);
const gD = gear({ N: 12, m: MOD, mat: bluedSteel(), axle: false }); train.addCoaxial(gD, gC, 0.045);
const gE = train.addMeshed(gear({ N: 30, m: MOD, thick: 0.035, spokes: 5, mat: oldBrass(), hubMat: steel() }), gD, -80 * deg, DECK + 0.045);
const mats = [oldBrass(), brass(), copper(), steel(), brass()];
const chain = train.route(gA, 3.05, 2.35, { sizes: [18, 14, 22, 16, 20, 14], mats, maxGears: 8 });
const allGears = [crown, gA, gB, gC, gD, gE, ...chain];
allGears.forEach((g, i) => { g.name = g.name || `roue ${i}`; world.add(g); });
{ const p = mesh(bevelCylinder(0.016, DECK + 0.045, { b: 0.002, seg: 32 }), steel(), world, { x: gE.position.x, z: gE.position.z }); p.name = 'pilier de la roue haute'; }
// le mouvement de l'abbaye, sur les polders : un barillet (ressort) entraîne le pignon d'une croix de Malte à six fentes ;
// chaque cran de l'étoile commande une étape de l'abbaye (toits, arcs-boutants, tour, deux tronçons de flèche, ailes)
const abbeyTrain = new GearTrain();
const barrelArt = art((g, K) => {
  engrave.ring(g, K, 0.38, 4); engrave.ring(g, K, 0.36, 1.5); engrave.ticks(g, K, 0.3, 60, 5, 5); engrave.ring(g, K, 0.16, 2);
  engrave.circleText(g, K, 0.24, ' MOTVS · ABBATIAE · SEX · GRADIBVS · ', 0.045); engrave.rose(g, K, 0.14, 8);
}, 0.42);
const barrel = abbeyTrain.add(gear({ N: 40, m: MOD, mat: oldBrass(), axle: false }), { x: 0.75, y: DECK, z: 2.6 }); barrel.name = 'barillet';
mesh(bevelCylinder(0.41, 0.055, { b: 0.004, seg: 96 }), brass(), barrel, { y: 0.044 });
mesh(plate(new THREE.Shape().absarc(0, 0, 0.4, 0, Math.PI * 2, false), 0.004, { bevel: 0.0015, S: 0.42, curve: 96 }), barrelArt, barrel, { y: 0.099 });
{ const s = screwHead(0.03, steel()); s.position.y = 0.106; barrel.add(s); }
const genPin = abbeyTrain.addMeshed(gear({ N: 8, m: MOD, mat: steel(), axle: false }), barrel, -20 * deg, DECK); genPin.name = 'pignon de la croix';
const geneva = genevaDrive({ n: 6, C: 0.3 }); geneva.position.set(genPin.position.x, DECK + 0.05, genPin.position.z); world.add(geneva);
const GEN_STAR = [genPin.position.x + 0.3, genPin.position.z];
{ const p = mesh(bevelCylinder(0.016, DECK + 0.05, { b: 0.002, seg: 32 }), steel(), world, { x: GEN_STAR[0], z: GEN_STAR[1] }); p.name = 'pilier de l\'étoile'; }
world.add(barrel, genPin); allGears.push(barrel, genPin);
abbeyTrain.set(0); const gp0 = genPin.rotation.y; abbeyTrain.set(1); const gpK = genPin.rotation.y - gp0;
const barrelFor = u => (2 * Math.PI * (u - 0.5) - gp0) / gpK;          // angle du barillet pour u tours de manivelle
const nearGear = (x, z, pad = 0.06) => allGears.some(g => Math.hypot(x - g.position.x, z - g.position.z) < g.userData.ra + pad) || Math.hypot(x - GEN_STAR[0], z - GEN_STAR[1]) < 0.27 + pad;

// Tombelaine : sa couronne tourne avec son propre plateau (entraînée par en dessous)
const tombArt = art((g, K) => {
  engrave.ring(g, K, 0.43, 3); engrave.ring(g, K, 0.415, 1.2); engrave.ring(g, K, 0.3, 2); engrave.ticks(g, K, 0.45, 120, 10, 5);
  engrave.circleText(g, K, 0.36, ' TVMBA · HELENAE · INSVLA · ', 0.04); engrave.rose(g, K, 0.27, 8);
}, 0.62);
const tombCrown = crownGear({ N: 42, m: MOD, rIn: TOMB.r - 0.05, mat: tombArt, S: 0.62, screws: 14 });
tombCrown.position.set(TOMB.x, DECK, TOMB.z); tombCrown.name = 'couronne de Tombelaine'; world.add(tombCrown);

// ═══════════════════════════════ LA CARTE ═══════════════════════════════
const MW = 24, MH = 15;
// la terre ferme : un polygone dont le bord est la côte (Bretagne à l'ouest, polders au sud, Cotentin à l'est)
const LAND = [
  [-13, -4.9], [-11.4, -4.95], [-11.0, -4.3], [-10.75, -3.3], [-10.35, -2.4], [-10.15, -1.4], [-9.65, -0.55], [-8.85, 0.35], [-7.8, 0.95],
  [-6.2, 1.3], [-4.4, 1.5], [-2.8, 1.5], [-1.95, 1.3], [-1.42, 0.95], [-1.3, 0.45], [-1.22, 0.02], [0, -0.02], [1.22, 0.02], [1.32, 0.45], [1.55, 1.05],
  [2.4, 1.2], [3.3, 1.05], [4.1, 0.5], [4.6, -0.25], [4.95, -1.1], [4.65, -1.95], [4.35, -2.9], [4.25, -4.1], [4.5, -5.0], [4.25, -5.85],
  [3.55, -6.3], [2.95, -6.55], [3.3, -6.9], [4.3, -7.05], [4.9, -7.8], [5.3, -9], [13, -9], [13, 9], [-13, 9],
];
const LANDL = [...LAND, LAND[0]];
function insidePoly(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
const COUESNON = [[0.8, 7.6], [0.3, 6.2], [0.25, 5.4], [-0.6, 4.4], [-1.35, 3.4], [-1.6, 2.4], [-1.55, 1.6], [-1.45, 1.0]];
const SELUNE = [[12.6, 0.9], [10.2, 1.0], [8.2, 0.4], [6.4, 0.3], [4.9, -0.1]];
const SEE = [[12.6, -4.0], [10.2, -3.7], [8.4, -3.5], [6.3, -2.8], [4.9, -1.5]];
// chenaux dans la grève (la rivière continue dans le sable)
const CHENAUX = [[[-1.45, 1.0], [-1.75, 0.0], [-2.0, -1.0], [-3.4, -1.7], [-5.0, -2.7], [-7.0, -4.2], [-8.6, -6.4]], [[4.9, -0.3], [3.6, -0.7], [2.4, -1.05], [1.3, -1.65], [-0.3, -2.4], [-1.0, -3.7], [-2.8, -5.6], [-4, -7.4]]];
const ROADS = [
  [[0.3, 5.3], [0.25, 4.2], [0.2, 3.0], [0.15, 1.9], [0.1, 1.0]], [[7.3, -1.9], [6.4, 0.6], [4.6, 2.0], [2.6, 3.6], [0.3, 5.3]],
  [[7.3, -1.9], [6.6, -4.0], [5.4, -5.6], [3.9, -6.6]], [[0.3, 5.3], [-3, 5.6], [-6, 5.4], [-8.5, 5.2]], [[-8.5, 5.2], [-9.6, 2.5], [-10.2, 0.2], [-10.9, -2.4]],
  [[-7.9, 1.6], [-6, 1.95], [-3.4, 2.2], [-1.9, 2.6]],
];
const flatD = (x, z) => Math.max(FLAT.x0 - x, x - FLAT.x1, FLAT.z0 - z, z - FLAT.z1, 0);
const gauss = (x, z, cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
const terrain = (x, z) => {
  const dM = Math.hypot(x - MONT.x, z - MONT.z), calm = smooth((dM - 1.3) / 1.5);
  const inside = insidePoly(LAND, x, z), dist = polyDist(LANDL, x, z);
  const dc = (inside ? 1 : -1) * dist + (fbm(x * 0.8, z * 0.8, 3, 2) - 0.5) * 0.3 * calm;
  const land = smooth((dc + 0.05) / 0.22);
  // la terre : bocage doux, collines d'Avranches et de Granville, plateau de Cancale, Mont-Dol, polders plats
  const coastal = smooth((dc - 0.2) / 2.2), flat = smooth((flatD(x, z) - 0.15) / 1.0);
  let hl = 0.02 + 0.06 * fbm(x * 0.45, z * 0.45, 4, 11);
  hl += 0.26 * gauss(x, z, 7.5, -2.0, 1.0) * (0.7 + 0.5 * ridged(x * 0.9, z * 0.9, 4, 3));
  hl += 0.15 * gauss(x, z, 4.0, -6.65, 0.5) + 0.1 * gauss(x, z, 4.9, -5.0, 0.5) + 0.13 * gauss(x, z, -11.6, -3.0, 1.3);
  hl += 0.2 * Math.pow(ridged(x * 0.35, z * 0.35, 5, 17), 1.4) * smooth((x - 6) / 3) + 0.1 * gauss(x, z, -9.5, 4.5, 2.5) * fbm(x, z, 3, 5);
  hl *= coastal * flat;
  hl += 0.13 * gauss(x, z, -7.2, 3.6, 0.28);                                     // le Mont-Dol, butte de granite dans les marais
  // la grève : du sable à peine sous le niveau des polders, qui descend vers le large ; chenaux plus creux
  const off = -dc, chan = Math.max(...CHENAUX.map(c => 1 - smooth((polyDist(c, x, z) - 0.04) / 0.07)));
  // (le bruit doit rester petit devant la pente de la grève, sinon la ligne d'eau devient un escalier de triangles)
  let hb = -0.012 - 0.012 * smooth(off / 2.5) - 0.022 * smooth((off - 2) / 5) - 0.012 * chan + (fbm(x * 0.8, z * 0.8, 2, 21) - 0.5) * 0.0012;
  hb = lerp(-0.009, hb, smooth((dM - 1.05) / 0.4));                             // pied du Mont : grève haute
  { const dx = x - TOMB.x, dz = z - TOMB.z, u = (dx - dz) * 0.7071, v = (dx + dz) * 0.7071, dT = Math.hypot(u * 0.8, v * 1.15) * (1 + 0.18 * (fbm(x * 1.5, z * 1.5, 3, 41) - 0.5));
    hb = lerp(0, hb, smooth((dT - 2 * TOMB.r - 0.25) / 0.7)); }   // banc de Tombelaine, à niveau (les lames du diaphragme passent dessous)
  let h = lerp(hb, hl, land);
  const rd = Math.min(polyDist(COUESNON, x, z), polyDist(SELUNE, x, z), polyDist(SEE, x, z) + 0.01);
  const water = (1 - smooth((rd - 0.035) / 0.025)) * land;
  h = lerp(h, -0.028, water);
  const forest = smooth((fbm(x * 0.35, z * 0.35, 4, 61) - 0.55) * 5) * smooth((dc - 0.6) / 1.5) * (flatD(x, z) > 0.4 ? 1 : 0);
  return { h, land, dc, water, forest };
};
const map = reliefMap({
  size: [MW, MH], terrain, roads: ROADS, holes: [MONT, TOMB],
  palette: { sea: '#c7b48c', seaDeep: '#6f8582', field: ['#b9b47e', '#aeb072', '#c5bc88', '#a9a96c', '#bdb47c', '#a3a46e'] },
  draw(ctx, A) {
    A.label('MARE BRITANNICVM', -5.6, -6.3, 0.46, { italic: false, spacing: 0.5 });
    A.label('Sinus Sancti Michaelis', -4.6, -0.6, 0.26, { rot: -0.18 });
    A.label('NORMANNIA', 9.2, 2.6, 0.36, { italic: false, spacing: 0.45 }); A.label('BRITANNIA MINOR', -6.4, 6.6, 0.32, { italic: false, spacing: 0.4 });
    A.label('Pontorson', 1.6, 5.7, 0.24); A.label('Abrincae · Avranches', 7.4, -3.1, 0.24); A.label('Granville', 5.1, -6.4, 0.24);
    A.label('Cancale', -11.6, -1.6, 0.22, { rot: -Math.PI / 2 }); A.label('Genêts', 5.7, -2.2, 0.17); A.label('Dol', -8.5, 5.8, 0.2); A.label('Mont-Dol', -7.2, 4.15, 0.14);
    A.label('Tumba Helenae', TOMB.x - 0.3, TOMB.z - 0.75, 0.17); A.label('Le Mont Saint-Michel', 0, -1.25, 0.2);
    A.label('Coësnon fl.', -0.95, 4.6, 0.17, { rot: 0.9 }); A.label('Selune fl.', 8.6, 0.0, 0.17, { rot: 0.06 }); A.label('Sée fl.', 8.8, -3.9, 0.17, { rot: 0.1 });
    A.label('Grève', 2.0, -2.4, 0.16, { spacing: 0.5 }); A.label('Herbus · Prés salés', -3.4, 1.95, 0.13);
    // le Couesnon, frontière de la Bretagne et de la Normandie : un pointillé gravé
    ctx.save(); ctx.strokeStyle = 'rgba(70,30,14,0.8)'; ctx.lineWidth = 0.035 * A.S; ctx.setLineDash([0.07 * A.S, 0.06 * A.S]);
    ctx.beginPath(); COUESNON.forEach(([x, z], i) => { const p = A.P(x + 0.09, z); i ? ctx.lineTo(...p) : ctx.moveTo(...p); }); ctx.stroke(); ctx.restore();
    A.cartouche(8.9, 5.9, 5.4, 2.2, [['MONS SANCTI MICHAELIS', 0.34, { italic: false, spacing: 0.22 }], ['in periculo maris', 0.2, {}], ['Sinus Abrincensis · Normannia et Britannia', 0.14, {}]]);
    A.compass(-10.2, -6.0, 0.85); A.scale(5.4, 6.9, 3, 'Leucae Gallicae');
  },
});
world.add(map.mesh, mapFrame([MW, MH]));

// le puits du Mont est fermé par un rideau gravé qui coulisse vers le sud, sous les polders : un diaphragme rentrerait
// ses lames sous la grève, plus basse que lui. Tombelaine a son diaphragme, posé sur un banc de sable à niveau.
const montIris = shutter({ r: MONT.r, mat: montArt, S: 1.2 }); montIris.rotation.y = -Math.PI / 2; montIris.position.set(MONT.x, 0, MONT.z); montIris.name = 'rideau du Mont'; world.add(montIris);
const TRACKS = [Math.PI / 2 + 0.35, Math.PI / 2 + 0.35 + 2.094, Math.PI / 2 + 0.35 + 4.189];
const SINK_M = 1.35, SINK_T = 0.45;
{ const w = well({ r: MONT.r, depth: 1.75 }), rk = racks({ r: MONT.r, depth: 1.75, angles: TRACKS }); w.name = 'puits du Mont'; rk.name = 'crémaillères du Mont'; world.add(w, rk); }
const tombIris = iris({ r: TOMB.r, mat: tombArt }); tombIris.position.set(TOMB.x, 0, TOMB.z); tombIris.name = 'diaphragme de Tombelaine'; world.add(tombIris);
{ const w = well({ r: TOMB.r, depth: 0.8 }), rk = racks({ r: TOMB.r, depth: 0.75, angles: TRACKS }); w.position.set(TOMB.x, 0, TOMB.z); rk.position.set(TOMB.x, 0, TOMB.z); rk.name = 'crémaillères de Tombelaine'; world.add(w, rk); }

// ═══════════════════════════════ LE ROCHER ═══════════════════════════════
// le rocher est un relief polaire (dôme dissymétrique : abrupt au nord et à l'ouest, doux au sud-est), creusé de
// rochers, avec la plate-forme de l'abbaye au sommet ; on y pose le village, les bois et les remparts comme sur une carte
const RR = 0.66, PLAT = 0.4, AX = -0.02, AZ = -0.03;
function rockHeight(x, z) {
  const p = Math.hypot(x, z) / RR; if (p >= 1) return 0.002;
  const a = Math.atan2(z, x), se = 0.5 + 0.5 * Math.cos(a - Math.PI / 4);
  const ex = lerp(2.3, 1.45, se), q = lerp(0.75, 1.15, se);
  let h = 0.43 * Math.pow(1 - Math.pow(p, ex), q);
  // le granite : ressauts irréguliers et ravines verticales, plus marqués au nord et à l'ouest
  const cliff = (1 - se) * smooth((p - 0.3) / 0.2), st = 0.06, k = h / st + (fbm(x * 7, z * 7, 3, 13) - 0.5) * 1.6, f = k - Math.floor(k);
  h = lerp(h, (Math.floor(k) + smooth((f - 0.35) / 0.65)) * st, cliff * 0.45);
  h += 0.042 * (ridged(a * 4.1 + 3, p * 4 + fbm(x * 5, z * 5, 2, 3), 4, 5) - 0.45) * Math.sin(Math.PI * Math.min(p, 1)) * (1.15 - se);
  h += 0.012 * (fbm(x * 26, z * 26, 3, 8) - 0.5) + 0.006 * (ridged(x * 40, z * 40, 3, 6) - 0.5);
  // plate-forme du sommet (l'abbaye), raccordée doucement
  const dA = Math.max(Math.abs(x - AX) - 0.26, Math.abs(z - AZ) - 0.12, 0);
  h = lerp(Math.min(h, PLAT), h, smooth(dA / 0.08)) ; if (dA === 0) h = Math.min(h, PLAT);
  return Math.max(0.002, h * smooth((1 - p) / 0.04));
}
function rockGeo(Rr, H, { nr = 44, ns = 220 } = {}) {
  const pos = [], uv = [], idx = [];
  pos.push(0, H(0, 0), 0); uv.push(0.5, 0.5);
  for (let i = 1; i <= nr; i++) for (let j = 0; j < ns; j++) {
    const p = Math.pow(i / nr, 0.8) * Rr, a = j / ns * Math.PI * 2, x = p * Math.cos(a), z = p * Math.sin(a);
    pos.push(x, H(x, z), z); uv.push(x * 1.6 + 0.5, z * 1.6 + 0.5);
  }
  for (let j = 0; j < ns; j++) idx.push(0, 1 + (j + 1) % ns, 1 + j);
  for (let i = 1; i < nr; i++) for (let j = 0; j < ns; j++) {
    const a = 1 + (i - 1) * ns + j, b = 1 + (i - 1) * ns + (j + 1) % ns, c = 1 + i * ns + j, d = 1 + i * ns + (j + 1) % ns;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // teintes : herbe rase et lande sur les replats, granite nu dans les pentes, fissures sombres
  const n = g.attributes.normal, P = g.attributes.position, col = [];
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), up = n.getY(i), grass = smooth((up - 0.5) / 0.25) * smooth((fbm(x * 9, z * 9, 3, 17) - 0.3) / 0.25), crack = Math.pow(1 - up, 2) * 0.5 * fbm(x * 30, z * 30, 2, 4);
    const c = [lerp(1, 0.62, grass) * (1 - crack), lerp(1, 0.7, grass) * (1 - crack), lerp(1, 0.46, grass) * (1 - crack)]; col.push(...c);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
const montLift = new THREE.Group(); montLift.position.set(MONT.x, 0, MONT.z); montLift.name = 'le Mont'; world.add(montLift);
mesh(bevelCylinder(MONT.r - 0.07, 0.06, { seg: 128 }), oldBrass(), montLift, { y: -0.06 });
const montPinions = rackPinions({ r: MONT.r, angles: TRACKS, parent: montLift, y: -0.26 });     // assez bas pour rester sous le plateau
mesh(rockGeo(RR, rockHeight), rockMat, montLift);
// la grève au pied du rocher, sur le plateau : un disque de sable où se posent remparts et rochers éboulés
const sandMat = graniteMat({ color: '#c4b391', dark: '#8f7f62', repeat: [6, 6], rough: 0.95, s: 11 });
mesh(bevelCylinder(MONT.r - 0.075, 0.004, { b: 0.0015, seg: 128 }), sandMat, montLift);
// une « carte » du rocher, pour y poser village, arbres et remparts avec les outils de la carte
const rockMap = { size: [2 * RR, 2 * RR], heightAt: rockHeight, inHole: () => false, landAt: (x, z) => Math.hypot(x, z) < RR * 1.25 ? 1 : 0, waterAt: () => 0, forestAt: (x, z) => smooth((-(x + z) / Math.SQRT2 - 0.05) / 0.25) };
const abbeyZone = (x, z, pad = 0) => Math.abs(x - AX) < 0.31 + pad && Math.abs(z - AZ) < 0.2 + pad;
// masses de granite sur les flancs (le rocher affleure en chaos de blocs), surtout au nord et à l'ouest
{
  // bruit doux (pas de bruit « ridged », qui crée des arêtes facettées) sur une sphère fine : des blocs arrondis par l'érosion
  const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + (fbm(v.x * 1.3 + 2, v.y * 1.3 + v.z * 1.1, 4, 7) - 0.5) * 0.75 + (vnoise(v.x * 5, v.y * 5 + v.z * 4, 9) - 0.5) * 0.12; v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  const list = [];
  for (let k = 0, n = 0; k < 4000 && n < 150; k++) {
    const a = R(0, Math.PI * 2), se = 0.5 + 0.5 * Math.cos(a - Math.PI / 4), p2 = R(0.3, 0.97) * RR, x = p2 * Math.cos(a), z = p2 * Math.sin(a);
    if (rnd() < se * 0.8 || abbeyZone(x, z, -0.02)) continue;
    const s = R(0.025, 0.07) * (1.2 - p2 / RR * 0.5); list.push([x, rockHeight(x, z) - s * 0.45, z, R(0, 6.3), s * R(0.9, 1.4), s * R(0.7, 1.3), s * R(0.9, 1.3)]); n++;
  }
  instances(g, graniteMat({ color: '#85827b', dark: '#2f2d29', repeat: [1, 1], rough: 0.85, s: 4 }), list, montLift);
}
// rochers éboulés au pied des flancs nord et ouest
{
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + (vnoise(v.x * 2.2 + 4, v.y * 2.2 + v.z * 1.7, 3) - 0.5) * 0.55); p.setXYZ(i, v.x, v.y * 0.6, v.z); }
  g.computeVertexNormals(); const list = [];
  for (let k = 0; k < 55; k++) { const a = R(Math.PI * 0.6, Math.PI * 1.9), p2 = R(0.93, 1.08) * RR, x = p2 * Math.cos(a), z = p2 * Math.sin(a), s = R(0.01, 0.026); list.push([x, rockHeight(x, z) - s * 0.35, z, R(0, 6), s * 1.3, s, s]); }
  instances(g, rockMat, list, montLift);
}
// ═══════════════════════════════ L'ABBAYE ═══════════════════════════════
const abbey = new THREE.Group(); abbey.position.set(AX, PLAT, AZ); montLift.add(abbey); abbey.name = 'abbaye';
const flyers = [];
const NW = 0.075, AISLE = 0.03, HN = 0.1, NAVE0 = -0.235, CROSS0 = 0.02, CW = 0.075, CHOIR1 = 0.2;
// massif des cryptes sous l'église, qui descend dans le rocher
mesh(stoneBox(0.5, 0.2, 0.2, 0.3), wallMat2, abbey, { x: -0.02, y: -0.2 });
{ const list = []; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) list.push([-0.25 + i * 0.058, -0.2, s * 0.103, 0, 1, 1, 1]); instances(stoneBox(0.016, 0.19, 0.01, 0.3), wallMat2, list, abbey); }
// la nef romane et ses bas-côtés
const naveL = CROSS0 - NAVE0;
mesh(stoneBox(naveL, HN, NW, 0.3), wallMat, abbey, { x: (NAVE0 + CROSS0) / 2 });
for (const s of [-1, 1]) mesh(stoneBox(naveL - 0.01, 0.062, AISLE, 0.3), wallMat, abbey, { x: (NAVE0 + CROSS0) / 2 + 0.005, z: s * (NW / 2 + AISLE / 2 - 0.002) });
// la croisée : un puits de quatre murs d'où sort la tour
for (const s of [-1, 1]) { mesh(stoneBox(CW, HN, 0.007, 0.3), wallMat, abbey, { x: CROSS0 + CW / 2, z: s * (CW / 2 - 0.0035) }); mesh(stoneBox(0.007, HN, CW - 0.014, 0.3), wallMat, abbey, { x: CROSS0 + CW / 2 + s * (CW / 2 - 0.0035) }); }
// le transept
for (const s of [-1, 1]) mesh(stoneBox(CW, HN, 0.07, 0.3), wallMat, abbey, { x: CROSS0 + CW / 2, z: s * (CW / 2 + 0.035) });
// le chœur flamboyant, plus haut, son abside, ses chapelles rayonnantes, arcs-boutants et pinacles
const HC = 0.118, CH0 = CROSS0 + CW, CHL = CHOIR1 - CH0, CHW = 0.08;
mesh(stoneBox(CHL, HC, CHW, 0.3), wallMat, abbey, { x: CH0 + CHL / 2 });
mesh(stoneCylinder(CHW / 2, HC, { unit: 0.3, seg: 48, open: false, thetaStart: 0, thetaLength: Math.PI }), wallMat, abbey, { x: CHOIR1 });
{
  const pins = [], piers = [], arms = [];
  const C = new THREE.Group(); C.position.x = CHOIR1; abbey.add(C);
  for (let k = 0; k < 5; k++) { const a = (k + 0.5) / 5 * Math.PI, x = (CHW / 2 + 0.008) * Math.sin(a), z = (CHW / 2 + 0.008) * Math.cos(a);
    mesh(stoneCylinder(0.016, 0.06, { unit: 0.3, seg: 24, open: false }), wallMat, C, { x, z });
    const cone = new THREE.ConeGeometry(0.0185, 0.024, 24); cone.translate(0, 0.012, 0); mesh(cone, slate, C, { x, y: 0.0595, z }); }   // toit des chapelles rayonnantes
  // culées et pinacles le long du chœur et autour de l'abside, arcs-boutants vers le haut des murs
  const pts = [];
  // [x, z, direction vers le mur]
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) pts.push([CH0 + 0.02 + i * 0.045, s * (CHW / 2 + 0.035), 0, -s]);
  for (let k = 0; k < 4; k++) { const a = (k + 1) / 5 * Math.PI; pts.push([CHOIR1 + (CHW / 2 + 0.04) * Math.sin(a), (CHW / 2 + 0.04) * Math.cos(a), -Math.sin(a), -Math.cos(a)]); }
  // au nord, la Merveille est accolée au chœur (x ≤ 0,2, z ≤ −0,0735) : pas de culée dans son emprise
  const inMerveille = (x, z) => x < 0.2 + 0.012 && z < -(NW / 2 + AISLE + 0.006) + 0.012;
  for (const [x, z, dx, dz] of pts.filter(([x, z]) => !inMerveille(x, z))) {
    const a = Math.atan2(-dz, dx);
    // dist : de l'axe de la culée à la face du mur (chœur droit 3,5 cm, abside 4 cm)
    piers.push([x, 0, z, a, 1, 1, 1]); pins.push([x, 0.085, z, 0, 1, 1, 1]); arms.push([x, z, a, dx === 0 ? 0.035 : 0.04]);
  }
  const pierIM = instances(stoneBox(0.014, 0.085, 0.014, 0.3), wallMat, piers, abbey);
  instances(pinnacleGeo(0.0085, 0.04), wallMat2, pins, abbey);
  // arc-boutant : un bras articulé sur une chape d'acier bleui fixée à la face de la culée, côté mur (debout, il frôle
  // le pinacle sans le toucher) ; un petit vérin, posé contre le mur du chœur, le rabat jusqu'à ce que sa tête y bute
  // (autour de l'abside, il prend appui plus haut, au-dessus des toits coniques des chapelles rayonnantes)
  const PX = 0.0125, PY = 0.075, FIN = 0.92, cheekGeo = bevelBox(0.011, 0.012, 0.0018, { r: 0.0005 }), pinGeo = new THREE.CylinderGeometry(0.0012, 0.0012, 0.0108, 12).rotateX(Math.PI / 2);
  for (const [x, z, a, dist] of arms) {
    const Lr = (dist - 0.0156) / Math.cos(FIN), armGeo = bevelBox(Lr, 0.006, 0.006, { r: 0.002 }); armGeo.translate(Lr / 2, 0, 0);
    const base = new THREE.Group(); base.position.set(x, 0, z); base.rotation.y = a; abbey.add(base);
    for (const sz of [-1, 1]) mesh(cheekGeo, bluedSteel(), base, { x: 0.007 + 0.0055, y: PY, z: sz * 0.0041 });
    mesh(pinGeo, steel(), base, { x: PX, y: PY });
    const piv = new THREE.Group(); piv.position.set(PX, PY, 0); base.add(piv); piv.userData.final = FIN;
    const arm = mesh(armGeo, wallMat2, piv); arm.userData.contact = [base];
    const an = new THREE.Object3D(); an.position.set(0.6 * Lr, -0.005, 0); piv.add(an);
    flyers.push({ piv, j: jackBetween(base, new THREE.Vector3(dist - 0.0016, dist > 0.035 ? 0.07 : 0.06, 0), an, k => { piv.rotation.z = lerp(Math.PI / 2 - 0.04, FIN, k); }, { r: 0.0015 }) });
  }
}
// toitures d'ardoise et de plomb (deux tronçons de nef, deux bras de transept : la croisée reste libre pour la tour)
// toits articulés à l'égout : debout tant que l'abbaye monte, rabattus au premier cran de la croix de Malte
const roofsM = [], fold = (o, x, y, z, ry = 0) => { const r = foldingRoof({ ...o, mat: o.mat || slate }); r.position.set(x, y, z); r.rotation.y = ry; abbey.add(r); roofsM.push(r); return r; };
fold({ L: naveL - 0.004, w: NW, h: 0.05 }, (NAVE0 + CROSS0) / 2 - 0.002, HN, 0);
for (const s of [-1, 1]) { const lr = mesh(bevelBox(naveL - 0.012, 0.004, AISLE + 0.008, { r: 0.0015 }), lead, abbey, { x: (NAVE0 + CROSS0) / 2 + 0.005, y: 0.068, z: s * (NW / 2 + AISLE / 2) }); lr.rotation.x = s * 0.45; }
// bras du transept : le pan s'arrête 1,5 mm avant la face du chœur (en tournant, il ne l'entame pas), déborde du pignon
for (const s of [-1, 1]) fold({ L: 0.06, w: CW, h: 0.05 }, CROSS0 + CW / 2, HN, s * 0.0775, Math.PI / 2);
fold({ L: CHL - 0.002, w: CHW, h: 0.055 }, CH0 + CHL / 2, HC, 0);
{ const c = new THREE.ConeGeometry(CHW / 2 + 0.006, 0.055, 32, 1, false, 0, Math.PI); c.translate(0, 0.0275, 0); mesh(c, slate, abbey, { x: CHOIR1, y: HC }); }
// pignons (façade occidentale et bras du transept), 1 cm plus étroits que le toit : debout, les pans ne les entament pas
mesh(gableWallGeo(NW - 0.01, 0.05, 0.008), wallMat, abbey, { x: NAVE0 + 0.002, y: HN });
for (const s of [-1, 1]) { const gw = mesh(gableWallGeo(CW - 0.01, 0.05, 0.008), wallMat, abbey, { x: CROSS0 + CW / 2, y: HN, z: s * (CW / 2 + 0.066) }); gw.rotation.y = Math.PI / 2; }
// façade ouest : portail sombre, terrasse du Saut-Gautier et son parapet
mesh(bevelBox(0.004, 0.045, 0.024, { r: 0.0015 }), dark, abbey, { x: NAVE0 - 0.001, y: 0.024 });
mesh(stoneBox(0.07, 0.03, 0.16, 0.3), wallMat2, abbey, { x: NAVE0 - 0.035, y: -0.03 });
for (const s of [-1, 1]) mesh(stoneBox(0.07, 0.012, 0.006, 0.3), wallMat2, abbey, { x: NAVE0 - 0.035, z: s * 0.077 });
mesh(stoneBox(0.006, 0.012, 0.16, 0.3), wallMat2, abbey, { x: NAVE0 - 0.067 });
// baies : rangées de fenêtres sombres sur la nef et le chœur
{
  const list = []; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) list.push([NAVE0 + 0.025 + i * 0.037, 0.072, s * (NW / 2 + 0.0005), 0, 1, 1, 1]);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) list.push([CH0 + 0.02 + i * 0.04, 0.07, s * (CHW / 2 + 0.0005), 0, 1, 1.4, 1]);
  instances(bevelBox(0.012, 0.024, 0.002, { r: 0.0008 }), dark, list, abbey);
}
// la Merveille : deux corps à contreforts sur le flanc nord, qui descendent jusqu'au rocher ; le cloître au sommet
const MERV = { x0: -0.08, x1: 0.2, z0: -(NW / 2 + AISLE + 0.006), d: 0.09 };
{
  const L = MERV.x1 - MERV.x0, zc = MERV.z0 - MERV.d / 2;
  let lo = 9; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 2; j++) lo = Math.min(lo, rockHeight(AX + lerp(MERV.x0, MERV.x1, i / 8), AZ + MERV.z0 - j / 2 * MERV.d));
  const yb = lo - PLAT - 0.01, H = 0.07 - yb;
  mesh(stoneBox(L, H, MERV.d, 0.3), wallMat2, abbey, { x: (MERV.x0 + MERV.x1) / 2, y: yb, z: zc });
  const bt = [], win = [];
  for (let i = 0; i <= 10; i++) { const x = MERV.x0 + 0.006 + i * (L - 0.012) / 10; bt.push([x, yb, MERV.z0 - MERV.d - 0.006, 0, 1, H / 0.1, 1]); }
  for (let i = 0; i < 10; i++) for (let k = 0; k < 3; k++) { const x = MERV.x0 + 0.006 + (i + 0.5) * (L - 0.012) / 10, y = yb + H * (0.28 + k * 0.24); if (y > yb + 0.02) win.push([x, y, MERV.z0 - MERV.d - 0.0005, 0, 1, 1, 1]); }
  instances(stoneBox(0.012, 0.1, 0.012, 0.3), wallMat2, bt, abbey);
  instances(bevelBox(0.01, 0.03, 0.002, { r: 0.0008 }), dark, win, abbey);
  // réfectoire (moitié est) : un toit à deux pans ; cloître (moitié ouest) : préau de feutre, colonnettes, galeries
  const xm = CROSS0 + CW + 0.002;   // le réfectoire commence au ras du bras nord du transept (le cloître, plus bas, s'y adosse)
  fold({ L: MERV.x1 - xm - 0.004, w: MERV.d, h: 0.045, over: 0.004 }, (xm + MERV.x1) / 2, 0.07, zc);
  mesh(gableWallGeo(MERV.d - 0.01, 0.045, 0.006), wallMat2, abbey, { x: MERV.x1 - 0.004, y: 0.07, z: zc });
  const cl = { x0: MERV.x0 + 0.008, x1: xm - 0.004, z0: MERV.z0 - 0.008, z1: MERV.z0 - MERV.d + 0.008 };
  mesh(bevelBox(cl.x1 - cl.x0 - 0.03, 0.003, (cl.z0 - cl.z1) - 0.03, { r: 0.001 }), feltMat('#56693a', 0.4), abbey, { x: (cl.x0 + cl.x1) / 2, y: 0.0715, z: (cl.z0 + cl.z1) / 2 });
  const cols = [], cw = cl.x1 - cl.x0, cd = cl.z0 - cl.z1;
  for (let i = 0; i <= 12; i++) for (const z of [cl.z0 - 0.014, cl.z1 + 0.014]) cols.push([cl.x0 + 0.014 + i * (cw - 0.028) / 12, 0.07, z, 0, 1, 1, 1]);
  for (let i = 1; i < 8; i++) for (const x of [cl.x0 + 0.014, cl.x1 - 0.014]) cols.push([x, 0.07, cl.z0 - 0.014 - i * (cd - 0.028) / 8, 0, 1, 1, 1]);
  instances(columnGeo(0.0016, 0.016, 10), wallMat, cols, abbey);
  for (const [x, z, w, d, ry] of [[(cl.x0 + cl.x1) / 2, cl.z0 - 0.006, cw, 0.016, 0], [(cl.x0 + cl.x1) / 2, cl.z1 + 0.006, cw, 0.016, Math.PI], [cl.x0 + 0.006, (cl.z0 + cl.z1) / 2, cd, 0.016, Math.PI / 2], [cl.x1 - 0.006, (cl.z0 + cl.z1) / 2, cd, 0.016, -Math.PI / 2]]) {
    const r = mesh(bevelBox(w, 0.003, d, { r: 0.001 }), slateS, abbey, { x, y: 0.0885, z, ry }); r.rotation.order = 'YXZ'; r.rotation.x = 0.3;
  }
  // les murs du cloître portent ses toits en appentis
  for (const [x, z, w, d] of [[(cl.x0 + cl.x1) / 2, cl.z0, cw, 0.006], [(cl.x0 + cl.x1) / 2, cl.z1, cw, 0.006], [cl.x0, (cl.z0 + cl.z1) / 2, 0.006, cd], [cl.x1, (cl.z0 + cl.z1) / 2, 0.006, cd]])
    mesh(stoneBox(w, 0.022, d, 0.3), wallMat2, abbey, { x, y: 0.07, z });
}
// les logis abbatiaux au sud, et le Châtelet à l'est (deux tourelles)
{
  const x0 = -0.2, x1 = CROSS0 - 0.004, z0 = NW / 2 + AISLE + 0.004, d = 0.075, L = x1 - x0;   // le long de la nef, jusqu'au bras sud du transept
  let lo = 9; for (let i = 0; i <= 8; i++) lo = Math.min(lo, rockHeight(AX + lerp(x0, x1, i / 8), AZ + z0 + d));
  const yb = lo - PLAT - 0.01, H = 0.075 - yb;
  mesh(stoneBox(L, H, d, 0.3), wallMat2, abbey, { x: (x0 + x1) / 2, y: yb, z: z0 + d / 2 });
  fold({ L: L - 0.004, w: d, h: 0.04, over: 0.004 }, (x0 + x1) / 2, 0.075, z0 + d / 2);
  for (const x of [x0 + 0.002, x1 - 0.002]) mesh(gableWallGeo(d - 0.01, 0.04, 0.006), wallMat2, abbey, { x, y: 0.075, z: z0 + d / 2 });
  const win = []; for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) { const y = yb + H * (0.35 + k * 0.2); win.push([x0 + 0.015 + i * (L - 0.03) / 8, y, z0 + d + 0.0005, 0, 1, 1, 1]); }
  instances(bevelBox(0.009, 0.016, 0.002, { r: 0.0008 }), dark, win, abbey);
  for (const dz of [0.012, 0.045]) {
    const x = CHOIR1 + 0.05, z = z0 + dz, yl = rockHeight(AX + x, AZ + z) - PLAT - 0.01;
    mesh(stoneCylinder(0.011, 0.09 - yl, { unit: 0.3, seg: 32, open: false }), wallMat2, abbey, { x, y: yl, z });
    mesh(lathe([[0, 0.03], [0.002, 0.028], [0.0135, 0], [0, 0]], 32), slateS, abbey, { x, y: 0.09, z });
  }
}
// chaque pan est rabattu par ses vérins, posés sur l'arase des murs (le plancher du comble) ; deux vérins par pan
// sur les longs toits, un sur les courts ; ceux des deux pans d'un même toit sont décalés pour ne pas se croiser
const roofJacks = [];
for (const r of roofsM) { const { L, w, wp, hinges } = r.userData, us = L > 0.1 ? [-0.18, 0.18] : [0];
  for (const [hg, s] of hinges) for (const u of us) { const x = u * L + s * 0.006, an = new THREE.Object3D(); an.position.set(x, -0.0013, -s * 0.45 * wp); hg.add(an);
    roofJacks.push(jackBetween(r, new THREE.Vector3(x, 0.0028, -s * 0.15 * w), an, r.userData.set, { r: 0.0022 })); } }
// l'enceinte abbatiale : de hauts murs à contreforts qui descendent du plateau jusqu'au rocher, sur tout le pourtour
// (ouest, pointe est, retours) ; c'est elle qui donne au Mont sa silhouette pyramidale
{
  const P = [[-0.31, 0.12], [-0.31, -0.07], [-0.27, -0.16], [-0.1, -0.165], [0.22, -0.17], [0.31, -0.08], [0.31, 0.06], [0.24, 0.17], [-0.15, 0.165], [-0.27, 0.16]];
  const walls = [], butt = [], win = [];
  for (let i = 0; i < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], L = Math.hypot(bx - ax, bz - az), a = Math.atan2(-(bz - az), bx - ax), n = Math.max(1, Math.round(L / 0.05));
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n, x = lerp(ax, bx, u), z = lerp(az, bz, u), nx = -(bz - az) / L, nz = (bx - ax) / L;
      let lo = 9; for (const v of [-0.5, 0, 0.5]) for (const o of [0, 0.02]) lo = Math.min(lo, rockHeight(AX + x + (v * L / n) * (bx - ax) / L + o * nz, AZ + z + (v * L / n) * (bz - az) / L - o * nx));
      const yb = lo - PLAT - 0.012, top = 0.012 + 0.03 * (hash(i, j) > 0.6 ? 1 : 0);
      if (top - yb < 0.03) continue;
      walls.push([x, yb, z, a, L / n * 1.02, top - yb, 1]);
      if (j % 2 === 0) butt.push([x - nz * 0.008, yb, z + nx * 0.008, a, 1, (top - yb) * 0.82 / 0.1, 1]);
      for (let k = 1; k < 4; k++) { const y = yb + (top - yb) * k / 4; if (y > yb + 0.03) win.push([x - nz * 0.0035, y, z + nx * 0.0035, a, 1, 1, 1]); }
    }
  }
  const wg = bevelBox(1, 1, 0.014, { r: 0.002 }); wg.translate(0, 0.5, 0);
  instances(wg, wallMat2, walls, abbey);
  instances(stoneBox(0.01, 0.1, 0.012, 0.3), wallMat2, butt, abbey);
  instances(bevelBox(0.008, 0.016, 0.003, { r: 0.0008 }), dark, win, abbey);
}

// la tour de croisée, la flèche télescopique et saint Michel
const towerG = new THREE.Group(); abbey.add(towerG); towerG.userData.range = true;   // la tour et sa flèche se rangent dans la croisée, en télescope
 towerG.position.set(CROSS0 + CW / 2, 0, 0); towerG.name = 'tour de croisée';
const TW = 0.064, TH = 0.12, T_UP = 0.09, T_DOWN = T_UP - TH - 0.11;
mesh(stoneBox(TW, TH, TW, 0.3), wallMat, towerG);
// la tour monte sur une vis pendue sous elle, qu'un écrou tournant, logé dans les cryptes, fait avancer ; chaque tronçon
// de la flèche a la sienne, menée par un écrou porté par le tronçon d'en dessous
const hexNut = (rr, th, mat = bluedSteel()) => { const g = new THREE.Group(); g.userData.mecanisme = true; mesh(bevelCylinder(rr, th, { b: Math.min(0.002, th * 0.2), seg: 6 }), mat, g, { y: -th / 2 }); return g; };
const towerNut = hexNut(0.02, 0.012); towerNut.position.set(CROSS0 + CW / 2, -0.17, 0); abbey.add(towerNut);
{ const sc = leadScrew({ r: 0.01, h: T_UP - T_DOWN + 0.02, pitch: 0.012 }); sc.position.y = -(T_UP - T_DOWN + 0.02); towerG.add(sc); sc.userData.mecanisme = false; sc.userData.range = true; sc.userData.contact = [towerNut]; }
towerG.userData.moteur = [towerNut]; towerNut.userData.range = true; towerNut.userData.contact = [towerG];
{
  const list = []; for (let f = 0; f < 4; f++) for (const u of [-0.014, 0.014]) { const a = f * Math.PI / 2; list.push([Math.cos(a) * (TW / 2 + 0.0005) - Math.sin(a) * u, TH - 0.045, -Math.sin(a) * (TW / 2 + 0.0005) - Math.cos(a) * u, a + Math.PI / 2, 1, 1, 1]); }
  instances(bevelBox(0.016, 0.034, 0.002, { r: 0.0008 }), dark, list, towerG);
  const pins = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) pins.push([sx * (TW / 2 - 0.006), TH, sz * (TW / 2 - 0.006), 0, 1, 1, 1]);
  instances(pinnacleGeo(0.006, 0.04), wallMat2, pins, towerG);
  mesh(stoneBox(TW + 0.006, 0.006, TW + 0.006, 0.3), wallMat2, towerG, { y: TH - 0.006 });
}
const oct = (r0, r1, h) => { const g = new THREE.CylinderGeometry(r1, r0, h, 8, 1, true).toNonIndexed(); g.rotateY(Math.PI / 8); g.translate(0, h / 2, 0); g.computeVertexNormals(); return g; };
const SP = [[0.03, 0.0205, 0.1], [0.0205, 0.0115, 0.1], [0.0115, 0.0012, 0.095]];
const spire = SP.map(([r0, r1, h], i) => {
  const s = new THREE.Group(); towerG.add(s); s.position.y = TH; s.name = `flèche ${i + 1}`;
  mesh(oct(r0, r1, h), slate, s);
  // crochets de plomb le long des huit arêtes
  const list = []; for (let e = 0; e < 8; e++) { const a = e / 8 * Math.PI * 2 + Math.PI / 8; for (let k = 1; k <= 4; k++) { const u = k / 5, r = lerp(r0, r1, u) + 0.0012; list.push([r * Math.sin(a), u * h, r * Math.cos(a), 0, 1, 1, 1]); } }
  instances(new THREE.SphereGeometry(0.0019, 8, 6), lead, list, s);
  return { s, h };
});
mesh(lathe([[0, 0.006], [0.034, 0.006], [0.036, 0.003], [0.036, 0], [0, 0]], 8), lead, spire[0].s, { y: -0.001 });
// les deux tronçons hauts sont hissés par deux treuils logés dans la tour, de part et d'autre de l'axe où ils se rangent
const winches = [-1, 1].map(sx => { const w = new THREE.Group(); w.position.set(sx * 0.02, TH - 0.02, 0); w.userData.mecanisme = true; w.userData.range = true; towerG.add(w);
  mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.016, 16).rotateX(Math.PI / 2), steel(), w); return w; });
spire[1].s.userData.moteur = [winches[0]]; spire[2].s.userData.moteur = [winches[1]];
// saint Michel : robe, buste, tête, épée levée, ailes repliées puis ouvertes, sur un socle doré
const michel = new THREE.Group(); spire[2].s.add(michel); michel.position.y = SP[2][2]; michel.name = 'saint Michel'; michel.userData.organe = true;
const goldM = gilt({ kind: 'linear', anisotropy: 0.2 });
mesh(lathe([[0, 0.004], [0.0035, 0.004], [0.004, 0.0], [0, 0]], 24), goldM, michel);
mesh(lathe([[0, 0.03], [0.0028, 0.029], [0.0032, 0.022], [0.0042, 0.012], [0.0058, 0.004], [0, 0.004]], 24), goldM, michel);
mesh(new THREE.SphereGeometry(0.0031, 16, 12), goldM, michel, { y: 0.0335 });
{ const arm = mesh(bevelCylinder(0.0011, 0.016, { b: 0.0004, seg: 10 }), goldM, michel, { x: 0.003, y: 0.026 }); arm.rotation.z = -0.25; const sw = mesh(bevelBox(0.0012, 0.024, 0.0025, { r: 0.0004 }), goldM, arm, { y: 0.026 }); }
const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.bezierCurveTo(0.004, 0.012, 0.012, 0.02, 0.02, 0.026); wingShape.lineTo(0.017, 0.019); wingShape.lineTo(0.019, 0.016); wingShape.lineTo(0.015, 0.011); wingShape.lineTo(0.016, 0.007); wingShape.bezierCurveTo(0.01, 0.004, 0.004, -0.002, 0, 0);
const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.0003, bevelSize: 0.0003, bevelSegments: 2, curveSegments: 12 });
// repliées, les ailes se redressent dans leur plan (verticales, collées au dos) : elles tiennent dans la flèche
const wings = [-1, 1].map(s => { const p = new THREE.Group(), q = new THREE.Group(); p.position.set(-0.002, 0.024, 0); p.userData.organe = true; michel.add(p); p.add(q); const w = mesh(wingGeo, goldM, q); w.scale.x = s; return { p, q, s }; });
const wingHub = hexNut(0.0022, 0.001, goldM); const hubAxis = new THREE.Group(); hubAxis.position.set(-0.0036, 0.024, 0); hubAxis.rotation.z = Math.PI / 2; michel.add(hubAxis); hubAxis.add(wingHub);
wings.forEach(({ p, q }) => { p.userData.moteur = q.userData.moteur = [wingHub]; });
const setWings = k => { wingHub.rotation.y = 2.4 * k; wings.forEach(({ p, q, s }) => { p.rotation.y = s * lerp(1.45, 0.25, k) + Math.PI / 2; p.rotation.x = lerp(0, -0.25, k); q.rotation.z = s * lerp(0.66, 0, Math.min(1, k)); }); };

// les remparts au pied du rocher, au sud et à l'est, de la tour Gabriel à la tour du Nord
const RAMP = []; for (let a = 150; a >= -62; a -= 18) { const r = (a > 100 ? 1.03 : a < -20 ? 1.02 : 1.07) * RR; RAMP.push([r * Math.cos(a * deg), r * Math.sin(a * deg)]); }
const ramparts = cityWall(rockMap, RAMP, { h: 0.06, t: 0.018, towerEvery: 0.16, color: '#a39783', closed: false, towerR: 1.15 }); montLift.add(ramparts);
const onRamp = (x, z, pad) => RAMP.some((p, i) => i < RAMP.length - 1 && polyDist([p, RAMP[i + 1]], x, z) < pad);
// le village sur le flanc sud-est (maisons de granite, toits d'ardoise), l'église paroissiale Saint-Pierre
// la Grande Rue monte en spirale de la porte du Roy (sud) jusqu'au pied de l'abbaye (est) ; les maisons la bordent,
// alignées sur elle, et une seconde rangée longe le rempart
const RUE = []; for (let i = 0; i <= 40; i++) { const u = i / 40, a = (100 - 125 * u) * deg, r = 0.64 - 0.3 * u; RUE.push([r * Math.cos(a), r * Math.sin(a)]); }
const street = [];
for (let i = 1; i < RUE.length - 1; i += 3) { const [x, z] = RUE[i], [x2, z2] = RUE[i + 1]; street.push({ x, z, r: 0.07, n: 7, ry: Math.atan2(-(z2 - z), x2 - x), church: false }); }
for (let a = 128; a > -15; a -= 13) { const r = 0.66, x = r * Math.cos(a * deg), z = r * Math.sin(a * deg); street.push({ x, z, r: 0.045, n: 4, ry: (90 - a) * deg, church: false }); }
street.push({ x: 0.36, z: 0.3, r: 0.1, n: 30, ry: -0.7 });                         // l'église Saint-Pierre et son îlot
const village = scatterTowns(rockMap, street, {
  avoid: (x, z) => abbeyZone(x, z, 0.03) || onRamp(x, z, 0.035) || Math.hypot(x, z) > 0.69 || polyDist(RUE, x, z) < 0.012,
  plaster: ['#b0a690', '#a89c86', '#bdb19a', '#9f9581', '#c2b8a3', '#ab9f8b'], tiles: ['#5a6068', '#4b5158', '#646a70', '#525860'],
  roof: slateRoofMat({ repeat: [1.2, 1] }), scale: 0.72, maxSlope: 0.32, seedN: 31, tall: 0.01,
});
montLift.add(village);
// assemblage par vagues, de la tour Gabriel à la tour du Nord : chaque pan de courtine, couché sur la grève, se relève
// sur sa charnière de pied ; ses merlons suivent ; les tours sortent une fois leurs voisines debout. Puis les maisons
// montent de la roche, de la porte du Roy jusqu'au pied de l'abbaye, le long de la Grande Rue.
const waves = [];
{
  const [W, TW, MM] = ['courtines', 'tours', 'merlons'].map(n => ramparts.children.find(o => o.name === n));
  const angKey = p => clamp((150 - Math.atan2(p.z, p.x) * 180 / Math.PI) / 212, 0, 1);
  const m = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), segs = [];
  for (let i = 0; i < W.count; i++) {
    W.getMatrixAt(i, m); m.decompose(P, Q, S); const a = E.setFromQuaternion(Q, 'YXZ').y, zx = Math.sin(a), zz = Math.cos(a), sg = Math.sign(zx * P.x + zz * P.z) || 1;
    segs.push({ p: P.clone(), h: new THREE.Vector3(P.x + sg * zx * S.z / 2, P.y, P.z + sg * zz * S.z / 2), d: new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), angle: sg * Math.PI / 2, key: angKey(P) });
  }
  const nearest = []; for (let i = 0; i < MM.count; i++) { MM.getMatrixAt(i, m); P.setFromMatrixPosition(m); let b = 0, bd = 9; segs.forEach((g, j) => { const d = Math.hypot(P.x - g.p.x, P.z - g.p.z); if (d < bd) { bd = d; b = j; } }); nearest.push(b); }
  waves.push({ set: instanceWave(W, (p, i) => segs[i].key, instanceWave.fold(i => segs[i])), at: 'remparts' });
  waves.push({ set: instanceWave(MM, (p, i) => segs[nearest[i]].key, instanceWave.fold(i => segs[nearest[i]])), at: 'remparts' });
  waves.push({ set: instanceWave(TW, p => Math.min(1, angKey(p) + 0.06), instanceWave.grow()), at: 'remparts' });
  village.traverse(o => { if (o.isInstancedMesh) waves.push({ set: instanceWave(o, p => clamp((100 - Math.atan2(p.z, p.x) * 180 / Math.PI) / 125 + (Math.hypot(p.x, p.z) > 0.6 ? 0.1 : 0), 0, 1), instanceWave.rise(0.045), { spread: 0.18 }), at: 'village' }); });
}
// le bois de l'abbaye, sur le flanc nord-ouest
const woods = scatterTrees(rockMap, { tries: 9000, avoid: (x, z) => abbeyZone(x, z, 0.02) || Math.hypot(x, z) > 0.92 * RR || Math.hypot(x, z) < 0.22, density: (x, z, h, f) => f * 0.95, seedN: 12, scale: 0.5 });
montLift.add(woods);

// ═══════════════════════════════ TOMBELAINE ═══════════════════════════════
const RT = 0.32;
function tombHeight(x, z) { const p = Math.hypot(x, z) / RT; if (p >= 1) return -0.004; let h = 0.13 * Math.pow(1 - p * p, 1.2) * (0.75 + 0.5 * ridged(x * 9 + 7, z * 9, 4, 9)); h += 0.006 * (fbm(x * 30, z * 30, 3, 4) - 0.5); return Math.max(-0.004, h * smooth((1 - p) / 0.05)); }
const tombLift = new THREE.Group(); tombLift.position.set(TOMB.x, 0, TOMB.z); tombLift.name = 'Tombelaine'; world.add(tombLift);
mesh(bevelCylinder(TOMB.r - 0.07, 0.05, { seg: 96 }), oldBrass(), tombLift, { y: -0.05 });
const tombPinions = rackPinions({ r: TOMB.r, angles: TRACKS, parent: tombLift, y: -0.12 });
mesh(rockGeo(RT, tombHeight, { nr: 26, ns: 140 }), rockMat, tombLift);
{ const tMap = { size: [2 * RT, 2 * RT], heightAt: tombHeight, inHole: () => false, landAt: (x, z) => Math.hypot(x, z) < RT * 0.85 ? 1 : 0, waterAt: () => 0, forestAt: () => 0.5 };
  const tr = scatterTrees(tMap, { tries: 600, density: () => 0.3, seedN: 5, scale: 0.6 }); tombLift.add(tr);
  // ruines du prieuré : pans de murs au sommet
  for (const [x, z, w, ry] of [[0.02, -0.03, 0.06, 0.3], [-0.03, 0.02, 0.045, 1.8], [0.05, 0.03, 0.03, 1.1]]) { const y = tombHeight(x, z) - 0.008; mesh(stoneBox(w, 0.03, 0.008, 0.3), wallMat2, tombLift, { x, y, z, ry }); }
}

// ═══════════════════════════════ LA MARÉE ═══════════════════════════════
// une nappe d'eau percée autour des deux puits monte et descend ; la grève est en pente douce, si bien que la mer avance
const TIDE_LO = -0.026, TIDE_HI = -0.0045;
const waterNormal = pixelTex(512, 512, (u, v) => {
  // vaguelettes périodiques (fréquences entières : la texture se répète sans couture)
  const W = [[3, 5, 0.3, 0.2], [7, -2, 0.2, 1.1], [-5, 9, 0.12, 2.3], [13, 4, 0.08, 0.7], [-11, -14, 0.05, 1.9], [21, -9, 0.03, 3.1]];
  let dx = 0, dy = 0; for (const [a, b, k, ph] of W) { const c = Math.cos(2 * Math.PI * (a * u + b * v) + ph) * k * 2 * Math.PI; dx += c * a * 0.012; dy += c * b * 0.012; }
  const n = new THREE.Vector3(-dx, -dy, 1).normalize(); return [n.x * 0.5 + 0.5, n.y * 0.5 + 0.5, n.z * 0.5 + 0.5];
});
waterNormal.repeat.set(1.4, 1.4);
// la nappe est une grille dont la couleur suit la profondeur à chaque image : l'eau peu profonde prend la teinte du
// sable (la rive se fond, sans escalier de triangles), l'eau profonde fonce, un liseré d'écume marque la ligne d'eau
const WGX = 480, WGZ = 300, waterSand = [];
const water = (() => {
  const g = new THREE.PlaneGeometry(MW, MH, WGX, WGZ); g.rotateX(-Math.PI / 2);
  const P = g.attributes.position; for (let i = 0; i < P.count; i++) waterSand.push(map.heightAt(P.getX(i), P.getZ(i)));
  // ni dans les puits ni sous leur couronne plate (triangles retirés jusqu'à r + 0,1, le bord reste caché sous la carte)
  const idx = g.index.array, keep = [], near = i => [MONT, TOMB].some(o => Math.hypot(P.getX(i) - o.x, P.getZ(i) - o.z) < o.r + 0.1);
  for (let t = 0; t < idx.length; t += 3) if (!near(idx[t]) && !near(idx[t + 1]) && !near(idx[t + 2])) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  g.setIndex(keep); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.count * 3), 3));
  // opaque : la nappe entre dans les réflexions d'écran (SSR) et reflète le Mont ; l'eau de la baie est trouble
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.05, normalMap: waterNormal, normalScale: new THREE.Vector2(0.4, 0.4), specularIntensity: 1, ior: 1.333, envMapIntensity: 1.0, sheen: 0.15, sheenColor: new THREE.Color('#9fb3b0') });
  const w = new THREE.Mesh(g, m); w.receiveShadow = true; w.name = 'la mer'; w.userData.ancre = true; w.userData.libre = true; w.userData.decor = true; world.add(w); return w;
})();

// ═══════════════════════════════ LA BAIE ═══════════════════════════════
// bisquines échouées sur la grève : elles se redressent et flottent quand la mer monte
const hullMat = woodMat({ color: '#3e3a34', dark: '#1d1a16', repeat: [2, 1] }), sailMat = new THREE.MeshPhysicalMaterial({ color: '#a8643a', roughness: 0.9, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color('#e8b07a') });
const hull = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58); hull.scale(0.05, 0.03, 0.014); hull.translate(0, 0.018, 0);          // fond à y = 0, plat-bord à 0,026
const boats = [];
for (const [x, z, ry, ph] of [[-3.9, 0.95, 0.4, 0], [-5.5, 0.12, -0.3, 0.3], [2.6, 0.55, 2.6, 0.6], [-0.95, -1.75, 1.2, 0.15], [1.7, -1.0, -0.6, 0.8], [-6.9, -0.6, 0.9, 0.45]]) {
  if (map.landAt(x, z) > 0.2 || map.inHole(x, z, 0.3)) continue;
  const b = new THREE.Group(); b.position.set(x, 0, z); world.add(b); b.name = 'bisquine'; b.userData.ancre = true; b.userData.moteur = 'marée';
  mesh(hull, hullMat, b); mesh(bevelBox(0.07, 0.003, 0.02, { r: 0.001 }), woodMat({ color: '#8a6a48', dark: '#4a3420', repeat: [3, 1] }), b, { y: 0.018 });
  for (const [mx, mh, sw] of [[0.016, 0.075, 0.034], [-0.014, 0.06, 0.026]]) {
    mesh(bevelCylinder(0.0012, mh, { b: 0.0004, seg: 8 }), hullMat, b, { x: mx, y: 0.019 });
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(sw, mh * 0.62), sailMat); sail.position.set(mx - sw / 2 + 0.002, 0.019 + mh * 0.55, 0); sail.rotation.y = 0.25; sail.castShadow = true; b.add(sail);
  }
  boats.push({ b, x, z, ry, ph, sand: map.heightAt(x, z) });
}
// bouchots : rangées de pieux à moules devant Le Vivier et Cherrueix
{
  const list = [];
  for (let r = 0; r < 7; r++) for (let i = 0; i < 70; i++) {
    const x = -7.9 + i * 0.05 + (r % 2) * 0.025, z = 0.42 + r * 0.085 + Math.sin(x * 1.3) * 0.05;
    if (map.landAt(x, z) > 0.1) continue; const h = map.heightAt(x, z); list.push([x, h - 0.005, z, 0, 1, 1, 1]);
  }
  const pole = bevelCylinder(0.0022, 0.03, { b: 0.0006, seg: 10 });
  const g = new THREE.Group(); g.name = 'bouchots'; g.userData.scatter = true; world.add(g);
  instances(pole, woodMat({ color: '#4a3b2c', dark: '#211810' }), list, g);
}
// parcs à huîtres de Cancale : tables basses en rangées sur la grève
{
  const legs = [], tops = [];
  for (let r = 0; r < 5; r++) for (let i = 0; i < 14; i++) {
    const x = -9.75 + r * 0.11, z = -2.9 + i * 0.09; if (map.landAt(x, z) > 0.1) continue; const h = map.heightAt(x, z);
    tops.push([x, h + 0.008, z, 0, 1, 1, 1]); for (const dz of [-0.03, 0.03]) legs.push([x, h - 0.004, z + dz, 0, 1, 1, 1]);
  }
  const g = new THREE.Group(); g.name = 'parcs à huîtres'; g.userData.scatter = true; world.add(g);
  instances(bevelBox(0.05, 0.004, 0.075, { r: 0.0012 }), iron({ kind: 'linear' }), tops, g).userData.porte = true;   // posées sur leurs pieds
  instances(bevelCylinder(0.0018, 0.012, { b: 0.0005, seg: 8 }), iron(), legs, g);
}
// le barrage à vannes du Couesnon : piles de granite, passerelle, quatre vannes qui se lèvent avec la marée
const dam = new THREE.Group(); dam.name = 'barrage du Couesnon'; dam.userData.ancre = true; world.add(dam);
const DAMZ = 2.05, damX = -1.585, gates = [];
dam.position.set(damX, 0, DAMZ);
for (let i = 0; i < 5; i++) mesh(stoneBox(0.026, 0.06, 0.05, 0.3), wallMat2, dam, { x: -0.12 + i * 0.06, y: -0.032 });
mesh(bevelBox(0.29, 0.006, 0.03, { r: 0.002 }), wallMat2, dam, { y: 0.031 });
for (const s of [-1, 1]) mesh(bevelBox(0.29, 0.006, 0.002, { r: 0.0008 }), iron(), dam, { y: 0.037, z: s * 0.014 });
// chaque vanne pend à une tige filetée qui traverse la passerelle ; un volant-écrou, posé dessus, la fait monter
const gateNuts = [];
for (let i = 0; i < 4; i++) { const g = mesh(bevelBox(0.032, 0.03, 0.005, { r: 0.0015 }), bluedSteel({ kind: 'linear' }), dam, { x: -0.09 + i * 0.06, y: -0.014 }); gates.push(g);
  const st = leadScrew({ r: 0.0018, h: 0.055, pitch: 0.003 }); st.position.y = 0.014; g.add(st); st.userData.mecanisme = false; st.userData.range = true;
  const n = hexNut(0.0045, 0.003, iron()); n.position.set(-0.09 + i * 0.06, 0.0355, 0); dam.add(n); gateNuts.push(n); g.userData.moteur = [n]; }
// les prés salés et leurs moutons
{
  const body = new THREE.SphereGeometry(1, 14, 10), p = body.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + (vnoise(v.x * 5, v.y * 5 + v.z * 4, 2) - 0.5) * 0.25); p.setXYZ(i, v.x * 0.009, v.y * 0.0055 + 0.0075, v.z * 0.0055); }
  body.computeVertexNormals();
  const head = new THREE.SphereGeometry(0.0028, 10, 8); head.scale(1.3, 1, 1); head.translate(0.009, 0.01, 0);
  const B = [], Hh = [];
  for (let k = 0, n = 0; k < 6000 && n < 360; k++) {
    const x = R(-9, 4.5), z = R(0.5, 2.6); if (map.landAt(x, z) < 0.97 || map.waterAt(x, z) > 0.02 || nearGear(x, z, 0.15) || flatD(x, z) < 0.1 || map.inHole(x, z, 0.3)) continue;
    const T0 = terrain(x, z); if (T0.dc > 0.9) continue;
    const h = map.heightAt(x, z), ry = R(0, 6.28); B.push([x, h - 0.002, z, ry, 1, 1, 1]); Hh.push([x, h - 0.002, z, ry, 1, 1, 1]); n++;
  }
  const g = new THREE.Group(); g.name = 'moutons des prés salés'; g.userData.scatter = true; world.add(g);
  instances(body, new THREE.MeshPhysicalMaterial({ color: '#e9e2d2', roughness: 0.95, sheen: 0.8, sheenColor: new THREE.Color('#fff8ea') }), B, g);
  instances(head, new THREE.MeshStandardMaterial({ color: '#2a2420', roughness: 0.8 }), Hh, g);
}
// le moulin de Moidrey : tour de pierre, chapeau d'ardoise, quatre ailes qui tournent
const MILL = { x: 1.25, z: 3.75 };
const mill = new THREE.Group(); mill.position.set(MILL.x, map.heightAt(MILL.x, MILL.z) - 0.004, MILL.z); mill.name = 'moulin de Moidrey'; world.add(mill);
mesh(lathe([[0, 0.085], [0.022, 0.085], [0.026, 0.06], [0.031, 0.0], [0, 0]], 40), wallMat2, mill);
mesh(lathe([[0, 0.12], [0.004, 0.117], [0.027, 0.085], [0.024, 0.085], [0, 0.085]], 40), slateS, mill);
const sails = new THREE.Group(); sails.position.set(0.0, 0.092, 0.03); mill.add(sails); sails.userData.moteur = 'vent';
mesh(bevelCylinder(0.004, 0.012, { b: 0.001, seg: 16 }), woodMat({ color: '#5a4430' }), sails).rotation.x = Math.PI / 2;
for (let k = 0; k < 4; k++) { const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; sails.add(arm); mesh(bevelBox(0.003, 0.075, 0.002, { r: 0.0007 }), woodMat({ color: '#5a4430' }), arm, { y: 0.0375, z: 0.012 }); mesh(bevelBox(0.016, 0.058, 0.0012, { r: 0.0004 }), sailMat, arm, { x: 0.0095, y: 0.045, z: 0.012 }); }
// le phare de Granville, sur la pointe du Roc
const LH = (() => { for (const [x, z] of [[3.25, -6.66], [3.4, -6.6], [3.55, -6.55], [3.7, -6.6], [3.6, -6.45]]) if (terrain(x, z).dc > 0.14) return { x, z }; return { x: 3.8, z: -6.6 }; })();
const light = new THREE.Group(); light.position.set(LH.x, map.heightAt(LH.x, LH.z) - 0.004, LH.z); light.name = 'phare de Granville'; world.add(light);
mesh(lathe([[0, 0.002], [0.03, 0.002], [0.03, 0], [0, 0]], 4).rotateY(Math.PI / 4), wallMat2, light);
mesh(stoneBox(0.04, 0.03, 0.04, 0.3), wallMat2, light);
mesh(stoneBox(0.018, 0.07, 0.018, 0.3), wallMat, light, { y: 0.03 });
const lamp = mesh(bevelCylinder(0.008, 0.012, { b: 0.001, seg: 24 }), glowMat('#ffd58a', 0), light, { y: 0.1 });
mesh(lathe([[0, 0.01], [0.0105, 0], [0, 0]], 24), steel(), light, { y: 0.112 });

// ═══════════════════════════════ L'HORLOGERIE ═══════════════════════════════
const gov = governor({ h: 0.22 }); gov.position.set(gB.position.x, gB.position.y + gB.userData.thick + 0.004, gB.position.z); gov.name = 'régulateur'; world.add(gov);
const freeSpot = (cands, r) => cands.find(([x, z]) => flatD(x, z) === 0 && Math.min(x - FLAT.x0, FLAT.x1 - x, z - FLAT.z0, FLAT.z1 - z) > r && map.landAt(x, z) > 0.99 && !map.inHole(x, z, r + 0.15) && map.waterAt(x, z) < 0.01 && !allGears.some(g => Math.hypot(x - g.position.x, z - g.position.z) < g.userData.ra + r + 0.05) && Math.hypot(x - gov.position.x, z - gov.position.z) > r + 0.12 && Math.hypot(x - MILL.x, z - MILL.z) > r + 0.1);
const balSpot = freeSpot([[-0.35, 2.75], [-0.4, 2.5], [0.9, 2.6], [1.4, 2.4], [2.0, 2.8], [-0.2, 3.1]], 0.17);
const bal = balance({ r: 0.1 }); bal.name = 'balancier'; if (balSpot) { bal.position.set(balSpot[0], DECK, balSpot[1]); bal.rotation.y = -0.3; world.add(bal); }
// le cadran des marées : plateau gravé sur un pied, aiguille d'acier bleui
const dialArt = art((g, K) => {
  engrave.ring(g, K, 0.235, 3); engrave.ring(g, K, 0.2, 1.5); engrave.ring(g, K, 0.13, 1.5); engrave.ticks(g, K, 0.2, 48, 6, 3);
  g.font = `${0.026 * K}px "Liberation Serif", serif`; g.textAlign = 'center';
  for (const [a, t] of [[-2.2, 'BASSE MER'], [0, 'MI-MARÉE'], [2.2, 'PLEINE MER']]) { g.save(); g.rotate(a); g.fillText(t, 0, -0.165 * K); g.restore(); }
  engrave.circleText(g, K, 0.1, ' AESTVS · MARIS · ', 0.022); engrave.rose(g, K, 0.06, 8);
}, 0.25);
const dialSpot = freeSpot([[3.35, 2.95], [3.0, 3.0], [2.6, 3.0], [3.4, 2.5], [1.9, 3.05]], 0.27);
const dial = new THREE.Group(); dial.name = 'cadran des marées'; dial.userData.mecanisme = true; if (dialSpot) { dial.position.set(dialSpot[0], 0, dialSpot[1]); world.add(dial); }
mesh(bevelCylinder(0.045, 0.004, { b: 0.0015, seg: 48 }), steel(), dial);
mesh(bevelCylinder(0.02, 0.03, { b: 0.002, seg: 32 }), steel(), dial, { y: 0.004 });
mesh(plate(new THREE.Shape().absarc(0, 0, 0.245, 0, Math.PI * 2, false), 0.008, { bevel: 0.002, S: 0.25, curve: 64 }), dialArt, dial, { y: 0.034 });
const hand = new THREE.Group(); hand.position.y = 0.046; dial.add(hand);
{ const g = bevelBox(0.19, 0.003, 0.012, { r: 0.001 }); g.translate(0.06, 0, 0); mesh(g, bluedSteel({ kind: 'linear' }), hand); const sh = screwHead(0.009, steel()); hand.add(sh); }
const nearTool = (x, z, pad = 0.1) => Math.hypot(x - MILL.x, z - MILL.z) < 0.06 + pad || (dialSpot && Math.hypot(x - dialSpot[0], z - dialSpot[1]) < 0.27 + pad) || (balSpot && Math.hypot(x - balSpot[0], z - balSpot[1]) < 0.2 + pad) || Math.hypot(x - LH.x, z - LH.z) < 0.05 + pad || Math.hypot(x - damX, z - DAMZ) < 0.18 + pad;

// ═══════════════════════════════ VILLES ET CAMPAGNE ═══════════════════════════════
const busy = (x, z) => nearGear(x, z) || flatD(x, z) < 0.12 || nearTool(x, z) || map.inHole(x, z, 0.3);
const GRANVILLE_W = [[3.55, -6.42], [4.35, -6.5], [4.55, -6.8], [3.85, -6.85], [3.45, -6.68]];
world.add(cityWall(map, GRANVILLE_W, { h: 0.05, t: 0.018, towerEvery: 0.35, color: '#a69a86', avoid: busy }));
world.add(scatterTowns(map, [
  { x: 0.3, z: 5.35, r: 0.55, n: 170 }, { x: 7.35, z: -1.95, r: 0.6, n: 230 }, { x: 4.1, z: -6.55, r: 0.5, n: 150 }, { x: -10.95, z: -2.3, r: 0.42, n: 110 },
  { x: 5.6, z: -2.55, r: 0.25, n: 40 }, { x: 5.0, z: -4.3, r: 0.25, n: 40 }, { x: -7.9, z: 1.75, r: 0.3, n: 50 }, { x: -6.0, z: 2.05, r: 0.25, n: 35 },
  { x: -8.6, z: 5.3, r: 0.45, n: 150 }, { x: 0.45, z: 3.75, r: 0.18, n: 18 }, { x: 9.5, z: 3.6, r: 0.35, n: 60 }, { x: -3.6, z: 4.6, r: 0.3, n: 45 },
], { avoid: busy, plaster: ['#c7bca6', '#b9ad97', '#d2c7b1', '#aea38f', '#cfc0a2', '#bfb39c'], tiles: ['#5a6068', '#4b5158', '#646a70', '#525860', '#6a5a4c'], roof: slateRoofMat({ repeat: [1.2, 1] }), seedN: 21 }));
world.add(scatterTrees(map, { avoid: busy, density: (x, z, h, f) => 0.03 + f * 0.85 + (h > 0.06 ? 0.25 : 0), greens: ['#34502c', '#3e5a30', '#2c4426', '#4a6334', '#3a5530'], seedN: 19 }));

// ═══════════════════════════════ ANIMATION ═══════════════════════════════
/** 0 → 1 sur [a, b] à vitesse constante, accélération et freinage sur r secondes (trapèze de vitesse) */
const trap = (t, a, b, r = 0.6) => { const T = b - a, x = Math.min(Math.max(t - a, 0), T), v = 1 / (T - r); if (x < r) return v * x * x / (2 * r); if (x > T - r) { const y = T - x; return 1 - v * y * y / (2 * r); } return v * (x - r / 2); };
const oM = t => hold(t, 2.0, 3.4, 44.2, 45.6), lM = t => hold(t, 3.2, 9.0, 40.0, 44.4);
const oT = t => hold(t, 4.6, 5.8, 42.4, 43.6), lT = t => hold(t, 5.6, 9.6, 38.6, 42.4);
const rampW = t => hold(t, 7.6, 10.8, 37.8, 40.2), villW = t => hold(t, 8.2, 11.6, 37.4, 39.8);
// la manivelle de la croix : six tours à vitesse constante (un cran par tour), puis six tours en arrière
const crank = t => 6 * (trap(t, 10.8, 22.8) - trap(t, 26.0, 37.6));
const tide = t => hold(t, 15.0, 22.0, 28.0, 34.0);
// le grand train ne tourne que lorsque le Mont, Tombelaine ou la marée bougent, lentement (≤ 0,3 unité/s au primitif)
// la tour et les tronçons de flèche, rangés : la tour dans le massif, les tronçons emboîtés dans le premier
const SP_DOWN = [0, 0, -0.03 - SP[1][2]];
const drive = t => (0.02 * oM(t) + 0.06 * lM(t) + 0.015 * oT(t) + 0.03 * lT(t) + 0.05 * tide(t)) * Math.PI * 2;
onUpdate(t => {
  const o = oM(t), L = lM(t), ot = oT(t), Lt = lT(t), td = tide(t), U = crank(t), st = genevaSteps(U, 6);
  train.set(drive(t)); abbeyTrain.set(barrelFor(U)); geneva.userData.set(U);
  // le Mont
  montIris.userData.set(o);
  const ly = -SINK_M * (1 - L); montLift.position.y = ly; montPinions.set(ly);
  const rw = rampW(t), vw = villW(t); for (const w of waves) w.set(w.at === 'remparts' ? rw : vw);
  // l'abbaye, un cran de la croix par étape : toits, arcs-boutants, tour de croisée, deux tronçons de flèche, ailes
  const k = j => clamp(st - j);
  roofsM.forEach(r => r.userData.set(k(0))); roofJacks.forEach(j => j.update());
  flyers.forEach(({ piv, j }) => { piv.rotation.z = lerp(Math.PI / 2 - 0.04, piv.userData.final, k(1)); j.update(); });
  towerG.position.y = lerp(T_DOWN, T_UP, k(2)); towerNut.rotation.y = towerG.position.y / 0.012 * 2 * Math.PI;
  spire[1].s.position.y = TH + lerp(0, SP[0][2], k(3));
  spire[2].s.position.y = TH + lerp(SP_DOWN[2] + SP[0][2] * k(3), SP[0][2] + SP[1][2], k(4));
  spire.forEach(({ s }, i) => { if (i) winches[i - 1].rotation.z = (s.position.y - TH) / 0.005; });
  setWings(Math.min(1.08, k(5) * (1 + 0.08 * Math.sin(Math.PI * k(5)))));
  // Tombelaine
  tombIris.userData.set(ot); tombLift.position.y = -SINK_T * (1 - Lt); tombPinions.set(tombLift.position.y); tombCrown.rotation.y = 0.9 * Lt + 0.4 * ot;
  // la marée, les bateaux, le barrage, le cadran
  const wy = lerp(TIDE_LO, TIDE_HI, td); water.position.y = wy;
  { const C = water.geometry.attributes.color, a = C.array, WP = water.geometry.attributes.position.array;
    for (let i = 0; i < waterSand.length; i++) {
      const d = wy - waterSand[i], k = smooth(d / 0.009), foam = d > 0.002 ? (1 - smooth((d - 0.002) / 0.0018)) * 0.35 : 0;
      a[3 * i] = lerp(0.52, 0.12, k) + foam; a[3 * i + 1] = lerp(0.46, 0.2, k) + foam; a[3 * i + 2] = lerp(0.34, 0.2, k) + foam;
      // à sec (ou à moins de 2 mm d'eau), la nappe plonge 6 mm sous le sable : à la rive elle le coupe en pente raide,
      // pas en biais rasant (sur l'estran presque plat, deux surfaces quasi confondues se battent : z-fighting)
      WP[3 * i + 1] = d > 0.002 ? 0 : waterSand[i] - 0.006 - wy;
    }
    C.needsUpdate = true; water.geometry.attributes.position.needsUpdate = true; }
  waterNormal.offset.set(0.02 * Math.sin(2 * Math.PI * t / D), 0.03 * cyc(t, 1, D));
  for (const { b, x, z, ry, ph, sand } of boats) {
    const ground = sand - 0.002, float = wy - 0.006, aground = smooth((ground - float) / 0.004);
    b.position.y = Math.max(ground, float) + (1 - aground) * 0.0008 * Math.sin(2 * Math.PI * (t / D * 9 + ph));
    b.rotation.set(aground * 0.2, ry + (1 - aground) * 0.25 * Math.sin(2 * Math.PI * (t / D + ph)), aground * 0.08, 'YXZ');
  }
  gates.forEach((g, i) => { g.position.y = -0.014 + 0.024 * smooth(td * 1.6 - i * 0.15); gateNuts[i].rotation.y = (g.position.y + 0.014) / 0.003 * 2 * Math.PI; });
  hand.rotation.y = -lerp(-2.2, 2.2, td);
  sails.rotation.z = -2 * Math.PI * cyc(t, 5, D);
  lamp.material.emissiveIntensity = 5 * ease(t, 15.5, 17) * (1 - ease(t, 32, 33.5));
  bal.userData.set(cyc(t, 23, D));
});
onUpdate(t => { const w = Math.abs(drive(t + 0.05) - drive(t - 0.05)) / 0.1; gov.userData.set(gB.rotation.y, smooth(w / 0.25)); });

// ═══════════════════════════════ LUMIÈRE ET CAMÉRA ═══════════════════════════════
const warm = new THREE.Color('#ffd6a2'), late = new THREE.Color('#ffb880');
// soleil de direction fixe (des ombres stables) ; seule sa couleur glisse vers le soir et revient
sunPath(t => {
  const k = Math.sin(2 * Math.PI * t / D), az = -2.35, el = 0.5, d = 16;
  return { pos: [d * Math.cos(el) * Math.cos(az), d * Math.sin(el), -d * Math.cos(el) * Math.sin(az)], target: [-0.8, 0.4, -0.5], color: warm.clone().lerp(late, (1 - k) / 2) };
});
look(t => ({ exposure: 1.0 + 0.05 * Math.sin(2 * Math.PI * t / D) }));
// un seul tour complet autour du Mont, dans le sens trigonométrique vu du ciel, une clé toutes les 5 s :
// orbitKey(cible, azimut °, élévation °, distance) ; flight() interpole en orbite et lisse
const CAM = [
  [0, orbitKey([-0.8, 0.0, -0.9], 20, 26, 14.6)],
  [5, orbitKey([0.0, 0.25, 0.2], 59, 27, 5.0)],      // le rideau coulisse, le Mont sort de son puits
  [10, orbitKey([-0.05, 0.33, 0.0], 98, 24, 2.7)],   // les remparts se relèvent, le village monte
  [15, orbitKey([0.0, 0.52, -0.02], 137, 22, 1.75)], // la croix de Malte rabat les toits, les arcs-boutants basculent
  [20, orbitKey([0.0, 0.72, -0.03], 176, 13, 1.5)],  // la tour, la flèche, saint Michel
  [25, orbitKey([-0.6, 0.25, -0.3], 215, 17, 3.0)],  // pleine mer, Tombelaine
  [30, orbitKey([-1.1, 0.15, -1.0], 254, 16, 3.5)],  // Tombelaine et le Mont, la mer se retire
  [35, orbitKey([0.0, 0.48, 0.0], 293, 24, 2.5)],    // l'abbaye se range
  [40, orbitKey([-0.3, 0.1, -0.3], 332, 30, 6.5)],   // le Mont redescend
  [46, orbitKey([-0.8, 0.0, -0.9], 380, 26, 14.6)],
];
const override = new URLSearchParams(location.search).get('cam'), path = flight(CAM, D, { blur: 1.3 });
cameraPath(t => {
  if (override) { const c = override.split(',').map(Number); return { pos: c.slice(0, 3), target: c.slice(3, 6) }; }
  const c = path(t); return { pos: c.slice(0, 3), target: c.slice(3, 6) };
});

run({ duration: D });
