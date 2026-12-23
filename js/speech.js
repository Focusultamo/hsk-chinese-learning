import { state, getActiveLesson } from "./state.js";

let speechQueueTimer = null;

export function stopSpeech() {
  if (speechQueueTimer) {
    clearTimeout(speechQueueTimer);
    speechQueueTimer = null;
  }
  try {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  } catch (_) {}
  document.querySelectorAll(".text-line.speaking").forEach((el) => el.classList.remove("speaking"));
}

export function speakZh(text, rateOverride, highlightSelector, onEnd) {
  stopSpeech();
  if (!text) return;
  if (highlightSelector) {
    const el = document.querySelector(highlightSelector);
    if (el) el.classList.add("speaking");
  }
  if (!("speechSynthesis" in window)) {
    if (onEnd) onEnd();
    return;
  }
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN";
    u.rate = rateOverride || state.audioSpeed || 0.95;
    const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    const zhVoice = voices.find((v) => /zh[-_]CN/i.test(v.lang)) || voices.find((v) => /^zh/i.test(v.lang));
    if (zhVoice) u.voice = zhVoice;
    const finish = () => {
      if (highlightSelector) {
        const el = document.querySelector(highlightSelector);
        if (el) el.classList.remove("speaking");
      }
      if (onEnd) onEnd();
    };
    u.onend = finish;
    u.onerror = finish;
    window.speechSynthesis.speak(u);
  } catch (_) {
    if (onEnd) onEnd();
  }
}

export function playLineBlock(blockKey) {
  const lesson = getActiveLesson();
  if (!lesson) return;
  let lines = [];
  if (blockKey === "reading") {
    lines = (lesson.contentSection && lesson.contentSection.reading && lesson.contentSection.reading.lines) || [];
  } else if (blockKey.startsWith("dlg-")) {
    const idx = parseInt(blockKey.slice(4), 10);
    lines = (lesson.dialogues[idx] && lesson.dialogues[idx].lines) || [];
  }
  let i = 0;
  function next() {
    if (i >= lines.length) { stopSpeech(); return; }
    const sel = `[data-line-id="${blockKey}-l${i}"]`;
    const text = lines[i].zh;
    i++;
    speakZh(text, state.audioSpeed, sel, () => {
      speechQueueTimer = setTimeout(next, 260);
    });
  }
  next();
}

export function speakCompare(baseChar, compoundChar) {
  stopSpeech();
  speakZh(baseChar, state.audioSpeed, null, () => {
    speechQueueTimer = setTimeout(() => speakZh(compoundChar, state.audioSpeed), 360);
  });
}
