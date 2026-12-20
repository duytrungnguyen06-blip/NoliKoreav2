/* KLA v4.1 reviews.js */
function showReviewRating() {
  if (!ctx || !lesson(ctx.sid, ctx.bid, ctx.lid)?.items?.length) {
    alert("Bài này chưa có nội dung để hoàn thành.");
    return;
  }
  if ($("reviewRating")) $("reviewRating").classList.remove("hidden");
  window.SeoulUI?.completion();

  if (window.KoreanSound) window.KoreanSound.playFanfare();

  if (!ctx) return;
  const l = lesson(ctx.sid, ctx.bid, ctx.lid);
  const curLevel = l?.level || 0;

  function formatForecastDate(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    return `${day}/${month}`;
  }

  const now = Date.now();
  const msDay = 86400000;
  function forecastDays(rating) {
    const next = window.KLAScheduler?.schedule?.(l, rating, now);
    if (next?.nextReview) {
      const targetMs = Date.parse(next.nextReview);
      if (Number.isFinite(targetMs)) {
        return Math.max(1, Math.round((targetMs - now) / msDay));
      }
    }
    const mult = Math.max(1, curLevel + 1);
    return rating === "easy" ? 7 * mult : rating === "good" ? 3 * mult : mult;
  }

  const dHard = forecastDays("hard");
  const dGood = forecastDays("good");
  const dEasy = forecastDays("easy");

  if ($("rateTimeAgain"))
    $("rateTimeAgain").textContent =
      "10 phút · " +
      new Date(now + 600000).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
  if ($("rateTimeHard"))
    $("rateTimeHard").textContent =
      `${dHard} ngày · ${formatForecastDate(dHard)}`;
  if ($("rateTimeGood"))
    $("rateTimeGood").textContent =
      `${dGood} ngày · ${formatForecastDate(dGood)}`;
  if ($("rateTimeEasy"))
    $("rateTimeEasy").textContent =
      `${dEasy} ngày · ${formatForecastDate(dEasy)}`;
}

function rateLesson(rating) {
  if (!ctx) return;
  const l = lesson(ctx.sid, ctx.bid, ctx.lid);
  if (!l) return;

  StudySession.ensure("recall"); StudySession.ensure("production");
  if (!KoreanRecall.stats.total && !KoreanProduction.exercises.some(e=>e.evaluation)) { alert("Hãy trả lời ít nhất một bài luyện trước khi ghi nhận kết quả. Bản đọc của bạn vẫn được giữ."); return; }
  Object.assign(l, KLAScheduler.schedule(l, rating));
  // Record daily streak
  recordDailyStreak();

  // Award lesson completion XP (accessory unlocks checked automatically inside NoliXP.add)
  window.NoliXP?.add?.(50, `Hoàn thành bài học: ${l.title || "Seoul 1A"}`);

  if (!save()) return;
  closeStudyModal();
  render();
}

// ═══════════════════════════════════════════════════
//  UNIFIED REVIEW & MISTAKES HUB (V8)
// ═══════════════════════════════════════════════════

function renderReviewUnifiedHero(dueLessons, dueItemsCount) {
  const hero = $("reviewUnifiedHero");
  if (!hero) return;
  const activeMistakes = (db.mistakes || []).filter((m) => (m.correctStreak || 0) < 2).length;
  const workbook = window.NoliToday?.pending() || [];
  const totalWork = dueLessons.length + dueItemsCount + activeMistakes;
  hero.innerHTML = `
    <div class="unified-hero-card">
      <div class="unified-hero-info">
        <div class="unified-hero-title">Tổng quan ôn tập</div>
        <div class="unified-hero-meta">
          <span>📓 <b>${activeMistakes + workbook.length}</b> lỗi cần sửa</span>
          <span>🧩 <b>${dueItemsCount}</b> mục đến hạn</span>
          <span>📚 <b>${dueLessons.length}</b> bài cần ôn</span>
        </div>
      </div>
      <button type="button" class="btn btn-primary unified-hero-cta" onclick="window.NoliInfiniteStream?.open({ mode: ${activeMistakes} ? 'mistakes' : 'global' })">
        ${totalWork ? "Luyện nhanh" : "Ôn tự do"}
      </button>
    </div>`;
}

function renderReview() {
  ItemReviews.render();
  const dueItems = due();
  const itemDueCount = window.ItemReviews?.dueItems?.().length || 0;
  const pendingWorkbook = window.NoliToday?.pending().length || 0;
  const emptySession = !dueItems.length && !itemDueCount && !pendingWorkbook && !db.mistakes.length;
  $("reviewView").classList.toggle("no-work", emptySession);
  renderReviewUnifiedHero(dueItems, itemDueCount);
  const container = $("reviewList");
  const empty = $("reviewEmpty");

  if (dueItems.length === 0) {
    container.innerHTML = "";
    empty.classList.toggle("hidden", !emptySession);
    return;
  }

  empty.classList.add("hidden");
  let html = "";

  dueItems.forEach((l) => {
    const items = l.items || [];
    const preview =
      items.length > 0
        ? items
            .slice(0, 2)
            .map((it) => it.korean)
            .filter(Boolean)
            .join(" · ")
        : "";

    html += `
        <div class="lesson-card due" onclick="openStudyModal('${l.sid}','${l.bid}','${l.id}')">
            <div class="lesson-card-header">
                <span class="lesson-status due">⏰ Cần ôn</span>
                <button type="button" class="lesson-quick-btn flow" onclick="event.stopPropagation();openStudyModal('${l.sid}','${l.bid}','${l.id}');switchStudyTab('recall')">🧠 Vào Recall</button>
            </div>
            <div class="lesson-card-title">${esc(l.title)}</div>
            <div class="lesson-card-preview">${esc(preview)}</div>
            <div class="lesson-card-footer">
                <span class="lesson-review-date">Lần cuối: ${l.lastStudied || "—"}</span>
                <span class="lesson-review-date">${items.length} mục · Lv.${l.level || 0}${l.stability ? ` · S:${l.stability}d` : ""}</span>
            </div>
        </div>`;
  });

  container.innerHTML = html;
}
