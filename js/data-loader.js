import { state } from "./state.js";
import { stripTones } from "./utils.js";

const inflight = new Map();

function fetchJSON(path) {
  const inline = window.__HSK_INLINE_DATA__;
  if (inline && Object.prototype.hasOwnProperty.call(inline, path)) {
    return Promise.resolve(inline[path]);
  }
  if (!inflight.has(path)) {
    const p = fetch(path)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load ${path} (${res.status})`);
        return res.json();
      })
      .catch((err) => {
        inflight.delete(path);
        throw err;
      });
    inflight.set(path, p);
  }
  return inflight.get(path);
}

async function ensureLevel(level) {
  const lv = Number(level) || 1;
  if (state.byLevel[lv]) return state.byLevel[lv];
  const lessons = await fetchJSON(`data/lessons/hsk${lv}.json`);
  state.byLevel[lv] = lessons;
  return lessons;
}

export async function ensureVocabIndex() {
  if (state.vocabIndex) return state.vocabIndex;
  state.vocabIndex = await fetchJSON("data/vocab-index.json");
  return state.vocabIndex;
}

export async function ensureCore600() {
  if (state.core600) return state.core600;
  const raw = await fetchJSON("data/core600.json");
  // Realistic Zipf curve where top 600 chars cover ~80.5% of spoken Mandarin
  const weights = raw.map((row) => 1 / Math.pow(row[0] + 2.2, 0.92));
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  state.core600 = raw.map((row, i) => ({
    rank: row[0],
    char: row[1],
    pinyin: row[2],
    pinyinPlain: stripTones(row[2]),
    en: row[3],
    th: row[4],
    wordZh: row[5],
    wordPinyin: row[6],
    wordEn: row[7],
    hsk: row[8],
    weight: (weights[i] / sumW) * 80.5
  }));
  return state.core600;
}

export async function ensureComponents() {
  if (state.components) return state.components;
  const data = await fetchJSON("data/components.json");
  state.components = data;
  if (data.radicals && data.radicals.length && !data.radicals.some((r) => r.id === state.radSelectedId)) {
    state.radSelectedId = data.radicals[0].id;
  }
  if (data.phonetics && data.phonetics.length && !data.phonetics.some((f) => f.id === state.phSelectedId)) {
    state.phSelectedId = data.phonetics[0].id;
  }
  return state.components;
}

// Ensure only the minimal JSON chunks required for the active mode are loaded.
export async function ensureModeData(mode, level = state.level) {
  if (mode === "textbook" || mode === "vocab" || mode === "exam") {
    await ensureLevel(level);
  } else if (mode === "core600") {
    await ensureCore600();
  } else if (mode === "radicals") {
    await Promise.all([ensureComponents(), ensureCore600()]);
  } else if (mode === "saved") {
    await ensureVocabIndex();
  } else if (mode === "notebook") {
    // Notebook quiz uses Core 600 fallback distractors when <4 saved words; load lazily in background if needed
    if ((state.progress.myNotes || []).length < 4) ensureCore600().catch(() => {});
  }
}
