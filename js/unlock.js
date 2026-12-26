// ลืมรหัสล็อก: ยืนยันด้วยบัญชี Google ที่ซิงก์ไว้ หรือลบข้อมูลในเครื่อง
// บัญชี Google เป็นกุญแจของข้อมูลชุดเดียวกันใน Drive อยู่แล้ว จึงใช้แทนรหัสล็อกได้  token ที่ได้ไม่ถูกเก็บจนกว่าอีเมลจะตรง การซิงก์จึงไม่มีทางใช้บัญชีที่ยังไม่ผ่าน
'use strict';
// ตรงกันทุกตัวอักษร ไม่สนตัวพิมพ์ใหญ่เล็ก  ค่าว่างไม่ตรงกับอะไรเลย
const sameEmail = (a, b) => typeof a === 'string' && typeof b === 'string' && !!a && a.toLowerCase() === b.toLowerCase();
// ab•••@gmail.com  เผยส่วนหน้า @ ไม่เกิน 2 ตัว และไม่เกินครึ่งของชื่อ  จำนวนจุดเท่ากันเสมอ จะได้ไม่บอกความยาว
const maskEmail = e => { const s = String(e ?? ''), i = s.lastIndexOf('@'), n = [...s.slice(0, Math.max(0, i))]; return n.slice(0, Math.min(2, n.length >> 1)).join('') + '•••' + (i < 0 ? '' : s.slice(i)); };
const canRecover = () => !!SY.rec && typeof SY.rec.email === 'string' && !!SY.rec.email && GD.can();
// ยกเลิกหรือผิดบัญชีติดกันเกิน 3 ครั้ง ให้รอ 30 วินาที  อยู่นอกหน้าต่าง ปิดแล้วเปิดใหม่จึงไม่เริ่มนับใหม่
const Miss = { n: 0, until: 0, add(now = Date.now()) { if (++Miss.n > 3) Miss.until = now + 3e4; }, left: (now = Date.now()) => Math.max(0, Math.ceil((Miss.until - now) / 1000)), clear() { Miss.n = Miss.until = 0; } };
const MISSED = ['closed', 'denied', 'scope', 'other'];
const UNLOCK_ERR = { other: 'บัญชีนี้ไม่ใช่บัญชีที่ใช้ซิงก์บนเครื่องนี้', closed: 'ยังไม่ได้ยืนยัน แอพยังล็อกอยู่', denied: 'ยังไม่ได้ยืนยัน แอพยังล็อกอยู่', net: 'ต้องต่ออินเทอร์เน็ตก่อน จึงจะยืนยันด้วยบัญชี Google ได้', local: 'ปิดรหัสล็อกไม่สำเร็จ ลองอีกครั้ง' };
// ให้ผู้ใช้เลือกบัญชีใหม่ทุกครั้ง อีเมลตรงแล้วจึงปิดรหัส  ไม่ผ่านจะโยน error และไม่มีอะไรเปลี่ยน  open = หน้าต่างลืมรหัสยังเปิดอยู่
async function recoverPin(open = () => true) {
  if (!canRecover()) throw Error('other');
  const t = await GD.login(null, true), email = await GD.email(t.tok);
  if (!open()) throw Error('left'); if (!canRecover() || !sameEmail(email, SY.rec.email)) throw Error('other');
  if (!await setMeta({ pin: null })) throw Error('local');
  if (SY.on()) { GD.tok = t.tok; GD.exp = t.exp; SY.paint(); } // บัญชีเดียวกับที่ซิงก์ ใช้ซิงก์ต่อได้เลย
}
// erase = ลบข้อมูลทั้งหมดแล้วเปิดแอพ  free = เปิดหน้าล็อก
function forgotPin({ erase, free }) {
  const wipe = async text => { if (!await ask('ลืมรหัสล็อก', text, [{ label: 'ลบข้อมูลทั้งหมด', v: 1, cls: 'dan' }])) return false; await erase(); return true; };
  if (!canRecover()) return wipe('ทางเดียวคือลบข้อมูลทั้งหมดในเครื่องนี้ แล้วกู้คืนจากไฟล์สำรองถ้ามี');
  let busy = false, msg = ''; const d = sheet({ title: 'ลืมรหัสล็อก', cls: 'small', onClose: () => clearInterval(tick), body: `<p>ยืนยันด้วยบัญชี Google ที่ใช้ซิงก์บนเครื่องนี้ <b class="brk">${esc(maskEmail(SY.rec.email))}</b> แล้วเปิดแอพได้เลย ข้อมูลในเครื่องยังอยู่ครบ</p><button class="btn pri" id="fp-g">${icon('shield-check')}<span>ยืนยันด้วยบัญชี Google</span></button><p class="late" id="fp-m" role="alert"></p><hr class="or"><p class="mut">หรือเริ่มใหม่โดยไม่เก็บข้อมูลในเครื่องนี้ไว้</p><button class="btn dan" id="fp-x">${icon('trash-2')}<span>ลบข้อมูลทั้งหมดในเครื่องนี้</span></button>` });
  const b = $('#fp-g', d), m = $('#fp-m', d);
  const paint = () => { const s = Miss.left(), t = [msg, s ? `รอ ${s} วินาทีก่อนลองอีกครั้ง` : ''].filter(Boolean).join(' '); b.disabled = busy || s > 0; $('span', b).textContent = busy ? 'กำลังรอ Google' : 'ยืนยันด้วยบัญชี Google'; if (m.textContent !== t) m.textContent = t; };
  const tick = setInterval(paint, 500); GD.load().catch(() => { /* บอกตอนแตะปุ่ม */ }); paint();
  b.onclick = async () => {
    if (busy || Miss.left()) return; busy = true; msg = ''; paint();
    try {
      if (!self.google?.accounts) await GD.load(); // โหลดไว้ตั้งแต่เปิดหน้าต่าง ปกติจึงไม่ต้องรอตรงนี้ และ Google เปิดหน้าต่างได้ทันทีที่แตะ
      await recoverPin(() => d.open);
    } catch (e) { busy = false; if (!d.open) return; if (MISSED.includes(e.message)) Miss.add(); msg = UNLOCK_ERR[e.message] || (['popup', 'scope'].includes(e.message) ? SY_ERR[e.message] : 'ยืนยันไม่สำเร็จ ลองอีกครั้ง'); return paint(); }
    Miss.clear(); d.close(); free();
    const n = sheet({ title: 'เปิดแอพได้แล้ว', cls: 'small', body: '<p>รหัสล็อกเดิมปิดไปแล้ว ข้อมูลในเครื่องยังอยู่ครบ</p>', foot: `<button class="btn" data-act="close">ไว้ทีหลัง</button><button class="btn pri" id="fp-n">${icon('lock')}ตั้งรหัสใหม่</button>` });
    $('#fp-n', n).onclick = () => { n.close(); A.pin(); };
  };
  $('#fp-x', d).onclick = async () => { if (await wipe('ข้อมูลทั้งหมดในเครื่องนี้จะหายถาวร รวมรายการที่ยังไม่ได้ซิงก์ แล้วเริ่มใหม่ได้โดยเปิดซิงก์ด้วยบัญชีเดิม หรือกู้คืนจากไฟล์สำรองถ้ามี')) d.close(); };
}
