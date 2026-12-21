function renderNoteInlineText(raw, enableSpeak) {
  if (!enableSpeak) {
    return esc(raw).replace(/\*\*([^*]+)\*\*/g, '<b class="text-accent">$1</b>');
  }
  const tokens = [];
  const pattern = /([\uAC00-\uD7A3][\uAC00-\uD7A3\s]{0,18}?[\uAC00-\uD7A3]|[\uAC00-\uD7A3])\s*(?:->\s*)?\[([\uAC00-\uD7A3][\uAC00-\uD7A3\s]{0,22}?[\uAC00-\uD7A3]|[\uAC00-\uD7A3])\]|"([\uAC00-\uD7A3][\uAC00-\uD7A3\s]{1,22})"/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(raw)) !== null) {
    if (match.index > last) {
      tokens.push(esc(raw.slice(last, match.index)).replace(/\*\*([^*]+)\*\*/g, '<b class="text-accent">$1</b>'));
    }
    if (match[1] && match[2]) {
      const word = match[1].trim();
      const phon = match[2].trim();
      tokens.push(`<button type="button" class="note-speak-chip" data-speak="${esc(word)}" title="Nghe phát âm chuẩn">${esc(word)} <span class="note-phonetic">[${esc(phon)}]</span> 🔊</button>`);
    } else if (match[3]) {
      const phrase = match[3].trim();
      tokens.push(`<button type="button" class="note-speak-chip" data-speak="${esc(phrase)}" title="Nghe ngữ điệu mẫu">"${esc(phrase)}" 🔊</button>`);
    }
    last = pattern.lastIndex;
  }
  if (last < raw.length) {
    tokens.push(esc(raw.slice(last)).replace(/\*\*([^*]+)\*\*/g, '<b class="text-accent">$1</b>'));
  }
  return tokens.join("");
}

function renderNoteLinesHtml(lines, enableSpeak = false) {
  let html = "";
  lines.forEach((rawLine) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    if (trimmed.startsWith("📚") || /^[0-9]+\.\s+/.test(trimmed)) {
      html += `<div class="notes-heading">${renderNoteInlineText(rawLine, false)}</div>`;
    } else if (trimmed.startsWith("- ")) {
      html += `<div class="notes-list">• ${renderNoteInlineText(trimmed.slice(2), enableSpeak)}</div>`;
    } else if (trimmed.startsWith("* ")) {
      html += `<div class="notes-sublist">▫️ ${renderNoteInlineText(trimmed.slice(2), enableSpeak)}</div>`;
    } else {
      html += `<div>${renderNoteInlineText(rawLine, enableSpeak)}</div>`;
    }
  });
  return html;
}

function formatSectionSubtitle(rawTitle, fallback) {
  const m = rawTitle.match(/\((.+)\)$/);
  return (m ? m[1].trim() : rawTitle) || fallback;
}

function formatStudyNotes(text) {
  if (!text) return "";
  const lines = text.split("\n");
  const intro = [];
  const sections = [];
  let current = null;
  lines.forEach((rawLine) => {
    const trimmed = rawLine.trim();
    const headingMatch = trimmed.match(/^([1-9])\.\s+(.+)$/);
    if (headingMatch) {
      current = { num: headingMatch[1], title: headingMatch[2].replace(/:$/, "").trim(), lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(rawLine);
    } else if (trimmed) {
      intro.push(rawLine);
    }
  });

  if (sections.length < 2) {
    return renderNoteLinesHtml(lines, false);
  }

  const pronSecs = sections.filter((s) => s.title.includes("발음"));
  const cultureSecs = sections.filter((s) => s.title.includes("문화"));
  const refSecs = sections.filter((s) => !s.title.includes("발음") && !s.title.includes("문화"));
  let html = "";

  pronSecs.forEach((sec) => {
    const sub = formatSectionSubtitle(sec.title, "Quy tắc phát âm bài này");
    html += `
      <div class="notes-card notes-pronunciation-card">
        <div class="notes-card-head">
          <span class="notes-badge pron">🔊 Mẹo phát âm chuẩn</span>
          <span class="notes-card-title">${esc(sub)}</span>
        </div>
        <div class="notes-card-body">${renderNoteLinesHtml(sec.lines, true)}</div>
      </div>`;
  });

  cultureSecs.forEach((sec) => {
    const sub = formatSectionSubtitle(sec.title, "Văn hóa Hàn Quốc");
    html += `
      <details class="notes-card notes-culture-card">
        <summary class="notes-card-summary">
          <span class="notes-badge culture">🎎 Góc văn hóa</span>
          <span class="notes-card-title">${esc(sub)}</span>
          <span class="notes-toggle-hint">Đọc ~30s ▾</span>
        </summary>
        <div class="notes-card-body">${renderNoteLinesHtml(sec.lines, true)}</div>
      </details>`;
  });

  if (refSecs.length) {
    html += `
      <details class="notes-card notes-ref-card">
        <summary class="notes-card-summary">
          <span class="notes-badge ref">📑 Giáo trình SNU</span>
          <span class="notes-card-title">Xem tóm tắt từ vựng & ngữ pháp đầy đủ</span>
          <span class="notes-toggle-hint">Mở ▾</span>
        </summary>
        <div class="notes-card-body">
          ${intro.length ? `<div class="notes-ref-intro">${renderNoteLinesHtml(intro, false)}</div>` : ""}
          ${refSecs.map((sec) => `<div class="notes-ref-section"><div class="notes-heading">${esc(sec.num + ". " + sec.title)}</div>${renderNoteLinesHtml(sec.lines, false)}</div>`).join("")}
        </div>
      </details>`;
  }

  return html;
}

/* KLA v4.1 — initialization, state and shared helpers */

// ─── State ───────────────────────────────────────
let db = { stages: [] };
if (typeof window !== "undefined") window.db = db;
let nav = { sid: null, bid: null };
let ctx = null; // current study context { sid, bid, lid }

// ─── Helpers ─────────────────────────────────────
const $ = (id) => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
const localDate = KLAScheduler.localDate;
const today = () => localDate();
const isDue = (l) => KLAScheduler.due(l);
const reviewLabel = (l) =>
  l.nextReviewAt
    ? new Date(l.nextReviewAt).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : l.nextReview || "";
Object.defineProperties(window, {
  db: { get: () => db },
  nav: { get: () => nav },
});
const yesterday = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDate(d);
};
const esc = (t) =>
  (t || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
const cleanKoreanStr = (s) =>
  (s || "").replace(/[\s.,?!~·:;'"()\[\]{}]+/g, "").trim();
const stage = (sid) => db.stages.find((s) => s.id === sid);
const book = (sid, bid) => stage(sid)?.books.find((b) => b.id === bid);
const lesson = (sid, bid, lid) =>
  book(sid, bid)?.lessons.find((l) => l.id === lid);
const due = () => {
  const t = today();
  return db.stages.flatMap((s) =>
    s.books.flatMap((b) =>
      b.lessons
        .filter((l) => isDue(l))
        .map((l) => ({ ...l, sid: s.id, bid: b.id })),
    ),
  );
};

// Migrate old lesson format (single content/translation) → items[]
function migrateLessonItems(l) {
  if (l.items && l.items.length > 0) return;
  if (!l.content && !l.translation && !l.translationEn) {
    l.items = [];
    return;
  }
  // Split old content by newlines, pair with translations
  const korLines = (l.content || "").split("\n").filter(Boolean);
  const viLines = (l.translation || "").split("\n").filter(Boolean);
  const enLines = (l.translationEn || "").split("\n").filter(Boolean);
  const max = Math.max(korLines.length, viLines.length, enLines.length, 1);
  l.items = [];
  for (let i = 0; i < max; i++) {
    l.items.push({
      korean: korLines[i] || "",
      vi: viLines[i] || "",
      en: enLines[i] || "",
    });
  }
}

// ─── Init ────────────────────────────────────────
function applyDefaultBookLanding() {
  if (nav.sid || nav.bid) return;
  if (document.body?.classList?.contains("manage-curriculum")) return;
  const activeStages = (db.stages || []).filter((s) =>
    (s.books || []).some((b) => (b.lessons || []).some((l) => l.items?.length)),
  );
  if (activeStages.length !== 1) return;
  const activeBooks = (activeStages[0].books || []).filter((b) =>
    (b.lessons || []).some((l) => l.items?.length),
  );
  if (activeBooks.length !== 1) return;
  nav = { sid: activeStages[0].id, bid: activeBooks[0].id };
  try {
    history.replaceState?.(nav, "");
  } catch {}
}

document.addEventListener("DOMContentLoaded", () => {
  load();
  applyDefaultBookLanding();
  navBtns();
  forms();
  initGlobalSearch();
  initSoundToggle();
  initAnatomySetting();
  initNativeAudioEventListeners();
  initAudioKeyboardShortcuts();
  render();
  badge();
  updateStreakBadge();

  // Populate API key input if stored
  const apiKeyInput = $("geminiApiKeyInput");
  if (apiKeyInput)
    apiKeyInput.value = localStorage.getItem("kla_gemini_api_key") || "";

  // Listen to Enter on AI chat input
  const chatInput = $("aiChatInput");
  if (chatInput) {
    chatInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendAiChatMessage();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAll();
  });
  window.addEventListener("popstate", (e) => {
    if (e.state) {
      nav = { sid: e.state.sid || null, bid: e.state.bid || null };
    } else {
      nav = { sid: null, bid: null };
    }
    render();
  });
});

// ─── Seoul National University Korean 1A (Bài 1 Standard Seed) ────
// ─── Persistence ─────────────────────────────────
let dataStore;
function dataNotice(message) {
  let box = $("dataNotice");
  if (!box) {
    box = document.createElement("div");
    box.id = "dataNotice";
    box.className = "data-notice";
    box.setAttribute("role", "alert");
    document.querySelector(".main-content").prepend(box);
  }
  box.textContent = message;
}
function load() {
  dataStore = KLAStore.create(
    localStorage,
    window.CURRICULUM_DATA || window.DEFAULT_CURRICULUM || { stages: [] },
  );
  try {
    db = dataStore.read();
    if (typeof window !== "undefined") window.db = db;
    initStreak();
  } catch (e) {
    db = KLAStore.validate({ stages: [] });
    if (typeof window !== "undefined") window.db = db;
    dataNotice(
      "Chưa thể đọc/lưu dữ liệu: " +
        e.message +
        " Dữ liệu gốc được giữ nguyên. Vào Cài đặt để xuất dữ liệu gốc hoặc khôi phục.",
    );
  }
  updateMistakesBadge();
}
function save() {
  try {
    window.TabSync?.assertWritable();
    dataStore.save(db);
    window.Journey?.checkpoint();
    $("dataNotice")?.remove();
  } catch (e) {
    if (e.code === "STALE_DATA" || e.code === "READ_ONLY_TAB") {
      window.TabSync?.showConflict(e.message);
      return false;
    }
    const old = dataStore.lastGood();
    if (old) window.db = db = old;
    dataNotice(
      "Không lưu được thay đổi: " +
        e.message +
        " Hãy xuất dữ liệu trước khi giải phóng dung lượng.",
    );
    return false;
  }
  badge();
  updateStreakBadge();
  return true;
}
function replaceData(next, reason) {
  try {
    window.TabSync?.assertWritable();
    const valid = dataStore.replace(next, reason);
    window.db = db = valid;
    nav = { sid: null, bid: null };
    ctx = null;
    closeAll();
    $("dataNotice")?.remove();
    render();
    badge();
    updateStreakBadge();
    window.NoliXP?.render();
    return true;
  } catch (e) {
    dataNotice("Không thay thế dữ liệu: " + e.message);
    return false;
  }
}

// ─── Close All Modals ────────────────────────────
function closeAll() {
  window.NoliInfiniteStream?.close();
  window.NoliSync?.closeSyncModal?.();
  window.NoliGamification?.closeWardrobeModal?.();
  window.NoliWorkbook?.closeReview?.();
  window.NoliHangulLab?.close?.();
  if (window.KoreanVoice) window.KoreanVoice.stop();
  window.KoreanAI?.close();
  closeRolePlayModal();
  closeStudyModal();
  document
    .querySelectorAll(".modal")
    .forEach((m) => m.classList.remove("active"));
}

// ─── Top-level Navigation ────────────────────────
// ─── Web Audio Haptic Sound Settings (Item 3) ────────────────────
function initSoundToggle() {
  const isEnabled = window.KoreanSound ? window.KoreanSound.enabled : true;
  updateSoundToggleBtn(isEnabled);
}

function toggleSoundFX() {
  if (window.KoreanSound) {
    const enabled = window.KoreanSound.toggle();
    updateSoundToggleBtn(enabled);
    if (enabled) window.KoreanSound.playCorrect();
  }
}

function updateSoundToggleBtn(enabled) {
  const btn = $("soundToggleBtn");
  if (!btn) return;
  btn.textContent = enabled ? "🔊 Bật" : "🔇 Tắt";
  btn.classList.toggle("active", enabled);
}

// ─── Sentence Anatomy Settings & Toggle ──────────────────────────
function initAnatomySetting() {
  const enabled = localStorage.getItem("kla_anatomy_enabled") === "true";
  window.anatomyEnabled = enabled;
  applyAnatomyState(enabled);
}

function toggleAnatomy() {
  window.anatomyEnabled = !window.anatomyEnabled;
  localStorage.setItem("kla_anatomy_enabled", String(window.anatomyEnabled));
  applyAnatomyState(window.anatomyEnabled);
}

function applyAnatomyState(enabled) {
  document.body.classList.toggle("hide-anatomy", !enabled);
  const btnInput = $("btnToggleAnatomy");
  const btnSetting = $("anatomySettingBtn");
  if (btnInput) btnInput.classList.toggle("active", enabled);
  if (btnSetting) {
    btnSetting.textContent = enabled ? "🧩 Bật" : "Ẩn";
    btnSetting.classList.toggle("active", enabled);
  }
}

let activeNativeAudioTrack = null;

// ─── Interactive Role-play Dialogue Partner Engine ───────────────────
