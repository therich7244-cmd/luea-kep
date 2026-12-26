// ตัวจับข้อผิดพลาด: จดไว้ในเครื่อง (ไม่ส่งไปไหน) และบอกผู้ใช้ว่าข้อมูลยังอยู่แทนการปล่อยหน้าว่าง
// ต้องทำงานได้แม้ไฟล์อื่นพัง จึงใช้ DOM ธรรมดา และห้ามอ้างของจากไฟล์อื่นนอก peek()
'use strict';
const Guard = (() => {
  const MAX = 20, SAFE = 'ข้อมูลที่บันทึกไว้ยังอยู่ครบ';
  let mem = [], bar = null, shown = false, count = 0, drawn = '';
  const peek = (f, or) => { try { return f() ?? or; } catch { return or; } }; // อ่านของที่อาจยังไม่มี
  const KEY = peek(() => APP.id, 'luea-kep') + '-errors';
  const ready = () => peek(() => typeof sheet === 'function' && typeof A.backup === 'function', false);
  const canSave = () => ready() && peek(() => S.txns.length > 0 && !DB.bad && !locked, false);
  const page = () => peek(() => ui.route, '') || 'overview';

  // ---------- บันทึก ----------
  // ตัดที่อยู่เว็บและค่าที่ตามหลัง ? ออก
  const strip = s => {
    s = String(s ?? '').replace(/((?:https?|file):\/\/[^\s?#)]*)[?#][^\s:)]*/g, '$1');
    for (const u of [peek(() => new URL('.', location.href).href, ''), peek(() => location.origin, '')]) if (/^(https?|file):\/\/./.test(u)) s = s.split(u).join('');
    return s;
  };
  // ข้อความ error บางแบบยกข้อมูลมาด้วย เช่น JSON ที่อ่านไม่ได้ จึงปิดทุกอย่างในเครื่องหมายคำพูดที่ไม่ใช่ชื่อในโค้ด และปิดอีเมล
  const clean = s => {
    s = strip(s); if (/JSON/.test(s)) s = s.replace(/["'“][\s\S]*["'”]/, '…');
    return s.replace(/(^|[^\w])(["'“‘`])([^"'”’`\n]*)(["'”’`])/g, (all, pre, a, x, b) => /^[A-Za-z_$][\w$.-]{0,40}$/.test(x) ? all : `${pre}${a}…${b}`).replace(/[^\s@"']+@[^\s@"']+\.\w+/g, '…');
  };
  const frames = e => String(peek(() => e.stack, '')).split('\n').map(l => l.trim()).filter(l => /^at\s/.test(l) || /:\d+:\d+\)?$/.test(l));
  const spot = l => l?.match(/((?:[\w-]+:\/\/|\/)[^\s()@]*:\d+:\d+)\)?$/)?.[1] || '';
  const text = e => e && typeof e === 'object' ? [peek(() => e.name, ''), peek(() => e.message, '')].filter(Boolean).join(': ') || 'ไม่ทราบสาเหตุ' : String(e ?? 'ไม่ทราบสาเหตุ');
  // สิ่งที่ไม่ใช่ปัญหาของแอพ
  const EXT = /^(chrome|moz|safari|safari-web)-extension:|^webkit-masked-url:/;
  const ignore = (m, file, e) => (!file && /^(Uncaught\s+)?Script error\.?$/i.test(m)) || EXT.test(file) || /ResizeObserver loop/.test(m) || peek(() => e.name, '') === 'AbortError' || /^(Uncaught\s+)?(\(in promise\)\s*)?AbortError\b/.test(m);
  const list = () => { const a = peek(() => JSON.parse(localStorage.getItem(KEY))); return Array.isArray(a) ? a.filter(x => x && typeof x === 'object') : mem; };
  const clear = () => { mem = []; try { localStorage.removeItem(KEY); } catch { /* ปิดไว้ */ } };
  // จดหนึ่งรายการ คืน false เมื่อข้ามเพราะไม่ใช่ปัญหาของแอพ  ห้ามโยน error ต่อไม่ว่ากรณีใด
  function note(e, { msg = '', file = '' } = {}) {
    try {
      const m = e != null ? text(e) : msg.replace(/^Uncaught\s+/, '') || text(e), fr = frames(e), at = file || spot(fr[0]);
      if (ignore(m, at, e)) return false;
      mem = [...list(), { t: Date.now(), v: peek(() => APP.version, ''), r: page(), m: clean(m).slice(0, 200), f: strip(at).slice(0, 200), s: fr.slice(0, 5).map(l => strip(l).slice(0, 200)) }].slice(-MAX);
      try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* เต็มหรือปิดไว้ */ }
      peek(() => { const box = document.querySelector('#err-row'); if (box) box.innerHTML = errRow(); }); // เปิดหน้าข้อมูลและสำรองค้างไว้ ให้จำนวนตรง
    } catch { /* ตัวจับข้อผิดพลาดต้องไม่ทำให้พังเพิ่ม */ }
    return true;
  }

  // ---------- คัดลอกรายละเอียด ----------
  const when = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  function report() {
    const l = list().reverse(); // รายการที่ 6 เป็นต้นไปเหลือบรรทัดเดียว แต่ต้องมีครบ เพราะต้นเหตุมักเป็นอันแรกสุด
    return strip([
      `รายงานปัญหาแอพ${peek(() => APP.name, '')}`, `รุ่น: ${peek(() => APP.version, 'ไม่ทราบ')}`, `หน้า: ${page()}`, `เบราว์เซอร์: ${peek(() => navigator.userAgent, 'ไม่ทราบ')}`, `เวลา: ${when(Date.now())}`,
      l.length ? `ข้อผิดพลาดที่บันทึกไว้ ${l.length} รายการ เรียงจากล่าสุด` : 'ไม่มีข้อผิดพลาดที่บันทึกไว้',
      ...l.map((x, i) => i > 4 ? `${i === 5 ? '\n' : ''}${i + 1}. ${when(x.t)} · ${x.v} · ${x.r} · ${x.m} · ${x.f}` : [`\n${i + 1}. ${when(x.t)} · รุ่น ${x.v} · หน้า ${x.r}`, x.m, x.f && `ที่ ${x.f}`, ...(Array.isArray(x.s) ? x.s : []).map(s => '  ' + s)].filter(Boolean).join('\n')),
    ].join('\n'));
  }
  async function copy(btn) {
    const s = report();
    try { await navigator.clipboard.writeText(s); } catch { return byHand(s); }
    if (!btn || btn.dataset.was) return; // บอกผลที่ปุ่ม เพราะ toast อาจยังไม่มี
    btn.dataset.was = btn.innerHTML; btn.textContent = 'คัดลอกแล้ว'; setTimeout(() => { btn.innerHTML = btn.dataset.was; delete btn.dataset.was; }, 2000);
  }
  function byHand(s) {
    const d = make('dialog', 'sheet small'), h = make('header'), b = make('div', 'sb'), f = make('footer'), x = make('textarea', 'err-t');
    h.append(make('h2', '', 'คัดลอกรายละเอียด')); x.value = s; x.readOnly = true; x.setAttribute('aria-label', 'รายละเอียดข้อผิดพลาด'); b.append(make('p', '', 'เบราว์เซอร์นี้คัดลอกให้ไม่ได้ ข้อความถูกเลือกไว้แล้ว กดคัดลอกเองได้เลย'), x); f.append(button('ปิด', () => d.close(), 'btn pri'));
    d.append(h, b, f); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); x.focus(); x.select();
  }

  // ---------- หน้าจอ ----------
  const make = (tag, cls = '', txt = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
  const button = (label, fn, cls = 'btn') => { const b = make('button', cls, label); b.type = 'button'; b.addEventListener('click', () => fn(b)); return b; };
  function box(title, sub, btns) {
    const v = document.querySelector('#view'), c = make('section', 'card err-c'), g = make('div', 'btns'); if (!v) return;
    c.setAttribute('role', 'alert'); g.append(...btns); c.append(make('h2', '', title), make('p', 'mut', sub), g); v.className = 'v-error'; v.replaceChildren(c);
  }
  const reload = cls => button('เปิดแอปใหม่', () => location.reload(), cls);
  // ไฟล์ของแอพโหลดไม่ครบ
  const broken = () => box(`แอพเปิดได้ไม่ครบ ${SAFE}`, 'ลองเปิดแอพใหม่ ถ้ายังไม่ได้ ให้ต่ออินเทอร์เน็ตแล้วลองอีกครั้ง', [reload('btn pri'), button('คัดลอกรายละเอียด', copy)]);
  // วาดหน้าไม่ได้ (เรียกจาก render ใน js/app.js)
  function onPage(e) {
    const r = page(), key = r + text(e); if (drawn === key && document.querySelector('#view .err-c')) return; // วาดซ้ำแล้วพังแบบเดิม การ์ดเดิมยังอยู่
    drawn = key; note(e); console.error(e);
    const hero = document.querySelector('#hero'), wal = document.querySelector('#wal-btn'); if (hero) hero.innerHTML = ''; if (wal) wal.hidden = true; document.body.classList.remove('has-hero');
    document.querySelectorAll('[data-r]').forEach(a => a.setAttribute('aria-current', a.dataset.r === r ? 'page' : 'false'));
    if (!ready()) return broken();
    box(`หน้านี้เปิดไม่ได้ ${SAFE}`, 'หน้าอื่นอาจยังใช้ได้ตามปกติ ถ้าเปิดแอพใหม่แล้วยังเป็นอยู่ คัดลอกรายละเอียดส่งให้ผู้ทำแอพได้', [
      ...(canSave() ? [button('สำรองข้อมูลตอนนี้', () => A.backup(), 'btn pri')] : []), button('คัดลอกรายละเอียด', copy), ...(r === 'overview' ? [] : [button('กลับหน้าภาพรวม', () => go('overview'))]), reload('btn')]);
    scrollTo(0, 0);
  }
  // error อื่น: แถบค้างด้านล่าง ขึ้นครั้งเดียวต่อการเปิดแอพ ครั้งต่อไปนับเพิ่มในแถบเดิม
  const home = not => { const l = [...document.querySelectorAll('dialog[open]')].filter(d => d !== not); return l[l.length - 1] || document.body; }; // ของนอกหน้าต่างที่เปิดอยู่กดไม่ได้
  const fit = () => document.documentElement.style.setProperty('--eb', bar ? bar.offsetHeight + 10 + 'px' : '0px');
  function onOther() {
    if (document.readyState === 'loading') { count++; return; } // รอโหลดไฟล์ครบก่อน จึงรู้ว่าแอพใช้ต่อได้ไหม
    if (!ready() || !document.querySelector('#view > *')) return broken(); // หน้ายังว่าง = แอพเริ่มไม่สำเร็จ แถบอย่างเดียวไม่พอ
    count++; if (shown && !bar) return;
    if (!bar) {
      shown = true; bar = make('div'); bar.id = 'err-bar'; bar.setAttribute('role', 'alert');
      bar.append(make('span'), button('คัดลอกรายละเอียด', copy, ''), button('ปิด', () => { bar.remove(); bar = null; fit(); }, '')); home().append(bar);
    }
    bar.firstChild.textContent = `เกิดข้อผิดพลาด ข้อมูลที่บันทึกแล้วยังอยู่${count > 1 ? ` (${count} ครั้ง)` : ''}`; fit();
  }

  addEventListener('error', e => {
    const el = e.target; // ไฟล์สคริปต์ของแอพเองโหลดไม่ได้ (ไม่นับของ Google ซึ่ง js/sync.js จัดการเอง)
    if (el && el.tagName) { if (el.tagName === 'SCRIPT' && peek(() => new URL(el.src).origin === location.origin, false) && note(null, { msg: 'โหลดไฟล์ไม่สำเร็จ', file: el.src })) onOther(); return; }
    if (note(e.error, { msg: String(e.message || ''), file: e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : '' })) onOther();
  }, true);
  addEventListener('unhandledrejection', e => { if (note(e.reason)) onOther(); });
  document.addEventListener('DOMContentLoaded', () => { if (count) { count--; onOther(); } });
  document.addEventListener('close', e => { if (bar && e.target.contains(bar)) home(e.target).append(bar); }, true); // หน้าต่างที่แถบอยู่ถูกปิด ย้ายแถบออกก่อนถูกลบ
  addEventListener('resize', () => { if (bar) fit(); });
  return { note, list, clear, report, copy, page: onPage };
})();
