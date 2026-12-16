/**
 * NoliKorea V6 — Audio Download Manager
 * Đọc trực tiếp danh sách audio thực dùng từ window.AUDIO_MAP (hiện 32 tracks = 8 bài x 4 file).
 * Tự động nhận diện thêm khi nạp các quyển mới (Seoul 1B, 2A...).
 */

const AUDIO_CACHE_NAME = 'kla-v3-audio-cache-v1';

export class AudioManager {
  getAllTrackUrls() {
    const unique = new Set();
    if (typeof window !== 'undefined' && window.AUDIO_MAP && typeof window.AUDIO_MAP === 'object') {
      Object.values(window.AUDIO_MAP).forEach((entry) => {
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
    if (total === 0) return { cached: 0, total: 0, percent: 100 };
    if (!('caches' in window)) return { cached: 0, total, percent: 0 };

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
    if (!('caches' in window)) return false;

    const cache = await caches.open(AUDIO_CACHE_NAME);
    const urls = this.getAllTrackUrls();
    if (!urls.length) return true;
    let completed = 0;

    for (const url of urls) {
      try {
        const match = await cache.match(url);
        if (!match) {
          const res = await fetch(url);
          if (res.ok) {
            await cache.put(url, res.clone());
          }
        }
      } catch (err) {
        console.warn(`[AudioManager] Track failed: ${url}`, err);
      }

      completed++;
      if (typeof onProgress === 'function') {
        onProgress(completed, urls.length, Math.round((completed / urls.length) * 100));
      }
    }

    return true;
  }
}

export const audioManager = new AudioManager();

if (typeof window !== 'undefined') {
  window.NoliAudio = audioManager;
}
