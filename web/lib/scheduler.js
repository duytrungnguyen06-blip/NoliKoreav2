/**
 * NoliKorea V6 — Scheduler & Learning SRS Algorithm
 * Thuật toán tính toán ngày ôn tập Spaced Repetition (SRS), chuỗi ngày học và điểm kinh nghiệm (XP).
 * Hàm thuần túy (Pure Functions) — dễ dàng kiểm thử không phụ thuộc DOM hay thời gian thực.
 */

/**
 * Trả về chuỗi ngày YYYY-MM-DD theo múi giờ địa phương
 * @param {Date} [d=new Date()]
 * @returns {string}
 */
export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Kiểm tra xem bài học đã đến hạn ôn tập hay chưa
 * @param {object} l - Thông tin bài học
 * @param {number} [now=Date.now()]
 * @returns {boolean}
 */
export const due = (l, now = Date.now()) =>
  !!(
    l.studied &&
    l.nextReview &&
    (l.nextReviewAt
      ? Date.parse(l.nextReviewAt) <= now
      : l.nextReview <= localDate(new Date(now)))
  );

/**
 * Lên lịch ôn tập tiếp theo cho bài học theo đánh giá của người học
 * @param {object} l - Bài học hiện tại
 * @param {'again'|'hard'|'good'|'easy'} rating - Mức độ nhớ
 * @param {number} [now=Date.now()]
 * @returns {object} Cập nhật trạng thái bài học
 */
export function schedule(l, rating, now = Date.now()) {
  if (!["again", "hard", "good", "easy"].includes(rating)) {
    throw new Error("Đánh giá không hợp lệ");
  }

  const level =
    rating === "again" ? Math.max(0, (l.level || 0) - 1) : (l.level || 0) + 1;
  const next = new Date(now);

  if (rating === "again") {
    next.setTime(now + 600000); // 10 phút
  } else {
    const daysMultiplier = { hard: 1, good: 3, easy: 7 }[rating];
    next.setDate(next.getDate() + daysMultiplier * Math.max(1, level));
  }

  return {
    level,
    studied: true,
    lastStudied: localDate(new Date(now)),
    nextReview: localDate(next),
    nextReviewAt: rating === "again" ? next.toISOString() : null,
    inProgress: false,
    lastCompletedAt: now,
    session: null,
  };
}

/**
 * Cập nhật chuỗi ngày học liên tục (Daily Streak)
 * @param {object} previous - Trạng thái streak trước đó
 * @param {number} [now=Date.now()]
 * @returns {object} Trạng thái streak mới
 */
export function streak(previous, now = Date.now()) {
  const today = localDate(new Date(now));
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  const yesterday = localDate(y);

  const old = previous || { count: 0, history: [] };

  return {
    count:
      old.lastDate === today
        ? old.count
        : old.lastDate === yesterday
          ? old.count + 1
          : 1,
    lastDate: today,
    history: [...new Set([...(old.history || []), today])],
  };
}

/**
 * Tạo khóa định danh duy nhất cho từng mục học
 * @param {string} sid 
 * @param {string} bid 
 * @param {string} lid 
 * @param {object} item 
 * @returns {string} JSON key
 */
export const itemKey = (sid, bid, lid, item) =>
  JSON.stringify(
    item.id || item.itemId
      ? [sid, bid, lid, item.id || item.itemId]
      : [sid, bid, lid, item.korean, item.vi || ""]
  );

/**
 * Lên lịch ôn tập chi tiết cho từng từ/câu đơn lẻ (Item-level SRS)
 * @param {object} old - Bản ghi ôn tập cũ
 * @param {object} itemInfo - Thông tin mục học
 * @param {'again'|'hard'|'good'|'easy'} rating 
 * @param {number} [now=Date.now()]
 * @returns {object}
 */
export function recordItem(
  old,
  { sid, bid, lid, korean, vi, id, itemId },
  rating,
  now = Date.now()
) {
  const level = rating === "again" ? 0 : Math.min(8, (old?.level || 0) + 1);
  const daysMultiplier = { hard: 1, good: 3, easy: 7 }[rating] || 1;
  const minutes = rating === "again" ? 10 : daysMultiplier * 1440 * Math.max(1, level);

  return {
    ...(id || itemId ? { itemId: id || itemId } : {}),
    sid,
    bid,
    lid,
    korean,
    vi: vi || "",
    level,
    lapses: (old?.lapses || 0) + (rating === "again" ? 1 : 0),
    dueAt: now + minutes * 60000,
    lastReviewedAt: now,
  };
}

/**
 * Tính điểm XP thưởng cho các hoạt động học (Đơn giản - Gamification V6)
 * @param {'lesson_complete'|'recall_correct'|'streak_bonus'} activity 
 * @param {number} [param=1] 
 * @returns {number} Số XP nhận được
 */
export function calculateXP(activity, param = 1) {
  switch (activity) {
    case 'lesson_complete':
      return 50;
    case 'recall_correct':
      return 10;
    case 'streak_bonus':
      return Math.min(100, param * 10); // Thưởng theo streak (tối đa 100 XP)
    default:
      return 5;
  }
}

// Giữ tương thích UMD/Global nếu cần
if (typeof window !== 'undefined') {
  window.KLAScheduler = { localDate, due, schedule, streak, itemKey, recordItem, calculateXP };
}
