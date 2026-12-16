/* Delegated actions keep user strings out of inline JavaScript. */

document.addEventListener("click", (e) => {
  const quickCd = e.target.closest("[data-quick-cd]");
  if (quickCd) {
    e.stopPropagation();
    const [sid, bid, lid] = quickCd.dataset.quickCd.split("|");
    openStudyModal(sid, bid, lid);
    window.setInputSubPanel?.("dialogue");
    const firstTrack = window.AUDIO_MAP?.[lid]?.tracks?.[0];
    if (firstTrack && typeof selectAndPlayNativeTrack === "function") {
      selectAndPlayNativeTrack(firstTrack.file, firstTrack.label, firstTrack.desc);
    }
    return;
  }
  const quickStream = e.target.closest("[data-quick-stream]");
  if (quickStream) {
    e.stopPropagation();
    window.NoliInfiniteStream?.open({ lessonId: quickStream.dataset.quickStream });
    return;
  }
  const speakPairBtn = e.target.closest("[data-speak-pair]");
  if (speakPairBtn) {
    e.stopPropagation();
    const pair = String(speakPairBtn.dataset.speakPair || "").split("||").map((s) => s.trim()).filter(Boolean);
    if (pair.length && window.KoreanVoice?.tts?.playSequential) {
      window.KoreanVoice.tts.playSequential(pair, null, null, { gapMs: 700 });
    }
    return;
  }
  const phoneticBtn = e.target.closest("[data-phonetic-word]");
  if (phoneticBtn) {
    e.stopPropagation();
    const body = phoneticBtn.closest(".study-item-body");
    if (!body) return;
    let tip = body.querySelector(".study-phonetic-explain");
    if (tip) {
      tip.remove();
      phoneticBtn.classList.remove("active");
      return;
    }
    const info = window.KLALearning?.explainPhonetic?.(
      phoneticBtn.dataset.phoneticWord,
      phoneticBtn.dataset.phoneticTag,
    );
    if (!info) return;
    tip = document.createElement("div");
    tip.className = "study-phonetic-explain";
    const strong = document.createElement("strong");
    strong.textContent = info.rule + ": ";
    const span = document.createElement("span");
    span.textContent = info.detail;
    tip.append(strong, span);
    const header = body.querySelector(".study-item-header");
    if (header) header.insertAdjacentElement("afterend", tip);
    else body.prepend(tip);
    phoneticBtn.classList.add("active");
    return;
  }
  const target = e.target.closest(
    "[data-study],[data-speak],[data-practice],[data-choice]",
  );
  if (!target) return;
  if (target.dataset.choice) {
    KoreanRecall.checkChoice(target.dataset.choice, target.dataset.val, target);
    return;
  }
  if (target.dataset.study) {
    const [sid, bid, lid] = target.dataset.study.split("|");
    if (e.target.closest("button")) return;
    openStudyModal(sid, bid, lid);
  } else if (target.dataset.speak !== undefined) {
    const text = target.dataset.speak;
    const gender = target.dataset.voiceGender || undefined;
    const opts = {};
    if (gender) opts.voiceGender = gender;
    KoreanVoice.speak(text, opts);
  } else
    KoreanVoice.practiceSentence(
      target.dataset.practice,
      target,
      target.dataset.feedback,
    );
});
document.addEventListener("keydown", (e) => {
  if (["Enter", " "].includes(e.key) && e.target.matches("[data-study]")) {
    e.preventDefault();
    e.target.click();
  }
});
