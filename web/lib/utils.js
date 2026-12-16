/**
 * NoliKorea V6 — Core Shared Utilities (DRY)
 * Gom toàn bộ hàm tiện ích dùng chung, loại bỏ mã trùng lặp giữa các module.
 */

/**
 * Escape HTML để ngăn ngừa lỗi hiển thị và XSS
 * @param {string} s 
 * @returns {string}
 */
export function esc(s) {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Làm sạch chuỗi tiếng Hàn (bỏ ký tự đặc biệt, dấu câu, khoảng trắng thừa)
 * @param {string} s 
 * @returns {string}
 */
export function cleanKoreanStr(s) {
  return (s || '').replace(/[\s.,?!~·:;'"()\[\]{}]+/g, '').trim();
}

/**
 * Chuẩn hóa chuỗi bài tập (bỏ chỗ điền ___, dấu câu)
 * @param {string} s 
 * @returns {string}
 */
export function cleanStr(s) {
  return (s || '')
    .replace(/___/g, '')
    .replace(/[\s.,?!~·:;'"()\[\]{}]+/g, ' ')
    .trim();
}

/**
 * Xáo trộn mảng ngẫu nhiên (Fisher-Yates shuffle)
 * @template T
 * @param {T[]} arr 
 * @returns {T[]} Bản sao mảng đã xáo trộn
 */
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Tạo định danh ngẫu nhiên (Unique ID)
 * @returns {string}
 */
export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/**
 * Tính khoảng cách Levenshtein giữa 2 chuỗi
 * @param {string} s1 
 * @param {string} s2 
 * @returns {number}
 */
export function levenshtein(s1, s2) {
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

/**
 * Tính tỷ lệ tương đồng giữa 2 chuỗi (%)
 * @param {string} s1 
 * @param {string} s2 
 * @returns {number} 0-100
 */
export function similarityRatio(s1, s2) {
  const c1 = cleanStr(s1);
  const c2 = cleanStr(s2);
  if (!c1 && !c2) return 100;
  if (!c1 || !c2) return 0;
  if (c1 === c2) return 100;
  const dist = levenshtein(c1, c2);
  const maxLen = Math.max(c1.length, c2.length);
  return Math.max(0, Math.round((1 - dist / maxLen) * 100));
}

/**
 * Kiểm tra ký tự tiếng Hàn có patchim (phụ âm cuối) hay không
 * @param {string} char 
 * @returns {boolean}
 */
export function hasHangulBatchim(char) {
  if (!char) return false;
  const code = char.charCodeAt(0) - 0xAC00;
  if (code < 0 || code > 11171) return false;
  return (code % 28) !== 0;
}

/**
 * Debounce thực thi hàm
 * @param {Function} fn 
 * @param {number} delay 
 * @returns {Function}
 */
export function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * Helper lấy element theo ID
 * @param {string} id 
 * @returns {HTMLElement|null}
 */
export const $ = (id) => document.getElementById(id);

// Đặt vào window để các file hiện hữu dùng chung ngay lập tức
if (typeof window !== 'undefined') {
  window.NoliUtils = {
    esc,
    cleanKoreanStr,
    cleanStr,
    shuffle,
    uid,
    levenshtein,
    similarityRatio,
    hasHangulBatchim,
    debounce,
    $,
  };
}

