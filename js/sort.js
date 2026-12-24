// เรียงหมวด: จัดเองด้วยการแตะค้างแล้วลาก หรือเรียงอัตโนมัติ  ลำดับที่จัดเองเก็บใน order ของหมวด การเรียงอัตโนมัติไม่แตะค่านี้
'use strict';
const CATSORTS = [['manual', 'จัดเอง'], ['name1', 'ตัวอักษร ก-ฮ, A-Z'], ['name-1', 'ตัวอักษร ฮ-ก, Z-A'], ['use', 'ใช้บ่อยขึ้นก่อน']];
const catSort = () => CATSORTS.some(x => x[0] === ui.catSort) ? ui.catSort : 'manual';
ui.catSort = store.get('catSort') || 'manual';
C.catSort = v => { ui.catSort = v; store.set('catSort', v); render(); };
// ย่อหมวดย่อยไว้ใต้หมวดหลัก จำแยกแต่ละเครื่อง
ui.catFold = new Set(store.get('catFold') || []);
const setFold = (ids, on) => { for (const i of ids) on ? ui.catFold.add(i) : ui.catFold.delete(i); store.set('catFold', [...ui.catFold].filter(i => get('cats', i))); render(); };
A.catFold = el => setFold([el.dataset.id], !ui.catFold.has(el.dataset.id));
A.foldAll = el => setFold(catsBy(ui.catTab === 'income' ? 'income' : 'expense').filter(c => c.parent).map(c => c.parent), el.dataset.v === '1');
// หมวดหลักเรียงกันเอง (ความถี่นับรวมหมวดย่อย) หมวดย่อยเรียงกันเองใต้หมวดหลักเดิม
function catView(type, cnt) {
  const s = catSort(), tree = catTree(type); if (s === 'manual') return tree;
  const all = id => cnt(id) + sum(tree.filter(x => x.parent === id), x => cnt(x.id)), d = s.endsWith('-1') ? -1 : 1, name = (a, b) => a.name.localeCompare(b.name, 'th', { numeric: true, sensitivity: 'base' }), by = s.startsWith('name') ? (a, b) => name(a, b) * d : (a, b) => all(b.id) - all(a.id) || name(a, b);
  const has = new Set(tree.map(c => c.id)), root = c => !c.parent || !has.has(c.parent);
  return tree.filter(root).sort(by).flatMap(c => [c, ...tree.filter(x => !root(x) && x.parent === c.id).sort(by)]);
}
// ย้าย id ไปตำแหน่งที่ to ในหมวดระดับเดียวกัน (sib = ลำดับปัจจุบัน)  เขียนเฉพาะหมวดที่ย้ายถ้ามีช่องว่างพอ เพื่อให้ซิงก์สองเครื่องชนกันน้อยที่สุด
function moveOps(sib, id, to) {
  const rest = sib.filter(x => x !== id), seq = [...rest.slice(0, to), id, ...rest.slice(to)].map(x => get('cats', x)), i = to, o = c => +c.order;
  if (seq.map(c => c.id).join() === sib.join()) return [];
  const inOrder = rest.every((x, k) => !k || o(get('cats', rest[k - 1])) < o(get('cats', x))), p = seq[i - 1], n = seq[i + 1], v = p && n ? Math.floor((o(p) + o(n)) / 2) : p ? o(p) + STEP : o(n) - STEP; // เลขเต็มเท่านั้น เพราะไฟล์สำรองและการซิงก์ปัดเศษทิ้ง
  if (inOrder && (!p || v > o(p)) && (!n || v < o(n))) return [up('cats', { ...seq[i], order: v })];
  return seq.map((c, k) => o(c) === k * STEP ? null : up('cats', { ...c, order: k * STEP })).filter(Boolean);
}

const HOLD = 380, EDGE = 90;
function dragSort(box) {
  let st = null, timer = 0;
  const rows = () => $$(':scope > .crow', box), pid = e => e.dataset.p, y = () => st.cy + scrollY;
  const clear = () => { clearTimeout(timer); timer = 0; };
  const begin = (row, cy) => {
    clear(); if (!row.isConnected) return; if (catSort() !== 'manual') { st = { hint: true }; return toast('ลากได้เมื่อเลือกเรียงแบบ “จัดเอง”', { act: 'sortManual', label: 'จัดเอง' }); }
    const items = rows().filter(r => pid(r) === pid(row)); if (items.length < 2) return toast(pid(row) ? 'หมวดหลักนี้มีหมวดย่อยเดียว' : 'มีหมวดเดียว');
    const before = row.getBoundingClientRect().top; box.classList.add('sorting'); if (!pid(row)) { box.classList.add('roots'); scrollBy(0, row.getBoundingClientRect().top - before); } // ย่อหมวดย่อยไว้ก่อน ให้ลากไกลได้ง่าย
    const at = items.map(r => { const b = r.getBoundingClientRect(); return { top: b.top + scrollY, h: b.height }; }), from = items.indexOf(row);
    st = { row, items, at, from, to: from, cy, grab: cy - before }; row.classList.add('lift'); document.body.classList.add('dragging'); ui.drag = { dirty: false }; navigator.vibrate?.(15); move(cy); loop();
  };
  const move = cy => {
    st.cy = cy; const { at, from, items, row } = st, a = at[from], last = at.at(-1), top = clamp(y() - st.grab, at[0].top - 12, last.top + last.h - a.h + 12);
    row.style.transform = `translateY(${top - a.top}px)`;
    let to = from; for (let i = 0; i < at.length; i++) { const c = at[i].top + at[i].h / 2; if (i < from && top < c) { to = i; break; } if (i > from && top + a.h > c) to = i; }
    if (to === st.to) return; st.to = to; const gap = a.h + 2;
    items.forEach((r, i) => { if (r !== row) r.style.transform = i < from && i >= to ? `translateY(${gap}px)` : i > from && i <= to ? `translateY(${-gap}px)` : ''; });
  };
  const loop = () => { if (!st?.row) return; const top = EDGE + 50, bot = innerHeight - EDGE, d = st.cy < top ? (st.cy - top) / 7 : st.cy > bot ? (st.cy - bot) / 7 : 0; if (d) { const b = scrollY; scrollBy(0, clamp(d, -16, 16)); if (scrollY !== b) move(st.cy); } requestAnimationFrame(loop); };
  const end = async drop => {
    clear(); const s = st; st = null; if (!s) return false; if (s.hint) return true;
    const dirty = ui.drag.dirty, keep = s.row.getBoundingClientRect().top, id = s.row.dataset.id, ops = drop && s.to !== s.from ? moveOps(s.items.map(r => r.dataset.id), id, s.to) : []; ui.drag = null; document.body.classList.remove('dragging');
    if (ops.length) await commit(ops, 'ย้ายลำดับแล้ว'); else { box.classList.remove('sorting', 'roots'); s.items.forEach(r => { r.style.transform = ''; r.classList.remove('lift'); }); if (dirty) render(); }
    // หน้าถูกวาดใหม่แล้ว เลื่อนให้หมวดที่ลากอยู่ใกล้นิ้วเหมือนเดิม
    const now = $(`.cats .crow[data-id="${CSS.escape(id)}"]`); if (now) { scrollBy(0, now.getBoundingClientRect().top - keep); if (ops.length) { now.classList.add('moved'); setTimeout(() => now.classList.remove('moved'), 900); } }
    return true;
  };
  // นิ้ว: แตะค้างจึงเริ่มลาก ขยับก่อนครบเวลา = เลื่อนจอตามปกติ
  let sx = 0, sy = 0;
  box.addEventListener('touchstart', e => { if (e.touches.length > 1) { end(false); return; } const row = e.target.closest('.crow'); if (!row) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; clear(); timer = setTimeout(() => begin(row, sy), HOLD); }, { passive: true });
  box.addEventListener('touchmove', e => { const t = e.touches[0]; if (st) { if (e.cancelable) e.preventDefault(); if (st.row) move(t.clientY); } else if (Math.hypot(t.clientX - sx, t.clientY - sy) > 9) clear(); }, { passive: false });
  box.addEventListener('touchend', e => { clear(); if (st) { if (e.cancelable) e.preventDefault(); end(true); } });
  box.addEventListener('touchcancel', () => end(false));
  box.addEventListener('contextmenu', e => { if (st || timer) e.preventDefault(); });
  // เมาส์: กดแล้วลาก หรือกดค้าง
  box.addEventListener('mousedown', e => {
    const row = e.target.closest('.crow'); if (e.button || !row || st) return; const y0 = e.clientY; let cur = y0; clear(); timer = setTimeout(() => begin(row, cur), HOLD);
    const mv = v => { cur = v.clientY; if (st?.row) { v.preventDefault(); move(cur); } else if (!st && Math.abs(cur - y0) > 6 && catSort() === 'manual') begin(row, cur); };
    const off = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', upm); removeEventListener('keydown', esc, true); };
    const upm = () => { off(); if (st) { addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60); } end(true); };
    const stop = c => { c.preventDefault(); c.stopPropagation(); }, esc = k => { if (k.key === 'Escape' && st) { k.preventDefault(); k.stopPropagation(); addEventListener('mouseup', () => { addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60); }, { once: true }); off(); end(false); } };
    addEventListener('mousemove', mv); addEventListener('mouseup', upm); addEventListener('keydown', esc, true);
  });
  box.addEventListener('dragstart', e => e.preventDefault());
  // แป้นพิมพ์: Alt + ลูกศรขึ้นลง
  box.addEventListener('keydown', async e => {
    if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key) || catSort() !== 'manual') return; e.preventDefault(); const row = e.target.closest('.crow'), sib = rows().filter(r => pid(r) === pid(row)).map(r => r.dataset.id), id = row.dataset.id, to = sib.indexOf(id) + (e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= sib.length) return; await commit(moveOps(sib, id, to), 'ย้ายลำดับแล้ว'); $(`.cats .crow[data-id="${CSS.escape(id)}"] .row`)?.focus();
  });
}
A.sortManual = () => C.catSort('manual');
