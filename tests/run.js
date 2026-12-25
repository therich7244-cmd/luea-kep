// ชุดทดสอบของแอพ รันด้วย: node tests/run.js  (ไม่ต้องติดตั้งอะไรนอกจาก Node)
// โหลดไฟล์ js ของแอพตามลำดับใน index.html เข้า vm ยกเว้น js/app.js ซึ่งเป็นจุดเริ่มแอพ  ข้อมูลในไฟล์นี้เป็นข้อมูลสมมติทั้งหมด
'use strict';
process.env.TZ = 'Asia/Bangkok';
const vm = require('node:vm'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), { webcrypto } = require('node:crypto');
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
for (const f of SCRIPTS) if (f !== 'js/app.js') vm.runInContext(read(f), box, { filename: f });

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

// ---------- ช่องจดเร็ว ----------
const line = s => { load({ wallets: get('defaultWallets()'), cats: get('defaultCats()') }); return app('parseLine', s).map(r => [r.type, r.amt, r.date, r.cid]); };
test('parseLine: รายจ่ายหนึ่งรายการ', () => same(line('กาแฟ 65'), [['expense', 6500, TODAY, 'cafe']]));
test('parseLine: สองรายการในบรรทัดเดียว', () => same(line('ข้าว 50 กาแฟ 40'), [['expense', 5000, TODAY, 'food'], ['expense', 4000, TODAY, 'cafe']]));
test('parseLine: รายรับ', () => same(line('เงินเดือน 25000'), [['income', 2500000, TODAY, 'salary']]));
test('parseLine: ยอดแบบ 1.2k', () => same(line('ค่าไฟ 1.2k'), [['expense', 120000, TODAY, 'bills']]));
test('parseLine: เมื่อวาน', () => same(line('ข้าวมันไก่ 50 เมื่อวาน'), [['expense', 5000, '2026-03-14', 'food']]));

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

// ---------- เลขรุ่นและไฟล์ออฟไลน์ ----------
const sw = read('sw.js'), FILES = vm.runInNewContext(sw.match(/const FILES = (\[[^\]]*\])/)[1]);
test('เลขรุ่นใน js/core.js ตรงกับ sw.js', () => same(sw.match(/CACHE = 'luea-kep-([^']+)'/)[1], get('APP.version')));
test('sw.js: ทุกไฟล์ใน FILES มีอยู่จริง ครบทุกสคริปต์ และไม่มีไฟล์ทดสอบ', () => {
  for (const f of FILES) assert.ok(fs.existsSync(path.join(ROOT, f)), 'ไม่พบไฟล์ ' + f);
  for (const f of SCRIPTS) assert.ok(FILES.includes(f), 'ไม่มีใน FILES: ' + f);
  assert.ok(!FILES.some(f => /^(\.\/)?(tests|\.github)\//.test(f)));
});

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
