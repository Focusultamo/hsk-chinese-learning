import { STORAGE_KEY, THEME_KEY } from "./config.js";
import { FIREBASE_CONFIG } from "./firebase-config.js";
import { state, createEmptyProgress } from "./state.js";
import { convertNumericPinyin, showToast } from "./utils.js";
import {
  initializeApp,
  initializeAuth,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  getFirestore,
  doc,
  collection,
  query,
  where,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  deleteField,
  writeBatch,
  onSnapshot
} from "./vendor/firebase-sdk.js";

export const OperationType = Object.freeze({
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write"
});

const PROGRESS_COLLECTION = "studyProgress";
const SCORES_SUBCOLLECTION = "exerciseScores";
const EXAMS_SUBCOLLECTION = "examHistory";
const NOTES_COLLECTION = "vocabNotes";

const BOOL_MAP_LIMITS = Object.freeze({
  completedLessons: 250,
  knownWords: 2000,
  masteredCore600: 700,
  masteredRadicals: 150,
  masteredPhonetics: 300
});

let app = null;
let auth = null;
let db = null;
let unsubProgress = null;
let unsubScores = null;
let unsubExams = null;
let unsubNotes = null;
let authListenerBound = false;
let signInInFlight = null;
let activeMigrationPromise = null;
let activeMigrationUid = null;
let baselineReadyUid = null;
let onChangeCallback = null;
let onAuthSlotCallback = null;
let onThemeCallback = null;

function buildAuthInfo() {
  const u = auth ? auth.currentUser : null;
  return {
    userId: u ? u.uid : null,
    email: u ? u.email : null,
    emailVerified: u ? u.emailVerified : null,
    isAnonymous: u ? u.isAnonymous : null,
    tenantId: u ? u.tenantId : null,
    providerInfo: u && u.providerData
      ? u.providerData.map((p) => ({ providerId: p.providerId, email: p.email }))
      : []
  };
}

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: buildAuthInfo()
  };
  const serialized = JSON.stringify(errInfo);
  console.error("Firestore Error: ", serialized);
  state.auth.syncStatus = "error";
  state.auth.error = errInfo.error;
  if (onChangeCallback) onChangeCallback();
  throw new Error(serialized);
}

function clampStr(val, maxLen) {
  return String(val == null ? "" : val).trim().slice(0, maxLen);
}

function clampLessonId(val) {
  const clean = clampStr(val, 64);
  return /^[a-zA-Z0-9_-]{1,64}$/.test(clean) ? clean : "";
}

function normalizeBoolMap(obj, maxEntries = 2000) {
  const out = {};
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  let count = 0;
  for (const [k, v] of Object.entries(obj)) {
    if (count >= maxEntries) break;
    if (typeof k === "string" && k.length > 0 && k.length <= 120 && v === true) {
      out[k] = true;
      count++;
    }
  }
  return out;
}

function normalizeScoresMap(obj) {
  const out = {};
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    const lessonId = clampLessonId(k);
    if (
      lessonId &&
      v &&
      typeof v === "object" &&
      typeof v.score === "number" &&
      typeof v.total === "number"
    ) {
      const total = Math.min(1000, Math.max(1, Math.round(v.total)));
      const score = Math.min(total, Math.max(0, Math.round(v.score)));
      out[lessonId] = { score, total };
    }
  }
  return out;
}

function sanitizeExamAttempt(uid, raw, fallbackCreatedAt) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.level !== "number" || typeof raw.score !== "number" || typeof raw.total !== "number") return null;
  const total = Math.min(1000, Math.max(1, Math.round(raw.total)));
  const score = Math.min(total, Math.max(0, Math.round(raw.score)));
  const level = Math.min(6, Math.max(1, Math.round(raw.level)));
  const createdAt = typeof raw.createdAt === "number" && Number.isFinite(raw.createdAt) && raw.createdAt > 0
    ? Math.floor(raw.createdAt)
    : Math.floor(fallbackCreatedAt || Date.now());
  return {
    ownerId: uid,
    level,
    score,
    total,
    date: clampStr(raw.date || "", 40),
    createdAt
  };
}

function buildPreferencesPayload(overrides = {}) {
  const currentTheme = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  return {
    theme: overrides.theme === "dark" ? "dark" : (overrides.theme === "light" ? "light" : currentTheme),
    showPinyin: typeof overrides.showPinyin === "boolean" ? overrides.showPinyin : !!state.showPinyin,
    toneColors: typeof overrides.toneColors === "boolean" ? overrides.toneColors : !!state.toneColors,
    showThai: typeof overrides.showThai === "boolean" ? overrides.showThai : !!state.showThai,
    audioSpeed: typeof overrides.audioSpeed === "number" && overrides.audioSpeed >= 0.5 && overrides.audioSpeed <= 1.5
      ? overrides.audioSpeed
      : (state.audioSpeed || 0.95)
  };
}

function buildProgressDocument(uid, base = {}) {
  return {
    ownerId: uid,
    completedLessons: normalizeBoolMap(base.completedLessons, BOOL_MAP_LIMITS.completedLessons),
    knownWords: normalizeBoolMap(base.knownWords, BOOL_MAP_LIMITS.knownWords),
    masteredCore600: normalizeBoolMap(base.masteredCore600, BOOL_MAP_LIMITS.masteredCore600),
    masteredRadicals: normalizeBoolMap(base.masteredRadicals, BOOL_MAP_LIMITS.masteredRadicals),
    masteredPhonetics: normalizeBoolMap(base.masteredPhonetics, BOOL_MAP_LIMITS.masteredPhonetics),
    preferences: buildPreferencesPayload(base.preferences || {}),
    updatedAt: Date.now()
  };
}

export function sanitizeNotePayload(uid, note) {
  const now = Date.now();
  const zh = clampStr(note.zh, 60);
  const meaning = clampStr(note.meaning, 300);
  if (!zh || !meaning) return null;
  const createdAt = typeof note.createdAt === "number" && Number.isFinite(note.createdAt) && note.createdAt > 0
    ? Math.floor(note.createdAt)
    : now;
  const updatedAt = typeof note.updatedAt === "number" && Number.isFinite(note.updatedAt) && note.updatedAt > 0
    ? Math.floor(note.updatedAt)
    : now;
  return {
    ownerId: uid,
    zh,
    pinyin: clampStr(convertNumericPinyin(note.pinyin || ""), 160),
    meaning,
    tag: clampStr(note.tag || "ชีวิตประจำวัน", 60) || "ชีวิตประจำวัน",
    example: clampStr(note.example || "", 400),
    note: clampStr(note.note || "", 600),
    mastered: !!note.mastered,
    createdAt,
    updatedAt
  };
}

function readLegacyLocalData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (!raw && !savedTheme) return null;
    const parsed = raw ? JSON.parse(raw) : {};
    const hasProgress =
      Object.values(parsed.completedLessons || {}).some(Boolean) ||
      Object.values(parsed.knownWords || {}).some(Boolean) ||
      Object.keys(parsed.exerciseScores || {}).length > 0 ||
      (Array.isArray(parsed.examHistory) && parsed.examHistory.length > 0) ||
      Object.values(parsed.masteredCore600 || {}).some(Boolean) ||
      Object.values(parsed.masteredRadicals || {}).some(Boolean) ||
      Object.values(parsed.masteredPhonetics || {}).some(Boolean) ||
      (Array.isArray(parsed.myNotes) && parsed.myNotes.length > 0);
    if (!hasProgress && !savedTheme) return null;
    return { parsed, savedTheme };
  } catch (_) {
    return null;
  }
}

function mergeBoolMapsUnion(cloudMap, localMap, maxEntries) {
  const out = normalizeBoolMap(cloudMap, maxEntries);
  let count = Object.keys(out).length;
  for (const k of Object.keys(normalizeBoolMap(localMap, maxEntries))) {
    if (out[k]) continue;
    if (count >= maxEntries) break;
    out[k] = true;
    count++;
  }
  return out;
}

// One-time non-destructive merge of any legacy pre-cloud localStorage data into Firestore.
async function ensureCloudBaselineAndMigrate(uid) {
  const progressPath = `${PROGRESS_COLLECTION}/${uid}`;
  const progressRef = doc(db, PROGRESS_COLLECTION, uid);
  let cloudSnap;
  try {
    cloudSnap = await getDoc(progressRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, progressPath);
  }

  const migratedKey = `hsk_studio_migrated_${uid}`;
  let alreadyMigrated = false;
  try { alreadyMigrated = localStorage.getItem(migratedKey) === "1"; } catch (_) {}

  const legacy = alreadyMigrated ? null : readLegacyLocalData();
  const cloudData = cloudSnap.exists() ? cloudSnap.data() : null;

  if (!cloudData || legacy) {
    const local = legacy ? legacy.parsed : {};
    const mergedDoc = buildProgressDocument(uid, {
      completedLessons: mergeBoolMapsUnion(cloudData?.completedLessons, local.completedLessons, BOOL_MAP_LIMITS.completedLessons),
      knownWords: mergeBoolMapsUnion(cloudData?.knownWords, local.knownWords, BOOL_MAP_LIMITS.knownWords),
      masteredCore600: mergeBoolMapsUnion(cloudData?.masteredCore600, local.masteredCore600, BOOL_MAP_LIMITS.masteredCore600),
      masteredRadicals: mergeBoolMapsUnion(cloudData?.masteredRadicals, local.masteredRadicals, BOOL_MAP_LIMITS.masteredRadicals),
      masteredPhonetics: mergeBoolMapsUnion(cloudData?.masteredPhonetics, local.masteredPhonetics, BOOL_MAP_LIMITS.masteredPhonetics),
      preferences: cloudData?.preferences || (legacy?.savedTheme ? { theme: legacy.savedTheme } : {})
    });

    try {
      await setDoc(progressRef, mergedDoc);
    } catch (err) {
      handleFirestoreError(err, cloudData ? OperationType.UPDATE : OperationType.CREATE, progressPath);
    }
  }

  // Migrate legacy exerciseScores into /studyProgress/{uid}/exerciseScores/{lessonId}
  if (legacy && legacy.parsed.exerciseScores && typeof legacy.parsed.exerciseScores === "object") {
    const localScores = normalizeScoresMap(legacy.parsed.exerciseScores);
    const entries = Object.entries(localScores);
    if (entries.length > 0) {
      const scoresCol = collection(db, PROGRESS_COLLECTION, uid, SCORES_SUBCOLLECTION);
      let existingScoresSnap;
      try {
        existingScoresSnap = await getDocs(scoresCol);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `${progressPath}/${SCORES_SUBCOLLECTION}`);
      }
      const existingScores = {};
      existingScoresSnap.docs.forEach((d) => { existingScores[d.id] = d.data(); });
      const now = Date.now();
      const toWrite = entries.filter(([lessonId, s]) => {
        const cur = existingScores[lessonId];
        return !cur || s.score > (cur.score || 0);
      });
      for (let i = 0; i < toWrite.length; i += 400) {
        const batch = writeBatch(db);
        toWrite.slice(i, i + 400).forEach(([lessonId, s]) => {
          batch.set(doc(db, PROGRESS_COLLECTION, uid, SCORES_SUBCOLLECTION, lessonId), {
            ownerId: uid,
            lessonId,
            score: s.score,
            total: s.total,
            updatedAt: now
          });
        });
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `${progressPath}/${SCORES_SUBCOLLECTION}`);
        }
      }
    }
  }

  // Migrate legacy examHistory into /studyProgress/{uid}/examHistory/{examId}
  if (legacy && Array.isArray(legacy.parsed.examHistory) && legacy.parsed.examHistory.length > 0) {
    const examsCol = collection(db, PROGRESS_COLLECTION, uid, EXAMS_SUBCOLLECTION);
    let existingExamsSnap;
    try {
      existingExamsSnap = await getDocs(examsCol);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `${progressPath}/${EXAMS_SUBCOLLECTION}`);
    }
    const seen = new Set(
      existingExamsSnap.docs.map((d) => {
        const x = d.data();
        return `${x.level}|${x.score}|${x.total}|${x.date || ""}`;
      })
    );
    const now = Date.now();
    const examsToUpload = [];
    legacy.parsed.examHistory.slice(0, 20).forEach((raw, idx) => {
      const clean = sanitizeExamAttempt(uid, raw, now - idx * 1000);
      if (!clean) return;
      const key = `${clean.level}|${clean.score}|${clean.total}|${clean.date}`;
      if (seen.has(key)) return;
      seen.add(key);
      examsToUpload.push({
        id: `exam_${clean.createdAt}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        data: clean
      });
    });
    if (examsToUpload.length > 0) {
      const batch = writeBatch(db);
      examsToUpload.forEach((item) => {
        batch.set(doc(db, PROGRESS_COLLECTION, uid, EXAMS_SUBCOLLECTION, item.id), item.data);
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `${progressPath}/${EXAMS_SUBCOLLECTION}`);
      }
    }
  }

  // Migrate legacy notebook notes into /vocabNotes/{noteId}
  let migratedNotesCount = 0;
  if (legacy && Array.isArray(legacy.parsed.myNotes) && legacy.parsed.myNotes.length > 0) {
    const notesQuery = query(collection(db, NOTES_COLLECTION), where("ownerId", "==", uid));
    let existingSnap;
    try {
      existingSnap = await getDocs(notesQuery);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, NOTES_COLLECTION);
    }

    const existingZh = new Set(existingSnap.docs.map((d) => String(d.data().zh || "").trim()));
    const toUpload = [];
    for (const raw of legacy.parsed.myNotes) {
      const clean = sanitizeNotePayload(uid, raw);
      if (!clean || existingZh.has(clean.zh)) continue;
      existingZh.add(clean.zh);
      const rawId = typeof raw.id === "string" && /^[a-zA-Z0-9_-]{3,80}$/.test(raw.id)
        ? raw.id
        : `nb-${clean.createdAt}-${Math.random().toString(36).slice(2, 7)}`;
      toUpload.push({ id: `${uid.slice(0, 8)}_${rawId}`, data: clean });
    }

    for (let i = 0; i < toUpload.length; i += 400) {
      const chunk = toUpload.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((item) => batch.set(doc(db, NOTES_COLLECTION, item.id), item.data));
      try {
        await batch.commit();
        migratedNotesCount += chunk.length;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, NOTES_COLLECTION);
      }
    }
  }

  if (legacy) {
    try {
      localStorage.setItem(migratedKey, "1");
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    const migratedLessons = Object.values(legacy.parsed.completedLessons || {}).filter(Boolean).length;
    const summaryParts = [];
    if (migratedLessons > 0) summaryParts.push(`${migratedLessons} บทเรียน`);
    if (migratedNotesCount > 0) summaryParts.push(`${migratedNotesCount} คำในสมุด`);
    if (summaryParts.length > 0) {
      showToast(`☁️ นำข้อมูลเดิมในเครื่อง (${summaryParts.join(" · ")}) ขึ้นคลาวด์เรียบร้อย!`, false);
    }
  } else if (!alreadyMigrated) {
    try { localStorage.setItem(migratedKey, "1"); } catch (_) {}
  }
}

async function ensureBaselineReady(uid) {
  if (!uid || !db) return false;
  if (baselineReadyUid === uid) return true;
  if (activeMigrationPromise && activeMigrationUid === uid) {
    try {
      await activeMigrationPromise;
    } catch (_) {
      return false;
    }
    return baselineReadyUid === uid;
  }

  activeMigrationUid = uid;
  const run = ensureCloudBaselineAndMigrate(uid)
    .then(() => {
      if (auth && auth.currentUser && auth.currentUser.uid === uid) {
        baselineReadyUid = uid;
      }
      return true;
    })
    .finally(() => {
      if (activeMigrationPromise === run) {
        activeMigrationPromise = null;
        activeMigrationUid = null;
      }
    });

  activeMigrationPromise = run;
  try {
    await run;
    return baselineReadyUid === uid;
  } catch (_) {
    return false;
  }
}

function stopListeners() {
  if (unsubProgress) { unsubProgress(); unsubProgress = null; }
  if (unsubScores) { unsubScores(); unsubScores = null; }
  if (unsubExams) { unsubExams(); unsubExams = null; }
  if (unsubNotes) { unsubNotes(); unsubNotes = null; }
}

function startListeners(uid) {
  stopListeners();

  const progressPath = `${PROGRESS_COLLECTION}/${uid}`;
  unsubProgress = onSnapshot(
    doc(db, PROGRESS_COLLECTION, uid),
    (snap) => {
      if (snap.exists()) {
        baselineReadyUid = uid;
        const d = snap.data();
        state.progress.completedLessons = normalizeBoolMap(d.completedLessons, BOOL_MAP_LIMITS.completedLessons);
        state.progress.knownWords = normalizeBoolMap(d.knownWords, BOOL_MAP_LIMITS.knownWords);
        state.progress.masteredCore600 = normalizeBoolMap(d.masteredCore600, BOOL_MAP_LIMITS.masteredCore600);
        state.progress.masteredRadicals = normalizeBoolMap(d.masteredRadicals, BOOL_MAP_LIMITS.masteredRadicals);
        state.progress.masteredPhonetics = normalizeBoolMap(d.masteredPhonetics, BOOL_MAP_LIMITS.masteredPhonetics);

        if (d.preferences && typeof d.preferences === "object") {
          if (typeof d.preferences.showPinyin === "boolean") state.showPinyin = d.preferences.showPinyin;
          if (typeof d.preferences.toneColors === "boolean") state.toneColors = d.preferences.toneColors;
          if (typeof d.preferences.showThai === "boolean") state.showThai = d.preferences.showThai;
          if (typeof d.preferences.audioSpeed === "number") state.audioSpeed = d.preferences.audioSpeed;
          if ((d.preferences.theme === "dark" || d.preferences.theme === "light") && onThemeCallback) {
            onThemeCallback(d.preferences.theme);
          }
        }
      } else {
        baselineReadyUid = null;
      }
      state.auth.syncStatus = "synced";
      state.auth.lastSyncedAt = Date.now();
      state.auth.error = "";
      if (onChangeCallback) onChangeCallback();
    },
    (err) => {
      try { handleFirestoreError(err, OperationType.GET, progressPath); } catch (_) {}
    }
  );

  const scoresPath = `${progressPath}/${SCORES_SUBCOLLECTION}`;
  unsubScores = onSnapshot(
    collection(db, PROGRESS_COLLECTION, uid, SCORES_SUBCOLLECTION),
    (snap) => {
      const scores = {};
      snap.docs.forEach((docSnap) => {
        const d = docSnap.data();
        if (typeof d.score === "number" && typeof d.total === "number") {
          scores[docSnap.id] = { score: d.score, total: d.total };
        }
      });
      state.progress.exerciseScores = scores;
      state.auth.syncStatus = "synced";
      state.auth.lastSyncedAt = Date.now();
      state.auth.error = "";
      if (onChangeCallback) onChangeCallback();
    },
    (err) => {
      try { handleFirestoreError(err, OperationType.LIST, scoresPath); } catch (_) {}
    }
  );

  const examsPath = `${progressPath}/${EXAMS_SUBCOLLECTION}`;
  unsubExams = onSnapshot(
    collection(db, PROGRESS_COLLECTION, uid, EXAMS_SUBCOLLECTION),
    (snap) => {
      const history = snap.docs
        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        .slice(0, 20);
      state.progress.examHistory = history;
      state.auth.syncStatus = "synced";
      state.auth.lastSyncedAt = Date.now();
      state.auth.error = "";
      if (onChangeCallback) onChangeCallback();
    },
    (err) => {
      try { handleFirestoreError(err, OperationType.LIST, examsPath); } catch (_) {}
    }
  );

  const notesQuery = query(collection(db, NOTES_COLLECTION), where("ownerId", "==", uid));
  unsubNotes = onSnapshot(
    notesQuery,
    (snap) => {
      const notes = snap.docs
        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      state.progress.myNotes = notes;
      state.nbQuiz = null;
      state.auth.syncStatus = "synced";
      state.auth.lastSyncedAt = Date.now();
      state.auth.error = "";
      if (onChangeCallback) onChangeCallback();
    },
    (err) => {
      try { handleFirestoreError(err, OperationType.LIST, NOTES_COLLECTION); } catch (_) {}
    }
  );
}

function ensureFirebaseInitialized() {
  if (auth && db) return true;
  const inline = window.__HSK_INLINE_DATA__;
  const baseConfig = (inline && inline["firebase-applet-config.json"]) || FIREBASE_CONFIG;
  const host = window.location.hostname;
  const useSameOriginAuth = host.endsWith(".run.app") || host.endsWith(".cloud.run");
  const effectiveConfig = useSameOriginAuth
    ? { ...baseConfig, authDomain: window.location.host }
    : baseConfig;

  app = initializeApp(effectiveConfig);
  auth = initializeAuth(app, {
    persistence: [browserLocalPersistence, indexedDBLocalPersistence, browserSessionPersistence],
    popupRedirectResolver: browserPopupRedirectResolver
  });
  db = getFirestore(app, effectiveConfig.firestoreDatabaseId);
  return true;
}

export function initCloudSync({ onStateChange, onAuthSlotChange, onApplyTheme }) {
  onChangeCallback = onStateChange;
  onAuthSlotCallback = onAuthSlotChange || onStateChange;
  onThemeCallback = onApplyTheme;

  // Normalize 127.0.0.1 to localhost so Google Sign-In popup uses an authorized domain.
  if (window.location.hostname === "127.0.0.1") {
    const normalized = new URL(window.location.href);
    normalized.hostname = "localhost";
    window.location.replace(normalized.toString());
    return Promise.resolve();
  }

  try {
    ensureFirebaseInitialized();
  } catch (err) {
    console.error("Firebase initialization failed:", err);
    state.auth.ready = true;
    state.auth.syncStatus = "error";
    state.auth.error = "ไม่สามารถเชื่อมต่อระบบซิงก์ได้ชั่วคราว กรุณารีเฟรชหน้าเว็บ";
    if (onChangeCallback) onChangeCallback();
    return Promise.resolve();
  }

  if (authListenerBound) return auth.authStateReady();
  authListenerBound = true;

  onAuthStateChanged(auth, async (user) => {
    stopListeners();
    if (!user) {
      baselineReadyUid = null;
      state.auth.user = null;
      state.auth.ready = true;
      state.auth.syncStatus = "signed_out";
      state.progress = createEmptyProgress();
      state.nbQuiz = null;
      if (onChangeCallback) onChangeCallback();
      return;
    }

    if (baselineReadyUid !== user.uid) baselineReadyUid = null;
    state.auth.user = {
      uid: user.uid,
      displayName: user.displayName || "",
      email: user.email || "",
      photoURL: user.photoURL || ""
    };
    state.auth.ready = true;
    state.auth.syncStatus = "syncing";
    state.auth.error = "";
    state.auth.popupFallbackUrl = "";
    if (onChangeCallback) onChangeCallback();

    const ok = await ensureBaselineReady(user.uid);
    if (ok && auth.currentUser && auth.currentUser.uid === user.uid) {
      startListeners(user.uid);
    }
  });

  return auth.authStateReady().then(() => {
    if (!state.auth.ready) {
      state.auth.ready = true;
      if (onAuthSlotCallback) onAuthSlotCallback();
    }
  });
}

let lastSignInTapAt = 0;

export function signInWithGoogle() {
  const now = Date.now();
  if (signInInFlight && now - lastSignInTapAt < 1500) return signInInFlight;
  lastSignInTapAt = now;

  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === "127.0.0.1") {
    standaloneUrl.hostname = "localhost";
    window.location.replace(standaloneUrl.toString());
    return Promise.resolve(null);
  }

  if (window.self !== window.top) {
    state.auth.popupFallbackUrl = standaloneUrl.toString();
    state.auth.error = "กรุณาเปิดหน้าเว็บในแท็บเบราว์เซอร์เต็มจอเพื่อเข้าสู่ระบบด้วย Google";
    if (onAuthSlotCallback) onAuthSlotCallback();
    return Promise.resolve(null);
  }

  try {
    ensureFirebaseInitialized();
  } catch (err) {
    console.error("Firebase init failed before sign-in:", err);
    state.auth.syncStatus = "error";
    state.auth.error = "ไม่สามารถเริ่มระบบเข้าสู่ระบบได้ กรุณารีเฟรชหน้าเว็บ";
    if (onAuthSlotCallback) onAuthSlotCallback();
    return Promise.resolve(null);
  }

  // Call signInWithPopup synchronously inside the user tap/click stack before any await
  // or full DOM re-render so iOS/iPadOS/macOS Safari preserves the user-gesture token.
  const provider = new GoogleAuthProvider();
  const popupPromise = signInWithPopup(auth, provider);

  state.auth.error = "";
  state.auth.popupFallbackUrl = "";
  state.auth.syncStatus = "syncing";
  if (onAuthSlotCallback) onAuthSlotCallback();

  const run = popupPromise
    .then(async (cred) => {
      await ensureBaselineReady(cred.user.uid);
      showToast(`☁️ เข้าสู่ระบบแล้ว (${cred.user.email || cred.user.displayName}) — ระบบจะจำการเข้าสู่ระบบให้อัตโนมัติ`, false);
      return cred.user;
    })
    .catch((err) => {
      console.error("Google Sign-In error:", err);
      const code = err && err.code ? err.code : "";
      if (code === "auth/popup-blocked") {
        state.auth.popupFallbackUrl = standaloneUrl.toString();
        state.auth.error = "Safari/เบราว์เซอร์บล็อกหน้าต่างเข้าสู่ระบบ — กดปุ่มลองใหม่ หรือไปที่ การตั้งค่า > Safari > ปิด 'ปิดกั้นหน้าต่างที่แสดงขึ้น' (Block Pop-ups) [auth/popup-blocked]";
      } else if (code === "auth/popup-closed-by-user") {
        state.auth.popupFallbackUrl = "";
        state.auth.error = "หน้าต่างเข้าสู่ระบบถูกปิดก่อนเสร็จ — กดปุ่ม 'ลองเข้าสู่ระบบอีกครั้ง' เพื่อเข้าสู่ระบบใหม่ได้เลย";
      } else if (code === "auth/cancelled-popup-request") {
        state.auth.error = "";
      } else if (code === "auth/unauthorized-domain") {
        state.auth.popupFallbackUrl = standaloneUrl.toString();
        state.auth.error = `โดเมนนี้ (${window.location.hostname}) กำลังรอการอนุญาตเข้าสู่ระบบ ลองรีเฟรชแล้วกดใหม่ [auth/unauthorized-domain]`;
      } else if (code === "auth/network-request-failed") {
        state.auth.error = "เชื่อมต่ออินเทอร์เน็ตไม่ได้ชั่วคราว กรุณาตรวจสอบเครือข่ายแล้วลองใหม่ [auth/network-request-failed]";
      } else {
        const detail = code || (err instanceof Error ? err.message : "unknown");
        state.auth.popupFallbackUrl = standaloneUrl.toString();
        state.auth.error = `เข้าสู่ระบบไม่สำเร็จ (${detail}) — ลองเปิดหน้านี้ในแท็บ Safari เต็มจอแล้วกดเข้าสู่ระบบอีกครั้ง`;
      }
      state.auth.syncStatus = auth && auth.currentUser ? "synced" : "signed_out";
      if (onChangeCallback) onChangeCallback();
      return null;
    })
    .finally(() => {
      if (signInInFlight === run) signInInFlight = null;
    });

  signInInFlight = run;
  return run;
}

export async function signOutAccount() {
  if (!auth) return;
  stopListeners();
  baselineReadyUid = null;
  state.auth.error = "";
  state.auth.popupFallbackUrl = "";
  try {
    await signOut(auth);
    showToast("ออกจากระบบแล้ว", false);
  } catch (err) {
    console.error("Sign out error:", err);
  }
}

export function ensureSignedInForSave() {
  try {
    ensureFirebaseInitialized();
  } catch (_) {
    return Promise.resolve(null);
  }
  if (auth && auth.currentUser) {
    return ensureBaselineReady(auth.currentUser.uid).then((ready) => (ready ? auth.currentUser : null));
  }
  if (state.auth.ready) {
    // Invoke synchronously inside the user tap so Safari does not block the popup.
    return signInWithGoogle().then(async (user) => {
      if (!user) return null;
      const ready = await ensureBaselineReady(user.uid);
      return ready ? user : null;
    });
  }
  // Session is still restoring from localStorage (<5ms) — wait first so we never re-prompt a signed-in user.
  return auth.authStateReady().then(async () => {
    if (auth && auth.currentUser) {
      const ready = await ensureBaselineReady(auth.currentUser.uid);
      return ready ? auth.currentUser : null;
    }
    const user = await signInWithGoogle();
    if (!user) return null;
    const ready = await ensureBaselineReady(user.uid);
    return ready ? user : null;
  });
}

export function isSignedIn() {
  return !!(auth && auth.currentUser);
}

// Atomic per-field/per-key cloud merge for StudyProgress or O(1) subcollection upsert for ExerciseScore.
export async function syncProgressField(fieldName, keyOrValue, maybeBoolOrObj) {
  const user = await ensureSignedInForSave();
  if (!user || !db) return false;

  const uid = user.uid;

  if (fieldName === "exerciseScores") {
    const lessonId = clampLessonId(keyOrValue);
    if (!lessonId || !maybeBoolOrObj || typeof maybeBoolOrObj !== "object") return false;
    const total = Math.min(1000, Math.max(1, Math.round(Number(maybeBoolOrObj.total) || 1)));
    const score = Math.min(total, Math.max(0, Math.round(Number(maybeBoolOrObj.score) || 0)));
    const scorePath = `${PROGRESS_COLLECTION}/${uid}/${SCORES_SUBCOLLECTION}/${lessonId}`;

    state.auth.syncStatus = "syncing";
    if (onChangeCallback) onChangeCallback();

    try {
      await setDoc(doc(db, PROGRESS_COLLECTION, uid, SCORES_SUBCOLLECTION, lessonId), {
        ownerId: uid,
        lessonId,
        score,
        total,
        updatedAt: Date.now()
      });
      state.auth.syncStatus = "synced";
      state.auth.lastSyncedAt = Date.now();
      if (onChangeCallback) onChangeCallback();
      return true;
    } catch (err) {
      try { handleFirestoreError(err, OperationType.WRITE, scorePath); } catch (_) {}
      return false;
    }
  }

  const progressPath = `${PROGRESS_COLLECTION}/${uid}`;
  const progressRef = doc(db, PROGRESS_COLLECTION, uid);

  let patch;
  if (fieldName === "preferences") {
    patch = { ownerId: uid, preferences: buildPreferencesPayload(keyOrValue), updatedAt: Date.now() };
  } else {
    const cleanKey = clampStr(keyOrValue, 120);
    if (!Object.prototype.hasOwnProperty.call(BOOL_MAP_LIMITS, fieldName) || !cleanKey) return false;
    const val = maybeBoolOrObj ? true : deleteField();
    patch = { ownerId: uid, [fieldName]: { [cleanKey]: val }, updatedAt: Date.now() };
  }

  state.auth.syncStatus = "syncing";
  if (onChangeCallback) onChangeCallback();

  try {
    await setDoc(progressRef, patch, { merge: true });
    state.auth.syncStatus = "synced";
    state.auth.lastSyncedAt = Date.now();
    if (onChangeCallback) onChangeCallback();
    return true;
  } catch (err) {
    try { handleFirestoreError(err, OperationType.UPDATE, progressPath); } catch (_) {}
    return false;
  }
}

export async function syncExamAttempt(rawAttempt) {
  const user = await ensureSignedInForSave();
  if (!user || !db) return false;

  const uid = user.uid;
  const payload = sanitizeExamAttempt(uid, rawAttempt, Date.now());
  if (!payload) return false;

  const examId = `exam_${payload.createdAt}_${Math.random().toString(36).slice(2, 7)}`;
  const examPath = `${PROGRESS_COLLECTION}/${uid}/${EXAMS_SUBCOLLECTION}/${examId}`;

  state.auth.syncStatus = "syncing";
  if (onChangeCallback) onChangeCallback();

  try {
    await setDoc(doc(db, PROGRESS_COLLECTION, uid, EXAMS_SUBCOLLECTION, examId), payload);
    state.auth.syncStatus = "synced";
    state.auth.lastSyncedAt = Date.now();
    if (onChangeCallback) onChangeCallback();
    return true;
  } catch (err) {
    try { handleFirestoreError(err, OperationType.CREATE, examPath); } catch (_) {}
    return false;
  }
}

// Silent preferences sync (only writes if already signed in; never forces login popup just for toggling UI).
export async function syncPreferencesIfSignedIn() {
  if (!auth || !auth.currentUser || !db) return;
  const uid = auth.currentUser.uid;
  const ready = await ensureBaselineReady(uid);
  if (!ready || !auth || !auth.currentUser || auth.currentUser.uid !== uid || !db) return;
  const progressPath = `${PROGRESS_COLLECTION}/${uid}`;
  try {
    await setDoc(
      doc(db, PROGRESS_COLLECTION, uid),
      { ownerId: uid, preferences: buildPreferencesPayload(), updatedAt: Date.now() },
      { merge: true }
    );
  } catch (err) {
    try { handleFirestoreError(err, OperationType.UPDATE, progressPath); } catch (_) {}
  }
}

export async function syncVocabNoteUpsert(noteObj, existingId = null) {
  const user = await ensureSignedInForSave();
  if (!user || !db) return null;

  const uid = user.uid;
  const payload = sanitizeNotePayload(uid, noteObj);
  if (!payload) return null;

  const noteId = existingId || `${uid.slice(0, 8)}_nb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const notePath = `${NOTES_COLLECTION}/${noteId}`;

  state.auth.syncStatus = "syncing";
  if (onChangeCallback) onChangeCallback();

  try {
    await setDoc(doc(db, NOTES_COLLECTION, noteId), payload);
    state.auth.syncStatus = "synced";
    state.auth.lastSyncedAt = Date.now();
    if (onChangeCallback) onChangeCallback();
    return { id: noteId, ...payload };
  } catch (err) {
    try { handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, notePath); } catch (_) {}
    return null;
  }
}

export async function syncVocabNotesBatch(rawNotes) {
  const user = await ensureSignedInForSave();
  if (!user || !db) return null;

  const uid = user.uid;
  const existingZh = new Set((state.progress.myNotes || []).map((n) => n.zh));
  const prepared = [];
  const now = Date.now();

  rawNotes.forEach((raw, idx) => {
    const clean = sanitizeNotePayload(uid, {
      ...raw,
      createdAt: typeof raw.createdAt === "number" ? raw.createdAt : now - idx * 1000,
      updatedAt: now
    });
    if (!clean || existingZh.has(clean.zh)) return;
    existingZh.add(clean.zh);
    const id = `${uid.slice(0, 8)}_nb_${now + idx}_${Math.random().toString(36).slice(2, 7)}`;
    prepared.push({ id, data: clean });
  });

  if (!prepared.length) return 0;

  state.auth.syncStatus = "syncing";
  if (onChangeCallback) onChangeCallback();

  let added = 0;
  for (let i = 0; i < prepared.length; i += 400) {
    const chunk = prepared.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((item) => batch.set(doc(db, NOTES_COLLECTION, item.id), item.data));
    try {
      await batch.commit();
      added += chunk.length;
    } catch (err) {
      try { handleFirestoreError(err, OperationType.WRITE, NOTES_COLLECTION); } catch (_) {}
      break;
    }
  }
  state.auth.syncStatus = "synced";
  state.auth.lastSyncedAt = Date.now();
  if (onChangeCallback) onChangeCallback();
  return added;
}

export async function syncVocabNoteDelete(noteId) {
  const user = await ensureSignedInForSave();
  if (!user || !db) return false;

  const notePath = `${NOTES_COLLECTION}/${noteId}`;
  state.auth.syncStatus = "syncing";
  if (onChangeCallback) onChangeCallback();

  try {
    await deleteDoc(doc(db, NOTES_COLLECTION, noteId));
    state.auth.syncStatus = "synced";
    state.auth.lastSyncedAt = Date.now();
    if (onChangeCallback) onChangeCallback();
    return true;
  } catch (err) {
    try { handleFirestoreError(err, OperationType.DELETE, notePath); } catch (_) {}
    return false;
  }
}
