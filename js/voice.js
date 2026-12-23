// จดด้วยเสียง: ใช้ตัวฟังเสียงของเบราว์เซอร์ แล้วส่งข้อความเข้าช่องจดเร็ว  แอพไม่บันทึกและไม่เก็บเสียง
// เบราว์เซอร์บางตัวส่งเสียงไปแปลงที่ผู้ให้บริการของตัวเอง จึงถามผู้ใช้ก่อนครั้งแรกเสมอ
'use strict';

// ---------- ข้อความจากเสียง ----------
const NUMW = { 'ศูนย์': 0, 'หนึ่ง': 1, 'นึง': 1, 'เอ็ด': 1, 'สอง': 2, 'ยี่': 2, 'สาม': 3, 'สี่': 4, 'ห้า': 5, 'หก': 6, 'เจ็ด': 7, 'แปด': 8, 'เก้า': 9 }, NUMU = { 'สิบ': 10, 'ร้อย': 100, 'พัน': 1e3, 'หมื่น': 1e4, 'แสน': 1e5 };
const NUM_RE = new RegExp(`((?:${[...Object.keys(NUMW), ...Object.keys(NUMU), 'ล้าน'].join('|')}){1,20})(?=\\s*(บาท|เยน|ดอลลาร์|ยูโร|ปอนด์|หยวน|วอน|สตางค์)|\\s|[,.]|$)`, 'g');
function thaiNumber(s) {
  let total = 0, sum = 0, n = null, unit = 0;
  for (const w of s.match(new RegExp([...Object.keys(NUMW), ...Object.keys(NUMU), 'ล้าน'].join('|'), 'g'))) {
    if (w in NUMW) { n = NUMW[w]; continue; }
    if (w === 'ล้าน') { total = (total + sum + (n ?? (sum ? 0 : 1))) * 1e6; sum = 0; n = null; unit = 1e6; continue; }
    unit = NUMU[w]; sum += (n ?? 1) * unit; n = null;
  }
  // พูดสั้น: “พันห้า” = 1,500 “สองหมื่นห้า” = 25,000  แต่ “ร้อยห้า” = 105
  return total + sum + (n ?? 0) * (unit >= 1e3 && !/เอ็ด$/.test(s) ? unit / 10 : 1);
}
// คำบอกจำนวนเป็นตัวเลข เฉพาะเมื่อจบคำพอดี และมีหลักสิบขึ้นไปหรือตามด้วยสกุลเงิน จึงไม่แตะ “ห้าง” “สองแถว” “เก้าอี้”
const spokenNums = t => t.replace(NUM_RE, (m, w, cur) => cur || /สิบ|ร้อย|พัน|หมื่น|แสน|ล้าน/.test(w) ? ` ${thaiNumber(w)} ` : m);
const spokenText = t => spokenNums(t).replace(/\s*(?:แล้วก็|และก็)\s*/g, ', ').replace(/(\d|บาท)\s*และ\s*/g, '$1, ').replace(/^\s*(?:ช่วย)?(?:จดว่า|จด|บันทึกว่า)\s*/, '').replace(/\s*(?:ครับ|ค่ะ|คะ|นะคะ|นะครับ)\s*$/, '').replace(/\s{2,}/g, ' ').trim();

// ---------- ฟัง ----------
const VC = {
  rec: null, bad: false,
  api: () => self.SpeechRecognition || self.webkitSpeechRecognition,
  ios: () => /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
  installed: () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches,
  // iOS ไม่เปิดตัวฟังเสียงให้แอพที่ติดตั้งบนหน้าจอโฮม (bugs.webkit.org/225298) จึงแนะนำไมค์บนคีย์บอร์ดแทน
  can: () => !!VC.api() && !inClaude() && !VC.bad && !(VC.ios() && VC.installed()),
  // ฟังหนึ่งประโยค  on = { text(ข้อความระหว่างพูด), end(ข้อความเต็ม หรือ '' ถ้าไม่ได้ยิน, รหัสข้อผิดพลาด) }
  listen(on) {
    if (VC.rec) return VC.stop(); const r = VC.rec = new (VC.api())(); let text = '', err = '', done = false, t = 0;
    const end = () => { if (done) return; done = true; clearTimeout(t); VC.rec = null; on.end(text.trim(), err); }, wait = ms => { clearTimeout(t); t = setTimeout(() => { err ||= 'silent'; if (!VC.ios()) try { r.abort(); } catch { /* จบไปแล้ว */ } end(); }, ms); };
    r.lang = 'th-TH'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 1; VC.finish = end;
    r.onresult = e => { if (done) return; text = [...e.results].map(x => x[0].transcript).join(' '); on.text(text); wait(4000); };
    r.onerror = e => { err = e.error || 'error'; if (VC.ios()) end(); }; r.onend = end;
    try { r.start(); } catch { err = 'error'; return end(); } wait(9000); // iOS บางรุ่นเงียบไปเฉยๆ โดยไม่แจ้งอะไร
  },
  stop() { const r = VC.rec; if (!r) return; if (VC.ios()) return VC.finish(); try { r.stop(); } catch { VC.finish(); } },
};
const VOICE_ERR = { 'not-allowed': 'เบราว์เซอร์ยังไม่ได้อนุญาตให้ใช้ไมค์ กดรูปแม่กุญแจข้างที่อยู่เว็บ แล้วอนุญาตไมโครโฟน', 'audio-capture': 'ไม่พบไมโครโฟนในเครื่องนี้', network: 'การฟังเสียงของเบราว์เซอร์นี้ต้องใช้อินเทอร์เน็ต ลองใหม่เมื่อออนไลน์', 'no-speech': 'ไม่ได้ยินเสียง ลองพูดใกล้ไมค์ขึ้นอีกนิด', silent: 'ไม่ได้ยินเสียง ลองพูดใกล้ไมค์ขึ้นอีกนิด' };
const voiceTip = inp => {
  const phone = matchMedia('(pointer:coarse)').matches, d = sheet({ title: 'พูดแทนพิมพ์', cls: 'small', body: phone ? `<p>เครื่องนี้ใช้ไมค์บนคีย์บอร์ดได้ดีกว่า</p><ol class="how num"><li>แตะ “เข้าใจแล้ว” คีย์บอร์ดจะเปิดขึ้น</li><li>แตะรูปไมค์บนคีย์บอร์ด</li><li>พูด เช่น “กาแฟ 65 บาท เงินสด” แล้วตรวจก่อนกดบันทึก</li></ol><p class="hint">ถ้าไม่เห็นรูปไมค์ ให้เปิดการป้อนตามคำบอกในการตั้งค่าคีย์บอร์ดของเครื่อง</p>` : '<p>เบราว์เซอร์นี้ยังฟังเสียงไม่ได้ ลองเปิดแอพด้วย Chrome หรือ Edge</p><p class="hint">บน Windows กดปุ่ม Windows กับ H เพื่อพูดแทนพิมพ์ในช่องไหนก็ได้</p>', foot: '<button class="btn pri" id="vt-ok">เข้าใจแล้ว</button>' });
  $('#vt-ok', d).onclick = () => { d.close(); inp()?.focus(); };
};
// ถามครั้งแรกก่อนใช้ไมค์ คืน true เมื่อใช้ได้
const voiceOK = async () => {
  if (store.get('voice')) return true;
  const c = await ask('พูดแทนพิมพ์', 'แอพไม่บันทึกและไม่เก็บเสียงของคุณ แต่เบราว์เซอร์อาจส่งเสียงไปแปลงเป็นข้อความที่ผู้ให้บริการของเบราว์เซอร์ เช่น Google หรือ Apple ถ้าไม่สะดวก พิมพ์ได้ตามเดิม', [{ label: 'เริ่มพูด', v: 1 }]); if (c) store.set('voice', 1); return !!c;
};
// btn = ปุ่มที่กด  inp() = ช่องที่จะใส่ข้อความ  ok(ข้อความ, สั่งบันทึก)
async function voiceTo(btn, inp, ok) {
  if (VC.rec) return VC.stop(); if (!VC.can()) return voiceTip(inp); if (!await voiceOK()) return;
  const i = inp(), was = i.value, ph = i.placeholder, face = on => { const b = btn(); if (!b) return; b.classList.toggle('live', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'หยุดฟัง' : 'พูดแทนพิมพ์'); };
  i.value = ''; i.placeholder = 'กำลังฟัง พูดได้เลย'; face(true);
  VC.listen({
    text: t => { if (i.isConnected) i.value = t; },
    end: (t, err) => {
      face(false); i.placeholder = ph; if (!i.isConnected) return;
      if (!t) { i.value = was; if (['service-not-allowed', 'language-not-supported'].includes(err) || (VC.ios() && err !== 'not-allowed' && err !== 'no-speech')) { VC.bad = true; return voiceTip(inp); } return toast(VOICE_ERR[err] || VOICE_ERR.silent, { bad: true }); }
      const save = /\s*(?:บันทึก(?:เลย)?|เซฟ)\s*(?:ครับ|ค่ะ|คะ)?\s*$/.test(t) && t.trim().length > 8; ok(spokenText(save ? t.replace(/\s*(?:บันทึก(?:เลย)?|เซฟ)\s*(?:ครับ|ค่ะ|คะ)?\s*$/, '') : t), save);
    },
  });
}
const micBtn = (id, cls = 'ib') => `<button type="button" class="${cls} mic" id="${id}" aria-label="พูดแทนพิมพ์" title="พูดแทนพิมพ์" aria-pressed="false"${id === 'quick-mic' ? ' data-act="quickMic"' : ''}>${icon('mic')}</button>`;
A.quickMic = () => voiceTo(() => $('#quick-mic'), () => $('#quick-in'), (t, save) => { const i = $('#quick-in'); i.value = t; ui.quickOne = false; const l = ui.quickDraw?.(); if (save && l) $('#quick').requestSubmit(); else i.focus({ preventScroll: true }); });
