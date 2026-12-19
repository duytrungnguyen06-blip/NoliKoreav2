/**
 * NoliKorea V7.1 — Noli Infinite Flow Engine (Dòng Chảy Học Tập Vô Tận)
 * - Kết nối thực tế: KLAScheduler.due(l) + db.itemReviews (40% SRS) + db.mistakes (20% Sổ lỗi)
 * - Chống thẻ 1 chữ ở cloze_scramble (tổng hợp câu đa từ từ examples/situations/items)
 * - Hỗ trợ bộ lọc chế độ (Toàn diện / Nghe CD / Dọn Sổ lỗi / Gõ phím) & Combo Multiplier
 * - Delegated data-* actions (không lỗi dấu nháy), đồng bộ streak & tốt nghiệp Sổ lỗi
 */

window.NoliInfiniteStream = (() => {
  'use strict';

  const CHOSUNG = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  const state = {
    isOpen: false,
    mode: 'global', // 'global' | 'lesson' | 'mistakes' | 'immersion' | 'korean_qa' | 'dictation' | 'favorites' | 'due_3min'
    focusFilter: 'all', // 'all' | 'immersion' | 'korean_qa' | 'listening' | 'mistakes' | 'typing' | 'dictation' | 'favorites'
    lessonId: null,
    cards: [],
    currentIndex: 0,
    consecutiveCorrect: 0,
    sessionLimit: 0,
    dictation: {
      active: false,
      finished: false,
      remainingSec: 60,
      timerId: null,
      solved: 0,
      wrong: 0,
      xp: 0,
    },
    sessionStats: {
      correct: 0,
      wrong: 0,
      total: 0,
      xpGained: 0,
      streak: 0,
      maxStreak: 0,
    },
    soundEnabled: true,
    chillBlurVi: true,
    autoPlayChill: false,
    chillTimer: null,
    chillGeneration: 0,
    batchSize: 10,
    recentTypes: [],
  };

  const KEY_EXPOSURES = 'kla_immersion_exposures';

  function getFavoritesPool(pool, filterLid = null) {
    const currentDb = window.db || (typeof db !== 'undefined' ? db : null);
    const favs = Array.isArray(currentDb?.favorites) ? currentDb.favorites : [];
    const seen = new Set();
    const list = [];
    for (const f of favs) {
      if (!f || !f.korean) continue;
      if (filterLid && f.lid && f.lid !== filterLid) continue;
      const key = cleanCompact(f.korean);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const matched = pool.find(
        (it) =>
          (f.lid ? it.lid === f.lid : true) && cleanCompact(it.korean) === key,
      );
      list.push(
        matched || {
          korean: f.korean,
          vi: f.vi || '',
          sid: f.sid || 's1',
          bid: f.bid || 'b1a',
          lid: f.lid || 'b1a_l1',
          lessonTitle: 'Từ gắn sao',
        },
      );
    }
    return list;
  }

  function buildDue3MinQueue(pool) {
    const seen = new Set();
    const queue = [];
    const pushItem = (it) => {
      if (!it || !it.korean) return;
      const key = cleanCompact(it.korean);
      if (!key || seen.has(key)) return;
      seen.add(key);
      queue.push(it);
    };
    getDueReviews(pool, null).forEach(pushItem);
    getActiveMistakes(null).forEach((m) => {
      const matched = pool.find((it) => cleanCompact(it.korean) === cleanCompact(m.korean));
      pushItem(
        matched || {
          korean: m.korean,
          vi: m.vi || '',
          lid: m.lessonId || 'b1a_l1',
          lessonTitle: m.lessonTitle || 'Sổ lỗi',
        },
      );
    });
    getFavoritesPool(pool, null).forEach(pushItem);
    shuffle(pool).forEach(pushItem);
    return queue.slice(0, 8);
  }

  function updateDictationBar() {
    const bar = $('streamDictationBar');
    if (!bar) return;
    if (!state.isOpen || state.focusFilter !== 'dictation') {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    const sec = Math.max(0, state.dictation.remainingSec);
    const urgent = sec <= 10 ? ' urgent' : '';
    bar.innerHTML = `<span class="stream-dictation-timer${urgent}">⏱️ ${sec}s</span><span>✓ Đúng <b>${state.dictation.solved}</b> · ⚡ +${state.dictation.xp} XP</span><button type="button" class="btn-stream-action secondary" data-stream-action="restart-dictation">↺ Làm lại</button>`;
  }

  function stopDictationSprint() {
    if (state.dictation.timerId) {
      clearInterval(state.dictation.timerId);
      state.dictation.timerId = null;
    }
    state.dictation.active = false;
    updateDictationBar();
  }

  function startDictationSprint() {
    stopDictationSprint();
    state.dictation = {
      active: true,
      finished: false,
      remainingSec: 60,
      timerId: null,
      solved: 0,
      wrong: 0,
      xp: 0,
    };
    updateDictationBar();
    state.dictation.timerId = setInterval(() => {
      if (!state.isOpen || state.focusFilter !== 'dictation') {
        stopDictationSprint();
        return;
      }
      state.dictation.remainingSec--;
      if (state.dictation.remainingSec <= 0) {
        state.dictation.remainingSec = 0;
        state.dictation.finished = true;
        stopDictationSprint();
        window.KoreanVoice?.tts?.stop();
        playSound('checkpoint');
        const summary = {
          id: 'dictation_done_' + Date.now(),
          type: 'dictation_summary',
          category: 'dictation',
          completed: true,
        };
        state.cards.splice(state.currentIndex + 1, 0, summary);
        state.currentIndex++;
        renderVirtualizedFeed();
        scrollToCurrentCard();
        updateTopTicker();
      } else {
        updateDictationBar();
      }
    }, 1000);
  }

  function getSituationPool(filterLid = null) {
    const currentDb = window.db || (typeof db !== 'undefined' ? db : null);
    const list = [];
    for (const s of currentDb?.stages || []) {
      for (const b of s.books || []) {
        for (const l of b.lessons || []) {
          if (filterLid && l.id !== filterLid) continue;
          const rows = String(l.situations || '')
            .split('\n')
            .map((x) => x.trim())
            .filter((x) => x.includes('|'));
          for (const line of rows) {
            const [viPrompt, sampleKo] = line.split('|').map((x) => (x || '').trim());
            if (viPrompt && sampleKo) {
              list.push({ viPrompt, korean: sampleKo, lid: l.id, lessonTitle: l.title });
            }
          }
        }
      }
    }
    return list;
  }

  function stopSpeakingCardMedia() {
    if (state.speakingTimer) {
      clearInterval(state.speakingTimer);
      state.speakingTimer = null;
    }
    window.KoreanVoice?.stt?.stop?.();
    window.NoliShadowing?.stopAll?.();
  }

  function mountActiveSpeakingWidgets() {
    const card = state.cards[state.currentIndex];
    if (!card || !window.NoliShadowing?.isRecorderSupported?.()) return;
    if (card.type === 'shadow_compare') {
      const slot = document.getElementById(`streamShadowCompare_${card.id}`);
      if (slot) {
        window.NoliShadowing.mountInlineCompare(slot, card.targetSentence, {
          key: `ss_${card.id}`,
          voiceGender: card.voiceGender,
          label: 'Thu giọng & So mẫu',
        });
      }
    }
  }

  function startStreamSpeakQuiz(cardIndex) {
    const card = state.cards[cardIndex];
    if (!card || (card.type !== 'speak_qa' && card.type !== 'speak_situation')) return;
    const statusEl = document.getElementById(`speakStatus_${card.id}`);
    const micBtn = document.getElementById(`speakMicBtn_${card.id}`);
    if (!statusEl || !micBtn) return;

    if (micBtn.classList.contains('recording')) {
      window.KoreanVoice?.stt?.stop?.();
      micBtn.classList.remove('recording');
      micBtn.textContent = '🎙️ Bấm nói';
      return;
    }

    stopSpeakingCardMedia();
    if (!window.KoreanVoice?.stt?.isSupported?.()) {
      statusEl.className = 'stream-speak-status error';
      statusEl.innerHTML = '⚠️ Trình duyệt không hỗ trợ STT — dùng tự thu đối chiếu offline:';
      const fbSlot = document.getElementById(`speakFallback_${card.id}`);
      if (fbSlot && window.NoliShadowing?.isRecorderSupported?.()) {
        window.NoliShadowing.mountInlineCompare(fbSlot, card.expectedSpeech, {
          key: `sq_${card.id}`,
          label: 'Thu & So câu mẫu',
        });
      }
      return;
    }

    micBtn.classList.add('recording');
    micBtn.textContent = '🔴 Đang lắng nghe...';
    statusEl.className = 'stream-speak-status';
    statusEl.textContent = 'Hãy nói câu tiếng Hàn...';

    window.KoreanVoice.stt.startRecognition({
      interimResults: true,
      onInterim: (partial) => {
        statusEl.textContent = `🎧 Đang nghe: "${partial}"`;
      },
      onResult: (spoken) => {
        micBtn.classList.remove('recording');
        micBtn.textContent = '🎙️ Nói lại';
        const acc = window.KoreanVoice.calculateAccuracy(card.expectedSpeech, spoken);
        const ok = acc >= 70;
        if (ok && !card.completed) {
          card.completed = true;
          state.sessionStats.total++;
          state.sessionStats.correct++;
          state.sessionStats.streak++;
          state.consecutiveCorrect++;
          if (state.sessionStats.streak > state.sessionStats.maxStreak) {
            state.sessionStats.maxStreak = state.sessionStats.streak;
          }
          const xp = computeComboXP(20);
          state.sessionStats.xpGained += xp;
          window.NoliXP?.add?.(xp, 'Phản xạ nói dòng chảy');
          playSound('correct');
          updateTopTicker();
        }
        statusEl.className = `stream-speak-status ${ok ? 'ok' : 'warn'}`;
        statusEl.innerHTML = `${ok ? '🌟 Chuẩn rồi!' : '💪 Gần đúng!'} (${acc}%) — Bạn nói: <b>"${esc(spoken)}"</b><div class="stream-speak-sample">Mẫu: <b>${esc(card.expectedSpeech)}</b></div>`;
      },
      onError: (msg, code) => {
        micBtn.classList.remove('recording');
        micBtn.textContent = '🎙️ Thử lại';
        statusEl.className = 'stream-speak-status error';
        statusEl.textContent = `⚠️ ${msg}`;
        if (['network', 'unsupported', 'service-not-allowed'].includes(code) && window.NoliShadowing?.isRecorderSupported?.()) {
          const fbSlot = document.getElementById(`speakFallback_${card.id}`);
          if (fbSlot) {
            window.NoliShadowing.mountInlineCompare(fbSlot, card.expectedSpeech, {
              key: `sq_${card.id}`,
              label: 'Thu & So giọng offline',
            });
          }
        }
      },
      onEnd: () => {
        micBtn.classList.remove('recording');
        if (micBtn.textContent.includes('lắng nghe')) micBtn.textContent = '🎙️ Bấm nói';
      },
    });
  }

  function getExposures() {
    try {
      return JSON.parse(localStorage.getItem(KEY_EXPOSURES) || '{}') || {};
    } catch {
      return {};
    }
  }

  function incrementExposure(korean) {
    const k = cleanCompact(korean);
    if (!k) return 1;
    const map = getExposures();
    map[k] = (map[k] || 0) + 1;
    try {
      localStorage.setItem(KEY_EXPOSURES, JSON.stringify(map));
    } catch {}
    return map[k];
  }

  function stopChillAutoPlay() {
    state.chillGeneration++;
    state.autoPlayChill = false;
    if (state.chillTimer) {
      clearTimeout(state.chillTimer);
      state.chillTimer = null;
    }
    window.KoreanVoice?.tts?.stop();
    const btn = $('chillAutoBtn');
    if (btn) {
      btn.classList.remove('active');
      btn.textContent = '⏯️ Tự phát rảnh tay';
    }
  }

  function resolveImmersionSentence(item, multiPool) {
    const raw = String(item?.korean || '').trim();
    if (!raw) return '';
    if (/\s/.test(raw) && !/[()\/]/.test(raw)) return raw;
    const chunk = window.KLALearning?.chunkFor?.(item);
    if (chunk) return chunk;
    const cleanWord = raw.replace(/\s*\([^)]*\)/g, '').trim();
    const found = (multiPool || []).find((m) => m.korean && m.korean.includes(cleanWord));
    return found ? found.korean : cleanWord;
  }

  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const cleanStr = (s) =>
    String(s || '')
      .replace(/___/g, '')
      .replace(/[\s.,?!~·:;'"()\[\]{}]+/g, ' ')
      .trim();

  const cleanCompact = (s) =>
    window.KLALearning?.normalize ? window.KLALearning.normalize(s) : cleanStr(s).replace(/\s+/g, '');

  function getChoseongHint(text) {
    return Array.from(String(text || '').trim())
      .map((ch) => {
        const code = ch.charCodeAt(0) - 0xac00;
        if (code >= 0 && code <= 11171) {
          return CHOSUNG[Math.floor(code / (28 * 21))];
        }
        return ch;
      })
      .join('');
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function stripVariantParens(text) {
    return String(text || '').replace(/\s*\([^)]*\)/g, '').trim();
  }

  function getPool(filterLid = null) {
    const pool = [];
    const currentDb = window.db || (typeof db !== 'undefined' ? db : null);
    if (!currentDb || !Array.isArray(currentDb.stages)) return pool;

    for (const s of currentDb.stages) {
      for (const b of s.books || []) {
        for (const l of b.lessons || []) {
          if (filterLid && l.id !== filterLid) continue;
          for (const it of l.items || []) {
            if (it.korean && it.vi) {
              pool.push({
                ...it,
                sid: s.id,
                bid: b.id,
                lid: l.id,
                lessonTitle: l.title || '',
              });
            }
          }
        }
      }
    }
    return pool;
  }

  function getMultiWordPool(filterLid = null) {
    const list = [];
    const seen = new Set();
    const currentDb = window.db || (typeof db !== 'undefined' ? db : null);
    if (!currentDb || !Array.isArray(currentDb.stages)) return list;

    const push = (korean, vi, meta = {}) => {
      const ko = String(korean || '').trim();
      const meaning = String(vi || '').trim();
      if (!ko || !meaning || /[()\/]/.test(ko)) return;
      if (ko.split(/\s+/).filter(Boolean).length < 2) return;
      const k = cleanCompact(ko);
      if (!k || seen.has(k)) return;
      seen.add(k);
      list.push({ korean: ko, vi: meaning, ...meta });
    };

    for (const s of currentDb.stages) {
      for (const b of s.books || []) {
        for (const l of b.lessons || []) {
          if (filterLid && l.id !== filterLid) continue;
          const baseMeta = { sid: s.id, bid: b.id, lid: l.id, lessonTitle: l.title || '' };

          for (const it of l.items || []) {
            push(it.korean, it.vi, { ...baseMeta, id: it.id });
          }

          if (l.situations) {
            l.situations.split('\n').map((x) => x.trim()).filter(Boolean).forEach((line) => {
              if (!line.includes('|')) return;
              const [viPrompt, sampleKo] = line.split('|').map((x) => (x || '').trim());
              push(sampleKo, viPrompt, baseMeta);
            });
          }

          if (l.examples) {
            l.examples.split('\n').map((x) => x.trim()).filter(Boolean).forEach((line) => {
              const parts = line.split('|');
              const sentence = (parts[0] || '').trim();
              const target = (parts[1] || '').trim();
              const trans = (parts[3] || parts[2] || '').trim();
              if (sentence.includes('___') && target) {
                const full = sentence.replace(/\[?\s*___\s*\]?/g, target);
                push(full, trans || sentence, baseMeta);
              }
            });
          }
        }
      }
    }
    return list;
  }

  function getDueReviews(pool, filterLid = null) {
    const currentDb = window.db || (typeof db !== 'undefined' ? db : null);
    if (!currentDb) return [];
    const now = Date.now();
    const due = [];
    const seen = new Set();

    // 1. Per-item due queue from db.itemReviews / ItemReviews
    const itemDueEntries =
      typeof window.ItemReviews?.dueItems === 'function'
        ? window.ItemReviews.dueItems()
        : Object.entries(currentDb.itemReviews || {}).filter(([, r]) => r && r.dueAt <= now);

    for (const [, rec] of itemDueEntries) {
      if (filterLid && rec.lid !== filterLid) continue;
      const match =
        pool.find((it) => (rec.itemId && it.id === rec.itemId) || (it.lid === rec.lid && cleanCompact(it.korean) === cleanCompact(rec.korean))) ||
        { korean: rec.korean, vi: rec.vi, sid: rec.sid, bid: rec.bid, lid: rec.lid, id: rec.itemId, lessonTitle: '' };
      const key = cleanCompact(match.korean);
      if (match.korean && !seen.has(key)) {
        seen.add(key);
        due.push(match);
      }
    }

    // 2. Lesson-level SRS due via KLAScheduler.due(l)
    for (const s of currentDb.stages || []) {
      for (const b of s.books || []) {
        for (const l of b.lessons || []) {
          if (filterLid && l.id !== filterLid) continue;
          const isLessonDue =
            typeof window.KLAScheduler?.due === 'function'
              ? window.KLAScheduler.due(l, now)
              : !!(l.studied && l.nextReview && (l.nextReviewAt ? Date.parse(l.nextReviewAt) <= now : l.nextReview <= new Date().toISOString().slice(0, 10)));
          if (isLessonDue) {
            for (const it of pool.filter((p) => p.lid === l.id)) {
              const key = cleanCompact(it.korean);
              if (!seen.has(key)) {
                seen.add(key);
                due.push(it);
              }
            }
          }
        }
      }
    }

    return due;
  }

  function getActiveMistakes(filterLid = null) {
    const currentDb = window.db || (typeof db !== 'undefined' ? db : null);
    const list = Array.isArray(currentDb?.mistakes) ? currentDb.mistakes : [];
    return list.filter(
      (m) => (m.correctStreak || 0) < 2 && (!filterLid || !m.lessonId || m.lessonId === filterLid),
    );
  }

  function pickDistractors(item, pool, field, count = 3) {
    if (window.KLALearning?.distractors) {
      const smart = window.KLALearning.distractors(item, pool, field, count);
      if (smart && smart.length >= Math.min(3, pool.length - 1)) return smart;
    }
    const targetNorm = cleanCompact(item[field]);
    const unique = [];
    const seen = new Set([targetNorm]);
    for (const it of shuffle(pool)) {
      const val = it[field];
      const norm = cleanCompact(val);
      if (!val || !norm || seen.has(norm)) continue;
      seen.add(norm);
      unique.push(val);
      if (unique.length >= count) break;
    }
    return unique;
  }

  function syncItemOutcome(card, isCorrect) {
    const item = card?.item;
    if (!item || !item.korean) return;

    if (typeof window.recordDailyStreak === 'function') {
      window.recordDailyStreak();
    }

    const currentDb = window.db || (typeof db !== 'undefined' ? db : null);
    const cleanTarget = cleanCompact(item.korean);

    // Update db.itemReviews when lesson linkage exists
    if (currentDb && item.sid && item.bid && item.lid && window.KLAScheduler?.recordItem) {
      currentDb.itemReviews ||= {};
      const key = window.KLAScheduler.itemKey(item.sid, item.bid, item.lid, item);
      const prev = currentDb.itemReviews[key];
      currentDb.itemReviews[key] = window.KLAScheduler.recordItem(
        prev,
        { sid: item.sid, bid: item.bid, lid: item.lid, id: item.id, korean: item.korean, vi: item.vi || '' },
        isCorrect ? 'good' : 'again',
      );
    }

    // Mistakes recording / graduation progression
    if (!isCorrect) {
      if (typeof window.recordMistake === 'function') {
        const reasonMap = {
          listening_cd: 'Nghe phản xạ (Dòng chảy)',
          cloze_scramble: 'Ghép câu (Dòng chảy)',
          micro_writing: 'Tự gõ Hangul (Dòng chảy)',
          dictation_sprint: 'Nghe chép 60s (Dòng chảy)',
          quick_choice: 'Trắc nghiệm (Dòng chảy)',
        };
        window.recordMistake({
          korean: item.korean,
          vi: item.vi || '',
          reason: reasonMap[card.type] || 'Dòng chảy vô tận',
          lessonTitle: item.lessonTitle || 'Seoul 1A',
          lessonId: item.lid || null,
        });
      }
    } else if (currentDb && Array.isArray(currentDb.mistakes) && (card.category === 'mistake_rescue' || state.focusFilter === 'mistakes')) {
      const mist = currentDb.mistakes.find((m) => cleanCompact(m.korean) === cleanTarget && (m.correctStreak || 0) < 2);
      if (mist) {
        mist.correctStreak = (mist.correctStreak || 0) + 1;
        if (mist.correctStreak >= 2 && window.NoliXP) {
          window.NoliXP.add(5, 'Tốt nghiệp từ sổ lỗi');
        }
        if (typeof window.save === 'function') window.save();
        if (typeof window.updateMistakesBadge === 'function') window.updateMistakesBadge();
        if (typeof window.updateMistakesToolbar === 'function') window.updateMistakesToolbar();
      }
    } else if (typeof window.save === 'function') {
      window.save();
    }
  }

  // ─── Multi-Tier Card Generation Algorithm ───────────────────────────
  function generateNextCard(pool, multiPool, filterLid = null) {
    if (!pool.length) return null;

    if (state.focusFilter === 'dictation') {
      if (state.dictation.finished) {
        return {
          id: 'dictation_done_' + Date.now(),
          type: 'dictation_summary',
          category: 'dictation',
          completed: true,
        };
      }
      const candidates = pool.filter((it) => stripVariantParens(it.korean.split('/')[0]));
      const picked = (candidates.length ? candidates : pool)[Math.floor(Math.random() * (candidates.length ? candidates : pool).length)];
      const cleanTarget = stripVariantParens(picked.korean.split('/')[0]) || picked.korean;
      const gender = state.cards.length % 2 === 0 ? 'female' : 'male';
      return {
        id: 'dict_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        type: 'dictation_sprint',
        category: 'dictation',
        item: picked,
        voiceGender: gender,
        targetSentence: cleanTarget,
        choseongHint: getChoseongHint(cleanTarget),
        userText: '',
        hintShown: false,
        viShown: false,
        completed: false,
      };
    }

    if (state.focusFilter === 'speaking') {
      const slotType = state.cards.length % 3;
      if (slotType === 1) {
        const qas = window.KLALearning?.koreanQAs ? window.KLALearning.koreanQAs(filterLid) : [];
        if (qas.length) {
          const qa = qas[Math.floor(Math.random() * qas.length)];
          return {
            id: 'spk_qa_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            type: 'speak_qa',
            category: 'speaking',
            item: { korean: qa.q, vi: qa.a, lid: qa.lid },
            questionKorean: qa.q,
            expectedSpeech: qa.a,
            choseongHint: getChoseongHint(qa.a),
            showQText: false,
            hintShown: false,
            completed: false,
          };
        }
      }
      if (slotType === 2) {
        const sits = getSituationPool(filterLid);
        if (sits.length) {
          const s = sits[Math.floor(Math.random() * sits.length)];
          const expected = stripVariantParens(s.korean.split('/')[0]) || s.korean;
          return {
            id: 'spk_sit_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            type: 'speak_situation',
            category: 'speaking',
            item: s,
            viPrompt: s.viPrompt,
            expectedSpeech: expected,
            choseongHint: getChoseongHint(expected),
            hintShown: false,
            revealed: false,
            completed: false,
          };
        }
      }
      const picked = pool[Math.floor(Math.random() * pool.length)];
      const cleanTarget = stripVariantParens(picked.korean.split('/')[0]) || picked.korean;
      const gender = state.cards.length % 2 === 0 ? 'female' : 'male';
      return {
        id: 'spk_shad_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        type: 'shadow_compare',
        category: 'speaking',
        item: picked,
        voiceGender: gender,
        targetSentence: cleanTarget,
        phoneticHint: window.NoliShadowing?.phoneticHint?.(picked.korean, picked.vi) || '',
        completed: false,
      };
    }

    const dueReviews = getDueReviews(pool, filterLid);
    const activeMistakes = getActiveMistakes(filterLid);

    let sourceItem = null;
    let category = 'curriculum';

    if (state.mode === 'due_3min') {
      if (!Array.isArray(state.due3MinQueue)) {
        state.due3MinQueue = buildDue3MinQueue(pool);
      }
      sourceItem = state.due3MinQueue.shift() || null;
      if (!sourceItem) return null;
      category = 'srs_review';
    } else if (state.focusFilter === 'favorites') {
      const favPool = getFavoritesPool(pool, filterLid);
      if (!favPool.length) {
        return {
          id: 'stream_favorites_empty_' + Date.now(),
          type: 'favorites_empty',
          category: 'favorites',
          completed: true,
        };
      }
      sourceItem = favPool[Math.floor(Math.random() * favPool.length)];
      category = 'favorites';
    } else if (state.focusFilter === 'mistakes') {
      if (!activeMistakes.length) {
        return {
          id: 'stream_mistakes_empty_' + Date.now(),
          type: 'mistakes_cleared',
          category: 'mistake_rescue',
          completed: true,
        };
      }
      const mist = activeMistakes[Math.floor(Math.random() * activeMistakes.length)];
      sourceItem = pool.find((it) => cleanCompact(it.korean) === cleanCompact(mist.korean)) || {
        korean: mist.korean,
        vi: mist.vi || '',
        lid: mist.lessonId || 'l_snu1a_01',
        lessonTitle: mist.lessonTitle || 'Sổ lỗi sai',
      };
      category = 'mistake_rescue';
    } else {
      const rand = Math.random();
      if (rand < 0.4 && dueReviews.length > 0) {
        sourceItem = dueReviews[Math.floor(Math.random() * dueReviews.length)];
        category = 'srs_review';
      } else if (rand < 0.6 && activeMistakes.length > 0) {
        const mist = activeMistakes[Math.floor(Math.random() * activeMistakes.length)];
        sourceItem = pool.find((it) => cleanCompact(it.korean) === cleanCompact(mist.korean)) || {
          korean: mist.korean,
          vi: mist.vi || '',
          lid: mist.lessonId || 'l_snu1a_01',
          lessonTitle: mist.lessonTitle || 'Sổ lỗi sai',
        };
        category = 'mistake_rescue';
      } else {
        sourceItem = pool[Math.floor(Math.random() * pool.length)];
        category = 'curriculum';
      }
    }

    // Chill Immersion Mode (natural i+1 absorption, no tests or penalties)
    if (state.focusFilter === 'immersion') {
      const exposures = getExposures();
      const chillCandidates = [...pool].sort(
        (a, b) => (exposures[cleanCompact(a.korean)] || 0) - (exposures[cleanCompact(b.korean)] || 0),
      );
      const topSlice = chillCandidates.slice(0, Math.min(24, chillCandidates.length));
      const picked = topSlice[Math.floor(Math.random() * topSlice.length)] || pool[0];
      const fullSentence = resolveImmersionSentence(picked, multiPool);
      const sentenceMatch = (multiPool || []).find((m) => cleanCompact(m.korean) === cleanCompact(fullSentence));
      const cleanWord = stripVariantParens(picked.korean);
      const isSameAsChunk = cleanCompact(fullSentence) === cleanCompact(cleanWord);
      return {
        id: `chill_${picked.id || Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'chill_immersion',
        category: 'immersion',
        item: picked,
        displayKorean: isSameAsChunk ? cleanWord : fullSentence,
        focusWord: isSameAsChunk ? '' : cleanWord,
        meaningVi: (sentenceMatch && sentenceMatch.vi) || picked.vi || '',
        focusVi: isSameAsChunk ? '' : picked.vi || '',
        exposureCount: exposures[cleanCompact(picked.korean)] || 0,
        completed: false,
      };
    }

    // Choose allowed card types respecting filter & interleaving cadence
    let allowedTypes;
    if (state.focusFilter === 'korean_qa') {
      allowedTypes = ['korean_qa'];
    } else if (state.focusFilter === 'listening') {
      allowedTypes = ['listening_cd', 'ear_spelling', 'quick_choice'];
    } else if (state.focusFilter === 'typing') {
      allowedTypes = ['micro_writing'];
    } else if (state.focusFilter === 'favorites' || state.mode === 'due_3min') {
      allowedTypes = ['quick_choice', 'listening_cd', 'micro_writing', 'cloze_scramble'];
    } else {
      allowedTypes = ['micro_input', 'quick_choice', 'korean_qa', 'ear_spelling', 'listening_cd', 'cloze_scramble', 'micro_writing'];
    }

    const canScrambleItem =
      !(/[()\/]/.test(sourceItem.korean)) &&
      sourceItem.korean.trim().split(/\s+/).filter(Boolean).length >= 2;
    if (!canScrambleItem && !multiPool.length) {
      allowedTypes = allowedTypes.filter((t) => t !== 'cloze_scramble');
    }

    const filteredCandidates = allowedTypes.filter((t) => !state.recentTypes.slice(-1).includes(t));
    const pickFrom = filteredCandidates.length ? filteredCandidates : allowedTypes;
    const cardType = pickFrom[Math.floor(Math.random() * pickFrom.length)] || 'quick_choice';

    state.recentTypes.push(cardType);
    if (state.recentTypes.length > 5) state.recentTypes.shift();

    const cardId = 'stream_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);

    if (cardType === 'korean_qa') {
      const qas = window.KLALearning?.koreanQAs ? window.KLALearning.koreanQAs(filterLid) : [];
      if (qas.length) {
        const qa = qas[Math.floor(Math.random() * qas.length)];
        const opts = shuffle([qa.a, ...(qa.pool || [])]).slice(0, 4);
        return {
          id: cardId,
          type: 'korean_qa',
          category: 'korean_qa',
          item: { ...sourceItem, korean: qa.q, vi: qa.a, lid: qa.lid },
          question: esc(qa.q),
          promptKorean: qa.q,
          options: opts,
          correctAnswer: qa.a,
          isAudioPrompt: false,
          completed: false,
        };
      }
    }

    if (cardType === 'micro_input') {
      return {
        id: cardId,
        type: 'micro_input',
        category,
        item: sourceItem,
        title:
          category === 'mistake_rescue'
            ? '📓 Ôn lại từ trong Sổ lỗi'
            : category === 'srs_review'
              ? '🔔 Ôn tập đến hạn SRS'
              : '📖 Từ vựng & Mẫu câu Seoul 1A',
        completed: false,
      };
    }

    if (cardType === 'quick_choice') {
      const distractors = pickDistractors(sourceItem, pool, 'vi', 3);
      const options = shuffle([sourceItem.vi, ...distractors]);
      const isAudioPrompt = state.focusFilter === 'listening' || state.consecutiveCorrect >= 3;

      return {
        id: cardId,
        type: 'quick_choice',
        category,
        item: sourceItem,
        isAudioPrompt,
        question: isAudioPrompt
          ? '🎧 듣고 맞는 뜻을 고르세요 (Nghe & chọn nghĩa đúng):'
          : `<b>${esc(sourceItem.korean)}</b> — Chọn nghĩa tiếng Việt đúng:`,
        promptKorean: sourceItem.korean,
        options,
        correctAnswer: sourceItem.vi,
        userAnswer: null,
        isCorrect: null,
        completed: false,
      };
    }

    if (cardType === 'ear_spelling') {
      const earList = window.KLALearning?.earSpellingDrills ? window.KLALearning.earSpellingDrills(filterLid) : [];
      if (earList.length) {
        const dr = earList[Math.floor(Math.random() * earList.length)];
        const opts = shuffle([dr.spelling, ...(dr.wrongs || [])]).slice(0, 4);
        return {
          id: cardId,
          type: 'ear_spelling',
          category: 'listening',
          item: { ...sourceItem, korean: dr.spelling, vi: `${dr.phonetic} · ${dr.rule}` },
          promptKorean: dr.spelling,
          phoneticShown: dr.phonetic,
          ruleNote: dr.rule,
          options: opts,
          correctAnswer: dr.spelling,
          isAudioPrompt: true,
          completed: false,
        };
      }
    }

    if (cardType === 'listening_cd') {
      const distractors = pickDistractors(sourceItem, pool, 'korean', 3);
      const options = shuffle([sourceItem.korean, ...distractors]);

      return {
        id: cardId,
        type: 'listening_cd',
        category,
        item: sourceItem,
        promptKorean: sourceItem.korean,
        question: '💿 듣고 맞는 한국어 표현을 고르세요 (Nghe & chọn câu tiếng Hàn đúng):',
        options,
        correctAnswer: sourceItem.korean,
        userAnswer: null,
        isCorrect: null,
        completed: false,
      };
    }

    if (cardType === 'cloze_scramble') {
      let scrambleSource = sourceItem;
      if (!canScrambleItem) {
        scrambleSource = multiPool[Math.floor(Math.random() * multiPool.length)];
      }
      const rawTokens = scrambleSource.korean.trim().split(/\s+/).filter(Boolean);
      let chips = shuffle(rawTokens);
      if (chips.join(' ') === rawTokens.join(' ') && rawTokens.length >= 2) {
        chips = rawTokens.length === 2 ? [rawTokens[1], rawTokens[0]] : [...rawTokens].reverse();
      }

      return {
        id: cardId,
        type: 'cloze_scramble',
        category,
        item: scrambleSource,
        question: `문장을 바르게 배열하세요 · Sắp xếp thành câu hoàn chỉnh:<div class="stream-trans-hint">${esc(scrambleSource.vi)}</div>`,
        targetSentence: scrambleSource.korean.trim(),
        chips,
        assembled: [],
        completed: false,
      };
    }

    if (cardType === 'micro_writing') {
      const cleanTarget = stripVariantParens(sourceItem.korean.split('/')[0]);
      return {
        id: cardId,
        type: 'micro_writing',
        category,
        item: sourceItem,
        question: `한국어로 써 보세요 · Viết lại bằng tiếng Hàn:<div class="stream-trans-hint">${esc(sourceItem.vi)}</div>`,
        targetSentence: cleanTarget || sourceItem.korean,
        choseongHint: getChoseongHint(cleanTarget || sourceItem.korean),
        userText: '',
        hintShown: false,
        completed: false,
      };
    }

    return {
      id: cardId,
      type: 'micro_input',
      category: 'curriculum',
      item: sourceItem,
      title: '📖 Mẫu câu trọng tâm',
      completed: false,
    };
  }

  function appendBatch(count = 8) {
    const pool = getPool(state.lessonId);
    const multiPool = getMultiWordPool(state.lessonId);
    if (!pool.length) return;

    const effectiveCount = state.mode === 'due_3min' ? 8 : count;
    for (let i = 0; i < effectiveCount; i++) {
      if (state.focusFilter === 'mistakes' && state.cards.some((c) => c.type === 'mistakes_cleared')) {
        break;
      }
      if (state.focusFilter === 'favorites' && state.cards.some((c) => c.type === 'favorites_empty')) {
        break;
      }
      if (state.mode === 'due_3min' && state.cards.filter((c) => c.type !== 'noli_checkpoint').length >= 8) {
        break;
      }

      if (
        state.focusFilter !== 'immersion' &&
        state.focusFilter !== 'dictation' &&
        state.mode !== 'due_3min' &&
        state.cards.length > 0 &&
        state.cards.length % 20 === 0
      ) {
        state.cards.push({
          id: 'checkpoint_' + Date.now() + '_' + i,
          type: 'noli_checkpoint',
          streak: state.sessionStats.streak,
          xpEarned: state.sessionStats.xpGained,
          cardsCompleted: state.sessionStats.total,
          completed: false,
        });
      }

      const nextCard = generateNextCard(pool, multiPool, state.lessonId);
      if (nextCard) {
        state.cards.push(nextCard);
        if (nextCard.type === 'mistakes_cleared' || nextCard.type === 'favorites_empty' || nextCard.type === 'dictation_summary') {
          break;
        }
      } else {
        break;
      }
    }

    if (
      state.mode === 'due_3min' &&
      state.cards.length > 0 &&
      !state.cards.some((c) => c.isDue3MinComplete)
    ) {
      state.cards.push({
        id: 'checkpoint_due3min_' + Date.now(),
        type: 'noli_checkpoint',
        isDue3MinComplete: true,
        streak: state.sessionStats.streak,
        xpEarned: state.sessionStats.xpGained,
        cardsCompleted: state.sessionStats.total,
        completed: false,
      });
    }

    renderVirtualizedFeed();
  }

  // ─── Sound FX & Smart Adaptive Speech ───────────────────────────────
  function playSound(type) {
    if (!state.soundEnabled) return;
    if (window.KoreanSound) {
      if (type === 'correct') window.KoreanSound.playCorrect();
      else if (type === 'wrong') window.KoreanSound.playIncorrect();
      else if (type === 'checkpoint') window.KoreanSound.playFanfare?.();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (type === 'correct') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.16, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(329.63, ctx.currentTime);
        osc.frequency.setValueAtTime(261.63, ctx.currentTime + 0.14);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
        osc.start();
        osc.stop(ctx.currentTime + 0.28);
      }
    } catch {}
  }

  function speakText(text, opts = {}) {
    const clean = String(text || '').trim();
    if (!clean) return;
    const voiceOpts = {};
    if (opts && opts.voiceGender) voiceOpts.voiceGender = opts.voiceGender;

    if (window.KoreanVoice && typeof window.KoreanVoice.speak === 'function') {
      window.KoreanVoice.speak(clean, voiceOpts);
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'ko-KR';
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    }
  }

  function computeComboXP(base) {
    const streak = state.sessionStats.streak;
    if (streak >= 5) return Math.round(base * 1.5);
    if (streak >= 3) return Math.round(base * 1.2);
    return base;
  }

  function setMascotRemark(korean, subVi = '', tone = 'happy') {
    const reaction = $('streamMascotReaction');
    const remarkEl = $('streamMascotRemark');
    if (reaction) {
      reaction.classList.remove('happy', 'sad', 'cheer');
      void reaction.offsetWidth;
      reaction.classList.add(tone);
    }
    if (remarkEl) {
      remarkEl.innerHTML = `<span class="remark-ko">${esc(korean)}</span>${subVi ? ` <span class="remark-vi">${esc(subVi)}</span>` : ''}`;
      remarkEl.className = `stream-mascot-remark visible ${tone}`;
    }
  }

  // ─── Card Action Handlers ───────────────────────────────────────────
  function advanceToNextCard(delay = 550) {
    setTimeout(() => {
      if (!state.isOpen) return;
      if (state.currentIndex < state.cards.length - 1) {
        const remarkEl = $('streamMascotRemark');
        if (remarkEl) remarkEl.className = 'stream-mascot-remark';
        state.currentIndex++;
        renderVirtualizedFeed();
        scrollToCurrentCard();
        if (state.currentIndex >= state.cards.length - 3) {
          appendBatch(6);
        }
        updateTopTicker();
      }
    }, delay);
  }

  function handleChoice(cardIndex, chosenOption, btnEl) {
    const card = state.cards[cardIndex];
    if (!card || card.completed) return;

    card.completed = true;
    card.userAnswer = chosenOption;
    state.sessionStats.total++;

    const isCorrect = cleanCompact(chosenOption) === cleanCompact(card.correctAnswer);
    card.isCorrect = isCorrect;

    const parent = btnEl?.closest('.stream-options-grid');
    if (parent) {
      parent.querySelectorAll('.stream-option-btn').forEach((b) => {
        b.disabled = true;
        const optVal = state.cards[cardIndex]?.options[Number(b.dataset.optIndex)];
        if (cleanCompact(optVal) === cleanCompact(card.correctAnswer)) {
          b.classList.add('correct');
        } else if (b === btnEl && !isCorrect) {
          b.classList.add('wrong');
        }
      });
    }

    syncItemOutcome(card, isCorrect);

    if (isCorrect) {
      playSound('correct');
      state.sessionStats.correct++;
      state.sessionStats.streak++;
      state.consecutiveCorrect++;
      if (state.sessionStats.streak > state.sessionStats.maxStreak) {
        state.sessionStats.maxStreak = state.sessionStats.streak;
      }

      const xpAmount = computeComboXP(10);
      state.sessionStats.xpGained += xpAmount;
      window.NoliXP?.add?.(xpAmount, state.sessionStats.streak >= 3 ? `Dòng chảy Combo x${state.sessionStats.streak}` : 'Dòng chảy vô tận');

      const koMsg =
        state.sessionStats.streak >= 5
          ? `🔥 Chuỗi ${state.sessionStats.streak} câu chuẩn!`
          : state.sessionStats.streak >= 3
            ? `⚡ Rất tốt! (${state.sessionStats.streak} câu đúng)`
            : 'Chính xác!';
      setMascotRemark(koMsg, '', 'happy');
      updateTopTicker();
      advanceToNextCard(650);
    } else {
      playSound('wrong');
      state.sessionStats.wrong++;
      state.sessionStats.streak = 0;
      state.consecutiveCorrect = 0;
      setMascotRemark('Xem lại đáp án bên dưới nhé.', '', 'sad');
      updateTopTicker();

      const explainBox = $(`explain_${card.id}`);
      if (explainBox) explainBox.classList.remove('hidden');

      // Spaced recovery 3 cards later
      const reCard = generateNextCard([card.item], [], state.lessonId);
      if (reCard && reCard.type !== 'mistakes_cleared') {
        reCard.item = card.item;
        reCard.category = 'mistake_rescue';
        state.cards.splice(Math.min(state.cards.length, state.currentIndex + 3), 0, reCard);
      }
    }
  }

  function handleScrambleAdd(cardIndex, chipWord, chipIndex) {
    const card = state.cards[cardIndex];
    if (!card || card.completed) return;
    card.assembled.push({ word: chipWord, origIndex: chipIndex });
    renderAssembledSentence(cardIndex);
  }

  function handleScrambleRemove(cardIndex, assembledIndex) {
    const card = state.cards[cardIndex];
    if (!card || card.completed) return;
    card.assembled.splice(assembledIndex, 1);
    renderAssembledSentence(cardIndex);
  }

  function renderAssembledSentence(cardIndex) {
    const card = state.cards[cardIndex];
    if (!card) return;
    const dropzone = $(`dropzone_${card.id}`);
    const bank = $(`bank_${card.id}`);
    if (!dropzone || !bank) return;

    dropzone.innerHTML =
      card.assembled
        .map(
          (item, idx) => `
      <button type="button" class="stream-chip assembled" data-stream-action="scramble-remove" data-card-index="${cardIndex}" data-pos="${idx}">
        ${esc(item.word)} <span class="chip-remove-x">&times;</span>
      </button>
    `,
        )
        .join('') || '<span class="dropzone-placeholder">Nhấn các từ bên dưới để ghép câu...</span>';

    const usedIndices = new Set(card.assembled.map((a) => a.origIndex));
    bank.querySelectorAll('.stream-chip.source').forEach((btn) => {
      const idx = parseInt(btn.dataset.chipIndex, 10);
      btn.disabled = usedIndices.has(idx);
    });
  }

  function verifyScramble(cardIndex) {
    const card = state.cards[cardIndex];
    if (!card || card.completed) return;
    if (!card.assembled.length) return;

    const assembledStr = card.assembled.map((a) => a.word).join(' ').trim();
    const isCorrect = cleanCompact(assembledStr) === cleanCompact(card.targetSentence);

    card.completed = true;
    state.sessionStats.total++;

    const dropzone = $(`dropzone_${card.id}`);
    const verifyBtn = $(`verifyBtn_${card.id}`);
    if (verifyBtn) verifyBtn.disabled = true;

    syncItemOutcome(card, isCorrect);

    if (isCorrect) {
      if (dropzone) dropzone.classList.add('correct');
      playSound('correct');
      state.sessionStats.correct++;
      state.sessionStats.streak++;
      state.consecutiveCorrect++;
      if (state.sessionStats.streak > state.sessionStats.maxStreak) {
        state.sessionStats.maxStreak = state.sessionStats.streak;
      }
      const xp = computeComboXP(15);
      state.sessionStats.xpGained += xp;
      window.NoliXP?.add?.(xp, 'Ghép câu dòng chảy');
      setMascotRemark('Ghép câu chuẩn rồi!', '', 'happy');
      updateTopTicker();
      advanceToNextCard(750);
    } else {
      if (dropzone) dropzone.classList.add('wrong');
      playSound('wrong');
      state.sessionStats.wrong++;
      state.sessionStats.streak = 0;
      state.consecutiveCorrect = 0;
      setMascotRemark('Thứ tự từ chưa đúng, thử xem mẫu nhé.', '', 'sad');
      updateTopTicker();

      const explain = $(`explain_${card.id}`);
      if (explain) {
        explain.innerHTML = `
          <div class="explain-title">Câu đúng:</div>
          <p><strong>${esc(card.targetSentence)}</strong></p>
          ${window.KoreanAnatomy ? window.KoreanAnatomy.renderHtml(card.targetSentence, {}, true) : ''}
          <button type="button" class="btn-stream-action" data-stream-action="next">Đã hiểu · Tiếp tục →</button>
        `;
        explain.classList.remove('hidden');
      }
    }
  }

  function verifyWriting(cardIndex) {
    const card = state.cards[cardIndex];
    if (!card || card.completed) return;
    if (card.type === 'dictation_sprint' && state.dictation.finished) return;

    const input = $(`input_${card.id}`);
    const userVal = (input?.value || '').trim();
    if (!userVal) {
      input?.focus();
      return;
    }

    const isDictation = card.type === 'dictation_sprint';
    card.completed = true;
    card.userText = userVal;
    state.sessionStats.total++;

    let isMatch = false;
    if (window.KLALearning?.isAnswer) {
      isMatch =
        window.KLALearning.isAnswer(userVal, card.item) ||
        window.KLALearning.variants(card.targetSentence).some((v) => cleanCompact(v) === cleanCompact(userVal));
    }
    if (!isMatch) {
      isMatch = cleanCompact(userVal) === cleanCompact(card.targetSentence);
    }

    syncItemOutcome(card, isMatch);

    if (isMatch) {
      if (input) input.classList.add('correct');
      playSound('correct');
      state.sessionStats.correct++;
      state.sessionStats.streak++;
      state.consecutiveCorrect++;
      if (state.sessionStats.streak > state.sessionStats.maxStreak) {
        state.sessionStats.maxStreak = state.sessionStats.streak;
      }
      const xp = computeComboXP(isDictation ? 15 : 20);
      state.sessionStats.xpGained += xp;
      if (isDictation) {
        state.dictation.solved++;
        state.dictation.xp += xp;
        updateDictationBar();
      }
      window.NoliXP?.add?.(xp, isDictation ? 'Nghe chép 60s' : 'Luyện viết dòng chảy');
      setMascotRemark('Viết rất chính xác!', '', 'happy');
      updateTopTicker();
      advanceToNextCard(isDictation ? 450 : 750);
    } else {
      if (input) input.classList.add('wrong');
      playSound('wrong');
      state.sessionStats.wrong++;
      state.sessionStats.streak = 0;
      state.consecutiveCorrect = 0;
      if (isDictation) {
        state.dictation.wrong++;
        updateDictationBar();
      }
      setMascotRemark('Gần đúng rồi, xem lại chính tả bên dưới.', '', 'sad');
      updateTopTicker();

      let jamoHtml = '';
      if (isDictation && window.KLALearning?.jamoDiff) {
        const diff = window.KLALearning.jamoDiff(userVal, card.targetSentence);
        if (diff?.items?.length) {
          const pills = diff.items
            .map(
              (it) =>
                `<span class="jamo-diff-char ${it.match ? 'ok' : 'err'}" title="${esc(it.detail || 'Đúng')}">${esc(it.actual || '∅')}${!it.match && it.expected ? `<small>→${esc(it.expected)}</small>` : ''}</span>`,
            )
            .join('');
          jamoHtml = `<div class="recall-jamo-diff"><span class="jamo-diff-label">Soi chính tả từng chữ:</span><div class="jamo-diff-pills">${pills}</div>${diff.summary ? `<div class="jamo-diff-note">${esc(diff.summary)}</div>` : ''}</div>`;
        }
      }

      const explain = $(`explain_${card.id}`);
      if (explain) {
        explain.innerHTML = `
          <div class="explain-title">Đáp án chuẩn:</div>
          <p><strong>${esc(card.targetSentence)}</strong> <button type="button" class="study-action-btn" data-stream-action="speak" ${card.voiceGender ? `data-voice-gender="${card.voiceGender}"` : ''} data-text="${esc(card.targetSentence)}" title="Nghe phát âm">🔊</button></p>
          ${card.item?.vi ? `<div class="stream-dictation-hint-vi">${esc(card.item.vi)}</div>` : ''}
          ${jamoHtml}
          ${window.KoreanAnatomy && card.targetSentence.includes(' ') ? window.KoreanAnatomy.renderHtml(card.targetSentence, {}, true) : ''}
          <button type="button" class="btn-stream-action" data-stream-action="next">Đã hiểu · Tiếp tục →</button>
        `;
        explain.classList.remove('hidden');
      }
    }
  }

  function updateTopTicker() {
    const streakEl = $('streamStreakVal');
    const xpEl = $('streamXPVal');
    const doneEl = $('streamDoneCount');
    const progressFill = $('streamProgressFill');

    if (streakEl) {
      const mult = state.sessionStats.streak >= 5 ? ' x1.5' : state.sessionStats.streak >= 3 ? ' x1.2' : '';
      streakEl.textContent = `${state.sessionStats.streak}${mult}`;
    }
    if (xpEl) xpEl.textContent = `+${state.sessionStats.xpGained}`;
    if (doneEl) doneEl.textContent = state.sessionStats.total;

    if (progressFill) {
      const pct = Math.min(100, Math.max(5, ((state.currentIndex + 1) / Math.max(1, state.cards.length)) * 100));
      progressFill.style.width = `${pct}%`;
    }
  }

  // ─── Virtualized DOM Scroller ───────────────────────────────────────
  function renderVirtualizedFeed() {
    const feed = $('streamFeedTrack');
    if (!feed) return;

    const startIdx = Math.max(0, state.currentIndex - 2);
    const endIdx = Math.min(state.cards.length - 1, state.currentIndex + 2);

    let html = '';
    for (let i = startIdx; i <= endIdx; i++) {
      html += renderCardHTML(state.cards[i], i, i === state.currentIndex);
    }
    feed.innerHTML = html;

    // Auto-rebind Virtual Keyboard target when scrolling onto an active writing card
    const activeCard = state.cards[state.currentIndex];
    if ((activeCard?.type === 'micro_writing' || activeCard?.type === 'dictation_sprint') && window.KoreanKeyboard?.isOpen()) {
      const inp = $(`input_${activeCard.id}`);
      if (inp) window.KoreanKeyboard.activeTarget = inp;
    }
    if ((activeCard?.type === 'dictation_sprint' || activeCard?.type === 'shadow_compare' || activeCard?.type === 'speak_qa') && !activeCard.completed && !activeCard._spokenOnce) {
      activeCard._spokenOnce = true;
      const toSpeak = activeCard.type === 'speak_qa' ? activeCard.questionKorean : activeCard.targetSentence;
      speakText(toSpeak, activeCard.voiceGender ? { voiceGender: activeCard.voiceGender } : {});
    }
    if (activeCard?.type === 'speak_situation' && !activeCard.completed && state.focusFilter === 'speaking') {
      if (state.speakingTimer) clearInterval(state.speakingTimer);
      let left = 5;
      const cdEl = document.getElementById(`sitCountdown_${activeCard.id}`);
      if (cdEl) cdEl.textContent = `⏱️ Hãy bật câu nói: ${left}s`;
      state.speakingTimer = setInterval(() => {
        if (!state.isOpen || state.cards[state.currentIndex]?.id !== activeCard.id) {
          clearInterval(state.speakingTimer);
          state.speakingTimer = null;
          return;
        }
        left--;
        const el = document.getElementById(`sitCountdown_${activeCard.id}`);
        if (!el) return;
        if (left > 0) {
          el.textContent = `⏱️ Hãy bật câu nói: ${left}s`;
        } else {
          el.textContent = '💬 Thử nói thành tiếng rồi kiểm tra nhé!';
          clearInterval(state.speakingTimer);
          state.speakingTimer = null;
        }
      }, 1000);
    }
    mountActiveSpeakingWidgets();
  }

  function renderCardHTML(card, index, isActive) {
    if (!card) return '';
    const activeCls = isActive ? 'active' : '';

    if (card.type === 'shadow_compare') {
      const genderLabel = card.voiceGender === 'male' ? '👨 Giọng nam' : '👩 Giọng nữ';
      return `
        <article class="stream-card speaking-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="stream-card-badge">🔁 Đọc đuổi theo băng · ${genderLabel}</div>
          <div class="stream-hangul-display">
            <span class="hangul-text">${esc(card.targetSentence)}</span>
            ${card.phoneticHint ? `<div class="stream-speak-phonetic">🔊 Cách đọc tự nhiên: <b>${esc(card.phoneticHint)}</b></div>` : ''}
            <button type="button" class="stream-sound-pill" data-stream-action="speak" data-voice-gender="${card.voiceGender}" data-text="${esc(card.targetSentence)}">🔊 Nghe mẫu</button>
          </div>
          ${card.item?.vi ? `<div class="stream-meaning-display">${esc(card.item.vi)}</div>` : ''}
          <div class="stream-speak-compare-box" id="streamShadowCompare_${card.id}"></div>
          <div class="stream-card-footer">
            <button type="button" class="btn-stream-action primary" data-stream-action="speak-self-pass" data-card-index="${index}">✓ Đã nói xong →</button>
            <button type="button" class="btn-stream-action secondary" data-stream-action="next">Bỏ qua →</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'speak_qa') {
      return `
        <article class="stream-card speaking-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="stream-card-badge">💬 Nghe hỏi · Tự nói đáp</div>
          <div class="stream-prompt-box">
            <button type="button" class="stream-cd-play-btn pulse" data-stream-action="speak" data-text="${esc(card.questionKorean)}">
              <span class="cd-icon">🎧</span>
              <span>Nghe câu hỏi tiếng Hàn</span>
            </button>
          </div>
          <div class="stream-writing-hint ${card.hintShown ? '' : 'hidden'}" id="hint_${card.id}">
            <div><b>Câu hỏi:</b> ${esc(card.questionKorean)}</div>
            <div><b>Gợi ý đáp:</b> ${esc(card.choseongHint)} · <i>${esc(card.expectedSpeech)}</i></div>
          </div>
          <div class="stream-speak-status" id="speakStatus_${card.id}">Nghe rồi bấm Mic để trả lời</div>
          <div id="speakFallback_${card.id}"></div>
          <div class="stream-card-footer stream-writing-actions">
            <button type="button" class="btn-stream-action secondary" data-stream-action="hint-writing" data-card-index="${index}">👁️ Gợi ý</button>
            <button type="button" class="btn-stream-action primary" id="speakMicBtn_${card.id}" data-stream-action="speak-mic" data-card-index="${index}">🎙️ Bấm nói</button>
            <button type="button" class="btn-stream-action secondary" data-stream-action="next">Tiếp →</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'speak_situation') {
      return `
        <article class="stream-card speaking-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="stream-card-badge">⚡ Phản xạ nói 5s</div>
          <div class="stream-speak-sit-timer" id="sitCountdown_${card.id}">⏱️ Hãy bật câu nói: 5s</div>
          <div class="stream-question-text">${esc(card.viPrompt)}</div>
          <div class="stream-speak-sample-reveal ${card.revealed ? '' : 'hidden'}" id="sitReveal_${card.id}">
            <div><small>Chữ đầu:</small> <b>${esc(card.choseongHint)}</b></div>
            <div class="wb-s-row"><strong>${esc(card.expectedSpeech)}</strong> <button type="button" class="study-action-btn" data-stream-action="speak" data-text="${esc(card.expectedSpeech)}" title="Nghe câu mẫu">🔊</button></div>
          </div>
          <div class="stream-speak-status" id="speakStatus_${card.id}">Tự nói tiếng Hàn theo tình huống trên</div>
          <div id="speakFallback_${card.id}"></div>
          <div class="stream-card-footer stream-writing-actions">
            <button type="button" class="btn-stream-action secondary" data-stream-action="reveal-sit-speak" data-card-index="${index}">👁️ Đáp án mẫu</button>
            <button type="button" class="btn-stream-action primary" id="speakMicBtn_${card.id}" data-stream-action="speak-mic" data-card-index="${index}">🎙️ Bấm nói</button>
            <button type="button" class="btn-stream-action secondary" data-stream-action="speak-self-pass" data-card-index="${index}">✓ Xong →</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'favorites_empty') {
      return `
        <article class="stream-card checkpoint-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="checkpoint-celebrate-art">
            <img src="./assets/noli-shiba.webp" class="checkpoint-noli-shiba" alt="Noli">
            <span class="checkpoint-accessory-badge">⭐</span>
          </div>
          <h2 class="checkpoint-title">☆ Chưa có từ gắn sao</h2>
          <p class="checkpoint-sub">Khi xem từ vựng trong bài học (Input), chạm nút ☆ bên cạnh bất kỳ câu nào để gom vào danh sách ôn riêng tại đây.</p>
          <div class="stream-card-footer">
            <button type="button" class="btn-stream-action primary" data-stream-action="filter" data-filter="all">🎯 Học Toàn Diện Ngay</button>
            <button type="button" class="btn-stream-action secondary" data-stream-action="close">Đóng</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'dictation_summary') {
      const total = state.dictation.solved + state.dictation.wrong;
      const acc = total ? Math.round((state.dictation.solved / total) * 100) : 0;
      return `
        <article class="stream-card checkpoint-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="checkpoint-celebrate-art">
            <img src="./assets/noli-shiba.webp" class="checkpoint-noli-shiba" alt="Noli">
            <span class="checkpoint-accessory-badge">⏱️</span>
          </div>
          <h2 class="checkpoint-title">⏱️ Hết 60 giây Nghe chép!</h2>
          <p class="checkpoint-sub">Phản xạ nghe &amp; gõ Hangul của bạn vừa hoàn thành chặng 60 giây.</p>
          <div class="checkpoint-stats-row">
            <div class="checkpoint-stat-pill">
              <span class="cp-icon">✓</span>
              <span class="cp-num">${state.dictation.solved}</span>
              <span class="cp-label">câu đúng</span>
            </div>
            <div class="checkpoint-stat-pill">
              <span class="cp-icon">🎯</span>
              <span class="cp-num">${acc}%</span>
              <span class="cp-label">chính xác</span>
            </div>
            <div class="checkpoint-stat-pill">
              <span class="cp-icon">⚡</span>
              <span class="cp-num">+${state.dictation.xp}</span>
              <span class="cp-label">XP sprint</span>
            </div>
          </div>
          <div class="stream-card-footer">
            <button type="button" class="btn-stream-action primary pulse" data-stream-action="restart-dictation">↺ Thi lại 60s</button>
            <button type="button" class="btn-stream-action secondary" data-stream-action="filter" data-filter="all">🎯 Chế độ Toàn diện</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'dictation_sprint') {
      const genderLabel = card.voiceGender === 'male' ? '👨 Giọng nam' : '👩 Giọng nữ';
      return `
        <article class="stream-card writing-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="stream-card-badge">✍️ Nghe chép 60s <span class="stream-dictation-gender">· ${genderLabel}</span></div>
          <div class="stream-prompt-box">
            <button type="button" class="stream-cd-play-btn pulse" data-stream-action="speak" data-voice-gender="${card.voiceGender}" data-text="${esc(card.targetSentence)}">
              <span class="cd-icon">🎧</span>
              <span>Nghe &amp; gõ lại</span>
            </button>
          </div>
          <div class="stream-dictation-hint-vi ${card.viShown ? '' : 'hidden'}" id="dictVi_${card.id}">🇻🇳 ${esc(card.item?.vi || '')}</div>
          <div class="stream-input-wrap">
            <input type="text" class="stream-write-input" id="input_${card.id}" data-card-index="${index}" value="${esc(card.userText || '')}" placeholder="Nghe rồi gõ Hangul vào đây..." autocomplete="off">
            <button type="button" class="stream-vk-btn" data-stream-action="vk" data-input-id="input_${card.id}" title="Mở bàn phím ảo tiếng Hàn">⌨️</button>
          </div>
          <div class="stream-writing-hint ${card.hintShown ? '' : 'hidden'}" id="hint_${card.id}">
            Chữ cái đầu: <b>${esc(card.choseongHint)}</b>
          </div>
          <div class="stream-card-footer stream-writing-actions">
            <button type="button" class="btn-stream-action secondary" data-stream-action="hint-writing" data-card-index="${index}">💡 Chữ đầu</button>
            <button type="button" class="btn-stream-action secondary" data-stream-action="toggle-dictation-vi" data-card-index="${index}">🇻🇳 Nghĩa</button>
            <button type="button" class="btn-stream-action primary" data-stream-action="verify-writing" data-card-index="${index}">Kiểm tra ↵</button>
          </div>
          <div class="stream-explain-box hidden" id="explain_${card.id}">
            <button type="button" class="btn-stream-action" data-stream-action="next">Tiếp tục →</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'mistakes_cleared') {
      return `
        <article class="stream-card checkpoint-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="checkpoint-celebrate-art">
            <img src="./assets/noli-shiba.webp" class="checkpoint-noli-shiba" alt="Noli">
            <span class="checkpoint-accessory-badge">🎓</span>
          </div>
          <h2 class="checkpoint-title">🎉 Tuyệt vời! Sổ lỗi đã sạch!</h2>
          <p class="checkpoint-sub">Hiện không còn câu sai nào chưa tốt nghiệp. Chuyển sang Tổng hợp để học tiếp nhé!</p>
          <div class="stream-card-footer">
            <button type="button" class="btn-stream-action primary" data-stream-action="filter" data-filter="all">🎯 Học Tổng Hợp</button>
            <button type="button" class="btn-stream-action secondary" data-stream-action="close">Đóng</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'chill_immersion') {
      const isSentence = /\s/.test((card.displayKorean || '').trim());
      const cue = window.KLALearning?.conceptCue?.(card.item);
      return `
        <article class="stream-card chill-immersion-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="stream-card-badge chill">☕ Nghe thư giãn · Chạm nghĩa mờ để xem</div>
          <div class="stream-hangul-display">
            ${cue?.visual ? `<div class="chill-concept-cue">${esc(cue.visual)}${cue.koHint ? ` <span>${esc(cue.koHint)}</span>` : ''}</div>` : ''}
            <span class="hangul-text">${esc(card.displayKorean)}</span>
            <button type="button" class="stream-sound-pill" data-stream-action="speak-chill" data-text="${esc(card.displayKorean)}" title="Nghe phát âm chuẩn 1.0x">🔊 Nghe</button>
          </div>
          ${isSentence && window.KoreanAnatomy ? window.KoreanAnatomy.renderHtml(card.displayKorean, {}, true) : ''}
          <div class="chill-meaning-row">
            <div class="stream-meaning-display ${state.chillBlurVi ? 'think-vi-blur' : ''}" data-stream-action="peek-vi" title="Chạm để xem nghĩa Việt">${esc(card.meaningVi)}</div>
            <button type="button" class="chill-blur-toggle" data-stream-action="toggle-chill-blur" title="${state.chillBlurVi ? 'Hiện sẵn nghĩa' : 'Làm mờ nghĩa'}">${state.chillBlurVi ? '👁️' : '🙈'}</button>
          </div>
          ${card.item.lessonTitle ? `<div class="stream-lesson-tag">📖 ${esc(card.item.lessonTitle)}</div>` : ''}
          <div class="stream-card-footer chill-actions">
            <button type="button" class="btn-stream-action chill-auto ${state.autoPlayChill ? 'active' : ''}" id="chillAutoBtn" data-stream-action="chill-toggle-auto">${state.autoPlayChill ? '⏸️ Tạm dừng' : '⏯️ Tự chạy'}</button>
            <button type="button" class="btn-stream-action primary" data-stream-action="chill-seen" data-card-index="${index}">Câu tiếp →</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'micro_input') {
      const isSentence = /\s/.test(card.item.korean.trim());
      return `
        <article class="stream-card micro-input-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="stream-card-badge">${esc(card.title)}</div>
          <div class="stream-hangul-display">
            <span class="hangul-text">${esc(card.item.korean)}</span>
            <button type="button" class="stream-sound-pill" data-stream-action="speak" data-text="${esc(card.item.korean)}">🔊 Nghe phát âm</button>
          </div>
          ${isSentence && window.KoreanAnatomy ? window.KoreanAnatomy.renderHtml(card.item.korean, {}, true) : ''}
          <div class="stream-meaning-display">${esc(card.item.vi)}</div>
          ${card.item.lessonTitle ? `<div class="stream-lesson-tag">📖 ${esc(card.item.lessonTitle)}</div>` : ''}
          <div class="stream-card-footer">
            <button type="button" class="btn-stream-action primary" data-stream-action="next">Tiếp tục →</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'quick_choice' || card.type === 'listening_cd' || card.type === 'korean_qa' || card.type === 'ear_spelling') {
      const isEarSpelling = card.type === 'ear_spelling';
      const isListening = card.type === 'listening_cd' || isEarSpelling || card.isAudioPrompt;
      const isMonolingualQA = card.type === 'korean_qa';
      const targetSpeech = card.promptKorean || card.item.korean;
      return `
        <article class="stream-card choice-card ${isMonolingualQA ? 'korean-qa-card' : ''} ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="stream-card-badge">${isEarSpelling ? '🔊 Phân biệt biến âm' : isListening ? '🎧 Phản xạ nghe' : isMonolingualQA ? '💬 Hỏi đáp tiếng Hàn' : '🎯 Phản xạ nhanh 1 chạm'}</div>
          <div class="stream-prompt-box">
            ${
              isListening
                ? `<button type="button" class="stream-cd-play-btn pulse" data-stream-action="speak" data-text="${esc(targetSpeech)}">
                    <span class="cd-icon">💿</span>
                    <span>Nhấn nghe phát âm</span>
                  </button>`
                : `<div class="stream-question-text">${card.question} <button type="button" class="study-action-btn" data-stream-action="speak" data-text="${esc(targetSpeech)}" title="Nghe phát âm">🔊</button></div>`
            }
          </div>

          <div class="stream-options-grid">
            ${card.options
              .map(
                (opt, optIdx) => `
              <button type="button" class="stream-option-btn ${card.completed && cleanCompact(opt) === cleanCompact(card.correctAnswer) ? 'correct' : card.completed && opt === card.userAnswer ? 'wrong' : ''}" data-stream-action="choose" data-card-index="${index}" data-opt-index="${optIdx}" ${card.completed ? 'disabled' : ''}>
                ${esc(opt)}
              </button>
            `,
              )
              .join('')}
          </div>

          <div class="stream-explain-box ${card.completed && !card.isCorrect ? '' : 'hidden'}" id="explain_${card.id}">
            <div class="explain-title">💡 Xem lại câu này:</div>
            <p><strong>${esc(card.item.korean)}</strong>: ${esc(card.item.vi)}</p>
            ${window.KoreanAnatomy && /\s/.test(card.item.korean) ? window.KoreanAnatomy.renderHtml(card.item.korean, {}, true) : ''}
            <button type="button" class="btn-stream-action" data-stream-action="next">Đã hiểu · Tiếp tục →</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'cloze_scramble') {
      const assembledHtml = card.assembled.length
        ? card.assembled
            .map(
              (item, pos) =>
                `<button type="button" class="stream-chip assembled" data-stream-action="scramble-remove" data-card-index="${index}" data-pos="${pos}">${esc(item.word)} <span class="chip-remove-x">&times;</span></button>`,
            )
            .join('')
        : '<span class="dropzone-placeholder">Nhấn các từ bên dưới để ghép câu...</span>';
      const usedSet = new Set(card.assembled.map((a) => a.origIndex));

      return `
        <article class="stream-card scramble-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="stream-card-badge">🔀 Ghép từ thành câu</div>
          <div class="stream-question-text">${card.question}</div>

          <div class="stream-dropzone" id="dropzone_${card.id}">${assembledHtml}</div>

          <div class="stream-chips-bank" id="bank_${card.id}">
            ${card.chips
              .map(
                (w, chipIdx) => `
              <button type="button" class="stream-chip source" data-stream-action="scramble-add" data-card-index="${index}" data-chip-index="${chipIdx}" ${usedSet.has(chipIdx) || card.completed ? 'disabled' : ''}>
                ${esc(w)}
              </button>
            `,
              )
              .join('')}
          </div>

          <div class="stream-card-footer">
            <button type="button" class="btn-stream-action primary" id="verifyBtn_${card.id}" data-stream-action="verify-scramble" data-card-index="${index}" ${card.completed ? 'disabled' : ''}>Kiểm tra ↵</button>
          </div>

          <div class="stream-explain-box hidden" id="explain_${card.id}">
            <button type="button" class="btn-stream-action" data-stream-action="next">Tiếp tục →</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'micro_writing') {
      return `
        <article class="stream-card writing-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="stream-card-badge">✍️ Tự gõ câu tiếng Hàn</div>
          <div class="stream-question-text">${card.question}</div>

          <div class="stream-input-wrap">
            <input type="text" class="stream-write-input" id="input_${card.id}" data-card-index="${index}" value="${esc(card.userText || '')}" placeholder="Gõ câu tiếng Hàn vào đây..." autocomplete="off">
            <button type="button" class="stream-vk-btn" data-stream-action="vk" data-input-id="input_${card.id}" title="Mở bàn phím ảo tiếng Hàn">⌨️</button>
          </div>

          <div class="stream-writing-hint ${card.hintShown ? '' : 'hidden'}" id="hint_${card.id}">
            Chữ cái đầu: <b>${esc(card.choseongHint)}</b>
          </div>

          <div class="stream-card-footer stream-writing-actions">
            <button type="button" class="btn-stream-action secondary" data-stream-action="hint-writing" data-card-index="${index}">💡 Gợi ý chữ đầu</button>
            <button type="button" class="btn-stream-action primary" data-stream-action="verify-writing" data-card-index="${index}">Kiểm tra ↵</button>
          </div>

          <div class="stream-explain-box hidden" id="explain_${card.id}">
            <button type="button" class="btn-stream-action" data-stream-action="next">Tiếp tục →</button>
          </div>
        </article>
      `;
    }

    if (card.type === 'noli_checkpoint') {
      const equipped = window.NoliGamification?.getEquippedAccessory?.() || { icon: '🧣', name: 'Khăn Quàng Đỏ' };
      const dressupSvg = window.NoliGamification?.renderDressupSVG?.() || '';
      const isDueDone = !!card.isDue3MinComplete;
      return `
        <article class="stream-card checkpoint-card ${activeCls}" id="card_${card.id}" data-index="${index}">
          <div class="checkpoint-celebrate-art">
            <span class="noli-dressup-stage">
              <img src="./assets/noli-shiba.webp" class="checkpoint-noli-shiba" alt="Noli">
              ${dressupSvg}
            </span>
            <span class="checkpoint-accessory-badge">${isDueDone ? '🎯' : equipped.icon}</span>
          </div>
          <h2 class="checkpoint-title">${isDueDone ? '🎯 Hoàn thành Ôn 3 phút hôm nay!' : '🎉 Làm tốt lắm! Tiếp tục nhé?'}</h2>
          <p class="checkpoint-sub">${isDueDone ? 'Bạn vừa hoàn tất chặng ôn nhanh 8 câu đến hạn hôm nay.' : 'Bạn đang giữ nhịp học rất tốt cùng Noli.'}</p>

          <div class="checkpoint-stats-row">
            <div class="checkpoint-stat-pill">
              <span class="cp-icon">🎯</span>
              <span class="cp-num">${state.sessionStats.total}</span>
              <span class="cp-label">câu đã qua</span>
            </div>
            <div class="checkpoint-stat-pill">
              <span class="cp-icon">⚡</span>
              <span class="cp-num">+${state.sessionStats.xpGained}</span>
              <span class="cp-label">XP</span>
            </div>
            <div class="checkpoint-stat-pill">
              <span class="cp-icon">🔥</span>
              <span class="cp-num">${state.sessionStats.maxStreak}</span>
              <span class="cp-label">chuỗi cao nhất</span>
            </div>
          </div>

          <div class="stream-card-footer">
            ${isDueDone ? '<button type="button" class="btn-stream-action primary pulse" data-stream-action="filter" data-filter="all">🎯 Luyện tiếp Tổng hợp</button>' : '<button type="button" class="btn-stream-action primary pulse" data-stream-action="next">Tiếp tục →</button>'}
            <button type="button" class="btn-stream-action secondary" data-stream-action="close">${isDueDone ? '✓ Về trang chủ' : 'Nghỉ ngơi'}</button>
          </div>
        </article>
      `;
    }

    return '';
  }

  function scrollToCurrentCard() {
    const el = document.querySelector(`.stream-card[data-index="${state.currentIndex}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function runChillAutoStep(gen) {
    if (!state.isOpen || !state.autoPlayChill || gen !== state.chillGeneration || state.focusFilter !== 'immersion') return;
    const card = state.cards[state.currentIndex];
    if (!card) return;
    const text = card.displayKorean || card.item?.korean || '';
    const scheduleAdvance = () => {
      if (!state.isOpen || !state.autoPlayChill || gen !== state.chillGeneration) return;
      state.chillTimer = setTimeout(() => {
        if (!state.isOpen || !state.autoPlayChill || gen !== state.chillGeneration) return;
        incrementExposure(card.item?.korean);
        if (state.currentIndex >= state.cards.length - 3) appendBatch(6);
        if (state.currentIndex < state.cards.length - 1) {
          state.currentIndex++;
          renderVirtualizedFeed();
          scrollToCurrentCard();
          updateTopTicker();
          runChillAutoStep(gen);
        } else {
          stopChillAutoPlay();
        }
      }, 2200);
    };
    if (window.KoreanVoice?.speak && text) {
      window.KoreanVoice.speak(text, {
        rate: 1.0,
        onEnd: scheduleAdvance,
        onError: scheduleAdvance,
      });
    } else {
      scheduleAdvance();
    }
  }

  function setFilter(filter, opts = {}) {
    if (!['all', 'immersion', 'korean_qa', 'listening', 'mistakes', 'typing', 'dictation', 'favorites', 'speaking'].includes(filter)) return;
    stopChillAutoPlay();
    stopDictationSprint();
    stopSpeakingCardMedia();
    state.focusFilter = filter;
    if (!opts.keepMode) {
      state.due3MinQueue = null;
      state.mode =
        filter === 'mistakes'
          ? 'mistakes'
          : filter === 'immersion'
            ? 'immersion'
            : filter === 'korean_qa'
              ? 'korean_qa'
              : filter === 'dictation'
                ? 'dictation'
                : filter === 'favorites'
                  ? 'favorites'
                  : filter === 'speaking'
                    ? 'speaking'
                    : state.lessonId
                      ? 'lesson'
                      : 'global';
    }
    state.cards = [];
    state.currentIndex = 0;
    state.recentTypes = [];

    const modal = $('infiniteStreamModal');
    if (modal) modal.classList.toggle('chill-zen-mode', filter === 'immersion');

    document.querySelectorAll('.stream-filter-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === filter);
    });

    const modeBadge = $('streamModeBadge');
    const labels = {
      all: 'Tổng hợp',
      immersion: 'Thư giãn',
      korean_qa: 'Hỏi đáp Hàn',
      listening: 'Nghe hiểu',
      mistakes: 'Sổ lỗi',
      typing: 'Tập gõ',
      dictation: 'Nghe chép 60s',
      favorites: 'Từ gắn sao',
      speaking: 'Luyện nói',
    };
    const secondaryLabels = {
      mistakes: '📓 Sổ lỗi',
      favorites: '⭐ Từ sao',
      dictation: '⏱️ 60s',
      korean_qa: '🇰🇷 Thuần Hàn',
    };
    const moreBtn = $('streamMoreFilterBtn');
    const moreWrap = $('streamMoreFilters');
    if (moreBtn) {
      const isSecondary = !!secondaryLabels[filter];
      moreBtn.classList.toggle('active', isSecondary);
      moreBtn.textContent = isSecondary ? `${secondaryLabels[filter]} ▾` : '⋯ Khác';
      moreBtn.setAttribute('aria-expanded', 'false');
    }
    if (moreWrap) moreWrap.classList.add('hidden');

    if (modeBadge) {
      modeBadge.textContent =
        state.mode === 'due_3min'
          ? 'Ôn 3 phút'
          : state.lessonId
            ? `${state.lessonId.toUpperCase()} · ${labels[filter]}`
            : labels[filter];
    }

    if (filter === 'dictation') {
      startDictationSprint();
    } else {
      updateDictationBar();
    }

    appendBatch(state.batchSize);
    updateTopTicker();
  }

  function initDelegatedListeners() {
    const track = $('streamFeedTrack');
    const modal = $('infiniteStreamModal');
    if (track && !track._streamBound) {
      track._streamBound = true;
      track.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-stream-action]');
        if (!btn) return;
        const action = btn.dataset.streamAction;

        if (action === 'speak') {
          speakText(btn.dataset.text, btn.dataset.voiceGender ? { voiceGender: btn.dataset.voiceGender } : {});
        } else if (action === 'toggle-speak-q') {
          const idx = Number(btn.dataset.cardIndex);
          const c = state.cards[idx];
          if (c) {
            c.showQText = !c.showQText;
            const el = $(`speakQText_${c.id}`);
            if (el) el.classList.toggle('hidden', !c.showQText);
          }
        } else if (action === 'reveal-sit-speak') {
          const idx = Number(btn.dataset.cardIndex);
          const c = state.cards[idx];
          if (c) {
            c.revealed = !c.revealed;
            const el = $(`sitReveal_${c.id}`);
            if (el) el.classList.toggle('hidden', !c.revealed);
          }
        } else if (action === 'speak-mic') {
          startStreamSpeakQuiz(Number(btn.dataset.cardIndex));
        } else if (action === 'speak-self-pass') {
          const idx = Number(btn.dataset.cardIndex);
          const c = state.cards[idx];
          if (c && !c.completed) {
            c.completed = true;
            state.sessionStats.total++;
            state.sessionStats.correct++;
            state.sessionStats.streak++;
            state.consecutiveCorrect++;
            if (state.sessionStats.streak > state.sessionStats.maxStreak) {
              state.sessionStats.maxStreak = state.sessionStats.streak;
            }
            const xp = computeComboXP(15);
            state.sessionStats.xpGained += xp;
            window.NoliXP?.add?.(xp, 'Shadowing dòng chảy');
            playSound('correct');
            syncItemOutcome(c, true);
            updateTopTicker();
          }
          advanceToNextCard(300);
        } else if (action === 'toggle-dictation-vi') {
          const idx = Number(btn.dataset.cardIndex);
          const c = state.cards[idx];
          if (c) {
            c.viShown = !c.viShown;
            const viEl = $(`dictVi_${c.id}`);
            if (viEl) viEl.classList.toggle('hidden', !c.viShown);
          }
        } else if (action === 'restart-dictation') {
          setFilter('dictation');
        } else if (action === 'speak-chill') {
          const text = String(btn.dataset.text || '').trim();
          if (text && window.KoreanVoice?.speak) {
            window.KoreanVoice.speak(text, { rate: 1.0 });
          } else {
            speakText(text);
          }
        } else if (action === 'peek-vi') {
          btn.classList.toggle('vi-peek');
        } else if (action === 'toggle-chill-blur') {
          state.chillBlurVi = !state.chillBlurVi;
          renderVirtualizedFeed();
        } else if (action === 'chill-seen') {
          const idx = Number(btn.dataset.cardIndex);
          const c = state.cards[idx];
          if (c) {
            c.completed = true;
            incrementExposure(c.item?.korean);
            if (typeof window.recordDailyStreak === 'function') {
              window.recordDailyStreak();
              if (typeof window.save === 'function') window.save();
            }
          }
          if (state.autoPlayChill) {
            stopChillAutoPlay();
          }
          advanceToNextCard(160);
        } else if (action === 'chill-later') {
          const idx = Number(btn.dataset.cardIndex);
          const c = state.cards[idx];
          if (c) {
            c.completed = true;
            const copy = {
              ...c,
              id: `chill_later_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              completed: false,
            };
            state.cards.splice(Math.min(state.cards.length, idx + 4), 0, copy);
          }
          if (state.autoPlayChill) {
            stopChillAutoPlay();
          }
          advanceToNextCard(160);
        } else if (action === 'chill-toggle-auto') {
          if (state.autoPlayChill) {
            stopChillAutoPlay();
          } else {
            state.autoPlayChill = true;
            const autoBtn = $('chillAutoBtn');
            if (autoBtn) {
              autoBtn.classList.add('active');
              autoBtn.textContent = '⏸️ Dừng tự phát';
            }
            const gen = ++state.chillGeneration;
            runChillAutoStep(gen);
          }
        } else if (action === 'next') {
          nextCard();
        } else if (action === 'close') {
          close();
        } else if (action === 'filter') {
          setFilter(btn.dataset.filter);
        } else if (action === 'choose') {
          const idx = Number(btn.dataset.cardIndex);
          const optIdx = Number(btn.dataset.optIndex);
          const opt = state.cards[idx]?.options?.[optIdx];
          if (opt !== undefined) handleChoice(idx, opt, btn);
        } else if (action === 'scramble-add') {
          const idx = Number(btn.dataset.cardIndex);
          const chipIdx = Number(btn.dataset.chipIndex);
          const word = state.cards[idx]?.chips?.[chipIdx];
          if (word !== undefined) handleScrambleAdd(idx, word, chipIdx);
        } else if (action === 'scramble-remove') {
          const idx = Number(btn.dataset.cardIndex);
          const pos = Number(btn.dataset.pos);
          handleScrambleRemove(idx, pos);
        } else if (action === 'verify-scramble') {
          verifyScramble(Number(btn.dataset.cardIndex));
        } else if (action === 'verify-writing') {
          verifyWriting(Number(btn.dataset.cardIndex));
        } else if (action === 'hint-writing') {
          const idx = Number(btn.dataset.cardIndex);
          const c = state.cards[idx];
          if (c) {
            c.hintShown = true;
            const hintBox = $(`hint_${c.id}`);
            if (hintBox) hintBox.classList.remove('hidden');
          }
        } else if (action === 'vk') {
          const inp = $(btn.dataset.inputId);
          if (inp && window.KoreanKeyboard) {
            window.KoreanKeyboard.activeTarget = inp;
            inp.focus();
            window.KoreanKeyboard.toggle();
          }
        }
      });

      track.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.classList.contains('stream-write-input')) {
          e.preventDefault();
          verifyWriting(Number(e.target.dataset.cardIndex));
        }
      });
    }

    if (modal && !modal._filterBound) {
      modal._filterBound = true;
      modal.querySelectorAll('.stream-filter-pill').forEach((btn) => {
        btn.addEventListener('click', () => setFilter(btn.dataset.filter));
      });
      const moreBtn = $('streamMoreFilterBtn');
      const moreWrap = $('streamMoreFilters');
      if (moreBtn && moreWrap) {
        moreBtn.addEventListener('click', () => {
          const openNow = moreWrap.classList.toggle('hidden');
          moreBtn.setAttribute('aria-expanded', String(!openNow));
        });
      }
    }

    // Touch Swipe support for natural mobile navigation
    const viewport = $('streamViewport');
    if (viewport && !viewport._swipeBound) {
      viewport._swipeBound = true;
      let startY = 0;
      let startTime = 0;
      viewport.addEventListener(
        'touchstart',
        (e) => {
          startY = e.touches[0]?.clientY || 0;
          startTime = Date.now();
        },
        { passive: true },
      );
      viewport.addEventListener(
        'touchend',
        (e) => {
          const endY = e.changedTouches[0]?.clientY || 0;
          const dy = startY - endY;
          const dt = Date.now() - startTime;
          if (dt < 450 && Math.abs(dy) > 75 && !e.target.closest('input, textarea, .stream-dropzone')) {
            if (dy > 0) nextCard();
            else prevCard();
          }
        },
        { passive: true },
      );
    }
  }

  function initKeyboardListeners() {
    if (window._infiniteStreamKeysBound) return;
    window._infiniteStreamKeysBound = true;
    window.addEventListener('keydown', (e) => {
      if (!state.isOpen) return;
      const inInput = e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA';

      if (e.key === 'Escape') {
        close();
      } else if ((e.key === 'ArrowDown' || e.key === 'PageDown') && !inInput) {
        e.preventDefault();
        nextCard();
      } else if ((e.key === 'ArrowUp' || e.key === 'PageUp') && !inInput) {
        e.preventDefault();
        prevCard();
      } else if (e.key >= '1' && e.key <= '4' && !inInput) {
        const card = state.cards[state.currentIndex];
        if (card && (card.type === 'quick_choice' || card.type === 'listening_cd' || card.type === 'korean_qa' || card.type === 'ear_spelling') && !card.completed) {
          const optIdx = parseInt(e.key, 10) - 1;
          const activeCardEl = document.querySelector(`.stream-card[data-index="${state.currentIndex}"]`);
          const btns = activeCardEl?.querySelectorAll('.stream-option-btn');
          if (btns && btns[optIdx]) btns[optIdx].click();
        }
      }
    });
  }

  // ─── Modal Lifecycle ────────────────────────────────────────────────
  function initDOM() {
    if ($('infiniteStreamModal')) return;

    const modal = document.createElement('div');
    modal.id = 'infiniteStreamModal';
    modal.className = 'modal infinite-stream-modal';
    modal.innerHTML = `
      <div class="stream-container">
        <header class="stream-header">
          <div class="stream-header-left">
            <button type="button" class="stream-btn-exit" onclick="NoliInfiniteStream.close()" title="Thoát dòng chảy (Esc)" aria-label="Thoát">✕</button>
            <div class="stream-title-group">
              <h3 class="stream-title">Dòng Chảy</h3>
              <span class="stream-badge-mode" id="streamModeBadge">Tổng hợp</span>
            </div>
          </div>

          <div class="stream-stats-bar">
            <div class="stream-stat-chip" title="Chuỗi trả lời đúng liên tiếp">
              <span class="stat-icon">🔥</span>
              <span class="stat-val" id="streamStreakVal">0</span>
            </div>
            <div class="stream-stat-chip xp-chip" title="Điểm XP kiếm được trong phiên này">
              <span class="stat-icon">⚡</span>
              <span class="stat-val" id="streamXPVal">+0</span>
            </div>
          </div>

          <div class="stream-header-right">
            <button type="button" class="stream-icon-btn" id="streamSoundBtn" onclick="NoliInfiniteStream.toggleSound()" title="Bật/Tắt âm thanh">🔊</button>
            <div class="stream-mascot-pill" id="streamMascotReaction" title="Bạn học Noli Shiba">
              <img src="./assets/noli-shiba.webp" class="noli-shiba" alt="Noli" width="28" height="28">
              <span class="mascot-accessory-bubble" id="streamMascotAccessory">🧣</span>
            </div>
          </div>
        </header>

        <div class="stream-filter-bar" role="toolbar" aria-label="Chế độ dòng chảy">
          <button type="button" class="stream-filter-pill active" data-filter="all">🎯 Tổng hợp</button>
          <button type="button" class="stream-filter-pill" data-filter="listening">🎧 Nghe hiểu</button>
          <button type="button" class="stream-filter-pill" data-filter="speaking">🎙️ Luyện nói</button>
          <button type="button" class="stream-filter-pill" data-filter="typing">✍️ Tập gõ</button>
          <button type="button" class="stream-filter-pill" data-filter="immersion">☕ Thư giãn</button>
          <button type="button" class="stream-more-filter-btn" id="streamMoreFilterBtn" aria-expanded="false">⋯ Khác</button>
        </div>
        <div class="stream-more-filters hidden" id="streamMoreFilters" role="group" aria-label="Chế độ nâng cao">
          <button type="button" class="stream-filter-pill" data-filter="mistakes">📓 Sổ lỗi</button>
          <button type="button" class="stream-filter-pill" data-filter="favorites">⭐ Từ gắn sao</button>
          <button type="button" class="stream-filter-pill" data-filter="dictation">⏱️ Nghe chép 60s</button>
          <button type="button" class="stream-filter-pill" data-filter="korean_qa">🇰🇷 Hỏi đáp Hàn</button>
        </div>

        <div class="stream-mascot-remark" id="streamMascotRemark" aria-live="polite"></div>
        <div class="stream-dictation-bar hidden" id="streamDictationBar"></div>

        <div class="stream-viewport" id="streamViewport">
          <div class="stream-feed-track" id="streamFeedTrack"></div>
        </div>

        <footer class="stream-footer">
          <div class="stream-progress-bar-wrap">
            <div class="stream-progress-fill" id="streamProgressFill" style="width: 5%;"></div>
          </div>
          <div class="stream-footer-controls">
            <span class="stream-hint-text" id="streamNavHint">Lướt hoặc dùng ↑ / ↓</span>
            <div class="stream-nav-arrows">
              <button type="button" class="stream-arrow-btn" onclick="NoliInfiniteStream.prevCard()" title="Câu trước (↑)">↑</button>
              <button type="button" class="stream-arrow-btn primary" onclick="NoliInfiniteStream.nextCard()" title="Câu tiếp theo (↓)">↓</button>
            </div>
          </div>
        </footer>
      </div>
    `;
    document.body.appendChild(modal);
    initDelegatedListeners();
    initKeyboardListeners();
  }

  function open(options = {}) {
    initDOM();

    state.isOpen = true;
    state.mode = options.mode || 'global';
    state.focusFilter =
      options.mode === 'mistakes'
        ? 'mistakes'
        : options.mode === 'dictation'
          ? 'dictation'
          : options.mode === 'favorites'
            ? 'favorites'
            : options.mode === 'speaking'
              ? 'speaking'
              : options.filter || 'all';
    state.due3MinQueue = null;
    state.lessonId = options.lessonId || null;
    state.cards = [];
    state.currentIndex = 0;
    state.consecutiveCorrect = 0;
    state.recentTypes = [];
    state.sessionStats = {
      correct: 0,
      wrong: 0,
      total: 0,
      xpGained: 0,
      streak: 0,
      maxStreak: 0,
    };

    const equipped = window.NoliGamification?.getEquippedAccessory?.() || { icon: '🧣', name: 'Khăn Quàng Đỏ' };
    const accBubble = $('streamMascotAccessory');
    if (accBubble) accBubble.textContent = equipped.icon;
    window.NoliGamification?.updateAppMascotBadge?.();

    const remarkEl = $('streamMascotRemark');
    if (remarkEl) {
      remarkEl.className = 'stream-mascot-remark';
      remarkEl.textContent = '';
    }

    setFilter(state.focusFilter, { keepMode: state.mode === 'due_3min' });

    const modal = $('infiniteStreamModal');
    if (modal) modal.classList.add('active');
    document.body.classList.add('in-infinite-stream');
  }

  function close() {
    state.isOpen = false;
    stopChillAutoPlay();
    stopDictationSprint();
    stopSpeakingCardMedia();
    window.NoliShadowing?.cleanupAll?.();
    window.KoreanVoice?.tts?.stop();
    const modal = $('infiniteStreamModal');
    if (modal) modal.classList.remove('active');
    document.body.classList.remove('in-infinite-stream');
    window.SeoulUI?.dashboard?.();
  }

  function nextCard() {
    if (state.autoPlayChill) stopChillAutoPlay();
    stopSpeakingCardMedia();
    const remarkEl = $('streamMascotRemark');
    if (remarkEl) remarkEl.className = 'stream-mascot-remark';
    if (state.currentIndex < state.cards.length - 1) {
      state.currentIndex++;
      renderVirtualizedFeed();
      scrollToCurrentCard();
      if (state.currentIndex >= state.cards.length - 3) {
        appendBatch(6);
      }
      updateTopTicker();
    }
  }

  function prevCard() {
    if (state.autoPlayChill) stopChillAutoPlay();
    stopSpeakingCardMedia();
    const remarkEl = $('streamMascotRemark');
    if (remarkEl) remarkEl.className = 'stream-mascot-remark';
    if (state.currentIndex > 0) {
      state.currentIndex--;
      renderVirtualizedFeed();
      scrollToCurrentCard();
      updateTopTicker();
    }
  }

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    const btn = $('streamSoundBtn');
    if (btn) btn.textContent = state.soundEnabled ? '🔊' : '🔇';
  }

  return {
    open,
    close,
    setFilter,
    nextCard,
    prevCard,
    toggleSound,
    speakText,
    handleChoice,
    handleScrambleAdd,
    handleScrambleRemove,
    verifyScramble,
    verifyWriting,
    generateNextCard,
    getDueReviews,
    getActiveMistakes,
    getChoseongHint,
    getState: () => state,
  };
})();
