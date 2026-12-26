// กราฟ SVG วาดเอง: โต้ตอบได้ ใช้คีย์บอร์ดได้ และไม่ต้องโหลดอะไรจากอินเทอร์เน็ต
'use strict';
const chartRO = new ResizeObserver(es => { for (const e of es) { const w = Math.round(e.contentRect.width); if (w && e.target._w !== w) { e.target._w = w; e.target._draw(w); } } });
function mountChart(el, draw) { if (!el) return; el._draw = w => draw(el, w); chartRO.observe(el); }
// ขนาดตัวอักษรในกราฟเทียบกับปกติ (1 ถึง 1.3 ตรงกับ --ut ใน styles.css)  ผู้ใช้เปลี่ยนขนาดตัวอักษรระหว่างเปิดแอพอยู่ ก็วาดกราฟใหม่ (กล่อง .em1 กว้างเท่าตัวอักษร)
let TK = 1;
function watchText() {
  const p = Object.assign(document.createElement('i'), { className: 'em1' }), read = () => { TK = clamp((parseFloat(getComputedStyle(document.body).fontSize) || 16) / 16, 1, 1.3); document.documentElement.classList.toggle('bigt', TK >= 1.25); };
  document.body.append(p); read(); let last = p.offsetWidth;
  new ResizeObserver(() => { if (p.offsetWidth === last) return; last = p.offsetWidth; read(); $$('*').forEach(e => e._w && e._draw(e._w)); dispatchEvent(new Event('resize')); }).observe(p);
}
// กล่องข้อมูลของทุกกราฟ กฎ: เลื่อนตามเมาส์แนวนอน แต่อยู่เหนือพื้นที่กราฟเสมอ (ถ้าด้านบนไม่พอ ย้ายไปใต้แกน) จึงไม่บังเส้นหรือแท่ง
// กราฟใหม่ให้ใช้ hoverAxis() หรือ tip.show(html, x, ขอบบนพื้นที่กราฟ, ขอบล่างของกราฟ, ความกว้างกราฟ) ห้ามวางตามตำแหน่ง y ของเมาส์
const tip = {
  el: null,
  show(html, x, top, bottom, width) {
    const t = tip.el ||= Object.assign(document.createElement('div'), { className: 'tip' }), host = document.querySelector('dialog[open]:last-of-type') || document.body; if (t.parentNode !== host) host.append(t);
    t.innerHTML = html; t.hidden = false; t.style.maxWidth = Math.min(innerWidth - 16, Math.max(260, width)) + 'px'; t.style.left = '0px';
    const r = t.getBoundingClientRect(), left = clamp(x - r.width / 2, 8, Math.max(8, document.documentElement.clientWidth - r.width - 8));
    t.style.left = left + 'px'; t.style.top = (top - r.height - 9 >= 4 ? top - r.height - 9 : bottom + 6) + 'px';
  },
  hide() { if (tip.el) tip.el.hidden = true; },
};
addEventListener('scroll', () => tip.hide(), true);
const tipBox = (title, rows) => `<strong>${esc(title)}</strong><div class="tip-rs">${rows}</div>`;
const tipRow = (c, label, v, dash) => `<div class="tip-r"><i ${dash ? `class="dash" style="border-color:${c}"` : `style="background:${c}"`}></i><span>${esc(label)}</span><b>${v}</b></div>`;
const niceMax = v => { if (v <= 0) return 100; const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : n <= 8 ? 8 : 10) * p; };
// ป้ายบนแกนนอนที่เลื่อนตามจุดที่ชี้
const axisPill = () => `<g class="pill"><rect rx="7" height="${22 * TK}"/><text text-anchor="middle"></text></g>`;
const movePill = (g, x, h, w, l) => { const t = $('text', g), b = $('rect', g); t.textContent = l; const bw = t.getComputedTextLength() + 16, cx = clamp(x, bw / 2, w - bw / 2); t.setAttribute('x', cx); t.setAttribute('y', h - 6); b.setAttribute('x', cx - bw / 2); b.setAttribute('y', h - 21.5 * TK); b.setAttribute('width', bw); };
// ผูกการชี้/แตะ/ลูกศรซ้ายขวา กับจุดข้อมูล n จุด
function hoverAxis(el, n, xAt, tipAt, focus, plotTop = 14) {
  const svg = el.firstElementChild; let cur = -1;
  const go = i => { i = clamp(i, 0, n - 1); cur = i; const r = svg.getBoundingClientRect(); focus(i); tip.show(tipAt(i), r.left + xAt(i), r.top + plotTop, r.bottom, r.width); };
  const off = () => { cur = -1; focus(-1); tip.hide(); };
  const near = e => { const x = e.clientX - svg.getBoundingClientRect().left; let b = 0; for (let i = 1; i < n; i++) if (Math.abs(xAt(i) - x) < Math.abs(xAt(b) - x)) b = i; return b; };
  svg.onpointermove = svg.onpointerdown = e => go(near(e)); svg.onpointerleave = off;
  svg.onfocus = () => { if (svg.matches(':focus-visible')) go(cur < 0 ? n - 1 : cur); }; svg.onblur = off;
  svg.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go((cur < 0 ? n - 1 : cur) + (e.key === 'ArrowRight' ? 1 : -1)); } };
}
const gridY = (max, min, y, x0, x1) => { const step = niceMax(Math.max(max, -min) / 4) || 1, out = []; for (let v = Math.ceil(min / step) * step; v <= max + 1; v += step) out.push(`<line class="${v === 0 ? 'base' : 'grid'}" x1="${x0}" x2="${x1}" y1="${y(v)}" y2="${y(v)}"/><text x="${x0 - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`); return out.join(''); };
const ticksX = (labels, x, y, w) => { const every = Math.max(1, Math.ceil(labels.length / Math.max(2, Math.floor(w / (12 + 8 * TK * Math.max(...labels.map(l => l.length))))))); return labels.map((l, i) => (labels.length - 1 - i) % every ? '' : `<text x="${x(i)}" y="${y}" text-anchor="${i === labels.length - 1 && l.length > 5 ? 'end' : 'middle'}">${esc(l)}</text>`).join(''); };
const svgOf = (w, h, label, body) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" tabindex="0" aria-label="${esc(label)}">${body}</svg>`;

// เส้น: series [{name, color, data:[number|null], area, dash}]
function lineChart(el, w, { labels, tips, series, h = 220, label, ref }) {
  const L = 46 * TK, R = 14, T = 16, B = 26 * TK, vals = series.flatMap(s => s.data.filter(v => v != null)).concat(ref ? [ref.v] : []);
  const step = niceMax(Math.max(...vals, 1) / 4), max = Math.max(step, Math.ceil(Math.max(...vals, 1) / step) * step), mn = Math.min(...vals, 0), min = mn < 0 ? Math.floor(mn / step) * step : 0, n = labels.length;
  const x = i => L + (w - L - R) * (n < 2 ? .5 : i / (n - 1)), y = v => T + (h - T - B) * (1 - (v - min) / (max - min));
  const path = d => { let s = '', on = false; d.forEach((v, i) => { if (v == null) { on = false; return; } s += `${on ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; on = true; }); return s; };
  const body = gridY(max, min, y, L, w - R) + ticksX(labels, x, h - 6, w) + (ref ? `<line class="ref" x1="${L}" x2="${w - R}" y1="${y(ref.v)}" y2="${y(ref.v)}"/><text class="reft" x="${L + 4}" y="${y(ref.v) - 6}">${esc(ref.name)}</text>` : '')
    + series.map(s => { const li = s.data.findLastIndex(v => v != null); if (li < 0) return ''; return (s.area ? `<path d="${path(s.data)}L${x(li)} ${y(0)}L${x(s.data.findIndex(v => v != null))} ${y(0)}Z" fill="${s.color}" opacity=".12"/>` : '') + `<path d="${path(s.data)}" fill="none" stroke="${s.color}" stroke-width="${s.area || s.dash ? 2.5 : 2}"${s.dash ? ' stroke-dasharray="6 5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>` + (s.area ? `<circle cx="${x(li)}" cy="${y(s.data[li])}" r="5" fill="${s.color}" class="ring"/>` : ''); }).join('')
    + `<g class="hov" hidden><line class="cross" y1="${T}" y2="${h - B}"/>${series.map(s => `<circle r="4.5" fill="${s.color}" class="ring"/>`).join('')}${axisPill()}</g>`;
  el.innerHTML = svgOf(w, h, label, body);
  const g = $('.hov', el);
  hoverAxis(el, n, x, i => tipBox(tips?.[i] ?? labels[i], [...series].reverse().map(s => s.data[i] == null ? '' : tipRow(s.color, s.name, moneyR(s.data[i]), s.dash)).join('')), i => {
    g.toggleAttribute('hidden', i < 0); if (i < 0) return; movePill($('.pill', g), x(i), h, w, labels[i]); const l = $('line', g); l.setAttribute('x1', x(i)); l.setAttribute('x2', x(i));
    $$('circle', g).forEach((c, k) => { const v = series[k].data[i]; c.toggleAttribute('hidden', v == null); if (v != null) { c.setAttribute('cx', x(i)); c.setAttribute('cy', y(v)); } });
  });
}
// แท่งคู่
function columnChart(el, w, { labels, tips, series, h = 220, label, onPick, ref }) {
  const L = 46 * TK, R = 6, T = 14, B = 26 * TK, n = labels.length, mx = Math.max(1, ref?.v || 0, ...series.flatMap(s => s.data)), step = niceMax(mx / 4), max = Math.ceil(mx / step) * step;
  const band = (w - L - R) / n, bw = clamp((band * .66 - 2) / series.length, 1.5, 22), y = v => T + (h - T - B) * (1 - v / max), mid = i => L + band * (i + .5), full = bw * series.length + 2 * (series.length - 1);
  const bar = (x, v, c) => { if (!v) return ''; const top = y(v), H = y(0) - top, r = Math.min(4, bw / 2, H); return `<path class="col" data-h="${H.toFixed(1)}" fill="${c}" d="M${x} ${y(0)}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + bw - r}Q${x + bw} ${top} ${x + bw} ${top + r}V${y(0)}Z"/>`; };
  el.innerHTML = svgOf(w, h, label, `<rect class="hovband" hidden y="${T}" height="${h - T - B}" width="${band}" rx="6"/>` + gridY(max, 0, y, L, w - R) + ticksX(labels, mid, h - 6, w) + labels.map((_, i) => series.map((s, k) => bar(mid(i) - full / 2 + k * (bw + 2), s.data[i], s.color)).join('')).join('') + `<g class="hov" hidden>${axisPill()}</g>` + (ref ? `<path class="refh" d="M${L} ${y(ref.v)}H${w - R}"/><line class="ref" x1="${L}" x2="${w - R}" y1="${y(ref.v)}" y2="${y(ref.v)}"/>` : ''));
  AN.cols(el);
  const hb = $('.hovband', el); let at = -1;
  hoverAxis(el, n, mid, i => tipBox(tips?.[i] ?? labels[i], series.map(s => tipRow(s.color, s.name, moneyR(s.data[i]))).join('') + (ref ? tipRow('var(--avg)', ref.name, moneyR(ref.v), true) : '')), i => { at = i; hb.toggleAttribute('hidden', i < 0); $('.hov', el).toggleAttribute('hidden', i < 0); if (i >= 0) movePill($('.pill', el), mid(i), h, w, labels[i]); if (i >= 0) hb.setAttribute('x', mid(i) - band / 2); });
  if (onPick) { const s = el.firstElementChild; s.style.cursor = 'pointer'; s.onclick = () => at >= 0 && onPick(at); }
}
// โดนัท: parts [{name, v, color, id}]
function donut(el, w, { parts, center, label, onPick }) {
  const z = Math.min(w, 230 * TK), R = z / 2 - 6, r = R * .66, c = z / 2, tot = sum(parts, p => p.v) || 1; let a = -Math.PI / 2;
  const pt = (rad, t) => `${(c + rad * Math.cos(t)).toFixed(2)} ${(c + rad * Math.sin(t)).toFixed(2)}`;
  const segs = parts.map((p, i) => {
    const d = p.v / tot * Math.PI * 2, full = parts.length === 1, g = full ? 0 : Math.min(d * .3, 1 / R), A = a + g, B = a + (full ? d - 1e-3 : d) - g; a += d; const big = B - A > Math.PI ? 1 : 0;
    return `<path data-i="${i}" fill="${p.color}" d="M${pt(R, A)}A${R} ${R} 0 ${big} 1 ${pt(R, B)}L${pt(r, B)}A${r} ${r} 0 ${big} 0 ${pt(r, A)}Z"/>`;
  }).join('');
  el.innerHTML = `<div class="donut" style="width:${z}px;height:${z}px"><svg width="${z}" height="${z}" viewBox="0 0 ${z} ${z}" role="img" aria-label="${esc(label)}">${segs}</svg><div class="donut-c">${center}</div></div>`;
  const mid = $('.donut-c', el);
  $$('path', el).forEach(p => {
    const d = parts[+p.dataset.i]; if (onPick && d.id != null) { p.style.cursor = 'pointer'; p.onclick = () => { tip.hide(); onPick(d.id); }; }
    // โดนัทแสดงรายละเอียดในช่องว่างตรงกลาง จึงไม่บังชิ้นอื่น
    p.onpointermove = p.onpointerdown = () => { $$('path', el).forEach(x => x.classList.toggle('dim', x !== p)); mid.innerHTML = `<small><i style="background:${d.color}"></i>${esc(d.name)}</small><b>${moneyR(d.v)}</b><small>${(d.v / tot * 100).toFixed(1)}%</small>`; }; p.onpointerleave = () => { $$('path', el).forEach(x => x.classList.remove('dim')); mid.innerHTML = center; };
  });
}
// ปฏิทินสีเข้มอ่อนตามยอดใช้จ่ายรายวัน
function heatmap(p, list) {
  const m = new Map(); for (const t of list) if (t.type === 'expense') m.set(t.date, (m.get(t.date) || 0) + t.amt);
  // เทียบกับเปอร์เซ็นไทล์ 90 ไม่ให้วันที่จ่ายก้อนใหญ่วันเดียวกลบวันอื่น
  const vs = [...m.values()].sort((a, b) => a - b), top = vs[Math.floor(vs.length * .9)] || vs.at(-1) || 1, cells = [];
  const blanks = (toDate(p.from).getDay() - S.meta.weekStart + 7) % 7; for (let i = 0; i < blanks; i++) cells.push('<span></span>');
  for (let d = p.from; d <= p.to; d = addDays(d, 1)) { const v = m.get(d) || 0, lv = v ? clamp(Math.ceil(v / top * 5), 1, 5) : 0; cells.push(`<button class="hm l${lv}${d === today() ? ' now' : ''}" data-act="day" data-id="${d}" aria-label="${fDate(d)} จ่าย ${moneyR(v)}"><b>${toDate(d).getDate()}</b><small>${v ? compact(v) : ''}</small></button>`); }
  return `<div class="hmap">${Array.from({ length: 7 }, (_, i) => `<i>${DOW[(i + S.meta.weekStart) % 7]}</i>`).join('')}${cells.join('')}</div>`;
}
// ให้สีคงที่ตามหมวด และเลี่ยงสีซ้ำกันในกราฟเดียว
function partColors(items) { const used = new Set(); return items.map(x => { let k = x.c.color | 0, i = 0; while (used.has(k) && i++ < COLORS.length) k = (k + 3) % COLORS.length; used.add(k); return color(k); }); }
