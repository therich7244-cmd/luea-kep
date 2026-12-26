// จุดเริ่มแอพ: เส้นทาง เหตุการณ์ การนำเข้า ล็อก และติดตั้ง
'use strict';
var installEvt = null;
const NAV = [['overview', 'house', 'ภาพรวม'], ['list', 'list-ordered', 'รายการ'], ['reports', 'chart-pie', 'รายงาน'], null, ['budgets', 'target', 'งบประมาณ'], ['goals', 'piggy-bank', 'เป้าหมายออม'], ['recurring', 'repeat', 'รายการประจำ'], ['debts', 'handshake', 'หนี้และให้ยืม'], ['ahead', 'calendar-clock', 'เงินล่วงหน้า'], null, ...MORE];
const TABS = [['overview', 'house', 'ภาพรวม'], ['list', 'list-ordered', 'รายการ'], null, ['budgets', 'target', 'วางแผน'], ['reports', 'chart-pie', 'รายงาน']];
const inPlan = r => PLAN.some(p => p[0] === r);
const go = r => { if (location.hash === '#' + r) { ui.route = r; render(true); } else location.hash = r; };
const hostTheme = document.documentElement.getAttribute('data-theme');
function applyTheme() { const t = S.meta.theme, e = document.documentElement; if (t !== 'auto') e.setAttribute('data-theme', t); else if (applyTheme.on) hostTheme ? e.setAttribute('data-theme', hostTheme) : e.removeAttribute('data-theme'); applyTheme.on = t !== 'auto'; }
function render(top = false) {
  if (ui.drag) { ui.drag.dirty = true; return; } // กำลังลากหมวดอยู่ วาดใหม่เมื่อปล่อย
  try { drawPage(top); } catch (e) { Guard.page(e); } // วาดไม่ได้ แสดงการ์ดแทนหน้าว่าง (js/guard.js)
}
function drawPage(top) {
  const r = V[ui.route] ? ui.route : 'overview', v = V[r](), y = scrollY, fid = document.activeElement?.closest('#view, #hero') && document.activeElement.id; applyTheme();
  if (ui.wallet !== 'all' && !get('wallets', ui.wallet)) ui.wallet = 'all';
  $('#hero').innerHTML = v.hero || ''; $('#view').innerHTML = v.html + pageFoot(); $('#view').className = 'v-' + r; document.body.classList.toggle('has-hero', !!v.hero); tip.hide();
  const w = walOf(ui.wallet); $('#wal-btn').innerHTML = ui.wallet === 'all' ? `${icon('wallet')}<span>ทุกกระเป๋า</span>${icon('chevron-down')}` : `${bubble(w, 's')}<span>${esc(w.name)}</span>${icon('chevron-down')}`;
  $('#wal-btn').hidden = !['overview', 'list', 'reports'].includes(r);
  $$('[data-r]').forEach(a => a.setAttribute('aria-current', a.dataset.r === r || (a.dataset.tab && a.dataset.r === 'budgets' && inPlan(r)) ? 'page' : 'false'));
  v.mount?.(); AN.run(); scrollTo(0, top === true ? 0 : y); topEdge();
  if (fid) { const e = document.getElementById(fid); if (e && e !== document.activeElement && !(e.tagName === 'SELECT' && matchMedia('(pointer:coarse)').matches)) { // จอสัมผัส: โฟกัสช่องเลือกซ้ำทำให้รายการที่ลอยอยู่เปิดอีกครั้งบน iPhone
    e.focus({ preventScroll: true }); if (e.type === 'search') e.setSelectionRange(e.value.length, e.value.length); } }
}
// ข้อความในแถบเขียวสีพื้นเดียวกับแถบบน ถ้าเลื่อนลอดไปครึ่งตัวจะเหลือเศษอักษร จึงซ่อนทั้งชิ้นก่อนถึงขอบ
function topEdge() {
  const y = scrollY > 0, edge = $('.top').getBoundingClientRect().bottom + 2; document.body.classList.toggle('scrolled', y);
  $$('#hero .lbl, #hero .total, #hero .io button, #hero figcaption > *').forEach(e => e.classList.toggle('under', y && e.getBoundingClientRect().top < edge));
}
addEventListener('scroll', topEdge, { passive: true }); addEventListener('resize', topEdge);
function route() { let r = location.hash.slice(1); if (r === 'add') { history.replaceState(null, '', '#overview'); r = 'overview'; ui.viaAdd = today(); if (S.wallets.length && !S.meta.pin) setTimeout(() => document.querySelector('dialog[open]') || A.add({ dataset: {} }), 60); } if (r && !V[r]) return; if (r !== 'list') ui.sel = null; ui.route = r || 'overview'; const k = ui.route !== 'list' && ui.back; if (k) { ui.back = null; if (k.r === ui.route) { ui.f = k.f; ui.wallet = k.wallet; } } render(true); if (k && k.r === ui.route) scrollTo(0, k.y); }

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && A[el.dataset.act]) { if (el.tagName !== 'A') e.preventDefault(); A[el.dataset.act](el, e); } });
document.addEventListener('change', e => { const c = e.target.dataset.ch, f = e.target.dataset.file; if (c && C[c]) C[c](e.target.value); if (f && e.target.files[0]) { A[f](e.target.files[0]); e.target.value = ''; } });
document.addEventListener('keydown', e => { if (locked || (DB.bad && !DB.memory) || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,textarea,dialog')) return; if (e.key === 'n' || e.key === 'ื') { e.preventDefault(); A.add({ dataset: {} }); } if (e.key === '/') { e.preventDefault(); if (ui.route !== 'list') { go('list'); setTimeout(() => $('#q')?.focus(), 60); } else $('#q').focus(); } });
addEventListener('hashchange', route);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (ui.route === 'options') render(); });
A.install = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; render(); };

C.theme = v => setMeta({ theme: v }); C.year = v => setMeta({ year: v }); C.currency = v => { setMeta({ currency: v }); if (FX.trip() || FX.recent().length) FX.want(); }; C.monthStart = v => setMeta({ monthStart: +v }); C.weekStart = v => setMeta({ weekStart: +v });

V.claims = claimsPage; C.claimPick = claimPick; A.claimAll = claimAll; A.claimTab = claimShow; A.claimMore = claimMore; A.claimGot = claimGot; // js/claims.js
A.photos = managePhotos; A.photoUndo = undoPhotos; // js/photos.js

// ---------- ข้อมูล ----------
const expList = () => $('#exp-what')?.value === 'view' ? filtered() : sorted();
A.xlsx = async () => { const l = expList(); if (!l.length) return toast('ยังไม่มีรายการให้ส่งออก'); if (await exportXLSX(l)) toast(`ส่งออก Excel แล้ว ${nf0.format(l.length)} รายการ`); };
A.csv = async () => { const l = expList(); if (!l.length) return toast('ยังไม่มีรายการให้ส่งออก'); if (await exportCSV(l)) toast(`ส่งออก CSV แล้ว ${nf0.format(l.length)} รายการ`); };
A.tmpl = () => saveFile(`${APP.id}-template.xlsx`, makeXLSX([{ name: 'รายการ', w: [13, 11, 26, 14, 20, 20, 40, 16, 12, 14], rows: [HEAD, [today(), 'รายจ่าย', 'อาหารและเครื่องดื่ม', 60, 'เงินสด', '', 'ข้าวเที่ยง', ''], [today(), 'รายจ่าย', 'อาหารและเครื่องดื่ม', 1200, 'เงินสด', '', 'ราเมน', '', 'JPY', ''], [today(), 'รายรับ', 'เงินเดือน', 25000, 'บัญชีธนาคาร', '', '', ''], [today(), 'โอนเงิน', '', 1000, 'บัญชีธนาคาร', 'เงินสด', 'ถอนเงิน', '']] }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
A.backup = () => {
  const can = !!crypto.subtle, d = sheet({ title: 'สำรองข้อมูล', body: `<form class="frm"><p>ได้ไฟล์เดียวที่มีทุกอย่าง ควรเก็บไว้นอกเครื่องนี้ เช่น ในคลาวด์ของคุณหรือส่งให้ตัวเอง</p>${can ? field('รหัสผ่านไฟล์ (ไม่ใส่ก็ได้)', `<span class="cx"><input type="password" id="bk-pw" autocomplete="new-password" placeholder=" ">${clearBtn(1)}</span>`, 'ใส่แล้วไฟล์จะถูกเข้ารหัส ถ้าลืมรหัส จะเปิดไฟล์ไม่ได้อีก') + field('ใส่รหัสอีกครั้ง', `<span class="cx"><input type="password" id="bk-pw2" autocomplete="new-password" placeholder=" ">${clearBtn(1)}</span>`) : ''}</form>`, foot: `<button class="btn pri" id="bk-ok">${icon('download')}บันทึกไฟล์สำรอง</button>` });
  const ok = async () => { const pw = $('#bk-pw', d)?.value || ''; if (pw !== ($('#bk-pw2', d)?.value || '')) return toast('รหัสผ่านสองช่องไม่ตรงกัน', { bad: true }); const b = $('#bk-ok', d); b.disabled = true; try { if (await saveFile(`${APP.id}-backup-${stamp()}.json`, await makeBackup(pw), 'application/json')) { d.close(); await setMeta({ lastBackup: today() }, 'บันทึกไฟล์สำรองแล้ว'); } } finally { b.disabled = false; } };
  $('#bk-ok', d).onclick = ok; $('form', d).onsubmit = e => { e.preventDefault(); ok(); };
};
// ถามยืนยันก่อนข้อมูลเดิมหายถาวร: ปุ่มที่มี erase กดได้หลังบันทึกไฟล์สำรองแล้ว หรือติ๊กว่าไม่ต้องสำรอง  ไม่มีรายการหรือเป็นตัวอย่าง = ถามแบบเดิม
const askErase = (title, text, choices) => !S.txns.length || S.meta.sample ? ask(title, text, choices) : new Promise(ok => {
  let v = null, saved = false; const d = sheet({ title, cls: 'small', body: `<p>${esc(text)}</p><button class="btn" id="er-save">${icon('download')}<span>บันทึกไฟล์สำรองก่อน</span></button><label class="tick"><input type="checkbox" id="er-skip"><span>ไม่ต้องสำรอง ฉันเข้าใจว่าข้อมูลเดิมจะหายถาวร</span></label>`, foot: `<button class="btn" data-v="">ยกเลิก</button>` + choices.map((c, i) => `<button class="btn ${c.cls || 'pri'}" data-v="${i}"${c.erase ? ' disabled' : ''}>${esc(c.label)}</button>`).join(''), onClose: () => ok(v) });
  const save = $('#er-save', d), skip = $('#er-skip', d), paint = () => $$('footer button', d).forEach(b => { if (choices[b.dataset.v]?.erase) b.disabled = !saved && !skip.checked; });
  skip.onchange = paint; $$('footer button', d).forEach(b => b.onclick = () => { v = b.dataset.v === '' ? null : choices[+b.dataset.v].v; d.close(); });
  save.onclick = async () => {
    if (locked) return; save.disabled = true;
    try { if (await saveFile(`${APP.id}-backup-${stamp()}.json`, await makeBackup(''), 'application/json')) { saved = true; $('span', save).textContent = 'บันทึกไฟล์สำรองอีกครั้ง'; paint(); await setMeta({ lastBackup: today() }, 'บันทึกไฟล์สำรองแล้ว'); } }
    catch { toast('บันทึกไฟล์สำรองไม่สำเร็จ ลองอีกครั้ง', { bad: true }); } finally { save.disabled = false; }
  };
});
const askPw = msg => new Promise(ok => { let v = null; const d = sheet({ title: 'ไฟล์นี้มีรหัสผ่าน', cls: 'small', body: `<form class="frm">${msg ? `<p class="late">${msg}</p>` : ''}${field('รหัสผ่านไฟล์', `<span class="cx"><input type="password" id="rs-pw" autocomplete="off" placeholder=" ">${clearBtn(1)}</span>`)}</form>`, foot: '<button class="btn pri" id="rs-ok">เปิดไฟล์</button>', onClose: () => ok(v) }); const g = () => { v = $('#rs-pw', d).value; d.close(); }; $('#rs-ok', d).onclick = g; $('form', d).onsubmit = e => { e.preventDefault(); g(); }; $('#rs-pw', d).focus(); });
A.restore = async file => {
  const text = await file.text(); let b, pw, msg;
  for (;;) { try { b = await openBackup(text, pw); break; } catch (e) { if (e.message === 'password' || e.message === 'wrong') { pw = await askPw(e.message === 'wrong' ? 'รหัสผ่านไม่ถูกต้อง ลองอีกครั้ง' : msg); if (!pw) return; continue; } return toast(e.message === 'icons' ? NO_ICONS : e.message === 'newer' ? 'ไฟล์นี้มาจากแอพรุ่นใหม่กว่า อัปเดตแอพก่อนแล้วลองอีกครั้ง' : 'ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอพ หรือไฟล์เสีย', { bad: true }); } }
  if (!b.data.wallets.length) return toast('ไฟล์สำรองนี้ไม่มีข้อมูลกระเป๋า จึงกู้คืนไม่ได้', { bad: true });
  const n = b.data.txns.length, c = await askErase('กู้คืนข้อมูล', `ไฟล์นี้มี ${nf0.format(n)} รายการ ${b.data.wallets.length} กระเป๋า ตอนนี้ในเครื่องมี ${nf0.format(S.txns.length)} รายการ${SY.on() ? ' ถ้าแทนที่ การซิงก์จะปิดไว้ก่อน' : ''}`, [{ label: 'รวมกับของเดิม', v: 'merge', cls: ' ' }, { label: 'แทนที่ทั้งหมด', v: 'replace', erase: true }]); if (!c) return;
  if (c === 'merge') { const ops = [...mergeOps({ data: b.data, dels: b.dels }), ...b.data.files.filter(f => !get('files', f.id) && !DEL.has('files|' + f.id)).map(f => up('files', f))]; if (ops.length && await commit(ops, 'รวมข้อมูลแล้ว', { merge: true })) SY.touch(); return ops.length ? undefined : toast('ข้อมูลในไฟล์มีอยู่ในเครื่องครบแล้ว'); }
  try { await replaceAll(b.data, { ...b.meta, pin: S.meta.pin, started: today(), lastBackup: S.meta.sample ? null : S.meta.lastBackup }); } catch { return toast('กู้คืนไม่สำเร็จ ข้อมูลเดิมยังอยู่ครบ', { bad: true }); }
  ui.wallet = 'all'; ui.f = freshFilter(); render(); toast(`กู้คืนแล้ว ${nf0.format(n)} รายการ`); runRecurs();
};
A.import = async file => {
  let rows; try { rows = await readTable(file); } catch (e) { return toast(e.message === 'xls' ? 'ไฟล์ .xls รุ่นเก่ายังไม่รองรับ เปิดใน Excel แล้วบันทึกเป็น .xlsx ก่อน' : 'อ่านไฟล์นี้ไม่ได้ ใช้ไฟล์ .csv หรือ .xlsx', { bad: true }); }
  rows = rows.map(r => Array.from(r, x => x ?? '')); if (rows.length < 2) return toast('ไฟล์นี้ไม่มีข้อมูล', { bad: true });
  const g = guessMap(rows); if (g.map.cur != null) await FX.want(); const hd = rows[g.at] || [], n = Math.max(...rows.slice(0, 50).map(r => r.length)), cols = [[-1, 'ไม่มี'], ...Array.from({ length: n }, (_, i) => [i, `${colName(i)}: ${String(hd[i] ?? '').slice(0, 30) || '(ว่าง)'}`])]; let wid = lastWallet(), dup = false, plan, sug = [], all = false, hold = false, lab = () => {}; const fix = new Map();
  const fixIds = () => new Map(sug.filter(x => fix.has(x.k)).flatMap(x => x.ids.map(id => [id, fix.get(x.k)])));
  const d = sheet({ title: 'นำเข้ารายการ', cls: 'wide', body: `<p class="mut">${esc(file.name)}</p><details class="more"><summary>จับคู่คอลัมน์ ${icon('chevron-down')}</summary><div class="mapg">${Object.entries(FIELDS).map(([k, [l]]) => field(l, `<select data-k="${k}">${opts(cols, g.map[k] ?? -1)}</select>`)).join('')}${field('รูปแบบวันที่', `<select id="im-o">${opts([['dmy', 'วัน/เดือน/ปี'], ['mdy', 'เดือน/วัน/ปี']], g.order)}</select>`)}${field('ถ้าไม่ระบุกระเป๋า ใช้', `<select id="im-w">${opts(wallets().map(w => [w.id, w.name]), wid)}</select>`)}</div></details><div id="im-r"></div>`, foot: '<button class="btn pri" id="im-ok"></button>' });
  const draw = () => {
    const mo = $('#im-map', d)?.open; plan = planImport(rows, g, wid); sug = suggestCats(plan); const total = plan.ok.length + (dup ? plan.dup.length : 0), prev = [...plan.ok, ...plan.dup].slice(0, 8), cn = t => t.type === 'transfer' ? 'โอนเงิน' : ([...plan.cats.values()].find(c => c.id === t.cid) || get('cats', t.cid) || NOCAT).name, wn = i => ([...plan.wals.values()].find(w => w.id === i) || walOf(i)).name;
    $('#im-r', d).innerHTML = `<div class="imp"><span><b>${nf0.format(plan.ok.length)}</b>พร้อมนำเข้า</span><span><b>${nf0.format(plan.dup.length)}</b>ซ้ำกับที่มี</span><span class="${plan.bad.length ? 'late' : ''}"><b>${nf0.format(plan.bad.length)}</b>อ่านไม่ได้</span></div>${plan.dup.length ? `<label class="tog"><input type="checkbox" id="im-d"${dup ? ' checked' : ''}><i></i><span>นำเข้ารายการซ้ำด้วย</span></label>` : ''}${plan.wals.size || plan.cats.size ? `<p class="hint">จะสร้างใหม่: ${[...[...plan.wals.values()].map(w => 'กระเป๋า ' + w.name), ...[...plan.cats.values()].map(c => 'หมวด ' + c.name)].slice(0, 12).map(esc).join(', ')}${plan.wals.size + plan.cats.size > 12 ? ' และอื่นๆ' : ''}</p>` : ''}${plan.debts ? `<p class="hint">รายการกู้ยืม ${nf0.format(plan.debts)} รายการ จะไม่นับเป็นรายรับหรือรายจ่ายในรายงาน แต่ยอดกระเป๋ายังเปลี่ยนตามปกติ</p>` : ''}${plan.noSign ? '<p class="hint">ไฟล์นี้ไม่มียอดติดลบ แอพจึงแยกรายรับจากชื่อหมวด ตรวจตารางด้านล่างก่อนนำเข้า</p>' : ''}${walHTML(plan)}${shiftHTML(walletShift([...plan.ok, ...(dup ? plan.dup : [])]), hold)}${mapHTML(plan, mo)}<div id="im-f"></div>${plan.fx.size ? `<p class="hint">ไฟล์มีสกุลอื่น แปลงเป็น${FX.bname()}ให้แล้ว: ${[...plan.fx].map(([c, q]) => `${rateText(c, q.r)} (${fDate(q.day, { year: true })})`).join(', ')}</p>` : ''}${prev.length ? `<div class="scroll"><table><thead><tr><th>วันที่</th><th>ประเภท</th><th>หมวด</th><th>บันทึก</th><th>กระเป๋า</th><th class="n">จำนวนเงิน</th></tr></thead><tbody>${prev.map(t => `<tr><td class="nw">${fDate(t.date, { year: true })}</td><td>${TYPES[t.type]}</td><td>${esc(cn(t))}</td><td>${esc(t.note || '–')}</td><td>${esc(wn(t.wid))}</td><td class="n">${money(t.amt, { raw: true })}</td></tr>`).join('')}</tbody></table></div>` : '<p class="late">ยังอ่านรายการไม่ได้ เปิด “จับคู่คอลัมน์” แล้วเลือกคอลัมน์วันที่กับจำนวนเงิน</p>'}${plan.bad.length ? `<details class="more"><summary>แถวที่อ่านไม่ได้ ${icon('chevron-down')}</summary><ul class="how">${plan.bad.slice(0, 20).map(b => `<li>แถว ${b.line}: ${b.why}</li>`).join('')}</ul></details>` : ''}`;
    const b = $('#im-ok', d); b.disabled = !total; lab = () => { const n = fixIds().size; b.innerHTML = icon('check') + `นำเข้า ${nf0.format(total)} รายการ${n ? ` แก้หมวด ${nf0.format(n)}` : ''}`; }; lab(); $('#im-d', d)?.addEventListener('change', e => { dup = e.target.checked; draw(); }); drawFix(); $('#im-h', d)?.addEventListener('change', e => { hold = e.target.checked; draw(); $('#im-h', d)?.focus({ preventScroll: true }); }); $$('[data-wn]', d).forEach(s => s.onchange = () => { const k = s.dataset.wn; (g.wals ||= {})[k] = s.value; draw(); $$('[data-wn]', d).find(x => x.dataset.wn === k)?.focus({ preventScroll: true }); });
    $$('[data-nm]', d).forEach(s => s.onchange = () => { (g.names ||= {})[s.dataset.nm] = s.value; const k = s.dataset.nm; draw(); $$('[data-nm]', d).find(x => x.dataset.nm === k)?.focus({ preventScroll: true }); });
  };
  const drawFix = () => {
    const box = $('#im-f', d); box.innerHTML = fixHTML(sug, fix, all);
    $$('[data-g]', box).forEach(s => s.onchange = () => { const x = sug[+s.dataset.g]; s.value === x.from ? fix.delete(x.k) : fix.set(x.k, s.value); s.closest('li').classList.toggle('on', fix.has(x.k)); lab(); });
    $$('[data-fx]', box).forEach(b => b.onclick = () => { const v = b.dataset.fx; if (v === 'more') all = true; else { fix.clear(); if (v === 'all') sug.forEach(x => fix.set(x.k, x.to)); } drawFix(); $(`[data-fx="${v}"]`, box)?.focus({ preventScroll: true }); lab(); });
  };
  draw(); if (!plan.ok.length && !plan.dup.length) $('details', d).open = true;
  $$('[data-k]', d).forEach(s => s.onchange = () => { +s.value < 0 ? delete g.map[s.dataset.k] : g.map[s.dataset.k] = +s.value; draw(); }); $('#im-o', d).onchange = e => { g.order = e.target.value; draw(); }; $('#im-w', d).onchange = e => { wid = e.target.value; draw(); };
  $('#im-ok', d).onclick = async () => { const ops = importOps(plan, dup, fixIds(), hold), k = ops.filter(o => o.s === 'txns').length; if (await commit(ops, `นำเข้าแล้ว ${nf0.format(k)} รายการ`)) { d.close(); toast(`นำเข้าแล้ว ${nf0.format(k)} รายการ`, { act: 'undo', label: 'เลิกทำ' }); } };
};
const fresh = async ({ demo = S.meta.demo } = {}) => { await replaceAll({ wallets: defaultWallets(), cats: defaultCats() }, { started: today(), pin: S.meta.pin, theme: S.meta.theme, year: S.meta.year, currency: S.meta.currency, monthStart: S.meta.monthStart, weekStart: S.meta.weekStart, demo }); ui.wallet = 'all'; ui.f = freshFilter(); go('overview'); try { navigator.storage?.persist?.(); } catch { /* ไม่รองรับ */ } };
A.wipe = async () => { if (await askErase('ลบข้อมูลทั้งหมด', `${nf0.format(S.txns.length)} รายการในเครื่องนี้จะหายไปถาวร${SY.on() ? ' และเลิกซิงก์ สำเนาใน Google Drive ยังอยู่' : ''}`, [{ label: 'ลบทั้งหมด', v: 1, cls: 'dan', erase: true }])) { await fresh(); toast('ลบข้อมูลแล้ว'); } };
function welcome() {
  const d = sheet({ title: 'ยินดีต้อนรับ', cls: 'hello', body: `<div class="hj">${jar(.62)}</div><h3>จดรายรับรายจ่าย<br>แล้วเห็นว่าเหลือเก็บเท่าไร</h3><p>ใช้ฟรี ไม่ต้องสมัคร ไม่มีโฆษณา ข้อมูลเก็บอยู่ในเครื่องของคุณ</p>${pageFoot()}`, foot: (SHOW_SAMPLE_BUTTON ? '<button class="btn" id="hi-s">ลองด้วยข้อมูลตัวอย่าง</button>' : '') + '<button class="btn pri" id="hi-r">เริ่มจดเลย</button>', onClose: () => { if (!S.wallets.length) fresh(); } });
  AN.jar($('.jar', d), 0);
  $('#hi-s', d)?.addEventListener('click', async () => { await startSample(); d.close(); }); $('#hi-r', d).onclick = async () => { await fresh({ demo: false }); d.close(); setupWallets(); };
}

// ---------- เปิดข้อมูลในเครื่องไม่ได้ ----------
// ห้ามเรียก welcome() fresh() หรือ replaceAll() จากตรงนี้ เพราะข้อมูลเดิมน่าจะยังอยู่
function openFailed() {
  let done = false; document.body.classList.add('locked');
  const d = sheet({ title: 'เปิดข้อมูลในเครื่องไม่ได้ ข้อมูลเดิมยังไม่ได้ถูกลบ', cls: 'small lock', body: `<p>ลองปิดแอพนี้ทุกหน้าต่างแล้วเปิดใหม่</p><p>ถ้าเปิดในโหมดส่วนตัวของเบราว์เซอร์ ให้เปิดแบบปกติ</p>`, foot: `<button class="btn" id="of-mem">ใช้ชั่วคราวโดยไม่บันทึก</button><button class="btn pri" id="of-re">${icon('rotate-ccw')}ลองอีกครั้ง</button>`, onClose: () => { if (!done) openFailed(); } });
  d.addEventListener('cancel', e => e.preventDefault()); d.addEventListener('click', e => { if (e.target === d) e.stopImmediatePropagation(); }, true);
  $('#of-re', d).onclick = () => location.reload();
  $('#of-mem', d).onclick = () => { done = true; startMemory(); memBar(); document.body.classList.remove('locked'); d.close(); render(true); };
}
// แถบเตือนค้างบนสุดทุกหน้าในโหมดชั่วคราว  --mb = ความสูงของแถบ ใช้เลื่อนหัวแอพลงมาไม่ให้ทับกัน
function memBar() {
  const b = document.createElement('div'); b.id = 'mem-bar'; b.setAttribute('role', 'alert'); b.innerHTML = `${icon('triangle-alert')}<span>ตอนนี้ไม่ได้บันทึกลงเครื่อง ข้อมูลจะหายเมื่อปิดแอป</span><a href="#data">ข้อมูลและสำรอง</a>`;
  $('.main').prepend(b); document.body.classList.add('mem'); const fit = () => document.body.style.setProperty('--mb', b.offsetHeight + 'px'); fit(); addEventListener('resize', fit); document.fonts?.ready.then(fit);
}

// ---------- รหัสล็อก ---------- (การตรวจรหัสและทางกู้อยู่ใน js/unlock.js)
A.pin = () => {
  if (S.meta.pin) return lock('off');
  if (!crypto.subtle) return toast('รหัสล็อกใช้ได้เมื่อเปิดแอพผ่าน https', { bad: true });
  formSheet({ title: 'ตั้งรหัสล็อก', body: field('รหัส 4 ถึง 8 หลัก', `<span class="cx"><input name="p1" type="password" inputmode="numeric" maxlength="8" autocomplete="off" placeholder=" ">${clearBtn(1)}</span>`) + field('ใส่อีกครั้ง', `<span class="cx"><input name="p2" type="password" inputmode="numeric" maxlength="8" autocomplete="off" placeholder=" ">${clearBtn(1)}</span>`, 'ถ้าลืมรหัส ต้องลบข้อมูลในเครื่องแล้วกู้จากไฟล์สำรองหรือซิงก์ใหม่ ถ้าอยากยืนยันด้วยบัญชี Google แทน ให้เปิดสวิตช์ในหน้าตั้งค่าไว้ก่อน (ต้องเปิดซิงก์ และใส่รหัสนี้ตอนเปิด) แต่ถ้าเบราว์เซอร์เข้า Google ค้างไว้ คนที่ถือเครื่องอาจเข้าแอพได้โดยไม่ต้องรู้รหัส'), onSave: async d => { const p = val(d, 'p1'); if (!/^\d{4,8}$/.test(p)) return bad(d, 'p1', 'ใช้ตัวเลข 4 ถึง 8 หลัก'); if (p !== val(d, 'p2')) return bad(d, 'p2', 'รหัสสองช่องไม่ตรงกัน'); return setMeta({ pin: await newPin(p) }, 'เปิดรหัสล็อกแล้ว'); } });
};
// สวิตช์ในหน้าตั้งค่า: เปิดต้องใส่รหัสก่อน ปิดได้ทันที
A.pinGoogle = () => S.meta.pin?.google ? googleOff() : canRecover() && lock('google');
let locked = false, tries = 0;
// why: ไม่ใส่ = ล็อกแอพ  'off' = ถามรหัสเพื่อปิดการล็อก  'google' = ถามรหัสเพื่อเปิดการกู้ด้วยบัญชี Google
function lock(why) {
  if (locked) return; const link = why === 'google', off = why === 'off' || link; let ok = false; if (!off) { locked = true; document.body.classList.add('locked'); }
  const d = sheet({ title: link ? 'ใส่รหัสล็อกเพื่อเปิดสวิตช์' : off ? 'ใส่รหัสเพื่อปิดการล็อก' : APP.name, cls: off ? 'small' : 'lock', body: `<form class="frm">${field('รหัสล็อก', `<span class="cx"><input id="pin-in" type="password" inputmode="numeric" maxlength="8" autocomplete="off" placeholder=" ">${clearBtn(1)}</span>`)}<p class="late" id="pin-m" role="alert"></p></form>`, foot: `${off ? '' : '<button class="btn gh" id="pin-f">ลืมรหัส</button>'}<button class="btn pri" id="pin-ok">${link ? 'เปิดสวิตช์' : off ? 'ปิดการล็อก' : 'เปิดแอพ'}</button>`, onClose: () => { if (!off && !ok) { locked = false; lock(); } } });
  d.addEventListener('cancel', e => { if (!off) e.preventDefault(); });
  const free = () => { tries = 0; ok = true; locked = false; document.body.classList.remove('locked'); d.close(); };
  const t = async () => { const p = $('#pin-in', d).value, b = $('#pin-ok', d); if (b.disabled || !p) return; b.disabled = true; const good = link ? await googleOn(p) : await pinOk(p); if (good) { tries = 0; ok = true; if (link) toast('เปิดการยืนยันด้วยบัญชี Google แล้ว'); else if (off) await setMeta({ pin: null }, 'ปิดรหัสล็อกแล้ว'); else { free(); return look(); } return d.close(); } $('#pin-m', d).textContent = 'รหัสไม่ถูกต้อง'; $('#pin-in', d).value = ''; setTimeout(() => { b.disabled = false; $('#pin-in', d)?.focus(); }, ++tries > 4 ? 5000 : 0); };
  $('#pin-ok', d).onclick = t; $('form', d).onsubmit = e => { e.preventDefault(); t(); }; $('#pin-in', d).focus();
  $('#pin-f', d)?.addEventListener('click', () => forgotPin({ free, erase: async () => { S.meta.pin = null; await fresh(); free(); } })); // js/unlock.js
}
let away = 0, day = today(), updated = false; // updated = ติดตั้งรุ่นใหม่แล้ว แต่หน้านี้ยังเป็นรุ่นเก่า
// เปิดรุ่นใหม่ให้เองเมื่อกลับมาหลังพักเกิน 1 นาที  รอรอบหน้าถ้ามีหน้าต่างเปิดอยู่ พิมพ์ช่องจดเร็วค้างไว้ หรือใช้โหมดชั่วคราวซึ่งข้อมูลจะหาย
const canRenew = () => updated && !DB.memory && !document.querySelector('dialog[open]') && !$('#quick-in')?.value.trim();
document.addEventListener('visibilitychange', () => { if (document.hidden) { away = Date.now(); return; } const long = away && Date.now() - away > 6e4, renew = long && canRenew(); if (S.meta.pin && long) lock(); if (renew) return location.reload(); if (day !== today()) { day = today(); memo.clear(); runRecurs(); if (!document.querySelector('dialog[open]')) render(); } });
bus && (bus.onmessage = async () => { if (DB.bad) return; await loadAll(); undoOps = null; fillIcons(); if (!document.querySelector('dialog[open]')) render(); });
addEventListener('claude:export', e => { if (ui.route === 'list') e.detail.setRows('#res', filtered().map(t => Object.fromEntries(rowsOf([t])[0].map((v, i) => [HEAD[i], v])))); });

// มีหมวด กระเป๋า หรือเป้าหมายที่ใช้ไอคอนซึ่งยังไม่ได้โหลด: โหลดเลย แล้ววาดใหม่ครั้งเดียว  คืน false เมื่อไม่มี
function fillIcons() {
  if (hasIcons() || ![...S.cats, ...S.wallets, ...S.goals].some(x => !Object.hasOwn(ICONS, x.icon))) return false;
  loadIcons().then(() => {
    const q = $('#quick-in')?.value; render(); if (q && $('#quick-in')) { $('#quick-in').value = q; ui.quickDraw?.(); }
    $$('svg[data-n]').forEach(e => { if (Object.hasOwn(ICONS, e.dataset.n)) { e.innerHTML = ICONS[e.dataset.n]; e.removeAttribute('data-n'); } }); // หน้าต่างที่เปิดค้างอยู่
  }).catch(() => { /* js/guard.js จดไว้แล้ว ใช้รูปสำรองไปก่อน */ });
  return true;
}
// --th = ความสูงแถบบน (ไม่รวมขอบจอ) ใช้วางแถบที่ค้างอยู่ใต้แถบบน เพราะแถบบนสูงขึ้นเมื่อตัวอักษรใหญ่
new ResizeObserver(() => { const t = $('.top'); document.documentElement.style.setProperty('--th', t.offsetHeight - parseFloat(getComputedStyle(t).paddingTop) + 4 + 'px'); }).observe($('.top'));
(async function boot() {
  watchText();
  $('#nav').innerHTML = NAV.map(n => n ? `<a href="#${n[0]}" data-r="${n[0]}">${icon(n[1])}${n[2]}</a>` : '<hr>').join('');
  $('#tabs').innerHTML = TABS.map(n => n ? `<a href="#${n[0]}" data-r="${n[0]}" data-tab="1">${icon(n[1])}<span>${n[2]}</span></a>` : `<button class="fab" data-act="add" aria-label="จดรายการ">${icon('plus')}</button>`).join('');
  $$('[data-i]').forEach(e => { e.insertAdjacentHTML('afterbegin', icon(e.dataset.i)); });
  const opened = await openData();
  reindex(); route(); if (!V[ui.route]) render();
  if (!fillIcons()) (self.requestIdleCallback || (f => setTimeout(f, 1500)))(() => loadIcons().catch(() => { /* ลองใหม่ตอนเปิดหน้าเลือกไอคอน */ }));
  if (S.meta.pin && crypto.subtle) lock();
  if (!opened) openFailed(); else if (!S.wallets.length) welcome(); else { await runRecurs(); const dr = store.get('draft'); if (dr && Date.now() - dr.at < 18e5 && (dr.f.x || dr.f.note) && !locked) txForm(dr.f); else store.set('draft', null); }
  if (opened) News.start();
  if (SY.on() && GD.can()) GD.load().catch(() => { SY.err = 'net'; SY.paint(); });
  // ขอให้เบราว์เซอร์ไม่ลบข้อมูลเอง  ข้าม Firefox เพราะจะเด้งถามผู้ใช้
  if (S.txns.length && !/Firefox\//.test(navigator.userAgent)) (async () => { try { if (!await navigator.storage.persisted()) await navigator.storage.persist(); } catch { /* ไม่รองรับ */ } })();
  if ('serviceWorker' in navigator && !inClaude() && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').then(r => r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { updated = true; toast('มีรุ่นใหม่พร้อมใช้', { act: 'reload', label: 'เปิดใหม่', keep: true }); } }); })).catch(() => { /* ใช้ต่อได้ แค่ไม่มีโหมดออฟไลน์ */ });
})();
A.reload = () => location.reload();
