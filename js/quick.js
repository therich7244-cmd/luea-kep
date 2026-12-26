// จดเร็ว: อ่านข้อความที่พิมพ์แล้วแยกเป็นรายการ ทำงานในเครื่องทั้งหมดด้วยกฎและคำใบ้ ไม่ใช้ AI และไม่ส่งข้อมูลออก
// ลำดับ: วันที่ → กระเป๋า → แบ่งหลายรายการ → หนี้ → โอน → รายรับรายจ่าย
'use strict';

// ---------- เดาหมวด ----------
// คำเสริมของหมวดตั้งต้น ใช้เมื่อคำที่ผู้ใช้ตั้งไว้ในหมวดไม่ตรงหรือสั้นกว่า
const MORE_KW = {
  food: 'หมูกระทะ ปิ้งย่าง ลูกชิ้น หอยทอด ผัดไทย ข้าวซอย โจ๊ก สเต๊ก พิซซ่า ซูชิ ราเมง ราเมน สุกี้ แซลมอน ไข่เจียว มื้อเที่ยง มื้อเย็น มื้อเช้า เบียร์ เหล้า ไวน์ kfc mk mcdonald pizza lunch dinner',
  cafe: 'ชาเขียว ชาไข่มุก มัทฉะ โกโก้ น้ำเปล่า น้ำอัดลม น้ำปั่น เบเกอรี่ ขนมปัง ไอติม ไอศกรีม coffee latte',
  grocery: 'ผงซักฟอก ทิชชู่ ทิชชู ไข่ไก่ ของสด ของใช้ ท็อปส์ cj 7-eleven bigc tops',
  transport: 'มอเตอร์ไซค์ วินมอเตอร์ไซค์ สองแถว รถตู้ รถทัวร์ เรือ ค่ารถ ค่าเดินทาง easypass taxi',
  fuel: 'ดีเซล เบนซิน เปลี่ยนยาง น้ำมันเครื่อง ptt shell', home: 'ค่าหอ ค่าบ้าน ช่างแอร์ ซ่อมบ้าน เฟอร์นิเจอร์', bills: 'ค่ามือถือ ค่าเน็ต เติมเงินมือถือ เน็ตบ้าน 3bb',
  shopping: 'เสื้อผ้า ของออนไลน์ uniqlo', health: 'ทำฟัน หาหมอ ค่ายา ซื้อยา ยิม ร้านยา', fun: 'ดูหนัง ตั๋วหนัง เติมเกม disney คาราโอเกะ', family: 'ให้แม่ ให้พ่อ ค่าขนมลูก', edu: 'เรียนพิเศษ ค่าเรียน', beauty: 'ทำผม ครีม กันแดด ลิปสติก',
  travel: 'ทัวร์ agoda booking airbnb', pet: 'ทรายแมว อาหารสัตว์', gift: 'ใส่บาตร งานบวช งานศพ พวงหรีด', insure: 'ต่อทะเบียน เบี้ยประกัน', fee: 'ค่าโอน ค่ากดเงิน', side: 'ขายได้ ค่าแรง', giftin: 'ลุงให้ ป้าให้ ย่าให้ ยายให้', refund: 'คืนภาษี',
  delivery: 'เดลิเวอรี่ robinhood แกร็บฟู้ด ฟู้ดแพนด้า ค่าส่งอาหาร', homefix: 'ช่างไฟ ช่างประปา ทาสีบ้าน homepro ikea', water: 'บิลค่าน้ำ', elec: 'บิลค่าไฟ', net: 'ค่าอินเทอร์เน็ต 3bb', phone: 'เติมเงินมือถือ ค่าโทร',
  toll: 'ค่าทางด่วน ที่จอดรถ ค่าที่จอด easypass', carloan: 'ค่าผ่อนรถ', clothes: 'uniqlo ชุดทำงาน ถุงเท้า', gadget: 'ไอโฟน สายชาร์จ ไมโครเวฟ เครื่องซักผ้า iphone ipad notebook',
  doctor: 'ค่าหมอ ค่ารักษา', medicine: 'ร้านขายยา', dental: 'ค่าทำฟัน รากฟันเทียม', fitness: 'ค่ายิม แบดมินตัน ว่ายน้ำ เทนนิส', subscr: 'ค่าสมาชิก disney icloud', show: 'โรงหนัง ตั๋วคอนเสิร์ต', hobby: 'อุปกรณ์วาดรูป', game: 'playstation nintendo',
  parents: 'ให้พ่อกับแม่', school: 'ค่าเทอมของลูก', kids: 'ขวดนม เสื้อผ้าเด็ก', ticket: 'ค่าตั๋วเครื่องบิน airasia', stay: 'ค่าโรงแรม agoda booking airbnb', activity: 'ค่าทัวร์ ดำน้ำ', merit: 'ผ้าป่า กฐิน', envelope: 'พวงหรีด ซองงานแต่ง', present: 'ซื้อของขวัญ',
  rentin: 'ค่าเช่ารับ', welfare: 'เงินบำนาญ เบี้ยผู้สูงอายุ เบี้ยคนพิการ เงินชราภาพ',
};
// คำที่ติดมากับหมวดตั้งต้น คำอื่นถือว่าผู้ใช้ตั้งเอง
const DEFKW = new Map([...EXP, ...INC].map(c => [c[0], new Set([c[1], ...c[4].split(' ')].map(w => w.toLowerCase()))]));
// หาคำใบ้ที่ยาวที่สุดที่อยู่ในข้อความ เมื่อยาวเท่ากัน: คำที่ผู้ใช้ตั้งเองมาก่อน แล้วหมวดย่อยมาก่อนหมวดแม่ของมัน
function matchKw(text, type = null, skip = null) {
  const q = text.toLowerCase(); let cat = null, len = 1, own = false;
  const scan = (f, more) => {
    for (const c of S.cats) if (!offCat(c) && c.id !== skip && (!type || c.type === type)) for (const k of f(c)) {
      const w = k.toLowerCase(); if (k.length < len || !q.includes(w)) continue; const mine = !more && !DEFKW.get(c.id)?.has(w);
      if (k.length > len || (cat && (mine !== own ? mine : c.parent === cat.id))) { cat = c; len = k.length; own = mine; }
    }
  };
  scan(c => [c.name, ...(c.kw || '').split(/\s+/)]); scan(c => (MORE_KW[c.id] || '').split(' '), true);
  return { cat, len: cat ? len : 0 };
}
function guessCat(note, type = null) {
  const q = showNote(note).toLowerCase().trim(); if (!q) return null; // แท็กรอเบิกไม่มีผลกับการเดาหมวด
  const past = sorted().find(t => { if (!t.note || showNote(t.note).toLowerCase().trim() !== q) return false; const c = get('cats', t.cid); return c && !offCat(c) && (!type || c.type === type); }); // เคยจดข้อความนี้ ใช้หมวดเดิม
  return past ? get('cats', past.cid) : matchKw(q, type).cat;
}
// จำคำใหม่เมื่อผู้ใช้เลือกหมวดเอง: เติมคำลงใน "คำที่ช่วยเดาหมวดนี้" ซึ่งผู้ใช้เห็นและแก้ได้ คืน { ops, word }
function learnWord(note, cid) {
  const none = { ops: [], word: '' }, c = get('cats', cid); if (!c || ['other', 'otherin'].includes(cid) || matchKw(note, c.type).cat?.id === cid) return none;
  const word = note.replace(/#\S+/g, ' ').split(/[\s,()]+/).map(w => w.replace(/^(ซื้อ|กิน|จ่าย|ไป)(?=..)/, '').toLowerCase()).find(w => w.length > 1 && w.length <= 30 && !/\d/.test(w) && !['ค่า', 'ร้าน', 'กับ', 'ของ', 'ให้', 'ที่', 'และ', 'the'].includes(w));
  if (!word) return none;
  const has = x => (x.kw || '').split(/\s+/).filter(Boolean), was = S.cats.filter(x => x.id !== cid && x.type === c.type && has(x).some(k => k.toLowerCase() === word)), know = has(c).some(k => k.toLowerCase() === word), kw = know ? c.kw : [...has(c), word].join(' ');
  const rival = S.cats.filter(x => x.id !== cid && x.type === c.type && !offCat(x)).flatMap(x => [x.name, ...has(x), ...(MORE_KW[x.id] || '').split(' ')]).some(k => k.toLowerCase() !== word && k.length >= word.length && note.toLowerCase().includes(k.toLowerCase()));
  if (rival || kw.length > 500 || (know && !was.length)) return none;
  return { word, ops: [up('cats', { ...c, kw }), ...was.map(x => up('cats', { ...x, kw: has(x).filter(k => k.toLowerCase() !== word).join(' ') }))] };
}

// ---------- ตัวอ่านข้อความ ----------
// วันที่และกระเป๋าที่อ่านได้ ถูกแทนด้วยอักขระพิเศษตัวเดียว (U+E100 เป็นต้นไป) ชี้ไปยัง refs เพื่อให้รู้ตำแหน่งในประโยค
const MARK = /[\uE100-\uE1FF]/g;
const rx = s => s.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&');
const TH_NUM = { หนึ่ง: 1, สอง: 2, สาม: 3, สี่: 4, ห้า: 5, หก: 6, เจ็ด: 7, แปด: 8, เก้า: 9, สิบ: 10 };
const PAY_WORDS = {
  credit: ['บัตรเครดิต', 'เครดิต', 'บัตร', 'รูดบัตร', 'รูด', 'credit card', 'credit'], cash: ['เงินสด', 'สด', 'cash'],
  bank: ['บัญชีธนาคาร', 'ธนาคาร', 'บัญชี', 'พร้อมเพย์', 'พร้อมเพ', 'promptpay', 'สแกนจ่าย', 'สแกน', 'คิวอาร์', 'qr', 'บัตรเดบิต', 'เดบิต', 'debit', 'bank'],
  ewallet: ['วอลเล็ตมือถือ', 'วอลเล็ต', 'วอลเลท', 'ทรูมันนี่', 'ทรูวอลเล็ต', 'truemoney', 'true money', 'เป๋าตัง', 'line pay', 'linepay', 'shopeepay', 'rabbit', 'แรบบิท', 'wallet', 'e-wallet'], saving: ['เงินออม', 'กระปุก', 'กระปุกออมสิน'],
};
// ชื่อเรียกหลายแบบของเจ้าเดียวกัน ใช้เมื่อผู้ใช้มีกระเป๋าชื่อนั้น
const ALIAS = [['กสิกรไทย', 'กสิกร', 'kbank', 'k-bank', 'เคแบงก์'], ['ไทยพาณิชย์', 'scb'], ['กรุงไทย', 'ktb'], ['กรุงเทพ', 'bbl', 'บัวหลวง'], ['กรุงศรี', 'krungsri', 'bay'], ['ออมสิน', 'gsb'], ['ทหารไทย', 'ทีทีบี', 'ttb', 'tmb'], ['ธกส', 'baac'], ['ทรูมันนี่', 'ทรูวอลเล็ต', 'truemoney', 'true money'], ['เป๋าตัง', 'paotang'], ['ช้อปปี้เพย์', 'shopeepay'], ['ไลน์เพย์', 'line pay', 'linepay'], ['แรบบิท', 'rabbit']];
const LINK = 'จ่ายด้วย|จ่ายผ่าน|จ่ายจาก|จ่ายโดย|ชำระด้วย|ชำระผ่าน|โดยใช้|ผ่าน|ด้วย|โดย', TO = 'ไปยัง|ไปที่|ไปเข้า|เข้าไปที่|ไป|เข้า|ลง|ให้';
// จำนวน + ลักษณนาม ไม่ใช่ยอดเงิน เช่น 2 จาน และคำนำเลข เช่น สาย 8 ห้อง 305
const UNITS = 'จาน|ชาม|แก้ว|ชิ้น|คน|ขวด|กล่อง|ถุง|ห่อ|ตัว|อัน|เล่ม|คู่|ครั้ง|วัน|เดือน|ปี|สัปดาห์|คืน|ชั่วโมง|ชม\\.?|นาที|กก\\.?|กิโล|กิโลกรัม|กรัม|ขีด|ลิตร|มล\\.?|กม\\.?|หน่วย|ใบ|แพ็ค|แพค|ลูก|เม็ด|แผ่น|ฟอง|ซอง|งวด|รอบ|มื้อ|เครื่อง|คัน|ไม้|โมง|ทุ่ม|น\\.|kg|ml|km|gb', LABELS = 'งวดที่|งวด|รอบที่|ครั้งที่|สาย|ห้อง|ชั้น|เบอร์|โต๊ะ|เลขที่|ซอย|ที่';

const kindWallet = kind => { const a = wallets().filter(w => w.kind === kind); if (a.length < 2) return a[0] || null; const last = get('wallets', lastWallet()); return (last && a.includes(last) && last) || get('wallets', sorted().find(t => a.some(w => w.id === t.wid))?.wid) || a[0]; };

function markDates(s, refs) {
  const T = today(), put = v => { refs.push({ k: 'date', v }); return ` ${String.fromCharCode(0xE100 + refs.length - 1)} `; }, N = `(\\d{1,2}|${Object.keys(TH_NUM).join('|')})`, n = x => TH_NUM[x] || +x;
  s = s.replace(new RegExp(`${N}\\s*(วัน|สัปดาห์|อาทิตย์|เดือน)\\s*(?:ก่อน|ที่แล้ว|ที่ผ่านมา)`, 'g'), (all, a, u) => n(a) > { วัน: 31, เดือน: 12 }[u] || (n(a) > 8 && /ส|อ/.test(u[0])) ? all : put(u === 'วัน' ? addDays(T, -n(a)) : u === 'เดือน' ? addMonths(T, -n(a)) : addDays(T, -7 * n(a))));
  s = s.replace(/วัน(พฤหัสบดี|พฤหัส|จันทร์|อังคาร|พุธ|ศุกร์|เสาร์|อาทิตย์)\s*(นี้|ที่แล้ว|ที่ผ่านมา|ก่อน|หน้า)?|(\s)(พฤหัส|จันทร์|อังคาร|พุธ|ศุกร์|เสาร์)(?:\s*(ที่แล้ว|ก่อน|หน้า)|(?=\s))/g, (_, a, x, sp, b, y) => {
    const w = DOWL.findIndex(d => d.startsWith(a || b)), back = (toDate(T).getDay() - w + 7) % 7, m = x || y; return put(m === 'หน้า' ? addDays(T, 7 - back) : addDays(T, -(m && m !== 'นี้' && !back ? 7 : back)));
  });
  for (const [w, k] of [['เมื่อวานซืน', -2], ['วานซืน', -2], ['เมื่อวานนี้', -1], ['เมื่อวาน', -1], ['เมื่อคืน', -1], ['(?:อาทิตย์|สัปดาห์)(?:ที่แล้ว|ก่อน)', -7], ['วันนี้', 0], ['พรุ่งนี้', 1], ['มะรืน', 2]]) s = s.replace(new RegExp(w, 'g'), () => put(addDays(T, k)));
  const past = d => d > T ? addMonths(d, -12) : d, y0 = toDate(T).getFullYear();
  s = s.replace(/(?:วันที่\s*)?(\s)(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/g, (all, _, d, m, y) => { const v = parseDate(`${d}/${m}/${y || y0}`); return v ? put(y ? v : past(v)) : all; });
  const mons = MONTH.map((f, i) => [f, i]).concat(MONTH.map((f, i) => [f.replace(/(คม|ยน|พันธ์)$/, ''), i]), MON.map((f, i) => [f, i]), MON.map((f, i) => [f.replace(/\./g, ''), i])).sort((a, b) => b[0].length - a[0].length);
  s = s.replace(new RegExp(`(?:วันที่\\s*)?(\\s)(\\d{1,2})\\s*(${mons.map(x => rx(x[0])).join('|')})(?:\\s*(25\\d\\d|20\\d\\d)(?=\\s[^]*\\d))?(?=[\\s\\d])`, 'g'), (all, _, d, m, y) => { const v = parseDate(`${d}/${mons.find(x => x[0] === m)[1] + 1}/${y || y0}`); return v ? put(y ? v : past(v)) : all; });
  return s.replace(/วันที่\s*(\d{1,2})(?=\s)/g, (all, d) => { const v = parseDate(`${d}/${toDate(T).getMonth() + 1}/${y0}`); return v ? put(v > T ? addMonths(v, -1) : v) : all; });
}
function markWallets(s, refs) {
  const words = new Map(), add = (w, f) => { const k = w.toLowerCase(); if (w && !words.has(k)) words.set(k, f); };
  for (const w of wallets()) add(w.name, () => w);
  for (const g of ALIAS) { const w = wallets().find(x => g.some(a => x.name.toLowerCase().includes(a))); if (w) for (const a of g) add(a, () => w); }
  for (const [k, a] of Object.entries(PAY_WORDS)) for (const w of a) add(w, () => kindWallet(k) || { miss: KINDS[k][0] });
  const list = [...words.keys()].sort((a, b) => b.length - a.length).map(rx).join('|');
  const mark = x => x.replace(new RegExp(`(^|[\\s\\d\\uE100-\\uE1FF]|(?=${LINK}))(${LINK}|จ่าย|ชำระ|จาก|ใช้|ตัด|หัก|${TO})?\\s*(${list})(?=[\\s\\d\\uE100-\\uE1FF,;>-]|$|ไป|เข้า|จาก)`, 'gi'), (all, l, pre, w) => {
    const v = words.get(w.toLowerCase())(); refs.push({ k: 'wal', v: v.miss ? null : v, miss: v.miss, pre: pre || '', word: w }); return `${l} ${String.fromCharCode(0xE100 + refs.length - 1)} `;
  });
  return mark(mark(s)); // รอบสองเก็บกระเป๋าที่เขียนติดกัน เช่น เงินสดไปธนาคาร
}
// คำเรียกสกุลเงินที่ต่อท้ายหรือนำหน้ายอด เช่น 1200 เยน, $12, usd 5 (รายชื่ออยู่ใน js/fx.js ซึ่งโหลดทีหลัง จึงสร้างเมื่อเรียกใช้)
const curWords = () => [...FX.words.keys()].filter(w => w !== 'บาท').sort((a, b) => b.length - a.length).map(rx).join('|');
const once = f => { let v; return () => v ??= f(); };
// ตัวเลขอ่านแบบเดียวกับ parseAmount: จุลภาคตามด้วยเลข 1-2 หลักแล้วจบตัวเลขเป็นทศนิยม (12,50 และ 1.234,50) นอกนั้นเป็นหลักพัน
const DEC = String.raw`,\d{1,2}(?![.,]?\d)`, EURO = String.raw`\d{1,3}(?:\.\d{3})+${DEC}`;
const AMT_RE = once(() => new RegExp(String.raw`(^|[^\d.,/:\-+A-Za-z])([+\-−]\s?)?฿?\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|${EURO}|\d+(?:\.\d{1,2}|${DEC})?)((?:[+*×x÷]\d+(?:\.\d{1,2}|${DEC})?)*)\s*(k(?![a-z])|พัน|หมื่น|แสน|ล้าน)?(?:\s*(บาท|฿|บ\.|\.-|,-)|\s*(บ)(?=\s|$)|\s*(${curWords()})(?=[\s,;\uE100-\uE1FF]|$)|(?=[\s,;\uE100-\uE1FF]|$))`, 'gi'));
const CUR_PRE = once(() => new RegExp(String.raw`(^|\s)(${[...FX.words.keys()].filter(w => w.length < 4 && !/[ก-๙]/.test(w)).sort((a, b) => b.length - a.length).map(rx).join('|')})\s?(${EURO}|\d[\d,]*(?:\.\d{1,2})?)(?=\s|$)`, 'gi'));
const CUR_DIV = once(() => new RegExp(String.raw`(\d)( ?(?:บาท|${curWords()}))? ?หาร ?(\d{1,2})(?: ?คน)?(?= |$)`, 'gi'));
function findAmounts(s) {
  const out = [], re = AMT_RE();
  for (const m of s.matchAll(re)) {
    const at = m.index + m[1].length, end = m.index + m[0].length, unit = !!(m[6] || m[7] || m[8]), v = calc((m[3] + m[4]).replace(/[\d.,]+/g, n => parseAmount(n) / 100).replace(/x/gi, '*'));
    if (!v) continue;
    out.push({ at, end, unit, cur: m[8] ? FX.code(m[8]) : null, word: m[8], plus: (m[2] || '').trim() === '+', amt: Math.round(v * ({ k: 1e3, พัน: 1e3, หมื่น: 1e4, แสน: 1e5, ล้าน: 1e6 }[(m[5] || '').toLowerCase()] || 1)), count: !unit && !m[5] && (new RegExp(`^\\s*(?:${UNITS})(?=[\\s\\uE100-\\uE1FF]|$)(?!\\s*\\d+\\s*$)`, 'i').test(s.slice(end)) || new RegExp(`(?:${LABELS})\\s*$`).test(s.slice(0, at))) });
  }
  for (const a of out) if (a.word === 'ปอนด์' && out.length > 1) { a.count = true; a.cur = null; } // เค้ก 2 ปอนด์ 500 เป็นน้ำหนัก
  const real = out.filter(a => !a.count); return real.length ? real : out;
}
// แบ่งข้อความเป็นช่วง ช่วงละหนึ่งยอด คืน [{ text, a }]
function splitItems(s, one) {
  const pick = t => { const l = findAmounts(t), a = l.filter(x => x.unit).at(-1) || l.at(-1); return a ? { text: t.slice(0, a.at) + ' ' + t.slice(a.end), a } : { text: t, a: null }; };
  if (one) return [pick(s)];
  // 1) มีตัวคั่นชัดเจน: , ; + และ
  const parts = []; let buf = '';
  for (const p of s.split(/\s*;\s*|,\s+|,(?=[^\d\s-])|\s\+\s?(?=[^\d\s])|\sและ\s?/)) { buf += (buf ? ' ' : '') + p; if (findAmounts(' ' + buf + ' ').length) { parts.push(' ' + buf + ' '); buf = ''; } }
  if (!parts.length) return [pick(s)]; if (buf.trim()) parts[parts.length - 1] += buf + ' '; if (parts.length === 1) parts[0] = s;
  // 2) ไม่มีตัวคั่น: แบ่งเมื่อทุกช่วงมีคำที่รู้จัก หรือมีคำว่าบาท
  return parts.flatMap(p => {
    const l = findAmounts(p); if (l.length < 2) return [pick(p)];
    const word = t => t.replace(MARK, ' ').replace(/^\s*[+\-−]/, '').trim(), first = !word(p.slice(0, l[0].at)), segs = []; let from = 0;
    l.forEach((a, i) => {
      if (first) { const to = l[i + 1]?.at ?? p.length; segs.push({ text: (i ? '' : p.slice(0, a.at)) + ' ' + p.slice(a.end, to), a }); return; }
      const text = p.slice(from, a.at); if (!word(text)) return; // เลขติดกัน เช่น iPhone 15 32000 เลขแรกเป็นส่วนของชื่อ
      let to = a.end; if (i === l.length - 1) to = p.length; else { const m = p.slice(a.end).match(/^(?:\s*(?:[\uE100-\uE1FF]|#\S+))+/); if (m) to += m[0].length; } // วัน กระเป๋า และแท็กที่ตามหลังยอด เป็นของช่วงนี้
      segs.push({ text: text + ' ' + p.slice(a.end, to), a }); from = to;
    });
    const ok = segs.length === l.length && segs.every(x => word(x.text) && (x.a.unit || matchKw(word(x.text)).cat || TIP.test(x.text) || readDebt(word(x.text))));
    return ok ? segs : [pick(p)];
  });
}
const MONEY = '(?:เงิน|ตังค์|ตัง)?';
// ทิปและเงินคืน รู้ชนิดจากคำในประโยคก่อนเดาหมวด เพราะคำว่า ทิป และ คืนเงิน อยู่ในคำค้นของหมวดรายรับ
const TIP = /ทิป/, GOT = /^(?:ได้รับ|ได้|รับ)/, BACK = new RegExp(`${GOT.source}\\s*${MONEY}คืน|เงินคืน|แคชแบ็?[กค]|cashback|คืนภาษี|refund`, 'i');
const GIVEBACK = new RegExp(`^(?:จ่าย)?คืน${MONEY}\\s*ให้|คืน${MONEY}\\s*ให้\\s*\\S`); // คืนเงินให้แม่ (เราจ่าย) ต่างจาก แม่คืนเงินให้ (เราได้)
const flowOf = t => TIP.test(t) ? (GOT.test(t) ? 'income' : 'expense') : GIVEBACK.test(t) ? 'expense' : BACK.test(t) ? 'income' : null;
function readDebt(t) {
  const same = (dir, p) => S.debts.filter(d => d.dir === dir && d.person.trim().toLowerCase() === p.toLowerCase()).map(d => [d, debtInfo(d).left]).find(x => x[1] > 0); let m;
  t = t.replace(/#\S+/g, '').trim(); const me = /^(?:ผม|ฉัน|เรา|หนู)(?=ยืม|ให้|คืน)/; t = t.replace(me, '');
  if ((m = t.match(new RegExp(`^(?:ขอ)?ยืม${MONEY}\\s*(?:มาจาก|จาก|ของ)?\\s*(\\S.*)$`))) && !/^(หนังสือ|รถ|ของ|(มา|ไป|เงิน|ตังค์|ตัง)$)/.test(m[1])) return { dir: 'borrow', person: m[1].trim() };
  if ((m = t.match(new RegExp(`^ให้\\s*(\\S.*?)\\s*ยืม${MONEY}(?:ไป)?$`))) || (m = t.match(new RegExp(`^(\\S.*?)\\s*(?:มา|ขอ)?ยืม${MONEY}(?:ไป)?$`)))) return /^(ให้|ขอ)$/.test(m[1]) ? null : { dir: 'lend', person: m[1].trim() };
  if ((m = t.match(new RegExp(`^(\\S.*?)\\s*(?:เอา)?คืน${MONEY}(?:ให้|มา|แล้ว)?$`)))) { const d = same('lend', m[1]); if (d) return { dir: 'lend', person: d[0].person, id: d[0].id, left: d[1] }; }
  if ((m = t.match(new RegExp(`^(?:จ่าย)?คืน${MONEY}\\s*(?:ให้)?\\s*(\\S.*)$`)))) { const d = same('borrow', m[1]); if (d) return { dir: 'borrow', person: d[0].person, id: d[0].id, left: d[1] }; }
  return null;
}
// คืน [จาก, ไป, บันทึกที่เหลือ] เมื่อเป็นการย้ายเงินระหว่างกระเป๋า
function readTransfer(t, W) {
  const have = W.filter(r => r.v), ids = [...new Set(have.map(r => r.v.id))], to = have.find(r => new RegExp(`^(?:${TO})$`).test(r.pre)), from = have.find(r => /จาก$/.test(r.pre)), one = have[0]?.v, bank = () => kindWallet('bank'), cash = () => kindWallet('cash');
  const other = w => { const l = get('wallets', lastWallet()); return l && l.id !== w?.id && l.kind !== 'credit' ? l : [bank(), cash()].find(x => x && x.id !== w?.id); }, r = (a, b, note = '') => a && b && a.id !== b.id ? [a, b, note] : null, verb = /(?:^|\s)(?:โอน|ย้าย|ฝาก|ถอน|เติม|ออม|เก็บ)(?:เงิน)?(?=\s|$)/;
  if (ids.length === 2 && (verb.test(' ' + t) || (!t && (to || from)))) { const a = from?.v || have.find(x => x.v.id !== to?.v.id)?.v, b = to && to.v.id !== a.id ? to.v : have.find(x => x.v.id !== a.id).v; return r(a, b, (' ' + t).replace(verb, ' ').trim()); }
  if (/^(ถอน|กด)(เงินสด|เงิน|ตังค์|ตัง)?(จากตู้|ตู้)?$/.test(t)) return r(one && one.kind !== 'cash' ? one : bank(), cash());
  if (/^ฝาก(เงินสด|เงิน|ตังค์|ตัง)?$/.test(t)) return r(cash(), one && one.kind !== 'cash' ? one : bank());
  if (/^((ออม|เก็บ|หยอด)(เงิน|กระปุก)?)?$/.test(t) && (one ? one.kind === 'saving' : t)) { const s = one || kindWallet('saving'); return s && r(other(s), s); }
  if (/^เติม(เงิน)?$/.test(t) && one?.kind === 'ewallet') return r(bank(), one);
  if (/^(โอน|ย้าย)(เงิน)?$/.test(t) && ids.length === 1 && (to || from)) return to ? r(other(one), one) : r(one, other(one));
  if ((!t && one?.kind === 'credit' && /^(จ่าย|ชำระ)$/.test(have[0].pre)) || /^(จ่าย|ชำระ)?(ค่า|บิล|หนี้|ยอด)บัตร(เครดิต)?$/.test(t) || (one?.kind === 'credit' && /^(จ่าย|ชำระ)?(บิล|หนี้|ยอด)$/.test(t))) { const c = one?.kind === 'credit' ? one : kindWallet('credit'); return r(one && one.kind !== 'credit' ? one : other(c), c); }
  return null;
}
// ยอดสกุลอื่นแปลงเป็นสกุลหลักด้วยอัตราของวันที่ในรายการ
const toBase = x => { if (!x.fx) return; x.fx.r = FX.peek(x.fx.c, x.date || today()).r; x.amt = FX.conv(x.fx.a, x.fx.r) || null; };
// parseLine("ข้าว 50 กาแฟ 65 เงินสด") → [{ type, amt, date, wid, wid2, cid, note, debt, miss }, …]
function parseLine(text, { one = false } = {}) {
  if (!/[\d๐-๙]/.test(text)) text = spokenNums(text); // ไม่มีตัวเลขเลย เช่น “กาแฟหกสิบห้าบาท”
  const refs = [], src = ' ' + thaiDigits(text).replace(/[\uE000-\uF8FF]/g, '').replace(/−/g, '-').replace(/\s+/g, ' ').replace(CUR_PRE(), '$1$3 $2').replace(CUR_DIV(), '$1÷$3$2').trim() + ' ';
  let paid = null; // หมวดของรายจ่ายก่อนหน้าในบรรทัดเดียวกัน
  const items = splitItems(markWallets(markDates(src, refs), refs), one).map(({ text: seg, a }) => {
    const R = [...seg.matchAll(MARK)].map(m => refs[m[0].charCodeAt(0) - 0xE100]), W = R.filter(r => r.k === 'wal'), plus = !!a?.plus || /^\s*\+/.test(seg);
    let t = seg.replace(MARK, ' ').replace(/^\s*[+\-]/, '').replace(/\s+/g, ' ').trim().replace(/^[,;]\s*|\s*[,;]$/g, '');
    const x = { type: 'expense', amt: a?.amt ?? null, date: R.filter(r => r.k === 'date').at(-1)?.v || null, wid: W.filter(r => r.v).at(-1)?.v.id || null, note: t, cid: null }, debt = !plus && readDebt(t);
    const cur = a?.cur || (a && !a.unit && FX.trip()) || null; if (cur && cur !== FX.base()) { x.fx = { c: cur, a: x.amt }; toBase(x); }
    if (debt && (!debt.id || x.amt <= debt.left)) { const out = (debt.dir === 'lend') !== !!debt.id, p = debt.person; return { ...x, type: out ? 'expense' : 'income', debt, note: debt.id ? (debt.dir === 'lend' ? `${p} คืนเงิน` : `คืนเงิน ${p}`) : debt.dir === 'lend' ? `ให้ ${p} ยืม` : `ยืมจาก ${p}` }; }
    const tr = !plus && readTransfer(t, W); if (tr) return { ...x, type: 'transfer', wid: tr[0].id, wid2: tr[1].id, note: tr[2] };
    // "โอน" ลอยๆ แปลว่าจ่ายผ่านธนาคาร
    if (!x.wid && /(^|\s)โอน(เงิน|จ่าย)?(?=\s|$|ให้)/.test(t)) { x.wid = kindWallet('bank')?.id || null; if (x.wid) t = t.replace(/(^|\s)โอน(เงิน|จ่าย)?(?=\s|$)/, ' ').trim() || t; }
    const miss = W.find(r => r.miss); if (miss && !x.wid) { x.miss = miss.miss; t = `${t} ${miss.word}`.trim(); }
    const flow = plus ? null : flowOf(t), income = plus || (flow ? flow === 'income' : /^(ได้รับ|ได้|รับ)(เงิน|ตังค์|ตัง)/.test(t)), g = guessCat(t, income ? 'income' : flow), type = g?.type || (income ? 'income' : 'expense'), back = get('cats', 'refund');
    // ทิปที่เดาไม่ได้หรือเคยจดไว้แค่ “อื่นๆ” ใช้หมวดของรายจ่ายก่อนหน้า
    const cid = (flow === 'expense' && TIP.test(t) && (!g || g.id === 'other') && paid) || g?.id || (flow === 'income' && !TIP.test(t) && back?.type === 'income' && !offCat(back) && 'refund') || (income ? 'otherin' : 'other');
    if (type === 'expense') paid = cid; return { ...x, note: t, type, cid };
  });
  // วันหรือกระเป๋าที่บอกครั้งเดียวใช้กับทุกรายการ ถ้าบอกหลายครั้ง รายการที่ไม่ได้บอกใช้ของตัวก่อนหน้า
  const spread = (k, l) => { const v = l.filter(x => x[k]); if (!v.length) return; let cur = v[0][k]; for (const x of l) x[k] ? cur = x[k] : x[k] = cur; };
  spread('date', items); spread('wid', items.filter(x => x.type !== 'transfer' && !x.miss)); for (const x of items) { x.date ||= today(); toBase(x); }
  return items;
}
const parseQuick = text => parseLine(text, { one: true })[0];

// ---------- ช่องจดเร็วในหน้าภาพรวม ----------
const quickItems = () => parseLine($('#quick-in').value.trim(), { one: ui.quickOne });
const quickAmt = r => money(r.amt, { raw: true }) + (r.fx ? ` (${num(r.fx.a)} ${r.fx.c})` : '');
const quickChips = r => {
  const name = id => esc(walOf(id || lastWallet()).name), c = get('cats', r.cid) || NOCAT, d = r.debt;
  return (r.type === 'transfer' ? `<span>${icon('arrow-left-right')}โอน ${quickAmt(r)}</span><span>${icon('wallet')}${name(r.wid)} → ${name(r.wid2)}</span>` : `<span>${d ? icon('handshake') + esc(r.note) : bubble(c, 's') + esc(c.name)}</span><span>${d ? (r.type === 'income' ? 'รับ' : 'จ่าย') : TYPES[r.type]} ${quickAmt(r)}</span><span>${icon('wallet')}${name(r.wid)}</span>`)
    + `<span>${icon('calendar')}${fDay(r.date)} ${fDate(r.date)}</span>${r.miss ? `<span class="miss">${icon('triangle-alert')}ยังไม่มีกระเป๋า “${esc(r.miss)}”</span>` : ''}`;
};
function bindQuick() {
  const f = $('#quick'), inp = $('#quick-in'), out = $('#quick-p'); if (!f) return;
  const draw = () => {
    if (!inp.value.trim()) { ui.quickOne = false; out.innerHTML = ''; return null; }
    const l = quickItems(), ok = l.every(r => r.amt), many = l.length > 1; out.classList.toggle('many', ok && many);
    out.innerHTML = !ok ? '<span>ใส่จำนวนเงินด้วย เช่น ข้าวเที่ยง 60</span>' : many ? l.map(r => `<div><b>${esc(r.note) || TYPES[r.type]}</b>${quickChips(r)}</div>`).join('') + `<p><span>${l.length} รายการ</span><button type="button" data-act="quickOne">รวมเป็นรายการเดียว</button></p>` : quickChips(l[0]) + (l[0].debt ? '' : `<button type="button" data-act="quickEdit">${icon('pencil')}แก้ก่อนบันทึก</button>`);
    const T = inp.value; for (const x of l) if (x.fx) FX.want(x.date).then(got => { if (got && inp.isConnected && inp.value === T) draw(); });
    return ok ? l : null;
  };
  inp.oninput = draw; ui.quickDraw = draw;
  f.onsubmit = async e => {
    e.preventDefault(); let l = draw(); if (!l) return inp.focus(); const text = inp.value.trim(), one = ui.quickOne; inp.value = ''; if (l.some(r => r.fx)) { await FX.ready(l.map(r => r.date)); l = parseLine(text, { one }); } const now = Date.now(), ops = [];
    const parts = text.split(/[,\n]/).filter(x => x.trim()); // ข้อความเดิมก่อนตัดคำว่า “จ่าย” ออก
    for (const [i, r] of l.entries()) if (r.type === 'expense' && !r.debt) { const g = await billGuard({ raw: l.length === 1 ? text : parts.length === l.length ? parts[i] : '', note: r.note, amt: r.amt, wid: r.wid || lastWallet() }, ops); if (!g) { const i = $('#quick-in'); if (i) { i.value = text; ui.quickOne = one; ui.quickDraw?.(); i.focus(); } return; } if (!g.keep) { Object.assign(r, { type: 'transfer', cid: null, wid: g.wid, wid2: g.wid2 }); delete r.miss; ops.push(...g.ops); } }
    l.forEach(({ debt, miss, ...r }, i) => {
      const wid = r.wid || lastWallet();
      if (debt) { const id = debt.id || uid(); if (!debt.id) ops.push(up('debts', { id, dir: debt.dir, person: debt.person, due: null, note: '' })); ops.push(up('txns', { ...debtRow(id, r.type, r.amt, r.date, wid, r.note), fx: r.fx || null })); } else ops.push(up('txns', { id: uid(), ...r, wid, wid2: r.wid2 || null, noReport: false, created: now + i, updated: now + i }));
    });
    const r = l[0], msg = l.length > 1 ? `จดแล้ว ${l.length} รายการ` : `จดแล้ว ${r.type === 'transfer' ? 'โอน ' : ''}${r.note || get('cats', r.cid)?.name || ''} ${quickAmt(r)}`;
    if (await commit(ops, msg)) { ui.quickOne = false; $('#quick-in')?.focus({ preventScroll: true }); }
  };
}
A.quickOne = () => { ui.quickOne = true; ui.quickDraw?.(); $('#quick-in').focus(); };
A.quickEdit = () => { const { miss, debt, ...r } = quickItems()[0]; $('#quick-in').value = ''; $('#quick-p').innerHTML = ''; ui.quickOne = false; txForm({ ...r, wid: r.wid || lastWallet(), x: r.amt ? num(r.amt).replace(/,/g, '') : '' }); };
A.quickHelp = () => {
  const ex = [['จ่ายด้วยอะไร', ['กาแฟ 65 เงินสด', 'รองเท้า 990 บัตร', 'ข้าว 60 พร้อมเพย์']], ['วันไหน', ['เมื่อวาน แท็กซี่ 120', 'ตัดผม 200 วันเสาร์', 'ค่าไฟ 850 3 วันก่อน', 'ข้าว 50 20/12']], ['หลายรายการพร้อมกัน', ['ข้าว 50 กาแฟ 65', 'ตลาด 320, แท็กซี่ 90 เงินสด']], ['โอนและถอน', ['โอน 500 เงินสดไปธนาคาร', 'ถอนเงิน 1000']], ['ยืมเงิน', ['ให้นกยืม 500', 'ยืมเงินพี่เอ 1000']], ['สกุลเงินอื่น', ['ราเมน 1200 เยน', 'หนังสือ 12.5 usd']], ['รายรับและคิดเลข', ['+500 ขายของ', 'เงินเดือน 25k', 'ชานม 45x2']]];
  const d = sheet({ title: 'จดเร็วพิมพ์อะไรได้บ้าง', body: `<div class="qh"><p>แตะตัวอย่างเพื่อลองในช่องจดเร็ว ระบบจะแสดงสิ่งที่เข้าใจก่อนบันทึกเสมอ</p>${ex.map(([t, l]) => `<h3>${t}</h3><div class="chips">${l.map(x => `<button class="chip" data-x="${esc(x)}">${esc(x)}</button>`).join('')}</div>`).join('')}<h3>ให้ระบบเรียนรู้</h3><p>เมื่อคุณเลือกหมวดเอง แอพจะจำคำนั้นไว้ ดูและแก้คำที่จำได้ในหน้าหมวดหมู่ ช่อง “คำที่ช่วยเดาหมวดนี้”</p></div>` });
  $$('[data-x]', d).forEach(b => b.onclick = () => { d.close(); const i = $('#quick-in'); if (!i) return; i.value = b.dataset.x; ui.quickOne = false; ui.quickDraw?.(); i.focus(); });
};
