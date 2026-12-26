// สถานะของแอพ + กฎการคำนวณทั้งหมด
'use strict';
const COLORS = ['blue', 'orange', 'aqua', 'yellow', 'magenta', 'green', 'violet', 'red', 'sky', 'lime', 'brown', 'grey', 'magenta2', 'navy']; // ลำดับห้ามสลับ เพราะข้อมูลเก็บเป็นเลขลำดับ เพิ่มต่อท้ายได้พร้อม --cN ใน styles.css
const COLOR_NAMES = ['น้ำเงิน', 'ส้ม', 'เขียวมิ้นต์', 'เหลือง', 'ชมพู', 'เขียว', 'ม่วง', 'แดง', 'ฟ้า', 'เขียวมะกอก', 'น้ำตาล', 'เทา', 'บานเย็น', 'กรมท่า'];
const color = c => `var(--c${clamp(c | 0, 0, COLORS.length - 1)})`;
const DEF_META = { id: 'app', currency: '฿', year: 'both', monthStart: 1, weekStart: 1, theme: 'auto', hide: false, pin: null, lastBackup: null, started: null, sample: false, lastWallet: null, avgN: 6, keep: 0, trip: null, fxAuto: true, demo: null, nudge: 0, top: 8 };
const S = { wallets: [], cats: [], txns: [], budgets: [], goals: [], debts: [], recurs: [], files: [], meta: { ...DEF_META } };
const KINDS = { cash: ['เงินสด', 'banknote'], bank: ['บัญชีธนาคาร', 'landmark'], credit: ['บัตรเครดิต', 'credit-card'], ewallet: ['วอลเล็ตมือถือ', 'smartphone'], saving: ['เงินออม', 'piggy-bank'], invest: ['ลงทุน', 'trending-up'] };
const TYPES = { expense: 'รายจ่าย', income: 'รายรับ', transfer: 'โอนเงิน' };

// [id, ชื่อ, ไอคอน, สี, คำค้นช่วยเดาหมวด, หมวดแม่]
const EXP = [
  ['food', 'อาหารและเครื่องดื่ม', 'utensils', 1, 'ข้าว กิน อาหาร ก๋วยเตี๋ยว ส้มตำ มื้อ หมู ไก่ ชาบู บุฟเฟ่ต์ ร้านอาหาร grab food lineman'],
  ['cafe', 'กาแฟและขนม', 'coffee', 1, 'กาแฟ ชานม ชา ขนม เค้ก คาเฟ่ ลาเต้ นม น้ำ cafe amazon starbucks', 'food'],
  ['grocery', 'ของกินของใช้เข้าบ้าน', 'shopping-basket', 1, 'ตลาด ซูเปอร์ โลตัส บิ๊กซี แม็คโคร เซเว่น 7-11 ผัก ผลไม้ สบู่ ยาสระผม lotus makro', 'food'],
  ['transport', 'เดินทาง', 'bus', 0, 'รถ แท็กซี่ วิน บีทีเอส bts mrt รถไฟ รถเมล์ ทางด่วน ที่จอด grab bolt'],
  ['fuel', 'น้ำมันและรถยนต์', 'fuel', 0, 'น้ำมัน เติมน้ำมัน ล้างรถ ซ่อมรถ ปตท บางจาก ชาร์จรถ', 'transport'],
  ['home', 'บ้านและค่าเช่า', 'house', 6, 'ค่าเช่า ค่าห้อง หอ คอนโด ผ่อนบ้าน ส่วนกลาง'],
  ['bills', 'ค่าน้ำ ไฟ เน็ต มือถือ', 'receipt-text', 3, 'ค่าไฟ ค่าน้ำ เน็ต อินเทอร์เน็ต มือถือ ค่าโทรศัพท์ ais true dtac บิล'],
  ['shopping', 'ช้อปปิ้ง', 'shopping-bag', 4, 'shopee lazada ช้อปปิ้ง เสื้อ กางเกง รองเท้า กระเป๋า ซื้อของ tiktok'],
  ['health', 'สุขภาพ', 'heart-pulse', 7, 'หมอ ยา โรงพยาบาล คลินิก ฟัน ฟิตเนส วิตามิน ตรวจ'],
  ['fun', 'บันเทิงและสมาชิก', 'clapperboard', 2, 'หนัง netflix youtube spotify เกม คอนเสิร์ต ปาร์ตี้ สมาชิก'],
  ['family', 'ครอบครัวและลูก', 'users', 5, 'ลูก แม่ พ่อ ครอบครัว นมผง ผ้าอ้อม'],
  ['edu', 'การศึกษา', 'graduation-cap', 6, 'หนังสือ คอร์ส เรียน ค่าเทอม ติว'],
  ['beauty', 'ความงามและดูแลตัวเอง', 'scissors', 4, 'ตัดผม ทำเล็บ สกินแคร์ เครื่องสำอาง สปา นวด'],
  ['travel', 'ท่องเที่ยว', 'plane', 0, 'เที่ยว โรงแรม ตั๋วเครื่องบิน ที่พัก ทริป'],
  ['pet', 'สัตว์เลี้ยง', 'paw-print', 5, 'แมว หมา อาหารแมว อาหารหมา สัตวแพทย์'],
  ['gift', 'ทำบุญและของขวัญ', 'hand-heart', 7, 'ทำบุญ บริจาค ของขวัญ ซองงาน งานแต่ง วัด'],
  ['insure', 'ประกันและภาษี', 'umbrella', 2, 'ประกัน ภาษี พรบ'],
  ['fee', 'ค่าธรรมเนียมและดอกเบี้ย', 'percent', 3, 'ค่าธรรมเนียม ดอกเบี้ยบัตร ค่าปรับ'],
  ['other', 'อื่นๆ', 'circle-ellipsis', 0, ''],
  // เพิ่มในรุ่น 2.14.0 (ดู NEWCATS)
  ['delivery', 'เดลิเวอรี', 'takeaway-box', 1, 'lineman grabfood foodpanda shopeefood ไลน์แมน สั่งอาหาร', 'food'],
  ['homefee', 'ค่าส่วนกลาง', 't-building-community', 6, 'ส่วนกลาง นิติบุคคล ค่าขยะ', 'home'],
  ['homefix', 'ซ่อมแซมและตกแต่งบ้าน', 'hammer', 6, 'ซ่อมบ้าน แต่งบ้าน ช่างแอร์ ล้างแอร์ เฟอร์นิเจอร์', 'home'],
  ['elec', 'ค่าไฟ', 'zap', 3, 'ค่าไฟฟ้า การไฟฟ้า', 'bills'],
  ['water', 'ค่าน้ำ', 'droplets', 3, 'ค่าน้ำประปา การประปา', 'bills'],
  ['net', 'อินเทอร์เน็ต', 'wifi', 3, 'เน็ต ค่าเน็ต เน็ตบ้าน', 'bills'],
  ['phone', 'ค่ามือถือ', 'smartphone', 3, 'มือถือ ค่าโทรศัพท์ ais true dtac', 'bills'],
  ['toll', 'ทางด่วนและที่จอดรถ', 't-barrier-block', 0, 'ทางด่วน ที่จอด ค่าจอดรถ', 'transport'],
  ['carloan', 'ผ่อนรถ', 'car-key', 0, 'ค่างวดรถ งวดรถ', 'transport'],
  ['clothes', 'เสื้อผ้าและรองเท้า', 'shirt', 4, 'เสื้อ กางเกง รองเท้า เสื้อผ้า', 'shopping'],
  ['gadget', 'เครื่องใช้ไฟฟ้าและไอที', 'laptop', 4, 'เครื่องใช้ไฟฟ้า คอมพิวเตอร์ โน้ตบุ๊ก หูฟัง ทีวี ตู้เย็น พัดลม', 'shopping'],
  ['doctor', 'หมอและโรงพยาบาล', 'stethoscope', 7, 'หมอ หาหมอ โรงพยาบาล คลินิก ตรวจสุขภาพ', 'health'],
  ['medicine', 'ยา', 'pill', 7, 'ค่ายา ซื้อยา ร้านยา', 'health'],
  ['dental', 'ทำฟัน', 't-dental', 7, 'หมอฟัน จัดฟัน ขูดหินปูน อุดฟัน ถอนฟัน', 'health'],
  ['fitness', 'ฟิตเนสและกีฬา', 'dumbbell', 7, 'ฟิตเนส ยิม โยคะ กีฬา', 'health'],
  ['subscr', 'สมาชิกรายเดือน', 'calendar-sync', 2, 'netflix youtube spotify สมาชิก', 'fun'],
  ['show', 'หนังและคอนเสิร์ต', 'ticket', 2, 'หนัง ดูหนัง ตั๋วหนัง คอนเสิร์ต', 'fun'],
  ['hobby', 'งานอดิเรก', 'puzzle', 2, 'บอร์ดเกม โมเดล ฟิกเกอร์ วาดรูป กีตาร์', 'fun'],
  ['game', 'เกม', 'gamepad-2', 2, 'เติมเกม', 'fun'],
  ['parents', 'ให้พ่อแม่', 'hand-coins', 5, 'ให้แม่ ให้พ่อ', 'family'],
  ['school', 'ค่าเทอมลูก', 't-school-bell', 5, 'ค่าขนมลูก ค่าเรียนลูก', 'family'],
  ['kids', 'ของใช้เด็ก', 't-baby-bottle', 5, 'นมผง ผ้าอ้อม ของเล่นเด็ก', 'family'],
  ['ticket', 'ตั๋วเดินทาง', 'tickets-plane', 0, 'ตั๋วเครื่องบิน', 'travel'],
  ['stay', 'ที่พัก', 'hotel', 0, 'โรงแรม รีสอร์ท โฮมสเตย์', 'travel'],
  ['activity', 'กิจกรรมและทัวร์', 'map', 0, 'ทัวร์ สวนสนุก ค่าเข้าชม', 'travel'],
  ['merit', 'ทำบุญ', 'temple-thai', 7, 'บริจาค วัด ใส่บาตร สังฆทาน', 'gift'],
  ['envelope', 'ซองงาน', 'mail-open', 7, 'งานแต่ง งานบวช งานศพ ใส่ซอง', 'gift'],
  ['present', 'ของขวัญ', 'gift', 7, 'ของฝาก', 'gift'],
];
const INC = [
  ['salary', 'เงินเดือน', 'briefcase-business', 0, 'เงินเดือน salary'],
  ['bonus', 'โบนัสและคอมมิชชัน', 'trophy', 3, 'โบนัส คอมมิชชัน ค่าคอม ทิป โอที'],
  ['side', 'งานเสริมและค้าขาย', 'store', 1, 'ฟรีแลนซ์ ขายของ ค่าจ้าง รับงาน ลูกค้า ขาย'],
  ['invest', 'ดอกเบี้ยและปันผล', 'trending-up', 2, 'ปันผล ดอกเบี้ยรับ กองทุน หุ้น'],
  ['refund', 'คืนเงินและแคชแบ็ก', 'rotate-ccw', 6, 'คืนเงิน cashback เงินคืน แคชแบ็ก'],
  ['giftin', 'ได้รับเป็นของขวัญ', 'gift', 4, 'อั่งเปา แม่ให้ พ่อให้'],
  ['otherin', 'รายรับอื่นๆ', 'circle-ellipsis', 5, 'รายรับ ได้เงิน'],
  // เพิ่มในรุ่น 2.14.0
  ['rentin', 'ค่าเช่าที่ได้รับ', 'house-baht', 2, 'รับค่าเช่า เก็บค่าเช่า ได้ค่าเช่า', 'invest'],
  ['welfare', 'บำนาญและสวัสดิการ', 't-old', 9, 'บำนาญ บำเหน็จ เบี้ยยังชีพ เงินชดเชย'],
];
// หมวดที่เพิ่มหลังรุ่น 2.13.0 ใช้แนะนำผู้ใช้เดิม (js/newcat.js) หมวดชุดแรกที่ผู้ใช้ไม่มี คือลบไปเอง จึงไม่แนะนำ
const NEWCATS = new Set([...EXP.slice(19), ...INC.slice(7)].map(c => c[0]));
// คำอธิบายเริ่มต้นของหมวดหลัก ไม่เกิน DESCMAX ตัวอักษร
const DESCMAX = 80;
const CAT_DESC = {
  food: 'เช่น มื้ออาหาร กาแฟ ขนม เดลิเวอรี ของกินเข้าบ้าน',
  home: 'เช่น ค่าเช่า ผ่อนบ้าน ค่าส่วนกลาง ซ่อมแซมบ้าน',
  bills: 'เช่น ค่าไฟ ค่าน้ำ อินเทอร์เน็ต ค่ามือถือ',
  transport: 'เช่น รถเมล์ รถไฟฟ้า แท็กซี่ น้ำมัน ทางด่วน ผ่อนรถ',
  shopping: 'เช่น เสื้อผ้า รองเท้า เครื่องใช้ไฟฟ้า ของออนไลน์',
  health: 'เช่น หาหมอ โรงพยาบาล ยา ทำฟัน ฟิตเนส',
  beauty: 'เช่น ตัดผม ทำเล็บ เครื่องสำอาง สกินแคร์ สปา',
  fun: 'เช่น สมาชิกรายเดือน หนัง คอนเสิร์ต งานอดิเรก เกม',
  family: 'เช่น ให้พ่อแม่ ค่าเทอมลูก ของใช้เด็ก',
  edu: 'เช่น คอร์สเรียน หนังสือ ค่าเรียนพิเศษ',
  travel: 'เช่น ตั๋วเครื่องบิน ที่พัก ทัวร์ กิจกรรม',
  pet: 'เช่น อาหารสัตว์ ทรายแมว หาหมอสัตว์',
  gift: 'เช่น ทำบุญ ใส่ซองงาน ของขวัญ บริจาค',
  insure: 'เช่น เบี้ยประกัน ภาษี พ.ร.บ. ต่อทะเบียนรถ',
  fee: 'เช่น ค่าโอน ดอกเบี้ยบัตร ค่าปรับ ค่าธรรมเนียม',
  other: 'รายจ่ายที่ไม่เข้าหมวดไหน',
  salary: 'เช่น เงินเดือน โอที ค่าตำแหน่ง',
  bonus: 'เช่น โบนัส คอมมิชชัน ทิปที่ได้รับ',
  side: 'เช่น ฟรีแลนซ์ ขายของออนไลน์ ขายของมือสอง',
  invest: 'เช่น ดอกเบี้ยเงินฝาก ปันผล ค่าเช่าที่ได้รับ',
  refund: 'เช่น คืนเงิน แคชแบ็ก เคลมประกัน คืนภาษี',
  giftin: 'เช่น อั่งเปา ของขวัญ เงินจากครอบครัว',
  welfare: 'เช่น บำนาญ เบี้ยยังชีพ เงินชดเชย ประกันสังคม',
  otherin: 'รายรับที่ไม่เข้าหมวดไหน',
};
// ลำดับการแสดงตามตาราง ยกเว้น otherin อยู่ท้ายสุดเสมอ
const defaultCats = () => [[EXP, 'expense'], [[...INC.filter(c => c[0] !== 'otherin'), ...INC.filter(c => c[0] === 'otherin')], 'income']]
  .flatMap(([l, type]) => l.map((c, order) => ({ id: c[0], name: c[1], icon: c[2], color: c[3], kw: c[4], parent: c[5] || null, type, order, ...(CAT_DESC[c[0]] ? { desc: CAT_DESC[c[0]] } : {}) })));
const defaultWallets = () => [
  { id: 'w-cash', name: 'เงินสด', kind: 'cash', icon: 'banknote', color: 5, init: 0, inTotal: true, order: 0 },
  { id: 'w-bank', name: 'บัญชีธนาคาร', kind: 'bank', icon: 'landmark', color: 0, init: 0, inTotal: true, order: 1 },
];

// ---------- ค้นหาเร็วด้วย id ----------
const IDX = {};
const reindex = () => { for (const s of STORES) if (Array.isArray(S[s])) IDX[s] = new Map(S[s].map(x => [x.id, x])); memo.clear(); };
const get = (s, id) => IDX[s]?.get(id);
const memo = new Map();
const cached = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
const NOCAT = { id: '', name: 'ไม่ระบุหมวด', icon: 'circle-ellipsis', color: 0 };
const DEBTCAT = { id: '', name: 'หนี้และให้ยืม', icon: 'handshake', color: 6 };
const TRCAT = { id: '', name: 'โอนระหว่างกระเป๋า', icon: 'arrow-left-right', color: 0 };
const NOWAL = { id: '', name: 'ไม่ทราบกระเป๋า', icon: 'wallet', color: 0, kind: 'cash', init: 0 };
const catOf = t => t.type === 'transfer' ? TRCAT : t.debtId ? DEBTCAT : get('cats', t.cid) || NOCAT;
const walOf = id => get('wallets', id) || NOWAL;
const rootCat = c => (c.parent && get('cats', c.parent)) || c;
// หมวดที่ต้องมีไว้รองรับรายการที่ไม่มีหมวด ลบหรือเก็บเข้ากรุไม่ได้
const KEEPCAT = new Set(['other', 'otherin']);
// อยู่ในกรุ: เก็บเอง หรือหมวดหลักถูกเก็บ (js/archive.js)
const offCat = c => !!c && !KEEPCAT.has(c.id) && !!(c.off || (c.parent && get('cats', c.parent)?.off));
const catsBy = type => S.cats.filter(c => c.type === type && !offCat(c)).sort((a, b) => a.order - b.order);
// หมวดใหม่ต่อท้ายหมวดชนิดเดียวกันเสมอ
const STEP = 1000, nextOrder = type => Math.max(-STEP, ...S.cats.filter(c => c.type === type).map(c => +c.order || 0)) + STEP;
// เรียงแบบหมวดแม่ตามด้วยหมวดย่อย
const catTree = type => { const a = catsBy(type); return a.filter(c => !c.parent || !a.some(p => p.id === c.parent)).flatMap(c => [c, ...a.filter(x => x.parent === c.id)]); };
const wallets = (withOff = false) => S.wallets.filter(w => withOff || !w.off).sort((a, b) => a.order - b.order);

// ---------- การเปลี่ยนข้อมูล: ทุกอย่างผ่าน commit() จึงเลิกทำได้เสมอ ----------
const bus = 'BroadcastChannel' in self ? new BroadcastChannel(APP.id) : null;
let undoOps = null;
// ป้ายการลบ: 'store|id' -> เวลาที่ลบ เก็บใน store meta ใช้ตอนรวมข้อมูลสองเครื่อง ของที่ลบแล้วจะได้ไม่กลับมา
const DEL = new Map();
// ใส่เวลาแก้ให้ทุกระเบียน ถ้านาฬิกาเครื่องช้ากว่าอีกเครื่อง การแก้หลังได้เห็นของใหม่ก็ยังชนะ  o.mt = กำหนดเอง (งานที่แอพทำอัตโนมัติ)
const stampOps = ops => { const now = Date.now(); return ops.map(o => { if (o.s === 'meta') return o; const old = get(o.s, o.id)?.mt || 0, d = DEL.get(o.s + '|' + o.id) || 0; return o.v ? { ...o, v: { ...o.v, mt: o.mt ?? Math.max(now, old + 1, d + 1) } } : { ...o, t: Math.max(now, old + 1) }; }); };
const tombs = ops => ops.filter(o => o.s !== 'meta').flatMap(o => { const k = o.s + '|' + o.id, id = 'del|' + k; return !o.v ? [{ s: 'meta', id, k, v: { id, t: o.t } }] : DEL.has(k) ? [{ s: 'meta', id, k, v: null }] : []; });
function apply(ops) {
  const inv = [];
  for (const o of ops) {
    if (o.s === 'meta') { inv.push({ s: 'meta', id: 'app', v: { ...S.meta } }); S.meta = { ...DEF_META, ...o.v }; continue; }
    const m = IDX[o.s], old = m.get(o.id);
    inv.push({ s: o.s, id: o.id, v: old || null });
    o.v ? m.set(o.id, o.v) : m.delete(o.id);
  }
  for (const s of new Set(ops.map(o => o.s))) if (s !== 'meta') S[s] = [...IDX[s].values()];
  memo.clear();
  return inv.reverse();
}
const up = (s, v) => ({ s, id: v.id, v });
const rm = (s, id) => ({ s, id, v: null });
async function commit(ops, msg, { undo = true, merge = false } = {}) {
  if (!ops.length) return true;
  if (!merge) ops = stampOps(ops); const del = tombs(ops), inv = apply(ops);
  try { await DB.write([...ops, ...del]); } catch (e) {
    apply(inv); render();
    const full = e?.name === 'QuotaExceededError'; toast(full ? 'พื้นที่ในเครื่องเต็ม จึงยังไม่ได้บันทึก ลองลบรูปใบเสร็จเก่าหรือเพิ่มพื้นที่ว่าง' : 'บันทึกไม่สำเร็จ ข้อมูลเดิมยังอยู่ครบ ลองอีกครั้ง', { bad: true, ...(full && S.files.length && !atLock() ? { act: 'photos', label: 'จัดการรูป' } : {}) });
    return false;
  }
  for (const o of del) o.v ? DEL.set(o.k, o.v.t) : DEL.delete(o.k);
  bus?.postMessage('changed');
  if (undo) undoOps = inv;
  render(); if (!merge) SY.touch();
  if (msg) toast(msg, undo ? { act: 'undo', label: 'เลิกทำ' } : {});
  if (S.meta.sample && undo && ops.some(o => o.s === 'txns' && o.v)) setTimeout(sampleNudge, 400);
  return true;
}
const setMeta = (o, msg) => commit([{ s: 'meta', id: 'app', v: { ...S.meta, ...o, ...(SHARED.some(k => k in o) ? { mt: Math.max(Date.now(), (S.meta.mt || 0) + 1) } : {}) } }], msg, { undo: false });
async function undo() {
  if (!undoOps) return;
  const o = SY.on() ? picBack(undoOps) : undoOps; undoOps = null; // รูปที่กลับมาใช้ id ใหม่ (js/photos.js)
  await commit(o, 'เลิกทำแล้ว', { undo: false });
}
async function loadAll() {
  const r = await Promise.all(STORES.map(s => DB.all(s)));
  STORES.forEach((s, i) => { if (s === 'meta') S.meta = { ...DEF_META, ...(r[i].find(x => x.id === 'app') || {}) }; else S[s] = r[i]; });
  DEL.clear(); const m = r[STORES.indexOf('meta')]; for (const x of m) if (x.id.startsWith('del|')) DEL.set(x.id.slice(4), x.t); SY.rec = m.find(x => x.id === 'sync') || null;
  reindex(); SY.paint();
}
// เปิดและอ่านข้อมูลตอนเริ่มแอพ ถ้าไม่ได้ให้รอครึ่งวินาทีแล้วลองอีกครั้งเดียว คืน false เมื่อยังอ่านไม่ได้ (ห้ามถือว่าไม่มีข้อมูล)
async function openData(wait = 500) {
  for (let i = 0; i < 2; i++) {
    if (i) { DB.db?.close(); DB.db = null; await new Promise(r => setTimeout(r, wait)); }
    if (await DB.open()) try { await loadAll(); return true; } catch { /* ลองใหม่ */ }
  }
  DB.bad = true; return false;
}
// เริ่มโหมดชั่วคราวหลังผู้ใช้เลือกเอง: ข้อมูลอยู่ในหน่วยความจำเท่านั้น ของเดิมในเครื่องไม่ถูกอ่านหรือเขียนทับ
function startMemory() {
  DB.memory = true; for (const s of STORES) if (s !== 'meta') S[s] = [];
  S.wallets = defaultWallets(); S.cats = defaultCats(); S.meta = { ...DEF_META, started: today(), demo: false };
  DEL.clear(); SY.rec = null; undoOps = null; reindex(); SY.paint();
}

// ---------- ยอดเงิน ----------
const byNew = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.created || 0) - (a.created || 0) || (a.id < b.id ? 1 : -1);
const sorted = () => cached('sorted', () => [...S.txns].sort(byNew));
// ผลของรายการต่อกระเป๋าหนึ่งใบ
const effect = (t, wid) => t.type === 'transfer' ? (t.wid2 === wid ? t.amt : 0) - (t.wid === wid ? t.amt : 0) : t.wid === wid ? (t.type === 'income' ? t.amt : -t.amt) : 0;
const balances = (at = today()) => cached('bal' + at, () => {
  const b = new Map(S.wallets.map(w => [w.id, w.init || 0]));
  const add = (id, v) => { if (b.has(id)) b.set(id, b.get(id) + v); };
  for (const t of S.txns) {
    if (t.date > at) continue;
    if (t.type === 'transfer') { add(t.wid, -t.amt); add(t.wid2, t.amt); } else add(t.wid, t.type === 'income' ? t.amt : -t.amt);
  }
  return b;
});
const netWorth = (at, wid = 'all') => { const b = balances(at); return wid !== 'all' ? b.get(wid) || 0 : sum(S.wallets.filter(w => w.inTotal), w => b.get(w.id)); };
// รายการที่นับในรายงาน: ไม่รวมโอน หนี้ และรายการที่ผู้ใช้กันออก
const counted = t => t.type !== 'transfer' && !t.noReport;
const txIn = (p, wid = 'all') => cached(`in${p.from}${p.to}${wid}`, () => sorted().filter(t => inP(p, t.date) && counted(t) && (wid === 'all' || t.wid === wid)));
const totals = list => { let inc = 0, exp = 0; for (const t of list) t.type === 'income' ? inc += t.amt : exp += t.amt; return { inc, exp, net: inc - exp }; };
const byCat = (list, type, parentId = null) => {
  const m = new Map();
  for (const t of list) if (t.type === type) {
    const c = catOf(t), r = rootCat(c); if (parentId && r.id !== parentId) continue;
    const k = parentId ? c : r; const e = m.get(k.id) || { c: k, v: 0, n: 0 }; e.v += t.amt; e.n++; m.set(k.id, e);
  }
  return [...m.values()].sort((a, b) => b.v - a.v);
};

// ---------- สุขภาพการเงิน ----------
// หมวดที่นับเป็นผ่อนหนี้ (หมวดย่อยนับตามหมวดหลัก) ผู้ใช้เลือกเองได้ จำแยกแต่ละเครื่อง ไม่ซิงก์  ค่าเริ่มต้นนับหมวดในกรุด้วย เพราะรายการเก่ายังอยู่
const loanCats = () => { const own = store.get('loanCats'); return Array.isArray(own) ? own.filter(i => get('cats', i)) : S.cats.filter(c => c.type === 'expense' && (c.id === 'carloan' || c.name.includes('ผ่อน'))).map(c => c.id); };
// ทุกกระเป๋า  save = เงินที่เหลือ  loan = ยอดผ่อนหนี้  rate, dsr = สัดส่วนต่อรายรับ (ไม่มีรายรับ = null)
// จ่ายบิลบัตรเป็นการโอน จึงไม่นับในยอดผ่อน เพราะของที่รูดนับเป็นรายจ่ายไปแล้ว
function health(p) {
  const list = txIn(p), { inc, net } = totals(list), ids = new Set(loanCats());
  const byLoanCat = sum(list.filter(t => t.type === 'expense' && !t.debtId && (ids.has(t.cid) || ids.has(catOf(t).parent))), t => t.amt);
  const repaid = sum(S.txns.filter(t => t.type === 'expense' && t.debtId && inP(p, t.date) && get('debts', t.debtId)?.dir === 'borrow'), t => t.amt); // หนี้ตั้ง noReport ไว้ จึงไม่อยู่ใน txIn
  const loan = byLoanCat + repaid; return { inc, save: net, rate: inc ? net / inc : null, loan, dsr: inc ? loan / inc : null };
}

// ---------- สรุปต้นเดือน ----------
// สรุปรอบเดือนที่แล้ว ทุกกระเป๋า นับรายการชุดเดียวกับหน้ารายงาน  null = รอบที่แล้วไม่มีรายการ
// diff = เหลือเก็บต่างจากรอบก่อนหน้านั้นเท่าไร (null = รอบนั้นไม่มีรายการ)  up = หมวดหลักที่จ่ายเพิ่มขึ้นมากที่สุด { c, v } หรือ null
function monthRecap() {
  const p = period('month', -1), q = period('month', -2), list = txIn(p), old = txIn(q); if (!list.length) return null;
  const { inc, save, rate } = health(p), was = old.length ? totals(old).net : null, had = new Map(byCat(old, 'expense').map(x => [x.c.id, x.v]));
  const up = was == null ? null : byCat(list, 'expense').map(x => ({ c: x.c, v: x.v - (had.get(x.c.id) || 0) })).reduce((a, x) => x.v > (a?.v || 0) ? x : a, null);
  return { p, inc, exp: totals(list).exp, save, rate, was, diff: was == null ? null : save - was, up };
}

// ---------- เตือนเมื่อไม่ได้จด ----------
// รายการที่ผู้ใช้จดเอง ไม่ใช่รายการประจำ นำเข้า หรือตัวอย่าง  รายการที่จดเองแล้วเลือก “ทำซ้ำอัตโนมัติ” มี recurId ด้วย แต่ id ไม่ขึ้นต้นด้วย r- (ดู recTx) จึงยังนับ
const byHand = t => !t.impId && !(S.meta.sample && !isMine(t.id)) && (!t.recurId || (!t.id.startsWith('r-') && !!get('recurs', t.recurId)?.auto));
// วันล่าสุดที่จดเอง ดูจากเวลาที่จด ไม่ใช่วันที่ของรายการ เพราะอาจจดย้อนหลัง  null = ยังไม่เคยจดเอง
const lastEntry = () => cached('lastEntry', () => S.txns.filter(byHand).reduce((a, t) => { const d = t.created ? iso(new Date(t.created)) : t.date; return !a || d > a ? d : a; }, null));
// วันล่าสุดที่จดหรือกด “ไม่ได้ใช้เงิน” ในเครื่องนี้
const lastCheck = () => { const a = lastEntry(), b = store.get('noSpend'); return a && isISO(b) && b > a ? b : a; };
const gapDays = () => { const d = lastCheck(); return d && Math.max(0, diffDays(d, today())); };
// วันที่ขาดไป ไม่รวมวันนี้ เก่าไปใหม่ ถ้าเกิน max วันเอาวันล่าสุด
const gapList = (max = 7) => { const n = Math.min(max, (gapDays() || 0) - 1); return Array.from({ length: Math.max(0, n) }, (_, i) => addDays(today(), i - n)); };

// ---------- ค่าเฉลี่ยย้อนหลัง ----------
// n เดือนเต็มก่อนรอบ off (ไม่รวมรอบนั้นเองเพราะอาจยังไม่จบ) ข้ามเดือนก่อนเริ่มจดและเดือนแรกที่จดไม่เต็ม
function avgBack(n, wid = 'all', off = 0) {
  if (!n) return null;
  return cached(`avg${n}|${wid}|${off}`, () => {
    let first = null; for (const t of S.txns) if (counted(t) && (wid === 'all' || t.wid === wid) && (!first || t.date < first)) first = t.date;
    const ms = []; if (first) for (let i = 1; i <= n; i++) { const z = period('month', off - i); if (z.from < addDays(first, -6)) break; ms.push(z); }
    if (!ms.length) return { m: 0 };
    const ls = ms.map(z => txIn(z, wid)), ts = ls.map(totals), av = k => Math.round(sum(ts, t => t[k]) / ms.length), days = sum(ms, z => diffDays(z.from, z.to) + 1);
    // รายจ่ายสะสมเฉลี่ย ณ วันที่ i ของรอบ เดือนที่สั้นกว่าใช้ยอดสิ้นเดือนต่อไป
    const cum = Array(31).fill(0); ls.forEach((l, k) => { for (const t of l) if (t.type === 'expense') for (let i = diffDays(ms[k].from, t.date); i < 31; i++) cum[i] += t.amt; });
    return { m: ms.length, inc: av('inc'), exp: av('exp'), day: Math.round(sum(ts, t => t.exp) / days), cum: cum.map(v => Math.round(v / ms.length)) };
  });
}

// ---------- งบประมาณ ----------
function budgetInfo(b, ref = today()) {
  const p = period(b.kind, 0, ref), prev = period(b.kind, -1, ref);
  const hit = t => t.type === 'expense' && (!b.cids.length || b.cids.includes(t.cid) || b.cids.includes(catOf(t).parent));
  const spentIn = q => sum(txIn(q).filter(hit), t => t.amt);
  const spent = spentIn(p);
  // ยกยอดเฉพาะเมื่องบนี้มีอยู่แล้วตั้งแต่รอบก่อน
  const carry = b.roll && b.created && b.created <= prev.to ? Math.max(0, b.amt - spentIn(prev)) : 0;
  const limit = b.amt + carry, days = diffDays(p.from, p.to) + 1, gone = clamp(diffDays(p.from, ref) + 1, 1, days), left = days - gone + 1;
  const spentToday = sum(txIn({ from: ref, to: ref }).filter(hit), t => t.amt);
  // รายการก้อนใหญ่ (ตั้งแต่ 10% ของงบ เช่น ค่าเช่า) นับครั้งเดียว ไม่คูณตามจำนวนวัน
  const fixed = sum(txIn(p).filter(t => hit(t) && t.amt >= limit * .1), t => t.amt), proj = Math.round(fixed + (spent - fixed) / gone * days);
  const pct = limit ? spent / limit : 0;
  // เตือนล่วงหน้าเมื่อผ่านช่วงแรกไปแล้วเท่านั้น เพราะวันแรกๆ ค่าคาดการณ์แกว่งมาก
  const state = spent > limit ? 'over' : pct >= .9 || (gone / days >= .25 && proj > limit * 1.05) ? 'warn' : 'ok';
  return { p, spent, carry, limit, left, gone, days, proj, pct, state, daily: Math.max(0, Math.floor((limit - spent + spentToday) / left)), remain: limit - spent, hit };
}
const budgetName = b => b.name || (b.cids.length ? b.cids.map(i => get('cats', i)?.name).filter(Boolean).join(', ') || 'หมวดที่ลบแล้ว' : 'รายจ่ายทั้งหมด');

// ---------- เป้าหมายออม / หนี้ ----------
const goalSaved = g => sum(g.log || [], x => x.amt);
const goalInfo = g => {
  const saved = goalSaved(g), left = Math.max(0, g.target - saved), done = saved >= g.target;
  let per = 0; if (g.due && !done) { const d = diffDays(today(), g.due); per = d > 0 ? Math.ceil(left / Math.max(1, Math.ceil(d / 30.44)) / 100) * 100 : left; }
  return { saved, left, done, per, pct: g.target ? clamp(saved / g.target, 0, 1) : 0 };
};
const debtTx = id => sorted().filter(t => t.debtId === id);
const debtInfo = d => {
  let total = 0, paid = 0; const out = d.dir === 'lend' ? 'expense' : 'income';
  for (const t of debtTx(d.id)) t.type === out ? total += t.amt : paid += t.amt;
  return { total, paid, left: Math.max(0, total - paid), done: total > 0 && paid >= total };
};

// ---------- รายการประจำ ----------
const FREQ = { day: 'วัน', week: 'สัปดาห์', month: 'เดือน', year: 'ปี' };
// ครั้งที่ n นับจากวันเริ่มเสมอ วันที่ 31 จึงไม่เลื่อนไปเรื่อยๆ
const occ = (r, n) => r.freq === 'day' ? addDays(r.start, n * r.every) : r.freq === 'week' ? addDays(r.start, 7 * n * r.every) : addMonths(r.start, n * r.every * (r.freq === 'year' ? 12 : 1));
const nextOf = r => { const d = occ(r, r.n || 0); return r.off || (r.end && d > r.end) ? null : d; };
const recTx = (r, d) => ({ id: `r-${r.id}-${d}`, type: r.type, amt: r.amt, date: d, wid: r.wid, wid2: r.wid2 || null, cid: r.cid || null, note: r.note || '', fx: r.fx || null, recurId: r.id, created: Date.now(), updated: Date.now() });
async function runRecurs() {
  const ops = []; let made = 0;
  for (const r0 of S.recurs) {
    if (!r0.auto) continue;
    const r = { ...r0 }; let d, guard = 0;
    while ((d = nextOf(r)) && d <= today() && guard++ < 1500) { const t = recTx(r, d); if (!get('txns', t.id) && !DEL.has('txns|' + t.id)) { ops.push({ ...up('txns', t), mt: 1 }); made++; } r.n = (r.n || 0) + 1; }
    if (r.n !== r0.n) ops.push({ ...up('recurs', r), mt: (r0.mt || 0) + 1 });
  }
  if (ops.length) await commit(ops, made ? `ลงรายการประจำให้แล้ว ${made} รายการ` : '');
}
const dueList = (days = 14) => S.recurs.map(r => ({ r, d: nextOf(r) })).filter(x => x.d && x.d <= addDays(today(), days)).sort((a, b) => a.d < b.d ? -1 : 1);

// ---------- เงินล่วงหน้า ----------
// กระเป๋าที่ใช้คาดการณ์: เงินที่หยิบใช้ได้จริง ไม่รวมบัตรเครดิต กระเป๋าในกรุ และกระเป๋าที่ไม่นับในเงินทั้งหมด
const spendWallets = () => S.wallets.filter(w => w.inTotal && !w.off && w.kind !== 'credit');
// ใช้จ่ายทั่วไปเฉลี่ยต่อวัน (ปัดเป็นบาทเต็ม) จากเดือนเต็มชุดเดียวกับ avgBack(3) ไม่รวมรายการประจำและหนี้ เพราะคาดการณ์แยกไว้แล้ว  0 = ข้อมูลยังไม่ครบเดือน
const dailySpend = () => {
  const ms = Array.from({ length: avgBack(3).m }, (_, i) => period('month', -1 - i)); if (!ms.length) return 0;
  return 100 * Math.round(sum(ms, z => sum(txIn(z), t => t.type === 'expense' && !t.recurId && !t.debtId ? t.amt : 0)) / sum(ms, z => diffDays(z.from, z.to) + 1) / 100);
};
// ยอดคาดการณ์สิ้นวันตั้งแต่พรุ่งนี้ไปอีก days วัน อ่านข้อมูลอย่างเดียว
// items: { k: recur|card|debt|tx, id, name, type, amt, v = ผลต่อยอด, bal = ยอดหลังรายการ, tag, n = จำนวนครั้งที่ค้าง, on = วันกำหนดเดิม, plan = ส่วนของบิลที่มาจากรายการล่วงหน้าบนบัตร }
// late = หนี้ที่ถึงหรือเลยกำหนดแล้ว ไม่นับในยอด  spend = ใช้จ่ายทั่วไปที่หักต่อวัน
function forecast(days = 30, { daily = true } = {}) {
  const T = today(), D1 = addDays(T, 1), end = addDays(T, days), own = new Set(spendWallets().map(w => w.id)), at = new Map(), bal0 = balances(T), put = (d, x) => at.has(d) ? at.get(d).push(x) : at.set(d, [x]);
  const eff = t => sum([t.wid, ...(t.type === 'transfer' ? [t.wid2] : [])].filter(w => own.has(w)), w => effect(t, w));
  const flow = (t, x) => { const v = eff(t), out = t.type !== 'transfer' && !own.has(t.wid); return { type: t.type, amt: t.amt, wid: t.wid, wid2: t.wid2 || null, cid: t.cid || null, name: t.note || '', v, tag: out ? walOf(t.wid).kind === 'credit' ? 'บนบัตร' : 'ไม่นับรวม' : '', ...x }; };
  const soon = S.txns.filter(t => t.date > T && t.date <= end); // จดวันที่ล่วงหน้าไว้แล้ว
  const onCard = [], swipe = (t, d, n = 1) => { if (walOf(t.wid).kind === 'credit') onCard.push([t.wid, d, -effect(t, t.wid) * n]); }; // รายการล่วงหน้าบนบัตร [บัตร, วันที่, ยอดที่เพิ่มในบิล] เงินคืนเข้าบัตรเป็นลบ
  for (const t of soon) { put(t.date, flow(t, { k: 'tx', id: t.id })); swipe(t, t.date); }
  const toCard = []; // การโอนเข้าบัตรจากรายการประจำ [บัตร, วันกำหนด]
  for (const r of S.recurs) {
    if (r.off) continue; let miss = 0, first = null;
    for (let n = r.n || 0, g = 0; g < 9999; n++, g++) {
      const d = occ(r, n), id = `txns|r-${r.id}-${d}`; if (d > end || (r.end && d > r.end)) break;
      if (r.auto && (d <= T || get('txns', id.slice(5)) || DEL.has(id))) continue; // ลงรายการไปแล้ว หรือผู้ใช้ลบครั้งนั้นเอง (เหมือน runRecurs)
      if (r.type === 'transfer') toCard.push([r.wid2, d]);
      if (d <= T) { miss++; first ||= d; } else { put(d, flow(r, { k: 'recur', id: r.id })); swipe(r, d); }
    }
    if (miss) { const x = flow(r, { k: 'recur', id: r.id, n: miss, on: first }); put(D1, { ...x, amt: x.amt * miss, v: x.v * miss, tag: x.tag ? 'ค้าง · ' + x.tag : 'ค้าง' }); swipe(r, D1, miss); }
  }
  for (const w of cards()) {
    const c = cardCycle(w); if (!c) continue;
    const bill = (amt, d, tag, plan = 0) => { if (amt > 0 && d <= end) put(d <= T ? D1 : d, { k: 'card', id: w.id, name: `จ่ายบิล ${w.name}`, type: 'transfer', amt, v: -amt, tag, on: d, plan: clamp(plan, 0, amt) }); };
    // โอนเข้าบัตรที่จดล่วงหน้าไว้แล้ว ตัดยอดบิลที่ครบกำหนดก่อน เหลือแล้วจึงตัดบิลถัดไป
    const paid = d => sum(soon, t => t.type === 'transfer' && t.wid2 === w.id && t.date <= d ? t.amt : 0); let used = Math.min(c.left, paid(c.due));
    const auto = (a, b) => toCard.some(([id, d]) => id === w.id && d > a && d <= b); // มีรายการประจำจ่ายบิลรอบนั้นอยู่แล้ว ครั้งที่ค้างนับเป็นการจ่ายพรุ่งนี้
    if (!auto('', c.due > T ? c.due : T)) bill(c.left - used, c.due, c.due < T ? 'เลยกำหนด' : c.due === T ? 'ครบกำหนดวันนี้' : '');
    // บิลรอบถัดๆ ไปจนครบกำหนดเกินช่วง = ยอดที่ยังไม่ตัด + รายการล่วงหน้าบนบัตรจนถึงวันตัดรอบ  ยอดติดลบ (เงินคืนหรือจ่ายเกิน) ยกไปลดบิลถัดไป
    let more = -(bal0.get(w.id) || 0) - c.left;
    for (let i = 1, from = T; ; i++) {
      const cut = domIn(addMonths(c.lastCut.slice(0, 8) + '01', i), w.cut), due = cardCycle(w, cut).due; if (due > end) break;
      const plan = sum(onCard, ([id, d, v]) => id === w.id && d > from && d <= cut ? v : 0), amt = more + plan, cover = clamp(paid(due) - used, 0, Math.max(0, amt));
      if (!auto(cut, due)) bill(amt - cover, due, 'ประมาณ', plan); used += cover; more = Math.min(0, amt); from = cut;
    }
  }
  const owe = S.debts.filter(d => d.due && d.due <= end).map(d => ({ d, i: debtInfo(d) })).filter(x => !x.i.done && x.i.left > 0);
  for (const { d, i } of owe) if (d.due > T) { const lend = d.dir === 'lend'; put(d.due, { k: 'debt', id: d.id, name: lend ? `${d.person} คืนเงิน` : `คืนเงิน ${d.person}`, type: lend ? 'income' : 'expense', amt: i.left, v: lend ? i.left : -i.left, tag: lend ? 'ถ้าได้คืนตามกำหนด' : '' }); }
  const start = sum([...own], id => bal0.get(id) || 0), spend = daily ? dailySpend() : 0, out = []; let bal = start, low = Infinity, lowDate = null;
  for (let d = D1; d <= end; d = addDays(d, 1)) {
    bal -= spend; const items = (at.get(d) || []).sort((a, b) => (b.v > 0) - (a.v > 0)); // เงินเข้าก่อน ยอดระหว่างวันจึงไม่ติดลบหลอก
    for (const x of items) x.bal = bal += x.v;
    if (bal < low) { low = bal; lowDate = d; } out.push({ d, items, bal });
  }
  return { start, end: bal, low, lowDate, days: out, spend, late: owe.filter(x => x.d.due <= T).map(({ d, i }) => ({ id: d.id, person: d.person, dir: d.dir, due: d.due, left: i.left })) };
}

// ---------- สรุปทั้งปี ----------
// ปีปฏิทิน ทุกกระเป๋า นับรายการชุดเดียวกับหน้ารายงาน  ปีที่ยังไม่จบเทียบกับช่วงเดียวกันของปีก่อน (samePart)
const thisYear = () => +today().slice(0, 4);
function yearSummary(y) {
  const T = today(), p = period('year', y - thisYear()), list = txIn(p), sums = l => { const t = totals(l); return { ...t, rate: t.inc ? t.net / t.inc : null }; }, t = sums(list), old = txIn(samePart(p, prevPeriod(p)));
  const months = Array.from({ length: 12 }, (_, i) => { const l = list.filter(x => +x.date.slice(5, 7) === i + 1); return { m: i, n: l.length, ...totals(l) }; });
  // เดือนที่ไม่มีรายการเลย (ยังไม่เริ่มจดหรือไม่ได้จด) และเดือนที่ยังไม่ถึง ไม่นับว่าใช้น้อย
  const ok = months.filter(x => x.n && `${y}-${p2(x.m + 1)}-01` <= T).sort((a, b) => b.exp - a.exp || a.m - b.m), days = [...new Set(list.map(x => x.date))].sort();
  let run = 0, streak = 0; days.forEach((d, i) => { run = i && addDays(days[i - 1], 1) === d ? run + 1 : 1; streak = Math.max(streak, run); });
  const top = list.reduce((a, x) => x.type === 'expense' && (!a || x.amt > a.amt) ? x : a, null);
  return { y, ...t, partial: y === thisYear(), prev: old.length ? sums(old) : null, cats: byCat(list, 'expense').slice(0, 5).map(x => ({ ...x, share: x.v / t.exp })), months, most: ok[0]?.exp ? ok[0] : null, least: ok.length > 1 ? ok.at(-1) : null, top: top && { id: top.id, note: top.note || '', cat: catOf(top).name, date: top.date, amt: top.amt }, n: list.length, days: days.length, streak };
}
const recYears = () => [...new Set(S.txns.filter(counted).map(t => +t.date.slice(0, 4)))].filter(y => y <= thisYear()).sort((a, b) => b - a);
// ปีที่หน้าสรุปเปิดให้ก่อน: เดือนมกราคมเป็นปีที่เพิ่งจบ ถ้าปีนั้นมีรายการ
const firstYear = () => { const y = thisYear(); return today().slice(5, 7) === '01' && recYears().includes(y - 1) ? y - 1 : y; };
// ปีที่ชวนดูสรุปในหน้าภาพรวม (15 ธ.ค. ถึง 31 ม.ค. และจดไว้อย่างน้อย 30 รายการ)  null = ไม่ชวน
const yearReady = () => { const md = today().slice(5), y = md >= '12-15' ? thisYear() : md <= '01-31' ? thisYear() - 1 : 0; return y && !S.meta.sample && txIn(period('year', y - thisYear())).length >= 30 ? y : null; };

// ---------- ข้อมูลตัวอย่าง ----------
function sampleData() {
  let seed = 20261; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)], rr = (a, b, st = 5) => Math.round((a + rnd() * (b - a)) / st) * st * 100;
  const T = today(), start = addMonths(T.slice(0, 8) + '01', -7), tx = []; let k = 0;
  const add = (date, type, amt, cid, wid, note = '', x = {}) => { if (date <= T) tx.push({ id: 's' + (k++), type, amt, date, wid, wid2: null, cid, note, created: k, updated: k, ...x }); };
  const W = [
    { id: 'w-cash', name: 'เงินสด', kind: 'cash', icon: 'banknote', color: 5, init: 350000, inTotal: true, order: 0 },
    { id: 'w-bank', name: 'บัญชีธนาคาร', kind: 'bank', icon: 'landmark', color: 0, init: 2450000, inTotal: true, order: 1 },
    { id: 'w-credit', name: 'บัตรเครดิต', kind: 'credit', icon: 'credit-card', color: 6, init: 0, inTotal: true, order: 2 },
    { id: 'w-save', name: 'เงินออม', kind: 'saving', icon: 'piggy-bank', color: 4, init: 6000000, inTotal: true, order: 3 },
  ];
  const food = ['ข้าวมันไก่', 'ก๋วยเตี๋ยวเรือ', 'ข้าวกะเพรา', 'ส้มตำไก่ย่าง', 'ข้าวแกง', 'ข้าวขาหมู'], cafe = ['กาแฟ', 'ชานม', 'ลาเต้เย็น', 'ขนมปัง'];
  for (let d = start; d <= T; d = addDays(d, 1)) {
    const D = toDate(d), day = D.getDate(), we = D.getDay() % 6 === 0;
    add(d, 'expense', rr(50, 95), 'food', 'w-cash', pick(food)); if (rnd() < .75) add(d, 'expense', rr(60, we ? 320 : 140), 'food', rnd() < .5 ? 'w-bank' : 'w-cash', pick(food));
    if (rnd() < .55) add(d, 'expense', rr(45, 120), 'cafe', 'w-cash', pick(cafe));
    if (!we && rnd() < .85) add(d, 'expense', rr(32, 94, 2), 'transport', 'w-bank', pick(['บีทีเอส', 'รถเมล์', 'วินมอเตอร์ไซค์']));
    if (we && rnd() < .55) add(d, 'expense', rr(380, 1250), 'grocery', 'w-credit', pick(['ซูเปอร์มาร์เก็ต', 'ตลาดสด', 'ของใช้ในบ้าน']));
    if (rnd() < .1) add(d, 'expense', rr(290, 1690, 10), 'shopping', 'w-credit', pick(['เสื้อทำงาน', 'ของออนไลน์', 'รองเท้า']));
    if (day % 11 === 4) add(d, 'expense', rr(700, 1100, 50), 'fuel', 'w-credit', 'เติมน้ำมัน');
    if (rnd() < .05) add(d, 'expense', rr(180, 900, 10), pick(['health', 'gift', 'beauty', 'edu']), 'w-bank');
    if (day === 2) add(d, 'expense', 750000, 'home', 'w-bank', 'ค่าเช่าห้อง');
    if (day === 5) { add(d, 'expense', rr(1050, 1890, 1), 'bills', 'w-bank', 'ค่าไฟ'); add(d, 'expense', 59900, 'bills', 'w-bank', 'เน็ตบ้าน'); }
    if (day === 8) add(d, 'expense', 41900, 'fun', 'w-credit', 'สตรีมมิงรายเดือน #สมาชิก');
    if (day === 1) { add(d, 'income', 3200000, 'salary', 'w-bank', 'เงินเดือน'); add(d, 'transfer', 400000, null, 'w-bank', 'ออมก่อนใช้', { wid2: 'w-save' }); add(d, 'transfer', 700000, null, 'w-bank', 'จ่ายบัตรเครดิต', { wid2: 'w-credit' }); }
    if (day % 10 === 3) add(d, 'transfer', 300000, null, 'w-bank', 'ถอนเงินสด', { wid2: 'w-cash' });
    if (day === 16 && rnd() < .7) add(d, 'income', rr(2500, 7500, 500), 'side', 'w-bank', 'งานฟรีแลนซ์');
  }
  add(addDays(T, -34), 'expense', 638000, 'travel', 'w-credit', 'ที่พักและตั๋วไปเชียงใหม่ #เชียงใหม่');
  add(addDays(T, -20), 'expense', 200000, null, 'w-bank', 'ให้ต้นยืม', { debtId: 'd1', noReport: true }); add(addDays(T, -6), 'income', 50000, null, 'w-bank', 'ต้นคืนงวดแรก', { debtId: 'd1', noReport: true });
  const c0 = start; const nx = (day) => { const p = T.slice(0, 8) + p2(day); return p > T ? p : addMonths(p, 1); };
  return {
    wallets: W, cats: defaultCats(), txns: tx, files: [],
    budgets: [{ id: 'b1', cids: [], amt: 2800000, kind: 'month', roll: false, created: c0 }, { id: 'b2', cids: ['food'], amt: 950000, kind: 'month', roll: false, created: c0 }, { id: 'b3', cids: ['shopping'], amt: 300000, kind: 'month', roll: true, created: c0 }, { id: 'b4', cids: ['transport'], amt: 350000, kind: 'month', roll: false, created: c0 }],
    goals: [{ id: 'g1', name: 'เงินสำรองฉุกเฉิน', target: 10000000, due: addMonths(T, 8), icon: 'umbrella', color: 0, log: [{ date: start, amt: 4500000 }, { date: addMonths(T, -2), amt: 1200000 }] }, { id: 'g2', name: 'เที่ยวญี่ปุ่น', target: 4500000, due: addMonths(T, 5), icon: 'plane', color: 1, log: [{ date: addMonths(T, -3), amt: 900000 }, { date: addMonths(T, -1), amt: 500000 }] }],
    debts: [{ id: 'd1', dir: 'lend', person: 'ต้น', due: addDays(T, 24), note: '' }],
    recurs: [{ id: 'r1', type: 'expense', amt: 750000, cid: 'home', wid: 'w-bank', note: 'ค่าเช่าห้อง', freq: 'month', every: 1, start: nx(2), n: 0, auto: true }, { id: 'r2', type: 'expense', amt: 41900, cid: 'fun', wid: 'w-credit', note: 'สตรีมมิงรายเดือน #สมาชิก', freq: 'month', every: 1, start: nx(8), n: 0, auto: true }, { id: 'r3', type: 'income', amt: 3200000, cid: 'salary', wid: 'w-bank', note: 'เงินเดือน', freq: 'month', every: 1, start: nx(1), n: 0, auto: true }, { id: 'r4', type: 'expense', amt: 120000, cid: 'insure', wid: 'w-bank', note: 'เบี้ยประกัน', freq: 'month', every: 1, start: addDays(T, 1), n: 0, auto: false }],
  };
}
// แทนที่ข้อมูลทั้งหมด (เริ่มใหม่ / ตัวอย่าง / กู้คืน)
async function replaceAll(d, meta) {
  const ops = []; for (const s of STORES) if (s !== 'meta') for (const v of d[s] || []) ops.push(up(s, v));
  const m = { ...DEF_META, ...meta, id: 'app' }; ops.push(up('meta', m));
  await DB.write(ops, true); DEL.clear(); SY.rec = null; GD.tok = null; // ข้อมูลชุดใหม่ เลิกซิงก์ไว้ก่อน สำเนาใน Drive ไม่ถูกแตะ
  for (const s of STORES) if (s !== 'meta') S[s] = [...(d[s] || [])];
  S.meta = m; undoOps = null; reindex(); SY.paint(); bus?.postMessage('changed');
}
