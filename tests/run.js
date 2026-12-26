// ชุดทดสอบของแอพ รันด้วย: node tests/run.js  (ไม่ต้องติดตั้งอะไรนอกจาก Node)
// โหลดไฟล์ js ของแอพตามลำดับใน index.html เข้า vm (และ js/icons-more.js ที่แอพโหลดทีหลัง) ยกเว้น js/app.js ซึ่งเป็นจุดเริ่มแอพ  ข้อมูลในไฟล์นี้เป็นข้อมูลสมมติทั้งหมด
'use strict';
process.env.TZ = 'Asia/Bangkok';
const vm = require('node:vm'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { webcrypto, createHash } = require('node:crypto');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const TODAY = '2026-03-15'; // วันนี้ของการทดสอบ ตรึงไว้ให้ผลเหมือนกันทุกวัน

// ---------- ของปลอมเท่าที่แอพต้องใช้ตอนโหลด ----------
const mem = new Map(), noop = () => {};
const el = () => ({ style: {}, dataset: {}, classList: { add: noop, remove: noop, toggle: noop }, setAttribute: noop, getAttribute: () => null, append: noop, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [] });
const box = {
  console, TextEncoder, TextDecoder, Blob, URL, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: noop, crypto: webcrypto,
  btoa: s => Buffer.from(s, 'latin1').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('latin1'),
  document: { ...el(), body: el(), head: el(), documentElement: el(), createElement: el, hidden: false, activeElement: null },
  localStorage: { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) },
  navigator: { userAgent: 'test', onLine: false }, location: { protocol: 'https:', hash: '', origin: 'https://test.invalid', href: 'https://test.invalid/' },
  matchMedia: () => ({ matches: false, addEventListener: noop }), addEventListener: noop, removeEventListener: noop, requestAnimationFrame: noop, ResizeObserver: class { observe() {} }, cancelAnimationFrame: noop,
};
box.self = box.window = box; vm.createContext(box);
const run = code => vm.runInContext(code, box);
run(`{ const D = Date, T = new D(2026, 2, 15, 12).getTime(); globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(T); } static now() { return T; } }; }`);
const SCRIPTS = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
for (const f of SCRIPTS.flatMap(f => f === 'js/icons.js' ? [f, 'js/icons-more.js'] : f)) if (f !== 'js/app.js') vm.runInContext(read(f), box, { filename: f });

// ---------- ตัวช่วย ----------
// เรียกฟังก์ชันของแอพ: app('calc', '1+1')  ค่าที่ได้แปลงเป็นข้อมูลธรรมดา เพราะของใน vm เป็นคนละชนิดกับข้างนอก
const plain = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const app = (name, ...args) => plain(run(`(${name})`)(...args.map(a => a === undefined ? undefined : run(`(${JSON.stringify(a)})`))));
const get = expr => plain(run(expr));
const wallet = (id, x = {}) => ({ id, name: id, kind: 'cash', icon: 'wallet', color: 0, init: 0, inTotal: true, order: 0, ...x });
const tx = (id, type, amt, date, x = {}) => ({ id, type, amt, date, wid: 'a', wid2: null, cid: null, note: '', created: 1, updated: 1, ...x });
// ตั้งข้อมูลในเครื่องใหม่ทั้งหมด dels = ป้ายการลบ { 'txns|id': เวลา }
const load = (d = {}, dels = {}) => run('(d, dels) => { for (const s of STORES) if (s !== "meta") S[s] = d[s] || []; S.meta = { ...DEF_META, ...d.meta }; DEL.clear(); for (const k in dels) DEL.set(k, dels[k]); reindex(); }')(run(`(${JSON.stringify(d)})`), dels);
const same = assert.deepStrictEqual, tests = [], test = (name, fn) => tests.push({ name, fn }), skip = (name, why) => tests.push({ name, why });
const merge = (data, dels = {}) => { run('R => { apply(mergeOps(R).map(o => (o.s !== "meta" && (o.v ? DEL.delete(o.s + "|" + o.id) : DEL.set(o.s + "|" + o.id, o.t)), o))); }')(run(`(${JSON.stringify({ data, dels })})`)); };

// ---------- เงิน ----------
test('parseAmount: คอมมาหลักพัน แบบยุโรป เลขไทย และวงเล็บติดลบ', () => {
  for (const [s, v] of [['1,234.50', 123450], ['1.234,50', 123450], ['๑๒๐', 12000], ['(500)', -50000], ['฿ -20', -2000], ['abc', null], ['', null]]) same(app('parseAmount', s), v, s);
});
test('calc: บวกลบคูณหาร ลำดับคูณก่อนบวก และเลขไทย', () => {
  for (const [s, v] of [['1,234.50', 123450], ['๑๒๐', 12000], ['100+50×2', 20000], ['10÷3', 333], ['0.1+0.2', 30], ['100−30', 7000]]) same(app('calc', s), v, s);
});
test('parseAmount: หน่วย k พัน หมื่น แสน ล้าน ท้ายตัวเลข', () => {
  for (const [s, v] of [['1.5k', 1500], ['1.5K', 1500], ['2 พัน', 2000], ['1.2 ล้าน', 1200000], ['3หมื่น', 30000], ['2 แสนบาท', 200000], ['-1.5k', -1500], ['(1.5k)', -1500], ['฿1.5k', 1500], ['1.5k ฿', 1500], ['1,5k', 1500], ['1,500k', 1500000], ['๒ พัน', 2000], ['1.15k', 1150]]) same(app('parseAmount', s), v * 100, s);
});
test('parseAmount: ข้อความอื่นที่มีตัวอักษรปนได้ผลเหมือนรุ่น 2.19.0', () => {
  for (const [s, v] of [['1,500', 150000], ['15 kg', 1500], ['15kg', 1500], ['k15', 1500], ['ข้าว 50', 5000], ['ข้าว 2 พัน', 200], ['2 พันกว่า', 200], ['2k 3', 2300], ['20 บาท', 2000], ['500-', -50000], ['-20', -2000], ['k', null], ['ล้าน', null]]) same(app('parseAmount', s), v, s);
  same(app('parseAmount', 1.5), 150); same(app('parseAmount', -20), -2000);
});
test('นำเข้าไฟล์: ยอด 1.5k และ 2 พัน อ่านตามหน่วย', () => {
  load({ wallets: [wallet('a')], cats: get('defaultCats()') });
  same(get("(() => { const rows = parseCSV('วันที่,ประเภท,หมวดหมู่,จำนวนเงิน\\n2026-03-01,รายจ่าย,เดินทาง,1.5k\\n2026-03-02,รายจ่าย,เดินทาง,2 พัน'); return planImport(rows, guessMap(rows), 'a').ok.map(t => t.amt); })()"), [150000, 200000]);
});
test('ช่องจำนวนเงินในหน้าจดรายการ: พิมพ์หน่วยได้ รวมตอนที่ยังพิมพ์ไม่จบ ตัวอักษรอื่นถูกตัด', () => {
  for (const [s, t, v] of [['1.5k', '1.5k', 150000], ['2 พัน', '2 พัน', 200000], ['2 หมื่', '2 หมื่', null], ['2 แสนบาท', '2 แสน', 20000000], ['1k+500', '1k+500', 150000], ['100−1.1k', '100−1.1k', -100000], ['15 kg', '15', 1500], ['ข้าว50', '50', 5000], ['๕๐ บาท', '50', 5000], ['1,234.50', '1,234.50', 123450]]) { const x = app('typedAmt', s); same([x.trim(), app('calc', x)], [t, v], s); }
});
test('calc: หารด้วยศูนย์และข้อความที่ไม่ใช่เลขได้ null', () => { for (const s of ['10÷0', '5/0+1', 'abc', '']) same(app('calc', s), null, s); });

// ---------- วันที่ ----------
test('addMonths: ไม่ล้นสิ้นเดือนและปีอธิกสุรทิน', () => {
  for (const [d, n, v] of [['2026-01-31', 1, '2026-02-28'], ['2024-02-29', 12, '2025-02-28'], ['2026-03-31', -1, '2026-02-28'], ['2026-12-15', 1, '2027-01-15']]) same(app('addMonths', d, n), v);
});
test('isISO: ปฏิเสธวันที่ที่ไม่มีจริง', () => { for (const [d, v] of [['2026-02-30', false], ['2026-13-01', false], ['2026-2-3', false], ['2026-02-28', true], ['2024-02-29', true]]) same(app('isISO', d), v, d); });

// ---------- ยอดกระเป๋า ----------
test('balances: รายรับ รายจ่าย โอน และไม่นับรายการวันอนาคต', () => {
  load({ wallets: [wallet('a', { init: 100000 }), wallet('b', { init: 5000 })], txns: [
    tx('1', 'income', 50000, '2026-03-01'), tx('2', 'expense', 12050, TODAY), tx('3', 'transfer', 30000, '2026-03-10', { wid2: 'b' }),
    tx('4', 'expense', 99900, '2026-03-16'), tx('5', 'transfer', 7700, '2026-04-01', { wid2: 'b' })] });
  same(get('[...balances()]'), [['a', 107950], ['b', 35000]]);
  same(get('netWorth()'), 142950, 'โอนระหว่างกระเป๋าไม่เปลี่ยนยอดรวม');
  same(get("[...balances('2026-03-16')]"), [['a', 8050], ['b', 35000]], 'เมื่อถึงวันแล้วจึงนับ');
});

// ---------- รายการประจำ ----------
const recur = x => ({ id: 'r', type: 'expense', amt: 100, wid: 'a', freq: 'month', every: 1, start: '2026-01-31', n: 0, ...x });
test('occ: รายเดือนวันที่ 31 ไม่เลื่อนไปเรื่อยๆ', () => same([0, 1, 2, 3].map(n => app('occ', recur(), n)), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']));
test('nextOf: หยุดเมื่อเลยวันสิ้นสุดหรือปิดไว้', () => {
  same(app('nextOf', recur({ n: 1, end: '2026-02-28' })), '2026-02-28', 'ตรงวันสิ้นสุดยังนับ');
  same(app('nextOf', recur({ n: 2, end: '2026-03-30' })), null); same(app('nextOf', recur({ off: true })), null); same(app('nextOf', recur({ n: 2 })), '2026-03-31');
});

// ---------- ซิงก์ ----------
const base = () => ({ wallets: [wallet('a', { mt: 1 })] });
test('mergeOps: รายการเดียวกันที่แก้สองเครื่อง ใช้อันที่แก้ทีหลัง', () => {
  load({ ...base(), txns: [tx('x', 'expense', 100, TODAY, { mt: 10 }), tx('y', 'expense', 100, TODAY, { mt: 30 })] });
  merge({ txns: [tx('x', 'expense', 200, TODAY, { mt: 20 }), tx('y', 'expense', 200, TODAY, { mt: 20 })] });
  same(get('[get("txns", "x").amt, get("txns", "y").amt]'), [200, 100]);
});
test('mergeOps: รายการที่ลบแล้วไม่กลับมา และการลบจากอีกเครื่องมีผล', () => {
  load({ ...base(), txns: [tx('y', 'expense', 100, TODAY, { mt: 10 }), tx('z', 'expense', 100, TODAY, { mt: 90 })] }, { 'txns|x': 50 });
  merge({ txns: [tx('x', 'expense', 100, TODAY, { mt: 40 })] }, { 'txns|y': 60, 'txns|z': 60 });
  same(get('S.txns.map(t => t.id)'), ['z'], 'x ลบที่เครื่องนี้, y ลบที่อีกเครื่อง, z แก้หลังถูกลบจึงยังอยู่');
});
test('mergeOps: รายการใหม่จากอีกเครื่องเข้ามาครบ และรวมซ้ำไม่เปลี่ยนอะไร', () => {
  load({ ...base(), txns: [tx('1', 'expense', 100, TODAY, { mt: 10 })] });
  const R = { wallets: [wallet('b', { mt: 5 })], txns: ['2', '3', '4'].map(i => tx(i, 'income', 700, TODAY, { mt: 20, wid: 'b' })) }; merge(R);
  same(get('S.txns.map(t => t.id).sort()'), ['1', '2', '3', '4']); same(get('[...balances()]'), [['a', -100], ['b', 2100]]);
  same(app('mergeOps', { data: R, dels: {} }), []);
});

// ---------- ชุดหมวด ----------
// หมวดตั้งต้นของรุ่น 2.13.0 (id|ชื่อ|ไอคอน|สี|หมวดแม่) ข้อมูลของผู้ใช้เดิมอ้างถึงชุดนี้ ห้ามแก้
const OLD = {
  expense: 'food|อาหารและเครื่องดื่ม|utensils|1, cafe|กาแฟและขนม|coffee|1|food, grocery|ของกินของใช้เข้าบ้าน|shopping-basket|1|food, transport|เดินทาง|bus|0, fuel|น้ำมันและรถยนต์|fuel|0|transport, home|บ้านและค่าเช่า|house|6, bills|ค่าน้ำ ไฟ เน็ต มือถือ|zap|3, shopping|ช้อปปิ้ง|shopping-bag|4, health|สุขภาพ|heart-pulse|7, fun|บันเทิงและสมาชิก|clapperboard|2, family|ครอบครัวและลูก|users|5, edu|การศึกษา|graduation-cap|6, beauty|ความงามและดูแลตัวเอง|scissors|4, travel|ท่องเที่ยว|plane|0, pet|สัตว์เลี้ยง|paw-print|5, gift|ทำบุญและของขวัญ|hand-heart|7, insure|ประกันและภาษี|umbrella|2, fee|ค่าธรรมเนียมและดอกเบี้ย|badge-percent|3, other|อื่นๆ|circle-ellipsis|0',
  income: 'salary|เงินเดือน|briefcase-business|0, bonus|โบนัสและคอมมิชชัน|trophy|3, side|งานเสริมและค้าขาย|store|1, invest|ดอกเบี้ยและปันผล|trending-up|2, refund|คืนเงินและแคชแบ็ก|rotate-ccw|6, giftin|ได้รับเป็นของขวัญ|gift|4, otherin|รายรับอื่นๆ|circle-ellipsis|5',
};
// หมวดใหม่ของรุ่น 2.14.0 (id|ชื่อ|หมวดแม่|ไอคอน)
const NEW = {
  expense: 'delivery|เดลิเวอรี|food|takeaway-box, homefee|ค่าส่วนกลาง|home|t-building-community, homefix|ซ่อมแซมและตกแต่งบ้าน|home|hammer, elec|ค่าไฟ|bills|zap, water|ค่าน้ำ|bills|droplets, net|อินเทอร์เน็ต|bills|wifi, phone|ค่ามือถือ|bills|smartphone, toll|ทางด่วนและที่จอดรถ|transport|t-barrier-block, carloan|ผ่อนรถ|transport|car-key, clothes|เสื้อผ้าและรองเท้า|shopping|shirt, gadget|เครื่องใช้ไฟฟ้าและไอที|shopping|laptop, doctor|หมอและโรงพยาบาล|health|stethoscope, medicine|ยา|health|pill, dental|ทำฟัน|health|t-dental, fitness|ฟิตเนสและกีฬา|health|dumbbell, subscr|สมาชิกรายเดือน|fun|calendar-sync, show|หนังและคอนเสิร์ต|fun|ticket, hobby|งานอดิเรก|fun|puzzle, game|เกม|fun|gamepad-2, parents|ให้พ่อแม่|family|hand-coins, school|ค่าเทอมลูก|family|t-school-bell, kids|ของใช้เด็ก|family|t-baby-bottle, ticket|ตั๋วเดินทาง|travel|tickets-plane, stay|ที่พัก|travel|hotel, activity|กิจกรรมและทัวร์|travel|map, merit|ทำบุญ|gift|temple-thai, envelope|ซองงาน|gift|mail-open, present|ของขวัญ|gift|gift',
  income: 'rentin|ค่าเช่าที่ได้รับ|invest|house-baht, welfare|บำนาญและสวัสดิการ||t-old',
};
const rowsOf = o => Object.entries(o).flatMap(([type, l]) => l.split(', ').map((r, order) => [type, order, ...r.split('|')]));
// หมวดของผู้ใช้เดิม: ไม่มีคำอธิบาย  x = { id: ช่องที่ผู้ใช้แก้ไว้ } หรือ { id: null } = ไม่มีหมวดนี้
const oldCats = (x = {}) => { const kw = Object.fromEntries(get('defaultCats()').map(c => [c.id, c.kw])); return rowsOf(OLD).filter(r => x[r[2]] !== null).map(([type, order, id, name, icon, color, parent]) => ({ id, name, icon, color: +color, kw: kw[id], parent: parent || null, type, order, ...x[id] })); };
const NEWIDS = rowsOf(NEW).map(r => r[2]), byId = l => Object.fromEntries(l.map(c => [c.id, c])), without = (c, ...k) => Object.fromEntries(Object.entries(c).filter(([x]) => !k.includes(x)));
const sug = () => get('newCats().map(c => c.id)'), ops = o => app('newCatOps', o), use = o => run('l => { apply(l); }')(run(`(${JSON.stringify(o)})`));
test('ชุดหมวดตั้งต้น: id ชื่อ และไอคอนไม่ซ้ำ หมวดแม่ถูกต้อง ไอคอนมีจริง หมวดหลักมีคำอธิบาย', () => {
  const all = get('defaultCats()'), by = byId(all), uniq = (l, m) => same(l.filter((x, i) => l.indexOf(x) !== i), [], m); uniq(all.map(c => c.id), 'id ซ้ำ');
  for (const type of ['expense', 'income']) { const l = all.filter(c => c.type === type); uniq(l.map(c => app('catKey', c.name)), 'ชื่อซ้ำ'); uniq(l.map(c => c.icon), 'ไอคอนซ้ำ'); uniq(l.map(c => c.order), 'ลำดับซ้ำ'); }
  for (const c of all) {
    assert.ok(run(`Object.hasOwn(ICONS, ${JSON.stringify(c.icon)})`), 'ไม่มีไอคอน ' + c.icon);
    if (c.parent) { const p = by[c.parent]; assert.ok(p && !p.parent && p.type === c.type, 'หมวดแม่ของ ' + c.id); same(c.color, p.color, 'สีของ ' + c.id); assert.ok(!c.desc); } else assert.ok(c.desc && [...c.desc].length <= 80, 'คำอธิบายของ ' + c.id);
  }
  same(get("(() => { S.cats = defaultCats(); reindex(); return catTree('income').filter(c => !c.parent).slice(-2).map(c => c.id); })()"), ['welfare', 'otherin'], 'รายรับอื่นๆ อยู่ท้ายสุด');
});
test('ชุดหมวดตั้งต้น: หมวดใหม่ตรงตามตารางทุกหมวด', () => {
  const by = byId(get('defaultCats()')); same(rowsOf(NEW).length, 30);
  for (const [type, , id, name, parent, icon] of rowsOf(NEW)) same([by[id]?.type, by[id]?.name, by[id]?.parent, by[id]?.icon], [type, name, parent || null, icon], id);
  same(Object.keys(by).length, rowsOf(OLD).length + 30);
});
test('ชุดหมวดตั้งต้น: หมวดของรุ่น 2.13.0 เหมือนเดิม ยกเว้นไอคอนของ bills และ fee', () => {
  const by = byId(get('defaultCats()')), changed = { bills: 'receipt-text', fee: 'percent' };
  for (const [type, , id, name, icon, color, parent] of rowsOf(OLD)) same([by[id]?.type, by[id]?.name, by[id]?.icon, by[id]?.color, by[id]?.parent], [type, name, changed[id] || icon, +color, parent || null], id);
});
test('หมวดแนะนำ: ผู้ใช้รุ่น 2.13.0 ได้หมวดใหม่ครบ ไม่มีระเบียนเดิมถูกแก้ และเพิ่มซ้ำไม่ได้อะไร', () => {
  load({ cats: oldCats({ food: { color: 8, order: 5000 } }) }); const before = byId(get('S.cats')); same(sug(), NEWIDS); same(ops({}), [], 'ไม่เลือกอะไร ไม่มีอะไรเปลี่ยน');
  const l = ops({ ids: NEWIDS }); same(l.map(o => o.id), NEWIDS); use(l); const after = byId(get('S.cats'));
  for (const id in before) same(after[id], before[id], id); same(Object.keys(after).length, Object.keys(before).length + 30);
  same(after.delivery.color, 8, 'ใช้สีเดียวกับหมวดแม่ของผู้ใช้'); for (const type of ['expense', 'income']) { const o = l.map(x => x.v).filter(c => c.type === type).map(c => c.order), top = Math.max(...Object.values(before).filter(c => c.type === type).map(c => c.order)); assert.ok(o.every((x, i) => Number.isInteger(x) && x > (i ? o[i - 1] : top)), 'ต่อท้ายตามลำดับ'); }
  same(sug(), []); same(ops({ ids: NEWIDS }), []);
});
test('หมวดแนะนำ: ไม่เสนอหมวดที่มีชื่อเดียวกัน เคยลบ ซ่อนไว้ หรือหมวดแม่ใช้ไม่ได้', () => {
  const lack = (cats, dels) => { load({ cats }, dels); const s = sug(); return NEWIDS.filter(i => !s.includes(i)); }, mine = (name, x) => ({ id: 'u1', name, type: 'expense', icon: 'tag', color: 0, kw: '', parent: null, order: 99, ...x });
  same(lack([...oldCats(), mine('ค่าไฟ')]), ['elec']); same(lack([...oldCats(), mine(' ค่า ไฟ ', { off: true })]), ['elec']); same(lack([...oldCats(), mine('ค่าไฟฟ้า')]), ['elec'], 'คนละคำแต่เรื่องเดียวกัน'); same(lack([...oldCats(), mine('ค่าไฟ', { type: 'income' })]), [], 'คนละชนิด');
  same(lack([...oldCats(), mine('ชื่ออื่น', { id: 'toll', off: true })]), ['toll']); same(lack(oldCats(), { 'cats|water': 5 }), ['water']);
  const kids = ['ticket', 'stay', 'activity']; same(lack(oldCats({ travel: null })), kids); same(lack(oldCats({ travel: { off: true } })), kids); same(lack(oldCats({ travel: { parent: 'fun' } })), kids, 'แม่กลายเป็นหมวดย่อย');
  same(lack(oldCats({ pet: null })), [], 'หมวดชุดแรกที่หายไป ไม่เสนอคืน'); assert.ok(!sug().includes('pet'));
});
test('หมวดแนะนำ: ไอคอนค่าไฟไม่ซ้ำกับหมวดแม่', () => {
  const elec = (x, o = {}) => { load({ cats: oldCats(x) }); return ops({ ids: ['elec'], ...o }).find(p => p.id === 'elec').v.icon; };
  same([elec(), elec({ bills: { icon: 'receipt-text' } }), elec({ bills: { icon: 'house' } }), elec({}, { icons: true })], ['house-plug', 'zap', 'zap', 'zap']);
});
test('เปลี่ยนไอคอนหมวดเดิม: เฉพาะ bills และ fee ที่ยังเป็นไอคอนเดิม แก้แค่ช่อง icon', () => {
  load({ cats: [...oldCats({ bills: { name: 'บิลบ้าน', color: 9 } }), { id: 'elec', name: 'ค่าไฟ', type: 'expense', icon: 'house-plug', color: 3, kw: '', parent: 'bills', order: 50 }] }); const before = byId(get('S.cats')), l = ops({ icons: true });
  same(l.map(o => [o.id, o.v.icon]).sort(), [['bills', 'receipt-text'], ['fee', 'percent']]); for (const o of l) same(without(o.v, 'icon'), without(before[o.id], 'icon')); use(l); same(ops({ icons: true }), []); same(get('get("cats", "elec").icon'), 'house-plug');
  load({ cats: oldCats({ bills: { icon: 'house' }, home: { icon: 'zap' } }) }); same(ops({ icons: true }).map(o => o.id), ['fee']);
});
test('ใส่คำอธิบายหมวดเดิม: แก้แค่ช่อง desc ข้ามหมวดที่เปลี่ยนชื่อหรือมีคำอธิบายแล้ว', () => {
  load({ cats: oldCats({ food: { name: 'ของกิน' }, home: { desc: 'ของฉัน' }, pet: { desc: '' } }) }); const before = byId(get('S.cats')), D = get('CAT_DESC'), l = ops({ desc: true }), skipped = ['food', 'home', 'pet', 'cafe', 'grocery', 'fuel'];
  same(l.map(o => o.id), Object.keys(before).filter(i => !skipped.includes(i))); for (const o of l) { same(o.v.desc, D[o.id]); same(without(o.v, 'desc'), before[o.id]); } use(l); same(ops({ desc: true }), []);
  load({ cats: oldCats() }); const b = ops({ icons: true, desc: true }).filter(o => o.id === 'bills'); same(b.map(o => [o.v.icon, o.v.desc]), [['receipt-text', D.bills]], 'เลือกทั้งสองข้อ ได้ระเบียนเดียวที่แก้ครบ');
});
test('cleanData: เก็บคำอธิบายหมวดและตัดที่ 80 ตัวอักษร', () => {
  const c = d => app('cleanData', { cats: [{ id: 'a', name: 'ก', type: 'expense', ...d }] }).cats[0]; same(c({ desc: 'เช่น ค่าไฟ' }).desc, 'เช่น ค่าไฟ'); same(c({ desc: 'ก'.repeat(200) }).desc.length, 80); same(c({ desc: '' }).desc, ''); assert.ok(!('desc' in c({})) && !('desc' in c({ desc: 5 })));
});
test('ซิงก์: คำอธิบายไปถึงอีกเครื่อง และไม่หายเมื่อผ่านเครื่องรุ่นเก่า', () => {
  const at = (mt, x) => oldCats({ food: { mt, ...x } }); load({ cats: at(10) }); merge({ cats: at(20, { desc: 'ใหม่' }) }); same(get('get("cats", "food").desc'), 'ใหม่');
  merge({ cats: at(20) }); same(get('get("cats", "food").desc'), 'ใหม่', 'เวลาแก้เท่ากันแต่ช่องหาย'); load({ cats: at(20) }); merge({ cats: at(20, { desc: 'ใหม่' }) }); same(get('get("cats", "food").desc'), 'ใหม่'); merge({ cats: at(30, { desc: '' }) }); same(get('get("cats", "food").desc'), '', 'ล้างทีหลังมีผล');
});
test('ซิงก์: เครื่องใหม่ไม่ทำให้หมวดของผู้ใช้เดิมเปลี่ยนเอง แต่หมวดที่ใช้หรือเลือกเพิ่มไปถึง', () => {
  const old = oldCats(), all = get('defaultCats()'); load({ ...base(), cats: old }); merge({ cats: all }); same(byId(get('S.cats')), byId(old));
  merge({ cats: all, txns: [tx('1', 'expense', 100, TODAY, { cid: 'elec', mt: 5 })] }); same(get('S.cats.map(c => c.id)').filter(i => NEWIDS.includes(i)), ['elec']);
  merge({ cats: all.map(c => c.id === 'toll' ? { ...c, mt: 9 } : c) }); same(get('S.cats.map(c => c.id)').filter(i => NEWIDS.includes(i)), ['elec', 'toll']);
});

// ---------- ซิงก์: คำอธิบายหมวดกับเครื่องรุ่นก่อน 2.14.0 ----------
const food = (mt, x = {}) => oldCats({ food: { mt, ...x } }).filter(c => c.id === 'food'), syncOps = (cats, data = {}) => app('mergeOps', { data: { cats, ...data }, dels: {} });
test('ซิงก์รุ่นเก่า: ระเบียนใหม่กว่าที่ไม่มีคีย์ desc ได้ชื่อและลำดับใหม่ แต่คำอธิบายเดิมยังอยู่', () => {
  load({ cats: food(10, { desc: 'เดิม' }) }); merge({ cats: food(20, { name: 'ของกิน', order: 77 }) });
  same(get('S.cats'), food(20, { name: 'ของกิน', order: 77, desc: 'เดิม' })); same(syncOps(food(20, { name: 'ของกิน', order: 77 })), [], 'รวมซ้ำไม่มีอะไรเปลี่ยน');
});
test('ซิงก์รุ่นเก่า: desc เป็นค่าว่างและใหม่กว่า แปลว่าผู้ใช้ลบเอง ไม่เติมคืนทั้งสองทาง', () => {
  load({ cats: food(10, { desc: 'เดิม' }) }); merge({ cats: food(20, { desc: '' }) }); same(get('S.cats'), food(20, { desc: '' })); same(syncOps(food(10, { desc: 'เดิม' })), []);
});
test('ซิงก์รุ่นเก่า: ระเบียนในเครื่องใหม่กว่าแต่ไม่มีคีย์ desc ได้ op เติมคำอธิบาย', () => {
  load({ cats: food(20, { name: 'ของกิน' }) }); const v = food(20, { name: 'ของกิน', desc: 'เดิม' })[0];
  same(syncOps(food(10, { desc: 'เดิม' })), [{ s: 'cats', id: 'food', v }]); same(syncOps(food(10)), []); same(syncOps(food(10, { desc: '' })), []);
});
test('ซิงก์รุ่นเก่า: รวมไปกลับสองเครื่อง จบแล้วเหมือนกันและไม่มี op เพิ่ม', () => {
  const X = food(10, { desc: 'เดิม' }), Y = food(20, { order: 77 }), none = food(20, { desc: '' });
  for (const [a, b] of [[X, Y], [Y, X], [X, none], [none, X], [Y, none], [none, Y], [food(20, { desc: 'เดิม' }), Y]]) {
    load({ cats: b }); merge({ cats: a }); const B = get('S.cats'); load({ cats: a }); merge({ cats: B }); const A = get('S.cats');
    same(A, B); same(syncOps(B), []); load({ cats: B }); same(syncOps(A), []);
  }
});
test('ซิงก์รุ่นเก่า: store อื่นไม่ถูกเติมช่อง ระเบียนที่ชนะเหมือนเดิมทุกช่อง', () => {
  const t = [tx('x', 'expense', 100, TODAY, { mt: 10, desc: 'ก' }), tx('y', 'expense', 100, TODAY, { mt: 30 })], w = wallet('a', { mt: 10, desc: 'ก' }); load({ wallets: [w], txns: t });
  const t2 = [tx('x', 'expense', 200, TODAY, { mt: 20 }), tx('y', 'expense', 200, TODAY, { mt: 20, desc: 'ข' })], w2 = wallet('a', { mt: 20, name: 'ใหม่' });
  const l = app('mergeOps', { data: { wallets: [w2], txns: t2 }, dels: {} }); same(l.length, 2); same(l.find(o => o.s === 'wallets').v, w2); same(l.find(o => o.s === 'txns').v, t2[0]);
});

// ---------- เก็บหมวดเข้ากรุ ----------
const mk = (id, x = {}) => ({ id, name: id, type: 'expense', icon: 'tag', color: 0, kw: '', parent: null, order: 0, off: false, ...x });
const CAR = () => [mk('car', { name: 'รถ', order: 0 }), mk('fuel', { name: 'น้ำมัน', kw: 'เติมถัง', parent: 'car', order: 1000 }), mk('loan', { name: 'ผ่อนรถ', parent: 'car', order: 2000 }), mk('home', { name: 'บ้าน', order: 3000 }), mk('other', { name: 'อื่นๆ', order: 9000 })];
const offs = () => get('S.cats.filter(offCat).map(c => c.id)').sort(), flip = (ids, on) => use(app('catOffOps', ids, on));
test('กรุ: เก็บหมวดหลัก หมวดย่อยถูกซ่อนตาม แก้ระเบียนเดียว และกลับมาเหมือนเดิม', () => {
  load({ cats: CAR() }); same(app('catOffOps', ['car'], true).map(o => o.id), ['car']); flip(['loan'], true); same(offs(), ['loan']); flip(['car'], true); same(offs(), ['car', 'fuel', 'loan']); same(get('catTree("expense").map(c => c.id)'), ['home', 'other']); same(get('offTree("expense").map(c => c.id)'), ['car', 'fuel', 'loan']);
  flip(['car'], false); same(offs(), ['loan'], 'หมวดย่อยที่เก็บไว้ก่อนแล้วยังอยู่ในกรุ'); flip(['loan'], false); same(byId(get('S.cats')), byId(CAR()));
});
test('กรุ: เรียกหมวดย่อยกลับ ได้หมวดหลักด้วย แต่หมวดย่อยอื่นยังอยู่ในกรุ', () => { load({ cats: CAR() }); flip(['car'], true); flip(['fuel'], false); same(offs(), ['loan']); });
test('กรุ: เลือกหมวดหลักพร้อมหมวดย่อย แล้วเรียกหมวดหลักกลับ ได้ครบ', () => { load({ cats: CAR() }); flip(['car', 'fuel', 'loan'], true); flip(['car'], false); same(offs(), []); });
test('กรุ: หมวดอื่นๆ เก็บไม่ได้ แม้หมวดหลักของมันถูกเก็บ', () => { load({ cats: CAR() }); same(app('catOffOps', ['other'], true), []); load({ cats: [mk('car'), mk('other', { parent: 'car' })] }); flip(['car'], true); same(offs(), ['car']); same(get('catTree("expense").map(c => c.id)'), ['other']); });
test('กรุ: ยอดเงิน ยอดตามหมวด และรายการเดิมไม่เปลี่ยน', () => {
  const d = { ...base(), cats: CAR(), wallets: [wallet('a')], txns: [tx('1', 'expense', 500, TODAY, { cid: 'fuel', note: 'เติมถัง' }), tx('2', 'expense', 700, TODAY, { cid: 'car' })], budgets: [{ id: 'b', cids: ['car'], amt: 9000, kind: 'month', roll: false, created: TODAY }] };
  load(d); const snap = () => get('[[...balances()], S.txns, S.budgets, S.txns.map(t => [catOf(t).name, rootCat(catOf(t)).name])]'), was = snap(); flip(['car'], true); same(snap(), was);
});
test('กรุ: ไม่เดาหรือเสนอหมวดในกรุ เรียกกลับแล้วเดาได้เหมือนเดิม', () => {
  const g = () => get('guessCat("เติมถัง", "expense")?.id ?? null'); load({ cats: CAR(), txns: [tx('1', 'expense', 500, TODAY, { cid: 'fuel', note: 'เติมถัง' }), tx('2', 'expense', 500, TODAY, { cid: 'fuel', note: 'เติมถัง' })] }); same([g(), get('tops("expense").length'), get('frequent("expense")[0].id')], ['fuel', 1, 'fuel']);
  flip(['car'], true); same([g(), get('tops("expense").length'), get('frequent("expense").map(c => c.id)')], [null, 0, ['home', 'other']]); flip(['car'], false); same(g(), 'fuel');
});
test('กรุ: สถานะอยู่ครบหลังสำรองและซิงก์', () => {
  load({ cats: CAR() }); same(app('cleanData', { cats: [mk('x', { off: true })] }).cats[0].off, true); merge({ cats: [{ ...CAR()[0], off: true, mt: 20 }] }); same(offs(), ['car', 'fuel', 'loan']);
});

// ---------- ช่องจดเร็ว ----------
const line = (s, cats = get('defaultCats()')) => { load({ wallets: get('defaultWallets()'), cats }); return app('parseLine', s).map(r => [r.type, r.amt, r.date, r.cid]); };
test('parseLine: รายจ่ายหนึ่งรายการ', () => same(line('กาแฟ 65'), [['expense', 6500, TODAY, 'cafe']]));
test('parseLine: สองรายการในบรรทัดเดียว', () => same(line('ข้าว 50 กาแฟ 40'), [['expense', 5000, TODAY, 'food'], ['expense', 4000, TODAY, 'cafe']]));
test('parseLine: รายรับ', () => same(line('เงินเดือน 25000'), [['income', 2500000, TODAY, 'salary']]));
test('parseLine: ยอดแบบ 1.2k', () => same(line('ค่าไฟ 1.2k', oldCats()), [['expense', 120000, TODAY, 'bills']]));
test('parseLine: เมื่อวาน', () => same(line('ข้าวมันไก่ 50 เมื่อวาน'), [['expense', 5000, '2026-03-14', 'food']]));

const cid = (s, cats) => line(s, cats).map(r => r[3])[0], sortId = l => [...l].sort((a, b) => a.id < b.id ? -1 : 1); // เปิดแอพใหม่แล้วหมวดเรียงตาม id
test('ช่องจดเร็วกับชุดใหม่: ได้หมวดย่อยที่ตรง', () => {
  for (const cats of [get('defaultCats()'), sortId(get('defaultCats()'))]) for (const [s, id] of [['ค่าไฟ 1200', 'elec'], ['ทางด่วน 50', 'toll'], ['หาหมอ 500', 'doctor'], ['lineman 150', 'delivery'], ['กาแฟ 65', 'cafe'], ['ข้าว 50', 'food'], ['รถเมล์ 15', 'transport'], ['รับค่าเช่า 5000', 'rentin'], ['ค่าเช่า 5000', 'home'], ['จ่ายประกันสังคม 750', 'insure']]) same(cid(s, cats), id, s);
});
test('ช่องจดเร็วกับชุดเดิมที่ไม่มีหมวดใหม่: ได้หมวดเดิม', () => {
  for (const cats of [oldCats(), sortId(oldCats())]) for (const [s, id] of [['ค่าไฟ 1200', 'bills'], ['ทางด่วน 50', 'transport'], ['หาหมอ 500', 'health'], ['กาแฟ 65', 'cafe']]) same(cid(s, cats), id, s);
});
test('ช่องจดเร็ว: คำที่ผู้ใช้ตั้งเองมาก่อนเมื่อยาวเท่ากัน', () => {
  const D = get('defaultCats()'), add = (id, w) => D.map(c => c.id === id ? { ...c, kw: c.kw + ' ' + w } : c), mine = { id: 'zz', name: 'ค่าไฟ', type: 'expense', icon: 'tag', color: 0, kw: '', parent: null, order: 99 };
  same(cid('ค่ามือถือ 300', D), 'phone'); same(cid('ค่ามือถือ 300', add('bills', 'ค่ามือถือ')), 'bills', 'หมวดแม่ที่ผู้ใช้เติมคำเอง'); same(cid('ค่าไฟ 900', [...D, mine]), 'zz'); same(cid('ค่าไฟ 900', [mine, ...D]), 'zz');
});
test('learnWord: ไม่เติมคำที่หมวดนั้นมีอยู่แล้วซ้ำ', () => {
  load({ cats: get('defaultCats()') }); same(app('learnWord', 'ค่าไฟ', 'bills').ops, []);
  const l = app('learnWord', 'ทางด่วน', 'transport').ops; same(l.map(o => [o.id, o.v.kw.split(' ').filter(w => w === 'ทางด่วน').length]), [['transport', 1], ['toll', 0]]); use(l); same(app('matchKw', 'ทางด่วน').cat.id, 'transport');
});

// ---------- ช่องจดเร็ว: ทิป เงินคืน และจุลภาคทศนิยม ----------
const flow = (s, cats) => line(s, cats).map(r => [r[0], r[1], r[3]]);
test('ช่องจดเร็ว: ทิปที่ให้เป็นรายจ่าย ทิปที่ได้เป็นรายรับ', () => {
  for (const cats of [get('defaultCats()'), oldCats()]) for (const [s, ...want] of [
    ['ให้ทิป 50', ['expense', 5000, 'other']], ['ทิป 20', ['expense', 2000, 'other']], ['จ่ายทิป 20', ['expense', 2000, 'other']], ['ได้ทิป 100', ['income', 10000, 'bonus']], ['ได้รับทิป 100', ['income', 10000, 'bonus']], ['รับทิป 100', ['income', 10000, 'bonus']], ['+ทิป 50', ['income', 5000, 'bonus']],
    ['ค่าแท็กซี่ 120 ทิป 20', ['expense', 12000, 'transport'], ['expense', 2000, 'transport']], ['เงินเดือน 25000, ทิป 20', ['income', 2500000, 'salary'], ['expense', 2000, 'other']]]) same(flow(s, cats), want, s);
  same(flow('ค่าแท็กซี่ 120 ทิป 20', get('defaultCats()').map(c => c.id === 'bonus' ? { ...c, off: true } : c)), [['expense', 12000, 'transport'], ['expense', 2000, 'transport']], 'เก็บหมวดโบนัสเข้ากรุแล้วยังแยกได้');
});
test('ช่องจดเร็ว: เงินคืนเป็นรายรับ คืนเงินให้คนอื่นเป็นรายจ่าย', () => {
  for (const [s, type, amt, id] of [['รับคืน 200', 'income', 20000, 'refund'], ['ได้คืน 50', 'income', 5000, 'refund'], ['ได้รับเงินคืน 50', 'income', 5000, 'refund'], ['ได้เงินคืน 300', 'income', 30000, 'refund'], ['แคชแบ็ก 30', 'income', 3000, 'refund'], ['แคชแบค 30', 'income', 3000, 'refund'], ['Cashback 30', 'income', 3000, 'refund'], ['refund 30', 'income', 3000, 'refund'], ['คืนภาษี 900', 'income', 90000, 'refund'],
    ['คืนเงินให้แม่ 500', 'expense', 50000, 'parents'], ['คืนเงินให้เอก 500', 'expense', 50000, 'other'], ['คืนให้เพื่อน 200', 'expense', 20000, 'other'], ['+คืนเงินให้แม่ 500', 'income', 50000, 'refund']]) same(flow(s), [[type, amt, id]], s);
  const no = f => get('defaultCats()').flatMap(f); same(flow('รับคืน 200', no(c => c.id === 'refund' ? { ...c, off: true } : c)), [['income', 20000, 'otherin']], 'หมวดคืนเงินอยู่ในกรุ'); same(flow('รับคืน 200', no(c => c.id === 'refund' ? [] : c)), [['income', 20000, 'otherin']], 'ไม่มีหมวดคืนเงิน');
});
test('ช่องจดเร็ว: หนี้ การโอน และหมวดที่เคยเลือกเองยังทำงานเหมือนเดิม', () => {
  const debt = (id, dir, person) => ({ id, dir, person, due: null, note: '' }), row = (d, type) => tx('t' + d, type, 50000, '2026-03-01', { wid: 'w-cash', debtId: d });
  const set = (x = {}) => load({ wallets: get('defaultWallets()'), cats: get('defaultCats()'), ...x }), one = s => app('parseLine', s)[0];
  set({ debts: [debt('d1', 'lend', 'ต้น'), debt('d2', 'borrow', 'แม่')], txns: [row('d1', 'expense'), row('d2', 'income')] });
  same([one('ต้นคืนเงิน 500').type, one('ต้นคืนเงิน 500').debt?.id], ['income', 'd1']); same([one('คืนเงินให้แม่ 500').type, one('คืนเงินให้แม่ 500').debt?.id], ['expense', 'd2']); same([one('คืนเงินให้แม่ 900').type, one('คืนเงินให้แม่ 900').debt], ['expense', undefined], 'เกินหนี้ที่ค้าง');
  same(one('ถอนเงิน 1000').type, 'transfer');
  const past = (note, type, cid) => { set({ txns: [tx('p', type, 100, TODAY, { note, cid })] }); return [one(note + ' 50').type, one(note + ' 50').cid]; };
  set({ txns: [tx('p', 'expense', 100, TODAY, { note: 'ทิป', cid: 'other' })] }); same(app('parseLine', 'ค่าแท็กซี่ 120 ทิป 20').map(r => r.cid), ['transport', 'transport'], 'เคยจดทิปไว้ในอื่นๆ');
  same(past('ให้ทิป', 'expense', 'food'), ['expense', 'food']); same(past('รับคืน', 'income', 'side'), ['income', 'side']); same(past('ทิป', 'income', 'bonus'), ['expense', 'other'], 'ชนิดไม่ตรงกัน ไม่ใช้หมวดเดิม');
});
test('ช่องจดเร็ว: จุลภาคทศนิยมอ่านเหมือน parseAmount และไม่มีเศษค้างในบันทึก', () => {
  load({ wallets: get('defaultWallets()'), cats: get('defaultCats()') }); const p = s => app('parseLine', s).map(r => [r.note, r.amt]);
  for (const [n, v] of [['1,50', 150], ['12,50', 1250], ['12,5', 1250], ['1234,50', 123450], ['1.234,50', 123450], ['1.234.567,5', 123456750], ['๑๒,๕๐', 1250], ['1,500', 150000], ['1,234.50', 123450], ['1,234,567.25', 123456725], ['12.50', 1250], ['50', 5000]]) { same(p('ข้าว ' + n), [['ข้าว', v]], n); same(app('parseAmount', n), v, n); }
  for (const [s, ...want] of [['ข้าว 50, กาแฟ 60', ['ข้าว', 5000], ['กาแฟ', 6000]], ['ข้าว 50,กาแฟ 40', ['ข้าว', 5000], ['กาแฟ', 4000]], ['ข้าว 1,50 กาแฟ 12,50', ['ข้าว', 150], ['กาแฟ', 1250]], ['iPhone 15 32000', ['iPhone 15', 3200000]], ['ข้าว 12,50 บาท', ['ข้าว', 1250]], ['ชานม 12,50x2', ['ชานม', 2500]], ['ข้าว 10+12,50', ['ข้าว', 2250]], ['ข้าว 1,5k', ['ข้าว', 150000]]]) same(p(s), want, s);
});

// ---------- ไฟล์สำรอง ----------
const full = () => run('(() => { const d = sampleData(), g = "0123456789abcdef0123"; d.txns.push({ ...d.txns[0], id: g, fileId: "pic1", mt: 5, fx: { c: "JPY", a: 100000, r: 0.22 } }); d.files = [{ id: "pic1", data: "data:image/png;base64,AAAA" }]; for (const s of STORES) if (s !== "meta") S[s] = d[s] || []; S.meta = { ...DEF_META, monthStart: 25, pin: { salt: "s", hash: "h" } }; DEL.clear(); DEL.set("txns|gone", 77); reindex(); })()');
// ช่องที่ไม่มีค่าอาจถูกเติมเป็น null, "" หรือ false ตอนเปิดไฟล์ ซึ่งมีความหมายเท่าเดิม จึงเทียบเฉพาะช่องที่มีค่า
const tidy = v => Array.isArray(v) ? v.map(tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== '' && x !== false).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => [k, tidy(x)])) : v;
const roundTrip = async pw => {
  full(); const want = get('Object.fromEntries(STORES.filter(s => s !== "meta").map(s => [s, S[s]]))'), text = await run('makeBackup')(pw), b = plain(await run('openBackup')(text, pw || undefined));
  assert.ok(want.txns.length > 100); for (const s in want) same(tidy(b.data[s]), tidy(want[s]), s);
  same(b.dels, { 'txns|gone': 77 }); same(b.meta.monthStart, 25); assert.ok(!text.includes('"pin"'), 'รหัสล็อกต้องไม่อยู่ในไฟล์'); return text;
};
test('ไฟล์สำรองไม่มีรหัสผ่าน: เปิดแล้วได้ข้อมูลเดิมครบ', () => roundTrip(''));
test('ไฟล์สำรองมีรหัสผ่าน: เปิดได้ครบ รหัสผิดหรือไม่ใส่รหัสเปิดไม่ได้', async () => {
  const text = await roundTrip('ลับ1234'); assert.ok(!text.includes('เงินเดือน'), 'เนื้อไฟล์ต้องถูกเข้ารหัส');
  const why = pw => run('openBackup')(text, pw).then(() => 'เปิดได้', e => e.message); same([await why('ผิด'), await why()], ['wrong', 'password']);
});

// ---------- เปิดข้อมูลตอนเริ่มแอพ ----------
// fails = จำนวนครั้งแรกที่ล้มเหลว  at: 'open' | 'blocked' | 'read' | 'none' (เบราว์เซอร์ไม่มี indexedDB)
const boot = async (fails, at) => {
  load(); let n = 0; const later = f => setTimeout(f, 0), rows = { wallets: [wallet('a')], txns: [tx('1', 'expense', 100, TODAY)] };
  const db = bad => ({ close: noop, transaction: s => ({ objectStore: () => ({ getAll: () => { const r = {}; later(() => bad ? r.onerror() : (r.result = run(`(${JSON.stringify(rows[s] || [])})`), r.onsuccess())); return r; } }) }) });
  if (at === 'none') delete box.indexedDB; else box.indexedDB = { open: () => { const bad = ++n <= fails, r = {}; later(() => bad && at === 'open' ? r.onerror() : bad && at === 'blocked' ? r.onblocked() : (r.result = db(bad), r.onsuccess())); return r; } };
  run('DB.db = null; DB.bad = DB.memory = false'); const ok = await run('openData')(1); return [ok, n, ...get('[DB.bad, DB.memory, S.wallets.length, S.txns.length]')];
};
test('openData: ครั้งแรกล้มเหลว ครั้งที่สองสำเร็จ ได้ข้อมูลเดิม', async () => { for (const at of ['open', 'blocked', 'read']) same(await boot(1, at), [true, 2, false, false, 1, 1], at); });
test('openData: ล้มเหลวสองครั้งคืน false และไม่เข้าโหมดชั่วคราวเอง', async () => {
  for (const at of ['open', 'blocked', 'read']) same(await boot(9, at), [false, 2, true, false, 0, 0], at);
  same(await boot(0, 'none'), [false, 0, true, false, 0, 0]);
});
test('startMemory: มีกระเป๋าให้จด และไม่เขียนลงเครื่อง', async () => {
  await boot(9, 'read'); run('startMemory()'); same(get('[DB.memory, S.wallets.length, S.txns.length, SY.on()]'), [true, 2, 0, false]);
  run('DB.db = { transaction() { throw Error("ห้ามเขียน"); } }'); await run('DB.write([up("txns", { id: "1" })])');
});

// ---------- ตัวจับข้อผิดพลาด ----------
const ERRS = 'luea-kep-errors', ORIGIN = 'https://test.invalid';
// จดหนึ่งรายการ msg = ข้อความ, file = ไฟล์จากเหตุการณ์ error, stack = ของ error
const err = (msg, { name = 'TypeError', stack = '', file = '' } = {}) => run('(m, n, s, f) => { const e = Error(m); e.name = n; e.stack = s; return Guard.note(e, { file: f }); }')(msg, name, stack, file);
const raw = (msg, file = '') => run('(m, f) => Guard.note(null, { msg: m, file: f })')(msg, file), errs = () => get('Guard.list()');
test('บันทึกข้อผิดพลาด: เก็บ 20 รายการล่าสุด ตัด origin และตัดข้อความที่ 200 ตัวอักษร', () => {
  run('Guard.clear()'); for (let i = 0; i < 25; i++) err('ครั้งที่ ' + i); same(errs().length, 20); same([errs()[0].m, errs()[19].m], ['TypeError: ครั้งที่ 5', 'TypeError: ครั้งที่ 24']); same(JSON.parse(mem.get(ERRS)).length, 20);
  run('Guard.clear()'); same(errs(), []); const at = `${ORIGIN}/js/views.js:10:5`;
  err(`โหลด ${ORIGIN}/js/a.js ไม่ได้ ` + 'ก'.repeat(400), { file: at, stack: ['TypeError: x', ...Array.from({ length: 9 }, (_, i) => `    at f${i} (${ORIGIN}/js/views.js?v=1:${i}:5)`)].join('\n') });
  const x = errs()[0]; same(x.m.length, 200); same([x.v, x.r, x.f, x.s.length, x.s[0]], [get('APP.version'), 'overview', 'js/views.js:10:5', 5, 'at f0 (js/views.js:0:5)']); assert.ok(x.t > 0 && !mem.get(ERRS).includes('test.invalid'));
});
test('บันทึกข้อผิดพลาด: ข้ามส่วนขยายเบราว์เซอร์ Script error. ResizeObserver และ AbortError', () => {
  run('Guard.clear()');
  for (const k of ['chrome', 'moz', 'safari', 'safari-web']) { same(raw('Uncaught Error: x', k + '-extension://abc/a.js:1:2'), false, k); same(err('x', { stack: `Error: x\n    at f (${k}-extension://abc/a.js:1:2)` }), false, k); }
  same([raw('Script error.'), raw('ResizeObserver loop completed with undelivered notifications.', ORIGIN + '/:0:0'), err('ยกเลิก', { name: 'AbortError' })], [false, false, false]); same(errs(), []);
  same([raw('Script error.', ORIGIN + '/js/a.js:1:2'), raw('Uncaught Error: จริง', ORIGIN + '/js/a.js:1:2')], [true, true]); same(errs().map(x => x.m), ['Script error.', 'Error: จริง']);
});
test('บันทึกข้อผิดพลาด: ไม่เก็บข้อมูลที่ติดมากับข้อความ แต่เก็บชื่อในโค้ด', () => {
  run('Guard.clear()'); const e = m => { err(m); return errs().pop().m; };
  for (const m of [`Unexpected token 'ก', ..."note":"กาแฟลับ 6500"... is not valid JSON`, 'ไม่พบ "กาแฟลับ 6500"', "Can't use 'กาแฟลับ 6500'", 'บัญชี ลับ6500@example.com ใช้ไม่ได้']) assert.ok(!/ลับ|6500/.test(e(m)), e(m));
  same(e("Cannot read properties of null (reading 'name')"), "TypeError: Cannot read properties of null (reading 'name')");
  for (const v of ['null', 'undefined', '{ amt: 6500 }', '"ข้อความ"', '5']) same(run(`Guard.note(${v})`), true, v); assert.ok(!JSON.stringify(errs()).includes('6500'));
});
test('คัดลอกรายละเอียด: มีเลขรุ่น หน้า และข้อผิดพลาด ไม่มี origin ของเว็บ', () => {
  run('Guard.clear()'); assert.ok(run('Guard.report()').includes('ไม่มีข้อผิดพลาดที่บันทึกไว้')); err(`พัง ${ORIGIN}/x`, { file: ORIGIN + '/js/a.js:1:2', stack: `at f (${ORIGIN}/js/a.js:1:2)` });
  const s = run('Guard.report()'); for (const w of [get('APP.version'), 'หน้า: overview', 'เบราว์เซอร์: test', 'พัง', 'js/a.js:1:2']) assert.ok(s.includes(w), w); assert.ok(!s.includes('test.invalid'));
});
test('บันทึกข้อผิดพลาด: localStorage ใช้ไม่ได้ก็ไม่โยน error ต่อ', () => {
  run('Guard.clear()'); const ls = box.localStorage, no = () => { throw Error('ปิดไว้'); };
  try { box.localStorage = { ...ls, setItem: no }; same(err('ก'), true); same(errs().length, 1, 'ยังคัดลอกได้ในรอบนี้'); box.localStorage = { getItem: no, setItem: no, removeItem: no }; same(err('ข'), true); run('Guard.report(); Guard.clear()'); } finally { box.localStorage = ls; }
  mem.set(ERRS, 'เสีย{'); same(err('ค'), true); mem.set(ERRS, '{"a":1}'); same(err('ง'), true); run('Guard.clear()');
});

// ---------- รอบบิลบัตรเครดิต ----------
const cc = (cut, due, x = {}) => wallet('c', { kind: 'credit', cut, due, ...x }), cyc = (at, expr = 'get("wallets", "c")') => get(`cardCycle(${expr}${at ? `, ${JSON.stringify(at)}` : ''})`);
const swipe = (amt, date, x) => tx('s' + date + amt, 'expense', amt, date, { wid: 'c', ...x }), pay = (amt, date) => tx('p' + date + amt, 'transfer', amt, date, { wid2: 'c' });
const card = (w, txns = [], x = {}) => load({ wallets: [wallet('a', { init: 1e7 }), w], txns, ...x }), days = at => { const c = cyc(at); return [c.lastCut, c.due]; };
test('รอบบิล: วันตัดรอบล่าสุดและวันครบกำหนด', () => {
  card(cc(25, 10), [swipe(100000, '2026-02-20')]); same(days(), ['2026-02-25', '2026-03-10']); same(cyc().state, 'late'); same(cyc('2026-03-10').state, 'open', 'วันครบกำหนดยังไม่เลย');
  card(cc(5, 25)); same(days(), ['2026-03-05', '2026-03-25']); same(days('2026-03-04'), ['2026-02-05', '2026-02-25']);
  card(cc(25, 10)); same(days('2026-12-26'), ['2026-12-25', '2027-01-10'], 'ข้ามปี'); same(days('2027-01-15'), ['2026-12-25', '2027-01-10']); card(cc(15, 15)); same(days(), ['2026-03-15', '2026-04-15'], 'วันเดียวกันคือเดือนถัดไป');
});
test('รอบบิล: วันที่เกินจำนวนวันของเดือนใช้วันสุดท้าย และวันตัดรอบที่ตรงกับ at นับเป็นรอบนั้น', () => {
  card(cc(31, 15)); same(days(), ['2026-02-28', '2026-03-15']); same(days('2026-02-28'), ['2026-02-28', '2026-03-15']); same(days('2026-02-27'), ['2026-01-31', '2026-02-15']); same(days('2024-02-29')[0], '2024-02-29'); same(days('2026-03-31')[0], '2026-03-31');
  card(cc(10, 31)); same(days('2026-02-20'), ['2026-02-10', '2026-02-28']); card(cc(30, 31)); same(days('2026-02-28'), ['2026-02-28', '2026-03-31'], 'วันครบกำหนดต้องอยู่หลังวันตัดรอบเสมอ');
});
test('รอบบิล: แยกยอดตามบิลกับยอดที่ยังไม่ตัด', () => {
  const l = [swipe(100000, '2026-02-25'), swipe(30000, '2026-02-26')]; card(cc(25, 10), l); let c = cyc(); same([c.stmt, c.paid, c.left, c.current, c.state], [100000, 0, 100000, 30000, 'late'], 'รูดวันตัดรอบอยู่ในบิล');
  card(cc(5, 25), [swipe(100000, '2026-03-01'), swipe(30000, '2026-03-10'), swipe(9900, '2026-03-20')]); c = cyc(); same([c.stmt, c.left, c.current, c.state], [100000, 100000, 30000, 'open'], 'รายการวันอนาคตไม่นับ');
  card(cc(5, 25, { init: 5000 })); c = cyc(); same([c.stmt, c.left, c.current, c.state], [0, 0, 0, 'paid'], 'ยอดบวกไม่ใช่หนี้');
});
test('รอบบิล: จ่ายบางส่วน จ่ายครบ และจ่ายเกิน', () => {
  for (const [w, d1, d2, st] of [[cc(5, 25), '2026-03-01', '2026-03-10', 'open'], [cc(25, 10), '2026-02-20', '2026-03-01', 'late']]) {
    const l = [swipe(100000, d1), swipe(30000, d2)]; card(w, [...l, pay(40000, d2)]); let c = cyc(); same([c.paid, c.left, c.current, c.state], [40000, 60000, 30000, st]);
    card(w, [...l, pay(40000, d2), pay(60000, '2026-03-12')]); c = cyc(); same([c.stmt, c.left, c.current, c.state], [100000, 0, 30000, 'paid']);
    card(w, [...l, pay(120000, d2)]); c = cyc(); same([c.left, c.current, c.state], [0, 10000, 'paid']);
  }
  card(cc(5, 25), [swipe(100000, '2026-03-01'), pay(40000, '2026-03-05')]); same([cyc().stmt, cyc().paid], [60000, 0], 'จ่ายก่อนหรือในวันตัดรอบอยู่ในยอดบิลแล้ว');
});
test('รอบบิล: ไม่ได้ตั้งวัน ไม่ใช่บัตร หรืออยู่ในกรุ ได้ null และไม่เตือน', () => {
  const l = [swipe(100000, '2026-03-01')], due = () => get('cardDue().map(x => [x.w.id, x.d, x.c.left])');
  for (const w of [cc(0, 0), cc(5, 0), cc(0, 25), cc(undefined, undefined), cc(5, 25, { kind: 'bank' }), cc(5, 25, { off: true })]) { card(w, l); same(cyc(), null); same(due(), []); } same(cyc(null, 'undefined'), null);
  card(cc(5, 25), l); same(due(), [['c', '2026-03-25', 100000]]); card(cc(5, 30), l); same(due(), [], 'เกิน 14 วัน'); card(cc(5, 29), l); same(due().length, 1, 'ครบ 14 วันพอดี');
  card(cc(5, 25), [...l, pay(100000, '2026-03-06')]); same(due(), []); card(cc(25, 10), [swipe(100000, '2026-02-20')]); same(due(), [['c', '2026-03-10', 100000]], 'เลยกำหนดยังเตือน');
});
test('รอบบิล: มีรายการประจำโอนเข้าบัตรในรอบเดียวกัน ไม่เตือนซ้ำ', () => {
  const n = x => { card(cc(5, 25), [swipe(100000, '2026-03-01')], { recurs: [recur({ type: 'transfer', wid2: 'c', start: '2026-03-20', ...x })] }); return get('cardDue().length'); };
  same(n(), 0); same(n({ start: '2026-03-25' }), 0); same(n({ start: '2026-03-26' }), 1, 'หลังวันครบกำหนด'); same(n({ off: true }), 1); same(n({ wid2: 'b' }), 1); same(n({ type: 'expense', wid2: null, wid: 'c' }), 1); same(n({ start: '2026-02-20' }), 1, 'ค้างมาจากรอบก่อน');
});
test('cleanData: เก็บวันตัดรอบและวันครบกำหนด จำกัด 0 ถึง 31 และไม่เติมคีย์ที่ไม่มี', () => {
  const c = d => { const w = app('cleanData', { wallets: [{ id: 'c', name: 'บัตร', kind: 'credit', ...d }] }).wallets[0]; return ['cut', 'due'].map(k => k in w ? w[k] : '-'); };
  same([c({ cut: 25, due: 10 }), c({ cut: 0, due: 0 }), c({ cut: 99, due: -4 }), c({ cut: 5.7, due: 31 }), c({}), c({ cut: '25', due: null }), c({ cut: 5 })], [[25, 10], [0, 0], [31, 0], [5, 31], ['-', '-'], ['-', '-'], [5, '-']]);
});
test('ซิงก์รุ่นเก่า: บัตรที่ไม่มีคีย์ cut และ due ไม่ลบค่าเดิม แต่ 0 ที่ผู้ใช้ตั้งเองมีผล', () => {
  const W = (mt, x) => wallet('c', { kind: 'credit', mt, ...x }), set = { cut: 25, due: 10 }, off = { cut: 0, due: 0 }, at = () => get('S.wallets'), ops = w => app('mergeOps', { data: { wallets: [w] }, dels: {} });
  load({ wallets: [W(10, set)] }); merge({ wallets: [W(20, { name: 'ใหม่' })] }); same(at(), [W(20, { name: 'ใหม่', ...set })]); same(ops(W(20, { name: 'ใหม่' })), []);
  load({ wallets: [W(20)] }); merge({ wallets: [W(10, set)] }); same(at(), [W(20, set)], 'ในเครื่องใหม่กว่าแต่ไม่มีคีย์');
  load({ wallets: [W(10, set)] }); merge({ wallets: [W(20, off)] }); same(at(), [W(20, off)]); same(ops(W(10, set)), [], 'ค่าเก่าไม่กลับมา');
  merge({ wallets: [W(30)] }); same(at(), [W(30, off)], 'เครื่องเก่าแก้ต่อ 0 ยังอยู่'); same(ops(W(10, set)), [], 'ค่าเก่าจากเครื่องที่สามไม่กลับมา');
});

// ---------- เงินล่วงหน้า ----------
const rec = (id, type, amt, start, x = {}) => recur({ id, type, amt, start, auto: true, ...x }), bank = (init = 1e6, x) => wallet('a', { kind: 'bank', init, ...x });
const fc = (n = 30, o = { daily: false }) => { const f = app('forecast', n, o); f.at = Object.fromEntries(f.days.map(x => [x.d, x.bal])); f.items = f.days.flatMap(x => x.items.map(i => [x.d, i.id, i.v, i.tag])); return f; };
test('เงินล่วงหน้า: เงินเดือนเพิ่มยอด ค่าเช่าลดยอด ตรงวัน และช่วงเริ่มพรุ่งนี้', () => {
  load({ wallets: [bank(), wallet('off', { init: 5e6, off: true }), wallet('hid', { init: 5e6, inTotal: false }), cc(0, 0, { init: -70000 })], txns: [tx('1', 'expense', 5000, TODAY)], recurs: [rec('pay', 'income', 300000, '2026-03-25'), rec('rent', 'expense', 80000, '2026-04-01')] });
  const f = fc(); same([f.start, f.days.length, f.days[0].d, f.days.at(-1).d], [995000, 30, '2026-03-16', '2026-04-14']); same(f.start, get('balances().get("a")'));
  same([f.at['2026-03-24'], f.at['2026-03-25'], f.at['2026-03-31'], f.at['2026-04-01'], f.end], [995000, 1295000, 1295000, 1215000, 1215000]); same(f.items, [['2026-03-25', 'pay', 300000, ''], ['2026-04-01', 'rent', -80000, '']]); same([f.low, f.lowDate], [995000, '2026-03-16']);
  same(fc(90).items.map(x => x[0]), ['2026-03-25', '2026-04-01', '2026-04-25', '2026-05-01', '2026-05-25', '2026-06-01']); same(fc(90).end, 995000 + 3 * 220000);
});
test('เงินล่วงหน้า: รายจ่ายประจำบนบัตรไม่เปลี่ยนยอดวันนั้น แต่บิลบัตรลดยอดที่วันครบกำหนด', () => {
  const set = (w, txns, recurs = []) => load({ wallets: [bank(), w], txns, recurs });
  set(cc(5, 25), [swipe(100000, '2026-03-01'), swipe(30000, '2026-03-10')], [rec('sub', 'expense', 9900, '2026-03-20', { wid: 'c' })]); let f = fc(60);
  same(f.items, [['2026-03-20', 'sub', 0, 'บนบัตร'], ['2026-03-25', 'c', -100000, ''], ['2026-04-20', 'sub', 0, 'บนบัตร'], ['2026-04-25', 'c', -39900, 'ประมาณ']]); same([f.start, f.at['2026-03-20'], f.at['2026-03-25'], f.at['2026-04-25']], [1e6, 1e6, 900000, 860100]);
  set(cc(25, 10), [swipe(100000, '2026-02-20')]); same(fc().items, [['2026-03-16', 'c', -100000, 'เลยกำหนด']]); set(cc(28, 15), [swipe(100000, '2026-02-20')]); same(fc().items, [['2026-03-16', 'c', -100000, 'ครบกำหนดวันนี้']]);
  set(cc(0, 0), [swipe(100000, '2026-02-20')]); same(fc().items, [], 'บัตรที่ไม่ได้ตั้งวัน');
});
test('เงินล่วงหน้า: บิลที่ประมาณไว้รวมรายการล่วงหน้าบนบัตรตามรอบ ทุกรอบในช่วง', () => {
  const set = (recurs, txns = [], w = cc(5, 25), n = 90) => { load({ wallets: [bank(), w, wallet('c2', { kind: 'credit', cut: 5, due: 25 })], txns, recurs }); return get(`forecast(${n}, { daily: false }).days.flatMap(x => x.items.filter(i => i.k === 'card').map(i => [x.d, i.id, i.amt, i.plan]))`); }, sub = (start, x) => rec('sub', 'expense', 9900, start, { wid: 'c', ...x });
  same(set([sub('2026-03-20')]), [['2026-04-25', 'c', 9900, 9900], ['2026-05-25', 'c', 9900, 9900]]); same(set([sub('2026-03-20')], [], cc(5, 25), 60).length, 1, 'บิลที่ครบกำหนดหลังช่วงไม่แสดง'); same(set([sub('2026-03-20')], [swipe(30000, '2026-03-10')])[0], ['2026-04-25', 'c', 39900, 9900], 'รวมกับที่รูดไปแล้ว');
  same(set([sub('2026-04-05', { end: '2026-04-05' })]), [['2026-04-25', 'c', 9900, 9900]], 'วันตัดรอบอยู่ในบิลนั้น'); same(set([sub('2026-04-06', { end: '2026-04-06' })]), [['2026-05-25', 'c', 9900, 9900]], 'หลังวันตัดรอบไปบิลถัดไป'); same(set([sub('2026-03-20', { freq: 'week', end: '2026-04-10' })]).map(x => x[2]), [29700, 9900], 'หลายครั้งในรอบเดียว');
  same(set([sub('2026-03-20', { off: true })]), []); same(set([sub('2026-03-20')], [], cc(0, 0)), [], 'ไม่ได้ตั้งวันตัดรอบ'); same(set([sub('2026-01-10', { auto: false, end: '2026-02-28' })]), [['2026-04-25', 'c', 19800, 19800]], 'ครั้งที่ค้างบนบัตร');
  same(set([], [swipe(5000, '2026-03-28'), swipe(100000, '2026-04-20')]).map(x => x[2]), [5000, 100000], 'จดวันที่ล่วงหน้าไว้'); same(set([sub('2026-03-20')], [tx('back', 'income', 15000, '2026-03-10', { wid: 'c' })]), [['2026-05-25', 'c', 4800, 4800]], 'เงินคืนยกไปลดบิลถัดไป');
  same(set([sub('2026-03-20')], [pay(12000, '2026-04-10')]).map(x => x[2]), [7800], 'จ่ายเกินรอบแรกไปลดรอบถัดไป'); same(set([sub('2026-03-20'), rec('p', 'transfer', 9900, '2026-04-20', { wid2: 'c' })]), [], 'มีรายการประจำจ่ายบิลทุกรอบ'); same(set([sub('2026-03-20'), rec('p', 'transfer', 9900, '2026-04-20', { wid2: 'c', end: '2026-04-30' })]).map(x => x[0]), ['2026-05-25'], 'จ่ายเฉพาะรอบแรก');
  same(set([sub('2026-03-20', { end: '2026-03-31' })], [], cc(31, 15)), [['2026-04-15', 'c', 9900, 9900]], 'ตัดรอบสิ้นเดือน');
});
test('เงินล่วงหน้า: บัตรที่มีการโอนเข้าบัตรในรอบเดียวกัน ไม่นับบิลซ้ำ', () => {
  const T = [swipe(100000, '2026-03-01'), swipe(30000, '2026-03-10')], set = (x, more = [], o) => { load({ wallets: [bank(), cc(5, 25, o)], txns: [...T, ...more], recurs: x ? [rec('p', 'transfer', 100000, '2026-03-20', { wid2: 'c', ...x })] : [] }); return fc(60).items.map(i => i.slice(0, 3)); };
  same(set({}), [['2026-03-20', 'p', -100000], ['2026-04-20', 'p', -100000]]); same(set({ end: '2026-03-31' }), [['2026-03-20', 'p', -100000], ['2026-04-25', 'c', -30000]], 'จ่ายเฉพาะรอบแรก บิลรอบถัดไปยังนับ');
  same(set({ start: '2026-03-26', end: '2026-03-31' }).map(x => x[1]), ['c', 'p', 'c'], 'โอนหลังครบกำหนดไม่ใช่การจ่ายรอบนี้'); same(set({ start: '2026-03-10', auto: false, end: '2026-03-31' }), [['2026-03-16', 'p', -100000], ['2026-04-25', 'c', -30000]], 'ครั้งที่ค้างนับเป็นการจ่ายพรุ่งนี้');
  same(set(null, [pay(40000, '2026-03-18')]), [['2026-03-18', 'p2026-03-1840000', -40000], ['2026-03-25', 'c', -60000], ['2026-04-25', 'c', -30000]], 'จดการจ่ายล่วงหน้าไว้แล้ว'); same(set(null, [pay(110000, '2026-03-18')]).slice(1), [['2026-04-25', 'c', -20000]], 'จ่ายเกินไปตัดรอบถัดไป');
});
test('เงินล่วงหน้า: การโอนนับเฉพาะเงินที่เข้าหรือออกจากกระเป๋าที่นับ', () => {
  const W = [bank(), wallet('b'), wallet('h', { inTotal: false }), wallet('z', { off: true })], one = x => { load({ wallets: W, recurs: [rec('m', 'transfer', 50000, '2026-03-20', x)] }); return fc().end; };
  same([one({ wid2: 'b' }), one({ wid2: 'h' }), one({ wid: 'h', wid2: 'b' }), one({ wid2: 'z' }), one({ wid: 'h', wid2: 'z' })], [1e6, 950000, 1050000, 950000, 1e6]); load({ wallets: W, recurs: [rec('m', 'expense', 50000, '2026-03-20', { wid: 'h' })] }); same(fc().items, [['2026-03-20', 'm', 0, 'ไม่นับรวม']]);
});
test('เงินล่วงหน้า: หนี้ในช่วงนับเท่าที่เหลือ หนี้ที่เลยกำหนดเป็นหมายเหตุ', () => {
  const lend = (id, dir, amt, back) => [tx(id + 1, dir === 'lend' ? 'expense' : 'income', amt, '2026-02-01', { debtId: id, noReport: true }), ...(back ? [tx(id + 2, dir === 'lend' ? 'income' : 'expense', back, '2026-02-10', { debtId: id, noReport: true })] : [])], debt = (id, dir, due) => ({ id, dir, person: id, due });
  load({ wallets: [bank()], txns: [...lend('x', 'borrow', 90000, 20000), ...lend('y', 'lend', 40000), ...lend('late', 'borrow', 5000), ...lend('done', 'borrow', 700, 700), ...lend('far', 'borrow', 800), ...lend('none', 'borrow', 900)], debts: [debt('x', 'borrow', '2026-03-20'), debt('y', 'lend', '2026-03-22'), debt('late', 'borrow', '2026-03-10'), debt('done', 'borrow', '2026-03-20'), debt('far', 'borrow', '2026-04-15'), debt('none', 'borrow', null)] });
  const f = fc(); same(f.items, [['2026-03-20', 'x', -70000, ''], ['2026-03-22', 'y', 40000, 'ถ้าได้คืนตามกำหนด']]); same(f.late.map(x => [x.id, x.left]), [['late', 5000]]); same(f.end, f.start - 30000);
});
test('เงินล่วงหน้า: พักไว้หรือสิ้นสุดแล้วไม่นับ และรายการที่ค้างนับที่วันพรุ่งนี้', () => {
  const one = x => { load({ wallets: [bank()], recurs: [rec('r', 'expense', 1000, '2026-03-20', x)] }); return fc().items; };
  same(one({ off: true }), []); same(one({ end: '2026-03-19' }), []); same(one({ end: '2026-03-20' }).length, 1); same(one({ start: '2026-01-20', n: 2, end: '2026-03-01' }), []);
  same(one({ start: '2026-03-10', auto: false }), [['2026-03-16', 'r', -1000, 'ค้าง'], ['2026-04-10', 'r', -1000, '']]); same(one({ start: TODAY, auto: false })[0], ['2026-03-16', 'r', -1000, 'ค้าง'], 'ครบวันนี้แต่ยังไม่จด');
  same(one({ start: '2026-01-10', auto: false })[0], ['2026-03-16', 'r', -3000, 'ค้าง'], 'ค้างสามครั้ง'); same(get('forecast(30).days[0].items[0]').n, 3); same(one({ start: '2026-01-10', n: 3, auto: false }), [['2026-04-10', 'r', -1000, '']], 'จดหรือข้ามไปแล้ว');
});
test('เงินล่วงหน้า: รายการที่จดวันที่ล่วงหน้าไว้แล้วนับด้วย และไม่แก้ข้อมูล', () => {
  load({ wallets: [bank()], txns: [tx('f', 'expense', 7000, '2026-03-18'), tx('g', 'expense', 7000, '2026-05-01')], recurs: [rec('r', 'expense', 1000, '2026-03-20')] }); const was = get('[S.txns, S.recurs, S.wallets]'); same(fc().items, [['2026-03-18', 'f', -7000, ''], ['2026-03-20', 'r', -1000, '']]); same(get('[S.txns, S.recurs, S.wallets]'), was);
});
test('เงินล่วงหน้า: ยอดต่ำสุดเมื่อติดลบกลางช่วง และการหักใช้จ่ายทั่วไป', () => {
  const R = [rec('big', 'expense', 1200000, '2026-03-20'), rec('pay', 'income', 500000, '2026-03-25')], old = ['2025-12', '2026-01', '2026-02'].flatMap((m, i) => [tx('e' + i, 'expense', 90000, m + '-01'), tx('q' + i, 'expense', 777, m + '-05', { recurId: 'big' }), tx('d' + i, 'expense', 888, m + '-06', { debtId: 'd' })]);
  load({ wallets: [bank()], recurs: R }); let f = fc(); same([f.low, f.lowDate, f.end], [-200000, '2026-03-20', 300000]); same(get('forecast(30).spend'), 0, 'ข้อมูลไม่ถึงเดือน ไม่หัก');
  load({ wallets: [bank()], recurs: R, txns: old }); const s = get('dailySpend()'); same(s, 3000, 'ไม่รวมรายการประจำและหนี้'); f = fc(); const g = fc(30, { daily: true }); same([f.spend, f.end], [0, f.start - 700000]); same([g.spend, g.days[0].bal, g.end], [s, g.start - s, f.end - 30 * s]); same([g.low, g.lowDate], [f.start - 1200000 - 9 * s, '2026-03-24']);
});

// ---------- สรุปทั้งปี ----------
const Y = (o = {}) => load({ wallets: [bank(), wallet('b')], cats: [mk('car', { name: 'รถ' }), mk('fuel', { name: 'น้ำมัน', parent: 'car' }), mk('food', { name: 'อาหาร' }), ...'uvwx'.split('').map(i => mk(i))], ...o }), ys = y => app('yearSummary', y);
test('สรุปปี: รับ จ่าย เหลือ และอัตราออม ไม่นับโอนกับรายการที่กันออก ทุกกระเป๋า', () => {
  Y({ txns: [tx('1', 'income', 100000, '2025-01-01'), tx('2', 'expense', 30000, '2025-12-31', { wid: 'b' }), tx('3', 'transfer', 50000, '2025-05-05', { wid2: 'b' }), tx('4', 'expense', 9999, '2025-05-06', { noReport: true }), tx('5', 'expense', 1, '2024-12-31'), tx('6', 'expense', 2, '2026-01-01')] });
  const s = ys(2025); same([s.inc, s.exp, s.net, s.rate, s.n, s.partial], [100000, 30000, 70000, .7, 2, false]); same([s.prev.inc, s.prev.exp, s.prev.rate], [0, 1, null]); same(ys(2024).prev, null); same(get('(() => { const { inc, exp } = totals(txIn(period("year", -1))); return [inc, exp]; })()'), [s.inc, s.exp], 'ตรงกับหน้ารายงาน');
  same([s.months[0].inc, s.months[11].exp, s.months.length], [100000, 30000, 12]);
});
test('สรุปปี: หมวดย่อยรวมเข้าหมวดหลัก และแสดง 5 อันดับแรก', () => {
  Y({ txns: [['fuel', 300], ['car', 200], ['food', 400], ['u', 50], ['v', 30], ['w', 15], ['x', 5]].map(([cid, a], i) => tx('' + i, 'expense', a, '2025-03-0' + (i + 1), { cid })) }); same(ys(2025).cats.map(x => [x.c.id, x.v, x.share]), [['car', 500, .5], ['food', 400, .4], ['u', 50, .05], ['v', 30, .03], ['w', 15, .015]]);
});
test('สรุปปี: เดือนที่จ่ายมากสุด น้อยสุด และรายการที่จ่ายมากที่สุด', () => {
  Y({ txns: [tx('1', 'expense', 500, '2026-01-10', { cid: 'food', note: 'โต๊ะจีน' }), tx('2', 'expense', 400, '2026-01-11'), tx('3', 'expense', 300, '2026-02-02'), tx('4', 'expense', 600, '2026-03-02', { cid: 'fuel', note: 'ถังเต็ม' }), tx('5', 'income', 9e5, '2026-03-02'), tx('6', 'expense', 1, '2026-08-01')] });
  const s = ys(2026); same([s.most.m, s.most.exp, s.least.m, s.least.exp], [0, 900, 1, 300], 'เดือนที่ยังไม่ถึงไม่นับ'); same(s.top, { id: '4', note: 'ถังเต็ม', cat: 'น้ำมัน', date: '2026-03-02', amt: 600 });
  Y({ txns: [tx('1', 'expense', 500, '2025-11-10')] }); same([ys(2025).most.m, ys(2025).least], [10, null], 'มีเดือนเดียว ไม่มีน้อยสุด');
});
test('สรุปปี: จำนวนวันที่จดและวันติดต่อกันนานสุด นับเฉพาะในปีนั้น', () => {
  const at = l => { Y({ txns: l.map((d, i) => tx('' + i, 'expense', 1, d)) }); const s = ys(2025); return [s.n, s.days, s.streak]; }, d = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => '2025-02-' + String(a + i).padStart(2, '0'));
  same(at([...d(1, 3), ...d(5, 9), '2025-02-09']), [9, 8, 5]); same(at(['2025-02-27', '2025-02-28', '2025-03-01']), [3, 3, 3], 'ข้ามเดือน'); same(at(['2024-12-30', '2024-12-31', '2025-01-01']), [1, 1, 1]); same(at([]), [0, 0, 0]);
});
test('สรุปปี: ไม่มีรายรับ อัตราออมเป็น null ปีปัจจุบันเทียบช่วงเดียวกันของปีก่อน', () => {
  Y({ txns: [tx('1', 'expense', 500, '2026-02-10'), tx('2', 'expense', 100, '2025-02-10'), tx('3', 'expense', 9000, '2025-08-10')] }); const s = ys(2026); same([s.rate, s.partial, s.net, s.prev.exp], [null, true, -500, 100]); same(ys(2025).partial, false); same(get('recYears()'), [2026, 2025]); same(get('firstYear()'), 2026);
});
test('สรุปปี: การ์ดชวนดูขึ้นเฉพาะ 15 ธ.ค. ถึง 31 ม.ค. เมื่อมี 30 รายการขึ้นไป และเดือนมกราคมเปิดปีก่อน', () => {
  const l = n => Array.from({ length: n }, (_, i) => tx('' + i, 'expense', 1, '2025-06-01')), at = (d, n = 30, meta = {}) => { Y({ txns: l(n), meta }); const [y, m, n2] = d.split('-').map(Number); run(`globalThis.Day0 = Date; Date = class extends Day0 { constructor(...a) { a.length ? super(...a) : super(${y}, ${m - 1}, ${n2}, 12); } }; memo.clear();`); try { return get('[yearReady(), firstYear()]'); } finally { run('Date = Day0; memo.clear();'); } };
  same([at('2025-12-14'), at('2025-12-15'), at('2026-01-31'), at('2026-02-01'), at('2025-12-15', 29), at('2026-01-05', 30, { sample: true }), at('2026-01-05', 0)], [[null, 2025], [2025, 2025], [2025, 2025], [null, 2026], [null, 2025], [null, 2025], [null, 2026]]);
});

// ---------- สุขภาพการเงิน ----------
const HC = () => [...['food', 'car', 'carloan'].map(id => ({ id, name: id })), { id: 'fuel', name: 'น้ำมัน', parent: 'car' }, { id: 'loan', name: 'ผ่อนของ', off: true }, { id: 'tv', name: 'ทีวี', parent: 'loan' }, { id: 'pay', name: 'เงินเดือน', type: 'income' }].map((c, order) => ({ type: 'expense', icon: 'tag', color: 0, kw: '', parent: null, order, ...c }));
const H = (txns, x = {}, kind = 'month', off = 0) => { load({ wallets: [wallet('a'), wallet('b'), wallet('card', { kind: 'credit' })], cats: HC(), debts: [{ id: 'own', dir: 'borrow', person: 'ก' }, { id: 'lent', dir: 'lend', person: 'ข' }], txns, ...x }); return get(`health(period('${kind}', ${off}))`); };
const debtTx = (id, type, amt, date, debtId) => tx(id, type, amt, date, { debtId, noReport: true }), earn = (a = 3000000) => tx('in', 'income', a, '2026-03-01', { cid: 'pay' });
test('สุขภาพการเงิน: อัตราออมคิดทุกกระเป๋า ไม่นับโอนและรายการที่กันออก', () => {
  same(H([earn(), tx('1', 'expense', 2000000, '2026-03-02', { cid: 'food' }), tx('2', 'expense', 400000, '2026-03-05', { wid: 'b' }), tx('3', 'transfer', 700000, '2026-03-06', { wid2: 'b' }), tx('4', 'expense', 999, '2026-03-06', { noReport: true }), tx('5', 'expense', 999, '2026-02-28')]), { inc: 3000000, save: 600000, rate: .2, loan: 0, dsr: 0 });
});
test('สุขภาพการเงิน: ผ่อนรถกับคืนหนี้ที่ยืมมานับเป็นยอดผ่อน จ่ายบิลบัตรและหนี้ที่ให้ยืมไม่นับ', () => {
  const l = [earn(), tx('1', 'expense', 600000, '2026-03-02', { cid: 'carloan' }), debtTx('2', 'expense', 300000, '2026-03-03', 'own')], h = H(l); same([h.loan, h.dsr], [900000, .3]);
  same(H([...l, tx('3', 'transfer', 500000, '2026-03-04', { wid2: 'card' }), debtTx('4', 'expense', 400000, '2026-03-04', 'lent'), debtTx('5', 'income', 100000, '2026-03-05', 'lent'), debtTx('6', 'income', 800000, '2026-03-05', 'own'), debtTx('7', 'expense', 100, '2026-02-05', 'own')]), h);
});
test('สุขภาพการเงิน: ไม่มีรายรับเป็น null จ่ายเกินรับติดลบ', () => {
  const l = [tx('1', 'expense', 4500000, '2026-03-02', { cid: 'carloan' })], z = H(l); same([z.rate, z.dsr, z.loan], [null, null, 4500000]); same(H([...l, earn()]).rate, -.5);
});
test('สุขภาพการเงิน: หมวดย่อยใต้หมวดผ่อนนับรวม รวมหมวดในกรุ และใช้หมวดที่ผู้ใช้เลือกแทนได้', () => {
  const l = [earn(), tx('1', 'expense', 100, '2026-03-02', { cid: 'loan' }), tx('2', 'expense', 20, '2026-03-02', { cid: 'tv' }), tx('3', 'expense', 3, '2026-03-02', { cid: 'fuel' })];
  same(H(l).loan, 120); same(get('loanCats()'), ['carloan', 'loan']);
  try { run("store.set('loanCats', ['car', 'gone'])"); same([H(l).loan, get('loanCats()')], [3, ['car']]); run("store.set('loanCats', [])"); same(H(l).loan, 0, 'เลือกว่าไม่มีหมวดไหน'); } finally { run("store.set('loanCats', null)"); }
});
test('สุขภาพการเงิน: ตัวเลขกับคำอธิบายไม่ขัดกันตรงขอบเกณฑ์', () => {
  same([[2000, 'floor'], [1996, 'floor'], [-1, 'floor'], [4000, 'ceil'], [4001, 'ceil'], [2900, 'floor'], [-1234567, 'floor']].map(([a, r]) => app('pctOf', a, 10000, r)), ['20%', '19.9%', '−0.1%', '40%', '40.1%', '29%', '−12,345.7%']);
  same([.2, .1999, .1, .0999, 0, -.0001].map(r => app('saveLevel', r)[0]), ['ดี', 'พอใช้', 'พอใช้', 'ควรระวัง', 'ควรระวัง', 'ใช้เกินรายรับ']); same([.4, .4001].map(r => app('loanLevel', r)[0]), ['อยู่ในเกณฑ์ทั่วไป', 'สูงกว่าเกณฑ์ทั่วไป']);
});

// ---------- สรุปต้นเดือน ----------
// ให้วันนี้เป็นวันอื่นชั่วคราว
const onDay = (d, f) => { const [y, m, n] = d.split('-').map(Number); run(`globalThis.Day0 = Date; Date = class extends Day0 { constructor(...a) { a.length ? super(...a) : super(${y}, ${m - 1}, ${n}, 12); } static now() { return new Day0(${y}, ${m - 1}, ${n}, 12).getTime(); } }; memo.clear();`); try { return f(); } finally { run('Date = Day0; memo.clear();'); } };
const fill = (n, x = {}) => Array.from({ length: n }, (_, i) => tx('z' + i, 'transfer', 1, '2025-01-01', { wid2: 'b', ...x })); // ให้ครบ 10 รายการโดยไม่เปลี่ยนรายงาน
const two = [tx('1', 'income', 3000000, '2026-02-01'), tx('2', 'expense', 1500000, '2026-02-03', { cid: 'food' }), tx('3', 'expense', 580000, '2026-02-10', { cid: 'cafe' }), tx('4', 'expense', 500000, '2026-02-28', { cid: 'home' }), tx('5', 'income', 3000000, '2026-01-02'), tx('6', 'expense', 1970000, '2026-01-05', { cid: 'food' }), tx('7', 'expense', 700000, '2026-01-31', { cid: 'home' })];
const recap = () => { const r = app('monthRecap'); return r && { ...r, p: [r.p.from, r.p.to], up: r.up && [r.up.c.id, r.up.v] }; };
const real = (txns, meta = {}, x = {}) => { run('DB.memory = false'); load({ wallets: [wallet('a'), wallet('b')], cats: get('defaultCats()'), txns, meta, ...x }); };
test('สรุปต้นเดือน: รับ จ่าย เหลือ อัตราออม เทียบรอบก่อน และหมวดที่เพิ่มมากสุดรวมหมวดย่อย', () => {
  real([...two, tx('8', 'expense', 99900, '2026-02-05', { noReport: true }), tx('9', 'transfer', 70000, '2026-02-05', { wid2: 'b' }), tx('10', 'expense', 100, '2026-03-02')]);
  same(recap(), { p: ['2026-02-01', '2026-02-28'], inc: 3000000, exp: 2580000, save: 420000, rate: .14, was: 330000, diff: 90000, up: ['food', 110000] });
  const r = app('monthRecap'), t = get("totals(txIn(period('month', -1)))"); same([r.inc, r.exp, r.save], [t.inc, t.exp, t.net], 'ตรงกับหน้ารายงาน');
});
test('สรุปต้นเดือน: รอบก่อนไม่มีรายการไม่เทียบ ไม่มีหมวดเพิ่มไม่บอก และรอบที่แล้วว่างได้ null', () => {
  real(two.slice(0, 4)); same([recap().save, recap().was, recap().diff, recap().up], [420000, null, null, null]);
  real([tx('1', 'expense', 100, '2026-02-01', { cid: 'food' }), tx('2', 'expense', 200, '2026-01-01', { cid: 'food' })]); same([recap().diff, recap().up, recap().rate], [100, null, null]);
  real([tx('1', 'expense', 100, '2026-01-01'), tx('2', 'expense', 100, TODAY), tx('3', 'transfer', 100, '2026-02-02', { wid2: 'b' })]); same(recap(), null);
});
test('สรุปต้นเดือน: รอบเดือนเริ่มวันที่ 25', () => {
  real([tx('1', 'income', 1000, '2026-01-25'), tx('2', 'expense', 300, '2026-02-24'), tx('3', 'expense', 50, '2026-02-25'), tx('4', 'expense', 70, '2026-01-24')], { monthStart: 25 });
  const r = recap(); same([r.p, r.inc, r.exp, r.save, r.was], [['2026-01-25', '2026-02-24'], 1000, 300, 700, -70]);
});
test('สรุปต้นเดือน: แถบขึ้นเฉพาะ 7 วันแรกของรอบ และไม่ขึ้นหลังกดปิด', () => {
  const on = (d, l = [...two, ...fill(3)], meta) => onDay(d, () => { real(l, meta); return !!get('recapReady()'); });
  same(['2026-02-28', '2026-03-01', '2026-03-07', '2026-03-08'].map(d => on(d)), [false, true, true, false]);
  same([on('2026-03-01', [...two, ...fill(2)]), on('2026-03-01', undefined, { sample: true }), on('2026-02-25', undefined, { monthStart: 25 }), on('2026-03-04', undefined, { monthStart: 25 })], [false, false, true, false], 'ไม่ถึง 10 รายการ ตัวอย่าง และรอบวันที่ 25');
  try { same(onDay('2026-03-01', () => { real([...two, ...fill(3)]); run('DB.memory = true'); return get('recapReady()'); }), null, 'โหมดชั่วคราว'); } finally { run('DB.memory = false'); }
  try { run("store.set('recapOff', '2026-02-01')"); same([on('2026-03-01'), on('2026-04-01', [...two, ...fill(3), tx('m', 'income', 1, '2026-03-01')])], [false, true], 'ปิดของรอบนี้ รอบหน้ายังขึ้น'); } finally { run("store.set('recapOff', null)"); }
});
test('สรุปต้นเดือน: ข้อความตามเงินเหลือ ใช้เกิน และซ่อนยอดเงิน', () => {
  const t = (l, meta) => { real(l, meta); return get('recapText(monthRecap())'); };
  same(t(two), ['เดือนที่แล้วเหลือเก็บ ฿4,200 (14% ของรายรับ)', 'มากกว่ารอบก่อน ฿900 · อาหารและเครื่องดื่มเพิ่มขึ้น ฿1,100']);
  same(t(two, { hide: true }), ['เดือนที่แล้วเหลือเก็บ •••• (14% ของรายรับ)', 'มากกว่ารอบก่อน •••• · อาหารและเครื่องดื่มเพิ่มขึ้น ••••']);
  const e = (id, v, d) => tx(id, 'expense', v, d); same(t([e('1', 130000, '2026-02-01')]), ['เดือนที่แล้วใช้เกินรายรับ ฿1,300', '']);
  same([t([e('1', 500, '2026-02-01'), e('2', 200, '2026-01-01')])[1], t([e('1', 200, '2026-02-01'), e('2', 500, '2026-01-01')])[1], t([e('1', 200, '2026-02-01'), tx('2', 'income', 500, '2026-01-01')])[1]].map(s => s.split(' · ')[0]), ['เกินมากกว่ารอบก่อน ฿3', 'เกินน้อยกว่ารอบก่อน ฿3', 'รอบก่อนเหลือเก็บ ฿5']);
});

// ---------- เตือนเมื่อไม่ได้จด ----------
// เวลาที่จด = เที่ยงคืนครึ่งหรือห้าทุ่มครึ่งตามเวลาเครื่อง ต้องได้วันเดียวกัน
const at = (d, h = 12) => new Date(`${d}T${String(h).padStart(2, '0')}:30:00+07:00`).getTime(), old = n => fill(n, { created: at('2026-01-05') });
const gap = (d, x = {}) => real([tx('g', 'expense', 100, d, { created: at(d) }), ...old(9)], {}, x);
const clean = f => { try { return f(); } finally { run("for (const k of ['nudgeDays', 'nudgeOff', 'noSpend', 'recapOff']) store.set(k, null); ui.viaAdd = null"); } };
test('lastEntry: ใช้วันที่จด ไม่ใช่วันที่ของรายการ และไม่นับรายการประจำ นำเข้า กับตัวอย่าง', () => {
  const l = [tx('1', 'expense', 1, '2026-03-01', { created: at('2026-03-14', 23) }), tx('r-r-2026-03-15', 'expense', 1, TODAY, { created: at(TODAY), recurId: 'r' }), tx('2', 'expense', 1, TODAY, { created: at(TODAY), recurId: 'm' }), tx('3', 'expense', 1, TODAY, { created: at(TODAY), impId: 'i' })], R = { recurs: [recur({ auto: true }), recur({ id: 'm', auto: false })] };
  real(l, {}, R); same([get('lastEntry()'), get('gapDays()')], ['2026-03-14', 1]);
  real([tx('1', 'expense', 1, '2026-03-01', { created: at('2026-03-14', 0) })]); same(get('lastEntry()'), '2026-03-14');
  real([tx('1', 'expense', 1, '2026-03-10', { created: 0 }), tx('2', 'expense', 1, '2026-03-09', { created: undefined })]); same(get('lastEntry()'), '2026-03-10', 'ไม่มี created ใช้ date');
  real(l.slice(1), {}, R); same([get('lastEntry()'), get('gapDays()'), get('gapList()')], [null, null, []]);
  real([tx('4', 'expense', 1, TODAY, { created: at(TODAY), recurId: 'r' })], {}, R); same(get('lastEntry()'), TODAY, 'จดเองแล้วเลือกทำซ้ำอัตโนมัติ');
  real([tx('s1', 'expense', 1, TODAY, { created: at(TODAY) }), tx('0123456789abcdef0123', 'expense', 1, TODAY, { created: at('2026-03-12') })], { sample: true }); same(get('lastEntry()'), '2026-03-12', 'ตัวอย่างไม่นับ');
});
test('gapDays: นับวันเต็ม และกด “ไม่ได้ใช้เงิน” แล้วเริ่มนับใหม่โดยไม่สร้างรายการ', () => clean(() => {
  gap('2026-03-11'); same(get('gapDays()'), 4); gap(TODAY); same(get('gapDays()'), 0); gap('2026-03-20'); same(get('gapDays()'), 0, 'นาฬิกาเครื่องอื่นเร็วกว่า');
  gap('2026-03-11'); same(!!get('nudgeReady()'), true); run('render = () => {}; A.noSpend()'); same([get('gapDays()'), get('nudgeReady()'), get('S.txns.length')], [0, false, 10]);
  same(onDay('2026-03-19', () => get('[lastCheck(), gapDays(), gapList(), nudgeReady()]')), [TODAY, 4, ['2026-03-16', '2026-03-17', '2026-03-18'], true]);
}));
test('gapList: วันที่ขาดไปไม่รวมวันนี้ เรียงเก่าไปใหม่ ไม่เกิน 7 วันล่าสุด', () => {
  gap('2026-03-11'); same(get('gapList()'), ['2026-03-12', '2026-03-13', '2026-03-14']);
  gap('2026-02-20'); same(get('gapList()'), ['08', '09', '10', '11', '12', '13', '14'].map(d => '2026-03-' + d)); same(get('nudgeBar()').match(/data-date="[^"]+"/g).length, 7); gap('2026-03-14'); same(get('gapList()'), []);
});
test('แถบเตือนไม่ได้จด: ตามค่าที่ตั้ง ปิดวันนี้ เปิดจาก #add ไม่ถึง 10 รายการ และข้อมูลตัวอย่าง', () => clean(() => {
  const on = () => !!get('nudgeReady()'), set = v => run(`store.set('nudgeDays', ${v})`);
  gap('2026-03-13'); same(on(), false, 'ค่าเริ่มต้น 3 วัน'); gap('2026-03-12'); same(on(), true); same([0, 2, 3, 5, 7, 99].map(v => (set(v), on())), [false, true, true, false, false, true]); set(null);
  run("store.set('nudgeOff', today())"); same(on(), false); same(onDay('2026-03-16', on), true, 'พรุ่งนี้เตือนใหม่'); run("store.set('nudgeOff', null)");
  run('ui.viaAdd = today()'); same(on(), false); run('ui.viaAdd = null');
  real([tx('g', 'expense', 100, '2026-03-11', { created: at('2026-03-11') }), ...old(8)]); same(on(), false, 'มี 9 รายการ');
  gap('2026-03-11'); run('S.meta.sample = true'); same(on(), false); run('S.meta.sample = false; DB.memory = true'); same(on(), false); run('DB.memory = false'); same(on(), true);
}));
test('แถบบนหน้าภาพรวม: ขึ้นทีละแถบ เตือนไม่ได้จดก่อน แล้วสรุปต้นเดือน', () => clean(() => onDay('2026-03-05', () => {
  real([...two, ...fill(3)].map(t => ({ ...t, created: at('2026-02-28') }))); const ids = () => get('topBar()').match(/id="[a-z-]+"/g);
  same(ids(), ['id="nudge-bar"']); run("store.set('nudgeOff', today())"); same(ids(), ['id="recap-bar"']); run("store.set('recapOff', '2026-02-01')"); same(ids(), null);
})));

// ---------- ส่งเข้าปฏิทิน ----------
// อ่านไฟล์กลับ: ต่อบรรทัดที่พับไว้ แล้วแยกเป็นเหตุการณ์ละรายการ { ชื่อช่อง: ค่า }
const ics = (items, o) => app('makeIcs', items, o), events = s => s.replace(/\r\n /g, '').split('BEGIN:VEVENT\r\n').slice(1).map(e => Object.fromEntries(e.split('\r\n').filter(l => l.includes(':')).map(l => [l.slice(0, l.indexOf(':')).split(';')[0], l.slice(l.indexOf(':') + 1)])));
const plan = (id, freq, start, x = {}) => recur({ id, freq, start, amt: 750000, note: 'ค่าห้อง', ...x }), visa = (x = {}) => wallet('v', { kind: 'credit', name: 'บัตรทดสอบ', cut: 20, due: 5, ...x });
test('ปฏิทิน: หัวไฟล์ วันของเหตุการณ์ และกฎซ้ำของทุกความถี่', () => {
  real([]); const f = ics([plan('m', 'month', '2026-04-05')]), [e] = events(f);
  assert.ok(f.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:') && f.includes('\r\nCALSCALE:GREGORIAN\r\n') && f.endsWith('\r\nEND:VCALENDAR\r\n'));
  assert.ok(f.includes('DTSTART;VALUE=DATE:20260405\r\nDTEND;VALUE=DATE:20260406\r\n')); same([e.UID, e.DTSTAMP, e.RRULE, e.SUMMARY], ['r-m@luea-kep', '20260315T050000Z', 'FREQ=MONTHLY', 'จ่าย ค่าห้อง']);
  const rule = (...a) => { const [x] = events(ics([plan('x', ...a)])); return [x.DTSTART, x.RRULE]; };
  same(rule('week', '2026-03-20', { every: 2 }), ['20260320', 'FREQ=WEEKLY;INTERVAL=2']); same(rule('day', '2026-03-20', { every: 3, end: '2026-12-31' }), ['20260320', 'FREQ=DAILY;INTERVAL=3;UNTIL=20261231']); same(rule('year', '2026-12-31'), ['20261231', 'FREQ=YEARLY']);
  same(rule('month', '2026-01-31', { n: 1 }), ['20260228', 'FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1'], 'วันที่ 31 เริ่มที่ครั้งถัดไป'); same(rule('month', '2026-04-30')[1], 'FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1'); same(rule('month', '2026-03-29')[1], 'FREQ=MONTHLY;BYMONTHDAY=28,29;BYSETPOS=-1'); same(rule('month', '2026-03-28')[1], 'FREQ=MONTHLY');
  same(rule('year', '2024-02-29', { n: 3 }), ['20270228', 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1']);
});
test('ปฏิทิน: ข้ามรายการที่พักไว้หรือสิ้นสุดแล้ว และชื่อตามประเภท', () => {
  real([]); same(events(ics([plan('1', 'month', '2026-04-05', { off: true }), plan('2', 'month', '2026-04-05', { end: '2026-04-01' }), plan('3', 'month', '2026-04-05', { type: 'income', note: '', cid: 'salary' }), plan('4', 'month', '2026-04-05', { type: 'transfer', note: 'เก็บออม', wid2: 'b' }), plan('5', 'month', '2026-04-05', { note: '', cid: 'home' })])).map(e => e.SUMMARY), ['รับ เงินเดือน', 'โอน เก็บออม', 'จ่าย บ้านและค่าเช่า']);
});
test('ปฏิทิน: ยอดเงินใส่เฉพาะเมื่อเลือก สกุลอื่นใช้ยอดเดิม และไม่มีข้อมูลกระเป๋า', () => {
  real([], { hide: true }, { wallets: [wallet('a', { name: 'บัญชีลับ', init: 98765400 })] }); const l = [plan('1', 'month', '2026-04-05'), plan('2', 'month', '2026-04-05', { fx: { c: 'JPY', a: 120000, r: .22 }, note: 'ค่าเกม' })], off = ics(l), on = ics(l, { amounts: true });
  assert.ok(!/7,?500|฿|1,?200|JPY/.test(off.replace(/\\/g, ''))); same(events(on).map(e => e.SUMMARY), ['จ่าย ค่าห้อง ฿7\\,500', 'จ่าย ค่าเกม 1\\,200 JPY']); assert.ok(!/บัญชีลับ|987/.test(off + on));
});
test('ปฏิทิน: บัตรเครดิตรายเดือนตามวันครบกำหนดถัดไป ไม่มียอดเงิน', () => {
  const one = (x, l = []) => { real(l, {}, { wallets: [wallet('a'), visa(x)] }); const [e] = events(ics([visa(x)], { amounts: true })); return e && [e.UID, e.DTSTART, e.RRULE, e.SUMMARY]; };
  same(one({}, [tx('1', 'expense', 123400, '2026-02-10', { wid: 'v' })]), ['card-v@luea-kep', '20260405', 'FREQ=MONTHLY', 'จ่ายบิล บัตรทดสอบ'], 'เลยวันที่ 5 มี.ค. แล้ว ใช้เดือนถัดไป'); same(one({ due: 25 }).slice(1, 3), ['20260325', 'FREQ=MONTHLY']); same(one({ due: 15 })[1], '20260315', 'ครบกำหนดวันนี้');
  same(one({ cut: 5, due: 31 }).slice(1, 3), ['20260331', 'FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1']); same(one({ due: 0 }), undefined); same(one({ off: true }), undefined);
});
test('ปฏิทิน: เตือนสามแบบ', () => {
  real([]); const t = alarm => { const f = ics([plan('1', 'month', '2026-04-05')], { alarm }); return [events(f)[0].TRIGGER, f.split('BEGIN:VALARM').length - 1, f.includes('ACTION:DISPLAY\r\nDESCRIPTION:จ่าย ค่าห้อง\r\n')]; };
  same([t('before'), t('morning'), t('none')], [['-PT15H', 1, true], ['PT8H', 1, true], [undefined, 0, false]]); same(events(ics([plan('1', 'month', '2026-04-05')]))[0].TRIGGER, '-PT15H', 'ค่าเริ่มต้น');
});
test('ปฏิทิน: escape อักขระพิเศษ พับบรรทัดไม่เกิน 75 ไบต์โดยไม่ตัดกลางตัวอักษร และ UID ไม่ซ้ำ', () => {
  const note = 'ก,ข;ค\\ง\r\nจ\nBEGIN:VEVENT ' + 'ค่าน้ำค่าไฟที่บ้าน🏠'.repeat(20); real([], {}, { wallets: [wallet('a'), visa()] }); const f = ics([plan('1', 'month', '2026-04-05', { note }), plan('2', 'week', '2026-04-05', { note: 'ab' + note }), plan('v', 'month', '2026-04-05'), visa()]), E = events(f);
  assert.ok(E[0].SUMMARY.startsWith('จ่าย ก\\,ข\\;ค\\\\ง\\nจ\\nBEGIN:VEVENT ')); same(E[0].SUMMARY.replace(/\\n/g, '\n').replace(/\\(.)/g, '$1'), 'จ่าย ' + note.replace('\r\n', '\n'));
  same(f.replace(/\r\n/g, '').match(/[\r\n]/), null, 'ทุกบรรทัดลงท้ายด้วย CRLF'); assert.ok(f.endsWith('\r\n')); const L = f.split('\r\n');
  assert.ok(L.every(l => Buffer.byteLength(l) <= 75 && Buffer.from(l).toString() === l && !/[\ud800-\udbff]$|^ ?[\udc00-\udfff]/.test(l))); assert.ok(L.some(l => l.startsWith(' ') && Buffer.byteLength(l) > 72)); same(new Set(E.map(e => e.UID)).size, 4);
});
test('ปฏิทิน: ปุ่มขึ้นเมื่อมีรายการประจำที่ยังใช้ หรือมีบัตรที่ตั้งวันแล้ว', () => {
  const b = x => { real([], {}, x); return !!get('icsBtn()'); };
  same([b({}), b({ recurs: [plan('1', 'month', '2026-04-05', { off: true })] }), b({ recurs: [plan('1', 'month', '2026-04-05')] }), b({ wallets: [visa()] }), b({ wallets: [visa({ due: 0 })] })], [false, false, true, true, false]);
});
test('ปฏิทิน: ข้อความหลังส่งบน iPhone ไม่ยืนยันแทนผู้ใช้ว่าเพิ่มแล้ว', () => {
  assert.ok(app('icsDone', 18, true).startsWith('ถ้ากด Add All แล้ว 18 รายการ')); assert.ok(app('icsDone', 3, false).includes('เปิดไฟล์เพื่อเพิ่มลงปฏิทิน'));
});

// ---------- ลืมรหัสล็อก ----------
const MAIL = 'Somchai@Example.com';
// จำลองคำตอบของ Google: mail = บัญชีที่ผู้ใช้เลือก หรือ Error  คืนผลของการยืนยัน พร้อมสถานะหลังจบ
const recover = async (mail, rec = { on: true, email: MAIL }, open = true, google = true) => {
  load({ wallets: [wallet('a')], txns: [tx('1', 'expense', 100, TODAY)], meta: { pin: { salt: 's', hash: 'h', google } } });
  return plain(await run(`(async (mail, rec, open) => {
    const keep = [GD.login, GD.email, GD.can], log = []; DB.memory = true; SY.rec = rec; GD.tok = 'old'; GD.exp = Date.now() + 9e5; GD.can = () => true;
    GD.login = async (...a) => { log.push(['login', ...a]); if (mail === 'closed') throw Error('closed'); return { tok: 'new', exp: Date.now() + 1e6 }; }; GD.email = async t => { log.push(['email', t]); return mail; };
    let err = null; try { await recoverPin(() => open); } catch (e) { err = e.message; }
    const out = { err, pin: !!S.meta.pin, tok: GD.tok, log, n: S.txns.length }; [GD.login, GD.email, GD.can] = keep; clearTimeout(SY.t); DB.memory = false; SY.rec = null; GD.tok = null; undoOps = null; return out;
  })`)(mail, rec && run(`(${JSON.stringify(rec)})`), open));
};
test('ลืมรหัส: เทียบอีเมลทุกตัวอักษรโดยไม่สนตัวพิมพ์ และค่าว่างไม่ตรงกับอะไร', () => {
  for (const [a, b, v] of [['A@Gmail.com', 'a@gmail.COM', true], ['a@gmail.com', 'b@gmail.com', false], ['a.b@gmail.com', 'ab@gmail.com', false], ['a@gmail.com', 'a@gmail.com ', false], ['a@gmail.com', 'a@gmail.co', false], ['', '', false], [null, null, false], [undefined, 'a@b.c', false]]) same(app('sameEmail', a, b), v, `${a} ${b}`);
});
test('ลืมรหัส: ปิดบังอีเมล เผยส่วนหน้า @ ไม่เกิน 2 ตัว และไม่เผยชื่อสั้นทั้งชื่อ', () => {
  for (const [a, v] of [['abcdef@gmail.com', 'ab•••@gmail.com'], ['abcd@x.co', 'ab•••@x.co'], ['abc@x.co', 'a•••@x.co'], ['ab@x.co', 'a•••@x.co'], ['a@x.co', '•••@x.co'], ['@x.co', '•••@x.co'], ['nothing', '•••'], ['', '•••'], [null, '•••']]) same(app('maskEmail', a), v, String(a));
});
test('ลืมรหัส: ทาง Google แสดงเฉพาะเครื่องที่ตั้งซิงก์ไว้ มีอีเมล และใช้ Google ได้', () => {
  const on = (rec, can = true) => run('(r, c) => { const k = GD.can; GD.can = () => c; SY.rec = r; const v = canRecover(); GD.can = k; SY.rec = null; return v; }')(rec, can);
  same([on({ on: true, email: MAIL }), on(null), on({ on: true }), on({ on: true, email: '' }), on({ on: true, email: MAIL }, false)], [true, false, false, false, false]);
});
test('ลืมรหัส: บัญชีเดียวกันปิดรหัส ข้อมูลอยู่ครบ และให้เลือกบัญชีใหม่เสมอ', async () => {
  same(await recover('somchai@example.com'), { err: null, pin: false, tok: 'new', log: [['login', null, true], ['email', 'new']], n: 1 });
});
test('ลืมรหัส: บัญชีอื่น ยกเลิก ปิดหน้าต่างไปแล้ว หรือไม่ได้ตั้งซิงก์ ไม่ปลดล็อก และไม่แตะ token ของการซิงก์', async () => {
  for (const [a, err] of [[['other@example.com'], 'other'], [[''], 'other'], [['closed'], 'closed'], [[MAIL, undefined, false], 'left'], [[MAIL, null], 'off'], [[MAIL, { on: true }], 'off']]) { const r = await recover(...a); same([r.err, r.pin, r.tok, r.n], [err, true, 'old', 1], err); }
});
test('กู้ด้วย Google: สวิตช์ปิดอยู่ recoverPin โยน error ก่อนถาม Google และไม่ปิดรหัส', async () => {
  for (const g of [null, false, 'true', 1]) { const r = await recover(MAIL, undefined, true, g); same([r.err, r.pin, r.tok, r.log], ['off', true, 'old', []], String(g)); }
});
// f ทำงานในเครื่องที่ตั้งซิงก์ (rec) และตั้งรหัส 2468 ด้วย newPin แล้ว
const withPin = async (code, rec = { on: true, email: MAIL }) => { load({ wallets: [wallet('a')] }); return plain(await run(`(async rec => { const can = GD.can, t = toast; toast = () => {}; globalThis.render = () => {}; GD.can = () => true; DB.memory = true; SY.rec = rec; try { await setMeta({ pin: await newPin('2468') }); return await (async () => { ${code} })(); } finally { GD.can = can; toast = t; clearTimeout(SY.t); DB.memory = false; SY.rec = null; } })`)(rec && run(`(${JSON.stringify(rec)})`))); };
test('กู้ด้วย Google: ตั้งรหัสใหม่แล้วสวิตช์ปิด และแสดงทาง Google เฉพาะเมื่อเปิดสวิตช์และตั้งซิงก์แล้ว', async () => {
  same(await withPin('return [Object.keys(S.meta.pin).sort(), googleWay()];'), [['hash', 'salt'], false]); const on = 'S.meta.pin.google = true; return googleWay();';
  same([await withPin(on), await withPin(on, null), await withPin(on, { on: true }), await withPin(on, { on: true, email: '' })], [true, false, false, false]);
});
test('กู้ด้วย Google: เปิดสวิตช์ต้องใส่รหัสถูกและตั้งซิงก์แล้ว ปิดได้โดยไม่ใช้รหัส', async () => {
  same(await withPin("const old = { ...S.meta.pin }, a = await googleOn('1111'), b = 'google' in S.meta.pin, c = await googleOn(''), d = await googleOn('2468'), e = S.meta.pin.google, f = S.meta.pin.salt === old.salt && S.meta.pin.hash === old.hash && await pinOk('2468'); await googleOff(); return [a, b, c, d, e, f, 'google' in S.meta.pin, await pinOk('2468')];"), [false, false, false, true, true, true, false, true]);
  same(await withPin("return [await googleOn('2468'), 'google' in S.meta.pin];", null), [false, false]);
});
test('กู้ด้วย Google: ปิดรหัส กู้รหัส หรือตั้งรหัสใหม่ สวิตช์หายไปด้วย', async () => {
  same(await withPin("await googleOn('2468'); await setMeta({ pin: null }); const a = googleWay(); await setMeta({ pin: await newPin('1357') }); return [a, googleWay(), 'google' in S.meta.pin];"), [false, false, false]);
  same(await withPin("await googleOn('2468'); const k = [GD.login, GD.email]; GD.login = async () => ({ tok: 'n', exp: 0 }); GD.email = async () => SY.rec.email; await recoverPin(); [GD.login, GD.email] = k; GD.tok = null; return S.meta.pin;"), null);
});
test('กู้ด้วย Google: ค่าสวิตช์ไม่อยู่ในไฟล์สำรองและไม่ซิงก์', async () => {
  const [b, s] = await withPin("await googleOn('2468'); return [await makeBackup(''), JSON.stringify(snapshot())];"); for (const x of [b, s]) assert.ok(typeof x === 'string' && x.length > 50 && !/"(pin|google|salt|hash)"/.test(x));
});
test('กู้ด้วย Google: การ์ดในหน้าตั้งค่ากดได้เฉพาะเครื่องที่ตั้งซิงก์ และมีคำเตือน', async () => {
  const a = await withPin('return pinSwitch();'), b = await withPin('return pinSwitch();', null), c = await withPin("await googleOn('2468'); return pinSwitch();"); const f = h => [/ checked/.test(h), / disabled/.test(h), h.includes('ต้องเปิดซิงก์ด้วยบัญชี Google ก่อน'), h.includes('เข้า Google ค้างไว้')];
  same([f(a), f(b), f(c)], [[false, false, false, true], [false, true, true, true], [true, false, false, true]]);
});
test('คู่มือ: หัวข้อรหัสล็อกบอกวิธีกู้ด้วยบัญชี Google', () => { const h = get('HELP()').find(x => x[0] === 'install')[3]; for (const w of ['รหัสล็อก', 'ยืนยันด้วยบัญชี Google', 'หน้าตั้งค่า', 'ค้างไว้']) assert.ok(h.includes(w), w); });
test('ลืมรหัส: GD.login แบบยืนยันเปิดหน้าเลือกบัญชีและไม่เก็บ token ส่วนการซิงก์ขอแบบเดิม', async () => {
  const r = plain(await run(`(async () => {
    const asked = []; self.google = { accounts: { oauth2: { hasGrantedAllScopes: () => true, initTokenClient: c => ({ requestAccessToken() { asked.push([c.prompt, c.login_hint || null]); c.callback({ access_token: 't' + asked.length, expires_in: 3600 }); } }) } } };
    GD.tok = null; const t = await GD.login('a@b.c', true), kept = GD.tok; await GD.login('a@b.c'); const b = GD.tok; await GD.login(); delete self.google; GD.tok = null; return { asked, tok: t.tok, kept, b };
  })()`)); same(r, { asked: [['select_account', null], ['', 'a@b.c'], ['select_account', null]], tok: 't1', kept: null, b: 't2' });
});
test('ลืมรหัส: พลาดได้ 3 ครั้งติดกัน ครั้งที่ 4 เป็นต้นไปรอ 30 วินาที สำเร็จแล้วเริ่มนับใหม่', () => {
  run('Miss.clear()'); const miss = t => run(`Miss.add(${t}); Miss.left(${t})`); same([miss(0), miss(1), miss(2)], [0, 0, 0]); same(miss(1000), 30);
  same([1001, 30999, 31000].map(t => run(`Miss.left(${t})`)), [30, 1, 0]); same(miss(40000), 30); run('Miss.clear()'); same([run('Miss.left(40001)'), miss(40001)], [0, 0]); run('Miss.clear()');
});
test('ระหว่างล็อก: ไม่ซิงก์อัตโนมัติแม้ยังมีสิทธิ์ของ Google อยู่', async () => {
  const r = async on => plain(await run(`(async on => { const once = SY.once; let n = 0; SY.once = async () => { n++; return 0; }; SY.rec = { on: true, email: 'a@b.c' }; GD.tok = 't'; GD.exp = Date.now() + 9e5; globalThis.locked = on; await SY.run(); looked = 0; look(); await new Promise(r => setTimeout(r, 5)); SY.once = once; SY.rec = null; GD.tok = null; delete globalThis.locked; return n; })`)(on));
  same([await r(true), await r(false)], [0, 2]);
});

// ---------- จัดการรูปใบเสร็จ ----------
const pic = (id, n = 40) => ({ id, data: 'data:image/jpeg;base64,' + 'A'.repeat(n) });
const ops2 = ids => app('picDelOps', ids);
const album = () => load({ wallets: [wallet('a')], cats: get('defaultCats()'), files: [pic('p1', 400), pic('p2', 4000), pic('p3'), pic('p4', 800), pic('p5')], txns: [
  tx('1', 'expense', 100, '2025-03-14', { fileId: 'p1' }), tx('2', 'expense', 200, '2025-03-15', { fileId: 'p2' }), tx('3', 'expense', 300, '2024-01-01', { fileId: 'p4' }), tx('4', 'expense', 400, '2026-03-01', { fileId: 'p4' }), tx('5', 'expense', 500, '2020-01-01'), tx('6', 'expense', 600, '2020-01-01', { fileId: 'ยังไม่ได้โหลด' })] });
test('รูปใบเสร็จ: ขนาดคิดจากข้อความหลังจุลภาค และแสดงหน่วยถูก', () => {
  for (const [n, v] of [[0, 0], [4, 3], [400, 300], [1398104, 1048578]]) same(app('picBytes', pic('x', n).data), v); same(app('picBytes', ''), 0);
  for (const [b, v] of [[0, '0 KB'], [1, '1 KB'], [204800, '200 KB'], [1048576, '1.0 MB'], [2621440, '2.5 MB'], [1610612736, '1.5 GB']]) same(app('sizeText', b), v);
});
test('รูปใบเสร็จ: หารูปที่ไม่ได้ผูกกับรายการ และรูปเก่ากว่า 12 เดือนตามวันที่รายการ', () => {
  album(); same(get('picFree()'), ['p3', 'p5']); same(get('picOld()'), ['p1'], 'ครบ 12 เดือนพอดียังไม่นับ และรูปที่มีรายการใหม่ใช้อยู่ไม่นับ');
  same(get("picSort('size').map(p => p.id)"), ['p2', 'p4', 'p1', 'p3', 'p5']); same(get("picSort('date').map(p => p.id)"), ['p1', 'p2', 'p4', 'p3', 'p5'], 'เก่าก่อน รูปที่ไม่มีรายการอยู่ท้าย');
});
test('รูปใบเสร็จ: ลบแล้วล้าง fileId ทุกรายการที่ใช้รูปนั้น ไม่แตะรายการอื่น และเลิกทำได้', () => {
  album(); const before = byId(get('S.txns')), l = ops2(['p4', 'p3', 'ไม่มี']); same(l.filter(o => o.s === 'files').map(o => [o.id, o.v]), [['p4', null], ['p3', null]]);
  same(l.filter(o => o.s === 'txns').map(o => o.v), ['3', '4'].map(i => ({ ...before[i], fileId: null }))); same(l.length, 4); same(ops2([]), []);
  const inv = run('l => apply(l)')(run(`(${JSON.stringify(l)})`)); same(get('S.files.map(f => f.id)'), ['p1', 'p2', 'p5']); same(get('S.txns.length'), 6); run('l => { apply(l); }')(inv); same(byId(get('S.txns')), before); same(get('S.files.length'), 5);
});
test('รูปใบเสร็จ: เลิกทำตอนเปิดซิงก์ ได้รูปเดิมด้วย id ใหม่ การลบจากอีกเครื่องจึงไม่ลบซ้ำ', () => {
  album(); const old = get('get("files", "p4").data'), inv = run('l => apply(l)')(run(`(${JSON.stringify(ops2(['p4']))})`)); run('l => { apply(picBack(l)); }')(inv); const [a, b] = get('["3", "4"].map(i => get("txns", i).fileId)');
  assert.ok(a === b && a !== 'p4'); same(get(`get("files", "${a}").data`), old); same(get('S.txns.filter(t => t.fileId === "p4").length'), 0); same(get('get("txns", "1").fileId'), 'p1');
  merge({}, { 'files|p4': 99 }); same(get(`!!get("files", "${a}")`), true); run('DEL.clear()');
});
// ทำ f (ลบหรือแก้ผ่าน commit) แล้วกดเลิกทำแบบเดียวกับปุ่มใน toast จากนั้นรับป้ายการลบรูป p4 กลับมาจากอีกเครื่อง  คืน [ใช้ id เดิมไหม, มีรูปเดิมไหม] ของรายการ 3 และ 4
const undoThen = async (f, on = true) => {
  album(); const data = pic('p4', 800).data;
  try {
    run(`DB.memory = true; SY.rec = ${on ? "{ id: 'sync', on: true }" : 'null'}; globalThis.keepToast = toast; toast = () => {};`); await run(`(async () => { await (${f})(); await undo(); })()`);
    if (on) merge({}, { 'files|p4': 9e15 }); return get('["3", "4"].map(i => get("txns", i)).map(t => [t.fileId, get("files", t.fileId)?.data])').map(([id, d]) => [id === 'p4', d === data]);
  } finally { run('toast = keepToast; SY.rec = null; SY.pending = false; DB.memory = false; undoOps = null; DEL.clear()'); }
};
test('รูปใบเสร็จ: ลบรายการหรือเอารูปออก แล้วเลิกทำหลังอีกเครื่องรับการลบไปแล้ว รูปยังอยู่', async () => {
  const back = [[false, true], [false, true]];
  same(await undoThen("() => delTx(['3', '4'])"), back, 'ลบรายการ'); same(await undoThen("() => commit(picDelOps(['p4']))"), back, 'หน้าจัดการรูป');
  same(await undoThen("() => commit([up('files', { id: 'n', data: get('files', 'p1').data }), rm('files', 'p4'), ...['3', '4'].map(i => up('txns', { ...get('txns', i), fileId: 'n' }))])"), back, 'เปลี่ยนรูป');
  same(await undoThen("() => delTx(['3', '4'])", false), [[true, true], [true, true]], 'ไม่ได้เปิดซิงก์ ใช้ id เดิม');
});
test('รูปใบเสร็จ: ลบผ่าน commit ได้ป้ายการลบให้เครื่องอื่นและ Drive ลบตาม', async () => {
  album(); try { same(await run("(async () => { DB.memory = true; await commit(picDelOps(['p4'])); return JSON.stringify([DEL.has('files|p4'), DEL.has('txns|3'), get('txns', '3').fileId, get('txns', '3').mt > 0, get('txns', '1').mt === undefined]); })()"), '[true,false,null,true,true]'); } finally { run('DB.memory = false; undoOps = null; DEL.clear()'); }
});

// ---------- รอเบิกคืน ----------
const claimBase = (x = {}) => load({ wallets: [wallet('a')], cats: get('defaultCats()').map(c => ({ ...c, ...x[c.id] })), txns: [
  tx('1', 'expense', 25000, '2026-03-05', { cid: 'transport', note: 'ค่าแท็กซี่ #รอเบิก #งานA' }), tx('2', 'expense', 40000, '2026-02-13', { note: '#รอเบิก' }), tx('3', 'expense', 10050, TODAY, { note: 'ซื้อของ#รอเบิก,ด่วน' }),
  tx('4', 'expense', 99900, '2026-01-01', { note: 'x #รอเบิกบริษัท' }), tx('5', 'income', 88800, '2026-01-01', { note: 'x #รอเบิก' }), tx('6', 'expense', 77700, '2026-01-01', { note: 'รอเบิก' }), tx('7', 'expense', 5000, '2026-01-02', { note: 'x #เบิกแล้ว' }), tx('8', 'transfer', 5000, '2026-01-02', { wid2: 'b', note: 'x #รอเบิก' })] });
test('claims: เฉพาะรายจ่ายที่มีแท็ก #รอเบิก ทั้งคำ เก่าก่อน พร้อมยอดรวม จำนวน และวันของรายการเก่าสุด', () => {
  claimBase(); const c = app('claims'); same([c.list.map(t => t.id), c.sum, c.n, c.days], [['2', '1', '3'], 75050, 3, 30]); same(get('claimed().map(t => t.id)'), ['7']);
  load({ txns: [tx('1', 'expense', 100, '2026-03-20', { note: '#รอเบิก' })] }); same(app('claims').days, 0); load(base()); same(app('claims'), { list: [], n: 0, sum: 0, days: 0 });
  load({ txns: [tx('1', 'expense', 100, TODAY, { note: '#A' })] }); same(app('hasTag', 'x #ทริปA', '#ทริปa'), true, 'ไม่สนตัวพิมพ์');
});
test('สวิตช์รอเบิกคืน: เติมและลบแท็กโดยไม่แตะแท็กอื่น และไม่ทิ้งช่องว่างเกิน', () => {
  for (const [a, b] of [['', '#รอเบิก'], ['ค่ารถ', 'ค่ารถ #รอเบิก'], ['ค่ารถ ', 'ค่ารถ #รอเบิก'], ['ค่ารถ #งาน', 'ค่ารถ #งาน #รอเบิก'], ['ค่ารถ #รอเบิก', 'ค่ารถ #รอเบิก'], ['#รอเบิกบริษัท', '#รอเบิกบริษัท #รอเบิก']]) same(app('addTag', a, '#รอเบิก'), b, a);
  for (const [a, b] of [['#รอเบิก', ''], ['ค่ารถ #รอเบิก', 'ค่ารถ'], ['ค่ารถ #รอเบิก #งาน', 'ค่ารถ #งาน'], ['#รอเบิก ค่ารถ', 'ค่ารถ'], ['ค่า  รถ #งาน #รอเบิก', 'ค่า  รถ #งาน'], ['#งาน#รอเบิก', '#งาน'], ['ก #รอเบิก#งาน', 'ก #งาน'], ['ก #รอเบิก, ข', 'ก, ข'], ['ก #รอเบิก #รอเบิก ข', 'ก ข'], ['ก  #รอเบิกบริษัท ', 'ก  #รอเบิกบริษัท '], ['ก #งาน ', 'ก #งาน ']]) same(app('dropTag', a, '#รอเบิก'), b, a);
  same([app('swapTag', 'ค่ารถ #รอเบิก #งาน'), app('showNote', 'ค่ารถ #เบิกแล้ว #งาน')], ['ค่ารถ #งาน #เบิกแล้ว', 'ค่ารถ #งาน']);
});
test('ได้เงินคืนแล้ว: รายรับหนึ่งรายการหมวดคืนเงิน และเปลี่ยนแท็กเฉพาะรายการที่เลือก', () => {
  claimBase(); const o = app('claimOps', ['1', '2', '6', 'ไม่มี'], { amt: 60000, wid: 'a', date: '2026-03-14' }), [inc, ...rest] = o;
  same([inc.s, inc.v.type, inc.v.amt, inc.v.cid, inc.v.wid, inc.v.date, inc.v.note, inc.v.noReport], ['txns', 'income', 60000, 'refund', 'a', '2026-03-14', 'ได้เงินเบิกคืน 2 รายการ', false]);
  same(rest.map(x => [x.s, x.id, x.v.note, x.v.amt, x.v.type]), [['txns', '2', '#เบิกแล้ว', 40000, 'expense'], ['txns', '1', 'ค่าแท็กซี่ #งานA #เบิกแล้ว', 25000, 'expense']]);
  for (const x of [{ refund: { off: true } }, { refund: { type: 'expense' } }]) { claimBase(x); same(app('claimOps', ['1'], { amt: 1, wid: 'a', date: TODAY })[0].v.cid, 'otherin'); }
  same(app('claimOps', ['6'], { amt: 1, wid: 'a', date: TODAY }), []);
  same([app('claimGap', 100, 100), app('claimGap', 10000, 25000).includes('น้อยกว่า'), app('claimGap', 25000, 10000).includes('150')], ['', true, true]);
});
test('ได้เงินคืนแล้ว: กดเลิกทำครั้งเดียวกลับเหมือนเดิมทั้งหมด', async () => {
  claimBase(); run('DB.memory = true; toast = () => {}; globalThis.render = () => {};'); const was = get('[...S.txns].sort((a, b) => a.id < b.id ? -1 : 1)');
  await run("commit(claimOps(['1', '3'], { amt: 35050, wid: 'a', date: today() }), 'x')"); same([app('claims').n, get('claimed().length'), get('S.txns.length'), get('balances().get("a")')], [1, 3, 9, 35050 + 88800 - 25000 - 40000 - 10050 - 99900 - 77700 - 5000 - 5000]);
  await run('undo()'); same(get('[...S.txns].sort((a, b) => a.id < b.id ? -1 : 1)').map(({ mt, ...t }) => t), was); run('DB.memory = false');
});
test('แท็กรอเบิกไม่มีผลกับช่องจดเร็ว และรายการที่จดซ้ำไม่ติด #เบิกแล้ว', () => {
  same(line('ค่าแท็กซี่ไปลูกค้า 250 #รอเบิก'), [['expense', 25000, TODAY, 'transport']]); same(app('parseLine', 'ค่าแท็กซี่ไปลูกค้า 250 #รอเบิก')[0].note, 'ค่าแท็กซี่ไปลูกค้า #รอเบิก');
  for (const s of ['ค่าแท็กซี่ 250', 'กาแฟ 65 เงินสด', 'ทิป 20', 'ได้ทิป 100', 'รับเงินคืน 200', 'ข้าว 50 กาแฟ 65', '+500 ขายของ', 'ของแปลกๆ 90']) same(line(s + ' #รอเบิก'), line(s), s);
  load({ wallets: [wallet('a')], cats: get('defaultCats()'), txns: [tx('1', 'expense', 5000, TODAY, { cid: 'gift', note: 'ค่าแท็กซี่ #เบิกแล้ว' }), tx('2', 'expense', 5000, TODAY, { cid: 'gift', note: 'ค่าแท็กซี่' })] });
  same(app('parseLine', 'ค่าแท็กซี่ 250 #รอเบิก')[0].cid, 'gift', 'เคยจดข้อความนี้ในหมวดอื่น'); same(get("tops('expense').map(x => [x.t.note, x.label])"), [['ค่าแท็กซี่', 'ค่าแท็กซี่']]);
});

// ---------- มีอะไรใหม่ ----------
test('cmpVer: เทียบเลขรุ่นแบบตัวเลขทีละส่วน', () => {
  for (const [a, b, v] of [['2.9.0', '2.10.0', -1], ['2.19.0', '2.20.0', -1], ['2.20.0', '2.20.0', 0], ['2.20.1', '2.20.0', 1], ['3.0.0', '2.99.9', 1]]) { same(Math.sign(app('cmpVer', a, b)), v, a + ' ' + b); same(Math.sign(app('cmpVer', b, a)) + v, 0); }
});
test('NEWS: มีรุ่นปัจจุบัน เรียงจากใหม่ไปเก่า วันที่ถูกต้อง และมีข้อความทุกรุ่น', () => {
  const N = get('NEWS'); assert.ok(N.some(n => n[0] === get('APP.version')), 'เพิ่มรายการของรุ่นนี้ใน NEWS (js/help.js)');
  N.forEach(([v, d, l], i) => { assert.ok(/^\d+\.\d+\.\d+$/.test(v) && app('isISO', d) && l.length && l.every(x => x.trim() && !/[\n<]/.test(x)), v); if (i) assert.ok(app('cmpVer', N[i - 1][0], v) > 0, 'ลำดับ ' + v); });
});
// ---------- ขนาดตัวอักษรตามเครื่อง ----------
test('ขนาดตัวอักษร: ไม่มี font-size เป็น px ตรงๆ และทุกหน้าเปิดให้ขยายตามเครื่อง', () => {
  const css = { 'styles.css': read('styles.css') }; for (const f of ['about.html', 'privacy.html', 'terms.html']) css[f] = read(f).match(/<style>([\s\S]*)<\/style>/)[1];
  for (const [f, s] of Object.entries(css)) {
    same([...s.matchAll(/font(?:-size)?:([^;}]+)/g)].map(m => m[1]).filter(v => /\dpx/.test(v) && !/var\(--u[ht]?\)/.test(v)), [], f);
    assert.ok(/@supports\(-webkit-touch-callout:none\)\{[^}]*font:-apple-system-body/.test(s), f + ' ไม่มีกฎของ iPhone');
  }
  for (const f of ['index.html', 'about.html', 'privacy.html', 'terms.html']) assert.ok(read(f).includes('<meta name="text-scale" content="scale">'), f);
});
// เพิ่มฟีเจอร์ใหม่เมื่อไร ให้เติมคำของฟีเจอร์นั้นในรายการนี้ และอธิบายไว้ใน HELP (js/help.js) ไม่นับ NEWS
const HELP_WORDS = ['ร้านคืนเงินเข้าบัตร', 'รูปจะกลับมาด้วย', '1.6 เท่า', 'ช่องจดเร็ว', 'พูดแทนพิมพ์', 'ใช้บ่อย', '#แท็ก', 'แยกบิลเป็นหลายหมวด', 'เมนูด่วน', 'จ่ายบิลบัตร', 'ตัดรอบ', 'หมวดแนะนำ', 'คำอธิบายหมวด', 'เรียงลำดับหมวด', 'เก็บเข้ากรุ', 'ช่วยจัดหมวด', 'เส้นประ', 'สุขภาพการเงิน', 'ภาระผ่อนหนี้', 'สรุปปี', 'งบประมาณ', 'เป้าหมายออม', 'รายการประจำ', 'ปฏิทินมือถือ', 'เครื่องหมายถูกมุมซ้ายบน', 'หนี้และให้ยืม', 'เงินล่วงหน้า', 'บิลที่ประมาณไว้', 'โหมดเดินทาง', 'ซิงก์', 'สำรองข้อมูล', 'จัดการรูป', 'Money Lover', 'รายงานปัญหา', 'คัดลอกรายละเอียด', 'ใช้ชั่วคราวโดยไม่บันทึก', 'รหัสล็อก', 'ลืมรหัส', 'ติดตั้ง', 'มีอะไรใหม่', 'สรุปต้นเดือน', 'ไม่ได้ใช้เงิน', '1.5k', '12,50', 'ทิป', 'รับเงินคืน', 'รอเบิก', 'ได้เงินคืนแล้ว', 'ปรับขนาดตัวอักษร'];
test('ทุกฟีเจอร์มีในคู่มือ', () => {
  const h = get('HELP()'), all = h.map(x => x[2] + ' ' + x[3]).join(' ').replace(/<[^>]*>/g, ''); same(HELP_WORDS.filter(w => !all.includes(w)), []);
  same(new Set(h.map(x => x[0])).size, h.length); const code = SCRIPTS.map(read).join('\n'); same(h.filter(x => !code.includes(`V.${x[4][0]} = `)).map(x => x[0]), [], 'ปุ่มไปหน้าที่ไม่มีจริง');
});
test('newsSince: เฉพาะรุ่นที่ใหม่กว่าที่จำไว้ ไม่เกิน 3 รุ่นล่าสุด ไม่มีค่าที่จำไว้ไม่แสดงอะไร', () => {
  const N = get('NEWS.filter(n => cmpVer(n[0], APP.version) <= 0).map(n => n[0])'), at = s => app('newsSince', s).map(n => n[0]);
  same([at(null), at(undefined), at(get('APP.version')), at('99.0.0')], [[], [], [], []]); same(at(N[1]), [N[0]]); same(at(N[2]), N.slice(0, 2)); same(at('2.9.0'), N.slice(0, 3));
});
test('snapshot: มีเลขรุ่น และเลขรุ่นไม่เปลี่ยนผลการรวมข้อมูล', () => {
  load({ ...base(), txns: [tx('1', 'expense', 100, TODAY, { mt: 5 })] }); const s = get('snapshot()'); same(s.ver, get('APP.version')); same(app('mergeOps', s), []); load(base()); same(app('mergeOps', s), app('mergeOps', without(s, 'ver')));
});

// ---------- ไอคอนแยกสองไฟล์ ----------
const coreIcons = new Set(JSON.parse(vm.runInNewContext(read('js/icons.js') + ';JSON.stringify(Object.keys(ICONS))'))), allIcons = get('ICONS'); // coreIcons = โหลด js/icons.js ไฟล์เดียว
test('ไอคอน: ทุกชื่อที่เขียนในโค้ดและ index.html อยู่ใน js/icons.js', () => {
  const lack = [];
  for (const f of SCRIPTS.filter(f => !/icons|fflate|qrcode/.test(f))) { const s = read(f); for (const m of s.matchAll(/(['"`])([a-z0-9][a-z0-9-]*)\1/g)) if (Object.hasOwn(allIcons, m[2]) && !coreIcons.has(m[2])) lack.push(`${f}: ${m[2]}`); for (const m of s.matchAll(/\bicon\('([^']+)'/g)) if (!coreIcons.has(m[1])) lack.push(`${f}: ${m[1]}`); }
  for (const m of read('index.html').matchAll(/data-i="([^"]+)"/g)) if (!coreIcons.has(m[1])) lack.push('index.html: ' + m[1]);
  same([...new Set(lack)], [], 'ย้ายไอคอนเหล่านี้จาก js/icons-more.js มาที่ js/icons.js: ' + lack);
});
test('ไอคอน: ข้อมูลตั้งต้น หมวดแนะนำ ข้อมูลตัวอย่าง เมนู และคู่มือ มีครบใน js/icons.js', () => {
  const l = get(`[...[...EXP, ...INC].map(c => c[2]), ...defaultCats().filter(c => NEWCATS.has(c.id)).map(c => newCatIcon(c, false)), ...defaultWallets().map(w => w.icon), ...Object.values(KINDS).map(k => k[1]), ...['wallets', 'cats', 'goals'].flatMap(s => sampleData()[s].map(x => x.icon)), ...[NOCAT, DEBTCAT, TRCAT, NOWAL].map(c => c.icon), ...MORE.map(m => m[1]), ...HELP().map(h => h[1]), ...Object.values(SY_UI).map(x => x[0]), ...Object.values(OLDICON), 'circle-ellipsis', 'tag']`);
  assert.ok(l.length > 100); same([...new Set(l)].filter(n => !coreIcons.has(n)), []);
});
test('ไอคอน: โหลดครบสองไฟล์แล้วเหมือนรุ่น 2.19.0 ทุกรูป ไม่ซ้ำ และไม่ใช่ทั้งหมดอยู่ในไฟล์แรก', () => {
  // ค่าตรวจของ 1,028 รูปในรุ่น 2.19.0 เพิ่มไอคอนใหม่ได้โดยเติมชื่อใน added ห้ามแก้รูปเดิม
  const added = [], old = Object.entries(allIcons).filter(([n]) => !added.includes(n)).sort((a, b) => a[0] < b[0] ? -1 : 1), more = JSON.parse(vm.runInNewContext('const ICONS = {};' + read('js/icons-more.js') + ';JSON.stringify(Object.keys(ICONS))'));
  same(old.length, 1028); same(createHash('sha256').update(JSON.stringify(old)).digest('hex'), '79a0949b1b00d14aec810c10dd5f596891222fb92d93a556d1d071b1650b75ab'); same(more.filter(n => coreIcons.has(n)), [], 'ซ้ำสองไฟล์'); same(coreIcons.size + more.length, Object.keys(allIcons).length); assert.ok(coreIcons.size < 200, 'ไฟล์แรกใหญ่เกินไป');
  for (const f of ['js/icons.js', 'js/icons-more.js']) assert.ok(/Lucide/.test(read(f)) && /ISC License/.test(read(f)) && /Copyright \(c\) 2020-2026 Paweł Kuna/.test(read(f)), 'หมายเหตุลิขสิทธิ์ ' + f);
});
test('ไอคอน: ทุกชื่อใน ICON_GROUPS และ ICON_OLD มีรูปจริง', () => same(get('[...ICON_GROUPS.flatMap(g => Object.keys(g[3])), ...Object.keys(ICON_OLD)]').filter(n => !Object.hasOwn(allIcons, n)), []));
test('ไอคอน: กู้คืนไฟล์สำรองแล้วไอคอนที่ผู้ใช้เลือกเองยังอยู่', async () => {
  const mine = Object.keys(allIcons).filter(n => !coreIcons.has(n)).slice(0, 3); load({ wallets: [wallet('a', { icon: mine[0] })], cats: [{ id: 'c', name: 'ค', type: 'expense', icon: mine[1], color: 0, kw: '', parent: null, order: 0 }], goals: [{ id: 'g', name: 'ป', target: 1, icon: mine[2], color: 0, log: [] }] });
  const d = plain(await run("(async () => (await openBackup(await makeBackup(''))).data)()")); same([d.wallets[0].icon, d.cats[0].icon, d.goals[0].icon], mine);
});

// ---------- เลขรุ่นและไฟล์ออฟไลน์ ----------
const sw = read('sw.js'), FILES = vm.runInNewContext(sw.match(/const FILES = (\[[^\]]*\])/)[1]);
test('เลขรุ่นใน js/core.js ตรงกับ sw.js', () => same(sw.match(/CACHE = 'luea-kep-([^']+)'/)[1], get('APP.version')));
test('sw.js: ทุกไฟล์ใน FILES มีอยู่จริง ครบทุกสคริปต์ และไม่มีไฟล์ทดสอบ', () => {
  for (const f of FILES) assert.ok(fs.existsSync(path.join(ROOT, f)), 'ไม่พบไฟล์ ' + f);
  for (const f of [...SCRIPTS, 'js/icons-more.js']) assert.ok(FILES.includes(f), 'ไม่มีใน FILES: ' + f);
  assert.ok(!FILES.some(f => /^(\.\/)?(tests|\.github)\//.test(f)));
});
test('ราก repo ไม่มีไฟล์ติดตั้งของ Python (.whl)', () => same(fs.readdirSync(ROOT).filter(f => /\.whl$/i.test(f)), []));

// ---------- รัน ----------
// ข้ามข้อที่โค้ดเดิมยังผิดด้วย skip('ชื่อข้อ', 'เหตุผล')
(async () => {
  let pass = 0, fail = 0, skipped = 0;
  for (const t of tests) {
    if (t.why) { skipped++; console.log(`ข้าม     ${t.name} (${t.why})`); continue; }
    try { await t.fn(); pass++; console.log(`ผ่าน     ${t.name}`); } catch (e) { fail++; console.log(`ไม่ผ่าน  ${t.name}\n${String(e.message).replace(/^/gm, '         ')}`); }
  }
  console.log(`\nผ่าน ${pass} ไม่ผ่าน ${fail} ข้าม ${skipped}`); process.exit(fail || !pass ? 1 : 0);
})();
