// เมนูด่วนของรายการ: แตะค้าง กดเมาส์ค้าง หรือคลิกขวา ที่แถวใดก็ได้ที่แตะแล้วเปิดแก้ไขรายการ (data-act="tx")
'use strict';
const dupTx = t => txForm({ ...t, note: freshNote(t.note), id: undefined, fileId: null, recurId: null, date: today(), x: num(t.amt).replace(/,/g, '') });
async function moveCat(id) {
  const t = get('txns', id); if (!t) return; const cid = await pickCat({ type: t.type, cur: t.cid }), now = get('txns', id); if (!cid || !now || cid === now.cid) return;
  const l = learnWord(now.note, cid); commit([up('txns', { ...now, cid, updated: Date.now() }), ...l.ops], `ย้ายไปหมวด${get('cats', cid).name}แล้ว` + (l.word ? ` จำคำว่า “${l.word}” ไว้ด้วย` : ''));
}
function txMenu(row, x) {
  const id = row.dataset.id, t = get('txns', id); if (!t || $('.qmenu')) return;
  const c = catOf(t), list = [['copy', 'ทำซ้ำ', 'แก้บางส่วนแล้วบันทึกเป็นรายการใหม่', () => dupTx(t)], ...(t.type === 'transfer' || t.debtId ? [] : [['shapes', 'เปลี่ยนหมวด', '', () => moveCat(id)]]), ['trash-2', 'ลบ', '', () => delTx([id]), 'del'], ['x', 'ยกเลิก', '', () => {}, 'no']];
  const d = document.createElement('dialog'); d.className = 'qmenu'; d.setAttribute('aria-label', `เมนูด่วนของ ${t.note || c.name}`);
  d.innerHTML = `<p><b>${esc(t.note || c.name)}</b><span class="n">${money(t.amt)}</span></p>${list.map(([i, l, s, , k], n) => `<button class="${k || ''}" data-n="${n}">${icon(i)}<span>${l}${s ? `<small>${s}</small>` : ''}</span></button>`).join('')}`;
  // ปิดเมื่อแตะที่ว่าง โดยนับเฉพาะการแตะครั้งใหม่ ไม่นับตอนยกนิ้วจากการแตะค้าง
  let down = null; d.addEventListener('pointerdown', e => { down = e.target; });
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { d.close(); list[+b.dataset.n][3](); } else if (e.target === d && down === d) d.close(); });
  d.addEventListener('keydown', e => { const k = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const b = $$('button', d), i = b.indexOf(document.activeElement); b[i < 0 ? (k > 0 ? 0 : b.length - 1) : (i + k + b.length) % b.length].focus(); });
  d.addEventListener('contextmenu', e => e.preventDefault());
  d.addEventListener('close', () => { row.classList.remove('held'); d.remove(); });
  row.classList.add('held'); document.body.append(d); d.tabIndex = -1; d.showModal(); d.focus({ preventScroll: true });
  // วางใต้แถวที่แตะ ถ้าไม่พอให้ขึ้นไปเหนือแถว และไม่ล้นจอ
  const r = row.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, clamp = (v, max) => Math.max(10, Math.min(v, max - 10));
  d.style.left = clamp(x - w / 2, innerWidth - w) + 'px'; d.style.top = clamp(r.bottom + 6 + h <= innerHeight - 10 ? r.bottom + 6 : r.top - h - 6, innerHeight - h) + 'px'; navigator.vibrate?.(10);
}
{
  const HOLD = 450, rowOf = e => e.target.closest?.('[data-act="tx"][data-id]'); let timer = 0; const stop = () => { clearTimeout(timer); timer = 0; };
  document.addEventListener('touchstart', e => {
    stop(); const row = rowOf(e); if (!row || e.touches.length > 1) return; const { clientX: x, clientY: y } = e.touches[0], el = e.target; let open = false;
    timer = setTimeout(() => { timer = 0; txMenu(row, x); open = !!$('.qmenu'); }, HOLD);
    // ฟังที่ตัวที่ถูกแตะโดยตรง เผื่อหน้าถูกวาดใหม่ระหว่างที่นิ้วยังแตะอยู่
    const move = v => { const t = v.touches[0]; if (open) { if (v.cancelable) v.preventDefault(); } else if (Math.hypot(t.clientX - x, t.clientY - y) > 9) stop(); };
    const end = v => { stop(); if (open && v.cancelable) v.preventDefault(); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); };
    el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }, { passive: true });
  document.addEventListener('pointerdown', e => {
    const row = rowOf(e); if (e.pointerType !== 'mouse' || e.button || !row) return; stop(); const { clientX: x, clientY: y } = e; timer = setTimeout(() => { timer = 0; txMenu(row, x); }, HOLD);
    const move = v => { if (Math.hypot(v.clientX - x, v.clientY - y) > 6) off(); }, off = () => { stop(); removeEventListener('pointermove', move); removeEventListener('pointerup', off); }; addEventListener('pointermove', move); addEventListener('pointerup', off);
  });
  document.addEventListener('contextmenu', e => { const row = rowOf(e); if (!row) return; e.preventDefault(); stop(); const r = row.getBoundingClientRect(); txMenu(row, e.clientX || r.left + r.width / 2); });
}
