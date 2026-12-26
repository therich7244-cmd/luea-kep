// ชิ้นส่วนหน้าจอที่ใช้ร่วมกัน: แผ่นป๊อปอัป แจ้งเตือน ตัวเลือก ฟอร์มจดรายการ
'use strict';
const A = {}; // การกระทำทั้งหมด เรียกจาก data-act ใน HTML
const store = { get(k) { try { return JSON.parse(localStorage.getItem(APP.id + ':' + k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(APP.id + ':' + k) : localStorage.setItem(APP.id + ':' + k, JSON.stringify(v)); } catch { /* บางเบราว์เซอร์ปิดไว้ */ } } };

// keep = ค้างไว้จนกดปุ่มหรือกดปิด ข้อความอื่นแทรกได้ แล้วของที่ค้างจะกลับมา  อยู่นอกหน้าต่างเสมอ จะได้ไม่บังปุ่มบันทึกในฟอร์ม
function toast(msg, { act, label, bad, keep } = {}) {
  let t = $('#toast'); if (keep) { toast.kept = { msg, act, label }; if (!t.hidden && !toast.stay) return; } toast.stay = !!keep;
  (!keep && document.querySelector('dialog[open]:last-of-type') || document.body).append(t);
  t.className = bad ? 'bad' : ''; t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button data-act="${act}">${esc(label)}</button>` : ''}${keep ? `<button class="tx" data-act="toastOff" aria-label="ปิด">${icon('x')}</button>` : ''}`; t.hidden = false;
  clearTimeout(toast.t); if (!keep) toast.t = setTimeout(toastEnd, act ? 7000 : 3800);
}
const toastEnd = () => { $('#toast').hidden = true; if (toast.kept) toast(toast.kept.msg, { ...toast.kept, keep: true }); };
function sheet({ title, body, foot = '', cls = '', onClose, head = '' }) {
  const d = document.createElement('dialog'); d.className = 'sheet ' + cls;
  d.innerHTML = `<header><h2>${esc(title)}</h2>${head}<button class="ib" data-act="close" aria-label="ปิด">${icon('x')}</button></header><div class="sb">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}`;
  d.setAttribute('aria-label', title);
  let down = null; d.addEventListener('pointerdown', e => { down = e.target; }); d.addEventListener('click', e => { if (e.target === d && down === d) d.close(); });
  d.addEventListener('close', () => { if ($('#toast', d)) document.body.append($('#toast')); if (tip.el && d.contains(tip.el)) document.body.append(tip.el); tip.hide(); d.remove(); onClose?.(); });
  document.body.append(d); d.tabIndex = -1; d.showModal(); d.focus(); return d;
}
A.close = el => el.closest('dialog')?.close();
A.undo = () => { $('#toast').hidden = true; undo(); };
A.toastOff = () => { toast.kept = null; $('#toast').hidden = true; };
// กล่องยืนยัน: choices [{label, v, cls}]
const ask = (title, text, choices) => new Promise(ok => {
  let v = null; const d = sheet({ title, cls: 'small', body: `<p>${esc(text)}</p>`, foot: `<button class="btn" data-v="">ยกเลิก</button>` + choices.map((c, i) => `<button class="btn ${c.cls || 'pri'}" data-v="${i}">${esc(c.label)}</button>`).join(''), onClose: () => ok(v) });
  $$('footer button', d).forEach(b => b.onclick = () => { v = b.dataset.v === '' ? null : choices[+b.dataset.v].v; d.close(); });
});
const bubble = (x, cls = '') => `<span class="bub ${cls}" style="--c:${color(x.color)}">${icon(x.icon)}</span>`;
const field = (label, inner, hint = '') => `<label class="fld"><span>${label}</span>${inner}${hint ? `<small>${hint}</small>` : ''}</label>`;
const opts = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`).join('');
const seg = (act, list, cur) => `<div class="seg" role="group">${list.map(([v, l]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
const empty = (ic, title, text, btn = '') => `<div class="empty">${icon(ic)}<h3>${title}</h3><p>${text}</p>${btn}</div>`;
// ปุ่มล้างข้อความ วางต่อท้ายช่องที่พิมพ์ได้ทุกช่อง ในกล่อง .cx หรือ .search (ช่องต้องมี placeholder เพราะ CSS ใช้ดูว่าว่างหรือไม่)  f = ในฟอร์ม: ปุ่ม Tab ข้ามไปช่องถัดไป
const clearBtn = f => `<button type="button" class="sx" data-act="clearText"${f ? ' tabindex="-1"' : ''} aria-label="ล้างข้อความ">${icon('x')}</button>`;
document.addEventListener('mousedown', e => { if (e.target.closest?.('.sx')) e.preventDefault(); }); // ช่องไม่เสียโฟกัสตอนแตะปุ่ม แป้นพิมพ์จึงไม่หุบ
A.clearText = el => { const i = el.previousElementSibling; i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); i.focus({ preventScroll: true }); };
const swatches = cur => `<div class="sw" role="radiogroup" aria-label="สี">${COLORS.map((_, i) => `<label style="--c:${color(i)}" title="${COLOR_NAMES[i]}"><input type="radio" name="color" value="${i}"${i === (cur | 0) ? ' checked' : ''} aria-label="สี${COLOR_NAMES[i]}"><i></i></label>`).join('')}</div>`;
// รอไอคอนครบก่อนเปิดฟอร์มที่มีตัวเลือกไอคอน คืน false เมื่อโหลดไม่ได้ หรือกำลังรออยู่แล้ว (แตะซ้ำจะได้ไม่เปิดสองฟอร์ม)
const NO_ICONS = 'โหลดไอคอนไม่สำเร็จ ต่ออินเทอร์เน็ตแล้วลองอีกครั้ง', WAIT_ICONS = 'กำลังโหลดไอคอน…';
async function iconsReady() {
  if (hasIcons()) return true; if (iconsReady.on) return false; iconsReady.on = true; const t = setTimeout(() => toast(WAIT_ICONS), 150);
  try { await loadIcons(); if ($('#toast span')?.textContent === WAIT_ICONS) { clearTimeout(toast.t); toastEnd(); } return true; } catch { toast(NO_ICONS, { bad: true }); return false; } finally { clearTimeout(t); iconsReady.on = false; }
}
// ตัวเลือกไอคอน: เลือกกลุ่มก่อน แล้วเห็นเฉพาะกลุ่มนั้น หรือค้นหาข้ามทุกกลุ่ม; start = กลุ่มที่เปิดไว้ ถ้าไม่ระบุใช้กลุ่มของไอคอนปัจจุบัน
const iconName = n => (ICON_GROUPS.map(g => g[3][n]).find(Boolean) || ICON_OLD[n]?.[1] || '').split(' ')[0];
const iconGrid = (cur, col, start) => {
  const old = ICON_OLD[cur], on = start || ICON_GROUPS.find(g => g[3][cur])?.[0] || old?.[0] || ICON_GROUPS[0][0]; // old = ไอคอนที่เลิกให้เลือกแล้วแต่หมวดนี้ใช้อยู่ ให้แสดงไว้ช่องแรก
  return `<div class="ipick"><div class="ip-top"><span class="ip-now">${bubble({ icon: cur, color: col })}<b aria-live="polite">${iconName(cur)}</b></span><span class="search bare"><input type="search" class="ip-q" placeholder="ค้นหา เช่น ประกัน" aria-label="ค้นหาไอคอน" autocomplete="off">${clearBtn()}</span></div>
    <div class="ip-g" role="group" aria-label="กลุ่มไอคอน">${ICON_GROUPS.map(([id, short, , set]) => `<button type="button" data-act="iconGroup" data-v="${id}" aria-pressed="${id === on}">${icon(Object.keys(set)[0])}<span>${short}</span></button>`).join('')}</div>
    <div role="radiogroup" aria-label="ไอคอน">${ICON_GROUPS.map(([id, , full, set]) => `<section data-g="${id}"${id === on ? '' : ' hidden'}><h4>${full}</h4><div class="igrid">${Object.entries(old?.[0] === id ? { [cur]: old[1], ...set } : set).map(([n, w]) => `<label title="${w.split(' ')[0]}" data-w="${n} ${w} ${full}"><input type="radio" name="icon" value="${n}"${n === cur ? ' checked' : ''} aria-label="${w}"><i>${icon(n)}</i></label>`).join('')}</div></section>`).join('')}</div><p class="hint ip-none" hidden>ไม่พบไอคอนนี้ ลองคำอื่นหรือเลือกจากกลุ่ม</p></div>`;
};
const iconShow = (box, g, q = '') => { // g = กลุ่มที่เปิด, q = คำค้น (มีคำค้นแล้วจะค้นทุกกลุ่ม)
  let any = false; $$('.ip-g button', box).forEach(b => b.setAttribute('aria-pressed', !q && b.dataset.v === g));
  $$('section', box).forEach(s => { let n = 0; $$('label', s).forEach(l => { const hit = !q || l.dataset.w.toLowerCase().includes(q); l.hidden = !hit; if (hit) n++; }); s.hidden = q ? !n : s.dataset.g !== g; any ||= !s.hidden; });
  $('.ip-g', box).hidden = !!q; $('.ip-none', box).hidden = any; // ซ่อนกลุ่มระหว่างค้นหา ให้ผลลัพธ์อยู่ติดช่องค้นหาบนจอเล็ก
};
A.iconGroup = el => { const box = el.closest('.ipick'); box.dataset.g = el.dataset.v; $('.ip-q', box).value = ''; iconShow(box, el.dataset.v); };
document.addEventListener('input', e => { if (!e.target.matches?.('.ip-q')) return; const box = e.target.closest('.ipick'); box.dataset.g ||= $('.ip-g [aria-pressed=true]', box)?.dataset.v; iconShow(box, box.dataset.g, e.target.value.trim().toLowerCase()); box.scrollIntoView({ block: 'start' }); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('.ip-q')) e.preventDefault(); }); // ไม่ให้ Enter ในช่องค้นหาบันทึกฟอร์ม
document.addEventListener('change', e => { // วงกลมตัวอย่างเปลี่ยนตามไอคอนและสีที่เลือก
  if (!['icon', 'color'].includes(e.target.name)) return; const d = e.target.closest('form'), now = d && $('.ip-now', d); if (!now) return;
  const n = val(d, 'icon'); now.firstElementChild.style.setProperty('--c', color(+val(d, 'color'))); if (n) { $('.i', now).outerHTML = icon(n); $('b', now).textContent = iconName(n); }
});
const val = (d, n) => { const e = d.querySelector(`[name="${n}"]:checked, [name="${n}"]:not([type=radio])`); return e?.type === 'checkbox' ? e.checked : e?.value; };
const amtField = (name, v, label) => field(label, `<span class="amt-in cx"><i>${esc(S.meta.currency)}</i><input name="${name}" id="f-${name}" inputmode="decimal" autocomplete="off" placeholder="0" value="${v ? num(v) : ''}">${clearBtn(1)}</span>`);
const bad = (d, n, msg) => { const e = d.querySelector(`[name="${n}"]`); toast(msg, { bad: true }); (e?.type === 'hidden' ? e.previousElementSibling : e)?.focus(); e?.setAttribute('aria-invalid', 'true'); e?.addEventListener('input', () => e.removeAttribute('aria-invalid'), { once: true }); };

// ---------- ปฏิทิน ----------
// ใช้ของแอพเอง เพราะตัวเลือกวันที่ของเบราว์เซอร์แสดงแต่ ค.ศ. และเปิดไม่ได้เมื่อหน้าเว็บถูกฝังในเว็บอื่น
function calendar({ value, title = 'เลือกวันที่', optional = false }) {
  return new Promise(ok => {
    let out = null, cur = isISO(value) ? value : today();
    const T = today(), d = sheet({ title, cls: 'cal', body: '<div id="cal-b"></div>', foot: `${optional ? '<button class="btn" id="cal-x">ไม่ใส่วันที่</button>' : ''}<button class="btn pri" id="cal-ok">${icon('check')}ใช้วันที่นี้</button>`, onClose: () => ok(out) });
    const done = v => { out = v; d.close(); };
    // ช่องเดือนและปีสร้างครั้งเดียวแล้วใช้ตัวเดิมตลอด: บน iPhone ถ้าสร้างใหม่หรือสั่งโฟกัสหลังเลือก รายการที่ลอยอยู่จะเปิดซ้ำ
    $('#cal-b', d).innerHTML = `<p class="cal-t" aria-live="polite"></p>
        <div class="cal-h"><button class="ib" data-m="-1" aria-label="เดือนก่อน">${icon('chevron-left')}</button><select id="cal-m" aria-label="เดือน">${opts(MONTH.map((x, i) => [i, x]), -1)}</select><select id="cal-y" aria-label="ปี พ.ศ. (ค.ศ.)"></select><button class="ib" data-m="1" aria-label="เดือนถัดไป">${icon('chevron-right')}</button></div>
        <div class="cal-g"></div>
        <div class="chips">${[['วันนี้', 0], ['เมื่อวาน', -1], ['พรุ่งนี้', 1]].map(([l, k]) => `<button class="chip" data-q="${addDays(T, k)}">${l}</button>`).join('')}</div>`;
    const sm = $('#cal-m', d), sy = $('#cal-y', d), Y = new Date().getFullYear();
    const draw = focus => {
      const c = toDate(cur), y = c.getFullYear(), m = c.getMonth(), first = iso(new Date(y, m, 1)), n = new Date(y, m + 1, 0).getDate(), pad = (toDate(first).getDay() - S.meta.weekStart + 7) % 7;
      if (![...sy.options].some(o => +o.value === y)) { const y0 = Math.min(y, Y - 80), y1 = Math.max(y, Y + 30); sy.innerHTML = opts(Array.from({ length: y1 - y0 + 1 }, (_, i) => [y1 - i, both(y1 - i)]), y); }
      sm.value = m; sy.value = y;
      $('.cal-t', d).innerHTML = `<b>วัน${DOWL[c.getDay()]}ที่ ${c.getDate()} ${MONTH[m]}</b><span>พ.ศ. ${y + 543} · ค.ศ. ${y}</span>`;
      $('.cal-g', d).innerHTML = `${Array.from({ length: 7 }, (_, i) => `<i>${DOW[(i + S.meta.weekStart) % 7]}</i>`).join('')}${'<span></span>'.repeat(pad)}${Array.from({ length: n }, (_, i) => { const v = addDays(first, i); return `<button data-v="${v}" aria-pressed="${v === cur}" tabindex="${v === cur ? 0 : -1}"${v === T ? ' class="now"' : ''} aria-label="${fBoth(v)}">${i + 1}</button>`; }).join('')}`;
      if (focus) $('.cal-g [aria-pressed=true]', d).focus();
    };
    sm.onchange = () => { cur = addMonths(cur, +sm.value - toDate(cur).getMonth()); draw(); }; sy.onchange = () => { cur = addMonths(cur, (+sy.value - toDate(cur).getFullYear()) * 12); draw(); };
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.v) { if (b.dataset.v === cur && e.detail === 2) return done(cur); cur = b.dataset.v; draw(true); } else if (b.dataset.m) { cur = addMonths(cur, +b.dataset.m); draw(); } else if (b.dataset.q) done(b.dataset.q); });
    d.addEventListener('keydown', e => { if (!e.target.dataset.v) return; const k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (k) { e.preventDefault(); cur = addDays(cur, k); draw(true); } else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); cur = addMonths(cur, e.key === 'PageUp' ? -1 : 1); draw(true); } else if (e.key === 'Enter') { e.preventDefault(); done(cur); } });
    $('#cal-ok', d).onclick = () => done(cur); $('#cal-x', d)?.addEventListener('click', () => done('')); draw(true);
  });
}
// ช่องวันที่ในฟอร์ม: ปุ่มที่เปิดปฏิทิน คู่กับช่องซ่อนที่เก็บค่า YYYY-MM-DD
const dateText = v => v ? fBoth(v) : 'เลือกวันที่';
const dateInput = ({ name = '', id = '', ch = '', value, label, optional = false }) => `<span class="dt"><button type="button" class="btn left" data-act="pickDate" data-opt="${optional ? 1 : ''}" data-label="${esc(label)}" aria-label="${esc(label)} ${dateText(value)}"${id ? ` id="${id}-b"` : ''}>${icon('calendar')}<span class="grow">${dateText(value)}</span></button><input type="hidden"${name ? ` name="${name}"` : ''}${id ? ` id="${id}"` : ''}${ch ? ` data-ch="${ch}"` : ''} value="${value || ''}"></span>`;
A.pickDate = async el => { const h = el.nextElementSibling, v = await calendar({ value: h.value, title: el.dataset.label, optional: !!el.dataset.opt }); if (v == null) return; h.value = v; $('span', el).textContent = dateText(v); el.setAttribute('aria-label', `${el.dataset.label} ${dateText(v)}`); h.dispatchEvent(new Event('change', { bubbles: true })); };

// ---------- ตัวเลือกหมวด ----------
// คำอธิบายแสดงเฉพาะหมวดหลัก หมวดย่อยเก็บไว้แต่ไม่แสดง
const descOf = c => (!c.parent && c.desc) || '';
function pickCat({ type, cur, title = 'เลือกหมวดหมู่', multi = false }) {
  return new Promise(ok => {
    let out = null; const set = new Set(multi ? cur : []);
    const list = q => { const hit = c => !q || `${c.name} ${c.kw || ''} ${descOf(c)}`.toLowerCase().includes(q), a = catTree(type).filter(hit), z = offTree(type).filter(c => hit(c) && (multi || q || c.id === cur)), row = c => `<button class="row${c.parent && !q ? ' sub' : ''}" data-id="${esc(c.id)}" aria-pressed="${multi ? set.has(c.id) : c.id === cur}">${bubble(c)}<span class="grow">${esc(c.name)}${descOf(c) ? `<small>${esc(descOf(c))}</small>` : ''}</span>${(multi ? set.has(c.id) : c.id === cur) ? icon('check') : ''}</button>`; return a.map(row).join('') + (z.length ? `<h3 class="inoff">${multi || !q ? 'ในกรุ' : 'ในกรุ แตะเพื่อเรียกกลับมาใช้'}</h3>${z.map(row).join('')}` : '') || '<p class="mut pad">ไม่พบหมวดนี้ ลองพิมพ์คำอื่นหรือเพิ่มหมวดใหม่</p>'; };
    const d = sheet({ title, cls: 'tall', body: `<div class="search">${icon('search')}<input id="cat-q" type="search" placeholder="ค้นหาหมวด" aria-label="ค้นหาหมวด">${clearBtn()}</div><div class="rows" id="cat-l"></div>`, foot: multi ? '<button class="btn pri" id="cat-ok">ใช้หมวดที่เลือก</button>' : `<button class="btn" id="cat-new">${icon('plus')}หมวดใหม่</button>`, onClose: () => ok(out) });
    const draw = () => { $('#cat-l', d).innerHTML = list($('#cat-q', d).value.trim().toLowerCase()); }; draw();
    $('#cat-q', d).oninput = draw;
    $('#cat-l', d).onclick = async e => { const b = e.target.closest('[data-id]'); if (!b) return; if (multi) { set.has(b.dataset.id) ? set.delete(b.dataset.id) : set.add(b.dataset.id); draw(); } else { const id = b.dataset.id; if (id !== cur && offCat(get('cats', id)) && !await backCat(id)) return; out = id; d.close(); } };
    if (multi) $('#cat-ok', d).onclick = () => { out = [...set]; d.close(); }; else $('#cat-new', d).onclick = async () => { const id = await editCat(null, type); if (id) { out = id; d.close(); } };
  });
}
function pickWallet({ cur, all = false, title = 'เลือกกระเป๋า', not = null, only = null }) {
  return new Promise(ok => {
    let out = null; const b = balances(), row = (id, x, v) => `<button class="row" data-id="${esc(id)}" aria-pressed="${id === cur}">${x}<span class="grow">${v[0]}</span><b class="n">${v[1]}</b>${id === cur ? icon('check') : ''}</button>`;
    const d = sheet({ title, body: `<div class="rows">${all ? row('all', `<span class="bub" style="--c:var(--brand-l)">${icon('wallet')}</span>`, ['ทุกกระเป๋า', money(netWorth())]) : ''}${wallets().filter(w => w.id !== not && (!only || w.kind === only)).map(w => row(w.id, bubble(w), [esc(w.name), money(b.get(w.id))])).join('')}</div>`, onClose: () => ok(out) });
    $('.rows', d).onclick = e => { const x = e.target.closest('[data-id]'); if (x) { out = x.dataset.id; d.close(); } };
  });
}

// ---------- ฟอร์มจดรายการ ----------
// ตัวดูรูปใหญ่ ใช้ในฟอร์มนี้และหน้าจัดการรูป (js/photos.js)
const seePhoto = src => sheet({ title: 'รูปใบเสร็จ', cls: 'photo', body: `<img alt="รูปใบเสร็จ" src="${src}">` });
const lastWallet = () => (ui.wallet !== 'all' && ui.wallet) || (get('wallets', S.meta.lastWallet) && !walOf(S.meta.lastWallet).off && S.meta.lastWallet) || wallets()[0]?.id;
const frequent = type => { const m = new Map(); for (const t of sorted().slice(0, 400)) if (t.type === type && t.cid) m.set(t.cid, (m.get(t.cid) || 0) + 1); const top = [...m].sort((a, b) => b[1] - a[1]).map(x => x[0]); return [...new Set([...top, ...catsBy(type).map(c => c.id)])].map(i => get('cats', i)).filter(c => c && !offCat(c)).slice(0, 7); };
function txForm(init = {}) {
  const old = init.id ? get('txns', init.id) : null;
  const f = { type: 'expense', x: '', date: today(), wid: lastWallet(), wid2: null, cid: null, note: '', noReport: false, fileId: null, rep: '', ...(old ? { ...old, x: num(old.amt).replace(/,/g, '') } : {}), ...init };
  if (old?.debtId) f.debtId = old.debtId;
  // สกุลอื่น: ช่องจำนวนเงินเป็นยอดสกุลเดิม  f.rate = อัตราที่ล็อกไว้  f.fxb = ยอดสกุลหลักที่ผู้ใช้ใส่ตรงๆ (เช่นที่บัตรตัดจริง)
  if (f.fx) { f.cur = f.fx.c; f.x = num(f.fx.a).replace(/,/g, ''); if (old) { f.rate = f.fx.r; f.fxb = old.amt; } } else if (f.cur === undefined) f.cur = f.id ? null : FX.trip();
  delete f.fx; if (f.cur === FX.base()) f.cur = null;
  let photo = f.fileId ? get('files', f.fileId)?.data : f.photo || null, touched = !!f.cid, picked = false; const touch = matchMedia('(pointer:coarse)').matches;
  const save = () => { if (!f.id) store.set('draft', { f: { ...f, photo: null }, at: Date.now() }); };
  const d = sheet({
    title: f.id ? 'แก้ไขรายการ' : 'จดรายการ', cls: 'tx', onClose: () => store.set('draft', null),
    head: !f.id ? (f.debtId ? '' : micBtn('tx-mic')) : `<button class="ib" id="tx-dup" aria-label="ทำสำเนา" title="ทำสำเนา">${icon('copy')}</button><button class="ib" id="tx-del" aria-label="ลบรายการ" title="ลบรายการ">${icon('trash-2')}</button>`,
    body: `<div id="tx-type"></div>
      <div class="big" data-t=""><button type="button" id="tx-cur"></button><input id="tx-amt" aria-label="จำนวนเงิน" autocomplete="off" placeholder="0" ${touch ? 'inputmode="none"' : 'inputmode="decimal"'}>${clearBtn(1)}<output id="tx-eq"></output></div>
      <div id="tx-top" class="tops" role="group" aria-label="รายการที่ใช้บ่อย" hidden></div>
      <div id="tx-fx" hidden></div><div id="tx-pad" class="pad-k" hidden>${['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '.', '0', '⌫', '+'].map(k => `<button type="button" data-k="${k}"${k === '⌫' ? ' aria-label="ลบตัวเลข"' : ''}>${k === '⌫' ? icon('delete') : k}</button>`).join('')}</div>
      <div id="tx-cats"></div>
      <label class="note cx"><span class="sr">บันทึก</span>${icon('pencil')}<input id="tx-note" maxlength="500" list="tx-notes" autocomplete="off" placeholder="บันทึก เช่น ข้าวมันไก่ #ทริปเชียงใหม่">${clearBtn(1)}</label><datalist id="tx-notes"></datalist>
      <div id="tx-meta" class="chips"></div>
      <label class="tog" id="tx-cl"><input type="checkbox" id="tx-claim"><i></i><span>รอเบิกคืน<small>จ่ายแทนไปก่อน ดูยอดได้ที่หน้า “รอเบิก”</small></span></label>
      <details class="more"${f.noReport || photo || f.rep ? ' open' : ''}><summary>ตัวเลือกเพิ่มเติม ${icon('chevron-down')}</summary>
        <div id="tx-photo"></div>${f.debtId ? '' : `<button type="button" class="btn" id="tx-split">${icon('scissors')}แยกบิลเป็นหลายหมวด</button>`}
        ${f.id ? '' : field('ทำซ้ำอัตโนมัติ', `<select id="tx-rep">${opts([['', 'ไม่ทำซ้ำ'], ['day', 'ทุกวัน'], ['week', 'ทุกสัปดาห์'], ['month', 'ทุกเดือน'], ['year', 'ทุกปี']], f.rep)}</select>`)}
        <label class="tog"><input type="checkbox" id="tx-ex"${f.noReport ? ' checked' : ''}><i></i><span>ไม่นับในรายงานและงบ<small>ยอดกระเป๋ายังเปลี่ยนตามปกติ</small></span></label></details>`,
    foot: `${f.id ? '' : '<button class="btn" id="tx-more">บันทึกและจดต่อ</button>'}<button class="btn pri" id="tx-ok">${icon('check')}บันทึก</button>`,
  });
  const amt = $('#tx-amt', d), note = $('#tx-note', d), pad = $('#tx-pad', d);
  const eq = () => { const len = amt.value.length; amt.dataset.n = len > 11 ? 3 : len > 9 ? 2 : len > 6 ? 1 : 0; const v = calc(amt.value), op = /[+\-−×÷*/kก-๙]/i.test(amt.value.slice(1)); $('#tx-eq', d).textContent = op && v != null ? '= ' + num(v) : ''; };
  // ---- สกุลเงิน ----
  const rate = () => f.rate || FX.peek(f.cur, f.date).r, baseAmt = v => f.cur ? f.fxb || FX.conv(v, rate()) : v; let fxOpen = false;
  const drawFx = () => {
    $('#tx-cur', d).innerHTML = `${f.cur || esc(S.meta.currency)}${icon('chevron-down')}`; $('#tx-cur', d).setAttribute('aria-label', `สกุลเงิน ${f.cur || FX.base()} แตะเพื่อเปลี่ยน`); $('#tx-cur', d).classList.toggle('code', !!f.cur);
    const el = $('#tx-fx', d); el.hidden = !f.cur; if (!f.cur) { el.innerHTML = ''; return; } const v = calc(amt.value), r = rate(), q = FX.peek(f.cur, f.date), u = fxUnit(r);
    el.innerHTML = `<p><b>${v ? '= ' + money(baseAmt(v), { raw: true }) : 'แปลงเป็น' + FX.bname() + 'ให้'}</b><span>${rateText(f.cur, r)} · ${f.rate ? 'อัตราที่คุณใส่' : `${fDate(q.day)}${q.seed ? ' (อัตราติดมากับแอพ)' : ''}`}</span></p>${fxOpen ? `<div class="two">${field(`อัตรา ${nf0.format(u)} ${f.cur} เท่ากับกี่${FX.bname()}`, `<span class="cx"><input id="fx-r" inputmode="decimal" autocomplete="off" value="${rateNum(r)}" placeholder=" ">${clearBtn(1)}</span>`)}${field(`หรือใส่ยอด${FX.bname()}ที่จ่ายจริง`, `<span class="cx"><input id="fx-b" inputmode="decimal" autocomplete="off" value="${v ? num(baseAmt(v)) : ''}"${v ? '' : ' disabled'} placeholder=" ">${clearBtn(1)}</span>`)}</div>${f.rate ? `<button type="button" class="btn sm" id="fx-auto2">ใช้อัตรากลางของวันนั้น</button>` : ''}` : `<button type="button" class="btn sm" id="fx-ed">${icon('pencil')}แก้อัตรา</button>`}`;
    $('#fx-ed', el)?.addEventListener('click', () => { fxOpen = true; drawFx(); }); $('#fx-auto2', el)?.addEventListener('click', () => { f.rate = f.fxb = null; save(); drawFx(); });
    $('#fx-r', el)?.addEventListener('change', e => { const n = parseFloat(thaiDigits(e.target.value).replace(/,/g, '')); if (!(n > 0)) { toast('อัตราต้องมากกว่า 0', { bad: true }); return drawFx(); } f.rate = +(n / u).toPrecision(8); f.fxb = null; save(); drawFx(); });
    $$('#fx-r,#fx-b', el).forEach(i => i.addEventListener('blur', () => { if (!i.value) i.value = i.defaultValue; })); // ลบแล้วไม่ได้ใส่ใหม่ คืนค่าที่ใช้อยู่
    $('#fx-b', el)?.addEventListener('change', e => { const b = parseAmount(e.target.value), a = calc(amt.value); if (!(b > 0) || !a) { toast('ใส่ยอดที่จ่ายจริงให้มากกว่า 0', { bad: true }); return drawFx(); } f.fxb = b; f.rate = +(b / a).toPrecision(8); save(); drawFx(); });
  };
  const wantRate = () => { if (f.cur && !f.rate) FX.want(f.date).then(got => { if (got && d.isConnected && !f.rate) drawFx(); }); };
  $('#tx-cur', d).onclick = async () => { const c = await pickCur(f.cur || FX.base()); if (!c) return; f.cur = c === FX.base() ? null : c; f.rate = f.fxb = null; f.parts = null; fxOpen = false; save(); drawAll(); wantRate(); amt.focus(); };
  const drawType = () => {
    $('#tx-type', d).innerHTML = f.debtId ? `<p class="hint">${icon('handshake')}รายการนี้ผูกกับ “หนี้และให้ยืม”</p>` : `<div class="seg wide" role="group">${Object.entries(TYPES).map(([v, l]) => `<button data-v="${v}" aria-pressed="${v === f.type}">${l}</button>`).join('')}</div>`; $('.big', d).dataset.t = f.type;
    $$('#tx-type button', d).forEach(b => b.onclick = () => { if (f.type === b.dataset.v) return; f.type = b.dataset.v; f.cid = null; f.parts = null; touched = false; if (f.type === 'transfer' && !f.wid2) f.wid2 = wallets().find(w => w.id !== f.wid)?.id || null; guess(); drawAll(); });
  };
  const drawCats = () => {
    const el = $('#tx-cats', d); if (f.debtId) { el.innerHTML = ''; return; }
    if (f.type === 'transfer') {
      const box = (k, l) => `<button data-w="${k}"><small>${l}</small><span>${f[k] ? bubble(walOf(f[k])) + esc(walOf(f[k]).name) : 'เลือกกระเป๋า'}</span></button>`;
      el.innerHTML = `<div class="xfer">${box('wid', 'จาก')}<button class="ib" id="tx-swap" aria-label="สลับต้นทางกับปลายทาง">${icon('arrow-left-right')}</button>${box('wid2', 'ไปที่')}</div>`;
      $('#tx-swap', el).onclick = () => { [f.wid, f.wid2] = [f.wid2, f.wid]; drawAll(); }; $$('[data-w]', el).forEach(b => b.onclick = () => wal(b.dataset.w)); return;
    }
    if (f.parts) { el.innerHTML = `<div class="parts">${f.parts.map(x => { const c = get('cats', x.cid) || NOCAT; return `<span>${bubble(c, 's')}<span class="grow">${esc(c.name)}</span><b>${num(x.a)}</b></span>`; }).join('')}<div class="btns"><button type="button" class="btn sm" id="sp-ed">${icon('pencil')}แก้</button><button type="button" class="btn sm" id="sp-no">ไม่แยกแล้ว</button></div></div>`; $('#sp-ed', el).onclick = split; $('#sp-no', el).onclick = () => { f.parts = null; save(); drawCats(); }; return; }
    let list = frequent(f.type); const cur = get('cats', f.cid); if (cur && !list.includes(cur)) list = [cur, ...list.slice(0, 6)];
    el.innerHTML = `<div class="cgrid">${list.map(c => `<button data-id="${esc(c.id)}" aria-pressed="${c.id === f.cid}">${bubble(c)}<span>${esc(c.name)}</span></button>`).join('')}<button data-id="+"><span class="bub all">${icon('ellipsis')}</span><span>ทุกหมวด</span></button></div>`;
    $$('button', el).forEach(b => b.onclick = async () => { let id = b.dataset.id; if (id === '+') id = await pickCat({ type: f.type, cur: f.cid }); if (id) { f.cid = id; touched = picked = true; if (touch) { amt.blur(); pad.hidden = true; } save(); drawCats(); } });
  };
  const split = async () => { const v = calc(amt.value); if (!v || v < 0) { toast('ใส่ยอดรวมของบิลก่อน', { bad: true }); return amt.focus(); } const p = await splitSheet({ total: v, type: f.type, cid: f.cid, unit: f.cur || FX.bname(), parts: f.parts && sum(f.parts, x => x.a) === v ? f.parts : null }); if (p) { f.parts = p; save(); drawCats(); } };
  const wal = async k => { const id = await pickWallet({ cur: f[k], title: k === 'wid2' ? 'โอนไปที่' : 'เลือกกระเป๋า', not: f.type === 'transfer' ? f[k === 'wid' ? 'wid2' : 'wid'] : null }); if (id) { f[k] = id; save(); drawAll(); } };
  const drawMeta = () => {
    const y = addDays(today(), -1), w = walOf(f.wid);
    $('#tx-meta', d).innerHTML = (f.type === 'transfer' ? '' : `<button class="chip" id="tx-w">${bubble(w, 's')}${esc(w.name)}${icon('chevron-down')}</button>`) + `<button class="chip" id="tx-date">${icon('calendar')}<span>${Math.abs(diffDays(f.date, today())) < 2 ? fDay(f.date) + ' ' : ''}${fBoth(f.date)}</span>${icon('chevron-down')}</button>` + (f.date !== today() ? '<button class="chip" data-d="0">วันนี้</button>' : `<button class="chip" data-d="1">เมื่อวาน</button>`);
    $('#tx-w', d)?.addEventListener('click', () => wal('wid')); $('#tx-date', d).onclick = async () => { const v = await calendar({ value: f.date }); if (v) { f.date = v; save(); drawMeta(); drawFx(); wantRate(); } };
    $$('[data-d]', d).forEach(b => b.onclick = () => { f.date = b.dataset.d === '1' ? y : today(); save(); drawMeta(); drawFx(); wantRate(); });
  };
  const drawPhoto = () => {
    $('#tx-photo', d).innerHTML = photo ? `<div class="ph"><button data-see aria-label="ดูรูปใหญ่"><img alt="รูปใบเสร็จ" src="${photo}"></button><button class="btn" data-rmph>${icon('trash-2')}ลบรูป</button></div>` : `<label class="btn file">${icon('camera')}แนบรูปใบเสร็จ<input type="file" accept="image/*" id="tx-file"></label>`;
    $('[data-rmph]', d)?.addEventListener('click', () => { photo = null; f.fileId = null; drawPhoto(); }); $('[data-see]', d)?.addEventListener('click', () => seePhoto(photo));
    $('#tx-file', d)?.addEventListener('change', async e => { try { photo = await shrinkImage(e.target.files[0]); f.fileId = null; drawPhoto(); } catch { toast('เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG', { bad: true }); } });
  };
  // ใช้บ่อย: แตะแล้วได้บันทึก หมวด กระเป๋า และยอดถ้าจดยอดเดิมเป็นประจำ
  let topAmt = '';
  const drawTop = () => {
    const el = $('#tx-top', d), l = f.id || f.debtId || f.parts || f.type === 'transfer' || !topN() ? [] : topList(f.type); el.hidden = !l.length;
    el.innerHTML = l.map((x, i) => `<button type="button" class="chip" data-i="${i}" aria-pressed="${f.cid === x.t.cid && f.note.trim().toLowerCase() === x.t.note.trim().toLowerCase() && !!f.cid}">${bubble(get('cats', x.t.cid), 's')}${esc(x.label.slice(0, 24))}${x.amt && !f.cur ? ` <b>${num(x.amt)}</b>` : ''}</button>`).join('');
    $$('button', el).forEach(b => b.onclick = () => {
      const x = l[+b.dataset.i], left = el.scrollLeft; f.note = note.value = x.t.note; f.cid = x.t.cid; touched = true; if (!walOf(x.t.wid).off) f.wid = x.t.wid;
      if (!f.cur && (!amt.value || amt.value === topAmt)) { topAmt = x.amt ? num(x.amt).replace(/,/g, '') : ''; amt.value = f.x = topAmt; f.fxb = null; eq(); }
      save(); drawAll(); el.scrollLeft = left; amt.focus(); if (!touch) amt.select();
    });
  };
  // รอเบิกคืน: สวิตช์ตรงกับแท็ก #รอเบิก ในบันทึกเสมอ (js/claims.js)
  const claim = $('#tx-claim', d), drawClaim = () => { $('#tx-cl', d).hidden = f.type !== 'expense' || !!f.debtId; claim.checked = hasTag(f.note, WAIT); };
  claim.onchange = () => { const n = claim.checked ? addTag(f.note, WAIT) : dropTag(f.note, WAIT); if (n.length > 500) toast('บันทึกยาวเกินไป ย่อข้อความก่อน แล้วเปิดรอเบิกคืนอีกครั้ง', { bad: true }); else f.note = note.value = n; drawClaim(); save(); };
  const drawAll = () => { drawClaim(); drawTop(); drawType(); drawCats(); drawMeta(); drawFx(); const s = $('#tx-split', d); if (s) s.hidden = f.type === 'transfer'; };
  const guess = () => { if (touched || f.type === 'transfer') return; const g = guessCat(f.note, f.type); f.cid = g?.id || null; };
  amt.value = f.x; note.value = f.note; eq(); drawAll(); drawPhoto(); wantRate(); $('#tx-split', d)?.addEventListener('click', split);
  $('#tx-notes', d).innerHTML = [...new Set(sorted().slice(0, 600).map(t => freshNote(t.note)).filter(Boolean))].slice(0, 60).map(n => `<option value="${esc(n)}">`).join('');
  amt.oninput = () => { amt.value = typedAmt(amt.value); f.x = amt.value; f.fxb = null; eq(); drawFx(); save(); };
  note.oninput = () => { f.note = note.value; drawClaim(); const b = f.cid; guess(); if (b !== f.cid) drawCats(); save(); };
  if (touch) { amt.onfocus = amt.onclick = () => { pad.hidden = false; }; note.onfocus = () => { pad.hidden = true; }; }
  pad.onpointerdown = e => e.preventDefault(); // คงโฟกัสไว้ที่ช่องจำนวนเงิน
  pad.onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; const op = /[+−×÷]$/; if (k === '⌫') amt.value = amt.value.slice(0, -1); else if ('+−×÷'.includes(k)) amt.value = amt.value ? amt.value.replace(op, '') + k : ''; else if (k !== '.' || !/\.\d*$/.test(amt.value)) amt.value += k; amt.oninput(); };
  const ok = async again => {
    const v = calc(amt.value); if (!v || v < 0) { toast('ใส่จำนวนเงินก่อน', { bad: true }); return amt.focus(); }
    if (f.type === 'transfer' && (!f.wid2 || f.wid === f.wid2)) return toast('เลือกกระเป๋าปลายทางที่ต่างจากต้นทาง', { bad: true });
    if (!f.wid) return toast('เลือกกระเป๋าก่อน', { bad: true });
    let extra = []; if (f.type === 'expense' && !f.debtId && !f.parts && note.value.trim() !== (old?.type === 'expense' ? old.note : null)) { const g = await billGuard({ note: note.value.trim(), amt: baseAmt(v), wid: f.wid }); if (!g) return; if (!g.keep) { f.type = 'transfer'; f.cid = null; f.wid = g.wid; f.wid2 = g.wid2; extra = g.ops; } }
    const rep = $('#tx-rep', d)?.value; if (f.parts && sum(f.parts, x => x.a) !== v) return toast('ยอดบิลเปลี่ยน แบ่งหมวดใหม่ให้ครบก่อน', { bad: true }); if (f.parts && rep) return toast('บิลที่แยกหมวดตั้งทำซ้ำไม่ได้ ไปตั้งที่หน้ารายการประจำแทน', { bad: true });
    if (f.cur && !f.rate) { const b = $('#tx-ok', d); b.disabled = true; await FX.ready([f.date]); b.disabled = false; }
    const bv = baseAmt(v), fx = f.cur ? { c: f.cur, a: v, r: rate() } : null; if (!(bv > 0)) return toast('ยอดน้อยกว่าหนึ่งสตางค์', { bad: true });
    const now = Date.now(), ops = [...extra]; let fileId = f.fileId;
    if (photo && !fileId) { fileId = uid(); ops.push(up('files', { id: fileId, data: photo })); }
    if (old?.fileId && old.fileId !== fileId && !S.txns.some(t => t.id !== old.id && t.fileId === old.fileId)) ops.push(rm('files', old.fileId));
    const t = { ...(old || {}), id: f.id || uid(), type: f.type, amt: bv, fx, date: f.date, wid: f.wid, wid2: f.type === 'transfer' ? f.wid2 : null, cid: f.type === 'transfer' || f.debtId ? null : f.cid || (f.type === 'income' ? 'otherin' : 'other'), note: note.value.trim(), noReport: f.debtId ? true : $('#tx-ex', d).checked, fileId: fileId || null, created: old?.created || now, updated: now };
    if (rep) { const r = { id: uid(), type: t.type, amt: bv, fx, cid: t.cid, wid: t.wid, wid2: t.wid2, note: t.note, freq: rep, every: 1, start: t.date, n: 1, auto: true }; t.recurId = r.id; ops.push(up('recurs', r)); }
    if (f.parts) { // ส่วนสุดท้ายรับเศษจากการปัด ผลรวมจึงเท่ายอดบิลเสมอ
      const grp = old?.grp || uid(); let left = bv; f.parts.forEach((x, i) => { const last = i === f.parts.length - 1, a = last ? left : FX.conv(x.a, bv / v); left -= a; ops.push(up('txns', { ...t, id: i ? uid() : t.id, amt: a, fx: fx && { ...fx, a: x.a }, cid: x.cid, grp, created: t.created + i })); });
    } else ops.push(up('txns', t)); if (S.meta.lastWallet !== t.wid) ops.push({ s: 'meta', id: 'app', v: { ...S.meta, lastWallet: t.wid } });
    const l = picked && !f.parts && t.cid && t.cid !== old?.cid ? learnWord(t.note, t.cid) : { ops: [] }; ops.push(...l.ops);
    if (!await commit(ops, (old ? 'แก้ไขแล้ว' : `จดแล้ว ${TYPES[t.type]} ${fx ? `${num(v)} ${f.cur} = ` : ''}${money(bv, { raw: true })}${f.parts ? ` แยก ${f.parts.length} หมวด` : ''}`) + (l.word ? ` จำคำว่า “${l.word}” ไว้ในหมวด${get('cats', t.cid).name}` : ''))) return;
    if (rep) runRecurs();
    if (again) { f.x = f.note = amt.value = note.value = ''; f.cid = f.parts = f.rate = f.fxb = null; touched = picked = false; photo = null; f.fileId = null; if ($('#tx-rep', d)) $('#tx-rep', d).value = ''; eq(); drawAll(); drawPhoto(); amt.focus(); } else d.close();
  };
  $('#tx-ok', d).onclick = () => ok(false); $('#tx-more', d)?.addEventListener('click', () => ok(true));
  d.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target === amt || e.target === note)) { e.preventDefault(); ok(false); } });
  $('#tx-del', d)?.addEventListener('click', () => { d.close(); delTx([f.id]); });
  $('#tx-mic', d)?.addEventListener('click', () => voiceTo(() => $('#tx-mic', d), () => note, t => { const { miss, debt, ...r } = parseLine(t, { one: true })[0] || {}; if (!r.amt && !r.note) return; if (debt || r.type === 'transfer' && !r.wid2) { note.value = f.note = t; return note.oninput(); } const wid = r.wid || f.wid; d.close(); txForm({ ...r, wid, x: r.amt ? num(r.amt).replace(/,/g, '') : '' }); }));
  $('#tx-dup', d)?.addEventListener('click', () => { d.close(); dupTx(old); });
  amt.focus();
}
const delTx = ids => { const ts = ids.map(i => get('txns', i)).filter(Boolean), gone = new Set(ids); return commit([...ts.map(t => rm('txns', t.id)), ...ts.filter(t => t.fileId && !S.txns.some(x => !gone.has(x.id) && x.fileId === t.fileId)).map(t => rm('files', t.fileId))], ts.length > 1 ? `ลบแล้ว ${ts.length} รายการ` : 'ลบรายการแล้ว'); };
A.add = el => txForm({ type: el.dataset.type || 'expense', ...(el.dataset.date ? { date: el.dataset.date } : {}) });
A.tx = el => txForm({ id: el.dataset.id });

// ---------- ฟอร์มอื่นๆ ----------
function formSheet({ title, body, del, onSave }) {
  return new Promise(ok => {
    let out = null; const d = sheet({ title, body: `<form class="frm">${body}</form>`, foot: `${del ? `<button class="btn dan" id="f-del">${icon('trash-2')}ลบ</button>` : ''}<button class="btn pri" id="f-ok">${icon('check')}บันทึก</button>`, onClose: () => ok(out) });
    const go = async () => { const r = await onSave(d); if (r) { out = r; d.close(); } };
    $('#f-ok', d).onclick = go; $('form', d).onsubmit = e => { e.preventDefault(); go(); };
    if (del) $('#f-del', d).onclick = async () => { if (await del(d)) d.close(); };
    if (matchMedia('(pointer:fine)').matches) $('.sb input:not([type=radio],[type=checkbox],[type=hidden])', d)?.focus();
  });
}
async function editCat(id, type = 'expense') {
  if (!await iconsReady()) return;
  const c = id ? get('cats', id) : { name: '', type, icon: 'tag', color: 0, kw: '', parent: null, order: nextOrder(type) }, kids = S.cats.filter(x => x.parent === id && id);
  const p = formSheet({
    title: id ? 'แก้ไขหมวด' : `หมวด${TYPES[type]}ใหม่`,
    body: field('ชื่อหมวด', `<span class="cx"><input name="name" maxlength="60" value="${esc(c.name)}" placeholder="เช่น ค่าเรียนพิเศษ">${clearBtn(1)}</span>`) + (kids.length ? '' : field('อยู่ใต้หมวด', `<select name="parent">${opts([['', 'ไม่มี (เป็นหมวดหลัก)'], ...S.cats.filter(x => x.type === c.type && !x.parent && x.id !== id && (!offCat(x) || x.id === c.parent)).sort((a, b) => a.order - b.order).map(x => [x.id, x.name])], c.parent || '')}</select>`)) + `<div id="cat-desc"${c.parent ? ' hidden' : ''}>${field('คำอธิบาย (ไม่บังคับ)', `<span class="cx"><input name="desc" maxlength="${DESCMAX}" value="${esc(c.desc || '')}" placeholder="เช่น ค่าไฟ ค่าน้ำ อินเทอร์เน็ต">${clearBtn(1)}</span>`)}</div>` + field('คำที่ช่วยเดาหมวดนี้', `<span class="cx"><input name="kw" maxlength="500" value="${esc(c.kw || '')}" placeholder="เว้นวรรคระหว่างคำ">${clearBtn(1)}</span>`, 'เมื่อบันทึกมีคำเหล่านี้ แอพจะเลือกหมวดนี้ให้') + (id && !KEEPCAT.has(id) ? `<label class="tog"><input type="checkbox" name="off"${offCat(c) ? ' checked' : ''}><i></i><span>เก็บเข้ากรุ<small>${kids.length ? 'ซ่อนหมวดนี้และหมวดย่อยจากตัวเลือก' : 'ซ่อนจากตัวเลือก'} แต่รายการเดิมยังอยู่ เรียกกลับมาใช้ได้</small></span></label>` : '') + `<div class="fld"><span>สี</span>${swatches(c.color)}</div><div class="fld"><span>ไอคอน</span>${iconGrid(c.icon, c.color, id ? '' : c.type === 'income' ? 'income' : 'food')}</div>`,
    onSave: async d => { const name = val(d, 'name').trim(); if (!name) return bad(d, 'name', 'ใส่ชื่อหมวดก่อน'); const v = { ...c, id: id || uid(), name, parent: val(d, 'parent') || null, kw: val(d, 'kw').trim(), color: +val(d, 'color'), icon: val(d, 'icon') || c.icon }, desc = val(d, 'desc').trim(); if (!v.parent && (desc || c.desc)) v.desc = desc; const was = offCat(c), off = id && !KEEPCAT.has(id) ? val(d, 'off') : was; if (off && !get('cats', v.parent)?.off) v.off = true; return await commit(off === was ? [up('cats', v)] : catOffOps([v.id], off, v), !id ? 'เพิ่มหมวดแล้ว' : off === was ? 'แก้ไขหมวดแล้ว' : off ? `เก็บ “${name}” เข้ากรุแล้ว${offNote([id])}` : `เรียก “${name}” กลับมาแล้ว`) && v.id; },
    del: id && !KEEPCAT.has(id) && (async () => {
      const ts = S.txns.filter(t => t.cid === id), rs = S.recurs.filter(r => r.cid === id); let to = c.type === 'income' ? 'otherin' : 'other';
      if (ts.length || rs.length) { const p = await pickCat({ type: c.type, title: `ย้าย ${ts.length} รายการไปหมวดไหน` }); if (!p) return false; if (p === id) { toast('เลือกหมวดอื่นที่ไม่ใช่หมวดที่จะลบ', { bad: true }); return false; } to = p; }
      return commit([...ts.map(t => up('txns', { ...t, cid: to })), ...rs.map(r => up('recurs', { ...r, cid: to })), ...kids.map(k => up('cats', { ...k, parent: null, off: offCat(k) })), ...S.budgets.filter(b => b.cids.includes(id)).map(b => { const cids = b.cids.filter(x => x !== id); return cids.length ? up('budgets', { ...b, cids }) : rm('budgets', b.id); }), rm('cats', id)], 'ลบหมวดแล้ว');
    }),
  });
  const d = $('dialog:last-of-type'), up1 = $('[name=parent]', d); if (up1) up1.onchange = () => { $('#cat-desc', d).hidden = !!up1.value; };
  return p;
}
const DOMS = [[0, 'ไม่ระบุ'], ...Array.from({ length: 30 }, (_, i) => [i + 1, `วันที่ ${i + 1}`]), [31, 'สิ้นเดือน']]; // วันตัดรอบและวันครบกำหนดของบัตร
function editWallet(id) {
  const w = id ? get('wallets', id) : { name: '', kind: 'bank', icon: 'landmark', color: S.wallets.length % COLORS.length, init: 0, inTotal: true, order: S.wallets.length }, bal = id ? balances().get(id) : 0;
  const p = formSheet({
    title: id ? 'แก้ไขกระเป๋า' : 'กระเป๋าใหม่',
    body: field('ชื่อกระเป๋า', `<span class="cx"><input name="name" maxlength="60" value="${esc(w.name)}" placeholder="เช่น บัญชีเงินเดือน">${clearBtn(1)}</span>`) + field('ชนิด', `<select name="kind">${opts(Object.entries(KINDS).map(([k, v]) => [k, v[0]]), w.kind)}</select>`)
      + `<div id="w-cyc"${w.kind === 'credit' ? '' : ' hidden'}><div class="two">${field('วันตัดรอบบัญชี', `<select name="cut">${opts(DOMS, w.cut | 0)}</select>`)}${field('วันครบกำหนดชำระ', `<select name="due">${opts(DOMS, w.due | 0)}</select>`)}</div><p class="hint">ดูได้จากใบแจ้งยอดบัตร ใส่ครบทั้งสองวัน แอพจะแยกยอดตามบิลและเตือนก่อนครบกำหนด</p></div>`
      + field(id ? 'ยอดคงเหลือตอนนี้' : 'ยอดตั้งต้น', `<span class="amt-in cx"><i>${esc(S.meta.currency)}</i><input name="bal" inputmode="decimal" autocomplete="off" value="${bal < 0 ? '-' : ''}${bal || id ? num(bal) : ''}" placeholder="0">${clearBtn(1)}</span>`, id ? 'ถ้าแก้ แอพจะปรับยอดตั้งต้นให้ตรงกับยอดจริง' : 'บัตรเครดิตที่มียอดค้าง ให้ใส่ติดลบ เช่น -3500')
      + `<div class="fld"><span>สี</span>${swatches(w.color)}</div><label class="tog"><input type="checkbox" name="inTotal"${w.inTotal ? ' checked' : ''}><i></i><span>นับรวมในเงินทั้งหมด</span></label>${id ? `<label class="tog"><input type="checkbox" name="off"${w.off ? ' checked' : ''}><i></i><span>เก็บเข้ากรุ<small>ซ่อนจากตัวเลือก แต่ประวัติยังอยู่</small></span></label>` : ''}`,
    onSave: async d => {
      const name = val(d, 'name').trim(); if (!name) return bad(d, 'name', 'ใส่ชื่อกระเป๋าก่อน'); const raw = val(d, 'bal').trim(), b = raw ? parseAmount(raw) : 0; if (b == null) return bad(d, 'bal', 'ยอดเงินไม่ถูกต้อง');
      const kind = val(d, 'kind'), off = id ? val(d, 'off') : false; if (off && wallets().filter(x => x.id !== id).length < 1) { toast('ต้องมีกระเป๋าที่ใช้งานอย่างน้อยหนึ่งใบ', { bad: true }); return; }
      const v = { ...w, id: id || uid(), name, kind, icon: kind === w.kind ? w.icon : KINDS[kind][1], color: +val(d, 'color'), init: id ? w.init + b - bal : b, inTotal: val(d, 'inTotal'), off, ...(kind === 'credit' ? { cut: +val(d, 'cut'), due: +val(d, 'due') } : {}) }; if (off && ui.wallet === id) ui.wallet = 'all'; return await commit([up('wallets', v)], id ? 'แก้ไขกระเป๋าแล้ว' : 'เพิ่มกระเป๋าแล้ว') && v.id;
    },
    del: id && (async () => {
      if (S.wallets.length < 2) { toast('ต้องมีกระเป๋าอย่างน้อยหนึ่งใบ', { bad: true }); return false; }
      const ts = S.txns.filter(t => t.wid === id || t.wid2 === id), c = await ask(`ลบ “${w.name}”`, ts.length ? `มี ${ts.length} รายการในกระเป๋านี้ รวมรายการโอนเข้าออก ถ้าลบจะหายไปทั้งหมด ถ้าอยากเก็บประวัติไว้ ให้ใช้ “เก็บเข้ากรุ” แทน` : 'กระเป๋านี้ยังไม่มีรายการ', [{ label: ts.length ? 'ลบพร้อมรายการ' : 'ลบกระเป๋า', v: 1, cls: 'dan' }]);
      if (!c) return false; if (ui.wallet === id) ui.wallet = 'all'; return commit([...ts.map(t => rm('txns', t.id)), ...S.recurs.filter(r => r.wid === id || r.wid2 === id).map(r => rm('recurs', r.id)), rm('wallets', id)], 'ลบกระเป๋าแล้ว');
    }),
  });
  const d = $('dialog:last-of-type'), k = $('[name=kind]', d); k.onchange = () => { $('#w-cyc', d).hidden = k.value !== 'credit'; };
  return p;
}
function editBudget(id) {
  const b = id ? get('budgets', id) : { cids: [], amt: 0, kind: 'month', roll: false, created: today() }; let cids = [...b.cids];
  const p = formSheet({
    title: id ? 'แก้ไขงบ' : 'ตั้งงบใหม่',
    body: amtField('amt', b.amt, 'งบต่อรอบ') + `<p class="hint" id="b-hint"></p><div class="fld"><span>ใช้กับหมวด</span><button type="button" class="btn left" id="b-cats"></button></div>` + field('รอบ', `<select name="kind">${opts([['week', 'รายสัปดาห์'], ['month', 'รายเดือน'], ['year', 'รายปี']], b.kind)}</select>`) + `<label class="tog"><input type="checkbox" name="roll"${b.roll ? ' checked' : ''}><i></i><span>ยกงบที่เหลือไปรอบถัดไป<small>ใช้ไม่หมดรอบนี้ รอบหน้าได้เพิ่ม</small></span></label>`,
    onSave: d => { const amt = parseAmount(val(d, 'amt')); if (!amt || amt < 0) return bad(d, 'amt', 'ใส่จำนวนงบก่อน'); return commit([up('budgets', { ...b, id: id || uid(), cids, amt, kind: val(d, 'kind'), roll: val(d, 'roll') })], 'บันทึกงบแล้ว'); },
    del: id && (() => commit([rm('budgets', id)], 'ลบงบแล้ว')),
  });
  const d = $('dialog:last-of-type'), draw = () => {
    $('#b-cats', d).innerHTML = icon('shapes') + `<span class="grow">${esc(budgetName({ cids }))}</span>` + icon('chevron-right');
    const k = val(d, 'kind'), v = [1, 2, 3].map(n => { const q = period(k, -n); return S.txns.some(t => t.date <= q.to) ? sum(txIn(q).filter(t => t.type === 'expense' && (!cids.length || cids.includes(t.cid) || cids.includes(catOf(t).parent))), t => t.amt) : null; }).filter(x => x != null);
    $('#b-hint', d).textContent = v.length ? `เฉลี่ย ${v.length} รอบที่ผ่านมาใช้ ${moneyR(sum(v) / v.length)}` : 'ยังไม่มีประวัติพอจะแนะนำตัวเลข';
  };
  draw(); $('[name=kind]', d).onchange = draw; $('#b-cats', d).onclick = async () => { const r = await pickCat({ type: 'expense', cur: cids, multi: true, title: 'เลือกหมวด (ไม่เลือก = ทั้งหมด)' }); if (r) { cids = r; draw(); } };
  return p;
}
async function editGoal(id) {
  if (!await iconsReady()) return;
  const g = id ? get('goals', id) : { name: '', target: 0, due: null, icon: 'target', color: 0, log: [] };
  return formSheet({
    title: id ? 'แก้ไขเป้าหมาย' : 'เป้าหมายใหม่',
    body: field('ออมเพื่ออะไร', `<span class="cx"><input name="name" maxlength="80" value="${esc(g.name)}" placeholder="เช่น ดาวน์รถ">${clearBtn(1)}</span>`) + amtField('target', g.target, 'ยอดที่ต้องการ') + field('อยากได้ภายในวันที่', dateInput({ name: 'due', value: g.due, label: 'วันที่อยากได้', optional: true }), 'ไม่ใส่ก็ได้ ถ้าใส่ แอพจะคำนวณว่าต้องออมเดือนละเท่าไร') + `<div class="fld"><span>สี</span>${swatches(g.color)}</div><div class="fld"><span>ไอคอน</span>${iconGrid(g.icon, g.color)}</div>`,
    onSave: d => { const name = val(d, 'name').trim(), target = parseAmount(val(d, 'target')); if (!name) return bad(d, 'name', 'ใส่ชื่อเป้าหมายก่อน'); if (!target || target < 0) return bad(d, 'target', 'ใส่ยอดที่ต้องการก่อน'); return commit([up('goals', { ...g, id: id || uid(), name, target, due: isISO(val(d, 'due')) ? val(d, 'due') : null, color: +val(d, 'color'), icon: val(d, 'icon') || g.icon })], 'บันทึกเป้าหมายแล้ว'); },
    del: id && (() => commit([rm('goals', id)], 'ลบเป้าหมายแล้ว')),
  });
}
A.goalPut = el => { const g = get('goals', el.dataset.id), out = el.dataset.v === 'out'; return formSheet({ title: `${out ? 'นำเงินออกจาก' : 'กันเงินให้'} “${g.name}”`, body: amtField('amt', 0, 'จำนวนเงิน') + `<p class="hint">เป็นการจดว่ากันเงินไว้เท่าไร ยอดในกระเป๋าจะไม่เปลี่ยน</p>`, onSave: d => { const v = parseAmount(val(d, 'amt')); if (!v || v < 0) return bad(d, 'amt', 'ใส่จำนวนเงินก่อน'); if (out && v > goalSaved(g)) return bad(d, 'amt', 'มากกว่ายอดที่กันไว้'); return commit([up('goals', { ...g, log: [...logKeys(g.log), { id: uid(), date: today(), amt: out ? -v : v }] })], out ? 'นำเงินออกแล้ว' : 'กันเงินให้เป้าหมายแล้ว'); } }); };
function editRecur(id) {
  const r = id ? get('recurs', id) : { type: 'expense', amt: 0, cid: 'bills', wid: lastWallet(), wid2: null, note: '', freq: 'month', every: 1, start: today(), end: null, n: 0, auto: true }; let { type, cid } = r;
  const next = id ? nextOf(r) || r.start : r.start;
  const p = formSheet({
    title: id ? 'แก้ไขรายการประจำ' : 'รายการประจำใหม่',
    body: `<div id="r-type"></div>` + amtField('amt', r.amt, 'จำนวนเงิน') + field('บันทึก', `<span class="cx"><input name="note" maxlength="500" value="${esc(r.note)}" placeholder="เช่น ค่าเช่าห้อง">${clearBtn(1)}</span>`) + `<div id="r-cat"></div>` + field('กระเป๋า', `<select name="wid">${opts(wallets(true).map(w => [w.id, w.name]), r.wid)}</select>`) + `<div id="r-to">${field('โอนไปที่', `<select name="wid2">${opts(wallets(true).map(w => [w.id, w.name]), r.wid2 || wallets().find(w => w.id !== r.wid)?.id)}</select>`)}</div>`
      + `<div class="two">${field('ทุกๆ', `<span class="cx"><input name="every" type="number" min="1" max="99" value="${r.every}" placeholder=" ">${clearBtn(1)}</span>`)}${field('หน่วย', `<select name="freq">${opts(Object.entries(FREQ), r.freq)}</select>`)}</div><div class="two">${field('ครั้งถัดไป', dateInput({ name: 'start', value: next, label: 'ครั้งถัดไป' }))}${field('สิ้นสุด (ไม่ใส่ก็ได้)', dateInput({ name: 'end', value: r.end, label: 'วันสิ้นสุด', optional: true }))}</div>`
      + `<label class="tog"><input type="checkbox" name="auto"${r.auto ? ' checked' : ''}><i></i><span>ลงรายการให้อัตโนมัติ<small>ถ้าปิด แอพจะเตือนให้กดยืนยันก่อน เหมาะกับบิลที่ยอดไม่เท่ากัน</small></span></label>${id ? `<label class="tog"><input type="checkbox" name="off"${r.off ? ' checked' : ''}><i></i><span>พักไว้ก่อน</span></label>` : ''}`,
    onSave: async d => {
      const amt = parseAmount(val(d, 'amt')), start = val(d, 'start'), end = val(d, 'end'), wid = val(d, 'wid'), wid2 = val(d, 'wid2'); if (!amt || amt < 0) return bad(d, 'amt', 'ใส่จำนวนเงินก่อน'); if (!isISO(start)) return bad(d, 'start', 'ใส่วันที่ครั้งถัดไป'); if (end && end < start) return bad(d, 'end', 'วันสิ้นสุดต้องไม่ก่อนครั้งถัดไป'); if (type === 'transfer' && wid === wid2) return bad(d, 'wid2', 'ปลายทางต้องต่างจากต้นทาง');
      let G = null; if (type === 'expense' && val(d, 'note').trim() !== (id ? r.note : null)) { G = await billGuard({ note: val(d, 'note').trim(), amt, wid }); if (!G) return; if (G.keep) G = null; }
      const freq = val(d, 'freq'), every = clamp(+val(d, 'every') | 0, 1, 99), same = id && start === next && freq === r.freq && every === r.every; // ไม่แตะจังหวะเดิมถ้าไม่ได้แก้ตาราง
      const okd = await commit([...(G?.ops || []), up('recurs', { ...r, id: id || uid(), type: G ? 'transfer' : type, amt, cid: G || type === 'transfer' ? null : cid, wid: G ? G.wid : wid, wid2: G ? G.wid2 : type === 'transfer' ? wid2 : null, note: val(d, 'note').trim(), fx: r.fx && amt === r.amt ? r.fx : null, freq, every, start: same ? r.start : start, n: same ? r.n : 0, end: isISO(end) ? end : null, auto: val(d, 'auto'), off: id ? val(d, 'off') : false })], 'บันทึกรายการประจำแล้ว'); if (okd) runRecurs(); return okd;
    },
    del: id && (() => commit([rm('recurs', id)], 'ลบรายการประจำแล้ว รายการที่จดไปแล้วยังอยู่')),
  });
  const d = $('dialog:last-of-type'), draw = () => {
    $('#r-type', d).innerHTML = `<div class="seg wide">${Object.entries(TYPES).map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === type}">${l}</button>`).join('')}</div>`; $$('#r-type button', d).forEach(b => b.onclick = () => { type = b.dataset.v; cid = type === 'income' ? 'salary' : 'bills'; if (!get('cats', cid)) cid = type === 'income' ? 'otherin' : 'other'; draw(); });
    $('#r-to', d).hidden = type !== 'transfer'; const c = get('cats', cid) || NOCAT; $('#r-cat', d).innerHTML = type === 'transfer' ? '' : `<div class="fld"><span>หมวด</span><button type="button" class="btn left">${bubble(c, 's')}<span class="grow">${esc(c.name)}</span>${icon('chevron-right')}</button></div>`; const b = $('#r-cat button', d); if (b) b.onclick = async () => { const i = await pickCat({ type, cur: cid }); if (i) { cid = i; draw(); } };
  }; draw(); return p;
}
A.recPay = el => { const r = get('recurs', el.dataset.id), d = nextOf(r); if (!d) return; return formSheet({ title: r.note || 'ยืนยันรายการ', body: amtField('amt', r.amt, `ยอดรอบ ${fDate(d)}`) + field('วันที่ลงรายการ', dateInput({ name: 'date', value: d > today() ? today() : d, label: 'วันที่ลงรายการ' })), onSave: x => { const amt = parseAmount(val(x, 'amt')); if (!amt || amt < 0) return bad(x, 'amt', 'ใส่จำนวนเงินก่อน'); return commit([up('txns', { ...recTx(r, d), id: uid(), amt, date: isISO(val(x, 'date')) ? val(x, 'date') : d }), up('recurs', { ...r, n: (r.n || 0) + 1 })], 'ลงรายการแล้ว'); } }); };
A.recSkip = el => { const r = get('recurs', el.dataset.id); return commit([up('recurs', { ...r, n: (r.n || 0) + 1 })], 'ข้ามรอบนี้แล้ว'); };
function editDebt(id) {
  const x = id ? get('debts', id) : { dir: 'lend', person: '', due: null, note: '' };
  return formSheet({
    title: id ? 'แก้ไข' : 'จดหนี้หรือให้ยืม',
    body: (id ? '' : field('แบบไหน', `<select name="dir">${opts([['lend', 'ฉันให้คนอื่นยืม'], ['borrow', 'ฉันยืมคนอื่น']], x.dir)}</select>`)) + field('ชื่อคนหรือเจ้าหนี้', `<span class="cx"><input name="person" maxlength="80" value="${esc(x.person)}" placeholder="เช่น พี่นก">${clearBtn(1)}</span>`) + (id ? '' : amtField('amt', 0, 'จำนวนเงิน') + field('กระเป๋า', `<select name="wid">${opts(wallets().map(w => [w.id, w.name]), lastWallet())}</select>`) + field('วันที่', dateInput({ name: 'date', value: today(), label: 'วันที่' }))) + field('กำหนดคืน (ไม่ใส่ก็ได้)', dateInput({ name: 'due', value: x.due, label: 'กำหนดคืน', optional: true })) + (id ? '' : '<p class="hint">เงินจะเข้าหรือออกจากกระเป๋าจริง แต่ไม่ถูกนับเป็นรายรับหรือรายจ่ายในรายงาน</p>'),
    onSave: d => {
      const person = val(d, 'person').trim(), due = isISO(val(d, 'due')) ? val(d, 'due') : null; if (!person) return bad(d, 'person', 'ใส่ชื่อก่อน'); if (id) return commit([up('debts', { ...x, person, due })], 'แก้ไขแล้ว');
      const amt = parseAmount(val(d, 'amt')), dir = val(d, 'dir'), n = uid(), date = val(d, 'date'); if (!amt || amt < 0) return bad(d, 'amt', 'ใส่จำนวนเงินก่อน'); if (!isISO(date)) return bad(d, 'date', 'ใส่วันที่ก่อน');
      return commit([up('debts', { id: n, dir, person, due, note: '' }), up('txns', debtRow(n, dir === 'lend' ? 'expense' : 'income', amt, date, val(d, 'wid'), dir === 'lend' ? `ให้ ${person} ยืม` : `ยืมจาก ${person}`))], 'จดแล้ว');
    },
    del: id && (async () => { const ts = debtTx(id), c = await ask(`ลบรายการของ ${x.person}`, 'เลือกว่าจะทำอย่างไรกับเงินที่เข้าออกกระเป๋าไปแล้ว', [{ label: 'ลบทั้งหมด', v: 'all', cls: 'dan' }, { label: 'เก็บรายการเงินไว้', v: 'keep' }]); return c && commit([...ts.map(t => c === 'all' ? rm('txns', t.id) : up('txns', { ...t, debtId: null })), rm('debts', id)], 'ลบแล้ว'); }),
  });
}
const debtRow = (debtId, type, amt, date, wid, note) => ({ id: uid(), type, amt, date, wid, wid2: null, cid: null, note, noReport: true, debtId, created: Date.now(), updated: Date.now() });
A.debtPay = el => { const x = get('debts', el.dataset.id), i = debtInfo(x), lend = x.dir === 'lend'; return formSheet({ title: lend ? `${x.person} คืนเงิน` : `คืนเงิน ${x.person}`, body: amtField('amt', i.left, 'จำนวนเงิน') + field(lend ? 'เข้ากระเป๋า' : 'จ่ายจากกระเป๋า', `<select name="wid">${opts(wallets().map(w => [w.id, w.name]), lastWallet())}</select>`) + field('วันที่', dateInput({ name: 'date', value: today(), label: 'วันที่' })), onSave: d => { const amt = parseAmount(val(d, 'amt')), date = val(d, 'date'); if (!amt || amt < 0) return bad(d, 'amt', 'ใส่จำนวนเงินก่อน'); if (!isISO(date)) return bad(d, 'date', 'ใส่วันที่ก่อน'); return commit([up('txns', debtRow(x.id, lend ? 'income' : 'expense', amt, date, val(d, 'wid'), lend ? `${x.person} คืนเงิน` : `คืนเงิน ${x.person}`))], 'จดการคืนเงินแล้ว'); } }); };
Object.assign(A, { cat: el => editCat(el.dataset.id || null, el.dataset.type), wallet: el => editWallet(el.dataset.id || null), budget: el => editBudget(el.dataset.id || null), goal: el => editGoal(el.dataset.id || null), recur: el => editRecur(el.dataset.id || null), debt: el => editDebt(el.dataset.id || null) });
