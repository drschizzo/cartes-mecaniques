// Contrôles automatiques de la scène, à un instant t : engrenages, objets flottants, objets qui traversent la carte ou
// d'autres objets, maisons et arbres mal placés. Appelé par `node outils/capture.mjs audit <lieu>` (via window.audit).
//
// Conventions qui rendent le contrôle utile :
//  · chaque enfant direct de `world` est une « unité » (un monument, une roue, la carte…) ; nomme-la (obj.name) ;
//  · deux unités ne doivent pas s'interpénétrer ; au sein d'une unité, les pièces peuvent se loger les unes dans les
//    autres (rangement), sauf les pièces marquées `userData.solide = true` (contrôlées contre toute leur unité) ;
//  · `userData.libre = true` exempte une pièce du contrôle des flottants (oiseau, nuage, faisceau de lumière).
import * as THREE from 'three/webgpu';
import { world, poseAt, camera } from './rendu.js';

const TOL = 0.004;                                     // contact : 4 mm à l'échelle de la scène
const _b = new THREE.Box3(), _m = new THREE.Matrix4(), _v = new THREE.Vector3();

function nameOf(o) {
  const parts = []; let p = o;
  while (p && p !== world) { if (p.name) parts.unshift(p.name); p = p.parent; }
  const g = o.geometry?.type?.replace('Geometry', '') || o.type;
  return (parts.join(' › ') || '(sans nom)') + ` [${g}${o.isInstancedMesh ? ' ×' + o.count : ''}]`;
}
const unitOf = o => { let p = o; while (p.parent && p.parent !== world) p = p.parent; return p; };
const visible = o => { let p = o; while (p) { if (!p.visible) return false; p = p.parent; } return true; };

/** sommets d'un maillage en coordonnées monde (au plus `max`, instances comprises) */
function worldVerts(o, max = 300) {
  const pos = o.geometry.attributes.position, out = [], n = pos.count;
  const inst = o.isInstancedMesh ? o.count : 1, per = Math.max(1, Math.floor(max / inst)), step = Math.max(1, Math.floor(n / per));
  for (let k = 0; k < inst; k++) {
    if (o.isInstancedMesh) { o.getMatrixAt(k, _m); _m.premultiply(o.matrixWorld); } else _m.copy(o.matrixWorld);
    for (let i = 0; i < n; i += step) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(_m));
  }
  return out;
}
function boxOf(o) {
  if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); return o.boundingBox.clone().applyMatrix4(o.matrixWorld); }
  if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
  return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
}

/**
 * Pièces mobiles : un objet « bouge » si sa matrice locale (ou celle de ses instances) change au cours de la boucle.
 * Le « moteur » d'un maillage est son plus proche ancêtre (ou lui-même) qui bouge : deux maillages de même moteur se
 * déplacent d'un bloc. Calculé une fois, en échantillonnant la boucle.
 */
let _moving = null;
function movingSet(D) {
  if (_moving) return _moving;
  const sig = new Map(), N = 10;
  const key = o => { const e = o.matrix.elements; let k = e.map(v => v.toFixed(4)).join(','); if (o.isInstancedMesh) { const a = o.instanceMatrix.array; let h = 0; for (let i = 0; i < a.length; i += 7) h = (h * 31 + Math.round(a[i] * 1e4)) | 0; k += '|' + h; } return k; };
  for (let i = 0; i < N; i++) {
    poseAt(D * (i + 0.37) / N); world.updateMatrixWorld(true);
    world.traverse(o => { if (o === world) return; const k = key(o), s = sig.get(o); if (!s) sig.set(o, { k, moves: false }); else if (s.k !== k) s.moves = true; });
  }
  _moving = new Set(); for (const [o, s] of sig) if (s.moves) _moving.add(o);
  return _moving;
}
const moverOf = (o, mv) => { let p = o; while (p && p !== world) { if (mv.has(p)) return p; p = p.parent; } return world; };
const gearOf = o => { let p = o; while (p && p !== world) { if (p.userData.N) return p; p = p.parent; } return null; };
const isAncestor = (a, b) => { let p = b.parent; while (p) { if (p === a) return true; p = p.parent; } return false; };
const organeOf = o => { let p = o; while (p && p !== world) { if (p.userData.organe || p.userData.range) return p; p = p.parent; } return null; };

const rc = new THREE.Raycaster(), DIRS = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]].map(d => new THREE.Vector3(...d));
/** un point est « dedans » si un rayon dans chacune des six directions rencontre le maillage (heuristique robuste aux maillages ouverts) */
function inside(p, o) {
  for (const d of DIRS) { rc.set(p, d); rc.far = 50; if (!rc.intersectObject(o, false).length) return false; }
  return true;
}

/**
 * Contrôle la scène à l'instant t. Renvoie une liste de { type, gravite, quoi, ou, detail }.
 * options : { penetration: true, flottants: true, maxPairs: 400 }
 */
export function audit(t, { penetration = true, flottants = true, maxPairs = 400, D = null } = {}) {
  const mv = D ? movingSet(D) : null;
  poseAt(t); world.updateMatrixWorld(true);
  const issues = [], add = (type, gravite, quoi, ou, detail = '') => issues.push({ t, type, gravite, quoi, ou: ou && [+ou.x.toFixed(2), +ou.y.toFixed(3), +ou.z.toFixed(2)], detail });
  let relief = null; world.traverse(o => { if (o.userData.relief) relief = o.userData.relief; });
  const H = relief ? relief.heightAt : () => 0, inHole = relief ? relief.inHole : () => false;

  // ── 1. engrenages ──
  const gears = []; world.traverse(o => { if (o.userData.N && o.userData.rp && visible(o)) gears.push(o); });
  const gp = gears.map(g => { g.getWorldPosition(_v); return { g, x: _v.x, y: _v.y, z: _v.z, ...g.userData }; });
  for (let i = 0; i < gp.length; i++) for (let j = i + 1; j < gp.length; j++) {
    const a = gp[i], b = gp[j], ya = [a.y, a.y + a.thick], yb = [b.y, b.y + b.thick];
    if (ya[1] <= yb[0] + 0.001 || yb[1] <= ya[0] + 0.001) continue;
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < 1e-4) continue;                                        // même axe
    const ring = (o, p) => o.rIn && d + p.ra < o.rIn - 0.005;       // roue entièrement dans le trou d'une couronne
    if (ring(a, b) || ring(b, a)) continue;
    if (d < a.ra + b.ra - 0.003 && Math.abs(d - (a.rp + b.rp)) > 0.3 * a.m)
      add('engrenages', 'erreur', `${nameOf(a.g)} ↔ ${nameOf(b.g)}`, new THREE.Vector3(a.x, a.y, a.z), `chevauchement : entraxe ${d.toFixed(3)}, engrènement à ${(a.rp + b.rp).toFixed(3)}`);
  }
  for (const a of gp) {
    if (a.rIn || a.y < -0.02) continue;                          // couronnes ; pignons dans les puits
    if (inHole(a.x, a.z, a.ra - 0.01)) add('engrenages', 'erreur', nameOf(a.g), new THREE.Vector3(a.x, a.y, a.z), 'roue au-dessus d\'une ouverture');
    let hmax = -1; for (let k = 0; k < 12; k++) { const q = k / 12 * Math.PI * 2; for (const r of [0, a.ra * 0.5, a.ra]) hmax = Math.max(hmax, H(a.x + r * Math.cos(q), a.z + r * Math.sin(q))); }
    if (a.y > -0.02 && a.y < 0.02 && hmax > a.y + 0.003) add('engrenages', 'erreur', nameOf(a.g), new THREE.Vector3(a.x, a.y, a.z), `roue enfoncée dans le relief (sol ${hmax.toFixed(3)} > roue ${a.y.toFixed(3)})`);
  }

  // ── 2. maillages ──
  const meshes = []; world.traverse(o => { if ((o.isMesh || o.isInstancedMesh) && visible(o) && !o.userData.relief) meshes.push(o); });
  const scatter = o => { let p = o; while (p && p !== world) { if (p.userData.scatter) return true; p = p.parent; } return false; };
  const decor = o => { let p = o; while (p && p !== world) { if (p.userData.decor) return true; p = p.parent; } return false; };
  const ancre = o => { let p = o; while (p && p !== world) { if (p.userData.ancre) return true; p = p.parent; } return false; };   // ancré dans le sol ou l'eau (pont, bateau)
  const items = meshes.filter(o => !decor(o)).map(o => ({ o, box: boxOf(o), unit: unitOf(o), scatter: scatter(o) }));

  // 2a. maisons, arbres, remparts : pas sur la mécanique, pas dans les ouvertures, posés sur le relief
  const isGear = it => !!it.unit.userData.N;
  const solids = items.filter(it => !it.scatter && !isGear(it) && it.box.max.y > 0.01);
  // (les groupes posés sur un monument, comme un village sur son rocher, suivent leur propre relief : seuls ceux
  // posés directement sur la carte sont contrôlés ici)
  for (const it of items.filter(i => i.scatter && i.o.isInstancedMesh && i.unit.userData.scatter)) {
    let bad = 0, flo = 0, ex = null;
    for (let k = 0; k < it.o.count; k++) {
      it.o.getMatrixAt(k, _m); _m.premultiply(it.o.matrixWorld); _v.setFromMatrixPosition(_m);
      const x = _v.x, z = _v.z;
      const onGear = gp.some(a => Math.hypot(x - a.x, z - a.z) < a.ra + 0.01 && (!a.rIn || Math.hypot(x - a.x, z - a.z) > a.rIn));
      const onSolid = solids.some(s => x > s.box.min.x && x < s.box.max.x && z > s.box.min.z && z < s.box.max.z && s.box.max.y > H(x, z) + 0.01 && s.unit !== it.unit && !s.o.userData.relief);
      if (inHole(x, z, 0.03) || onGear || onSolid) { bad++; ex = ex || _v.clone(); }
      if (!it.o.userData.porte && _v.y > H(x, z) + 0.006) flo++;
    }
    if (bad) add('placement', 'erreur', nameOf(it.o), ex, `${bad} instance(s) sur un engrenage, un monument ou une ouverture`);
    if (flo) add('flottant', 'avertissement', nameOf(it.o), null, `${flo} instance(s) au-dessus du relief`);
  }

  // 2b. traversée de la carte hors des ouvertures
  if (relief) for (const it of items) {
    if (it.scatter || ancre(it.o) || it.box.max.y < -0.02 || it.box.min.y > 0.3) continue;
    let below = 0, above = 0, ex = null;
    for (const p of worldVerts(it.o, 400)) {
      const h = H(p.x, p.z);
      if (inHole(p.x, p.z, 0.03)) continue;
      if (Math.abs(p.x) > relief.size[0] / 2 || Math.abs(p.z) > relief.size[1] / 2) continue;
      if (p.y < h - 0.006) { below++; ex = ex || p; } else if (p.y > h + 0.003) above++;
    }
    if (below && above) add('carte', 'erreur', nameOf(it.o), ex, `${below} sommet(s) sous la carte hors d'une ouverture : l'objet la traverse`);
  }

  // 2c. flottants : rien au niveau de la base de l'objet (ni autre pièce, ni relief)
  if (flottants) for (const it of items) {
    if (it.scatter || it.o.userData.libre || ancre(it.o) || it.box.max.y < -0.01) continue;
    const b = it.box, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    if (b.min.y <= H(cx, cz) + TOL && !inHole(cx, cz, 0)) continue;
    // soutenu : quelque chose au niveau de sa base, ou une pièce de la même unité qui le touche (objet suspendu, articulé)
    const ok = items.some(o2 => o2 !== it && !o2.scatter && o2.unit === it.unit && o2.box.clone().expandByScalar(TOL).intersectsBox(b)) || items.some(o2 => o2 !== it && !o2.scatter &&
      o2.box.min.x - TOL <= b.max.x && o2.box.max.x + TOL >= b.min.x && o2.box.min.z - TOL <= b.max.z && o2.box.max.z + TOL >= b.min.z &&
      o2.box.min.y - TOL <= b.min.y && o2.box.max.y + TOL >= b.min.y);
    if (!ok) add('flottant', 'erreur', nameOf(it.o), b.min, `base à y = ${b.min.y.toFixed(3)} : rien dessous ni autour`);
  }

  // 2d. interpénétrations entre unités (et pièces « solides » contre leur unité)
  if (penetration) {
    const cand = [];
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (a.scatter || b.scatter || (isGear(a) && isGear(b))) continue;
      const same = a.unit === b.unit;
      // dans une même unité : seulement les pièces qui bougent l'une par rapport à l'autre (un toit qui se rabat contre
      // un mur, un vérin contre un toit), sauf à l'intérieur d'un même organe (tige dans son corps de vérin) et sauf les
      // pièces rangées par conception (colonnes repliées dans le noyau)
      if (same && !a.o.userData.solide && !b.o.userData.solide) {
        if (!mv) continue;
        const ma = moverOf(a.o, mv), mb = moverOf(b.o, mv);
        if (ma === mb) continue;
        if (gearOf(a.o) || gearOf(b.o)) continue;                   // une roue tourne sur son axe : contrôlée à part (§ 1)
        const oa = organeOf(a.o), ob = organeOf(b.o);
        // range : true (rangée dans n'importe quoi de son unité) ou liste des pièces qui la logent
        const stowed = (o, other) => { const r = o?.userData.range; if (!r) return false; if (r === true) { const m = moverOf(other, mv); return m === world || isAncestor(m, o); } /* rangée dans ce qui la porte, pas dans une pièce mobile indépendante */ return r.some(c => c === other || isAncestor(c, other)); };
        const stowedAny = (o, other) => { for (let p = o; p && p !== world; p = p.parent) if (stowed(p, other)) return true; return false; };   // toute marque range de la pièce ou de ses parents
        if (stowedAny(a.o, b.o) || stowedAny(b.o, a.o)) continue;
        const organes = o => { const l = []; for (let p = o; p && p !== world; p = p.parent) if (p.userData.organe) l.push(p); return l; };
        if (oa && ob && (oa === ob || isAncestor(oa, ob) || isAncestor(ob, oa))) continue;
        { const la = organes(a.o); if (la.length && organes(b.o).some(x => la.includes(x))) continue; }   // un même organe (statue, parapluie…)
        // contact : la pièce (ou un de ses parents) déclare reposer sur cet objet ou sur l'un de ses descendants
        const touches = (x, y) => { for (let p = x; p && p !== world; p = p.parent) { const c = p.userData.contact; if (c) for (const t of [].concat(c)) if (t === y || isAncestor(t, y)) return true; } return false; };
        if (touches(a.o, b.o) || touches(b.o, a.o)) continue;
      }
      _b.copy(a.box).intersect(b.box); if (_b.isEmpty()) continue;
      const s = _b.getSize(_v); if (Math.min(s.x, s.y, s.z) < 0.006) continue;
      if (_b.max.y < -0.01) continue;                              // sous la carte : invisible
      cand.push([a, b, s.x * s.y * s.z]);
    }
    cand.sort((p, q) => q[2] - p[2]);
    const sides = new Map(); for (const it of items) { const m = it.o.material; if (m && !Array.isArray(m)) { sides.set(m, m.side); m.side = THREE.DoubleSide; } }
    for (const [a, b] of cand.slice(0, maxPairs)) {
      for (const [p, q] of [[a, b], [b, a]]) {
        let hit = null, n = 0;
        _b.copy(a.box).intersect(b.box);
        for (const v of worldVerts(p.o, 160)) { if (v.y < -0.005 || !_b.containsPoint(v) || (v.y < H(v.x, v.z) - 0.002 && !inHole(v.x, v.z, 0))) continue; if (++n > 60) break; if (inside(v, q.o)) { hit = v; break; } }   // (un sommet sous la carte, hors ouverture, est invisible)
        if (hit) { add('penetration', 'erreur', `${nameOf(p.o)} dans ${nameOf(q.o)}`, hit); break; }
      }
    }
    for (const [m, s] of sides) m.side = s;
  }
  return issues;
}

/** regroupe les problèmes de plusieurs instants : un même défaut n'est listé qu'une fois, avec ses instants */
export function summarize(all) {
  const map = new Map();
  for (const i of all) { const k = i.type + '|' + i.quoi + '|' + i.detail.replace(/[\d.]+/g, '#'); const e = map.get(k) || { ...i, times: [] }; e.times.push(i.t); map.set(k, e); }
  return [...map.values()].sort((a, b) => (a.gravite === 'erreur' ? 0 : 1) - (b.gravite === 'erreur' ? 0 : 1) || a.type.localeCompare(b.type));
}

/**
 * Mouvement sur toute la boucle (pas dt) : vitesse des engrenages et de la caméra.
 *  · engrenages : vitesse tangentielle au primitif ω·rp (la même pour toutes les roues d'un train qui engrènent) ;
 *    conseillé ≤ 0,35 unité/s (≈ 4 dents par seconde au module 0,0265) ; au-delà de 0,6 les dents se brouillent ;
 *  · caméra : rotation du regard (°/s), orbite autour de la cible (°/s), et leur variation (à-coups, °/s²).
 *    Repères de cinéma : un panoramique lent tourne de 3 à 8 °/s ; au-delà de 15 °/s la caméra « virevolte ».
 */
export function motion(D, { dt = 0.05 } = {}) {
  const issues = [], add = (type, gravite, quoi, detail, t) => issues.push({ t, type, gravite, quoi, ou: null, detail, times: [t] });
  const gears = []; world.traverse(o => { if (o.userData.N && o.userData.rp) gears.push(o); });
  const prev = new Map(), vmax = new Map(), dir = new THREE.Vector3(), q = new THREE.Vector3();
  let last = null; const cam = { pan: [0, 0], orbit: [0, 0], acc: [0, 0] }; let lastPan = null;
  for (let t = 0; t <= D + 1e-6; t += dt) {
    poseAt(t); world.updateMatrixWorld(true); camera.updateMatrixWorld();
    for (const g of gears) {
      const a = g.rotation.y, p = prev.get(g); g.getWorldPosition(q);
      // (les pignons au fond des puits ne se voient pas)
      if (p !== undefined && q.y > -0.03 && visible(g)) { const v = Math.abs(a - p) / dt * g.userData.rp, m = vmax.get(g); if (!m || v > m[0]) vmax.set(g, [v, +t.toFixed(2)]); }
      prev.set(g, a);
    }
    camera.getWorldDirection(dir); const tg = camera.userData.target, pos = camera.position.clone();
    const o = tg ? q.set(pos.x - tg[0], pos.y - tg[1], pos.z - tg[2]).normalize().clone() : null;
    if (last) {
      const pan = dir.angleTo(last.dir) * 180 / Math.PI / dt, orb = o && last.o ? o.angleTo(last.o) * 180 / Math.PI / dt : 0;
      if (pan > cam.pan[0]) cam.pan = [pan, +t.toFixed(2)]; if (orb > cam.orbit[0]) cam.orbit = [orb, +t.toFixed(2)];
      if (lastPan !== null) { const a = Math.abs(pan - lastPan) / dt; if (a > cam.acc[0]) cam.acc = [a, +t.toFixed(2)]; } lastPan = pan;
    }
    last = { dir: dir.clone(), o };
  }
  let worst = 0;
  // les roues d'un même train vont à la même vitesse au primitif : on ne liste que les plus rapides
  const ranked = [...vmax].sort((a, b) => b[1][0] - a[1][0]), over = ranked.filter(([, [v]]) => v > 0.35).length;
  if (over > 4) add('vitesse', 'avertissement', `${over} roues`, `${over} roues dépassent 0,35 u/s au primitif (les 4 plus rapides suivent)`, ranked[0][1][1]);
  for (const [g, [v, t]] of ranked.slice(0, 4)) {
    worst = Math.max(worst, v);
    if (v > 0.6) add('vitesse', 'erreur', nameOf(g), `vitesse au primitif ${v.toFixed(2)} u/s (max 0,6) : ralentir le train (moins de tours dans drive, profil trapèze)`, t);
    else if (v > 0.35) add('vitesse', 'avertissement', nameOf(g), `vitesse au primitif ${v.toFixed(2)} u/s (conseillé ≤ 0,35)`, t);
  }
  const f = x => x.toFixed(1);
  if (cam.pan[0] > 15) add('caméra', 'erreur', 'regard', `rotation du regard ${f(cam.pan[0])} °/s (max 15) : espacer les clés, flight({ blur })`, cam.pan[1]);
  else if (cam.pan[0] > 9) add('caméra', 'avertissement', 'regard', `rotation du regard ${f(cam.pan[0])} °/s (conseillé ≤ 9)`, cam.pan[1]);
  if (cam.orbit[0] > 12) add('caméra', 'erreur', 'orbite', `orbite autour de la cible ${f(cam.orbit[0])} °/s (max 12) : la caméra virevolte`, cam.orbit[1]);
  else if (cam.orbit[0] > 8.5) add('caméra', 'avertissement', 'orbite', `orbite autour de la cible ${f(cam.orbit[0])} °/s (conseillé ≤ 8,5)`, cam.orbit[1]);
  if (cam.acc[0] > 25) add('caméra', 'avertissement', 'à-coups', `variation de la rotation ${f(cam.acc[0])} °/s² (conseillé ≤ 25)`, cam.acc[1]);
  return { issues, stats: { engrenages: +worst.toFixed(3), regard: +cam.pan[0].toFixed(1), orbite: +cam.orbit[0].toFixed(1), acoups: +cam.acc[0].toFixed(1) } };
}

/**
 * Causalité : chaque pièce qui bouge doit être menée par un mécanisme visible.
 * Une pièce mobile (sa matrice locale change) est justifiée si son corps rigide (elle, ses enfants fixes, ses parents
 * fixes jusqu'à la pièce mobile suivante) porte `userData.moteur` :
 *   - un tableau d'Object3D (vérins, vis, crémaillères, pignons…) dont au moins un bouge pendant qu'elle bouge ;
 *   - ou une chaîne qui nomme une cause naturelle ('vent', 'marée', 'courant'…).
 * Les organes marqués `userData.mecanisme` (vérin, vis-mère, diaphragme, roue, régulateur…) sont eux-mêmes des
 * mécanismes : leurs pièces bougent librement. Une pièce qui change d'échelle (« pousse ») est toujours une erreur.
 */
export function causes(D, { dt = 0.1 } = {}) {
  const issues = [], add = (quoi, detail, times) => issues.push({ t: times[0], type: 'cause', gravite: 'erreur', quoi, ou: null, detail, times });
  const objs = []; world.traverse(o => { if (o !== world) objs.push(o); });
  const free = o => { for (let p = o; p && p !== world; p = p.parent) { const u = p.userData; if (u.N || u.scatter || u.decor || u.libre || u.mecanisme) return true; } return false; };
  const state = o => { const a = Array.from(o.matrix.elements); if (o.isInstancedMesh) { const m = o.instanceMatrix.array; let h = 0; for (let i = 0; i < m.length; i += 3) h += m[i] * ((i % 97) + 1); a.push(h); } a.push(o.visible ? 1 : 0); return a; };
  const prev = new Map(), moved = new Map(), scaled = new Map(), N = Math.floor(D / dt);
  for (let i = 0; i <= N; i++) {
    poseAt(i * dt); world.updateMatrixWorld(true);
    for (const o of objs) {
      const s = state(o), p = prev.get(o);
      if (p && s.some((v, k) => Math.abs(v - p[k]) > 1e-5)) {
        (moved.get(o) || moved.set(o, new Set()).get(o)).add(i);
        if (!o.isInstancedMesh && p.sc && (Math.abs(o.scale.x - p.sc[0]) + Math.abs(o.scale.y - p.sc[1]) + Math.abs(o.scale.z - p.sc[2])) > 1e-5) (scaled.get(o) || scaled.set(o, []).get(o)).push(+(i * dt).toFixed(2));
      }
      s.sc = [o.scale.x, o.scale.y, o.scale.z]; prev.set(o, s);
    }
  }
  const movers = new Set([...moved.keys()]);
  const subMoves = new Map();   // un mécanisme « travaille » si une pièce de son sous-arbre bouge
  const works = d => { if (subMoves.has(d)) return subMoves.get(d); const s = new Set(); d.traverse(c => { const m = moved.get(c); if (m) m.forEach(i => s.add(i)); }); subMoves.set(d, s); return s; };
  const win = set => { const l = [...set].sort((a, b) => a - b), r = []; let a = l[0], b = l[0]; for (const i of l.slice(1)) { if (i - b > 2) { r.push([a, b]); a = i; } b = i; } r.push([a, b]); return r.map(([a, b]) => `${(a * dt - dt).toFixed(1)}–${(b * dt).toFixed(1)}`).join(', '); };
  for (const [o, times] of scaled) if (!free(o)) add(nameOf(o), `change d'échelle (pousse) : rien de mécanique ne fait grandir une pièce. Fais-la sortir de son logement, se déplier ou pivoter, menée par un organe`, times.slice(0, 4));
  for (const o of movers) {
    if (free(o) || scaled.has(o)) continue;
    const body = [o]; o.traverse(c => { if (c !== o) { let p = c.parent, ok = true; while (p && p !== o) { if (movers.has(p)) ok = false; p = p.parent; } if (ok && !movers.has(c)) body.push(c); } });
    for (let p = o.parent; p && p !== world && !movers.has(p); p = p.parent) body.push(p);
    const decl = body.find(b => b.userData.moteur)?.userData.moteur;
    const ts = moved.get(o), when = win(ts);
    if (!decl) { add(nameOf(o), `bouge (t ${when}) sans mécanisme déclaré : userData.moteur = [organes qui le mènent] ou une cause naturelle`, [[...ts][0] * dt]); continue; }
    if (typeof decl === 'string') continue;
    const drv = (Array.isArray(decl) ? decl : [decl]).map(works), near = i => drv.some(s => s.has(i) || s.has(i - 1) || s.has(i + 1));
    const ok = [...ts].filter(near).length / ts.size;
    if (ok < 0.8) add(nameOf(o), `bouge (t ${when}) mais son mécanisme (${(Array.isArray(decl) ? decl : [decl]).map(nameOf).join(', ')}) ne travaille que ${(ok * 100).toFixed(0)} % de ce temps`, [[...ts][0] * dt]);
  }
  return issues;
}
