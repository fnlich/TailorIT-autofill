var STORE_NAMES,
  parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "STORE_NAMES", () => STORE_NAMES),
  parcelHelpers.export(exports, "indexedDBUtil", () => indexedDBUtil),
  (STORE_NAMES || (STORE_NAMES = {})).EXTERNAL_JOB_IDS = "externalJob_ids";
let dbInstance = null;
async function openDatabase() {
  return new Promise((resolve, reject) => {
    if (dbInstance) {
      resolve(dbInstance);
      return
    }
    let openRequest = indexedDB.open("TI_EXTENSION_DB", 1);
    openRequest.onupgradeneeded = event => {
      let db = event.target.result;
      db.objectStoreNames.contains(STORE_NAMES.EXTERNAL_JOB_IDS) || db.createObjectStore(STORE_NAMES.EXTERNAL_JOB_IDS)
    },
      openRequest.onsuccess = event => {
        let db = event.target.result;
        dbInstance = db;
        let clearCachedDb = () => {
          dbInstance === db && (dbInstance = null)
        };
        db.onversionchange = () => {
          clearCachedDb(), db.close()
        },
          db.onclose = clearCachedDb,
          resolve(db)
      },
      openRequest.onerror = event => {
        console.error("[IndexedDB] Error opening database", event.target.error),
          reject(event.target.error)
      }
  })
}
let indexedDBUtil = {
  async set(key, value, storeName) {
    try {
      let db = await openDatabase(),
        transaction = db.transaction([storeName], "readwrite"),
        store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        let putRequest = store.put(value, key);
        putRequest.onsuccess = () => {},
          putRequest.onerror = event => {
            console.error(`[IndexedDB] Error putting data for key '${key}':`, event.target.error),
              transaction.abort(),
              reject(event.target.error)
          },
          transaction.oncomplete = () => {
            resolve()
          },
          transaction.onabort = event => {
            console.error("[IndexedDB] Transaction aborted.", event.target),
              reject(Error("Transaction aborted"))
          }
      })
    } catch (error) {
      throw console.error("[IndexedDB] Error in set operation:", error),
        error
    }
  },
  async get(key, storeName) {
    try {
      let db = await openDatabase(),
        transaction = db.transaction([storeName], "readonly"),
        store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        let result;
        let getRequest = store.get(key);
        getRequest.onsuccess = () => {
          result = getRequest.result
        },
          transaction.oncomplete = () => resolve(result),
          transaction.onabort = () => reject(transaction.error || Error("Transaction aborted")),
          getRequest.onerror = event => {
            console.error(`[IndexedDB] Error getting data for key '${key}':`, event.target.error),
              reject(event.target.error)
          }
      })
    } catch (error) {
      throw console.error("[IndexedDB] Error in get operation:", error),
        error
    }
  },
  async remove(key, storeName) {
    try {
      let db = await openDatabase(),
        transaction = db.transaction([storeName], "readwrite"),
        store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        let deleteRequest = store.delete(key);
        deleteRequest.onsuccess = () => {},
          deleteRequest.onerror = event => {
            console.error(`[IndexedDB] Error deleting data for key '${key}':`, event.target.error),
              transaction.abort(),
              reject(event.target.error)
          },
          transaction.oncomplete = () => {
            resolve()
          },
          transaction.onabort = event => {
            console.error("[IndexedDB] Transaction aborted.", event.target),
              reject(Error("Transaction aborted"))
          }
      })
    } catch (error) {
      throw console.error("[IndexedDB] Error in remove operation:", error),
        error
    }
  },
  async clear(storeName) {
    try {
      let db = await openDatabase(),
        transaction = db.transaction([storeName], "readwrite"),
        store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        let clearRequest = store.clear();
        clearRequest.onsuccess = () => {},
          clearRequest.onerror = event => {
            console.error(`[IndexedDB] Error clearing store '${storeName}':`, event.target.error),
              transaction.abort(),
              reject(event.target.error)
          },
          transaction.oncomplete = () => {
            resolve()
          },
          transaction.onabort = event => {
            console.error("[IndexedDB] Transaction aborted.", event.target),
              reject(Error("Transaction aborted"))
          }
      })
    } catch (error) {
      throw console.error("[IndexedDB] Error in clear operation:", error),
        error
    }
  },
  async getAll(storeName) {
    try {
      let db = await openDatabase(),
        transaction = db.transaction([storeName], "readonly"),
        store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        let entries = [], cursorRequest = store.openCursor();
        cursorRequest.onsuccess = event => {
          let cursor = event.target.result;
          cursor && (entries.push({ key: cursor.key, value: cursor.value }),
            cursor.continue())
        },
          transaction.oncomplete = () => resolve(entries),
          transaction.onabort = () => reject(transaction.error || Error("Transaction aborted")),
          cursorRequest.onerror = event => {
            console.error("[IndexedDB] Error getting all data:", event.target.error),
              reject(event.target.error)
          }
      })
    } catch (error) {
      throw console.error("[IndexedDB] Error in getAll operation:", error),
        error
    }
  },
  async count(storeName) {
    try {
      let db = await openDatabase(),
        transaction = db.transaction([storeName], "readonly"),
        store = transaction.objectStore(storeName);
      return new Promise((resolve, reject) => {
        let countRequest = store.count(), entryCount = 0;
        countRequest.onsuccess = () => {
          entryCount = countRequest.result
        },
          transaction.oncomplete = () => resolve(entryCount),
          transaction.onabort = () => reject(transaction.error || Error("Transaction aborted")),
          countRequest.onerror = event => {
            console.error(
              `[IndexedDB] Error counting entries in store '${storeName}':`,
              event.target.error
            ),
              reject(event.target.error)
          }
      })
    } catch (error) {
      throw console.error("[IndexedDB] Error in count operation:", error),
        error
    }
  }
};
openDatabase()
  .catch(error => console.error("Failed to initialize IndexedDB on startup (from util):", error))
