import { STORE_NAMES } from "../constants/utils";
export { STORE_NAMES };
let dbInstance = null;
async function openDatabase() {
  return new Promise((resolve, reject) => {
    if (dbInstance) {
      resolve(dbInstance);
      return;
    }
    const openRequest = indexedDB.open("TI_EXTENSION_DB", 1);
    openRequest.onupgradeneeded = event => {
      const db = (event.target as any).result;
      if (!db.objectStoreNames.contains(STORE_NAMES.EXTERNAL_JOB_IDS)) db.createObjectStore(STORE_NAMES.EXTERNAL_JOB_IDS);
    };
    openRequest.onsuccess = event => {
      const db = (event.target as any).result;
      dbInstance = db;
      const clearCachedDb = () => {
        if (dbInstance === db) dbInstance = null;
      };
      db.onversionchange = () => {
        clearCachedDb();
        db.close();
      };
      db.onclose = clearCachedDb;
      resolve(db);
    };
    openRequest.onerror = event => {
      console.error("[IndexedDB] Error opening database", (event.target as any).error);
      reject((event.target as any).error);
    };
  });
}
export const indexedDBUtil = {
  async set(key, value, storeName) {
    try {
      const db = await openDatabase();
      const transaction = db.transaction([storeName], "readwrite");
      const store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        const putRequest = store.put(value, key);
        putRequest.onsuccess = () => {};
        putRequest.onerror = event => {
          console.error(`[IndexedDB] Error putting data for key '${key}':`, event.target.error);
          transaction.abort();
          reject(event.target.error);
        };
        transaction.oncomplete = () => {
          resolve();
        };
        transaction.onabort = event => {
          console.error("[IndexedDB] Transaction aborted.", event.target);
          reject(Error("Transaction aborted"));
        };
      });
    } catch (error) {
      console.error("[IndexedDB] Error in set operation:", error);
      throw error;
    }
  },
  async get(key, storeName) {
    try {
      const db = await openDatabase();
      const transaction = db.transaction([storeName], "readonly");
      const store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        let result;
        const getRequest = store.get(key);
        getRequest.onsuccess = () => {
          result = getRequest.result;
        };
        transaction.oncomplete = () => resolve(result);
        transaction.onabort = () => reject(transaction.error || Error("Transaction aborted"));
        getRequest.onerror = event => {
          console.error(`[IndexedDB] Error getting data for key '${key}':`, event.target.error);
          reject(event.target.error);
        };
      });
    } catch (error) {
      console.error("[IndexedDB] Error in get operation:", error);
      throw error;
    }
  },
  async remove(key, storeName) {
    try {
      const db = await openDatabase();
      const transaction = db.transaction([storeName], "readwrite");
      const store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        const deleteRequest = store.delete(key);
        deleteRequest.onsuccess = () => {};
        deleteRequest.onerror = event => {
          console.error(`[IndexedDB] Error deleting data for key '${key}':`, event.target.error);
          transaction.abort();
          reject(event.target.error);
        };
        transaction.oncomplete = () => {
          resolve();
        };
        transaction.onabort = event => {
          console.error("[IndexedDB] Transaction aborted.", event.target);
          reject(Error("Transaction aborted"));
        };
      });
    } catch (error) {
      console.error("[IndexedDB] Error in remove operation:", error);
      throw error;
    }
  },
  async clear(storeName) {
    try {
      const db = await openDatabase();
      const transaction = db.transaction([storeName], "readwrite");
      const store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        const clearRequest = store.clear();
        clearRequest.onsuccess = () => {};
        clearRequest.onerror = event => {
          console.error(`[IndexedDB] Error clearing store '${storeName}':`, event.target.error);
          transaction.abort();
          reject(event.target.error);
        };
        transaction.oncomplete = () => {
          resolve();
        };
        transaction.onabort = event => {
          console.error("[IndexedDB] Transaction aborted.", event.target);
          reject(Error("Transaction aborted"));
        };
      });
    } catch (error) {
      console.error("[IndexedDB] Error in clear operation:", error);
      throw error;
    }
  },
  async getAll(storeName) {
    try {
      const db = await openDatabase();
      const transaction = db.transaction([storeName], "readonly");
      const store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        const entries = [];
        const cursorRequest = store.openCursor();
        cursorRequest.onsuccess = event => {
          const cursor = event.target.result;
          if (cursor) {
            entries.push({
              key: cursor.key,
              value: cursor.value
            });
            cursor.continue();
          }
        };
        transaction.oncomplete = () => resolve(entries);
        transaction.onabort = () => reject(transaction.error || Error("Transaction aborted"));
        cursorRequest.onerror = event => {
          console.error("[IndexedDB] Error getting all data:", event.target.error);
          reject(event.target.error);
        };
      });
    } catch (error) {
      console.error("[IndexedDB] Error in getAll operation:", error);
      throw error;
    }
  },
  async count(storeName) {
    try {
      const db = await openDatabase();
      const transaction = db.transaction([storeName], "readonly");
      const store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        const countRequest = store.count();
        let entryCount = 0;
        countRequest.onsuccess = () => {
          entryCount = countRequest.result;
        };
        transaction.oncomplete = () => resolve(entryCount);
        transaction.onabort = () => reject(transaction.error || Error("Transaction aborted"));
        countRequest.onerror = event => {
          console.error(`[IndexedDB] Error counting entries in store '${storeName}':`, event.target.error);
          reject(event.target.error);
        };
      });
    } catch (error) {
      console.error("[IndexedDB] Error in count operation:", error);
      throw error;
    }
  }
};
openDatabase().catch(error => console.error("Failed to initialize IndexedDB on startup (from util):", error));
