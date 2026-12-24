// 윈도우 글꼴 폴더와 한글(한컴오피스) 폴더에서 한글 글꼴을 찾는다.
const fs = require('fs'), fsp = fs.promises, path = require('path');

function roots() {
  if (process.platform !== 'win32') return ['/usr/share/fonts', '/Library/Fonts', '/System/Library/Fonts'];
  const e = process.env, out = [path.join(e.WINDIR || 'C:\\Windows', 'Fonts')];
  if (e.LOCALAPPDATA) out.push(path.join(e.LOCALAPPDATA, 'Microsoft', 'Windows', 'Fonts'));
  for (const p of new Set([e['ProgramFiles(x86)'], e.ProgramFiles, e.ProgramW6432, 'C:\\'])) {
    if (!p) continue;
    try { for (const d of fs.readdirSync(p)) if (/^(hnc|hancom)/i.test(d)) out.push(path.join(p, d)); } catch {}
  }
  return out;
}
async function walk(dir, out, depth = 0) {
  let es; try { es = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of es) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (depth < 8) await walk(p, out, depth + 1); }
    else if (/\.(ttf|otf|ttc)$/i.test(e.name)) out.push(p);
  }
}
async function rd(fh, pos, len) {
  const b = Buffer.alloc(len); const { bytesRead } = await fh.read(b, 0, len, pos);
  if (bytesRead < len) throw new Error('short'); return b;
}
async function tables(fh, off) {
  const h = await rd(fh, off, 12), n = h.readUInt16BE(4), d = await rd(fh, off + 12, n * 16), t = [];
  for (let i = 0; i < n; i++) t.push({ tag: d.toString('latin1', i * 16, i * 16 + 4), sum: d.readUInt32BE(i * 16 + 4), off: d.readUInt32BE(i * 16 + 8), len: d.readUInt32BE(i * 16 + 12) });
  return { sig: h.readUInt32BE(0), t };
}
async function offsets(fh) {
  const h = await rd(fh, 0, 12);
  if (h.toString('latin1', 0, 4) !== 'ttcf') return [0];
  const n = h.readUInt32BE(8), o = await rd(fh, 12, n * 4);
  return Array.from({ length: n }, (_, i) => o.readUInt32BE(i * 4));
}
async function info(file) {
  const fh = await fsp.open(file, 'r'), res = [];
  try {
    const os = await offsets(fh);
    for (let i = 0; i < os.length; i++) {
      const { t } = await tables(fh, os[i]);
      const nt = t.find(x => x.tag === 'name'); if (!nt) continue;
      const b = await rd(fh, nt.off, nt.len), cnt = b.readUInt16BE(2), so = b.readUInt16BE(4);
      let ko = '', en = '', style = '';
      for (let k = 0; k < cnt; k++) {
        const r = 6 + k * 12; if (b.readUInt16BE(r) !== 3) continue;
        const lang = b.readUInt16BE(r + 4), id = b.readUInt16BE(r + 6), l = b.readUInt16BE(r + 8), o = so + b.readUInt16BE(r + 10);
        if (id !== 1 && id !== 2) continue;
        if (o + l > b.length || l % 2) continue;
        const s = Buffer.from(b.subarray(o, o + l)).swap16().toString('utf16le').replace(/\0/g, '').trim();
        if (id === 1) { if (lang === 0x412) ko = s; else if (lang === 0x409 || !en) en = s; }
        else if (lang === 0x409) style = s;
      }
      let kor = /[가-힣]/.test(ko);
      const o2 = t.find(x => x.tag === 'OS/2');
      if (!kor && o2 && o2.len >= 86) { const c = (await rd(fh, o2.off + 78, 4)).readUInt32BE(0); kor = !!(c & (1 << 19)) || !!(c & (1 << 21)); }
      const family = ko || en;
      if (kor && family && !family.startsWith('@')) res.push({ family, en, style, file, index: i });
    }
  } finally { await fh.close(); }
  return res;
}
let cache = null;
async function list(extra = []) {
  if (!cache) {
    const files = []; for (const r of new Set(roots())) await walk(r, files);
    cache = [];
    for (const f of files) { try { cache.push(...await info(f)); } catch {} }
  }
  const all = [...cache];
  for (const f of extra) { try { all.push(...await info(f)); } catch {} }
  const m = new Map(), rank = s => /^(regular|normal|보통)$/i.test(s) || !s ? 0 : /bold|italic/i.test(s) ? 2 : 1;
  for (const f of all) { const p = m.get(f.family); if (!p || rank(f.style) < rank(p.style)) m.set(f.family, f); }
  return [...m.values()].sort((a, b) => a.family.localeCompare(b.family, 'ko'));
}
// 글꼴 하나를 독립된 TTF/OTF 바이트로 돌려준다 (TTC 묶음이면 풀어서)
async function bytes(f) {
  const fh = await fsp.open(f.file, 'r');
  try {
    const os = await offsets(fh);
    if (os.length === 1 && os[0] === 0) return await fsp.readFile(f.file);
    const { sig, t } = await tables(fh, os[f.index]);
    const n = t.length, sel = Math.floor(Math.log2(n)), sr = 16 << sel;
    const head = Buffer.alloc(12 + n * 16);
    head.writeUInt32BE(sig, 0); head.writeUInt16BE(n, 4); head.writeUInt16BE(sr, 6); head.writeUInt16BE(sel, 8); head.writeUInt16BE(n * 16 - sr, 10);
    const parts = [head]; let pos = head.length;
    for (let i = 0; i < n; i++) {
      const x = t[i], r = 12 + i * 16, pad = (4 - x.len % 4) % 4;
      head.write(x.tag, r, 'latin1'); head.writeUInt32BE(x.sum, r + 4); head.writeUInt32BE(pos, r + 8); head.writeUInt32BE(x.len, r + 12);
      parts.push(await rd(fh, x.off, x.len), Buffer.alloc(pad)); pos += x.len + pad;
    }
    return Buffer.concat(parts);
  } finally { await fh.close(); }
}
module.exports = { list, bytes, info };
