/**
 * NoliKorea V6 — IndexedDB Storage Engine
 * Lưu trữ bất đồng bộ dung lượng lớn, giải phóng giới hạn 5MB của localStorage.
 * Hỗ trợ tự động di chuyển dữ liệu từ localStorage sang IndexedDB khi khởi chạy.
 */

const DB_NAME = 'nolikorea_v6_db';
const DB_VERSION = 1;
const STORE_DATA = 'app_data';
const KEY_MAIN = 'kla_v4_data';

export class IDBStore {
  constructor() {
    this.db = null;
    this.isReady = false;
  }

  /**
   * Mở hoặc nâng cấp cơ sở dữ liệu IndexedDB
   * @returns {Promise<IDBDatabase>}
   */
  async open() {
    if (this.db) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_DATA)) {
          db.createObjectStore(STORE_DATA);
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        this.isReady = true;
        resolve(this.db);
      };

      request.onerror = (event) => {
        console.error('[IDBStore] Failed to open IndexedDB:', event.target.error);
        reject(event.target.error);
      };
    });
  }

  /**
   * Lấy dữ liệu theo key
   * @param {string} key 
   * @returns {Promise<any>}
   */
  async get(key = KEY_MAIN) {
    await this.open();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_DATA, 'readonly');
      const store = tx.objectStore(STORE_DATA);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Lưu dữ liệu theo key
   * @param {string} key 
   * @param {any} value 
   * @returns {Promise<void>}
   */
  async set(key = KEY_MAIN, value) {
    await this.open();
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_DATA, 'readwrite');
      const store = tx.objectStore(STORE_DATA);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Tự động chuyển đổi dữ liệu từ localStorage sang IndexedDB
   */
  async migrateFromLocalStorage() {
    try {
      const idbData = await this.get(KEY_MAIN);
      const localData = localStorage.getItem(KEY_MAIN);

      if (!idbData && localData) {
        await this.set(KEY_MAIN, localData);
        console.log('[IDBStore] Successfully migrated localStorage data to IndexedDB');
      }
    } catch (e) {
      console.warn('[IDBStore] Migration check skipped:', e);
    }
  }
}

export const idbStore = new IDBStore();
