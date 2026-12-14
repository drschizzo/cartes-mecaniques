// Serveur local et rendu hors écran (Chrome sans affichage).
//   node outils/capture.mjs serve <lieu>                        → http://localhost:8790/lieux/<lieu>/
//   node outils/capture.mjs stills <lieu> --times 6,12 [--cam x,y,z,tx,ty,tz] [--w 1280 --h 720 --pr 1]
//   node outils/capture.mjs sheet <lieu> --n 12                  → planche contact
//   node outils/capture.mjs video <lieu> --fps 30 --w 1920 --h 1080 [--from 0 --to D]
//   node outils/capture.mjs audit <lieu> [--n 16 | --times …]   → contrôles géométriques (code de sortie 1 si erreur)
//   node outils/capture.mjs zcheck <lieu> --debug raw [--n 8]    → détection du z-fighting (images zcheck-*.png)
//   node outils/capture.mjs eval <lieu> --expr "…"               → sonde (window.cartes : world, scene, camera, poseAt, THREE)
//   node outils/capture.mjs pick <lieu> --times 30 --at 712,176[;x,y…] [--cam …] [--w 1280 --h 720]
//                                                                 → nomme l'objet sous un pixel d'une image (matière, rugosité)
// Options : --settle n (rendus par image fixe, convergence du TRAA, défaut 8) · --q haute|moyenne|basse · --webgl (repli WebGL2)
//   · --url "shadow=2048&…" (paramètres d'URL en plus) · --tag nom (suffixe du fichier image)
// Linux avec GPU : GPU=1 node outils/capture.mjs …
// Images dans lieux/<lieu>/frames/.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const [mode = 'serve', lieu] = process.argv.slice(2);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  let f = path.join(root, decodeURIComponent(req.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
}).listen(mode === 'serve' ? +arg('port', 8790) : 0);
const port = server.address().port;
if (mode === 'serve') { console.log(`http://localhost:${port}/lieux/${lieu || ''}/`); }
else {
  const W = +arg('w', 1280), H = +arg('h', 720), PR = +arg('pr', 1);
  const out = path.join(root, 'lieux', lieu, 'frames'); fs.mkdirSync(out, { recursive: true });
  const { default: puppeteer } = await import('puppeteer-core');
  const chrome = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
  const gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-unsafe-webgpu'] : process.env.GPU ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan'] : ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 0, args: ['--no-sandbox', '--ignore-gpu-blocklist', ...gpu] });
  const page = await browser.newPage();
  page.on('console', m => { if (['error', 'warn'].includes(m.type())) console.log('[page]', m.text()); });
  let loaded = false;
  // une erreur avant `ready` : la page ne finira jamais de charger, on s'arrête tout de suite
  page.on('pageerror', e => { console.log('[page error]', e.message); if (!loaded) { console.error('échec du chargement de la scène'); process.exit(3); } });
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  const cam = arg('cam'), settle = +arg('settle', 8), q = arg('q'); const t0 = Date.now();
  await page.goto(`http://localhost:${port}/lieux/${lieu}/?capture=1&w=${W}&h=${H}&pr=${PR}${cam ? '&cam=' + cam : ''}${q ? '&q=' + q : ''}${arg('debug') ? '&debug=' + arg('debug') : ''}${arg('url') ? '&' + arg('url') : ''}${process.argv.includes('--webgl') || (process.platform === 'linux' && !process.env.GPU && !process.argv.includes('--webgpu')) ? '&webgl' : ''}`, { timeout: 0, waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.ready === true', { timeout: 0, polling: 200 });
  loaded = true; console.log(`prêt en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const D = await page.evaluate('window.D');
  const shot = async (t, file) => { const s = Date.now(); await page.evaluate((t, n) => window.renderAt(t, n), t, settle); const c = await page.$('canvas'); await c.screenshot({ path: file }); return (Date.now() - s) / 1000; };
  if (mode === 'eval') {
    // sonde : évalue une expression dans la page (window.cartes = { world, scene, camera, poseAt, THREE }) et affiche le résultat
    console.log(JSON.stringify(await page.evaluate(arg('expr', 'null')), null, 1));
  } else if (mode === 'pick') {
    // l'objet visible sous des pixels d'une image rendue à la même taille (--w, --h) et au même instant
    const pts = arg('at', '').split(';').filter(Boolean).map(p => p.split(',').map(Number));
    for (const t of arg('times', '0').split(',').map(Number)) console.log((await page.evaluate(([t, pts, W, H]) => {
      const { THREE, camera, poseAt, world } = window.cartes; poseAt(t); camera.aspect = W / H; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); world.updateMatrixWorld(true);
      return pts.map(([px, py]) => {
        const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(px / W * 2 - 1, -(py / H) * 2 + 1), camera);
        const h = rc.intersectObject(world, true).find(h => h.object.visible); if (!h) return `t=${t} (${px},${py}) : rien`;
        const names = []; let o = h.object; while (o && o !== world) { if (o.name) names.unshift(o.name); o = o.parent; }
        const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
        return `t=${t} (${px},${py}) : ${names.join(' › ') || '(sans nom)'} [${h.object.geometry.type}] · ${m.type} métal ${m.metalness ?? '-'} rugosité ${m.roughness ?? '-'}${m.roughnessMap ? ' (carte)' : ''} · point ${h.point.toArray().map(v => v.toFixed(3)).join(', ')}`;
      }).join('\n');
    }, [t, pts, W, H])));
  } else if (mode === 'stills') {
    for (const t of arg('times', '0').split(',').map(Number)) { const f = path.join(out, `t${String(t).padStart(5, '0')}${cam ? '-cam' : ''}${arg('debug') ? '-' + arg('debug') : ''}${arg('tag') ? '-' + arg('tag') : ''}.png`); const dt = await shot(t, f); console.log(`${f} (${dt.toFixed(1)} s)`); }
  } else if (mode === 'sheet') {
    const n = +arg('n', 12), files = [];
    for (let i = 0; i < n; i++) { const t = +(i * D / n).toFixed(2), f = path.join(out, `sheet-${i}.png`); await shot(t, f); files.push(f); process.stdout.write('.'); }
    const cols = 4, rows = Math.ceil(n / cols), sheet = path.join(out, 'sheet.png');
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', `${files.map((_, i) => `[${i}]scale=480:-1[s${i}]`).join(';')};${files.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${n}:layout=${files.map((_, i) => `${(i % cols)}*480_${Math.floor(i / cols)}*270`).join('|').replace(/(\d+)\*480/g, (m, a) => String(a * 480)).replace(/(\d+)\*270/g, (m, a) => String(a * 270))}`, sheet]);
    files.forEach(f => fs.rmSync(f)); console.log(`\n${sheet}`);
  } else if (mode === 'audit') {
    // contrôles géométriques sur n instants de la boucle (ou --times)
    const n = +arg('n', 16), times = arg('times') ? arg('times').split(',').map(Number) : Array.from({ length: n }, (_, i) => +(i * D / n).toFixed(2));
    const s = Date.now(), res = await page.evaluate((times, o) => window.audit(times, o), times, { penetration: !process.argv.includes('--sans-penetration') });
    const mo = await page.evaluate(() => window.motion());
    res.push(...mo.issues);
    res.push(...await page.evaluate(() => window.causes()));
    console.log(`mouvement : engrenages ${mo.stats.engrenages} u/s au primitif · regard ${mo.stats.regard} °/s · orbite ${mo.stats.orbite} °/s · à-coups ${mo.stats.acoups} °/s²`);
    const errs = res.filter(r => r.gravite === 'erreur');
    for (const r of res) console.log(`${r.gravite === 'erreur' ? '✗' : '!'} [${r.type}] ${r.quoi}${r.ou ? ' @ ' + r.ou.join(', ') : ''}\n    ${r.detail}  (t = ${r.times.slice(0, 8).join(', ')}${r.times.length > 8 ? '…' : ''})`);
    fs.writeFileSync(path.join(out, 'audit.json'), JSON.stringify(res, null, 1));
    console.log(`\n${errs.length} erreur(s), ${res.length - errs.length} avertissement(s) sur ${times.length} instants (${((Date.now() - s) / 1000).toFixed(0)} s) → ${path.join(out, 'audit.json')}`);
    process.exitCode = errs.length ? 1 : 0;
  } else if (mode === 'zcheck') {
    // z-fighting : deux rendus bruts (sans TRAA ni post-production) avec un plan proche légèrement différent. La position
    // des pixels ne bouge pas, seul l'arrondi de la profondeur change : les pixels qui changent sont des conflits de profondeur.
    const n = +arg('n', 8), times = arg('times') ? arg('times').split(',').map(Number) : Array.from({ length: n }, (_, i) => +(i * D / n).toFixed(2));
    if (arg('debug') !== 'raw') { console.error('zcheck se lance avec --debug raw'); process.exit(2); }
    const c = await page.$('canvas'); let worst = 0;
    for (const t of times) {
      const fa = path.join(out, `z-a.png`), fb = path.join(out, `z-b.png`), fo = path.join(out, `zcheck-t${String(t).padStart(5, '0')}.png`);
      await page.evaluate(() => window.setNear(0.05)); await page.evaluate(t => window.renderAt(t, 1), t); await c.screenshot({ path: fa });
      await page.evaluate(() => window.setNear(0.0517)); await page.evaluate(t => window.renderAt(t, 1), t); await c.screenshot({ path: fb });
      const thr = "geq=lum='if(gt(lum(X\\,Y)\\,18)\\,255\\,0)'";
      const raw = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', fa, '-i', fb, '-filter_complex', `[0][1]blend=all_mode=difference,format=gray,${thr}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 28 }).stdout;
      let k = 0; for (const v of raw) if (v) k++;
      const pct = 100 * k / raw.length; worst = Math.max(worst, pct);
      const ov = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', fa, '-i', fb, '-filter_complex', `[0][1]blend=all_mode=difference,format=gray,${thr},dilation,dilation,format=gbrp,colorchannelmixer=rr=1:gg=0:bb=0:rg=0:rb=0:gr=0:gb=0:br=0:bg=0[m];[0]format=gbrp,eq=brightness=-0.15[base];[base][m]blend=all_mode=lighten`, fo]);
      if (ov.status) console.log(String(ov.stderr));
      console.log(`t = ${t} : ${k} pixel(s) en conflit (${pct.toFixed(3)} %) → ${fo}`);
    }
    for (const f of ['z-a.png', 'z-b.png']) fs.rmSync(path.join(out, f), { force: true });
    console.log(worst > 0.02 ? `\nz-fighting détecté (pire : ${worst.toFixed(3)} %) : regarde les zones rouges des images zcheck-*.png` : '\naucun z-fighting notable');
    process.exitCode = worst > 0.02 ? 1 : 0;
  } else if (mode === 'video') {
    const fps = +arg('fps', 30), from = +arg('from', 0), to = +arg('to', D), file = path.join(out, arg('out', 'film.mp4'));
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const c = await page.$('canvas'); const N = Math.round((to - from) * fps);
    for (let i = 0; i < N; i++) { await page.evaluate((t, n) => window.renderAt(t, n), from + i / fps, i === 0 ? settle : 1); ff.stdin.write(await c.screenshot({ type: 'png' })); if (i % fps === 0) process.stdout.write(`${(from + i / fps).toFixed(0)}s `); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(`\n${file}`);
  }
  await browser.close(); server.close();
}
