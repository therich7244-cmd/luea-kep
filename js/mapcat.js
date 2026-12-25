// นำเข้าจากแอพอื่น: จับคู่ชื่อหมวด และเสนอหมวดที่น่าจะถูกจากบันทึก  ไม่เปลี่ยนหมวดของรายการเองโดยผู้ใช้ไม่เห็น
'use strict';

// ชื่อหมวดของ Money Lover (อังกฤษ และคำไทยที่ใช้กันทั่วไป) → หมวดของแอพนี้  ชื่อที่มี * ละเอียดกว่าหมวดปลายทาง จะเก็บชื่อเดิมไว้ในบันทึกถ้าบันทึกว่าง
const CATNAMES = {
  expense: {
    food: 'food & beverage|food & drink|food|foods|restaurants*|restaurant*|dining|อาหาร & เครื่องดื่ม|อาหาร|ร้านอาหาร*|ค่าอาหาร|อาหารการกิน', cafe: 'café|cafe|coffee|คาเฟ่|กาแฟ|ร้านกาแฟ', grocery: 'groceries|grocery|houseware*|household|ของชำ|ของใช้ในบ้าน|ของใช้|เครื่องใช้ในบ้าน*|ซูเปอร์มาร์เก็ต',
    transport: 'transportation|transport|taxi*|parking fees*|parking*|public transport|การเดินทาง|การขนส่ง|คมนาคม|ขนส่ง|ค่าเดินทาง|แท็กซี่*|ค่าที่จอดรถ*|ที่จอดรถ*', fuel: 'petrol|gas & fuel|fuel|vehicle maintenance*|car|น้ำมัน|ค่าน้ำมัน|น้ำมันเชื้อเพลิง|ซ่อมบำรุงรถ*|บำรุงรักษายานพาหนะ*|ซ่อมรถ*|รถยนต์',
    home: 'rentals|rental|rent|home|housing|home maintenance*|home improvement*|home services*|ค่าเช่า|เช่าบ้าน|บ้าน|ซ่อมแซมบ้าน*|บริการในบ้าน*|ปรับปรุงบ้าน*', bills: 'bills & utilities|bills|utilities|water bill*|phone bill*|electricity bill*|gas bill*|television bill*|internet bill*|other utility bills*|บิล & สาธารณูปโภค|บิล|สาธารณูปโภค|ค่าสาธารณูปโภค|ค่าน้ำ*|ค่าไฟ*|ค่าไฟฟ้า*|ค่าโทรศัพท์*|ค่าอินเทอร์เน็ต*|อินเทอร์เน็ต*|ค่าแก๊ส*|ค่าโทรทัศน์*',
    shopping: 'shopping|personal items*|clothing*|clothes*|footwear*|accessories*|electronics*|การช้อปปิ้ง|ช็อปปิ้ง|ชอปปิง|ช้อปปิง|ช็อปปิง|ซื้อของ|เสื้อผ้า*|รองเท้า*|เครื่องประดับ*|อุปกรณ์อิเล็กทรอนิกส์*|ของใช้ส่วนตัว*', beauty: 'makeup*|personal care|beauty|ความงาม|เครื่องสำอาง*',
    health: 'health & fitness|health|fitness*|medical check-up*|medical checkup*|doctor*|pharmacy*|sports*|สุขภาพ & ฟิตเนส|สุขภาพ & การออกกำลังกาย|การแพทย์|หมอ*|ร้านขายยา*|ฟิตเนส*|กีฬา*|ตรวจสุขภาพ*', fun: 'entertainment|streaming service*|fun money|movies*|games*|บันเทิง|ความบันเทิง|ภาพยนตร์*|ดูหนัง*|เกม*|เกมส์*', family: 'family|children & babies*|children*|kids*|ครอบครัว|เด็ก & ทารก*|เด็ก*|ลูก*',
    pet: 'pets|pet|สัตว์เลี้ยง', edu: 'education|books*|การศึกษา|หนังสือ*', travel: 'travel|vacation|ท่องเที่ยว|การท่องเที่ยว|การเดินทางท่องเที่ยว', gift: 'gifts & donations|gifts|donations|gift|marriage*|funeral*|charity*|ของขวัญ & การบริจาค|ของขวัญ & บริจาค|ของขวัญ|บริจาค|การกุศล*|งานแต่งงาน*|งานศพ*',
    insure: 'insurances|insurance|tax|taxes|ประกัน|ประกันภัย|ภาษี*', fee: 'fees & charges|fees|bank fees|pay interest*|ค่าธรรมเนียม|ค่าธรรมเนียม & ค่าบริการ|จ่ายดอกเบี้ย*|ดอกเบี้ยจ่าย*', other: 'other expense|other expenses|others|other|miscellaneous|uncategorized|ค่าใช้จ่ายอื่นๆ|ค่าใช้จ่ายอื่น|รายจ่ายอื่นๆ|รายจ่ายอื่น|อื่น|ไม่มีหมวดหมู่|ไม่ได้จัดหมวดหมู่',
  },
  income: {
    salary: 'salary|wages|ค่าแรง|เงินเดือนประจำ', bonus: 'award|awards|bonus|commission|รางวัล|โบนัส|ค่าคอมมิชชั่น', side: 'selling|sales|business|freelance|ขายของ|การขาย|ค้าขาย|ธุรกิจ', invest: 'interest money|collect interest|interest|dividend|dividends|investment|ดอกเบี้ย|ดอกเบี้ยรับ|รับดอกเบี้ย|เงินปันผล|การลงทุน', refund: 'refund|refunds|cashback|คืนเงิน|เงินคืน',
    giftin: 'gifts|gift|ของขวัญ', otherin: 'other income|others|other|uncategorized|รายได้อื่นๆ|รายได้อื่น|รายรับอื่น|รายได้|อื่นๆ|อื่น|ไม่มีหมวดหมู่|ไม่ได้จัดหมวดหมู่',
  },
};
const catKey = s => String(s ?? '').toLowerCase().normalize('NFC').replace(/ํา/g, 'ำ').replace(/\band\b|และ|&/g, '').replace(/[\s,./()_-]+/g, '');
const CATNAME_MAP = Object.fromEntries(Object.entries(CATNAMES).map(([ty, o]) => [ty, new Map(Object.entries(o).flatMap(([id, l]) => l.split('|').map(n => [catKey(n), { id, sub: n.endsWith('*') }]).map(([k, v]) => [k.replace('*', ''), v])))]));
// คืน { id, sub } เมื่อรู้จักชื่อนี้และหมวดปลายทางยังเปิดใช้อยู่
const aliasCat = (name, type) => { const a = CATNAME_MAP[type]?.get(catKey(name)), c = a && get('cats', a.id); return c && !offCat(c) && c.type === type ? a : null; };
const isDebtName = n => /^(debt|loan|repayment|debt collection|หนี้|หนี้สิน|เงินกู้|ให้ยืม|กู้ยืม|ชำระหนี้|ชำระคืน|เก็บหนี้|ทวงหนี้)$/i.test(n.trim());

const isIncomeName = n => S.cats.some(c => c.type === 'income' && catKey(c.name) === catKey(n)) || (!CATNAME_MAP.expense.has(catKey(n)) && (CATNAME_MAP.income.has(catKey(n)) || /^(incoming transfer|debt|debt collection)$/i.test(n) || /income|salary|pension|dividend|รายได้|รายรับ|เงินเดือน|บำนาญ|เบี้ยยังชีพ|ปันผล/i.test(n)));
// กระเป๋าเงินสดของแอพอื่นเข้ากระเป๋าเงินสดที่มีอยู่ เมื่อมีใบเดียว ผู้ใช้เปลี่ยนได้ในหน้าจับคู่
const aliasWallet = name => { if (!/^(cash|เงินสด|my wallet|กระเป๋าเงินสด)$/i.test(name.trim())) return null; const a = wallets().filter(w => w.kind === 'cash'); return a.length === 1 ? a[0] : null; };
const walHTML = plan => { const a = [...plan.wnames.values()].filter(x => x.how !== 'same'); return a.length ? `<ul class="mc">${a.map(x => `<li><span><b>กระเป๋า ${esc(x.name)}</b><small>${nf0.format(x.n)} รายการ เข้าที่</small></span><select data-wn="${esc(x.k)}" aria-label="กระเป๋าของ ${esc(x.name)}">${opts([['new', 'สร้างกระเป๋าใหม่ชื่อนี้'], ...wallets().map(w => [w.id, w.name])], x.to)}</select></li>`).join('')}</ul>` : ''; };
const shiftHTML = (a, hold) => { if (!a.length) return ''; const b = balances(); return `<label class="tog"><input type="checkbox" id="im-h"${hold ? ' checked' : ''}><i></i><span>คงยอดกระเป๋าวันนี้ไว้เท่าเดิม<small>${a.map(({ w, d }) => hold ? `${esc(w.name)} คงที่ ${money(b.get(w.id), { raw: true })}` : `${esc(w.name)} จาก ${money(b.get(w.id), { raw: true })} จะเป็น ${money(b.get(w.id) + d, { raw: true })}`).join(' · ')}</small></span></label>`; };

// หมวดที่บันทึกชี้ไปอย่างชัดเจน: มีคำใบ้ยาวพอ และชี้ไปกลุ่มหมวดเดียว  คำอังกฤษต้องตรงทั้งคำ
function noteHits(note, type, skip = null) {
  const q = note.toLowerCase(), out = new Map();
  for (const c of S.cats) if (!offCat(c) && c.type === type && c.id !== skip) for (const k of [c.name, ...(c.kw || '').split(/\s+/), ...(MORE_KW[c.id] || '').split(' ')]) {
    const w = k.toLowerCase(); if (w.length < 2 || !q.includes(w) || (/^[\x20-\x7e]+$/.test(w) && !new RegExp(`(?:^|[^a-z0-9])${rx(w)}(?:$|[^a-z0-9])`).test(q))) continue;
    const r = rootCat(c).id, o = out.get(r); if (!o || w.length > o.len) out.set(r, { id: c.id, len: w.length });
  }
  return out;
}
// ข้อเสนอของทั้งไฟล์ จัดกลุ่มตามบันทึกเดียวกัน หมวดเดิมเดียวกัน
function suggestCats(plan) {
  const memo = new Map(), groups = new Map(), past = new Map(), made = new Set([...plan.cats.values()].map(c => c.id));
  for (const t of sorted()) if (t.note && t.cid) { const k = t.type + '|' + t.note.toLowerCase().trim(); if (!past.has(k)) past.set(k, t.cid); }
  for (const t of [...plan.ok, ...plan.dup]) {
    if (t.type === 'transfer' || !t.srcCat || t.noReport || made.has(t.cid) || !t.note || t.auto) continue; const n = t.note.toLowerCase().trim(), k = `${t.type}|${t.cid}|${n}`;
    if (!memo.has(k)) {
      const cur = get('cats', t.cid), hits = noteHits(n, t.type), strong = [...hits].filter(([, h]) => h.len >= 4), p = get('cats', past.get(t.type + '|' + n)); let to = null;
      if (cur && p && !offCat(p) && rootCat(p).id !== rootCat(cur).id) to = p.id; else if (cur && !hits.has(rootCat(cur).id) && strong.length === 1) to = strong[0][1].id;
      memo.set(k, to);
    }
    const to = memo.get(k); if (!to) continue; if (!groups.has(k)) groups.set(k, { k, note: t.note, type: t.type, from: t.cid, to, ids: [], sum: 0 }); const g = groups.get(k); g.ids.push(t.id); g.sum += t.amt;
  }
  return [...groups.values()].sort((a, b) => b.ids.length - a.ids.length || b.sum - a.sum);
}
const catOpts = (type, cur, first) => first.map(([v, l]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`).join('') + `<optgroup label="หมวดอื่น">${catTree(type).filter(c => !first.some(f => f[0] === c.id)).map(c => `<option value="${esc(c.id)}"${c.id === cur ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`;
// หน้าจับคู่ชื่อหมวดในหน้าต่างนำเข้า
const mapHTML = (plan, open) => {
  const a = [...plan.names.values()].filter(x => x.how !== 'same').sort((x, y) => (x.to === 'new' ? 0 : 1) - (y.to === 'new' ? 0 : 1) || y.n - x.n); if (!a.length) return '';
  const mk = a.filter(x => x.to === 'new').length;
  return `<details class="more" id="im-map"${open ? ' open' : ''}><summary>จับคู่ชื่อหมวด ${nf0.format(a.length)} ชื่อ${mk ? ` (สร้างใหม่ ${nf0.format(mk)})` : ''} ${icon('chevron-down')}</summary><ul class="mc">${a.map(x => `<li><span><b>${esc(x.name)}</b><small>${TYPES[x.type]} ${nf0.format(x.n)} รายการ</small></span><select data-nm="${esc(x.k)}" aria-label="หมวดของ ${esc(x.name)}">${catOpts(x.type, x.to, [['new', 'สร้างหมวดใหม่ชื่อนี้'], ...(x.def && x.def !== 'new' ? [[x.def, get('cats', x.def).name]] : [])])}</select></li>`).join('')}</ul></details>`;
};
const FIXMAX = 40;
const fixHTML = (sug, fix, all) => {
  if (!sug.length) return ''; const n = sum(sug, g => g.ids.length);
  return `<section class="fixc"><h3>${icon('sparkles')}หมวดที่อาจใส่ผิด ${nf0.format(n)} รายการ</h3><p class="hint">แอพดูจากบันทึกแล้วเสนอหมวดให้ ถ้าไม่เลือก หมวดเดิมจะคงอยู่</p><div class="btns"><button type="button" class="btn sm pri" data-fx="all">ใช้ตามที่เสนอทั้งหมด</button><button type="button" class="btn sm" data-fx="none">คงเดิมทั้งหมด</button></div><ul class="mc">${sug.slice(0, all ? 1e9 : FIXMAX).map((g, i) => `<li class="${fix.has(g.k) ? 'on' : ''}"><span><b>${esc(g.note.slice(0, 80))}</b><small>${nf0.format(g.ids.length)} รายการ · ${money(g.sum, { raw: true })}</small><small class="to">น่าจะเป็น ${esc(get('cats', g.to).name)}</small></span><select data-g="${i}" aria-label="หมวดของ ${esc(g.note.slice(0, 40))}">${catOpts(g.type, fix.get(g.k) || g.from, [[g.from, `คงเดิม: ${get('cats', g.from).name}`], [g.to, `เสนอ: ${get('cats', g.to).name}`]])}</select></li>`).join('')}</ul>${!all && sug.length > FIXMAX ? `<button type="button" class="btn sm" data-fx="more">ดูอีก ${nf0.format(sug.length - FIXMAX)} กลุ่ม</button>` : ''}</section>`;
};
