/**
 * NoliKorea V6 — Offline Background Study Music Engine (Web Audio API + Local File)
 * - 100% offline, works on file:// and HTTP/PWA without external URLs
 * - 3 synthesized soothing soundscapes (Lo-fi Piano Seoul, Mưa rơi Seoul, Ambient) + Custom local audio file
 * - Smart auto-ducking when CD Audio, TTS pronunciation, or STT Microphone is active
 */
window.NoliBGM = (() => {
  'use strict';

  const KEY_ENABLED = 'kla_bgm_enabled';
  const KEY_TRACK = 'kla_bgm_track';
  const KEY_VOLUME = 'kla_bgm_volume';

  const TRACKS = {
    lofi: '🎹 Lo-fi Piano Seoul',
    rain: '🌧️ Mưa rơi Seoul',
    ambient: '🌙 Đêm yên tĩnh (Ambient)',
    custom: '📁 Nhạc riêng từ máy (.mp3 / .m4a / .wav)',
  };

  // Warm Korean café Lo-fi chord progression (Hz)
  const LOFI_CHORDS = [
    [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
    [110.0, 164.81, 196.0, 246.94, 261.63],  // Am9
    [87.31, 130.81, 164.81, 196.0, 220.0],   // Fmaj9
    [98.0, 146.83, 164.81, 246.94],          // G6
    [82.41, 123.47, 146.83, 196.0, 246.94],  // Em7
    [110.0, 164.81, 196.0, 261.63],          // Am7
    [146.83, 220.0, 261.63, 329.63],         // Dm9
    [98.0, 146.83, 174.61, 220.0, 261.63],   // G13sus4
  ];
  const LOFI_MELODY = [523.25, 587.33, 659.25, 783.99, 880.0, 659.25, 587.33, 523.25];

  const AMBIENT_CHORDS = [
    [130.81, 196.0, 293.66, 392.0],  // Csus2
    [110.0, 164.81, 246.94, 329.63], // Asus2
    [87.31, 130.81, 196.0, 261.63],  // Fsus2
    [98.0, 146.83, 220.0, 293.66],   // Gsus2
  ];

  let enabled = localStorage.getItem(KEY_ENABLED) === 'true';
  let track = localStorage.getItem(KEY_TRACK) || 'lofi';
  if (!TRACKS[track]) track = 'lofi';
  let volume = Math.min(1, Math.max(0.05, parseFloat(localStorage.getItem(KEY_VOLUME) || '0.3')));

  let ctx = null;
  let masterGain = null;
  let activeNodes = [];
  let loopTimer = null;
  let melodyTimer = null;
  let stepIndex = 0;
  let isPlaying = false;
  let waitingGesture = false;

  // Custom local audio element
  let customAudio = null;
  let customUrl = null;
  let customFileName = '';

  // Auto-ducking counters
  let duckCD = false;
  let duckTTS = false;
  let duckSTT = false;
  let ttsTimer = null;

  function getEffectiveVolume() {
    if (duckSTT) return 0; // Mute completely while microphone listens
    if (duckCD || duckTTS) return volume * 0.14; // Soft duck during listening/TTS
    return volume;
  }

  function applyGain(rampSec = 0.25) {
    const target = isPlaying ? getEffectiveVolume() : 0;
    if (masterGain && ctx) {
      try {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(masterGain.gain.value, now);
        masterGain.gain.linearRampToValueAtTime(target, now + rampSec);
      } catch {}
    }
    if (customAudio) {
      customAudio.volume = Math.max(0, Math.min(1, target));
    }
  }

  function ensureAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function stopSynthNodes() {
    clearInterval(loopTimer);
    clearTimeout(melodyTimer);
    loopTimer = null;
    melodyTimer = null;
    activeNodes.forEach((n) => {
      try { n.stop?.(); } catch {}
      try { n.disconnect?.(); } catch {}
    });
    activeNodes = [];
  }

  function playPianoNote(ac, dest, freq, startTime, duration, peakGain) {
    const osc1 = ac.createOscillator();
    const osc2 = ac.createOscillator();
    const noteGain = ac.createGain();
    const lpf = ac.createBiquadFilter();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const osc2Gain = ac.createGain();
    osc2Gain.gain.value = 0.12;

    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(1450, startTime);
    lpf.frequency.exponentialRampToValueAtTime(620, startTime + duration);

    noteGain.gain.setValueAtTime(0.0001, startTime);
    noteGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.045);
    noteGain.gain.exponentialRampToValueAtTime(peakGain * 0.45, startTime + duration * 0.45);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(lpf);
    osc2.connect(osc2Gain);
    osc2Gain.connect(lpf);
    lpf.connect(noteGain);
    noteGain.connect(dest);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  function startLofi() {
    const ac = ensureAudioContext();
    if (!ac) return;

    // Gentle café echo delay bus
    const bus = ac.createGain();
    bus.gain.value = 0.9;
    const delay = ac.createDelay(1.0);
    delay.delayTime.value = 0.38;
    const feedback = ac.createGain();
    feedback.gain.value = 0.24;
    const delayFilter = ac.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 900;

    bus.connect(masterGain);
    bus.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay);
    delayFilter.connect(masterGain);
    activeNodes.push(bus, delay, feedback, delayFilter);

    const playBar = () => {
      if (!isPlaying || track !== 'lofi') return;
      const now = ac.currentTime + 0.04;
      const chord = LOFI_CHORDS[stepIndex % LOFI_CHORDS.length];
      // Soft strummed Rhodes chord
      chord.forEach((f, idx) => {
        playPianoNote(ac, bus, f, now + idx * 0.055, 3.6, 0.075);
      });

      // Delicate sparse melody sparkles
      const m1 = LOFI_MELODY[stepIndex % LOFI_MELODY.length];
      const m2 = LOFI_MELODY[(stepIndex + 2) % LOFI_MELODY.length];
      melodyTimer = setTimeout(() => {
        if (!isPlaying || track !== 'lofi') return;
        const t = ac.currentTime + 0.02;
        playPianoNote(ac, bus, m1, t, 1.8, 0.042);
        if (stepIndex % 2 === 0) {
          playPianoNote(ac, bus, m2, t + 0.85, 1.5, 0.032);
        }
      }, 1150);

      stepIndex++;
    };

    playBar();
    loopTimer = setInterval(playBar, 3550);
  }

  function startRain() {
    const ac = ensureAudioContext();
    if (!ac) return;

    // Generate 4 seconds of warm pink/brown noise
    const length = ac.sampleRate * 4;
    const buffer = ac.createBuffer(2, length, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      }
    }

    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const hpf = ac.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 180;

    const lpf = ac.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 1150;

    // Gentle organic rain swell LFO
    const lfo = ac.createOscillator();
    const lfoGain = ac.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(lpf.frequency);

    const rainGain = ac.createGain();
    rainGain.gain.value = 0.72;

    src.connect(hpf);
    hpf.connect(lpf);
    lpf.connect(rainGain);
    rainGain.connect(masterGain);

    src.start();
    lfo.start();
    activeNodes.push(src, lfo, lfoGain, hpf, lpf, rainGain);
  }

  function startAmbient() {
    const ac = ensureAudioContext();
    if (!ac) return;

    const bus = ac.createGain();
    const lpf = ac.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 780;
    bus.connect(lpf);
    lpf.connect(masterGain);
    activeNodes.push(bus, lpf);

    const swell = () => {
      if (!isPlaying || track !== 'ambient') return;
      const now = ac.currentTime + 0.05;
      const chord = AMBIENT_CHORDS[stepIndex % AMBIENT_CHORDS.length];
      chord.forEach((f, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f * (1 + (idx - 1.5) * 0.0018), now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.055, now + 2.2);
        g.gain.linearRampToValueAtTime(0.04, now + 4.4);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 6.4);
        osc.connect(g);
        g.connect(bus);
        osc.start(now);
        osc.stop(now + 6.5);
      });
      stepIndex++;
    };

    swell();
    loopTimer = setInterval(swell, 5600);
  }

  function startCustom() {
    if (!customUrl) {
      updateUI();
      return false;
    }
    if (!customAudio) {
      customAudio = new Audio();
      customAudio.loop = true;
    }
    if (customAudio.src !== customUrl) customAudio.src = customUrl;
    customAudio.volume = Math.max(0, Math.min(1, getEffectiveVolume()));
    customAudio.play().catch(() => {});
    return true;
  }

  function stopPlayback() {
    isPlaying = false;
    applyGain(0.18);
    stopSynthNodes();
    if (customAudio) {
      try { customAudio.pause(); } catch {}
    }
  }

  function startPlayback() {
    stopSynthNodes();
    if (customAudio) {
      try { customAudio.pause(); } catch {}
    }

    if (track === 'custom' && !customUrl) {
      isPlaying = false;
      updateUI();
      return;
    }

    isPlaying = true;
    waitingGesture = false;
    localStorage.setItem('kla_bgm_used', 'true');
    window.NoliGamification?.unlockBadge?.('bgm_zen');
    if (track === 'lofi') startLofi();
    else if (track === 'rain') startRain();
    else if (track === 'ambient') startAmbient();
    else if (track === 'custom') startCustom();

    applyGain(0.5);
    updateUI();
  }

  function setEnabled(next) {
    enabled = !!next;
    localStorage.setItem(KEY_ENABLED, String(enabled));
    if (enabled) {
      if (track === 'custom' && !customUrl) {
        updateUI();
        document.getElementById('bgmFileInput')?.click();
        return;
      }
      startPlayback();
    } else {
      waitingGesture = false;
      stopPlayback();
      updateUI();
    }
  }

  function toggle() {
    setEnabled(!enabled);
  }

  function setTrack(nextTrack) {
    if (!TRACKS[nextTrack]) return;
    track = nextTrack;
    localStorage.setItem(KEY_TRACK, track);
    if (track === 'custom' && !customUrl) {
      stopPlayback();
      updateUI();
      return;
    }
    if (enabled) startPlayback();
    else updateUI();
  }

  function setVolume(val) {
    volume = Math.min(1, Math.max(0.05, Number(val) || 0.3));
    localStorage.setItem(KEY_VOLUME, String(volume));
    applyGain(0.08);
    const pct = Math.round(volume * 100);
    const label = document.getElementById('bgmVolumeVal');
    if (label) label.textContent = `${pct}%`;
    const slider = document.getElementById('bgmVolumeSlider');
    if (slider && slider.value !== String(pct)) slider.value = String(pct);
    const hSlider = document.getElementById('headerBgmVolume');
    if (hSlider && hSlider.value !== String(pct)) hSlider.value = String(pct);
    const hLabel = document.getElementById('headerBgmVolVal');
    if (hLabel) hLabel.textContent = `${pct}%`;
  }

  function loadCustomFile(file) {
    if (!file) return;
    if (customUrl) URL.revokeObjectURL(customUrl);
    customUrl = URL.createObjectURL(file);
    customFileName = file.name;
    track = 'custom';
    localStorage.setItem(KEY_TRACK, 'custom');
    enabled = true;
    localStorage.setItem(KEY_ENABLED, 'true');
    startPlayback();
  }

  function updateUI() {
    const btn = document.getElementById('bgmToggleBtn');
    const sel = document.getElementById('bgmTrackSelect');
    const slider = document.getElementById('bgmVolumeSlider');
    const volLabel = document.getElementById('bgmVolumeVal');
    const customRow = document.getElementById('bgmCustomFileRow');
    const fileLabel = document.getElementById('bgmCustomFileName');
    const statusNote = document.getElementById('bgmStatusNote');

    const active = enabled && (track !== 'custom' || !!customUrl);
    const pct = Math.round(volume * 100);

    if (btn) {
      btn.textContent = active ? (waitingGesture ? '🎵 Chờ chạm để phát' : '🎵 Đang phát') : '🔇 Tắt';
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    }
    if (sel && sel.value !== track) sel.value = track;
    if (slider) slider.value = String(pct);
    if (volLabel) volLabel.textContent = `${pct}%`;
    if (customRow) customRow.classList.toggle('hidden', track !== 'custom');
    if (fileLabel) {
      fileLabel.textContent = customFileName || 'Chưa chọn tệp (chỉ dùng trong phiên hiện tại)';
    }
    if (statusNote) {
      if (enabled && track === 'custom' && !customUrl) {
        statusNote.textContent = 'Hãy chọn một file nhạc (.mp3 / .m4a / .wav) từ thiết bị để phát.';
      } else {
        statusNote.textContent = 'Nhạc thư giãn offline · Tự động hạ nhỏ khi nghe CD Audio, phát âm hoặc dùng micro.';
      }
    }

    // Sync Header quick BGM icon & popover
    const hBtn = document.getElementById('headerBgmBtn');
    const hToggle = document.getElementById('headerBgmToggle');
    const hSlider = document.getElementById('headerBgmVolume');
    const hVolVal = document.getElementById('headerBgmVolVal');
    if (hBtn) {
      hBtn.classList.toggle('playing', active && !waitingGesture);
      hBtn.classList.toggle('armed', active && waitingGesture);
      hBtn.setAttribute('aria-pressed', String(active));
      hBtn.title = active
        ? `Nhạc nền: ${TRACKS[track]} (${pct}%)`
        : 'Nhạc nền khi học (Đang tắt)';
    }
    if (hToggle) {
      hToggle.textContent = active ? '⏸ Tắt nhạc' : '▶ Bật nhạc';
      hToggle.classList.toggle('btn-primary', !active);
      hToggle.classList.toggle('btn-secondary', active);
    }
    if (hSlider) hSlider.value = String(pct);
    if (hVolVal) hVolVal.textContent = `${pct}%`;
    document.querySelectorAll('.header-bgm-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.bgmTrack === track);
    });
  }

  function hookAutoDucking() {
    // 1. Hook CD Audio (KoreanNativeAudio)
    if (window.KoreanVoice?.nativeAudio?.onChange) {
      window.KoreanVoice.nativeAudio.onChange((ev) => {
        if (ev === 'play') {
          duckCD = true;
          applyGain(0.2);
        } else if (ev === 'pause' || ev === 'ended' || ev === 'stop') {
          duckCD = false;
          applyGain(0.45);
        }
      });
    }

    // 2. Hook TTS speak
    if (window.KoreanVoice?.tts && !window.KoreanVoice.tts._bgmHooked) {
      const origSpeak = window.KoreanVoice.tts.speak.bind(window.KoreanVoice.tts);
      window.KoreanVoice.tts.speak = function (text, options = {}) {
        duckTTS = true;
        applyGain(0.15);
        clearTimeout(ttsTimer);
        const restore = () => {
          clearTimeout(ttsTimer);
          ttsTimer = setTimeout(() => {
            if (!window.KoreanVoice?.tts?.isPlayingAll) {
              duckTTS = false;
              applyGain(0.45);
            }
          }, 300);
        };
        const wrappedOpts = {
          ...options,
          onEnd: (e) => { restore(); options.onEnd?.(e); },
          onError: (e) => { restore(); options.onError?.(e); },
        };
        // Safety fallback in case browser speechSynthesis misses onend
        ttsTimer = setTimeout(restore, 8000);
        return origSpeak(text, wrappedOpts);
      };
      const origStop = window.KoreanVoice.tts.stop.bind(window.KoreanVoice.tts);
      window.KoreanVoice.tts.stop = function () {
        duckTTS = false;
        clearTimeout(ttsTimer);
        applyGain(0.35);
        return origStop();
      };
      window.KoreanVoice.tts._bgmHooked = true;
    }

    // 3. Hook STT Microphone (mute BGM completely while recording)
    if (window.KoreanVoice?.stt && !window.KoreanVoice.stt._bgmHooked) {
      const origStart = window.KoreanVoice.stt.startRecognition.bind(window.KoreanVoice.stt);
      window.KoreanVoice.stt.startRecognition = function (opts = {}) {
        duckSTT = true;
        applyGain(0.1);
        const unmute = () => {
          duckSTT = false;
          applyGain(0.45);
        };
        return origStart({
          ...opts,
          onEnd: (e) => { unmute(); opts.onEnd?.(e); },
          onError: (err, code) => { unmute(); opts.onError?.(err, code); },
        });
      };
      const origSttStop = window.KoreanVoice.stt.stop.bind(window.KoreanVoice.stt);
      window.KoreanVoice.stt.stop = function () {
        duckSTT = false;
        applyGain(0.35);
        return origSttStop();
      };
      window.KoreanVoice.stt._bgmHooked = true;
    }
  }

  function mountSettingsUI() {
    const sections = document.querySelectorAll('#settingsView .settings-section');
    const audioSection = Array.from(sections).find((sec) =>
      sec.querySelector('h3')?.textContent.includes('Âm thanh'),
    );
    if (!audioSection || document.getElementById('bgmSettingsWrap')) return;

    const wrap = document.createElement('div');
    wrap.id = 'bgmSettingsWrap';
    wrap.className = 'bgm-settings-wrap';
    wrap.innerHTML = `
      <div class="inline-link-button bgm-header-row">
        <div>
          <div class="settings-toggle-row">🎵 Nhạc nền khi học</div>
          <div class="settings-option-name" id="bgmStatusNote">Nhạc thư giãn offline · Tự động hạ nhỏ khi nghe CD Audio, phát âm hoặc dùng micro.</div>
        </div>
        <button type="button" class="settings-option-help btn btn-secondary" id="bgmToggleBtn" role="switch" aria-checked="false">🔇 Tắt</button>
      </div>
      <div class="bgm-controls-grid">
        <div class="bgm-control-item">
          <label for="bgmTrackSelect" class="bgm-control-label">Giai điệu</label>
          <select id="bgmTrackSelect" class="bgm-select">
            <option value="lofi">${TRACKS.lofi}</option>
            <option value="rain">${TRACKS.rain}</option>
            <option value="ambient">${TRACKS.ambient}</option>
            <option value="custom">${TRACKS.custom}</option>
          </select>
        </div>
        <div class="bgm-control-item">
          <label for="bgmVolumeSlider" class="bgm-control-label">Âm lượng: <b id="bgmVolumeVal">${Math.round(volume * 100)}%</b></label>
          <div class="bgm-volume-row">
            <span aria-hidden="true">🔈</span>
            <input type="range" id="bgmVolumeSlider" class="bgm-slider" min="5" max="100" step="5" value="${Math.round(volume * 100)}" aria-label="Âm lượng nhạc nền">
            <span aria-hidden="true">🔊</span>
          </div>
        </div>
      </div>
      <div id="bgmCustomFileRow" class="bgm-custom-row hidden">
        <input type="file" id="bgmFileInput" accept="audio/*" class="hidden">
        <button type="button" class="btn btn-secondary btn-sm" id="bgmPickFileBtn">📁 Chọn file nhạc</button>
        <span class="bgm-file-name" id="bgmCustomFileName">Chưa chọn tệp (chỉ dùng trong phiên hiện tại)</span>
      </div>
    `;

    // Place cleanly right before offlineAudioWrap if present, else at end of Âm thanh section
    const offlineWrap = document.getElementById('offlineAudioWrap');
    if (offlineWrap && offlineWrap.parentElement === audioSection) {
      audioSection.insertBefore(wrap, offlineWrap);
    } else {
      audioSection.appendChild(wrap);
    }

    document.getElementById('bgmToggleBtn')?.addEventListener('click', toggle);
    document.getElementById('bgmTrackSelect')?.addEventListener('change', (e) => {
      setTrack(e.target.value);
    });
    document.getElementById('bgmVolumeSlider')?.addEventListener('input', (e) => {
      setVolume(Number(e.target.value) / 100);
    });
    document.getElementById('bgmPickFileBtn')?.addEventListener('click', () => {
      document.getElementById('bgmFileInput')?.click();
    });
    document.getElementById('bgmFileInput')?.addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (f) loadCustomFile(f);
    });

    updateUI();
  }

  function mountHeaderControl() {
    const headerContent = document.querySelector('.header-content');
    const themeBtn = headerContent?.querySelector('.theme-toggle');
    if (!headerContent || !themeBtn || document.getElementById('headerBgmWrap')) return;

    const wrap = document.createElement('div');
    wrap.id = 'headerBgmWrap';
    wrap.className = 'header-bgm-wrap';
    wrap.innerHTML = `
      <button type="button" id="headerBgmBtn" class="header-bgm-btn icon-btn" aria-label="Tùy chỉnh nhạc nền và âm lượng" aria-expanded="false" aria-controls="headerBgmPopover" title="Nhạc nền khi học">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 18V5l12-2v13"></path>
          <circle cx="6" cy="18" r="3"></circle>
          <circle cx="18" cy="16" r="3"></circle>
        </svg>
        <span class="header-bgm-dot" aria-hidden="true"></span>
      </button>
      <div id="headerBgmPopover" class="header-bgm-popover hidden" role="dialog" aria-label="Điều chỉnh nhạc nền">
        <div class="header-bgm-pop-head">
          <span class="header-bgm-pop-title">🎵 Nhạc nền</span>
          <button type="button" id="headerBgmToggle" class="btn btn-primary btn-sm">▶ Bật nhạc</button>
        </div>
        <div class="header-bgm-pop-vol">
          <span class="header-bgm-vol-label">Âm lượng</span>
          <b id="headerBgmVolVal" class="header-bgm-vol-val">${Math.round(volume * 100)}%</b>
        </div>
        <div class="bgm-volume-row">
          <span aria-hidden="true">🔈</span>
          <input type="range" id="headerBgmVolume" class="bgm-slider" min="5" max="100" step="5" value="${Math.round(volume * 100)}" aria-label="Âm lượng nhạc nền nhanh">
          <span aria-hidden="true">🔊</span>
        </div>
        <div class="header-bgm-chips">
          <button type="button" class="header-bgm-chip" data-bgm-track="lofi">🎹 Lo-fi</button>
          <button type="button" class="header-bgm-chip" data-bgm-track="rain">🌧️ Mưa</button>
          <button type="button" class="header-bgm-chip" data-bgm-track="ambient">🌙 Êm dịu</button>
          <button type="button" class="header-bgm-chip" data-bgm-track="custom">📁 File</button>
        </div>
      </div>
    `;

    headerContent.insertBefore(wrap, themeBtn);

    const btn = document.getElementById('headerBgmBtn');
    const pop = document.getElementById('headerBgmPopover');
    const closePop = () => {
      if (!pop || pop.classList.contains('hidden')) return;
      pop.classList.add('hidden');
      btn?.setAttribute('aria-expanded', 'false');
    };

    btn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = pop.classList.contains('hidden');
      pop.classList.toggle('hidden', !willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });

    document.getElementById('headerBgmToggle')?.addEventListener('click', () => {
      toggle();
    });

    document.getElementById('headerBgmVolume')?.addEventListener('input', (e) => {
      setVolume(Number(e.target.value) / 100);
      if (!enabled && track !== 'custom') setEnabled(true);
    });

    wrap.querySelectorAll('.header-bgm-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const next = chip.dataset.bgmTrack;
        if (next === 'custom' && !customUrl) {
          setTrack('custom');
          document.getElementById('bgmFileInput')?.click();
          return;
        }
        setTrack(next);
        if (!enabled) setEnabled(true);
      });
    });

    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) closePop();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closePop();
    });

    updateUI();
  }

  function init() {
    mountSettingsUI();
    mountHeaderControl();
    hookAutoDucking();

    // Respect browser autoplay policy: resume smoothly on first user interaction if user left BGM enabled
    if (enabled && track !== 'custom') {
      waitingGesture = true;
      updateUI();
      const resumeOnGesture = () => {
        document.removeEventListener('pointerdown', resumeOnGesture, true);
        document.removeEventListener('keydown', resumeOnGesture, true);
        if (enabled && !isPlaying && track !== 'custom') {
          startPlayback();
        }
      };
      document.addEventListener('pointerdown', resumeOnGesture, true);
      document.addEventListener('keydown', resumeOnGesture, true);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    toggle,
    setEnabled,
    setTrack,
    setVolume,
    loadCustomFile,
    isPlaying: () => isPlaying,
    isEnabled: () => enabled,
  };
})();
