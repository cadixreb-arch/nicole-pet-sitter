/* Salvataggio solo sul telefono (IndexedDB). Niente internet. */
const DB = (() => {
  let dbp;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('nicole-pet-sitter', 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        db.createObjectStore('clients', { keyPath: 'id' });
        db.createObjectStore('jobs', { keyPath: 'id' });
        db.createObjectStore('kv');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode); const s = t.objectStore(store);
      const out = fn(s);
      t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      t.onerror = () => rej(t.error);
    });
  }
  return {
    all: (store) => tx(store, 'readonly', (s) => s.getAll()),
    put: (store, obj) => tx(store, 'readwrite', (s) => s.put(obj)),
    del: (store, id) => tx(store, 'readwrite', (s) => s.delete(id)),
    clear: (store) => tx(store, 'readwrite', (s) => s.clear()),
    getKV: (k) => tx('kv', 'readonly', (s) => s.get(k)),
    setKV: (k, v) => tx('kv', 'readwrite', (s) => s.put(v, k)),
  };
})();
