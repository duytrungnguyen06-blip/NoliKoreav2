/**
 * NoliKorea V6 — Data Store Module (ES Module Wrapper)
 * Cung cấp API lưu trữ an toàn, validate schema, atomic persistence và sao lưu/khôi phục.
 */

// Đảm bảo KLAStore đã sẵn sàng từ global hoặc module factory
const storeApi = typeof window !== 'undefined' && window.KLAStore
  ? window.KLAStore
  : null;

export const KEY = storeApi ? storeApi.KEY : "kla_v4_data";
export const BACKUP = storeApi ? storeApi.BACKUP : "kla_v4_recovery";
export const LEGACY = storeApi ? storeApi.LEGACY : "koreanV2";
export const VERSION = storeApi ? storeApi.VERSION : 1;

export function validate(input) {
  return window.KLAStore.validate(input);
}

export function pack(input, base) {
  return window.KLAStore.pack(input, base);
}

export function unpack(input, base) {
  return window.KLAStore.unpack(input, base);
}

export function parse(raw, base) {
  return window.KLAStore.parse(raw, base);
}

export function create(storage, base) {
  return window.KLAStore.create(storage, base);
}

export function path(s, b, l) {
  return window.KLAStore.path(s, b, l);
}
