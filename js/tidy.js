// ช่วยจัดหมวด: หาหมวดซ้ำ หมวดที่ควรอยู่ใต้กลุ่มอื่น และรายการที่น่าจะผิดหมวด  เปลี่ยนเฉพาะที่ผู้ใช้เลือก บันทึกครั้งเดียว เลิกทำได้
'use strict';

// คำที่หมายถึงเรื่องเดียวกันแต่ละเอียดกว่าหมวดมาตรฐาน ใช้หาหมวดที่ตั้งซ้ำคนละภาษา
const SAMEWORD = ['taxi|แท็กซี่|ค่าแท็กซี่', 'parking|parking fees|ที่จอดรถ|ค่าที่จอดรถ|ค่าจอดรถ', 'water bill|ค่าน้ำ|ค่าน้ำประปา', 'electricity bill|ค่าไฟ|ค่าไฟฟ้า', 'phone bill|ค่าโทรศัพท์|ค่ามือถือ', 'internet bill|อินเทอร์เน็ต|ค่าอินเทอร์เน็ต|ค่าเน็ต', 'gas bill|ค่าแก๊ส', 'restaurant|restaurants|ร้านอาหาร', 'clothing|clothes|เสื้อผ้า', 'footwear|shoes|รองเท้า', 'electronics|อุปกรณ์อิเล็กทรอนิกส์', 'doctor|หมอ|หาหมอ|ค่าหมอ', 'pharmacy|ร้านขายยา|ค่ายา|ยา', 'sports|sport|กีฬา', 'fitness|ฟิตเนส', 'movies|movie|ภาพยนตร์|ดูหนัง', 'games|game|เกม|เกมส์', 'books|book|หนังสือ', 'makeup|cosmetics|เครื่องสำอาง', 'children|kids|เด็ก|ลูก', 'tax|taxes|ภาษี', 'funeral|งานศพ', 'marriage|wedding|งานแต่งงาน|งานแต่ง', 'charity|การกุศล']
  .map(l => l.split('|').map(catKey));
const CATDEF = new Map([...EXP, ...INC].map(c => [c[0], catKey(c[1])]));

function tidyPlan() {
  const n = groupBy(S.txns, t => t.cid), cnt = id => n.get(id)?.length || 0, kids = new Set(S.cats.map(c => c.parent).filter(Boolean)), merge = [], place = [], gone = new Map(), under = new Map();
  // หมวดมาตรฐานที่ผู้ใช้เปลี่ยนชื่อเป็นเรื่องอื่นไปแล้ว ไม่ใช้เป็นปลายทาง
  const std = (name, type) => { const a = aliasCat(name, type) || [...CATDEF].filter(([, k]) => k === catKey(name)).map(([id]) => ({ id, sub: false })).find(x => get('cats', x.id)?.type === type && !offCat(get('cats', x.id))); if (!a) return null; const c = get('cats', a.id), k = catKey(c.name); return k === CATDEF.get(a.id) || CATNAME_MAP[type].get(k)?.id === a.id ? a : null; };
  for (const type of ['expense', 'income']) {
    const sets = new Map();
    for (const c of catsBy(type)) {
      const k = catKey(c.name), a = CATDEF.has(c.id) ? null : std(c.name, type), same = SAMEWORD.findIndex(l => l.includes(k));
      const key = CATDEF.has(c.id) && k === CATDEF.get(c.id) ? 'd:' + c.id : a && !a.sub ? 'd:' + a.id : same >= 0 ? 's:' + same : 'k:' + k;
      if (key !== 'k:') sets.set(key, [...(sets.get(key) || []), c]);
    }
    for (const l of sets.values()) if (l.length > 1) {
      const rank = c => (KEEPCAT.has(c.id) ? 4e9 : 0) + (CATDEF.has(c.id) ? 2e9 : 0) + cnt(c.id), [keep, ...rest] = [...l].sort((a, b) => rank(b) - rank(a) || a.order - b.order);
      for (const c of rest) if (!KEEPCAT.has(c.id)) { merge.push({ k: 'm' + c.id, id: c.id, type, to: keep.id, n: cnt(c.id) }); gone.set(c.id, keep.id); }
    }
  }
  const eff = id => gone.get(id) || id;
  for (const c of S.cats) {
    if (offCat(c) || CATDEF.has(c.id) || gone.has(c.id) || kids.has(c.id)) continue;
    const a = std(c.name, c.type), par = c.parent && get('cats', eff(c.parent)) ? rootCat(get('cats', eff(c.parent))).id : ''; let to = a?.id;
    if (!to) { const h = [...noteHits(c.name, c.type, c.id).values()].map(x => [rootCat(get('cats', eff(x.id))).id, x.len]), r = [...new Set(h.filter(x => x[1] >= 4).map(x => x[0]))]; if (r.length === 1 && !h.some(x => x[0] === par)) to = r[0]; }
    if (!to) continue; const p = rootCat(get('cats', eff(to))).id; if (p === c.id || KEEPCAT.has(p) || par === p) continue;
    place.push({ k: 'p' + c.id, id: c.id, type: c.type, to: p, n: cnt(c.id) }); under.set(c.id, p);
  }
  const src = new Set([...gone.keys(), ...under.keys()]); for (const x of [...place]) if (src.has(x.to)) { place.splice(place.indexOf(x), 1); under.delete(x.id); }
  const root = id => { const c = get('cats', eff(id)); return c ? under.get(c.id) || eff(rootCat(c).id) : ''; };
  // รายการ: จัดกลุ่มตามบันทึกและหมวดเดิม  ข้ามโอน หนี้ บิลที่แยกหมวด และหมวดที่ผู้ใช้ตั้งเอง
  const by = new Map(), fix = [];
  for (const t of sorted()) { if (t.type === 'transfer' || t.debtId || t.grp || t.noReport || !t.note?.trim()) continue; const note = t.note.toLowerCase().trim(), k = t.type + '|' + note; if (!by.has(k)) by.set(k, { note, show: t.note.trim(), type: t.type, m: new Map() }); const m = by.get(k).m, cid = get('cats', t.cid) ? t.cid : ''; m.set(cid, [...(m.get(cid) || []), t]); }
  for (const [k, g] of by) {
    const all = sum([...g.m.values()], l => l.length), per = new Map(); for (const [cid, l] of g.m) if (cid && !KEEPCAT.has(cid)) per.set(root(cid), (per.get(root(cid)) || 0) + l.length);
    const top = [...per].sort((a, b) => b[1] - a[1])[0], major = top && top[1] >= 3 && top[1] * 4 >= all * 3 ? top[0] : null, hits = new Map();
    for (const h of noteHits(g.note, g.type).values()) { const r = root(h.id), o = hits.get(r); if (!o || h.len > o.len) hits.set(r, { id: eff(h.id), len: h.len }); }
    for (const [cid, l] of g.m) {
      const loose = !cid || KEEPCAT.has(cid); if (offCat(get('cats', cid))) continue; if (!loose && !CATDEF.has(eff(cid))) continue; const cur = root(cid); let to = null;
      if (major) { if (major !== cur) to = [...g.m].filter(([c]) => c && root(c) === major).sort((a, b) => b[1].length - a[1].length)[0][0]; }
      else if (!hits.has(cur) && hits.size) { const s = [...hits.values()].filter(h => h.len >= (loose ? 3 : 4)); if (s.length === 1) to = s[0].id; }
      if (to && !KEEPCAT.has(to) && !offCat(get('cats', eff(to)))) fix.push({ k: 'f' + k + '|' + cid, note: g.show, type: g.type, from: cid, to: eff(to), ids: l.map(t => t.id), n: l.length, sum: sum(l, t => t.amt) });
    }
  }
  fix.sort((a, b) => b.n - a.n || b.sum - a.sum);
  return { merge, place, fix, src };
}

// สร้างการเปลี่ยนแปลงจากที่เลือก: pick = Map(รหัสข้อ -> หมวดปลายทาง)
function tidyOps(plan, pick) {
  const to = new Map(plan.merge.filter(x => pick.has(x.k) && pick.get(x.k) !== x.id).map(x => [x.id, pick.get(x.k)])), end = id => { const seen = new Set(); while (to.has(id) && !seen.has(id)) { seen.add(id); id = to.get(id); } return id; };
  const C = new Map(S.cats.map(c => [c.id, { ...c }])), words = s => (s || '').split(/\s+/).filter(Boolean);
  for (const x of plan.place) if (pick.has(x.k) && C.has(pick.get(x.k))) C.get(x.id).parent = pick.get(x.k);
  for (const id of to.keys()) { // ยกคำช่วยเดาไปด้วย และจำชื่อหมวดเดิมเป็นคำช่วยเดา
    const a = C.get(id), b = C.get(end(id)); if (!b || a === b) continue; let kw = words(b.kw); const has = new Set([...kw, b.name].map(w => w.toLowerCase()));
    for (const w of [...words(a.kw), ...(/\s/.test(a.name) ? [] : [a.name])]) if (!has.has(w.toLowerCase()) && [...kw, w].join(' ').length <= 500) { kw.push(w); has.add(w.toLowerCase()); } b.kw = kw.join(' ');
  }
  for (const c of C.values()) if (c.parent) { const p = end(c.parent); c.parent = p === c.id || !C.has(p) ? null : p; }
  for (const id of to.keys()) if (end(id) !== id) C.delete(id);
  for (const c of C.values()) { const p = c.parent && C.get(c.parent); if (p?.parent) c.parent = p.parent === c.id ? null : p.parent; } // มีได้สองชั้น
  const move = new Map(), rec = []; for (const g of plan.fix) if (pick.has(g.k)) { for (const id of g.ids) move.set(id, pick.get(g.k)); rec.push(g); }
  const ops = [];
  for (const c of S.cats) { const v = C.get(c.id); if (v && (v.parent !== c.parent || v.kw !== c.kw)) ops.push(up('cats', v)); }
  let n = 0; for (const t of S.txns) { if (!t.cid && !move.has(t.id)) continue; const cid = end(move.get(t.id) || t.cid); if (cid !== t.cid) { n++; ops.push(up('txns', { ...t, cid })); } }
  for (const r of S.recurs) { const g = rec.find(g => g.type === r.type && g.from === r.cid && g.note.toLowerCase() === (r.note || '').toLowerCase().trim()), cid = r.cid && end(g ? pick.get(g.k) : r.cid); if (cid && cid !== r.cid) ops.push(up('recurs', { ...r, cid })); }
  for (const b of S.budgets) { const cids = [...new Set(b.cids.map(end))]; if (cids.join() !== b.cids.join()) ops.push(up('budgets', { ...b, cids })); }
  for (const id of to.keys()) if (end(id) !== id) ops.push(rm('cats', id));
  return { ops, n, end };
}

const TIDYMAX = 40;
function tidy() {
  const plan = tidyPlan(), all = [...plan.merge, ...plan.place, ...plan.fix], pick = new Map(); let more = false;
  const nm = id => get('cats', id)?.name || NOCAT.name;
  if (!all.length) return sheet({ title: 'ช่วยจัดหมวด', cls: 'small', body: empty('circle-check', 'หมวดเรียบร้อยดี', 'ไม่พบหมวดซ้ำ หมวดผิดกลุ่ม หรือรายการที่น่าจะผิดหมวด ถ้าอยากรวมสองหมวดเอง ให้แตะหมวดที่ไม่ใช้แล้วกดลบ แอพจะถามว่าย้ายรายการไปไหน') });
  const sel = (x, keep, sug, list, label) => { const cur = pick.get(x.k) || '', o = c => `<option value="${esc(c.id)}"${c.id === cur ? ' selected' : ''}>${esc(c.name)}</option>`; return `<select data-td="${all.indexOf(x)}" aria-label="${esc(label)}"><option value="">${esc(keep)}</option><option value="${esc(x.to)}"${cur === x.to ? ' selected' : ''}>${esc(sug)}</option><optgroup label="หมวดอื่น">${list.filter(c => c.id !== x.to && c.id !== x.id && !plan.src.has(c.id)).map(o).join('')}</optgroup></select>`; };
  const li = (x, title, small, hint, s) => `<li class="${pick.has(x.k) ? 'on' : ''}"><span><b>${esc(title)}</b><small>${small}</small><small class="to">${esc(hint)}</small></span>${s}</li>`;
  const sec = (ic, title, hint, rows, x = '') => rows ? `<section class="fixc"><h3>${icon(ic)}${title}</h3><p class="hint">${hint}</p><ul class="mc">${rows}</ul>${x}</section>` : '';
  const cnt = n => `${nf0.format(n)} รายการ`;
  const html = () => `<div class="td"><p>แอพเสนอให้ คุณเป็นคนเลือก ข้อที่ไม่เลือกจะคงเดิม ยอดเงินและจำนวนรายการไม่เปลี่ยน แต่ยอดของแต่ละหมวดในรายงานและงบจะเปลี่ยนตาม</p><div class="btns"><button type="button" class="btn sm pri" data-tda="all">เลือกตามที่เสนอทั้งหมด</button><button type="button" class="btn sm" data-tda="none">คงเดิมทั้งหมด</button><button type="button" class="btn sm" data-act="backup">${icon('download')}สำรองข้อมูลก่อน</button></div>
    ${sec('copy', `หมวดที่ซ้ำกัน ${nf0.format(plan.merge.length)} หมวด`, 'เมื่อรวม รายการ งบ และรายการประจำจะย้ายไปหมวดปลายทาง แล้วหมวดเดิมจะถูกลบ', plan.merge.map(x => li(x, nm(x.id), cnt(x.n), `ซ้ำกับ ${nm(x.to)}`, sel(x, 'คงไว้ทั้งสองหมวด', `รวมเข้า ${nm(x.to)}`, catTree(x.type), `หมวดซ้ำ ${nm(x.id)}`))).join(''))}
    ${sec('folder', `หมวดที่ควรอยู่ใต้กลุ่มอื่น ${nf0.format(plan.place.length)} หมวด`, 'ชื่อหมวดและรายการคงเดิม แค่ย้ายไปอยู่ใต้หมวดหลัก รายงานจะรวมยอดให้', plan.place.map(x => li(x, nm(x.id), cnt(x.n), `น่าจะอยู่ใต้ ${nm(x.to)}`, sel(x, get('cats', x.id).parent ? `คงไว้ใต้ ${nm(get('cats', x.id).parent)}` : 'คงเป็นหมวดหลัก', `ย้ายไปใต้ ${nm(x.to)}`, catsBy(x.type).filter(c => !c.parent && !KEEPCAT.has(c.id)), `กลุ่มของ ${nm(x.id)}`))).join(''))}
    ${sec('sparkles', `รายการที่น่าจะผิดหมวด ${cnt(sum(plan.fix, g => g.n))}`, 'ดูจากบันทึกของรายการ รายการที่บันทึกเหมือนกันรวมเป็นข้อเดียว', plan.fix.slice(0, more ? 1e9 : TIDYMAX).map(g => li(g, g.note.slice(0, 80), `${cnt(g.n)} · ${money(g.sum, { raw: true })} · อยู่ใน ${esc(nm(g.from))}`, `น่าจะเป็น ${nm(g.to)}`, sel(g, `คงเดิม: ${nm(g.from)}`, `เสนอ: ${nm(g.to)}`, catTree(g.type).filter(c => c.id !== g.from), `หมวดของ ${g.note.slice(0, 40)}`))).join(''), !more && plan.fix.length > TIDYMAX ? `<button type="button" class="btn sm" data-tda="more">ดูอีก ${nf0.format(plan.fix.length - TIDYMAX)} ข้อ</button>` : '')}</div>`;
  const d = sheet({ title: 'ช่วยจัดหมวด', cls: 'wide', body: html(), foot: `<button class="btn" data-act="close">ยังไม่เปลี่ยน</button><button class="btn pri" id="td-ok" disabled>เลือกข้อที่จะเปลี่ยนก่อน</button>` });
  const paint = () => { const b = $('#td-ok', d); b.disabled = !pick.size; b.textContent = pick.size ? `เปลี่ยน ${nf0.format(pick.size)} ข้อที่เลือก` : 'เลือกข้อที่จะเปลี่ยนก่อน'; };
  const draw = () => { const s = $('.sb', d), y = s.scrollTop; s.innerHTML = html(); s.scrollTop = y; paint(); };
  d.addEventListener('change', e => { const i = e.target.dataset?.td; if (i == null) return; const x = all[+i]; e.target.value ? pick.set(x.k, e.target.value) : pick.delete(x.k); e.target.closest('li').classList.toggle('on', pick.has(x.k)); paint(); });
  d.addEventListener('click', e => { const a = e.target.closest('[data-tda]')?.dataset.tda; if (!a) return; if (a === 'more') more = true; else { pick.clear(); if (a === 'all') for (const x of all) pick.set(x.k, x.to); } draw(); });
  $('#td-ok', d).onclick = async () => {
    const { ops, n, end } = tidyOps(plan, pick); if (!ops.length) return d.close(); ui.f.cids = [...new Set(ui.f.cids.map(end))]; if (ui.rep.cat) ui.rep.cat = end(ui.rep.cat);
    if (await commit(ops, `จัดหมวดแล้ว${n ? ` ย้าย ${cnt(n)}` : ''}`)) d.close();
  };
  return d;
}
A.tidy = tidy;
