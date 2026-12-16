/**
 * Korean Learning App (v3) — Live AI Conversation & Sesame Phone Call Engine
 * Features:
 * 1. 🤖 Book-scoped AI Bot (Strict knowledge boundary based on book items)
 * 2. 🌐 Global Master AI Bot (Comprehensive Seoul AI Companion)
 * 3. 💬 Real-time Messenger mode (KakaoTalk / Sesame style)
 * 4. 📞 Live Phone Call Simulation (Hands-free voice loop with animated visualizer)
 * 5. ⚡ Direct Google Gemini 2.0 Flash REST API Integration with offline fallback
 */

(function () {
    'use strict';

    const SHIBA_AVATAR = '<img src="./assets/noli-shiba.webp" class="noli-shiba" alt="" width="64" height="64">';

    function esc(s) {
        return (s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function cleanKorean(s) {
        return (s || '').replace(/[\s.,?!~·:;'"()\[\]{}]+/g, '').trim();
    }

    // ─── Gemini Dynamic REST Client (Auto Model Discovery) ────────────
    class GeminiClient {
        constructor() {
            this.transport = KLARequest.create();
            this.model = localStorage.getItem('kla_gemini_active_model') || 'gemini-2.5-flash';
            this.apiVersion = localStorage.getItem('kla_gemini_api_version') || 'v1beta';
        }

        getApiKey() {
            return localStorage.getItem('kla_gemini_api_key') || '';
        }

        hasApiKey() {
            return !!this.getApiKey();
        }

        getActiveModel() {
            return localStorage.getItem('kla_gemini_active_model') || this.model || 'gemini-2.5-flash';
        }

        async getCandidateModels(key) {
            const versions = ['v1beta', 'v1'];
            let allCandidates = [];

            for (const ver of versions) {
                try {
                    const listUrl = `https://generativelanguage.googleapis.com/${ver}/models?key=${encodeURIComponent(key)}`;
                    const res = await this.transport.request(listUrl);
                    if (!res.ok) continue;

                    const data = await res.json();
                    const models = (data.models || []).filter(m =>
                        Array.isArray(m.supportedGenerationMethods) &&
                        m.supportedGenerationMethods.includes('generateContent')
                    );

                    models.forEach(m => {
                        const cleanName = m.name.replace(/^models\//, '');
                        if (!allCandidates.some(c => c.model === cleanName)) {
                            allCandidates.push({ model: cleanName, apiVersion: ver });
                        }
                    });
                } catch (e) {if(e.name==='AbortError'||e.name==='TimeoutError')throw e;}
            }

            if (allCandidates.length) return allCandidates.sort((a,b) => Number(!a.model.includes('flash')) - Number(!b.model.includes('flash')));
            // Fallback only when discovery is unavailable
            const defaults = [
                { model: 'gemini-2.5-flash', apiVersion: 'v1beta' },
                { model: 'gemini-3.5-flash', apiVersion: 'v1beta' },
                { model: 'gemini-3.0-flash', apiVersion: 'v1beta' },
                { model: 'gemini-2.0-flash', apiVersion: 'v1beta' },
                { model: 'gemini-2.0-flash-exp', apiVersion: 'v1beta' }
            ];
            defaults.forEach(d => {
                if (!allCandidates.some(c => c.model === d.model)) {
                    allCandidates.push(d);
                }
            });

            // Priority ranking: gemini-3.8-flash is #1!
            const priorityList = [
                'gemini-2.5-flash',
                'gemini-3.5-flash',
                'gemini-3.0-flash',
                'gemini-2.0-flash',
                'gemini-2.0-flash-exp',
                'gemini-2.5-flash',
                'gemini-1.5-flash',
                'gemini-1.5-flash-8b',
                'gemini-1.5-pro'
            ];

            allCandidates.sort((a, b) => {
                let idxA = priorityList.findIndex(p => a.model === p || a.model.startsWith(p));
                let idxB = priorityList.findIndex(p => b.model === p || b.model.startsWith(p));
                if (idxA === -1) idxA = 999;
                if (idxB === -1) idxB = 999;
                return idxA - idxB;
            });

            return allCandidates;
        }

        async generate({ systemPrompt, history, userMessage }) {
            const apiKey = this.getApiKey();
            if (!apiKey) {
                throw new Error('CHUA_CO_KEY');
            }

            let model = this.getActiveModel();
            let apiVer = localStorage.getItem('kla_gemini_api_version') || this.apiVersion || 'v1beta';

            const contents = [];
            KLARequest.history(history).forEach(msg => {
                contents.push({
                    role: msg.role === 'model' ? 'model' : 'user',
                    parts: [{ text: msg.text }]
                });
            });
            contents.push({
                role: 'user',
                parts: [{ text: userMessage }]
            });

            const payload = {
                system_instruction: {
                    parts: [{ text: systemPrompt }]
                },
                contents: contents,
                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 250
                }
            };

            let url = `https://generativelanguage.googleapis.com/${apiVer}/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

            let res = await this.transport.request(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            // If 404 or deprecated (400), auto-discover working model
            if (!res.ok && res.status === 404) {
                try {
                    const healedModel = await this.testKey(apiKey);
                    apiVer = localStorage.getItem('kla_gemini_api_version') || 'v1beta';
                    url = `https://generativelanguage.googleapis.com/${apiVer}/models/${healedModel}:generateContent?key=${encodeURIComponent(apiKey)}`;
                    res = await this.transport.request(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                } catch (e) { if(e.name==='AbortError'||e.name==='TimeoutError')throw e; }
            }

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                const msg = KLARequest.errorMessage(res.status);
                throw new Error(msg);
            }

            const data = await res.json();
            const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
            if(!reply.trim())throw new Error('AI chưa trả lời được yêu cầu này. Hãy thử diễn đạt lại.');
            return reply.trim();
        }

        async testKey(key) {
            const candidates = await this.getCandidateModels(key);
            let workingModel = null;
            let workingVer = 'v1beta';
            let lastErr = null;

            for (const cand of candidates.slice(0,3)) {
                try {
                    const url = `https://generativelanguage.googleapis.com/${cand.apiVersion}/models/${cand.model}:generateContent?key=${encodeURIComponent(key)}`;
                    const payload = {
                        contents: [{ role: 'user', parts: [{ text: '안녕' }] }],
                        generationConfig: { maxOutputTokens: 10 }
                    };

                    const res = await this.transport.request(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });

                    if (res.ok) {
                        workingModel = cand.model;
                        workingVer = cand.apiVersion;
                        break;
                    } else {
                        const errData = await res.json().catch(() => ({}));
                        lastErr = KLARequest.errorMessage(res.status);
                        if([401,403,429].includes(res.status))throw new Error(lastErr);
                        // If model is deprecated or unavailable, seamlessly try next candidate!
                        continue;
                    }
                } catch (e) {
                    if(e.name==='AbortError'||e.name==='TimeoutError'||/hạn mức|API key/.test(e.message))throw e;
                    lastErr = e.message;
                }
            }

            if (!workingModel) {
                throw new Error(lastErr || 'Không tìm thấy mô hình tương thích với API Key này');
            }

            this.model = workingModel;
            this.apiVersion = workingVer;
            localStorage.setItem('kla_gemini_active_model', workingModel);
            localStorage.setItem('kla_gemini_api_version', workingVer);
            return workingModel;
        }
    }

    // ─── Main AI Controller ───────────────────────────────────────────
    class AIEngine {
        constructor() {
            this.client = new GeminiClient();
            this.contextChat = window.NoliBookContext ? window.NoliBookContext.create() : null;
            this.preferContextOffline = false;
            this.selectedLessonId = null;
            this.generation = 0;
            this.currentBot = null; // { type: 'global' | 'book', bookId, name, avatar, title }
            this.currentMode = 'chat'; // 'chat' | 'call'
            this.chatHistory = [];
            this.isBusy = false;

            // Phone Call Engine state
            this.callTimerInterval = null;
            this.callSeconds = 0;
            this.isCallActive = false;
            this.isCallMuted = false;
            this.isAiSpeaking = false;
        }

        // ─── Bot Persona & Knowledge Config ──────────────────────────
        getBotConfig(type, bookId = null, lessonId = null) {
            if (type === 'book' && window.db) {
                let targetBook = null;
                let targetStage = null;
                for (const s of (window.db.stages || [])) {
                    const b = bookId
                        ? s.books.find(x => x.id === bookId)
                        : s.books.find(x => x.lessons?.some(l => l.items?.length));
                    if (b) { targetBook = b; targetStage = s; break; }
                }

                if (targetBook) {
                    const activeLessons = (targetBook.lessons || []).filter(l => l.items?.length);
                    const selected = lessonId || (typeof ctx !== 'undefined' && ctx?.bid === targetBook.id ? ctx.lid : null);
                    const focused = (selected && activeLessons.find(l => l.id === selected))
                        || [...activeLessons].sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0))[0]
                        || activeLessons[0]
                        || null;

                    const allowedItems = [];
                    const contextLessons = focused ? [focused, ...activeLessons.filter(l => l.id !== focused.id && l.studied).slice(0, 2)] : [];
                    contextLessons.forEach(l => {
                        (l.items || []).forEach(it => {
                            if (it.korean) allowedItems.push(`${it.korean} (${it.vi || ''})`);
                        });
                    });

                    const vocabStr = allowedItems.slice(0, 60).join(', ').slice(0, 7000);
                    const contextWelcome = this.contextChat && focused
                        ? this.contextChat.start(targetBook, focused)
                        : '안녕하세요! 노리예요. 같이 연습해요!';

                    const systemPrompt = `Bạn là Noli (노리), linh vật chó Shiba và bạn học AI thân thiện của NoliKorea. Giọng điệu kiên nhẫn, tự nhiên; không tự nhận là người thật.
Bạn đang trò chuyện với người học tiếng Hàn ở trình độ cuốn sách: "${targetBook.name}", đang tập trung vào bài "${focused?.title || ''}" (${targetStage ? targetStage.name : ''}).
QUY TẮC BẮT BUỘC:
1. Bạn CHỈ ĐƯỢC PHÉP sử dụng từ vựng, ngữ pháp và mẫu câu nằm trong danh sách bài học của quyển này: [ ${vocabStr} ].
2. Tuyệt đối không dùng từ vựng hay ngữ pháp cao cấp ngoài danh sách. Hãy dùng câu ngắn gọn (1-2 câu mỗi lượt).
3. Luôn dùng kính ngữ thân mật lịch sự (~아요/어요 hoặc ~이에요/예요).
4. Nếu người học dùng sai trợ từ (은/는, 이/가, 을/를) hay khoảng cách (띄어쓰기), hãy nhắc nhở thật ngắn bằng tiếng Việt trong ngoặc đơn ( ), sau đó tiếp tục cuộc trò chuyện bằng tiếng Hàn.
5. Luôn chủ động đặt câu hỏi hoặc khích lệ để người học đáp lại.`;

                    const useContext = this.preferContextOffline || !this.client.hasApiKey();

                    return {
                        type: 'book',
                        bookId: targetBook.id,
                        bookObj: targetBook,
                        lessonId: focused?.id || null,
                        lessonObj: focused,
                        activeLessons,
                        name: 'Noli',
                        avatar: SHIBA_AVATAR,
                        title: useContext ? 'Luyện theo sách · Offline' : 'AI · Theo sách',
                        scopeDesc: targetBook.name,
                        systemPrompt: systemPrompt,
                        welcomeMsg: useContext ? contextWelcome : '안녕하세요! 노리예요. 같이 연습해요!',
                        allowedVocab: allowedItems
                    };
                }
            }

            // Global Master Bot (also prepare fallback context on latest active lesson if offline)
            let fallbackBook = null, fallbackLesson = null;
            if (window.db?.stages) {
                for (const s of window.db.stages) {
                    for (const b of s.books || []) {
                        const active = (b.lessons || []).filter(l => l.items?.length);
                        if (active.length) {
                            fallbackBook = b;
                            fallbackLesson = [...active].sort((a, b2) => (b2.lastOpenedAt || 0) - (a.lastOpenedAt || 0))[0];
                            break;
                        }
                    }
                    if (fallbackLesson) break;
                }
            }
            if (this.contextChat && fallbackLesson) {
                this.contextChat.start(fallbackBook, fallbackLesson);
            }

            const systemPrompt = `Bạn là Noli (노리), linh vật chó Shiba và bạn học AI thân thiện của NoliKorea. Không tự nhận là người thật.
Bạn có thể trò chuyện tự do bằng tiếng Hàn với người học ở mọi chủ đề (đời sống, ẩm thực K-food, du lịch Seoul, văn hóa K-pop, ngữ pháp, luyện thi TOPIK).
QUY TẮC BẮT BUỘC:
1. Trả lời tự nhiên, thân thiện bằng tiếng Hàn chuẩn lịch sự (đuôi ~아요/어요 hoặc ~ㅂ니다).
2. Mỗi lượt trả lời ngắn gọn (1-2 câu) để người học dễ đọc hiểu và luyện nghe.
3. Nếu có từ vựng mới hoặc người học chưa hiểu, hãy kèm dịch nghĩa tiếng Việt trong ngoặc đơn ( ).
4. Luôn khích lệ, khen ngợi và sửa lỗi nhẹ nhàng nếu người học viết hay nói sai trợ từ hoặc ngữ pháp.`;

            return {
                type: 'global',
                bookId: null,
                name: 'Noli',
                avatar: SHIBA_AVATAR,
                title: this.client.hasApiKey() ? 'Bạn học AI' : 'Bạn học · Offline',
                scopeDesc: 'Trò chuyện tự do',
                systemPrompt: systemPrompt,
                welcomeMsg: '안녕하세요! 노리예요. 오늘 어때요?',
                allowedVocab: []
            };
        }

        renderContextBar() {
            const bar = document.getElementById('aiContextBar');
            const select = document.getElementById('aiLessonSelect');
            const modeBtn = document.getElementById('aiContextModeBtn');
            const scopeEl = document.getElementById('aiModalScope');
            if (!bar) return;

            if (!this.currentBot || this.currentBot.type !== 'book' || !this.currentBot.activeLessons?.length) {
                bar.classList.add('hidden');
                return;
            }

            bar.classList.remove('hidden');
            if (select) {
                select.innerHTML = this.currentBot.activeLessons
                    .map(l => `<option value="${esc(l.id)}" ${l.id === this.currentBot.lessonId ? 'selected' : ''}>${esc(l.title)}</option>`)
                    .join('');
            }

            const usingOfflineContext = this.preferContextOffline || !this.client.hasApiKey();
            if (modeBtn) {
                modeBtn.textContent = usingOfflineContext ? '📚 Ngữ cảnh sách' : '✨ Gemini AI';
                modeBtn.classList.toggle('offline', usingOfflineContext);
                modeBtn.title = this.client.hasApiKey()
                    ? 'Bấm để đổi giữa Ngữ cảnh sách (Offline) và Gemini AI'
                    : 'Đang dùng chế độ Ngữ cảnh sách 100% Offline (không cần API Key)';
            }
            if (scopeEl) {
                scopeEl.textContent = usingOfflineContext ? 'Luyện theo sách · Offline' : 'AI · Theo sách';
            }
        }

        selectBookLesson(lessonId) {
            if (!this.currentBot || this.currentBot.type !== 'book') return;
            this.selectedLessonId = lessonId;
            this.openBot('book', this.currentBot.bookId, this.currentMode, lessonId);
        }

        toggleContextEngine() {
            if (!this.currentBot || this.currentBot.type !== 'book') return;
            if (!this.client.hasApiKey()) {
                this.appendMessage('model', '💡 Bạn đang ở chế độ Luyện theo sách 100% Offline (không cần API Key). Nếu muốn dùng thêm Gemini AI, bạn có thể nhập API Key ở mục Cài đặt!');
                return;
            }
            this.preferContextOffline = !this.preferContextOffline;
            this.renderContextBar();
            this.updateSuggestions();
        }

        // ─── Open Bot Interfaces ─────────────────────────────────────
        openBot(type, bookId = null, initialMode = 'chat', lessonId = null) {
            this.cancelPending();
            if (window.KoreanVoice) window.KoreanVoice.stop();
            this.currentBot = this.getBotConfig(type, bookId, lessonId);
            this.chatHistory = [];
            this.currentMode = initialMode;

            // Update Modal Header UI
            const avatarEl = document.getElementById('aiModalAvatar');
            const titleEl = document.getElementById('aiModalTitle');
            const scopeEl = document.getElementById('aiModalScope');
            if (avatarEl) avatarEl.innerHTML = this.currentBot.avatar;
            if (titleEl) titleEl.textContent = this.currentBot.name;
            if (scopeEl) scopeEl.textContent = this.currentBot.title;

            this.renderContextBar();

            // Reset chat messages
            const msgBox = document.getElementById('aiChatMessages');
            if (msgBox) {
                msgBox.innerHTML = '';
            }

            // Add Welcome Message from Bot
            this.appendMessage('model', this.currentBot.welcomeMsg);

            // Switch to initial mode
            this.switchMode(initialMode);

            // Open Modal
            const modal = document.getElementById('aiModal');
            if (modal) modal.classList.add('active');
            if (typeof window.checkFloatingAudioVisibility === 'function') {
                window.checkFloatingAudioVisibility();
            }
        }

        switchMode(mode) {
            this.currentMode = mode;
            const chatView = document.getElementById('aiChatView');
            const callView = document.getElementById('aiCallView');
            const btnChat = document.getElementById('btnAiModeChat');
            const btnCall = document.getElementById('btnAiModeCall');

            if (btnChat) btnChat.classList.toggle('active', mode === 'chat');
            if (btnCall) btnCall.classList.toggle('active', mode === 'call');

            if (mode === 'chat') {
                this.stopPhoneCall();
                if (chatView) chatView.classList.add('active');
                if (callView) callView.classList.remove('active');
            } else {
                if (chatView) chatView.classList.remove('active');
                if (callView) callView.classList.add('active');
                this.startPhoneCall();
            }
        }

        cancelPending() {
            this.generation++;
            this.client.transport.cancel();
            this.isBusy=false;
            document.getElementById('cancelAIRequest')?.classList.add('hidden');
            document.querySelectorAll('[id^="load_"]').forEach(e=>e.remove());
        }

        close() {
            this.cancelPending();
            this.stopPhoneCall();
            if (window.KoreanVoice) window.KoreanVoice.stop();
            const modal = document.getElementById('aiModal');
            if (modal) modal.classList.remove('active');
            if (typeof window.checkFloatingAudioVisibility === 'function') {
                window.checkFloatingAudioVisibility();
            }
        }

        // ─── 💬 Messenger Engine ─────────────────────────────────────
        appendMessage(role, text) {
            this.chatHistory.push({ role, text, time: new Date().toLocaleTimeString().slice(0, 5) });

            const msgBox = document.getElementById('aiChatMessages');
            if (!msgBox) return;

            const isModel = role === 'model';
            const korSafe = esc(text);
            const anatomyHtml = (isModel && window.KoreanAnatomy) ? window.KoreanAnatomy.renderHtml(text, {}, true) : '';

            const bubbleHtml = `
                <div class="ai-msg-bubble ${isModel ? 'bot' : 'user'}">
                    <div class="ai-msg-avatar">${isModel ? this.currentBot.avatar : '👤'}</div>
                    <div class="ai-msg-body">
                        <div class="ai-msg-text">
                            <span>${esc(text)}</span>
                            ${isModel ? `<button type="button" class="study-action-btn ai-speak-btn" data-speak="${esc(text)}" title="Nghe phát âm">🔊</button>` : ''}
                        </div>
                        ${anatomyHtml ? `<details class="ai-message-explanation"><summary>Giải thích câu</summary>${anatomyHtml}</details>` : ''}
                        <div class="ai-msg-time">${new Date().toLocaleTimeString().slice(0, 5)}</div>
                    </div>
                </div>
            `;

            msgBox.insertAdjacentHTML('beforeend', bubbleHtml);
            msgBox.scrollTop = msgBox.scrollHeight;

            this.updateSuggestions();
        }

        updateSuggestions() {
            const sugBox = document.getElementById('aiChatSuggestions');
            if (!sugBox) return;

            // Dynamic context-aware reply chips matching the exact active lesson turn
            let suggestions = ['안녕하세요! 반가워요.', '저는 학생이에요.', '한국어를 좋아해요.'];
            if (this.currentBot?.type === 'book' && this.contextChat) {
                const ctxSugs = this.contextChat.getSuggestions();
                suggestions = ctxSugs && ctxSugs.length ? ctxSugs : ['Giải thích ngữ pháp bài này giúp mình với!', '안녕하세요! 같이 연습해요.', 'Cho mình thêm ví dụ về mẫu câu này nhé.'];
            } else if (!this.client.hasApiKey() && this.contextChat) {
                const ctxSugs = this.contextChat.getSuggestions();
                suggestions = ctxSugs && ctxSugs.length ? ctxSugs : ['Giải thích ngữ pháp bài này giúp mình với!', '안녕하세요! 같이 연습해요.', 'Cho mình thêm ví dụ về mẫu câu này nhé.'];
            } else if (this.currentBot?.type === 'book') {
                suggestions = ['Giải thích ngữ pháp bài này giúp mình với!', 'Dịch và phân tích câu giúp mình nhé.', 'Cho mình thêm ví dụ tương tự nhé.'];
            }

            sugBox.innerHTML = suggestions.map(s => `
                <button type="button" class="ai-sug-chip" data-quick-msg="${esc(s)}" onclick="KoreanAI.sendQuickMessage(this.dataset.quickMsg)">
                    ${esc(s)}
                </button>
            `).join('');
        }

        async sendMessage(userText) {
            const text = (userText || '').trim().slice(0,2000);
            if (!text || this.isBusy) return;

            this.isBusy = true;
            document.getElementById('cancelAIRequest')?.classList.remove('hidden');
            const generation=this.generation;
            this.appendMessage('user', text);

            const inputEl = document.getElementById('aiChatInput');
            if (inputEl) inputEl.value = '';

            // Loading indicator
            const msgBox = document.getElementById('aiChatMessages');
            const loadId = `load_${Date.now()}`;
            if (msgBox) {
                msgBox.insertAdjacentHTML('beforeend', `
                    <div class="ai-msg-bubble bot" id="${loadId}">
                        <div class="ai-msg-avatar">${this.currentBot.avatar}</div>
                        <div class="ai-msg-body">
                            <div class="ai-typing-indicator">
                                <span></span><span></span><span></span>
                            </div>
                        </div>
                    </div>
                `);
                msgBox.scrollTop = msgBox.scrollHeight;
            }

            try {
                let reply = '';
                const useBookContextOffline =
                    this.currentBot?.type === 'book' && (this.preferContextOffline || !this.client.hasApiKey());

                if (!useBookContextOffline && this.client.hasApiKey()) {
                    reply = await this.client.generate({
                        systemPrompt: this.currentBot.systemPrompt,
                        history: this.chatHistory.slice(0, -1),
                        userMessage: text
                    });
                } else {
                    // Context-aware 100% offline textbook engine (zero API key needed)
                    await new Promise(r => setTimeout(r, 260));
                    reply = this.generateOfflineReply(text);
                }

                if(generation!==this.generation)return;
                const loadEl = document.getElementById(loadId);
                if (loadEl) loadEl.remove();

                this.appendMessage('model', reply);

                // Auto speak in call mode or chat mode if requested
                if (this.currentMode === 'call') {
                    this.speakInCall(reply);
                } else {
                    if (window.KoreanSound) window.KoreanSound.playCorrect();
                }
            } catch (err) {
                if(err.name==='AbortError'||generation!==this.generation)return;
                if(generation!==this.generation)return;
                const loadEl = document.getElementById(loadId);
                if (loadEl) loadEl.remove();

                if (err.message === 'CHUA_CO_KEY') {
                    this.appendMessage('model', this.generateOfflineReply(text));
                } else {
                    this.appendMessage('model', err.message+' Bạn có thể gửi lại tin nhắn.');
                }
            } finally {
                if(generation===this.generation) {
                    this.isBusy = false;
                    document.getElementById('cancelAIRequest')?.classList.add('hidden');
                }
            }
        }

        sendQuickMessage(text) {
            this.sendMessage(text);
        }

        generateOfflineReply(userText) {
            if (this.contextChat) {
                return this.contextChat.reply(userText);
            }
            const clean = cleanKorean(userText);
            if (clean.includes('안녕')) {
                return '안녕하세요! 만나서 정말 반가워요. 오늘 기분이 어때요?';
            }
            if (clean.includes('사람') || clean.includes('베트남') || clean.includes('한국')) {
                return '네! 베트남은 정말 아름다운 나라예요. 저는 한국 사람이에요. 한국어 공부 재미있어요?';
            }
            if (clean.includes('학생') || clean.includes('회사원') || clean.includes('선생님')) {
                return '멋져요! 열심히 하는 모습이 보기 좋아요. 어떤 것을 더 연습하고 싶어요?';
            }
            if (clean.includes('이름')) {
                return '저는 한국어 친구예요. 당신과 이야기해서 정말 즐거워요!';
            }
            return '네, 잘 들었어요! 한국어로 자연스럽게 말하는 연습을 계속해 봐요. 아주 잘하고 있어요!';
        }

        // ─── 📞 Sesame Phone Call Simulation Engine ───────────────────
        startPhoneCall() {
            this.stopPhoneCall();
            const callGeneration = this.callGeneration;
            this.isCallActive = true;
            this.callSeconds = 0;
            this.isCallMuted = false;
            document.getElementById('aiCallMicBtn')?.classList.add('active');
            const micIcon = document.getElementById('aiCallMicIcon');
            const micLabel = document.getElementById('aiCallMicLabel');
            const callTimer = document.getElementById('aiCallTimer');
            if (micIcon) micIcon.textContent = '🎙️';
            if (micLabel) micLabel.textContent = 'Micro: Bật';
            if (callTimer) callTimer.textContent = '00:00';

            // Update Call UI elements
            const avatarEl = document.getElementById('aiCallAvatar');
            const nameEl = document.getElementById('aiCallName');
            const statusEl = document.getElementById('aiCallStatus');
            const subAiEl = document.getElementById('aiCallLastAiMsg');
            const subUserEl = document.getElementById('aiCallLastUserMsg');

            if (avatarEl) avatarEl.innerHTML = this.currentBot.avatar;
            if (nameEl) nameEl.textContent = this.currentBot.name;
            if (statusEl) statusEl.textContent = 'Đang kết nối…';
            if (subAiEl) subAiEl.textContent = this.currentBot.welcomeMsg;
            if (subUserEl) subUserEl.textContent = '';

            // Start Call Timer
            if (this.callTimerInterval) clearInterval(this.callTimerInterval);
            this.callTimerInterval = setInterval(() => {
                this.callSeconds++;
                const mins = String(Math.floor(this.callSeconds / 60)).padStart(2, '0');
                const secs = String(this.callSeconds % 60).padStart(2, '0');
                const timerEl = document.getElementById('aiCallTimer');
                if (timerEl) timerEl.textContent = `${mins}:${secs}`;
            }, 1000);

            // Greet only within the call that scheduled it.
            this.callGreetingTimer = setTimeout(() => {
                if (this.isCallActive && callGeneration === this.callGeneration) {
                    this.speakInCall(this.currentBot.welcomeMsg);
                }
            }, 800);
        }

        speakInCall(text) {
            if (!this.isCallActive) return;
            const callGeneration = this.callGeneration;
            window.KoreanVoice?.stt?.stop();

            const statusEl = document.getElementById('aiCallStatus');
            const subAiEl = document.getElementById('aiCallLastAiMsg');
            const visualizer = document.querySelector('.ai-call-visualizer-center');

            if (statusEl) statusEl.innerHTML = '<span class="pulse-dot green"></span> Noli đang nói…';
            if (subAiEl) subAiEl.textContent = text;
            if (visualizer) visualizer.classList.add('ai-speaking');

            this.isAiSpeaking = true;

            if (window.KoreanVoice) {
                window.KoreanVoice.speak(text, {
                    onEnd: () => {
                        if (callGeneration !== this.callGeneration || !this.isCallActive) return;
                        this.isAiSpeaking = false;
                        if (visualizer) visualizer.classList.remove('ai-speaking');
                        // After bot finishes speaking, automatically listen to user!
                        if (this.isCallActive && !this.isCallMuted) {
                            this.listenToUserInCall();
                        }
                    },
                    onError: () => {
                        if (callGeneration !== this.callGeneration || !this.isCallActive) return;
                        this.isAiSpeaking = false;
                        if (visualizer) visualizer.classList.remove('ai-speaking');
                        if (this.isCallActive && !this.isCallMuted) {
                            this.listenToUserInCall();
                        }
                    }
                });
            } else {
                this.isAiSpeaking = false;
                if (visualizer) visualizer.classList.remove('ai-speaking');
            }
        }

        listenToUserInCall() {
            if (!this.isCallActive || this.isAiSpeaking || this.isCallMuted) return;
            const callGeneration = this.callGeneration;

            const statusEl = document.getElementById('aiCallStatus');
            const subUserEl = document.getElementById('aiCallLastUserMsg');
            const visualizer = document.querySelector('.ai-call-visualizer-center');

            if (statusEl) statusEl.innerHTML = '<span class="pulse-dot cyan"></span> Đang nghe bạn…';
            if (visualizer) visualizer.classList.add('user-speaking');

            if (!window.KoreanVoice || !window.KoreanVoice.stt) return;

            window.KoreanVoice.stt.startRecognition({
                onResult: (spokenText) => {
                    if (callGeneration !== this.callGeneration || !this.isCallActive) return;
                    if (visualizer) visualizer.classList.remove('user-speaking');

                    if (subUserEl) subUserEl.textContent = `Bạn: "${spokenText}"`;
                    if (statusEl) statusEl.innerHTML = '<span class="pulse-dot amber"></span> Noli đang nghĩ…';

                    // Send spoken text to AI
                    this.sendMessage(spokenText);
                },
                onError: (err) => {
                    if (callGeneration !== this.callGeneration || !this.isCallActive) return;
                    if (visualizer) visualizer.classList.remove('user-speaking');
                    if (statusEl && this.isCallActive) {
                        statusEl.textContent = 'Bật mic để nói tiếp.';
                    }
                },
                onEnd: () => {
                    if (callGeneration !== this.callGeneration || !this.isCallActive) return;
                    if (visualizer) visualizer.classList.remove('user-speaking');
                }
            });
        }

        toggleCallMute() {
            this.isCallMuted = !this.isCallMuted;
            const btn = document.getElementById('aiCallMicBtn');
            const icon = document.getElementById('aiCallMicIcon');
            const label = document.getElementById('aiCallMicLabel');

            if (btn) btn.classList.toggle('active', !this.isCallMuted);
            if (icon) icon.textContent = this.isCallMuted ? '🔇' : '🎙️';
            if (label) label.textContent = this.isCallMuted ? 'Micro: Tắt' : 'Micro: Bật';

            if (this.isCallMuted) {
                if (window.KoreanVoice) window.KoreanVoice.stt.stop();
            } else {
                if (!this.isAiSpeaking) this.listenToUserInCall();
            }
        }

        stopPhoneCall() {
            this.callGeneration = (this.callGeneration || 0) + 1;
            clearTimeout(this.callGreetingTimer);
            this.callGreetingTimer = null;
            this.cancelPending();
            window.KoreanVoice?.stt?.stop();
            this.isCallActive = false;
            this.isAiSpeaking = false;
            if (this.callTimerInterval) {
                clearInterval(this.callTimerInterval);
                this.callTimerInterval = null;
            }
            if (window.KoreanVoice) {
                window.KoreanVoice.stop();
            }
            const visualizer = document.querySelector('.ai-call-visualizer-center');
            if (visualizer) visualizer.classList.remove('ai-speaking', 'user-speaking');
        }
    }

    window.KoreanAI = new AIEngine();

    // ─── Global Helper Shortcuts for HTML ────────────────────────────
    window.openGlobalAIBot = function (mode = 'chat') {
        window.KoreanAI.openBot('global', null, mode);
    };

    window.openBookAIBot = function (mode = 'chat') {
        const bid = window.nav ? window.nav.bid : null;
        window.KoreanAI.openBot('book', bid, mode);
    };

    window.openStudyBuddyAI = window.openStudyBuddyAI || function (options = {}) {
        const sid = (typeof ctx !== 'undefined' && ctx?.sid) || (window.nav ? window.nav.sid : null);
        const bid = (typeof ctx !== 'undefined' && ctx?.bid) || (window.nav ? window.nav.bid : null);
        const lid = (typeof ctx !== 'undefined' && ctx?.lid) || null;

        let lessonObj = null;
        if (typeof lesson === 'function' && sid && bid && lid) {
            lessonObj = lesson(sid, bid, lid);
        }

        if (window.KoreanAI) {
            window.KoreanAI.openBot('book', bid, 'chat', lid);
            const scopeEl = document.getElementById('aiModalScope');
            if (scopeEl && lessonObj) {
                scopeEl.textContent = `Noli · ${lessonObj.title || 'Hỗ trợ bài học'}`;
            }
            const promptText = typeof options === 'string' ? options : (options && options.prompt ? options.prompt : '');
            if (promptText) {
                const input = document.getElementById('aiChatInput');
                if (input) {
                    input.value = promptText;
                    setTimeout(() => input.focus(), 250);
                }
            }
        }
    };

    window.switchAiMode = function (mode) {
        window.KoreanAI.switchMode(mode);
    };

    window.closeAiModal = function () {
        window.KoreanAI.close();
    };

    window.sendAiChatMessage = function () {
        const input = document.getElementById('aiChatInput');
        if (input) window.KoreanAI.sendMessage(input.value);
    };

    window.toggleAiChatMic = function () {
        if (!window.KoreanVoice || !window.KoreanVoice.stt) return;
        const btn = document.getElementById('aiChatMicBtn');
        const input = document.getElementById('aiChatInput');

        if (btn.classList.contains('recording')) {
            window.KoreanVoice.stt.stop();
            btn.classList.remove('recording');
            return;
        }

        btn.classList.add('recording');
        window.KoreanVoice.stt.startRecognition({
            onResult: (spoken) => {
                btn.classList.remove('recording');
                if (input) {
                    input.value = spoken;
                    window.KoreanAI.sendMessage(spoken);
                }
            },
            onError: () => btn.classList.remove('recording'),
            onEnd: () => btn.classList.remove('recording')
        });
    };

    window.toggleAiCallMute = function () {
        window.KoreanAI.toggleCallMute();
    };

    window.endAiCall = function () {
        window.KoreanAI.switchMode('chat');
    };

    // ─── Gemini API Key Settings Handlers ─────────────────────────────
    window.saveGeminiApiKey = function () {
        const input = document.getElementById('geminiApiKeyInput');
        const status = document.getElementById('geminiApiStatus');
        if (!input) return;

        const key = input.value.trim();
        if (!key) {
            localStorage.removeItem('kla_gemini_api_key');
            window.syncAiSettingsSummary?.();
            if (status) {
                status.innerHTML = `<span class="colored-text-70">⚠️ Vui lòng nhập API Key hợp lệ (đã xóa key trống).</span>`;
            }
            return;
        }
        localStorage.setItem('kla_gemini_api_key', key);
        window.syncAiSettingsSummary?.();

        if (status) {
            status.innerHTML = `<span class="colored-text-69">✅ Đã lưu API Key thành công!</span>`;
            setTimeout(() => { status.innerHTML = ''; }, 3000);
        }
    };

    window.testGeminiConnection = async function () {
        const input = document.getElementById('geminiApiKeyInput');
        const status = document.getElementById('geminiApiStatus');
        if (!input || !status) return;

        const key = input.value.trim() || localStorage.getItem('kla_gemini_api_key');
        if (!key) {
            status.innerHTML = `<span class="colored-text-70">⚠️ Vui lòng nhập API Key trước khi kiểm tra!</span>`;
            return;
        }

        status.innerHTML = `<span class="text-accent">⏳ Đang kiểm tra danh sách mô hình & kết nối Google Gemini...</span>`;

        try {
            const activeModel = await window.KoreanAI.client.testKey(key);
            localStorage.setItem('kla_gemini_api_key', key);
            window.syncAiSettingsSummary?.();
            status.innerHTML = `<span class="colored-text-47">🎉 Kết nối Google Gemini thành công! (Mô hình tối ưu: <code>${esc(activeModel)}</code>)</span>`;
        } catch (e) {
            status.innerHTML = `<span class="colored-text-48">❌ Kết nối thất bại: ${esc(e.message)}</span>`;
        }
    };

    window.toggleApiKeyVisibility = function () {
        const input = document.getElementById('geminiApiKeyInput');
        if (!input) return;
        input.type = input.type === 'password' ? 'text' : 'password';
    };

})();
