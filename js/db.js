// ที่เก็บข้อมูล: IndexedDB ในเครื่องของผู้ใช้เท่านั้น ไม่มีการส่งออกอินเทอร์เน็ต
'use strict';
const STORES = ['wallets', 'cats', 'txns', 'budgets', 'goals', 'debts', 'recurs', 'files', 'meta'];
const DB = {
  db: null, memory: false,
  open() {
    return new Promise(done => {
      const fail = () => { DB.memory = true; done(false); };
      try {
        const r = indexedDB.open(APP.id, APP.schema);
        r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
        r.onsuccess = () => { DB.db = r.result; DB.db.onversionchange = () => DB.db.close(); done(true); };
        r.onerror = r.onblocked = fail;
      } catch { fail(); }
    });
  },
  all(store) {
    if (DB.memory) return Promise.resolve([]);
    return new Promise((ok, no) => { const r = DB.db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  },
  // ops: [{s: store, id, v: ค่าใหม่ หรือ null = ลบ}] เขียนทั้งชุดหรือไม่เขียนเลย
  write(ops, wipe = false) {
    if (DB.memory) return Promise.resolve();
    return new Promise((ok, no) => {
      let t;
      try {
        t = DB.db.transaction(STORES, 'readwrite');
        if (wipe) for (const s of STORES) t.objectStore(s).clear();
        for (const o of ops) o.v ? t.objectStore(o.s).put(o.v) : t.objectStore(o.s).delete(o.id);
      } catch (e) { return no(e); }
      t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error);
    });
  },
};
