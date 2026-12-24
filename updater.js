// GitHub 릴리스에서 새 버전을 찾아 내려받고 설치한다.
const { app, dialog, net } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const REPO = 'skonT151216/skon-nameplate';
const skipFile = () => path.join(app.getPath('userData'), 'skip-version.txt');
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
// 배포 전 시험용: 옛 버전인 척하고 묻지 않고 업데이트한다
const TEST = process.argv.includes('--updatetest');
const current = () => TEST ? '0.0.1' : app.getVersion();
const log = t => { try { const f = path.join(app.getPath('userData'), 'update.log'); if (fs.existsSync(f) && fs.statSync(f).size > 100000) fs.unlinkSync(f); fs.appendFileSync(f, `${new Date().toISOString()} ${t}\n`); } catch {} };
let busy = false;

async function latest() {
  const sig = () => AbortSignal.timeout(15000);
  try {
    if (TEST) throw new Error('시험: 조회가 막힌 것으로 침');
    const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal: sig() });
    if (r.ok) return await r.json();
    log('api ' + r.status);
  } catch (e) { log('api ' + e.message); }
  // 학교처럼 여러 PC가 인터넷 주소 하나를 같이 쓰면 API가 막힐 수 있어, 릴리스 페이지 주소에서 버전을 읽는다
  const to = await new Promise((ok, no) => {
    const q = net.request({ url: `https://github.com/${REPO}/releases/latest`, redirect: 'manual' });
    const t = setTimeout(() => { no(new Error('page timeout')); q.abort(); }, 15000);
    q.on('redirect', (_s, _m, u) => { clearTimeout(t); ok(u); q.abort(); });
    q.on('response', r => { clearTimeout(t); no(new Error('page ' + r.statusCode)); });
    q.on('error', e => { clearTimeout(t); no(e); });
    q.end();
  });
  const m = /\/releases\/tag\/v(\d+\.\d+\.\d+)$/.exec(to); if (!m) throw new Error('page ' + to);
  const name = `Nameplate-Setup-${m[1]}.exe`;
  return { tag_name: 'v' + m[1], body: '', assets: [{ name, browser_download_url: `https://github.com/${REPO}/releases/download/v${m[1]}/${name}` }] };
}

async function check(win, manual) {
  if (busy) return { text: '이미 업데이트를 진행하고 있습니다.' };
  if (!manual && (!app.isPackaged || process.argv.includes('--selftest'))) return {};
  busy = true;
  try {
    const rel = await latest(), v = String(rel.tag_name || '').replace(/^v/, '');
    if (!/^\d+\.\d+\.\d+$/.test(v) || !newer(v, current())) return manual ? { text: '최신 버전을 쓰고 있습니다.' } : {};
    if (!manual && !TEST) { try { if (fs.readFileSync(skipFile(), 'utf8') === v) return {}; } catch {} }
    const a = (rel.assets || []).find(x => x.name === `Nameplate-Setup-${v}.exe`);
    if (!a || !a.browser_download_url.startsWith(`https://github.com/${REPO}/releases/download/`)) throw new Error('no asset');
    const { response } = TEST ? { response: 0 } : await dialog.showMessageBox(win, { type: 'info', title: '업데이트', message: `새 버전 ${v}이 있습니다. (지금 버전 ${app.getVersion()})`,
      detail: String(rel.body || '').slice(0, 1500) + '\n\n지금 업데이트하면 프로그램이 잠시 닫혔다가 다시 열립니다.', buttons: ['지금 업데이트', '나중에'], defaultId: 0, cancelId: 1, noLink: true });
    if (response !== 0) { fs.writeFileSync(skipFile(), v); return {}; }
    return await install(win, a);
  } catch (e) { log('check ' + e.message); return manual ? { text: '업데이트를 확인하지 못했습니다. 인터넷 연결을 확인해 주세요.', bad: true } : {}; }
  finally { busy = false; if (!win.isDestroyed()) win.setProgressBar(-1); }
}
// GitHub 내려받기 서버가 가끔 거절하므로 간격을 두고 다시 시도한다
async function download(url) {
  let why;
  for (let i = 0; i < 5; i++) {
    if (i) await new Promise(r => setTimeout(r, 2000 * i));
    try {
      const r = await net.fetch(url, { credentials: 'omit', cache: 'no-store' });
      if (r.ok) return r;
      why = 'HTTP ' + r.status;
    } catch (e) { why = e.message; }
    log(`download try ${i + 1}: ${why}`);
  }
  throw new Error(why);
}
async function install(win, a) {
  const dir = fs.mkdtempSync(path.join(app.getPath('temp'), 'nameplate-')), file = path.join(dir, a.name);
  try {
    const r = await download(a.browser_download_url);
    const size = a.size || +r.headers.get('content-length') || 0;
    const h = crypto.createHash('sha256'), out = await fs.promises.open(file, 'w'); let n = 0;
    try { for await (const c of r.body) { await out.write(c); h.update(c); n += c.length; if (size) win.setProgressBar(Math.min(1, n / size)); } } finally { await out.close(); }
    // GitHub가 알려 준 크기·지문과 다르면 설치하지 않는다
    if ((size && n !== size) || n < 1e7 || (a.digest && a.digest !== 'sha256:' + h.digest('hex'))) throw new Error('mismatch');
  } catch (e) { log('download ' + e.message); return { text: '새 버전을 내려받지 못했습니다. 잠시 뒤 다시 해 주세요.', bad: true }; }
  try {
    await new Promise((ok, no) => { const c = spawn(file, ['/S', '/RELAUNCH'], { detached: true, stdio: 'ignore' }); c.once('error', no); c.once('spawn', () => { c.unref(); ok(); }); });
  } catch (e) { log('spawn ' + e.message); return { text: '설치 파일을 실행하지 못했습니다. 보안 프로그램이 막았을 수 있습니다.', bad: true }; }
  log('installing ' + a.name);
  setTimeout(() => app.quit(), 300);
  return { text: '설치하고 있습니다. 곧 다시 열립니다.' };
}
module.exports = { check, newer };
