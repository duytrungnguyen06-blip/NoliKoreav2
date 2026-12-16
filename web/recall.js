/**
 * Korean Learning App (V6 Final) — Advanced Active Recall Engine
 * - 5 Rich Exercise Variations:
 *   1. 🎯 Trắc nghiệm phản xạ 4 đáp án (Hàn-Việt & Việt-Hàn)
 *   2. 🎧 Nghe phản xạ (Listening Recall · thường & chậm 0.72x)
 *   3. 🔀 Ghép thẻ từ xáo trộn (Sentence Scramble từ từ vựng & tình huống)
 *   4. 🔤 Điền từ vào chỗ trống (Smart Cloze ngữ pháp & từ vựng kèm dịch câu)
 *   5. ✍️ Thử thách tự nhớ & nghe-chép chính tả (Adaptive Active Recall Typing)
 * - Smart 12-Question Rounds (Hiệp ngắn 12 câu cân bằng 5 kỹ năng, phủ dần 100% kho 62–66 câu)
 * - Focus Card Mode (🃏 Từng câu 1 thẻ mặc định) & List Mode (📋 Danh sách)
 */

(function () {
    'use strict';

    const ROUND_SIZE = 12;
    const KEY_VIEW_MODE = 'kla_recall_view_mode';

    // ─── Utility Helpers ─────────────────────────────────────────────
    function shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function cleanStr(s) {
        return (s || '')
            .replace(/___/g, '')
            .replace(/[\s.,?!~·:;'"()\[\]{}]+/g, ' ')
            .trim();
    }

    function esc(s) {
        return (s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // ─── Recall Engine Class ─────────────────────────────────────────
    class RecallEngine {
        constructor() {
            this.bank = [];              // Full pool of 62–66 exercises for the lesson
            this.exercises = [];         // Active working set (12 in 'round' mode, or full bank in 'full' mode)
            this.seenIds = new Set();    // Track covered IDs across rounds so rounds don't repeat
            this.roundNumber = 1;
            this.scopeMode = 'round';    // 'round' (12 câu/hiệp) | 'full' (cả kho bài)
            this.viewMode = localStorage.getItem(KEY_VIEW_MODE) === 'list' ? 'list' : 'focus'; // Default: 'focus' (Từng câu 1 thẻ)
            this.focusIndex = 0;
            this.currentFilter = 'all';  // 'all' | 'choice' | 'listening' | 'scramble' | 'cloze' | 'typing'
            this.lesson = null;
            this.db = null;
            this.stats = { correct: 0, total: 0 };
            this.isViewingSummary = false;
            this._cardShownAt = Date.now();
        }

        /**
         * Builds the full 5-variation exercise bank (62–66 questions) for a lesson.
         */
        createFullBank(lesson, db) {
            const exList = [];
            const items = (lesson.items || []).filter(it => it.korean && it.vi);
            const allItemsPool = [];

            if (db && db.stages) {
                db.stages.forEach(s => {
                    s.books.forEach(b => {
                        b.lessons.forEach(l => {
                            (l.items || []).forEach(it => {
                                if (it.korean && it.vi) allItemsPool.push(it);
                            });
                        });
                    });
                });
            }

            const distractorPool = allItemsPool.length >= 4 ? allItemsPool : items;

            // ─── 1. Multiple Choice Questions (🎯 Trắc nghiệm) ───
            items.forEach((item, idx) => {
                if (idx % 2 === 0) {
                    const distractors = KLALearning.distractors(item, distractorPool, "vi", 3);
                    const options = shuffle([...distractors, item.vi]);
                    exList.push({
                        id: `choice_kv_${idx}`,
                        type: 'choice',
                        typeName: '🎯 Trắc nghiệm',
                        prompt: item.korean,
                        promptLang: 'ko',
                        subPrompt: 'Chọn nghĩa tiếng Việt chính xác:',
                        correct: item.vi,
                        koreanAudio: item.korean,
                        options: options,
                        state: 'unanswered',
                        userAnswer: null
                    });
                } else {
                    const distractors = KLALearning.distractors(item, distractorPool, "korean", 3);
                    const options = shuffle([...distractors, item.korean]);
                    exList.push({
                        id: `choice_vk_${idx}`,
                        type: 'choice',
                        typeName: '🎯 Trắc nghiệm',
                        prompt: item.vi,
                        promptLang: 'vi',
                        subPrompt: 'Chọn từ / mẫu câu tiếng Hàn đúng:',
                        correct: item.korean,
                        koreanAudio: item.korean,
                        options: options,
                        state: 'unanswered',
                        userAnswer: null
                    });
                }
            });

            // ─── 2. Listening Recall (🎧 Nghe phản xạ) ───
            const listenCandidates = shuffle(items).slice(0, Math.min(6, items.length));
            listenCandidates.forEach((item, idx) => {
                const distractors = KLALearning.distractors(item, distractorPool, "vi", 3);
                const options = shuffle([...distractors, item.vi]);
                exList.push({
                    id: `listen_${idx}`,
                    type: 'listening',
                    typeName: '🎧 Nghe phản xạ',
                    prompt: item.korean,
                    promptLang: 'ko',
                    subPrompt: 'Bấm nghe phát âm tiếng Hàn (không nhìn chữ) và chọn nghĩa đúng:',
                    correct: item.vi,
                    koreanAudio: item.korean,
                    options: options,
                    state: 'unanswered',
                    userAnswer: null
                });
            });

            // ─── 2b. Korean Q&A Monolingual Reflex (💬 응대 · Thuần Hàn 0% tiếng Việt) ───
            const qaList = window.KLALearning?.koreanQAs ? window.KLALearning.koreanQAs(lesson.id) : [];
            qaList.forEach((qa, idx) => {
                const opts = shuffle([qa.a, ...(qa.pool || [])]).slice(0, 4);
                exList.push({
                    id: `qa_${idx}`,
                    type: 'korean_qa',
                    typeName: '💬 응대 · Thuần Hàn',
                    prompt: qa.q,
                    promptLang: 'ko',
                    subPrompt: '한국어로 듣고 바로 대답해 보세요 · Chọn câu đáp tự nhiên:',
                    correct: qa.a,
                    koreanAudio: qa.q,
                    options: opts,
                    state: 'unanswered',
                    userAnswer: null
                });
            });

            // ─── 2c. Ear vs Spelling Phonological Drill (🔊 Phân biệt biến âm) ───
            const earDrills = window.KLALearning?.earSpellingDrills ? window.KLALearning.earSpellingDrills(lesson.id) : [];
            earDrills.forEach((dr, idx) => {
                const opts = shuffle([dr.spelling, ...(dr.wrongs || [])]).slice(0, 4);
                exList.push({
                    id: `ear_${idx}`,
                    type: 'ear_spelling',
                    typeName: '🔊 Phân biệt biến âm',
                    prompt: dr.spelling,
                    promptLang: 'ko',
                    subPrompt: 'Nghe âm đọc chuẩn và chọn CHỮ VIẾT ĐÚNG chính tả:',
                    correct: dr.spelling,
                    koreanAudio: dr.spelling,
                    phoneticShown: dr.phonetic,
                    ruleNote: dr.rule,
                    options: opts,
                    state: 'unanswered',
                    userAnswer: null
                });
            });

            // ─── 3. Sentence / Word Scramble (🔀 Ghép câu) ───
            const scrambleSources = [];
            const seenScramble = new Set();
            const pushScramble = (korean, vi) => {
                const ko = (korean || '').trim();
                const meaning = (vi || '').trim();
                if (!ko || !meaning || /[()\/]/.test(ko)) return;
                const words = ko.split(/\s+/);
                if (words.length < 2) return;
                const key = cleanStr(ko);
                if (seenScramble.has(key)) return;
                seenScramble.add(key);
                scrambleSources.push({ korean: ko, vi: meaning, words });
            };

            if (lesson.situations) {
                lesson.situations.split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
                    if (!line.includes('|')) return;
                    const [viPrompt, sampleKo] = line.split('|').map(x => (x || '').trim());
                    pushScramble(sampleKo, viPrompt);
                });
            }

            // Include filled example sentences so vocabulary-heavy Lessons 2–8 also get full scramble cards
            if (lesson.examples) {
                lesson.examples.split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
                    if (!line.includes('|')) return;
                    const parts = line.split('|');
                    const sentence = (parts[0] || '').trim();
                    const target = (parts[1] || '').trim();
                    const trans = (parts[3] || '').trim();
                    if (sentence.includes('___') && target && trans) {
                        const fullKo = sentence.replace(/\[?\s*___\s*\]?/g, target);
                        pushScramble(fullKo, trans);
                    }
                });
            }

            const multiWordItems = shuffle(
                items.filter(it => !/[()\/]/.test(it.korean) && it.korean.trim().split(/\s+/).length >= 2)
            ).slice(0, 8);
            multiWordItems.forEach(it => pushScramble(it.korean, it.vi));

            scrambleSources.slice(0, 12).forEach((src, idx) => {
                const words = src.words;
                let tokens = shuffle(words);
                if (tokens.join(' ') === words.join(' ')) {
                    if (words.length === 2) tokens = [words[1], words[0]];
                    else tokens.reverse();
                }
                exList.push({
                    id: `scramble_${idx}`,
                    type: 'scramble',
                    typeName: '🔀 Ghép câu',
                    prompt: src.vi,
                    promptLang: 'vi',
                    subPrompt: 'Bấm chọn các thẻ từ theo đúng trật tự thành câu tiếng Hàn hoàn chỉnh:',
                    correct: src.korean,
                    koreanAudio: src.korean,
                    tokens: tokens,
                    selectedIndices: [],
                    state: 'unanswered'
                });
            });

            // ─── 4. Fill-in-the-blank (🔤 Điền từ - Smart Cloze Generator) ───
            if (lesson.examples) {
                const lines = lesson.examples.split('\n').map(l => l.trim()).filter(Boolean);
                lines.forEach((line, idx) => {
                    let sentence = line;
                    let targetWord = '';
                    let hint = '';
                    let translation = '';

                    if (line.includes('|')) {
                        const parts = line.split('|');
                        sentence = (parts[0] || '').trim();
                        targetWord = (parts[1] || '').trim();
                        const rawHint = (parts[2] || '').trim();
                        hint = rawHint && cleanStr(rawHint) !== cleanStr(targetWord) ? rawHint : '';
                        translation = (parts[3] || '').trim();
                    } else if (line.includes('___')) {
                        sentence = line;
                    } else {
                        const matchedItem = items
                            .filter(it => it.korean && it.korean.length >= 2 && sentence.includes(it.korean))
                            .sort((a, b) => b.korean.length - a.korean.length)[0];

                        if (matchedItem) {
                            targetWord = matchedItem.korean;
                            sentence = sentence.replace(targetWord, '[ ___ ]');
                            hint = matchedItem.vi || matchedItem.en || '';
                        }
                    }

                    if (sentence.includes('___') && targetWord) {
                        const fullSentenceAudio = sentence.replace(/\[?\s*___\s*\]?/g, targetWord);
                        exList.push({
                            id: `cloze_${idx}`,
                            type: 'cloze',
                            typeName: '🔤 Điền từ',
                            prompt: sentence,
                            hint: hint,
                            hintLevel: 0,
                            translation: translation,
                            subPrompt: 'Điền từ / trợ từ / đuôi câu còn thiếu vào chỗ trống:',
                            correct: targetWord,
                            koreanAudio: fullSentenceAudio,
                            state: 'unanswered'
                        });
                    }
                });
            }

            // ─── 5. Adaptive Active Recall Typing (✍️ Gõ từ nhớ & Chính tả) ───
            const mistakeSet = new Set(
                (db?.mistakes || [])
                    .filter(m => !m.graduated && (!m.lessonId || m.lessonId === lesson.id))
                    .map(m => cleanStr(m.korean))
            );
            const weakItems = shuffle(items.filter(it => mistakeSet.has(cleanStr(it.korean)))).slice(0, 3);
            const weakKeys = new Set(weakItems.map(it => it.id || it.korean));
            const restItems = shuffle(items.filter(it => !weakKeys.has(it.id || it.korean)));
            const typingCandidates = [...weakItems, ...restItems].slice(0, Math.min(8, items.length));

            typingCandidates.forEach((item, idx) => {
                const koTrim = item.korean.trim();
                exList.push({
                    id: `typing_${idx}`,
                    type: 'typing',
                    typeName: '✍️ Gõ từ nhớ',
                    prompt: item.vi,
                    subPrompt: 'Tự nhớ hoặc bấm 🔊 nghe đọc chính tả rồi viết bằng tiếng Hàn:',
                    correct: koTrim,
                    hint: KLALearning?.choseong ? KLALearning.choseong(koTrim.replace(/\s*\([^)]*\)/g, '').trim()) : koTrim[0],
                    hintLevel: 0,
                    koreanAudio: item.korean,
                    state: 'unanswered'
                });
            });

            return exList;
        }

        /**
         * Selects a balanced 12-question round across all 5 skills,
         * prioritizing unseen exercises and active mistakes.
         */
        pickRound(isFirstRound = false) {
            if (!this.bank.length) return [];

            // Reset seen pool if nearly exhausted so learner can keep practicing smoothly
            const unseenAll = this.bank.filter(e => !this.seenIds.has(e.id));
            if (unseenAll.length < Math.min(4, this.bank.length)) {
                this.seenIds.clear();
            }

            const mistakeSet = new Set(
                (this.db?.mistakes || [])
                    .filter(m => !m.graduated && (!m.lessonId || m.lessonId === this.lesson?.id))
                    .map(m => cleanStr(m.korean))
            );

            const rankPool = (list) => {
                const unseen = list.filter(e => !this.seenIds.has(e.id));
                const source = unseen.length ? unseen : list;
                const weak = shuffle(source.filter(e => mistakeSet.has(cleanStr(e.koreanAudio || e.correct))));
                const weakIds = new Set(weak.map(e => e.id));
                const normal = shuffle(source.filter(e => !weakIds.has(e.id)));
                return [...weak, ...normal];
            };

            const picked = [];
            const pickedIds = new Set();
            const take = (ex) => {
                if (!ex || pickedIds.has(ex.id)) return false;
                pickedIds.add(ex.id);
                picked.push(ex);
                return true;
            };

            // Guarantee choice_kv_0 in Round 1 for predictable first-card anchor & test compatibility
            if (isFirstRound) {
                const kv0 = this.bank.find(e => e.id === 'choice_kv_0');
                if (kv0) take(kv0);
            }

            // Balanced 12-card quota across 7 V8 exercise formats
            const quotas = [
                ['choice', 2],
                ['korean_qa', 2],
                ['listening', 1],
                ['ear_spelling', 1],
                ['scramble', 2],
                ['cloze', 2],
                ['typing', 2],
            ];

            quotas.forEach(([type, target]) => {
                const already = picked.filter(e => e.type === type).length;
                const need = Math.max(0, target - already);
                const pool = rankPool(this.bank.filter(e => e.type === type && !pickedIds.has(e.id)));
                pool.slice(0, need).forEach(take);
            });

            // Fill remaining slots up to ROUND_SIZE if any skill had fewer items
            if (picked.length < Math.min(ROUND_SIZE, this.bank.length)) {
                const rest = rankPool(this.bank.filter(e => !pickedIds.has(e.id)));
                for (const ex of rest) {
                    if (picked.length >= ROUND_SIZE) break;
                    take(ex);
                }
            }

            // Reset picked exercise state cleanly for the new round
            const roundList = shuffle(picked).map(ex => {
                ex.state = 'unanswered';
                ex.userAnswer = null;
                ex.hintLevel = 0;
                ex.usedFullHint = false;
                ex.fastBonus = false;
                if (Array.isArray(ex.selectedIndices)) ex.selectedIndices = [];
                this.seenIds.add(ex.id);
                return ex;
            });

            return roundList;
        }

        ensureBank() {
            if (!this.bank.length && this.lesson) {
                const fresh = this.createFullBank(this.lesson, this.db);
                // Merge existing restored exercises into bank so already-answered states stay intact
                const byId = new Map(this.exercises.map(e => [e.id, e]));
                this.bank = fresh.map(e => byId.get(e.id) || e);
                this.exercises.forEach(e => this.seenIds.add(e.id));
            }
        }

        /**
         * Initializes a fresh lesson Recall session (defaults to 12-question Round 1).
         */
        buildExercises(lesson, db) {
            this.lesson = lesson;
            this.db = db;
            this.stats = { correct: 0, total: 0 };
            this.seenIds = new Set();
            this.roundNumber = 1;
            this.currentFilter = 'all';
            this.focusIndex = 0;
            this.isViewingSummary = false;

            this.bank = this.createFullBank(lesson, db);
            if (this.scopeMode === 'full' || this.bank.length <= ROUND_SIZE) {
                this.exercises = shuffle(this.bank);
                this.exercises.forEach(e => this.seenIds.add(e.id));
            } else {
                this.exercises = this.pickRound(true);
            }
            return this.exercises;
        }

        recalcStats() {
            this.stats = {
                total: this.exercises.filter(e => e.state !== 'unanswered').length,
                correct: this.exercises.filter(e => e.state === 'correct').length,
            };
        }

        setScopeMode(mode) {
            if (mode !== 'round' && mode !== 'full') return;
            this.ensureBank();
            this.scopeMode = mode;
            this.currentFilter = 'all';
            this.focusIndex = 0;

            if (mode === 'full') {
                // Keep all currently answered exercises in place and append rest of bank
                const activeIds = new Set(this.exercises.map(e => e.id));
                const rest = shuffle(this.bank.filter(e => !activeIds.has(e.id)));
                this.exercises = [...this.exercises, ...rest];
            } else {
                this.roundNumber = 1;
                this.exercises = this.pickRound(false);
            }
            this.recalcStats();
            this.render();
            window.StudySession?.touch?.();
            window.StudySession?.capture?.();
        }

        nextRound() {
            this.ensureBank();
            this.scopeMode = 'round';
            this.roundNumber++;
            this.currentFilter = 'all';
            this.focusIndex = 0;
            this.isViewingSummary = false;
            this._roundXpAwarded = false;
            this.exercises = this.pickRound(false);
            this.recalcStats();
            this.render();
            window.StudySession?.touch?.();
            window.StudySession?.capture?.();
            document.querySelector('#studyModal .study-body')?.scrollTo({ top: 0, behavior: 'smooth' });
        }

        setViewMode(mode) {
            if (mode !== 'focus' && mode !== 'list') return;
            this.viewMode = mode;
            localStorage.setItem(KEY_VIEW_MODE, mode);
            if (mode === 'focus') {
                const filtered = this.getFiltered();
                const firstUnanswered = filtered.findIndex(e => e.state === 'unanswered');
                this.focusIndex = firstUnanswered >= 0 ? firstUnanswered : 0;
            }
            this.render();
        }

        getFiltered() {
            return this.exercises.filter(ex => {
                if (this.currentFilter === 'all') return true;
                return ex.type === this.currentFilter;
            });
        }

        goToCard(idx) {
            const filtered = this.getFiltered();
            if (!filtered.length) return;
            const nextIdx = Math.max(0, Math.min(filtered.length - 1, idx));
            this.focusIndex = nextIdx;
            this._cardShownAt = Date.now();
            this.updateFocusVisibility(filtered);
        }

        stepCard(delta) {
            const filtered = this.getFiltered();
            if (!filtered.length) return;
            const target = this.focusIndex + delta;
            if (target >= filtered.length) {
                const unansweredCount = filtered.filter(e => e.state === 'unanswered').length;
                if (unansweredCount === 0) {
                    this.showSummary();
                } else {
                    const firstUnans = filtered.findIndex(e => e.state === 'unanswered');
                    if (firstUnans >= 0) this.goToCard(firstUnans);
                    else this.showSummary();
                }
                return;
            }
            this.goToCard(target);
        }

        showSummary() {
            this.isViewingSummary = true;
            const container = document.getElementById('recallExercises');
            if (container) container.classList.add('recall-viewing-summary');

            const wrongCount = this.exercises.filter(e => e.state === 'wrong').length;
            const pct = this.stats.total ? Math.round((this.stats.correct / this.stats.total) * 100) : 0;
            const totalBank = Math.max(this.bank.length, this.exercises.length);
            const covered = Math.min(totalBank, Math.max(this.seenIds.size, this.exercises.length));

            this.renderRoundSummary(wrongCount, pct, covered, totalBank, true);

            const summary = document.getElementById('recallRoundSummary');
            if (summary) {
                summary.classList.remove('hidden');
            }

            const prevBtn = document.getElementById('recallFocusPrev');
            const nextBtn = document.getElementById('recallFocusNext');
            const indicator = document.getElementById('recallFocusIndicator');

            if (prevBtn) {
                prevBtn.disabled = false;
                prevBtn.textContent = '← Xem lại các câu';
                prevBtn.onclick = () => KoreanRecall.exitSummary();
            }
            if (nextBtn) {
                const isRound = this.scopeMode === 'round' && totalBank > this.exercises.length;
                nextBtn.disabled = false;
                nextBtn.textContent = isRound ? `🚀 Tiếp Hiệp ${this.roundNumber + 1}` : '🔄 Luyện lại bài này';
                nextBtn.className = 'btn btn-primary';
                nextBtn.onclick = () => isRound ? KoreanRecall.nextRound() : KoreanRecall.resetSession();
            }
            if (indicator) {
                indicator.textContent = `🏆 Tổng kết: ${this.stats.correct}/${this.exercises.length} câu đúng (${pct}%)`;
            }

            const studyBody = document.querySelector('#studyModal .study-body') || document.querySelector('.study-modal-dialog');
            if (studyBody) {
                studyBody.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }

        exitSummary() {
            this.isViewingSummary = false;
            const container = document.getElementById('recallExercises');
            if (container) container.classList.remove('recall-viewing-summary');
            const filtered = this.getFiltered();
            this.focusIndex = Math.max(0, filtered.length - 1);
            this.updateFocusVisibility(filtered);
            const prevBtn = document.getElementById('recallFocusPrev');
            const nextBtn = document.getElementById('recallFocusNext');
            if (prevBtn) prevBtn.onclick = () => KoreanRecall.stepCard(-1);
            if (nextBtn) nextBtn.onclick = () => KoreanRecall.stepCard(1);
        }

        updateFocusVisibility(filtered) {
            if (this.viewMode !== 'focus') return;
            if (this.focusIndex >= filtered.length) this.focusIndex = Math.max(0, filtered.length - 1);
            filtered.forEach((ex, i) => {
                const card = document.getElementById(`card_${ex.id}`);
                if (card) card.classList.toggle('focus-hidden', i !== this.focusIndex);
            });

            const activeEx = filtered[this.focusIndex];
            const prevBtn = document.getElementById('recallFocusPrev');
            const nextBtn = document.getElementById('recallFocusNext');
            const indicator = document.getElementById('recallFocusIndicator');
            const fill = document.getElementById('recallFocusFill');

            if (prevBtn) prevBtn.disabled = this.focusIndex <= 0;
            if (nextBtn) {
                const isLast = this.focusIndex >= filtered.length - 1;
                const answered = activeEx && activeEx.state !== 'unanswered';
                const unansweredCount = filtered.filter(e => e.state === 'unanswered').length;

                if (isLast) {
                    if (unansweredCount === 0) {
                        nextBtn.disabled = false;
                        nextBtn.textContent = '🎉 Xem tổng kết';
                        nextBtn.classList.add('btn-primary');
                        nextBtn.classList.remove('btn-secondary');
                        nextBtn.onclick = () => KoreanRecall.showSummary();
                    } else if (answered) {
                        nextBtn.disabled = false;
                        nextBtn.textContent = `⏭️ Còn ${unansweredCount} câu chưa làm →`;
                        nextBtn.classList.add('btn-primary');
                        nextBtn.classList.remove('btn-secondary');
                        nextBtn.onclick = () => {
                            const firstUnans = filtered.findIndex(e => e.state === 'unanswered');
                            if (firstUnans >= 0) KoreanRecall.goToCard(firstUnans);
                        };
                    } else {
                        nextBtn.disabled = true;
                        nextBtn.textContent = '🎉 Xem tổng kết';
                        nextBtn.classList.remove('btn-primary');
                        nextBtn.classList.add('btn-secondary');
                        nextBtn.onclick = () => KoreanRecall.stepCard(1);
                    }
                } else {
                    nextBtn.disabled = false;
                    nextBtn.textContent = 'Câu tiếp theo →';
                    nextBtn.classList.toggle('btn-primary', !!answered);
                    nextBtn.classList.toggle('btn-secondary', !answered);
                    nextBtn.onclick = () => KoreanRecall.stepCard(1);
                }
            }
            if (indicator) {
                indicator.textContent = `Thẻ ${this.focusIndex + 1} / ${filtered.length}`;
            }
            if (fill && filtered.length) {
                const answeredCount = filtered.filter(e => e.state !== 'unanswered').length;
                fill.style.width = `${Math.round((answeredCount / filtered.length) * 100)}%`;
            }
        }

        getDistractors(correctValue, allPool, count = 3) {
            const uniqueOther = [...new Set(allPool)].filter(v => v && v.trim() !== correctValue.trim());
            return shuffle(uniqueOther).slice(0, count);
        }

        setFilter(filter) {
            this.currentFilter = filter;
            this.focusIndex = 0;
            this.isViewingSummary = false;
            this.render();
        }

        resetSession() {
            this.isViewingSummary = false;
            this._roundXpAwarded = false;
            if (this.lesson && this.db) {
                this.buildExercises(this.lesson, this.db);
                this.render();
            }
        }

        retryWrong() {
            const wrongList = this.exercises.filter(e => e.state === 'wrong');
            if (!wrongList.length) return;
            wrongList.forEach(ex => {
                ex.state = 'unanswered';
                ex.userAnswer = null;
                ex.hintLevel = 0;
                ex.usedFullHint = false;
                ex.fastBonus = false;
                if (Array.isArray(ex.selectedIndices)) ex.selectedIndices = [];
            });
            this.recalcStats();
            this.currentFilter = 'all';
            const firstWrongIdx = this.exercises.findIndex(e => e.id === wrongList[0].id);
            this.focusIndex = firstWrongIdx >= 0 ? firstWrongIdx : 0;
            this.render();
            window.StudySession?.touch?.();
            window.StudySession?.capture?.();
            if (this.viewMode === 'list') {
                const firstCard = document.getElementById(`card_${wrongList[0].id}`);
                firstCard?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }

        revealHint(exId) {
            const ex = this.exercises.find(e => e.id === exId);
            if (!ex || ex.state !== 'unanswered') return;
            ex.hintLevel = Math.min(3, (ex.hintLevel || 0) + 1);

            const cleanTarget = String(ex.correct || '').split('/')[0].replace(/\s*\([^)]*\)/g, '').trim();
            const choseong = window.KLALearning?.choseong
                ? window.KLALearning.choseong(cleanTarget)
                : Array.from(cleanTarget).map(c => c[0]).join('');
            const cue = window.KLALearning?.conceptCue?.(cleanTarget) || window.KLALearning?.conceptCue?.(ex.koreanAudio || '');

            const box = document.getElementById(`hintBox_${ex.id}`);
            const btn = document.getElementById(`hintBtn_${ex.id}`);
            if (box) {
                box.classList.remove('hidden');
                if (ex.hintLevel === 1) {
                    const cueTag = cue ? `<span class="hint-concept-tag">${esc(cue.visual || '💡')} ${esc(cue.koHint || '')}</span> ` : '';
                    box.innerHTML = `${cueTag}<span class="hint-step-tag">Nấc 1 · 초성 힌트:</span> <b>${esc(choseong)}</b>${ex.hint ? ` <small>· ${esc(ex.hint)}</small>` : ''}`;
                    if (btn) btn.textContent = '💡 Gợi ý tiếp (Âm tiết đầu)';
                } else if (ex.hintLevel === 2) {
                    const chars = Array.from(cleanTarget.replace(/\s+/g, ''));
                    box.innerHTML = `<span class="hint-step-tag">Nấc 2 · Chữ đầu & độ dài:</span> <b>${esc(cleanTarget[0] || '')} …</b> (${chars.length} âm tiết) · <small>초성: ${esc(choseong)}</small>`;
                    if (btn) btn.textContent = '💡 Xem đáp án';
                } else {
                    ex.usedFullHint = true;
                    box.innerHTML = `<span class="hint-step-tag">Nấc 3 · Đáp án tham khảo:</span> <b>${esc(cleanTarget)}</b> <small>(sẽ ưu tiên ôn lại sau)</small>`;
                    if (btn) btn.disabled = true;
                }
            }
        }

        // ─── Answer Checkers ─────────────────────────────────────────

        checkChoice(exId, selectedOption, btnEl) {
            const ex = this.exercises.find(e => e.id === exId);
            if (!ex || ex.state !== 'unanswered') return;

            ex.userAnswer = selectedOption;
            const isCorrect = cleanStr(selectedOption) === cleanStr(ex.correct);
            ex.state = isCorrect ? 'correct' : 'wrong';

            if (isCorrect) {
                this.stats.correct++;
                if (!ex.usedFullHint && this.viewMode === 'focus' && Date.now() - (this._cardShownAt || 0) <= 3500) {
                    ex.fastBonus = true;
                    window.NoliXP?.add?.(2, 'Phản xạ nhanh');
                }
            }
            this.stats.total++;

            if (window.KoreanSound) {
                if (isCorrect) window.KoreanSound.playCorrect();
                else window.KoreanSound.playIncorrect();
            }

            if (!isCorrect && window.recordMistake) {
                const isKoPrompt = ex.promptLang === 'ko' || ex.type === 'listening';
                window.recordMistake({
                    korean: ex.type === 'listening' ? (ex.koreanAudio || ex.prompt) : (isKoPrompt ? ex.prompt : ex.correct),
                    vi: isKoPrompt ? ex.correct : ex.prompt,
                    reason: ex.type === 'listening' ? 'Nghe phản xạ' : 'Trắc nghiệm phản xạ',
                    lessonTitle: this.lesson?.title,
                    lessonId: this.lesson?.id
                });
            }

            this.renderAnswerFeedback(ex);
            this.updateStatsUI();
        }

        toggleScrambleToken(exId, tokenIdx) {
            const ex = this.exercises.find(e => e.id === exId);
            if (!ex || ex.state !== 'unanswered') return;

            const pos = ex.selectedIndices.indexOf(tokenIdx);
            if (pos > -1) {
                ex.selectedIndices.splice(pos, 1);
            } else {
                ex.selectedIndices.push(tokenIdx);
            }

            this.renderScrambleCard(ex);
        }

        hintScrambleNext(exId) {
            const ex = this.exercises.find(e => e.id === exId);
            if (!ex || ex.state !== 'unanswered') return;

            const expectedWords = ex.correct.trim().split(/\s+/);
            let matchLen = 0;
            while (
                matchLen < ex.selectedIndices.length &&
                matchLen < expectedWords.length &&
                ex.tokens[ex.selectedIndices[matchLen]] === expectedWords[matchLen]
            ) {
                matchLen++;
            }
            ex.selectedIndices = ex.selectedIndices.slice(0, matchLen);
            if (matchLen < expectedWords.length) {
                const nextWord = expectedWords[matchLen];
                const nextIdx = ex.tokens.findIndex(
                    (tok, i) => tok === nextWord && !ex.selectedIndices.includes(i)
                );
                if (nextIdx !== -1) ex.selectedIndices.push(nextIdx);
            }
            this.renderScrambleCard(ex);
            window.StudySession?.touch?.();
        }

        renderScrambleCard(ex) {
            const container = document.getElementById(`scramble_wrap_${ex.id}`);
            if (!container) return;

            const selectedWords = ex.selectedIndices.map(i => ex.tokens[i]);
            const selectedHtml = selectedWords.map((w, pos) => `
                <button type="button" class="scramble-chip selected" onclick="KoreanRecall.toggleScrambleToken('${ex.id}', ${ex.selectedIndices[pos]})">
                    ${esc(w)} <span class="chip-remove">&times;</span>
                </button>
            `).join('');

            const availableHtml = ex.tokens.map((w, i) => {
                const isSelected = ex.selectedIndices.includes(i);
                return `
                    <button type="button" class="scramble-chip ${isSelected ? 'used' : ''}" ${isSelected ? 'disabled' : ''} onclick="KoreanRecall.toggleScrambleToken('${ex.id}', ${i})">
                        ${esc(w)}
                    </button>
                `;
            }).join('');

            container.querySelector('.scramble-target-zone').innerHTML = selectedHtml || '<span class="scramble-placeholder">Bấm vào các từ bên dưới để đưa vào đây...</span>';
            container.querySelector('.scramble-source-zone').innerHTML = availableHtml;
        }

        checkScramble(exId) {
            const ex = this.exercises.find(e => e.id === exId);
            if (!ex || ex.state !== 'unanswered') return;
            if (!ex.selectedIndices || ex.selectedIndices.length === 0) return;

            const assembled = ex.selectedIndices.map(i => ex.tokens[i]).join(' ');
            const isCorrect = cleanStr(assembled) === cleanStr(ex.correct);
            ex.state = isCorrect ? 'correct' : 'wrong';

            if (isCorrect) this.stats.correct++;
            this.stats.total++;

            if (window.KoreanSound) {
                if (isCorrect) window.KoreanSound.playCorrect();
                else window.KoreanSound.playIncorrect();
            }

            if (!isCorrect && window.recordMistake) {
                window.recordMistake({
                    korean: ex.correct,
                    vi: ex.prompt || '',
                    reason: 'Ghép câu',
                    lessonTitle: this.lesson?.title,
                    lessonId: this.lesson?.id
                });
            }

            this.renderAnswerFeedback(ex);
            this.updateStatsUI();
        }

        checkCloze(exId) {
            const ex = this.exercises.find(e => e.id === exId);
            if (!ex || ex.state !== 'unanswered') return;

            const input = document.getElementById(`input_${exId}`);
            if (!input) return;

            const val = input.value.trim();
            if (!val) {
                input.focus();
                return;
            }
            ex.userAnswer = val;
            const source = this.lesson.items.find(i => i.korean === ex.correct);
            const isCorrect = source
                ? KLALearning.isAnswer(val, source)
                : KLALearning.isAnswer(val, { korean: ex.correct });
            ex.state = isCorrect ? 'correct' : 'wrong';

            if (isCorrect) {
                input.classList.remove('wrong');
                input.classList.add('correct');
                this.stats.correct++;
            } else {
                input.classList.remove('correct');
                input.classList.add('wrong');
            }
            this.stats.total++;

            if (window.KoreanSound) {
                if (isCorrect) window.KoreanSound.playCorrect();
                else window.KoreanSound.playIncorrect();
            }

            if (!isCorrect && window.recordMistake) {
                window.recordMistake({
                    korean: ex.koreanAudio || ex.correct,
                    vi: ex.translation || ex.hint || ex.prompt || '',
                    reason: 'Điền từ',
                    lessonTitle: this.lesson?.title,
                    lessonId: this.lesson?.id
                });
            }

            this.renderAnswerFeedback(ex);
            this.updateStatsUI();
        }

        checkTyping(exId) {
            const ex = this.exercises.find(e => e.id === exId);
            if (!ex || ex.state !== 'unanswered') return;

            const input = document.getElementById(`input_${exId}`);
            if (!input) return;

            const val = input.value.trim();
            if (!val) {
                input.focus();
                return;
            }
            ex.userAnswer = val;
            const source = this.lesson.items.find(i => i.korean === ex.correct);
            const isCorrect = source
                ? KLALearning.isAnswer(val, source)
                : cleanStr(val) === cleanStr(ex.correct);
            ex.state = isCorrect ? 'correct' : 'wrong';

            if (isCorrect) {
                input.classList.remove('wrong');
                input.classList.add('correct');
                this.stats.correct++;
            } else {
                input.classList.remove('correct');
                input.classList.add('wrong');
            }
            this.stats.total++;

            if (window.KoreanSound) {
                if (isCorrect) window.KoreanSound.playCorrect();
                else window.KoreanSound.playIncorrect();
            }

            if (!isCorrect && window.recordMistake) {
                window.recordMistake({
                    korean: ex.correct,
                    vi: ex.prompt || '',
                    reason: 'Gõ từ nhớ',
                    lessonTitle: this.lesson?.title,
                    lessonId: this.lesson?.id
                });
            }

            this.renderAnswerFeedback(ex);
            this.updateStatsUI();
        }

        renderAnswerFeedback(ex) {
            if (ex.state === 'unanswered') return;
            const isCorrect = ex.state === 'correct';
            const card = document.getElementById(`card_${ex.id}`);
            const feedback = document.getElementById(`feedback_${ex.id}`);
            if (!card || !feedback) return;
            const check = document.getElementById(`checkBtn_${ex.id}`);
            if (check) check.disabled = true;
            const hintBtn = document.getElementById(`hintBtn_${ex.id}`);
            if (hintBtn) hintBtn.disabled = true;
            const input = document.getElementById(`input_${ex.id}`);
            if (input) {
                if (ex.userAnswer && !input.value) input.value = ex.userAnswer;
                input.disabled = true;
                input.classList.toggle('correct', isCorrect);
                input.classList.toggle('wrong', !isCorrect);
            }
            card.querySelectorAll('.recall-opt-btn').forEach(btn => {
                btn.disabled = true;
                btn.classList.toggle('correct', cleanStr(btn.dataset.val) === cleanStr(ex.correct));
                btn.classList.toggle('wrong', !isCorrect && btn.dataset.val === ex.userAnswer);
            });
            card.querySelectorAll('.scramble-chip').forEach(btn => { btn.disabled = true; });
            const audio = (ex.type === 'choice' || ex.type === 'listening' || ex.type === 'korean_qa' || ex.type === 'ear_spelling') ? ex.koreanAudio : (ex.koreanAudio || ex.correct);
            const practice = (ex.type === 'choice' || ex.type === 'listening' || ex.type === 'korean_qa' || ex.type === 'ear_spelling') ? ex.koreanAudio : (ex.koreanAudio || ex.correct);
            const correctText = {
                choice: ex.fastBonus ? '⚡ 정확해요! Phản xạ cực nhanh (+2 XP)' : '🎉 정확해요! (Chính xác!)',
                korean_qa: '💬 대답이 아주 자연스러워요! (Phản xạ Thuần Hàn chuẩn!)',
                listening: `🎧 듣기 실력이 좋네요! (${esc(ex.koreanAudio)})`,
                ear_spelling: `🔊 정확해요! Đọc ${esc(ex.phoneticShown || '')} → viết ${esc(ex.correct)}`,
                scramble: '🎉 문장 어순이 완벽해요! (Ghép câu chuẩn!)',
                cloze: '✅ 맞았어요! (Điền chính xác!)',
                typing: '🎉 철자까지 완벽해요! (Chính tả chuẩn!)'
            };
            const wrongPrefix = {
                choice: '괜찮아요! 정답:',
                korean_qa: '이렇게 대답해 보세요 · 모범 대답:',
                listening: `다시 들어 보세요 · <b>${esc(ex.koreanAudio)}</b> — Nghĩa:`,
                ear_spelling: `Chú ý biến âm ${esc(ex.phoneticShown || '')} · Chữ viết đúng:`,
                scramble: '어순을 다시 확인해 보세요 · 모범 문장:',
                cloze: '빈칸 정답:',
                typing: '철자를 다시 확인해 보세요 · 정답:'
            };

            let diffHtml = '';
            if (!isCorrect && (ex.type === 'typing' || ex.type === 'cloze') && ex.userAnswer && window.KLALearning?.jamoDiff) {
                const diff = window.KLALearning.jamoDiff(ex.userAnswer, String(ex.correct || '').split('/')[0].replace(/\s*\([^)]*\)/g, '').trim());
                if (diff.items.length) {
                    const pills = diff.items
                        .map(it => `<span class="jamo-diff-char ${it.match ? 'ok' : 'err'}" title="${esc(it.detail || 'Đúng')}">${esc(it.actual || '∅')}${!it.match && it.expected ? `<small>→${esc(it.expected)}</small>` : ''}</span>`)
                        .join('');
                    diffHtml = `<div class="recall-jamo-diff"><span class="jamo-diff-label">Soi chính tả (자모):</span> <div class="jamo-diff-pills">${pills}</div>${diff.summary ? `<div class="jamo-diff-note">${esc(diff.summary)}</div>` : ''}</div>`;
                }
            }

            const anatomyTarget = ex.koreanAudio || ex.correct || '';
            const showAnatomy = (!isCorrect || ex.type === 'listening') && /\s/.test(anatomyTarget.trim());
            const revealHtml = showAnatomy && window.KoreanAnatomy
                ? window.KoreanAnatomy.renderHtml(anatomyTarget, {}, true)
                : '';

            feedback.classList.remove('hidden');
            feedback.innerHTML = `
                <div class="recall-feedback-pill ${isCorrect ? 'correct' : 'wrong'}">
                    <span>${isCorrect ? (correctText[ex.type] || '✅ 정확해요!') : `${wrongPrefix[ex.type] || '정답:'} <b>${esc(ex.correct)}</b>`}</span>
                    <div class="recall-feedback-actions">
                        ${audio ? `<button type="button" class="study-action-btn" data-speak="${esc(audio)}" title="Nghe phát âm">🔊</button>` : ''}
                        ${practice ? `<button type="button" class="study-action-btn" data-practice="${esc(practice)}" data-feedback="scVoice_${ex.id}" title="Luyện nói">🎙️</button>` : ''}
                    </div>
                </div>
                ${diffHtml}
                ${ex.ruleNote ? `<div class="recall-rule-note">💡 <b>Quy tắc biến âm:</b> ${esc(ex.ruleNote)}</div>` : ''}
                ${revealHtml}
                <div class="speech-feedback" id="scVoice_${ex.id}"></div>`;
        }

        updateStatsUI() {
            const statsEl = document.getElementById('recallScoreStats');
            const wrongCount = this.exercises.filter(e => e.state === 'wrong').length;
            const pct = this.stats.total ? Math.round((this.stats.correct / this.stats.total) * 100) : 0;
            const totalBank = Math.max(this.bank.length, this.exercises.length);
            const covered = Math.min(totalBank, Math.max(this.seenIds.size, this.exercises.length));

            if (statsEl) {
                statsEl.innerHTML = `
                    <span class="recall-stat-item">${this.scopeMode === 'round' ? `Hiệp ${this.roundNumber}` : 'Cả kho'}: <b>${this.stats.total}/${this.exercises.length}</b></span>
                    <span class="recall-stat-item correct">Đúng: <b>${this.stats.correct}</b></span>
                    <span class="recall-stat-item pct">Chính xác: <b>${pct}%</b></span>
                    ${this.scopeMode === 'round' && totalBank > this.exercises.length ? `<span class="recall-stat-item recall-bank-note">Kho bài: <b>${covered}/${totalBank}</b> câu</span>` : ''}
                    ${wrongCount > 0 ? `<button type="button" class="btn btn-secondary btn-sm recall-retry-wrong-btn" onclick="KoreanRecall.retryWrong()">🔁 Làm lại ${wrongCount} câu sai</button>` : ''}
                `;
            }

            // Update Focus stepper bar & round completion summary
            this.updateFocusVisibility(this.getFiltered());
            this.renderRoundSummary(wrongCount, pct, covered, totalBank);
        }

        renderRoundSummary(wrongCount, pct, covered, totalBank, force = false) {
            const box = document.getElementById('recallRoundSummary');
            if (!box) return;
            const finished = force || (this.exercises.length > 0 && this.stats.total >= this.exercises.length);
            if (!finished) {
                box.classList.add('hidden');
                box.innerHTML = '';
                return;
            }

            box.classList.remove('hidden');
            const isRound = this.scopeMode === 'round' && totalBank > this.exercises.length;

            // Gamification & XP reward for finishing a round
            if (!this._roundXpAwarded) {
                this._roundXpAwarded = true;
                const prevAnswered = parseInt(localStorage.getItem('kla_recall_answered') || '0', 10);
                localStorage.setItem('kla_recall_answered', String(prevAnswered + this.stats.total));
                window.NoliXP?.add?.(20, 'Hoàn thành hiệp Active Recall');
                if (pct === 100) {
                    window.NoliXP?.add?.(15, 'Phản xạ hoàn hảo 100%');
                    window.KoreanSound?.playFanfare?.();
                }
            }

            box.innerHTML = `
                <div class="recall-summary-card">
                    <div class="recall-summary-badge">${pct >= 80 ? '🏆' : '✨'} ${isRound ? `Hoàn thành Hiệp ${this.roundNumber}!` : 'Hoàn thành toàn bộ kho Recall!'}</div>
                    <div class="recall-summary-score">${this.stats.correct} / ${this.exercises.length} câu đúng (${pct}%)</div>
                    ${isRound ? `<p class="recall-summary-sub">Bạn đã luyện ${covered}/${totalBank} câu trong kho bài này. Tiếp tục hiệp mới để phủ hết các câu còn lại!</p>` : `<p class="recall-summary-sub">Bạn đã hoàn thành toàn bộ câu hỏi của bài học này. Sẵn sàng chuyển sang thực hành viết câu hoặc đánh giá hoàn thành bài!</p>`}
                    <div class="recall-summary-actions">
                        ${isRound ? `<button type="button" class="btn btn-primary btn-sm" onclick="KoreanRecall.nextRound()">🚀 Tiếp Hiệp ${this.roundNumber + 1} (${Math.min(ROUND_SIZE, totalBank)} câu mới)</button>` : `<button type="button" class="btn btn-primary btn-sm" onclick="KoreanRecall.resetSession()">🔄 Luyện lại bộ mới</button>`}
                        ${wrongCount > 0 ? `<button type="button" class="btn btn-secondary btn-sm" onclick="KoreanRecall.retryWrong()">🔁 Làm lại ${wrongCount} câu sai</button>` : ''}
                        <button type="button" class="btn btn-secondary btn-sm" onclick="KoreanRecall.exitSummary()">🔍 Xem lại các câu vừa làm</button>
                        <button type="button" class="btn btn-secondary btn-sm" onclick="switchStudyTab('production')">✍️ Thực hành viết</button>
                        <button type="button" class="btn btn-flow-finish btn-sm" onclick="showReviewRating()" title="Đánh giá SRS và ghi nhận hoàn thành bài học ngay">⭐ Hoàn thành bài & Đánh giá</button>
                    </div>
                </div>
            `;
        }

        // ─── Render Main Recall View ──────────────────────────────────
        render(containerId = 'recallExercises') {
            const container = document.getElementById(containerId);
            if (!container) return;

            if (!this.exercises || this.exercises.length === 0) {
                container.innerHTML = `
                    <div class="padded-panel-71 empty-state">
                        <div class="empty-icon">📝</div>
                        <h3>Chưa có câu hỏi cho bài học này</h3>
                        <p>Hãy thêm từ vựng vào bài học để hệ thống tự động sinh các biến thể luyện tập!</p>
                    </div>
                `;
                return;
            }

            const totalBank = Math.max(this.bank.length, this.exercises.length);
            const filtered = this.getFiltered();
            if (this.focusIndex >= filtered.length) {
                const firstUnanswered = filtered.findIndex(e => e.state === 'unanswered');
                this.focusIndex = firstUnanswered >= 0 ? firstUnanswered : 0;
            }

            // Count by type for filter badges
            const counts = {
                all: this.exercises.length,
                choice: this.exercises.filter(e => e.type === 'choice').length,
                korean_qa: this.exercises.filter(e => e.type === 'korean_qa').length,
                listening: this.exercises.filter(e => e.type === 'listening').length,
                ear_spelling: this.exercises.filter(e => e.type === 'ear_spelling').length,
                scramble: this.exercises.filter(e => e.type === 'scramble').length,
                cloze: this.exercises.filter(e => e.type === 'cloze').length,
                typing: this.exercises.filter(e => e.type === 'typing').length
            };
            const thinkMode = !!window.KLALearning?.isThinkKorean?.();

            let html = `
                <div class="recall-top-strip">
                    <div class="recall-score-bar" id="recallScoreStats"></div>
                    <div class="recall-quick-controls">
                        <button type="button" class="recall-seg-btn" onclick="KoreanRecall.setViewMode('${this.viewMode === 'focus' ? 'list' : 'focus'}')">
                            ${this.viewMode === 'focus' ? '📋 Danh sách' : '🃏 Từng câu'}
                        </button>
                        <details class="recall-filter-drawer" ${this.currentFilter !== 'all' || thinkMode || this.scopeMode === 'full' ? 'open' : ''}>
                            <summary class="recall-seg-btn">⚙️ Lọc${this.currentFilter !== 'all' ? ` (${counts[this.currentFilter]})` : ''}</summary>
                            <div class="recall-drawer-panel">
                                <div class="recall-mode-bar">
                                    <div class="recall-seg-group" role="group" aria-label="Quy mô phiên luyện">
                                        <button type="button" class="recall-seg-btn ${this.scopeMode === 'round' ? 'active' : ''}" onclick="KoreanRecall.setScopeMode('round')">
                                            ⚡ Hiệp ${this.roundNumber} (${Math.min(ROUND_SIZE, totalBank)})
                                        </button>
                                        ${totalBank > ROUND_SIZE ? `
                                        <button type="button" class="recall-seg-btn ${this.scopeMode === 'full' ? 'active' : ''}" onclick="KoreanRecall.setScopeMode('full')">
                                            📚 Cả bài (${totalBank})
                                        </button>` : ''}
                                    </div>
                                    <div class="recall-seg-group" role="group" aria-label="Tùy chọn hiển thị">
                                        <button type="button" class="recall-seg-btn ${thinkMode ? 'active' : ''}" onclick="if(window.KLALearning?.setThinkKorean){window.KLALearning.setThinkKorean(!window.KLALearning.isThinkKorean());KoreanRecall.render();}" title="Ẩn sẵn gợi ý tiếng Việt ở Điền từ / Gõ phím và ưu tiên Biểu tượng + Gợi ý Thuần Hàn">
                                            🧠 Thuần Hàn
                                        </button>
                                        ${this.scopeMode === 'round' && totalBank > ROUND_SIZE ? `
                                        <button type="button" class="recall-seg-btn" onclick="KoreanRecall.nextRound()" title="Chuyển sang 12 câu mới trong kho bài">
                                            ⏭️ Đổi hiệp
                                        </button>` : `
                                        <button type="button" class="recall-seg-btn" onclick="KoreanRecall.resetSession()" title="Xáo trộn lại câu hỏi">
                                            🔄 Trộn lại
                                        </button>`}
                                    </div>
                                </div>
                                <div class="recall-header-bar">
                                    <div class="recall-filter-tabs">
                                        <button type="button" class="recall-filter-btn ${this.currentFilter === 'all' ? 'active' : ''}" onclick="KoreanRecall.setFilter('all')">Tất cả (${counts.all})</button>
                                        ${counts.choice ? `<button type="button" class="recall-filter-btn ${this.currentFilter === 'choice' ? 'active' : ''}" onclick="KoreanRecall.setFilter('choice')">Trắc nghiệm (${counts.choice})</button>` : ''}
                                        ${counts.korean_qa ? `<button type="button" class="recall-filter-btn ${this.currentFilter === 'korean_qa' ? 'active' : ''}" onclick="KoreanRecall.setFilter('korean_qa')">💬 Thuần Hàn (${counts.korean_qa})</button>` : ''}
                                        ${counts.listening ? `<button type="button" class="recall-filter-btn ${this.currentFilter === 'listening' ? 'active' : ''}" onclick="KoreanRecall.setFilter('listening')">Nghe (${counts.listening})</button>` : ''}
                                        ${counts.ear_spelling ? `<button type="button" class="recall-filter-btn ${this.currentFilter === 'ear_spelling' ? 'active' : ''}" onclick="KoreanRecall.setFilter('ear_spelling')">Biến âm (${counts.ear_spelling})</button>` : ''}
                                        ${counts.scramble ? `<button type="button" class="recall-filter-btn ${this.currentFilter === 'scramble' ? 'active' : ''}" onclick="KoreanRecall.setFilter('scramble')">Ghép câu (${counts.scramble})</button>` : ''}
                                        ${counts.cloze ? `<button type="button" class="recall-filter-btn ${this.currentFilter === 'cloze' ? 'active' : ''}" onclick="KoreanRecall.setFilter('cloze')">Điền từ (${counts.cloze})</button>` : ''}
                                        ${counts.typing ? `<button type="button" class="recall-filter-btn ${this.currentFilter === 'typing' ? 'active' : ''}" onclick="KoreanRecall.setFilter('typing')">Gõ chữ (${counts.typing})</button>` : ''}
                                    </div>
                                </div>
                            </div>
                        </details>
                    </div>
                </div>

                ${this.viewMode === 'focus' ? `
                <!-- Focus Mode Progress Strip -->
                <div class="recall-focus-progress">
                    <div class="recall-focus-bar"><div class="recall-focus-fill" id="recallFocusFill"></div></div>
                    <span class="recall-focus-indicator" id="recallFocusIndicator">Thẻ ${this.focusIndex + 1} / ${filtered.length}</span>
                </div>` : ''}

                <!-- Questions List (In Focus Mode, only active card is shown while keeping DOM states intact) -->
                <div class="recall-cards-list ${this.viewMode === 'focus' ? 'focus-mode' : ''}">
            `;

            filtered.forEach((ex, idx) => {
                const hiddenCls = this.viewMode === 'focus' && idx !== this.focusIndex ? 'focus-hidden' : '';
                html += `
                    <div class="recall-card ${hiddenCls}" id="card_${ex.id}">
                        <div class="recall-card-header">
                            <span class="recall-type-badge ${ex.type}">${esc(ex.typeName)}</span>
                            <span class="recall-card-num">Câu ${idx + 1}/${filtered.length}</span>
                        </div>
                        <div class="recall-subprompt">${esc(ex.subPrompt)}</div>
                `;

                // ─── Format 1: Multiple Choice & Format 2b: Monolingual Korean Q&A ───
                if (ex.type === 'choice' || ex.type === 'korean_qa') {
                    html += `
                        <div class="recall-prompt-box">
                            <div class="recall-prompt-text ${ex.promptLang === 'ko' ? 'korean' : ''}">${esc(ex.prompt)}</div>
                            ${ex.promptLang === 'ko' ? `<button type="button" class="study-action-btn" data-speak="${esc(ex.prompt)}" title="Nghe phát âm">🔊</button>` : ''}
                        </div>
                        <div class="recall-options">
                            ${ex.options.map(opt => `
                                <button type="button" class="recall-opt-btn ${opt === ex.userAnswer ? (ex.state === 'correct' ? 'correct' : 'wrong') : ''}" data-val="${esc(opt)}" data-choice="${ex.id}" ${ex.state !== 'unanswered' ? 'disabled' : ''}>
                                    <span class="opt-bullet"></span>
                                    <span>${esc(opt)}</span>
                                </button>
                            `).join('')}
                        </div>
                    `;
                }

                // ─── Format 2: Listening Recall (🎧 Nghe phản xạ) & Ear vs Spelling ───
                else if (ex.type === 'listening' || ex.type === 'ear_spelling') {
                    html += `
                        <div class="recall-listen-box">
                            <button type="button" class="btn btn-primary btn-sm recall-listen-btn" data-speak="${esc(ex.koreanAudio)}" title="Nghe tốc độ thường">
                                🔊 Nghe phát âm
                            </button>
                            <button type="button" class="btn btn-secondary btn-sm recall-listen-slow-btn" data-speak-slow="${esc(ex.koreanAudio)}" onclick="window.KoreanVoice?.speak(this.dataset.speakSlow, { rate: 0.72 })" title="Nghe tốc độ chậm 0.72x">
                                🐢 Nghe chậm
                            </button>
                            ${ex.phoneticShown ? `<span class="hint-concept-tag">Âm nghe: ${esc(ex.phoneticShown)}</span>` : ''}
                        </div>
                        <div class="recall-options">
                            ${ex.options.map(opt => `
                                <button type="button" class="recall-opt-btn ${opt === ex.userAnswer ? (ex.state === 'correct' ? 'correct' : 'wrong') : ''}" data-val="${esc(opt)}" data-choice="${ex.id}" ${ex.state !== 'unanswered' ? 'disabled' : ''}>
                                    <span class="opt-bullet"></span>
                                    <span>${esc(opt)}</span>
                                </button>
                            `).join('')}
                        </div>
                    `;
                }

                // ─── Format 3: Sentence Scramble ───
                else if (ex.type === 'scramble') {
                    const selectedWords = ex.selectedIndices.map(i => ex.tokens[i]);
                    const selectedHtml = selectedWords.map((w, pos) => `
                        <button type="button" class="scramble-chip selected" onclick="KoreanRecall.toggleScrambleToken('${ex.id}', ${ex.selectedIndices[pos]})">
                            ${esc(w)} <span class="chip-remove">&times;</span>
                        </button>
                    `).join('');

                    const availableHtml = ex.tokens.map((w, i) => {
                        const isSelected = ex.selectedIndices.includes(i);
                        return `
                            <button type="button" class="scramble-chip ${isSelected ? 'used' : ''}" ${isSelected ? 'disabled' : ''} onclick="KoreanRecall.toggleScrambleToken('${ex.id}', ${i})">
                                ${esc(w)}
                            </button>
                        `;
                    }).join('');

                    html += `
                        <div class="recall-prompt-box">
                            <div class="recall-prompt-text">${esc(ex.prompt)}</div>
                        </div>
                        <div class="scramble-container" id="scramble_wrap_${ex.id}">
                            <div class="scramble-target-zone">
                                ${selectedHtml || '<span class="scramble-placeholder">Bấm vào các từ bên dưới để đưa vào đây...</span>'}
                            </div>
                            <div class="scramble-source-zone">
                                ${availableHtml}
                            </div>
                        </div>
                        <div class="recall-action-row">
                            <button type="button" class="compact-text-73 btn btn-primary" id="checkBtn_${ex.id}" onclick="KoreanRecall.checkScramble('${ex.id}')">
                                Kiểm tra câu ghép
                            </button>
                            <button type="button" class="compact-text-75 btn btn-secondary" id="hintBtn_${ex.id}" onclick="KoreanRecall.hintScrambleNext('${ex.id}')" title="Điền giúp từ tiếp theo đúng thứ tự">
                                💡 Gợi ý từ tiếp
                            </button>
                        </div>
                    `;
                }

                // ─── Format 4: Cloze (Điền từ) ───
                else if (ex.type === 'cloze') {
                    const display = esc(ex.prompt).replace(
                        /___/,
                        `<input type="text" class="blank-input" id="input_${ex.id}" data-hint="${esc(ex.hint)}" placeholder="?" onkeydown="if(event.key==='Enter'){event.preventDefault();KoreanRecall.checkCloze('${ex.id}');}">`
                    );
                    html += `
                        ${ex.translation ? `<div class="recall-cloze-trans ${thinkMode ? 'think-vi-blur' : ''}" ${thinkMode ? 'onclick="this.classList.toggle(\'vi-peek\')" title="Chạm để xem gợi ý tiếng Việt"' : ''}>🇻🇳 ${esc(ex.translation)}</div>` : ''}
                        <div class="recall-sentence">${display}</div>
                        <div class="recall-action-row">
                            <button type="button" class="compact-text-75 btn btn-secondary" id="hintBtn_${ex.id}" onclick="KoreanRecall.revealHint('${ex.id}')">💡 Gợi ý (초성)</button>
                            <button type="button" class="compact-text-73 btn btn-primary" id="checkBtn_${ex.id}" onclick="KoreanRecall.checkCloze('${ex.id}')">
                                Kiểm tra
                            </button>
                        </div>
                        <div class="recall-hint-box hidden" id="hintBox_${ex.id}"></div>
                    `;
                }

                // ─── Format 5: Active Recall Typing & Dictation ───
                else if (ex.type === 'typing') {
                    const cue = window.KLALearning?.conceptCue?.(ex.koreanAudio || ex.correct);
                    html += `
                        <div class="recall-prompt-box">
                            <div class="recall-prompt-inner">
                              ${cue ? `<span class="recall-concept-badge">${esc(cue.visual || '💡')}${cue.koHint ? ` <small>${esc(cue.koHint)}</small>` : ''}</span>` : ''}
                              <div class="recall-prompt-text ${thinkMode && cue ? 'think-vi-blur' : ''}" ${thinkMode && cue ? 'onclick="this.classList.toggle(\'vi-peek\')" title="Chạm để xem nghĩa Việt"' : ''}>${esc(ex.prompt)}</div>
                            </div>
                            ${ex.koreanAudio ? `<button type="button" class="study-action-btn" data-speak="${esc(ex.koreanAudio)}" title="Nghe đọc chính tả">🔊</button>` : ''}
                        </div>
                        <div class="recall-typing-wrap">
                            <input type="text" class="compact-text-74 blank-input" id="input_${ex.id}" placeholder="Viết từ tiếng Hàn vào đây..." onkeydown="if(event.key==='Enter'){event.preventDefault();KoreanRecall.checkTyping('${ex.id}');}">
                            <div class="recall-action-row">
                                <button type="button" class="compact-text-73 btn btn-primary" id="checkBtn_${ex.id}" onclick="KoreanRecall.checkTyping('${ex.id}')">
                                    Kiểm tra
                                </button>
                                <button type="button" class="compact-text-75 btn btn-secondary" id="hintBtn_${ex.id}" onclick="KoreanRecall.revealHint('${ex.id}')">💡 Gợi ý (초성)</button>
                            </div>
                            <div class="recall-hint-box hidden" id="hintBox_${ex.id}"></div>
                        </div>
                    `;
                }

                html += `
                        <div class="recall-feedback-zone hidden" id="feedback_${ex.id}"></div>
                    </div>
                `;
            });

            html += `</div>`;

            // Focus Card Navigation Stepper
            if (this.viewMode === 'focus' && filtered.length > 0) {
                html += `
                    <div class="recall-focus-nav">
                        <button type="button" id="recallFocusPrev" class="btn btn-secondary" onclick="KoreanRecall.stepCard(-1)">
                            ← Câu trước
                        </button>
                        <button type="button" id="recallFocusNext" class="btn btn-secondary" onclick="KoreanRecall.stepCard(1)">
                            Câu tiếp theo →
                        </button>
                    </div>
                `;
            }

            // Round Completion Summary Card (shown automatically once all cards in round are answered)
            html += `<div id="recallRoundSummary" class="recall-round-summary hidden"></div>`;

            container.innerHTML = html;
            this._cardShownAt = Date.now();
            filtered.forEach(ex => this.renderAnswerFeedback(ex));
            this.updateStatsUI();
        }
    }

    // ─── Exported Global Instance ────────────────────────────────────
    window.KoreanRecall = new RecallEngine();

})();
