// 배포 전 자동 시험: Nameplate.exe --selftest 결과폴더  (NP_PRINTER가 있으면 실제 인쇄까지)
const { app } = require('electron'), fs = require('fs'), path = require('path');
const wait = ms => new Promise(r => setTimeout(r, ms));
exports.run = async (win, dir) => {
  const R = { version: app.getVersion(), platform: process.platform };
  try {
    fs.mkdirSync(dir, { recursive: true });
    const x = c => win.webContents.executeJavaScript(c, true);
    if (win.webContents.isLoading()) await new Promise(r => win.webContents.once('did-finish-load', r));
    for (let i = 0; i < 120 && !(await x('document.body.dataset.ready')); i++) await wait(500);
    await x(`$('title').value='2027학년도 시험 행사';$('names').value='홍길동 학부모회 회장\\n김하나 2학년 부회장\\n이두리 3학년 부회장\\n박세찬 학교운영위원회 부위원장';for(const k of ['title','names'])$(k).oninput({target:$(k)});if(!families.includes(S.font)){S.font=families.find(f=>f==='맑은 고딕')||families[0];}$('font').value=S.font;useFont()`);
    await wait(1000);
    R.fonts = await x('families.length'); R.font = await x('S.font'); R.fontLoaded = !!(await x('loaded'));
    R.pages = await x(`document.querySelectorAll('.page').length`);
    fs.writeFileSync(path.join(dir, 'screen.png'), (await win.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(dir, 'pdf.pdf'), await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } }));
    if (process.env.NP_PRINTER) { R.print = await x(`api.print({printer:${JSON.stringify(process.env.NP_PRINTER)}})`); await wait(8000); }
    R.ok = R.pages === 2 && R.fonts > 0;
  } catch (e) { R.ok = false; R.error = String(e && e.stack || e); }
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(R, null, 1));
  app.exit(R.ok ? 0 : 1);
};
