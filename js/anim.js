// ภาพเคลื่อนไหวเมื่อตัวเลขเปลี่ยน: ยอดเงินวิ่ง เหรียญหล่นลงโหลหรือลอยออก แถบและแท่งกราฟยืดหด
// ค่าจริงอยู่ในหน้าแล้วตั้งแต่แรก ภาพเคลื่อนไหวเป็นแค่การเล่นจากค่าก่อนหน้ามาหาค่านั้น ถ้าเครื่องตั้ง “ลดการเคลื่อนไหว” จะข้ามทั้งหมด
'use strict';
const AN = {
  num: new Map(), size: new Map(), jarN: null,
  on: () => !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches,
  F: { money: v => money(v), left: v => `เหลือ ${v}%` },
  // ตัวเลขที่วิ่งได้: k = ชื่อประจำตำแหน่ง v = ค่าจำนวนเต็ม f = วิธีเขียน
  n: (k, v, f = 'money') => `<span data-an="${esc(k)}" data-v="${v}" data-f="${f}">${AN.F[f](v)}</span>`,
  run() {
    const go = AN.on();
    for (const e of $$('[data-an]')) {
      const k = e.dataset.an, to = +e.dataset.v, f = AN.F[e.dataset.f], from = AN.num.get(k); AN.num.set(k, to);
      if (!go || from == null || from === to || S.meta.hide) continue;
      const unit = to % 100 || e.dataset.f === 'left' ? 1 : 100, t0 = performance.now(), ms = 750;
      const tick = t => {
        if (!e.isConnected) return;
        const p = clamp((t - t0) / ms, 0, 1), v = p < 1 ? Math.round((from + (to - from) * (1 - (1 - p) ** 4)) / unit) * unit : to;
        AN.num.set(k, v); e.textContent = f(v); if (p < 1) requestAnimationFrame(tick);
      };
      e.textContent = f(from); AN.num.set(k, from); requestAnimationFrame(tick);
    }
    for (const e of $$('#view .meter>i, #view .bar>i')) {
      const h = e.closest('[data-id]'); if (!h) continue;
      const k = `${ui.route}|${ui.wallet}|${h.dataset.act}|${h.dataset.id}`, w = e.style.width, old = AN.size.get(k); AN.size.set(k, w);
      if (go && old && old !== w) e.animate([{ width: old }, { width: w }], { duration: 750, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    const j = $('#hero .jar'); if (j) AN.jar(j, AN.jarN ?? 0);
  },
  // from = จำนวนเหรียญเดิมในโหล
  jar(svg, from) {
    const g = $('.coins', svg), n = g.children.length; if (svg.closest('#hero')) AN.jarN = n;
    if (from === n || !AN.on()) return;
    const step = Math.min(70, 700 / Math.abs(n - from));
    if (n > from) [...g.children].slice(from).forEach((c, i) => {
      const y = c.dataset.y - 30;
      c.animate([{ transform: `translateY(${-y}px)`, easing: 'cubic-bezier(.5,0,.9,.5)' }, { transform: 'none', offset: .62, easing: 'ease-out' }, { transform: 'translateY(-7px)', offset: .78, easing: 'ease-in' }, { transform: 'none' }], { duration: 620, delay: i * step, fill: 'backwards' });
    });
    else for (let i = from - 1; i >= n; i--) {
      g.insertAdjacentHTML('beforeend', jarCoin(i)); const c = g.lastElementChild; c.classList.add('out');
      const end = () => c.remove();
      c.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${30 - c.dataset.y}px)`, opacity: 1, offset: .85 }, { transform: `translateY(${22 - c.dataset.y}px)`, opacity: 0 }], { duration: 560, delay: (from - 1 - i) * step, easing: 'cubic-bezier(.5,0,.7,.6)', fill: 'both' }).finished.then(end, end);
    }
    // ฝาขยับรับเหรียญ
    $('.lid', svg).animate([{ transform: 'none' }, { transform: 'translateY(-5px) rotate(-2deg)', offset: .3 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
  },
  // แท่งกราฟยืดหดจากความสูงเดิม เรียกหลังวาดเสร็จ
  cols(el) {
    const a = $$('[data-h]', el), k = `${el.id}|${a.length}`, now = a.map(e => +e.dataset.h), old = AN.size.get(k); AN.size.set(k, now);
    if (AN.on()) a.forEach((e, i) => { const o = old ? old[i] : 0; if (Math.abs(o - now[i]) > .5) e.animate([{ transform: `scaleY(${o / now[i]})` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  },
};
