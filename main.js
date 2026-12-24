const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const fs = require('fs'), path = require('path'), fonts = require('./fonts'), updater = require('./updater');
let win, fontList = [];
// 접속 정보(User-Agent)에 한글 프로그램 이름이 섞이면 GitHub 내려받기 서버가 HTTP 400으로 거절한다
app.userAgentFallback = `SkonNameplate/${app.getVersion()}`;
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
const store = () => path.join(app.getPath('userData'), 'data.json');
// vendor_id 9 = 윈도우 표준 A4(DMPAPER_A4). 크기만 넘기면 '사용자 정의 용지'가 되어 복합기가 용지를 기다리며 멈춘다.
const A4 = { name: 'ISO_A4', custom_display_name: 'A4', vendor_id: process.platform === 'win32' ? '9' : '', width_microns: 210000, height_microns: 297000,
  imageable_area_left_microns: 0, imageable_area_bottom_microns: 0, imageable_area_right_microns: 210000, imageable_area_top_microns: 297000 };

function create() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({ width: 1240, height: 860, minWidth: 940, minHeight: 620, show: false, title: '명패 만들기', backgroundColor: '#e9eceb',
    icon: path.join(__dirname, 'build', 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true } });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
}
ipcMain.handle('version', () => app.getVersion());
ipcMain.handle('load', () => { try { return JSON.parse(fs.readFileSync(store(), 'utf8')); } catch { return null; } });
ipcMain.handle('save', (_e, d) => { const t = store() + '.tmp'; fs.writeFileSync(t, JSON.stringify(d)); fs.renameSync(t, store()); });
ipcMain.handle('fonts', async (_e, extra) => { fontList = await fonts.list(extra || []); return fontList.map(f => f.family); });
ipcMain.handle('fontBytes', async (_e, fam) => { const f = fontList.find(x => x.family === fam); return f ? fonts.bytes(f) : null; });
ipcMain.handle('pickFont', async () => {
  const r = await dialog.showOpenDialog(win, { title: '글꼴 파일 선택', filters: [{ name: '글꼴 파일', extensions: ['ttf', 'otf', 'ttc'] }], properties: ['openFile'] });
  if (r.canceled) return null;
  try { const i = await fonts.info(r.filePaths[0]); return i.length ? { file: r.filePaths[0], family: i[0].family } : { error: '한글이 들어 있는 글꼴이 아닙니다.' }; }
  catch { return { error: '글꼴 파일을 읽을 수 없습니다.' }; }
});
ipcMain.handle('printers', async () => (await win.webContents.getPrintersAsync()).map(p => ({ name: p.name, label: p.displayName || p.name, def: !!p.isDefault })));
ipcMain.handle('print', (_e, o) => new Promise(res => {
  // 창 없이 바로 보내면(silent) 학교 복합기에서 작업이 '알 수 없는 상태'로 멈춘다. 늘 윈도우 인쇄 창을 거치고, silent는 자동 시험에서만 쓴다.
  // 여백 없음 + 100% 배율 고정: 프린터 설정이 크기를 바꾸지 못하게 한다
  win.webContents.print({ silent: !!o.silent, deviceName: o.printer || undefined, printBackground: true, color: true,
    landscape: false, margins: { marginType: 'none' }, scaleFactor: 100, mediaSize: A4 }, (ok, why) => res({ ok, why }));
}));
ipcMain.handle('pdf', async (_e, name) => {
  let file = process.env.NP_TEST_PDF;
  if (!file) {
    const r = await dialog.showSaveDialog(win, { title: 'PDF로 저장', defaultPath: path.join(app.getPath('documents'), name.replace(/[\\/:*?"<>|]/g, ' ').trim() + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled) return { canceled: true }; file = r.filePath;
  }
  try {
    fs.writeFileSync(file, await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } }));
    if (!process.env.NP_TEST_PDF) shell.showItemInFolder(file);
    return { ok: true };
  } catch (e) { return { error: e.code === 'EBUSY' || e.code === 'EPERM' ? '같은 이름의 PDF가 열려 있습니다. 닫고 다시 저장해 주세요.' : e.message }; }
});
ipcMain.handle('update', (_e, manual) => updater.check(win, !!manual));
app.whenReady().then(() => {
  create();
  const i = process.argv.indexOf('--selftest');
  if (i > 0) require('./selftest').run(win, process.argv[i + 1]);
});
app.on('window-all-closed', () => app.quit());
