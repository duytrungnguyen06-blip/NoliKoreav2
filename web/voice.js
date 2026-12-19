/**
 * Korean Learning App (v3) — Voice & Audio Engine
 * Feature 1: Text-to-Speech (TTS) — Phát âm giọng chuẩn Hàn Quốc
 * Feature 5: Speech-to-Text (STT) — Luyện nói, nhận diện giọng nói & chấm điểm phát âm
 */

(function () {
    'use strict';

    // ─── Helper: String Normalization & Similarity ───────────────────
    function cleanKoreanText(str) {
        if (!str) return '';
        return str
            .replace(/___/g, '')
            .replace(/[\s.,?!~·:;'"()\[\]{}]+/g, ' ')
            .trim();
    }

    function levenshteinDistance(s1, s2) {
        if (s1.length < s2.length) return levenshteinDistance(s2, s1);
        if (s2.length === 0) return s1.length;

        let prev = [];
        for (let j = 0; j <= s2.length; j++) prev[j] = j;

        for (let i = 0; i < s1.length; i++) {
            let curr = [i + 1];
            for (let j = 0; j < s2.length; j++) {
                const cost = s1[i] === s2[j] ? 0 : 1;
                curr[j + 1] = min3(curr[j] + 1, prev[j + 1] + 1, prev[j] + cost);
            }
            prev = curr;
        }
        return prev[s2.length];
    }

    function min3(a, b, c) {
        return a < b ? (a < c ? a : c) : (b < c ? b : c);
    }

    function normalizeNumbersAndTokens(str) {
        let s = cleanKoreanText(str);
        const digitMap = [
            ['10000', '만'], ['5000', '오천'], ['3000', '삼천'], ['2000', '이천'], ['1000', '천'],
            ['10', '십'], ['9', '구'], ['8', '팔'], ['7', '칠'], ['6', '육'],
            ['5', '오'], ['4', '사'], ['3', '삼'], ['2', '이'], ['1', '일']
        ];
        // Match native vs Sino-Korean counters (개, 병, 잔, 그릇, 명 -> native; 월, 일, 원, 분, 시 -> sino/mixed)
        s = s
            .replace(/1\s*(개|병|잔|그릇|명|권|마리|살)/g, '한$1')
            .replace(/2\s*(개|병|잔|그릇|명|권|마리|살)/g, '두$1')
            .replace(/3\s*(개|병|잔|그릇|명|권|마리|살)/g, '세$1')
            .replace(/4\s*(개|병|잔|그릇|명|권|마리|살)/g, '네$1')
            .replace(/5\s*(개|병|잔|그릇|명|권|마리|살)/g, '다섯$1')
            .replace(/6\s*(개|병|잔|그릇|명|권|마리|살)/g, '여섯$1')
            .replace(/7\s*(개|병|잔|그릇|명|권|마리|살)/g, '일곱$1')
            .replace(/8\s*(개|병|잔|그릇|명|권|마리|살)/g, '여덟$1')
            .replace(/9\s*(개|병|잔|그릇|명|권|마리|살)/g, '아홉$1')
            .replace(/10\s*(개|병|잔|그릇|명|권|마리|살)/g, '열$1')
            .replace(/6\s*월/g, '유월')
            .replace(/10\s*월/g, '시월');
        for (const [num, ko] of digitMap) {
            s = s.replaceAll(num, ko);
        }
        return s.replace(/\s+/g, ' ').trim();
    }

    function calculateAccuracy(target, spoken) {
        const spokenNorm = normalizeNumbersAndTokens(spoken);
        const candidates = window.KLALearning?.variants
            ? [target, ...window.KLALearning.variants(target)]
            : [target];

        let best = 0;
        for (const cand of candidates) {
            const t = normalizeNumbersAndTokens(cand);
            const s = spokenNorm;
            if (!t && !s) return 100;
            if (!t || !s) continue;
            if (t === s || t.replace(/\s+/g, '') === s.replace(/\s+/g, '')) return 100;

            const tCompact = t.replace(/\s+/g, '');
            const sCompact = s.replace(/\s+/g, '');
            const dist = levenshteinDistance(tCompact, sCompact);
            const maxLen = Math.max(tCompact.length, sCompact.length);
            const ratio = Math.max(0, Math.round((1 - dist / maxLen) * 100));
            if (ratio > best) best = ratio;
        }
        return best;
    }

    // ─── Word-by-Word Speech Diff (V8) ───────────────────────────────
    function computeWordDiff(target, spoken) {
        const tWords = cleanKoreanText(target).split(/\s+/).filter(Boolean);
        if (!tWords.length) return [];
        if (calculateAccuracy(target, spoken) === 100) {
            return tWords.map(word => ({ word, match: true }));
        }
        const sWords = cleanKoreanText(spoken).split(/\s+/).filter(Boolean);
        const sNorms = sWords.map(w => normalizeNumbersAndTokens(w).replace(/\s+/g, ''));
        const used = new Set();
        return tWords.map(word => {
            const tNorm = normalizeNumbersAndTokens(word).replace(/\s+/g, '');
            let matchedIdx = sNorms.findIndex((sw, idx) => !used.has(idx) && sw === tNorm);
            if (matchedIdx === -1 && tNorm.length >= 2) {
                matchedIdx = sNorms.findIndex((sw, idx) =>
                    !used.has(idx) &&
                    levenshteinDistance(sw, tNorm) <= 1 &&
                    Math.abs(sw.length - tNorm.length) <= 1
                );
            }
            if (matchedIdx !== -1) used.add(matchedIdx);
            return { word, match: matchedIdx !== -1 };
        });
    }

    // ─── TTS: Text-to-Speech Engine (V8 Zero-Weird-Voice) ────────────
    function isKoreanVoice(v) {
        return Boolean(v && v.lang && /^ko(?:[-_]|$)/i.test(v.lang));
    }

    function resolveSpeakerGender(speaker) {
        const s = String(speaker || '').trim();
        if (!s) return null;
        if (/(^|\s|\()(남\s*\(|남1\s*\(|Nam\b|남편|아저씨|김민수|민수|김준석|마이클|스티븐|줄리앙|아키라|정우|Minsoo|Junseok|Michael|Stephen|Julien|Akira|Jungwoo)/.test(s)) {
            return 'male';
        }
        if (/(^|\s|\()(여\s*\(|Nữ\b|아내|아주머니|나나|유진|마리코|켈리|니콜|지연|지수|노리|Nana|Yujin|Mariko|Kelly|Nicole|Jiyeon|Jisoo|Noli)/.test(s)) {
            return 'female';
        }
        return null;
    }

    function scoreKoreanVoice(v, targetGender = '') {
        if (!isKoreanVoice(v)) return -1;
        let score = 10;
        const name = (v.name || '').toLowerCase();
        const uri = (v.voiceURI || '').toLowerCase();
        let preferred = '';
        let gender = targetGender;
        try {
            preferred = (localStorage.getItem('kla_tts_voice') || '').toLowerCase();
            if (!gender) gender = localStorage.getItem('kla_tts_gender') === 'male' ? 'male' : 'female';
        } catch {}
        if (preferred && (uri === preferred || name === preferred)) score += 1000;
        if (gender === 'male' && /injoon|hyunsu|bongjin|gookmin|\bmale\b/.test(name)) score += 120;
        if (gender === 'female' && /sunhi|yuna|sora|jimin|seoyeon|yujin|\bfemale\b/.test(name)) score += 120;
        if (/natural|neural|online/.test(name)) score += 50;
        if (/sunhi|injoon|hyunsu|bongjin|gookmin|jimin|seoyeon|yujin/.test(name)) score += 40;
        if (/google/.test(name)) score += 35;
        if (/yuna|sora|minji/.test(name)) score += 30;
        if (/^ko-kr$/i.test(v.lang)) score += 20;
        if (typeof navigator !== 'undefined' && navigator.onLine === false && v.localService) score += 15;
        else if (!v.localService) score += 10;
        return score;
    }

    class KoreanTTS {
        constructor() {
            this.synth = window.speechSynthesis || null;
            this.cachedVoice = null;
            this.rate = parseFloat(localStorage.getItem('kla_tts_rate') || '0.9');
            this.isPlayingAll = false;
            this.generation = 0;
            this.sequenceTimer = null;
            this.clipAudio = null;
            this._warnedMissingVoice = false;
            this.initVoice();
        }

        getVoiceGender() {
            try {
                return localStorage.getItem('kla_tts_gender') === 'male' ? 'male' : 'female';
            } catch {
                return 'female';
            }
        }

        setVoiceGender(gender) {
            const next = gender === 'male' ? 'male' : 'female';
            try { localStorage.setItem('kla_tts_gender', next); } catch {}
            this.refreshVoice();
            this.syncVoiceSettingsUI();
        }

        getKoreanVoices(gender = '') {
            if (!this.synth || typeof this.synth.getVoices !== 'function') return [];
            const voices = this.synth.getVoices() || [];
            return voices.filter(isKoreanVoice).sort((a, b) => scoreKoreanVoice(b, gender) - scoreKoreanVoice(a, gender));
        }

        refreshVoice(gender = '') {
            if (!this.synth || typeof this.synth.getVoices !== 'function') return null;
            const ranked = this.getKoreanVoices(gender);
            this.cachedVoice = ranked[0] || null;
            return this.cachedVoice;
        }

        setPreferredVoice(voiceId) {
            try { localStorage.setItem('kla_tts_voice', voiceId || ''); } catch {}
            this.refreshVoice();
            this.syncVoiceSettingsUI();
        }

        syncVoiceSettingsUI() {
            if (typeof document === 'undefined') return;
            const gender = this.getVoiceGender();
            document.getElementById('btnVoiceGenderFemale')?.classList.toggle('active', gender === 'female');
            document.getElementById('btnVoiceGenderMale')?.classList.toggle('active', gender === 'male');
            const sel = document.getElementById('ttsVoiceSelect');
            const status = document.getElementById('ttsVoiceStatus');
            const ranked = this.getKoreanVoices();
            const allVoices = this.synth && typeof this.synth.getVoices === 'function' ? (this.synth.getVoices() || []) : [];
            let saved = '';
            try { saved = localStorage.getItem('kla_tts_voice') || ''; } catch {}
            if (sel) {
                const opts = ['<option value="">Tự động (Ưu tiên giọng Hàn tự nhiên nhất)</option>'];
                ranked.forEach(v => {
                    const id = v.voiceURI || v.name || '';
                    const tag = /natural|neural|online|google/i.test(v.name || '') ? ' ★ Tự nhiên' : (v.localService ? ' · Offline' : '');
                    const label = `${v.name || id} (${v.lang})${tag}`;
                    opts.push(`<option value="${escHtml(id)}"${saved === id ? ' selected' : ''}>${escHtml(label)}</option>`);
                });
                sel.innerHTML = opts.join('');
            }
            if (status) {
                const offlineCount = Object.keys(window.TTS_AUDIO_MAP || {}).length;
                if (offlineCount > 0) {
                    status.className = 'settings-status ok';
                    status.textContent = `✅ Đã sẵn sàng giọng Seoul offline (${gender === 'male' ? '👨 Nam · InJoon' : '👩 Nữ · SunHi'}) cho toàn bộ SNU 1A`;
                } else if (ranked.length) {
                    const active = this.cachedVoice || ranked[0];
                    status.className = 'settings-status ok';
                    status.textContent = `✅ Đã phát hiện ${ranked.length} giọng tiếng Hàn · Đang dùng: ${active.name || active.lang}`;
                } else if (allVoices.length > 0) {
                    status.className = 'settings-status warn';
                    status.textContent = '⚠️ Thiết bị chưa có gói giọng Tiếng Hàn (ko-KR). Hãy cài gói giọng Hàn trong Cài đặt thiết bị hoặc dùng Edge/Chrome.';
                } else {
                    status.className = 'settings-status';
                    status.textContent = 'ℹ️ Đang kiểm tra danh sách giọng đọc trên trình duyệt...';
                }
            }
        }

        notifyMissingKoreanVoice(sampleText) {
            if (typeof document === 'undefined') return;
            let banner = document.getElementById('voiceMissingNotice');
            if (!banner) {
                banner = document.createElement('div');
                banner.id = 'voiceMissingNotice';
                banner.className = 'voice-missing-banner';
                banner.setAttribute('role', 'status');
                document.body.appendChild(banner);
            }
            banner.classList.remove('hidden');
            banner.innerHTML = `
                <div class="voice-missing-body">
                    <strong>🔇 Thiết bị chưa có gói giọng Tiếng Hàn (ko-KR)</strong>
                    <p>Để tránh đọc chữ Hàn bằng giọng Anh/Việt bị méo tiếng, app đã tạm chặn giọng mặc định. Bạn có thể cài giọng <b>Korean</b> trong Settings máy (30s) hoặc mở bằng Chrome/Edge.</p>
                    <div class="voice-missing-actions">
                        <button type="button" class="btn btn-secondary btn-sm" id="btnVoiceOpenSettings">⚙️ Kiểm tra giọng đọc</button>
                        <button type="button" class="btn btn-secondary btn-sm" id="btnVoiceAllowFallback">🔊 Nghe tạm bằng giọng máy</button>
                        <button type="button" class="btn btn-secondary btn-sm" id="btnVoiceDismissNotice">Đóng</button>
                    </div>
                </div>
            `;
            banner.querySelector('#btnVoiceDismissNotice').onclick = () => banner.classList.add('hidden');
            banner.querySelector('#btnVoiceAllowFallback').onclick = () => {
                banner.classList.add('hidden');
                this.speak(sampleText || '안녕하세요', { allowFallback: true });
            };
            banner.querySelector('#btnVoiceOpenSettings').onclick = () => {
                banner.classList.add('hidden');
                if (typeof closeStudyModal === 'function') closeStudyModal();
                window.NoliInfiniteStream?.close?.();
                window.SeoulUI?.navigate?.('settings');
                document.getElementById('ttsVoiceSelect')?.focus();
            };
        }

        initVoice() {
            if (typeof document !== 'undefined') {
                if (document.readyState === 'loading') {
                    document.addEventListener('DOMContentLoaded', () => this.syncVoiceSettingsUI());
                } else {
                    setTimeout(() => this.syncVoiceSettingsUI(), 0);
                }
            }
            if (!this.synth) return;
            const selectVoice = () => {
                this.refreshVoice();
                this.syncVoiceSettingsUI();
            };
            selectVoice();
            if (this.synth.onvoiceschanged !== undefined) {
                this.synth.onvoiceschanged = selectVoice;
            }
        }

        isSupported() {
            const hasFemale = typeof window !== 'undefined' && Object.keys(window.TTS_AUDIO_MAP || {}).length > 0;
            const hasMale = typeof window !== 'undefined' && Object.keys(window.TTS_AUDIO_MAP_MALE || {}).length > 0;
            return !!this.synth || (typeof Audio !== 'undefined' && (hasFemale || hasMale));
        }

        setRate(rate) {
            this.rate = rate;
            localStorage.setItem('kla_tts_rate', String(rate));
        }

        getRate() {
            return this.rate;
        }

        stop() {
            this.generation++;
            clearTimeout(this.sequenceTimer);
            this.sequenceTimer = null;
            this.isPlayingAll = false;
            if (this.clipAudio) {
                try {
                    this.clipAudio.onended = null;
                    this.clipAudio.onerror = null;
                    this.clipAudio.pause();
                    this.clipAudio.currentTime = 0;
                } catch {}
                this.clipAudio = null;
            }
            if (this.synth) this.synth.cancel();
        }

        findClipUrl(rawOrClean, voiceGender = '') {
            if (!rawOrClean || typeof window === 'undefined') return null;
            const gender = voiceGender || this.getVoiceGender();
            const primaryMap = gender === 'male' ? (window.TTS_AUDIO_MAP_MALE || window.TTS_AUDIO_MAP) : window.TTS_AUDIO_MAP;
            const fallbackMap = gender === 'male' ? window.TTS_AUDIO_MAP : window.TTS_AUDIO_MAP_MALE;

            const lookupIn = (map) => {
                if (!map) return null;
                const raw = String(rawOrClean).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
                if (map[raw]) return map[raw];
                const noEmoji = raw
                    .replace(/[^\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318Fa-zA-Z0-9\s.,?!~·:;'"()\[\]{}/_-]/g, '')
                    .replace(/\s+/g, ' ')
                    .trim();
                if (noEmoji && map[noEmoji]) return map[noEmoji];
                const clean = cleanKoreanText(noEmoji || raw);
                if (clean && map[clean]) return map[clean];
                const noParens = cleanKoreanText((noEmoji || raw).replace(/\s*\([^)]*\)/g, ''));
                if (noParens && map[noParens]) return map[noParens];
                return null;
            };
            return lookupIn(primaryMap) || lookupIn(fallbackMap);
        }

        speak(text, options = {}) {
            if (!options.sequence) this.stop();
            const generation = this.generation;
            let finished = false;
            const finish = (callback, event) => {
                if (finished || generation !== this.generation) return;
                finished = true;
                callback?.(event);
            };
            const clean = cleanKoreanText(text);
            if (!clean) { finish(options.onEnd); return; }

            // Tier 1: Pre-bundled studio neural MP3 clip (zero OS voice dependency)
            const clipUrl = !options.preferTTS ? this.findClipUrl(text, options.voiceGender) : null;
            if (clipUrl && typeof Audio !== 'undefined') {
                try {
                    const clip = new Audio(clipUrl);
                    const rate = Math.min(2.0, Math.max(0.5, Number(options.rate || this.rate || 1.0)));
                    if ('preservesPitch' in clip) clip.preservesPitch = true;
                    if ('webkitPreservesPitch' in clip) clip.webkitPreservesPitch = true;
                    if ('mozPreservesPitch' in clip) clip.mozPreservesPitch = true;
                    clip.playbackRate = rate;
                    this.clipAudio = clip;
                    clip.onended = event => {
                        if (this.clipAudio === clip) this.clipAudio = null;
                        const dur = Number.isFinite(clip.duration) && clip.duration > 0 ? clip.duration / rate : 0;
                        finish(options.onEnd, { event, duration: dur });
                    };
                    clip.onerror = () => {
                        if (this.clipAudio === clip) this.clipAudio = null;
                        if (generation !== this.generation) return;
                        this._speakViaSynth(clean, options, generation, finish);
                    };
                    if (generation === this.generation) options.onStart?.();
                    const p = clip.play();
                    if (p && typeof p.catch === 'function') {
                        p.catch(() => {
                            if (this.clipAudio === clip) this.clipAudio = null;
                            if (generation === this.generation && !finished) {
                                this._speakViaSynth(clean, options, generation, finish);
                            }
                        });
                    }
                    return;
                } catch {}
            }

            this._speakViaSynth(clean, options, generation, finish);
        }

        _speakViaSynth(clean, options, generation, finish) {
            if (!this.synth) {
                finish(options.onError, { error: 'unsupported' });
                if (!options.onError) alert('Trình duyệt của bạn không hỗ trợ tính năng đọc phát âm (Web Speech Synthesis).');
                return;
            }
            const targetGender = options.voiceGender || this.getVoiceGender();
            const activeVoice = this.refreshVoice(targetGender);
            const allVoices = typeof this.synth.getVoices === 'function' ? (this.synth.getVoices() || []) : [];
            if (!activeVoice && allVoices.length > 0 && !options.allowFallback) {
                this.notifyMissingKoreanVoice(clean);
                finish(options.onError, { error: 'no-korean-voice' });
                return;
            }
            const utterance = new SpeechSynthesisUtterance(clean);
            utterance.lang = 'ko-KR';
            utterance.rate = options.rate || this.rate;
            utterance.pitch = options.pitch || 1.0;
            if (activeVoice) utterance.voice = activeVoice;
            utterance.onstart = event => {
                if (generation === this.generation) options.onStart?.(event);
            };
            utterance.onend = event => finish(options.onEnd, event);
            utterance.onerror = event => finish(options.onError, event);
            try { this.synth.speak(utterance); }
            catch (error) { finish(options.onError, error); }
        }

        /** Sequential playback, with all callbacks owned by the current run. */
        playSequential(items, onProgress, onDone, options = {}) {
            this.stop();
            if (!items?.length) return;
            if (!this.isSupported()) { onDone?.(); return; }
            const generation = this.generation;
            const gapMs = typeof options.gapMs === 'number' ? options.gapMs : 900;
            this.isPlayingAll = true;
            let index = 0;
            const active = () => generation === this.generation && this.isPlayingAll;
            const advance = delay => {
                if (!active()) return;
                index++;
                this.sequenceTimer = setTimeout(next, delay);
            };
            const next = () => {
                if (!active()) return;
                this.sequenceTimer = null;
                if (index >= items.length) {
                    this.isPlayingAll = false;
                    onDone?.();
                    return;
                }
                const currentEntry = items[index];
                const itemText = typeof currentEntry === 'string' ? currentEntry : (currentEntry?.text || '');
                const itemGender = typeof currentEntry === 'object' ? currentEntry?.voiceGender : undefined;
                onProgress?.(index, currentEntry);
                if (!active()) return;
                const speakOpts = {
                    sequence: true,
                    rate: options.rate || this.rate,
                    onEnd: () => advance(gapMs),
                    onError: () => advance(500)
                };
                if (itemGender || options.voiceGender) {
                    speakOpts.voiceGender = itemGender || options.voiceGender;
                }
                this.speak(itemText, speakOpts);
            };
            next();
        }
    }

    // ─── STT: Speech-to-Text & Pronunciation Practice Engine ─────────
    class KoreanSTT {
        constructor() {
            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
            this.recognitionClass = SpeechRec;
            this.sharedInstance = null;
            this.permissionPreGranted = false;
            this.isBusy = false;
        }

        isSupported() {
            return !!this.recognitionClass;
        }

        async requestMicPermissionOnce() {
            if (this.permissionPreGranted) return true;
            if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    stream.getTracks().forEach(t => t.stop());
                    this.permissionPreGranted = true;
                    return true;
                } catch (e) {
                    console.warn('Microphone permission check:', e);
                    return false;
                }
            }
            return false;
        }

        getOrCreateInstance() {
            if (!this.sharedInstance && this.recognitionClass) {
                const rec = new this.recognitionClass();
                rec.lang = 'ko-KR';
                rec.continuous = false;
                rec.interimResults = false;
                rec.maxAlternatives = 1;
                this.sharedInstance = rec;
            }
            return this.sharedInstance;
        }

        stop() {
            this.generation = (this.generation || 0) + 1;
            const rec = this.sharedInstance;
            const onEnd = this.endCallback;
            this.endCallback = null;
            this.sharedInstance = null;
            this.isBusy = false;
            if (rec) {
                rec.onstart = rec.onresult = rec.onerror = rec.onend = null;
                try { rec.abort(); } catch {}
            }
            onEnd?.();
        }

        async startRecognition({ onStart, onResult, onInterim, onError, onEnd, interimResults }) {
            this.stop();
            if (!this.isSupported()) {
                onError?.('Thiết bị/trình duyệt này chưa hỗ trợ nhận diện giọng nói. Hãy dùng Chrome hoặc Safari có hỗ trợ.', 'unsupported');
                onEnd?.();
                return null;
            }
            // Start directly from the user's tap. SpeechRecognition manages its own
            // permission request; a separate getUserMedia prompt can lose activation.
            const generation = this.generation;
            const rec = this.getOrCreateInstance();
            rec.interimResults = !!(interimResults || onInterim);
            const active = () => generation === this.generation;
            let delivered = false;
            this.isBusy = true;
            this.endCallback = onEnd;
            rec.onstart = () => { if(active()) onStart?.(); };
            rec.onresult = event => {
                if(!active() || delivered) return;
                let finalText = '';
                let interimText = '';
                for (let i = event.resultIndex || 0; i < (event.results?.length || 0); i++) {
                    const r = event.results[i];
                    const t = r?.[0]?.transcript || '';
                    if (r?.isFinal) finalText += t;
                    else interimText += t;
                }
                const partial = interimText.trim();
                if (partial) onInterim?.(partial);
                const text = finalText.trim() || (!rec.interimResults ? (event.results?.[0]?.[0]?.transcript?.trim() || '') : '');
                if(text){delivered=true;onResult?.(text);}
            };
            rec.onerror = event => {
                if(!active())return;
                this.isBusy=false;
                const messages = {
                    'not-allowed':'Chưa được cấp quyền mic. Mở quyền của trang web trong trình duyệt, cho phép Micro rồi thử lại.',
                    'service-not-allowed':'Trình duyệt đang chặn dịch vụ nhận diện giọng nói.',
                    'no-speech':'Chưa nhận thấy lời nói. Hãy bấm mic và thử lại.',
                    'audio-capture':'Không truy cập được mic. Kiểm tra mic hoặc đóng ứng dụng khác đang sử dụng mic.',
                    'network':'Không kết nối được dịch vụ nhận diện giọng nói. Kiểm tra mạng rồi thử lại.',
                    'aborted':'Đã dừng nhận diện giọng nói.'
                };
                onError?.(messages[event.error] || 'Không khởi động được nhận diện giọng nói. Hãy thử lại.',event.error);
            };
            rec.onend = () => {
                if(!active())return;
                this.isBusy=false;this.sharedInstance=null;
                this.generation++;
                this.endCallback = null;
                onEnd?.();
            };
            try { rec.start();return rec; }
            catch(err){onError?.('Không mở được mic: '+err.message,'start-failed');this.stop();return null;}
        }

        /**
         * Practice speaking a specific Korean target text (Shadowing Practice).
         * Displays real-time accuracy scoring badge below the trigger button.
         */
        practiceSentence(targetText, btnElement, feedbackContainerId) {
            if (!btnElement) return;

            const feedbackEl = feedbackContainerId
                ? document.getElementById(feedbackContainerId)
                : btnElement.closest('.study-item')?.querySelector('.speech-feedback') ||
                  btnElement.parentElement.querySelector('.speech-feedback');

            // If already recording with this button, clicking stops it
            if (btnElement.classList.contains('recording')) {
                this.stop();
                btnElement.classList.remove('recording');
                if (feedbackEl) feedbackEl.innerHTML = '';
                return;
            }

            this.stop();
            window.NoliShadowing?.stopAll?.();
            // Update UI to recording state
            btnElement.classList.add('recording');
            btnElement.title = 'Đang thu âm... Nhấn để dừng';

            if (feedbackEl) {
                feedbackEl.classList.remove('hidden');
                feedbackEl.innerHTML = `
                    <div class="speech-recording-indicator">
                        <span class="speech-pulse-dot"></span>
                        <span>Đang lắng nghe tiếng Hàn... Hãy nói to rõ!</span>
                    </div>
                `;
            }

            this.startRecognition({
                interimResults: true,
                onInterim: (partial) => {
                    if (!feedbackEl) return;
                    const txt = feedbackEl.querySelector('.speech-recording-indicator span:last-child');
                    if (txt) txt.textContent = `🎧 Đang nghe: "${partial}"`;
                },
                onResult: (spokenText) => {
                    const accuracy = calculateAccuracy(targetText, spokenText);
                    const wordDiff = computeWordDiff(targetText, spokenText);
                    const firstMissed = wordDiff.find(d => !d.match)?.word || '';
                    let badgeClass = 'excellent';
                    let badgeIcon = '🎉';
                    let badgeMsg = 'Xuất sắc!';

                    if (accuracy >= 85) {
                        badgeClass = 'excellent';
                        badgeIcon = '🌟';
                        badgeMsg = 'Xuất sắc!';
                    } else if (accuracy >= 65) {
                        badgeClass = 'good';
                        badgeIcon = '👍';
                        badgeMsg = 'Khá chuẩn!';
                    } else {
                        badgeClass = 'retry';
                        badgeIcon = '🔄';
                        badgeMsg = 'Cố gắng lên!';
                    }

                    const diffChipsHtml = wordDiff.length
                        ? `<div class="speech-word-diff" aria-label="Chi tiết từng từ">${wordDiff
                            .map(d => `<span class="speech-word ${d.match ? 'ok' : 'miss'}" title="${d.match ? 'Đọc khớp' : 'Cần đọc rõ hơn'}">${escHtml(d.word)}</span>`)
                            .join(' ')}</div>`
                        : '';
                    const slowPracticeHtml = firstMissed
                        ? `<button type="button" class="study-action-btn sm speech-slow-btn" onclick="KoreanVoice.speak(this.dataset.slowWord,{rate:0.78})" data-slow-word="${escHtml(firstMissed)}" title="Nghe chậm 0.78x từ cần chỉnh">🐢 ${escHtml(firstMissed)}</button>`
                        : (accuracy < 85 ? `<button type="button" class="study-action-btn sm speech-slow-btn" onclick="KoreanVoice.speak(this.dataset.slowWord,{rate:0.78})" data-slow-word="${escHtml(targetText)}" title="Nghe chậm 0.78x cả câu">🐢 0.78x</button>` : '');

                    if (feedbackEl) {
                        const compareSlotId = `scSlot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                        feedbackEl.innerHTML = `
                            <div class="speech-result-pill ${badgeClass}">
                                <div class="speech-result-main">
                                    <span class="speech-badge-score">${badgeIcon} ${accuracy}% · ${badgeMsg}</span>
                                    ${slowPracticeHtml}
                                </div>
                                ${diffChipsHtml}
                                <div class="speech-transcript">
                                    <small>Máy nghe: <b>"${escHtml(spokenText)}"</b></small>
                                </div>
                                <div id="${compareSlotId}" class="speech-compare-slot"></div>
                            </div>
                        `;
                        if (window.NoliShadowing?.isRecorderSupported?.()) {
                            window.NoliShadowing.mountInlineCompare(compareSlotId, targetText, {
                                key: `fb_${targetText.slice(0, 24)}`,
                                label: 'Tự thu & So giọng'
                            });
                        }
                    }
                },
                onError: (errorMsg, errorCode) => {
                    if (!feedbackEl) return;
                    if (window.NoliShadowing?.isRecorderSupported?.() && ['unsupported', 'network', 'service-not-allowed'].includes(errorCode)) {
                        feedbackEl.innerHTML = `<div class="speech-result-pill error"><span>⚠️ ${errorMsg} — Dùng tự thu so giọng offline:</span></div><div id="scFallback_${feedbackContainerId || 'row'}"></div>`;
                        window.NoliShadowing.mountInlineCompare(`scFallback_${feedbackContainerId || 'row'}`, targetText, {
                            key: `fb_${targetText.slice(0, 24)}`,
                            label: 'Thu & So giọng offline'
                        });
                    } else {
                        feedbackEl.innerHTML = `
                            <div class="speech-result-pill error">
                                <span>⚠️ ${errorMsg}</span>
                            </div>
                        `;
                    }
                },
                onEnd: () => {
                    btnElement.classList.remove('recording');
                    btnElement.title = 'Luyện phát âm câu này';
                }
            });
        }

        /**
         * Dictate Korean speech directly into an input or textarea element.
         */
        dictateToInput(inputId, btnElement) {
            const input = typeof inputId === 'string' ? document.getElementById(inputId) : inputId;
            if (!input || !btnElement) return;

            if (btnElement.classList.contains('recording')) {
                this.stop();
                btnElement.classList.remove('recording');
                return;
            }

            this.stop();
            btnElement.classList.add('recording');
            const originalText = btnElement.innerHTML;
            btnElement.innerHTML = `<span class="speech-pulse-dot"></span> Đang nghe...`;

            this.startRecognition({
                onResult: (spokenText) => {
                    if (!spokenText) return;

                    // Append or insert at cursor
                    const start = input.selectionStart ?? input.value.length;
                    const end = input.selectionEnd ?? input.value.length;
                    const val = input.value;

                    // Add space if needed
                    const prefix = (start > 0 && val[start - 1] !== ' ' && val[start - 1] !== '\n') ? ' ' : '';
                    const insertStr = prefix + spokenText;

                    input.value = val.slice(0, start) + insertStr + val.slice(end);
                    const newPos = start + insertStr.length;
                    input.setSelectionRange(newPos, newPos);

                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                    input.focus();
                },
                onError: (errorMsg) => {
                    alert(`🎙️ ${errorMsg}`);
                },
                onEnd: () => {
                    btnElement.classList.remove('recording');
                    btnElement.innerHTML = originalText;
                }
            });
        }
    }

    function escHtml(str) {
        return (str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    // ─── SoundFX: Web Audio API Haptic Audio Feedback ───────────────
    class SoundFX {
        constructor() {
            this.ctx = null;
            this.enabled = localStorage.getItem('kla_sound_enabled') !== 'false';
        }

        initCtx() {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) this.ctx = new AudioCtx();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
        }

        playCorrect() {
            if (!this.enabled) return;
            try {
                this.initCtx();
                if (!this.ctx) return;
                const now = this.ctx.currentTime;

                // Soft bell chime (C5 -> G5)
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(523.25, now);
                osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12);

                gain.gain.setValueAtTime(0.001, now);
                gain.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.35);
            } catch (e) { /* ignore */ }
        }

        playIncorrect() {
            if (!this.enabled) return;
            try {
                this.initCtx();
                if (!this.ctx) return;
                const now = this.ctx.currentTime;

                // Soft low boop
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(220, now);
                osc.frequency.exponentialRampToValueAtTime(164.81, now + 0.18);

                gain.gain.setValueAtTime(0.001, now);
                gain.gain.exponentialRampToValueAtTime(0.12, now + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.25);
            } catch (e) { /* ignore */ }
        }

        playFanfare() {
            if (!this.enabled) return;
            try {
                this.initCtx();
                if (!this.ctx) return;
                const now = this.ctx.currentTime;
                const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
                notes.forEach((freq, idx) => {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    const t = now + idx * 0.09;
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, t);

                    gain.gain.setValueAtTime(0.001, t);
                    gain.gain.exponentialRampToValueAtTime(0.15, t + 0.02);
                    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);

                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(t);
                    osc.stop(t + 0.25);
                });
            } catch (e) { /* ignore */ }
        }

        toggle() {
            this.enabled = !this.enabled;
            localStorage.setItem('kla_sound_enabled', String(this.enabled));
            return this.enabled;
        }
    }

    // ─── Native Audio CD Player Engine (Official SNU 1A CD Tracks) ────
    class KoreanNativeAudio {
        constructor() {
            this.audio = new Audio();
            this.currentTrack = null;
            this.isPlaying = false;
            this.listeners = [];
            this.speed = parseFloat(localStorage.getItem('kla_audio_speed') || '1.0');
            this.audio.playbackRate = this.speed;

            this.audio.addEventListener('play', () => {
                this.isPlaying = true;
                this.notify('play');
            });
            this.audio.addEventListener('pause', () => {
                this.isPlaying = false;
                this.notify('pause');
            });
            this.audio.addEventListener('ended', () => {
                this.isPlaying = false;
                this.notify('ended');
            });
            this.audio.addEventListener('timeupdate', () => {
                this.notify('timeupdate');
            });
            this.audio.addEventListener('loadedmetadata', () => {
                this.notify('loadedmetadata');
            });
            this.audio.addEventListener('error', (e) => {
                console.warn('Native audio error:', e);
                this.isPlaying = false;
                this.notify('error');
            });
        }

        playTrack(trackNumberOrFile) {
            let src = '';
            if (typeof trackNumberOrFile === 'number') {
                const numStr = String(trackNumberOrFile).padStart(2, '0');
                src = `audio/snu1a/track_${numStr}.mp3`;
            } else if (typeof trackNumberOrFile === 'string') {
                src = trackNumberOrFile.startsWith('audio/') ? trackNumberOrFile : `audio/snu1a/${trackNumberOrFile}`;
            }

            // Stop TTS if speaking
            if (window.KoreanVoice && window.KoreanVoice.tts) {
                window.KoreanVoice.tts.stop();
            }

            if (this.currentTrack === src && !this.audio.paused) {
                this.pause();
                return;
            }

            if (this.currentTrack !== src) {
                this.currentTrack = src;
                this.audio.src = src;
            }

            this.audio.playbackRate = this.speed;
            this.audio.play().catch(e => {
                console.warn('Audio play prevented or file not found:', e);
            });
        }

        pause() {
            this.audio.pause();
        }

        resume() {
            if (this.audio.src) {
                this.audio.play().catch(() => {});
            }
        }

        stop() {
            this.audio.pause();
            this.audio.currentTime = 0;
            this.isPlaying = false;
            this.notify('stop');
        }

        seek(seconds) {
            if (this.audio.duration) {
                this.audio.currentTime = Math.max(0, Math.min(this.audio.duration, seconds));
            }
        }

        skip(secondsDelta) {
            if (this.audio.duration) {
                this.seek(this.audio.currentTime + secondsDelta);
            }
        }

        setSpeed(rate) {
            this.speed = rate;
            this.audio.playbackRate = rate;
            localStorage.setItem('kla_audio_speed', String(rate));
            this.notify('speedchange');
        }

        getSpeed() {
            return this.speed;
        }

        getCurrentTime() {
            return this.audio.currentTime || 0;
        }

        getDuration() {
            return this.audio.duration || 0;
        }

        getCurrentTrack() {
            return this.currentTrack;
        }

        onChange(callback) {
            this.listeners.push(callback);
        }

        notify(eventType) {
            this.listeners.forEach(cb => {
                try { cb(eventType, this); } catch (e) { /* ignore */ }
            });
        }
    }

    const nativeAudioInstance = new KoreanNativeAudio();

    window.KoreanSound = new SoundFX();

    // ─── Exported Global Instance ────────────────────────────────────
    window.KoreanVoice = {
        tts: new KoreanTTS(),
        stt: new KoreanSTT(),
        nativeAudio: nativeAudioInstance,

        // Native CD Audio methods
        playTrack: function (track) {
            this.nativeAudio.playTrack(track);
        },
        pauseTrack: function () {
            this.nativeAudio.pause();
        },
        stopTrack: function () {
            this.nativeAudio.stop();
        },
        skipTrack: function (delta) {
            this.nativeAudio.skip(delta);
        },
        setAudioSpeed: function (speed) {
            this.nativeAudio.setSpeed(speed);
        },

        // Convenience methods
        resolveSpeakerGender: resolveSpeakerGender,
        getVoiceGender: function () {
            return this.tts.getVoiceGender();
        },
        setVoiceGender: function (gender) {
            this.tts.setVoiceGender(gender);
        },
        findClipUrl: function (text, voiceGender) {
            return this.tts.findClipUrl(text, voiceGender);
        },
        speak: function (text, options) {
            this.nativeAudio.stop();
            this.tts.speak(text, options);
        },
        stop: function () {
            this.tts.stop();
            this.stt.stop();
            this.nativeAudio.stop();
            window.NoliShadowing?.stopRunner?.();
            window.NoliShadowing?.stopPlayback?.();
        },
        setRate: function (rate) {
            this.tts.setRate(rate);
        },
        getRate: function () {
            return this.tts.getRate();
        },
        playSequential: function (items, onProgress, onDone, options) {
            this.nativeAudio.stop();
            this.tts.playSequential(items, onProgress, onDone, options);
        },
        practiceSentence: function (targetText, btnElement, feedbackContainerId) {
            this.stt.practiceSentence(targetText, btnElement, feedbackContainerId);
        },
        dictateToInput: function (inputId, btnElement) {
            this.stt.dictateToInput(inputId, btnElement);
        },
        computeWordDiff: computeWordDiff,
        calculateAccuracy: calculateAccuracy
    };

})();
