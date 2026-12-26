// หน้าเงินล่วงหน้า: ปฏิทินและรายการของเงินที่จะเข้าออก  การคำนวณอยู่ที่ forecast() ใน js/data.js
'use strict';
const AHEAD = [30, 60, 90], aheadN = () => AHEAD.includes(store.get('aheadN')) ? store.get('aheadN') : 30, aheadDaily = () => store.get('aheadDaily') !== false; // จำแยกแต่ละเครื่อง ไม่ซิงก์
const aheadNow = () => forecast(aheadN(), { daily: aheadDaily() });
const aheadLook = x => x.k === 'card' ? get('wallets', x.id) : x.k === 'debt' ? { icon: 'handshake', color: x.type === 'income' ? 0 : 7 } : x.type === 'transfer' ? TRCAT : x.k === 'tx' ? catOf(get('txns', x.id)) : get('cats', x.cid) || NOCAT;
const aheadRow = x => {
  const c = aheadLook(x), tag = x.tag ? `<em class="tagx${/ค้าง|เลย/.test(x.tag) ? ' late' : ''}">${x.tag}</em>` : '';
  const sub = [x.k === 'card' ? `บัตรเครดิต${x.plan ? ` · รวมรายการล่วงหน้า ${money(x.plan)}` : ''}` : x.k === 'debt' ? 'หนี้และให้ยืม' : x.type === 'transfer' ? `${esc(walOf(x.wid).name)} → ${esc(walOf(x.wid2).name)}` : esc(walOf(x.wid).name), x.n ? `กำหนด ${fDate(x.on)}${x.n > 1 ? ` รวม ${x.n} ครั้ง` : ''}` : x.k === 'tx' ? 'จดไว้แล้ว' : ''].filter(Boolean).join(' · ');
  return `<button class="row aw" data-act="aheadOpen" data-k="${x.k}" data-id="${esc(x.id)}">${bubble(c)}<span class="grow"><b>${esc(x.name || c.name)}</b><small>${sub}</small>${tag}</span><span class="n"><b class="${x.v > 0 ? 'in' : x.v < 0 ? 'ex' : 'tr'}">${money(x.v || x.amt, { sign: x.v > 0 })}</b><small>เหลือ ${money(x.bal)}</small></span></button>`;
};
A.aheadOpen = el => { const k = { recur: 'recur', card: 'payCard', debt: 'debt', tx: 'tx' }[el.dataset.k], id = el.dataset.id; el.closest('dialog')?.close(); A[k]({ dataset: { id } }); };
A.aheadN = el => { store.set('aheadN', +el.dataset.v); render(); };
C.aheadDaily = () => { store.set('aheadDaily', !aheadDaily()); render(); };
A.aheadDay = el => {
  const f = aheadNow(), x = f.days.find(z => z.d === el.dataset.id); if (!x) return;
  sheet({ title: `${fDay(x.d)} ${fDate(x.d, { year: true })}`, body: `<div class="sums"><span>คาดว่าเหลือสิ้นวัน <b class="${x.bal < 0 ? 'ex' : ''}">${money(x.bal)}</b></span>${f.spend ? `<span>หักใช้จ่ายทั่วไป <b>${money(f.spend)}</b></span>` : ''}</div><div class="rows">${x.items.map(aheadRow).join('') || '<p class="mut pad">วันนี้ไม่มีรายการที่ตั้งไว้</p>'}</div>` });
};
// ปฏิทินทีละเดือน วันที่อยู่นอกช่วงเป็นตัวเลขจาง
function aheadCal(f) {
  const T = today(), by = new Map(f.days.map(x => [x.d, x])), out = [], last = f.days.at(-1).d;
  for (let m = f.days[0].d.slice(0, 8) + '01'; m <= last; m = addMonths(m, 1)) {
    const cells = Array((toDate(m).getDay() - S.meta.weekStart + 7) % 7).fill('<span></span>'), y = +m.slice(0, 4), i = +m.slice(5, 7) - 1;
    for (let d = m; d.slice(0, 7) === m.slice(0, 7); d = addDays(d, 1)) {
      const x = by.get(d), n = toDate(d).getDate();
      cells.push(x ? `<button class="hm${x.bal < 0 ? ' neg' : ''}" data-act="aheadDay" data-id="${d}" aria-label="${fDate(d)} คาดว่าเหลือ ${moneyR(x.bal)}${x.items.length ? ` มี ${x.items.length} รายการ` : ''}"><b>${n}${x.items.length ? '<i class="pt"></i>' : ''}</b><small>${compact(x.bal)}</small></button>` : `<span class="hm no${d === T ? ' now' : ''}"${d === T ? ' title="วันนี้"' : ''}><b>${n}</b></span>`);
    }
    out.push(`<div class="am"><h3>${MONTH[i]} ${yr(y)}</h3><div class="hmap">${Array.from({ length: 7 }, (_, k) => `<i>${DOW[(k + S.meta.weekStart) % 7]}</i>`).join('')}${cells.join('')}</div></div>`);
  }
  return `<div class="amap">${out.join('')}</div>`;
}
V.ahead = () => {
  const N = aheadN(), f = aheadNow(), avg = dailySpend(), has = f.days.some(x => x.items.length), T = today(), top = planTabs('ahead') + head('เงินล่วงหน้า');
  const set = has || f.late.length || S.recurs.some(nextOf) || cards().some(w => cardCycle(w)) || S.debts.some(d => d.due && !debtInfo(d).done);
  const mount = () => { const a = $('.plan [aria-current=page]'), n = a?.parentElement; if (n) n.scrollLeft = a.offsetLeft; }; // แท็บสุดท้ายต้องเห็นแม้จอแคบ
  if (!set) return { html: `${top}${sampleBar()}<div class="card">${empty('repeat', 'ยังไม่มีอะไรให้คาดการณ์', 'ตั้งค่าเช่า ค่าเน็ต หรือเงินเดือนไว้ แล้วหน้านี้จะบอกว่าแต่ละวันจะเหลือเงินเท่าไร', addBtn('recur', 'ตั้งรายการประจำ'))}</div>`, mount };
  const minus = f.days.find(x => x.bal < 0), onCard = f.days.flatMap(x => x.items).filter(i => i.tag.includes('บนบัตร')).map(i => i.wid), noCut = cards().filter(w => onCard.includes(w.id) && !cardCycle(w)), last = f.days.at(-1).d;
  let prev = T; // วันก่อนหน้าที่แสดงในรายการ ใช้บอกว่าหักใช้จ่ายทั่วไปไปกี่วัน
  const cut = d => { const n = diffDays(prev, d); prev = d; return f.spend ? `<p class="mut ds">หักใช้จ่ายทั่วไป ${n} วัน ${money(-f.spend * n)}</p>` : ''; };
  const list = f.days.filter(x => x.items.length).map(x => `<section><h3><span>${fDate(x.d, { dow: true })}</span><small>${inDays(x.d)}</small></h3>${cut(x.d)}${x.items.map(aheadRow).join('')}</section>`).join('');
  return {
    html: `${top}<p class="mut">${f.spend ? 'ประมาณจากรายการประจำ บิลบัตร หนี้ที่ตั้งวันไว้ และค่าเฉลี่ยใช้จ่ายทั่วไป' : 'ประมาณจากรายการประจำ บิลบัตร และหนี้ที่ตั้งวันไว้ ยังไม่รวมรายจ่ายที่ยังไม่ได้จด'}</p>${sampleBar()}
    <div class="tools">${seg('aheadN', AHEAD.map(n => [n, `${n} วัน`]), N)}</div>
    ${minus ? `<div class="note-bar bad" role="alert" id="ahead-low">${icon('triangle-alert')}<span><b>เงินอาจไม่พอวันที่ ${fDate(minus.d)}</b> ${minus.d === f.lowDate ? `ขาด ${money(-f.low)}` : `ขาดมากที่สุด ${money(-f.low)} วันที่ ${fDate(f.lowDate)}`}</span></div>` : ''}
    <div class="stats"><div><span>เงินในบัญชีและเงินสดตอนนี้</span><b>${money(f.start)}</b></div><div><span>อีก ${N} วัน คาดว่าเหลือ</span><b class="${f.end < 0 ? 'ex' : ''}">${money(f.end)}</b><small>${fDate(last)}</small></div><div><span>ต่ำสุด</span><b class="${f.low < 0 ? 'ex' : ''}">${money(f.low)}</b><small>${fDate(f.lowDate)}</small></div></div>
    ${f.late.length ? `<div class="late-n">${f.late.map(x => `<p class="mut">${x.due < T ? 'เลยกำหนดแล้ว' : 'ครบกำหนดวันนี้'} ไม่ได้นับในยอด: ${x.dir === 'lend' ? `${esc(x.person)} ยืมเราไป` : `เรายืม ${esc(x.person)}`} ${money(x.left)}</p>`).join('')}</div>` : ''}
    ${avg ? `<section class="card"><label class="tog"><input type="checkbox" id="ahead-daily" data-ch="aheadDaily"${aheadDaily() ? ' checked' : ''}><i></i><span>หักใช้จ่ายทั่วไปวันละประมาณ ${moneyR(avg)}<small>เฉลี่ยจากเดือนเต็มล่าสุดไม่เกิน 3 เดือน ไม่รวมหนี้และรายการประจำที่แอพลงให้</small></span></label></section>` : ''}
    ${card('ปฏิทินเงินล่วงหน้า', aheadCal(f), { sub: 'ตัวเลขคือยอดที่คาดว่าเหลือสิ้นวัน จุดคือวันที่มีรายการ แตะเพื่อดู' })}
    ${card('รายการที่จะถึง', `${list ? `<div class="alist">${list}</div>` : '<p class="mut pad">ไม่มีรายการในช่วงนี้</p>'}<div class="aend">${cut(last)}<p><span>สิ้นวันที่ ${fDate(last)}</span><b class="n${f.end < 0 ? ' ex' : ''}" id="ahead-end">${money(f.end)}</b></p></div>${onCard.length ? `<p class="mut" id="ahead-card">รายการบนบัตรยังไม่หักในวันนั้น แต่ไปรวมในบิลของรอบนั้นแทน${noCut.length ? ` ยกเว้น ${noCut.map(w => esc(w.name)).join(', ')} ที่ยังไม่ได้ตั้งวันตัดรอบ จึงยังไม่มีบิลในหน้านี้` : ''}</p>` : ''}`)}`,
    mount,
  };
};
