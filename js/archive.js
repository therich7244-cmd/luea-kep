// เก็บหมวดเข้ากรุ: ซ่อนหมวดที่ไม่ใช้จากตัวเลือก แล้วเรียกกลับมาใช้ได้  รายการ งบ และรายงานเดิมไม่เปลี่ยน
// off อยู่ที่ตัวหมวดเอง เก็บหมวดหลักแล้วหมวดย่อยถูกซ่อนตามโดยไม่ถูกแก้ เรียกหมวดหลักกลับจึงได้หมวดย่อยชุดเดิม ให้ถามผ่าน offCat() เสมอ
'use strict';

// คืนการเปลี่ยนแปลงสำหรับเก็บ (on) หรือเรียกกลับ  edit = หมวดที่แก้ในฟอร์มพร้อมกัน
function catOffOps(ids, on, edit = null) {
  const want = new Set(ids), ed = new Map(edit ? [[edit.id, edit]] : []), at = id => ed.get(id) || get('cats', id), put = (id, off) => { if (!!at(id).off !== off) ed.set(id, { ...at(id), off }); };
  for (const id of want) {
    const c = at(id); if (!c || KEEPCAT.has(id)) continue;
    if (on) { if (!want.has(c.parent)) put(id, true); continue; }
    put(id, false); const p = c.parent && at(c.parent); if (!p?.off) continue;
    // หมวดย่อยต้องมีหมวดหลัก: เรียกหมวดหลักกลับด้วย แต่หมวดย่อยอื่นที่ไม่ได้เลือกยังอยู่ในกรุ
    put(p.id, false); for (const k of S.cats) if (k.parent === p.id && !want.has(k.id) && !KEEPCAT.has(k.id)) put(k.id, true);
  }
  return [...ed.values()].map(c => up('cats', c));
}
// หมวดในกรุ เรียงหมวดหลักตามด้วยหมวดย่อย
const offTree = type => { const a = S.cats.filter(c => c.type === type && offCat(c)).sort((x, y) => x.order - y.order), has = new Set(a.map(c => c.id)); return a.filter(c => !has.has(c.parent)).flatMap(c => [c, ...a.filter(x => x.parent === c.id)]); };
// รายการประจำที่ยังลงหมวดเหล่านี้อยู่ ผู้ใช้ควรรู้ตอนเก็บ
const offNote = ids => { const s = new Set([...ids, ...S.cats.filter(c => ids.includes(c.parent)).map(c => c.id)]), n = S.recurs.filter(r => s.has(r.cid) && nextOf(r)).length; return n ? ` มีรายการประจำ ${nf0.format(n)} รายการที่ยังลงหมวดนี้ต่อ` : ''; };
function backCat(id) {
  const c = get('cats', id), p = c.parent && get('cats', c.parent);
  return commit(catOffOps([id], false), `เรียก “${c.name}” กลับมาแล้ว${p?.off ? ` พร้อมหมวดหลัก “${p.name}”` : ''}`);
}
A.catBack = el => backCat(el.dataset.id);
A.offShow = () => { ui.offOpen = !ui.offOpen; render(); $('#off-show')?.focus({ preventScroll: true }); };

function offCard(type, cnt) {
  const a = offTree(type); if (!a.length) return ''; const has = new Set(a.map(c => c.id)), open = !!ui.offOpen;
  const row = c => { const sub = has.has(c.parent), p = c.parent && !sub && get('cats', c.parent), k = cnt(c.id); return `<div class="crow"><button class="row${sub ? ' sub' : ''}" data-act="cat" data-id="${esc(c.id)}" aria-label="แก้ไขหมวด ${esc(c.name)}">${bubble(c)}<span class="grow"><b>${esc(c.name)}</b>${p ? `<small>อยู่ใต้ ${esc(p.name)}</small>` : ''}</span></button>${k ? `<button class="cnt" data-act="catList" data-own="1" data-id="${esc(c.id)}" aria-label="ดู ${nf0.format(k)} รายการในหมวด ${esc(c.name)}">${nf0.format(k)} รายการ${icon('chevron-right')}</button>` : ''}<button class="btn sm" data-act="catBack" data-id="${esc(c.id)}" aria-label="เรียก ${esc(c.name)} กลับมาใช้">เรียกกลับ</button></div>`; };
  return card(`ในกรุ ${nf0.format(a.length)} หมวด`, open ? `<p class="hint">หมวดเหล่านี้ไม่ขึ้นให้เลือก แต่รายการเดิมและรายงานยังอยู่ครบ</p><div class="rows offs">${a.map(row).join('')}</div>` : '', { cls: 'offc', act: `<button class="btn sm" id="off-show" data-act="offShow" aria-expanded="${open}">${icon('chevron-down', open ? 'flip' : '')}${open ? 'ซ่อน' : 'ดู'}</button>` });
}

// เลือกเก็บหลายหมวดพร้อมกัน
A.catsOff = () => {
  const type = ui.catTab === 'income' ? 'income' : 'expense', list = catTree(type).filter(c => !KEEPCAT.has(c.id)), kids = groupBy(list.filter(c => c.parent), c => c.parent), last = new Map();
  for (const t of S.txns) if (t.cid && !(last.get(t.cid) > t.date)) last.set(t.cid, t.date);
  const plan = new Set([...S.recurs.filter(nextOf).map(r => r.cid), ...S.budgets.flatMap(b => b.cids)]), idle = c => !last.has(c.id) && !plan.has(c.id), free = new Set(list.filter(c => idle(c) && (kids.get(c.id) || []).every(idle)).map(c => c.id));
  const row = c => `<label class="tick${c.parent ? ' sub' : ''}"><input type="checkbox" data-co="${esc(c.id)}">${bubble(c, 's')}<span class="grow">${esc(c.name)}<small>${last.has(c.id) ? `ใช้ล่าสุด ${fBoth(last.get(c.id))}` : 'ยังไม่เคยใช้'}${plan.has(c.id) ? ' · มีงบหรือรายการประจำ' : ''}</small></span></label>`;
  const d = sheet({ title: `เก็บหมวด${TYPES[type]}เข้ากรุ`, cls: 'tall', body: `<div class="nc"><p>หมวดที่เก็บจะไม่ขึ้นให้เลือก แต่รายการเดิม งบ และรายงานยังอยู่ครบ เรียกกลับมาใช้ได้ทุกเมื่อ</p>${free.size ? '<button type="button" class="btn sm" id="co-free"></button>' : ''}<div>${list.map(row).join('')}</div></div>`, foot: '<button class="btn pri" id="co-ok" disabled></button>' });
  const box = $$('[data-co]', d), by = new Map(box.map(b => [b.dataset.co, b])), ids = () => box.filter(b => b.checked).map(b => b.dataset.co), allFree = () => [...free].every(i => by.get(i).checked);
  // เลือกหมวดหลัก = หมวดย่อยไปด้วยทั้งหมด
  const paint = () => { const n = ids().length, b = $('#co-ok', d), f = $('#co-free', d); b.disabled = !n; b.textContent = `เก็บหมวดที่เลือก${n ? ` (${nf0.format(n)})` : ''}`; if (f) f.textContent = allFree() ? 'ไม่เลือกหมวดที่ยังไม่เคยใช้' : `เลือกหมวดที่ยังไม่เคยใช้ (${nf0.format(free.size)})`; };
  const lock = (id, on) => { for (const k of kids.get(id) || []) { const b = by.get(k.id); b.checked = on; b.disabled = on; } };
  d.addEventListener('change', e => { const id = e.target.dataset.co; if (id && kids.has(id)) lock(id, e.target.checked); paint(); });
  $('#co-free', d)?.addEventListener('click', () => { const on = !allFree(); for (const i of free) { const b = by.get(i); if (b.disabled) continue; b.checked = on; lock(i, on); } paint(); }); paint();
  $('#co-ok', d).onclick = async () => { const l = ids(); if (await commit(catOffOps(l, true), `เก็บเข้ากรุแล้ว ${nf0.format(l.length)} หมวด${offNote(l)}`)) d.close(); };
};
