// The database in this browser (IndexedDB). It holds the accounts, and all progress of every player.
const NAME = 'bangalore-raid';
const VERSION = 2; // version 1 had only the accounts
const KEY_OF = { accounts: 'key', progress: 'player' }; // the tables, and the field that names a record

function connect() {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(NAME, VERSION);
    opening.onupgradeneeded = () => {
      const db = opening.result;
      for (const [table, keyPath] of Object.entries(KEY_OF)) {
        if (!db.objectStoreNames.contains(table)) db.createObjectStore(table, { keyPath });
      }
    };
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      db.onversionchange = () => db.close(); // a tab with a newer version of the game waits for this
      resolve(db);
    };
  });
}

// Makes one request, and answers when the result is safely stored.
function ask(db, table, mode, request) {
  return new Promise((resolve, reject) => {
    const visit = db.transaction(table, mode);
    const asked = request(visit.objectStore(table));
    visit.oncomplete = () => resolve(asked.result);
    visit.onabort = () => reject(visit.error);
    visit.commit(); // at once, so that closing the page right after a change does not lose it
  });
}

// A browser that blocks storage can still play: everything lasts until the page closes.
export async function openStore() {
  let db;
  try {
    db = await connect();
  } catch {
    return memoryStore();
  }
  return {
    lasting: true,
    count: (table) => ask(db, table, 'readonly', (records) => records.count()),
    get: (table, key) => ask(db, table, 'readonly', (records) => records.get(key)),
    put: (table, record) => ask(db, table, 'readwrite', (records) => records.put(record)),
    // Answers false if there is a record with this key already.
    add: (table, record) =>
      ask(db, table, 'readwrite', (records) => records.add(record)).then(
        () => true,
        (error) => {
          if (error.name === 'ConstraintError') return false;
          throw error;
        },
      ),
  };
}

// The same as the database, but gone when the page closes.
export function memoryStore() {
  const tables = { accounts: new Map(), progress: new Map() };
  const has = (table, record) => tables[table].has(record[KEY_OF[table]]);
  const put = async (table, record) => {
    tables[table].set(record[KEY_OF[table]], structuredClone(record));
  };
  return {
    lasting: false,
    count: async (table) => tables[table].size,
    get: async (table, key) => structuredClone(tables[table].get(key)),
    put,
    add: async (table, record) => !has(table, record) && put(table, record).then(() => true),
  };
}
