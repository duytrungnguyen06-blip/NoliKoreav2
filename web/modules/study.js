/* KLA v4.1 study.js */
window._vocabPlayingAll = false;

function stopVocabPlayAll() {
  window._vocabPlayingAll = false;
  document.querySelectorAll("#studyContent .study-item.speaking-active").forEach((el) => {
    el.classList.remove("speaking-active");
  });
  const btn = $("btnVocabPlayAll");
  if (btn) {
    btn.classList.remove("active");
    btn.textContent = "▶ Nghe cả bài";
  }
}

function toggleVocabPlayAll() {
  if (window._vocabPlayingAll) {
    stopVocabPlayAll();
    window.KoreanVoice?.tts?.stop();
    return;
  }
  stopDialogueShadowing?.();
  const l = ctx ? lesson(ctx.sid, ctx.bid, ctx.lid) : null;
  const items = (l?.items || []).filter((it) => it && it.korean);
  if (!items.length || !window.KoreanVoice?.tts?.playSequential) return;

  const sequence = items.map((it, idx) => ({
    text: it.korean,
    voiceGender: idx % 2 === 0 ? "female" : "male",
  }));

  window._vocabPlayingAll = true;
  const btn = $("btnVocabPlayAll");
  if (btn) {
    btn.classList.add("active");
    btn.textContent = "⏹️ Dừng nghe";
  }

  window.KoreanVoice.tts.playSequential(
    sequence,
    (idx) => {
      document.querySelectorAll("#studyContent .study-item").forEach((el, i) => {
        const active = i === idx;
        el.classList.toggle("speaking-active", active);
        if (active) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    },
    () => stopVocabPlayAll(),
    { gapMs: 750 },
  );
}

function isStudyFavorite(korean, lid) {
  const list = Array.isArray(db?.favorites) ? db.favorites : [];
  const k = String(korean || "").trim();
  if (!k) return false;
  return list.some((f) => f && f.korean === k && (!lid || !f.lid || f.lid === lid));
}

function toggleStudyFavorite(idx, btnEl) {
  if (!ctx) return;
  const l = lesson(ctx.sid, ctx.bid, ctx.lid);
  const item = l?.items?.[idx];
  if (!item?.korean) return;
  db.favorites ||= [];
  const k = String(item.korean).trim();
  const matchIdx = db.favorites.findIndex(
    (f) => f && f.korean === k && (!f.lid || f.lid === ctx.lid),
  );
  let isFav;
  if (matchIdx >= 0) {
    db.favorites.splice(matchIdx, 1);
    isFav = false;
  } else {
    db.favorites.push({
      korean: k,
      vi: item.vi || "",
      sid: ctx.sid,
      bid: ctx.bid,
      lid: ctx.lid,
      addedAt: Date.now(),
    });
    isFav = true;
  }
  save();
  if (btnEl) {
    btnEl.classList.toggle("is-favorited", isFav);
    btnEl.textContent = isFav ? "⭐" : "☆";
    btnEl.setAttribute("aria-pressed", isFav ? "true" : "false");
    btnEl.title = isFav ? "Bỏ gắn sao" : "Gắn sao từ cần nhớ";
    btnEl.setAttribute("aria-label", btnEl.title);
  }
}

window._vocabShadowing = false;
window._vocabShadowMode = "echo";
window._vocabShadowLoop = false;
window._vocabShadowIdx = 0;

function stopVocabShadowing() {
  window._vocabShadowing = false;
  window.NoliShadowing?.stopRunner?.();
  $("inputVocabPanel")?.classList.remove("shadowing-active");
  $("studyContent")?.classList.remove("shadow-blind-korean");
  document.querySelectorAll("#studyContent .study-item.speaking-active").forEach((el) => {
    el.classList.remove("speaking-active");
  });
  const bar = $("vocabShadowBar");
  if (bar) {
    bar.classList.add("hidden");
    bar.innerHTML = "";
  }
  const btn = $("btnVocabShadow");
  if (btn) {
    btn.classList.remove("active");
    btn.textContent = "🔁 Shadowing";
  }
}

function renderVocabShadowBar(activeText = "") {
  const bar = $("vocabShadowBar");
  if (!bar || !window._vocabShadowing) return;
  const mode = window._vocabShadowMode || "echo";
  const loop = !!window._vocabShadowLoop;
  bar.classList.remove("hidden");
  bar.innerHTML = `
    <div class="shadow-bar-row">
      <div class="shadow-mode-pills">
        <button type="button" class="input-subpill ${mode === "echo" ? "active" : ""}" onclick="setVocabShadowMode('echo')">Echo (Có nghỉ)</button>
        <button type="button" class="input-subpill ${mode === "chase" ? "active" : ""}" onclick="setVocabShadowMode('chase')">Đuổi nhịp</button>
        <button type="button" class="input-subpill ${mode === "blind" ? "active" : ""}" onclick="setVocabShadowMode('blind')">Che chữ (Mù)</button>
      </div>
      <div class="shadow-action-pills">
        <button type="button" class="input-subpill ${loop ? "active" : ""}" onclick="toggleVocabShadowLoop()">🔁 Lặp câu</button>
        ${window.NoliShadowing?.isRecorderSupported?.() ? `<button type="button" class="input-subpill" onclick="recordVocabShadowItem()">🎤 Thu &amp; So</button>` : ""}
        <button type="button" class="input-subpill" onclick="stopVocabShadowing()">⏹️ Dừng</button>
      </div>
    </div>
    ${window.NoliShadowing.transport()}
    ${activeText && mode !== "blind" ? `<div class="shadow-active-caption">Đang nhại: <b>${esc(activeText)}</b></div>` : ""}
    <div class="hidden" id="vocabShadowCompare"></div>
  `;
}

function setVocabShadowMode(mode) {
  window._vocabShadowMode = mode;
  window.NoliShadowing?.setRunnerMode?.(mode);
  $("studyContent")?.classList.toggle("shadow-blind-korean", mode === "blind");
  const curIdx = window._vocabShadowIdx || 0;
  const l = ctx ? lesson(ctx.sid, ctx.bid, ctx.lid) : null;
  renderVocabShadowBar(l?.items?.[curIdx]?.korean || "");
}

function toggleVocabShadowLoop() {
  window._vocabShadowLoop = !window._vocabShadowLoop;
  window.NoliShadowing?.setRunnerLoopOne?.(window._vocabShadowLoop);
  const curIdx = window._vocabShadowIdx || 0;
  const l = ctx ? lesson(ctx.sid, ctx.bid, ctx.lid) : null;
  renderVocabShadowBar(l?.items?.[curIdx]?.korean || "");
}

function recordVocabShadowItem() {
  const l = ctx ? lesson(ctx.sid, ctx.bid, ctx.lid) : null;
  const idx = window._vocabShadowIdx || 0;
  const item = l?.items?.[idx];
  const slot = $("vocabShadowCompare");
  if (!item?.korean || !slot || !window.NoliShadowing?.mountInlineCompare) return;
  window.NoliShadowing.stopRunner();
  window.NoliShadowing.mountInlineCompare(slot, item.korean, {
    key: `vshad_${ctx?.lid || "cur"}_${idx}`,
    label: "Thu & So giọng câu này",
  });
}

function toggleVocabShadowing() {
  if (window._vocabShadowing) {
    stopVocabShadowing();
    return;
  }
  stopVocabPlayAll();
  stopDialogueShadowing?.();
  const l = ctx ? lesson(ctx.sid, ctx.bid, ctx.lid) : null;
  const items = (l?.items || []).filter((it) => it && it.korean);
  if (!items.length || !window.NoliShadowing?.startRunner) return;

  window._vocabShadowing = true;
  window._vocabShadowIdx = 0;
  $("inputVocabPanel")?.classList.add("shadowing-active");
  $("studyContent")?.classList.toggle("shadow-blind-korean", window._vocabShadowMode === "blind");
  const btn = $("btnVocabShadow");
  if (btn) {
    btn.classList.add("active");
    btn.textContent = "⏹️ Dừng Shadowing";
  }
  renderVocabShadowBar(items[0].korean);

  const seq = items.map((it, idx) => ({
    text: it.korean,
    voiceGender: idx % 2 === 0 ? "female" : "male",
  }));
  window.NoliShadowing.startRunner(seq, {
    mode: window._vocabShadowMode,
    loopOne: window._vocabShadowLoop,
    onProgress: (idx, entry) => {
      if (idx < 0) return;
      window._vocabShadowIdx = idx;
      document.querySelectorAll("#studyContent .study-item").forEach((el, i) => {
        const active = i === idx;
        el.classList.toggle("speaking-active", active);
        if (active) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      renderVocabShadowBar(entry?.text || "");
    },
    onDone: () => stopVocabShadowing(),
  });
}

document.addEventListener("click", (e) => {
  const favBtn = e.target.closest("[data-fav-item]");
  if (favBtn && ctx) {
    e.stopPropagation();
    toggleStudyFavorite(Number(favBtn.dataset.favItem), favBtn);
    return;
  }
  const pairBtn = e.target.closest("[data-pair-rec]");
  if (pairBtn) {
    e.stopPropagation();
    const idx = pairBtn.dataset.pairIdx;
    const box = document.getElementById(`pairCompare_${idx}`);
    if (box && window.NoliShadowing?.mountInlineCompare) {
      const wasOpen = !box.classList.contains("hidden") && box.dataset.opened === "1";
      if (wasOpen) {
        box.classList.add("hidden");
        box.dataset.opened = "0";
      } else {
        box.dataset.opened = "1";
        window.NoliShadowing.mountInlineCompare(box, pairBtn.dataset.pairRec, {
          key: `pair_${idx}`,
          label: "Thu cặp âm",
        });
      }
    }
  }
});

function openStudyModal(sid, bid, lid) {
  const l = lesson(sid, bid, lid);
  if (!l) return;

  StudySession.capture();
  stopVocabPlayAll();
  stopVocabShadowing();
  window.KoreanVoice?.tts?.stop();
  window.KoreanVoice?.stt?.stop();
  ctx = { sid, bid, lid };
  l.lastOpenedAt = Date.now();
  save();

  $("studyTitle").textContent = l.title;

  // Render items into studyContent
  const items = l.items || [];
  const titleEl = $("studyContentTitle");
  if (titleEl) {
    titleEl.textContent = items.length
      ? `Mẫu câu trọng tâm (${items.length} câu)`
      : "Mẫu câu trọng tâm";
  }
  let contentHtml = "";
  if (items.length === 0) {
    contentHtml =
      '<p class="text-muted">(Chưa có nội dung — hãy sửa bài học để thêm mục)</p>';
  } else {
    const extraDict = {};
    items.forEach((it) => {
      if (it.korean && it.vi) extraDict[it.korean] = it.vi;
    });

    items.forEach((item, i) => {
      const hasBracketPhonetic = item.vi && /\[([^\]]+)\]/.test(item.vi);
      const phoneticMatch = item.vi ? item.vi.match(/\[([^\]]+)\]/) : null;
      const isSingleNoun = !/\s/.test(item.korean.trim());
      const parts = window.KoreanAnatomy
        ? window.KoreanAnatomy.breakdown(item.korean, extraDict)
        : [];
      const showAnatomy = !isSingleNoun && parts.length > 1;
      const anatomyHtml = showAnatomy
        ? window.KoreanAnatomy.renderHtml(item.korean, extraDict)
        : "";
      const naturalChunk = isSingleNoun && window.KLALearning?.chunkFor
        ? window.KLALearning.chunkFor(item, l)
        : "";
      const cue = window.KLALearning?.conceptCue?.(item);
      const thinkMode = !!window.KLALearning?.isThinkKorean?.();
      const isFav = isStudyFavorite(item.korean, l.id);
      const sHint = window.NoliShadowing?.phoneticHint?.(item.korean, item.vi) || "";

      contentHtml += `
            <div class="study-item" id="studyItem_${i}">
                <div class="study-item-num">${i + 1}</div>
                <div class="study-item-body">
                    <div class="study-item-header">
                        <div class="study-item-title-cluster">
                            <span class="study-item-korean" onclick="this.classList.toggle('korean-peek')">${esc(item.korean)}</span>
                            ${cue?.visual ? `<span class="study-concept-visual" title="${esc(cue.koHint || '')}">${esc(cue.visual)}</span>` : ""}
                            ${hasBracketPhonetic ? `<button type="button" class="study-phonetic-badge" data-phonetic-word="${esc(item.korean)}" data-phonetic-tag="${esc(phoneticMatch[1])}" title="Chạm để xem quy tắc phát âm chuẩn SNU">[${esc(phoneticMatch[1])}]</button>` : ""}
                        </div>
                        <div class="study-item-actions">
                            <button type="button" class="study-action-btn subtle-fav-btn ${isFav ? "is-favorited" : ""}" data-fav-item="${i}" title="${isFav ? "Bỏ gắn sao" : "Gắn sao từ cần nhớ"}" aria-label="${isFav ? "Bỏ gắn sao" : "Gắn sao từ cần nhớ"}" aria-pressed="${isFav ? "true" : "false"}">${isFav ? "⭐" : "☆"}</button>
                            <button type="button" class="study-action-btn subtle-flag-btn" data-flag-item="${i}" title="Đánh dấu nội dung cần xem lại" aria-label="Đánh dấu nội dung cần xem lại">⚑</button>
                            <button type="button" class="study-action-btn" data-speak="${esc(item.korean)}" title="Nghe phát âm">🔊</button>
                            <button type="button" class="study-action-btn" data-practice="${esc(item.korean)}" data-feedback="speechFeedback_${i}" title="Luyện nói câu này (Micro)">🎙️</button>
                        </div>
                    </div>
                    ${sHint ? `<div class="study-shadow-phonetic">🔊 Cách bật âm tự nhiên: <b>${esc(sHint)}</b></div>` : ""}
                    ${cue?.koHint && thinkMode ? `<div class="concept-ko-cue">💡 ${esc(cue.koHint)}</div>` : ""}
                    ${naturalChunk ? `<div class="study-chunk-pill"><span>💬 <b>${esc(naturalChunk)}</b></span><button type="button" class="study-chunk-speak" data-speak="${esc(naturalChunk)}" title="Nghe cụm giao tiếp tự nhiên">🔊</button></div>` : ""}
                    ${anatomyHtml}
                    ${item.vi ? `<div class="study-item-vi ${thinkMode ? "think-vi-blur" : ""}" onclick="if(this.classList.contains('think-vi-blur'))this.classList.toggle('vi-peek')">${esc(item.vi)}</div>` : ""}
                    ${item.en ? `<div class="study-item-en hidden">${esc(item.en)}</div>` : ""}
                    <div class="speech-feedback" id="speechFeedback_${i}"></div>
                </div>
            </div>`;
    });
  }
  $("studyContent").innerHTML = contentHtml;

  // Render SNU 1A interactive Grammar cards & real-life Situations in Input sub-panels
  renderInputGrammarCards(l);
  renderInputSituations(l);
  updateInputSubPillCounts(l);
  setInputSubPanel("vocab");

  // Reset toggle buttons - Vietnamese translation active by default, Korean unblurred
  $("btnTransVi")?.classList.add("active");
  window.applyAnatomyState?.(!!window.anatomyEnabled);
  syncThinkKoreanUI?.();
  if ($("btnBlurKorean")) {
    $("btnBlurKorean").classList.remove("active");
    $("btnBlurKorean").textContent = "🙈 Che chữ";
  }
  $("studyContent")?.classList.remove("input-korean-blurred");

  // Notes
  const notesEl = $("studyNotesSection");
  if (l.notes) {
    const formattedNotes = formatStudyNotes(l.notes);
    notesEl.innerHTML = formattedNotes;
    notesEl.classList.toggle("notes-structured", formattedNotes.includes("notes-card"));
    notesEl.classList.remove("hidden");
  } else {
    notesEl.classList.remove("notes-structured");
    notesEl.classList.add("hidden");
  }

  // Reset tabs to Input
  document
    .querySelectorAll(".study-tab")
    .forEach((t) => t.classList.remove("active"));
  document
    .querySelectorAll(".study-content")
    .forEach((c) => c.classList.remove("active"));
  document
    .querySelector('.study-tab[data-tab="input"]')
    .classList.add("active");
  $("inputTab").classList.add("active");

  // Render Official Native CD Audio Player (SNU 1A)
  renderNativeAudioPanel(l.id);

  // Render Contextual Mini-Dialogue (Trục 1: Comprehensible Input)
  renderInputMiniDialogue(l);

  // Reset Study Progress Stepper to Step 1 (Input)
  updateStudyProgress("input");

  // Hidden exercise tabs are built only when visited.
  StudySession.prepare(l);

  // Reset rating
  $("reviewRating").classList.add("hidden");
  $("productionTab").classList.remove("completion-open");

  document.body.classList.add("in-study");
  const aiFab = document.getElementById("aiStudyBuddyFab");
  if (aiFab) aiFab.classList.add("visible");

  $("studyModal").classList.add("active");
  StudySession.restore(l);
}

function closeStudyModal() {
  stopVocabPlayAll();
  stopVocabShadowing();
  stopDialogueShadowing();
  StudySession.capture();
  window.KoreanVoice?.stt?.stop();
  if (window.KoreanVoice) window.KoreanVoice.stop();
  window.NoliShadowing?.cleanupAll?.();
  stopNativeAudio();
  document.body.classList.remove("in-study");
  const aiFab = document.getElementById("aiStudyBuddyFab");
  if (aiFab) aiFab.classList.remove("visible");

  $("studyModal").classList.remove("active");
  ctx = null;
  window.SeoulUI?.dashboard?.();
}

window.openStudyBuddyAI = function (options = {}) {
  const sid = (typeof ctx !== "undefined" && ctx?.sid) || (window.nav ? window.nav.sid : null);
  const bid = (typeof ctx !== "undefined" && ctx?.bid) || (window.nav ? window.nav.bid : null);
  const lid = (typeof ctx !== "undefined" && ctx?.lid) || null;

  let lessonObj = null;
  if (typeof lesson === "function" && sid && bid && lid) {
    lessonObj = lesson(sid, bid, lid);
  }

  if (window.KoreanAI) {
    window.KoreanAI.openBot("book", bid, "chat", lid);
    const scopeEl = document.getElementById("aiModalScope");
    if (scopeEl && lessonObj) {
      scopeEl.textContent = `Noli · ${lessonObj.title || "Hỗ trợ bài học"}`;
    }
    const promptText = typeof options === "string" ? options : (options && options.prompt ? options.prompt : "");
    if (promptText) {
      const input = document.getElementById("aiChatInput");
      if (input) {
        input.value = promptText;
        setTimeout(() => input.focus(), 250);
      }
    }
  } else {
    alert("Đang khởi động Noli...");
  }
};

// ─── Contextual Mini-Dialogue (Trục 1: Comprehensible Input) ───────
window._activeDiagIndex = window._activeDiagIndex || {};
window._dialogueSettings = window._dialogueSettings || {
  blurKorean: false,
  showVi: true,
  showAnatomy: false,
};

function switchInputDialogue(lid, idx) {
  stopDialogueShadowing();
  if (!window._activeDiagIndex) window._activeDiagIndex = {};
  window._activeDiagIndex[lid] = idx;

  // Smart default: If switching to Listening dialogue (lis1/lis2), default to blind listening!
  const richDialogues =
    (window.LESSON_DIALOGUES && window.LESSON_DIALOGUES[lid]) || null;
  if (richDialogues && richDialogues[idx]) {
    const diag = richDialogues[idx];
    if (diag.id && diag.id.startsWith("lis")) {
      window._dialogueSettings.blurKorean = true;
      window._dialogueSettings.showVi = false;
      window._dialogueSettings.showAnatomy = false;
    } else {
      window._dialogueSettings.blurKorean = false;
      window._dialogueSettings.showVi = true;
      window._dialogueSettings.showAnatomy = false;
    }
  }

  let l = ctx && ctx.lid === lid ? lesson(ctx.sid, ctx.bid, ctx.lid) : null;
  if (!l && db && db.stages) {
    for (const s of db.stages) {
      for (const b of s.books || []) {
        for (const item of b.lessons || []) {
          if (item.id === lid) {
            l = item;
            break;
          }
        }
        if (l) break;
      }
      if (l) break;
    }
  }
  if (l) {
    renderInputMiniDialogue(l);
    // Highlight matching track pill in nativeAudioPanel if present
    if (richDialogues && richDialogues[idx]) {
      const diag = richDialogues[idx];
      document.querySelectorAll(".native-track-btn").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-file") === diag.file);
      });
    }
  }
}

function toggleDialogueBlur(lid) {
  window._dialogueSettings.blurKorean = !window._dialogueSettings.blurKorean;
  const l = ctx && ctx.lid === lid ? lesson(ctx.sid, ctx.bid, ctx.lid) : null;
  if (l) renderInputMiniDialogue(l);
}

function toggleDialogueVi(lid) {
  window._dialogueSettings.showVi = !window._dialogueSettings.showVi;
  const l = ctx && ctx.lid === lid ? lesson(ctx.sid, ctx.bid, ctx.lid) : null;
  if (l) renderInputMiniDialogue(l);
}

function toggleDialogueAnatomy(lid) {
  window._dialogueSettings.showAnatomy = !window._dialogueSettings.showAnatomy;
  const l = ctx && ctx.lid === lid ? lesson(ctx.sid, ctx.bid, ctx.lid) : null;
  if (l) renderInputMiniDialogue(l);
}

function peekKoreanText(el) {
  if (el) el.classList.toggle("korean-peek");
}

window._dialogueShadowing = false;
window._dialogueImmersionPass = window._dialogueImmersionPass || {};

function findStudyLessonById(lid) {
  if (ctx && ctx.lid === lid) return lesson(ctx.sid, ctx.bid, ctx.lid);
  if (db && db.stages) {
    for (const s of db.stages) {
      for (const b of s.books || []) {
        const hit = (b.lessons || []).find((it) => it.id === lid);
        if (hit) return hit;
      }
    }
  }
  return null;
}

window._diagShadowMode = "echo";
window._diagShadowLoop = false;
window._diagShadowIdx = 0;

function stopDialogueShadowing() {
  window._dialogueShadowing = false;
  window.NoliShadowing?.stopRunner?.();
  document.querySelectorAll(".input-dialogue-bubble.is-speaking").forEach((el) => {
    el.classList.remove("is-speaking");
  });
  document.querySelector(".input-dialogue-card")?.classList.remove("shadowing-active");
  document.querySelector(".input-dialogue-body")?.classList.remove("shadow-blind-korean");
  const miniBar = document.getElementById("dialogueShadowMiniBar");
  if (miniBar) {
    miniBar.classList.add("hidden");
    miniBar.innerHTML = "";
  }
  const btn = document.getElementById("btnDialogueShadow");
  if (btn) {
    btn.classList.remove("active");
    btn.innerHTML = "<span>🔁 Shadowing</span>";
  }
}

function renderDialogueShadowBar(lid, activeText = "") {
  const bar = document.getElementById("dialogueShadowMiniBar");
  if (!bar || !window._dialogueShadowing) return;
  const mode = window._diagShadowMode || "echo";
  const loop = !!window._diagShadowLoop;
  bar.classList.remove("hidden");
  bar.innerHTML = `
    <div class="shadow-bar-row">
      <div class="shadow-mode-pills">
        <button type="button" class="input-subpill ${mode === "echo" ? "active" : ""}" onclick="setDiagShadowMode('${lid}','echo')">Echo</button>
        <button type="button" class="input-subpill ${mode === "chase" ? "active" : ""}" onclick="setDiagShadowMode('${lid}','chase')">Đuổi</button>
        <button type="button" class="input-subpill ${mode === "blind" ? "active" : ""}" onclick="setDiagShadowMode('${lid}','blind')">Che chữ</button>
      </div>
      <div class="shadow-action-pills">
        <button type="button" class="input-subpill ${loop ? "active" : ""}" onclick="toggleDiagShadowLoop('${lid}')">🔁 Lặp</button>
        ${window.NoliShadowing?.isRecorderSupported?.() ? `<button type="button" class="input-subpill" onclick="recordDiagShadowItem('${lid}')">🎤 Thu câu</button>` : ""}
      </div>
    </div>
    ${window.NoliShadowing.transport()}
    ${activeText && mode !== "blind" ? `<div class="shadow-active-caption">Đang nhại: <b>${esc(activeText)}</b></div>` : ""}
    <div class="hidden" id="diagShadowCompare"></div>
  `;
}

function setDiagShadowMode(lid, mode) {
  window._diagShadowMode = mode;
  window.NoliShadowing?.setRunnerMode?.(mode);
  document.querySelector(".input-dialogue-body")?.classList.toggle("shadow-blind-korean", mode === "blind");
  const richDialogues = (window.LESSON_DIALOGUES && window.LESSON_DIALOGUES[lid]) || null;
  const activeIdx = (window._activeDiagIndex && window._activeDiagIndex[lid]) || 0;
  const txt = richDialogues?.[activeIdx]?.lines?.[window._diagShadowIdx || 0]?.korean || "";
  renderDialogueShadowBar(lid, txt);
}

function toggleDiagShadowLoop(lid) {
  window._diagShadowLoop = !window._diagShadowLoop;
  window.NoliShadowing?.setRunnerLoopOne?.(window._diagShadowLoop);
  const richDialogues = (window.LESSON_DIALOGUES && window.LESSON_DIALOGUES[lid]) || null;
  const activeIdx = (window._activeDiagIndex && window._activeDiagIndex[lid]) || 0;
  const txt = richDialogues?.[activeIdx]?.lines?.[window._diagShadowIdx || 0]?.korean || "";
  renderDialogueShadowBar(lid, txt);
}

function recordDiagShadowItem(lid) {
  const richDialogues = (window.LESSON_DIALOGUES && window.LESSON_DIALOGUES[lid]) || null;
  const activeIdx = (window._activeDiagIndex && window._activeDiagIndex[lid]) || 0;
  const line = richDialogues?.[activeIdx]?.lines?.[window._diagShadowIdx || 0];
  const slot = document.getElementById("diagShadowCompare");
  if (!line?.korean || !slot || !window.NoliShadowing?.mountInlineCompare) return;
  window.NoliShadowing.stopRunner();
  window.NoliShadowing.mountInlineCompare(slot, line.korean, {
    key: `dshad_${lid}_${activeIdx}_${window._diagShadowIdx || 0}`,
    voiceGender: window.KoreanVoice?.resolveSpeakerGender?.(line.speaker) || "",
    label: "Thu & So giọng câu này",
  });
}

function cycleDialogueImmersionPass(lid) {
  stopDialogueShadowing();
  const cur = window._dialogueImmersionPass[lid] || 0;
  const next = (cur % 3) + 1;
  window._dialogueImmersionPass[lid] = next;
  if (next === 1) {
    window._dialogueSettings.blurKorean = true;
    window._dialogueSettings.showVi = true;
    window._dialogueSettings.showAnatomy = false;
  } else if (next === 2) {
    window._dialogueSettings.blurKorean = false;
    window._dialogueSettings.showVi = false;
    window._dialogueSettings.showAnatomy = false;
  } else {
    window._dialogueSettings.blurKorean = false;
    window._dialogueSettings.showVi = true;
    window._dialogueSettings.showAnatomy = false;
  }
  const l = findStudyLessonById(lid);
  if (l) renderInputMiniDialogue(l);
}

function toggleDialogueShadowing(lid) {
  if (window._dialogueShadowing) {
    stopDialogueShadowing();
    return;
  }
  stopVocabShadowing();
  stopVocabPlayAll();
  const l = findStudyLessonById(lid);
  if (!l) return;
  const richDialogues = (window.LESSON_DIALOGUES && window.LESSON_DIALOGUES[l.id]) || null;
  const activeIdx = (window._activeDiagIndex && window._activeDiagIndex[l.id]) || 0;
  const lines = (richDialogues?.[activeIdx]?.lines || [])
    .filter((d) => d && d.korean)
    .map((d) => ({
      text: d.korean,
      voiceGender: window.KoreanVoice?.resolveSpeakerGender?.(d.speaker) || undefined,
    }));
  if (!lines.length || !window.NoliShadowing?.startRunner) return;

  window._dialogueShadowing = true;
  window._diagShadowIdx = 0;
  document.querySelector(".input-dialogue-card")?.classList.add("shadowing-active");
  document.querySelector(".input-dialogue-body")?.classList.toggle("shadow-blind-korean", window._diagShadowMode === "blind");
  const btn = document.getElementById("btnDialogueShadow");
  if (btn) {
    btn.classList.add("active");
    btn.innerHTML = "<span>⏹️ Dừng</span>";
  }
  renderDialogueShadowBar(l.id, lines[0].text);

  window.NoliShadowing.startRunner(lines, {
    mode: window._diagShadowMode,
    loopOne: window._diagShadowLoop,
    onProgress: (idx, entry) => {
      if (idx < 0) return;
      window._diagShadowIdx = idx;
      document.querySelectorAll(".input-dialogue-bubble").forEach((el, i) => {
        el.classList.toggle("is-speaking", i === idx);
      });
      renderDialogueShadowBar(l.id, entry?.text || "");
    },
    onDone: () => stopDialogueShadowing(),
  });
}

function getDialogueQuizItems(lid) {
  const qs = [];
  const qas = window.KLALearning?.koreanQAs ? window.KLALearning.koreanQAs(lid) : [];
  qas.slice(0, 3).forEach((qa) => {
    const opts = [qa.a, ...(qa.pool || [])].slice(0, 4);
    opts.sort((a, b) => a.localeCompare(b));
    qs.push({ promptKo: qa.q, hintVi: "Nghe câu hỏi và chọn câu đáp tự nhiên nhất:", correct: qa.a, options: opts });
  });
  return qs;
}

function toggleDialogueMiniQuiz(lid) {
  const box = document.getElementById(`dialogueMiniQuiz_${lid}`);
  const btn = document.getElementById("btnDialogueQuiz");
  if (!box) return;
  const hidden = box.classList.toggle("hidden");
  if (btn) btn.classList.toggle("active", !hidden);
  if (hidden) return;

  const qs = getDialogueQuizItems(lid);
  if (!qs.length) {
    box.innerHTML = `<p class="text-muted">Chưa có câu hỏi nghe hiểu cho bài này.</p>`;
    return;
  }
  box.innerHTML = `
    <div class="mini-quiz-head">
      <span>🎯 Kiểm tra tai nghe nhanh (0% tiếng Việt)</span>
      <button type="button" class="study-action-btn sm" onclick="toggleDialogueMiniQuiz('${lid}')" title="Thu gọn">✕</button>
    </div>
    ${qs.map((q, qi) => `
      <div class="mini-quiz-q" id="miniQuizQ_${lid}_${qi}">
        <div class="mini-quiz-prompt">
          <span class="mini-quiz-num">${qi + 1}.</span>
          <button type="button" class="btn btn-primary btn-sm" data-speak="${esc(q.promptKo)}">🔊 Nghe câu hỏi</button>
          <span class="mini-quiz-text think-vi-blur" onclick="this.classList.toggle('vi-peek')" title="Chạm để xem chữ Hangul">${esc(q.promptKo)}</span>
        </div>
        <div class="mini-quiz-opts">
          ${q.options.map((opt, oi) => `<button type="button" class="mini-quiz-opt" onclick="answerDialogueQuiz('${lid}', ${qi}, ${oi}, this)">${esc(opt)}</button>`).join("")}
        </div>
        <div class="mini-quiz-fb" id="miniQuizFb_${lid}_${qi}"></div>
      </div>`).join("")}`;
}

function answerDialogueQuiz(lid, qIdx, optIdx, btnEl) {
  const qs = getDialogueQuizItems(lid);
  const q = qs[qIdx];
  const wrap = document.getElementById(`miniQuizQ_${lid}_${qIdx}`);
  const fb = document.getElementById(`miniQuizFb_${lid}_${qIdx}`);
  if (!q || !wrap || !fb) return;
  const chosen = q.options[optIdx];
  const ok = chosen === q.correct;
  wrap.querySelectorAll(".mini-quiz-opt").forEach((b, i) => {
    b.disabled = true;
    b.classList.toggle("correct", q.options[i] === q.correct);
    if (i === optIdx && !ok) b.classList.add("wrong");
  });
  wrap.querySelector(".mini-quiz-text")?.classList.add("vi-peek");
  fb.textContent = ok ? "🎉 정확해요! Nghe chuẩn rồi! (+5 XP)" : `💡 모범 대답: ${q.correct}`;
  fb.className = `mini-quiz-fb ${ok ? "ok" : "err"}`;
  if (ok) window.NoliXP?.add?.(5, "Nghe hiểu hội thoại");
}

if (typeof window !== "undefined") {
  window.stopDialogueShadowing = stopDialogueShadowing;
  window.cycleDialogueImmersionPass = cycleDialogueImmersionPass;
  window.toggleDialogueShadowing = toggleDialogueShadowing;
  window.toggleDialogueMiniQuiz = toggleDialogueMiniQuiz;
  window.answerDialogueQuiz = answerDialogueQuiz;
}

function renderInputMiniDialogue(l) {
  const box = $("inputDialogueShowcase");
  if (!box) return;
  const emptyEl = $("inputDialogueEmpty");
  const hasDialogueSource = Boolean(
    (window.LESSON_DIALOGUES && window.LESSON_DIALOGUES[l.id]?.length) ||
      window.AUDIO_MAP?.[l.id]?.tracks?.length ||
      (l.situations || "").includes("|") ||
      (l.items || []).some((it) => it.korean && it.vi),
  );
  if (emptyEl) emptyEl.classList.toggle("hidden", hasDialogueSource);

  // Check if authentic textbook dialogue exists in LESSON_DIALOGUES
  const richDialogues =
    (window.LESSON_DIALOGUES && window.LESSON_DIALOGUES[l.id]) || null;

  if (richDialogues && richDialogues.length > 0) {
    const activeIdx =
      window._activeDiagIndex && window._activeDiagIndex[l.id]
        ? window._activeDiagIndex[l.id]
        : 0;
    const activeDiag = richDialogues[activeIdx] || richDialogues[0];

    box.classList.remove("hidden");

    let html = `
            <div class="input-dialogue-card">
        `;

    // Render clean tab selector
    if (richDialogues.length > 1) {
      html += `
                <div class="action-row-38 input-dialogue-tabs">
                    ${richDialogues
                      .map(
                        (d, i) => `
                        <button type="button" class="compact-text-39 btn btn-sm ${i === activeIdx ? "btn-primary" : "btn-secondary"} input-dialogue-tab-btn" onclick="switchInputDialogue('${l.id}', ${i})">
                            ${esc(d.shortTitle || d.title)}
                        </button>
                    `,
                      )
                      .join("")}
                </div>
            `;
    }

    // Clean Header: Clean Title + 1 Context Sentence + Action Buttons
    html += `
                <div class="action-row-40 input-dialogue-header">
                    <div>
                        <div class="input-dialogue-badge">💬 ${esc(activeDiag.title)}</div>
                        <div class="input-dialogue-sub">${esc(activeDiag.context || activeDiag.sub || "")}</div>
                    </div>
                    <div class="action-row-41">
                        ${
                          activeDiag.track && activeDiag.file
                            ? `
                            <button type="button" class="compact-text-42 btn btn-secondary btn-sm" data-file="${esc(activeDiag.file)}" data-label="${esc(activeDiag.shortTitle || activeDiag.title)}" data-desc="${esc(activeDiag.context || activeDiag.title)}" onclick="selectAndPlayNativeTrack(this.dataset.file, this.dataset.label, this.dataset.desc)" title="Phát audio CD gốc chuẩn xác">
                                <span>▶ Nghe CD</span>
                            </button>
                        `
                            : ""
                        }
                        <button type="button" class="compact-text-43 btn btn-primary btn-sm" onclick="openRolePlayModal('${l.id}', ${activeIdx})" title="Luyện đóng vai đối thoại cùng AI">
                            <span>🎭 Luyện đóng vai</span>
                        </button>
                    </div>
                </div>

                <!-- Blind Listening & Dialogue Controls Bar -->
                <div class="dialogue-controls-bar">
                    <div class="dialogue-tool-group">
                        <button type="button" class="dialogue-tool-btn ${!window._dialogueSettings.blurKorean ? "active" : ""}" onclick="toggleDialogueBlur('${l.id}')" title="Ẩn/Hiện chữ tiếng Hàn để luyện nghe">
                            <span>👁️ ${window._dialogueSettings.blurKorean ? "Hiện chữ" : "Che chữ"}</span>
                        </button>
                        <button type="button" class="dialogue-tool-btn ${window._dialogueSettings.showVi ? "active" : ""}" onclick="toggleDialogueVi('${l.id}')" title="Bật/Tắt bản dịch tiếng Việt">
                            <span>🇻🇳 Dịch</span>
                        </button>
                        <button type="button" class="dialogue-tool-btn" id="btnDialogueQuiz" onclick="toggleDialogueMiniQuiz('${l.id}')" title="Kiểm tra nhanh khả năng nghe hiểu 3 câu">
                            <span>🎯 Nghe hiểu</span>
                        </button>
                        <button type="button" class="dialogue-tool-btn ${window._dialogueShadowing ? "active" : ""}" id="btnDialogueShadow" onclick="toggleDialogueShadowing('${l.id}')" title="Shadowing thích ứng độ dài câu &amp; thu so giọng">
                            <span>${window._dialogueShadowing ? "⏹️ Dừng" : "🔁 Shadowing"}</span>
                        </button>
                        <details class="dialogue-tools-drawer">
                            <summary class="dialogue-tool-btn">⚙️ Thêm</summary>
                            <div class="dialogue-drawer-pills">
                                <button type="button" class="dialogue-tool-btn ${window._dialogueSettings.showAnatomy ? "active" : ""}" onclick="toggleDialogueAnatomy('${l.id}')" title="Bật/Tắt phân tích cấu trúc ngữ pháp">
                                    <span>🧩 Cấu trúc</span>
                                </button>
                                <button type="button" class="dialogue-tool-btn ${window._dialogueImmersionPass[l.id] ? "active" : ""}" onclick="cycleDialogueImmersionPass('${l.id}')" title="Chuyển nhanh 3 lượt nghe tự nhiên: Bối cảnh → Khớp chữ → Toàn văn">
                                    <span>🌊 Tắm 3 lượt${window._dialogueImmersionPass[l.id] ? ` (${window._dialogueImmersionPass[l.id]}/3)` : ""}</span>
                                </button>
                            </div>
                        </details>
                    </div>
                    ${
                      window._dialogueImmersionPass[l.id] === 1
                        ? `<small class="compact-text-44">🎧 Lượt 1/3: Nghe làm quen ngữ điệu theo bối cảnh Việt (chạm chữ nếu muốn xem)</small>`
                        : window._dialogueImmersionPass[l.id] === 2
                          ? `<small class="compact-text-44">👀 Lượt 2/3: Đối chiếu trực tiếp âm thanh với chữ Hangul</small>`
                          : window._dialogueSettings.blurKorean
                            ? `<small class="compact-text-44">💡 Nhấn vào câu thoại để hé lộ chữ</small>`
                            : ""
                    }
                </div>
                <div class="shadow-studio-bar hidden" id="dialogueShadowMiniBar"></div>

                <div class="input-dialogue-body">
        `;

    const isBlur = !!window._dialogueSettings.blurKorean;
    const showVi = !!window._dialogueSettings.showVi;
    const showAnatomy = !!window._dialogueSettings.showAnatomy;

    (activeDiag.lines || []).forEach((d, idx) => {
      const korSafe = esc(d.korean);
      const spkGender = window.KoreanVoice?.resolveSpeakerGender?.(d.speaker) || "";
      const sHint = window.NoliShadowing?.phoneticHint?.(d.korean, d.vi) || "";
      html += `
                <div class="input-dialogue-bubble ${d.role || "speaker-a"}">
                    <div class="dialogue-avatar">${d.avatar || "🗣️"}</div>
                    <div class="dialogue-msg-content">
                        <div class="dialogue-speaker-name">${esc(d.speaker)}</div>
                        <div class="dialogue-korean-text" lang="ko">
                            <span class="${isBlur ? "korean-blurred" : ""}" onclick="peekKoreanText(this)" title="${isBlur ? "Bấm để xem chữ" : ""}">${esc(d.korean)}</span>
                            <div class="dialogue-actions">
                                <button type="button" class="study-action-btn" data-speak="${korSafe}"${spkGender ? ` data-voice-gender="${spkGender}"` : ""} title="Nghe phát âm chuẩn">🔊</button>
                                <button type="button" class="study-action-btn" data-practice="${korSafe}" data-feedback="diagFeedback_${idx}" title="Luyện nói theo câu này">🎙️</button>
                            </div>
                        </div>
                        ${sHint ? `<div class="study-shadow-phonetic">🔊 Cách bật âm: <b>${esc(sHint)}</b></div>` : ""}
                        ${showAnatomy && window.KoreanAnatomy ? window.KoreanAnatomy.renderHtml(d.korean, {}, true) : ""}
                        <div class="dialogue-vi-text ${showVi ? "" : "hidden"}">${esc(d.vi)}</div>
                        <div class="speech-feedback" id="diagFeedback_${idx}"></div>
                    </div>
                </div>
            `;
    });

    html += `
                </div>
                <div class="dialogue-mini-quiz hidden" id="dialogueMiniQuiz_${l.id}"></div>
            </div>
        `;

    box.innerHTML = html;
    return;
  }
  const items = (l.items || []).filter((it) => it.korean && it.vi);
  let dialogues = [];

  // Parse situations if provided
  if (l.situations) {
    const lines = l.situations.split("\n").filter(Boolean);
    lines.forEach((line, idx) => {
      const parts = line.split("|");
      const prompt = (parts[0] || "").trim();
      const sample = (parts[1] || "").trim();
      if (prompt && sample) {
        dialogues.push({
          speaker: idx % 2 === 0 ? "민수 (Min-soo)" : "지수 (Ji-soo)",
          avatar: idx % 2 === 0 ? "🇰🇷" : "🙋‍♀️",
          korean: sample,
          vi: prompt,
          role: idx % 2 === 0 ? "speaker-a" : "speaker-b",
        });
      }
    });
  }

  // Auto-synthesize natural dialogue if none provided
  if (dialogues.length === 0 && items.length > 0) {
    const slice = items.slice(0, 4);
    slice.forEach((it, idx) => {
      dialogues.push({
        speaker: idx % 2 === 0 ? "민수 (Min-soo)" : "지수 (Ji-soo)",
        avatar: idx % 2 === 0 ? "🇰🇷" : "🙋‍♀️",
        korean: it.korean,
        vi: it.vi,
        role: idx % 2 === 0 ? "speaker-a" : "speaker-b",
      });
    });
  }

  if (dialogues.length === 0) {
    box.innerHTML = "";
    box.classList.add("hidden");
    return;
  }

  box.classList.remove("hidden");
  const audioData = window.AUDIO_MAP && window.AUDIO_MAP[l.id];
  const speakingTrack = audioData?.tracks?.find((t) => t.type === "speaking");

  let html = `
        <div class="input-dialogue-card">
            <div class="action-row-40 input-dialogue-header">
                <div>
                    <div class="input-dialogue-badge">💬 Hội thoại theo bài</div>
                    <div class="input-dialogue-sub">Nghe & đọc câu trọn vẹn trong ngữ cảnh tự nhiên</div>
                </div>
                ${speakingTrack ? `<button type="button" class="compact-text-42 btn btn-secondary btn-sm" data-file="${esc(speakingTrack.file)}" data-label="${esc(speakingTrack.label)}" data-desc="${esc(speakingTrack.desc)}" onclick="selectAndPlayNativeTrack(this.dataset.file, this.dataset.label, this.dataset.desc)"><span>🎧 Nghe Audio CD</span> <small>(Trk ${speakingTrack.track})</small></button>` : ""}
            </div>
            <div class="input-dialogue-body">
    `;

  dialogues.forEach((d, idx) => {
    const korSafe = esc(d.korean);
    html += `
            <div class="input-dialogue-bubble ${d.role}">
                <div class="dialogue-avatar">${d.avatar}</div>
                <div class="dialogue-msg-content">
                    <div class="dialogue-speaker-name">${esc(d.speaker)}</div>
                    <div class="dialogue-korean-text" lang="ko">
                        <span>${esc(d.korean)}</span>
                        <div class="dialogue-actions">
                            <button type="button" class="study-action-btn" data-speak="${korSafe}" title="Nghe phát âm">🔊</button>
                            <button type="button" class="study-action-btn" data-practice="${korSafe}" data-feedback="diagFeedback_${idx}" title="Luyện nói theo câu này">🎙️</button>
                        </div>
                    </div>
                    ${window._dialogueSettings?.showAnatomy && window.KoreanAnatomy ? window.KoreanAnatomy.renderHtml(d.korean, {}, true) : ""}
                    <div class="dialogue-vi-text">${esc(d.vi)}</div>
                    <div class="speech-feedback" id="diagFeedback_${idx}"></div>
                </div>
            </div>
        `;
  });

  html += `
            </div>
        </div>
    `;

  box.innerHTML = html;
}

function toggleTranslation() {
  const btn = $("btnTransVi");
  if (!btn) return;
  const isShowing = btn.classList.contains("active");

  document.querySelectorAll(".study-item-vi").forEach((el) => {
    el.classList.toggle("hidden", isShowing);
  });
  btn.classList.toggle("active", !isShowing);
}

function toggleInputBlur() {
  const box = $("studyContent");
  const btn = $("btnBlurKorean");
  if (!box || !btn) return;
  const nextBlur = box.classList.toggle("input-korean-blurred");
  btn.classList.toggle("active", nextBlur);
  btn.textContent = nextBlur ? "👁️ Hiện chữ" : "🙈 Che chữ";
  box.querySelectorAll(".study-item-korean").forEach((el) => {
    el.classList.remove("korean-peek");
    el.title = nextBlur ? "Chạm để hé lộ chữ tiếng Hàn" : "";
  });
}

function setInputSubPanel(panelName) {
  const panels = {
    vocab: $("inputVocabPanel"),
    dialogue: $("inputDialoguePanel"),
    grammar: $("inputGrammarPanel"),
    situations: $("inputSituationsPanel"),
  };
  Object.entries(panels).forEach(([key, el]) => {
    if (el) el.classList.toggle("hidden", key !== panelName);
  });
  document.querySelectorAll("#inputSubPills .input-subpill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.inputPanel === panelName);
  });
  if (panelName !== "dialogue") {
    stopDialogueShadowing();
  }
  if (panelName !== "vocab") {
    stopVocabPlayAll();
    stopVocabShadowing();
  }
  window.NoliShadowing?.stopPlayback?.();
  window.NoliShadowing?.stopRecording?.();
  window.checkFloatingAudioVisibility?.();
}

function updateInputSubPillCounts(l) {
  const meta = window.KLALearning?.lessonMeta?.(l.id);
  const sitCount = (l.situations || "").split("\n").filter((x) => x.includes("|")).length;
  const diagCount =
    (window.LESSON_DIALOGUES && window.LESSON_DIALOGUES[l.id]?.length) ||
    window.AUDIO_MAP?.[l.id]?.tracks?.length ||
    0;
  const vBtn = $("subPillVocab");
  const dBtn = $("subPillDialogue");
  const gBtn = $("subPillGrammar");
  const sBtn = $("subPillSituations");
  if (vBtn) vBtn.textContent = `📖 Từ vựng (${(l.items || []).length})`;
  if (dBtn) dBtn.textContent = diagCount ? `🎧 Hội thoại CD (${diagCount})` : "🎧 Hội thoại CD";
  if (gBtn) gBtn.textContent = `📐 Ngữ pháp${meta?.grammar?.length ? ` (${meta.grammar.length})` : ""}`;
  if (sBtn) sBtn.textContent = `🎭 Tình huống (${sitCount})`;
}

function renderInputGrammarCards(l) {
  const box = $("inputGrammarCards");
  if (!box) return;
  const meta = window.KLALearning?.lessonMeta?.(l.id);
  if (!meta?.grammar?.length) {
    box.innerHTML = `<p class="text-muted">Xem phần ghi chú ngữ pháp của bài học bên dưới.</p>`;
    return;
  }
  const grammarHtml = meta.grammar
    .map(
      (g, idx) => `
      <div class="input-grammar-card">
        <div class="grammar-card-head">
          <span class="grammar-num-badge">Mẫu ${idx + 1}</span>
          <div class="grammar-pattern-title" lang="ko">${esc(g.pattern)}</div>
        </div>
        <h4 class="label91">Cách dùng</h4><div class="grammar-rule-text">${esc(g.rule)}</div>
        <details class="examples91" open><summary>Ví dụ</summary><div class="grammar-examples-list">
          ${(g.examples || [])
            .map(
              (ex) => `
              <div class="grammar-example-row">
                <div class="grammar-ex-top">
                  <span class="grammar-ex-ko">${esc(ex.ko)}</span>
                  <button type="button" class="study-action-btn" data-speak="${esc(ex.ko)}" title="Nghe phát âm mẫu">🔊</button>
                </div>
                ${window.KoreanAnatomy && /\s/.test(ex.ko) ? window.KoreanAnatomy.renderHtml(ex.ko, {}, true) : ""}
                <div class="grammar-ex-vi">${esc(ex.vi)}</div>
              </div>`,
            )
            .join("")}
        </div></details>
        ${g.contrast ? `<div class="grammar-contrast-note"><b>Dễ nhầm</b><br> ${esc(g.contrast)}</div>` : ""}
      </div>`,
    )
    .join("");

  const pairsHtml = meta.minimalPairs?.length
    ? `
      <div class="input-minimal-pairs-card">
        <div class="grammar-card-head">
          <span class="grammar-num-badge">Cảm thụ ngầm</span>
          <div class="grammar-pattern-title">🎧 Nghe phân biệt 2 giây (Cặp đối chiếu tối thiểu)</div>
        </div>
        <div class="minimal-pairs-list">
          ${meta.minimalPairs
            .map(
              (pair, pairIdx) => `
              <div class="minimal-pair-row">
                <div class="minimal-pair-tag">${esc(pair.tag)}</div>
                <div class="minimal-pair-sentences">
                  <button type="button" class="minimal-pair-chip" data-speak="${esc(pair.a)}" title="Nghe câu A">${esc(pair.a)} 🔊</button>
                  <span class="minimal-pair-vs">↔</span>
                  <button type="button" class="minimal-pair-chip" data-speak="${esc(pair.b)}" title="Nghe câu B">${esc(pair.b)} 🔊</button>
                  <button type="button" class="btn btn-secondary btn-sm minimal-pair-play" data-speak-pair="${esc(pair.a + '||' + pair.b)}" title="Nghe lần lượt cả 2 câu để tai tự phân biệt">🔊 Nghe cặp</button>
                  ${window.NoliShadowing?.isRecorderSupported?.() ? `<button type="button" class="btn btn-secondary btn-sm minimal-pair-rec" data-pair-rec="${esc(pair.a + ' ' + pair.b)}" data-pair-idx="${pairIdx}" title="Tự thu &amp; so giọng đọc cặp đối chiếu này">🎤 Tự thu cặp</button>` : ""}
                </div>
                <div class="minimal-pair-compare hidden" id="pairCompare_${pairIdx}"></div>
              </div>`,
            )
            .join("")}
        </div>
      </div>`
    : "";

  box.innerHTML = grammarHtml + pairsHtml;
}

function renderInputSituations(l) {
  const box = $("inputSituationsList");
  const titleEl = $("inputSituationsTitle");
  if (!box) return;
  const rows = (l.situations || "")
    .split("\n")
    .map((x) => x.trim())
    .filter((x) => x.includes("|"));
  if (titleEl) {
    titleEl.textContent = `💬 Tình huống giao tiếp thực tế (${rows.length} mẫu)`;
  }
  if (!rows.length) {
    box.innerHTML = `<p class="text-muted">Chưa có tình huống thực tế cho bài này.</p>`;
    return;
  }
  const thinkMode = !!window.KLALearning?.isThinkKorean?.();
  box.innerHTML = rows
    .map((line, idx) => {
      const [viPrompt, sampleKo] = line.split("|").map((x) => (x || "").trim());
      const cue = window.KLALearning?.conceptCue?.(sampleKo);
      return `
        <div class="input-situation-card">
          <div class="situation-card-meta">
            <span class="situation-num-pill">#${idx + 1}</span>
            ${cue?.visual ? `<span class="study-concept-visual">${esc(cue.visual)}</span>` : ""}
            <span class="situation-prompt-vi ${thinkMode ? "think-vi-blur" : ""}" ${thinkMode ? 'onclick="this.classList.toggle(\'vi-peek\')" title="Chạm để xem tình huống tiếng Việt"' : ""}>${esc(viPrompt)}</span>
          </div>
          <div class="situation-card-ko-row">
            <span class="situation-ko-text">${esc(sampleKo)}</span>
            <div class="situation-card-actions">
              <button type="button" class="study-action-btn" data-speak="${esc(sampleKo)}" title="Nghe phát âm tình huống">🔊</button>
              <button type="button" class="study-action-btn" data-practice="${esc(sampleKo)}" data-feedback="sitFeedback_${idx}" title="Luyện nói theo tình huống">🎙️</button>
            </div>
          </div>
          ${window.KoreanAnatomy && /\s/.test(sampleKo) ? window.KoreanAnatomy.renderHtml(sampleKo, {}, true) : ""}
          <div class="speech-feedback" id="sitFeedback_${idx}"></div>
        </div>`;
    })
    .join("");
}

function syncThinkKoreanUI() {
  const on = !!window.KLALearning?.isThinkKorean?.();
  if (document.body) document.body.classList.toggle("think-korean-mode", on);
  const btn = $("btnThinkKorean");
  if (btn) {
    btn.classList.toggle("active", on);
    btn.textContent = on ? "🧠 Đang nghĩ tiếng Hàn" : "🧠 Nghĩ tiếng Hàn";
  }
}

function toggleThinkKorean() {
  if (!window.KLALearning?.setThinkKorean) return;
  const next = !window.KLALearning.isThinkKorean();
  window.KLALearning.setThinkKorean(next);
  syncThinkKoreanUI();
  if (ctx) {
    const l = lesson(ctx.sid, ctx.bid, ctx.lid);
    if (l) {
      renderInputSituations(l);
      document.querySelectorAll("#studyContent .study-item-vi").forEach((el) => {
        el.classList.toggle("think-vi-blur", next);
        if (!next) el.classList.remove("vi-peek");
      });
    }
  }
}

if (typeof window !== "undefined") {
  window.setInputSubPanel = setInputSubPanel;
  window.toggleThinkKorean = toggleThinkKorean;
  window.syncThinkKoreanUI = syncThinkKoreanUI;
  window.stopVocabPlayAll = stopVocabPlayAll;
  window.toggleVocabPlayAll = toggleVocabPlayAll;
  window.stopVocabShadowing = stopVocabShadowing;
  window.toggleVocabShadowing = toggleVocabShadowing;
  window.setVocabShadowMode = setVocabShadowMode;
  window.toggleVocabShadowLoop = toggleVocabShadowLoop;
  window.recordVocabShadowItem = recordVocabShadowItem;
  window.setDiagShadowMode = setDiagShadowMode;
  window.toggleDiagShadowLoop = toggleDiagShadowLoop;
  window.recordDiagShadowItem = recordDiagShadowItem;
}

// ═══════════════════════════════════════════════════
//  RECALL EXERCISES — Multi-variation Active Recall
// ═══════════════════════════════════════════════════

function renderRecall(l) {
  if (window.KoreanRecall) {
    window.KoreanRecall.buildExercises(l, db);
    window.KoreanRecall.render("recallExercises");
  }
}

// ═══════════════════════════════════════════════════
//  PRODUCTION EXERCISES — Dialogue & Smart Evaluation
// ═══════════════════════════════════════════════════

function renderProduction(l) {
  if (window.KoreanProduction) {
    window.KoreanProduction.buildExercises(l, db);
    window.KoreanProduction.render("productionExercises");
  }
}
