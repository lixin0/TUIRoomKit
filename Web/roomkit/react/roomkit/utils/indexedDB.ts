export interface IndexedDBStoreOptions {
  keyPath?: string;
  version?: number;
}

export function createIndexedDBStore(
  dbName: string,
  storeName: string,
  { keyPath = 'key', version = 1 }: IndexedDBStoreOptions = {},
) {
  let connection: Promise<IDBDatabase> | undefined;

  function openDatabase(): Promise<IDBDatabase> {
    connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(dbName, version);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames?.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath });
        }
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = db.onclose = () => {
          db.close();
          connection = undefined;
        };
        resolve(db);
      };
    }).catch((error) => {
      connection = undefined;
      throw error;
    });
    return connection;
  }

  async function transact(
    run: (store: IDBObjectStore) => void,
    mode: IDBTransactionMode = 'readwrite',
  ): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      try {
        run(tx.objectStore(storeName));
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }

  return { transact };
}
