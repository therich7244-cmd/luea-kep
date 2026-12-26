// ส่งรายการประจำและวันครบกำหนดบัตรเข้าปฏิทินมือถือ เป็นไฟล์ iCalendar (RFC 5545)
// ในไฟล์มีแค่ชื่อรายการ วันที่ และยอดถ้าผู้ใช้เลือก ห้ามใส่กระเป๋าของรายการ เลขบัญชี หรือยอดคงเหลือ
'use strict';
const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, '\\$&').replace(/\r\n?|\n/g, '\\n').replace(/[\x00-\x1f\x7f]/g, '');
// พับบรรทัดให้ไม่เกิน 75 ไบต์ ตัดระหว่างตัวอักษรเท่านั้น บรรทัดต่อขึ้นต้นด้วยช่องว่าง
const icsFold = line => {
  let out = '', n = 0;
  for (const c of line) { const u = c.codePointAt(0), b = u < 0x80 ? 1 : u < 0x800 ? 2 : u < 0x10000 ? 3 : 4; if (n + b > 75) { out += '\r\n '; n = 1; } out += c; n += b; }
  return out;
};
// กฎซ้ำให้ตรงกับ occ(): วันที่ 29 ถึง 31 ใช้วันสุดท้ายของเดือนเมื่อเดือนสั้นกว่า จึงเลือกวันท้ายสุดที่มีจริงด้วย BYSETPOS=-1
const icsLast = day => day > 28 ? `;BYMONTHDAY=${[28, 29, 30, 31].filter(d => d <= day).join(',')};BYSETPOS=-1` : '';
const icsRule = r => {
  const day = +r.start.slice(8), step = r.every > 1 ? `;INTERVAL=${r.every}` : '', end = r.end ? `;UNTIL=${r.end.replace(/-/g, '')}` : '';
  const by = r.freq === 'month' ? icsLast(day) : r.freq === 'year' && r.start.slice(5) === '02-29' ? `;BYMONTH=2${icsLast(29)}` : '';
  return `FREQ=${{ day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' }[r.freq]}${step}${by}${end}`;
};
// วันครบกำหนดถัดไปของบัตร: ของบิลล่าสุดถ้ายังไม่เลย ไม่อย่างนั้นใช้ของรอบถัดไป
const cardNext = w => { const c = cardCycle(w); return !c ? null : c.due >= today() ? c.due : cardCycle(w, domIn(addMonths(c.lastCut.slice(0, 8) + '01', 1), w.cut)).due; };
const recName = r => r.note || (r.type === 'transfer' ? 'เงิน' : (get('cats', r.cid) || NOCAT).name);
const ICS_VERB = { expense: 'จ่าย', income: 'รับ', transfer: 'โอน' }, ICS_ALARM = { before: '-PT15H', morning: 'PT8H' }; // นับจากเที่ยงคืนของวันนั้น
const icsEvent = (x, amounts) => {
  if (x.kind === 'credit') { const d = cardNext(x); return d && { uid: `card-${x.id}`, d, name: `จ่ายบิล ${x.name}`, rule: `FREQ=MONTHLY${icsLast(x.due)}` }; } // ยอดบิลเปลี่ยนทุกเดือน จึงไม่ใส่ยอด
  const d = nextOf(x); return d && { uid: `r-${x.id}`, d, name: `${ICS_VERB[x.type]} ${recName(x)}${amounts ? ` ${x.fx ? `${num(x.fx.a)} ${x.fx.c}` : money(x.amt, { raw: true })}` : ''}`, rule: icsRule(x) };
};
// items = รายการประจำและกระเป๋าบัตรเครดิต  ข้ามรายการที่พักไว้ สิ้นสุดแล้ว และบัตรที่ยังไม่ได้ตั้งวัน  alarm: before | morning | none
function makeIcs(items, { alarm = 'before', amounts = false } = {}) {
  const day = d => d.replace(/-/g, ''), now = new Date(Date.now()).toISOString().replace(/[-:]|\.\d+/g, '');
  const lines = items.map(x => icsEvent(x, amounts)).filter(Boolean).flatMap(e => {
    const name = icsText(e.name);
    return ['BEGIN:VEVENT', `UID:${icsText(e.uid)}@${APP.id}`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${day(e.d)}`, `DTEND;VALUE=DATE:${day(addDays(e.d, 1))}`, `RRULE:${e.rule}`, `SUMMARY:${name}`,
      ...(ICS_ALARM[alarm] ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${name}`, `TRIGGER:${ICS_ALARM[alarm]}`, 'END:VALARM'] : []), 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${APP.id}//Luea Kep ${APP.version}//TH`, 'CALSCALE:GREGORIAN', ...lines, 'END:VCALENDAR'].map(l => icsFold(l) + '\r\n').join('');
}

// ---------- หน้าจอ ----------
const icsRecurs = () => S.recurs.map(r => ({ r, d: nextOf(r) })).filter(x => x.d).sort((a, b) => a.d < b.d ? -1 : 1), icsCards = () => cards().filter(w => cardCycle(w));
const icsBtn = () => icsRecurs().length || icsCards().length ? `<button class="btn left" id="ics-open" data-act="ics">${icon('calendar')}<span class="grow">ส่งเข้าปฏิทินมือถือ</span>${icon('chevron-right')}</button>` : '';
// iPhone และ iPad เปิดหน้านำเข้าของเครื่องทับแอพทันที แอพสั่งปิดหน้านั้นไม่ได้ และไม่รู้ว่าผู้ใช้กด Add All หรือไม่ จึงบอกวิธีกลับไว้ก่อน และห้ามยืนยันเองว่าเพิ่มแล้ว
const icsIOS = () => !inClaude() && /^ip/.test(thisPeer());
const icsDone = (n, ios) => ios ? `ถ้ากด Add All แล้ว ${n} รายการอยู่ในปฏิทินเรียบร้อย` : `บันทึกไฟล์ปฏิทินแล้ว ${n} รายการ เปิดไฟล์เพื่อเพิ่มลงปฏิทิน`;
// ข้อความรออยู่ใต้หน้าของเครื่อง เริ่มนับเวลาปิดเมื่อผู้ใช้กลับมาแตะแอพ
const toastWait = msg => { toast(msg); clearTimeout(toast.t); const t = toast.t; document.addEventListener('pointerdown', () => { if (toast.t === t) toast.t = setTimeout(toastEnd, 3800); }, { once: true, capture: true }); };
A.ics = () => {
  const l = icsRecurs(), cs = icsCards(), ios = icsIOS();
  const d = sheet({
    title: 'ส่งเข้าปฏิทินมือถือ', body: `<form class="frm">${ios ? `<div class="nc" id="ics-ios"><h3>หลังกดบันทึก ในหน้าปฏิทินของเครื่อง</h3><ol class="how num"><li>กด <b>Add All</b> (เพิ่มทั้งหมด)</li><li>กด<b>เครื่องหมายถูก</b>มุมซ้ายบน เพื่อกลับมาที่แอพ</li></ol></div>` : ''}${l.length ? `<div class="nc" role="group" aria-label="รายการประจำที่จะส่ง"><h3>รายการประจำ</h3><div>${l.map(({ r, d: n }) => `<label class="tick"><input type="checkbox" data-id="${esc(r.id)}" checked><span class="grow">${esc(`${ICS_VERB[r.type]} ${recName(r)}`)}<small>ทุก${r.every > 1 ? ` ${r.every} ` : ''}${FREQ[r.freq]} · ครั้งถัดไป ${fDate(n)}</small></span></label>`).join('')}</div></div>` : ''}
      ${cs.length ? `<label class="tog"><input type="checkbox" id="ics-card" checked><i></i><span>รวมวันครบกำหนดบัตรเครดิต<small>${cs.map(w => `${esc(w.name)} ครั้งถัดไป ${fDate(cardNext(w))}`).join(' · ')}</small></span></label>` : ''}
      ${field('เตือน', `<select id="ics-alarm">${opts([['before', 'วันก่อนหน้า 9 โมง'], ['morning', 'เช้าวันนั้น 8 โมง'], ['none', 'ไม่เตือน']], 'before')}</select>`)}
      <label class="tog"><input type="checkbox" id="ics-amt"><i></i><span>ใส่ยอดเงินในชื่อ<small>ปิดไว้ก่อน เพราะปฏิทินมักแชร์ให้คนอื่นเห็น${cs.length ? ' บิลบัตรไม่ใส่ยอด เพราะเปลี่ยนทุกเดือน' : ''}</small></span></label>
      <p class="hint">ไฟล์นี้เพิ่มเหตุการณ์ลงปฏิทินครั้งเดียว ถ้าแก้รายการประจำในแอพภายหลัง ให้ลบเหตุการณ์เดิมในปฏิทินก่อนนำเข้าไฟล์ใหม่ เพื่อไม่ให้ซ้ำ</p></form>`,
    foot: `<button class="btn pri" id="ics-ok">${icon('download')}บันทึกไฟล์ปฏิทิน</button>`,
  });
  const ok = $('#ics-ok', d), items = () => [...$$('[data-id]', d).filter(e => e.checked).map(e => get('recurs', e.dataset.id)), ...($('#ics-card', d)?.checked ? cs : [])];
  const save = async () => { const a = items(); if (!a.length || ok.disabled) return; ok.disabled = true; try { if (await saveFile(`${APP.id}-recurring.ics`, makeIcs(a, { alarm: $('#ics-alarm', d).value, amounts: $('#ics-amt', d).checked }), 'text/calendar;charset=utf-8')) { d.close(); (ios ? toastWait : toast)(icsDone(a.length, ios)); } } finally { ok.disabled = !items().length; } };
  $('form', d).onchange = () => { ok.disabled = !items().length; }; $('form', d).onsubmit = e => { e.preventDefault(); save(); }; ok.onclick = save;
};
