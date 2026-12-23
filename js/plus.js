// ข้อมูลตัวอย่างกับการเริ่มใช้จริง และตัวช่วยเสริม: ใช้ได้อีกเท่าไร จดซ้ำ แยกหมวด แท็ก
'use strict';

// ---------- ข้อมูลตัวอย่าง ----------
// ของที่ผู้ใช้สร้างเองมีรหัสสุ่มจาก uid() ส่วนของตัวอย่างไม่ใช่ จึงแยกออกจากกันได้
const isMine = id => /^(r-)?[0-9a-f]{20}(-|$)/.test(id);
const mineTx = () => S.meta.sample ? S.txns.filter(t => isMine(t.id) && (!t.debtId || isMine(t.debtId))) : [];
const canSample = () => !S.txns.length && !SY.on();
const demoOn = () => S.meta.demo ?? SHOW_SAMPLE_BUTTON;
async function startSample() {
  if (!canSample()) return toast('มีข้อมูลจริงอยู่แล้ว จึงไม่เปิดข้อมูลตัวอย่างทับ', { bad: true });
  const { theme, year, currency, monthStart, weekStart, pin, demo } = S.meta; await replaceAll(sampleData(), { theme, year, currency, monthStart, weekStart, pin, demo, sample: true, started: today() }); ui.wallet = 'all'; go('overview'); render(true);
}
// ล้างตัวอย่าง เก็บเฉพาะของที่ผู้ใช้สร้างเอง (ถ้าเลือก) หมวดที่แก้ไว้ยังอยู่
async function startReal(keep) {
  const tx = keep ? mineTx() : [], own = s => keep ? S[s].filter(x => isMine(x.id)) : [], recurs = own('recurs'), base = defaultWallets(), need = new Set([...tx, ...recurs].flatMap(t => [t.wid, t.wid2]));
  const old = S.wallets.filter(w => isMine(w.id) ? keep : !base.some(b => b.id === w.id) && need.has(w.id)).map(w => isMine(w.id) ? w : { ...w, init: 0 }), files = new Set(tx.map(t => t.fileId));
  const { mt, sample, nudge, lastBackup, ...meta } = S.meta;
  await replaceAll({ wallets: [...base, ...old], cats: keep ? S.cats : defaultCats(), txns: tx, recurs, budgets: own('budgets'), goals: own('goals'), debts: own('debts'), files: S.files.filter(f => files.has(f.id)) }, { ...meta, sample: false, demo: false, started: today() });
  ui.wallet = 'all'; ui.f = freshFilter(); go('overview'); render(true); try { navigator.storage?.persist?.(); } catch { /* ไม่รองรับ */ }
}
A.startSample = startSample;
A.startReal = async () => {
  const n = mineTx().length, c = await ask('เริ่มใช้งานจริง', n ? `ข้อมูลตัวอย่างจะถูกล้างทั้งหมด คุณลองจดไว้เอง ${n} รายการ จะเก็บไว้ใช้ต่อหรือไม่` : 'ข้อมูลตัวอย่างจะถูกล้างทั้งหมด แล้วเริ่มตั้งกระเป๋าของคุณ', n ? [{ label: 'ล้างทั้งหมด', v: 'all', cls: ' ' }, { label: `เก็บ ${n} รายการ`, v: 'keep' }] : [{ label: 'ล้างแล้วเริ่ม', v: 'all' }]);
  if (!c) return; await startReal(c === 'keep'); if (isBlank()) return setupWallets(); setTimeout(() => toast('พร้อมใช้งานจริงแล้ว ใส่ยอดเงินตั้งต้นได้ที่ “กระเป๋าเงิน”'), 100);
};
// เตือนเมื่อเริ่มจดของตัวเองปนกับตัวอย่าง: ครั้งแรก แล้วทุก 5 รายการ
let nudging = false;
function sampleNudge() {
  if (!S.meta.sample || nudging) return; const n = mineTx().length, last = Math.min(S.meta.nudge || 0, n); if (!n || (last && n < last + 5)) return;
  const open = document.querySelector('dialog[open]'); if (open) { open.addEventListener('close', () => setTimeout(sampleNudge, 60), { once: true }); return; }
  nudging = true; const d = sheet({ title: 'เริ่มใช้งานจริงหรือยัง', cls: 'small', body: `<p>ตอนนี้แอพยังแสดงข้อมูลตัวอย่างอยู่ ${n > 1 ? `${n} รายการที่คุณจดเอง` : 'รายการที่คุณเพิ่งจด'}จึงปนอยู่กับตัวเลขสมมติ</p>`, foot: `<button class="btn" id="nd-no">ยังลองอยู่</button><button class="btn pri" id="nd-ok">ล้างตัวอย่าง เก็บที่ฉันจด</button>`, onClose: () => { nudging = false; if (S.meta.sample) setMeta({ nudge: n }); } });
  $('#nd-no', d).onclick = () => d.close(); $('#nd-ok', d).onclick = async () => { await startReal(true); d.close(); toast('ล้างตัวอย่างแล้ว จากนี้เป็นข้อมูลจริงของคุณ'); };
}
C.demo = () => setMeta({ demo: !demoOn() });
A.demoOff = () => setMeta({ demo: false }, 'ซ่อนแล้ว เปิดใหม่ได้ที่หน้าตั้งค่า');
const demoInvite = () => demoOn() && !S.meta.sample && canSample() ? `<div class="note-bar">${icon('sparkles')}<span>อยากเห็นหน้าตาตอนมีข้อมูลไหม ลองเล่นกับตัวอย่างก่อนได้</span><button data-act="startSample">ลองด้วยข้อมูลตัวอย่าง</button><button class="gh" data-act="demoOff" aria-label="ซ่อนปุ่มข้อมูลตัวอย่าง">${icon('x')}</button></div>` : '';
const sampleCard = () => card('ข้อมูลตัวอย่าง', `<label class="tog"><input type="checkbox" data-ch="demo"${demoOn() ? ' checked' : ''}><i></i><span>แสดงปุ่ม “ลองด้วยข้อมูลตัวอย่าง”<small>ขึ้นเฉพาะตอนที่ยังไม่มีรายการ ปิดเองเมื่อเริ่มใช้จริง</small></span></label><p class="mut">${S.meta.sample ? 'ตอนนี้กำลังแสดงข้อมูลตัวอย่าง' : canSample() ? 'ยังไม่มีรายการในเครื่องนี้' : 'มีข้อมูลจริงอยู่แล้ว จึงเปิดตัวอย่างทับไม่ได้ ข้อมูลของคุณปลอดภัย'}</p>${S.meta.sample ? `<div class="btns"><button class="btn pri" data-act="startReal">ล้างตัวอย่าง เริ่มใช้จริง</button></div>` : demoOn() && canSample() ? `<div class="btns"><button class="btn" data-act="startSample">${icon('sparkles')}ลองด้วยข้อมูลตัวอย่าง</button></div>` : ''}`);

// ---------- ใช้ได้อีกเท่าไรจนจบรอบ ----------
// รับแล้ว + จะรับ − จ่ายแล้ว − บิลที่ยังไม่ถึง − ที่อยากให้เหลือเก็บ แล้วหารวันที่เหลือ (นับวันนี้ด้วย)
function spendable() {
  const p = period('month'), T = today(), t = totals(txIn(p)), up = { income: 0, expense: 0 };
  for (const r of S.recurs) { if (r.type === 'transfer') continue; for (let k = r.n || 0, g = 0; g < 400; k++, g++) { const d = occ(r, k); if (r.off || d > p.to || (r.end && d > r.end)) break; if (d >= p.from) up[r.type] += r.amt; } }
  const keep = S.meta.keep || 0, left = diffDays(T, p.to) + 1, td = totals(txIn({ from: T, to: T })).exp, free = t.inc + up.income - t.exp - up.expense - keep;
  return { p, t, up, keep, left, free, daily: Math.floor((free + td) / left / 100) * 100, spent: td, has: t.inc + up.income > 0 };
}
function spendCard() {
  const s = spendable(), end = fDate(s.p.to), btn = `<button class="btn sm" data-act="keep">${icon('piggy-bank')}${s.keep ? 'แก้ยอดเก็บ' : 'ตั้งยอดเก็บ'}</button>`;
  if (!s.has) return card('ใช้ได้อีกวันละเท่าไร', empty('calendar-clock', 'ยังไม่มีรายรับของเดือนนี้', 'จดรายรับ หรือตั้งเงินเดือนเป็นรายการประจำ แล้วแอพจะบอกว่าใช้ได้วันละเท่าไรจนถึงสิ้นเดือน', addBtn('add', 'จดรายรับ', 'data-type="income"')));
  const row = (l, v, c = '') => `<tr><td>${l}</td><td class="n ${c}">${v}</td></tr>`;
  return card(s.free + s.spent > 0 ? `วันนี้ใช้ได้ ${moneyR(s.daily)}` : 'ใช้เกินที่มีในเดือนนี้', `<table class="fxt"><tbody>${row('รับแล้ว', moneyR(s.t.inc))}${s.up.income ? row('รายรับประจำที่จะเข้า', moneyR(s.up.income, { sign: true })) : ''}${row('จ่ายแล้ว', moneyR(-s.t.exp))}${s.up.expense ? row('บิลประจำที่ยังไม่ถึง', moneyR(-s.up.expense)) : ''}${s.keep ? row('อยากให้เหลือเก็บ', moneyR(-s.keep)) : ''}${row(`<b>ใช้ได้อีกถึง ${end}</b>`, `<b>${moneyR(s.free)}</b>`, s.free < 0 ? 'ex' : '')}</tbody></table><p class="mut">${s.free + s.spent > 0 ? `วันนี้ใช้ไปแล้ว ${moneyR(s.spent)} · เหลือ ${s.left} วัน` : `เกินอยู่ ${moneyR(-s.free)} ลองดูว่ารายจ่ายไหนเลื่อนได้`}</p>`, { act: btn, sub: s.keep ? 'วันละเท่านี้ แล้วจะเหลือเก็บตามที่ตั้งไว้' : 'วันละเท่านี้ แล้วสิ้นเดือนจะไม่ติดลบ' });
}
A.keep = () => formSheet({ title: 'อยากให้เหลือเก็บเดือนละ', body: amtField('amt', S.meta.keep || 0, 'จำนวนเงิน') + '<p class="hint">แอพจะหักยอดนี้ออกก่อนบอกว่าใช้ได้วันละเท่าไร ใส่ 0 ถ้าไม่ต้องการ</p>', onSave: d => { const raw = val(d, 'amt').trim(), v = raw ? parseAmount(raw) : 0; if (v == null || v < 0) return bad(d, 'amt', 'จำนวนเงินไม่ถูกต้อง'); return setMeta({ keep: v }, 'บันทึกแล้ว'); } });

// ---------- จดซ้ำแตะเดียว ----------
// รายการที่ข้อความ ยอด กระเป๋า และหมวดเหมือนกัน 3 ครั้งขึ้นไปใน 60 วัน
const repeats = () => cached('repeats', () => {
  const from = addDays(today(), -60), m = new Map();
  for (const t of sorted()) { if (t.date < from) break; if (t.type === 'transfer' || !t.note || t.debtId || t.recurId || t.fx || t.grp || t.impId || walOf(t.wid).off) continue; const k = [t.type, t.note, t.amt, t.wid, t.cid].join('|'), e = m.get(k); e ? e.n++ : m.set(k, { t, n: 1 }); }
  return [...m.values()].filter(e => e.n >= 3).sort((a, b) => b.n - a.n).slice(0, 5).map(e => e.t);
});
const repeatBar = () => { const l = repeats(); return l.length ? `<div class="quick-p again"><small>จดซ้ำ</small>${l.map(t => `<button data-act="again" data-id="${esc(t.id)}" aria-label="จด ${esc(t.note)} ${num(t.amt)} อีกครั้ง">${icon('plus')}${esc(t.note.slice(0, 24))} ${num(t.amt)}</button>`).join('')}</div>` : ''; };
A.again = el => { const t = get('txns', el.dataset.id), now = Date.now(); if (t) return commit([up('txns', { id: uid(), type: t.type, amt: t.amt, date: today(), wid: t.wid, wid2: null, cid: t.cid, note: t.note, noReport: !!t.noReport, fileId: null, created: now, updated: now })], `จดแล้ว ${t.note} ${money(t.amt, { raw: true })}`); };

// ---------- แยกบิลหนึ่งใบเป็นหลายหมวด ----------
// คืน [{ cid, a }] ผลรวมเท่ากับ total เสมอ หรือ null เมื่อยกเลิก
function splitSheet({ total, type, cid, unit, parts }) {
  return new Promise(ok => {
    let out = null; const P = (parts || [{ cid: cid || null, a: total }, { cid: null, a: 0 }]).map(x => ({ ...x }));
    const d = sheet({ title: 'แยกหลายหมวด', body: `<p>ยอดรวม <b>${num(total)} ${unit}</b> แบ่งแต่ละส่วนให้ครบ</p><div id="sp-l"></div><button type="button" class="btn sm" id="sp-add">${icon('plus')}เพิ่มหมวด</button><p id="sp-m" class="hint" role="status"></p>`, foot: `<button class="btn pri" id="sp-ok">${icon('check')}ใช้แบบนี้</button>`, onClose: () => ok(out) });
    const rest = () => total - sum(P, x => x.a), msg = () => { const r = rest(); $('#sp-m', d).textContent = r > 0 ? `ยังเหลืออีก ${num(r)} ${unit}` : r < 0 ? `เกินไป ${num(-r)} ${unit}` : 'ครบพอดี'; $('#sp-m', d).className = r ? 'hint late' : 'hint'; };
    const draw = () => {
      $('#sp-l', d).innerHTML = P.map((x, i) => { const c = get('cats', x.cid); return `<div class="sp"><button type="button" class="btn left" data-c="${i}">${c ? bubble(c, 's') + `<span class="grow">${esc(c.name)}</span>` : '<span class="grow">เลือกหมวด</span>'}${icon('chevron-right')}</button><input data-a="${i}" inputmode="decimal" autocomplete="off" aria-label="ยอดส่วนที่ ${i + 1}" placeholder="0" value="${x.a ? num(x.a) : ''}"><button type="button" class="ib" data-x="${i}" aria-label="ลบส่วนที่ ${i + 1}"${P.length < 3 ? ' disabled' : ''}>${icon('x')}</button></div>`; }).join(''); msg();
      $$('[data-c]', d).forEach(b => b.onclick = async () => { const id = await pickCat({ type, cur: P[b.dataset.c].cid }); if (id) { P[b.dataset.c].cid = id; draw(); } });
      $$('[data-x]', d).forEach(b => b.onclick = () => { P.splice(+b.dataset.x, 1); draw(); });
      // ส่วนแรกเป็นตัวรับยอดที่เหลือ จนกว่าผู้ใช้จะแก้เอง
      $$('[data-a]', d).forEach(e => e.oninput = () => { const i = +e.dataset.a, v = calc(e.value) || 0; P[i].a = v; if (i) { if (!P[0].own) { P[0].a = Math.max(0, total - sum(P.slice(1), x => x.a)); $('[data-a="0"]', d).value = P[0].a ? num(P[0].a) : ''; } } else P[0].own = true; msg(); });
    }; draw();
    $('#sp-add', d).onclick = () => { P.push({ cid: null, a: Math.max(0, rest()) }); draw(); };
    $('#sp-ok', d).onclick = () => { const L = P.filter(x => x.a > 0); if (rest()) return toast('ยอดแต่ละส่วนรวมกันยังไม่เท่ายอดบิล', { bad: true }); if (L.length < 2) return toast('แบ่งอย่างน้อยสองส่วน', { bad: true }); if (L.some(x => !x.cid)) return toast('เลือกหมวดให้ครบทุกส่วน', { bad: true }); out = L.map(({ cid, a }) => ({ cid, a })); d.close(); };
  });
}

// ---------- แท็กและทริป ----------
const tagsOf = note => [...new Set((note || '').match(/#[^\s#,]+/g) || [])];
const tagSums = list => { const m = new Map(); for (const t of list) for (const g of tagsOf(t.note)) { const e = m.get(g) || { g, n: 0, exp: 0, inc: 0 }; e.n++; e[t.type === 'income' ? 'inc' : 'exp'] += t.amt; m.set(g, e); } return [...m.values()].sort((a, b) => b.exp + b.inc - a.exp - a.inc); };
const tagCard = (list, label) => { const a = tagSums(list).slice(0, 12); return a.length ? card('แท็กและทริป', `<div class="rows">${a.map(x => `<button class="row" data-act="tag" data-id="${esc(x.g)}">${bubble({ icon: 'tag', color: 6 })}<span class="grow"><b>${esc(x.g)}</b><small>${x.n} รายการ</small></span><b class="n ${x.exp ? 'ex' : 'in'}">${money(x.exp || x.inc)}</b></button>`).join('')}</div>`, { sub: `${label} · แตะเพื่อดูทุกช่วงเวลา` }) : ''; };
A.tag = el => { ui.f = { ...freshFilter(), kind: 'all', q: el.dataset.id }; go('list'); };
