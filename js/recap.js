// แถบสรุปต้นเดือนบนหน้าภาพรวม  การคำนวณอยู่ที่ monthRecap() ใน js/data.js
// ค่าที่จำไว้เก็บแยกแต่ละเครื่องด้วย store ไม่ซิงก์
'use strict';
// แถบที่แอพขึ้นเอง: ไม่แสดงกับข้อมูลตัวอย่าง โหมดใช้ชั่วคราว หรือยังมีไม่ถึง 10 รายการ
const barOk = () => !S.meta.sample && !DB.memory && S.txns.length >= 10;
// แสดงเฉพาะ 7 วันแรกของรอบเดือนใหม่ จนกว่าจะกดปิดหรือกดดูรายงานของรอบนั้น
const recapReady = () => { if (!barOk() || diffDays(period('month').from, today()) > 6) return null; const r = monthRecap(); return r && store.get('recapOff') !== r.p.from ? r : null; };
const recapText = r => {
  const w = S.meta.monthStart > 1 ? 'รอบ' : 'เดือน', d = r.diff;
  const main = r.save < 0 ? `${w}ที่แล้วใช้เกินรายรับ ${money(-r.save)}` : `${w}ที่แล้วเหลือเก็บ ${money(r.save)}${r.inc ? ` (${pctOf(r.save, r.inc, 'floor')} ของรายรับ)` : ''}`;
  const than = d == null ? '' : r.save < 0 && r.was >= 0 ? `รอบก่อนเหลือเก็บ ${money(r.was)}` : !d ? 'เท่ากับรอบก่อน' : `${r.save < 0 ? 'เกิน' : ''}${(r.save < 0 ? d < 0 : d > 0) ? 'มาก' : 'น้อย'}กว่ารอบก่อน ${money(Math.abs(d))}`;
  return [main, [than, r.up && `${r.up.c.name}เพิ่มขึ้น ${money(r.up.v)}`].filter(Boolean).join(' · ')];
};
const recapBar = () => {
  const r = recapReady(); if (!r) return ''; const [main, sub] = recapText(r);
  return `<div class="note-bar" id="recap-bar">${icon('calendar-days')}<span><b>${main}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><button class="gh" data-act="recapOff" data-v="${r.p.from}" aria-label="ปิด ไม่แสดงของรอบนี้อีก">${icon('x')}</button><div class="nd"><button data-act="recapGo" data-v="${r.p.from}">ดูรายงาน</button></div></div>`;
};
A.recapOff = el => { store.set('recapOff', el.dataset.v); render(); };
A.recapGo = el => { store.set('recapOff', el.dataset.v); Object.assign(ui.rep, { kind: 'month', off: -1, type: 'expense', cat: null }); ui.trend = null; ui.wallet = 'all'; go('reports'); };

// ครั้งละไม่เกิน 1 แถบ ตามลำดับความสำคัญ
const topBar = () => nudgeBar() || recapBar() || yearBar();
