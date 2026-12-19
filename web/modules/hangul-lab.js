/**
 * NoliKorea V8 — Hangul Foundation Lab (Bài 0: Bảng chữ cái & Ghép âm Hangul)
 * Standalone interactive module requiring zero changes to curriculum.json.
 */
window.NoliHangulLab = (() => {
  'use strict';

  const CONSONANTS = [
    { j: 'ㄱ', rom: 'g/k', sample: '가', name: '기역', hint: 'Nhẹ giữa g và k ở đầu, k ở cuối' },
    { j: 'ㄴ', rom: 'n', sample: '나', name: '니은', hint: 'Giống n tiếng Việt' },
    { j: 'ㄷ', rom: 'd/t', sample: '다', name: '디귿', hint: 'Giống đ nhẹ (không bật hơi)' },
    { j: 'ㄹ', rom: 'r/l', sample: '라', name: '리을', hint: 'r nhẹ ở đầu; uốn lưỡi l ở cuối' },
    { j: 'ㅁ', rom: 'm', sample: '마', name: '미음', hint: 'Giống m' },
    { j: 'ㅂ', rom: 'b/p', sample: '바', name: '비읍', hint: 'Nhẹ giữa b và p' },
    { j: 'ㅅ', rom: 's', sample: '사', name: '시옷', hint: 's nhẹ; gặp ㅣ đọc hơi giống x/sh' },
    { j: 'ㅇ', rom: '-/ng', sample: '아', name: '이응', hint: 'Âm câm ở đầu; đọc ng ở cuối (받침)' },
    { j: 'ㅈ', rom: 'j', sample: '자', name: '지읒', hint: 'Giống ch nhẹ không bật hơi' },
    { j: 'ㅊ', rom: 'ch', sample: '차', name: '치읓', hint: 'ch bật hơi mạnh' },
    { j: 'ㅋ', rom: 'kh', sample: '카', name: '키읔', hint: 'kh bật hơi mạnh' },
    { j: 'ㅌ', rom: 'th', sample: '타', name: '티읕', hint: 'th bật hơi mạnh' },
    { j: 'ㅍ', rom: 'ph', sample: '파', name: '피읖', hint: 'p/ph mím môi bật hơi' },
    { j: 'ㅎ', rom: 'h', sample: '하', name: '히읗', hint: 'Giống h' },
  ];

  const TENSE_CONSONANTS = [
    { j: 'ㄲ', rom: 'kk', sample: '까', hint: 'Căng dây thanh (không bật hơi)' },
    { j: 'ㄸ', rom: 'tt', sample: '따', hint: 't căng chắc' },
    { j: 'ㅃ', rom: 'pp', sample: '빠', hint: 'p căng chắc' },
    { j: 'ㅆ', rom: 'ss', sample: '싸', hint: 'x/s gắt hơn ㅅ' },
    { j: 'ㅉ', rom: 'jj', sample: '짜', hint: 'ch căng chắc' },
  ];

  const VOWELS = [
    { j: 'ㅏ', rom: 'a', sample: '아', hint: 'Há miệng to: a' },
    { j: 'ㅑ', rom: 'ya', sample: '야', hint: 'i + a -> ya' },
    { j: 'ㅓ', rom: 'eo', sample: '어', hint: 'Giữa ơ và o mở miệng dọc' },
    { j: 'ㅕ', rom: 'yeo', sample: '여', hint: 'i + ơ -> yeo' },
    { j: 'ㅗ', rom: 'o', sample: '오', hint: 'Tròn môi gọn: ô' },
    { j: 'ㅛ', rom: 'yo', sample: '요', hint: 'yô' },
    { j: 'ㅜ', rom: 'u', sample: '우', hint: 'Chu môi: u' },
    { j: 'ㅠ', rom: 'yu', sample: '유', hint: 'yu' },
    { j: 'ㅡ', rom: 'eu', sample: '으', hint: 'Căng khóe miệng: ư' },
    { j: 'ㅣ', rom: 'i', sample: '이', hint: 'Giống i' },
  ];

  const COMPOUND_VOWELS = [
    { j: 'ㅐ', rom: 'ae', sample: '애', hint: 'Giống e rộng (hiện đại đọc gần ㅔ)' },
    { j: 'ㅔ', rom: 'e', sample: '에', hint: 'Giống ê/e' },
    { j: 'ㅒ', rom: 'yae', sample: '얘', hint: 'ye' },
    { j: 'ㅖ', rom: 'ye', sample: '예', hint: 'yê (sau ㄱ,ㅍ,ㅎ thường đọc [에])' },
    { j: 'ㅘ', rom: 'wa', sample: '와', hint: 'ㅗ + ㅏ -> oa' },
    { j: 'ㅙ', rom: 'wae', sample: '왜', hint: 'ㅗ + ㅐ -> oe' },
    { j: 'ㅚ', rom: 'oe', sample: '외', hint: 'Đọc gần uê/uây' },
    { j: 'ㅝ', rom: 'wo', sample: '워', hint: 'ㅜ + ㅓ -> uơ' },
    { j: 'ㅞ', rom: 'we', sample: '웨', hint: 'ㅜ + ㅔ -> uê' },
    { j: 'ㅟ', rom: 'wi', sample: '위', hint: 'ㅜ + ㅣ -> uy' },
    { j: 'ㅢ', rom: 'ui', sample: '의', hint: 'ư + i (đầu từ đọc ưi; sở hữu đọc ê)' },
  ];

  const BATCHIM_RULES = [
    { sound: '[ㄱ]', letters: 'ㄱ, ㅋ, ㄲ', examples: '책, 부엌, 밖', note: 'Đều khép cuống họng đọc âm cuối [k] tắt' },
    { sound: '[ㄴ]', letters: 'ㄴ', examples: '산, 눈, 문', note: 'Âm mũi [n]' },
    { sound: '[ㄷ]', letters: 'ㄷ, ㅌ, ㅅ, ㅆ, ㅈ, ㅊ, ㅎ', examples: '곧, 밭, 옷, 있다, 낮, 꽃', note: 'Đặt đầu lưỡi chặn hơi đọc [t] tắt (khi chưa nối âm)' },
    { sound: '[ㄹ]', letters: 'ㄹ', examples: '물, 달, 가을', note: 'Cong lưỡi chạm nướu đọc [l]' },
    { sound: '[ㅁ]', letters: 'ㅁ', examples: '밤, 이름, 김', note: 'Mím hai môi đọc [m]' },
    { sound: '[ㅂ]', letters: 'ㅂ, ㅍ', examples: '집, 밥, 앞, 옆', note: 'Mím môi chặn hơi đọc [p] tắt' },
    { sound: '[ㅇ]', letters: 'ㅇ', examples: '방, 공, 창문', note: 'Âm mũi [ng] (khác hoàn toàn lúc đứng đầu!)' },
  ];

  // Unicode Hangul Syllable tables
  const CHO_LIST = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  const JUNG_LIST = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
  const JONG_LIST = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  const BUILD_FINAL = ['', 'ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅇ'];

  const state = {
    tab: 'alphabet', // 'alphabet' | 'builder' | 'batchim' | 'quiz'
    cho: 'ㄱ',
    jung: 'ㅏ',
    jong: '',
    quiz: {
      target: null,
      options: [],
      voiceGender: 'female',
      familyLabel: '',
      pickedIdx: null,
      isCorrect: null,
      correct: 0,
      total: 0,
      streak: 0,
    },
  };

  const QUIZ_FAMILIES = [
    { label: 'Phụ âm bật hơi / căng (ㄱ·ㅋ·ㄲ)', letters: ['ㄱ', 'ㅋ', 'ㄲ', 'ㅎ'] },
    { label: 'Phụ âm đầu lưỡi (ㄷ·ㅌ·ㄸ·ㄴ)', letters: ['ㄷ', 'ㅌ', 'ㄸ', 'ㄴ'] },
    { label: 'Phụ âm môi (ㅂ·ㅍ·ㅃ·ㅁ)', letters: ['ㅂ', 'ㅍ', 'ㅃ', 'ㅁ'] },
    { label: 'Âm xát & tắc xát (ㅈ·ㅊ·ㅉ·ㅅ·ㅆ)', letters: ['ㅈ', 'ㅊ', 'ㅉ', 'ㅅ', 'ㅆ'] },
    { label: 'Nguyên âm cơ bản (ㅏ·ㅓ·ㅗ·ㅜ·ㅡ·ㅣ)', letters: ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ', 'ㅡ', 'ㅣ'] },
    { label: 'Nguyên âm y- (ㅑ·ㅕ·ㅛ·ㅠ)', letters: ['ㅑ', 'ㅕ', 'ㅛ', 'ㅠ'] },
    { label: 'Nguyên âm ghép (ㅐ·ㅔ·ㅚ·ㅟ·ㅢ)', letters: ['ㅐ', 'ㅔ', 'ㅚ', 'ㅟ', 'ㅢ'] },
  ];

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function composeSyllable(cho, jung, jong) {
    const c = CHO_LIST.indexOf(cho);
    const v = JUNG_LIST.indexOf(jung);
    const f = Math.max(0, JONG_LIST.indexOf(jong || ''));
    if (c < 0 || v < 0) return '가';
    return String.fromCharCode(0xAC00 + (c * 21 + v) * 28 + f);
  }

  function ensureModal() {
    let modal = document.getElementById('hangulLabModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'hangulLabModal';
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'hangulLabTitle');
    modal.innerHTML = `
      <div class="modal-overlay" onclick="NoliHangulLab.close()"></div>
      <div class="modal-content hangul-lab-container">
        <div class="modal-header hangul-lab-header">
          <div>
            <h2 id="hangulLabTitle">🔤 Hangul · Bảng chữ cái</h2>
            <p class="modal-subtitle">Chạm chữ để nghe · Ghép âm &amp; 7 받침</p>
          </div>
          <button type="button" class="modal-close" onclick="NoliHangulLab.close()" aria-label="Đóng">&times;</button>
        </div>
        <div class="hangul-lab-tabs" role="tablist">
          <button type="button" class="input-subpill" data-hlab-tab="alphabet" onclick="NoliHangulLab.setTab('alphabet')">🔤 40 Ký tự</button>
          <button type="button" class="input-subpill" data-hlab-tab="builder" onclick="NoliHangulLab.setTab('builder')">🧩 Ghép vần</button>
          <button type="button" class="input-subpill" data-hlab-tab="batchim" onclick="NoliHangulLab.setTab('batchim')">🔊 7 Âm cuối</button>
          <button type="button" class="input-subpill" data-hlab-tab="quiz" onclick="NoliHangulLab.setTab('quiz')">🎯 Đố nghe</button>
        </div>
        <div class="modal-body hangul-lab-body" id="hangulLabBody"></div>
      </div>`;
    document.body.appendChild(modal);
    return modal;
  }

  function renderTileGroup(title, items) {
    return `
      <div class="hangul-group">
        <h4>${esc(title)}</h4>
        <div class="hangul-grid">
          ${items.map(it => `
            <button type="button" class="hangul-tile" data-speak="${esc(it.sample)}" title="${esc(it.hint)}">
              <span class="hangul-char">${esc(it.j)}</span>
              <span class="hangul-rom">${esc(it.rom)}</span>
            </button>`).join('')}
        </div>
      </div>`;
  }

  function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function allQuizItems() {
    // Keep vowels' '아' distinct from ㅇ's '아' inside cross-family distractors
    return [...CONSONANTS, ...TENSE_CONSONANTS, ...VOWELS, ...COMPOUND_VOWELS];
  }

  function playQuizAudio() {
    const q = state.quiz.target;
    if (!q) return;
    window.KoreanVoice?.speak?.(q.sample, { voiceGender: state.quiz.voiceGender });
  }

  function buildQuizQuestion(autoSpeak = false) {
    const all = allQuizItems();
    const byChar = new Map(all.map(it => [it.j, it]));
    const fam = QUIZ_FAMILIES[Math.floor(Math.random() * QUIZ_FAMILIES.length)];
    const famItems = fam.letters.map(ch => byChar.get(ch)).filter(Boolean);
    const prevJ = state.quiz.target?.j;
    const targetCandidates = famItems.filter(it => it.j !== prevJ);
    const target = (targetCandidates.length ? targetCandidates : famItems)[Math.floor(Math.random() * (targetCandidates.length ? targetCandidates : famItems).length)] || all[0];

    const usedSamples = new Set([target.sample]);
    const options = [target];
    for (const item of shuffleArr(famItems)) {
      if (options.length >= 4) break;
      if (!usedSamples.has(item.sample)) {
        usedSamples.add(item.sample);
        options.push(item);
      }
    }
    for (const item of shuffleArr(all)) {
      if (options.length >= 4) break;
      if (!usedSamples.has(item.sample)) {
        usedSamples.add(item.sample);
        options.push(item);
      }
    }

    state.quiz.target = target;
    state.quiz.options = shuffleArr(options);
    state.quiz.voiceGender = Math.random() < 0.5 ? 'female' : 'male';
    state.quiz.familyLabel = fam.label;
    state.quiz.pickedIdx = null;
    state.quiz.isCorrect = null;

    if (autoSpeak) playQuizAudio();
  }

  function answerQuiz(optIdx) {
    if (state.quiz.pickedIdx !== null) return;
    const picked = state.quiz.options[optIdx];
    const target = state.quiz.target;
    if (!picked || !target) return;
    const ok = picked.j === target.j;
    state.quiz.pickedIdx = optIdx;
    state.quiz.isCorrect = ok;
    state.quiz.total++;
    if (ok) {
      state.quiz.correct++;
      state.quiz.streak++;
      window.NoliXP?.add?.(5, 'Đố nghe Hangul');
      window.KoreanSound?.playCorrect?.();
    } else {
      state.quiz.streak = 0;
      window.KoreanSound?.playIncorrect?.();
    }
    render();
  }

  function nextQuiz() {
    buildQuizQuestion(true);
    render();
  }

  function replayQuiz() {
    if (!state.quiz.target) buildQuizQuestion(false);
    playQuizAudio();
  }

  function render() {
    const body = document.getElementById('hangulLabBody');
    if (!body) return;
    document.querySelectorAll('[data-hlab-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.hlabTab === state.tab);
    });

    if (state.tab === 'alphabet') {
      body.innerHTML =
        renderTileGroup('14 Phụ âm cơ bản (기본 자음)', CONSONANTS) +
        renderTileGroup('5 Phụ âm căng (쌍자음)', TENSE_CONSONANTS) +
        renderTileGroup('10 Nguyên âm cơ bản (기본 모음)', VOWELS) +
        renderTileGroup('11 Nguyên âm ghép (이중 모음)', COMPOUND_VOWELS);
      return;
    }

    if (state.tab === 'builder') {
      const syl = composeSyllable(state.cho, state.jung, state.jong);
      const choObj = [...CONSONANTS, ...TENSE_CONSONANTS].find(x => x.j === state.cho);
      const vObj = [...VOWELS, ...COMPOUND_VOWELS].find(x => x.j === state.jung);
      body.innerHTML = `
        <div class="hangul-builder-stage">
          <div class="hangul-builder-preview">
            <span class="hangul-big-char">${esc(syl)}</span>
            <button type="button" class="btn btn-primary" data-speak="${esc(syl)}">🔊 Nghe âm "${esc(syl)}"</button>
          </div>
          <div class="hangul-formula">
            <span>${esc(state.cho)} (${esc(choObj?.rom || '')})</span> + <span>${esc(state.jung)} (${esc(vObj?.rom || '')})</span>${state.jong ? ` + <span>${esc(state.jong)} (받침)</span>` : ''} = <b>${esc(syl)}</b>
          </div>
          <div class="hangul-pick-section">
            <h5>1. Âm đầu (초성)</h5>
            <div class="hangul-chip-row">${CHO_LIST.map(c => `<button type="button" class="hangul-pick-chip ${state.cho === c ? 'active' : ''}" onclick="NoliHangulLab.pick('cho','${c}')">${c}</button>`).join('')}</div>
          </div>
          <div class="hangul-pick-section">
            <h5>2. Nguyên âm (중성)</h5>
            <div class="hangul-chip-row">${JUNG_LIST.map(v => `<button type="button" class="hangul-pick-chip ${state.jung === v ? 'active' : ''}" onclick="NoliHangulLab.pick('jung','${v}')">${v}</button>`).join('')}</div>
          </div>
          <div class="hangul-pick-section">
            <h5>3. Phụ âm cuối · 받침 (tùy chọn)</h5>
            <div class="hangul-chip-row">${BUILD_FINAL.map(f => `<button type="button" class="hangul-pick-chip ${state.jong === f ? 'active' : ''}" onclick="NoliHangulLab.pick('jong','${f}')">${f || '∅ Không'}</button>`).join('')}</div>
          </div>
        </div>`;
      return;
    }

    if (state.tab === 'quiz') {
      if (!state.quiz.target) buildQuizQuestion(false);
      const q = state.quiz;
      const answered = q.pickedIdx !== null;
      const genderTag = q.voiceGender === 'male' ? '👨 Giọng nam' : '👩 Giọng nữ';
      body.innerHTML = `
        <div class="hangul-quiz-stage">
          <div class="hangul-quiz-stats">
            <span>🎯 Đúng <b>${q.correct}/${q.total}</b></span>
            <span>🔥 Chuỗi <b>${q.streak}</b></span>
            <span class="hangul-quiz-voice-badge">${genderTag}</span>
          </div>
          <div class="hangul-quiz-prompt">
            <button type="button" class="btn btn-primary hangul-quiz-play-btn" onclick="NoliHangulLab.replayQuiz()">🔊 Nghe lại âm vừa phát</button>
            <div class="hangul-quiz-hint-group">${esc(q.familyLabel)}</div>
          </div>
          <div class="hangul-quiz-grid">
            ${q.options.map((opt, idx) => {
              let cls = 'hangul-quiz-tile';
              if (answered) {
                if (opt.j === q.target.j) cls += ' correct';
                else if (idx === q.pickedIdx) cls += ' wrong';
              }
              return `
                <button type="button" class="${cls}" onclick="NoliHangulLab.answerQuiz(${idx})" ${answered ? 'disabled' : ''}>
                  <span class="hangul-char">${esc(opt.j)}</span>
                  ${answered ? `<span class="hangul-rom">[${esc(opt.rom)}] ${esc(opt.sample)}</span>` : ''}
                </button>`;
            }).join('')}
          </div>
          ${answered ? `
            <div class="hangul-quiz-feedback ${q.isCorrect ? 'ok' : 'err'}">
              <div><b>${q.isCorrect ? '✓ Chính xác! (+5 XP)' : '✕ Chưa đúng'}</b> — <b>${esc(q.target.j)}</b> (${esc(q.target.sample)} · ${esc(q.target.rom)}): ${esc(q.target.hint)}</div>
              <button type="button" class="btn btn-primary btn-sm" onclick="NoliHangulLab.nextQuiz()">Câu tiếp theo →</button>
            </div>` : ''}
        </div>`;
      return;
    }

    body.innerHTML = `
      <div class="hangul-batchim-list">
        <p class="hangul-batchim-intro">Tiếng Hàn có hơn 20 chữ cái đứng cuối âm tiết (받침), nhưng <b>chỉ quy về 7 âm đại diện</b> khi phát âm tách lẻ:</p>
        ${BATCHIM_RULES.map(r => `
          <div class="hangul-batchim-card">
            <div class="hangul-batchim-top">
              <span class="hangul-batchim-sound">${esc(r.sound)}</span>
              <span class="hangul-batchim-letters">${esc(r.letters)}</span>
            </div>
            <div class="hangul-batchim-note">${esc(r.note)}</div>
            <div class="hangul-batchim-ex">
              ${r.examples.split(',').map(w => w.trim()).map(w => `<button type="button" class="note-speak-chip" data-speak="${esc(w)}">${esc(w)} 🔊</button>`).join('')}
            </div>
          </div>`).join('')}
      </div>`;
  }

  function open(tab = 'alphabet') {
    if (tab === 'workbook' && window.NoliWorkbook?.openHub) {
      close();
      window.NoliWorkbook.openHub('hangul');
      return;
    }
    state.tab = ['alphabet', 'builder', 'batchim', 'quiz'].includes(tab) ? tab : 'alphabet';
    const modal = ensureModal();
    if (state.tab === 'quiz' && !state.quiz.target) buildQuizQuestion(false);
    render();
    modal.classList.add('active');
    if (state.tab === 'quiz') playQuizAudio();
  }

  function close() {
    window.KoreanVoice?.tts?.stop?.();
    window.NoliWorkbook?.stopFile?.();
    document.getElementById('hangulLabModal')?.classList.remove('active');
  }

  function setTab(tab) {
    if (tab === 'workbook' && window.NoliWorkbook?.openHub) {
      close();
      window.NoliWorkbook.openHub('hangul');
      return;
    }
    if (state.tab === 'quiz' && tab !== 'quiz') {
      window.KoreanVoice?.tts?.stop?.();
    }
    state.tab = ['alphabet', 'builder', 'batchim', 'quiz'].includes(tab) ? tab : 'alphabet';
    if (state.tab === 'quiz' && !state.quiz.target) buildQuizQuestion(false);
    render();
    if (state.tab === 'quiz') playQuizAudio();
  }

  function pick(part, val) {
    state[part] = val;
    const syl = composeSyllable(state.cho, state.jung, state.jong);
    render();
    window.KoreanVoice?.speak?.(syl);
  }

  return { open, close, setTab, pick, nextQuiz, answerQuiz, replayQuiz, composeSyllable, CONSONANTS, VOWELS, COMPOUND_VOWELS, BATCHIM_RULES };
})();
