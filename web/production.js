/**
 * Korean Learning App (V7.1) — Advanced Production & Dialogue Engine
 * Features:
 * 1. 💬 Mô phỏng Chat hội thoại thực tế trích xuất từ LESSON_DIALOGUES cho đủ 8 bài Seoul 1A
 * 2. 🎯 Đánh giá đa biến thể hợp lệ (해요체 <-> 합쇼체, lược chủ ngữ, đại từ khẩu ngữ)
 * 3. 🇰🇷 Nhận xét & phản hồi đối thoại 100% tiếng Hàn chuẩn bản xứ kèm soi trợ từ 에/에서, patchim, 띄어쓰기
 * 4. 🧩 Tùy chọn Khay mảnh ghép gợi ý & Đối chiếu giải phẫu S-O-V hai chiều
 */

(function () {
    'use strict';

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

    function shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function levenshtein(s1, s2) {
        if (s1.length < s2.length) return levenshtein(s2, s1);
        if (s2.length === 0) return s1.length;
        let prev = [];
        for (let j = 0; j <= s2.length; j++) prev[j] = j;
        for (let i = 0; i < s1.length; i++) {
            let curr = [i + 1];
            for (let j = 0; j < s2.length; j++) {
                const cost = s1[i] === s2[j] ? 0 : 1;
                curr[j + 1] = Math.min(curr[j] + 1, prev[j + 1] + 1, prev[j] + cost);
            }
            prev = curr;
        }
        return prev[s2.length];
    }

    function similarityRatio(s1, s2) {
        const c1 = cleanStr(s1);
        const c2 = cleanStr(s2);
        if (!c1 && !c2) return 100;
        if (!c1 || !c2) return 0;
        if (c1 === c2) return 100;
        const dist = levenshtein(c1, c2);
        const maxLen = Math.max(c1.length, c2.length);
        return Math.max(0, Math.round((1 - dist / maxLen) * 100));
    }

    function hasHangulBatchim(char) {
        if (!char) return false;
        const code = char.charCodeAt(0) - 0xAC00;
        if (code < 0 || code > 11171) return false;
        return (code % 28) !== 0;
    }

    function checkKoreanGuard(userText, sample) {
        const tips = [];
        if (!userText) return tips;

        // 1. Topic particles: 은 / 는
        const topicMatches = userText.match(/([가-힣])(은|는)(?=\s|$|[.,?!~])/g);
        if (topicMatches) {
            topicMatches.forEach(m => {
                const prevChar = m[0];
                const particle = m[1];
                const batchim = hasHangulBatchim(prevChar);
                if (particle === '는' && batchim) {
                    tips.push({
                        type: 'particle',
                        badge: 'Trợ từ chủ đề 은/는',
                        msg: `Chữ "<b>${prevChar}</b>" có patchim, nên dùng <b>${prevChar}은</b> thay vì <b>${prevChar}는</b>.`
                    });
                } else if (particle === '은' && !batchim) {
                    tips.push({
                        type: 'particle',
                        badge: 'Trợ từ chủ đề 은/는',
                        msg: `Chữ "<b>${prevChar}</b>" không có patchim, nên dùng <b>${prevChar}는</b> thay vì <b>${prevChar}은</b>.`
                    });
                }
            });
        }

        // 2. Subject particles: 이 / 가
        const subjMatches = userText.match(/([가-힣])(이|가)(?=\s|$|[.,?!~])/g);
        if (subjMatches) {
            subjMatches.forEach(m => {
                const prevChar = m[0];
                const particle = m[1];
                const batchim = hasHangulBatchim(prevChar);
                if (particle === '가' && batchim) {
                    tips.push({
                        type: 'particle',
                        badge: 'Trợ từ chủ ngữ 이/가',
                        msg: `Chữ "<b>${prevChar}</b>" có patchim, nên dùng <b>${prevChar}이</b> thay vì <b>${prevChar}가</b>.`
                    });
                } else if (particle === '이' && !batchim && prevChar !== '그' && prevChar !== '어') {
                    tips.push({
                        type: 'particle',
                        badge: 'Trợ từ chủ ngữ 이/가',
                        msg: `Chữ "<b>${prevChar}</b>" không có patchim, nên dùng <b>${prevChar}가</b> thay vì <b>${prevChar}이</b>.`
                    });
                }
            });
        }

        // 3. Object particles: 을 / 를
        const objMatches = userText.match(/([가-힣])(을|를)(?=\s|$|[.,?!~])/g);
        if (objMatches) {
            objMatches.forEach(m => {
                const prevChar = m[0];
                const particle = m[1];
                const batchim = hasHangulBatchim(prevChar);
                if (particle === '를' && batchim) {
                    tips.push({
                        type: 'particle',
                        badge: 'Trợ từ tân ngữ 을/를',
                        msg: `Chữ "<b>${prevChar}</b>" có patchim, nên dùng <b>${prevChar}을</b> thay vì <b>${prevChar}를</b>.`
                    });
                } else if (particle === '을' && !batchim) {
                    tips.push({
                        type: 'particle',
                        badge: 'Trợ từ tân ngữ 을/를',
                        msg: `Chữ "<b>${prevChar}</b>" không có patchim, nên dùng <b>${prevChar}를</b> thay vì <b>${prevChar}을</b>.`
                    });
                }
            });
        }

        // 4. Conjunction particles: 과 / 와
        const gwaWaMatches = userText.match(/([가-힣])(과|와)(?=\s|$|[.,?!~])/g);
        if (gwaWaMatches) {
            gwaWaMatches.forEach(m => {
                const prevChar = m[0];
                const particle = m[1];
                const batchim = hasHangulBatchim(prevChar);
                if (particle === '와' && batchim) {
                    tips.push({
                        type: 'particle',
                        badge: 'Trợ từ nối 과/와',
                        msg: `Chữ "<b>${prevChar}</b>" có patchim, nên dùng <b>${prevChar}과</b> thay vì <b>${prevChar}와</b>.`
                    });
                } else if (particle === '과' && !batchim) {
                    tips.push({
                        type: 'particle',
                        badge: 'Trợ từ nối 과/와',
                        msg: `Chữ "<b>${prevChar}</b>" không có patchim, nên dùng <b>${prevChar}와</b> thay vì <b>${prevChar}과</b>.`
                    });
                }
            });
        }

        // 5. Copula endings: 이에요 / 예요
        const copulaMatches = userText.match(/([가-힣])(이에요|예요)(?=\s|$|[.,?!~])/g);
        if (copulaMatches) {
            copulaMatches.forEach(m => {
                const prevChar = m[0];
                const ending = m.slice(1);
                const batchim = hasHangulBatchim(prevChar);
                if (ending === '예요' && batchim) {
                    tips.push({
                        type: 'particle',
                        badge: 'Đuôi câu 이에요/예요',
                        msg: `Chữ "<b>${prevChar}</b>" có patchim, nên dùng <b>${prevChar}이에요</b> thay vì <b>${prevChar}예요</b>.`
                    });
                }
            });
        }

        // 6. Location particle guard: 에 vs 에서 (dynamic action verbs)
        const locErr = userText.match(/(도서관|학교|집|백화점|시장|공원|식당|회사|노래방|커피숍|서점)에\s+(?:[가-힣]+\s+)*(공부해|공부합|먹|마시|마셔|읽|봐|만나|사요|샀|일해|운동해|놀|타요|쳐요)/);
        if (locErr) {
            tips.push({
                type: 'particle',
                badge: 'Trợ từ địa điểm 에/에서',
                msg: `Hành động diễn ra tại "<b>${locErr[1]}</b>" nên dùng <b>${locErr[1]}에서</b> (địa điểm hành động) thay vì <b>에</b>.`
            });
        }

        // 7. Elementary conjugation checks (Vowel harmony & ㅂ irregular taught in SNU 1A)
        const conjMistakes = [
            [/가어요|가아요/, '가요', 'Quy tắc rút gọn nguyên âm ㅏ + 아요 → 가요'],
            [/보어요/, '봐요', 'Quy tắc hòa âm nguyên âm dương ㅗ + 아요 → 봐요'],
            [/먹아요/, '먹어요', 'Gốc động từ mang nguyên âm âm (ㅓ) chia với -어요 → 먹어요'],
            [/춥어요|춥아요/, '추워요', 'Bất quy tắc ㅂ (춥다 → 추워요)'],
            [/덥어요|덥아요/, '더워요', 'Bất quy tắc ㅂ (덥다 → 더워요)'],
        ];
        conjMistakes.forEach(([pat, rightForm, rule]) => {
            if (pat.test(userText)) {
                tips.push({
                    type: 'particle',
                    badge: 'Chia đuôi -아/어요',
                    msg: `Dạng chuẩn là <b>${rightForm}</b> (${rule}).`
                });
            }
        });

        // 8. Spacing Guard: space before particles
        const spaceBeforePart = userText.match(/([가-힣]+)\s+(은|는|이|가|을|를|에|에서|도|의|으로|로|하고|와|과|한테|에게|부터|까지|이에요|예요)(?=\s|$|[.,?!~])/g);
        if (spaceBeforePart) {
            spaceBeforePart.forEach(match => {
                const [word, part] = match.split(/\s+/);
                tips.push({
                    type: 'spacing',
                    badge: 'Quy tắc dính trợ từ',
                    msg: `Trợ từ viết liền sau danh từ: "<b>${word}${part}</b>" thay vì tách "<b>${word} ${part}</b>".`
                });
            });
        }

        // 9. Spacing Guard: glued chunks that should be separated (based on sample)
        if (sample) {
            const sampleWords = sample.split(/\s+/).map(w => cleanStr(w)).filter(w => w.length >= 2);
            for (let i = 0; i < sampleWords.length - 1; i++) {
                const w1 = sampleWords[i];
                const w2 = sampleWords[i + 1];
                const combined = w1 + w2;
                const separated = `${w1} ${w2}`;
                if (userText.includes(combined) && !userText.includes(separated)) {
                    tips.push({
                        type: 'spacing',
                        badge: 'Khoảng cách chữ (띄어쓰기)',
                        msg: `Nên viết cách hai từ độc lập: "<b>${separated}</b>" thay vì viết dính "<b>${combined}</b>".`
                    });
                }
            }
        }

        const uniqueTips = [];
        const seen = new Set();
        tips.forEach(t => {
            if (!seen.has(t.msg)) {
                seen.add(t.msg);
                uniqueTips.push(t);
            }
        });

        return uniqueTips;
    }

    function pickFollowUpReply(ex, isDialogue) {
        if (!isDialogue) return null;
        const s = (ex.sample || '') + ' ' + (ex.partnerMsg || '');
        if (/한국|베트남|미국|중국|사람|반가워|반갑습니다|안녕하세요/.test(s)) {
            return '그렇군요! 만나서 정말 반가워요! 😊';
        }
        if (/공부|도서관|학교|뭐 해요/.test(s)) {
            return '우와, 열심히 공부하시네요! 화이팅! 💪';
        }
        if (/어디|인사동|우체국|공항|있어요/.test(s)) {
            return '아, 네! 알려 주셔서 고마워요! 🗺️';
        }
        if (/만났|봤|주말|언제|요일/.test(s)) {
            return '정말 재미있었겠어요! 저도 가고 싶어요. ✨';
        }
        if (/비빔밥|불고기|사과|얼마|주세요|갈비탕/.test(s)) {
            return '네, 잠깐만 기다리세요. 여기 있습니다! 🍽️';
        }
        if (/날씨|봄|여름|가을|겨울|춥|덥|시원|따뜻/.test(s)) {
            return '오늘 날씨가 정말 좋네요! 산책할까요? 🌤️';
        }
        if (/영화|볼까요|테니스|축구|자전거|노래방/.test(s)) {
            return '네, 좋아요! 같이 갑시다! 🎉';
        }
        return '네, 맞아요! 대화가 아주 자연스러워요! 👏';
    }

    class ProductionEngine {
        constructor() {
            this.exercises = [];
            this.currentFilter = 'all';
            this.lesson = null;
            this.db = null;
            this.wordBankOpen = new Set();
        }

        buildExercises(lesson, db) {
            this.lesson = lesson;
            this.db = db;
            this.wordBankOpen = new Set();
            const exList = [];
            const items = (lesson.items || []).filter(it => it.korean && it.vi);

            if (lesson.situations) {
                lesson.situations.split('\n').filter(Boolean).forEach((line, idx) => {
                    const parts = line.split('|');
                    const prompt = (parts[0] || '').trim();
                    const sample = (parts[1] || '').trim();
                    if (!prompt && !sample) return;

                    const sampleWords = sample.split(/\s+/).filter(w => w.length >= 2);
                    const keywords = sampleWords.slice(0, 3);

                    exList.push({
                        id: `sit_custom_${idx}`,
                        type: 'scenario',
                        typeName: '🎯 Tình huống',
                        title: prompt,
                        sample: sample,
                        keywords: keywords,
                        userAnswer: '',
                        evaluation: null
                    });
                });
            }

            const dialogues = this.generateDialogues(items, lesson.title, lesson);
            dialogues.forEach((d, idx) => {
                exList.push({
                    id: `chat_${idx}`,
                    type: 'dialogue',
                    typeName: '💬 Hội thoại Chat',
                    partnerName: d.partnerName || '민수 (Min-soo)',
                    partnerAvatar: d.partnerAvatar || '🇰🇷',
                    partnerMsg: d.partnerMsg,
                    partnerTrans: d.partnerTrans,
                    mission: d.mission,
                    keywords: d.keywords || [],
                    sample: d.sample,
                    followUpReply: d.followUpReply,
                    userAnswer: '',
                    evaluation: null
                });
            });

            if (exList.length < 3 && items.length > 0) {
                const autoScenarios = this.generateAutoScenarios(items, lesson.title, lesson);
                autoScenarios.forEach((sc, idx) => {
                    exList.push({
                        id: `sit_auto_${idx}`,
                        type: 'scenario',
                        typeName: '⚡ Tình huống thực hành',
                        title: sc.title,
                        sample: sc.sample,
                        keywords: sc.keywords,
                        userAnswer: '',
                        evaluation: null
                    });
                });
            }

            this.exercises = exList;
            if (!window.WORKBOOK_PATTERNS?.[this.lesson?.id] && this.currentFilter === 'workbook') {
                this.currentFilter = 'all';
            }
            return this.exercises;
        }

        generateDialogues(items, lessonTitle, lesson) {
            const list = [];
            const seenSamples = new Set();

            // 1. Pull real verbatim partner-user Q&A turns from LESSON_DIALOGUES (covers ALL 8 SNU 1A lessons!)
            const rich = window.LESSON_DIALOGUES && lesson?.id && window.LESSON_DIALOGUES[lesson.id];
            if (Array.isArray(rich)) {
                rich.filter(d => d.id === 'spk1' || d.id === 'spk2').forEach(diag => {
                    const lines = diag.lines || [];
                    for (let i = 0; i < lines.length - 1 && list.length < 3; i++) {
                        const q = lines[i];
                        const a = lines[i + 1];
                        if (!q?.korean || !a?.korean || q.role === a.role) continue;
                        const looksLikeTurn = q.korean.includes('?') || q.korean.split(/\s+/).length >= 2;
                        if (!looksLikeTurn || cleanStr(a.korean).length < 4 || seenSamples.has(a.korean)) continue;
                        seenSamples.add(a.korean);
                        list.push({
                            partnerName: q.speaker || '민수 (Min-soo)',
                            partnerAvatar: q.avatar || '🇰🇷',
                            partnerMsg: q.korean,
                            partnerTrans: q.vi,
                            mission: `Hãy trả lời câu hỏi theo ngữ cảnh (${a.vi}).`,
                            keywords: a.korean.split(/\s+/).filter(w => w.length >= 2).slice(0, 3),
                            sample: a.korean,
                            followUpReply: pickFollowUpReply({ sample: a.korean, partnerMsg: q.korean }, true)
                        });
                        i++; // Advance past consumed pair
                    }
                });
            }

            // 2. Supplement if fewer than 2 dialogues
            if (list.length === 0) {
                const hasCountry = items.some(it => it.korean.includes('사람') || it.korean.includes('한국') || it.korean.includes('베트남'));
                const hasJob = items.some(it => it.korean.includes('학생') || it.korean.includes('선생님') || it.korean.includes('회사원') || it.korean.includes('의사'));

                if (hasCountry) {
                    list.push({
                        partnerName: '민수 (Min-soo)',
                        partnerAvatar: '🇰🇷',
                        partnerMsg: '안녕하세요? 저는 한국 사람이에요. 어느 나라 사람이에요?',
                        partnerTrans: 'Xin chào? Tôi là người Hàn Quốc. Bạn là người nước nào?',
                        mission: 'Chào Minsu và giới thiệu bạn là người Việt Nam.',
                        keywords: ['안녕하세요', '베트남', '사람'],
                        sample: '안녕하세요? 저는 베트남 사람이에요.',
                        followUpReply: '그렇군요! 베트남에 꼭 가 보고 싶어요! 🇻🇳'
                    });
                }
                if (hasJob) {
                    list.push({
                        partnerName: '지우 (Ji-woo)',
                        partnerAvatar: '🙋‍♀️',
                        partnerMsg: '만나서 반가워요! 혹시 학생이에요?',
                        partnerTrans: 'Rất vui được gặp bạn! Bạn có phải là học sinh/sinh viên không?',
                        mission: 'Xác nhận bạn là học sinh/sinh viên.',
                        keywords: ['학생', '이에요'],
                        sample: '네, 저는 학생이에요. 만나서 반가워요.',
                        followUpReply: '저도 학생이에요! 반가워요! 👋'
                    });
                }
            }

            // 3. Fallback for user custom lessons using filled examples (never pair two random single nouns)
            if (list.length === 0 && lesson?.examples) {
                const exLines = lesson.examples.split('\n').map(l => l.trim()).filter(l => l.includes('|'));
                for (const line of exLines.slice(0, 2)) {
                    const parts = line.split('|');
                    const sentence = (parts[0] || '').trim();
                    const target = (parts[1] || '').trim();
                    const trans = (parts[3] || parts[2] || '').trim();
                    if (sentence.includes('___') && target) {
                        const full = sentence.replace(/\[?\s*___\s*\]?/g, target);
                        list.push({
                            partnerName: '놀리 (Noli)',
                            partnerAvatar: '🐕',
                            partnerMsg: '이 표현을 한국어로 어떻게 말해요?',
                            partnerTrans: 'Câu này nói bằng tiếng Hàn thế nào nhỉ?',
                            mission: trans ? `Diễn đạt câu: "${trans}"` : 'Viết câu hoàn chỉnh.',
                            keywords: full.split(/\s+/).filter(w => w.length >= 2).slice(0, 3),
                            sample: full,
                            followUpReply: '대단해요! 완벽하게 썼어요! ✨'
                        });
                    }
                }
            }

            return list;
        }

        generateAutoScenarios(items, lessonTitle, lesson) {
            const scenarios = [];
            const multiWord = items.filter(it => !/[()\/]/.test(it.korean) && it.korean.split(/\s+/).length >= 2);

            multiWord.slice(0, 3).forEach(it => {
                scenarios.push({
                    title: `Hãy diễn đạt câu sau sang tiếng Hàn: "${it.vi}"`,
                    sample: it.korean,
                    keywords: it.korean.split(/\s+/).filter(w => w.length >= 2).slice(0, 3)
                });
            });

            if (scenarios.length < 3 && lesson?.examples) {
                lesson.examples.split('\n').map(l => l.trim()).filter(l => l.includes('|')).forEach(line => {
                    if (scenarios.length >= 3) return;
                    const parts = line.split('|');
                    const sentence = (parts[0] || '').trim();
                    const target = (parts[1] || '').trim();
                    const trans = (parts[3] || '').trim();
                    if (sentence.includes('___') && target && trans) {
                        const full = sentence.replace(/\[?\s*___\s*\]?/g, target);
                        scenarios.push({
                            title: `Viết câu tiếng Hàn diễn đạt ý: "${trans}"`,
                            sample: full,
                            keywords: full.split(/\s+/).filter(w => w.length >= 2).slice(0, 3)
                        });
                    }
                });
            }

            return scenarios;
        }

        setFilter(filter) {
            this.currentFilter = filter;
            this.render();
        }

        toggleWordBank(exId) {
            const box = document.getElementById(`wordBank_${exId}`);
            const btn = document.getElementById(`wordBankBtn_${exId}`);
            if (!box) return;
            const open = box.classList.toggle('hidden');
            if (open) this.wordBankOpen.delete(exId);
            else this.wordBankOpen.add(exId);
            if (btn) btn.textContent = open ? '🧩 Mảnh ghép gợi ý' : '🧩 Ẩn mảnh ghép';
        }

        insertChip(exId, word) {
            const input = document.getElementById(`prod_input_${exId}`);
            if (!input) return;
            const cur = input.value;
            input.value = cur && !cur.endsWith(' ') ? `${cur} ${word}` : `${cur}${word}`;
            input.focus();
            input.dispatchEvent(new Event('input', { bubbles: true }));
        }

        evaluateSentence(exId) {
            const ex = this.exercises.find(e => e.id === exId);
            if (!ex) return;

            const inputEl = document.getElementById(`prod_input_${exId}`);
            if (!inputEl) return;

            const userText = inputEl.value.trim();
            if (!userText) {
                alert('Vui lòng nhập câu tiếng Hàn của bạn trước khi kiểm tra!');
                inputEl.focus();
                return;
            }

            ex.userAnswer = userText;

            const allVariants = window.KLALearning?.variants ? KLALearning.variants(ex.sample) : [ex.sample];
            const exactSample = window.KLALearning?.normalize
                ? KLALearning.normalize(ex.sample) === KLALearning.normalize(userText)
                : cleanStr(ex.sample) === cleanStr(userText);
            const supportedVariant = allVariants.some(v =>
                window.KLALearning?.normalize ? KLALearning.normalize(v) === KLALearning.normalize(userText) : cleanStr(v) === cleanStr(userText)
            );
            const pragmaticVariant = supportedVariant && !exactSample;
            const accuracy = Math.max(...allVariants.map(v => similarityRatio(userText, v)));

            const matchedKw = (ex.keywords || []).filter(kw => userText.includes(kw));
            const missingKw = (ex.keywords || []).filter(kw => !userText.includes(kw));

            const sampleWords = ex.sample.split(/\s+/);
            const userWordsClean = userText.split(/\s+/).map(cleanStr).filter(Boolean);

            const highlightedSample = sampleWords.map(w => {
                const wClean = cleanStr(w);
                const isMatched = userWordsClean.some(uw => uw.includes(wClean) || wClean.includes(uw));
                return isMatched
                    ? `<span class="prod-token matched">${esc(w)}</span>`
                    : `<span class="prod-token missing">${esc(w)}</span>`;
            }).join(' ');

            const guardTips = checkKoreanGuard(userText, ex.sample);

            // Authentic 100% Korean remarks from Noli
            let levelClass = 'good';
            let title = '조금만 더! 💪';
            let comment = '핵심 표현이 들어갔어요. 아래 모범 문장과 어순을 비교해 보세요.';
            let followUp = null;

            if (supportedVariant) {
                levelClass = 'excellent';
                title = '완벽해요! ✨';
                comment = pragmaticVariant
                    ? '맞았어요! 대화에서는 이렇게 자연스럽게 표현할 수도 있어요.'
                    : '문법과 띄어쓰기가 아주 정확해요!';
                followUp = ex.type === 'dialogue' ? (ex.followUpReply || pickFollowUpReply(ex, true)) : null;
            } else if (accuracy >= 85 || (matchedKw.length === ex.keywords.length && ex.keywords.length > 0)) {
                levelClass = 'excellent';
                title = '잘했어요! 👍';
                comment = guardTips.length > 0
                    ? '의미는 잘 통했어요! 아래 조사와 띄어쓰기 팁만 확인해 보세요.'
                    : '아주 자연스러운 문장입니다!';
                if (accuracy >= 80 && ex.type === 'dialogue') {
                    followUp = ex.followUpReply || pickFollowUpReply(ex, true);
                }
            } else if (accuracy < 50 && matchedKw.length === 0) {
                levelClass = 'retry';
                title = '표현이 달라요 💡';
                comment = '괜찮아요! 다른 표현도 맞을 수 있어요. 아래 모범 문장과 비교해 보세요.';
            }

            ex.evaluation = {
                accuracy,
                matchedKw,
                missingKw,
                guardTips,
                highlightedSample,
                levelClass,
                title,
                comment,
                followUp,
                supportedVariant,
                pragmaticVariant
            };

            if (window.KoreanSound) {
                if (accuracy >= 80 || supportedVariant) window.KoreanSound.playCorrect();
                else if (accuracy < 50 && matchedKw.length === 0) window.KoreanSound.playIncorrect();
            }

            if (guardTips.length > 0 && window.recordMistake) {
                window.recordMistake({
                    korean: ex.sample,
                    vi: ex.title || ex.mission || '',
                    reason: 'Gợi ý kiểm tra: ' + guardTips[0].badge,
                    lessonTitle: this.lesson?.title,
                    lessonId: this.lesson?.id
                });
            }

            this.renderEvaluationUI(ex);
        }

        renderEvaluationUI(ex) {
            const evalBox = document.getElementById(`eval_box_${ex.id}`);
            if (!evalBox || !ex.evaluation) return;

            const ev = ex.evaluation;
            const sampleSafe = esc(ex.sample);
            const userAna = ex.userAnswer && window.KoreanAnatomy ? window.KoreanAnatomy.renderHtml(ex.userAnswer, {}, true) : '';
            const sampleAna = ex.sample && window.KoreanAnatomy ? window.KoreanAnatomy.renderHtml(ex.sample, {}, true) : '';

            evalBox.classList.remove('hidden');
            evalBox.innerHTML = `
                <div class="prod-eval-card ${['good','excellent','retry'].includes(ev.levelClass)?ev.levelClass:'good'}">
                    <div class="prod-eval-header">
                        <div class="prod-eval-score">
                            <span class="prod-eval-badge">${esc(ev.title)}</span>
                            <span class="prod-eval-pct">Độ khớp mẫu: <b>${Number(ev.accuracy)||0}%</b></span>
                        </div>
                        <div class="prod-eval-actions">
                            <button type="button" class="study-action-btn" data-speak="${sampleSafe}" title="Nghe câu mẫu">🔊</button>
                            <button type="button" class="study-action-btn" data-practice="${sampleSafe}" data-feedback="evalVoice_${ex.id}" title="Luyện nói câu mẫu">🎙️</button>
                        </div>
                    </div>
                    <div class="prod-eval-comment">${esc(ev.comment)}</div>

                    ${ev.followUp ? `
                    <div class="prod-noli-followup">
                        <img src="./assets/noli-shiba.webp" class="noli-followup-avatar" alt="Noli" width="28" height="28">
                        <div class="noli-followup-text"><b>Noli:</b> ${esc(ev.followUp)}</div>
                        <button type="button" class="study-action-btn sm" data-speak="${esc(ev.followUp.replace(/[^\uAC00-\uD7A3a-zA-Z0-9\s.,?!]/g, '').trim())}" title="Nghe Noli đáp">🔊</button>
                    </div>` : ''}

                    ${ex.keywords && ex.keywords.length > 0 ? `
                    <div class="prod-kw-row">
                        <span class="prod-kw-label">핵심 표현 (Từ khóa):</span>
                        ${ex.keywords.map(kw => {
                            const found = ev.matchedKw.includes(kw);
                            return `<span class="prod-kw-pill ${found ? 'found' : 'missing'}">${found ? '✅' : '⚠️'} ${esc(kw)}</span>`;
                        }).join('')}
                    </div>` : ''}

                    ${ev.guardTips && ev.guardTips.length > 0 ? `
                    <div class="prod-guard-box">
                        <div class="prod-guard-title">🛡️ 조사 · 띄어쓰기 확인 (Soi trợ từ & cách chữ):</div>
                        <div class="prod-guard-list">
                            ${ev.guardTips.map(g => `
                                <div class="prod-guard-item ${g.type === 'spacing' ? 'spacing' : 'particle'}">
                                    <span class="prod-guard-badge">${esc(g.badge)}</span>
                                    <span class="prod-guard-msg">${esc(g.msg).replace(/&lt;b&gt;([^&<>]+)&lt;\/b&gt;/g, '<b>$1</b>')}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>` : ''}

                    <div class="prod-sample-compare">
                        <div class="prod-compare-label">모범 문장 (Câu mẫu chuẩn):</div>
                        <div class="prod-compare-text">${ev.highlightedSample || esc(ex.sample)}</div>
                    </div>

                    ${(userAna || sampleAna) ? `
                    <div class="prod-anatomy-compare">
                        ${userAna ? `<div class="prod-ana-row"><small>Câu của bạn:</small>${userAna}</div>` : ''}
                        ${sampleAna ? `<div class="prod-ana-row"><small>Cấu trúc mẫu (S-O-V):</small>${sampleAna}</div>` : ''}
                    </div>` : ''}

                    <div class="speech-feedback" id="evalVoice_${ex.id}"></div>
                </div>
            `;
        }

        renderWordBankHtml(ex) {
            const tokens = shuffle((ex.sample || '').split(/\s+/).filter(Boolean));
            if (tokens.length < 2) return '';
            const isOpen = this.wordBankOpen.has(ex.id);
            return `
                <div class="prod-wordbank-zone ${isOpen ? '' : 'hidden'}" id="wordBank_${ex.id}">
                    <span class="wordbank-label">Bấm để ghép gợi ý:</span>
                    ${tokens.map(tok => `<button type="button" class="prod-chip-btn" data-chip="${esc(tok)}" onclick="KoreanProduction.insertChip('${ex.id}', this.dataset.chip)">${esc(tok)}</button>`).join('')}
                </div>
            `;
        }

        render(containerId = 'productionExercises') {
            const container = document.getElementById(containerId);
            if (!container) return;

            if (!this.exercises || this.exercises.length === 0) {
                container.innerHTML = `
                    <div class="padded-panel-71 empty-state">
                        <div class="empty-icon">✍️</div>
                        <h3>Chưa có tình huống thực hành</h3>
                        <p>Hãy thêm từ vựng hoặc tình huống vào bài học để bắt đầu!</p>
                    </div>
                `;
                return;
            }

            if (!['all', 'dialogue', 'scenario'].includes(this.currentFilter)) {
                this.currentFilter = 'all';
            }

            const filtered = this.exercises.filter(ex => {
                if (this.currentFilter === 'all') return true;
                return ex.type === this.currentFilter;
            });

            const counts = {
                all: this.exercises.length,
                dialogue: this.exercises.filter(e => e.type === 'dialogue').length,
                scenario: this.exercises.filter(e => e.type === 'scenario').length
            };

            const wbPat = this.lesson?.id ? window.WORKBOOK_PATTERNS?.[this.lesson.id] : null;

            let html = `
                <div class="prod-header-bar">
                    <div class="prod-filter-tabs">
                        <button type="button" class="prod-filter-btn ${this.currentFilter === 'all' ? 'active' : ''}" onclick="KoreanProduction.setFilter('all')">
                            Tất cả (${counts.all})
                        </button>
                        ${counts.dialogue ? `
                        <button type="button" class="prod-filter-btn ${this.currentFilter === 'dialogue' ? 'active' : ''}" onclick="KoreanProduction.setFilter('dialogue')">
                            💬 Chat (${counts.dialogue})
                        </button>` : ''}
                        ${counts.scenario ? `
                        <button type="button" class="prod-filter-btn ${this.currentFilter === 'scenario' ? 'active' : ''}" onclick="KoreanProduction.setFilter('scenario')">
                            🎯 Tình huống (${counts.scenario})
                        </button>` : ''}
                    </div>
                    <div class="prod-right-tools">
                        ${wbPat ? `<button type="button" class="prod-wb-link" onclick="NoliWorkbook?.openHub?.('pattern', { lessonId: '${esc(this.lesson.id)}' })">📒 Nói phản xạ Workbook →</button>` : ''}
                        <button type="button" class="prod-think-toggle ${window.KLALearning?.isThinkKorean?.() ? 'active' : ''}" onclick="if(window.KLALearning?.setThinkKorean){window.KLALearning.setThinkKorean(!window.KLALearning.isThinkKorean());KoreanProduction.render();}" title="Ẩn bớt gợi ý tiếng Việt để tập suy nghĩ trực tiếp bằng tiếng Hàn">
                            🧠 Thuần Hàn
                        </button>
                    </div>
                </div>`;

            html += `
                <div class="prod-cards-list">
            `;

            const thinkMode = !!window.KLALearning?.isThinkKorean?.();

            filtered.forEach((ex, idx) => {
                const bankHtml = this.renderWordBankHtml(ex);
                const bankBtn = bankHtml ? `<button type="button" class="btn btn-secondary btn-sm" id="wordBankBtn_${ex.id}" onclick="KoreanProduction.toggleWordBank('${ex.id}')" title="Hiện/Ẩn mảnh ghép gợi ý">🧩 Mảnh ghép gợi ý</button>` : '';
                const cue = window.KLALearning?.conceptCue?.(ex.sample || '');

                if (ex.type === 'dialogue') {
                    const partnerSafe = esc(ex.partnerMsg);
                    html += `
                        <div class="prod-card chat-card" id="card_${ex.id}">
                            <div class="prod-card-top">
                                <span class="prod-type-badge dialogue">${esc(ex.typeName)}</span>
                                <span class="prod-card-num">Tình huống ${idx + 1}/${filtered.length}</span>
                            </div>

                            <div class="chat-thread">
                                <div class="chat-message partner">
                                    <div class="chat-avatar">${esc(ex.partnerAvatar)}</div>
                                    <div class="chat-bubble">
                                        <div class="chat-sender">${esc(ex.partnerName)}</div>
                                        <div class="chat-text">${esc(ex.partnerMsg)}</div>
                                        ${ex.partnerTrans ? `<div class="chat-trans hidden" id="chatTrans_${ex.id}">🇻🇳 ${esc(ex.partnerTrans)}</div>` : ''}
                                        <div class="chat-msg-actions">
                                            <button type="button" class="study-action-btn sm" data-speak="${partnerSafe}" title="Nghe tin nhắn">🔊</button>
                                            ${ex.partnerTrans ? `<button type="button" class="chat-hint-btn" onclick="document.getElementById('chatTrans_${ex.id}').classList.toggle('hidden')">Dịch nghĩa</button>` : ''}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="prod-mission-box">
                                <span class="mission-icon">${cue?.visual || '📌'}</span>
                                <div>
                                  <b>Nhiệm vụ của bạn:</b>
                                  ${thinkMode && cue?.koHint ? `<span class="concept-ko-cue">${esc(cue.koHint)}</span> ` : ''}
                                  <span class="${thinkMode ? 'think-vi-blur' : ''}" ${thinkMode ? 'onclick="this.classList.toggle(\'vi-peek\')" title="Chạm để xem gợi ý tiếng Việt"' : ''}>${esc(ex.mission)}</span>
                                </div>
                            </div>

                            ${ex.keywords && ex.keywords.length > 0 ? `
                            <div class="prod-kw-hints">
                                <span>Gợi ý từ vựng/cấu trúc:</span>
                                ${ex.keywords.map(kw => `<span class="kw-hint-tag">${esc(kw)}</span>`).join('')}
                            </div>` : ''}

                            <div class="prod-input-area">
                                ${bankHtml}
                                <textarea class="production-input" id="prod_input_${ex.id}" rows="2" placeholder="Nhập câu trả lời bằng tiếng Hàn..."></textarea>
                                <div class="prod-action-row">
                                    ${bankBtn}
                                    <button type="button" class="btn btn-secondary speech-dictate-btn" onclick="KoreanVoice.dictateToInput('prod_input_${ex.id}', this)" title="Bấm để nói tiếng Hàn vào micro">
                                        🎙️ Nói để nhập
                                    </button>
                                    <button type="button" class="btn btn-primary" onclick="KoreanProduction.evaluateSentence('${ex.id}')">
                                        ✨ Chấm câu & Đối chiếu
                                    </button>
                                </div>
                            </div>

                            <div class="prod-eval-zone hidden" id="eval_box_${ex.id}"></div>
                        </div>
                    `;
                } else {
                    html += `
                        <div class="prod-card scenario-card" id="card_${ex.id}">
                            <div class="prod-card-top">
                                <span class="prod-type-badge scenario">${esc(ex.typeName)}</span>
                                <span class="prod-card-num">Tình huống ${idx + 1}/${filtered.length}</span>
                            </div>

                            <div class="scenario-prompt-box">
                                <div class="scenario-icon">${cue?.visual || '📌'}</div>
                                <div>
                                  ${thinkMode && cue?.koHint ? `<div class="concept-ko-cue">${esc(cue.koHint)}</div>` : ''}
                                  <div class="scenario-prompt-text ${thinkMode ? 'think-vi-blur' : ''}" ${thinkMode ? 'onclick="this.classList.toggle(\'vi-peek\')" title="Chạm để xem gợi ý tiếng Việt"' : ''}>${esc(ex.title)}</div>
                                </div>
                            </div>

                            ${ex.keywords && ex.keywords.length > 0 ? `
                            <div class="prod-kw-hints">
                                <span>Gợi ý cấu trúc:</span>
                                ${ex.keywords.map(kw => `<span class="kw-hint-tag">${esc(kw)}</span>`).join('')}
                            </div>` : ''}

                            <div class="prod-input-area">
                                ${bankHtml}
                                <textarea class="production-input" id="prod_input_${ex.id}" rows="2" placeholder="Viết câu trả lời bằng tiếng Hàn..."></textarea>
                                <div class="prod-action-row">
                                    ${bankBtn}
                                    <button type="button" class="btn btn-secondary speech-dictate-btn" onclick="KoreanVoice.dictateToInput('prod_input_${ex.id}', this)" title="Bấm để nói tiếng Hàn vào micro">
                                        🎙️ Nói để nhập
                                    </button>
                                    <button type="button" class="btn btn-primary" onclick="KoreanProduction.evaluateSentence('${ex.id}')">
                                        ✨ Chấm câu & Đối chiếu
                                    </button>
                                </div>
                            </div>

                            <div class="prod-eval-zone hidden" id="eval_box_${ex.id}"></div>
                        </div>
                    `;
                }
            });

            html += `</div>`;
            container.innerHTML = html;
        }
    }

    window.KoreanProduction = new ProductionEngine();
})();
