// GitHub 릴리스에서 새 버전을 찾아 내려받고 설치한다.
const { app, dialog, net } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const REPO = 'skonT151216/skon-nameplate';
const skipFile = () => path.join(app.getPath('userData'), 'skip-version.txt');
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
// 배포 전 시험용: 옛 버전인 척하고 묻지 않고 업데이트한다
const TEST = process.argv.includes('--updatetest');
const current = () => TEST ? '0.0.1' : app.getVersion();
let busy = false;

async function check(win, manual) {
  if (busy) return { text: '이미 업데이트를 진행하고 있습니다.' };
  if (!manual && (!app.isPackaged || process.argv.includes('--selftest'))) return {};
  busy = true;
  try {
    const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const rel = await r.json(), v = String(rel.tag_name || '').replace(/^v/, '');
    if (!/^\d+\.\d+\.\d+$/.test(v) || !newer(v, current())) return manual ? { text: '최신 버전을 쓰고 있습니다.' } : {};
    if (!manual && !TEST) { try { if (fs.readFileSync(skipFile(), 'utf8') === v) return {}; } catch {} }
    const a = (rel.assets || []).find(x => x.name === `Nameplate-Setup-${v}.exe`);
    if (!a || !a.browser_download_url.startsWith(`https://github.com/${REPO}/releases/download/`)) throw new Error('no asset');
    const { response } = TEST ? { response: 0 } : await dialog.showMessageBox(win, { type: 'info', title: '업데이트', message: `새 버전 ${v}이 있습니다. (지금 버전 ${app.getVersion()})`,
      detail: String(rel.body || '').slice(0, 1500) + '\n\n지금 업데이트하면 프로그램이 잠시 닫혔다가 다시 열립니다.', buttons: ['지금 업데이트', '나중에'], defaultId: 0, cancelId: 1, noLink: true });
    if (response !== 0) { fs.writeFileSync(skipFile(), v); return {}; }
    return await install(win, a);
  } catch { return manual ? { text: '업데이트를 확인하지 못했습니다. 인터넷 연결을 확인해 주세요.', bad: true } : {}; }
  finally { busy = false; if (!win.isDestroyed()) win.setProgressBar(-1); }
}
async function install(win, a) {
  const dir = fs.mkdtempSync(path.join(app.getPath('temp'), 'nameplate-')), file = path.join(dir, a.name);
  try {
    const r = await net.fetch(a.browser_download_url); if (!r.ok) throw new Error('HTTP ' + r.status);
    const h = crypto.createHash('sha256'), out = await fs.promises.open(file, 'w'); let n = 0;
    try { for await (const c of r.body) { await out.write(c); h.update(c); n += c.length; win.setProgressBar(Math.min(1, n / a.size)); } } finally { await out.close(); }
    // GitHub가 알려 준 크기·지문과 다르면 설치하지 않는다
    if (n !== a.size || (a.digest && a.digest !== 'sha256:' + h.digest('hex'))) throw new Error('mismatch');
  } catch { return { text: '새 버전을 내려받지 못했습니다. 잠시 뒤 다시 해 주세요.', bad: true }; }
  spawn(file, ['/S', '/RELAUNCH'], { detached: true, stdio: 'ignore' }).unref();
  setTimeout(() => app.quit(), 300);
  return { text: '설치하고 있습니다. 곧 다시 열립니다.' };
}
module.exports = { check, newer };
