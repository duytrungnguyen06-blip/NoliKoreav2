/**
 * NoliKorea V6 — Universal Bundle (Hoạt động trực tiếp khi mở file HTML lẫn trên Web Server / PWA)
 * Bao gồm: DRY Utilities, Reactive Store, Gamification XP, IndexedDB Storage và Offline Audio Manager.
 */
(function (global) {
  'use strict';

  // ─── 1. DRY Core Utilities ──────────────────────────────────────────
  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return (s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanKoreanStr(s) {
    return (s || '').replace(/[\s.,?!~·:;'"()\[\]{}]+/g, '').trim();
  }

  function cleanStr(s) {
    return (s || '')
      .replace(/___/g, '')
      .replace(/[\s.,?!~·:;'"()\[\]{}]+/g, ' ')
      .trim();
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function levenshtein(s1, s2) {
    if (s1.length < s2.length) return levenshtein(s2, s1);
    if (s2.length === 0) return s1.length;
    let prev = [];
    for (let j = 0; j <= s2.length; j++) prev[j] = j;
    for (let i = 0; i < s1.length; i++) {
      let curr = [i + 1];
      for (let j = 0; j < s2.length; j++) {
        const cost = s1[i] === s2[j] ? 0 : 1;
        curr[j + 1] = Math.min(curr[j] + 1, prev[j + 1] + 1, prev[j] + cost);
      }
      prev = curr;
    }
    return prev[s2.length];
  }

  function similarityRatio(s1, s2) {
    const c1 = cleanStr(s1);
    const c2 = cleanStr(s2);
    if (!c1 && !c2) return 100;
    if (!c1 || !c2) return 0;
    if (c1 === c2) return 100;
    const dist = levenshtein(c1, c2);
    const maxLen = Math.max(c1.length, c2.length);
    return Math.max(0, Math.round((1 - dist / maxLen) * 100));
  }

  function hasHangulBatchim(char) {
    if (!char) return false;
    const code = char.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) return false;
    return (code % 28) !== 0;
  }

  global.NoliUtils = {
    esc,
    cleanKoreanStr,
    cleanStr,
    shuffle,
    levenshtein,
    similarityRatio,
    hasHangulBatchim,
    $,
  };

  // ─── 2. Gamification XP Manager ─────────────────────────────────────
  class XPManager {
    getXP() {
      return (global.db && typeof global.db.xp === 'number') ? global.db.xp : 0;
    }

    addXP(amount, reason = '') {
      if (amount <= 0) return;
      const current = this.getXP();
      const next = current + amount;
      if (global.db) {
        global.db.xp = next;
        if (typeof global.save === 'function') global.save();
      }
      try {
        localStorage.setItem('kla_xp', String(next));
      } catch {}
      this.renderBadge();
      this.showFloatingXP(amount, reason);
      if (global.NoliGamification && typeof global.NoliGamification.checkAccessoryUnlocks === 'function') {
        global.NoliGamification.checkAccessoryUnlocks(current, next);
      }
    }

    renderBadge() {
      const badge = $('headerXPCount');
      if (badge) {
        badge.textContent = this.getXP().toLocaleString();
      }
    }

    showFloatingXP(amount, reason) {
      const el = document.createElement('div');
      el.className = 'xp-toast';
      el.setAttribute('role', 'status');
      el.innerHTML = `⚡ <b>+${amount} XP</b> ${reason ? `<small>(${esc(reason)})</small>` : ''}`;
      document.body.appendChild(el);

      setTimeout(() => {
        el.classList.add('xp-toast-fade');
        setTimeout(() => el.remove(), 400);
      }, 2200);
    }
  }

  const xpManager = new XPManager();
  global.NoliXP = {
    add: (amount, reason) => xpManager.addXP(amount, reason),
    get: () => xpManager.getXP(),
    render: () => xpManager.renderBadge(),
  };

  // ─── 3. IndexedDB Storage Engine ────────────────────────────────────
  const DB_NAME = 'nolikorea_v6_db';
  const DB_VERSION = 1;
  const STORE_DATA = 'app_data';
  const KEY_MAIN = 'kla_v4_data';

  class IDBStore {
    constructor() {
      this.db = null;
    }

    async open() {
      if (this.db) return this.db;
      if (!('indexedDB' in global)) return null;

      return new Promise((resolve, reject) => {
        try {
          const request = indexedDB.open(DB_NAME, DB_VERSION);
          request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_DATA)) {
              db.createObjectStore(STORE_DATA);
            }
          };
          request.onsuccess = (event) => {
            this.db = event.target.result;
            resolve(this.db);
          };
          request.onerror = (event) => reject(event.target.error);
        } catch (e) {
          reject(e);
        }
      });
    }

    async get(key = KEY_MAIN) {
      const db = await this.open();
      if (!db) return null;
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_DATA, 'readonly');
        const req = tx.objectStore(STORE_DATA).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }

    async set(key = KEY_MAIN, value) {
      const db = await this.open();
      if (!db) return;
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_DATA, 'readwrite');
        const req = tx.objectStore(STORE_DATA).put(value, key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    }

    async migrateFromLocalStorage() {
      try {
        const idbData = await this.get(KEY_MAIN);
        const localData = localStorage.getItem(KEY_MAIN);
        if (!idbData && localData) {
          await this.set(KEY_MAIN, localData);
        }
      } catch (e) {
        // Bỏ qua nếu môi trường file:// hạn chế IDB
      }
    }
  }

  const idbStore = new IDBStore();
  global.NoliIDB = idbStore;

  // ─── 4. Audio Offline Download Manager ──────────────────────────────
  const AUDIO_CACHE_NAME = 'kla-v3-audio-cache-v1';

  class AudioManager {
    isFileProtocol() {
      return global.location && global.location.protocol === 'file:';
    }

    getAllTrackUrls() {
      const unique = new Set();
      if (global.AUDIO_MAP && typeof global.AUDIO_MAP === 'object') {
        Object.values(global.AUDIO_MAP).forEach((entry) => {
          (entry?.tracks || []).forEach((t) => {
            if (t?.file) {
              const clean = t.file.startsWith('./') ? t.file : './' + t.file.replace(/^\/+/, '');
              unique.add(clean);
            }
          });
        });
      }
      return Array.from(unique);
    }

    get totalTracks() {
      return this.getAllTrackUrls().length;
    }

    async getStatus() {
      const urls = this.getAllTrackUrls();
      const total = urls.length;
      if (total === 0) return { cached: 0, total: 0, percent: 100, localDisk: this.isFileProtocol() };
      if (this.isFileProtocol()) {
        return { cached: total, total, percent: 100, localDisk: true };
      }
      if (!('caches' in global)) {
        return { cached: 0, total, percent: 0 };
      }
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        let cached = 0;
        for (const url of urls) {
          if (await cache.match(url)) cached++;
        }
        return {
          cached,
          total,
          percent: Math.round((cached / total) * 100),
        };
      } catch {
        return { cached: 0, total, percent: 0 };
      }
    }

    async downloadAll(onProgress) {
      if (this.isFileProtocol() || !('caches' in global)) return true;
      const cache = await caches.open(AUDIO_CACHE_NAME);
      const urls = this.getAllTrackUrls();
      if (!urls.length) return true;
      let completed = 0;

      for (const url of urls) {
        try {
          const match = await cache.match(url);
          if (!match) {
            const res = await fetch(url);
            if (res.ok) await cache.put(url, res.clone());
          }
        } catch (err) {
          console.warn('[AudioManager] Track failed:', url, err);
        }
        completed++;
        if (typeof onProgress === 'function') {
          onProgress(completed, urls.length, Math.round((completed / urls.length) * 100));
        }
      }
      return true;
    }
  }

  const audioManager = new AudioManager();
  global.NoliAudio = audioManager;

  // ─── 5. V6 App Bootstrap ────────────────────────────────────────────
  function bootV6() {
    xpManager.renderBadge();
    idbStore.migrateFromLocalStorage();

    // Tích hợp UI Tải Audio Offline vào mục Cài đặt
    const settingsViews = document.querySelectorAll('.settings-section');
    const audioSection = Array.from(settingsViews).find((sec) =>
      sec.querySelector('h3')?.textContent.includes('Âm thanh')
    );

    if (audioSection && !$('offlineAudioWrap')) {
      const totalTracks = audioManager.totalTracks;
      const audioWrap = document.createElement('div');
      audioWrap.id = 'offlineAudioWrap';
      audioWrap.className = 'inline-link-button offline-audio-row';
      audioWrap.innerHTML = `
        <div class="offline-audio-info">
          <div class="settings-toggle-row">💾 CD Audio bài học (${totalTracks} tracks)</div>
          <div class="settings-option-name" id="audioDownloadStatus">Đang kiểm tra dữ liệu offline...</div>
          <div id="audioProgressBar" class="offline-audio-progress hidden">
            <div id="audioProgressFill" class="offline-audio-fill"></div>
          </div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="btnDownloadAudio">📥 Tải về</button>
      `;
      audioSection.appendChild(audioWrap);

      audioManager.getStatus().then((st) => {
        const statusEl = $('audioDownloadStatus');
        const btn = $('btnDownloadAudio');
        if (!statusEl || !btn) return;
        if (st.localDisk) {
          statusEl.textContent = `Đang mở trực tiếp từ máy: Toàn bộ ${st.total}/${st.total} audio bài học đã sẵn sàng offline!`;
          btn.textContent = '✅ Sẵn sàng';
          btn.disabled = true;
        } else {
          statusEl.textContent = `Đã lưu offline: ${st.cached}/${st.total} tracks (${st.percent}%)`;
          if (st.total > 0 && st.cached >= st.total) {
            btn.textContent = '✅ Đã tải đủ';
            btn.disabled = true;
          }
        }
      });

      $('btnDownloadAudio')?.addEventListener('click', async () => {
        const btn = $('btnDownloadAudio');
        const statusEl = $('audioDownloadStatus');
        const bar = $('audioProgressBar');
        const fill = $('audioProgressFill');

        btn.disabled = true;
        btn.textContent = 'Đang tải...';
        bar?.classList.remove('hidden');

        await audioManager.downloadAll((cur, total, pct) => {
          if (fill) fill.style.width = `${pct}%`;
          statusEl.textContent = `Đang tải: ${cur}/${total} (${pct}%)`;
        });

        btn.textContent = '✅ Hoàn tất';
        statusEl.textContent = `Toàn bộ ${audioManager.totalTracks} audio bài học đã sẵn sàng nghe offline!`;
      });
    }

    // (Thưởng +50 XP khi hoàn thành bài học được gọi trực tiếp trong reviews.js:rateLesson())

    // Hook thưởng +10 XP cho cả 4 dạng bài trả lời đúng trong Recall
    if (global.KoreanRecall && !global.KoreanRecall._v6Hooked) {
      ['checkChoice', 'checkScramble', 'checkCloze', 'checkTyping'].forEach((method) => {
        if (typeof global.KoreanRecall[method] === 'function') {
          const origFn = global.KoreanRecall[method].bind(global.KoreanRecall);
          global.KoreanRecall[method] = function () {
            const beforeCorrect = this.stats?.correct || 0;
            const res = origFn.apply(this, arguments);
            const afterCorrect = this.stats?.correct || 0;
            if (afterCorrect > beforeCorrect) {
              xpManager.addXP(10, 'Trả lời đúng');
            }
            return res;
          };
        }
      });
      global.KoreanRecall._v6Hooked = true;
    }

    // (XP thưởng cho Dòng chảy vô tận được gọi trực tiếp trong NoliInfiniteStream)

    // Đồng bộ lưu dữ liệu sang IndexedDB mỗi khi save() được gọi
    if (typeof global.save === 'function' && !global.save._v6Hooked) {
      const origSave = global.save;
      global.save = function () {
        const ok = origSave.apply(this, arguments);
        if (ok) {
          try {
            const raw = localStorage.getItem(KEY_MAIN);
            if (raw) idbStore.set(KEY_MAIN, raw);
          } catch {}
        }
        return ok;
      };
      global.save._v6Hooked = true;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootV6);
  } else {
    bootV6();
  }
})(window);
