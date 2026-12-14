// Serveur local et rendu hors écran (Chrome sans affichage).
//   node outils/capture.mjs serve <lieu>                        → http://localhost:8790/lieux/<lieu>/
//   node outils/capture.mjs stills <lieu> --times 6,12 [--cam x,y,z,tx,ty,tz] [--w 1280 --h 720 --pr 1]
//   node outils/capture.mjs sheet <lieu> --n 12                  → planche contact
//   node outils/capture.mjs video <lieu> --fps 30 --w 1920 --h 1080 [--from 0 --to D]
// Options : --settle n (rendus par image fixe, convergence du TRAA, défaut 8) · --q haute|moyenne|basse · --webgl (repli WebGL2)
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
  page.on('pageerror', e => console.log('[page error]', e.message));
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  const cam = arg('cam'), settle = +arg('settle', 8), q = arg('q'); const t0 = Date.now();
  await page.goto(`http://localhost:${port}/lieux/${lieu}/?capture=1&w=${W}&h=${H}&pr=${PR}${cam ? '&cam=' + cam : ''}${q ? '&q=' + q : ''}${arg('debug') ? '&debug=' + arg('debug') : ''}${process.argv.includes('--webgl') || (process.platform === 'linux' && !process.env.GPU && !process.argv.includes('--webgpu')) ? '&webgl' : ''}`);
  await page.waitForFunction('window.ready === true', { timeout: 0, polling: 200 });
  console.log(`prêt en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const D = await page.evaluate('window.D');
  const shot = async (t, file) => { const s = Date.now(); await page.evaluate((t, n) => window.renderAt(t, n), t, settle); const c = await page.$('canvas'); await c.screenshot({ path: file }); return (Date.now() - s) / 1000; };
  if (mode === 'stills') {
    for (const t of arg('times', '0').split(',').map(Number)) { const f = path.join(out, `t${String(t).padStart(5, '0')}${cam ? '-cam' : ''}${arg('debug') ? '-' + arg('debug') : ''}.png`); const dt = await shot(t, f); console.log(`${f} (${dt.toFixed(1)} s)`); }
  } else if (mode === 'sheet') {
    const n = +arg('n', 12), files = [];
    for (let i = 0; i < n; i++) { const t = +(i * D / n).toFixed(2), f = path.join(out, `sheet-${i}.png`); await shot(t, f); files.push(f); process.stdout.write('.'); }
    const cols = 4, rows = Math.ceil(n / cols), sheet = path.join(out, 'sheet.png');
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', `${files.map((_, i) => `[${i}]scale=480:-1[s${i}]`).join(';')};${files.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${n}:layout=${files.map((_, i) => `${(i % cols)}*480_${Math.floor(i / cols)}*270`).join('|').replace(/(\d+)\*480/g, (m, a) => String(a * 480)).replace(/(\d+)\*270/g, (m, a) => String(a * 270))}`, sheet]);
    files.forEach(f => fs.rmSync(f)); console.log(`\n${sheet}`);
  } else if (mode === 'video') {
    const fps = +arg('fps', 30), from = +arg('from', 0), to = +arg('to', D), file = path.join(out, arg('out', 'film.mp4'));
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const c = await page.$('canvas'); const N = Math.round((to - from) * fps);
    for (let i = 0; i < N; i++) { await page.evaluate((t, n) => window.renderAt(t, n), from + i / fps, i === 0 ? settle : 1); ff.stdin.write(await c.screenshot({ type: 'png' })); if (i % fps === 0) process.stdout.write(`${(from + i / fps).toFixed(0)}s `); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(`\n${file}`);
  }
  await browser.close(); server.close();
}
