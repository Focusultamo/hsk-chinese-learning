import { state } from "./state.js";

export function esc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function stripTones(str) {
  return String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function detectTone(syllable) {
  if (/[āēīōūǖĀĒĪŌŪǕ]/.test(syllable)) return 1;
  if (/[áéíóúǘÁÉÍÓÚǗ]/.test(syllable)) return 2;
  if (/[ǎěǐǒǔǚǍĚǏǑǓǙ]/.test(syllable)) return 3;
  if (/[àèìòùǜÀÈÌÒÙǛ]/.test(syllable)) return 4;
  return 5;
}

export function renderPinyin(py) {
  if (!py) return "";
  if (!state.toneColors) return esc(py);
  return String(py)
    .split(/(\s+|[,.;:!?'"“”‘’()—–\-·/]+)/)
    .map((part) => {
      if (!part || /^(\s+|[,.;:!?'"“”‘’()—–\-·/]+)$/.test(part)) return esc(part);
      return `<span class="t${detectTone(part)}">${esc(part)}</span>`;
    })
    .join("");
}

export function convertNumericPinyin(input) {
  const TONE_MAP = {
    a: ["ā", "á", "ǎ", "à", "a"],
    e: ["ē", "é", "ě", "è", "e"],
    i: ["ī", "í", "ǐ", "ì", "i"],
    o: ["ō", "ó", "ǒ", "ò", "o"],
    u: ["ū", "ú", "ǔ", "ù", "u"],
    "ü": ["ǖ", "ǘ", "ǚ", "ǜ", "ü"]
  };
  return String(input || "").replace(/([a-zA-ZüÜvV:]+)([1-5])/g, (_, rawSyl, numStr) => {
    const tone = parseInt(numStr, 10) - 1;
    const syl = rawSyl.replace(/u:/gi, "ü").replace(/v/g, "ü").replace(/V/g, "Ü");
    const lower = syl.toLowerCase();
    let idx = lower.indexOf("a");
    if (idx === -1) idx = lower.indexOf("e");
    if (idx === -1 && lower.includes("ou")) idx = lower.indexOf("o");
    if (idx === -1) {
      for (let k = lower.length - 1; k >= 0; k--) {
        if ("aeiouü".includes(lower[k])) { idx = k; break; }
      }
    }
    if (idx === -1) return rawSyl;
    const rep = TONE_MAP[lower[idx]] ? TONE_MAP[lower[idx]][tone] : syl[idx];
    const outCh = syl[idx] === syl[idx].toUpperCase() ? rep.toUpperCase() : rep;
    return syl.slice(0, idx) + outCh + syl.slice(idx + 1);
  });
}

// Unbiased Fisher-Yates shuffle returning a new array.
export function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Deterministic shuffle used for sentence-ordering exercises so token order stays stable across re-renders.
export function seededShuffle(arr, seedStr) {
  const out = arr.map((item, idx) => ({ item, idx }));
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.length > 1 && out.every((x, i) => x.idx === i)) {
    [out[0], out[1]] = [out[1], out[0]];
  }
  return out;
}

export function highlightVocabInLine(zhText, vocabList) {
  if (!zhText || !vocabList || !vocabList.length) return esc(zhText);
  const sorted = [...vocabList].filter((v) => v.zh).sort((a, b) => b.zh.length - a.zh.length);
  if (!sorted.length) return esc(zhText);
  const pattern = sorted.map((v) => v.zh.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const vocabSet = new Set(sorted.map((v) => v.zh));
  return String(zhText)
    .split(new RegExp(`(${pattern})`, "g"))
    .map((p) => (vocabSet.has(p) ? `<span class="vocab-hit" data-vocab-zh="${esc(p)}" title="คลิกดูคำแปล">${esc(p)}</span>` : esc(p)))
    .join("");
}

export function tallyChecked(totalCount, checkedMap) {
  let answered = 0;
  let correct = 0;
  for (let i = 0; i < totalCount; i++) {
    if (checkedMap[i] !== undefined) {
      answered++;
      if (checkedMap[i] === true) correct++;
    }
  }
  return { answered, correct };
}

export function formatThaiShortDate(ts) {
  if (!ts) return "";
  try {
    const d = new Date(ts);
    const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
    return `${d.getDate()} ${months[d.getMonth()]}`;
  } catch (_) {
    return "";
  }
}

export function downloadBlob(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileText(file, onLoad) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => onLoad(String(reader.result || ""));
  reader.readAsText(file, "utf-8");
}

let toastTimer = null;
export function showToast(msg, showOpenNotebook = false) {
  const el = document.getElementById("app-toast");
  if (!el) return;
  el.innerHTML = `
    <span>${esc(msg)}</span>
    ${showOpenNotebook ? `<button class="app-toast-btn" data-open-notebook-toast="1" type="button">เปิดสมุด →</button>` : ""}
  `;
  el.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3400);
}

// Re-render while preserving active search input focus and caret offset.
export function updateSearchWithFocus(inputEl, setter, renderFn) {
  const id = inputEl.id;
  const pos = inputEl.selectionStart;
  setter(inputEl.value);
  renderFn();
  const next = document.getElementById(id);
  if (next) {
    next.focus();
    if (pos != null) next.setSelectionRange(pos, pos);
  }
}
