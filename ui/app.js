'use strict';
const $ = id => document.getElementById(id);
const PT = 25.4 / 72, PAGE = { w: 210, h: 297, top: 11, gap: 7 };
// 원본 한글 파일에서 읽은 값 (HWPUNIT → mm)
const DEF = { title: '', names: '', per: 1, font: '한컴 소망 B', titlePt: 20, namePt: 50, color: '#69D8AD', w: 194.93, h: 80.93, th: 22.99,
  sx: 1, sy: 1, printer: '', history: [], extraFonts: [] };
const COLORS = [['#69D8AD', '초록'], ['#7DB8EE', '파랑'], ['#F3A6B8', '분홍'], ['#F5CF63', '노랑'], ['#B9A3E6', '보라'], ['#B9C0BE', '회색'], ['', '배경 없음']];
let S = { ...DEF }, families = [], loaded = '', saveT;
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
const cx = document.createElement('canvas').getContext('2d');
const msg = (t, bad) => { $('msg').textContent = t || ''; $('msg').className = bad ? 'bad' : ''; };
const people = () => S.names.split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
const light = c => '#' + [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(v + (255 - v) * 2 / 3).toString(16).padStart(2, '0'); }).join('');
const stack = () => (loaded ? `"${loaded}",` : '') + `"${S.font.replace(/["\\]/g, '')}","Malgun Gothic","Noto Sans CJK KR",sans-serif`;

// 한글처럼 띄어쓰기를 반 글자 폭으로 두고, 칸을 넘으면 자간(-5%까지) → 글자 크기 순으로 줄인다
function fit(text, size, max, bold) {
  cx.font = `${bold ? 'bold ' : ''}200px ${stack()}`;
  const m = cx.measureText(text), ref = cx.measureText('한'), sp = cx.measureText(' ').width / 200;
  const n = [...text].length, spaces = text.split(' ').length - 1, ws = .5 - sp, em = m.width / 200 + spaces * ws;
  let ls = 0;
  if (em * size > max) { ls = Math.max(-.05, (max / size - em) / n); const w = em + n * ls; if (w * size > max + 1e-6) size = max / w; }
  return { size, ls: ls * size, ws: ws * size, mid: (ref.actualBoundingBoxAscent - ref.actualBoundingBoxDescent) / 400 * size };
}
function text(g, s, x, y, size, max, bold) {
  if (!s) return;
  const f = fit(s, size, max, bold);
  g.append(el('text', { x: x + f.ls / 2, y: y + f.mid, 'text-anchor': 'middle', 'font-size': f.size, 'font-weight': bold ? 700 : 400, 'letter-spacing': f.ls, 'word-spacing': f.ws, 'text-rendering': 'geometricPrecision', style: `font-family:${stack()}` }, s));
}
function card(x, y, name, dim) {
  const g = el('g', dim ? { opacity: .3 } : {}), { w, h, th } = S;
  if (th > 0 && S.color) g.append(el('rect', { x, y, width: w, height: th, fill: 'url(#grad)' }));
  if (th > 0) g.append(el('line', { x1: x, x2: x + w, y1: y + th, y2: y + th, stroke: S.color || '#000', 'stroke-width': .12 }));
  g.append(el('rect', { x, y, width: w, height: h, fill: 'none', stroke: '#000', 'stroke-width': .12 }));
  if (th > 0) text(g, dim && !S.title ? '행사명' : S.title.trim(), x + w / 2, y + th / 2, S.titlePt * PT, w - 3.6, true);
  text(g, name, x + w / 2, y + th + (h - th) / 2, S.namePt * PT, w - 3.6, false);
  return g;
}
function render() {
  const ps = people(), list = ps.flatMap(p => Array(S.per).fill(p)), dim = !list.length;
  const max = Math.max(1, Math.floor((PAGE.h - PAGE.top - 5 + PAGE.gap) / (S.h + PAGE.gap)));
  const n = S.per === 2 ? Math.min(2, max) : max; // 앞뒤용은 한 사람의 앞뒤만 A4 한 장에 담는다
  const items = dim ? Array(S.per).fill('이름 직위') : list, out = [];
  for (let i = 0; i < items.length; i += n) {
    const svg = el('svg', { viewBox: `0 0 ${PAGE.w} ${PAGE.h}` });
    if (S.color) { const d = el('defs'), gr = el('linearGradient', { id: 'grad', x1: 0, y1: 0, x2: 0, y2: 1 }); gr.append(el('stop', { offset: 0, 'stop-color': light(S.color) }), el('stop', { offset: 1, 'stop-color': S.color })); d.append(gr); svg.append(d); }
    const g = el('g', { transform: `translate(${PAGE.w / 2 * (1 - S.sx)} ${PAGE.top * (1 - S.sy)}) scale(${S.sx} ${S.sy})` });
    items.slice(i, i + n).forEach((p, k) => g.append(card((PAGE.w - S.w) / 2, PAGE.top + k * (S.h + PAGE.gap), p, dim)));
    svg.append(g); const d = document.createElement('div'); d.className = 'page'; d.append(svg); out.push(d);
  }
  $('pages').replaceChildren(...out);
  $('count').textContent = ps.length ? `${ps.length}명 · A4 ${out.length}장` : '';
  for (const b of ['print', 'first', 'dialog', 'pdf']) $(b).disabled = dim;
  $('calState').textContent = S.sx === 1 && S.sy === 1 ? '지금은 보정하지 않습니다.' : `보정 중: 가로 ${(S.sx * 100).toFixed(1)}%, 세로 ${(S.sy * 100).toFixed(1)}%`;
  clearTimeout(saveT); saveT = setTimeout(() => api.save(S), 400);
}
async function useFont() {
  loaded = '';
  try {
    const b = await api.fontBytes(S.font);
    if (b) { const a = 'np' + Date.now(), f = new FontFace(a, b); await f.load(); document.fonts.add(f); loaded = a; }
  } catch { /* 브라우저가 거부한 글꼴은 윈도우에 설치된 이름으로 표시 */ }
  render();
}
async function loadFonts() {
  families = await api.fonts(S.extraFonts);
  const has = families.includes(S.font);
  $('font').replaceChildren(...(has ? [] : [new Option(`${S.font} (이 PC에 없음)`, S.font)]), ...families.map(f => new Option(f, f)));
  $('font').value = S.font;
  msg(has ? '' : `'${S.font}' 글꼴을 찾지 못해 다른 글꼴로 보입니다. 목록에서 고르거나 글꼴 파일을 추가하세요.`, true);
  await useFont();
}
function drawHistory() {
  $('history').replaceChildren(new Option(S.history.length ? '불러오기' : '아직 없음', ''), ...S.history.map((h, i) => new Option(`${h.date} ${h.title || '(행사명 없음)'}`, i)));
  if (S.history.length) $('history').append(new Option('목록 모두 지우기', 'clear'));
}
function remember() {
  const d = new Date(), date = `${d.getMonth() + 1}/${d.getDate()}`;
  S.history = [{ date, title: S.title, names: S.names }, ...S.history.filter(h => h.title !== S.title || h.names !== S.names)].slice(0, 30);
  drawHistory(); api.save(S);
}
function drawColors() {
  const bs = COLORS.map(([c, n]) => { const b = document.createElement('button'); b.type = 'button'; b.title = n; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', S.color === c); b.style.background = c ? `linear-gradient(${light(c)},${c})` : '#fff'; b.onclick = () => { S.color = c; drawColors(); render(); }; return b; });
  const i = document.createElement('input'); i.type = 'color'; i.title = '다른 색 고르기'; i.value = S.color || '#ffffff'; i.oninput = () => { S.color = i.value; render(); }; i.onchange = drawColors;
  $('colors').replaceChildren(...bs, i);
}
function fill() { for (const k of ['title', 'names', 'per', 'titlePt', 'namePt', 'w', 'h', 'th']) $(k).value = S[k]; }
async function doPrint(o) {
  msg('프린터로 보내는 중입니다.'); $('print').disabled = true;
  document.body.classList.toggle('first', !!o.first);
  const r = await api.print({ printer: S.printer, copies: +$('copies').value || 1, ...o });
  document.body.classList.remove('first'); $('print').disabled = false;
  if (r.ok) { remember(); msg('인쇄를 보냈습니다. 종이가 안 나오면 [인쇄 창 열기]로 다시 해 보세요.'); }
  else if (/cancel/i.test(r.why || '')) msg('인쇄를 취소했습니다.');
  else msg('인쇄하지 못했습니다. 프린터가 켜져 있는지 확인하거나 [인쇄 창 열기]를 눌러 보세요.', true);
}
(async () => {
  const d = await api.load(); if (d) S = { ...DEF, ...d };
  fill(); drawColors(); drawHistory(); render();
  $('title').oninput = e => { S.title = e.target.value; render(); };
  $('names').oninput = e => { S.names = e.target.value; render(); };
  $('per').onchange = e => { S.per = +e.target.value; render(); };
  for (const k of ['titlePt', 'namePt', 'w', 'h', 'th']) {
    $(k).oninput = e => { const v = parseFloat(e.target.value); if (v >= +e.target.min && v <= +e.target.max && !(k === 'th' && v >= S.h) && !(k === 'h' && v <= S.th)) { S[k] = v; render(); } };
    $(k).onchange = e => { e.target.value = S[k]; };
  }
  $('font').onchange = e => { S.font = e.target.value; msg(''); useFont(); };
  $('addFont').onclick = async () => { const r = await api.pickFont(); if (!r) return; if (r.error) return msg(r.error, true); S.extraFonts = [...new Set([...S.extraFonts, r.file])]; S.font = r.family; await loadFonts(); };
  $('resetSize').onclick = () => { S.w = DEF.w; S.h = DEF.h; S.th = DEF.th; fill(); render(); };
  $('history').onchange = e => {
    const v = e.target.value; e.target.value = '';
    if (v === 'clear') { S.history = []; drawHistory(); render(); } else if (v !== '') { S.title = S.history[v].title; S.names = S.history[v].names; fill(); render(); }
  };
  $('applyCal').onclick = () => {
    const a = parseFloat($('mw').value), b = parseFloat($('mh').value);
    if (!a && !b) return msg('잰 길이를 적어 주세요.', true);
    const nx = a ? S.sx * S.w / a : S.sx, ny = b ? S.sy * S.h / b : S.sy;
    if (![nx, ny].every(v => v > .9 && v < 1.1)) return msg('잰 길이가 명패 크기와 너무 다릅니다. 단위(mm)를 확인해 주세요.', true);
    S.sx = nx; S.sy = ny; $('mw').value = $('mh').value = ''; msg('보정을 적용했습니다.'); render();
  };
  $('clearCal').onclick = () => { S.sx = S.sy = 1; msg('보정을 지웠습니다.'); render(); };
  $('printer').onchange = e => { S.printer = e.target.value; render(); };
  $('print').onclick = () => doPrint({}); $('first').onclick = () => doPrint({ first: true, copies: 1 }); $('dialog').onclick = () => doPrint({ dialog: true });
  $('pdf').onclick = async () => { const r = await api.pdf(`명패 ${S.title}`); if (r.ok) { remember(); msg('PDF를 저장했습니다.'); } else if (r.error) msg(r.error, true); };
  const ps = await api.printers();
  $('printer').replaceChildren(...(ps.length ? ps.map(p => new Option(p.label, p.name)) : [new Option('설치된 프린터 없음', '')]));
  if (!ps.some(p => p.name === S.printer)) S.printer = (ps.find(p => p.def) || ps[0] || {}).name || '';
  $('printer').value = S.printer;
  $('ver').textContent = `버전 ${await api.version()}`;
  $('update').onclick = async () => { msg('새 버전이 있는지 확인하고 있습니다.'); const r = await api.update(true); msg(r.text, r.bad); };
  await loadFonts(); document.body.dataset.ready = 1;
  const u = await api.update(false); if (u.text) msg(u.text, u.bad);
})();
