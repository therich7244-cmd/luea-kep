// หมวดแนะนำสำหรับผู้ใช้เดิม: เพิ่มหมวดชุดใหม่ ใส่คำอธิบาย และเปลี่ยนไอคอนตั้งต้น  เปลี่ยนเฉพาะที่ผู้ใช้เลือก บันทึกครั้งเดียว เลิกทำได้
'use strict';

const OLDICON = { bills: 'zap', fee: 'badge-percent' }; // ไอคอนตั้งต้นก่อนรุ่น 2.14.0
const DEFCAT = new Map([...EXP, ...INC].map(c => [c[0], { name: c[1], icon: c[2] }]));
// ชื่อเดียวกัน หรือคำที่หมายถึงเรื่องเดียวกันตาม SAMEWORD เช่น ค่าไฟ กับ ค่าไฟฟ้า
const sameCat = (a, b) => { const x = catKey(a), y = catKey(b); return x === y || SAMEWORD.some(l => l.includes(x) && l.includes(y)); };
// หมวดใหม่ที่ผู้ใช้ยังไม่มี ไม่เคยลบ และหมวดแม่ยังเป็นหมวดหลักที่ใช้อยู่ (ถ้าแม่กลายเป็นหมวดย่อย จะซ้อนสามชั้นซึ่งแอพไม่แสดง)
const newCats = () => defaultCats().filter(c => {
  if (!NEWCATS.has(c.id) || get('cats', c.id) || DEL.has('cats|' + c.id) || S.cats.some(x => x.type === c.type && sameCat(x.name, c.name))) return false;
  const p = c.parent && get('cats', c.parent); return !c.parent || !!(p && !p.off && !p.parent);
});
const iconFixes = () => S.cats.filter(c => Object.hasOwn(OLDICON, c.id) && c.icon === OLDICON[c.id]);
// desc เป็น '' = ผู้ใช้ล้างเอง จึงไม่เสนออีก
const descFixes = () => S.cats.filter(c => Object.hasOwn(CAT_DESC, c.id) && c.desc === undefined && catKey(c.name) === catKey(DEFCAT.get(c.id).name));
// ไอคอนที่จะใช้: ค่าไฟไม่ใช้สายฟ้าซ้ำกับหมวดแม่ที่ยังเป็นสายฟ้า
const newCatIcon = (c, icons) => c.id === 'elec' && !icons && get('cats', 'bills')?.icon === OLDICON.bills ? 'house-plug' : c.icon;

// ids = รหัสหมวดที่จะเพิ่ม  icons, desc = ปรับหมวดเดิมด้วยหรือไม่
function newCatOps({ ids = [], icons = false, desc = false }) {
  const want = new Set(ids), edit = new Map(), n = {}, put = (c, x) => edit.set(c.id, { ...(edit.get(c.id) || c), ...x });
  if (icons) for (const c of iconFixes()) put(c, { icon: DEFCAT.get(c.id).icon });
  if (desc) for (const c of descFixes()) put(c, { desc: CAT_DESC[c.id] });
  const add = newCats().filter(c => want.has(c.id)).map(c => { const k = n[c.type] = (n[c.type] ?? -1) + 1; return { ...c, icon: newCatIcon(c, icons), color: c.parent ? get('cats', c.parent).color : c.color, order: nextOrder(c.type) + k * STEP }; });
  return [...edit.values(), ...add].map(c => up('cats', c));
}

function newCatBar() {
  if (store.get('newCatOff')) return ''; const n = newCats().length, m = new Set([...iconFixes(), ...descFixes()].map(c => c.id)).size; if (!n && !m) return '';
  return `<div class="note-bar" id="nc-bar">${icon('sparkles')}<span>${n ? `มีหมวดแนะนำใหม่ ${nf0.format(n)} หมวด` : `มีหมวดแนะนำและการปรับหมวดให้เลือก ${nf0.format(m)} หมวด`}</span><button data-act="newCats">ดูหมวดแนะนำ</button><button class="gh" data-act="newCatOff" aria-label="ปิดแถบหมวดแนะนำ">${icon('x')}</button></div>`;
}
A.newCatOff = () => { store.set('newCatOff', 1); render(); };
A.newCats = async () => {
  const list = newCats(), ics = iconFixes(), ds = descFixes(); if (!list.length && !ics.length && !ds.length) return sheet({ title: 'หมวดแนะนำ', cls: 'small', body: empty('circle-check', 'มีหมวดแนะนำครบแล้ว', 'ถ้าอยากได้หมวดอื่น เพิ่มเองได้ที่หน้าหมวดหมู่') });
  if (ics.length && !await iconsReady()) return; // ใช้ชื่อไอคอนจาก ICON_GROUPS
  const row = c => `<label class="tick"><input type="checkbox" data-nc="${esc(c.id)}">${bubble({ icon: newCatIcon(c, false), color: c.parent ? get('cats', c.parent).color : c.color }, 'nc-b')}<span class="grow">${esc(c.name)}${descOf(c) ? `<small>${esc(descOf(c))}</small>` : ''}</span></label>`;
  const groups = [...groupBy(list, c => c.parent || '')].map(([p, l]) => `<section><h3>${p ? esc(get('cats', p).name) : 'หมวดหลักใหม่'}<small>${TYPES[l[0].type]}</small></h3>${l.map(row).join('')}</section>`).join('');
  const pic = n => `<span class="nw">${icon(n)}${iconName(n)}</span>`;
  const fix = (ics.length ? `<label class="tick"><input type="checkbox" id="nc-icon"><span class="grow">ใช้ไอคอนใหม่ของหมวดเดิม${ics.map(c => `<small>${esc(c.name)}: ${pic(c.icon)} เป็น ${pic(DEFCAT.get(c.id).icon)}</small>`).join('')}</span></label>` : '') + (ds.length ? `<label class="tick"><input type="checkbox" id="nc-desc"><span class="grow">ใส่คำอธิบายให้หมวดเดิม<small>เพิ่มบรรทัดตัวอย่างใต้ชื่อ ${nf0.format(ds.length)} หมวด เช่น ${esc(ds[0].name)}: ${esc(CAT_DESC[ds[0].id])}</small></span></label>` : '');
  const d = sheet({ title: 'หมวดแนะนำ', cls: 'tall', body: `<div class="nc"><p>เลือกเฉพาะที่อยากใช้ ข้อที่ไม่เลือกจะไม่เปลี่ยน รายการและงบเดิมอยู่หมวดเดิม</p>${list.length ? `<button type="button" class="btn sm" id="nc-all">เลือกทั้งหมด</button>${groups}` : ''}${fix ? `<section><h3>ปรับหมวดเดิม</h3>${fix}</section>` : ''}</div>`, foot: '<button class="btn pri" id="nc-ok" disabled></button>' });
  const box = $$('[data-nc]', d), on = id => !!$(id, d)?.checked, ids = () => box.filter(b => b.checked).map(b => b.dataset.nc);
  const paint = () => {
    const n = ids().length, m = on('#nc-icon') || on('#nc-desc'), b = $('#nc-ok', d), all = $('#nc-all', d), e = $('[data-nc=elec]', d); b.disabled = !n && !m; b.textContent = n || (list.length && !m) ? `เพิ่มหมวดที่เลือก${n ? ` (${nf0.format(n)})` : ''}` : 'ปรับหมวดที่เลือก';
    if (all) all.textContent = n === box.length ? 'ไม่เลือกทั้งหมด' : 'เลือกทั้งหมด';
    if (e) $('.nc-b', e.parentElement).innerHTML = icon(newCatIcon(list.find(c => c.id === 'elec'), on('#nc-icon')));
  };
  d.addEventListener('change', paint); $('#nc-all', d)?.addEventListener('click', () => { const v = box.some(b => !b.checked); box.forEach(b => { b.checked = v; }); paint(); }); paint();
  $('#nc-ok', d).onclick = async () => {
    const have = new Set(S.cats.map(c => c.id)), ops = newCatOps({ ids: ids(), icons: on('#nc-icon'), desc: on('#nc-desc') }), n = ops.filter(o => !have.has(o.id)).length;
    if (!ops.length || await commit(ops, n ? `เพิ่มหมวดแล้ว ${nf0.format(n)} หมวด` : 'ปรับหมวดแล้ว')) d.close();
  };
};
