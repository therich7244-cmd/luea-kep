// แถบเตือนบนหน้าภาพรวมเมื่อไม่ได้จดหลายวัน  การคำนวณอยู่ที่ gapDays() ใน js/data.js
// ค่าที่จำไว้เก็บแยกแต่ละเครื่องด้วย store ไม่ซิงก์
'use strict';
const NUDGES = [0, 2, 3, 5, 7], nudgeAt = () => NUDGES.includes(store.get('nudgeDays')) ? store.get('nudgeDays') : 3;
// ui.viaAdd = วันที่เปิดแอพจากลิงก์ #add (js/app.js) ผู้ใช้กำลังจะจดอยู่แล้ว
const nudgeReady = () => barOk() && nudgeAt() > 0 && gapDays() >= nudgeAt() && store.get('nudgeOff') !== today() && ui.viaAdd !== today();
const nudgeBar = () => {
  if (!nudgeReady()) return ''; const d = lastCheck();
  return `<div class="note-bar" id="nudge-bar">${icon('calendar-clock')}<span><b>ไม่ได้จดมา ${gapDays()} วัน</b> (${d === lastEntry() ? 'ล่าสุด' : 'ตรวจล่าสุด'} ${fDate(d, { year: gapDays() > 300 })})</span><button class="gh" data-act="nudgeOff" aria-label="ปิด ไม่เตือนอีกวันนี้">${icon('x')}</button><div class="nd" role="group" aria-label="จดของวันที่ขาดไป">${gapList().map(x => `<button class="day" data-act="add" data-date="${x}" aria-label="จดของ${fDay(x)} ${fDate(x)}">${DOW[toDate(x).getDay()]} ${toDate(x).getDate()}</button>`).join('')}<button data-act="noSpend">ไม่ได้ใช้เงิน</button></div></div>`;
};
A.nudgeOff = () => { store.set('nudgeOff', today()); render(); };
A.noSpend = () => { store.set('noSpend', today()); render(); };
C.nudgeDays = v => { store.set('nudgeDays', +v); render(); };
const nudgeCard = () => card('เตือนเมื่อไม่ได้จด', field('เตือนเมื่อไม่ได้จดครบ', `<select id="o-nudge" data-ch="nudgeDays">${opts(NUDGES.map(n => [n, n ? `${n} วัน` : 'ปิด']), nudgeAt())}</select>`, 'ขึ้นเป็นแถบในหน้าภาพรวมเมื่อเปิดแอพ พร้อมปุ่มจดของวันที่ขาดไป ตั้งแยกแต่ละเครื่อง'));
