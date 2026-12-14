// Rendu : WebGPURenderer (repli WebGL2 automatique), environnement d'atelier, soleil et ombres, chaîne de post-production
// TSL : SSGI (illumination globale + occlusion), SSR (réflexions), TRAA (anticrénelage temporel), profondeur de champ,
// flou de mouvement, bloom, aberration chromatique, vignettage, grain.
import * as THREE from 'three/webgpu';
import {
  pass, mrt, output, normalView, diffuseColor, velocity, metalness, roughness, vec2, vec3, vec4, float, uniform, uv, Fn,
  packNormalToRGB, unpackRGBToNormal, sample, renderOutput, convertToTexture, int, Loop, perspectiveDepthToViewZ, cameraNear, cameraFar, screenSize, abs, clamp as tclamp, sin, cos, sqrt, hash, screenUV, mix, smoothstep, max, min, dot, length,
} from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { motionBlur } from 'three/addons/tsl/display/MotionBlur.js';
import { mod } from './temps.js';

export const params = new URLSearchParams(location.search);
export const CAPTURE = params.has('capture');
/** réglages d'image : modifiables par la scène avant run() (et par look(t) pendant la boucle) */
export const LOOK = {
  exposure: 1.0, env: 0.5, sunColor: '#ffd9a8', sunPower: 3.4, fill: 0.15, fov: 30,
  aperture: 1.0, bokeh: 0.5, sharpen: 0.35, bloom: 0.12, bloomRadius: 0.5, bloomThreshold: 0.9, grain: 0.03, vignette: 0.32, ca: 0.0015,
  gi: 1.0, ao: 1.0, ssr: 0.45, motionBlur: 0.5,
};
const QUALITY = params.get('q') || 'haute';      // haute | moyenne | basse

export let renderer, scene, camera, world, sun, pipeline;
let D = 30, _cam = null, _sun = null, _look = null; const _updates = [];
export const onUpdate = fn => _updates.push(fn);
/** caméra : fn(t) → { pos: [x,y,z], target: [x,y,z], fov?, focus? (distance de mise au point, défaut : distance à target), aperture? } */
export const cameraPath = fn => { _cam = fn; };
/**
 * soleil : fn(t) → { pos, target?, color?, power? }. Seule la direction pos − target compte (le cadrage de l'ombre est
 * automatique). Garder cette direction FIXE et ne faire varier que color/power : un soleil qui tourne fait sauter et
 * onduler les ombres fines (maisons, colonnes, dents) à chaque image.
 */
export const sunPath = fn => { _sun = fn; };
/** ambiance qui varie dans la boucle : fn(t) → sous-ensemble de LOOK */
export const look = fn => { _look = fn; };
const U = {};

export async function setup({ duration = 30, background = '#0b0907' } = {}) {
  D = duration;
  const W = +(params.get('w') || innerWidth), H = +(params.get('h') || innerHeight), PR = +(params.get('pr') || Math.min(1.5, devicePixelRatio));
  renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: params.has('webgl'), powerPreference: 'high-performance' });
  renderer.setPixelRatio(PR); renderer.setSize(W, H);
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = LOOK.exposure;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.appendChild(renderer.domElement);
  await renderer.init();

  scene = new THREE.Scene(); scene.background = new THREE.Color(background);
  camera = new THREE.PerspectiveCamera(LOOK.fov, W / H, 0.05, 80);
  world = new THREE.Group(); scene.add(world);

  // environnement : un atelier sombre, une grande boîte à lumière au plafond, une fenêtre chaude, un contre-jour froid
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: '#16100b', side: THREE.BackSide })));
  const panel = (w, h, c, i, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 1, 0); env.add(m); };
  panel(60, 60, '#6b5440', 0.6, [0, 24, 0]); panel(14, 9, '#fff1dc', 1.25, [0, 16, 2]); panel(10, 6, '#ffe7c4', 1.4, [-9, 14, -8]); panel(10, 6, '#ffe7c4', 1.0, [9, 14, 9]); panel(4, 14, '#ffcf96', 5, [-18, 6, -4]); panel(3, 10, '#a9c4ff', 1.5, [17, 5, 6]); panel(30, 1.5, '#5a4632', 1, [0, 1.5, -22]); panel(8, 3, '#ffe2b8', 1.2, [6, 3, 18]);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.02).texture; scene.environmentIntensity = LOOK.env;

  sun = new THREE.DirectionalLight(LOOK.sunColor, LOOK.sunPower);
  // carte d'ombre : 8192² en haute qualité (texel ≈ 3,5 mm sur une carte de 24 unités), cadrée sur toute la scène par fitShadow()
  const SM = +(params.get('shadow') || (QUALITY === 'haute' ? 8192 : 4096));
  sun.castShadow = true; sun.shadow.mapSize.set(SM, SM); sun.shadow.bias = +(params.get('sbias') ?? -0.0001); sun.shadow.normalBias = +(params.get('snb') ?? 0.006); sun.shadow.radius = +(params.get('srad') ?? 2);
  sun.shadow.autoUpdate = true;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#bcd0ff', '#3a2a1a', LOOK.fill));

  // ── post-production ──
  pipeline = new THREE.RenderPipeline(renderer);
  pipeline.outputColorTransform = false;
  const sp = pass(scene, camera);
  // 4 cibles au plus : WebGPU compte 8 octets par cible (même RGBA8) et plafonne à 32 par défaut.
  // métallicité dans l'alpha de l'albédo, rugosité dans l'alpha de la normale
  sp.setMRT(mrt({ output, diffuseColor: vec4(diffuseColor.rgb, metalness), normal: vec4(packNormalToRGB(normalView), roughness), velocity }));
  for (const n of ['diffuseColor', 'normal']) sp.getTexture(n).type = THREE.UnsignedByteType;
  const color = sp.getTextureNode('output'), diffuse = sp.getTextureNode('diffuseColor'), depth = sp.getTextureNode('depth'), vel = sp.getTextureNode('velocity');
  const normalTex = sp.getTextureNode('normal'), normal = sample(u => unpackRGBToNormal(normalTex.sample(u).rgb));
  Object.assign(U, { gi: uniform(LOOK.gi), ao: uniform(LOOK.ao), ssr: uniform(LOOK.ssr), mb: uniform(LOOK.motionBlur), grain: uniform(LOOK.grain), vig: uniform(LOOK.vignette), ca: uniform(LOOK.ca), t: uniform(0), focus: uniform(4), near: uniform(0.05), far: uniform(80), focal: uniform(LOOK.aperture), sharp: uniform(LOOK.sharpen), bokeh: uniform(LOOK.bokeh), maxL: uniform(30) });

  // écrêtage des valeurs aberrantes (NaN, éclats spéculaires) : sinon bloom et TRAA les étalent
  const clampHDR = c => { const l = max(max(c.r, c.g), c.b); return c.rgb.mul(min(float(1), U.maxL.div(max(l, 1e-4)))).max(0); };
  let lit = clampHDR(color);
  if (QUALITY !== 'basse') {
    const gi = ssgi(color, depth, normal, camera);
    gi.sliceCount.value = QUALITY === 'haute' ? 2 : 1; gi.stepCount.value = QUALITY === 'haute' ? 12 : 8;
    gi.radius.value = 1.2; gi.thickness.value = 0.25; gi.giIntensity.value = 6; gi.useLinearThickness.value = true;
    // le SSGI est bruité (quelques échantillons par pixel, motif tournant d'une image à l'autre) ; le TRAA ne lisse pas
    // ce bruit sur les pièces fines (colonnettes, corniches, dents), où il le rejette par écrêtage de voisinage : il en
    // reste un grain sombre qui grouille, comme une ombre qui saute. Débruitage spatial qui respecte profondeur et
    // normales (les bords restent nets) avant de composer.
    const dn = n => { if (params.has('nodenoise')) return n; const d = denoise(n, depth, normal, camera); d.radius.value = +(params.get('dnr') || 12); d.lumaPhi.value = 6; d.depthPhi.value = 6; d.normalPhi.value = 8; return d; };
    const ao = dn(gi.getAONode()).r, g = dn(gi.getGINode()).rgb;
    lit = lit.mul(mix(float(1), ao, U.ao)).add(diffuse.rgb.mul(g).mul(U.gi));
    const refl = ssr(color, depth, normal, { metalnessNode: diffuse.a, roughnessNode: normalTex.a, camera });
    refl.quality.value = QUALITY === 'haute' ? 0.7 : 0.45; refl.maxDistance.value = 1.5; refl.thickness.value = 0.02; refl.blurQuality = 2;
    lit = lit.add(refl.rgb.mul(U.ssr));
  }
  let lit4 = vec4(lit, 1);
  if (QUALITY !== 'basse') lit4 = motionBlur(convertToTexture(lit4), vel.xy.mul(U.mb), int(12));
  const aa = traa(lit4, depth, vel, camera); U.aa = aa;
  // netteté : TRAA et SSGI adoucissent un peu l'image ; un masque flou léger rend le grain des matières
  const aaT = convertToTexture(aa), sharp = Fn(() => {
    const px = vec2(1).div(screenSize), c = aaT.sample(screenUV).rgb;
    const n = aaT.sample(screenUV.add(vec2(px.x, 0))).rgb.add(aaT.sample(screenUV.sub(vec2(px.x, 0))).rgb).add(aaT.sample(screenUV.add(vec2(0, px.y))).rgb).add(aaT.sample(screenUV.sub(vec2(0, px.y))).rgb).mul(0.25);
    return vec4(c.add(c.sub(n).mul(U.sharp)).max(0), 1);
  })();
  const dofN = lensBlur(sharp, depth, U.focus, U.focal, U.bokeh); let img = dofN;
  const bl = bloom(img, LOOK.bloom, LOOK.bloomRadius, LOOK.bloomThreshold); U.bloom = bl;
  img = img.add(bl);
  // aberration chromatique (bord de champ), vignettage, grain — après tone mapping
  const toned = renderOutput(img);
  const finish = Fn(() => {
    const p = screenUV.sub(0.5), r2 = dot(p, p);
    let c = toned.rgb;
    const vg = mix(float(1), smoothstep(0.95, 0.15, r2.mul(2.2)), U.vig);
    const pp = screenUV.mul(screenSize).floor(), n = hash(pp.x.add(pp.y.mul(4099)).add(U.t.mul(60).floor().mul(7919))).sub(0.5);
    c = c.mul(vg); c = c.add(n.mul(U.grain).mul(float(1).sub(dot(c, vec3(0.299, 0.587, 0.114)).mul(0.6))));
    return vec4(c, 1);
  });
  const dbg = params.get('debug');
  pipeline.outputNode = dbg === 'raw' ? renderOutput(color) : dbg === 'lit' ? renderOutput(vec4(lit, 1)) : dbg === 'aa' ? renderOutput(aa) : dbg === 'dof' ? renderOutput(dofN) : dbg === 'coc' ? lensBlur(sharp, depth, U.focus, U.focal, U.bokeh, true) : dbg === 'bloom' ? renderOutput(vec4(bl.rgb, 1)) : dbg === 'dofaa' ? renderOutput(lensBlur(lit4, depth, U.focus, U.focal, U.bokeh)) : finish();
  addEventListener('resize', () => { if (CAPTURE) return; renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  return { renderer, scene, camera, world };
}

/**
 * Profondeur de champ en une passe (rassemblement sur une spirale dorée de 32 points), modèle de lentille mince :
 * cercle de confusion ∝ aperture × |z − focus| / (z × focus). En plan large (mise au point lointaine) presque tout est
 * net ; en macro (mise au point à 1–2 unités) la profondeur de champ devient courte, comme avec un vrai objectif.
 * scale (LOOK.bokeh) règle la force ; le rayon est plafonné à 1,3 % de la hauteur d'image.
 * Chaque échantillon ne contribue que si son propre flou l'atteint : les premiers plans nets ne bavent pas sur le fond.
 */
function lensBlur(input, depthTex, focus, aperture, scale, debugCoc = false) {
  const tex = convertToTexture(input);
  const maxPx = screenSize.y.mul(0.013);
  const cocAt = u => {
    // distance à la caméra : la profondeur stockée suit la convention du backend (WebGPU : [0, 1] ; WebGL2 : NDC [−1, 1] ramené à [0, 1])
    // near/far de la caméra de la scène (cameraNear/cameraFar désigneraient ici la caméra du quad plein écran)
    const d = depthTex.sample(u).r, n = U.near, f = U.far;
    const z = renderer.coordinateSystem === THREE.WebGLCoordinateSystem
      ? n.mul(f).mul(2).div(f.add(n).sub(d.mul(2).sub(1).mul(f.sub(n))))
      : n.mul(f).div(f.sub(d.mul(f.sub(n))));
    const px = scale.mul(aperture).mul(screenSize.y).mul(0.028).mul(abs(z.sub(focus))).div(z.mul(focus).max(1e-3));
    return tclamp(px.sub(0.35).div(maxPx), 0, 1);           // en dessous d'un tiers de pixel : net
  };
  if (debugCoc) return Fn(() => vec4(vec3(cocAt(screenUV)), 1))();
  return Fn(() => {
    const uv0 = screenUV, px = vec2(1).div(screenSize);
    const c0 = cocAt(uv0), sum = vec4(tex.sample(uv0).rgb, 1).toVar(), N = 32;
    Loop({ start: int(1), end: int(N), type: 'int', condition: '<' }, ({ i }) => {
      const fi = float(i), r = sqrt(fi.div(N)).mul(maxPx), a = fi.mul(2.39996323);
      const off = vec2(cos(a), sin(a)).mul(r).mul(c0.max(0.0001)), su = uv0.add(off.mul(px));
      const cs = cocAt(su), w = tclamp(cs.mul(maxPx).sub(r.mul(c0)).add(1), 0, 1).mul(tclamp(c0.mul(maxPx).sub(r.mul(c0)).add(1), 0, 1));
      sum.addAssign(vec4(tex.sample(su).rgb.mul(w), w));
    });
    return vec4(sum.rgb.div(sum.a), 1);
  })();
}

const _v = new THREE.Vector3();
/**
 * Cadre la caméra d'ombre du soleil sur la sphère englobante de la scène (calculée une fois) : taille constante, centre
 * calé sur la grille des texels. Avec une direction de soleil fixe, les ombres immobiles ne bougent plus d'un pixel ;
 * un soleil qui tourne fait onduler les ombres fines (les texels pivotent) : garder sa direction fixe (voir sunPath).
 */
let _bs = null; const _q = new THREE.Quaternion(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
function fitShadow() {
  if (!_bs) {
    const box = new THREE.Box3(); world.updateMatrixWorld(true);
    world.traverse(o => { if (o.isMesh && o.castShadow !== false && o.visible) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone(); if (o.isInstancedMesh) { o.computeBoundingBox?.(); if (o.boundingBox) b.copy(o.boundingBox); } b.applyMatrix4(o.matrixWorld); box.union(b); } });
    box.min.y = Math.max(box.min.y, -0.5);                     // les puits profonds ne portent pas d'ombre visible
    _bs = box.getBoundingSphere(new THREE.Sphere());
  }
  _d.subVectors(sun.position, sun.target.position).normalize();
  const R = _bs.radius, sc = sun.shadow.camera, texel = 2 * R / sun.shadow.mapSize.x;
  // repère de la lumière : on cale le centre de la sphère, exprimé dans ce repère, sur un multiple du texel
  const m = new THREE.Matrix4().lookAt(_d, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0)); _q.setFromRotationMatrix(m);
  _c.copy(_bs.center).applyQuaternion(_q.clone().invert()); _c.x = Math.round(_c.x / texel) * texel; _c.y = Math.round(_c.y / texel) * texel; _c.applyQuaternion(_q);
  sun.target.position.copy(_c); sun.position.copy(_c).addScaledVector(_d, R + 2);
  sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 0.5; sc.far = 2 * R + 4; sc.updateProjectionMatrix();
  sun.target.updateMatrixWorld();
}
// réglages forcés par l'URL, pour diagnostiquer : ?look=gi:0,ssr:0,grain:0
const LOOK_URL = Object.fromEntries((params.get('look') || '').split(',').filter(Boolean).map(kv => { const [k, v] = kv.split(':'); return [k, +v]; }));
/** pose la scène à l'instant t (pur), sans rendre */
export function poseAt(t) {
  t = mod(t, D);
  for (const f of _updates) f(t);
  const L = { ...LOOK, ...(_look ? _look(t) : {}), ...LOOK_URL };
  scene.environmentIntensity = L.env; renderer.toneMappingExposure = L.exposure;
  U.gi.value = L.gi; U.ao.value = L.ao; U.ssr.value = L.ssr; U.mb.value = L.motionBlur; U.grain.value = L.grain; U.vig.value = L.vignette; U.t.value = t;
  U.bloom.strength.value = L.bloom;
  if (_sun) { const s = _sun(t); sun.position.set(...s.pos); sun.target.position.set(...(s.target || [0, 0, 0])); sun.color.set(s.color || L.sunColor); sun.intensity = s.power ?? L.sunPower; }
  fitShadow();
  if (_cam) {
    const c = _cam(t); camera.position.set(...c.pos); camera.lookAt(_v.set(...c.target)); camera.userData.target = c.target;
    const fov = c.fov || L.fov; if (fov !== camera.fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    U.near.value = camera.near; U.far.value = camera.far; U.focus.value = c.focus ?? camera.position.distanceTo(_v); U.focal.value = c.aperture ?? L.aperture; U.bokeh.value = c.bokeh ?? L.bokeh; U.sharp.value = L.sharpen;
  }
}
let _lastT = null;
/**
 * rend l'instant t. Si t saute (plus de 0,25 s d'écart avec l'image précédente : capture, retour en arrière, pause),
 * l'historique temporel (TRAA) repart de l'image courante et le flou de mouvement est coupé pour cette image.
 */
export function renderAt(t) {
  poseAt(t); t = mod(t, D);
  let jump = _lastT === null; if (!jump) { const d = Math.abs(t - _lastT); jump = Math.min(d, D - d) > 0.25; }
  if (jump) { U.aa._historyRenderTarget.setSize(1, 1); U.mb.value = 0; }
  pipeline.render(); _lastT = t;
}

/** lance la boucle (lecteur) ; en capture, expose window.renderAt(t, n) qui rend n fois le même instant (convergence TRAA) */
export function run({ duration } = {}) {
  if (duration) D = duration;
  window.D = D;
  // contrôles (outils/capture.mjs audit | zcheck)
  window.audit = async (times, o) => { const { audit, summarize } = await import('./controle.js'); return summarize(times.flatMap(t => audit(t, { D, ...o }))); };
  window.motion = async o => { const { motion } = await import('./controle.js'); return motion(D, o); };
  window.causes = async o => { const { causes } = await import('./controle.js'); return causes(D, o); };
  window.setNear = n => { camera.near = n; camera.updateProjectionMatrix(); };
  window.cartes = { world, scene, camera, poseAt, THREE };
  window.renderAt = async (t, n = 1) => {
    // n > 1 (image fixe) : n rendus du même instant ; la gigue du TRAA fait converger l'anticrénelage et le bruit du SSGI
    for (let i = 0; i < n; i++) renderAt(t);
    await renderer.backend?.device?.queue?.onSubmittedWorkDone?.();
    return true;
  };
  window.ready = true;
  if (CAPTURE) return;
  let paused = false, tp = +(params.get('t') || 0), last = performance.now();
  addEventListener('keydown', e => { if (e.code === 'Space') paused = !paused; if (e.code === 'ArrowRight') tp += 1; if (e.code === 'ArrowLeft') tp -= 1; });
  renderer.setAnimationLoop(now => { const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!paused) tp += dt; renderAt(tp); });
}
