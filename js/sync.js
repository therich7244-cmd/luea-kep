// ซิงก์หลายเครื่องผ่าน Google Drive ของผู้ใช้เอง เป็นทางเลือก ปิดไว้จนกว่าผู้ใช้จะเปิด
// ถ้าไม่เปิด ไฟล์นี้จะไม่ติดต่ออินเทอร์เน็ตเลย
//
// วิธีทำงาน
// - แต่ละเครื่องมีไฟล์ของตัวเองในพื้นที่ซ่อนของแอพ (appDataFolder) และเขียนเฉพาะไฟล์ตัวเอง สองเครื่องจึงเขียนทับกันไม่ได้
// - ซิงก์ = อ่านไฟล์ของเครื่องอื่น รวมเข้าเครื่องนี้ แล้วเขียนไฟล์ของเครื่องนี้ขึ้นไป
// - ทุกระเบียนมีเวลาแก้ (mt) รายการเดียวกันที่แก้สองเครื่อง ใช้อันที่แก้ทีหลัง การลบมีป้ายบอกเวลาลบ (DEL) จึงไม่กลับมาเอง
// - รูปใบเสร็จแยกเป็นไฟล์ละรูป ส่งครั้งเดียว
'use strict';
const SHARED = ['currency', 'year', 'monthStart', 'weekStart', 'avgN', 'keep'];
const SY_STORES = STORES.filter(s => s !== 'meta' && s !== 'files');
const mtOf = v => v.mt || v.updated || 0;
// เขียนค่าแบบเรียงชื่อช่องและตัดช่องว่าง ใช้ตัดสินให้ทุกเครื่องได้ผลเดียวกันเมื่อเวลาแก้เท่ากันพอดี
const canon = v => Array.isArray(v) ? `[${v.map(canon)}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter(k => v[k] && k !== 'mt').map(k => k + ':' + canon(v[k]))}}` : JSON.stringify(v);
// กระเป๋าที่ใช้จดอยู่แล้วแต่ไม่เคยแก้ (ไม่มีเวลาแก้) ชนะกระเป๋าที่เพิ่งตั้งจากหน้าเริ่มต้นของเครื่องใหม่ (ดู setupWallets) ยอดเดิมจึงไม่เปลี่ยน
const USED = 5e9, usedBy = l => new Set(l.flatMap(t => [t.wid, t.wid2]));
const newer = (a, b, s, ua, ub) => {
  const d = (mtOf(a) || (ua ? USED : 0)) - (mtOf(b) || (ub ? USED : 0)); if (d) return d > 0;
  if (s === 'wallets' && !a.init !== !b.init) return !!a.init;
  // แก้ครั้งเดียวกันแต่ฝั่งหนึ่งไม่มีคำอธิบายหมวด = ผ่านเครื่องรุ่นก่อน 2.14.0 ซึ่งไม่รู้จักช่องนี้ ให้ฝั่งที่มีคำอธิบายชนะ (หมวดตั้งต้นที่ไม่เคยแก้ไม่เข้าข้อนี้ ฝั่งเดิมที่ไม่มีคำอธิบายจึงชนะ)
  if (s === 'cats' && mtOf(a) && !a.desc !== !b.desc) return !!a.desc;
  if (s === 'wallets' && mtOf(a) && (a.cut === undefined) !== (b.cut === undefined)) return b.cut === undefined; // เช่นเดียวกัน กับวันตัดรอบของบัตร (รุ่น 2.18.0)
  const x = canon(a), y = canon(b); return x > y;
};
// ช่องที่เพิ่มในรุ่นหลัง เครื่องรุ่นเก่าไม่รู้จักและตัดทิ้ง ช่องไหนที่เพิ่มในรุ่นต่อไปให้ใส่ไว้ที่นี่ { store: [ช่อง] }
// ไม่มีคีย์ = เครื่องนั้นไม่รู้ข้อมูลนี้ จึงเติมจากอีกฝั่ง  ค่า '' = ผู้ใช้ลบเอง ให้ใช้ตามนั้น
const LATE_FIELDS = { cats: ['desc'], wallets: ['cut', 'due'] }; // desc: รุ่น 2.14.0  cut, due: รุ่น 2.18.0 (เลข 0 = ผู้ใช้เลือก “ไม่ระบุ” ต้องส่งต่อด้วย ค่าเก่าจากเครื่องที่สามจะได้ไม่กลับมา)
// คืนระเบียนที่ชนะ เติมช่องที่มันไม่รู้จัก เวลาแก้คงเดิม  ถ้าไม่มีอะไรต้องเติมคืนตัวเดิม (หมวดตั้งต้นที่ไม่เคยแก้ทั้งสองฝั่งไม่เติม ดู newer)
const fillLate = (win, lose, s) => { const l = (LATE_FIELDS[s] || []).filter(k => mtOf(win) && win[k] === undefined && (lose[k] || lose[k] === 0)); return l.length ? { ...win, ...Object.fromEntries(l.map(k => [k, lose[k]])) } : win; };
// เงินที่กันไว้ในเป้าหมาย: รวมทุกครั้งที่กันจากทุกเครื่อง
const logKeys = log => { const n = {}; return log.map(l => { if (l.id) return l; const k = `${l.date}_${l.amt}`; n[k] = (n[k] || 0) + 1; return { ...l, id: `${k}_${n[k]}`.replace('-', 'm') }; }); };
const mergeLog = (a, b) => { const m = new Map(); for (const l of [...logKeys(a), ...logKeys(b)]) if (!m.has(l.id)) m.set(l.id, l); return [...m.values()].sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : x.id < y.id ? -1 : 1); };

// หมวดชุดใหม่ (NEWCATS) ที่ติดมากับเครื่องใหม่ ยังไม่เคยแก้และไม่มีอะไรใช้ ไม่ส่งต่อให้เครื่องที่ใช้ชุดเดิมอยู่ ผู้ใช้เดิมเพิ่มเองได้จากหมวดแนะนำ
const idleCats = d => { const used = new Set([...(d.txns || []), ...(d.recurs || [])].map(x => x.cid).concat((d.budgets || []).flatMap(b => b.cids || []), (d.cats || []).map(c => c.parent))); return new Set((d.cats || []).filter(c => NEWCATS.has(c.id) && !mtOf(c) && !used.has(c.id)).map(c => c.id)); };

// รวมข้อมูลชุด R ({ data, dels, meta }) เข้ากับในเครื่อง คืนรายการที่ต้องเปลี่ยน (ยังไม่เขียน)
function mergeOps(R) {
  const ops = new Map(), key = (s, id) => s + '|' + id, uR = usedBy(R.data.txns || []), uS = usedBy(S.txns), idle = idleCats(R.data);
  for (const s of SY_STORES) for (const v of R.data[s] || []) {
    const k = key(s, v.id), o = get(s, v.id), dl = DEL.get(k) || 0;
    if (!o && s === 'cats' && idle.has(v.id)) continue;
    if (!o) { if (mtOf(v) > dl || !dl) ops.set(k, { s, id: v.id, v }); continue; }
    const win = newer(v, o, s, s === 'wallets' && uR.has(v.id), s === 'wallets' && uS.has(o.id)) ? v : o, out = fillLate(win, win === v ? o : v, s);
    if (s === 'goals') { const log = mergeLog(o.log || [], v.log || []); if (out !== o || log.length !== (o.log || []).length) ops.set(k, { s, id: v.id, v: { ...out, log } }); } else if (out !== o) ops.set(k, { s, id: v.id, v: out });
  }
  for (const [k, t] of Object.entries(R.dels || {})) {
    const i = k.indexOf('|'), s = k.slice(0, i), id = k.slice(i + 1); if (!STORES.includes(s) || s === 'meta' || t <= (DEL.get(k) || 0)) continue;
    const cur = ops.get(k)?.v || get(s, id); if (cur && s !== 'files' && mtOf(cur) > t) continue;
    ops.set(k, { s, id, v: null, t });
  }
  // กระเป๋าที่ถูกลบจากเครื่องหนึ่ง แต่อีกเครื่องยังมีรายการอยู่ ให้เก็บกระเป๋าไว้ เงินจะได้ไม่หายจากยอดรวม
  const lost = new Map();
  for (const [k, o] of ops) if (o.s === 'wallets' && !o.v && get('wallets', o.id)) lost.set(o.id, [get('wallets', o.id), o.t]);
  for (const v of R.data.wallets || []) { const t = DEL.get(key('wallets', v.id)); if (t && !get('wallets', v.id) && !ops.get(key('wallets', v.id))?.v) lost.set(v.id, [v, t]); }
  if (lost.size) {
    const used = new Set(), see = t => { used.add(t.wid); if (t.wid2) used.add(t.wid2); };
    for (const t of S.txns) { const o = ops.get(key('txns', t.id)); if (!o) see(t); } for (const o of ops.values()) if (o.s === 'txns' && o.v) see(o.v);
    for (const [id, [v, t]] of lost) if (used.has(id)) ops.set(key('wallets', id), { s: 'wallets', id, v: { ...v, mt: Math.max(mtOf(v), t) + 1 } });
  }
  const out = [...ops.values()];
  if (R.meta && (R.meta.mt || 0) > (S.meta.mt || 0)) { const m = { ...S.meta, mt: R.meta.mt }; for (const k of SHARED) if (R.meta[k] !== undefined) m[k] = R.meta[k]; out.push({ s: 'meta', id: 'app', v: m }); }
  return out;
}
const snapshot = () => {
  const data = {}; for (const s of SY_STORES) data[s] = [...S[s]].sort((a, b) => a.id < b.id ? -1 : 1);
  const meta = { mt: S.meta.mt || 0 }; for (const k of SHARED) meta[k] = S.meta[k];
  return { app: APP.id, schema: APP.schema, ver: APP.version, data, dels: Object.fromEntries([...DEL].sort((a, b) => a[0] < b[0] ? -1 : 1)), meta };
};
// อีกเครื่องใช้รุ่นใหม่กว่า: บอกครั้งเดียวต่อการเปิดแอพ และให้เบราว์เซอร์เริ่มโหลดรุ่นใหม่ไว้  ไฟล์จากรุ่นก่อน 2.20.0 ไม่มี ver
let peerTold = false;
const peerVer = v => {
  if (peerTold || typeof v !== 'string' || cmpVer(v, APP.version) <= 0) return; peerTold = true;
  if (!toast.kept) toast('อีกเครื่องใช้รุ่นใหม่กว่า เปิดแอปใหม่เพื่ออัปเดต', { act: 'reload', label: 'เปิดใหม่', keep: true });
  navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => { /* ออฟไลน์ */ });
};
const cleanDels = d => { const o = {}; if (d && typeof d === 'object') for (const [k, t] of Object.entries(d)) if (/^[a-z]+\|[\w-]{1,80}$/.test(k) && Number.isSafeInteger(t) && t > 0) o[k] = t; return o; };
const hashOf = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

// ---------- ติดต่อ Google Drive ----------
const GD = {
  scope: 'https://www.googleapis.com/auth/drive.appdata', tok: null, exp: 0, lib: null,
  can: () => !!GOOGLE_CLIENT_ID && !inClaude() && /^https?:$/.test(location.protocol),
  live: () => !!GD.tok && Date.now() < GD.exp,
  load: () => GD.lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => { GD.lib = null; s.remove(); no(Error('net')); }; document.head.append(s); }),
  // ต้องเรียกจากการแตะของผู้ใช้ เพราะ Google เปิดหน้าต่างให้เลือกบัญชี
  // check = แค่พิสูจน์ว่าเป็นเจ้าของบัญชี (js/unlock.js): เลือกบัญชีใหม่เสมอ และคืน { tok, exp } โดยไม่เก็บไว้ใช้ซิงก์
  login: (email, check = false) => new Promise((ok, no) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: GD.scope, prompt: email && !check ? '' : 'select_account', ...(email && !check ? { login_hint: email } : {}),
      callback: r => { if (r.error || !r.access_token) return no(Error('denied')); if (!google.accounts.oauth2.hasGrantedAllScopes(r, GD.scope)) return no(Error('scope')); const exp = Date.now() + (r.expires_in - 60) * 1000; if (check) return ok({ tok: r.access_token, exp }); GD.tok = r.access_token; GD.exp = exp; ok(); },
      error_callback: e => no(Error(e.type === 'popup_failed_to_open' ? 'popup' : 'closed')),
    });
    c.requestAccessToken();
  }),
  async req(path, o = {}) {
    let r; try { r = await fetch('https://www.googleapis.com/' + path, { cache: 'no-store', ...o, headers: { Authorization: 'Bearer ' + GD.tok, ...o.headers } }); } catch { throw Error('net'); }
    if (r.status === 401) { GD.tok = null; throw Error('login'); }
    if (!r.ok) { const t = await r.text(); throw Error(r.status === 404 ? 'gone' : /storageQuota/.test(t) ? 'full' : r.status === 403 && /insufficient|PERMISSION|notConfigured|disabled/i.test(t) ? 'setup' : 'busy'); }
    return r;
  },
  // tok = ถามด้วย token นี้แทนของที่ใช้ซิงก์อยู่
  email: async tok => (await (await GD.req('drive/v3/about?fields=user(emailAddress)', tok ? { headers: { Authorization: 'Bearer ' + tok } } : {})).json()).user?.emailAddress || '',
  async list() {
    const a = []; let t = '';
    do { const j = await (await GD.req(`drive/v3/files?spaces=appDataFolder&pageSize=1000&orderBy=createdTime&fields=nextPageToken,files(id,name,md5Checksum,modifiedTime)${t && '&pageToken=' + encodeURIComponent(t)}`)).json(); a.push(...j.files); t = j.nextPageToken || ''; } while (t);
    return a;
  },
  meta: async id => (await GD.req(`drive/v3/files/${id}?fields=id,md5Checksum,modifiedTime`)).json(),
  get: async id => new Uint8Array(await (await GD.req(`drive/v3/files/${id}?alt=media`)).arrayBuffer()),
  async put(id, name, bytes) {
    if (id) return (await GD.req(`upload/drive/v3/files/${id}?uploadType=media&fields=id,md5Checksum`, { method: 'PATCH', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes })).json();
    const b = 'lk' + uid(), body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/octet-stream\r\n\r\n`, bytes, `\r\n--${b}--`]);
    return (await GD.req('upload/drive/v3/files?uploadType=multipart&fields=id,md5Checksum', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json();
  },
  del: async id => { try { await GD.req('drive/v3/files/' + id, { method: 'DELETE' }); } catch (e) { if (e.message !== 'gone') throw e; } },
};

// ---------- สถานะ ----------
// SY.rec เก็บใน store meta: { id: 'sync', on, dev, email, seen: { ไฟล์: md5 ที่รวมแล้ว }, hash, last, fid: ไฟล์ของเครื่องนี้, md5: ของไฟล์นั้นหลังส่งล่าสุด, peers: { ไฟล์: เครื่องอื่นที่พบ } }
// หน้าล็อกเปิดอยู่ (locked ใน js/app.js) ห้ามซิงก์อัตโนมัติ
const atLock = () => typeof locked !== 'undefined' && locked;
const SY = {
  rec: null, busy: false, err: '', again: false, t: 0, pending: false, hint: new Map(),
  on: () => !!SY.rec?.on,
  state: () => !SY.on() ? 'off' : SY.busy ? 'busy' : !navigator.onLine || SY.err === 'net' ? 'net' : !GD.live() ? 'tap' : SY.err ? 'err' : SY.pending ? 'wait' : 'ok',
  // จำนวนวันตั้งแต่ซิงก์สำเร็จครั้งล่าสุด เมื่อเกิน 14 วัน (ไม่เกิน = 0)
  old: () => { const n = SY.on() && SY.rec.last ? diffDays(iso(new Date(SY.rec.last)), today()) : 0; return n > 14 ? n : 0; },
  save: o => { SY.rec = { ...SY.rec, ...o, id: 'sync' }; return DB.write([{ s: 'meta', id: 'sync', v: SY.rec }]); },
  // เรียกหลังบันทึกทุกครั้ง รอสักครู่เผื่อจดหลายรายการติดกัน
  touch() { if (!SY.on()) return; SY.pending = true; SY.paint(); clearTimeout(SY.t); if (GD.live()) SY.t = setTimeout(() => SY.run(), 1000); },
  // full = อ่านไฟล์ของทุกเครื่องใหม่หมด ใช้ตอนผู้ใช้กดเอง
  async run(full = false) {
    if (!SY.on() || !GD.live() || atLock()) return false;
    if (SY.busy) { SY.again = true; return false; }
    SY.busy = true; SY.err = ''; SY.paint(); let got = 0, good = false;
    const job = async () => { got = await SY.once(full); good = true; };
    try { await (navigator.locks ? navigator.locks.request(APP.id + '-sync', job) : job()); } catch (e) { SY.err = e.message || 'busy'; }
    SY.busy = false; SY.paint(); if (ui.route === 'data' && !document.querySelector('dialog[open]')) render();
    if (SY.again) { SY.again = false; SY.touch(); }
    return good ? { got } : false;
  },
  async once(full) {
    await loadIcons(); // ก่อน cleanData ทุกจุดด้านล่าง ถ้าโหลดไม่ได้ให้หยุดซิงก์รอบนี้ ไอคอนของผู้ใช้จะได้ไม่กลายเป็น tag
    let got = 0; const old = SY.rec.peers || {}, peers = {}, hint = SY.hint, files = (SY.hint = new Map(), await GD.list()).map(f => ({ ...f, ...hint.get(f.id) })), mine = `d-${SY.rec.dev}.gz`, seen = {};
    const own = files.filter(f => f.name === mine), pics = new Map(files.filter(f => f.name.startsWith('i-')).map(f => [f.name.slice(2), f.id]));
    for (const f of files) if (/^d-[\w-]+\.gz$/.test(f.name) && f.name !== mine) {
      const at = Date.parse(f.modifiedTime) || 0;
      if (!full && SY.rec.seen?.[f.id] === f.md5Checksum) { peers[f.id] = { ...old[f.id], at }; seen[f.id] = f.md5Checksum; continue; }
      let R, who, n; try { const u = await GD.get(f.id), j = JSON.parse(new TextDecoder().decode(u[0] === 31 && u[1] === 139 ? fflate.gunzipSync(u) : u)); who = PEER[j.who] ? j.who : ''; n = j.data?.txns?.length || 0; if (j.app !== APP.id) throw 0; peerVer(j.ver); if (j.schema > APP.schema) throw Error('newer'); R = { data: cleanData(j.data), dels: cleanDels(j.dels), meta: { ...cleanMeta(j.meta), mt: Number.isSafeInteger(j.meta?.mt) ? j.meta.mt : 0 } }; } catch (e) { if (e instanceof Error && ['net', 'login', 'busy', 'newer'].includes(e.message)) throw e; peers[f.id] = { ...old[f.id], at, bad: true }; continue; } // ไฟล์เสียของเครื่องอื่นไม่ทำให้เครื่องนี้หยุด
      const ops = mergeOps(R); got += ops.filter(o => o.s === 'txns').length;
      if (ops.length && !await commit(ops, '', { undo: false, merge: true })) throw Error('local');
      seen[f.id] = f.md5Checksum; peers[f.id] = { at, who, n };
    }
    // รูปใบเสร็จ
    for (const x of S.files) if (!pics.has(x.id)) await GD.put(null, 'i-' + x.id, new TextEncoder().encode(x.data));
    for (const t of S.txns) if (t.fileId && !get('files', t.fileId) && pics.has(t.fileId)) { const v = cleanData({ files: [{ id: t.fileId, data: new TextDecoder().decode(await GD.get(pics.get(t.fileId))) }] }).files[0]; if (v) await commit([up('files', v)], '', { undo: false, merge: true }); }
    for (const [id, f] of pics) if (DEL.has('files|' + id) && !get('files', id)) await GD.del(f);
    // ไฟล์ของเครื่องนี้ ส่งเฉพาะเมื่อมีอะไรเปลี่ยน
    SY.pending = false; const s = JSON.stringify({ ...snapshot(), who: thisPeer() }), hash = hashOf(s);
    // รายชื่อไฟล์จาก Drive อาจมาช้ากว่าของจริง จึงจำไฟล์ของตัวเองไว้ใน rec.fid และเทียบ md5 กับที่ส่งไป ถ้าไม่ตรงให้ส่งซ้ำ
    let { fid, md5 } = SY.rec; if (!fid) fid = own[0]?.id; const now = own.find(f => f.id === fid);
    if (!now || now.md5Checksum !== md5 || hash !== SY.rec.hash) {
      try {
        const gz = fflate.gzipSync(new TextEncoder().encode(s), { mtime: 0 }); let r;
        try { r = await GD.put(fid, mine, gz); } catch (e) { if (e.message !== 'gone') throw e; r = await GD.put(null, mine, gz); }
        fid = r.id; md5 = r.md5Checksum;
      } catch (e) { SY.pending = true; throw e; }
    }
    await SY.save({ seen, hash, fid, md5, peers, last: Date.now() });
    for (const f of own) if (f.id !== fid) await GD.del(f.id); // ไฟล์ซ้ำของเครื่องนี้ ลบหลังไฟล์หลักมีข้อมูลล่าสุดแล้วเท่านั้น
    return got;
  },
  // ดูว่าไฟล์ของเครื่องที่รู้จักเปลี่ยนหรือยัง โดยไม่โหลดเนื้อไฟล์ (โควตา 5 หน่วยต่อไฟล์ ส่วนการขอรายชื่อใช้ 100) คืน true เมื่อมีของใหม่
  async peek() {
    const ids = Object.entries(SY.rec.peers || {}).sort((a, b) => b[1].at - a[1].at).slice(0, 5).map(x => x[0]); let hit = false;
    for (const id of ids) try { const f = await GD.meta(id); if (SY.rec?.seen?.[id] !== f.md5Checksum) { SY.hint.set(id, f); hit = true; } } catch (e) { if (e.message !== 'gone') throw e; hit = true; }
    return hit;
  },
  // แตะปุ่มซิงก์: ขอสิทธิ์จาก Google ก่อนถ้าหมดเวลา
  async tap() {
    if (SY.busy) return toast('กำลังซิงก์อยู่ รอสักครู่');
    try { if (!GD.live()) { if (!self.google?.accounts) { await GD.load(); } await GD.login(SY.rec?.email); if (!await SY.sameUser()) return; } } catch (e) { return SY.fail(e.message); }
    const r = await SY.run(true); if (r) SY.told(r.got, 'ซิงก์แล้ว'); else SY.fail(SY.err);
  },
  // บอกเฉพาะสิ่งที่รู้จริง: ได้กี่รายการ พบเครื่องอื่นหรือไม่ และมีไฟล์ที่อ่านไม่ได้หรือไม่
  told(got, head) {
    const p = Object.values(SY.rec?.peers || {});
    if (p.some(x => x.bad)) return toast(`${head} แต่อ่านข้อมูลจากอีกเครื่องไม่ได้ เปิดแอพที่เครื่องนั้นแล้วกดซิงก์อีกครั้ง`, { bad: true });
    toast(got ? `${head} รับ ${nf0.format(got)} รายการจากเครื่องอื่น` : p.length ? `${head} ไม่มีรายการใหม่จากเครื่องอื่น` : `${head} ยังไม่พบเครื่องอื่นในบัญชีนี้`);
  },
  async sameUser() {
    const email = await GD.email(); if (!SY.rec?.email || SY.rec.email === email) { if (SY.on() && SY.rec.email !== email) await SY.save({ email }); return email || true; }
    if (await ask('คนละบัญชี Google', `เครื่องนี้ซิงก์กับ ${esc(SY.rec.email)} อยู่ แต่คุณเลือก ${esc(email)} ถ้าไปต่อ ข้อมูลในเครื่องนี้จะไปรวมกับบัญชีใหม่`, [{ label: 'เลือกบัญชีใหม่อีกครั้ง', v: 0, cls: ' ' }, { label: 'ใช้บัญชีนี้', v: 1 }])) { await SY.save({ email, seen: {}, hash: '', fid: null, md5: null, peers: {} }); return true; }
    GD.tok = null; SY.paint(); return false;
  },
  fail(m) { const t = SY_ERR[m]; if (t) toast(t, { bad: true }); },
  paint() {
    const b = $('#sync-b'); if (!b) return; const s = SY.state(); b.hidden = s === 'off' && (!GD.can() || DB.bad || DB.memory); const [i, l] = SY_UI[s] || SY_UI.ok;
    b.innerHTML = icon(i); b.className = 'ib sy-' + s; b.setAttribute('aria-label', l); b.title = l;
    const bar = $('#sync-bar'); if (bar) bar.hidden = s !== 'tap' || SY.old() > 0; if (SY.rec?.last && !SY.old()) $('#sync-old')?.remove();
    const p = $('.priv span'); if (p) p.textContent = SY.on() ? 'ข้อมูลอยู่ในเครื่องนี้และ Google Drive ของคุณ' : 'ข้อมูลอยู่ในเครื่องนี้เท่านั้น';
  },
};
const SY_UI = { off: ['cloud-off', 'เครื่องนี้ยังไม่ได้เปิดซิงก์ แตะเพื่อเปิด'], ok: ['cloud-check', 'ซิงก์แล้ว แตะเพื่อซิงก์อีกครั้ง'], busy: ['refresh-cw', 'กำลังซิงก์'], wait: ['cloud-upload', 'มีรายการรอซิงก์'], tap: ['cloud-upload', 'แตะเพื่อซิงก์กับ Google Drive'], net: ['wifi-off', 'ไม่มีอินเทอร์เน็ต จะซิงก์เมื่อกลับมาออนไลน์'], err: ['cloud-alert', 'ซิงก์ไม่สำเร็จ แตะเพื่อลองใหม่'] };
const SY_ERR = {
  net: 'ติดต่อ Google ไม่ได้ รายการที่จดยังอยู่ในเครื่องครบ ลองใหม่เมื่อมีอินเทอร์เน็ต', login: 'Google ให้ยืนยันอีกครั้ง แตะปุ่มซิงก์เพื่อทำต่อ', busy: 'Google Drive ไม่ตอบรับตอนนี้ รายการที่จดยังอยู่ในเครื่องครบ ลองใหม่อีกครั้ง',
  full: 'พื้นที่ Google Drive เต็ม จึงยังส่งขึ้นไม่ได้ ข้อมูลในเครื่องยังอยู่ครบ', setup: 'เจ้าของเว็บยังไม่ได้เปิด Google Drive API ให้แอพนี้', newer: 'อีกเครื่องใช้แอพรุ่นใหม่กว่า อัปเดตแอพเครื่องนี้ก่อนแล้วซิงก์อีกครั้ง',
  popup: 'เบราว์เซอร์ปิดกั้นหน้าต่างของ Google อนุญาตป๊อปอัปแล้วลองอีกครั้ง', scope: 'ยังไม่ได้อนุญาตให้เก็บข้อมูลใน Google Drive ติ๊กช่องอนุญาตแล้วลองอีกครั้ง', denied: 'Google ไม่อนุญาตการเชื่อมต่อ', local: 'บันทึกข้อมูลที่ได้จากเครื่องอื่นไม่สำเร็จ ข้อมูลเดิมยังอยู่ครบ', icons: NO_ICONS,
};
// แถบเตือนหลังเปิดแอพใหม่: ยังไม่เห็นของเครื่องอื่นจนกว่าจะแตะซิงก์ เพราะ Google ให้สิทธิ์เป็นครั้งๆ
const syncBar = () => `<div class="note-bar" id="sync-bar"${SY.state() === 'tap' && !SY.old() ? '' : ' hidden'}>${icon('cloud-upload')}<span>ยังไม่ได้ซิงก์ตั้งแต่เปิดแอพ รายการจากเครื่องอื่นอาจยังไม่ขึ้น</span><button data-act="syncNow">ซิงก์ตอนนี้</button></div>`;
const PEER = { android: 'มือถือ Android', iphone: 'iPhone', ipad: 'iPad', windows: 'คอม Windows', mac: 'Mac', linux: 'คอม Linux' };
const thisPeer = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iphone' : /iPad/.test(u) || (/Mac/.test(u) && navigator.maxTouchPoints > 1) ? 'ipad' : /Android/.test(u) ? 'android' : /Windows/.test(u) ? 'windows' : /Mac/.test(u) ? 'mac' : /Linux|CrOS/.test(u) ? 'linux' : ''; };
const clock = ms => { const d = new Date(ms); return `${fDate(iso(d))} ${p2(d.getHours())}:${p2(d.getMinutes())} น.`; };
const peerList = () => {
  const p = Object.values(SY.rec?.peers || {}).sort((a, b) => b.at - a.at), row = (l, s, c = '') => `<li><b>${l}</b><span class="${c}">${s}</span></li>`; if (!SY.rec?.last) return '';
  return `<ul class="peers">${row(`เครื่องนี้${PEER[thisPeer()] ? ` (${PEER[thisPeer()]})` : ''}`, `${nf0.format(S.txns.length)} รายการ`)}${p.map(x => row(PEER[x.who] || 'อีกเครื่อง', x.bad ? 'อ่านข้อมูลไม่ได้' : `${x.at ? `ส่งล่าสุด ${clock(x.at)} · ` : ''}${nf0.format(x.n || 0)} รายการ`, x.bad ? 'late' : '')).join('')}</ul>${p.length ? '<p class="mut">จดที่เครื่องไหน ให้เครื่องนั้นซิงก์ก่อน แล้วค่อยซิงก์อีกเครื่อง ถ้าเปิดแอพค้างไว้ทั้งสองเครื่อง รายการจะขึ้นเองภายในราว 10 ถึง 15 วินาที</p>' : '<p class="mut">ยังไม่พบเครื่องอื่นในบัญชีนี้ ตรวจว่าอีกเครื่องเปิดซิงก์ด้วยอีเมลเดียวกัน แล้วกดซิงก์ที่เครื่องนั้นก่อน</p>'}`;
};
const syncCard = () => {
  const on = SY.on(), can = GD.can(), s = SY.state(), last = SY.rec?.last;
  const when = last ? `${fDate(iso(new Date(last)), { year: true })} ${p2(new Date(last).getHours())}:${p2(new Date(last).getMinutes())} น.` : 'ยังไม่เคยซิงก์';
  return card('ซิงก์หลายเครื่อง', on
    ? `<p>เปิดอยู่ <b class="brk">${esc(SY.rec.email)}</b></p><p class="mut">ซิงก์ล่าสุด ${when}${s === 'tap' ? '<br>Google ให้สิทธิ์ครั้งละประมาณ 1 ชั่วโมง แตะซิงก์เพื่อทำต่อ' : SY.err && SY_ERR[SY.err] ? '<br>' + SY_ERR[SY.err] : ''}</p>${peerList()}<div class="btns"><button class="btn pri" data-act="syncNow"${SY.busy ? ' disabled' : ''}>${icon('refresh-cw')}${SY.busy ? 'กำลังซิงก์' : 'ซิงก์ตอนนี้'}</button><button class="btn" data-act="syncOff">เลิกซิงก์</button></div>`
    : `<p>จดสลับกันบนมือถือและคอมได้ โดยเก็บข้อมูลไว้ใน Google Drive ของคุณเอง ไม่เปิดก็ใช้แอพได้ครบเหมือนเดิม</p>${can ? '' : `<p class="shr-n">${inClaude() ? 'นี่คือหน้าตัวอย่าง การซิงก์จะเปิดใช้ได้เมื่อนำแอพขึ้นเว็บและใส่รหัสจาก Google แล้ว' : 'เว็บนี้ยังไม่ได้ตั้งค่าการซิงก์ ใช้ไฟล์สำรองย้ายข้อมูลระหว่างเครื่องได้'}</p>`}<div class="btns"><button class="btn" data-act="syncOn"${can || inClaude() ? '' : ' disabled'}>${icon('cloud')}${can ? 'เปิดซิงก์' : 'ดูวิธีทำงาน'}</button></div>`, { sub: 'ทางเลือก ไม่บังคับ' });
};
Object.assign(A, {
  syncNow: () => SY.on() ? SY.tap() : A.syncOn(),
  syncOn: () => {
    const can = GD.can();
    if (can && S.meta.sample) return toast('ตอนนี้เป็นข้อมูลตัวอย่าง กด “เริ่มใช้งานจริง” ก่อนเปิดซิงก์', { bad: true });
    const d = sheet({ title: 'ซิงก์ผ่าน Google Drive', body: `<ul class="how"><li><b>เก็บที่ไหน</b> พื้นที่ซ่อนของแอพใน Google Drive ของคุณ แอพเปิดดูไฟล์อื่นใน Drive ไม่ได้</li><li><b>ใครเห็น</b> คุณคนเดียว ผู้ทำแอพไม่มีเซิร์ฟเวอร์และมองไม่เห็นข้อมูล</li><li><b>จดพร้อมกันสองเครื่อง</b> รายการของทั้งสองเครื่องอยู่ครบ ถ้าแก้รายการเดียวกัน จะใช้อันที่แก้ทีหลัง</li><li><b>ไม่มีเน็ต</b> จดได้ตามปกติ แล้วค่อยซิงก์ทีหลัง</li><li><b>เครื่องที่สอง</b> เปิดซิงก์ด้วยบัญชี Google เดียวกัน แล้วตรวจยอดตั้งต้นของกระเป๋าอีกครั้ง</li></ul><p class="mut">รหัสล็อก ธีม และการซ่อนยอดเงิน ตั้งแยกกันแต่ละเครื่อง · <a href="privacy.html" target="_blank" rel="noopener">นโยบายความเป็นส่วนตัว</a></p>`, foot: `<button class="btn pri" id="sy-go" disabled>${icon('cloud')}เลือกบัญชี Google</button>` });
    const b = $('#sy-go', d); if (!can) { b.innerHTML = 'เข้าใจแล้ว'; b.disabled = false; b.onclick = () => d.close(); return; }
    GD.load().then(() => { b.disabled = false; }, () => SY.fail('net'));
    b.onclick = async () => {
      b.disabled = true;
      try { await GD.login(); const email = await GD.email(); await SY.save({ on: true, dev: uid(), email, seen: {}, hash: '', last: null }); d.close(); render(); navigator.storage?.persist?.(); const r = await SY.run(); if (r) SY.told(r.got, 'เปิดซิงก์แล้ว'); else SY.fail(SY.err); } catch (e) { b.disabled = false; SY.fail(e.message); }
    };
  },
  syncOff: async () => {
    const c = await ask('เลิกซิงก์', 'ข้อมูลในเครื่องนี้ยังอยู่ครบ เลือกว่าจะทำอย่างไรกับสำเนาใน Google Drive', [{ label: 'เก็บไว้ใน Drive', v: 'keep', cls: ' ' }, { label: 'ลบออกจาก Drive', v: 'del', cls: 'dan' }]); if (!c) return;
    if (c === 'del') { try { if (!GD.live()) { await GD.load(); await GD.login(SY.rec.email); if (!await SY.sameUser()) return; } for (const f of await GD.list()) await GD.del(f.id); } catch (e) { return SY.fail(e.message); } }
    clearTimeout(SY.t); await DB.write([{ s: 'meta', id: 'sync', v: null }]); SY.rec = null; SY.err = ''; GD.tok = null; SY.paint(); render();
    toast(c === 'del' ? 'ลบสำเนาใน Drive แล้ว ถ้าเครื่องอื่นยังเปิดซิงก์ ให้เลิกที่เครื่องนั้นด้วย' : 'เลิกซิงก์แล้ว');
  },
});
addEventListener('online', () => { SY.err = ''; SY.paint(); SY.touch(); }); addEventListener('offline', () => SY.paint());
// กลับมาที่แอพ (สลับแท็บ สลับหน้าต่าง หรือเปิดจอ) ดึงของเครื่องอื่นทันที  ออกจากแอพทั้งที่ยังมีรายการรอส่ง ให้ส่งเลย
let looked = 0;
const look = () => { if (document.hidden || !SY.on() || atLock()) return; SY.paint(); if (GD.live() && Date.now() - looked > 5000) { looked = Date.now(); SY.run(); } };
const lookSoon = () => setTimeout(look); // ให้หน้าล็อกขึ้นก่อน ถ้าต้องล็อก
addEventListener('focus', lookSoon);
document.addEventListener('visibilitychange', () => { if (!document.hidden) lookSoon(); else if (SY.pending && GD.live()) { clearTimeout(SY.t); SY.run(); } });
// เปิดหน้าค้างไว้: ดูเครื่องอื่นทุก 10 วินาที ถ้าไม่มีอะไรเกิดขึ้นนาน 10 นาทีให้ห่างเป็น 30 วินาที เพื่อประหยัดแบตและเน็ต
// ซิงก์เต็มทุก 1 นาทีเพื่อหาเครื่องใหม่  ถ้า Google ไม่ตอบรับ ให้เว้นนานขึ้นเรื่อยๆ จนถึง 5 นาที
const LIVE = { step: 1e4, slow: 3e4, calm: 6e5, full: 6e4, max: 3e5 }; let active = Date.now(), ran = Date.now(), fails = 0;
for (const e of ['pointerdown', 'keydown', 'focus']) addEventListener(e, () => { active = Date.now(); }, { passive: true, capture: true });
async function pulse() {
  if (!document.hidden && SY.on() && !atLock()) {
    SY.paint();
    if (GD.live() && navigator.onLine && !SY.busy) try {
      const full = Date.now() - ran >= LIVE.full, hit = full || await SY.peek();
      if (hit && SY.on()) { ran = Date.now(); const r = await SY.run(); if (!r && SY.err) throw Error(SY.err); if (r?.got) active = Date.now(); }
      fails = 0;
    } catch { fails++; SY.paint(); }
  }
  setTimeout(pulse, fails ? Math.min(LIVE.max, LIVE.slow * 2 ** (fails - 1)) : Date.now() - active > LIVE.calm ? LIVE.slow : LIVE.step);
}
setTimeout(pulse, LIVE.step);
