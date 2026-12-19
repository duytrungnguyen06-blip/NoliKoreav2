/* KLA v6 mistakes.js — Smart Mistake Notebook (오답노트) */
function findSourceItemForMistake(m) {
  if (!m || !db || !Array.isArray(db.stages)) return null;
  const targetClean = cleanKoreanStr(m.korean);
  let fallback = null;
  for (const s of db.stages) {
    for (const b of s.books || []) {
      for (const l of b.lessons || []) {
        const matchLesson = m.lessonId && l.id === m.lessonId;
        for (const it of l.items || []) {
          if (!it.korean) continue;
          if (it.korean === m.korean || cleanKoreanStr(it.korean) === targetClean) {
            if (matchLesson) return it;
            if (!m.lessonId) fallback = fallback === null ? it : false;
          }
        }
      }
    }
  }
  return fallback || null;
}

function isMistakeAnswerMatch(userInput, m) {
  const userNorm = cleanKoreanStr(userInput);
  if (!userNorm || !m || !m.korean) return false;

  const candidates = new Set([m.korean]);
  const sourceItem = findSourceItemForMistake(m);
  if (sourceItem?.acceptedAnswers) {
    sourceItem.acceptedAnswers.forEach((a) => {
      if (a) candidates.add(a);
    });
  }

  // Smart parsing for parenthetical notes like "무엇 (뭐)" or "일 (1)" and "/" variants
  if (m.korean.includes("(")) {
    const outside = m.korean.replace(/\s*\([^)]*\)/g, "").trim();
    if (outside) candidates.add(outside);
    const insideMatches = m.korean.match(/\(([^)]+)\)/g) || [];
    insideMatches.forEach((part) => {
      const inner = part.slice(1, -1).trim();
      if (/[가-힣]/.test(inner)) candidates.add(inner);
    });
  }
  if (m.korean.includes("/")) {
    m.korean.split("/").forEach((part) => {
      const p = part.trim();
      if (/[가-힣]/.test(p)) candidates.add(p);
    });
  }

  // Expand polite pronoun variants if KLALearning is available
  const expanded = new Set(candidates);
  if (window.KLALearning?.variants) {
    candidates.forEach((c) => {
      window.KLALearning.variants(c).forEach((v) => expanded.add(v));
    });
  }

  for (const cand of expanded) {
    if (cleanKoreanStr(cand) === userNorm) return true;
  }
  return false;
}

function recordMistake({ korean, vi, reason, lessonTitle, lessonId }) {
  if (!korean) return;
  if (!db.mistakes) db.mistakes = [];

  const cleanK = cleanKoreanStr(korean);
  const existingIdx = db.mistakes.findIndex(
    (m) => (m.lessonId || null) === (lessonId || null) && cleanKoreanStr(m.korean) === cleanK,
  );

  if (existingIdx !== -1) {
    const existing = db.mistakes[existingIdx];
    existing.correctStreak = 0;
    existing.failedCount = (existing.failedCount || 1) + 1;
    existing.lastFailed = today();
    if (reason) existing.reason = reason;
    if (vi && !existing.vi) existing.vi = vi.trim();
    if (existingIdx > 0) {
      db.mistakes.splice(existingIdx, 1);
      db.mistakes.unshift(existing);
    }
  } else {
    db.mistakes.unshift({
      id: uid(),
      korean: korean.trim(),
      vi: (vi || "").trim(),
      reason: reason || "Luyện tập",
      lessonTitle: lessonTitle || "Bài học",
      lessonId: lessonId || null,
      correctStreak: 0,
      failedCount: 1,
      addedAt: today(),
      lastFailed: today(),
    });
  }

  save();
  updateMistakesBadge();
  window.badge?.();
}
window.recordMistake = recordMistake;

function updateMistakesBadge() {
  const active = (db.mistakes || []).filter((m) => (m.correctStreak || 0) < 2);
  const el = $("mistakesBadge");
  if (el) {
    if (el.textContent !== String(active.length + (window.NoliToday?.pending().length || 0)))
      el.textContent = active.length + (window.NoliToday?.pending().length || 0);
    el.classList.toggle("visible", Number(el.textContent) > 0);
  }
}

let mistakeStatusFilter = "all"; // 'all' | 'active' | 'graduated'
let mistakeLessonFilter = "all";

function setMistakeStatusFilter(val) {
  mistakeStatusFilter = val || "all";
  renderMistakesView();
}

function setMistakeLessonFilter(val) {
  mistakeLessonFilter = val || "all";
  renderMistakesView();
}

function updateMistakesToolbar() {
  const mistakes = db.mistakes || [];
  const activeCount = mistakes.filter((m) => (m.correctStreak || 0) < 2).length;
  const graduatedCount = mistakes.length - activeCount;
  const btn = document.querySelector(
    '#mistakesView button[onclick="clearGraduatedMistakes()"]',
  );
  if (btn) {
    btn.textContent =
      graduatedCount > 0
        ? `🧹 Xóa câu đã tốt nghiệp (${graduatedCount})`
        : "🧹 Xóa câu đã tốt nghiệp";
    btn.disabled = graduatedCount === 0;
  }

  const actionsWrap = document.querySelector("#mistakesView .inline-actions");
  if (actionsWrap) {
    let rescueBtn = $("btnRescueMistakesStream");
    if (!rescueBtn) {
      rescueBtn = document.createElement("button");
      rescueBtn.type = "button";
      rescueBtn.id = "btnRescueMistakesStream";
      rescueBtn.className = "button-small btn btn-primary mistake-rescue-btn";
      rescueBtn.onclick = () => window.NoliInfiniteStream?.open({ mode: "mistakes" });
      actionsWrap.prepend(rescueBtn);
    }
    rescueBtn.textContent =
      activeCount > 0 ? `⚡ Cứu hộ nhanh (${activeCount} câu)` : "⚡ Cứu hộ nhanh";
    rescueBtn.disabled = activeCount === 0;
  }
}

function renderMistakesFilterBar(mistakes) {
  let bar = $("mistakesFilterBar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "mistakesFilterBar";
    bar.className = "mistake-filter-bar";
    $("mistakesList")?.before(bar);
  }
  if (!mistakes.length) {
    bar.classList.add("hidden");
    bar.innerHTML = "";
    return;
  }
  bar.classList.remove("hidden");

  const activeCount = mistakes.filter((m) => (m.correctStreak || 0) < 2).length;
  const gradCount = mistakes.length - activeCount;
  const lessonOptions = [];
  const seenLessons = new Set();
  mistakes.forEach((m) => {
    const key = m.lessonId || m.lessonTitle || "";
    if (key && !seenLessons.has(key)) {
      seenLessons.add(key);
      lessonOptions.push({ key, label: m.lessonTitle || key });
    }
  });

  bar.innerHTML = `
    <div class="mistake-status-pills">
      <button type="button" class="mistake-filter-pill ${mistakeStatusFilter === "all" ? "active" : ""}" onclick="setMistakeStatusFilter('all')">Tất cả (${mistakes.length})</button>
      <button type="button" class="mistake-filter-pill ${mistakeStatusFilter === "active" ? "active" : ""}" onclick="setMistakeStatusFilter('active')">Cần sửa (${activeCount})</button>
      <button type="button" class="mistake-filter-pill ${mistakeStatusFilter === "graduated" ? "active" : ""}" onclick="setMistakeStatusFilter('graduated')">🎓 Tốt nghiệp (${gradCount})</button>
    </div>
    ${
      lessonOptions.length > 1
        ? `<select class="mistake-lesson-select" aria-label="Lọc theo bài học" onchange="setMistakeLessonFilter(this.value)">
            <option value="all" ${mistakeLessonFilter === "all" ? "selected" : ""}>Tất cả các bài</option>
            ${lessonOptions.map((o) => `<option value="${esc(o.key)}" ${mistakeLessonFilter === o.key ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
          </select>`
        : ""
    }
  `;
}

function renderMistakesView() {
  const list = $("mistakesList");
  const empty = $("mistakesEmpty");
  if (!list || !empty) return;

  updateMistakesToolbar();

  const allMistakes = db.mistakes || [];
  renderMistakesFilterBar(allMistakes);

  if (allMistakes.length === 0) {
    list.innerHTML = "";
    empty.classList.toggle("hidden", !!window.NoliToday?.pending().length);
    return;
  }

  const mistakes = allMistakes.filter((m) => {
    const streak = m.correctStreak || 0;
    if (mistakeStatusFilter === "active" && streak >= 2) return false;
    if (mistakeStatusFilter === "graduated" && streak < 2) return false;
    if (mistakeLessonFilter !== "all") {
      const key = m.lessonId || m.lessonTitle || "";
      if (key !== mistakeLessonFilter) return false;
    }
    return true;
  });

  if (mistakes.length === 0) {
    empty.classList.add("hidden");
    list.innerHTML = `<div class="padded-panel-71 empty-state"><p>Không có mục nào khớp bộ lọc hiện tại.</p></div>`;
    return;
  }

  empty.classList.add("hidden");
  let html = "";

  mistakes.forEach((m) => {
    const korSafe = esc(m.korean);
    const streak = m.correctStreak || 0;
    const isGraduated = streak >= 2;
    const failCount = m.failedCount || 1;
    const anatomyHtml =
      window.KoreanAnatomy && /\s/.test(m.korean.trim())
        ? window.KoreanAnatomy.renderHtml(m.korean, {}, true)
        : "";

    html += `
        <div class="mistake-card ${isGraduated ? "graduated" : ""}" id="mistakeCard_${m.id}">
            <div class="mistake-card-header">
                <div class="mistake-header-badges">
                    <div class="mistake-reason-badge">${isGraduated ? "🎓" : "⚠️"} ${esc(m.reason || "Cần ôn luyện")}</div>
                    ${failCount > 1 ? `<span class="mistake-fail-badge">Sai ${failCount} lần</span>` : ""}
                </div>
                <div class="mistake-lesson-source">${esc(m.lessonTitle || "Bài học")}</div>
            </div>

            <div class="mistake-korean-row">
                <div class="mistake-korean-text">${esc(m.korean)}</div>
                <div class="mistake-actions">
                    <button type="button" class="study-action-btn" data-speak="${korSafe}" title="Nghe phát âm">🔊</button>
                    <button type="button" class="study-action-btn" data-practice="${korSafe}" data-feedback="mistakeVoice_${m.id}" title="Luyện nói">🎙️</button>
                    <button type="button" class="icon-btn danger" onclick="deleteMistake('${m.id}')" title="Xóa khỏi sổ">✕</button>
                </div>
            </div>

            ${anatomyHtml}

            ${m.vi ? `<div class="mistake-vi-text">${esc(m.vi)}</div>` : ""}
            <div class="speech-feedback" id="mistakeVoice_${m.id}"></div>

            <div class="mistake-card-footer">
                <div class="mistake-streak-wrap">
                    <span class="mistake-streak-label">Tiến trình sửa lỗi:</span>
                    <div class="mistake-streak-pills">
                        <span class="streak-step ${streak >= 1 ? "done" : ""}">1</span>
                        <span class="streak-step ${streak >= 2 ? "done" : ""}">2</span>
                    </div>
                    <span class="mistake-streak-status">
                        ${isGraduated ? "🎓 Đã tốt nghiệp!" : streak === 1 ? "⚡ Đúng 1/2 lần — còn 1 lần!" : "Chưa khắc phục"}
                    </span>
                </div>

                <button type="button" class="btn btn-secondary btn-retest" onclick="openMistakeRetest('${m.id}')">
                    ${isGraduated ? "🔄 Luyện lại" : "✍️ Thử thách sửa lỗi"}
                </button>
            </div>

            <div class="mistake-test-box hidden" id="testBox_${m.id}">
                <div class="mistake-test-prompt">한국어로 다시 써 보세요 (Nhập lại câu tiếng Hàn chính xác):</div>
                <div class="mistake-test-input-row">
                    <input type="text" class="mistake-test-input" id="testInput_${m.id}" placeholder="Gõ tiếng Hàn vào đây..." autocomplete="off" onkeydown="if(event.key==='Enter'){event.preventDefault();submitMistakeTest('${m.id}');}">
                    <button type="button" class="vk-quick-btn" onclick="if(window.KoreanKeyboard){const inp=document.getElementById('testInput_${m.id}');window.KoreanKeyboard.activeTarget=inp;inp?.focus();window.KoreanKeyboard.toggle();}" title="Bật bàn phím ảo">⌨️</button>
                    <button type="button" class="btn btn-primary" onclick="submitMistakeTest('${m.id}')">Kiểm tra</button>
                </div>
                <div class="mistake-test-feedback" id="testFb_${m.id}"></div>
            </div>
        </div>`;
  });

  list.innerHTML = html;
}

function updateMistakeCardUI(m, closeBox = false) {
  const card = $(`mistakeCard_${m.id}`);
  if (!card) return;
  const streak = m.correctStreak || 0;
  const isGraduated = streak >= 2;

  card.classList.toggle("graduated", isGraduated);

  const badge = card.querySelector(".mistake-reason-badge");
  if (badge) {
    badge.textContent = `${isGraduated ? "🎓" : "⚠️"} ${m.reason || "Cần ôn luyện"}`;
  }

  const steps = card.querySelectorAll(".streak-step");
  if (steps[0]) steps[0].classList.toggle("done", streak >= 1);
  if (steps[1]) steps[1].classList.toggle("done", streak >= 2);

  const statusEl = card.querySelector(".mistake-streak-status");
  if (statusEl) {
    statusEl.textContent = isGraduated
      ? "🎓 Đã tốt nghiệp!"
      : streak === 1
        ? "⚡ Đúng 1/2 lần — còn 1 lần!"
        : "Chưa khắc phục";
  }

  const retestBtn = card.querySelector(".btn-retest");
  if (retestBtn) {
    retestBtn.textContent = isGraduated ? "🔄 Luyện lại" : "✍️ Thử thách sửa lỗi";
  }

  if (closeBox) {
    const box = $(`testBox_${m.id}`);
    if (box) box.classList.add("hidden");
  }

  updateMistakesToolbar();
}

const submittedMistakes = new Set();
function openMistakeRetest(id) {
  submittedMistakes.delete(id);
  const box = $(`testBox_${id}`);
  if (!box) return;
  box.classList.toggle("hidden");
  if (!box.classList.contains("hidden")) {
    const input = $(`testInput_${id}`);
    const fb = $(`testFb_${id}`);
    if (fb) fb.innerHTML = "";
    if (input) {
      input.value = "";
      input.focus();
      if (window.KoreanKeyboard && window.KoreanKeyboard.isOpen()) {
        window.KoreanKeyboard.activeTarget = input;
      }
    }
  }
}

function submitMistakeTest(id) {
  if (submittedMistakes.has(id)) return;
  const m = (db.mistakes || []).find((x) => x.id === id);
  if (!m) return;
  const input = $(`testInput_${id}`);
  const fb = $(`testFb_${id}`);
  if (!input || !fb) return;

  const userVal = cleanKoreanStr(input.value);
  if (!userVal) {
    fb.innerHTML = `<span class="colored-text-70">⚠️ Hãy nhập câu tiếng Hàn trước khi kiểm tra.</span>`;
    input.focus();
    return;
  }

  const isCorrect = isMistakeAnswerMatch(input.value, m);
  const previousStreak = m.correctStreak;

  if (isCorrect) {
    submittedMistakes.add(id);
    m.correctStreak = (m.correctStreak || 0) + 1;
    window.ItemReviews?.syncFromMistake?.(m, true);
    if (!save()) {
      m.correctStreak = previousStreak;
      submittedMistakes.delete(id);
      return;
    }
    window.badge?.();
    if (window.KoreanSound) {
      if (m.correctStreak >= 2) window.KoreanSound.playFanfare();
      else window.KoreanSound.playCorrect();
    }
    if (window.NoliXP) {
      const graduated = m.correctStreak >= 2;
      window.NoliXP.add(
        graduated ? 15 : 10,
        graduated ? "Tốt nghiệp lỗi sai" : "Sửa lỗi thành công",
      );
    }
    fb.innerHTML = `<span class="colored-text-47">🎉 완벽해요! Bạn đã gõ hoàn toàn chính xác.</span>`;
    updateMistakeCardUI(m, false);
    setTimeout(() => {
      if (
        db.mistakes?.includes(m) &&
        $("reviewView")?.classList.contains("active")
      ) {
        updateMistakeCardUI(m, true);
      }
    }, 1200);
  } else {
    m.correctStreak = 0;
    window.ItemReviews?.syncFromMistake?.(m, false);
    if (!save()) {
      m.correctStreak = previousStreak;
      return;
    }
    window.badge?.();
    if (window.KoreanSound) window.KoreanSound.playIncorrect();
    updateMistakeCardUI(m, false);
    const diff = window.KLALearning?.jamoDiff
      ? window.KLALearning.jamoDiff(input.value, String(m.korean || "").split("/")[0].replace(/\s*\([^)]*\)/g, "").trim())
      : null;
    const summaryText = diff?.summary ? ` (${esc(diff.summary)})` : "";
    fb.innerHTML = `<span class="colored-text-48">아깝네요! 철자를 다시 확인해 보세요.${summaryText}</span>`;
  }
}

function deleteMistake(id) {
  if (!db.mistakes) return;
  db.mistakes = db.mistakes.filter((m) => m.id !== id);
  save();
  updateMistakesBadge();
  window.badge?.();
  renderMistakesView();
}

function clearGraduatedMistakes() {
  if (!db.mistakes) return;
  const countBefore = db.mistakes.length;
  db.mistakes = db.mistakes.filter((m) => (m.correctStreak || 0) < 2);
  const removed = countBefore - db.mistakes.length;
  save();
  updateMistakesBadge();
  window.badge?.();
  renderMistakesView();
  if (removed > 0) alert(`🧹 Đã dọn dẹp ${removed} câu đã tốt nghiệp khỏi sổ!`);
  else
    alert("Chưa có câu nào đạt trạng thái tốt nghiệp (đúng 2 lần liên tiếp).");
}
