/**
 * NoliKorea V6 — Reactive Store
 * Quản lý trạng thái tập trung (Single Source of Truth) sử dụng Proxy.
 * Hỗ trợ đăng ký listener và tự động phát hiện thay đổi state.
 */

import { debounce } from './utils.js';

class Store {
  constructor() {
    this._listeners = new Set();
    this._dataStore = null;

    // Trạng thái ứng dụng trung tâm
    this.state = {
      db: { stages: [] },
      nav: { sid: null, bid: null },
      ctx: null, // { sid, bid, lid }
      theme: 'dark',
      soundEnabled: true,
      anatomyEnabled: true,
    };
  }

  /**
   * Khởi tạo store với KLAStore persistence adapter
   * @param {object} dataStore - Instance của KLAStore
   */
  init(dataStore) {
    this._dataStore = dataStore;
    try {
      this.state.db = this._dataStore.read();
    } catch (e) {
      console.error('[Store] Failed to read store data:', e);
    }
  }

  /**
   * Đăng ký hàm lắng nghe khi state thay đổi
   * @param {Function} listener 
   * @returns {Function} Hàm hủy đăng ký (unsubscribe)
   */
  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  /**
   * Phát sự kiện cho tất cả listeners
   * @param {string} actionName 
   * @param {any} payload 
   */
  notify(actionName, payload) {
    for (const listener of this._listeners) {
      try {
        listener(actionName, payload, this.state);
      } catch (err) {
        console.error('[Store] Listener error:', err);
      }
    }
  }

  /**
   * Lưu trạng thái hiện tại vào storage
   */
  save() {
    if (!this._dataStore) return false;
    try {
      if (window.TabSync?.assertWritable) {
        window.TabSync.assertWritable();
      }
      this._dataStore.save(this.state.db);
      this.notify('save', this.state.db);
      return true;
    } catch (e) {
      console.error('[Store] Save failed:', e);
      if (e.code === 'STALE_DATA' || e.code === 'READ_ONLY_TAB') {
        window.TabSync?.showConflict?.(e.message);
      }
      return false;
    }
  }

  /**
   * Điều hướng danh mục bài học
   * @param {string|null} sid 
   * @param {string|null} bid 
   * @param {boolean} pushState 
   */
  setNav(sid, bid, pushState = true) {
    this.state.nav = { sid, bid };
    if (pushState && typeof history !== 'undefined') {
      history.pushState({ sid, bid }, '');
    }
    this.notify('nav', this.state.nav);
  }

  /**
   * Đặt ngữ cảnh bài học đang học
   * @param {{sid: string, bid: string, lid: string}|null} ctx 
   */
  setCtx(ctx) {
    this.state.ctx = ctx;
    this.notify('ctx', this.state.ctx);
  }

  // ─── Selectors tiện ích ───

  get stages() {
    return this.state.db.stages || [];
  }

  stage(sid) {
    return this.stages.find((s) => s.id === sid);
  }

  book(sid, bid) {
    return this.stage(sid)?.books.find((b) => b.id === bid);
  }

  lesson(sid, bid, lid) {
    return this.book(sid, bid)?.lessons.find((l) => l.id === lid);
  }

  /**
   * Lấy toàn bộ danh sách bài học phẳng kèm thông tin stage và book
   */
  allLessons() {
    return this.stages.flatMap((s) =>
      s.books.flatMap((b) =>
        b.lessons.map((l) => ({ ...l, sid: s.id, bid: b.id }))
      )
    );
  }

  /**
   * Lấy danh sách bài cần ôn tập (SRS Due)
   * @param {Function} isDueFn 
   */
  dueLessons(isDueFn) {
    return this.allLessons().filter((l) => isDueFn ? isDueFn(l) : false);
  }
}

export const store = new Store();

// Export sang window cho tính tương thích ngược trong giai đoạn chuyển đổi
if (typeof window !== 'undefined') {
  window.appStore = store;
}
