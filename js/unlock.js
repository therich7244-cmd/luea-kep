// รหัสล็อก: ตรวจรหัส และทางออกเมื่อลืมรหัส คือลบข้อมูลในเครื่อง หรือยืนยันด้วยบัญชี Google ที่ซิงก์ไว้ (ปิดไว้จนกว่าผู้ใช้เปิดสวิตช์ในหน้าตั้งค่า)
// บัญชี Google เป็นกุญแจของข้อมูลชุดเดียวกันใน Drive อยู่แล้ว จึงใช้แทนรหัสล็อกได้  token ที่ได้ไม่ถูกเก็บจนกว่าอีเมลจะตรง การซิงก์จึงไม่มีทางใช้บัญชีที่ยังไม่ผ่าน
'use strict';
const pinHash = async (pin, salt) => b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(salt), iterations: 200000, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']), 256)));
// S.meta.pin = { salt, hash, google }  google: true = เปิดสวิตช์กู้ด้วยบัญชี Google  อยู่กับรหัส จึงไม่ซิงก์ ไม่อยู่ในไฟล์สำรอง และหายไปพร้อมรหัส
const newPin = async p => { const salt = b64(crypto.getRandomValues(new Uint8Array(16))); return { salt, hash: await pinHash(p, salt) }; };
const pinOk = async p => !!S.meta.pin && await pinHash(p, S.meta.pin.salt) === S.meta.pin.hash;
// คืน false เมื่อรหัสผิด ยังไม่ได้ตั้งซิงก์ หรือบันทึกไม่ได้
const googleOn = async p => canRecover() && await pinOk(p) && setMeta({ pin: { ...S.meta.pin, google: true } });
const googleOff = () => { const { google, ...pin } = S.meta.pin; return setMeta({ pin }, 'ปิดการยืนยันด้วยบัญชี Google แล้ว'); };
// ตรงกันทุกตัวอักษร ไม่สนตัวพิมพ์ใหญ่เล็ก  ค่าว่างไม่ตรงกับอะไรเลย
const sameEmail = (a, b) => typeof a === 'string' && typeof b === 'string' && !!a && a.toLowerCase() === b.toLowerCase();
// ab•••@gmail.com  เผยส่วนหน้า @ ไม่เกิน 2 ตัว และไม่เกินครึ่งของชื่อ  จำนวนจุดเท่ากันเสมอ จะได้ไม่บอกความยาว
const maskEmail = e => { const s = String(e ?? ''), i = s.lastIndexOf('@'), n = [...s.slice(0, Math.max(0, i))]; return n.slice(0, Math.min(2, n.length >> 1)).join('') + '•••' + (i < 0 ? '' : s.slice(i)); };
// เครื่องนี้ตั้งซิงก์ไว้และมีอีเมล จึงเปิดสวิตช์ได้
const canRecover = () => !!SY.rec && typeof SY.rec.email === 'string' && !!SY.rec.email && GD.can();
// ทาง Google ในหน้าลืมรหัสใช้ได้หรือไม่
const googleWay = () => S.meta.pin?.google === true && canRecover();
const PIN_WARN = 'ถ้าเบราว์เซอร์ในเครื่องนี้เข้า Google ค้างไว้ คนที่ถือเครื่องตอนปลดล็อกจออยู่อาจเข้าแอปได้โดยไม่ต้องรู้รหัส';
const pinSwitch = () => { const can = canRecover(); return `<label class="tog"><input type="checkbox" id="o-pg" data-act="pinGoogle"${googleWay() ? ' checked' : ''}${can ? '' : ' disabled'}><i></i><span>ลืมรหัสแล้วยืนยันด้วยบัญชี Google<small>${PIN_WARN}</small>${can ? '' : '<small>ต้องเปิดซิงก์ด้วยบัญชี Google ก่อน</small>'}</span></label>`; };
// ยกเลิกหรือผิดบัญชีติดกันเกิน 3 ครั้ง ให้รอ 30 วินาที  อยู่นอกหน้าต่าง ปิดแล้วเปิดใหม่จึงไม่เริ่มนับใหม่
const Miss = { n: 0, until: 0, add(now = Date.now()) { if (++Miss.n > 3) Miss.until = now + 3e4; }, left: (now = Date.now()) => Math.max(0, Math.ceil((Miss.until - now) / 1000)), clear() { Miss.n = Miss.until = 0; } };
const MISSED = ['closed', 'denied', 'scope', 'other'];
const UNLOCK_ERR = { other: 'บัญชีนี้ไม่ใช่บัญชีที่ใช้ซิงก์บนเครื่องนี้', closed: 'ยังไม่ได้ยืนยัน แอพยังล็อกอยู่', denied: 'ยังไม่ได้ยืนยัน แอพยังล็อกอยู่', net: 'ต้องต่ออินเทอร์เน็ตก่อน จึงจะยืนยันด้วยบัญชี Google ได้', local: 'ปิดรหัสล็อกไม่สำเร็จ ลองอีกครั้ง' };
// ให้ผู้ใช้เลือกบัญชีใหม่ทุกครั้ง อีเมลตรงแล้วจึงปิดรหัส  ไม่ผ่านจะโยน error และไม่มีอะไรเปลี่ยน  open = หน้าต่างลืมรหัสยังเปิดอยู่
async function recoverPin(open = () => true) {
  if (!googleWay()) throw Error('off');
  const t = await GD.login(null, true), email = await GD.email(t.tok);
  if (!open()) throw Error('left'); if (!googleWay()) throw Error('off'); if (!sameEmail(email, SY.rec.email)) throw Error('other');
  if (!await setMeta({ pin: null })) throw Error('local');
  if (SY.on()) { GD.tok = t.tok; GD.exp = t.exp; SY.paint(); } // บัญชีเดียวกับที่ซิงก์ ใช้ซิงก์ต่อได้เลย
}
// erase = ลบข้อมูลทั้งหมดแล้วเปิดแอพ  free = เปิดหน้าล็อก
function forgotPin({ erase, free }) {
  const wipe = async text => { if (!await ask('ลืมรหัสล็อก', text, [{ label: 'ลบข้อมูลทั้งหมด', v: 1, cls: 'dan' }])) return false; await erase(); return true; };
  if (!googleWay()) return wipe('ทางเดียวคือลบข้อมูลทั้งหมดในเครื่องนี้ แล้วกู้คืนจากไฟล์สำรองถ้ามี');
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
    const n = sheet({ title: 'เปิดแอพได้แล้ว', cls: 'small', body: '<p>รหัสล็อกเดิมปิดไปแล้ว ข้อมูลในเครื่องยังอยู่ครบ</p><p class="mut">ถ้าตั้งรหัสใหม่และอยากใช้การกู้ด้วย Google อีก ต้องเปิดสวิตช์ใหม่ในหน้าตั้งค่า</p>', foot: `<button class="btn" data-act="close">ไว้ทีหลัง</button><button class="btn pri" id="fp-n">${icon('lock')}ตั้งรหัสใหม่</button>` });
    $('#fp-n', n).onclick = () => { n.close(); A.pin(); };
  };
  $('#fp-x', d).onclick = async () => { if (await wipe('ข้อมูลทั้งหมดในเครื่องนี้จะหายถาวร รวมรายการที่ยังไม่ได้ซิงก์ แล้วเริ่มใหม่ได้โดยเปิดซิงก์ด้วยบัญชีเดิม หรือกู้คืนจากไฟล์สำรองถ้ามี')) d.close(); };
}
