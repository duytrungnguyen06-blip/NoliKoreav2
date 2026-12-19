(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KLAScheduler = api;
})(globalThis, () => {
  const localDate = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const due = (l, now = Date.now()) =>
    !!(
      l.studied &&
      l.nextReview &&
      (l.nextReviewAt
        ? Date.parse(l.nextReviewAt) <= now
        : l.nextReview <= localDate(new Date(now)))
    );
  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }
  function inferStability(old) {
    if (old && typeof old.stability === "number" && old.stability > 0)
      return old.stability;
    const lv = old?.level || 0;
    return lv <= 0 ? 0.5 : Math.min(180, Math.pow(2, lv - 1) * 3);
  }
  function inferDifficulty(old) {
    if (old && typeof old.difficulty === "number" && old.difficulty > 0)
      return clamp(old.difficulty, 1, 10);
    return clamp(5 + (old?.lapses || 0) * 0.6, 1, 10);
  }
  function computeFsrsStep(old, rating, isItem = false) {
    const prevS = inferStability(old);
    const prevD = inferDifficulty(old);
    const prevL = old?.level || 0;
    if (rating === "again") {
      return {
        level: isItem ? 0 : Math.max(0, prevL - 1),
        difficulty: +clamp(prevD + 1.1, 1, 10).toFixed(2),
        stability: +Math.max(0.25, prevS * 0.35).toFixed(2),
        minutes: 10,
      };
    }
    const level = isItem ? Math.min(8, prevL + 1) : prevL + 1;
    const deltaD = { hard: 0.35, good: -0.15, easy: -0.5 }[rating] ?? 0;
    const difficulty = +clamp(prevD + deltaD, 1, 10).toFixed(2);
    const factor =
      rating === "hard"
        ? 1.35
        : rating === "easy"
          ? 2.2 + (10 - difficulty) * 0.1
          : 1.65 + (10 - difficulty) * 0.08;
    const baseMin = rating === "hard" ? 1 : rating === "easy" ? 7 : 3;
    const nextS =
      prevS < 1
        ? baseMin
        : Math.max(prevS + 1, prevS * factor);
    const stability = +clamp(nextS, 0.5, 180).toFixed(2);
    const days = clamp(Math.round(stability), 1, 180);
    return { level, difficulty, stability, minutes: days * 1440, days };
  }
  function retrievability(record, now = Date.now()) {
    const stab = inferStability(record);
    const last = record?.lastReviewedAt || record?.lastCompletedAt;
    if (!last || !stab) return record?.studied || record?.level ? 0.5 : 0;
    const elapsedDays = Math.max(0, (now - last) / 86400000);
    return +(Math.pow(1 + elapsedDays / (9 * stab), -1)).toFixed(3);
  }
  function schedule(l, rating, now = Date.now()) {
    if (!["again", "hard", "good", "easy"].includes(rating))
      throw Error("Đánh giá không hợp lệ");
    const step = computeFsrsStep(l, rating, false);
    const next = new Date(now);
    if (rating === "again") next.setTime(now + step.minutes * 60000);
    else next.setDate(next.getDate() + step.days);
    return {
      level: step.level,
      stability: step.stability,
      difficulty: step.difficulty,
      studied: true,
      lastStudied: localDate(new Date(now)),
      nextReview: localDate(next),
      nextReviewAt: rating === "again" ? next.toISOString() : null,
      inProgress: false,
      lastCompletedAt: now,
      session: null,
    };
  }
  function streak(previous, now = Date.now()) {
    const today = localDate(new Date(now)),
      y = new Date(now);
    y.setDate(y.getDate() - 1);
    const old = previous || { count: 0, history: [] };
    return {
      count:
        old.lastDate === today
          ? old.count
          : old.lastDate === localDate(y)
            ? old.count + 1
            : 1,
      lastDate: today,
      history: [...new Set([...(old.history || []), today])],
    };
  }
  const itemKey = (sid, bid, lid, item) =>
    JSON.stringify(item.id||item.itemId?[sid,bid,lid,item.id||item.itemId]:[sid,bid,lid,item.korean,item.vi||""]);
  function recordItem(
    old,
    { sid, bid, lid, korean, vi, id, itemId },
    rating,
    now = Date.now(),
  ) {
    const step = computeFsrsStep(old, rating, true);
    return {
      ...(id||itemId?{itemId:id||itemId}:{}),
      sid,
      bid,
      lid,
      korean,
      vi: vi || "",
      level: step.level,
      stability: step.stability,
      difficulty: step.difficulty,
      lapses: (old?.lapses || 0) + (rating === "again" ? 1 : 0),
      dueAt: now + step.minutes * 60000,
      lastReviewedAt: now,
    };
  }
  return { localDate, due, schedule, streak, itemKey, recordItem, retrievability };
});
