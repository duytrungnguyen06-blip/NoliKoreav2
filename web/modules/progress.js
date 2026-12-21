/* KLA v4.1 progress.js */
function renderProgress() {
  renderStreakHabitCard();
  window.Journey?.render();
  document.getElementById("dailyStats")?.remove();

  const totalLessons = db.stages.reduce(
    (a, s) =>
      a +
      s.books.reduce(
        (b, k) => b + k.lessons.filter((l) => l.items?.length).length,
        0,
      ),
    0,
  );
  const studiedLessons = db.stages.reduce(
    (a, s) =>
      a +
      s.books.reduce(
        (b, k) =>
          b + k.lessons.filter((l) => l.items?.length && l.studied).length,
        0,
      ),
    0,
  );
  const totalItems = db.stages.reduce(
    (a, s) =>
      a +
      s.books.reduce(
        (b, k) => b + k.lessons.reduce((c, l) => c + (l.items || []).length, 0),
        0,
      ),
    0,
  );
  const masteredItems = Object.values(db.itemReviews || {}).filter(
    (r) => r && ((r.level || 0) >= 2 || (r.stability || 0) >= 5),
  ).length;
  const activeMistakes = (db.mistakes || []).filter((m) => (m.correctStreak || 0) < 2).length + (window.NoliToday?.pending().length || 0);
  const dueCount = due().length;
  const totalXP = typeof db.xp === "number" ? db.xp : 0;

  $("statsGrid").innerHTML = `
    <div class="stat-card">
        <div class="stat-card-value">${studiedLessons}<span class="compact-text-45">/${totalLessons}</span></div>
        <div class="stat-card-label">Bài 1A đã học</div>
    </div>
    <div class="stat-card">
        <div class="stat-card-value">${masteredItems}<span class="compact-text-45">/${totalItems}</span></div>
        <div class="stat-card-label">Mục nhớ vững (SRS)</div>
    </div>
    <div class="stat-card">
        <div class="stat-card-value" style="color:${activeMistakes ? "var(--danger)" : "var(--success)"}">${activeMistakes}</div>
        <div class="stat-card-label">Lỗi cần khắc phục</div>
    </div>
    <div class="stat-card">
        <div class="stat-card-value" style="color:${dueCount ? "var(--warning)" : "var(--success)"}">${dueCount}</div>
        <div class="stat-card-label">Bài cần ôn hôm nay</div>
    </div>
    <div class="stat-card">
        <div class="stat-card-value">${totalItems}</div>
        <div class="stat-card-label">Tổng mục học liệu</div>
    </div>
    <div class="stat-card">
        <div class="stat-card-value" style="color:var(--warning)">⚡ ${totalXP.toLocaleString()}</div>
        <div class="stat-card-label">Tổng điểm XP</div>
    </div>`;

  renderNoliProfileAndSkills(totalLessons, studiedLessons, totalItems, masteredItems, activeMistakes, dueCount);

  let details = "";
  db.stages.forEach((s) => {
    const total = s.books.reduce(
      (a, b) => a + b.lessons.filter((l) => l.items?.length).length,
      0,
    );
    const studied = s.books.reduce(
      (a, b) =>
        a + b.lessons.filter((l) => l.items?.length && l.studied).length,
      0,
    );
    const pct = total ? Math.round((studied / total) * 100) : 0;

    details += `
        <div class="progress-stage-item">
            <div class="progress-stage-name">${esc(s.name)}</div>
            <div class="progress-bar-row">
                <div class="progress-bar">
                    <div class="progress-fill" style="width:${pct}%"></div>
                </div>
                <span class="progress-pct">${studied}/${total} · ${pct}%</span>
            </div>
        </div>`;
  });

  if (!details) {
    details =
      '<p class="padded-panel-46">Chưa có dữ liệu. Hãy thêm giáo trình và bắt đầu học!</p>';
  }

  $("progressDetails").innerHTML = details;
}

// ═══════════════════════════════════════════════════
//  DAILY STREAK & HABIT TRACKER (Trục 2)
// ═══════════════════════════════════════════════════

function initStreak() {
  if (!db.streak) {
    db.streak = { count: 0, lastDate: null, history: [] };
  }
  const t = today();
  const y = yesterday();
  // If last date studied was before yesterday, reset streak to 0
  if (
    db.streak.lastDate &&
    db.streak.lastDate !== t &&
    db.streak.lastDate !== y
  ) {
    db.streak.count = 0;
  }
  updateStreakBadge();
}

function recordDailyStreak() {
  db.streak = KLAScheduler.streak(db.streak);
  updateStreakBadge();
}

function updateStreakBadge() {
  const countEl = $("headerStreakCount");
  const badgeEl = $("headerStreak");
  if (!countEl || !badgeEl) return;
  const count = db.streak?.count || 0;
  countEl.textContent = count;
  badgeEl.classList.toggle("has-streak", count > 0);
}

function showStreakTab() {
  document.querySelector('.nav-btn[data-view="progress"]')?.click();
  setTimeout(() => {
    $("streakTrackerCard")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, 100);
}

function renderStreakHabitCard() {
  const card = $("streakTrackerCard");
  if (!card) return;
  const streak = db.streak || { count: 0, lastDate: null, history: [] };
  const hist = new Set(streak.history || []);
  const t = today();

  // Calculate Monday of the current week
  const now = new Date();
  const currentDay = now.getDay(); // 0: Sun, 1: Mon, ...
  const diffToMon = (currentDay === 0 ? -6 : 1) - currentDay;
  const mon = new Date(now);
  mon.setDate(now.getDate() + diffToMon);

  const dayNames = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  let weekHtml = "";

  for (let i = 0; i < 7; i++) {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    const dStr = localDate(d);
    const isStudied = hist.has(dStr);
    const isToday = dStr === t;
    const dayNum = d.getDate();

    weekHtml += `
            <div class="streak-day-col ${isStudied ? "studied" : ""} ${isToday ? "today" : ""}">
                <span class="streak-day-name">${dayNames[i]}</span>
                <div class="streak-day-circle">
                    ${isStudied ? "🔥" : dayNum}
                </div>
                <span class="streak-day-dot"></span>
            </div>
        `;
  }

  card.innerHTML = `
        <div class="streak-card-top">
            <div class="streak-card-info">
                <div class="streak-card-flame">🔥</div>
                <div>
                    <div class="streak-card-number">${streak.count || 0} <span class="streak-card-unit">ngày liên tiếp</span></div>
                    <div class="streak-card-sub">${streak.lastDate === t ? "✅ Hôm nay bạn đã duy trì chuỗi học tập!" : "Chưa học hôm nay — hãy hoàn thành một phiên học hoặc lượt ôn để giữ chuỗi!"}</div>
                </div>
            </div>
            <div class="streak-total-record">
                <span class="streak-rec-label">Tổng ngày đã học:</span>
                <span class="streak-rec-value">${hist.size} ngày</span>
            </div>
        </div>
        <div class="streak-week-row">
            ${weekHtml}
        </div>
    `;
}

function renderNoliProfileAndSkills(
  totalLessons,
  studiedLessons,
  totalItems,
  masteredItems,
  activeMistakes,
  dueCount,
) {
  const hero = $("progressNoliHero");
  const skillsBox = $("progressSkillBars");
  const totalXP = typeof db.xp === "number" ? db.xp : 0;

  if (hero) {
    const stage = window.NoliGamification?.getCurrentStage?.(totalXP) || {
      title: "Noli Shiba",
      icon: "🐶",
      desc: "Bạn đồng hành chinh phục Seoul 1A",
    };
    const acc = window.NoliGamification?.getEquippedAccessory?.() || {
      icon: "🧣",
      name: "Khăn Quàng Đỏ",
    };
    const nextAction =
      activeMistakes > 0
        ? {
            label: `🔧 Sửa ${activeMistakes} lỗi đang chờ`,
            onclick: "window.SeoulUI.navigate('review');document.getElementById('mistakesView').scrollIntoView()",
          }
        : dueCount > 0
          ? {
              label: `⏰ Ôn ${dueCount} bài đến hạn ngay`,
              onclick: "window.SeoulUI?.navigate?.('review')",
            }
          : {
              label: "🎧 Nghe thấm & Ôn nhẹ nhàng 5 phút",
              onclick: "window.NoliInfiniteStream?.open({filter:'immersion'})",
            };

    const avatarHtml = window.NoliGamification?.renderAvatarHTML
      ? window.NoliGamification.renderAvatarHTML(56)
      : `<img src="./assets/noli-shiba.webp" class="noli-shiba" alt="Noli Shiba" width="56" height="56"><span class="progress-noli-acc" title="${esc(acc.name)}">${esc(acc.icon)}</span>`;

    hero.innerHTML = `
      <div class="progress-noli-card">
        <div class="progress-noli-left">
          <div class="progress-noli-avatar-wrap" onclick="NoliGamification?.openWardrobeModal()" style="cursor:pointer;" title="Nhấn để đổi đồ Noli">
            ${avatarHtml}
          </div>
          <div>
            <div class="progress-noli-stage">${esc(stage.icon)} <b>${esc(stage.title)}</b> · Đang đeo: ${esc(acc.icon)} ${esc(acc.name)}</div>
            <div class="progress-noli-desc">${esc(stage.desc)}</div>
          </div>
        </div>
        <div class="progress-noli-actions">
          <button type="button" class="btn btn-secondary btn-sm" onclick="NoliGamification?.openWardrobeModal()">🎒 Tủ đồ Noli</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="${nextAction.onclick}">${esc(nextAction.label)}</button>
        </div>
      </div>`;
  }

  const goals = $("milestones");
  if (goals && window.NoliGamification) {
    const {STAGES, ACCESSORIES, getCurrentStage, getEquippedLoadout} = NoliGamification;
    const level = getCurrentStage(totalXP);
    const next = STAGES.find(s => s.minXP > totalXP);
    const unlocked = ACCESSORIES.filter(a => a.minXP <= totalXP);
    const reward = ACCESSORIES.filter(a => a.minXP > totalXP).sort((a,b)=>a.minXP-b.minXP)[0];
    const equipped = new Set(Object.values(getEquippedLoadout()));
    const daily = new Set(db.streak?.history || []);
    const days = Array.from({length:7},(_,i)=>{
      const d=new Date();
      d.setDate(d.getDate()-i);
      return daily.has(KLAScheduler.localDate(d));
    }).filter(Boolean).length;
    goals.innerHTML = `
      <section class="growth9">
        <div><strong>Cấp ${level.level} · ${totalXP.toLocaleString('vi-VN')} XP</strong>
        <span>${days}/7 ngày gần nhất có học</span></div>
        <progress aria-label="Tiến độ cấp Noli" value="${next ? totalXP-level.minXP : 1}" max="${next ? next.minXP-level.minXP : 1}"></progress>
        <p>${next ? 'Còn '+(next.minXP-totalXP)+' XP để lên '+esc(next.title) : 'Đã đạt cấp cao nhất'}</p>
        <details><summary>Phụ kiện đã mở · ${unlocked.length}/${ACCESSORIES.length}</summary>
        <div class="unlocked9">${unlocked.map(a=>'<span>'+esc(a.name)+(equipped.has(a.id)?' · Đang dùng':'')+'</span>').join('')}</div>
        <button class="btn btn-secondary" onclick="NoliGamification.openWardrobeModal()">Thử phối đồ</button></details>
        <p>${reward ? 'Tiếp theo · '+esc(reward.name)+' sau '+(reward.minXP-totalXP)+' XP' : 'Đã mở toàn bộ phụ kiện'}</p>
      </section>`;
  }
  if (skillsBox) {
    const lessons = (db.stages || []).flatMap((s) =>
      (s.books || []).flatMap((b) => (b.lessons || []).filter((l) => l.items?.length)),
    );
    const activeSessions = lessons.filter((l) => l.session || l.studied);
    const recallCorrect = activeSessions.reduce((n, l) => n + (l.session?.recall?.stats?.correct || (l.studied ? 8 : 0)), 0);
    const recallTotal = activeSessions.reduce((n, l) => n + (l.session?.recall?.stats?.total || (l.studied ? 10 : 0)), 0);
    const prodDone = lessons.reduce(
      (n, l) => n + (l.session?.production?.exercises?.filter((e) => e.evaluation).length || (l.studied ? 3 : 0)),
      0,
    );

    const vocabPct = totalItems ? Math.min(100, Math.round(((masteredItems + studiedLessons * 8) / totalItems) * 100)) : 0;
    const grammarPct = totalLessons ? Math.min(100, Math.round((studiedLessons / totalLessons) * 75 + (recallTotal ? (recallCorrect / recallTotal) * 25 : 0))) : 0;
    const listenPct = totalLessons ? Math.min(100, Math.round(((studiedLessons + (db.streak?.count || 0) * 0.4) / totalLessons) * 100)) : 0;
    const speakPct = totalLessons ? Math.min(100, Math.round((prodDone / Math.max(1, totalLessons * 4)) * 100)) : 0;

    const rows = [
      { label: "📖 Từ vựng & Nhớ vững", pct: vocabPct, cls: "skill-vocab" },
      { label: "🎧 Nghe & Biến âm", pct: listenPct, cls: "skill-listen" },
      { label: "📐 Ngữ pháp SNU 1A", pct: grammarPct, cls: "skill-grammar" },
      { label: "🎙️ Nói & Phản xạ câu", pct: speakPct, cls: "skill-speak" },
    ];
    skillsBox.innerHTML = `
      <div class="progress-skills-card">
        <h3>📊 Bản đồ 4 kỹ năng Seoul 1A</h3>
        <div class="skills-bars-grid">
          ${rows
            .map(
              (r) => `
            <div class="skill-bar-row">
              <div class="skill-bar-top"><span>${esc(r.label)}</span><b>${r.pct}%</b></div>
              <div class="progress-bar"><div class="progress-fill ${r.cls}" style="width:${r.pct}%"></div></div>
            </div>`,
            )
            .join("")}
        </div>
      </div>`;
  }
}
