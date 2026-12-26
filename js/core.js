// เครื่องมือพื้นฐาน: ตัวเลข วันที่ ช่วงเวลา เครื่องคิดเลข
'use strict';
const APP = { name: 'เหลือเก็บ', id: 'luea-kep', version: '2.25.1', date: '2026-12-26', schema: 1 };

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('');
const sum = (a, f = x => x) => a.reduce((t, x) => t + f(x), 0);
const groupBy = (a, f) => { const m = new Map(); for (const x of a) { const k = f(x); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); } return m; };
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"${ICONS[n] ? '' : ` data-n="${esc(n)}"`}>${ICONS[n] || ICONS['circle-ellipsis']}</svg>`; // data-n = ยังไม่มีรูป ใช้รูปสำรองไปก่อน

// ---------- ไอคอนส่วนใหญ่อยู่ใน js/icons-more.js โหลดเมื่อต้องใช้ ----------
const hasIcons = () => { try { return ICON_GROUPS.length > 0; } catch { return false; } };
// ต้องรอให้เสร็จก่อนเรียก cleanData() และก่อนใช้ ICON_GROUPS หรือ ICON_OLD  โหลดครั้งเดียว ถ้าไม่สำเร็จเรียกใหม่ได้
const loadIcons = () => loadIcons.p ||= hasIcons() ? Promise.resolve() : new Promise((ok, no) => {
  const s = document.createElement('script'), fail = () => { loadIcons.p = null; s.remove(); no(Error('icons')); };
  s.src = 'js/icons-more.js'; s.onload = () => hasIcons() ? ok() : fail(); s.onerror = fail; document.head.append(s);
});

// เทียบเลขรุ่นทีละส่วนแบบตัวเลข (2.9.0 เก่ากว่า 2.10.0) คืนค่าบวกเมื่อ a ใหม่กว่า b
const cmpVer = (a, b) => { const [x, y] = [a, b].map(v => String(v).split('.').map(n => parseInt(n, 10) || 0)); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };

// ---------- เงิน: เก็บเป็นสตางค์ (จำนวนเต็ม) เพื่อไม่ให้ทศนิยมเพี้ยน ----------
const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = v => { const a = Math.abs(v); return a % 100 ? nf2.format(a / 100) : nf0.format(a / 100); };
const HIDDEN = '••••';
// money(v): มีเครื่องหมายลบเมื่อค่าติดลบ / sign:true ใส่ + ให้ค่าบวกด้วย
const money = (v, { sign = false, raw = false, cur = true } = {}) => {
  if (S.meta.hide && !raw) return HIDDEN;
  const s = v < 0 ? '−' : sign && v > 0 ? '+' : '';
  return s + (cur ? S.meta.currency : '') + num(v);
};
// ปัดเป็นบาทเต็ม สำหรับข้อความสรุปและแกนกราฟ
const moneyR = (v, o) => money(Math.round(v / 100) * 100, o);
const compact = v => {
  if (S.meta.hide) return '•';
  const b = v / 100, a = Math.abs(b), s = b < 0 ? '−' : '';
  const t = n => String(+n.toFixed(n < 10 ? 1 : 0));
  return s + (a >= 1e6 ? t(a / 1e6) + 'M' : a >= 1e4 ? t(a / 1e3) + 'K' : nf0.format(a));
};
const thaiDigits = s => String(s).replace(/[๐-๙]/g, d => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d));
// หน่วยที่ต่อท้ายตัวเลขได้ (คูณแบบเดียวกับช่องจดเร็วใน js/quick.js)  k ต้องไม่มีตัวอักษรตามหลัง เช่น kg
const AMT_UNIT = { k: 1e3, พัน: 1e3, หมื่น: 1e4, แสน: 1e5, ล้าน: 1e6 }, UNIT_RE = 'k(?![a-z])|พัน|หมื่น|แสน|ล้าน';
const AMT_TAIL = new RegExp(`^([^\\p{L}\\p{N}]*\\d[\\d.,]*)\\s*(${UNIT_RE})\\s*(?:บาท|฿)?(\\s*[)-]*)$`, 'iu');
// อ่านจำนวนเงินจากข้อความ เช่น "1,234.50", "(500)", "฿ -20", "1.5k", "2 พันบาท" -> สตางค์ หรือ null
const parseAmount = v => {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : null;
  let s = thaiDigits(v ?? '').trim().replace(/[−–]/g, '-');
  if (!/\d/.test(s)) return null;
  let k = 1; s = s.replace(AMT_TAIL, (_, n, u, end) => { k = AMT_UNIT[u.toLowerCase()]; return n + end; });
  const neg = /^\(.*\)$/.test(s) || /^[^\d]*-/.test(s) || /-$/.test(s);
  s = s.replace(/[^\d.,]/g, '');
  // 1.234,56 (แบบยุโรป) เทียบกับ 1,234.56
  if (/,\d{1,2}$/.test(s) && !/,\d{3}/.test(s.replace(/,\d{1,2}$/, '')) && (s.match(/,/g) || []).length === 1) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * k * 100) * (neg ? -1 : 1) : null;
};
// เครื่องคิดเลขในช่องจำนวนเงิน: + - × ÷ และหน่วยท้ายตัวเลข เช่น 1.5k คืนค่าเป็นสตางค์ หรือ null
const CALC_UNIT = new RegExp(`(\\d+\\.?\\d*|\\.\\d+)(${UNIT_RE})`, 'gi');
const calc = expr => {
  const s = thaiDigits(expr).replace(/[,\s]/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/[+\-*/.]+$/, '').replace(CALC_UNIT, (_, n, u) => String(+(n * AMT_UNIT[u.toLowerCase()]).toPrecision(15)));
  if (!/^(\d+\.?\d*|\.\d+)([+\-*/](\d+\.?\d*|\.\d+))*$/.test(s)) return null;
  const tk = s.match(/\d+\.?\d*|\.\d+|[+\-*/]/g);
  const st = [parseFloat(tk[0])];
  for (let i = 1; i < tk.length; i += 2) {
    const n = parseFloat(tk[i + 1]);
    if (tk[i] === '*') st.push(st.pop() * n);
    else if (tk[i] === '/') { if (!n) return null; st.push(st.pop() / n); }
    else st.push(tk[i] === '-' ? -n : n);
  }
  const r = Math.round(sum(st) * 100);
  return Number.isSafeInteger(r) && Math.abs(r) <= 1e13 ? r : null;
};

// ตัวอักษรที่ยอมให้อยู่ในช่องจำนวนเงิน: ตัวเลข เครื่องหมาย และหน่วยที่ตามหลังตัวเลข รวมหน่วยที่ยังพิมพ์ไม่จบ เช่น 2 หมื่
const UNIT_PART = Object.keys(AMT_UNIT).map(w => w === 'k' ? 'k(?![a-z])' : [...w].reduceRight((a, c) => `${c}${a && `(?:${a})?`}`, '')).join('|'), AMT_KEEP = new RegExp(`(\\d\\s*)(${UNIT_PART})|[^\\d.,+\\-−×÷*/]`, 'gi');
const typedAmt = s => thaiDigits(s).replace(AMT_KEEP, (_, n, u) => n && u ? n + u : '');

// ---------- วันที่: เก็บเป็นข้อความ YYYY-MM-DD ตามเวลาเครื่อง ----------
const MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const MONTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const DOW = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const DOWL = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${String(d.getFullYear()).padStart(4, '0')}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const isISO = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(toDate(s)) === s;
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
// เลื่อนเดือนโดยไม่ล้น: 31 ม.ค. + 1 เดือน = 28/29 ก.พ.
const addMonths = (s, n) => {
  const d = toDate(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
};
const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
// ปีตามที่ผู้ใช้เลือก: พ.ศ. คู่ ค.ศ. (ค่าเริ่มต้น) หรืออย่างเดียว
const both = y => `${y + 543} (${y})`;
const yr = y => S.meta.year === 'be' ? y + 543 : S.meta.year === 'ce' ? y : both(y);
const fBoth = s => { const d = toDate(s); return `${d.getDate()} ${MON[d.getMonth()]} ${both(d.getFullYear())}`; };
const fDate = (s, o = {}) => {
  const d = toDate(s), y = d.getFullYear(), showY = o.year ?? y !== new Date().getFullYear();
  return `${o.dow ? DOW[d.getDay()] + ' ' : ''}${d.getDate()} ${MON[d.getMonth()]}${showY ? ' ' + (S.meta.year === 'both' ? both(y) : String(yr(y)).slice(-2)) : ''}`;
};
const fDay = s => {
  const n = diffDays(s, today());
  return n === 0 ? 'วันนี้' : n === 1 ? 'เมื่อวาน' : n === -1 ? 'พรุ่งนี้' : 'วัน' + DOWL[toDate(s).getDay()];
};
const inDays = s => { const n = diffDays(today(), s); return n === 0 ? 'วันนี้' : n === 1 ? 'พรุ่งนี้' : n > 0 ? `อีก ${n} วัน` : `เลยมา ${-n} วัน`; };

// อ่านวันที่จากไฟล์นำเข้า order: 'dmy' | 'mdy' ; รองรับ พ.ศ. และเลขวันที่ของ Excel
const parseDate = (v, order = 'dmy') => {
  if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(v)) {
    const n = Math.floor(+v); if (n < 20000 || n > 80000) return null;
    const d = new Date(Date.UTC(1899, 11, 30) + n * 864e5);
    return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
  }
  const s = thaiDigits(v ?? '').trim();
  let y, m, d, r;
  if ((r = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) [, y, m, d] = r;
  else if ((r = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/))) { [, d, m, y] = r; if (order === 'mdy') [d, m] = [m, d]; }
  else if ((r = s.match(/^(\d{1,2})[\s-]*([^\d\s-]+)[\s-]*(\d{4}|\d{2})\b/))) {
    [, d, m, y] = r;
    const k = m.toLowerCase();
    let i = MON.findIndex((x, j) => x === m || x.replace(/\./g, '') === m.replace(/\./g, '') || MONTH[j] === m);
    if (i < 0) i = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(k.slice(0, 3));
    if (i < 0) return null; m = i + 1;
  } else return null;
  y = +y; m = +m; d = +d;
  if (y < 100) y += y >= 50 ? 2500 : 2000;       // 69 = พ.ศ. 2569, 26 = ค.ศ. 2026
  if (y > 2400) y -= 543;
  const out = `${y}-${p2(m)}-${p2(d)}`;
  return isISO(out) ? out : null;
};

// ---------- ช่วงเวลา ----------
// เดือนเริ่มวันที่ S.meta.monthStart ได้ (เช่น รอบเงินเดือนออกวันที่ 25)
const PERIODS = { week: 'สัปดาห์', month: 'เดือน', year: 'ปี', all: 'ทั้งหมด', custom: 'กำหนดเอง' };
const period = (kind, off = 0, ref = today()) => {
  const t = toDate(ref), ms = S.meta.monthStart || 1;
  if (kind === 'week') {
    const back = (t.getDay() - S.meta.weekStart + 7) % 7;
    const from = addDays(ref, -back + off * 7), to = addDays(from, 6);
    return { kind, off, from, to, label: off === 0 ? 'สัปดาห์นี้' : off === -1 ? 'สัปดาห์ก่อน' : `${fDate(from)} – ${fDate(to)}` };
  }
  if (kind === 'year') {
    const y = t.getFullYear() + off;
    return { kind, off, from: `${y}-01-01`, to: `${y}-12-31`, label: `ปี ${yr(y)}` };
  }
  if (kind === 'all') {
    const ds = S.txns.map(x => x.date), t0 = today();
    let a = t0, b = t0; for (const d of ds) { if (d < a) a = d; if (d > b) b = d; }
    return { kind, off: 0, from: a, to: b, label: 'ทั้งหมด' };
  }
  const base = new Date(t.getFullYear(), t.getMonth() + off - (t.getDate() < ms ? 1 : 0), ms);
  const from = iso(base), to = addDays(iso(new Date(base.getFullYear(), base.getMonth() + 1, ms)), -1);
  return { kind: 'month', off, from, to, label: ms === 1 ? `${MONTH[base.getMonth()]} ${yr(base.getFullYear())}` : `${fDate(from)} – ${fDate(to)}` };
};
const prevPeriod = p => {
  if (p.kind === 'custom') { const n = diffDays(p.from, p.to) + 1; return { ...p, from: addDays(p.from, -n), to: addDays(p.to, -n) }; }
  return p.kind === 'all' ? null : period(p.kind, p.off - 1);
};
const inP = (p, d) => d >= p.from && d <= p.to;
