// รอเบิกคืน: รายจ่ายที่สำรองจ่ายแทนคนอื่น จำด้วยแท็กในบันทึก (#รอเบิก แล้วเปลี่ยนเป็น #เบิกแล้ว) จึงไม่มีช่องข้อมูลใหม่
'use strict';
const WAIT = '#รอเบิก', DONE = '#เบิกแล้ว';
// ต้องเป็นแท็กทั้งคำ ตัวคั่นแท็กเหมือน tagsOf ใน js/plus.js
const hasTag = (note, tag) => (note || '').includes('#') && tagsOf(note).some(g => g.toLowerCase() === tag);
// เอาแท็กออกโดยเหลือช่องว่างระหว่างคำไม่เกินหนึ่งช่อง ไม่มีแท็กนี้ คืนข้อความเดิมทุกตัว
const dropTag = (note, tag) => !hasTag(note, tag) ? note || '' : note.replace(new RegExp(`(?:\\s*${tag}(?=[\\s#,]|$))+\\s*`, 'gi'), (m, at) => at && at + m.length < note.length && note[at + m.length] !== ',' && /^\s|\s$/.test(m) ? ' ' : '');
const addTag = (note, tag) => hasTag(note, tag) ? note : `${(note || '').trimEnd()} ${tag}`.trimStart();
const swapTag = note => addTag(dropTag(note, WAIT), DONE);
const showNote = note => dropTag(dropTag(note, WAIT), DONE);
const freshNote = note => dropTag(note, DONE); // ใช้ตอนจดซ้ำจากรายการเดิม รายการใหม่ยังไม่ได้เบิก

// รายจ่ายที่รอเบิก เก่าก่อน  days = จำนวนวันของรายการที่เก่าที่สุด
const claims = () => cached('claims', () => { const list = sorted().filter(t => t.type === 'expense' && hasTag(t.note, WAIT)).reverse(); return { list, n: list.length, sum: sum(list, t => t.amt), days: list.length ? Math.max(0, diffDays(list[0].date, today())) : 0 }; });
const claimed = () => cached('claimed', () => sorted().filter(t => t.type === 'expense' && hasTag(t.note, DONE) && !hasTag(t.note, WAIT)));
// ได้เงินคืน: รายรับหนึ่งรายการ และเปลี่ยนแท็กเฉพาะรายการที่เลือก
function claimOps(ids, { amt, wid, date }) {
  const l = claims().list.filter(t => ids.includes(t.id)), now = Date.now(), c = get('cats', 'refund'); if (!l.length) return [];
  return [up('txns', { id: uid(), type: 'income', amt, date, wid, wid2: null, cid: c?.type === 'income' && !offCat(c) ? 'refund' : 'otherin', note: `ได้เงินเบิกคืน ${l.length} รายการ`, noReport: false, fileId: null, created: now, updated: now }),
    ...l.map(t => up('txns', { ...t, note: swapTag(t.note), updated: now }))];
}
const claimGap = (got, want) => got === want ? '' : `${got < want ? 'น้อยกว่า' : 'มากกว่า'}ยอดที่เลือก ${money(Math.abs(want - got), { raw: true })} จะบันทึกตามยอดที่ใส่`;

// ---------- หน้ารอเบิก ----------
const claimSel = new Set(); let claimTab = 'wait', claimMax = 100;
const claimAge = d => { const n = diffDays(d, today()); return n > 0 ? `ผ่านมา ${nf0.format(n)} วัน` : inDays(d); };
const claimRow = wait => t => {
  const c = catOf(t), name = showNote(t.note) || c.name;
  return `<li>${wait ? `<label class="pick"><input type="checkbox" id="cl-${esc(t.id)}" value="${esc(t.id)}" data-ch="claimPick"${claimSel.has(t.id) ? ' checked' : ''} aria-label="เลือก ${esc(name)}"></label>` : ''}<button class="row aw" data-act="tx" data-id="${esc(t.id)}">${bubble(c)}<span class="grow"><b>${esc(name)}</b><small>${fDate(t.date, { year: true })} · ${esc(c.name)}</small></span><span class="n"><b>${money(t.amt)}</b>${wait ? `<small>${claimAge(t.date)}</small>` : ''}</span></button></li>`;
};
const CLAIM_WHY = 'รายงานนับรายจ่ายที่รอเบิกเป็นรายจ่ายตามปกติ และนับเงินที่ได้คืนเป็นรายรับหมวดคืนเงิน';
function claimsPage() {
  const { list, n, sum: all, days } = claims(), old = claimed(), wait = claimTab !== 'done'; for (const i of claimSel) if (!list.some(t => t.id === i)) claimSel.delete(i);
  const on = list.filter(t => claimSel.has(t.id)), rows = (l, f) => `<div class="card flat"><ul class="clm">${l.map(f).join('')}</ul></div>`;
  const body = wait
    ? n ? `<div class="tools"><p class="mut grow">ติ๊กรายการที่ได้เงินคืนแล้ว หรือแตะรายการเพื่อแก้ไข</p><button class="btn sm" data-act="claimAll">${on.length === n ? 'ไม่เลือกทั้งหมด' : 'เลือกทั้งหมด'}</button></div>${rows(list, claimRow(true))}<div class="selbar"><span class="grow">เลือก ${nf0.format(on.length)} รายการ <b>${money(sum(on, t => t.amt))}</b></span><button class="btn" data-act="claimGot"${on.length ? '' : ' disabled'}>${icon('check')}ได้เงินคืนแล้ว</button></div>`
      : `<div class="card">${empty('hand-coins', 'ไม่มีรายการรอเบิก', 'จ่ายแทนบริษัทหรือคนอื่นไปก่อน ให้เปิดสวิตช์ “รอเบิกคืน” ตอนจดรายจ่าย หรือพิมพ์ #รอเบิก ในช่องจดเร็ว เช่น “ค่าแท็กซี่ไปลูกค้า 250 #รอเบิก”', addBtn('add', 'จดรายจ่าย'))}</div>`
    : old.length ? rows(old.slice(0, claimMax), claimRow(false)) + (old.length > claimMax ? `<button class="btn mid" data-act="claimMore">แสดงเพิ่ม (เหลือ ${nf0.format(old.length - claimMax)} รายการ)</button>` : '')
      : `<div class="card">${empty('circle-check', 'ยังไม่มีรายการที่เบิกแล้ว', 'เมื่อกด “ได้เงินคืนแล้ว” รายการจะย้ายมาอยู่ที่นี่')}</div>`;
  return { html: head('รอเบิก') + sampleBar() + `<div class="stats two-s"><div><span>ยอดรอเบิกทั้งหมด</span><b class="ex">${money(all)}</b></div><div><span>จำนวน</span><b>${nf0.format(n)} รายการ</b>${n ? `<small>เก่าสุด ${claimAge(list[0].date)}</small>` : ''}</div></div>` + seg('claimTab', [['wait', 'รอเบิก'], ['done', 'เบิกแล้ว']], wait ? 'wait' : 'done').replace('"seg"', '"seg wide"') + body + `<p class="hint">${icon('chart-pie')}<span>${CLAIM_WHY}</span></p>` };
}
const claimPick = id => { claimSel.has(id) ? claimSel.delete(id) : claimSel.add(id); render(); };
const claimAll = () => { const l = claims().list, off = l.every(t => claimSel.has(t.id)); for (const t of l) off ? claimSel.delete(t.id) : claimSel.add(t.id); render(); };
const claimShow = el => { claimTab = el.dataset.v; claimMax = 100; render(); };
const claimMore = () => { claimMax += 100; render(); };
function claimGot() {
  const l = claims().list.filter(t => claimSel.has(t.id)), want = sum(l, t => t.amt); if (!l.length) return;
  formSheet({
    title: 'ได้เงินคืนแล้ว', body: `<p>${nf0.format(l.length)} รายการ รวม <b>${money(want, { raw: true })}</b></p>` + amtField('amt', want, 'ยอดที่ได้รับ') + '<p class="hint late" id="cl-gap" role="status" hidden></p>' + field('รับเงินเข้ากระเป๋า', `<select name="wid">${opts(wallets().map(w => [w.id, w.name]), payFrom()?.id)}</select>`) + field('วันที่', dateInput({ name: 'date', value: today(), label: 'วันที่ได้เงิน' })) + `<p class="hint">${icon('circle-check')}บันทึกเป็นรายรับหนึ่งรายการ และย้ายรายการที่เลือกไป “เบิกแล้ว” กดเลิกทำได้</p>`,
    onSave: d => { const amt = parseAmount(val(d, 'amt')), date = val(d, 'date'); if (!amt || amt < 0) return bad(d, 'amt', 'ใส่ยอดที่ได้รับก่อน'); if (!isISO(date)) return bad(d, 'date', 'ใส่วันที่ก่อน'); return commit(claimOps(l.map(t => t.id), { amt, wid: val(d, 'wid'), date }), `ได้เงินเบิกคืนแล้ว ${money(amt, { raw: true })}`); },
  });
  $('#f-amt').addEventListener('input', e => { const v = parseAmount(e.target.value), g = v > 0 ? claimGap(v, want) : '', m = $('#cl-gap'); m.textContent = g; m.hidden = !g; });
}
// บรรทัดท้ายการ์ด “กำลังจะถึง” ในหน้าภาพรวม
const claimLine = () => { const { n, sum: v } = claims(); return n ? `<a class="btn left clm-l" href="#claims">${icon('hand-coins')}<span class="grow">รอเบิกคืน <b>${money(v)}</b> จาก ${nf0.format(n)} รายการ</span>${icon('chevron-right')}</a>` : ''; };
