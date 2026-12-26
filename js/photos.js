// จัดการรูปใบเสร็จ: ดูขนาด เลือก และลบรูปเก่าเพื่อเพิ่มพื้นที่  รายการยังอยู่ แค่ไม่มีรูป
'use strict';
// ขนาดโดยประมาณจากข้อความ base64 หลังจุลภาค
const picBytes = data => { const s = String(data ?? ''); return Math.round((s.length - s.indexOf(',') - 1) * 3 / 4); };
const sizeText = b => b >= 1073741824 ? `${(b / 1073741824).toFixed(1)} GB` : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${nf0.format(Math.ceil(b / 1024))} KB`;
// รูปทั้งหมด txs = รายการที่ใช้รูปนี้ ใหม่ก่อน (ว่าง = ไม่ได้ผูกกับรายการ)  date = วันที่ของรายการล่าสุดที่ใช้
const picList = () => cached('pics', () => { const by = groupBy(sorted().filter(t => t.fileId), t => t.fileId); return S.files.map(f => { const txs = by.get(f.id) || []; return { id: f.id, size: picBytes(f.data), txs, date: txs[0]?.date || null }; }); });
const picFree = () => picList().filter(p => !p.txs.length).map(p => p.id);
// ใช้วันที่ของรายการ ถ้าหลายรายการใช้รูปเดียวกัน ทุกรายการต้องเก่ากว่ากำหนด
const picOld = (months = 12) => { const cut = addMonths(today(), -months); return picList().filter(p => p.date && p.date < cut).map(p => p.id); };
const picSort = by => [...picList()].sort((a, b) => (by === 'date' ? (a.date ? 0 : 1) - (b.date ? 0 : 1) || (a.date || '').localeCompare(b.date || '') : 0) || b.size - a.size || (a.id < b.id ? -1 : 1));
const picDelOps = ids => { const gone = new Set(ids.filter(i => get('files', i))); return [...S.txns.filter(t => gone.has(t.fileId)).map(t => up('txns', { ...t, fileId: null })), ...[...gone].map(i => rm('files', i))]; };
const picTotal = l => sum(l, p => p.size);

// การ์ดในหน้าข้อมูลและสำรอง  บรรทัด #pic-q เติมใน mount ของหน้านั้น
const picCard = () => { const l = picList(); return card('รูปใบเสร็จ', `<p>${l.length ? `<b>${nf0.format(l.length)} รูป</b> รวมประมาณ ${sizeText(picTotal(l))}` : 'ยังไม่มีรูปใบเสร็จ'}</p><p class="mut" id="pic-q"></p><div class="btns"><button class="btn" data-act="photos"${l.length ? '' : ' disabled'}>${icon('image')}จัดการรูป</button></div>`); };
const picQuota = e => e?.quota ? `เบราว์เซอร์ให้แอพใช้พื้นที่ได้ประมาณ ${sizeText(e.quota)} ตอนนี้ใช้ไป ${sizeText(e.usage || 0)}` : '';

const PICS = 40; // แสดงทีละกี่รูป
// ผูกกับปุ่มใน js/app.js ไฟล์นี้จึงไม่เรียกไฟล์อื่นตอนโหลด
function managePhotos() {
  if (atLock() || $('#ph-l')) return; $('#toast').hidden = true; // เปิดจาก toast ตอนพื้นที่เต็มได้
  let by = 'size', n = PICS; const on = new Set();
  const d = sheet({ title: 'จัดการรูปใบเสร็จ', cls: 'tall', onClose: () => { managePhotos.draw = null; }, body: '<div class="phm"><p id="ph-s"></p><div class="seg" role="group" aria-label="เรียงตาม"><button data-by="size">ขนาดใหญ่ก่อน</button><button data-by="date">เก่าก่อน</button></div><div class="chips"><button class="chip" id="ph-old"></button><button class="chip" id="ph-free"></button></div><div id="ph-l"></div></div>', foot: `<button class="btn dan" id="ph-del">${icon('trash-2')}<span></span></button>` });
  const row = p => {
    const t = p.txs[0], more = p.txs.length > 1 ? ` · ใช้ร่วมกัน ${nf0.format(p.txs.length)} รายการ` : '', name = t ? t.note || catOf(t).name : 'ไม่ได้ผูกกับรายการ';
    return `<li><input type="checkbox" id="ph-${p.id}" data-id="${p.id}"${on.has(p.id) ? ' checked' : ''}><button data-see="${p.id}" aria-label="ดูรูปใหญ่ ${esc(name)}"><img alt="" loading="lazy" decoding="async"></button><label for="ph-${p.id}"><b>${esc(name)}</b><small>${t ? fDate(t.date, { year: true }) : 'ไม่มีรายการไหนใช้รูปนี้'}</small><small>${t ? `${money(t.amt)} · ` : ''}${sizeText(p.size)}${more}</small></label></li>`;
  };
  const all = l => l.length > 0 && l.every(i => on.has(i)), picked = () => picList().filter(p => on.has(p.id));
  // ตัวเลขและปุ่มเท่านั้น ไม่วาดรายการใหม่ รูปย่อจึงไม่กะพริบตอนติ๊ก
  const paint = () => {
    const l = picked(), old = picOld(), free = picFree(), chip = (e, ids, t) => { e.textContent = `${all(ids) ? 'ไม่' : ''}${t} (${nf0.format(ids.length)})`; e.disabled = !ids.length; e.setAttribute('aria-pressed', all(ids)); };
    chip($('#ph-old', d), old, 'เลือกรูปที่เก่ากว่า 12 เดือน'); chip($('#ph-free', d), free, 'เลือกรูปที่ไม่ได้ผูกกับรายการ');
    $$('[data-id]', d).forEach(e => { e.checked = on.has(e.dataset.id); }); $$('[data-by]', d).forEach(e => e.setAttribute('aria-pressed', e.dataset.by === by));
    $('#ph-del', d).disabled = !l.length; $('#ph-del span', d).textContent = l.length ? `ลบรูปที่เลือก ${nf0.format(l.length)} รูป (${sizeText(picTotal(l))})` : 'ลบรูปที่เลือก';
  };
  const draw = () => {
    const l = picSort(by), top = $('.sb', d).scrollTop; for (const i of on) if (!get('files', i)) on.delete(i);
    $('#ph-s', d).textContent = l.length ? `${nf0.format(l.length)} รูป รวมประมาณ ${sizeText(picTotal(l))}` : ''; $$('.seg,.chips', d).forEach(e => { e.hidden = !l.length; });
    $('#ph-l', d).innerHTML = l.length ? `<ul class="phl">${l.slice(0, n).map(row).join('')}</ul>${l.length > n ? `<button class="btn" id="ph-more">แสดงเพิ่ม (เหลือ ${nf0.format(l.length - n)} รูป)</button>` : ''}` : empty('image', 'ไม่มีรูปใบเสร็จแล้ว', 'แนบรูปได้ตอนจดรายการ ที่ “ตัวเลือกเพิ่มเติม”');
    $$('[data-see] img', d).forEach(e => { e.src = get('files', e.parentNode.dataset.see).data; }); paint(); $('.sb', d).scrollTop = top;
  };
  const flip = ids => { const off = all(ids); for (const i of ids) off ? on.delete(i) : on.add(i); paint(); };
  d.addEventListener('change', e => { const i = e.target.dataset.id; if (!i) return; e.target.checked ? on.add(i) : on.delete(i); paint(); });
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.by) { by = b.dataset.by; n = PICS; draw(); $('.sb', d).scrollTop = 0; } else if (b.dataset.see) { const f = get('files', b.dataset.see); if (f) seePhoto(f.data); }
    else if (b.id === 'ph-more') { const k = n; n += PICS; draw(); $$('.phl input', d)[k]?.focus({ preventScroll: true }); } else if (b.id === 'ph-old') flip(picOld()); else if (b.id === 'ph-free') flip(picFree());
  });
  $('#ph-del', d).onclick = async () => {
    const l = picked(); if (!l.length) return; const k = nf0.format(l.length);
    if (!await ask(`ลบรูป ${k} รูป`, `จะได้พื้นที่คืนประมาณ ${sizeText(picTotal(l))} รายการยังอยู่ครบ แค่ไม่มีรูป${SY.on() ? ' รูปจะถูกลบจากทุกเครื่องที่ซิงก์และจาก Google Drive ด้วย' : ''}`, [{ label: 'ลบรูป', v: 1, cls: 'dan' }])) return;
    if (await commit(picDelOps(l.map(p => p.id)))) { draw(); toast(`ลบแล้ว ${k} รูป`, { act: 'photoUndo', label: 'เลิกทำ' }); }
  };
  managePhotos.draw = draw; draw();
}
// เปิดซิงก์อยู่: คืนรูปด้วย id ใหม่ เพราะอีกเครื่องอาจรับการลบ id เดิมไปแล้ว ซิงก์รอบหน้ารูปจะถูกลบซ้ำ
const picBack = ops => { const m = new Map(ops.filter(o => o.s === 'files' && o.v).map(o => [o.id, uid()])); return ops.map(o => o.s === 'files' && o.v ? up('files', { ...o.v, id: m.get(o.id) }) : o.s === 'txns' && m.has(o.v?.fileId) ? up('txns', { ...o.v, fileId: m.get(o.v.fileId) }) : o); };
// เลิกทำแบบเดียวกับที่อื่น แล้ววาดแผ่นที่เปิดค้างอยู่ใหม่
async function undoPhotos() { $('#toast').hidden = true; if (undoOps && SY.on()) undoOps = picBack(undoOps); await undo(); managePhotos.draw?.(); }
