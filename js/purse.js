// ช่วยมือใหม่ที่มีหลายกระเป๋า: ตั้งกระเป๋าครั้งแรก จ่ายบิลบัตร และกันการนับบิลบัตรซ้ำ
'use strict';

// ---------- ตั้งกระเป๋าครั้งแรก ----------
// กระเป๋าสำเร็จรูปมีรหัสคงที่ ถ้าตั้งเหมือนกันสองเครื่องแล้วเปิดซิงก์ จะรวมเป็นใบเดียว
const PRESET = [
  ['cash', 'เงินสด', 'เงินในกระเป๋าสตางค์', [['w-cash', 'เงินสด']]],
  ['bank', 'บัญชีธนาคาร', 'เลือกได้หลายบัญชี', [['w-bank', 'บัญชีธนาคาร'], ['w-kbank', 'กสิกรไทย'], ['w-scb', 'ไทยพาณิชย์'], ['w-bbl', 'กรุงเทพ'], ['w-ktb', 'กรุงไทย'], ['w-bay', 'กรุงศรี'], ['w-ttb', 'ทีทีบี'], ['w-gsb', 'ออมสิน'], ['w-baac', 'ธ.ก.ส.']]],
  ['credit', 'บัตรเครดิต', 'รูดก่อน จ่ายทีหลัง', [['w-credit', 'บัตรเครดิต'], ['w-credit2', 'บัตรเครดิตใบที่ 2']]],
  ['ewallet', 'วอลเล็ตในมือถือ', 'เติมเงินไว้ใช้', [['w-true', 'ทรูมันนี่'], ['w-paotang', 'เป๋าตัง'], ['w-shopee', 'ช้อปปี้เพย์'], ['w-line', 'ไลน์เพย์']]],
  ['saving', 'เงินออม', 'แยกไว้ไม่เผลอใช้', [['w-save', 'เงินออม']]],
];
// ใช้ได้เฉพาะตอนที่ยังไม่มีอะไรเลย และกระเป๋ายังเป็นชุดตั้งต้นที่ไม่เคยแก้ ข้อมูลของคนที่ใช้อยู่แล้วจึงไม่ถูกแตะ
const isBlank = () => canSample() && !S.meta.sample && canon([...S.wallets].sort((a, b) => a.order - b.order)) === canon(defaultWallets()) && ['recurs', 'debts', 'goals', 'budgets'].every(s => !S[s].length);
function setupWallets() {
  if (!isBlank()) return; const on = new Map([['w-cash', {}], ['w-bank', {}]]), all = PRESET.flatMap(([kind, , , l]) => l.map(([id, name]) => ({ id, name, kind })));
  const d = sheet({ title: 'เงินของคุณอยู่ที่ไหนบ้าง', cls: 'setup', body: '<div id="su"></div>', foot: '<button class="btn" id="su-skip"></button><button class="btn pri" id="su-ok"></button>' }), box = $('#su', d), skip = $('#su-skip', d), okb = $('#su-ok', d); let step = 1;
  const picked = () => all.filter(w => on.has(w.id));
  const draw = () => {
    if (step === 1) {
      box.innerHTML = `<p>แตะเลือกเท่าที่ใช้บ่อย แอพจะสร้างกระเป๋าให้ เพิ่มหรือแก้ทีหลังได้</p>${PRESET.map(([kind, l, s, a]) => `<fieldset><legend>${icon(KINDS[kind][1])}<b>${l}</b><small>${s}</small></legend><div class="chips">${a.map(([id, n]) => `<button type="button" class="chip" data-w="${id}" aria-pressed="${on.has(id)}">${on.has(id) ? icon('check') : ''}${n}</button>`).join('')}</div></fieldset>`).join('')}<button type="button" class="btn left" id="su-other">${icon('cloud')}<span class="grow">ใช้แอพนี้ในเครื่องอื่นอยู่แล้ว</span>${icon('chevron-right')}</button>`;
      $$('[data-w]', box).forEach(b => b.onclick = () => { const id = b.dataset.w; on.has(id) ? on.delete(id) : on.set(id, {}); const y = $('.sb', d).scrollTop; draw(); $('.sb', d).scrollTop = y; $(`[data-w="${id}"]`, box).focus({ preventScroll: true }); });
      $('#su-other', box).onclick = () => { d.close(); go('data'); toast(GD.can() ? 'กด “เปิดซิงก์” ด้วยบัญชี Google เดิม หรือกู้คืนจากไฟล์สำรอง' : 'กู้คืนจากไฟล์สำรองของเครื่องเดิมได้ที่หน้านี้'); };
      skip.textContent = 'ข้าม'; okb.innerHTML = `ต่อไป${icon('chevron-right')}`; okb.disabled = !on.size;
    } else {
      box.innerHTML = `<p>ใส่ยอดตอนนี้ เพื่อให้ตัวเลขในแอพตรงกับเงินจริง ไม่รู้ยอดให้เว้นว่างไว้</p>${picked().map(w => { const x = on.get(w.id), c = w.kind === 'credit'; return `<div class="su-w">${bubble({ icon: KINDS[w.kind][1], color: KCOL[w.kind] })}<label class="fld"><span>ชื่อ</span><span class="cx"><input data-n="${w.id}" maxlength="60" value="${esc(x.name ?? w.name)}" placeholder=" ">${clearBtn(1)}</span></label><label class="fld"><span>${c ? 'ยอดค้างที่ต้องจ่าย' : 'มีเงินอยู่'}</span><span class="cx"><input data-b="${w.id}" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(x.bal || '')}">${clearBtn(1)}</span></label></div>`; }).join('')}${picked().some(w => w.kind === 'credit') ? '<p class="hint">ยอดค้างบัตรจะแสดงเป็นติดลบ เพราะเป็นเงินที่ยังต้องจ่าย</p>' : ''}`;
      $$('[data-n]', box).forEach(e => e.oninput = () => { on.get(e.dataset.n).name = e.value; }); $$('[data-b]', box).forEach(e => e.oninput = () => { on.get(e.dataset.b).bal = e.value; });
      skip.textContent = 'ย้อนกลับ'; okb.innerHTML = icon('check') + 'เริ่มใช้งาน'; okb.disabled = false;
    }
  }; draw();
  skip.onclick = () => { if (step === 1) return d.close(); step = 1; draw(); };
  okb.onclick = async () => {
    if (step === 1) { step = 2; draw(); $('.sb', d).scrollTop = 0; return; }
    const out = []; // เวลาแก้ของกระเป๋าชุดนี้ต่ำกว่าการแก้จริงเสมอ และเครื่องที่ตั้งก่อนได้ค่าสูงกว่า เปิดซิงก์เครื่องที่สองจึงไม่ทับยอดของเครื่องแรก
    const mt = Math.floor((4e12 - Date.now()) / 1e3);
    for (const w of picked()) { const x = on.get(w.id), raw = (x.bal || '').trim(), v = raw ? parseAmount(raw) : 0; if (v == null) { toast('ยอดเงินไม่ถูกต้อง', { bad: true }); return $(`[data-b="${w.id}"]`, box).focus(); } out.push({ id: w.id, name: (x.name ?? w.name).trim() || w.name, kind: w.kind, icon: KINDS[w.kind][1], color: KCOL[w.kind], init: w.kind === 'credit' ? -Math.abs(v) : v, inTotal: true, order: out.length, mt }); }
    if (!isBlank()) return d.close(); okb.disabled = true;
    try { await replaceAll({ wallets: out, cats: S.cats }, S.meta); } catch { okb.disabled = false; return toast('บันทึกไม่สำเร็จ ลองอีกครั้ง', { bad: true }); }
    ui.wallet = 'all'; d.close(); render(true); toast(`สร้างให้แล้ว ${out.length} กระเป๋า ลองจดรายการแรกได้เลย`);
  };
}
const KCOL = { cash: 5, bank: 0, credit: 6, ewallet: 1, saving: 4 };
A.setupWallets = setupWallets;

// ---------- จ่ายบิลบัตร ----------
const cards = () => wallets().filter(w => w.kind === 'credit'), owed = id => Math.max(0, -(balances().get(id) || 0));
const payFrom = () => { const l = get('wallets', lastWallet()); return (l && l.kind !== 'credit' && l.kind !== 'cash' ? l : kindWallet('bank')) || wallets().find(w => w.kind !== 'credit') || null; };
// รอบบิลของบัตร ณ วันที่ at  null = ยังไม่ได้ตั้งวันครบทั้งสองช่อง ไม่ใช่บัตร หรืออยู่ในกรุ
// วันที่เกินจำนวนวันของเดือนใช้วันสุดท้ายของเดือน  รายการวันเดียวกับวันตัดรอบอยู่ในบิลนั้น
const domIn = (first, day) => { const last = addDays(addMonths(first, 1), -1), d = addDays(first, day - 1); return d < last ? d : last; };
function cardCycle(w, at = today()) {
  if (w?.kind !== 'credit' || w.off || !w.cut || !w.due) return null;
  let m = at.slice(0, 8) + '01'; if (domIn(m, w.cut) > at) m = addMonths(m, -1);
  const lastCut = domIn(m, w.cut), d0 = domIn(m, w.due), due = d0 > lastCut ? d0 : domIn(addMonths(m, 1), w.due), debt = day => Math.max(0, -(balances(day).get(w.id) || 0));
  const stmt = debt(lastCut), paid = sum(S.txns, t => t.type === 'transfer' && t.wid2 === w.id && t.date > lastCut && t.date <= at ? t.amt : 0), left = Math.max(0, stmt - paid);
  return { lastCut, due, stmt, paid, left, current: Math.max(0, debt(at) - left), state: !left ? 'paid' : at > due ? 'late' : 'open' };
}
// บิลบัตรที่ต้องเตือน: ยังค้าง และครบกำหนดใน days วันหรือเลยแล้ว  ข้ามใบที่มีรายการประจำโอนเข้าบัตรก่อนครบกำหนดของรอบนี้ เพราะแถวนั้นเตือนอยู่แล้ว
const cardDue = (days = 14) => cards().map(w => ({ w, c: cardCycle(w) })).filter(({ w, c }) => c?.left && c.due <= addDays(today(), days) && !S.recurs.some(r => { const d = r.type === 'transfer' && r.wid2 === w.id && nextOf(r); return d && d > c.lastCut && d <= c.due; })).map(x => ({ ...x, d: x.c.due }));
// บรรทัดใต้บัตรในหน้ากระเป๋าเงิน
const cycLine = w => {
  const c = cardCycle(w); if (!c) return `<button class="cyc-set" data-act="wallet" data-id="${esc(w.id)}">ตั้งวันตัดรอบ</button>`;
  return `<p class="cyc${c.state === 'late' ? ' late' : ''}">${c.state === 'paid' ? (c.stmt ? 'บิลรอบนี้จ่ายครบแล้ว' : 'บิลรอบนี้ไม่มียอดค้าง') : c.state === 'late' ? `เลยกำหนด ${diffDays(c.due, today())} วัน · ค้าง ${money(c.left)}` : `ครบกำหนด ${fDate(c.due)} · ค้างตามบิล ${money(c.left)}`}</p>`;
};
A.payCard = el => {
  const c = get('wallets', el.dataset.id), src = wallets().filter(w => w.kind !== 'credit'), due = owed(c.id), left = cardCycle(c)?.left || 0; if (!src.length) return toast('เพิ่มกระเป๋าเงินสดหรือธนาคารก่อน เพื่อใช้จ่ายบิล', { bad: true });
  return formSheet({
    title: `จ่ายบิล ${c.name}`, body: amtField('amt', left || due, 'จ่ายเท่าไร') + (left ? `<p class="hint">ค้างตามบิล ${money(left, { raw: true })} · ยอดค้างทั้งหมดในแอพ ${money(due, { raw: true })} จ่ายบางส่วนก็ได้</p>` : due ? `<p class="hint">ยอดค้างในแอพ ${money(due, { raw: true })} จ่ายบางส่วนก็ได้</p>` : '<p class="hint">ในแอพไม่มียอดค้างของบัตรนี้ ใส่ยอดตามบิลได้</p>') + field('จ่ายจาก', `<select name="wid">${opts(src.map(w => [w.id, w.name]), payFrom()?.id)}</select>`) + field('วันที่', dateInput({ name: 'date', value: today(), label: 'วันที่' })) + `<p class="hint">${icon('circle-check')}บันทึกเป็นการโอนเข้าบัตร ไม่นับเป็นรายจ่ายอีก เพราะนับไปแล้วตอนรูด</p>`,
    onSave: d => { const amt = parseAmount(val(d, 'amt')), date = val(d, 'date'); if (!amt || amt < 0) return bad(d, 'amt', 'ใส่จำนวนเงินก่อน'); if (!isISO(date)) return bad(d, 'date', 'ใส่วันที่ก่อน'); return commit([up('txns', billTx({ amt, date, wid: val(d, 'wid'), wid2: c.id, note: `จ่ายบิล ${c.name}` }))], `จ่ายบิล ${c.name} แล้ว ${money(amt, { raw: true })}`); },
  });
};
const billTx = o => ({ id: uid(), type: 'transfer', cid: null, noReport: false, fileId: null, created: Date.now(), updated: Date.now(), ...o });
const payBtn = w => `<button class="btn sm${owed(w.id) ? ' pri' : ''}" data-act="payCard" data-id="${esc(w.id)}">${icon('credit-card')}จ่ายบิลบัตร</button>`;
const cycBar = c => `<span class="grow">${c.left ? `ยอดตามบิลที่ยังค้าง <b>${money(c.left)}</b>` : c.stmt ? 'บิลรอบนี้จ่ายครบแล้ว' : 'บิลรอบนี้ไม่มียอดค้าง'} <small>(ตัดรอบ ${fDate(c.lastCut)})</small><small class="ln${c.state === 'late' ? ' late' : ''}">ครบกำหนด ${fDate(c.due)}${c.left ? ` · ${inDays(c.due)}` : ''}</small><small class="ln">รอบนี้ที่ยังไม่ตัด ${money(c.current)}</small></span>`;
const cardBar = () => { const w = get('wallets', ui.wallet), c = cardCycle(w); return w?.kind === 'credit' ? `<div class="card flat cbar">${c ? cycBar(c) : `<span class="grow">${owed(w.id) ? `ยอดค้างที่ต้องจ่าย <b>${money(owed(w.id))}</b>` : 'ไม่มียอดค้าง'}</span>`}${payBtn(w)}</div>` : ''; };

// ---------- กันการนับบิลบัตรซ้ำ ----------
// จับเฉพาะข้อความที่เป็นการจ่ายบิลบัตรล้วนๆ เช่น “จ่ายบัตร KTC เดือน ธ.ค.” ไม่จับ “บัตรคอนเสิร์ต” หรือ “ค่าธรรมเนียมบัตรเครดิต”
const ISSUER = 'ktc|citi|uob|aeon|amex|visa|master(?:card)?|jcb|first ?choice|เฟิร์สช้อยส์|อิออน|ยูโอบี|ธนาคาร|กรุงศรี|กรุงเทพ|กสิกร(?:ไทย)?|ไทยพาณิชย์|กรุงไทย|ทีทีบี|ออมสิน|kbank|scb|ktb|bbl|bay|ttb|tmb|gsb';
function isCardBill(note) {
  const s = note.toLowerCase().replace(/#\S+/g, ' '), m = s.match(/^\s*(?:(?:จ่าย|ชำระ|โอนจ่าย|ปิด)\s*(?:เงิน)?\s*(?:ค่า|บิล|หนี้|ยอด)*|(?:ค่า|บิล|หนี้|ยอด)+)\s*(บัตร\s*(?:เครดิต)?|เครดิตการ์ด|เครดิต|credit\s*card)(.*)$/) || s.match(/^\s*(บัตรเครดิต|credit\s*card)(.*)$/);
  const named = cards().some(w => new RegExp(`^\\s*(?:จ่าย|ชำระ)?\\s*(?:บิล|หนี้)\\s*${rx(w.name.toLowerCase())}\\s*$`).test(s)); if (!m) return named;
  let r = m[2]; for (const w of cards()) r = r.replace(w.name.toLowerCase().replace(/^บัตร(เครดิต)?\s*/, '') || '\0', ' ');
  return named || !r.replace(new RegExp(ISSUER, 'g'), ' ').replace(new RegExp([...MONTH, ...MON].map(rx).join('|'), 'g'), ' ').replace(/ใบที่|เดือนนี้|เดือนก่อน|เดือนที่แล้ว|เดือน|งวด|รอบ|เต็มจำนวน|ขั้นต่ำ|บางส่วน|[\d\s./()-]/g, '');
}
// ถามก่อนบันทึก คืน null = ยกเลิก, { keep: true } = เป็นรายจ่ายตามเดิม, { wid, wid2, ops } = เปลี่ยนเป็นโอน
async function billGuard({ note, amt, wid, raw = '' }, ops = []) {
  const said = store.get('billKeep') || 0; if (said >= 2 || !(isCardBill(note) || isCardBill(raw))) return { keep: true };
  const made = ops.find(o => o.s === 'wallets')?.v; // หลายบิลในบรรทัดเดียว ใช้กระเป๋าบัตรใบที่เพิ่งสร้าง
  const cs = cards(), low = `${note} ${raw}`.toLowerCase(), hit = cs.filter(w => low.includes(w.name.toLowerCase().replace(/^บัตร(เครดิต)?\s*/, '') || '\0'));
  const c = await ask('จ่ายบิลบัตรเครดิตใช่ไหม', `ของที่รูดบัตรนับเป็นรายจ่ายไปแล้วตอนจด ถ้าจดบิลเป็นรายจ่ายอีกจะนับซ้ำ จึงควรบันทึกเป็นการโอนเข้าบัตร ${cs.length ? '' : 'แอพจะสร้างกระเป๋าบัตรเครดิตให้ '}แต่ถ้าคุณไม่ได้จดตอนรูด ให้บันทึกเป็นรายจ่าย`, [{ label: 'เป็นรายจ่าย', v: 'exp', cls: ' ' }, { label: 'โอนเข้าบัตร', v: 'tr' }]);
  if (!c) return null; if (c === 'exp') { store.set('billKeep', said + 1); return { keep: true }; }
  const one = hit.length === 1 ? hit[0] : cs.length === 1 ? cs[0] : null, at = get('wallets', wid), src = at && at.kind !== 'credit' ? at.id : payFrom()?.id; // เลือกกระเป๋าบัตรค้างไว้: บัตรจ่ายบิลตัวเองไม่ได้
  if (!src) return { keep: true };
  if (one) return { wid: src, wid2: one.id, ops: [] };
  if (cs.length) { const id = await pickWallet({ title: 'จ่ายบิลบัตรใบไหน', only: 'credit' }); return id ? { wid: src, wid2: id, ops: [] } : null; }
  // ยังไม่มีกระเป๋าบัตร: ยอดบิลคือของที่รูดไว้ก่อนหน้า จึงตั้งต้นติดลบเท่ายอดบิล จ่ายแล้วเหลือศูนย์พอดี
  if (made) { made.init -= amt; return { wid: src, wid2: made.id, ops: [] }; }
  const w = { id: uid(), name: 'บัตรเครดิต', kind: 'credit', icon: KINDS.credit[1], color: KCOL.credit, init: -amt, inTotal: true, order: S.wallets.length }; return { wid: src, wid2: w.id, ops: [up('wallets', w)] };
}
