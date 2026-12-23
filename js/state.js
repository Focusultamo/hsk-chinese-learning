import { LEVELS, STORAGE_KEY } from "./config.js";

function createDefaultProgress() {
  return {
    completedLessons: {},
    knownWords: {},
    exerciseScores: {},
    examHistory: [],
    masteredCore600: {},
    masteredRadicals: {},
    masteredPhonetics: {},
    myNotes: [],
    savedClips: []
  };
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        completedLessons: p.completedLessons || {},
        knownWords: p.knownWords || {},
        exerciseScores: p.exerciseScores || {},
        examHistory: Array.isArray(p.examHistory) ? p.examHistory : [],
        masteredCore600: p.masteredCore600 || {},
        masteredRadicals: p.masteredRadicals || {},
        masteredPhonetics: p.masteredPhonetics || {},
        myNotes: Array.isArray(p.myNotes) ? p.myNotes : [],
        savedClips: Array.isArray(p.savedClips) ? p.savedClips : []
      };
    }
  } catch (_) {}
  return createDefaultProgress();
}

export const state = {
  // Loaded data slices (populated lazily by data-loader.js)
  byLevel: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null },
  vocabIndex: null,
  core600: null,
  components: null,
  loadError: "",

  // Navigation & global display toggles
  appMode: "textbook", // "textbook" | "core600" | "radicals" | "notebook" | "vocab" | "saved" | "exam"
  level: 1,
  volumeFilter: "all",
  searchQuery: "",
  activeLessonId: "hsk1-1",
  activeTab: "all",
  showPinyin: true,
  toneColors: true,
  showThai: true,
  audioSpeed: 0.95,
  sidebarOpen: false,

  // Textbook vocab, flashcards, writing & exercises
  vocabView: "table",
  flashcardIndex: 0,
  flashcardFlipped: false,
  flashcardOnlyUnknown: false,
  flashcardOrder: null,
  selectedChar: "",
  showWatermark: true,
  brushColor: "ink",
  warmupRevealed: {},
  exerciseState: {},

  // Vocab bank & mock exam
  vocabBankQuery: "",
  vocabBankFilter: "all",
  exam: null,

  // Saved clips (Douyin / iPadOS companion sync)
  savedView: "list",
  savedQuery: "",
  savedFilter: "all",
  savedFcIdx: 0,
  savedFcFlipped: false,
  savedShowAdd: false,
  savedShowPaste: false,
  savedBannerMsg: "",

  // Core 600 Hanzi
  core600Set: 1,
  core600View: "grid",
  core600Query: "",
  core600Filter: "all",
  core600Hsk: 0,
  core600SelectedRank: 1,
  core600AutoSpeak: true,
  core600FcIdx: 0,
  core600FcFlipped: false,
  core600FcOnlyUnknown: false,
  core600FcOrder: null,
  core600QuizMode: "hanzi2meaning",
  core600Quiz: null,

  // Radicals, Phonetic Swap Lab & Pinyin IME
  radTab: "radicals",
  radCat: "all",
  radQuery: "",
  radFilter: "all",
  radSelectedId: "r-ren",
  phSelectedId: "ph-qing",
  phSelectedMemberIdx: 0,
  compQuizMode: "pairs",
  compQuiz: null,
  pinyinQuiz: null,
  pinyinQuizScope: "10",

  // Personal Vocab Notebook
  nbTab: "list",
  nbQuery: "",
  nbTag: "all",
  nbStatus: "all",
  nbSort: "newest",
  nbEditId: null,
  nbForm: { zh: "", pinyin: "", meaning: "", tag: "ชีวิตประจำวัน", customTag: "", example: "", note: "" },
  nbFormMsg: "",
  nbConfirmDeleteId: null,
  nbFcIdx: 0,
  nbFcFlipped: false,
  nbFcOnlyUnknown: false,
  nbFcOrder: null,
  nbQuizMode: "zh2meaning",
  nbQuiz: null,

  // Persisted progress
  progress: loadProgress()
};

export function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
  } catch (_) {}
}

export function wordKey(lessonId, zh) {
  return `${lessonId}::${zh}`;
}

export function getLevelInfo(level) {
  return LEVELS.find((lv) => lv.level === level) || LEVELS[0];
}

export function getLessonById(lessonId) {
  for (let lv = 1; lv <= 6; lv++) {
    const list = state.byLevel[lv];
    if (!list) continue;
    const found = list.find((l) => l.id === lessonId);
    if (found) return found;
  }
  return null;
}

export function getActiveLesson() {
  const list = state.byLevel[state.level] || [];
  return list.find((l) => l.id === state.activeLessonId) || list[0] || null;
}

export function getLessonExState(lessonId) {
  if (!state.exerciseState[lessonId]) {
    state.exerciseState[lessonId] = { answers: {}, orderPlaced: {}, checked: {}, scriptOpen: {} };
  }
  return state.exerciseState[lessonId];
}

// Works accurately even before levels 2-6 JSON chunks are loaded.
export function getLevelStats(level) {
  const lv = getLevelInfo(level);
  const total = lv ? lv.lessonCount : 0;
  const prefix = `hsk${level}-`;
  const done = Object.keys(state.progress.completedLessons).filter(
    (id) => id.startsWith(prefix) && state.progress.completedLessons[id]
  ).length;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}

export function getTotalCompletedCount() {
  return Object.keys(state.progress.completedLessons).filter((id) => state.progress.completedLessons[id]).length;
}

export function isSavedInNotebook(zh) {
  const clean = String(zh || "").trim();
  if (!clean) return false;
  return (state.progress.myNotes || []).some((n) => n.zh === clean);
}

export function resetNbForm() {
  state.nbEditId = null;
  state.nbForm = { zh: "", pinyin: "", meaning: "", tag: "ชีวิตประจำวัน", customTag: "", example: "", note: "" };
  state.nbFormMsg = "";
}
