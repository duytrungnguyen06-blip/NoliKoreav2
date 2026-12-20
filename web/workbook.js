/**
 * NoliKorea V11 — Minimalist Seoul 1A Workbook Hub
 * - Tab 1: Nghe Hangul Bài 0 (Tracks 02–10)
 * - Tab 2: Nói phản xạ Bài 1–8 (Tracks 11,12,15,16,19,20,23,24)
 * - Tab 3: 4 Đề Ôn tập tổng hợp (Tracks 13–14,17–18,21–22,25–26)
 */
window.NoliWorkbook = (() => {
  'use strict';

  const AUDIO_EVENT_BOUND = { done: false };
  const PATTERN_LESSONS = [
    { lid: 'l_snu1a_01', short: 'Bài 1', name: 'Bài 1 · Chào hỏi' },
    { lid: 'b1a_l2', short: 'Bài 2', name: 'Bài 2 · Đồ vật' },
    { lid: 'b1a_l3', short: 'Bài 3', name: 'Bài 3 · Hoạt động' },
    { lid: 'b1a_l4', short: 'Bài 4', name: 'Bài 4 · Địa điểm' },
    { lid: 'b1a_l5', short: 'Bài 5', name: 'Bài 5 · Thời gian' },
    { lid: 'b1a_l6', short: 'Bài 6', name: 'Bài 6 · Mua sắm' },
    { lid: 'b1a_l7', short: 'Bài 7', name: 'Bài 7 · Thời tiết' },
    { lid: 'b1a_l8', short: 'Bài 8', name: 'Bài 8 · Rủ rê' },
  ];
  const HANGUL_LABELS = {
    h1: 'Phần 1 · Cơ bản',
    h2: 'Phần 2 · Bật hơi & Căng',
    h3: 'Phần 3 · Âm cuối',
  };
  const REVIEW_LABELS = {
    r1: 'Đề 1 · Bài 1–2',
    r2: 'Đề 2 · Bài 3–4',
    r3: 'Đề 3 · Bài 5–6',
    r4: 'Đề 4 · Bài 7–8',
  };

  const state = {
    hubSection: 'hangul', // 'hangul' | 'pattern' | 'review'
    hangulUnit: 'h1',
    hangulTrackIdx: 0,
    hangulScriptOpen: false,
    hangulOx: {},
    hangulChoice: {},
    patternLessonId: 'l_snu1a_01',
    patternMode: 'focus', // 'focus' | 'list'
    patternIdx: {},
    patternRevealed: {},
    reviewId: 'r1',
    reviewTab: 'listening', // 'pron' | 'listening' | 'contrast' | 'reading'
    showLisHints: true,
    showAllScripts: false,
    scriptOpen: {},
    activeAudioFile: null,
  };

  // Always resolve the current state after restore, import or a tab refresh.
  const saved = new Proxy({}, {
    get: (_,key) => db.workbook[key],
    set: (_,key,value) => { db.workbook[key] = value; return true; }
  });
  function saveState() {
    if (!save()) return false;
    window.NoliToday?.render();
    return true;
  }
  function grade(rid, tab, num, ok) {
    const key = [rid,tab,num].join(':');
    const prev = saved.errors[key];
    if (!ok) {
      saved.errors[key] = {count:(prev?.count || 0)+1, streak:0, due:Date.now()+600000};
    } else if (prev && prev.streak < 2 && (!prev.streak || prev.due <= Date.now())) {
      prev.streak++;
      prev.due = Date.now()+86400000;
    }
    return saveState();
  }
  function retry(key) {
    const [rid,tab] = key.split(':');
    if (!saved.errors[key]) return;
    // Hide the old answer for this attempt without erasing the stored result.
    openReview(rid,tab);
    const card = document.getElementById('wb9-'+key);
    if (!card) return;
    card.querySelectorAll('.correct,.wrong,.correct-hint').forEach(el=>el.classList.remove('correct','wrong','correct-hint'));
    card.querySelector('.wb-text-fb')?.remove();
    const input = card.querySelector('input');
    if (input) input.value = '';
    card.tabIndex = -1;
    card.focus({preventScroll:true});
    requestAnimationFrame(()=>card.scrollIntoView({block:'center'}));
  }

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normKo(s) {
    if (window.KLALearning?.normalize) return window.KLALearning.normalize(s);
    return String(s || '').normalize('NFC').replace(/[\s.,?!~·:;'"()\[\]{}]+/g, '').trim();
  }

  function grantXPOnce(key, amount, label) {
    if (saved.xpAwarded[key]) return;
    saved.xpAwarded[key] = true;
    if (!saveState()) return;
    window.NoliXP?.add?.(amount, label);
  }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  let loop = null;
  function loopSegment(btn) {
    const player = window.KoreanVoice?.nativeAudio;
    const file = btn.closest('.wb-audio-box').dataset.file;
    if (!player || player.currentTrack !== file) return;
    const now = player.getCurrentTime();
    if (!loop || loop.file !== file) loop = {file, start:now};
    else if (loop.end != null) loop = null;
    else if (now >= loop.start + 0.5) {
      loop.end = now;
      player.seek(loop.start);
    } else {
      btn.textContent = 'B sau A ≥ 0,5s';
      return;
    }
    syncAudioDom();
  }
  function syncAudioBox(box, ev = 'sync') {
    const player = window.KoreanVoice?.nativeAudio;
    if (!box || !player) return;
    const file = box.dataset.file;
    const isCurrent = player.currentTrack === file;
    const loopBtn = box.querySelector('.wb-loop');
    if (loopBtn) {
      loopBtn.disabled = !isCurrent;
      const segment = isCurrent && loop?.file === file ? loop : null;
      loopBtn.textContent = !segment ? 'Đặt A' : segment.end == null ? 'Đặt B' : 'Tắt lặp';
      loopBtn.title = segment ? 'Từ ' + fmtTime(segment.start) + (segment.end == null ? '' : ' đến ' + fmtTime(segment.end)) : 'Phát audio rồi chọn đầu đoạn lặp';
    }
    const playBtn = box.querySelector('.wb-play-btn');
    const curEl = box.querySelector('.wb-cur-time');
    const durEl = box.querySelector('.wb-dur-time');
    const seekEl = box.querySelector('.wb-seek-bar');
    const spd = player.getSpeed() || 1.0;

    box.querySelectorAll('.wb-speed-btn').forEach((sb) => {
      const r = parseFloat(sb.dataset.speed);
      sb.classList.toggle('active', Math.abs(r - spd) < 0.08);
    });
    if (playBtn) {
      playBtn.textContent = isCurrent && player.isPlaying ? '⏸ Tạm dừng' : '▶ Phát';
    }
    if (isCurrent) {
      const c = player.getCurrentTime();
      const d = player.getDuration();
      if (curEl) curEl.textContent = fmtTime(c);
      if (durEl && d > 0) durEl.textContent = fmtTime(d);
      if (seekEl && d > 0) seekEl.value = String((c / d) * 100);
    } else if (ev === 'play') {
      if (curEl) curEl.textContent = '00:00';
      if (seekEl) seekEl.value = '0';
    }
  }

  function syncAudioDom(root = document) {
    root.querySelectorAll('.wb-audio-box').forEach((box) => syncAudioBox(box, 'sync'));
  }

  function preserveScroll(scrollEl, renderFn) {
    const top = scrollEl ? scrollEl.scrollTop : 0;
    renderFn();
    syncAudioDom(scrollEl || document);
    if (scrollEl) scrollEl.scrollTop = top;
  }

  function bindAudioListener() {
    if (AUDIO_EVENT_BOUND.done || !window.KoreanVoice?.nativeAudio) return;
    AUDIO_EVENT_BOUND.done = true;
    const player = window.KoreanVoice.nativeAudio;
    player.onChange((ev) => {
      if (loop?.end != null && player.currentTrack === loop.file && player.isPlaying &&
          player.getCurrentTime() >= loop.end) player.seek(loop.start);
      document.querySelectorAll('.wb-audio-box').forEach((box) => syncAudioBox(box, ev));
    });
  }

  function playFile(file) {
    bindAudioListener();
    if (loop?.file !== file) loop = null;
    state.activeAudioFile = file;
    const player = window.KoreanVoice?.nativeAudio;
    if (!player) return;
    window.NoliShadowing?.stopPlayback?.();
    if (player.currentTrack === file && player.isPlaying) {
      player.pause();
    } else {
      player.playTrack(file);
    }
  }

  function stopFile() {
    loop = null;
    const player = window.KoreanVoice?.nativeAudio;
    if (player && state.activeAudioFile && player.currentTrack === state.activeAudioFile) {
      player.stop();
    }
    state.activeAudioFile = null;
  }

  function skipFile(file, delta) {
    const player = window.KoreanVoice?.nativeAudio;
    if (player && player.currentTrack === file) player.skip(delta);
  }

  function seekFile(file, pct) {
    const player = window.KoreanVoice?.nativeAudio;
    if (player && player.currentTrack === file && player.getDuration()) {
      player.seek((parseFloat(pct) / 100) * player.getDuration());
    }
  }

  function setSpeed(speed) {
    bindAudioListener();
    const player = window.KoreanVoice?.nativeAudio;
    if (player) player.setSpeed(speed);
    document.querySelectorAll('.wb-speed-btn').forEach((b) => {
      b.classList.toggle('active', Math.abs(parseFloat(b.dataset.speed) - speed) < 0.08);
    });
  }

  function renderAudioBar(file, title, meta) {
    bindAudioListener();
    const player = window.KoreanVoice?.nativeAudio;
    const isThis = player && player.currentTrack === file;
    const playing = !!(isThis && player.isPlaying);
    const spd = player?.getSpeed?.() || 1.0;
    const cur = isThis ? fmtTime(player.getCurrentTime()) : '00:00';
    const dur = isThis && player.getDuration() > 0 ? fmtTime(player.getDuration()) : meta || '00:00';
    const pct = isThis && player.getDuration() > 0 ? (player.getCurrentTime() / player.getDuration()) * 100 : 0;

    return `
      <div class="wb-audio-box" data-file="${esc(file)}">
        <div class="wb-audio-top">
          <div class="wb-audio-label">
            <span class="wb-audio-tag">🎧 Workbook Audio</span>
            <b>${esc(title)}</b>
          </div>
          <div class="wb-speed-group">
            <button type="button" class="wb-loop" onclick="NoliWorkbook.loopSegment(this)">Đặt A</button>
            ${[0.5, 0.75, 1.0, 1.25].map((r) => `<button type="button" class="wb-speed-btn ${Math.abs(spd - r) < 0.08 ? 'active' : ''}" data-speed="${r}" onclick="NoliWorkbook.setSpeed(${r})">${r}x</button>`).join('')}
          </div>
        </div>
        <div class="wb-audio-ctrl-row">
          <button type="button" class="btn btn-primary btn-sm wb-play-btn" onclick="NoliWorkbook.playFile('${esc(file)}')">${playing ? '⏸ Tạm dừng' : '▶ Phát'}</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="NoliWorkbook.skipFile('${esc(file)}', -5)" title="Lùi 5 giây">⏪ 5s</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="NoliWorkbook.skipFile('${esc(file)}', 5)" title="Tới 5 giây">5s ⏩</button>
          <span class="wb-cur-time">${cur}</span>
          <input type="range" class="wb-seek-bar" min="0" max="100" step="0.1" value="${pct.toFixed(1)}" aria-label="Tua âm thanh" oninput="NoliWorkbook.seekFile('${esc(file)}', this.value)">
          <span class="wb-dur-time">${dur}</span>
        </div>
      </div>`;
  }

  // ══════════════════════════════════════════════════════════════════
  //  TRỤC 1: HANGUL WORKBOOK LISTENING (Tracks 02–10)
  // ══════════════════════════════════════════════════════════════════
  function renderHangulPanel(container) {
    if (!container) return;
    const units = window.WORKBOOK_HANGUL || [];
    if (!units.length) {
      container.innerHTML = '<p class="text-muted">Chưa nạp dữ liệu Hangul Workbook.</p>';
      return;
    }
    const unit = units.find((u) => u.id === state.hangulUnit) || units[0];
    state.hangulUnit = unit.id;
    const idx = Math.min(state.hangulTrackIdx || 0, unit.tracks.length - 1);
    const trk = unit.tracks[idx];

    const oxHtml = trk.oxQuestions?.length
      ? `
        <div class="wb-sec-card">
          <div class="wb-sec-head">1. Nghe và chọn ○ (Đúng) hoặc × (Sai)</div>
          <div class="wb-ox-grid">
            ${trk.oxQuestions
              .map((q, qIdx) => {
                const key = `${trk.track}_ox_${qIdx}`;
                const picked = state.hangulOx[key];
                const ok = picked === q.answer;
                return `
                  <div class="wb-ox-item ${picked ? (ok ? 'ok' : 'err') : ''}">
                    <button type="button" class="wb-ox-word" data-speak="${esc(q.shown)}" title="Nghe thử '${esc(q.shown)}'">${esc(q.shown)} 🔊</button>
                    <div class="wb-ox-btns">
                      ${['○', '×'].map((sym) => `<button type="button" class="wb-mini-opt ${picked === sym ? (ok ? 'correct' : 'wrong') : ''} ${picked && sym === q.answer && !ok ? 'correct-hint' : ''}" onclick="NoliWorkbook.answerHangulOx(${trk.track}, ${qIdx}, '${sym}')">${sym}</button>`).join('')}
                    </div>
                    ${picked ? `<small class="wb-ox-note">Audio: <b>${esc(q.heard)}</b></small>` : ''}
                  </div>`;
              })
              .join('')}
          </div>
        </div>`
      : '';

    const chHtml = trk.choiceQuestions?.length
      ? `
        <div class="wb-sec-card">
          <div class="wb-sec-head">2. Nghe và chọn âm / từ đúng (${trk.choiceQuestions.length} câu)</div>
          <div class="wb-pair-list">
            ${trk.choiceQuestions
              .map((q, qIdx) => {
                const key = `${trk.track}_ch_${qIdx}`;
                const picked = state.hangulChoice[key];
                const answered = picked !== undefined;
                return `
                  <div class="wb-pair-row">
                    <span class="wb-q-num">${qIdx + 1})</span>
                    <div class="wb-pair-opts">
                      ${q.options
                        .map((opt, oIdx) => {
                          let cls = 'wb-choice-chip';
                          if (answered) {
                            if (oIdx === q.answer) cls += ' correct';
                            else if (oIdx === picked) cls += ' wrong';
                          }
                          return `<button type="button" class="${cls}" onclick="NoliWorkbook.answerHangulChoice(${trk.track}, ${qIdx}, ${oIdx})">${oIdx === 0 ? '①' : '②'} ${esc(opt)}</button>`;
                        })
                        .join('')}
                    </div>
                    ${answered ? `<button type="button" class="study-action-btn sm" data-speak="${esc(q.options[q.answer])}" title="Nghe từ đúng">🔊</button>` : ''}
                  </div>`;
              })
              .join('')}
          </div>
        </div>`
      : '';

    const chainHtml = trk.wordChain?.length
      ? `
        <div class="wb-sec-card">
          <div class="wb-sec-head">🎯 Chuỗi từ luyện nghe &amp; dò theo băng (${trk.wordChain.length} từ)</div>
          <div class="wb-word-chain">
            ${trk.wordChain.map((w, wIdx) => `<button type="button" class="wb-chain-chip" data-speak="${esc(w)}" title="Nghe từ '${esc(w)}'"><span>${wIdx + 1}.</span> ${esc(w)} 🔊</button>`).join('<span class="wb-chain-arrow">→</span>')}
          </div>
        </div>`
      : '';

    preserveScroll(container, () => {
      container.innerHTML = `
        <div class="wb-hangul-wrap">
          <div class="wb-unit-pills">
            ${units.map((u) => `<button type="button" class="wb-pill-btn ${u.id === unit.id ? 'active' : ''}" onclick="NoliWorkbook.selectHangulUnit('${u.id}')">${esc(HANGUL_LABELS[u.id] || u.id)}</button>`).join('')}
          </div>
          <div class="wb-track-pills">
            ${unit.tracks.map((t, i) => `<button type="button" class="wb-track-chip ${i === idx ? 'active' : ''}" onclick="NoliWorkbook.selectHangulTrack(${i})">Track ${String(t.track).padStart(2, '0')} <small>(${esc(t.duration)})</small></button>`).join('')}
          </div>
          <div class="wb-track-title-line"><b>${esc(trk.label)}</b> · <span class="text-muted">${esc(trk.page)}</span></div>
          ${renderAudioBar(trk.file, `Track ${String(trk.track).padStart(2, '0')} (${trk.page})`, trk.duration)}
          ${chainHtml}
          ${oxHtml}
          ${chHtml}
          <details class="wb-script-details" ${state.hangulScriptOpen ? 'open' : ''} ontoggle="NoliWorkbook.setHangulScriptOpen(this.open)">
            <summary>📜 Xem lời băng &amp; Đáp án (${esc(trk.page)})</summary>
            <div class="wb-script-lines">
              ${(trk.scriptLines || []).map((ln) => `<div class="wb-script-line">${esc(ln)}</div>`).join('')}
            </div>
          </details>
        </div>`;
    });
  }

  function refreshHangulHost() {
    const hubOpen = document.getElementById('workbookReviewModal')?.classList.contains('active') && state.hubSection === 'hangul';
    const body = hubOpen ? document.getElementById('wbReviewBody') : document.getElementById('hangulLabBody');
    if (body) renderHangulPanel(body);
  }

  function setHangulScriptOpen(flag) {
    state.hangulScriptOpen = !!flag;
  }

  function selectHangulUnit(uid) {
    state.hangulUnit = uid;
    state.hangulTrackIdx = 0;
    refreshHangulHost();
  }

  function selectHangulTrack(idx) {
    state.hangulTrackIdx = idx;
    refreshHangulHost();
  }

  function answerHangulOx(trackNo, qIdx, sym) {
    const units = window.WORKBOOK_HANGUL || [];
    let q = null;
    for (const u of units) {
      const t = u.tracks.find((x) => x.track === trackNo);
      if (t) { q = t.oxQuestions?.[qIdx]; break; }
    }
    if (!q) return;
    state.hangulOx[`${trackNo}_ox_${qIdx}`] = sym;
    const ok = sym === q.answer;
    if (ok) {
      window.KoreanSound?.playCorrect?.();
      grantXPOnce(`h_ox_${trackNo}_${qIdx}`, 3, 'Nghe Hangul Workbook');
    } else {
      window.KoreanSound?.playIncorrect?.();
    }
    refreshHangulHost();
  }

  function answerHangulChoice(trackNo, qIdx, optIdx) {
    const units = window.WORKBOOK_HANGUL || [];
    let q = null;
    for (const u of units) {
      const t = u.tracks.find((x) => x.track === trackNo);
      if (t) { q = t.choiceQuestions?.[qIdx]; break; }
    }
    if (!q) return;
    state.hangulChoice[`${trackNo}_ch_${qIdx}`] = optIdx;
    const ok = optIdx === q.answer;
    if (ok) {
      window.KoreanSound?.playCorrect?.();
      grantXPOnce(`h_ch_${trackNo}_${qIdx}`, 3, 'Nghe phân biệt Hangul WB');
    } else {
      window.KoreanSound?.playIncorrect?.();
    }
    refreshHangulHost();
  }

  // ══════════════════════════════════════════════════════════════════
  //  TRỤC 2: LESSON PATTERN PRACTICE (Tracks 11,12,15,16,19,20,23,24)
  // ══════════════════════════════════════════════════════════════════
  function getFlatDrills(pat) {
    const out = [];
    (pat?.groups || []).forEach((g, gIdx) => {
      (g.drills || []).forEach((d, dIdx) => {
        out.push({
          key: `${gIdx}_${dIdx}`,
          groupName: g.name,
          modelT: g.modelT,
          modelS: g.modelS,
          ...d,
        });
      });
    });
    return out;
  }

  function renderDrillCard(lid, item, idx, total) {
    const doneKey = `${lid}_${item.key}`;
    const isDone = !!saved.patternsDone[doneKey];
    const isRevealed = !!state.patternRevealed[doneKey] || isDone;
    const phonetic = window.NoliShadowing?.phoneticHint?.(item.s) || '';
    const canRec = !!window.NoliShadowing?.isRecorderSupported?.();
    const recUrl = window.NoliShadowing?.getRecordingUrl?.(`wb_pat_${doneKey}`) || '';
    const recBlock = recUrl
      ? `
        <div class="wb-rec-status" id="wbRecStatus_${esc(doneKey)}">
          <div class="wb-ab-row">
            <audio controls src="${esc(recUrl)}" style="height:30px;max-width:220px;"></audio>
            <button type="button" class="btn btn-secondary btn-xs" data-speak="${esc(item.s)}">🔊 Nghe chuẩn S</button>
          </div>
        </div>`
      : `<div class="wb-rec-status hidden" id="wbRecStatus_${esc(doneKey)}"></div>`;

    return `
      <div class="wb-drill-card ${isDone ? 'done' : ''}">
        <div class="wb-drill-meta">
          <span class="wb-drill-badge">${esc(item.groupName)}</span>
          <span class="wb-drill-step">Câu ${idx + 1}/${total}</span>
        </div>
        <div class="wb-model-box">
          <small>Mẫu:</small> <span>Khi nghe <b>${esc(item.modelT)}</b> → Nói <b>${esc(item.modelS)}</b></span>
        </div>
        <div class="wb-cue-box">
          <div class="wb-cue-head">
            <span class="wb-speaker-pill">Băng hỏi</span>
            <button type="button" class="study-action-btn sm" data-speak="${esc(item.t)}" title="Nghe câu hỏi">🔊</button>
          </div>
          <div class="wb-cue-korean">${esc(item.t)}</div>
          ${item.cue ? `<div class="wb-cue-hint">💡 Gợi ý: ${esc(item.cue)}</div>` : ''}
        </div>
        <div class="wb-drill-actions">
          <button type="button" class="btn btn-secondary btn-sm" onclick="NoliWorkbook.togglePatternReveal('${esc(lid)}', '${item.key}')">
            ${isRevealed ? '🙈 Ẩn đáp án' : '👁️ Đáp án mẫu'}
          </button>
          ${canRec ? `<button type="button" class="btn btn-secondary btn-sm" onclick="NoliWorkbook.recordPattern('${esc(lid)}', '${item.key}')">🎤 Thu nói thử</button>` : ''}
          <button type="button" class="btn ${isDone ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="NoliWorkbook.togglePatternDone('${esc(lid)}', '${item.key}')">
            ${isDone ? '✓ Đã xong' : '○ Đánh dấu xong'}
          </button>
        </div>
        ${recBlock}
        ${
          isRevealed
            ? `
          <div class="wb-answer-s">
            <div class="wb-s-row">
              <div>
                <small class="wb-s-tag">Câu trả lời mẫu</small>
                <div class="wb-s-korean">${esc(item.s)}</div>
                ${phonetic ? `<div class="wb-s-phonetic">${esc(phonetic)}</div>` : ''}
              </div>
              <button type="button" class="study-action-btn" data-speak="${esc(item.s)}" title="Nghe câu mẫu">🔊</button>
            </div>
          </div>`
            : ''
        }
      </div>`;
  }

  function renderPatternPractice(container, lessonId) {
    if (!container) return;
    const pat = window.WORKBOOK_PATTERNS?.[lessonId];
    if (!pat) {
      container.innerHTML = '<p class="text-muted">Chưa có bài luyện nói cho bài học này.</p>';
      return;
    }
    const flat = getFlatDrills(pat);
    const doneCount = flat.filter((d) => saved.patternsDone[`${lessonId}_${d.key}`]).length;
    const curIdx = Math.max(0, Math.min(state.patternIdx[lessonId] || 0, flat.length - 1));
    state.patternIdx[lessonId] = curIdx;

    const bodyHtml =
      state.patternMode === 'focus'
        ? `
          ${renderDrillCard(lessonId, flat[curIdx], curIdx, flat.length)}
          <div class="wb-focus-nav">
            <button type="button" class="btn btn-secondary btn-sm" ${curIdx === 0 ? 'disabled' : ''} onclick="NoliWorkbook.stepPattern('${esc(lessonId)}', -1)">← Câu trước</button>
            <span>${curIdx + 1} / ${flat.length}</span>
            <button type="button" class="btn btn-primary btn-sm" ${curIdx >= flat.length - 1 ? 'disabled' : ''} onclick="NoliWorkbook.stepPattern('${esc(lessonId)}', 1)">Câu tiếp theo →</button>
          </div>`
        : `<div class="wb-drill-list">${flat.map((item, i) => renderDrillCard(lessonId, item, i, flat.length)).join('')}</div>`;

    const meta = PATTERN_LESSONS.find((p) => p.lid === lessonId);
    const bodyEl = document.getElementById('wbReviewBody') || document.querySelector('#studyModal .study-body');
    preserveScroll(bodyEl, () => {
      container.innerHTML = `
        <div class="wb-pattern-shell">
          <div class="wb-pattern-head">
            <div>
              <div class="wb-pattern-title">🗣️ ${esc(meta?.name || pat.unit)} · ${esc(pat.page)}</div>
              <div class="wb-pattern-sub">Nghe băng hỏi → tự nói câu trả lời trong nhịp ngưng · Đã xong <b>${doneCount}/${flat.length}</b></div>
            </div>
            <div class="wb-mode-switch">
              <button type="button" class="wb-pill-btn ${state.patternMode === 'focus' ? 'active' : ''}" onclick="NoliWorkbook.setPatternMode('focus')">🎯 Từng câu</button>
              <button type="button" class="wb-pill-btn ${state.patternMode === 'list' ? 'active' : ''}" onclick="NoliWorkbook.setPatternMode('list')">📋 Cả ${flat.length} câu</button>
            </div>
          </div>
          ${renderAudioBar(pat.file, `Track ${pat.track} · Phản xạ nói (${pat.page})`, pat.duration)}
          ${bodyHtml}
        </div>`;
    });
  }

  function refreshProductionIfWorkbook() {
    if (document.getElementById('workbookReviewModal')?.classList.contains('active') && state.hubSection === 'pattern') {
      renderReviewModal();
      return;
    }
    if (window.KoreanProduction?.currentFilter === 'workbook') {
      window.KoreanProduction.render();
    }
  }

  function setPatternMode(mode) {
    state.patternMode = mode === 'list' ? 'list' : 'focus';
    refreshProductionIfWorkbook();
  }

  function stepPattern(lid, delta) {
    const pat = window.WORKBOOK_PATTERNS?.[lid];
    const flat = getFlatDrills(pat);
    if (!flat.length) return;
    const cur = state.patternIdx[lid] || 0;
    state.patternIdx[lid] = Math.max(0, Math.min(flat.length - 1, cur + delta));
    refreshProductionIfWorkbook();
  }

  function togglePatternReveal(lid, key) {
    const k = `${lid}_${key}`;
    state.patternRevealed[k] = !state.patternRevealed[k];
    refreshProductionIfWorkbook();
  }

  function togglePatternDone(lid, key) {
    const k = `${lid}_${key}`;
    saved.patternsDone[k] = !saved.patternsDone[k];
    saveState();
    if (saved.patternsDone[k]) {
      window.KoreanSound?.playCorrect?.();
      grantXPOnce(`pat_${k}`, 4, 'Phản xạ nói Workbook');
    }
    refreshProductionIfWorkbook();
  }

  function recordPattern(lid, key) {
    const pat = window.WORKBOOK_PATTERNS?.[lid];
    const item = getFlatDrills(pat).find((d) => d.key === key);
    if (!item || !window.NoliShadowing?.startRecording) return;
    const fullKey = `${lid}_${key}`;
    const stEl = document.getElementById(`wbRecStatus_${fullKey}`);
    if (stEl) {
      stEl.classList.remove('hidden');
      stEl.innerHTML = '<span>🎙️ Đang thu âm câu trả lời S của bạn (tự dừng sau 7 giây)…</span> <button type="button" class="btn btn-secondary btn-xs" onclick="NoliShadowing.stopRecording()">⏹ Dừng</button>';
    }
    state.patternRevealed[fullKey] = true;
    window.NoliShadowing.startRecording({
      key: `wb_pat_${fullKey}`,
      maxMs: 7000,
      onStop: (url) => {
        if (!stEl) return;
        stEl.classList.remove('hidden');
        stEl.innerHTML = `
          <div class="wb-ab-row">
            <audio controls src="${url}" style="height:30px;max-width:220px;"></audio>
            <button type="button" class="btn btn-secondary btn-xs" data-speak="${esc(item.s)}">🔊 Nghe chuẩn S</button>
          </div>`;
      },
      onError: (msg) => {
        if (stEl) {
          stEl.classList.remove('hidden');
          stEl.textContent = msg;
        }
      },
    });
  }

  // ══════════════════════════════════════════════════════════════════
  //  TRỤC 3: COMPREHENSIVE REVIEW CENTER (복습 1–4)
  // ══════════════════════════════════════════════════════════════════
  function getReview(id) {
    const list = window.WORKBOOK_REVIEWS || [];
    return list.find((r) => r.id === id) || list[0];
  }

  function countListeningScore(r) {
    let correct = 0;
    let answered = 0;
    (r.listening?.questions || []).forEach((q) => {
      const pick = saved.lisAns[`${r.id}_${q.num}`];
      if (pick !== undefined) {
        answered++;
        if (pick === q.answer) correct++;
      }
    });
    return { correct, answered, total: (r.listening?.questions || []).length };
  }

  function renderBookReviewStrip(bid) {
    if (bid !== 'b1a') return '';
    return `
      <div class="wb-entry-row" role="region" aria-label="Sách Bài Tập Workbook">
        <button type="button" class="wb-hub-btn" onclick="event.stopPropagation();NoliWorkbook.openHub()">📒 Workbook 1A</button>
      </div>`;
  }

  function ensureReviewModal() {
    let modal = document.getElementById('workbookReviewModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'workbookReviewModal';
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'wbReviewTitle');
    modal.innerHTML = `
      <div class="modal-overlay" onclick="NoliWorkbook.closeReview()"></div>
      <div class="modal-content modal-xlarge wb-review-container">
        <div class="modal-header wb-review-header">
          <div>
            <h2 id="wbReviewTitle">Bài tập · Seoul 1A</h2>
          </div>
          <button type="button" class="modal-close" onclick="NoliWorkbook.closeReview()" aria-label="Đóng">&times;</button>
        </div>
        <div class="wb-hub-tabs" id="wbHubTabs" role="tablist" aria-label="Phần bài tập Workbook"></div>
        <div class="wb-review-switcher" id="wbReviewSwitcher"></div>
        <div class="wb-review-tabs" id="wbReviewTabs" role="tablist"></div>
        <div class="modal-body wb-review-body" id="wbReviewBody"></div>
      </div>`;
    document.body.appendChild(modal);
    return modal;
  }

  function openHub(section, opts = {}) {
    if(opts.reviewId && opts.reviewId!==state.reviewId) stopFile();
    section ||= saved.lastSection;
    if (PATTERN_LESSONS.some(p=>p.lid===saved.lastPatternLid)) state.patternLessonId=saved.lastPatternLid;
    if (['hangul', 'pattern', 'review'].includes(section)) {
      state.hubSection = section;
      saved.lastSection = section;
    }
    if (opts.lessonId && window.WORKBOOK_PATTERNS?.[opts.lessonId]) {
      state.patternLessonId = opts.lessonId;
      saved.lastPatternLid = opts.lessonId;
    }
    if (opts.reviewId) state.reviewId = opts.reviewId;
    if (['pron', 'listening', 'contrast', 'reading'].includes(opts.reviewTab)) {
      state.reviewTab = opts.reviewTab;
    }
    saveState();
    const modal = ensureReviewModal();
    renderReviewModal();
    modal.classList.add('active');
  }

  function setHubSection(section) {
    if (!['hangul', 'pattern', 'review'].includes(section) || state.hubSection === section) return;
    stopFile();
    window.KoreanVoice?.tts?.stop?.();
    state.hubSection = section;
    saved.lastSection = section;
    saveState();
    renderReviewModal();
  }

  function selectPatternLesson(lid) {
    if (!window.WORKBOOK_PATTERNS?.[lid]) return;
    stopFile();
    window.KoreanVoice?.tts?.stop?.();
    state.patternLessonId = lid;
    saved.lastPatternLid = lid;
    saveState();
    renderReviewModal();
  }

  function gotoQuestion(key) {
    const el=document.getElementById('wb9-'+key);
    if(!el)return;
    el.tabIndex=-1;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'center'});
  }
  function questionMap(r) {
    const tab=state.reviewTab;
    const [map,sep]=({listening:[saved.lisAns,'_'],pron:[saved.pronAns,'_p_'],
      contrast:[saved.contrastAns,'_c_'],reading:[saved.readAns,'_r_']})[tab];
    const items=tab==='listening'?r.listening.questions:r[tab].items;
    let first='',done=0;
    const buttons=items.map((it,i)=>{
      const id=tab==='listening'?it.num:tab==='pron'?it.id:i;
      const key=[r.id,tab,id].join(':');
      const v=map[r.id+sep+id];
      const answered=v!==undefined;
      if(answered)done++;else if(!first)first=key;
      const correct=it.type==='text'?v===true:v===it.answer;
      const mark=answered?(correct?'đúng':'sai'):'chưa làm';
      return `<button type="button" class="${answered?(correct?'right':'miss'):''}" aria-label="Câu ${i+1}, ${mark}" onclick="NoliWorkbook.gotoQuestion('${key}')">${i+1}${answered?(correct?' ✓':' ×'):''}</button>`;
    }).join('');
    return `<section class="qmap9"><details><summary>Đã làm ${done}/${items.length} · Chọn câu</summary>
      <div>${buttons}</div></details>${first ? `<button onclick="NoliWorkbook.gotoQuestion('${first}')">Câu chưa làm →</button>` : '<strong>Đã làm hết</strong>'}</section>`;
  }
  function openReview(id = 'r1', tab = 'listening') {
    openHub('review', { reviewId: id, reviewTab: tab });
  }

  function closeReview() {
    stopFile();
    window.KoreanVoice?.tts?.stop?.();
    document.getElementById('workbookReviewModal')?.classList.remove('active');
    if (typeof render === 'function' && window.nav?.bid) {
      try { render(); } catch {}
    }
  }

  function setReviewTab(tab) {
    stopFile();
    state.reviewTab = tab;
    renderReviewModal();
  }

  function renderReviewPron(r) {
    const pron = r.pron;
    if (!pron) return '';
    const rightCount = pron.items.filter((it) => saved.pronAns[`${r.id}_p_${it.id}`] === it.answer).length;
    const doneCount = pron.items.filter((it) => saved.pronAns[`${r.id}_p_${it.id}`] !== undefined).length;
    return `
      ${renderAudioBar(pron.file, `Track ${pron.track} · Phát âm & Ngữ điệu (${pron.page})`, pron.duration)}
      <div class="wb-rules-grid">
        ${(pron.rules || [])
          .map(
            (ru) => `
          <div class="wb-rule-card">
            <div class="wb-rule-title">${esc(ru.title)}</div>
            <div class="wb-rule-desc">${esc(ru.desc)}</div>
            <div class="wb-rule-examples">
              ${(ru.examples || []).map((ex) => `<button type="button" class="note-speak-chip" data-speak="${esc(ex.split('[')[0].split('(')[0].trim())}">${esc(ex)} 🔊</button>`).join('')}
            </div>
          </div>`,
          )
          .join('')}
      </div>
      <div class="wb-score-bar">
        <span>🎯 Hoàn thành <b>${doneCount}/${pron.items.length}</b> · Đúng <b>${rightCount}/${pron.items.length}</b></span>
        ${doneCount ? `<button type="button" class="btn btn-secondary btn-xs wb-reset-btn" onclick="NoliWorkbook.resetReviewSection('${r.id}', 'pron')">🔄 Làm lại</button>` : ''}
      </div>
      <div class="wb-q-list">
        ${pron.items
          .map((it) => {
            const pick = saved.pronAns[`${r.id}_p_${it.id}`];
            const answered = pick !== undefined;
            return `
              <div class="wb-q-card" id="wb9-${r.id}:pron:${it.id}">
                <div class="wb-q-stem">${esc(it.prompt)}</div>
                <div class="wb-q-opts">
                  ${it.options
                    .map((op, oIdx) => {
                      let cls = 'wb-choice-chip';
                      if (answered) {
                        if (oIdx === it.answer) cls += ' correct';
                        else if (oIdx === pick) cls += ' wrong';
                      }
                      return `<button type="button" class="${cls}" onclick="NoliWorkbook.answerPron('${r.id}', ${it.id}, ${oIdx})">${esc(op)}</button>`;
                    })
                    .join('')}
                </div>
              </div>`;
          })
          .join('')}
      </div>`;
  }

  function renderReviewListening(r) {
    const lis = r.listening;
    if (!lis) return '';
    const sc = countListeningScore(r);
    let lastPart = '';
    return `
      ${renderAudioBar(lis.file, `Track ${lis.track} · Đề Nghe 20 câu (${lis.page})`, lis.duration)}
      <div class="wb-score-bar">
        <span>🎧 Điểm đề nghe: <b>${sc.correct} / ${sc.total}</b> <small>(đã làm ${sc.answered}/${sc.total})</small></span>
        <div class="wb-lis-tools">
          <button type="button" class="btn btn-secondary btn-xs ${state.showLisHints ? 'active' : ''}" onclick="NoliWorkbook.toggleLisHints()">${state.showLisHints ? '🙈 Ẩn gợi ý chữ' : '📝 Hiện gợi ý chữ'}</button>
          <button type="button" class="btn btn-secondary btn-xs ${state.showAllScripts ? 'active' : ''}" onclick="NoliWorkbook.toggleAllScripts()">${state.showAllScripts ? '🙈 Ẩn toàn Script' : '📜 Hiện toàn Script'}</button>
          ${sc.answered ? `<button type="button" class="btn btn-secondary btn-xs wb-reset-btn" onclick="NoliWorkbook.resetReviewSection('${r.id}', 'listening')">🔄 Làm lại</button>` : ''}
        </div>
      </div>
      <div class="wb-q-list">
        ${lis.questions
          .map((q) => {
            const partHdr = q.part && q.part !== lastPart ? `<div class="wb-part-hdr">${esc(q.part)}</div>` : '';
            lastPart = q.part || lastPart;
            const pick = saved.lisAns[`${r.id}_${q.num}`];
            const answered = pick !== undefined;
            const isScriptVisible = state.showAllScripts || !!state.scriptOpen[`${r.id}_${q.num}`];
            return `
              ${partHdr}
              <div class="wb-q-card" id="wb9-${r.id}:listening:${q.num}">
                <div class="wb-q-top">
                  <div class="wb-q-stem"><b>${q.num}.</b> ${esc(q.stem)}</div>
                  <button type="button" class="btn btn-ghost btn-xs" onclick="NoliWorkbook.toggleScript('${r.id}', ${q.num})">📜 Script</button>
                </div>
                ${q.image ? `<div class="wb-q-img-wrap"><img src="${esc(q.image)}" alt="Minh họa câu ${q.num}" loading="lazy"></div>` : ''}
                <div class="wb-q-opts">
                  ${q.options
                    .map((op, oIdx) => {
                      let cls = 'wb-choice-chip';
                      if (answered) {
                        if (oIdx === q.answer) cls += ' correct';
                        else if (oIdx === pick) cls += ' wrong';
                      }
                      const hintTxt = state.showLisHints && q.optionHints?.[oIdx] ? ` ${q.optionHints[oIdx]}` : '';
                      return `<button type="button" class="${cls}" onclick="NoliWorkbook.answerListening('${r.id}', ${q.num}, ${oIdx})">${esc(op + hintTxt)}</button>`;
                    })
                    .join('')}
                </div>
                ${isScriptVisible ? `<div class="wb-script-reveal"><span>${esc(q.script)}</span> <button type="button" class="study-action-btn sm" data-speak="${esc(q.script.replace(/[①②③④()·]/g, ' '))}" title="Đọc câu này">🔊</button></div>` : ''}
              </div>`;
          })
          .join('')}
      </div>`;
  }

  function renderReviewContrast(r) {
    const c = r.contrast;
    if (!c) return '';
    const doneCount = c.items.filter((_, idx) => saved.contrastAns[`${r.id}_c_${idx}`] !== undefined).length;
    const rightCount = c.items.filter((it, idx) => saved.contrastAns[`${r.id}_c_${idx}`] === it.answer).length;
    return `
      <div class="wb-contrast-banner"><b>${esc(c.title)}</b> <small>(${esc(c.page)})</small></div>
      <div class="wb-score-bar">
        <span>⚖️ Hoàn thành <b>${doneCount}/${c.items.length}</b> · Đúng <b>${rightCount}/${c.items.length}</b></span>
        ${doneCount ? `<button type="button" class="btn btn-secondary btn-xs wb-reset-btn" onclick="NoliWorkbook.resetReviewSection('${r.id}', 'contrast')">🔄 Làm lại</button>` : ''}
      </div>
      <div class="wb-q-list">
        ${c.items
          .map((it, idx) => {
            const pick = saved.contrastAns[`${r.id}_c_${idx}`];
            const answered = pick !== undefined;
            return `
              <div class="wb-q-card" id="wb9-${r.id}:contrast:${idx}">
                <div class="wb-q-stem">${esc(it.stem)}</div>
                <div class="wb-q-opts">
                  ${it.options
                    .map((op, oIdx) => {
                      let cls = 'wb-choice-chip';
                      if (answered) {
                        if (oIdx === it.answer) cls += ' correct';
                        else if (oIdx === pick) cls += ' wrong';
                      }
                      return `<button type="button" class="${cls}" onclick="NoliWorkbook.answerContrast('${r.id}', ${idx}, ${oIdx})">${esc(op)}</button>`;
                    })
                    .join('')}
                </div>
              </div>`;
          })
          .join('')}
      </div>`;
  }

  function renderReviewReading(r) {
    const rd = r.reading;
    if (!rd) return '';
    const doneCount = rd.items.filter((_, idx) => saved.readAns[`${r.id}_r_${idx}`] !== undefined).length;
    const rightCount = rd.items.filter((it, idx) => {
      const a = saved.readAns[`${r.id}_r_${idx}`];
      return it.type === 'text' ? a === true : a === it.answer;
    }).length;
    return `
      <div class="wb-contrast-banner"><b>📖 Đọc hiểu &amp; Sắp xếp câu chuẩn Workbook</b> <small>(${esc(rd.page)})</small></div>
      <div class="wb-score-bar">
        <span>📖 Hoàn thành <b>${doneCount}/${rd.items.length}</b> · Đúng <b>${rightCount}/${rd.items.length}</b></span>
        ${doneCount ? `<button type="button" class="btn btn-secondary btn-xs wb-reset-btn" onclick="NoliWorkbook.resetReviewSection('${r.id}', 'reading')">🔄 Làm lại</button>` : ''}
      </div>
      <div class="wb-q-list">
        ${rd.items
          .map((it, idx) => {
            const passageHtml = it.passage
              ? `<div class="wb-reading-passage"><div>${esc(it.passage)}</div><button type="button" class="btn btn-secondary btn-xs" data-speak="${esc(it.passage)}">🔊 Nghe đoạn văn</button></div>`
              : '';
            const imgHtml = it.image ? `<div class="wb-q-img-wrap"><img src="${esc(it.image)}" alt="Hình minh họa đọc hiểu" loading="lazy"></div>` : '';
            if (it.type === 'text') {
              const typed = saved.readText[`${r.id}_t_${idx}`] || '';
              const res = saved.readAns[`${r.id}_r_${idx}`];
              const isOk = res === true;
              const isChecked = res !== undefined;
              return `
                ${passageHtml}
                <div class="wb-q-card" id="wb9-${r.id}:reading:${idx}">
                  <div class="wb-q-stem">${esc(it.stem)}</div>
                  ${imgHtml}
                  <div class="wb-text-row">
                    <input type="text" class="wb-text-input" id="wbReadTxt_${r.id}_${idx}" value="${esc(typed)}" autocomplete="off" placeholder="Nhập câu tiếng Hàn hoàn chỉnh..." onkeydown="if(event.key==='Enter'){event.preventDefault();NoliWorkbook.checkReadingText('${r.id}', ${idx});}">
                    <button type="button" class="btn btn-primary btn-sm" onclick="NoliWorkbook.checkReadingText('${r.id}', ${idx})">✓ Kiểm tra</button>
                  </div>
                  ${isChecked ? `<div class="wb-text-fb ${isOk ? 'ok' : 'err'}">${isOk ? '🎉 Chính xác!' : '💡 Gợi ý đáp án:'} <b>${esc(it.answer)}</b> <button type="button" class="study-action-btn sm" data-speak="${esc(it.answer)}">🔊</button></div>` : ''}
                </div>`;
            }
            const pick = saved.readAns[`${r.id}_r_${idx}`];
            const answered = pick !== undefined;
            return `
              ${passageHtml}
              <div class="wb-q-card" id="wb9-${r.id}:reading:${idx}">
                <div class="wb-q-stem">${esc(it.stem).replace(/\n/g, '<br>')}</div>
                ${imgHtml}
                <div class="wb-q-opts">
                  ${it.options
                    .map((op, oIdx) => {
                      let cls = 'wb-choice-chip';
                      if (answered) {
                        if (oIdx === it.answer) cls += ' correct';
                        else if (oIdx === pick) cls += ' wrong';
                      }
                      return `<button type="button" class="${cls}" onclick="NoliWorkbook.answerReadingMcq('${r.id}', ${idx}, ${oIdx})">${esc(op)}</button>`;
                    })
                    .join('')}
                </div>
              </div>`;
          })
          .join('')}
      </div>`;
  }

  function renderReviewModal() {
    const hubTabs = document.getElementById('wbHubTabs');
    if (hubTabs) {
      const secDefs = [
        ['hangul', 'Hangul'],
        ['pattern', 'Nói phản xạ'],
        ['review', 'Đề ôn tập'],
      ];
      hubTabs.innerHTML = secDefs
        .map(([k, lbl]) => `<button type="button" class="wb-hub-tab ${state.hubSection === k ? 'active' : ''}" onclick="NoliWorkbook.setHubSection('${k}')">${lbl}</button>`)
        .join('');
    }

    const sw = document.getElementById('wbReviewSwitcher');
    const tabs = document.getElementById('wbReviewTabs');
    const body = document.getElementById('wbReviewBody');
    if (!body) return;
    const route=[state.hubSection,state.patternLessonId,state.reviewId,state.reviewTab].join(':');
    if(body.dataset.route!==route)body.scrollTop=0;
    body.dataset.route=route;

    if (state.hubSection === 'hangul') {
      if (sw) { sw.innerHTML = ''; sw.classList.add('hidden'); }
      if (tabs) { tabs.innerHTML = ''; tabs.classList.add('hidden'); }
      renderHangulPanel(body);
      return;
    }

    if (state.hubSection === 'pattern') {
      if (sw) {
        sw.classList.remove('hidden');
        sw.innerHTML = PATTERN_LESSONS.map((p) => {
          const pat = window.WORKBOOK_PATTERNS?.[p.lid];
          const flat = pat ? getFlatDrills(pat) : [];
          const done = flat.filter((d) => saved.patternsDone[`${p.lid}_${d.key}`]).length;
          const badge = done ? ` <small>${done}/${flat.length}</small>` : '';
          return `<button type="button" class="wb-pill-btn ${state.patternLessonId === p.lid ? 'active' : ''}" onclick="NoliWorkbook.selectPatternLesson('${p.lid}')">${esc(p.short)}${badge}</button>`;
        }).join('');
      }
      if (tabs) { tabs.innerHTML = ''; tabs.classList.add('hidden'); }
      renderPatternPractice(body, state.patternLessonId);
      return;
    }

    const r = getReview(state.reviewId);
    if (!r) return;

    if (sw) {
      sw.classList.remove('hidden');
      sw.innerHTML = (window.WORKBOOK_REVIEWS || [])
        .map((x) => {
          const sc = countListeningScore(x);
          const tag = sc.answered ? ` <small>${sc.correct}/${sc.total}</small>` : '';
          return `<button type="button" class="wb-pill-btn ${x.id === r.id ? 'active' : ''}" onclick="NoliWorkbook.openReview('${x.id}', '${state.reviewTab}')">${esc(REVIEW_LABELS[x.id] || x.title)}${tag}</button>`;
        })
        .join('');
    }

    if (tabs) {
      tabs.classList.remove('hidden');
      const defs = [
        ['pron', `Phát âm (${r.pron?.items?.length || 0})`],
        ['listening', `Nghe (${r.listening?.questions?.length || 0})`],
        ['contrast', `Phân biệt (${r.contrast?.items?.length || 0})`],
        ['reading', `Đọc viết (${r.reading?.items?.length || 0})`],
      ];
      tabs.innerHTML = defs
        .map(([k, lbl]) => `<button type="button" class="input-subpill ${state.reviewTab === k ? 'active' : ''}" onclick="NoliWorkbook.setReviewTab('${k}')">${lbl}</button>`)
        .join('');
    }

    preserveScroll(body, () => {
      if (state.reviewTab === 'pron') body.innerHTML = renderReviewPron(r);
      else if (state.reviewTab === 'contrast') body.innerHTML = renderReviewContrast(r);
      else if (state.reviewTab === 'reading') body.innerHTML = renderReviewReading(r);
      else body.innerHTML = renderReviewListening(r);
      const expanded=body.dataset.expanded===r.id+state.reviewTab;
      body.insertAdjacentHTML('afterbegin',questionMap(r));
      const chooser=body.querySelector('.qmap9 details');
      chooser.open=expanded;
      chooser.ontoggle=()=>{body.dataset.expanded=chooser.open?r.id+state.reviewTab:''};
    });
  }

  function resetReviewSection(rid, section) {
    if (section === 'pron') {
      Object.keys(saved.pronAns).forEach((k) => { if (k.startsWith(`${rid}_p_`)) delete saved.pronAns[k]; });
    } else if (section === 'listening') {
      Object.keys(saved.lisAns).forEach((k) => { if (k.startsWith(`${rid}_`)) delete saved.lisAns[k]; });
    } else if (section === 'contrast') {
      Object.keys(saved.contrastAns).forEach((k) => { if (k.startsWith(`${rid}_c_`)) delete saved.contrastAns[k]; });
    } else if (section === 'reading') {
      Object.keys(saved.readAns).forEach((k) => { if (k.startsWith(`${rid}_r_`)) delete saved.readAns[k]; });
      Object.keys(saved.readText).forEach((k) => { if (k.startsWith(`${rid}_t_`)) delete saved.readText[k]; });
    }
    saveState();
    renderReviewModal();
  }

  function answerPron(rid, itemId, optIdx) {
    const r = getReview(rid);
    const it = r?.pron?.items?.find((x) => x.id === itemId);
    if (!it) return;
    saved.pronAns[`${rid}_p_${itemId}`] = optIdx;
    const ok = optIdx === it.answer;
    if (!grade(rid,'pron',itemId,ok)) return;
    ok ? window.KoreanSound?.playCorrect?.() : window.KoreanSound?.playIncorrect?.();
    if (ok) grantXPOnce(`wb_p_${rid}_${itemId}`, 3, 'Phát âm Workbook');
    renderReviewModal();
  }

  function answerListening(rid, qNum, optIdx) {
    const r = getReview(rid);
    const q = r?.listening?.questions?.find((x) => x.num === qNum);
    if (!q) return;
    saved.lisAns[`${rid}_${qNum}`] = optIdx;
    const ok = optIdx === q.answer;
    if (!grade(rid,'listening',qNum,ok)) return;
    ok ? window.KoreanSound?.playCorrect?.() : window.KoreanSound?.playIncorrect?.();
    if (ok) grantXPOnce(`wb_l_${rid}_${qNum}`, 4, 'Đề nghe Workbook');
    renderReviewModal();
  }

  function answerContrast(rid, idx, optIdx) {
    const r = getReview(rid);
    const it = r?.contrast?.items?.[idx];
    if (!it) return;
    saved.contrastAns[`${rid}_c_${idx}`] = optIdx;
    const ok = optIdx === it.answer;
    if (!grade(rid,'contrast',idx,ok)) return;
    ok ? window.KoreanSound?.playCorrect?.() : window.KoreanSound?.playIncorrect?.();
    if (ok) grantXPOnce(`wb_c_${rid}_${idx}`, 3, 'Soi lỗi Workbook');
    renderReviewModal();
  }

  function answerReadingMcq(rid, idx, optIdx) {
    const r = getReview(rid);
    const it = r?.reading?.items?.[idx];
    if (!it) return;
    saved.readAns[`${rid}_r_${idx}`] = optIdx;
    const ok = optIdx === it.answer;
    if (!grade(rid,'reading',idx,ok)) return;
    ok ? window.KoreanSound?.playCorrect?.() : window.KoreanSound?.playIncorrect?.();
    if (ok) grantXPOnce(`wb_rm_${rid}_${idx}`, 4, 'Đọc hiểu Workbook');
    renderReviewModal();
  }

  function checkReadingText(rid, idx) {
    const r = getReview(rid);
    const it = r?.reading?.items?.[idx];
    const inp = document.getElementById(`wbReadTxt_${rid}_${idx}`);
    if (!it || !inp) return;
    const val = inp.value.trim();
    saved.readText[`${rid}_t_${idx}`] = val;
    const valid = [it.answer, ...(it.altAnswers || [])].map(normKo);
    const ok = valid.includes(normKo(val));
    saved.readAns[`${rid}_r_${idx}`] = ok;
    if (!grade(rid,'reading',idx,ok)) return;
    ok ? window.KoreanSound?.playCorrect?.() : window.KoreanSound?.playIncorrect?.();
    if (ok) grantXPOnce(`wb_rt_${rid}_${idx}`, 5, 'Sắp xếp câu Workbook');
    renderReviewModal();
  }

  function toggleLisHints() {
    state.showLisHints = !state.showLisHints;
    renderReviewModal();
  }

  function toggleAllScripts() {
    state.showAllScripts = !state.showAllScripts;
    renderReviewModal();
  }

  function toggleScript(rid, qNum) {
    const k = `${rid}_${qNum}`;
    state.scriptOpen[k] = !state.scriptOpen[k];
    renderReviewModal();
  }

  return {
    loopSegment,
    gotoQuestion,
    retry,
    playFile,
    stopFile,
    skipFile,
    seekFile,
    setSpeed,
    renderHangulPanel,
    setHangulScriptOpen,
    selectHangulUnit,
    selectHangulTrack,
    answerHangulOx,
    answerHangulChoice,
    renderPatternPractice,
    setPatternMode,
    stepPattern,
    togglePatternReveal,
    togglePatternDone,
    recordPattern,
    renderBookReviewStrip,
    openHub,
    setHubSection,
    selectPatternLesson,
    openReview,
    closeReview,
    setReviewTab,
    resetReviewSection,
    answerPron,
    answerListening,
    answerContrast,
    answerReadingMcq,
    checkReadingText,
    toggleLisHints,
    toggleAllScripts,
    toggleScript,
  };
})();
