/* Per-item review complements the existing lesson rating. */
window.ItemReviews = (() => {
  let active = null,
    revealed = false;
  const itemExists = (i) =>
    lesson(i.sid, i.bid, i.lid)?.items.some(
      (x) => (i.itemId ? x.id === i.itemId : x.korean === i.korean && x.vi === i.vi),
    );
  const dueItems = () =>
    Object.entries(db.itemReviews || {})
      .filter(([, i]) => itemExists(i) && i.dueAt <= Date.now())
      .sort((a, b) => b[1].lapses - a[1].lapses || a[1].dueAt - b[1].dueAt);

  function uniqueSource(records, source) {
    const matches = records.filter(r => cleanKoreanStr(r.korean) === cleanKoreanStr(source.korean)
      && (!(source.lessonId || source.lid) || (r.lessonId || r.lid) === (source.lessonId || source.lid))
      && (!source.itemId || !r.itemId || r.itemId === source.itemId));
    return matches.length === 1 ? matches[0] : null;
  }
  function syncMistakeOutcome(item, rating) {
    if (!db?.mistakes || !item?.korean) return;
    const m = uniqueSource(db.mistakes, item);
    if (!m) return;
    if (rating === "again") {
      m.correctStreak = 0;
    } else if (rating === "good" || rating === "easy") {
      m.correctStreak = Math.min(2, (m.correctStreak || 0) + 1);
    }
    window.updateMistakesBadge?.();
    window.badge?.();
  }

  function syncFromMistake(mistake, isCorrect) {
    if (!db || !mistake?.korean) return;
    db.itemReviews ||= {};
    const selected = uniqueSource(Object.values(db.itemReviews), mistake);
    if (!selected) return;
    const found = Object.entries(db.itemReviews).find(([,rec]) => rec === selected);
    if (found) {
      const [key, rec] = found;
      db.itemReviews[key] = KLAScheduler.recordItem(rec, rec, isCorrect ? "good" : "again");
    }
  }

  function fromRecall(ex, l) {
    if (!ctx) return;
    const ko = ex.koreanAudio || ex.correct;
    const item = l.items.find((i) => i.korean === ko);
    if (!item) return;
    db.itemReviews ||= {};
    const key = KLAScheduler.itemKey(ctx.sid, ctx.bid, l.id, item);
    const previous = db.itemReviews[key];
    if (previous?.lastReviewedAt && Date.now() - previous.lastReviewedAt < 600000) return;
    const rating = ex.state === "correct" ? "good" : "again";
    db.itemReviews[key] = KLAScheduler.recordItem(
      db.itemReviews[key],
      { ...ctx, itemId: item.id, korean: item.korean, vi: item.vi },
      rating,
    );
    syncMistakeOutcome(db.itemReviews[key], rating);
  }

  function render() {
    const box = $("itemReviewSection");
    if (!box) return;
    const list = dueItems();
    if (active && !list.some(([key]) => key === active)) active = null;
    box.replaceChildren();

    const h = document.createElement("h3");
    h.textContent = "Ôn từng mục · " + list.length + " đến hạn";
    box.append(h);

    if (!list.length) {
      const p = document.createElement("p");
      p.textContent =
        "Lịch ôn từng mục được tạo khi bạn trả lời Recall hoặc Dòng chảy vô tận. Mục thường sai sẽ được ưu tiên.";
      box.append(p);
      return;
    }

    if (!active) {
      const actions = document.createElement("div");
      actions.className = "item-review-actions";
      const b = document.createElement("button");
      b.className = "btn btn-primary";
      b.textContent = "Ôn mục cần nhớ";
      b.onclick = () => {
        active = list[0][0];
        revealed = false;
        render();
      };
      actions.append(b);

      if (window.NoliInfiniteStream) {
        const flowBtn = document.createElement("button");
        flowBtn.type = "button";
        flowBtn.className = "btn btn-secondary";
        flowBtn.textContent = "⚡ Lướt ôn nhanh bằng Dòng chảy";
        flowBtn.onclick = () => window.NoliInfiniteStream.open({ mode: "global" });
        actions.append(flowBtn);
      }

      box.append(actions);
      return;
    }

    const item = db.itemReviews[active];
    const prompt = document.createElement("p");
    prompt.className = "item-review-prompt";
    prompt.textContent = item.vi || "Nhớ lại câu tiếng Hàn";
    box.append(prompt);

    const aRow = document.createElement("div");
    aRow.className = "item-review-answer-row";
    const a = document.createElement("p");
    a.className = "item-review-answer";
    a.textContent = revealed
      ? item.korean
      : "Hãy nhớ lại hoặc nghe âm thanh trước khi xem đáp án.";
    aRow.append(a);

    const speakBtn = document.createElement("button");
    speakBtn.type = "button";
    speakBtn.className = "study-action-btn";
    speakBtn.setAttribute("data-speak", item.korean);
    speakBtn.title = "Nghe phát âm";
    speakBtn.textContent = "🔊";
    aRow.append(speakBtn);
    box.append(aRow);

    if (revealed && window.KoreanAnatomy && /\s/.test(item.korean)) {
      const ana = document.createElement("div");
      ana.innerHTML = window.KoreanAnatomy.renderHtml(item.korean, {}, true);
      box.append(ana);
    }

    if (!revealed) {
      const show = document.createElement("button");
      show.className = "btn btn-secondary";
      show.textContent = "Xem đáp án";
      show.onclick = () => {
        revealed = true;
        render();
      };
      box.append(show);
      return;
    }

    const controls = document.createElement("div");
    controls.className = "item-review-controls";
    for (const [rating, label] of [
      ["again", "Quên · 10 phút"],
      ["hard", "Khó"],
      ["good", "Nhớ"],
      ["easy", "Dễ"],
    ]) {
      const b = document.createElement("button");
      b.className = "btn btn-secondary";
      b.textContent = label;
      b.onclick = () => {
        db.itemReviews[active] = KLAScheduler.recordItem(item, item, rating);
        syncMistakeOutcome(item, rating);
        recordDailyStreak();
        if (!save()) return;
        window.badge?.();
        window.renderMistakesView?.();
        active = null;
        revealed = false;
        render();
      };
      controls.append(b);
    }
    box.append(controls);
  }

  return { fromRecall, render, dueItems, syncFromMistake };
})();
