// หลายสกุลเงิน: ทุกรายการเก็บยอดเป็นสกุลหลัก (บาท) เสมอ และจำยอดเดิมกับอัตราของวันนั้นไว้คู่กันใน t.fx = { c: สกุล, a: ยอดเดิม ×100, r: สกุลหลักต่อ 1 หน่วย }
// รายงาน งบ และยอดกระเป๋าจึงไม่ขยับเองเมื่อค่าเงินเปลี่ยน
// อัตรามาจาก frankfurter.dev (รวมจากธนาคารกลางหลายแห่ง) ส่งไปแค่วันที่กับรายชื่อสกุลเงินชุดเดิมทุกครั้ง ไม่ส่งยอดเงินหรือข้อมูลผู้ใช้
'use strict';
// รหัส: [ชื่อ, อัตราสำรองเป็นบาทต่อ 1 หน่วย ณ FX_DAY, คำที่ใช้เรียก]
const FX_DAY = '2026-12-23', FX_URL = 'https://api.frankfurter.dev/v2/rates';
const CUR = {
  THB: ['บาทไทย', 1, 'บาท'], USD: ['ดอลลาร์สหรัฐ', 34.126, 'ดอลลาร์สหรัฐ ดอลลาร์ ดอลล่าร์ ดอล เหรียญ us$ $'], JPY: ['เยนญี่ปุ่น', .21101, 'เยน yen ¥ 円'], CNY: ['หยวนจีน', 5.0927, 'หยวน rmb yuan'], EUR: ['ยูโร', 36.51, 'ยูโร euro €'], GBP: ['ปอนด์อังกฤษ', 43.642, 'ปอนด์ pound £'],
  KRW: ['วอนเกาหลีใต้', .025511, 'วอน won ₩'], SGD: ['ดอลลาร์สิงคโปร์', 26.231, 'ดอลลาร์สิงคโปร์ ดอลสิงคโปร์ s$'], HKD: ['ดอลลาร์ฮ่องกง', 4.3537, 'ดอลลาร์ฮ่องกง ดอลฮ่องกง hk$'], TWD: ['ดอลลาร์ไต้หวัน', 1.0311, 'ดอลลาร์ไต้หวัน ดอลไต้หวัน nt$ ntd'], MOP: ['ปาตากามาเก๊า', 4.2269, 'ปาตากา'],
  MYR: ['ริงกิตมาเลเซีย', 8.1639, 'ริงกิต rm'], LAK: ['กีบลาว', .0015164, 'กีบ ₭'], VND: ['ดองเวียดนาม', .0013078, 'ดอง ₫'], KHR: ['เรียลกัมพูชา', .0083703, 'เรียล'], MMK: ['จัตเมียนมา', .016259, 'จ๊าด จัต'], IDR: ['รูเปียห์อินโดนีเซีย', .0018526, 'รูเปียห์ rp'], PHP: ['เปโซฟิลิปปินส์', .53129, 'เปโซ'], INR: ['รูปีอินเดีย', .36924, 'รูปี ₹'],
  AUD: ['ดอลลาร์ออสเตรเลีย', 22.136, 'ดอลลาร์ออสเตรเลีย ดอลออส a$'], NZD: ['ดอลลาร์นิวซีแลนด์', 18.338, 'ดอลลาร์นิวซีแลนด์ nz$'], CAD: ['ดอลลาร์แคนาดา', 23.733, 'ดอลลาร์แคนาดา c$'], CHF: ['ฟรังก์สวิส', 39.423, 'ฟรังก์สวิส ฟรังก์'],
  AED: ['เดอร์แฮมเอมิเรตส์', 9.2928, 'เดอร์แฮม'], SAR: ['ริยัลซาอุฯ', 9.1, 'ริยัล'], TRY: ['ลีราตุรกี', .66326, 'ลีรา'], SEK: ['โครนาสวีเดน', 3.2453, 'โครนา'], NOK: ['โครเนนอร์เวย์', 3.4297, 'โครเนนอร์เวย์'], DKK: ['โครเนเดนมาร์ก', 4.8831, 'โครเนเดนมาร์ก'], RUB: ['รูเบิลรัสเซีย', .41203, 'รูเบิล'], ZAR: ['แรนด์แอฟริกาใต้', 1.9241, 'แรนด์'],
};
const SYM = { '฿': 'THB', '$': 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '₭': 'LAK', '₫': 'VND', '₩': 'KRW' };
const FX = {
  words: new Map(Object.entries(CUR).flatMap(([c, x]) => [c.toLowerCase(), ...x[2].split(' ')].map(w => [w, c]))),
  base: () => SYM[S.meta.currency] || 'THB',
  bname: () => FX.base() === 'THB' ? 'บาท' : FX.base(),
  code: s => FX.words.get(String(s ?? '').trim().toLowerCase()) || null,
  trip: () => CUR[S.meta.trip] && S.meta.trip !== FX.base() ? S.meta.trip : null,
  days() { const x = store.get('fx'); return x?.base === FX.base() && x.days ? x.days : {}; },
  // อัตราที่ดีที่สุดเท่าที่มีในเครื่อง: วันใกล้ที่สุดกับวันของรายการ รวมชุดสำรองที่ติดมากับแอพ
  peek(c, date = today()) {
    const T = today(), at = date > T ? T : date, seed = CUR[FX.base()][1]; let best = { r: +(CUR[c][1] / seed).toPrecision(6), day: FX_DAY, seed: true }, gap = Math.abs(diffDays(FX_DAY, at));
    for (const [d, x] of Object.entries(FX.days())) { const g = Math.abs(diffDays(d, at)); if (x.r[c] > 0 && g <= gap) { gap = g; best = { r: x.r[c], day: x.on || d }; } }
    return best;
  },
  busy: new Map(),
  // ดึงอัตราของวันนั้นเก็บไว้ใช้ออฟไลน์ คืน true เมื่อได้อัตราใหม่
  want(date = today(), force = false) {
    const T = today(), d = date > T ? T : date, b = FX.base(), old = FX.days()[d]; if (old && !force && (d < T || Date.now() - old.at < 216e5)) return Promise.resolve(false);
    if ((S.meta.fxAuto === false && !force) || inClaude() || navigator.onLine === false) return Promise.resolve(false);
    if (FX.busy.has(d)) return FX.busy.get(d);
    const job = (async () => {
      const ab = new AbortController(), tm = setTimeout(() => ab.abort(), 8000);
      try {
        const q = Object.keys(CUR).filter(c => c !== b).join(','), res = await fetch(`${FX_URL}?base=${b}&quotes=${q}${d < T ? '&date=' + d : ''}`, { signal: ab.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!res.ok) return false;
        const r = {}; let on = ''; for (const x of await res.json()) if (CUR[x?.quote] && x.rate > 0 && isISO(x.date)) { r[x.quote] = +(1 / x.rate).toPrecision(6); if (x.date > on) on = x.date; } if (!on || FX.base() !== b) return false;
        const days = { ...FX.days(), [d]: { at: Date.now(), on, r } }; for (const k of Object.keys(days).sort().slice(0, -60)) delete days[k]; store.set('fx', { base: b, days }); return true;
      } catch { return false; } finally { clearTimeout(tm); FX.busy.delete(d); }
    })();
    FX.busy.set(d, job); return job;
  },
  // รอก่อนบันทึก แต่ไม่ให้ผู้ใช้ค้างนาน ถ้าเน็ตช้าใช้อัตราที่มี
  ready: dates => Promise.race([Promise.all([...new Set(dates)].map(d => FX.want(d))), new Promise(ok => setTimeout(ok, 2500))]),
  conv: (a, r) => Math.round(a * r),
  recent() { const n = new Map(); if (FX.trip()) n.set(FX.trip(), 1); for (const t of sorted()) if (t.fx) n.set(t.fx.c, 1); return [...n.keys()]; },
};
const fxAmt = (a, c) => S.meta.hide ? HIDDEN : `${num(a)} ${c}`;
// สกุลที่หน่วยเล็กแสดงต่อ 100 หรือ 1,000 หน่วย จะได้ไม่ต้องอ่านทศนิยมยาว
const fxUnit = r => r < .01 ? 1000 : r < 1 ? 100 : 1;
const rateNum = r => String(+(r * fxUnit(r)).toPrecision(5));
const rateText = (c, r) => `${nf0.format(fxUnit(r))} ${c} = ${rateNum(r)} ${FX.bname()}`;
const cleanFx = x => x && Object.hasOwn(CUR, x.c) && Number.isSafeInteger(x.a) && x.a > 0 && typeof x.r === 'number' && x.r > 0 && x.r < 1e9 ? { c: x.c, a: x.a, r: x.r } : null;

function pickCur(cur) {
  return new Promise(ok => {
    let out = null; const b = FX.base(), rec = FX.recent(), all = [b, ...rec.filter(c => c !== b), ...Object.keys(CUR).filter(c => c !== b && !rec.includes(c))];
    const d = sheet({ title: 'เลือกสกุลเงิน', body: `<div class="search">${icon('search')}<input type="search" id="cur-q" placeholder="ค้นหา เช่น เยน หรือ JPY" aria-label="ค้นหาสกุลเงิน">${clearBtn()}</div><div class="rows" id="cur-l"></div>`, onClose: () => ok(out) });
    const draw = () => { const q = $('#cur-q', d).value.trim().toLowerCase(); $('#cur-l', d).innerHTML = all.filter(c => !q || `${c} ${CUR[c][0]} ${CUR[c][2]}`.toLowerCase().includes(q)).map(c => `<button class="row" data-id="${c}" aria-pressed="${c === cur}"><span class="cc">${c}</span><span class="grow"><b>${CUR[c][0]}</b><small>${c === b ? 'สกุลหลัก' : rateText(c, FX.peek(c).r)}</small></span>${c === cur ? icon('check') : ''}</button>`).join('') || '<p class="hint">ไม่พบสกุลเงินนี้</p>'; };
    draw(); $('#cur-q', d).oninput = draw; $('#cur-l', d).onclick = e => { const x = e.target.closest('[data-id]'); if (x) { out = x.dataset.id; d.close(); } };
  });
}

// ---------- หน้าสกุลเงิน ----------
ui.fx = { a: '100', from: null, to: null };
const fxCross = (a, b) => (a === FX.base() ? 1 : FX.peek(a).r) / (b === FX.base() ? 1 : FX.peek(b).r);
const fxWhen = q => `${q.seed ? 'อัตราที่ติดมากับแอพ' : 'อัตราวันที่'} ${fDate(q.day, { year: true })}`;
V.fx = () => {
  const b = FX.base(), x = ui.fx; if (!CUR[x.from]) x.from = FX.recent()[0] || (b === 'USD' ? 'EUR' : 'USD'); if (!CUR[x.to]) x.to = b;
  const list = [...new Set([...FX.recent(), 'USD', 'JPY', 'CNY', 'EUR', 'KRW', 'SGD', 'LAK', 'VND', 'MYR', 'GBP'])].filter(c => c !== b).slice(0, 10), q = FX.peek(list[0]), old = diffDays(q.day, today()) > 6, sel = (id, v) => `<select id="${id}" aria-label="${id === 'fx-from' ? 'จากสกุล' : 'เป็นสกุล'}">${opts(Object.entries(CUR).map(([c, n]) => [c, `${c} ${n[0]}`]), v)}</select>`;
  const used = [...groupBy(S.txns.filter(t => t.fx && t.type !== 'transfer'), t => t.fx.c)].map(([c, l]) => { const e = l.filter(t => t.type === 'expense'); return { c, n: l.length, a: sum(e, t => t.fx.a), v: sum(e, t => t.amt) }; }).filter(u => u.a);
  return {
    html: head('สกุลเงิน') + sampleBar() + `<div class="grid ts">
    ${card('แปลงเงิน', `<div class="frm fxc"><label class="fld"><span>จำนวน</span><span class="cx"><input id="fx-a" inputmode="decimal" autocomplete="off" value="${esc(x.a)}" placeholder=" ">${clearBtn(1)}</span></label><div class="fx2">${sel('fx-from', x.from)}<button class="ib" id="fx-swap" aria-label="สลับสกุลเงิน">${icon('arrow-left-right')}</button>${sel('fx-to', x.to)}</div><output id="fx-out" aria-live="polite"></output><button class="btn" id="fx-add">${icon('plus')}จดเป็นรายจ่าย</button></div>`)}
    ${card('โหมดเดินทาง', `<p>ตอนอยู่ต่างประเทศ เลือกสกุลที่ใช้ แล้วพิมพ์แค่ตัวเลข ช่องจดเร็วและฟอร์มจะถือว่าเป็นสกุลนั้นและแปลงเป็น${FX.bname()}ให้</p>${field('ยอดที่พิมพ์เป็นสกุล', `<select id="o-trip" data-ch="trip">${opts([['', `${b} ตามปกติ`], ...Object.keys(CUR).filter(c => c !== b).map(c => [c, `${c} ${CUR[c][0]}`])], FX.trip() || '')}</select>`, 'ถ้าจ่ายเป็นบาทระหว่างทริป พิมพ์คำว่า บาท ต่อท้ายยอด')}`)}
    ${card('อัตราแลกเปลี่ยน', `<table class="fxt"><tbody>${list.map(c => { const r = FX.peek(c).r; return `<tr><td>${nf0.format(fxUnit(r))} <b>${c}</b><small>${CUR[c][0]}</small></td><td class="n">${rateNum(r)} ${FX.bname()}</td></tr>`; }).join('')}</tbody></table>${old ? `<p class="late">${icon('triangle-alert')}อัตรานี้เก่ากว่า 6 วัน กดอัปเดตเมื่อมีอินเทอร์เน็ต</p>` : ''}<div class="btns"><button class="btn" data-act="fxGet">${icon('refresh-cw')}อัปเดตอัตรา</button></div><label class="tog"><input type="checkbox" id="fx-auto"${S.meta.fxAuto === false ? '' : ' checked'}><i></i><span>ดึงอัตราให้อัตโนมัติ<small>ทำเฉพาะตอนใช้สกุลอื่น ถ้าปิด แอพจะใช้อัตราล่าสุดในเครื่องหรือที่คุณใส่เอง</small></span></label><p class="mut">อัตราอ้างอิงจากธนาคารกลาง ผ่าน frankfurter.dev แอพส่งไปแค่วันที่กับรายชื่อสกุลเงิน ไม่ส่งยอดเงินหรือรายการของคุณ บัตรและร้านแลกเงินคิดอัตราต่างจากนี้ได้ แก้อัตราหรือใส่ยอดที่ถูกตัดจริงในแต่ละรายการได้</p>`, { sub: fxWhen(q) })}
    ${used.length ? card('ใช้ไปในสกุลอื่น', `<div class="rows">${used.map(u => `<button class="row" data-act="fxList" data-id="${u.c}"><span class="cc">${u.c}</span><span class="grow"><b>${fxAmt(u.a, u.c)}</b><small>${u.n} รายการ · เฉลี่ย ${rateText(u.c, u.v / u.a)}</small></span><b class="n ex">${money(u.v)}</b></button>`).join('')}</div>`, { sub: 'ทุกช่วงเวลา ตามอัตราของวันที่จด' }) : ''}</div>`,
    mount() {
      const out = () => { const v = calc($('#fx-a').value), k = fxCross(x.from, x.to); $('#fx-out').innerHTML = v ? `<b>${num(Math.round(v * k))} ${x.to}</b><small>${nf0.format(fxUnit(k))} ${x.from} = ${rateNum(k)} ${x.to}</small>` : '<small>ใส่จำนวนที่จะแปลง</small>'; $('#fx-add').hidden = !v; }; out();
      $('#fx-a').oninput = e => { x.a = e.target.value; out(); }; $('#fx-from').onchange = e => { x.from = e.target.value; out(); }; $('#fx-to').onchange = e => { x.to = e.target.value; out(); }; $('#fx-swap').onclick = () => { [x.from, x.to] = [x.to, x.from]; render(); };
      $('#fx-add').onclick = () => txForm({ x: x.a, cur: x.from === b ? null : x.from }); $('#fx-auto').onchange = e => setMeta({ fxAuto: e.target.checked });
      FX.want().then(ok => { if (ok && ui.route === 'fx' && document.activeElement?.id !== 'fx-a') render(); else if (ok && ui.route === 'fx') out(); });
    },
  };
};
C.trip = v => { setMeta({ trip: v || null }, v ? `เปิดโหมดเดินทาง ยอดที่พิมพ์จะเป็น ${v}` : 'ปิดโหมดเดินทางแล้ว'); if (v) FX.want(); };
A.tripOff = () => C.trip('');
A.fxGet = async el => { if (inClaude()) return toast('หน้าตัวอย่างนี้ต่ออินเทอร์เน็ตไม่ได้ เมื่อขึ้นเว็บจริงปุ่มนี้จะดึงอัตราล่าสุดให้'); el.disabled = true; const ok = await FX.want(today(), true); render(); toast(ok ? 'ได้อัตราล่าสุดแล้ว' : 'ดึงอัตราไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง', { bad: !ok }); };
A.fxList = el => { ui.f = { ...freshFilter(), kind: 'all', q: el.dataset.id }; go('list'); };
const tripBar = () => FX.trip() ? `<div class="note-bar">${icon('plane')}<span>โหมดเดินทาง: ยอดที่พิมพ์เป็น ${FX.trip()} (${rateText(FX.trip(), FX.peek(FX.trip()).r)})</span><button data-act="tripOff">ปิด</button></div>` : '';
