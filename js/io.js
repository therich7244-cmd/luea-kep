// นำเข้า / ส่งออก: Excel, CSV และไฟล์สำรอง JSON (เข้ารหัสได้)
'use strict';
const stamp = () => today();
const inClaude = () => !!self.claude?.use;
// บันทึกไฟล์ลงเครื่อง คืน true เมื่อส่งไฟล์แล้ว, false เมื่อผู้ใช้ยกเลิก
async function saveFile(name, data, mime) {
  if (inClaude()) { // เมื่อเปิดดูเป็นตัวอย่างใน Claude ต้องขอผ่านระบบของ Claude
    const d = await self.claude.use('downloads');
    if (!d) { toast('หน้าตัวอย่างนี้บันทึกไฟล์ไม่ได้ ใช้ได้เมื่อเปิดแอพจริง', { bad: true }); return false; }
    try { await d.save({ filename: name, data: new Blob([data], { type: mime }) }); return true; }
    catch (e) { if (e?.code !== 'declined') toast('บันทึกไฟล์ไม่สำเร็จ ลองอีกครั้ง', { bad: true }); return false; }
  }
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type: mime }));
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 6e4);
  return true;
}

// ---------- ตารางรายการ ----------
const HEAD = ['วันที่', 'ประเภท', 'หมวดหมู่', 'จำนวนเงิน', 'กระเป๋า', 'โอนไปที่', 'บันทึก', 'ไม่นับในรายงาน', 'สกุลเงิน', 'ยอดสกุลเดิม'];
const rowsOf = list => list.map(t => [t.date, TYPES[t.type], catOf(t).name, t.amt / 100, walOf(t.wid).name, t.type === 'transfer' ? walOf(t.wid2).name : '', t.note || '', t.noReport ? 'ใช่' : '', t.fx?.c || '', t.fx ? t.fx.a / 100 : '']);
// ข้อความที่ขึ้นต้นด้วย = + - @ อาจถูกโปรแกรมตารางตีความเป็นสูตร จึงใส่ ' นำหน้า
const safeCell = v => typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
const toCSV = rows => '\ufeff' + rows.map(r => r.map(v => { const s = String(safeCell(v)); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
const exportCSV = list => saveFile(`${APP.id}-${stamp()}.csv`, toCSV([HEAD, ...rowsOf(list)]), 'text/csv;charset=utf-8');

// ---------- เขียน .xlsx (ไม่พึ่งไลบรารีใหญ่ ใช้เพียงตัวบีบอัด zip) ----------
const xesc = v => String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const colName = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
const serial = s => { const [y, m, d] = s.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5); };
function makeXLSX(sheets) {
  const f = {}, H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const put = (n, s) => { f[n] = fflate.strToU8(H + s); };
  put('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  put('_rels/.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  put('xl/workbook.xml', `<workbook xmlns="${NS}" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${xesc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  put('xl/_rels/workbook.xml.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`);
  // สไตล์: 0 ปกติ, 1 หัวตาราง, 2 วันที่, 3 จำนวนเงิน
  put('xl/styles.xml', `<styleSheet xmlns="${NS}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B5D3F"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf fontId="0"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf fontId="0" numFmtId="164" applyNumberFormat="1"/><xf fontId="0" numFmtId="4" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  sheets.forEach((s, i) => {
    const cell = (v, r, c) => {
      const ref = colName(c) + (r + 1);
      if (v === '' || v == null) return '';
      if (r === 0) return `<c r="${ref}" s="1" t="inlineStr"><is><t>${xesc(v)}</t></is></c>`;
      if (typeof v === 'number') return `<c r="${ref}"${(s.int || []).includes(c) ? '' : ' s="3"'}><v>${v}</v></c>`;
      if (isISO(v)) return `<c r="${ref}" s="2"><v>${serial(v)}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;
    };
    const last = colName(s.rows[0].length - 1) + s.rows.length;
    put(`xl/worksheets/sheet${i + 1}.xml`, `<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.w.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${s.rows.map((r, y) => `<row r="${y + 1}">${r.map((v, c) => cell(v, y, c)).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`);
  });
  return fflate.zipSync(f, { level: 6 });
}
function exportXLSX(list) {
  const ok = list.filter(counted), months = [...groupBy(ok, t => t.date.slice(0, 7))].sort((a, b) => a[0] < b[0] ? 1 : -1);
  const cats = [...groupBy(ok, t => t.type + '|' + t.cid)].map(([, a]) => [TYPES[a[0].type], catOf(a[0]).name, sum(a, t => t.amt) / 100, a.length]).sort((a, b) => a[0] === b[0] ? b[2] - a[2] : a[0] < b[0] ? 1 : -1);
  const bal = balances();
  return saveFile(`${APP.id}-${stamp()}.xlsx`, makeXLSX([
    { name: 'รายการ', w: [13, 11, 26, 14, 20, 20, 40, 16, 12, 14], rows: [HEAD, ...rowsOf(list)] },
    { name: 'สรุปรายเดือน', w: [26, 16, 16, 16], rows: [['เดือน', 'รายรับ', 'รายจ่าย', 'คงเหลือ'], ...months.map(([m, a]) => { const t = totals(a); return [`${MONTH[+m.slice(5) - 1]} ${yr(+m.slice(0, 4))}`, t.inc / 100, t.exp / 100, t.net / 100]; })] },
    { name: 'สรุปตามหมวด', w: [12, 28, 16, 14], int: [3], rows: [['ประเภท', 'หมวดหมู่', 'ยอดรวม', 'จำนวนรายการ'], ...cats] },
    { name: 'กระเป๋า', w: [24, 18, 16], rows: [['กระเป๋า', 'ชนิด', 'ยอดคงเหลือวันนี้'], ...wallets(true).map(w => [w.name, KINDS[w.kind]?.[0] || '', bal.get(w.id) / 100])] },
  ]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

// ---------- อ่านไฟล์ตาราง ----------
function parseCSV(text) {
  text = text.replace(/^\ufeff/, '');
  const head = text.slice(0, 2000).split(/\r?\n/)[0], count = c => head.split(c).length;
  const sep = [',', ';', '\t'].sort((a, b) => count(b) - count(a))[0], rows = []; let r = [], v = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; }
    else if (c === '"' && v === '') q = true;
    else if (c === sep) { r.push(v); v = ''; }
    else if (c === '\n') { r.push(v.replace(/\r$/, '')); rows.push(r); r = []; v = ''; }
    else v += c;
  }
  if (v || r.length) { r.push(v); rows.push(r); }
  return rows;
}
function parseXLSX(buf) {
  let total = 0;
  const z = fflate.unzipSync(new Uint8Array(buf), { filter: f => { if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(f.name)) return false; total += f.originalSize; if (total > 2e8) throw Error('big'); return true; } });
  const xml = n => z[n] && new DOMParser().parseFromString(fflate.strFromU8(z[n]), 'application/xml');
  const tag = (e, n) => [...e.getElementsByTagNameNS('*', n)];
  const text = e => tag(e, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const ss = xml('xl/sharedStrings.xml'), strings = ss ? tag(ss, 'si').map(text) : [];
  // แผ่นแรกตามลำดับในสมุดงาน
  let path = null; const wb = xml('xl/workbook.xml'), rel = xml('xl/_rels/workbook.xml.rels');
  if (wb && rel) { const s = tag(wb, 'sheet')[0], id = s && [...s.attributes].find(a => a.localName === 'id' && a.name !== 'id')?.value, r = tag(rel, 'Relationship').find(x => x.getAttribute('Id') === id); if (r) path = r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'); }
  const sh = xml(path) || xml(Object.keys(z).filter(n => n.includes('worksheets/')).sort()[0]); if (!sh) throw Error('sheet');
  return tag(sh, 'row').map(row => {
    const out = [];
    tag(row, 'c').forEach((c, i) => {
      const ref = (c.getAttribute('r') || '').match(/^[A-Z]+/), col = ref ? [...ref[0]].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1 : i; if (col > 99) return;
      const t = c.getAttribute('t'), v = tag(c, 'v')[0]?.textContent ?? '';
      out[col] = t === 's' ? strings[+v] ?? '' : t === 'inlineStr' ? text(c) : t === 'str' || t === 'b' || t === 'e' ? v : v === '' ? '' : +v;
    });
    return Array.from(out, x => x ?? '');
  });
}
async function readTable(file) {
  const buf = await file.arrayBuffer(), b = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  if (b[0] === 0x50 && b[1] === 0x4b) return parseXLSX(buf);
  if (b[0] === 0xd0 && b[1] === 0xcf) throw Error('xls');
  let s; try { s = new TextDecoder(b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : 'utf-8', { fatal: true }).decode(buf); } catch { s = new TextDecoder('windows-874').decode(buf); }
  return parseCSV(s);
}
// เดาคอลัมน์จากหัวตาราง (ไทย/อังกฤษ รวมไฟล์จาก Money Lover)
const FIELDS = { date: ['วันที่', /^(วันที่|date|transaction date|วัน)/i], amt: ['จำนวนเงิน', /^(จำนวน|amount|ยอด(?!สกุล)|value|sum)/i], type: ['ประเภท', /^(ประเภท|type|income\/expense|ชนิด)/i], cat: ['หมวดหมู่', /^(หมวด|category)/i], note: ['บันทึก', /^(บันทึก|note|รายละเอียด|หมายเหตุ|description|memo|title)/i], wal: ['กระเป๋า', /^(กระเป๋า|wallet|account|บัญชี)/i], to: ['โอนไปที่', /^(โอนไป|to account|to wallet|transfer to)/i], exp: ['รายจ่าย (แยกช่อง)', /^(รายจ่าย|expense|debit|ถอน|จ่าย)/i], inc: ['รายรับ (แยกช่อง)', /^(รายรับ|income|credit|ฝาก|รับ)/i], ex: ['ไม่นับในรายงาน', /^(ไม่นับ|exclude)/i], cur: ['สกุลเงิน', /^(สกุล|currency)/i], fxa: ['ยอดสกุลเดิม', /^(ยอดสกุล|original amount)/i] };
function guessMap(rows) {
  let at = 0, best = 0, map = {};
  rows.slice(0, 15).forEach((r, i) => { const m = {}; r.forEach((h, c) => { for (const k in FIELDS) if (m[k] == null && FIELDS[k][1].test(String(h).trim())) { m[k] = c; break; } }); const n = Object.keys(m).length; if (n > best) { best = n; at = i; map = m; } });
  const body = rows.slice(at + 1);
  // ถ้ามีเลขตำแหน่งที่สองเกิน 12 แปลว่าเป็น เดือน/วัน/ปี
  let order = 'dmy'; for (const r of body.slice(0, 500)) { const m = String(r[map.date] ?? '').match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d/); if (m) { if (+m[1] > 12) { order = 'dmy'; break; } if (+m[2] > 12) { order = 'mdy'; break; } } }
  return { at, map, order };
}
// แปลงแถวเป็นรายการ ยังไม่บันทึก คืนผลสำหรับหน้าพรีวิว
function planImport(rows, { at, map, order, names = {}, wals = {} }, walletId) {
  const out = { names: new Map(), wnames: new Map(), noSign: false, debts: 0, ok: [], dup: [], bad: [], cats: new Map(), wals: new Map(), ops: [], fx: new Map() }, imp = uid(), norm = s => String(s ?? '').trim().toLowerCase();
  const cget = (r, k) => map[k] == null || map[k] < 0 ? '' : r[map[k]] ?? '';
  const txt = (r, k) => String(cget(r, k)).trim().replace(/^'(?=[=+\-@])/, '').slice(0, 500);
  const wal = name => {
    if (!name) return walletId; const k = norm(name); let e = out.wnames.get(k);
    if (!e) { const w = S.wallets.find(x => norm(x.name) === k), a = w ? null : aliasWallet(name), def = w?.id || a?.id || 'new'; e = { k, name, how: w ? 'same' : a ? 'alias' : 'new', def, to: wals[k] && (wals[k] === 'new' || get('wallets', wals[k])) ? wals[k] : def, n: 0 }; out.wnames.set(k, e); }
    e.n++; if (e.to !== 'new') return e.to;
    if (!out.wals.has(norm(name))) out.wals.set(norm(name), { id: uid(), name: name.slice(0, 60), kind: 'bank', icon: 'wallet', color: out.wals.size % COLORS.length, init: 0, inTotal: true, order: S.wallets.length + out.wals.size });
    return out.wals.get(norm(name)).id;
  };
  const guessed = new Map(), guess = (note, type) => { const k = type + norm(note); if (!guessed.has(k)) guessed.set(k, guessCat(note, type)?.id || (type === 'income' ? 'otherin' : 'other')); return guessed.get(k); };
  // ชื่อหมวดในไฟล์: ตรงกับในแอพ > ที่ผู้ใช้เลือก (names) > ชื่อที่รู้จัก (js/mapcat.js) > สร้างใหม่
  const cat = (name, type, t) => {
    if (!name) { t.auto = true; return guess(t.note, type); } t.srcCat = name; const k = type + norm(name); let e = out.names.get(k);
    if (!e) { const m = S.cats.filter(x => x.type === type && norm(x.name) === norm(name)), c = m.find(x => !offCat(x)) || m[0], a = c ? null : aliasCat(name, type), def = c?.id || a?.id || 'new', to = names[k] && (names[k] === 'new' || get('cats', names[k])) ? names[k] : def; e = { k, name, type, how: c ? 'same' : a ? 'alias' : 'new', def, to, sub: !!a?.sub, n: 0 }; out.names.set(k, e); }
    e.n++; if (e.sub && e.to === e.def && !t.note) { t.note = name; t.blank = true; }
    if (e.to !== 'new') { if (/^(uncategorized|ไม่มีหมวดหมู่|ไม่ได้จัดหมวดหมู่)$/i.test(name) && e.to === e.def && t.note) { t.auto = true; return guess(t.note, type); } return e.to; }
    if (!out.cats.has(k)) out.cats.set(k, { id: uid(), name: name.slice(0, 60), type, icon: guessIcon(name, type), color: out.cats.size % COLORS.length, kw: '', parent: null, order: nextOrder(type) + out.cats.size });
    return out.cats.get(k).id;
  };
  // ไม่มีคอลัมน์ประเภท: ดูจากเครื่องหมายลบ ถ้าทั้งไฟล์ไม่มียอดติดลบเลย ให้ดูจากชื่อหมวด
  const signed = map.type == null && rows.slice(at + 1).some(x => (parseAmount(cget(x, 'amt')) || 0) < 0); out.noSign = map.type == null && map.amt != null && !signed;
  const key = t => [t.date, t.type, t.amt, norm(t.note), t.wid].join('|'), seen = new Map();
  for (const t of S.txns) seen.set(key(t), (seen.get(key(t)) || 0) + 1);
  rows.slice(at + 1).forEach((r, i) => {
    if (!r.some(v => String(v).trim())) return;
    const line = at + 2 + i, date = parseDate(cget(r, 'date'), order);
    let raw = parseAmount(cget(r, 'amt')), type = null; const ty = txt(r, 'type'), cn = txt(r, 'cat');
    if (raw == null) { const e = parseAmount(cget(r, 'exp')), n = parseAmount(cget(r, 'inc')); if (e) { raw = Math.abs(e); type = 'expense'; } else if (n) { raw = Math.abs(n); type = 'income'; } }
    if (!date || raw == null || !raw) return out.bad.push({ line, why: !date ? 'อ่านวันที่ไม่ได้' : 'อ่านจำนวนเงินไม่ได้', r });
    // สกุลอื่น: ถ้าไฟล์มียอดสกุลเดิม (ส่งออกจากแอพนี้) ยอดหลักแปลงมาแล้ว ถ้าไม่มี ให้แปลงด้วยอัตราในเครื่อง
    const cv = txt(r, 'cur'), cc = cv ? FX.code(cv) : null; let fx = null; if (cv && !cc) return out.bad.push({ line, why: `ไม่รู้จักสกุลเงิน ${cv.slice(0, 12)}`, r });
    if (cc && cc !== FX.base()) { const o = Math.abs(parseAmount(cget(r, 'fxa')) || 0); if (o) fx = { c: cc, a: o, r: +(Math.abs(raw) / o).toPrecision(8) }; else { const q = FX.peek(cc, date); fx = { c: cc, a: Math.abs(raw), r: q.r }; raw = Math.sign(raw) * Math.max(1, FX.conv(fx.a, q.r)); out.fx.set(cc, q); } }
    if (/โอน|transfer/i.test(ty) && txt(r, 'to')) type = 'transfer';
    else type ||= /รายรับ|income|^รับ|credit/i.test(ty) ? 'income' : /รายจ่าย|expense|^จ่าย|debit/i.test(ty) ? 'expense' : raw < 0 ? 'expense' : signed || (out.noSign && isIncomeName(cn)) ? 'income' : 'expense';
    const t = { id: uid(), type, amt: Math.abs(raw), date, wid: wal(txt(r, 'wal')), wid2: null, cid: null, note: txt(r, 'note'), ...(fx ? { fx } : {}), impId: imp, created: Date.now() - i, updated: Date.now() };
    if (type === 'transfer') t.wid2 = wal(txt(r, 'to')); else t.cid = cat(cn, type, t);
    if (/^(ใช่|true|yes|1|y)$/i.test(txt(r, 'ex')) || (type !== 'transfer' && /transfer|^โอน/i.test(cn))) t.noReport = true; else if (type !== 'transfer' && isDebtName(cn)) { t.noReport = true; out.debts++; }
    const k0 = key(t), k = !seen.get(k0) && t.blank ? key({ ...t, note: '' }) : k0, left = seen.get(k) || 0; if (left) { seen.set(k, left - 1); out.dup.push(t); } else out.ok.push(t);
  });
  return out;
}
const guessIcon = (name, type) => guessCat(name, type)?.icon || (type === 'income' ? 'coins' : 'tag');
// กระเป๋าที่มีอยู่แล้วและยอดวันนี้จะเปลี่ยนเพราะรายการที่นำเข้า: [{ w, d: ผลต่าง }]
const walletShift = tx => {
  const m = new Map(), T = today(), add = (id, a) => { if (get('wallets', id)) m.set(id, (m.get(id) || 0) + a); };
  for (const t of tx) if (t.date <= T) { add(t.wid, t.type === 'income' ? t.amt : -t.amt); if (t.type === 'transfer') add(t.wid2, t.amt); }
  return [...m].filter(x => x[1]).map(([id, d]) => ({ w: get('wallets', id), d }));
};
// hold = ปรับยอดตั้งต้นให้ยอดวันนี้ของกระเป๋าเดิมเท่าเดิม  fix: รหัสรายการ → หมวดที่ผู้ใช้เลือกแทนหมวดเดิม
const importOps = (plan, withDup, fix = new Map(), hold = false) => {
  const tx = [...plan.ok, ...(withDup ? plan.dup : [])].map(({ srcCat, blank, auto, ...t }) => fix.has(t.id) ? { ...t, cid: fix.get(t.id) } : t), cs = new Set(tx.map(t => t.cid)), ws = new Set(tx.flatMap(t => [t.wid, t.wid2]));
  return [...[...plan.cats.values()].filter(c => cs.has(c.id)).map(c => up('cats', c)), ...[...plan.wals.values()].filter(w => ws.has(w.id)).map(w => up('wallets', w)), ...(hold ? walletShift(tx).map(({ w, d }) => up('wallets', { ...w, init: w.init - d })) : []), ...tx.map(t => up('txns', t))];
};

// ---------- ไฟล์สำรองทั้งระบบ ----------
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const deriveKey = async (pw, salt, it) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: it, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function makeBackup(pw) {
  const data = {}, dels = Object.fromEntries(DEL); for (const s of STORES) if (s !== 'meta') data[s] = S[s];
  const { pin, ...meta } = S.meta, head = { app: APP.id, schema: APP.schema, version: APP.version, at: new Date().toISOString() };
  const body = JSON.stringify({ data, meta, dels });
  if (!pw) return JSON.stringify({ ...head, ...JSON.parse(body) }, null, 1);
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), it = 600000;
  const enc = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(pw, salt, it), new TextEncoder().encode(body));
  return JSON.stringify({ ...head, enc: { it, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(enc)) } });
}
async function openBackup(text, pw) {
  let j; try { j = JSON.parse(text); } catch { throw Error('format'); }
  if (j?.app !== APP.id) throw Error('format'); if (j.schema > APP.schema) throw Error('newer');
  if (j.enc) {
    if (!pw) throw Error('password');
    try { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(j.enc.iv) }, await deriveKey(pw, unb64(j.enc.salt), clamp(+j.enc.it || 1, 1, 5e6)), unb64(j.enc.data)); j = { ...j, ...JSON.parse(new TextDecoder().decode(pt)) }; } catch { throw Error('wrong'); }
  }
  await loadIcons(); // cleanData ตรวจชื่อไอคอนจาก ICONS ต้องมีครบก่อน ไม่อย่างนั้นไอคอนของผู้ใช้จะกลายเป็น tag
  return { at: j.at, meta: cleanMeta(j.meta), data: cleanData(j.data), dels: cleanDels(j.dels) };
}
// ตรวจทุกช่องก่อนรับเข้า ไฟล์ที่ถูกแก้หรือเสียจะไม่ทำให้แอพพัง
function cleanData(d) {
  if (!d || typeof d !== 'object') throw Error('format');
  const str = (v, n = 200) => typeof v === 'string' ? v.slice(0, n) : '', int = v => Number.isSafeInteger(v) ? v : 0, pos = v => Math.abs(int(v)), id = v => typeof v === 'string' && /^[\w-]{1,80}$/.test(v) ? v : null;
  const one = (v, o, f) => o.includes(v) ? v : f, date = v => isISO(v) ? v : null, ic = v => Object.hasOwn(ICONS, v) ? v : 'tag', col = v => clamp(int(v), 0, COLORS.length - 1), ids = v => (Array.isArray(v) ? v : []).map(id).filter(Boolean);
  const dom = (x, k) => Number.isFinite(x[k]) ? { [k]: clamp(Math.trunc(x[k]), 0, 31) } : {}; // วันของเดือน ไม่มีคีย์ = มาจากรุ่นที่ไม่รู้จักช่องนี้ ห้ามเติม 0 ให้
  const F = {
    wallets: x => ({ name: str(x.name) || 'กระเป๋า', kind: one(x.kind, Object.keys(KINDS), 'cash'), icon: ic(x.icon), color: col(x.color), init: int(x.init), inTotal: x.inTotal !== false, order: int(x.order), off: !!x.off, ...dom(x, 'cut'), ...dom(x, 'due') }),
    cats: x => ({ name: str(x.name) || 'หมวด', type: one(x.type, ['expense', 'income'], 'expense'), icon: ic(x.icon), color: col(x.color), kw: str(x.kw, 1000), ...(typeof x.desc === 'string' ? { desc: str(x.desc, DESCMAX) } : {}), parent: id(x.parent), order: int(x.order), off: !!x.off }),
    txns: x => date(x.date) && ({ type: one(x.type, Object.keys(TYPES), 'expense'), amt: pos(x.amt), date: x.date, wid: id(x.wid), wid2: id(x.wid2), cid: id(x.cid), note: str(x.note, 500), noReport: !!x.noReport, debtId: id(x.debtId), recurId: id(x.recurId), fileId: id(x.fileId), impId: id(x.impId), grp: id(x.grp), fx: cleanFx(x.fx), created: int(x.created), updated: int(x.updated) }),
    budgets: x => ({ name: str(x.name), cids: ids(x.cids), amt: pos(x.amt), kind: one(x.kind, ['week', 'month', 'year'], 'month'), roll: !!x.roll, created: date(x.created) || today() }),
    goals: x => ({ name: str(x.name) || 'เป้าหมาย', target: pos(x.target), due: date(x.due), icon: ic(x.icon), color: col(x.color), log: (Array.isArray(x.log) ? x.log : []).filter(l => date(l?.date)).map(l => ({ date: l.date, amt: int(l.amt), ...(id(l.id) ? { id: l.id } : {}) })) }),
    debts: x => ({ dir: one(x.dir, ['lend', 'borrow'], 'lend'), person: str(x.person), due: date(x.due), note: str(x.note, 500) }),
    recurs: x => date(x.start) && ({ type: one(x.type, Object.keys(TYPES), 'expense'), amt: pos(x.amt), cid: id(x.cid), wid: id(x.wid), wid2: id(x.wid2), note: str(x.note, 500), fx: cleanFx(x.fx), freq: one(x.freq, Object.keys(FREQ), 'month'), every: clamp(int(x.every), 1, 99), start: x.start, end: date(x.end), n: pos(x.n), auto: !!x.auto, off: !!x.off }),
    files: x => typeof x.data === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.data) && ({ data: x.data }),
  };
  const out = {}; for (const s in F) out[s] = (Array.isArray(d[s]) ? d[s] : []).map(x => { const i = x && id(x.id), v = i && F[s](x); return v ? { id: i, ...v, ...(int(x.mt) > 0 ? { mt: x.mt } : {}) } : null; }).filter(Boolean);
  return out;
}
const cleanMeta = m => { m = m && typeof m === 'object' ? m : {}; const cur = typeof m.currency === 'string' && m.currency.length <= 4 ? m.currency : '฿'; return { currency: cur, year: ['both', 'be', 'ce'].includes(m.year) ? m.year : 'both', monthStart: clamp(m.monthStart | 0, 1, 28), weekStart: m.weekStart === 0 ? 0 : 1, theme: ['auto', 'light', 'dark'].includes(m.theme) ? m.theme : 'auto', sample: !!m.sample, avgN: Number.isInteger(m.avgN) ? clamp(m.avgN, 0, 60) : 6, keep: Number.isSafeInteger(m.keep) && m.keep > 0 ? m.keep : 0, trip: typeof m.trip === 'string' && Object.hasOwn(CUR, m.trip) ? m.trip : null, fxAuto: m.fxAuto !== false, top: [0, 5, 8, 10].includes(m.top) ? m.top : 8, demo: typeof m.demo === 'boolean' ? m.demo : null }; };

// ย่อรูปใบเสร็จก่อนเก็บ (ด้านยาวไม่เกิน 1400px)
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return c.toDataURL('image/jpeg', .78);
}
