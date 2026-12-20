/**
 * NoliKorea V10 — Shared Shadowing, Offline Self-Recorder & Liaison Helper
 * - MediaRecorder + AudioContext level meter (100% offline, cross-browser MIME)
 * - 1-tap Native <-> User A/B audio comparison
 * - Adaptive duration-aware Shadowing runner (Echo / Chase / Blind + Loop)
 * - Smart Hangul pronunciation [발음] liaison/assimilation preview
 */
window.NoliShadowing = (() => {
  'use strict';

  const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  const JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
  const JONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  const JONG_TO_CHO = { 1:0, 2:1, 4:2, 7:3, 8:5, 16:6, 17:7, 19:9, 20:10, 22:12, 23:14, 24:15, 25:16, 26:17 };
  const DOUBLE_JONG_SPLIT = { 3:[1,9], 5:[4,12], 6:[4,-1], 9:[8,0], 10:[8,6], 11:[8,7], 15:[8,-1], 18:[17,9] };

  function composeSyllable(choIdx, jungIdx, jongIdx) {
    return String.fromCharCode(0xAC00 + (choIdx * 21 + jungIdx) * 28 + jongIdx);
  }

  function decompose(ch) {
    const code = ch ? ch.charCodeAt(0) - 0xAC00 : -1;
    if (code < 0 || code > 11171) return null;
    const jong = code % 28;
    const jung = ((code - jong) / 28) % 21;
    const cho = Math.floor((code - jong) / 28 / 21);
    return { cho, jung, jong };
  }

  function computeLiaisonWord(word) {
    const chars = Array.from(word);
    let changed = false;
    for (let i = 0; i < chars.length - 1; i++) {
      const a = decompose(chars[i]);
      const b = decompose(chars[i + 1]);
      if (!a || !b || a.jong === 0) continue;

      // Palatalization: ㄷ/ㅌ before 이 -> ㅈ/ㅊ
      if (b.cho === 11 && b.jung === 20 && (a.jong === 7 || a.jong === 25)) {
        chars[i] = composeSyllable(a.cho, a.jung, 0);
        chars[i + 1] = composeSyllable(a.jong === 7 ? 12 : 14, b.jung, b.jong);
        changed = true;
        continue;
      }

      // Liaison before vowel (ㅇ)
      if (b.cho === 11 && a.jong !== 21) {
        if (a.jong === 27) {
          chars[i] = composeSyllable(a.cho, a.jung, 0);
          changed = true;
        } else if (DOUBLE_JONG_SPLIT[a.jong]) {
          const [stay, carry] = DOUBLE_JONG_SPLIT[a.jong];
          chars[i] = composeSyllable(a.cho, a.jung, stay);
          if (carry >= 0) chars[i + 1] = composeSyllable(carry, b.jung, b.jong);
          changed = true;
        } else if (JONG_TO_CHO[a.jong] !== undefined) {
          chars[i] = composeSyllable(a.cho, a.jung, 0);
          chars[i + 1] = composeSyllable(JONG_TO_CHO[a.jong], b.jung, b.jong);
          changed = true;
        }
        continue;
      }

      // Nasalization before ㄴ(2) or ㅁ(6)
      if (b.cho === 2 || b.cho === 6) {
        if (a.jong === 17 || a.jong === 26) {
          chars[i] = composeSyllable(a.cho, a.jung, 16); // ㅁ
          changed = true;
        } else if (a.jong === 1 || a.jong === 2 || a.jong === 24) {
          chars[i] = composeSyllable(a.cho, a.jung, 21); // ㅇ
          changed = true;
        } else if (a.jong === 7 || a.jong === 19 || a.jong === 20 || a.jong === 22 || a.jong === 23 || a.jong === 25 || a.jong === 27) {
          chars[i] = composeSyllable(a.cho, a.jung, 4); // ㄴ
          changed = true;
        }
      }
    }
    return changed ? chars.join('') : word;
  }

  function phoneticHint(korean, vi = '') {
    const bracket = String(vi || '').match(/\[([^\]]+)\]/);
    if (bracket && /[가-힣]/.test(bracket[1])) return `[${bracket[1]}]`;
    const clean = String(korean || '')
      .replace(/\s*\([^)]*\)/g, '')
      .split('/')[0]
      .replace(/[.,?!~·:;'"\[\]{}]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return '';
    const words = clean.split(' ');
    const mapped = words.map(computeLiaisonWord);
    const joined = mapped.join(' ');
    return joined !== clean ? `[${joined}]` : '';
  }

  // ─── Offline MediaRecorder & Live Mic Level Meter ──────────────────
  const recState = {
    isRecording: false,
    recorder: null,
    stream: null,
    audioCtx: null,
    rafId: null,
    maxTimer: null,
    chunks: [],
    recordings: new Map(), // key -> blobUrl
    activeAudio: null,
    abGen: 0,
    abTimer: null,
    activeKey: null,
  };

  function isRecorderSupported() {
    return (
      typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  function pickMimeType() {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
    const candidates = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg'];
    return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  }

  function releaseMicResources() {
    if (recState.maxTimer) {
      clearTimeout(recState.maxTimer);
      recState.maxTimer = null;
    }
    if (recState.rafId) {
      cancelAnimationFrame(recState.rafId);
      recState.rafId = null;
    }
    if (recState.stream) {
      try { recState.stream.getTracks().forEach((t) => t.stop()); } catch {}
      recState.stream = null;
    }
    if (recState.audioCtx) {
      try { recState.audioCtx.close(); } catch {}
      recState.audioCtx = null;
    }
  }

  function stopPlayback() {
    recState.abGen++;
    if (recState.abTimer) {
      clearTimeout(recState.abTimer);
      recState.abTimer = null;
    }
    if (recState.activeAudio) {
      try {
        recState.activeAudio.onended = null;
        recState.activeAudio.onerror = null;
        recState.activeAudio.pause();
        recState.activeAudio.currentTime = 0;
      } catch {}
      recState.activeAudio = null;
    }
  }

  let micRequest = 0;
  window.addEventListener?.('pagehide', stopRecording);
  window.document?.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopRecording();
      if (runner.active && !runner.paused) togglePause();
    }
  });

  function stopRecording() {
    micRequest++;
    if (!recState.isRecording) {
      releaseMicResources();
      return;
    }
    recState.isRecording = false;
    try {
      if (recState.recorder && recState.recorder.state !== 'inactive') {
        recState.recorder.stop();
        return;
      }
    } catch {}
    releaseMicResources();
  }

  function storeRecordingUrl(key, url) {
    if (recState.recordings.has(key)) {
      const prev = recState.recordings.get(key);
      if (prev && prev !== url) {
        try { URL.revokeObjectURL(prev); } catch {}
      }
      recState.recordings.delete(key);
    }
    recState.recordings.set(key, url);
    if (recState.recordings.size > 12) {
      const oldestKey = recState.recordings.keys().next().value;
      const oldUrl = recState.recordings.get(oldestKey);
      recState.recordings.delete(oldestKey);
      if (oldUrl) {
        try { URL.revokeObjectURL(oldUrl); } catch {}
      }
    }
  }

  async function startRecording({ key = 'default', meterEl = null, maxMs = 15000, onStart, onStop, onError } = {}) {
    if (!isRecorderSupported()) {
      onError?.('Trình duyệt hiện tại chưa hỗ trợ ghi âm MediaRecorder.');
      return false;
    }
    stopPlayback();
    window.KoreanVoice?.tts?.stop?.();
    window.KoreanVoice?.stt?.stop?.();
    window.KoreanVoice?.nativeAudio?.stop?.();
    if (recState.recorder) {
      onError?.('Hãy dừng bản thu hiện tại và chờ lưu xong.');
      return false;
    }
    const ticket = ++micRequest;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (ticket !== micRequest || window.document?.hidden) {
        stream.getTracks().forEach(track => track.stop());
        return false;
      }
      recState.stream = stream;
      const mime = pickMimeType();
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recState.recorder = recorder;
      recState.chunks = [];
      recState.activeKey = key;
      recState.isRecording = true;

      const resolveMeter = () => (typeof meterEl === 'function' ? meterEl() : meterEl);

      if (meterEl) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          try {
            const ac = new AudioCtx();
            const src = ac.createMediaStreamSource(stream);
            const analyser = ac.createAnalyser();
            analyser.fftSize = 128;
            src.connect(analyser);
            recState.audioCtx = ac;
            const buf = new Uint8Array(analyser.frequencyBinCount);
            const tick = () => {
              if (!recState.isRecording) return;
              analyser.getByteFrequencyData(buf);
              let sum = 0;
              for (let i = 0; i < buf.length; i++) sum += buf[i];
              const avg = sum / buf.length;
              const pct = Math.min(100, Math.max(8, Math.round((avg / 90) * 100)));
              resolveMeter()?.style?.setProperty('--mic-level', `${pct}%`);
              recState.rafId = requestAnimationFrame(tick);
            };
            tick();
          } catch {}
        }
      }

      recorder.ondataavailable = (ev) => {
        if (recState.recorder !== recorder) return;
        if (ev.data && ev.data.size > 0) recState.chunks.push(ev.data);
      };

      recorder.onstop = () => {
        if (recState.recorder !== recorder) return;
        recState.isRecording = false;
        const type = recorder.mimeType || mime || 'audio/webm';
        const blob = new Blob(recState.chunks, { type });
        recState.chunks = [];
        recState.recorder = null;
        releaseMicResources();
        resolveMeter()?.style?.setProperty('--mic-level', '0%');
        if (blob.size < 120) {
          onError?.('Chưa thu được âm thanh. Hãy kiểm tra Micro.');
          return;
        }
        const url = URL.createObjectURL(blob);
        storeRecordingUrl(key, url);
        onStop?.(url, key);
      };

      recorder.onerror = () => {
        if (recState.recorder !== recorder) return;
        recState.isRecording = false;
        recState.recorder = null;
        releaseMicResources();
        onError?.('Không thể ghi âm lúc này.');
      };

      recorder.start();
      recState.maxTimer = setTimeout(() => {
        if (recState.isRecording) stopRecording();
      }, maxMs);
      onStart?.(key);
      return true;
    } catch (err) {
      if (ticket !== micRequest) return false;
      recState.recorder = null;
      recState.isRecording = false;
      releaseMicResources();
      const msg = err?.name === 'NotAllowedError'
        ? 'Hãy cho phép dùng micro trong cài đặt trang web rồi thử thu lại.'
        : 'Không mở được Micro để ghi âm.';
      onError?.(msg);
      return false;
    }
  }

  function playUserRecording(key, { onStart, onEnd, onError } = {}) {
    const url = recState.recordings.get(key);
    if (!url || typeof Audio === 'undefined') {
      onError?.();
      return false;
    }
    stopPlayback();
    window.KoreanVoice?.tts?.stop?.();
    const audio = new Audio(url);
    recState.activeAudio = audio;
    audio.onended = () => {
      if (recState.activeAudio === audio) recState.activeAudio = null;
      onEnd?.();
    };
    audio.onerror = () => {
      if (recState.activeAudio === audio) recState.activeAudio = null;
      onError?.();
    };
    onStart?.();
    audio.play().catch(() => {
      if (recState.activeAudio === audio) recState.activeAudio = null;
      onError?.();
    });
    return true;
  }

  function playABCompare(targetText, key, { voiceGender = '', onPhase, onEnd } = {}) {
    const url = recState.recordings.get(key);
    if (!targetText || !url) {
      onEnd?.();
      return;
    }
    stopRecording();
    stopPlayback();
    window.KoreanVoice?.stop?.();
    const gen = ++recState.abGen;
    const isAlive = () => gen === recState.abGen;

    const finish = () => {
      if (isAlive()) onEnd?.();
    };

    onPhase?.('native');
    window.KoreanVoice?.speak?.(targetText, {
      ...(voiceGender ? { voiceGender } : {}),
      onEnd: () => {
        if (!isAlive()) return;
        recState.abTimer = setTimeout(() => {
          if (!isAlive()) return;
          onPhase?.('user');
          playUserRecording(key, { onEnd: finish, onError: finish });
        }, 420);
      },
      onError: finish,
    });
  }

  // ─── Adaptive Duration-Aware Shadowing Runner ──────────────────────
  const runner = {
    active: false,
    paused: false, rate: null, gapFactor: 1,
    mode: 'echo', // 'echo' | 'chase' | 'blind'
    loopOne: false,
    items: [],
    index: 0,
    gen: 0,
    timerId: null,
    onProgress: null,
    onDone: null,
  };

  function computeAdaptivePauseMs(itemText, durationSec, mode) {
    if (mode === 'chase') return 380;
    const estSec = Number.isFinite(durationSec) && durationSec > 0
      ? durationSec
      : Math.max(0.8, String(itemText || '').length * 0.14);
    return Math.round(Math.min(5500, Math.max(1150, estSec * 1200 + 400)));
  }

  function stopRunner() {
    runner.paused = false;
    runner.active = false;
    runner.gen++;
    if (runner.timerId) {
      clearTimeout(runner.timerId);
      runner.timerId = null;
    }
    window.KoreanVoice?.tts?.stop?.();
    runner.onProgress?.(-1, null, runner);
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Reusable 1-click inline recorder + A/B compare mount for any feedback/card container
  function mountInlineCompare(container, targetText, { key = 'inline', voiceGender = '', label = 'Thu thử & So giọng' } = {}) {
    const el = typeof container === 'string' ? document.getElementById(container) : container;
    if (!el || !targetText) return;
    el.classList.remove('hidden');

    const render = (statusText = '', phase = '') => {
      const cur = el._scProps || { key, label };
      const recNow = recState.isRecording && recState.activeKey === cur.key;
      const hasRec = recState.recordings.has(cur.key);
      el.innerHTML = `
        <div class="shadow-inline-compare" data-shadow-key="${escHtml(cur.key)}">
          <div class="shadow-compare-row">
            <button type="button" class="btn btn-sm ${recNow ? 'btn-danger recording' : 'btn-secondary'}" data-sc-action="toggle-rec">
              ${recNow ? '⏹️ Dừng thu' : `🎤 ${escHtml(cur.label)}`}
            </button>
            ${hasRec && !recNow ? `
              <button type="button" class="btn btn-secondary btn-sm ${phase === 'user' ? 'active' : ''}" data-sc-action="play-user">🗣️ Nghe lại</button>
              <button type="button" class="btn btn-primary btn-sm ${phase ? 'active' : ''}" data-sc-action="play-ab">🔁 So Mẫu ↔ Tôi</button>
            ` : ''}
          </div>
          ${recNow ? '<div class="mic-level-bar" id="scMeter_' + escHtml(cur.key) + '"><span></span></div>' : ''}
          ${statusText ? `<div class="shadow-compare-status">${escHtml(statusText)}</div>` : ''}
        </div>
      `;
    };

    el._scProps = { targetText, key, voiceGender, label, render };

    if (!el._scBound) {
      el._scBound = true;
      el.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-sc-action]');
        const cur = el._scProps;
        if (!btn || !cur) return;
        const wrap = btn.closest('[data-shadow-key]');
        const activeKey = wrap?.dataset.shadowKey;
        if (!activeKey || activeKey !== cur.key) return;
        const action = btn.dataset.scAction;
        if (action === 'toggle-rec') {
          if (recState.isRecording && recState.activeKey === cur.key) {
            stopRecording();
          } else {
            cur.render('Đang mở micro...');
            startRecording({
              key: cur.key,
              meterEl: () => document.getElementById('scMeter_' + cur.key),
              onStart: () => {
                cur.render('🔴 Đang thu — nói to rõ tự nhiên rồi bấm Dừng');
                const m = document.getElementById('scMeter_' + cur.key);
                if (m) m.style.setProperty('--mic-level', '25%');
              },
              onStop: () => cur.render('✅ Đã lưu đoạn thu tạm! Bấm So Mẫu ↔ Tôi để đối chiếu.'),
              onError: (msg) => cur.render(`⚠️ ${msg}`),
            });
          }
        } else if (action === 'play-user') {
          playUserRecording(cur.key, {
            onStart: () => cur.render('🗣️ Đang phát giọng của bạn...', 'user'),
            onEnd: () => cur.render(''),
            onError: () => cur.render('Không phát được bản thu.'),
          });
        } else if (action === 'play-ab') {
          playABCompare(cur.targetText, cur.key, {
            voiceGender: cur.voiceGender,
            onPhase: (ph) => cur.render(ph === 'native' ? '🔊 Đang phát giọng bản xứ...' : '🗣️ Đang phát giọng của bạn...', ph),
            onEnd: () => cur.render('✨ Xong! Bạn tự nghe xem nối âm và ngữ điệu đã giống chưa.'),
          });
        }
      });
    }

    render();
  }

  function stepRunner(gen) {
    if (!runner.active || gen !== runner.gen) return;
    if (runner.index >= runner.items.length) {
      runner.active = false;
      runner.onProgress?.(-1, null, runner);
      runner.onDone?.();
      return;
    }
    const entry = runner.items[runner.index];
    if (!entry || !entry.text) {
      runner.index++;
      stepRunner(gen);
      return;
    }
    runner.onProgress?.(runner.index, entry, runner);

    const scheduleNext = (meta) => {
      if (!runner.active || gen !== runner.gen) return;
      const pauseMs = runner.gapFactor * computeAdaptivePauseMs(entry.text, meta?.duration || 0, runner.mode);
      runner.timerId = setTimeout(() => {
        if (!runner.active || gen !== runner.gen) return;
        if (!runner.loopOne) runner.index++;
        stepRunner(gen);
      }, pauseMs);
    };

    window.KoreanVoice?.speak?.(entry.text, {
      sequence: true, rate: runner.rate || undefined,
      ...(entry.voiceGender ? { voiceGender: entry.voiceGender } : {}),
      onEnd: scheduleNext,
      onError: () => {
        if (!runner.active || gen !== runner.gen) return;
        runner.timerId = setTimeout(() => {
          if (!runner.active || gen !== runner.gen) return;
          if (!runner.loopOne) runner.index++;
          stepRunner(gen);
        }, 650);
      },
    });
  }

  function startRunner(items, { mode = 'echo', loopOne = false, startIndex = 0, onProgress, onDone } = {}) {
    stopRunner();
    stopPlayback();
    stopRecording();
    const valid = (items || []).filter((it) => it && it.text);
    if (!valid.length || !window.KoreanVoice?.speak) return false;
    runner.active = true;
    runner.mode = ['echo', 'chase', 'blind'].includes(mode) ? mode : 'echo';
    runner.loopOne = !!loopOne;
    runner.items = valid;
    runner.index = Math.max(0, Math.min(startIndex, valid.length - 1));
    runner.onProgress = onProgress || null;
    runner.onDone = onDone || null;
    const gen = ++runner.gen;
    stepRunner(gen);
    return true;
  }

  function setRunnerMode(mode) {
    if (['echo', 'chase', 'blind'].includes(mode)) runner.mode = mode;
  }

  function setRunnerLoopOne(flag) {
    runner.loopOne = !!flag;
  }

  function jumpRunner(idx) {
    if (!runner.active || idx < 0 || idx >= runner.items.length) return;
    runner.paused = false;
    interrupt();
    runner.index = idx;
    stepRunner(runner.gen);
  }

  function interrupt() {
    runner.gen++;
    clearTimeout(runner.timerId);
    runner.timerId = null;
    window.KoreanVoice?.tts?.stop?.();
  }

  function togglePause() {
    if (!runner.active) return;
    if (runner.paused) return jumpRunner(runner.index);
    runner.paused = true;
    interrupt();
    runner.onProgress?.(runner.index, runner.items[runner.index], runner);
  }

  function transport() {
    if (!runner.active) return '';
    const i = runner.index, n = runner.items.length;
    const jump = (idx,label) => '<button type="button" '+(idx<0||idx>=n?'disabled':'')+' onclick="NoliShadowing.jumpRunner('+idx+')">'+label+'</button>';
    const options = (values,current) => values.map(v=>'<option value="'+v+'" '+(current===v?'selected':'')+'>'+(v?v+'×':'Theo cài đặt')+'</option>').join('');
    return `<div class="shadow-controls9">
      <strong>${i+1}/${n}</strong>${jump(i-1,'Trước')}
      <button type="button" onclick="NoliShadowing.togglePause()">${runner.paused?'Tiếp tục':'Tạm dừng'}</button>
      ${jump(i,'Nghe lại')}${jump(i+1,'Sau')}
      <label>Tốc độ <select onchange="NoliShadowing.setPace('rate',this.value)">${options([0,0.75,0.9,1,1.2],runner.rate||0)}</select></label>
      <label>Nghỉ <select onchange="NoliShadowing.setPace('gapFactor',this.value)">${options([0.5,1,1.5,2],runner.gapFactor)}</select></label>
    </div>`;
  }

  function setPace(key, value) {
    if (key==='rate') runner.rate=Number(value)||null;
    if (key==='gapFactor') runner.gapFactor=Number(value)||1;
    if (runner.active && !runner.paused) jumpRunner(runner.index);
  }

  function stopAll() {
    stopRunner();
    stopPlayback();
    stopRecording();
  }

  function cleanupAll() {
    stopAll();
    for (const url of recState.recordings.values()) {
      try { URL.revokeObjectURL(url); } catch {}
    }
    recState.recordings.clear();
  }

  return {
    phoneticHint,
    isRecorderSupported,
    startRecording,
    stopRecording,
    isRecording: () => recState.isRecording,
    hasRecording: (key) => recState.recordings.has(key),
    getRecordingUrl: (key) => recState.recordings.get(key) || '',
    playUserRecording,
    playABCompare,
    mountInlineCompare,
    stopPlayback,
    startRunner,
    stopRunner,
    setRunnerMode,
    setRunnerLoopOne,
    jumpRunner, togglePause, transport, setPace,
    getRunnerState: () => ({ ...runner }),
    stopAll,
    cleanupAll,
  };
})();
