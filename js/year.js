// หน้าสรุปทั้งปี และการ์ดชวนดูช่วงสิ้นปี  การคำนวณอยู่ที่ yearSummary() ใน js/data.js
'use strict';
A.yearSum = el => { ui.year = +el.dataset.v; go('year'); };
C.yearPick = v => { ui.year = +v; render(); };
A.yearOff = el => { store.set('yearOff', +el.dataset.v); render(); };
const yearBar = () => { const y = yearReady(); return y && store.get('yearOff') !== y ? `<div class="note-bar" id="year-bar">${icon('party-popper')}<span><b>สรุปปี ${yr(y)} ของคุณพร้อมแล้ว</b></span><button data-act="yearSum" data-v="${y}">ดูสรุปปี</button><button class="gh" data-act="yearOff" data-v="${y}" aria-label="ปิด ไม่แสดงของปีนี้อีก">${icon('x')}</button></div>` : ''; };
A.yearCat = el => jump({ kind: 'year', off: +el.dataset.v - thisYear(), type: 'expense', cids: [el.dataset.id] }, 'all');
V.year = () => {
  const has = recYears(), y = ui.year || firstYear(), s = yearSummary(y), o = s.prev, years = [...new Set([y, ...has])].sort((a, b) => b - a), mn = i => `${MONTH[i]}`;
  const top = `${head('สรุปปี', years.length > 1 ? `<label class="sel"><span class="sr">เลือกปี</span><select id="year-pick" data-ch="yearPick">${opts(years.map(v => [v, `ปี ${yr(v)}`]), y)}</select></label>` : '')}${sampleBar()}`;
  if (!s.n) return { html: `${top}<div class="card">${empty('calendar-days', `ยังไม่มีรายการในปี ${yr(y)}`, 'เมื่อเริ่มจด สรุปของปีจะมาอยู่ตรงนี้', addBtn('add', 'จดรายการ'))}</div>` };
  const than = s.partial ? 'จากช่วงเดียวกันปีก่อน' : 'จากปีก่อน';
  const delta = (a, b, goodUp) => { if (!o) return ''; if (b <= 0) return `<small>${s.partial ? 'ช่วงเดียวกันปีก่อน' : 'ปีก่อน'} ${money(b)}</small>`; const d = (a - b) / b, up = d >= 0; return `<small class="${Math.abs(d) < .005 ? '' : up === goodUp ? 'good' : 'badt'}">${icon(up ? 'arrow-up' : 'arrow-down')}${Math.abs(d * 100).toFixed(0)}% ${than}</small>`; };
  const pct = v => v == null ? '–' : `${Math.round(v * 100)}%`.replace('-', '−'), pc = partColors(s.cats), now = s.partial ? +today().slice(5, 7) - 1 : -1;
  const facts = [
    s.most && `จ่ายมากสุดเดือน${mn(s.most.m)} ${moneyR(s.most.exp)}`,
    s.least && `จ่ายน้อยสุดเดือน${mn(s.least.m)} ${moneyR(s.least.exp)}${s.least.m === now ? ' (เดือนนี้ยังไม่จบ)' : ''}`,
    s.top && `รายการที่จ่ายมากที่สุด ${esc(s.top.note || s.top.cat)} ${moneyR(s.top.amt)}${s.top.note ? ` หมวด${esc(s.top.cat)}` : ''} วันที่ ${fDate(s.top.date)}`,
    `จดไป ${nf0.format(s.n)} รายการ ใน ${nf0.format(s.days)} วัน`, `จดต่อเนื่องนานสุด ${nf0.format(s.streak)} วัน`].filter(Boolean);
  return {
    html: `${top}<p class="mut">ปี ${yr(y)}${s.partial ? ` ถึงวันนี้ ${fDate(today())}` : ''} · ทุกกระเป๋า ไม่นับการโอน</p>
    <div class="stats four"><div><span>รับทั้งปี</span><b class="in">${money(s.inc)}</b>${delta(s.inc, o?.inc, true)}</div><div><span>จ่ายทั้งปี</span><b class="ex">${money(s.exp)}</b>${delta(s.exp, o?.exp, false)}</div><div><span>เหลือเก็บ</span><b>${money(s.net)}</b>${delta(s.net, o?.net, true)}</div><div><span>อัตราออม</span><b>${pct(s.rate)}</b><small>${s.rate == null ? 'ไม่มีรายรับ' : o && o.rate != null ? `${s.partial ? 'ช่วงเดียวกันปีก่อน' : 'ปีก่อน'} ${pct(o.rate)}` : 'ของรายรับ'}</small></div></div>
    <ul class="facts" id="year-facts">${facts.map(x => `<li>${x}</li>`).join('')}</ul>
    <div class="grid">
    ${card('รายรับและรายจ่ายรายเดือน', `<div class="ch" id="c-yr"></div>${legend([[RI, 'รายรับ'], [RE, 'รายจ่าย']])}${table(['เดือน', 'รายรับ', 'รายจ่าย', 'คงเหลือ'], s.months.map(m => [mn(m.m), moneyR(m.inc), moneyR(m.exp), moneyR(m.net)]))}`, { cls: 'full', sub: `ปี ${yr(y)}` })}
    ${card('หมวดที่จ่ายมากสุด', s.cats.length ? `<div class="bars">${s.cats.map((x, i) => `<button data-act="yearCat" data-v="${y}" data-id="${esc(x.c.id)}"${x.c.id ? '' : ' disabled'}>${bubble(x.c)}<span class="grow"><span class="l"><b>${esc(x.c.name)}</b><span class="n">${money(x.v)}</span></span><span class="bar"><i style="width:${x.v / s.cats[0].v * 100}%;background:${pc[i]}"></i></span><small class="yp">${(x.share * 100).toFixed(1)}% ของรายจ่าย</small></span></button>`).join('')}</div>` : '<p class="mut pad">ปีนี้ยังไม่มีรายจ่าย</p>', { cls: 'full', sub: s.cats.length ? 'แตะเพื่อดูรายการของหมวดในปีนี้' : '' })}</div>`,
    mount() { mountChart($('#c-yr'), (el, W) => columnChart(el, W, { labels: MON, tips: MONTH.map(m => `${m} ${yr(y)}`), h: 260, label: `กราฟรายรับและรายจ่ายรายเดือน ปี ${yr(y)}`, series: [{ name: 'รายรับ', color: RI, data: s.months.map(m => m.inc) }, { name: 'รายจ่าย', color: RE, data: s.months.map(m => m.exp) }] })); },
  };
};
