/* ==========================================================================
   HSK 1-6 Standard Course Studio — Interactive Learning Engine
   Structured into: เนื้อหา · บทสนทนา · แกรมมาร์ · คำศัพท์ · แบบฝึกหัด
   Supports all 146 official textbook lessons across HSK 1 to HSK 6
   ========================================================================== */
(function () {
  "use strict";

  const LEVELS = [
    { level: 1, name: "HSK 1", sub: "15 บท · 150 คำ", cefr: "A1", books: ["HSK 1"], desc: "ระดับต้นพื้นฐาน · ทักทาย ชีวิตประจำวัน ตัวเลข วันเวลา พินอินและขีดอักษร" },
    { level: 2, name: "HSK 2", sub: "15 บท · 300 คำ", cefr: "A2", books: ["HSK 2"], desc: "ระดับต้น · การเดินทาง งาน ช้อปปิ้ง การเปรียบเทียบ บทเสริมผลลัพธ์และประสบการณ์" },
    { level: 3, name: "HSK 3", sub: "20 บท · 600 คำ", cefr: "B1", books: ["HSK 3"], desc: "ระดับต้นตอนปลาย · รูปประโยค 把 / 被 บทเสริมทิศทาง และประโยคเชื่อมซับซ้อน" },
    { level: 4, name: "HSK 4", sub: "20 บท (4上/4下) · 1,200 คำ", cefr: "B2", books: ["HSK 4上", "HSK 4下"], desc: "ระดับกลาง · ความคิดเห็น สังคม วัฒนธรรม แยกคำคล้าย และอ่านบทความสั้น" },
    { level: 5, name: "HSK 5", sub: "36 บท (5上/5下) · 2,500 คำ", cefr: "C1", books: ["HSK 5上", "HSK 5下"], desc: "ระดับกลาง-สูง · บทอ่านเชิงลึก บทสนทนา สำนวนจีน 4 พยางค์ และภาษาเขียน" },
    { level: 6, name: "HSK 6", sub: "40 บท (6上/6下) · 5,000 คำ", cefr: "C2", books: ["HSK 6上", "HSK 6下"], desc: "ระดับสูง · บทความวรรณกรรม/สังคม บทสนทนาเจาะลึก และจับผิดประโยค (病句辨析)" }
  ];

  const STORAGE_KEY = "hsk_studio_progress_v1";

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          completedLessons: parsed.completedLessons || {},
          knownWords: parsed.knownWords || {},
          exerciseScores: parsed.exerciseScores || {},
          examHistory: parsed.examHistory || [],
          masteredCore600: parsed.masteredCore600 || {},
          masteredRadicals: parsed.masteredRadicals || {},
          masteredPhonetics: parsed.masteredPhonetics || {},
          myNotes: Array.isArray(parsed.myNotes) ? parsed.myNotes : [],
          savedClips: Array.isArray(parsed.savedClips) ? parsed.savedClips : []
        };
      }
    } catch (_) {}
    return { completedLessons: {}, knownWords: {}, exerciseScores: {}, examHistory: [], masteredCore600: {}, masteredRadicals: {}, masteredPhonetics: {}, myNotes: [], savedClips: [] };
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
    } catch (_) {}
  }

  function stripTones(str) {
    return String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  function collectCore600() {
    const raw = window.HSK_CORE600 || [];
    // Realistic Zipf curve for spoken Mandarin where top 600 chars = ~80.5% of everyday conversation
    const rawWeights = raw.map((row) => 1 / Math.pow(row[0] + 2.2, 0.92));
    const sumW = rawWeights.reduce((a, b) => a + b, 0) || 1;
    return raw.map((row, i) => ({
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
      weight: (rawWeights[i] / sumW) * 80.5
    }));
  }

  // Merge base textbook data with dedicated Content (เนื้อหา) & Dialogue (บทสนทนา) enrichments
  function normalizeLesson(raw) {
    const enrich = (window.HSK_ENRICH || {})[raw.id] || {};
    const texts = raw.texts || [];
    let reading = null;
    let dialogues = [];

    if (raw.level <= 3) {
      reading = enrich.readingPassage || null;
      dialogues = texts.map((t, idx) => ({
        label: t.label || `บทสนทนา ${idx + 1}`,
        lines: t.lines || []
      }));
    } else if (raw.level === 4) {
      reading = texts[1] || enrich.readingPassage || null;
      if (texts[0]) dialogues.push({ label: texts[0].label || "บทสนทนา 1", lines: texts[0].lines || [] });
      if (enrich.extraDialogue) dialogues.push(enrich.extraDialogue);
    } else {
      // HSK 5 & 6: main 4-paragraph reading passage goes to เนื้อหา; dedicated dialogues go to บทสนทนา
      reading = texts[0] || null;
      if (Array.isArray(enrich.dialogues) && enrich.dialogues.length) {
        dialogues = enrich.dialogues;
      } else if (enrich.extraDialogue) {
        dialogues = [enrich.extraDialogue];
      }
    }

    return {
      ...raw,
      contentSection: {
        overviewTh: enrich.overviewTh || raw.summaryTh || "",
        keyPointsTh: Array.isArray(enrich.keyPointsTh) ? enrich.keyPointsTh : [],
        usageTipTh: enrich.usageTipTh || "",
        reading
      },
      dialogues
    };
  }

  function collectAllLessons() {
    const d = window.HSK_DATA || {};
    const all = []
      .concat(d.hsk1 || [])
      .concat(d.hsk2 || [])
      .concat(d.hsk3 || [])
      .concat(d.hsk4 || [])
      .concat(d.hsk5a || [])
      .concat(d.hsk5b || [])
      .concat(d.hsk6a || [])
      .concat(d.hsk6b || []);
    return all.map(normalizeLesson);
  }

  const state = {
    lessons: [],
    byLevel: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
    core600: [],
    appMode: "textbook", // "textbook" | "core600" | "vocab" | "saved" | "exam"
    level: 1,
    volumeFilter: "all",
    searchQuery: "",
    activeLessonId: "hsk1-1",
    activeTab: "all",
    showPinyin: true,
    toneColors: true,
    showThai: true,
    audioSpeed: 0.95,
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
    vocabBankQuery: "",
    vocabBankFilter: "all",
    // Saved Clips (Douyin / iPadOS Live Subtitles Companion Sync)
    savedView: "list", // "list" | "flashcard"
    savedQuery: "",
    savedFilter: "all", // "all" | "sentence" | "word" | "unmastered" | "mastered"
    savedFcIdx: 0,
    savedFcFlipped: false,
    savedShowAdd: false,
    savedShowPaste: false,
    savedBannerMsg: "",
    hskVocabLookup: [],
    exam: null,
    // 600 Core Hanzi (80% Conversation) state
    core600Set: 1, // 1..12 or 0 for All 600
    core600View: "grid", // "grid" | "flashcard" | "quiz" | "write"
    core600Query: "",
    core600Filter: "all", // "all" | "learning" | "mastered"
    core600Hsk: 0, // 0 = all
    core600SelectedRank: 1,
    core600AutoSpeak: true,
    core600FcIdx: 0,
    core600FcFlipped: false,
    core600FcOnlyUnknown: false,
    core600FcOrder: null,
    core600QuizMode: "hanzi2meaning", // "hanzi2meaning" | "meaning2hanzi" | "listen2hanzi"
    core600Quiz: null,
    // Semantic Radicals (部首), Phonetic Swap Lab (形声字) & Pinyin IME Picker state
    components: { radicals: [], phonetics: [], pinyinPicker: [] },
    radTab: "radicals", // "radicals" | "phonetics" | "quiz" | "guide"
    radCat: "all",
    radQuery: "",
    radFilter: "all", // "all" | "learning" | "mastered"
    radSelectedId: "r-ren",
    phSelectedId: "ph-qing",
    phSelectedMemberIdx: 0,
    compQuizMode: "pairs", // "pairs" | "pinyin"
    compQuiz: null,
    pinyinQuiz: null,
    pinyinQuizScope: "10", // "10" | "all"
    // Personal Vocab Notebook (สมุดจดคำศัพท์ · 我的生词本) state
    nbTab: "list", // "list" | "flashcard" | "quiz"
    nbQuery: "",
    nbTag: "all",
    nbStatus: "all", // "all" | "learning" | "mastered"
    nbSort: "newest", // "newest" | "learning" | "pinyin"
    nbEditId: null,
    nbForm: { zh: "", pinyin: "", meaning: "", tag: "ชีวิตประจำวัน", customTag: "", example: "", note: "" },
    nbFormMsg: "",
    nbConfirmDeleteId: null,
    nbFcIdx: 0,
    nbFcFlipped: false,
    nbFcOnlyUnknown: false,
    nbFcOrder: null,
    nbQuizMode: "zh2meaning", // "zh2meaning" | "meaning2hanzi" | "listen2hanzi"
    nbQuiz: null,
    sidebarOpen: false,
    progress: loadProgress()
  };

  // ========================================================================
  // Utilities: HTML Escape, Tone-Colored Pinyin, Deterministic Shuffle, TTS
  // ========================================================================
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function detectTone(syllable) {
    if (/[āēīōūǖĀĒĪŌŪǕ]/.test(syllable)) return 1;
    if (/[áéíóúǘÁÉÍÓÚǗ]/.test(syllable)) return 2;
    if (/[ǎěǐǒǔǚǍĚǏǑǓǙ]/.test(syllable)) return 3;
    if (/[àèìòùǜÀÈÌÒÙǛ]/.test(syllable)) return 4;
    return 5;
  }

  function renderPinyin(py) {
    if (!py) return "";
    if (!state.toneColors) return esc(py);
    const parts = String(py).split(/(\s+|[,.;:!?'"“”‘’()—–\-·/]+)/);
    return parts
      .map((part) => {
        if (!part || /^(\s+|[,.;:!?'"“”‘’()—–\-·/]+)$/.test(part)) return esc(part);
        const t = detectTone(part);
        return `<span class="t${t}">${esc(part)}</span>`;
      })
      .join("");
  }

  function highlightVocabInLine(zhText, vocabList) {
    if (!zhText || !vocabList || !vocabList.length) return esc(zhText);
    const sorted = [...vocabList]
      .filter((v) => v.zh && v.zh.length > 0)
      .sort((a, b) => b.zh.length - a.zh.length);
    const escapedWords = sorted.map((v) => v.zh.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!escapedWords.length) return esc(zhText);
    const regex = new RegExp(`(${escapedWords.join("|")})`, "g");
    const vocabMap = new Map(sorted.map((v) => [v.zh, v]));
    return String(zhText)
      .split(regex)
      .map((p) => (vocabMap.has(p) ? `<span class="vocab-hit" data-vocab-zh="${esc(p)}" title="คลิกดูคำแปล">${esc(p)}</span>` : esc(p)))
      .join("");
  }

  function seededShuffle(arr, seedStr) {
    const out = arr.map((item, idx) => ({ item, idx }));
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
    for (let i = out.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    if (out.length > 1 && out.every((x, i) => x.idx === i)) {
      const tmp = out[0]; out[0] = out[1]; out[1] = tmp;
    }
    return out;
  }

  // Web Speech Chinese TTS
  let speechQueueTimer = null;
  function stopSpeech() {
    if (speechQueueTimer) { clearTimeout(speechQueueTimer); speechQueueTimer = null; }
    try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch (_) {}
    document.querySelectorAll(".text-line.speaking").forEach((el) => el.classList.remove("speaking"));
  }

  function speakZh(text, rateOverride, highlightSelector, onEnd) {
    stopSpeech();
    if (!text) return;
    if (highlightSelector) {
      const el = document.querySelector(highlightSelector);
      if (el) el.classList.add("speaking");
    }
    if (!("speechSynthesis" in window)) { if (onEnd) onEnd(); return; }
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

  function playLineBlock(blockKey) {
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
      speakZh(text, state.audioSpeed, sel, () => { speechQueueTimer = setTimeout(next, 260); });
    }
    next();
  }

  // ========================================================================
  // State Accessors
  // ========================================================================
  function getActiveLesson() {
    return state.lessons.find((l) => l.id === state.activeLessonId) || state.byLevel[state.level][0] || state.lessons[0];
  }

  function getLessonExState(lessonId) {
    if (!state.exerciseState[lessonId]) {
      state.exerciseState[lessonId] = { answers: {}, orderPlaced: {}, checked: {}, scriptOpen: {} };
    }
    return state.exerciseState[lessonId];
  }

  function wordKey(lessonId, zh) { return `${lessonId}::${zh}`; }

  function getLevelStats(level) {
    const list = state.byLevel[level] || [];
    const done = list.filter((l) => state.progress.completedLessons[l.id]).length;
    return { total: list.length, done, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
  }

  function updateHeaderProgress() {
    const total = state.lessons.length;
    const done = Object.keys(state.progress.completedLessons).filter((id) => state.progress.completedLessons[id]).length;
    const badge = document.getElementById("overall-progress-badge");
    if (badge) {
      if (state.appMode === "notebook") {
        const notes = state.progress.myNotes || [];
        const mCount = notes.filter((n) => n.mastered).length;
        badge.textContent = `จดแล้ว ${notes.length} คำ (จำได้ ${mCount})`;
      } else {
        badge.textContent = `เรียนจบ ${done} / ${total} บท`;
      }
    }
    const nbBtn = document.querySelector('.mode-btn[data-app-mode="notebook"]');
    if (nbBtn) {
      const nLen = (state.progress.myNotes || []).length;
      nbBtn.textContent = nLen > 0 ? `สมุดจดศัพท์ (${nLen})` : "สมุดจดศัพท์";
    }
  }

  function renderLevelStrip() {
    const container = document.getElementById("level-strip-inner");
    if (!container) return;
    container.innerHTML = LEVELS.map((lv) => {
      const stats = getLevelStats(lv.level);
      const isActive = state.level === lv.level && state.appMode !== "core600" && state.appMode !== "radicals" && state.appMode !== "notebook" && state.appMode !== "saved";
      return `
        <button class="level-pill ${isActive ? "active" : ""}" data-select-level="${lv.level}" type="button">
          <div class="level-pill-top">
            <span class="level-pill-name">${lv.name}</span>
            <span class="badge ${isActive ? "badge-seal" : "badge-neutral"}">${lv.cefr}</span>
          </div>
          <div class="level-pill-meta">${lv.sub} · ${stats.done}/${stats.total} บท</div>
          <div class="level-mini-bar"><span style="width:${stats.pct}%"></span></div>
        </button>
      `;
    }).join("");
  }

  function render() {
    updateHeaderProgress();
    renderLevelStrip();

    document.querySelectorAll(".mode-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.appMode === state.appMode);
    });

    const root = document.getElementById("app-root");
    if (!root) return;

    if (state.appMode === "textbook") renderTextbookView(root);
    else if (state.appMode === "core600") renderCore600View(root);
    else if (state.appMode === "radicals") renderRadicalsView(root);
    else if (state.appMode === "notebook") renderNotebookView(root);
    else if (state.appMode === "vocab") renderVocabBankView(root);
    else if (state.appMode === "saved") renderSavedClipsView(root);
    else renderMockExamView(root);
  }

  // ========================================================================
  // MODE 1: Textbook View (Sidebar + Structured Lesson Sections)
  // ========================================================================
  function renderTextbookView(root) {
    const levelInfo = LEVELS.find((x) => x.level === state.level);
    const levelLessons = state.byLevel[state.level] || [];
    const lesson = getActiveLesson();

    if (!lesson) {
      root.innerHTML = `<div class="fullpage-container"><div class="card">กำลังโหลดข้อมูลบทเรียน...</div></div>`;
      return;
    }

    const q = state.searchQuery.trim().toLowerCase();
    const filtered = levelLessons.filter((item) => {
      if (state.volumeFilter !== "all" && item.book !== state.volumeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.titleTh.toLowerCase().includes(q) ||
        item.pinyin.toLowerCase().includes(q) ||
        String(item.lesson) === q ||
        (item.vocab || []).some((v) => v.zh.includes(q) || v.th.toLowerCase().includes(q))
      );
    });

    const units = [];
    const unitMap = new Map();
    filtered.forEach((item) => {
      const u = item.unit || item.book;
      if (!unitMap.has(u)) {
        const grp = { unit: u, items: [] };
        unitMap.set(u, grp);
        units.push(grp);
      }
      unitMap.get(u).items.push(item);
    });

    const stats = getLevelStats(state.level);
    const hasMultiBooks = levelInfo.books.length > 1;
    const isDone = !!state.progress.completedLessons[lesson.id];
    const lessonIdx = levelLessons.findIndex((l) => l.id === lesson.id);
    const prevLesson = lessonIdx > 0 ? levelLessons[lessonIdx - 1] : null;
    const nextLesson = lessonIdx >= 0 && lessonIdx < levelLessons.length - 1 ? levelLessons[lessonIdx + 1] : null;

    const sidebarHtml = `
      <aside class="sidebar ${state.sidebarOpen ? "open" : ""}" id="chapter-sidebar" aria-label="สารบัญบทเรียน">
        <div class="sidebar-header">
          <div class="sidebar-book-info">
            <span class="sidebar-book-title">สารบัญ ${levelInfo.name}</span>
            <span class="sidebar-book-stats">${stats.done}/${stats.total} บท (${stats.pct}%)</span>
          </div>
          <input id="chapter-search" class="search-input" type="search" placeholder="ค้นหาบท ชื่อเรื่อง หรือคำศัพท์..." value="${esc(state.searchQuery)}" />
          ${
            hasMultiBooks
              ? `<div class="volume-filter">
                  <button class="vol-btn ${state.volumeFilter === "all" ? "active" : ""}" data-vol="all" type="button">ทั้งหมด</button>
                  ${levelInfo.books
                    .map(
                      (bk) =>
                        `<button class="vol-btn ${state.volumeFilter === bk ? "active" : ""}" data-vol="${esc(bk)}" type="button">${esc(bk.replace("HSK ", "เล่ม "))}</button>`
                    )
                    .join("")}
                </div>`
              : ""
          }
        </div>
        <div class="chapter-list">
          ${
            units.length === 0
              ? `<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:13px;">ไม่พบบทเรียนที่ค้นหา</div>`
              : units
                  .map(
                    (g) => `
                <div class="unit-group">
                  <div class="unit-heading">${esc(g.unit)}</div>
                  ${g.items
                    .map((item) => {
                      const active = item.id === lesson.id;
                      const done = !!state.progress.completedLessons[item.id];
                      const sc = state.progress.exerciseScores[item.id];
                      return `
                        <button class="chapter-item ${active ? "active" : ""} ${done ? "done" : ""}" data-select-lesson="${esc(item.id)}" type="button">
                          <span class="chapter-num">${done ? "✓" : item.lesson}</span>
                          <span class="chapter-meta">
                            <span class="chapter-zh" style="display:block;">第${item.lesson}课 ${esc(item.title)}</span>
                            <span class="chapter-th" style="display:block;">${esc(item.titleTh)}</span>
                          </span>
                          ${sc ? `<span class="chapter-score-badge">${sc.score}/${sc.total}</span>` : ""}
                        </button>
                      `;
                    })
                    .join("")}
                </div>`
                  )
                  .join("")
          }
        </div>
      </aside>
    `;

    const tabContentHtml = renderLessonTabContent(lesson);

    root.innerHTML = `
      <div class="workspace">
        ${sidebarHtml}
        <main class="main-content">
          <section class="lesson-header-card">
            <div class="lesson-breadcrumbs">
              <div class="tag-row">
                <span class="badge badge-seal">${esc(lesson.book)}</span>
                <span class="badge badge-ink">第 ${lesson.lesson} 课 · บทที่ ${lesson.lesson}</span>
                <span class="badge badge-neutral">${esc(lesson.unit)}</span>
              </div>
              <div class="lesson-header-actions">
                <button class="btn btn-sm" id="speak-title-btn" type="button">🔊 ฟังชื่อบท</button>
                <button class="btn btn-sm ${isDone ? "btn-jade" : ""}" id="toggle-complete-btn" type="button">
                  ${isDone ? "✓ เรียนจบบทนี้แล้ว" : "○ ทำเครื่องหมายว่าเรียนจบ"}
                </button>
              </div>
            </div>
            <div class="lesson-title-block">
              <div>
                <h2 class="lesson-title-zh">${esc(lesson.title)}</h2>
                <div class="lesson-title-pinyin">${renderPinyin(lesson.pinyin)}</div>
                <p class="lesson-title-th">${esc(lesson.titleTh)}</p>
                <p class="lesson-summary">${esc(lesson.summaryTh)}</p>
              </div>
            </div>
          </section>

          <nav class="lesson-tabs" aria-label="หัวข้อในบทเรียน">
            <button class="tab-btn ${state.activeTab === "all" ? "active" : ""}" data-tab="all" type="button">
              📖 ครบทุกหัวข้อ
            </button>
            <button class="tab-btn ${state.activeTab === "content" ? "active" : ""}" data-tab="content" type="button">
              ① เนื้อหา <span class="tab-count">课文</span>
            </button>
            <button class="tab-btn ${state.activeTab === "dialogue" ? "active" : ""}" data-tab="dialogue" type="button">
              ② บทสนทนา <span class="tab-count">${(lesson.dialogues || []).length}</span>
            </button>
            <button class="tab-btn ${state.activeTab === "grammar" ? "active" : ""}" data-tab="grammar" type="button">
              ③ แกรมมาร์ <span class="tab-count">${(lesson.grammar || []).length}</span>
            </button>
            <button class="tab-btn ${state.activeTab === "vocab" ? "active" : ""}" data-tab="vocab" type="button">
              ④ คำศัพท์ <span class="tab-count">${(lesson.vocab || []).length}</span>
            </button>
            <button class="tab-btn ${state.activeTab === "exercises" ? "active" : ""}" data-tab="exercises" type="button">
              ⑤ แบบฝึกหัด <span class="tab-count">${(lesson.exercises || []).length}</span>
            </button>
          </nav>

          <div id="lesson-tab-body">${tabContentHtml}</div>

          <div class="lesson-footer-nav">
            <div>
              ${
                prevLesson
                  ? `<button class="btn" data-select-lesson="${esc(prevLesson.id)}" type="button">← บทก่อนหน้า: 第${prevLesson.lesson}课 ${esc(prevLesson.title)}</button>`
                  : `<span></span>`
              }
            </div>
            <div>
              ${
                nextLesson
                  ? `<button class="btn btn-primary" data-select-lesson="${esc(nextLesson.id)}" type="button">บทถัดไป: 第${nextLesson.lesson}课 ${esc(nextLesson.title)} →</button>`
                  : `<button class="btn btn-jade" data-app-mode="exam" type="button">🎉 จบระดับ ${levelInfo.name} · ไปทำข้อสอบจำลอง →</button>`
              }
            </div>
          </div>
        </main>
      </div>
    `;

    const backdrop = document.getElementById("sidebar-backdrop");
    if (backdrop) backdrop.classList.toggle("open", state.sidebarOpen);

    // Initialize Tianzige writing canvas whenever the Vocab section is rendered ("all" or "vocab")
    if (state.activeTab === "all" || state.activeTab === "vocab") {
      initTianzigeBoard();
    }
  }

  // ========================================================================
  // Shared Reading Display Toolbar (Pinyin / Tones / Thai / Speed)
  // ========================================================================
  function renderReadingToolbar() {
    return `
      <div class="reading-toolbar">
        <div class="toggle-group">
          <button class="pill-toggle ${state.showPinyin ? "on" : ""}" data-toggle="showPinyin" type="button">พินอิน (拼音)</button>
          <button class="pill-toggle ${state.toneColors ? "on" : ""}" data-toggle="toneColors" type="button">สีวรรณยุกต์</button>
          <button class="pill-toggle ${state.showThai ? "on" : ""}" data-toggle="showThai" type="button">คำแปลไทย</button>
          <button class="pill-toggle ${state.audioSpeed < 0.85 ? "on" : ""}" data-toggle="slowAudio" type="button">
            ${state.audioSpeed < 0.85 ? "🐢 เสียงช้า 0.75x" : "⚡ ความเร็วปกติ 1.0x"}
          </button>
        </div>
        ${
          state.toneColors
            ? `<div class="tone-legend">
                <span class="t1">● เสียง 1 (ā)</span>
                <span class="t2">● เสียง 2 (á)</span>
                <span class="t3">● เสียง 3 (ǎ)</span>
                <span class="t4">● เสียง 4 (à)</span>
              </div>`
            : ""
        }
      </div>
    `;
  }

  function renderLinesBlock(block, blockKey, badgeText, badgeCls, lesson) {
    if (!block || !block.lines || !block.lines.length) return "";
    const cleanTitle = (block.label || "").replace(/^(课文|บทสนทนา)\s*\d*\s*·?\s*/, "") || block.label;
    return `
      <div class="card">
        <div class="card-header">
          <h4 class="card-title"><span class="badge ${badgeCls}">${esc(badgeText)}</span> ${esc(cleanTitle)}</h4>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-sm btn-primary" data-play-block="${esc(blockKey)}" type="button">▶ ฟังทั้งบท</button>
            <button class="btn btn-sm" data-stop-audio="1" type="button">■ หยุด</button>
          </div>
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">
          💡 คำที่มีเส้นประด้านล่างคือคำศัพท์ใหม่ (生词) — คลิกเพื่อดูความหมายทันที
        </div>
        <div>
          ${block.lines
            .map(
              (line, lIdx) => `
            <div class="text-line" data-line-id="${esc(blockKey)}-l${lIdx}">
              <span class="speaker-tag">${esc(line.speaker || "A")}</span>
              <div class="line-body">
                <div class="line-zh">${highlightVocabInLine(line.zh, lesson.vocab)}</div>
                ${state.showPinyin ? `<div class="line-py">${renderPinyin(line.pinyin)}</div>` : ""}
                ${state.showThai ? `<div class="line-th">${esc(line.th)}</div>` : ""}
              </div>
              <button class="icon-btn btn-sm" data-speak-line="${esc(blockKey)}-l${lIdx}" data-speak="${esc(line.zh)}" type="button" title="ฟังประโยคนี้">🔊</button>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `;
  }

  // ========================================================================
  // Lesson Section Renderers: ALL / เนื้อหา / บทสนทนา / แกรมมาร์ / คำศัพท์ / แบบฝึกหัด
  // ========================================================================
  function renderLessonTabContent(lesson) {
    if (state.activeTab === "all") {
      return `
        <div class="quick-jump-bar" aria-label="ข้ามไปยังหัวข้อ">
          <span style="font-size:12px;color:var(--text-muted);font-weight:600;">ข้ามไปยังส่วน:</span>
          <a class="jump-pill" href="#sec-content">① เนื้อหา</a>
          <a class="jump-pill" href="#sec-dialogue">② บทสนทนา</a>
          <a class="jump-pill" href="#sec-grammar">③ แกรมมาร์</a>
          <a class="jump-pill" href="#sec-vocab">④ คำศัพท์</a>
          <a class="jump-pill" href="#sec-exercises">⑤ แบบฝึกหัด</a>
        </div>
        ${renderReadingToolbar()}
        <section id="sec-content" class="section-block">
          <div class="section-banner">
            <h3 class="section-banner-title"><span class="badge badge-seal">ส่วนที่ 1</span> เนื้อหาประจำบท (课文与核心内容)</h3>
            <button class="btn btn-sm" data-tab="content" type="button">ดูเฉพาะส่วนนี้</button>
          </div>
          ${renderSectionContent(lesson, false)}
        </section>
        <section id="sec-dialogue" class="section-block">
          <div class="section-banner sec-dialogue">
            <h3 class="section-banner-title"><span class="badge badge-ink">ส่วนที่ 2</span> บทสนทนา (情景对话)</h3>
            <button class="btn btn-sm" data-tab="dialogue" type="button">ดูเฉพาะส่วนนี้</button>
          </div>
          ${renderSectionDialogue(lesson, false)}
        </section>
        <section id="sec-grammar" class="section-block">
          <div class="section-banner sec-grammar">
            <h3 class="section-banner-title"><span class="badge badge-ochre">ส่วนที่ 3</span> แกรมมาร์และหลักการใช้ (语法与辨析)</h3>
            <button class="btn btn-sm" data-tab="grammar" type="button">ดูเฉพาะส่วนนี้</button>
          </div>
          ${renderSectionGrammar(lesson)}
        </section>
        <section id="sec-vocab" class="section-block">
          <div class="section-banner sec-vocab">
            <h3 class="section-banner-title"><span class="badge badge-jade">ส่วนที่ 4</span> คำศัพท์ บัตรคำ และฝึกคัดอักษร (生词与写字)</h3>
            <button class="btn btn-sm" data-tab="vocab" type="button">ดูเฉพาะส่วนนี้</button>
          </div>
          ${renderSectionVocab(lesson)}
        </section>
        <section id="sec-exercises" class="section-block">
          <div class="section-banner sec-exercise">
            <h3 class="section-banner-title"><span class="badge badge-seal">ส่วนที่ 5</span> แบบฝึกหัดท้ายบท (课后练习)</h3>
            <button class="btn btn-sm" data-tab="exercises" type="button">ดูเฉพาะส่วนนี้</button>
          </div>
          ${renderSectionExercises(lesson)}
        </section>
      `;
    }
    if (state.activeTab === "content") return renderSectionContent(lesson, true);
    if (state.activeTab === "dialogue") return renderSectionDialogue(lesson, true);
    if (state.activeTab === "grammar") return renderSectionGrammar(lesson);
    if (state.activeTab === "vocab") return renderSectionVocab(lesson);
    if (state.activeTab === "exercises") return renderSectionExercises(lesson);
    return "";
  }

  // SECTION 1: เนื้อหา (Lesson Content, Core Reading, Warm-up, Culture/Phonetics)
  function renderSectionContent(lesson, showToolbar) {
    const cs = lesson.contentSection || {};
    const sp = lesson.special || {};
    const culturePoint = (sp.points && sp.points[1]) || null;

    const overviewCard = `
      <div class="card">
        <div class="card-header">
          <h4 class="card-title"><span class="badge badge-seal">สาระสำคัญ</span> ภาพรวมเนื้อหาบทที่ ${lesson.lesson}</h4>
          <span class="badge badge-neutral">${esc(lesson.book)}</span>
        </div>
        <p style="margin:0;font-size:15px;line-height:1.7;color:var(--text-main);">${esc(cs.overviewTh || lesson.summaryTh)}</p>
        ${
          cs.keyPointsTh && cs.keyPointsTh.length
            ? `<div style="margin-top:14px;">
                <div style="font-size:12.5px;font-weight:700;color:var(--text-muted);">ประเด็นหลักที่ต้องรู้ในบทนี้:</div>
                <ul class="key-points-list">
                  ${cs.keyPointsTh.map((pt, i) => `<li><span class="badge badge-jade">${i + 1}</span><span>${esc(pt)}</span></li>`).join("")}
                </ul>
              </div>`
            : ""
        }
        ${cs.usageTipTh ? `<div class="usage-tip-box">💡 ${esc(cs.usageTipTh)}</div>` : ""}
      </div>
    `;

    const warmupCard = `
      <div class="card">
        <div class="card-header">
          <h4 class="card-title"><span class="badge badge-ochre">热身</span> คำสำคัญอุ่นเครื่องก่อนเรียน</h4>
          <span style="font-size:12px;color:var(--text-muted);">แตะการ์ดเพื่อฟังเสียงและเปิดคำแปล</span>
        </div>
        <div class="warmup-grid">
          ${(lesson.warmup || [])
            .map((w, idx) => {
              const key = `${lesson.id}-w-${idx}`;
              const shown = !!state.warmupRevealed[key];
              return `
                <button class="warmup-card" data-warmup-key="${esc(key)}" data-speak="${esc(w.zh)}" type="button">
                  <div class="warmup-zh">${esc(w.zh)}</div>
                  <div class="warmup-py">${state.showPinyin ? renderPinyin(w.pinyin) : "คลิกเพื่อฟังเสียง"}</div>
                  <div class="warmup-th">${shown ? `✓ ${esc(w.th)}` : "แตะเพื่อดูความหมายภาษาไทย"}</div>
                </button>
              `;
            })
            .join("")}
        </div>
      </div>
    `;

    const readingHtml = cs.reading
      ? (showToolbar ? renderReadingToolbar() : "") +
        renderLinesBlock(cs.reading, "reading", lesson.level >= 5 ? "课文 · บทอ่านหลัก" : "短文 · บทอ่านเนื้อหา", "badge-seal", lesson)
      : "";

    const cultureCard = culturePoint
      ? `
      <div class="card">
        <div class="card-header">
          <h4 class="card-title"><span class="badge badge-ochre">ความรู้เสริม</span> ${esc(culturePoint.heading)}</h4>
        </div>
        <p style="margin:0;font-size:14px;line-height:1.65;color:var(--text-main);">${esc(culturePoint.content)}</p>
        ${
          culturePoint.items && culturePoint.items.length
            ? `<ul class="special-item-list">${culturePoint.items.map((it) => `<li>${esc(it)}</li>`).join("")}</ul>`
            : ""
        }
      </div>
    `
      : "";

    return overviewCard + readingHtml + warmupCard + cultureCard;
  }

  // SECTION 2: บทสนทนา (Dialogues)
  function renderSectionDialogue(lesson, showToolbar) {
    const dlgs = lesson.dialogues || [];
    if (!dlgs.length) {
      return `<div class="card" style="color:var(--text-muted);">ไม่พบบทสนทนาในบทเรียนนี้</div>`;
    }
    return (
      (showToolbar ? renderReadingToolbar() : "") +
      dlgs
        .map((dlg, idx) => renderLinesBlock(dlg, `dlg-${idx}`, `บทสนทนา ${idx + 1}`, "badge-ink", lesson))
        .join("")
    );
  }

  // SECTION 3: แกรมมาร์ (Grammar + Synonym/Phonetic Rules)
  function renderSectionGrammar(lesson) {
    const sp = lesson.special || {};
    const grammarComparePoint = (sp.points && sp.points[0]) || null;

    const grammarCards = (lesson.grammar || [])
      .map(
        (g, idx) => `
      <div class="grammar-box">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="badge badge-ochre">แกรมมาร์ ${idx + 1} · 语言点</span>
          <h4 style="margin:0;font-size:17px;">${esc(g.title)}</h4>
        </div>
        <div class="grammar-pattern">${esc(g.pattern)}</div>
        <p style="margin:4px 0 12px;color:var(--text-main);line-height:1.65;">${esc(g.explanation)}</p>
        <div>
          <div style="font-size:12px;font-weight:700;color:var(--text-muted);margin-bottom:4px;">ตัวอย่างประโยค (例句)</div>
          ${(g.examples || [])
            .map(
              (ex) => `
            <div class="grammar-example">
              <div>
                <div style="font-size:17px;font-weight:600;color:var(--text-main);">${esc(ex.zh)}</div>
                <div style="font-size:13.5px;color:var(--text-muted);">${renderPinyin(ex.pinyin)}</div>
                <div style="font-size:13.5px;color:var(--accent-ink);margin-top:2px;">${esc(ex.th)}</div>
              </div>
              <button class="icon-btn btn-sm" data-speak="${esc(ex.zh)}" type="button" title="ฟังประโยคตัวอย่าง">🔊</button>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `
      )
      .join("");

    const compareCard = grammarComparePoint
      ? `
      <div class="card">
        <div class="card-header">
          <h4 class="card-title"><span class="badge badge-ink">จุดเน้น & ข้อควรระวัง</span> ${esc(grammarComparePoint.heading)}</h4>
        </div>
        <p style="margin:0;font-size:14px;line-height:1.65;color:var(--text-main);">${esc(grammarComparePoint.content)}</p>
        ${
          grammarComparePoint.items && grammarComparePoint.items.length
            ? `<ul class="special-item-list">${grammarComparePoint.items.map((it) => `<li>${esc(it)}</li>`).join("")}</ul>`
            : ""
        }
      </div>
    `
      : "";

    return grammarCards + compareCard;
  }

  // SECTION 4: คำศัพท์ (Vocabulary Table + Flashcards + Tianzige Writing Board)
  function renderSectionVocab(lesson) {
    const vocab = lesson.vocab || [];
    const knownCount = vocab.filter((v) => state.progress.knownWords[wordKey(lesson.id, v.zh)]).length;

    const headerBar = `
      <div class="card" style="padding:14px 18px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <strong>คำศัพท์ประจำบท (生词)</strong>
            <span style="margin-left:8px;font-size:13px;color:var(--text-muted);">จำได้แล้ว ${knownCount} / ${vocab.length} คำ</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-sm ${state.vocabView === "table" ? "btn-primary" : ""}" data-vocab-view="table" type="button">📋 ตารางคำศัพท์</button>
            <button class="btn btn-sm ${state.vocabView === "flashcard" ? "btn-primary" : ""}" data-vocab-view="flashcard" type="button">🃏 บัตรคำ (Flashcards)</button>
          </div>
        </div>
      </div>
    `;

    let vocabBody = "";
    if (state.vocabView === "flashcard") {
      let deck = vocab.map((v, i) => ({ ...v, _origIdx: i }));
      if (state.flashcardOnlyUnknown) {
        deck = deck.filter((v) => !state.progress.knownWords[wordKey(lesson.id, v.zh)]);
      }
      if (state.flashcardOrder && state.flashcardOrder.lessonId === lesson.id && !state.flashcardOnlyUnknown) {
        deck = state.flashcardOrder.indices.map((idx) => ({ ...vocab[idx], _origIdx: idx })).filter(Boolean);
      }
      if (deck.length === 0) {
        vocabBody = `
          <div class="card" style="text-align:center;padding:32px;">
            <div style="font-size:28px;margin-bottom:8px;">🎉</div>
            <h4>ยอดเยี่ยม! คุณจำคำศัพท์ครบทุกคำในบทนี้แล้ว</h4>
            <button class="btn btn-primary" data-fc-filter="all" type="button" style="margin-top:10px;">ทบทวนทั้งหมดอีกครั้ง</button>
          </div>`;
      } else {
        const idx = Math.max(0, Math.min(state.flashcardIndex, deck.length - 1));
        const card = deck[idx];
        const isKnown = !!state.progress.knownWords[wordKey(lesson.id, card.zh)];
        vocabBody = `
          <div class="card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
              <span class="badge badge-neutral">ใบที่ ${idx + 1} / ${deck.length}</span>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button class="btn btn-sm ${state.flashcardOnlyUnknown ? "btn-primary" : ""}" data-fc-filter="${state.flashcardOnlyUnknown ? "all" : "unknown"}" type="button">
                  ${state.flashcardOnlyUnknown ? "แสดงเฉพาะคำที่ยังไม่จำ ✓" : "กรองเฉพาะคำที่ยังไม่จำ"}
                </button>
                <button class="btn btn-sm" data-fc-shuffle="1" type="button">🔀 สลับการ์ด</button>
              </div>
            </div>
            <div class="flashcard-stage">
              <div class="flashcard" id="flashcard-box" data-fc-flip="1">
                <span class="badge badge-ink">${esc(card.pos)} · ${esc(card.posTh)}</span>
                <div class="flashcard-zh">${esc(card.zh)}</div>
                ${
                  state.flashcardFlipped
                    ? `<div class="flashcard-py">${renderPinyin(card.pinyin)}</div>
                       <div class="flashcard-th">${esc(card.th)}</div>
                       <div style="font-size:14px;color:var(--text-muted);margin-top:8px;max-width:440px;">ตัวอย่าง: ${esc(card.ex)}</div>`
                    : `<div style="font-size:13px;color:var(--text-muted);margin-top:10px;">แตะการ์ดเพื่อดูพินอิน ความหมาย และตัวอย่างประโยค</div>`
                }
              </div>
              <div class="flashcard-controls">
                <button class="btn" data-fc-nav="-1" type="button">← ก่อนหน้า</button>
                <button class="btn" data-speak="${esc(card.zh)}" type="button">🔊 ฟังเสียงคำ</button>
                <button class="btn ${isKnown ? "btn-jade" : ""}" data-toggle-known="${esc(card.zh)}" type="button">${isKnown ? "✓ จำได้แล้ว" : "○ จำได้แล้ว"}</button>
                <button class="btn btn-primary" data-fc-nav="1" type="button">ถัดไป →</button>
              </div>
            </div>
          </div>`;
      }
    } else {
      vocabBody = `
        <div class="card" style="padding:0;overflow:hidden;">
          <div class="vocab-table-wrap">
            <table class="vocab-table">
              <thead>
                <tr>
                  <th style="width:44px;">#</th>
                  <th>อักษรจีน (生词)</th>
                  <th>พินอิน (拼音)</th>
                  <th>ชนิดคำ</th>
                  <th>ความหมาย & ประโยคตัวอย่าง</th>
                  <th style="width:128px;text-align:right;">ฝึกฝน</th>
                </tr>
              </thead>
              <tbody>
                ${vocab
                  .map((v, i) => {
                    const isKnown = !!state.progress.knownWords[wordKey(lesson.id, v.zh)];
                    const isNoted = isSavedInNotebook(v.zh);
                    return `
                      <tr>
                        <td style="color:var(--text-muted);font-weight:600;">${i + 1}</td>
                        <td><div class="vocab-word-zh">${esc(v.zh)}</div></td>
                        <td style="font-weight:600;white-space:nowrap;">${renderPinyin(v.pinyin)}</td>
                        <td><span class="badge badge-neutral">${esc(v.pos)} · ${esc(v.posTh)}</span></td>
                        <td>
                          <div style="font-weight:600;color:var(--text-main);">${esc(v.th)}</div>
                          <div class="vocab-ex">
                            <span>${esc(v.ex)}</span>
                            <button class="icon-btn btn-sm" style="padding:2px 6px;margin-left:4px;" data-speak="${esc(v.ex)}" type="button" title="ฟังประโยคตัวอย่าง">🔊</button>
                          </div>
                        </td>
                        <td style="text-align:right;white-space:nowrap;">
                          <button class="icon-btn btn-sm" data-speak="${esc(v.zh)}" type="button" title="ฟังเสียงคำศัพท์">🔊</button>
                          <button class="icon-btn btn-sm" data-quick-save-vocab="${esc(lesson.id)}::${esc(v.zh)}" type="button" style="margin-left:4px;${isNoted ? "border-color:var(--accent-jade);color:var(--accent-jade);" : ""}" title="${isNoted ? "จดลงสมุดแล้ว" : "จดคำนี้ลงสมุดส่วนตัว"}">${isNoted ? "✓📓" : "📓"}</button>
                          <button class="btn btn-sm ${isKnown ? "btn-jade" : ""}" data-toggle-known="${esc(v.zh)}" type="button" style="margin-left:4px;">${isKnown ? "✓ จำได้" : "จำได้"}</button>
                        </td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>`;
    }

    // Tianzige Writing Board right inside Vocab section!
    const sp = lesson.special || {};
    const chars = (sp.practiceChars && sp.practiceChars.length)
      ? sp.practiceChars
      : vocab.map((v) => v.zh[0]).filter(Boolean).slice(0, 5);
    if (!state.selectedChar || !chars.includes(state.selectedChar)) {
      state.selectedChar = chars[0] || "汉";
    }

    const writingBoard = `
      <div class="card">
        <div class="card-header">
          <h4 class="card-title"><span class="badge badge-seal">写汉字</span> กระดานฝึกคัดอักษรจีนในตารางเถียนจื้อเก๋อ (田字格)</h4>
          <span style="font-size:12px;color:var(--text-muted);">เลือกตัวอักษรจากคำศัพท์ประจำบทแล้วลากเขียนตามลายน้ำ</span>
        </div>
        <div class="tianzige-panel">
          <div class="tianzige-wrap">
            <canvas id="tianzige-canvas" class="tianzige-canvas" width="480" height="480"></canvas>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
              <button class="btn btn-sm" id="tz-undo" type="button">↩ ย้อนกลับ</button>
              <button class="btn btn-sm" id="tz-clear" type="button">🗑 ล้างกระดาน</button>
              <button class="btn btn-sm ${state.showWatermark ? "btn-primary" : ""}" id="tz-watermark" type="button">
                ${state.showWatermark ? "👁 ซ่อนลายน้ำ" : "👁 แสดงลายน้ำ"}
              </button>
            </div>
          </div>
          <div>
            <div style="font-size:13px;font-weight:700;color:var(--text-muted);">เลือกอักษรประจำบทเพื่อฝึกคัด:</div>
            <div class="char-picker">
              ${chars.map((ch) => `<button class="char-chip ${state.selectedChar === ch ? "active" : ""}" data-pick-char="${esc(ch)}" type="button">${esc(ch)}</button>`).join("")}
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
              <button class="btn btn-sm" data-speak="${esc(state.selectedChar)}" type="button">🔊 ฟังเสียงอักษร 「${esc(state.selectedChar)}」</button>
              <button class="btn btn-sm ${state.brushColor === "ink" ? "btn-primary" : ""}" data-brush="ink" type="button">🖋 หมึกดำ</button>
              <button class="btn btn-sm ${state.brushColor === "red" ? "btn-primary" : ""}" data-brush="red" type="button">🖌 หมึกแดงชาด</button>
            </div>
            <div style="padding:12px 14px;border-radius:10px;background:var(--bg-subtle);font-size:13px;color:var(--text-muted);line-height:1.6;">
              <strong>หลักลำดับขีดพื้นฐาน (笔顺规则):</strong> ขีดนอนก่อนขีดตั้ง (先横后竖) · ลากซ้ายก่อนขวา (先撇后捺) · บนลงล่าง (从上到下) · ซ้ายไปขวา (从左到右) · นอกเข้าในแล้วค่อยปิดกรอบ (先外后内再封口)
            </div>
          </div>
        </div>
      </div>
    `;

    return headerBar + vocabBody + writingBoard;
  }

  // SECTION 5: แบบฝึกหัด (Workbook Exercises)
  function renderSectionExercises(lesson) {
    const exList = lesson.exercises || [];
    const exSt = getLessonExState(lesson.id);

    let correctCount = 0;
    let answeredCount = 0;
    exList.forEach((_, idx) => {
      if (exSt.checked[idx] !== undefined) {
        answeredCount++;
        if (exSt.checked[idx] === true) correctCount++;
      }
    });

    const summaryBar = `
      <div class="card" style="padding:14px 18px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <strong>แบบฝึกหัดท้ายบท (练习册)</strong>
            <span style="margin-left:10px;font-size:13px;color:var(--text-muted);">
              ตอบแล้ว ${answeredCount}/${exList.length} ข้อ · คะแนน <strong style="color:var(--accent-jade);">${correctCount}/${exList.length}</strong>
            </span>
          </div>
          <button class="btn btn-sm" data-reset-ex="1" type="button">↻ ทำแบบฝึกหัดใหม่</button>
        </div>
      </div>
    `;

    return summaryBar + exList.map((ex, idx) => renderSingleExerciseCard(ex, idx, lesson.id, exSt, false)).join("");
  }

  function renderSingleExerciseCard(ex, idx, scopeId, exSt, isExam) {
    const isChecked = exSt.checked[idx] !== undefined;
    const isOk = exSt.checked[idx] === true;
    const typeLabels = {
      listening: { tag: "听力 · การฟัง", cls: "badge-seal" },
      choice: { tag: "选词填空 · คำศัพท์และแกรมมาร์", cls: "badge-ink" },
      order: { tag: "连词成句 · เรียงคำเป็นประโยค", cls: "badge-ochre" },
      reading: { tag: "阅读 / 辨析 · การอ่านและวิเคราะห์", cls: "badge-jade" }
    };
    const meta = typeLabels[ex.type] || { tag: "练习", cls: "badge-neutral" };
    const statusClass = isChecked ? (isOk ? "is-correct" : "is-wrong") : "";

    let bodyHtml = "";
    if (ex.type === "listening") {
      const showScript = !!exSt.scriptOpen[idx] || isChecked;
      bodyHtml = `
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0;">
          <button class="btn btn-primary btn-sm" data-speak="${esc(ex.audioZh)}" data-rate="0.95" type="button">🔊 ฟังเสียง (ปกติ)</button>
          <button class="btn btn-sm" data-speak="${esc(ex.audioZh)}" data-rate="0.72" type="button">🐢 ฟังช้า (0.7x)</button>
          <button class="btn btn-sm" data-toggle-script="${idx}" type="button">${showScript ? "ซ่อนสคริปต์" : "📄 ดูข้อความเสียง"}</button>
        </div>
        ${
          showScript
            ? `<div class="passage-box" style="margin-top:8px;">
                <div>${esc(ex.audioZh)}</div>
                <div style="font-size:13px;color:var(--text-muted);margin-top:2px;">${renderPinyin(ex.audioPinyin)}</div>
              </div>`
            : ""
        }
        <div style="font-weight:600;margin-top:10px;font-size:15px;">${esc(ex.question)}</div>
        ${renderOptionsGrid(ex, idx, exSt)}
      `;
    } else if (ex.type === "choice") {
      bodyHtml = `<div class="passage-box">${esc(ex.question)}</div>${renderOptionsGrid(ex, idx, exSt)}`;
    } else if (ex.type === "reading") {
      bodyHtml = `
        ${ex.passage ? `<div class="passage-box">${esc(ex.passage)}</div>` : ""}
        <div style="font-weight:600;margin-top:6px;font-size:15px;">${esc(ex.question)}</div>
        ${renderOptionsGrid(ex, idx, exSt)}
      `;
    } else if (ex.type === "order") {
      const correctTokens = ex.correctOrder || [];
      const shuffled = seededShuffle(correctTokens, `${scopeId}-order-${idx}`);
      const placed = exSt.orderPlaced[idx] || [];
      bodyHtml = `
        <div style="font-size:13px;color:var(--text-muted);margin-top:4px;">คลิกคำด้านล่างเพื่อเรียงลำดับประโยค (คลิกคำในกรอบเพื่อนำออก)</div>
        <div class="order-tray" aria-label="ประโยคที่เรียงแล้ว">
          ${
            placed.length === 0
              ? `<span style="color:var(--text-faint);font-size:13px;">แตะคำด้านล่างเพื่อเริ่มเรียงประโยค...</span>`
              : placed.map((sIdx, pos) => `<button class="order-chip placed" data-order-remove="${idx}:${pos}" ${isChecked ? "disabled" : ""} type="button">${esc(shuffled[sIdx].item)}</button>`).join("")
          }
        </div>
        <div class="order-pool">
          ${shuffled
            .map((entry, sIdx) => {
              const used = placed.includes(sIdx);
              return `<button class="order-chip" data-order-add="${idx}:${sIdx}" ${used || isChecked ? "disabled style='opacity:0.35;cursor:default;'" : ""} type="button">${esc(entry.item)}</button>`;
            })
            .join("")}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${
            !isChecked
              ? `<button class="btn btn-primary btn-sm" data-order-check="${idx}" ${placed.length < correctTokens.length ? "disabled style='opacity:0.5;'" : ""} type="button">✓ ตรวจคำตอบ</button>
                 <button class="btn btn-sm" data-order-clear="${idx}" type="button">ล้างที่เรียง</button>`
              : `<button class="btn btn-sm" data-speak="${esc(correctTokens.join(""))}" type="button">🔊 ฟังประโยคเฉลย</button>`
          }
        </div>
      `;
    }

    let feedbackHtml = "";
    if (isChecked) {
      const letters = ["A", "B", "C", "D"];
      feedbackHtml = ex.type === "order"
        ? `<div class="feedback-box ${isOk ? "ok" : "err"}">
            <strong>${isOk ? "✓ ถูกต้อง!" : "✗ ยังไม่ตรงลำดับ"}</strong><br/>
            เฉลย: <strong>${esc((ex.correctOrder || []).join(" "))}</strong><br/>
            ${ex.pinyin ? `<span>${renderPinyin(ex.pinyin)}</span> — ` : ""}${ex.th ? `<span>${esc(ex.th)}</span><br/>` : ""}
            <span style="color:var(--text-muted);">${esc(ex.explainTh || "")}</span>
          </div>`
        : `<div class="feedback-box ${isOk ? "ok" : "err"}">
            <strong>${isOk ? "✓ ถูกต้อง!" : `✗ ยังไม่ถูก · คำตอบที่ถูกต้องคือข้อ ${letters[ex.answer]}`}</strong><br/>
            <span>${esc(ex.explainTh || "")}</span>
          </div>`;
    }

    return `
      <div class="exercise-card ${statusClass}">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="badge ${meta.cls}">${meta.tag}</span>
            <span style="font-size:13px;font-weight:700;color:var(--text-muted);">ข้อที่ ${idx + 1}</span>
            ${isExam && ex._sourceTitle ? `<span class="badge badge-neutral">จากบทที่ ${ex._sourceLesson}: ${esc(ex._sourceTitle)}</span>` : ""}
          </div>
          ${isChecked ? `<span class="badge ${isOk ? "badge-jade" : "badge-seal"}">${isOk ? "ได้ 1 คะแนน" : "0 คะแนน"}</span>` : ""}
        </div>
        <div style="font-size:13.5px;color:var(--text-muted);">${esc(ex.promptTh)}</div>
        ${bodyHtml}
        ${feedbackHtml}
      </div>
    `;
  }

  function renderOptionsGrid(ex, idx, exSt) {
    const letters = ["A", "B", "C", "D"];
    const picked = exSt.answers[idx];
    const isChecked = exSt.checked[idx] !== undefined;
    return `
      <div class="option-list">
        ${(ex.options || [])
          .map((opt, oIdx) => {
            let cls = "";
            if (isChecked) {
              if (oIdx === ex.answer) cls = "correct";
              else if (oIdx === picked) cls = "wrong";
            } else if (oIdx === picked) {
              cls = "selected";
            }
            return `
              <button class="option-btn ${cls}" data-choose-opt="${idx}:${oIdx}" ${isChecked ? "disabled" : ""} type="button">
                <span class="option-key">${letters[oIdx] || oIdx + 1}</span>
                <span>${esc(opt)}</span>
              </button>
            `;
          })
          .join("")}
      </div>
    `;
  }

  // ========================================================================
  // MODE 2: Global Vocabulary Bank (词表)
  // ========================================================================
  function renderVocabBankView(root) {
    const lvLessons = state.byLevel[state.level] || [];
    const levelInfo = LEVELS.find((l) => l.level === state.level);
    const allWords = [];
    lvLessons.forEach((l) => {
      (l.vocab || []).forEach((v) => {
        allWords.push({ ...v, lessonId: l.id, lessonNum: l.lesson, lessonTitle: l.title, book: l.book });
      });
    });

    const q = state.vocabBankQuery.trim().toLowerCase();
    const filtered = allWords.filter((w) => {
      const known = !!state.progress.knownWords[wordKey(w.lessonId, w.zh)];
      if (state.vocabBankFilter === "known" && !known) return false;
      if (state.vocabBankFilter === "unknown" && known) return false;
      if (!q) return true;
      return w.zh.toLowerCase().includes(q) || w.pinyin.toLowerCase().includes(q) || w.th.toLowerCase().includes(q);
    });
    const knownTotal = allWords.filter((w) => state.progress.knownWords[wordKey(w.lessonId, w.zh)]).length;

    root.innerHTML = `
      <div class="fullpage-container">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 style="margin:0;font-size:20px;">คลังคำศัพท์ ${levelInfo.name} (词语总表)</h2>
              <p style="margin:4px 0 0;font-size:13px;color:var(--text-muted);">รวมคำศัพท์ประจำบททั้งหมด ${allWords.length} คำในระดับ ${levelInfo.name} · จำได้แล้ว ${knownTotal} คำ</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <input id="vb-search" class="search-input" style="width:230px;" type="search" placeholder="ค้นหาคำจีน พินอิน หรือไทย..." value="${esc(state.vocabBankQuery)}" />
              <button class="btn btn-sm ${state.vocabBankFilter === "all" ? "btn-primary" : ""}" data-vb-filter="all" type="button">ทั้งหมด (${allWords.length})</button>
              <button class="btn btn-sm ${state.vocabBankFilter === "unknown" ? "btn-primary" : ""}" data-vb-filter="unknown" type="button">ยังไม่จำ (${allWords.length - knownTotal})</button>
              <button class="btn btn-sm ${state.vocabBankFilter === "known" ? "btn-jade" : ""}" data-vb-filter="known" type="button">จำได้แล้ว (${knownTotal})</button>
            </div>
          </div>
          <div class="vocab-table-wrap">
            <table class="vocab-table">
              <thead>
                <tr>
                  <th>คำศัพท์</th><th>พินอิน</th><th>ชนิดคำ</th><th>ความหมาย & ตัวอย่าง</th><th>บทที่</th><th style="text-align:right;">ฟัง / สถานะ</th>
                </tr>
              </thead>
              <tbody>
                ${
                  filtered.length === 0
                    ? `<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--text-muted);">ไม่พบคำศัพท์ที่ตรงเงื่อนไข</td></tr>`
                    : filtered
                        .map((w) => {
                          const known = !!state.progress.knownWords[wordKey(w.lessonId, w.zh)];
                          const isNoted = isSavedInNotebook(w.zh);
                          return `
                            <tr>
                              <td class="vocab-word-zh">${esc(w.zh)}</td>
                              <td style="font-weight:600;white-space:nowrap;">${renderPinyin(w.pinyin)}</td>
                              <td><span class="badge badge-neutral">${esc(w.pos)}</span></td>
                              <td><div style="font-weight:600;">${esc(w.th)}</div><div class="vocab-ex">${esc(w.ex)}</div></td>
                              <td><button class="btn btn-sm" data-jump-lesson="${esc(w.lessonId)}" type="button">第${w.lessonNum}课</button></td>
                              <td style="text-align:right;white-space:nowrap;">
                                <button class="icon-btn btn-sm" data-speak="${esc(w.zh)}" type="button">🔊</button>
                                <button class="icon-btn btn-sm" data-quick-save-vocab="${esc(w.lessonId)}::${esc(w.zh)}" type="button" style="margin-left:4px;${isNoted ? "border-color:var(--accent-jade);color:var(--accent-jade);" : ""}" title="${isNoted ? "จดลงสมุดแล้ว" : "จดคำนี้ลงสมุดส่วนตัว"}">${isNoted ? "✓📓" : "📓"}</button>
                                <button class="btn btn-sm ${known ? "btn-jade" : ""}" data-vb-known="${esc(w.lessonId)}::${esc(w.zh)}" type="button" style="margin-left:4px;">${known ? "✓ จำได้" : "จำได้"}</button>
                              </td>
                            </tr>
                          `;
                        })
                        .join("")
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ========================================================================
  // MODE 2.5: Saved Clips & Vocab (Douyin / iPadOS Live Subtitles Companion)
  // ========================================================================
  function buildHSKVocabLookup() {
    const map = new Map();
    state.lessons.forEach((lesson) => {
      (lesson.vocab || []).forEach((v) => {
        if (!v || !v.zh) return;
        const zh = String(v.zh).trim();
        if (!zh) return;
        if (!map.has(zh) || lesson.level < map.get(zh).level) {
          map.set(zh, {
            zh,
            pinyin: v.pinyin || "",
            th: v.th || "",
            level: lesson.level,
            lessonId: lesson.id,
            lessonNum: lesson.lesson
          });
        }
      });
    });
    return Array.from(map.values()).sort((a, b) => b.zh.length - a.zh.length || a.level - b.level);
  }

  function findHSKMatchesInText(zhText) {
    if (!zhText || !state.hskVocabLookup.length) return [];
    const matches = [];
    const seen = new Set();
    for (let i = 0; i < state.hskVocabLookup.length; i++) {
      const entry = state.hskVocabLookup[i];
      // Prefer 2+ character words for sentences; allow 1-char exact match for single-character saved words.
      if (entry.zh.length < 2 && zhText.length > 2) continue;
      if (zhText.includes(entry.zh) && !seen.has(entry.zh)) {
        seen.add(entry.zh);
        matches.push(entry);
        if (matches.length >= 8) break;
      }
    }
    return matches;
  }

  function decodeBase64UrlUTF8(b64url) {
    const normalized = String(b64url || "").replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + "=".repeat(padLen);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }

  function mergeSavedClips(rawItems) {
    if (!Array.isArray(rawItems)) return { added: 0, updated: 0 };
    const list = state.progress.savedClips || [];
    let added = 0;
    let updated = 0;

    rawItems.forEach((raw) => {
      if (!raw || typeof raw !== "object") return;
      const zh = String(raw.zh || raw.chinese || "").trim();
      if (!zh) return;

      const normalized = {
        id: String(raw.id || `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
        zh,
        pinyin: String(raw.pinyin || "").trim(),
        en: String(raw.en || raw.english || "").trim(),
        note: String(raw.note || "").trim(),
        source: String(raw.source || "Douyin").trim(),
        kind: raw.kind === "word" || zh.length <= 4 ? (raw.kind === "sentence" ? "sentence" : "word") : "sentence",
        keywords: Array.isArray(raw.keywords)
          ? raw.keywords
              .filter((k) => k && k.zh)
              .map((k) => ({ zh: String(k.zh), pinyin: String(k.pinyin || ""), en: String(k.en || "") }))
          : [],
        createdAt: Number(raw.createdAt) || Date.now(),
        mastered: !!raw.mastered
      };

      const existingIdx = list.findIndex((item) => item.zh === zh);
      if (existingIdx >= 0) {
        const cur = list[existingIdx];
        if (normalized.pinyin && !cur.pinyin) cur.pinyin = normalized.pinyin;
        if (normalized.en && !cur.en) cur.en = normalized.en;
        if (normalized.note && !cur.note) cur.note = normalized.note;
        if (normalized.keywords.length && (!cur.keywords || !cur.keywords.length)) cur.keywords = normalized.keywords;
        updated++;
      } else {
        list.unshift(normalized);
        added++;
      }
    });

    state.progress.savedClips = list;
    saveProgress();
    return { added, updated };
  }

  function importSavedClipsFromText(jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      const items = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.items) ? parsed.items : []);
      if (!items.length) {
        state.savedBannerMsg = "ไม่พบรายการคำศัพท์/ซับในไฟล์ JSON ที่เลือก";
        return;
      }
      const res = mergeSavedClips(items);
      state.savedShowPaste = false;
      state.savedBannerMsg = `นำเข้าสำเร็จ: เพิ่มใหม่ ${res.added} รายการ` + (res.updated ? ` (อัปเดต ${res.updated} รายการ)` : "");
    } catch (_) {
      state.savedBannerMsg = "รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจสอบไฟล์ที่ส่งออกจากแอป iPadOS";
    }
  }

  function checkUrlImportHash() {
    const hash = window.location.hash || "";
    const prefix = "#import=";
    if (!hash.startsWith(prefix)) return false;
    const encoded = hash.slice(prefix.length).trim();
    if (!encoded) return false;

    try {
      const jsonText = decodeBase64UrlUTF8(encoded);
      const parsed = JSON.parse(jsonText);
      const items = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.items) ? parsed.items : []);
      if (items.length) {
        const res = mergeSavedClips(items);
        state.appMode = "saved";
        state.savedBannerMsg = `ซิงก์จากแอป iPadOS HSKLiveSub สำเร็จ! เพิ่มใหม่ ${res.added} รายการ` + (res.updated ? ` (อัปเดต ${res.updated} รายการ)` : "");
      }
    } catch (_) {
      state.appMode = "saved";
      state.savedBannerMsg = "ไม่สามารถถอดรหัสข้อมูลซิงก์จาก URL ได้ ลองส่งออกเป็นไฟล์ JSON แทน";
    }

    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch (_) {}
    return true;
  }

  function exportSavedClipsJSON() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      app: "HSK-Studio-Web",
      items: state.progress.savedClips || []
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hsk_douyin_saved.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getFilteredSavedClips() {
    const list = state.progress.savedClips || [];
    const q = state.savedQuery.trim().toLowerCase();
    return list.filter((item) => {
      if (state.savedFilter === "sentence" && item.kind !== "sentence") return false;
      if (state.savedFilter === "word" && item.kind !== "word") return false;
      if (state.savedFilter === "unmastered" && item.mastered) return false;
      if (state.savedFilter === "mastered" && !item.mastered) return false;
      if (!q) return true;
      return (
        (item.zh || "").toLowerCase().includes(q) ||
        (item.pinyin || "").toLowerCase().includes(q) ||
        (item.en || "").toLowerCase().includes(q) ||
        (item.note || "").toLowerCase().includes(q)
      );
    });
  }

  function renderSavedClipsView(root) {
    const all = state.progress.savedClips || [];
    const filtered = getFilteredSavedClips();
    const masteredCount = all.filter((x) => x.mastered).length;

    let bodyHtml = "";
    if (state.savedView === "flashcard") {
      if (!filtered.length) {
        bodyHtml = `<div style="text-align:center;padding:36px;color:var(--text-muted);">ยังไม่มีซับหรือคำศัพท์สำหรับทบทวนด้วยบัตรคำ</div>`;
      } else {
        const idx = Math.min(state.savedFcIdx, filtered.length - 1);
        const item = filtered[idx];
        bodyHtml = `
          <div class="saved-fc-stage">
            <div style="font-size:13px;color:var(--text-muted);font-weight:600;">บัตรคำที่ ${idx + 1} / ${filtered.length} · ${esc(item.source || "Douyin")}</div>
            <div class="saved-fc-card" data-saved-fc-flip="1" role="button" tabindex="0">
              <div class="saved-clip-zh" style="font-size:32px;">${esc(item.zh)}</div>
              ${
                state.savedFcFlipped
                  ? `
                    ${item.pinyin ? `<div class="saved-clip-py" style="font-size:18px;">${renderPinyin(item.pinyin)}</div>` : ""}
                    <div class="saved-clip-en" style="font-size:17px;color:var(--text-main);">${esc(item.en || "(ไม่มีคำแปลอังกฤษ)")}</div>
                    ${item.note ? `<div class="saved-clip-note">${esc(item.note)}</div>` : ""}
                  `
                  : `<div style="font-size:14px;color:var(--text-faint);margin-top:6px;">แตะที่การ์ดเพื่อเปิดดูพินอินและคำแปลภาษาอังกฤษ</div>`
              }
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
              <button class="btn btn-sm" data-saved-fc-nav="-1" type="button">← ก่อนหน้า</button>
              <button class="btn btn-sm" data-speak="${esc(item.zh)}" type="button">🔊 ฟังเสียง</button>
              <button class="btn btn-sm" data-speak="${esc(item.zh)}" data-rate="0.72" type="button">🐢 ฟังช้า</button>
              <button class="btn btn-sm ${item.mastered ? "btn-jade" : "btn-primary"}" data-saved-master="${esc(item.id)}" type="button">${item.mastered ? "✓ จำได้แล้ว" : "ทำเครื่องหมายจำได้"}</button>
              <button class="btn btn-sm" data-saved-fc-nav="1" type="button">ถัดไป →</button>
            </div>
          </div>
        `;
      }
    } else if (!filtered.length) {
      bodyHtml = `
        <div class="saved-panel-box" style="text-align:center;padding:34px 20px;">
          <div style="font-size:18px;font-weight:700;margin-bottom:6px;">ยังไม่มีประโยคหรือคำศัพท์จากคลิป Douyin</div>
          <p style="margin:0 auto 14px;max-width:560px;font-size:14px;color:var(--text-muted);">
            กดปุ่ม <strong>เปิดใน HSK Studio</strong> จากแอป iPadOS <code>HSKLiveSub</code> เพื่อซิงก์ซับที่บันทึกเข้ามาอัตโนมัติ,
            นำเข้าไฟล์ <code>.json</code>, หรือลองโหลดตัวอย่างประโยค Douyin เพื่อดูการทำงานได้ทันที
          </p>
          <button class="btn btn-primary btn-sm" data-saved-load-demo="1" type="button">✨ โหลดตัวอย่างประโยคจาก Douyin (3 ประโยค)</button>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="saved-clip-list">
          ${filtered
            .map((item) => {
              const hskMatches = findHSKMatchesInText(item.zh);
              const dateLabel = item.createdAt ? new Date(item.createdAt).toLocaleDateString("th-TH") : "";
              return `
                <article class="saved-clip-card ${item.mastered ? "mastered" : ""}">
                  <div class="saved-clip-top">
                    <div style="min-width:0;flex:1;">
                      <div class="saved-clip-zh">${esc(item.zh)}</div>
                      ${item.pinyin ? `<div class="saved-clip-py">${renderPinyin(item.pinyin)}</div>` : ""}
                      ${item.en ? `<div class="saved-clip-en">${esc(item.en)}</div>` : ""}
                      ${item.note ? `<div class="saved-clip-note">📝 ${esc(item.note)}</div>` : ""}
                    </div>
                    <div style="display:flex;gap:6px;flex-shrink:0;align-items:center;">
                      <span class="badge ${item.kind === "word" ? "badge-ink" : "badge-seal"}">${item.kind === "word" ? "คำศัพท์" : "ประโยค"}</span>
                    </div>
                  </div>
                  ${
                    (item.keywords && item.keywords.length) || hskMatches.length
                      ? `<div class="saved-clip-chips">
                          ${(item.keywords || [])
                            .map(
                              (kw) =>
                                `<span class="saved-kw-chip" title="คำศัพท์เด่นจากคลิป"><strong>${esc(kw.zh)}</strong> ${kw.pinyin ? `<span>${esc(kw.pinyin)}</span>` : ""} · ${esc(kw.en)}</span>`
                            )
                            .join("")}
                          ${hskMatches
                            .map(
                              (m) =>
                                `<button class="saved-hsk-chip" data-jump-lesson="${esc(m.lessonId)}" type="button" title="พบใน HSK ${m.level} บทที่ ${m.lessonNum}: ${esc(m.th)}">${esc(m.zh)} · HSK ${m.level}</button>`
                            )
                            .join("")}
                        </div>`
                      : ""
                  }
                  <div class="saved-clip-footer">
                    <span>${esc(item.source || "Douyin")}${dateLabel ? ` · ${esc(dateLabel)}` : ""}</span>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button class="icon-btn btn-sm" data-speak="${esc(item.zh)}" type="button" title="ฟังเสียงปกติ">🔊 ฟัง</button>
                      <button class="icon-btn btn-sm" data-speak="${esc(item.zh)}" data-rate="0.72" type="button" title="ฟังเสียงช้า">🐢 ช้า</button>
                      <button class="btn btn-sm ${item.mastered ? "btn-jade" : ""}" data-saved-master="${esc(item.id)}" type="button">${item.mastered ? "✓ จำได้แล้ว" : "ยังไม่จำ"}</button>
                      <button class="btn btn-sm" data-saved-delete="${esc(item.id)}" type="button" title="ลบรายการนี้">🗑 ลบ</button>
                    </div>
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      `;
    }

    root.innerHTML = `
      <div class="fullpage-container">
        ${
          state.savedBannerMsg
            ? `<div class="saved-import-banner">
                 <span>✅ ${esc(state.savedBannerMsg)}</span>
                 <button class="btn btn-sm" data-saved-dismiss-banner="1" type="button">ปิด</button>
               </div>`
            : ""
        }
        <div class="card">
          <div class="card-header">
            <div>
              <h2 style="margin:0;font-size:20px;">ซับและคำศัพท์จากคลิป (Douyin · iPadOS Live Sub)</h2>
              <p style="margin:4px 0 0;font-size:13px;color:var(--text-muted);">
                บันทึกไว้ ${all.length} รายการ · จำได้แล้ว ${masteredCount} รายการ · เชื่อมต่อคำศัพท์ในประโยคเข้ากับบทเรียน HSK 1–6 อัตโนมัติ
              </p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button class="btn btn-sm ${state.savedView === "list" ? "btn-primary" : ""}" data-saved-view="list" type="button">📋 รายการ 3 บรรทัด</button>
              <button class="btn btn-sm ${state.savedView === "flashcard" ? "btn-primary" : ""}" data-saved-view="flashcard" type="button">🃏 บัตรคำ</button>
              <button class="btn btn-sm" data-saved-toggle-add="1" type="button">➕ เพิ่มเอง</button>
              <label class="btn btn-sm" style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;">
                📥 นำเข้า JSON
                <input id="saved-import-file" type="file" accept=".json,application/json" style="display:none;" />
              </label>
              <button class="btn btn-sm" data-saved-toggle-paste="1" type="button">📋 วาง JSON</button>
              ${all.length ? `<button class="btn btn-sm" data-saved-export="1" type="button">📤 ส่งออก JSON</button>` : ""}
            </div>
          </div>

          ${
            state.savedShowAdd
              ? `<form id="saved-add-form" class="saved-panel-box">
                   <div style="font-weight:700;margin-bottom:10px;">เพิ่มประโยคหรือคำศัพท์ใหม่</div>
                   <div class="saved-form-grid">
                     <input id="saved-add-zh" type="text" placeholder="ภาษาจีน เช่น 家人们谁懂啊" required />
                     <input id="saved-add-py" type="text" placeholder="พินอิน เช่น jiā rén men shéi dǒng a" />
                     <input id="saved-add-en" type="text" placeholder="คำแปลภาษาอังกฤษ" />
                     <input id="saved-add-note" type="text" placeholder="โน้ตเพิ่มเติม (ไม่บังคับ)" />
                     <select id="saved-add-kind">
                       <option value="sentence">ประโยค (Sentence)</option>
                       <option value="word">คำศัพท์ (Word)</option>
                     </select>
                     <input id="saved-add-source" type="text" value="Douyin" placeholder="แหล่งที่มา" />
                   </div>
                   <div style="display:flex;gap:8px;margin-top:10px;">
                     <button class="btn btn-primary btn-sm" type="submit">บันทึกเข้าคลัง</button>
                     <button class="btn btn-sm" data-saved-toggle-add="1" type="button">ยกเลิก</button>
                   </div>
                 </form>`
              : ""
          }

          ${
            state.savedShowPaste
              ? `<div class="saved-panel-box">
                   <div style="font-weight:700;margin-bottom:8px;">วาง JSON ที่ส่งออกจากแอป iPadOS HSKLiveSub</div>
                   <textarea id="saved-paste-input" rows="4" placeholder='{"version":1,"items":[{"zh":"...","pinyin":"...","en":"..."}]}'></textarea>
                   <div style="display:flex;gap:8px;margin-top:8px;">
                     <button class="btn btn-primary btn-sm" data-saved-apply-paste="1" type="button">นำเข้าข้อมูล</button>
                     <button class="btn btn-sm" data-saved-toggle-paste="1" type="button">ยกเลิก</button>
                   </div>
                 </div>`
              : ""
          }

          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:14px;">
            <input id="saved-search" class="search-input" style="width:240px;" type="search" placeholder="ค้นหาจีน พินอิน หรืออังกฤษ..." value="${esc(state.savedQuery)}" />
            <button class="btn btn-sm ${state.savedFilter === "all" ? "btn-primary" : ""}" data-saved-filter="all" type="button">ทั้งหมด (${all.length})</button>
            <button class="btn btn-sm ${state.savedFilter === "sentence" ? "btn-primary" : ""}" data-saved-filter="sentence" type="button">ประโยค</button>
            <button class="btn btn-sm ${state.savedFilter === "word" ? "btn-primary" : ""}" data-saved-filter="word" type="button">คำศัพท์</button>
            <button class="btn btn-sm ${state.savedFilter === "unmastered" ? "btn-primary" : ""}" data-saved-filter="unmastered" type="button">ยังไม่จำ</button>
            <button class="btn btn-sm ${state.savedFilter === "mastered" ? "btn-jade" : ""}" data-saved-filter="mastered" type="button">จำได้แล้ว</button>
          </div>

          ${bodyHtml}
        </div>
      </div>
    `;
  }

  // ========================================================================
  // MODE 3: HSK Level Mock Exam
  // ========================================================================
  function startNewMockExam() {
    const lvLessons = state.byLevel[state.level] || [];
    const pool = [];
    lvLessons.forEach((l) => (l.exercises || []).forEach((ex) => pool.push({ ...ex, _sourceLesson: l.lesson, _sourceTitle: l.title })));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    const chosen = [];
    ["listening", "choice", "order", "reading"].forEach((t) => {
      chosen.push(...pool.filter((q) => q.type === t).slice(0, t === "choice" || t === "reading" ? 3 : 2));
    });
    state.exam = {
      level: state.level,
      id: `exam-${state.level}-${Date.now()}`,
      questions: chosen.slice(0, 10),
      exState: { answers: {}, orderPlaced: {}, checked: {}, scriptOpen: {} },
      saved: false
    };
  }

  function renderMockExamView(root) {
    const levelInfo = LEVELS.find((l) => l.level === state.level);
    if (!state.exam || state.exam.level !== state.level) startNewMockExam();
    const exam = state.exam;
    const qs = exam.questions;
    let answered = 0, correct = 0;
    qs.forEach((_, i) => {
      if (exam.exState.checked[i] !== undefined) { answered++; if (exam.exState.checked[i] === true) correct++; }
    });
    if (answered === qs.length && qs.length > 0 && !exam.saved) {
      exam.saved = true;
      state.progress.examHistory.unshift({ level: exam.level, score: correct, total: qs.length, date: new Date().toLocaleDateString("th-TH") });
      state.progress.examHistory = state.progress.examHistory.slice(0, 10);
      saveProgress();
    }
    const pct = qs.length ? Math.round((correct / qs.length) * 100) : 0;

    root.innerHTML = `
      <div class="fullpage-container">
        <div class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div>
              <span class="badge badge-seal">模拟试卷 · ข้อสอบจำลอง</span>
              <h2 style="margin:6px 0 4px;font-size:21px;">แบบทดสอบรวมระดับ ${levelInfo.name} (สุ่ม 10 ข้อคละบท)</h2>
              <p style="margin:0;font-size:13.5px;color:var(--text-muted);">ครอบคลุมทั้งการฟัง (听力) คำศัพท์-แกรมมาร์ (选词填空) เรียงประโยค (连词成句) และการอ่าน/จับผิดประโยค (阅读·病句)</p>
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <div style="text-align:right;">
                <div style="font-size:20px;font-weight:700;color:var(--accent-jade);">${correct} / ${qs.length} (${pct}%)</div>
                <div style="font-size:12px;color:var(--text-muted);">ตอบแล้ว ${answered}/${qs.length} ข้อ</div>
              </div>
              <button class="btn btn-primary" id="new-exam-btn" type="button">↻ สุ่มชุดข้อสอบใหม่</button>
            </div>
          </div>
          ${answered === qs.length && qs.length > 0 ? `<div class="feedback-box ${pct >= 60 ? "ok" : "err"}" style="margin-top:14px;"><strong>${pct >= 60 ? "🎉 ผ่านเกณฑ์มาตรฐาน HSK (≥ 60%)!" : "💪 ลองทบทวนบทเรียนเพิ่มเติมแล้วสอบใหม่อีกครั้ง"}</strong> — คุณทำได้ ${correct} เต็ม ${qs.length} ข้อ (${pct}%)</div>` : ""}
        </div>
        ${qs.map((q, idx) => renderSingleExerciseCard(q, idx, exam.id, exam.exState, true)).join("")}
      </div>
    `;
  }

  // ========================================================================
  // MODE 4: Top 600 Chinese Characters (80% Everyday Conversation · 高频600字)
  // ========================================================================
  function getCore600SetItems(setNum) {
    if (!setNum || setNum === 0) return state.core600;
    const start = (setNum - 1) * 50;
    return state.core600.slice(start, start + 50);
  }

  function getCore600CoverageStats() {
    let masteredCount = 0;
    let unlockedPct = 0;
    state.core600.forEach((item) => {
      if (state.progress.masteredCore600[item.char]) {
        masteredCount++;
        unlockedPct += item.weight;
      }
    });
    return {
      masteredCount,
      total: state.core600.length,
      unlockedPct: Math.min(80.5, unlockedPct)
    };
  }

  function startCore600Quiz() {
    const pool = getCore600SetItems(state.core600Set);
    const fullPool = state.core600.length >= 10 ? state.core600 : pool;
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
    }
    const picked = shuffled.slice(0, Math.min(10, shuffled.length));
    const questions = picked.map((target) => {
      const distractors = [];
      const used = new Set([target.char]);
      let guard = 0;
      while (distractors.length < 3 && guard < 200) {
        guard++;
        const cand = fullPool[Math.floor(Math.random() * fullPool.length)];
        if (cand && !used.has(cand.char) && cand.en !== target.en) {
          used.add(cand.char);
          distractors.push(cand);
        }
      }
      const opts = [target, ...distractors];
      for (let i = opts.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = opts[i]; opts[i] = opts[j]; opts[j] = tmp;
      }
      return {
        target,
        options: opts,
        answerIdx: opts.findIndex((o) => o.char === target.char)
      };
    });
    state.core600Quiz = {
      set: state.core600Set,
      mode: state.core600QuizMode,
      questions,
      answers: {},
      checked: {}
    };
  }

  function renderCore600View(root) {
    const stats = getCore600CoverageStats();
    const covStr = stats.unlockedPct.toFixed(1);
    const barPct = Math.min(100, Math.round((stats.unlockedPct / 80.5) * 100));
    const setItems = getCore600SetItems(state.core600Set);

    // Cumulative coverage benchmark per 50-char milestone
    const milestoneCov = [34, 47, 55, 61, 66, 69, 72, 74.5, 76.5, 78, 79.2, 80.5];

    const heroHtml = `
      <div class="card">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;">
          <div style="max-width:680px;">
            <div class="tag-row" style="margin-bottom:6px;">
              <span class="badge badge-seal">高频 600 字 · 80% Conversation Core</span>
              <span class="badge badge-ink">12 Milestone Sets × 50 Chars</span>
            </div>
            <h2 style="margin:0;font-size:22px;">Top 600 Chinese Characters for 80% of Everyday Conversation</h2>
            <p style="margin:4px 0 0;font-size:13.5px;color:var(--text-muted);">
              เรียน 600 ตัวอักษรจีนที่ใช้บ่อยที่สุดในบทสนทนาจริง เรียงตามความถี่จากอันดับ #1 ถึง #600 (แค่ 50 ตัวแรกก็ครอบคลุม ~34% ของภาษาพูดแล้ว!)
            </p>
          </div>
          <div style="text-align:right;min-width:190px;">
            <div style="font-size:26px;font-weight:700;color:var(--accent-jade);line-height:1.1;">${covStr}% <span style="font-size:13px;font-weight:600;color:var(--text-muted);">/ 80.5%</span></div>
            <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px;">Conversation unlocked · Mastered <strong>${stats.masteredCount}/${stats.total}</strong></div>
          </div>
        </div>
        <div class="coverage-bar-track" aria-label="Conversation coverage progress">
          <div class="coverage-bar-fill" style="width:${barPct}%"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-faint);">
          <span>0%</span>
          <span>Top 50 (~34%)</span>
          <span>Top 150 (~55%)</span>
          <span>Top 300 (~69%)</span>
          <span>Top 600 (~80.5%)</span>
        </div>
      </div>
    `;

    // 12 Milestone Set selector pills
    const milestoneHtml = `
      <div class="milestone-strip" aria-label="Select 50-character milestone set">
        <button class="milestone-pill ${state.core600Set === 0 ? "active" : ""}" data-c600-set="0" type="button">
          All 600 <span style="opacity:0.8;">(${stats.masteredCount}/600)</span>
        </button>
        ${Array.from({ length: 12 }, (_, idx) => {
          const s = idx + 1;
          const items = getCore600SetItems(s);
          const done = items.filter((it) => state.progress.masteredCore600[it.char]).length;
          const allDone = done === items.length && items.length > 0;
          return `
            <button class="milestone-pill ${state.core600Set === s ? "active" : ""} ${allDone ? "all-done" : ""}" data-c600-set="${s}" type="button" title="Cumulative coverage ~${milestoneCov[idx]}%">
              Set ${s} (#${(s - 1) * 50 + 1}–${s * 50}) <span style="opacity:0.8;">${done}/50</span>
            </button>
          `;
        }).join("")}
      </div>
    `;

    // 4 Study Mode Tabs
    const modeTabsHtml = `
      <nav class="lesson-tabs" aria-label="Core 600 study modes">
        <button class="tab-btn ${state.core600View === "grid" ? "active" : ""}" data-c600-view="grid" type="button">📚 Character Grid <span class="tab-count">${setItems.length}</span></button>
        <button class="tab-btn ${state.core600View === "flashcard" ? "active" : ""}" data-c600-view="flashcard" type="button">🃏 Flashcards</button>
        <button class="tab-btn ${state.core600View === "quiz" ? "active" : ""}" data-c600-view="quiz" type="button">🎯 10-Question Quiz</button>
        <button class="tab-btn ${state.core600View === "write" ? "active" : ""}" data-c600-view="write" type="button">✍️ Write Practice (田字格)</button>
      </nav>
    `;

    let bodyHtml = "";
    if (state.core600View === "grid") bodyHtml = renderCore600Grid(setItems);
    else if (state.core600View === "flashcard") bodyHtml = renderCore600Flashcards(setItems);
    else if (state.core600View === "quiz") bodyHtml = renderCore600Quiz();
    else bodyHtml = renderCore600Write(setItems);

    root.innerHTML = `
      <div class="fullpage-container">
        ${heroHtml}
        ${milestoneHtml}
        ${modeTabsHtml}
        ${bodyHtml}
      </div>
    `;

    if (state.core600View === "write") {
      initTianzigeBoard();
    }
  }

  function renderCore600Grid(setItems) {
    const qRaw = state.core600Query.trim();
    const qPlain = stripTones(qRaw);
    const filtered = setItems.filter((it) => {
      const m = !!state.progress.masteredCore600[it.char];
      if (state.core600Filter === "mastered" && !m) return false;
      if (state.core600Filter === "learning" && m) return false;
      if (state.core600Hsk > 0 && it.hsk !== state.core600Hsk) return false;
      if (!qRaw) return true;
      return (
        it.char.includes(qRaw) ||
        it.pinyinPlain.includes(qPlain) ||
        it.en.toLowerCase().includes(qPlain) ||
        it.th.toLowerCase().includes(qRaw.toLowerCase()) ||
        it.wordZh.includes(qRaw) ||
        String(it.rank) === qRaw
      );
    });

    const selected = state.core600.find((x) => x.rank === state.core600SelectedRank) || filtered[0] || setItems[0];
    const isSelMastered = selected ? !!state.progress.masteredCore600[selected.char] : false;

    const spotlightHtml = selected
      ? `
      <div class="core600-spotlight">
        <div class="spotlight-glyph">${esc(selected.char)}</div>
        <div style="min-width:0;">
          <div class="tag-row" style="margin-bottom:4px;">
            <span class="badge badge-seal">Rank #${selected.rank}</span>
            <span class="badge badge-ink">HSK ${selected.hsk}</span>
            <span class="badge badge-neutral">+${selected.weight.toFixed(2)}% coverage</span>
          </div>
          <div style="font-size:21px;font-weight:700;margin-top:2px;">${renderPinyin(selected.pinyin)}</div>
          <div style="font-size:15px;font-weight:600;color:var(--text-main);margin-top:3px;">${esc(selected.en)} · <span style="color:var(--accent-jade);">${esc(selected.th)}</span></div>
          <div style="margin-top:8px;display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 11px;border-radius:9px;background:var(--bg-subtle);font-size:13.5px;">
            <span style="color:var(--text-muted);font-weight:600;">Common word:</span>
            <strong style="font-size:16px;">${esc(selected.wordZh)}</strong>
            <span>(${renderPinyin(selected.wordPinyin)})</span>
            <span style="color:var(--text-muted);">— ${esc(selected.wordEn)}</span>
            <button class="icon-btn btn-sm" data-speak="${esc(selected.wordZh)}" type="button" title="Listen to example word">🔊</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;min-width:165px;">
          <button class="btn btn-sm" data-speak="${esc(selected.char)}" type="button">🔊 ฟังเสียง (Listen)</button>
          <button class="btn btn-sm ${isSelMastered ? "btn-jade" : "btn-primary"}" data-c600-master="${esc(selected.char)}" type="button">
            ${isSelMastered ? "✓ Mastered (จำได้แล้ว)" : "○ Mark as Mastered"}
          </button>
          <button class="btn btn-sm" data-c600-write-char="${esc(selected.char)}" type="button">✍️ Practice Writing (田字格)</button>
          <button class="btn btn-sm ${isSavedInNotebook(selected.char) ? "btn-jade" : ""}" data-quick-save-c600="${selected.rank}" type="button">
            ${isSavedInNotebook(selected.char) ? "✓ อยู่ในสมุดแล้ว" : "📓 จดลงสมุดส่วนตัว"}
          </button>
        </div>
      </div>
    `
      : "";

    const filterBarHtml = `
      <div class="card" style="padding:12px 16px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <input id="c600-search" class="search-input" style="width:230px;" type="search" placeholder="Search Hanzi, pinyin (e.g. hao), EN/TH..." value="${esc(state.core600Query)}" />
            <button class="btn btn-sm ${state.core600Filter === "all" ? "btn-primary" : ""}" data-c600-filter="all" type="button">All (${setItems.length})</button>
            <button class="btn btn-sm ${state.core600Filter === "learning" ? "btn-primary" : ""}" data-c600-filter="learning" type="button">To Learn</button>
            <button class="btn btn-sm ${state.core600Filter === "mastered" ? "btn-jade" : ""}" data-c600-filter="mastered" type="button">Mastered ✓</button>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button class="pill-toggle ${state.core600AutoSpeak ? "on" : ""}" data-c600-autospeak="1" type="button">🔊 Auto-speak on click</button>
            <select id="c600-hsk-select" class="search-input" style="width:auto;padding:5px 9px;" aria-label="Filter by HSK level">
              <option value="0" ${state.core600Hsk === 0 ? "selected" : ""}>All HSK Levels</option>
              <option value="1" ${state.core600Hsk === 1 ? "selected" : ""}>HSK 1</option>
              <option value="2" ${state.core600Hsk === 2 ? "selected" : ""}>HSK 2</option>
              <option value="3" ${state.core600Hsk === 3 ? "selected" : ""}>HSK 3</option>
              <option value="4" ${state.core600Hsk === 4 ? "selected" : ""}>HSK 4</option>
              <option value="5" ${state.core600Hsk === 5 ? "selected" : ""}>HSK 5</option>
            </select>
          </div>
        </div>
      </div>
    `;

    const gridHtml = filtered.length === 0
      ? `<div class="card" style="text-align:center;padding:30px;color:var(--text-muted);">No matching characters in this set — try clearing your filter or selecting "All 600".</div>`
      : `
      <div class="core600-grid">
        ${filtered
          .map((it) => {
            const isSel = selected && it.rank === selected.rank;
            const isM = !!state.progress.masteredCore600[it.char];
            return `
              <button class="hanzi-tile ${isSel ? "selected" : ""} ${isM ? "mastered" : ""}" data-c600-pick="${it.rank}" type="button">
                <span class="hanzi-rank">#${it.rank}</span>
                ${isM ? `<span class="hanzi-check">✓</span>` : ""}
                <span class="hanzi-char">${esc(it.char)}</span>
                <span class="hanzi-py">${renderPinyin(it.pinyin)}</span>
                <span class="hanzi-en" title="${esc(it.en)} / ${esc(it.th)}">${esc(it.en.split(",")[0])}</span>
              </button>
            `;
          })
          .join("")}
      </div>
    `;

    return spotlightHtml + filterBarHtml + gridHtml;
  }

  function renderCore600Flashcards(setItems) {
    let deck = [...setItems];
    if (state.core600FcOnlyUnknown) {
      deck = deck.filter((it) => !state.progress.masteredCore600[it.char]);
    }
    if (state.core600FcOrder && state.core600FcOrder.set === state.core600Set && !state.core600FcOnlyUnknown) {
      deck = state.core600FcOrder.ranks.map((r) => state.core600[r - 1]).filter(Boolean);
    }

    if (!deck.length) {
      return `
        <div class="card" style="text-align:center;padding:38px;">
          <div style="font-size:32px;margin-bottom:8px;">🎉</div>
          <h3>You mastered every character in this set!</h3>
          <button class="btn btn-primary" data-c600-fc-filter="all" type="button" style="margin-top:10px;">Review All Characters in Set</button>
        </div>
      `;
    }

    const idx = Math.max(0, Math.min(state.core600FcIdx, deck.length - 1));
    const card = deck[idx];
    const isM = !!state.progress.masteredCore600[card.char];

    return `
      <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <span class="badge badge-neutral">Card ${idx + 1} / ${deck.length} · Rank #${card.rank}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm ${state.core600FcOnlyUnknown ? "btn-primary" : ""}" data-c600-fc-filter="${state.core600FcOnlyUnknown ? "all" : "unknown"}" type="button">
              ${state.core600FcOnlyUnknown ? "Unmastered Only ✓" : "Filter Unmastered Only"}
            </button>
            <button class="btn btn-sm" data-c600-fc-shuffle="1" type="button">🔀 Shuffle Deck</button>
          </div>
        </div>
        <div class="flashcard-stage">
          <div class="flashcard" data-c600-fc-flip="1">
            <div class="tag-row">
              <span class="badge badge-seal">Rank #${card.rank}</span>
              <span class="badge badge-ink">HSK ${card.hsk}</span>
            </div>
            <div class="flashcard-zh" style="font-size:clamp(54px,8vw,74px);">${esc(card.char)}</div>
            ${
              state.core600FcFlipped
                ? `
                  <div class="flashcard-py">${renderPinyin(card.pinyin)}</div>
                  <div class="flashcard-th">${esc(card.en)}</div>
                  <div style="font-size:15px;color:var(--text-main);font-weight:600;">${esc(card.th)}</div>
                  <div style="font-size:13.5px;color:var(--text-muted);margin-top:6px;">
                    Example: <strong>${esc(card.wordZh)}</strong> (${renderPinyin(card.wordPinyin)}) — ${esc(card.wordEn)}
                  </div>
                `
                : `<div style="font-size:13px;color:var(--text-muted);margin-top:8px;">Tap card to flip · แตะการ์ดเพื่อดูพินอินและความหมาย</div>`
            }
          </div>
          <div class="flashcard-controls">
            <button class="btn" data-c600-fc-nav="-1" type="button">← Prev</button>
            <button class="btn" data-speak="${esc(card.char)}" type="button">🔊 Listen</button>
            <button class="btn ${isM ? "btn-jade" : ""}" data-c600-fc-master="${esc(card.char)}" type="button">
              ${isM ? "✓ Mastered" : "✓ Got It! (Mastered)"}
            </button>
            <button class="btn btn-primary" data-c600-fc-nav="1" type="button">Next →</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderCore600Quiz() {
    if (!state.core600Quiz || state.core600Quiz.set !== state.core600Set || state.core600Quiz.mode !== state.core600QuizMode) {
      startCore600Quiz();
    }
    const qz = state.core600Quiz;
    const qs = qz.questions;
    let answered = 0, correct = 0;
    qs.forEach((_, i) => {
      if (qz.checked[i] !== undefined) { answered++; if (qz.checked[i] === true) correct++; }
    });
    const letters = ["A", "B", "C", "D"];

    return `
      <div class="card" style="padding:14px 18px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="font-size:13px;font-weight:700;margin-right:4px;">Quiz Mode:</span>
            <button class="btn btn-sm ${state.core600QuizMode === "hanzi2meaning" ? "btn-primary" : ""}" data-c600-qmode="hanzi2meaning" type="button">Hanzi → Meaning</button>
            <button class="btn btn-sm ${state.core600QuizMode === "meaning2hanzi" ? "btn-primary" : ""}" data-c600-qmode="meaning2hanzi" type="button">Meaning → Hanzi</button>
            <button class="btn btn-sm ${state.core600QuizMode === "listen2hanzi" ? "btn-primary" : ""}" data-c600-qmode="listen2hanzi" type="button">🔊 Audio → Hanzi</button>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:13.5px;font-weight:700;color:var(--accent-jade);">Score: ${correct}/${qs.length}</span>
            <button class="btn btn-sm btn-primary" data-c600-qnew="1" type="button">↻ New 10 Questions</button>
          </div>
        </div>
      </div>
      ${qs
        .map((q, idx) => {
          const isChecked = qz.checked[idx] !== undefined;
          const isOk = qz.checked[idx] === true;
          const picked = qz.answers[idx];
          const t = q.target;

          let promptHtml = "";
          if (qz.mode === "hanzi2meaning") {
            promptHtml = `
              <div style="display:flex;align-items:center;gap:14px;margin:10px 0;">
                <span style="font-family:var(--font-serif-zh);font-size:44px;font-weight:700;line-height:1;">${esc(t.char)}</span>
                <button class="icon-btn btn-sm" data-speak="${esc(t.char)}" type="button">🔊 Listen</button>
                <span class="badge badge-neutral">Rank #${t.rank}</span>
              </div>
            `;
          } else if (qz.mode === "meaning2hanzi") {
            promptHtml = `
              <div class="passage-box" style="font-size:16px;font-weight:600;">
                ${esc(t.en)} <span style="color:var(--accent-jade);margin-left:6px;">(${esc(t.th)})</span>
              </div>
            `;
          } else {
            promptHtml = `
              <div style="display:flex;align-items:center;gap:8px;margin:10px 0;">
                <button class="btn btn-primary btn-sm" data-speak="${esc(t.char)}" data-rate="0.9" type="button">🔊 Play Character Audio</button>
                <button class="btn btn-sm" data-speak="${esc(t.wordZh)}" data-rate="0.85" type="button">🔊 Play Example Word</button>
              </div>
            `;
          }

          return `
            <div class="exercise-card ${isChecked ? (isOk ? "is-correct" : "is-wrong") : ""}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-size:13px;font-weight:700;color:var(--text-muted);">Question ${idx + 1} / ${qs.length}</span>
                ${isChecked ? `<span class="badge ${isOk ? "badge-jade" : "badge-seal"}">${isOk ? "✓ Correct" : "✗ Incorrect"}</span>` : ""}
              </div>
              ${promptHtml}
              <div class="option-list">
                ${q.options
                  .map((opt, oIdx) => {
                    let cls = "";
                    if (isChecked) {
                      if (oIdx === q.answerIdx) cls = "correct";
                      else if (oIdx === picked) cls = "wrong";
                    }
                    const label =
                      qz.mode === "hanzi2meaning"
                        ? `${esc(opt.en)} · ${esc(opt.th)}`
                        : `<span style="font-family:var(--font-serif-zh);font-size:24px;font-weight:700;">${esc(opt.char)}</span> ${isChecked ? `<span style="font-size:13px;color:var(--text-muted);margin-left:6px;">(${esc(opt.pinyin)})</span>` : ""}`;
                    return `
                      <button class="option-btn ${cls}" data-c600-qopt="${idx}:${oIdx}" ${isChecked ? "disabled" : ""} type="button" style="align-items:center;">
                        <span class="option-key">${letters[oIdx]}</span>
                        <span>${label}</span>
                      </button>
                    `;
                  })
                  .join("")}
              </div>
              ${
                isChecked
                  ? `<div class="feedback-box ${isOk ? "ok" : "err"}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                      <div>
                        <strong>${esc(t.char)}</strong> (${renderPinyin(t.pinyin)}) — ${esc(t.en)} / ${esc(t.th)} · Word: <strong>${esc(t.wordZh)}</strong> (${esc(t.wordEn)})
                      </div>
                      <button class="btn btn-sm ${state.progress.masteredCore600[t.char] ? "btn-jade" : ""}" data-c600-master="${esc(t.char)}" type="button">
                        ${state.progress.masteredCore600[t.char] ? "✓ Mastered" : "+ Mark Mastered"}
                      </button>
                    </div>`
                  : ""
              }
            </div>
          `;
        })
        .join("")}
    `;
  }

  function renderCore600Write(setItems) {
    const selected = state.core600.find((x) => x.rank === state.core600SelectedRank) || setItems[0];
    if (!selected) return "";
    state.selectedChar = selected.char;
    const posInSet = setItems.findIndex((x) => x.rank === selected.rank);
    const prevItem = posInSet > 0 ? setItems[posInSet - 1] : null;
    const nextItem = posInSet >= 0 && posInSet < setItems.length - 1 ? setItems[posInSet + 1] : null;
    const isM = !!state.progress.masteredCore600[selected.char];

    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title"><span class="badge badge-seal">写汉字</span> Tianzige Writing Practice · Rank #${selected.rank} 「${esc(selected.char)}」</h3>
          <div style="display:flex;gap:6px;">
            ${prevItem ? `<button class="btn btn-sm" data-c600-pick="${prevItem.rank}" type="button">← #${prevItem.rank} ${esc(prevItem.char)}</button>` : ""}
            ${nextItem ? `<button class="btn btn-sm btn-primary" data-c600-pick="${nextItem.rank}" type="button">#${nextItem.rank} ${esc(nextItem.char)} →</button>` : ""}
          </div>
        </div>
        <div class="tianzige-panel">
          <div class="tianzige-wrap">
            <canvas id="tianzige-canvas" class="tianzige-canvas" width="480" height="480"></canvas>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
              <button class="btn btn-sm" id="tz-undo" type="button">↩ Undo</button>
              <button class="btn btn-sm" id="tz-clear" type="button">🗑 Clear</button>
              <button class="btn btn-sm ${state.showWatermark ? "btn-primary" : ""}" id="tz-watermark" type="button">${state.showWatermark ? "👁 Hide Guide" : "👁 Show Guide"}</button>
            </div>
          </div>
          <div>
            <div style="font-size:20px;font-weight:700;">${renderPinyin(selected.pinyin)} <span class="badge badge-ink">HSK ${selected.hsk}</span></div>
            <div style="font-size:15px;font-weight:600;margin-top:4px;">${esc(selected.en)} · <span style="color:var(--accent-jade);">${esc(selected.th)}</span></div>
            <div style="font-size:13.5px;color:var(--text-muted);margin:6px 0 12px;">
              Common word: <strong>${esc(selected.wordZh)}</strong> (${renderPinyin(selected.wordPinyin)}) — ${esc(selected.wordEn)}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
              <button class="btn btn-sm" data-speak="${esc(selected.char)}" type="button">🔊 Listen</button>
              <button class="btn btn-sm ${isM ? "btn-jade" : "btn-primary"}" data-c600-master="${esc(selected.char)}" type="button">${isM ? "✓ Mastered" : "○ Mark Mastered"}</button>
              <button class="btn btn-sm ${state.brushColor === "ink" ? "btn-primary" : ""}" data-brush="ink" type="button">🖋 Black Ink</button>
              <button class="btn btn-sm ${state.brushColor === "red" ? "btn-primary" : ""}" data-brush="red" type="button">🖌 Cinnabar Red</button>
            </div>
            <div style="font-size:12.5px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">Quick-pick from this set:</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;max-height:150px;overflow-y:auto;">
              ${setItems
                .slice(0, 50)
                .map(
                  (it) => `<button class="char-chip ${it.rank === selected.rank ? "active" : ""}" style="width:40px;height:40px;font-size:20px;" data-c600-pick="${it.rank}" type="button">${esc(it.char)}</button>`
                )
                .join("")}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ========================================================================
  // MODE 5: Semantic Radicals (部首), Phonetic Swap Lab (形声字) & Pinyin IME
  // ========================================================================
  const RADICAL_CATS = [
    { id: "all", label: "All 72", icon: "✨" },
    { id: "people", label: "People & Body", icon: "👤" },
    { id: "nature", label: "Nature & Elements", icon: "🌊" },
    { id: "action", label: "Actions & Speech", icon: "✋" },
    { id: "home", label: "Home & Objects", icon: "🏠" },
    { id: "life", label: "Plants & Animals", icon: "🌿" },
    { id: "mind", label: "Mind & Society", icon: "❤️" }
  ];

  function getAllPhoneticEntries() {
    const out = [];
    (state.components.phonetics || []).forEach((fam) => {
      (fam.members || []).forEach((m, mIdx) => {
        out.push({ fam, m, mIdx });
      });
    });
    return out;
  }

  function findPhoneticMatchForRadical(rad) {
    if (!rad) return null;
    const forms = [rad.glyph, rad.variant].filter(Boolean);
    if (rad.glyph.startsWith("阝")) forms.push("阝");
    for (const fam of state.components.phonetics || []) {
      for (let i = 0; i < (fam.members || []).length; i++) {
        if (forms.includes(fam.members[i].radical)) {
          return { famId: fam.id, famBase: fam.base, mIdx: i, char: fam.members[i].char };
        }
      }
    }
    return null;
  }

  function speakCompare(baseChar, compoundChar) {
    stopSpeech();
    speakZh(baseChar, state.audioSpeed, null, () => {
      speechQueueTimer = setTimeout(() => {
        speakZh(compoundChar, state.audioSpeed);
      }, 360);
    });
  }

  function startCompPairQuiz() {
    const allEntries = getAllPhoneticEntries();
    if (!allEntries.length) return;
    const pool = [...allEntries].sort(() => Math.random() - 0.5).slice(0, 10);

    // Collect distinct radical pool for radical-ID questions
    const uniqueRadMap = new Map();
    allEntries.forEach(({ m }) => {
      if (!uniqueRadMap.has(m.radical)) {
        uniqueRadMap.set(m.radical, { radical: m.radical, radEn: m.radEn, radTh: m.radTh });
      }
    });
    const uniqueRads = Array.from(uniqueRadMap.values());

    const questions = pool.map((entry, idx) => {
      const { fam, m } = entry;
      const qType = idx % 2 === 0 ? "build" : "radical";
      if (qType === "build") {
        // Prioritize siblings from the SAME phonetic family so learner differentiates e.g. 请/清/晴/情
        const sameFamily = fam.members.filter((x) => x.char !== m.char).sort(() => Math.random() - 0.5);
        const others = allEntries
          .map((e) => e.m)
          .filter((x) => x.char !== m.char && !sameFamily.some((s) => s.char === x.char))
          .sort(() => Math.random() - 0.5);
        const distractors = sameFamily.concat(others).slice(0, 3);
        const options = [m, ...distractors].sort(() => Math.random() - 0.5);
        return {
          qType: "build",
          fam,
          target: m,
          options,
          answerIdx: options.findIndex((o) => o.char === m.char)
        };
      } else {
        const distractors = uniqueRads
          .filter((r) => r.radical !== m.radical)
          .sort(() => Math.random() - 0.5)
          .slice(0, 3);
        const correctRad = { radical: m.radical, radEn: m.radEn, radTh: m.radTh };
        const options = [correctRad, ...distractors].sort(() => Math.random() - 0.5);
        return {
          qType: "radical",
          fam,
          target: m,
          options,
          answerIdx: options.findIndex((o) => o.radical === m.radical)
        };
      }
    });

    state.compQuiz = { questions, answers: {}, checked: {} };
  }

  function startPinyinQuiz() {
    const bank = state.components.pinyinPicker || [];
    if (!bank.length) return;
    const shuffled = [...bank].sort(() => Math.random() - 0.5);
    const items = state.pinyinQuizScope === "all" ? shuffled : shuffled.slice(0, 10);
    state.pinyinQuiz = { scope: state.pinyinQuizScope, items, answers: {}, checked: {} };
  }

  function renderRadicalsView(root) {
    const radicals = state.components.radicals || [];
    const phonetics = state.components.phonetics || [];
    const pinyinItems = state.components.pinyinPicker || [];
    const allEntries = getAllPhoneticEntries();

    const masteredRadCount = radicals.filter((r) => state.progress.masteredRadicals[r.id]).length;
    const masteredPhCount = allEntries.filter(({ m }) => state.progress.masteredPhonetics[m.char]).length;
    const totalBlocks = radicals.length + allEntries.length;
    const totalMastered = masteredRadCount + masteredPhCount;
    const pct = totalBlocks ? Math.round((totalMastered / totalBlocks) * 100) : 0;

    const heroHtml = `
      <div class="lesson-header-card" style="margin-bottom:16px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap;">
          <div style="max-width:740px;">
            <div class="tag-row" style="margin-bottom:8px;">
              <span class="badge badge-seal">部首·形声 LAB</span>
              <span class="badge badge-ink">80%+ Phono-Semantic Hack</span>
              <span class="badge badge-jade">Semantic + Phonetic + Pinyin IME</span>
            </div>
            <h2 class="lesson-title-zh" style="font-size:clamp(22px,3.2vw,30px);margin-bottom:4px;">
              Semantic Radicals, Phonetic Families &amp; Pinyin Picker
            </h2>
            <div class="lesson-title-th" style="font-size:14px;">
              เรียนรากศัพท์บอกความหมาย (部首) + ส่วนประกอบบอกเสียง (形声字) และฝึกเลือกตัวอักษรจากพินอินเหมือนพิมพ์จริง — เลิกท่องขีดแบบสุ่ม แล้วจำทีเดียวแตกได้เป็นชุด!
            </div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;min-width:210px;">
            <div style="font-size:26px;font-weight:700;color:var(--accent-jade);line-height:1;">
              ${totalMastered} <span style="font-size:14px;color:var(--text-muted);font-weight:600;">/ ${totalBlocks} unlocked (${pct}%)</span>
            </div>
            <div style="font-size:12.5px;color:var(--text-muted);">
              Radicals: <strong>${masteredRadCount}/${radicals.length}</strong> · Compounds: <strong>${masteredPhCount}/${allEntries.length}</strong>
            </div>
          </div>
        </div>
        <div class="coverage-bar-track" aria-label="Component mastery progress">
          <div class="coverage-bar-fill" style="width:${pct}%"></div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px;color:var(--text-muted);margin-top:6px;">
          <span>💡 Example: keep <strong>青 (qīng)</strong> and swap the left radical → <strong>请 / 清 / 晴 / 情 / 睛 / 精 / 蜻</strong> (7 words at once!)</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm ${state.radTab === "phonetics" ? "btn-primary" : ""}" data-rad-jump="phonetics" type="button">🔊 Try 青 (qīng) Swap Lab →</button>
            <button class="btn btn-sm ${state.radTab === "quiz" && state.compQuizMode === "pinyin" ? "btn-jade" : ""}" data-rad-jump="pinyin" type="button">⌨️ Try Pinyin Picker →</button>
          </div>
        </div>
      </div>
    `;

    const tabsHtml = `
      <nav class="lesson-tabs" aria-label="Radicals & Sound study modes">
        <button class="tab-btn ${state.radTab === "radicals" ? "active" : ""}" data-rad-tab="radicals" type="button">
          🧩 Semantic Radicals (部首) <span class="tab-count">${radicals.length}</span>
        </button>
        <button class="tab-btn ${state.radTab === "phonetics" ? "active" : ""}" data-rad-tab="phonetics" type="button">
          🔊 Phonetic Swap Lab (形声字) <span class="tab-count">${phonetics.length} families</span>
        </button>
        <button class="tab-btn ${state.radTab === "quiz" ? "active" : ""}" data-rad-tab="quiz" type="button">
          🧠 Pairs &amp; Pinyin Picker <span class="tab-count">${pinyinItems.length} IME</span>
        </button>
        <button class="tab-btn ${state.radTab === "guide" ? "active" : ""}" data-rad-tab="guide" type="button">
          🗺️ How It Works (Guide)
        </button>
      </nav>
    `;

    let bodyHtml = "";
    if (state.radTab === "radicals") bodyHtml = renderRadicalsCatalog();
    else if (state.radTab === "phonetics") bodyHtml = renderPhoneticsSwapLab();
    else if (state.radTab === "quiz") bodyHtml = renderComponentQuizLab();
    else bodyHtml = renderComponentsGuide();

    root.innerHTML = `
      <div class="fullpage-container">
        ${heroHtml}
        ${tabsHtml}
        ${bodyHtml}
      </div>
    `;
  }

  function renderRadicalsCatalog() {
    const radicals = state.components.radicals || [];
    const qRaw = state.radQuery.trim();
    const qPlain = stripTones(qRaw);

    const filtered = radicals.filter((r) => {
      if (state.radCat !== "all" && r.cat !== state.radCat) return false;
      const isM = !!state.progress.masteredRadicals[r.id];
      if (state.radFilter === "mastered" && !isM) return false;
      if (state.radFilter === "learning" && isM) return false;
      if (!qRaw) return true;
      return (
        r.glyph.includes(qRaw) ||
        (r.variant && r.variant.includes(qRaw)) ||
        stripTones(r.pinyin).includes(qPlain) ||
        r.nameEn.toLowerCase().includes(qPlain) ||
        r.nameTh.toLowerCase().includes(qRaw.toLowerCase()) ||
        r.hint.toLowerCase().includes(qPlain) ||
        (r.examples || []).some((ex) => ex[0].includes(qRaw) || ex[2].toLowerCase().includes(qPlain))
      );
    });

    const selected = radicals.find((r) => r.id === state.radSelectedId) || filtered[0] || radicals[0];
    const isSelMastered = selected ? !!state.progress.masteredRadicals[selected.id] : false;
    const catInfo = selected ? RADICAL_CATS.find((c) => c.id === selected.cat) : null;
    const phMatch = findPhoneticMatchForRadical(selected);
    const speakTarget = selected ? (selected.variant || selected.glyph.replace(/\(.*\)/g, "")) : "";

    const spotlightHtml = selected
      ? `
      <div class="core600-spotlight" style="grid-template-columns:116px minmax(0,1fr) auto;">
        <div class="rad-spotlight-glyph ${selected.glyph.length > 1 ? "is-multi" : ""}">
          <span>${esc(selected.glyph)}</span>
          ${selected.variant ? `<span class="rad-variant-sub">Full: ${esc(selected.variant)}</span>` : ""}
        </div>
        <div style="min-width:0;">
          <div class="tag-row" style="margin-bottom:5px;">
            <span class="badge badge-seal">部首 Semantic Radical</span>
            <span class="badge badge-ink">Position: ${esc(selected.pos)}</span>
            ${catInfo ? `<span class="badge badge-neutral">${catInfo.icon} ${esc(catInfo.label)}</span>` : ""}
          </div>
          <div style="font-size:20px;font-weight:700;margin-top:2px;">
            ${renderPinyin(selected.pinyin)}
            <span style="font-size:16px;font-weight:700;color:var(--text-main);margin-left:8px;">${esc(selected.nameEn)}</span>
          </div>
          <div style="font-size:14.5px;font-weight:600;color:var(--accent-jade);margin-top:2px;">${esc(selected.nameTh)}</div>
          <div style="font-size:13.5px;color:var(--text-muted);margin-top:6px;">
            💡 <strong>Clue:</strong> ${esc(selected.hint)}
          </div>
          <div class="rad-ex-strip">
            ${(selected.examples || [])
              .map(
                (ex) => `
                <button class="rad-ex-chip" data-speak="${esc(ex[0])}" type="button" title="Listen to ${esc(ex[0])} (${esc(ex[1])})">
                  <span class="rad-ex-char">${esc(ex[0])}</span>
                  <span>
                    <strong style="font-size:12.5px;">${renderPinyin(ex[1])}</strong>
                    <span style="color:var(--text-muted);font-size:12px;"> · ${esc(ex[2])} (${esc(ex[3])})</span>
                  </span>
                </button>
              `
              )
              .join("")}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;min-width:172px;">
          <button class="btn btn-sm" data-speak="${esc(speakTarget)}" type="button">🔊 ฟังเสียง (Listen)</button>
          <button class="btn btn-sm ${isSelMastered ? "btn-jade" : "btn-primary"}" data-rad-master="${esc(selected.id)}" type="button">
            ${isSelMastered ? "✓ Mastered (จำได้แล้ว)" : "○ Mark as Mastered"}
          </button>
          ${
            phMatch
              ? `<button class="btn btn-sm" data-open-ph="${esc(phMatch.famId)}:${phMatch.mIdx}" type="button">🔊 See ${esc(phMatch.char)} in Swap Lab →</button>`
              : ""
          }
        </div>
      </div>
    `
      : "";

    const catBarHtml = `
      <div class="milestone-strip" aria-label="Radical categories">
        ${RADICAL_CATS.map((c) => {
          const list = c.id === "all" ? radicals : radicals.filter((r) => r.cat === c.id);
          const done = list.filter((r) => state.progress.masteredRadicals[r.id]).length;
          const allDone = list.length > 0 && done === list.length;
          return `
            <button class="milestone-pill ${state.radCat === c.id ? "active" : ""} ${allDone ? "all-done" : ""}" data-rad-cat="${c.id}" type="button">
              <span>${c.icon} ${esc(c.label)}</span>
              <span style="opacity:0.8;font-size:11px;">${done}/${list.length}</span>
            </button>
          `;
        }).join("")}
      </div>
    `;

    const filterBarHtml = `
      <div class="card" style="padding:12px 16px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <input id="rad-search" class="search-input" style="width:255px;" type="search" placeholder="Search radical (氵, water, น้ำ, 河)..." value="${esc(state.radQuery)}" />
            <button class="btn btn-sm ${state.radFilter === "all" ? "btn-primary" : ""}" data-rad-filter="all" type="button">All (${filtered.length})</button>
            <button class="btn btn-sm ${state.radFilter === "learning" ? "btn-primary" : ""}" data-rad-filter="learning" type="button">To Learn</button>
            <button class="btn btn-sm ${state.radFilter === "mastered" ? "btn-jade" : ""}" data-rad-filter="mastered" type="button">Mastered ✓</button>
          </div>
          <span style="font-size:12.5px;color:var(--text-muted);">Click any radical to inspect its examples &amp; memory clue</span>
        </div>
      </div>
    `;

    const gridHtml = filtered.length === 0
      ? `<div class="card" style="text-align:center;padding:28px;color:var(--text-muted);">No matching radicals — try clearing your search or selecting "All 72".</div>`
      : `
      <div class="rad-grid">
        ${filtered
          .map((r) => {
            const isSel = selected && r.id === selected.id;
            const isM = !!state.progress.masteredRadicals[r.id];
            return `
              <button class="rad-tile ${isSel ? "selected" : ""} ${isM ? "mastered" : ""}" data-rad-pick="${esc(r.id)}" type="button">
                <span class="rad-pos-tag">${esc(r.pos.split("/")[0].trim())}</span>
                ${isM ? `<span class="hanzi-check">✓</span>` : ""}
                <span class="rad-glyph ${r.glyph.length > 1 ? "is-multi" : ""}">${esc(r.glyph)}</span>
                <span class="hanzi-py">${renderPinyin(r.pinyin.split("/")[0].trim())}</span>
                <span class="hanzi-en" title="${esc(r.nameEn)} · ${esc(r.nameTh)}">${esc(r.nameEn.split("/")[0].trim())}</span>
              </button>
            `;
          })
          .join("")}
      </div>
    `;

    return spotlightHtml + catBarHtml + filterBarHtml + gridHtml;
  }

  function renderPhoneticsSwapLab() {
    const phonetics = state.components.phonetics || [];
    if (!phonetics.length) return "";
    const fam = phonetics.find((f) => f.id === state.phSelectedId) || phonetics[0];
    const mIdx = Math.max(0, Math.min(state.phSelectedMemberIdx, fam.members.length - 1));
    const mem = fam.members[mIdx];
    const isMastered = !!state.progress.masteredPhonetics[mem.char];
    const famIdx = phonetics.findIndex((f) => f.id === fam.id);
    const prevFam = famIdx > 0 ? phonetics[famIdx - 1] : null;
    const nextFam = famIdx < phonetics.length - 1 ? phonetics[famIdx + 1] : null;
    const inCore600 = state.core600.find((c) => c.char === mem.char);

    const familyStripHtml = `
      <div class="card" style="padding:14px 16px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <span style="font-size:13px;font-weight:700;color:var(--text-muted);">
            Choose a Phonetic Base (30 Families · ${getAllPhoneticEntries().length} Unlocked Characters):
          </span>
          <div style="display:flex;gap:6px;">
            ${prevFam ? `<button class="btn btn-sm" data-ph-family="${esc(prevFam.id)}" type="button">← ${esc(prevFam.base)} (${esc(prevFam.pinyin)})</button>` : ""}
            ${nextFam ? `<button class="btn btn-sm btn-primary" data-ph-family="${esc(nextFam.id)}" type="button">${esc(nextFam.base)} (${esc(nextFam.pinyin)}) →</button>` : ""}
          </div>
        </div>
        <div class="phonetic-family-strip" style="margin-bottom:0;">
          ${phonetics
            .map((f) => {
              const done = f.members.filter((x) => state.progress.masteredPhonetics[x.char]).length;
              const allDone = done === f.members.length;
              return `
                <button class="ph-pill ${f.id === fam.id ? "active" : ""} ${allDone ? "all-done" : ""}" data-ph-family="${esc(f.id)}" type="button">
                  <span class="ph-pill-base">${esc(f.base)}</span>
                  <span>${esc(f.pinyin)}</span>
                  <span style="opacity:0.78;font-size:11px;">${done}/${f.members.length}</span>
                </button>
              `;
            })
            .join("")}
        </div>
      </div>
    `;

    const swapLabHtml = `
      <div class="card">
        <div class="card-header" style="align-items:flex-start;">
          <div>
            <div class="tag-row" style="margin-bottom:6px;">
              <span class="badge badge-ink">声旁 Phonetic Base</span>
              <span class="badge badge-neutral">Family ${famIdx + 1} / ${phonetics.length}</span>
              <span class="badge badge-jade">Unlocks ${fam.members.length} Characters</span>
            </div>
            <h3 class="card-title" style="font-size:21px;">
              Base「${esc(fam.base)}」(${renderPinyin(fam.pinyin)}) — ${esc(fam.meaningEn)} · <span style="color:var(--accent-jade);">${esc(fam.meaningTh)}</span>
            </h3>
            <p style="margin:6px 0 0;font-size:13.5px;color:var(--text-muted);">${esc(fam.note)}</p>
          </div>
          <button class="btn btn-sm" data-speak="${esc(fam.base)}" type="button">🔊 Listen Base 「${esc(fam.base)}」</button>
        </div>

        <div style="font-size:13px;font-weight:700;color:var(--text-main);margin-top:12px;">
          Step 1 · Swap the Semantic Radical (ลองสลับรากศัพท์บอกความหมาย):
        </div>
        <div class="swap-radical-bar">
          ${fam.members
            .map((x, idx) => {
              const mDone = !!state.progress.masteredPhonetics[x.char];
              return `
                <button class="swap-rad-btn ${idx === mIdx ? "active" : ""} ${mDone ? "mastered" : ""}" data-ph-member="${idx}" type="button">
                  <span class="swap-rad-glyph">${esc(x.radical)}</span>
                  <span>${esc(x.radEn)}</span>
                  ${mDone ? `<span style="font-size:11px;">✓</span>` : ""}
                </button>
              `;
            })
            .join("")}
        </div>

        <div class="equation-stage">
          <div class="eq-box eq-semantic">
            <span class="eq-role">Semantic Radical · รูป/ความหมาย</span>
            <div class="eq-glyph">${esc(mem.radical)}</div>
            <div class="eq-sub">${esc(mem.radEn)}</div>
            <div class="eq-meta">${esc(mem.radTh)}</div>
          </div>
          <div class="eq-op" aria-hidden="true">+</div>
          <div class="eq-box eq-phonetic">
            <span class="eq-role">Phonetic Base · เสียงอ่าน</span>
            <div class="eq-glyph">${esc(fam.base)}</div>
            <div class="eq-sub">${renderPinyin(fam.pinyin)}</div>
            <div class="eq-meta">sound clue · บอกเสียง</div>
          </div>
          <div class="eq-op" aria-hidden="true">=</div>
          <div class="eq-box eq-result">
            <span class="eq-role">Phono-Semantic Compound · HSK ${mem.hsk}</span>
            <div class="eq-glyph">${esc(mem.char)}</div>
            <div class="eq-sub" style="font-size:19px;">${renderPinyin(mem.pinyin)}</div>
            <div class="eq-meta" style="font-size:13.5px;color:var(--text-main);font-weight:600;">
              ${esc(mem.en)} · <span style="color:var(--accent-jade);">${esc(mem.th)}</span>
            </div>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:11px;background:var(--bg-subtle);border:1px solid var(--border-soft);">
          <div style="display:flex;flex-direction:column;gap:4px;">
            <div style="font-size:13.5px;font-weight:700;">
              🧠 Memory pair: <span style="color:var(--accent-seal);">「${esc(mem.char)} = ${esc(mem.radEn)} (${esc(mem.radical)}) + ${esc(fam.pinyin)} (${esc(fam.base)})」</span>
            </div>
            <div style="font-size:13.5px;color:var(--text-muted);display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span>Common word: <strong style="color:var(--text-main);">${esc(mem.word)}</strong></span>
              <button class="icon-btn btn-sm" data-speak="${esc(mem.word.split(" ")[0])}" type="button" title="Listen to example word">🔊 Word</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
            <button class="btn btn-sm" data-speak-compare="${esc(fam.base)}:${esc(mem.char)}" type="button">🔊 Compare ${esc(fam.base)} → ${esc(mem.char)}</button>
            <button class="btn btn-sm" data-speak="${esc(mem.char)}" type="button">🔊 Listen ${esc(mem.char)}</button>
            <button class="btn btn-sm ${isMastered ? "btn-jade" : "btn-primary"}" data-ph-master="${esc(mem.char)}" type="button">
              ${isMastered ? "✓ Mastered" : "○ Mark Mastered"}
            </button>
            <button class="btn btn-sm ${isSavedInNotebook(mem.char) ? "btn-jade" : ""}" data-quick-save-ph="${esc(fam.id)}:${mIdx}" type="button">
              ${isSavedInNotebook(mem.char) ? "✓ จดลงสมุดแล้ว" : "📓 จดลงสมุด"}
            </button>
            ${
              inCore600
                ? `<button class="btn btn-sm" data-jump-write-c600="${inCore600.rank}" type="button">✍️ Write in 田字格</button>`
                : ""
            }
          </div>
        </div>

        <div style="font-size:13px;font-weight:700;color:var(--text-muted);margin-top:18px;">
          All ${fam.members.length} Characters Unlocked by 「${esc(fam.base)}」:
        </div>
        <div class="ph-members-grid">
          ${fam.members
            .map((x, idx) => {
              const mDone = !!state.progress.masteredPhonetics[x.char];
              return `
                <button class="ph-member-card ${idx === mIdx ? "active" : ""} ${mDone ? "mastered" : ""}" data-ph-member="${idx}" type="button">
                  <span class="ph-member-char">${esc(x.char)}</span>
                  <div style="min-width:0;flex:1;">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                      <strong style="font-size:14.5px;">${renderPinyin(x.pinyin)}</strong>
                      <span class="badge badge-neutral" style="font-size:10.5px;">${esc(x.radical)} ${esc(x.radEn)}</span>
                    </div>
                    <div style="font-size:13px;font-weight:600;color:var(--text-main);margin-top:2px;">${esc(x.en)}</div>
                    <div style="font-size:12px;color:var(--accent-jade);">${esc(x.th)} ${mDone ? "· ✓" : ""}</div>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>
      </div>
    `;

    return familyStripHtml + swapLabHtml;
  }

  function renderComponentQuizLab() {
    const modeBarHtml = `
      <div class="card" style="padding:14px 18px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:13px;font-weight:700;">Practice Drill:</span>
            <button class="btn btn-sm ${state.compQuizMode === "pairs" ? "btn-primary" : ""}" data-cq-mode="pairs" type="button">
              🧩 Component-Pair Quiz (จำคู่ส่วนประกอบ)
            </button>
            <button class="btn btn-sm ${state.compQuizMode === "pinyin" ? "btn-primary" : ""}" data-cq-mode="pinyin" type="button">
              ⌨️ Pinyin Texting Picker · IME (พิมพ์พินอินเลือกตัวอักษร)
            </button>
          </div>
          ${
            state.compQuizMode === "pairs"
              ? `<button class="btn btn-sm btn-primary" data-cq-new="pairs" type="button">↻ New 10 Pair Questions</button>`
              : `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                   <button class="btn btn-sm ${state.pinyinQuizScope === "10" ? "btn-jade" : ""}" data-py-scope="10" type="button">10 Sentences</button>
                   <button class="btn btn-sm ${state.pinyinQuizScope === "all" ? "btn-jade" : ""}" data-py-scope="all" type="button">All ${(state.components.pinyinPicker || []).length}</button>
                   <button class="btn btn-sm btn-primary" data-cq-new="pinyin" type="button">↻ Shuffle Set</button>
                 </div>`
          }
        </div>
      </div>
    `;

    if (state.compQuizMode === "pairs") {
      if (!state.compQuiz) startCompPairQuiz();
      const qz = state.compQuiz;
      if (!qz) return modeBarHtml;
      let correct = 0, answered = 0;
      qz.questions.forEach((_, i) => {
        if (qz.checked[i] !== undefined) { answered++; if (qz.checked[i]) correct++; }
      });
      const letters = ["A", "B", "C", "D"];

      return (
        modeBarHtml +
        `
        <div class="card" style="padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <span style="font-size:13.5px;color:var(--text-muted);">
            Train the #1 memorization skill: pairing the right <strong>semantic radical</strong> + <strong>phonetic base</strong> (even when sound-alikes look close!).
          </span>
          <span class="badge badge-jade" style="font-size:13px;">Score: ${correct} / ${qz.questions.length} (${answered} answered)</span>
        </div>
        ${qz.questions
          .map((q, idx) => {
            const isChecked = qz.checked[idx] !== undefined;
            const isOk = qz.checked[idx] === true;
            const picked = qz.answers[idx];
            const t = q.target;

            const promptHtml =
              q.qType === "build"
                ? `
                  <div style="font-size:15px;font-weight:700;margin:8px 0 6px;">Which character combines these two components?</div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
                    <span class="formula-pill" style="border-color:var(--accent-seal);background:var(--accent-seal-soft);">
                      <strong style="font-family:var(--font-serif-zh);font-size:22px;">${esc(t.radical)}</strong>
                      <span>${esc(t.radEn)} (${esc(t.radTh)})</span>
                    </span>
                    <span style="font-size:20px;font-weight:700;color:var(--text-faint);">+</span>
                    <span class="formula-pill" style="border-color:var(--accent-ink);background:var(--accent-ink-soft);">
                      <strong style="font-family:var(--font-serif-zh);font-size:22px;">${esc(q.fam.base)}</strong>
                      <span>sound ~ ${esc(q.fam.pinyin)}</span>
                    </span>
                    <span style="font-size:20px;font-weight:700;color:var(--text-faint);">= ?</span>
                  </div>
                `
                : `
                  <div style="font-size:15px;font-weight:700;margin:8px 0 6px;">Which semantic radical gives this character its meaning clue?</div>
                  <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
                    <span style="font-family:var(--font-serif-zh);font-size:44px;font-weight:700;line-height:1;">${esc(t.char)}</span>
                    <div>
                      <div style="font-size:17px;font-weight:700;">${renderPinyin(t.pinyin)}</div>
                      <div style="font-size:14px;color:var(--text-muted);">${esc(t.en)} · <span style="color:var(--accent-jade);">${esc(t.th)}</span></div>
                    </div>
                    <button class="icon-btn btn-sm" data-speak="${esc(t.char)}" type="button">🔊</button>
                  </div>
                `;

            return `
              <div class="exercise-card ${isChecked ? (isOk ? "is-correct" : "is-wrong") : ""}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:12.5px;font-weight:700;color:var(--text-muted);">Question ${idx + 1} / ${qz.questions.length} · ${q.qType === "build" ? "Component → Character" : "Character → Semantic Radical"}</span>
                  ${isChecked ? `<span class="badge ${isOk ? "badge-jade" : "badge-seal"}">${isOk ? "✓ Correct" : "✗ Incorrect"}</span>` : ""}
                </div>
                ${promptHtml}
                <div class="option-list">
                  ${q.options
                    .map((opt, oIdx) => {
                      let cls = "";
                      if (isChecked) {
                        if (oIdx === q.answerIdx) cls = "correct";
                        else if (oIdx === picked) cls = "wrong";
                      }
                      const optLabel =
                        q.qType === "build"
                          ? `<span style="font-family:var(--font-serif-zh);font-size:26px;font-weight:700;">${esc(opt.char)}</span> ${
                              isChecked ? `<span style="font-size:12.5px;color:var(--text-muted);margin-left:6px;">(${esc(opt.pinyin)} · ${esc(opt.en)})</span>` : ""
                            }`
                          : `<span style="font-family:var(--font-serif-zh);font-size:24px;font-weight:700;">${esc(opt.radical)}</span> <span style="margin-left:6px;">${esc(opt.radEn)} · ${esc(opt.radTh)}</span>`;
                      return `
                        <button class="option-btn ${cls}" data-cq-opt="${idx}:${oIdx}" ${isChecked ? "disabled" : ""} type="button" style="align-items:center;">
                          <span class="option-key">${letters[oIdx]}</span>
                          <span>${optLabel}</span>
                        </button>
                      `;
                    })
                    .join("")}
                </div>
                ${
                  isChecked
                    ? `<div class="feedback-box ${isOk ? "ok" : "err"}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                        <div>
                          <strong>${esc(t.char)}</strong> (${renderPinyin(t.pinyin)}) = <strong>${esc(t.radical)}</strong> (${esc(t.radEn)}) + <strong>${esc(q.fam.base)}</strong> (${esc(q.fam.pinyin)}) → ${esc(t.en)} / ${esc(t.th)} · Word: <strong>${esc(t.word)}</strong>
                        </div>
                        <button class="btn btn-sm ${state.progress.masteredPhonetics[t.char] ? "btn-jade" : ""}" data-ph-master="${esc(t.char)}" type="button">
                          ${state.progress.masteredPhonetics[t.char] ? "✓ Mastered" : "+ Mark Mastered"}
                        </button>
                      </div>`
                    : ""
                }
              </div>
            `;
          })
          .join("")}
      `
      );
    }

    // Mode B: Simulated Pinyin Texting Picker (IME)
    if (!state.pinyinQuiz || state.pinyinQuiz.scope !== state.pinyinQuizScope) {
      startPinyinQuiz();
    }
    const pq = state.pinyinQuiz;
    if (!pq) return modeBarHtml;
    let correct = 0, answered = 0;
    pq.items.forEach((_, i) => {
      if (pq.checked[i] !== undefined) { answered++; if (pq.checked[i]) correct++; }
    });

    return (
      modeBarHtml +
      `
      <div class="card" style="padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <span style="font-size:13.5px;color:var(--text-muted);">
          ⌨️ <strong>Texting &amp; Reading Mode:</strong> Pinyin already writes the strokes for you — use the <strong>semantic radical</strong> to tap the exact right character!
        </span>
        <span class="badge badge-jade" style="font-size:13px;">Score: ${correct} / ${pq.items.length} (${answered} answered)</span>
      </div>
      ${pq.items
        .map((item, idx) => {
          const isChecked = pq.checked[idx] !== undefined;
          const isOk = pq.checked[idx] === true;
          const picked = pq.answers[idx];
          const rightChar = item.options[item.answer];
          const fullSentence = item.sentence.replace(/_{2,}/, rightChar);
          const blankHtml = isChecked
            ? `<span class="ime-blank ${isOk ? "filled-ok" : "filled-err"}">${esc(rightChar)}</span>`
            : `<span class="ime-blank">${esc(item.typed)}</span>`;
          const sentenceHtml = esc(item.sentence).replace(/_{2,}/, blankHtml);

          return `
            <div class="exercise-card ${isChecked ? (isOk ? "is-correct" : "is-wrong") : ""}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <span style="font-size:12.5px;font-weight:700;color:var(--text-muted);">Message ${idx + 1} / ${pq.items.length} · Pinyin IME Candidate Picker</span>
                ${isChecked ? `<span class="badge ${isOk ? "badge-jade" : "badge-seal"}">${isOk ? "✓ Right Character!" : "✗ Wrong Candidate"}</span>` : `<span class="badge badge-ink">Tap 1–4 like typing on phone</span>`}
              </div>
              <div class="ime-sentence">${sentenceHtml}</div>
              <div style="font-size:13.5px;color:var(--text-muted);">💬 Meaning: <strong style="color:var(--text-main);">${esc(item.meaningTh)}</strong></div>
              <div class="ime-bar" role="group" aria-label="Pinyin candidate bar">
                <span class="ime-typed">⌨️ ${esc(item.typed)}</span>
                ${item.options
                  .map((opt, oIdx) => {
                    let cls = "";
                    if (isChecked) {
                      if (oIdx === item.answer) cls = "correct";
                      else if (oIdx === picked) cls = "wrong";
                    }
                    return `
                      <button class="ime-cand ${cls}" data-py-opt="${idx}:${oIdx}" ${isChecked ? "disabled" : ""} type="button">
                        <span class="ime-num">${oIdx + 1}</span>
                        <span class="ime-char">${esc(opt)}</span>
                      </button>
                    `;
                  })
                  .join("")}
              </div>
              ${
                isChecked
                  ? `<div class="feedback-box ${isOk ? "ok" : "err"}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                      <div>💡 <strong>Radical Clue:</strong> ${esc(item.clue)}</div>
                      <button class="btn btn-sm" data-speak="${esc(fullSentence)}" type="button">🔊 Listen Full Sentence</button>
                    </div>`
                  : ""
              }
            </div>
          `;
        })
        .join("")}
    `
    );
  }

  function renderComponentsGuide() {
    const qingFam = (state.components.phonetics || []).find((f) => f.id === "ph-qing");
    return `
      <div class="guide-grid">
        <div class="card">
          <div class="tag-row" style="margin-bottom:8px;"><span class="badge badge-seal">Step 1 · Meaning Clues</span></div>
          <h3 class="card-title" style="margin-bottom:8px;">Semantic Radicals (部首, bùshǒu)</h3>
          <p style="font-size:14px;color:var(--text-muted);margin:0 0 12px;">
            Characters are built from reusable building blocks (~50–100 core radicals act like Chinese's "alphabet"). Seeing the radical immediately reveals the word's category:
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:7px;margin-bottom:14px;">
            <span class="formula-pill"><strong>氵</strong> water → 河, 海, 洗, 清</span>
            <span class="formula-pill"><strong>讠</strong> speech → 说, 话, 语, 请</span>
            <span class="formula-pill"><strong>忄</strong> heart → 快, 慢, 忙, 情</span>
            <span class="formula-pill"><strong>扌</strong> hand → 打, 找, 拿, 抱</span>
            <span class="formula-pill"><strong>艹</strong> plant → 花, 茶, 菜, 药</span>
            <span class="formula-pill"><strong>饣</strong> food → 饭, 饿, 饮, 饱</span>
          </div>
          <button class="btn btn-primary btn-sm" data-rad-tab="radicals" type="button">🧩 Explore All 72 Semantic Radicals →</button>
        </div>

        <div class="card">
          <div class="tag-row" style="margin-bottom:8px;"><span class="badge badge-ink">Step 2 · The 80% Hack</span></div>
          <h3 class="card-title" style="margin-bottom:8px;">Phonetic Components (形声字)</h3>
          <p style="font-size:14px;color:var(--text-muted);margin:0 0 10px;">
            Over <strong>80% of Chinese characters</strong> are phono-semantic compounds: one part hints at <strong>meaning</strong>, the other hints at <strong>sound</strong>. Take <strong>青 (qīng)</strong> and swap the left radical:
          </p>
          <div style="display:flex;flex-direction:column;gap:5px;margin-bottom:14px;font-size:13.5px;">
            ${
              qingFam
                ? qingFam.members
                    .map(
                      (m) => `
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border-radius:8px;background:var(--bg-subtle);">
                        <span><strong>${esc(m.radical)}</strong> (${esc(m.radEn)}) + <strong>青</strong> = <strong style="font-family:var(--font-serif-zh);font-size:18px;">${esc(m.char)}</strong> (${renderPinyin(m.pinyin)})</span>
                        <span style="color:var(--text-muted);font-size:12.5px;">${esc(m.en)} · ${esc(m.th)}</span>
                      </div>
                    `
                    )
                    .join("")
                : ""
            }
          </div>
          <button class="btn btn-primary btn-sm" data-rad-tab="phonetics" type="button">🔊 Open 30 Phonetic Swap Lab →</button>
        </div>

        <div class="card">
          <div class="tag-row" style="margin-bottom:8px;"><span class="badge badge-ochre">Step 3 · Smart Memorization</span></div>
          <h3 class="card-title" style="margin-bottom:8px;">Where Memorization Actually Comes In</h3>
          <ul class="key-points-list" style="margin:0 0 14px;">
            <li><span>1️⃣</span><span><strong>Core Building Blocks (~150–200 pieces):</strong> Memorize the common radicals &amp; simple base characters first — they are your Chinese "alphabet".</span></li>
            <li><span>2️⃣</span><span><strong>Exact Component Pairs:</strong> Memorize which exact pair matches which meaning (e.g. <strong>请 = speech (讠) + qīng (青)</strong>), because multiple words share similar sounds or radicals.</span></li>
            <li><span>3️⃣</span><span><strong>Handwriting Without Burnout:</strong> Don't blindly repeat 10 disconnected strokes — write chunk-by-chunk as <code>[radical] + [phonetic]</code>!</span></li>
          </ul>
          <button class="btn btn-primary btn-sm" data-rad-jump="pairs" type="button">🧩 Train Component-Pair Quiz →</button>
        </div>

        <div class="card">
          <div class="tag-row" style="margin-bottom:8px;"><span class="badge badge-jade">Step 4 · Real-World Typing &amp; Reading</span></div>
          <h3 class="card-title" style="margin-bottom:8px;">Pinyin Texting Handles the Strokes</h3>
          <p style="font-size:14px;color:var(--text-muted);margin:0 0 12px;">
            If your main goal is <strong>texting, chatting, or reading</strong>, typing in Pinyin already writes every stroke for you. Your real skill is glancing at the candidate bar and instantly spotting the right character via its semantic radical:
          </p>
          <div class="ime-bar" style="margin:0 0 14px;">
            <span class="ime-typed">⌨️ qing</span>
            <span class="ime-cand"><span class="ime-num">1</span><span class="ime-char">请</span><span style="font-size:11.5px;color:var(--text-muted);">讠speech</span></span>
            <span class="ime-cand"><span class="ime-num">2</span><span class="ime-char">清</span><span style="font-size:11.5px;color:var(--text-muted);">氵water</span></span>
            <span class="ime-cand"><span class="ime-num">3</span><span class="ime-char">晴</span><span style="font-size:11.5px;color:var(--text-muted);">日sun</span></span>
            <span class="ime-cand"><span class="ime-num">4</span><span class="ime-char">情</span><span style="font-size:11.5px;color:var(--text-muted);">忄heart</span></span>
          </div>
          <button class="btn btn-jade btn-sm" data-rad-jump="pinyin" type="button">⌨️ Practice 30 Pinyin IME Drills →</button>
        </div>
      </div>
    `;
  }

  // ========================================================================
  // MODE 6: Personal Vocab Notebook (สมุดจดคำศัพท์ส่วนตัว · 我的生词本)
  // ========================================================================
  const NB_DEFAULT_TAGS = [
    "ชีวิตประจำวัน",
    "HSK 1–6",
    "600 อักษรหลัก",
    "รากศัพท์·形声",
    "TikTok / ซีรีส์",
    "ทำงาน / ธุรกิจ",
    "การเดินทาง",
    "แกรมมาร์ / สำนวน",
    "อื่นๆ"
  ];

  const NB_SAMPLE_NOTES = [
    {
      zh: "加油",
      pinyin: "jiāyóu",
      meaning: "สู้ๆ / เติมพลัง (keep going!)",
      tag: "ชีวิตประจำวัน",
      example: "明天考试，加油！",
      note: "加 (เพิ่ม) + 油 (น้ำมัน: 氵น้ำ + 由) → เติมน้ำมัน = สู้ๆ!"
    },
    {
      zh: "请问",
      pinyin: "qǐngwèn",
      meaning: "ขอถามหน่อย / ขอโทษนะครับ (excuse me)",
      tag: "รากศัพท์·形声",
      example: "请问，地铁站在哪儿？",
      note: "请 = 讠(คำพูด) + 青(qīng) · 问 = 门(ประตู) + 口(ปาก)"
    },
    {
      zh: "没问题",
      pinyin: "méi wèntí",
      meaning: "ไม่มีปัญหา / ได้เลย (no problem)",
      tag: "ชีวิตประจำวัน",
      example: "好的，没问题，交给我吧！",
      note: "没 (ไม่มี) + 问题 (ปัญหา/คำถาม) — ใช้ตอบรับได้ทุกสถานการณ์"
    }
  ];

  let toastTimer = null;
  function showToast(msg, showOpenNotebook) {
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

  function convertNumericPinyin(input) {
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
      let idx = -1;
      if (lower.indexOf("a") !== -1) idx = lower.indexOf("a");
      else if (lower.indexOf("e") !== -1) idx = lower.indexOf("e");
      else if (lower.indexOf("ou") !== -1) idx = lower.indexOf("o");
      else {
        for (let k = lower.length - 1; k >= 0; k--) {
          if ("aeiouü".includes(lower[k])) { idx = k; break; }
        }
      }
      if (idx === -1) return rawSyl;
      const ch = lower[idx];
      const rep = TONE_MAP[ch] ? TONE_MAP[ch][tone] : syl[idx];
      const outCh = syl[idx] === syl[idx].toUpperCase() ? rep.toUpperCase() : rep;
      return syl.slice(0, idx) + outCh + syl.slice(idx + 1);
    });
  }

  function isSavedInNotebook(zh) {
    const clean = String(zh || "").trim();
    if (!clean) return false;
    return (state.progress.myNotes || []).some((n) => n.zh === clean);
  }

  function lookupWordInApp(zh) {
    const clean = String(zh || "").trim();
    if (!clean) return null;
    // 1. Check HSK 1-6 lessons vocab
    for (const l of state.lessons || []) {
      const found = (l.vocab || []).find((v) => v.zh === clean);
      if (found) {
        return {
          pinyin: found.pinyin,
          meaning: found.th,
          example: found.ex || "",
          tag: "HSK 1–6",
          note: `${l.book} บทที่ ${l.lesson} (${found.pos} · ${found.posTh})`,
          source: `${l.book} บทที่ ${l.lesson}`
        };
      }
    }
    // 2. Check Phonetic Swap Lab compounds
    for (const fam of (state.components && state.components.phonetics) || []) {
      const found = (fam.members || []).find((m) => m.char === clean);
      if (found) {
        return {
          pinyin: found.pinyin,
          meaning: `${found.th} (${found.en})`,
          example: found.word || "",
          tag: "รากศัพท์·形声",
          note: `${found.char} = ${found.radical} (${found.radTh}/${found.radEn}) + ${fam.base} (${fam.pinyin})`,
          source: `形声字 · ${fam.base}`
        };
      }
    }
    // 3. Check 600 Core Characters
    const c6 = (state.core600 || []).find((c) => c.char === clean);
    if (c6) {
      return {
        pinyin: c6.pinyin,
        meaning: `${c6.th} (${c6.en})`,
        example: `${c6.wordZh} (${c6.wordPinyin}) — ${c6.wordEn}`,
        tag: "600 อักษรหลัก",
        note: `600 อักษรหลัก อันดับ #${c6.rank} · HSK ${c6.hsk}`,
        source: `600 Core #${c6.rank}`
      };
    }
    return null;
  }

  function quickAddToNotebook(payload) {
    const cleanZh = String(payload.zh || "").trim();
    if (!cleanZh) return;
    const notes = state.progress.myNotes || (state.progress.myNotes = []);
    if (notes.some((n) => n.zh === cleanZh)) {
      showToast(`「${cleanZh}」อยู่ในสมุดจดศัพท์ของคุณแล้ว`, state.appMode !== "notebook");
      return;
    }
    const now = Date.now();
    notes.unshift({
      id: `nb-${now}-${Math.random().toString(36).slice(2, 6)}`,
      zh: cleanZh,
      pinyin: convertNumericPinyin(payload.pinyin || ""),
      meaning: String(payload.meaning || "").trim(),
      tag: String(payload.tag || "ชีวิตประจำวัน").trim() || "ชีวิตประจำวัน",
      example: String(payload.example || "").trim(),
      note: String(payload.note || "").trim(),
      mastered: false,
      createdAt: now,
      updatedAt: now
    });
    saveProgress();
    showToast(`✓ บันทึก 「${cleanZh}」 ลงสมุดจดศัพท์แล้ว!`, state.appMode !== "notebook");
    render();
  }

  function resetNbForm() {
    state.nbEditId = null;
    state.nbForm = { zh: "", pinyin: "", meaning: "", tag: "ชีวิตประจำวัน", customTag: "", example: "", note: "" };
    state.nbFormMsg = "";
  }

  function formatThaiShortDate(ts) {
    if (!ts) return "";
    try {
      const d = new Date(ts);
      const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
      return `${d.getDate()} ${months[d.getMonth()]}`;
    } catch (_) {
      return "";
    }
  }

  function getFilteredNotebookNotes() {
    const notes = state.progress.myNotes || [];
    const qRaw = state.nbQuery.trim();
    const qPlain = stripTones(qRaw);
    const filtered = notes.filter((n) => {
      if (state.nbTag !== "all" && n.tag !== state.nbTag) return false;
      if (state.nbStatus === "mastered" && !n.mastered) return false;
      if (state.nbStatus === "learning" && n.mastered) return false;
      if (!qRaw) return true;
      return (
        n.zh.includes(qRaw) ||
        stripTones(n.pinyin).includes(qPlain) ||
        n.meaning.toLowerCase().includes(qRaw.toLowerCase()) ||
        (n.example && n.example.toLowerCase().includes(qRaw.toLowerCase())) ||
        (n.note && n.note.toLowerCase().includes(qRaw.toLowerCase())) ||
        (n.tag && n.tag.toLowerCase().includes(qRaw.toLowerCase()))
      );
    });
    const sorted = [...filtered];
    if (state.nbSort === "learning") {
      sorted.sort((a, b) => Number(!!a.mastered) - Number(!!b.mastered) || (b.updatedAt || 0) - (a.updatedAt || 0));
    } else if (state.nbSort === "pinyin") {
      sorted.sort((a, b) => stripTones(a.pinyin || a.zh).localeCompare(stripTones(b.pinyin || b.zh)));
    } else {
      sorted.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    return sorted;
  }

  function startNotebookQuiz() {
    const notes = state.progress.myNotes || [];
    if (!notes.length) { state.nbQuiz = null; return; }
    const pool = [...notes].sort(() => Math.random() - 0.5).slice(0, Math.min(10, notes.length));
    // Fallback distractors from Core 600 if learner has fewer than 4 saved words
    const fallbackPool = (state.core600 || []).slice(0, 120).map((c) => ({
      id: `c6-${c.rank}`,
      zh: c.char,
      pinyin: c.pinyin,
      meaning: `${c.th} (${c.en})`
    }));

    const questions = pool.map((target) => {
      const ownDistractors = notes.filter((n) => n.id !== target.id && n.zh !== target.zh).sort(() => Math.random() - 0.5);
      const extraDistractors = fallbackPool.filter((f) => f.zh !== target.zh && !ownDistractors.some((o) => o.zh === f.zh)).sort(() => Math.random() - 0.5);
      const distractors = ownDistractors.concat(extraDistractors).slice(0, 3);
      const options = [target, ...distractors].sort(() => Math.random() - 0.5);
      return {
        target,
        options,
        answerIdx: options.findIndex((o) => o.zh === target.zh)
      };
    });
    state.nbQuiz = { mode: state.nbQuizMode, questions, answers: {}, checked: {} };
  }

  function exportNotebookJSON() {
    const notes = state.progress.myNotes || [];
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), count: notes.length, notes }, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hsk-vocab-notebook-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`✓ ส่งออกไฟล์ JSON สำรองไว้แล้ว (${notes.length} คำ)`, false);
  }

  function exportNotebookCSV() {
    const notes = state.progress.myNotes || [];
    const cell = (v) => `"${String(v || "").replace(/"/g, '""')}"`;
    const rows = [["อักษรจีน", "พินอิน", "ความหมาย", "หมวด/แท็ก", "ตัวอย่างประโยค", "โน้ตช่วยจำ", "สถานะ"]];
    notes.forEach((n) => rows.push([n.zh, n.pinyin, n.meaning, n.tag, n.example, n.note, n.mastered ? "จำได้แล้ว" : "กำลังทบทวน"]));
    const csv = "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hsk-vocab-notebook-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`✓ ส่งออกไฟล์ CSV แล้ว (${notes.length} คำ — เปิดใน Excel/Sheets ได้ทันที)`, false);
  }

  function importNotebookJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        const incoming = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.notes) ? parsed.notes : []);
        if (!incoming.length) { showToast("ไม่พบรายการคำศัพท์ในไฟล์ที่เลือก", false); return; }
        const notes = state.progress.myNotes || (state.progress.myNotes = []);
        let added = 0;
        incoming.forEach((item) => {
          const zh = String(item.zh || "").trim();
          const meaning = String(item.meaning || "").trim();
          if (!zh || !meaning) return;
          if (notes.some((n) => n.zh === zh)) return;
          const now = Date.now() + added;
          notes.unshift({
            id: `nb-${now}-${Math.random().toString(36).slice(2, 6)}`,
            zh,
            pinyin: convertNumericPinyin(item.pinyin || ""),
            meaning,
            tag: String(item.tag || "ชีวิตประจำวัน").trim() || "ชีวิตประจำวัน",
            example: String(item.example || "").trim(),
            note: String(item.note || "").trim(),
            mastered: !!item.mastered,
            createdAt: item.createdAt || now,
            updatedAt: item.updatedAt || now
          });
          added++;
        });
        saveProgress();
        showToast(`✓ นำเข้าคำศัพท์ใหม่ ${added} คำสำเร็จ!`, false);
        render();
      } catch (_) {
        showToast("ไฟล์ JSON ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง", false);
      }
    };
    reader.readAsText(file);
  }

  function renderNotebookView(root) {
    const notes = state.progress.myNotes || [];
    const masteredCount = notes.filter((n) => n.mastered).length;
    const learningCount = notes.length - masteredCount;
    const pct = notes.length ? Math.round((masteredCount / notes.length) * 100) : 0;

    const heroHtml = `
      <div class="lesson-header-card" style="margin-bottom:16px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap;">
          <div style="max-width:720px;">
            <div class="tag-row" style="margin-bottom:8px;">
              <span class="badge badge-seal">我的生词本 · MY NOTEBOOK</span>
              <span class="badge badge-ink">บันทึกอัตโนมัติในเครื่อง</span>
              <span class="badge badge-jade">Auto-Lookup + Flashcards + Quiz</span>
            </div>
            <h2 class="lesson-title-zh" style="font-size:clamp(22px,3.2vw,30px);margin-bottom:4px;">
              สมุดจดคำศัพท์ส่วนตัว (My Vocab Notebook)
            </h2>
            <div class="lesson-title-th" style="font-size:14px;">
              จดคำศัพท์ที่ได้เรียนมาเอง พร้อมพินอินสีแยกวรรณยุกต์ ความหมาย ประโยคตัวอย่าง และโน้ตช่วยจำ แล้วนำมาทบทวนเป็นบัตรคำและแบบทดสอบได้ทันที
            </div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;min-width:205px;">
            <div style="font-size:26px;font-weight:700;color:var(--accent-jade);line-height:1;">
              ${notes.length} <span style="font-size:14px;color:var(--text-muted);font-weight:600;">คำที่จดไว้</span>
            </div>
            <div style="font-size:12.5px;color:var(--text-muted);">
              จำได้แล้ว: <strong>${masteredCount}</strong> · กำลังทบทวน: <strong>${learningCount}</strong> (${pct}%)
            </div>
          </div>
        </div>
        <div class="coverage-bar-track" aria-label="Notebook mastery progress">
          <div class="coverage-bar-fill" style="width:${pct}%"></div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px;color:var(--text-muted);margin-top:6px;">
          <span>💡 กดปุ่ม <strong>📓</strong> ในบทเรียน HSK, 600 อักษร หรือ รากศัพท์ เพื่อดึงคำมาจดลงสมุดนี้ได้ในคลิกเดียว!</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button class="btn btn-sm" data-nb-export="json" ${notes.length ? "" : "disabled"} type="button">⬇️ Export JSON</button>
            <button class="btn btn-sm" data-nb-export="csv" ${notes.length ? "" : "disabled"} type="button">📊 Export CSV</button>
            <label class="btn btn-sm" style="cursor:pointer;margin:0;">
              ⬆️ Import JSON
              <input id="nb-import-file" type="file" accept=".json,application/json" style="display:none;" />
            </label>
          </div>
        </div>
      </div>
    `;

    const tabsHtml = `
      <nav class="lesson-tabs" aria-label="โหมดสมุดจดคำศัพท์">
        <button class="tab-btn ${state.nbTab === "list" ? "active" : ""}" data-nb-tab="list" type="button">
          📓 รายการคำศัพท์ที่จด <span class="tab-count">${notes.length}</span>
        </button>
        <button class="tab-btn ${state.nbTab === "flashcard" ? "active" : ""}" data-nb-tab="flashcard" type="button">
          🃏 ทบทวนบัตรคำ (Flashcards)
        </button>
        <button class="tab-btn ${state.nbTab === "quiz" ? "active" : ""}" data-nb-tab="quiz" type="button">
          🎯 ทดสอบคำที่จด (Quiz)
        </button>
      </nav>
    `;

    let bodyHtml = "";
    if (state.nbTab === "list") bodyHtml = renderNotebookList();
    else if (state.nbTab === "flashcard") bodyHtml = renderNotebookFlashcards();
    else bodyHtml = renderNotebookQuiz();

    root.innerHTML = `
      <div class="fullpage-container">
        ${heroHtml}
        ${tabsHtml}
        ${bodyHtml}
      </div>
    `;
  }

  function renderNotebookList() {
    const notes = state.progress.myNotes || [];
    const f = state.nbForm;
    const isEditing = !!state.nbEditId;
    const filtered = getFilteredNotebookNotes();

    // Collect tag counts dynamically
    const tagCountMap = new Map();
    notes.forEach((n) => {
      const t = n.tag || "อื่นๆ";
      tagCountMap.set(t, (tagCountMap.get(t) || 0) + 1);
    });
    const tagEntries = Array.from(tagCountMap.entries()).sort((a, b) => b[1] - a[1]);

    const formCardHtml = `
      <form id="nb-form" class="nb-form-card ${isEditing ? "is-editing" : ""}">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="badge ${isEditing ? "badge-ink" : "badge-seal"}">${isEditing ? "✏️ กำลังแก้ไขคำศัพท์" : "+ จดคำศัพท์ใหม่"}</span>
            <strong style="font-size:15px;">${isEditing ? `แก้ไขคำว่า 「${esc(f.zh)}」` : "เพิ่มคำศัพท์ที่คุณเพิ่งเรียนมาลงสมุด"}</strong>
          </div>
          ${isEditing ? `<button class="btn btn-sm" data-nb-cancel-edit="1" type="button">✕ ยกเลิกการแก้ไข</button>` : `<span style="font-size:12px;color:var(--text-muted);">พิมพ์เลขวรรณยุกต์ เช่น <code>ni3 hao3</code> แล้วกด ✨ เพื่อแปลงเป็น <code>nǐ hǎo</code> ได้เลย</span>`}
        </div>

        <div class="nb-form-grid">
          <div class="nb-field">
            <label class="nb-label" for="nb-zh">
              <span>อักษรจีน (Hanzi) *</span>
              <button class="btn btn-sm" style="padding:2px 8px;font-size:11.5px;" data-nb-lookup="1" type="button" title="ค้นหาพินอินและความหมายอัตโนมัติจากคลัง HSK / 600 อักษร">🔍 ดึงอัตโนมัติ</button>
            </label>
            <input id="nb-zh" class="nb-input nb-input-zh" type="text" placeholder="เช่น 加油, 请问, 好吃..." value="${esc(f.zh)}" autocomplete="off" />
          </div>

          <div class="nb-field">
            <label class="nb-label" for="nb-pinyin">
              <span>พินอิน (Pinyin)</span>
              <button class="btn btn-sm" style="padding:2px 8px;font-size:11.5px;" data-nb-convert-py="1" type="button" title="แปลงตัวเลข 1-4 เป็นวรรณยุกต์">✨ แปลงวรรณยุกต์</button>
            </label>
            <input id="nb-pinyin" class="nb-input" type="text" placeholder="เช่น jiāyóu หรือ jia1you2" value="${esc(f.pinyin)}" autocomplete="off" />
          </div>

          <div class="nb-field">
            <label class="nb-label" for="nb-meaning"><span>ความหมาย (ไทย / Eng) *</span></label>
            <input id="nb-meaning" class="nb-input" type="text" placeholder="เช่น สู้ๆ / เติมพลัง (keep going)" value="${esc(f.meaning)}" autocomplete="off" />
          </div>
        </div>

        <div class="nb-form-grid-2">
          <div class="nb-field">
            <label class="nb-label" for="nb-example"><span>ตัวอย่างประโยค (ถ้ามี)</span></label>
            <input id="nb-example" class="nb-input" type="text" placeholder="เช่น 明天考试，加油！" value="${esc(f.example)}" autocomplete="off" />
          </div>

          <div class="nb-field">
            <label class="nb-label" for="nb-tag"><span>หมวด / แหล่งที่เรียนมา (Tag)</span></label>
            <div class="nb-input-row">
              <select id="nb-tag" class="nb-input" style="flex:1;">
                ${NB_DEFAULT_TAGS.map((t) => `<option value="${esc(t)}" ${f.tag === t ? "selected" : ""}>${esc(t)}</option>`).join("")}
                ${!NB_DEFAULT_TAGS.includes(f.tag) && f.tag && f.tag !== "__custom__" ? `<option value="${esc(f.tag)}" selected>${esc(f.tag)}</option>` : ""}
                <option value="__custom__" ${f.tag === "__custom__" ? "selected" : ""}>+ พิมพ์แท็กเอง...</option>
              </select>
              ${
                f.tag === "__custom__"
                  ? `<input id="nb-custom-tag" class="nb-input" style="flex:1;" type="text" placeholder="ชื่อแท็ก เช่น HSK 2 บท 5" value="${esc(f.customTag)}" />`
                  : ""
              }
            </div>
          </div>
        </div>

        <div class="nb-field" style="margin-top:10px;">
          <label class="nb-label" for="nb-note"><span>💡 โน้ตช่วยจำ / รากศัพท์-ส่วนประกอบ (Memory Note)</span></label>
          <textarea id="nb-note" class="nb-textarea" rows="2" placeholder="เช่น 请 = 讠(คำพูด) + 青(qīng) · หรือจดทริคช่วยจำของตัวเอง...">${esc(f.note)}</textarea>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:12px;">
          <div style="font-size:13px;font-weight:600;color:var(--accent-ink);">${esc(state.nbFormMsg)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${isEditing ? `<button class="btn btn-sm" data-nb-cancel-edit="1" type="button">ยกเลิก</button>` : `<button class="btn btn-sm" data-nb-clear-form="1" type="button">ล้างช่อง</button>`}
            <button class="btn btn-primary" type="submit">${isEditing ? "💾 บันทึกการแก้ไข" : "💾 บันทึกลงสมุดคำศัพท์"}</button>
          </div>
        </div>
      </form>
    `;

    const tagStripHtml = tagEntries.length
      ? `
      <div class="milestone-strip" aria-label="กรองตามหมวดคำศัพท์">
        <button class="milestone-pill ${state.nbTag === "all" ? "active" : ""}" data-nb-tag="all" type="button">
          ✨ ทั้งหมด <span style="opacity:0.8;font-size:11px;">${notes.length}</span>
        </button>
        ${tagEntries
          .map(
            ([tag, cnt]) => `
            <button class="milestone-pill ${state.nbTag === tag ? "active" : ""}" data-nb-tag="${esc(tag)}" type="button">
              🏷️ ${esc(tag)} <span style="opacity:0.8;font-size:11px;">${cnt}</span>
            </button>
          `
          )
          .join("")}
      </div>
    `
      : "";

    const masteredTotal = notes.filter((n) => n.mastered).length;
    const learningTotal = notes.length - masteredTotal;
    const filterBarHtml = notes.length
      ? `
      <div class="card" style="padding:12px 16px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <input id="nb-search" class="search-input" style="width:240px;" type="search" placeholder="ค้นหาคำที่จด (จีน, พินอิน, ความหมาย, โน้ต)..." value="${esc(state.nbQuery)}" />
            <button class="btn btn-sm ${state.nbStatus === "all" ? "btn-primary" : ""}" data-nb-status="all" type="button">ทั้งหมด (${notes.length})</button>
            <button class="btn btn-sm ${state.nbStatus === "learning" ? "btn-primary" : ""}" data-nb-status="learning" type="button">กำลังทบทวน (${learningTotal})</button>
            <button class="btn btn-sm ${state.nbStatus === "mastered" ? "btn-jade" : ""}" data-nb-status="mastered" type="button">จำได้แล้ว ✓ (${masteredTotal})</button>
          </div>
          <select id="nb-sort" class="search-input" style="width:auto;padding:5px 9px;" aria-label="เรียงลำดับคำศัพท์">
            <option value="newest" ${state.nbSort === "newest" ? "selected" : ""}>เรียงตาม: ล่าสุดก่อน</option>
            <option value="learning" ${state.nbSort === "learning" ? "selected" : ""}>เรียงตาม: ยังไม่จำขึ้นก่อน</option>
            <option value="pinyin" ${state.nbSort === "pinyin" ? "selected" : ""}>เรียงตาม: พินอิน A–Z</option>
          </select>
        </div>
      </div>
    `
      : "";

    let listHtml = "";
    if (!notes.length) {
      listHtml = `
        <div class="nb-empty">
          <div style="font-size:36px;margin-bottom:8px;">📓</div>
          <h3 style="margin:0 0 6px;font-size:18px;">ยังไม่มีคำศัพท์ในสมุดจดของคุณ</h3>
          <p style="margin:0 auto 14px;max-width:480px;font-size:14px;color:var(--text-muted);">
            พิมพ์คำศัพท์ภาษาจีนด้านบนแล้วกด <strong>บันทึก</strong> (หรือลองพิมพ์อักษรจีนแล้วกด <strong>🔍 ดึงอัตโนมัติ</strong>) — คำศัพท์ทุกคำจะถูกบันทึกไว้ในเบราว์เซอร์ของคุณอัตโนมัติ!
          </p>
          <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" data-nb-focus-zh="1" type="button">✍️ เริ่มจดคำแรกเลย</button>
            <button class="btn btn-sm" data-nb-load-samples="1" type="button">✨ ลองใส่ตัวอย่าง 3 คำให้ดูก่อน</button>
          </div>
        </div>
      `;
    } else if (!filtered.length) {
      listHtml = `
        <div class="card" style="text-align:center;padding:28px;color:var(--text-muted);">
          ไม่พบคำศัพท์ที่ตรงกับตัวกรอง — ลองล้างช่องค้นหาหรือกดเลือกหมวด "ทั้งหมด"
        </div>
      `;
    } else {
      listHtml = `
        <div class="nb-cards-grid">
          ${filtered
            .map((n) => {
              const confirmDel = state.nbConfirmDeleteId === n.id;
              return `
                <article class="nb-card ${n.mastered ? "is-mastered" : ""}">
                  <div class="nb-card-top">
                    <div style="min-width:0;">
                      <div class="nb-word-zh">${esc(n.zh)}</div>
                      ${n.pinyin ? `<div class="nb-word-py">${renderPinyin(n.pinyin)}</div>` : ""}
                    </div>
                    <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0;">
                      <span class="badge badge-neutral">🏷️ ${esc(n.tag || "อื่นๆ")}</span>
                      <span style="font-size:11.5px;color:var(--text-faint);">${formatThaiShortDate(n.createdAt)}</span>
                    </div>
                  </div>

                  <div class="nb-meaning">${esc(n.meaning)}</div>

                  ${
                    n.example
                      ? `<div class="nb-example-box">
                           <span><strong>ตัวอย่าง:</strong> ${esc(n.example)}</span>
                           <button class="icon-btn btn-sm" data-speak="${esc(n.example)}" type="button" title="ฟังประโยคตัวอย่าง">🔊</button>
                         </div>`
                      : ""
                  }

                  ${
                    n.note
                      ? `<div class="nb-memo-box">💡 <strong>โน้ตช่วยจำ:</strong> ${esc(n.note)}</div>`
                      : ""
                  }

                  <div class="nb-card-actions">
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button class="btn btn-sm" data-speak="${esc(n.zh)}" type="button">🔊 ฟังเสียง</button>
                      <button class="btn btn-sm ${n.mastered ? "btn-jade" : ""}" data-nb-master="${esc(n.id)}" type="button">
                        ${n.mastered ? "✓ จำได้แล้ว" : "○ กำลังทบทวน"}
                      </button>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button class="btn btn-sm" data-nb-edit="${esc(n.id)}" type="button">✏️ แก้ไข</button>
                      ${
                        confirmDel
                          ? `<button class="btn btn-sm btn-primary" data-nb-delete-confirm="${esc(n.id)}" type="button">ยืนยันลบ?</button>`
                          : `<button class="btn btn-sm" data-nb-delete="${esc(n.id)}" type="button" title="ลบคำนี้">🗑️</button>`
                      }
                    </div>
                  </div>
                </article>
              `;
            })
            .join("")}
        </div>
      `;
    }

    return formCardHtml + tagStripHtml + filterBarHtml + listHtml;
  }

  function getNotebookFlashcardDeck() {
    const notes = state.progress.myNotes || [];
    let deck = [...notes];
    if (state.nbFcOrder) {
      const byId = new Map(notes.map((n) => [n.id, n]));
      const ordered = state.nbFcOrder.map((id) => byId.get(id)).filter(Boolean);
      const missing = notes.filter((n) => !state.nbFcOrder.includes(n.id));
      deck = ordered.concat(missing);
    }
    if (state.nbFcOnlyUnknown) deck = deck.filter((n) => !n.mastered);
    return deck;
  }

  function renderNotebookFlashcards() {
    const notes = state.progress.myNotes || [];
    if (!notes.length) {
      return `
        <div class="nb-empty">
          <div style="font-size:34px;margin-bottom:8px;">🃏</div>
          <h3 style="margin:0 0 6px;">จดคำศัพท์อย่างน้อย 1 คำก่อนเริ่มทบทวนบัตรคำ</h3>
          <button class="btn btn-primary btn-sm" data-nb-tab="list" type="button" style="margin-top:8px;">← กลับไปจดคำศัพท์</button>
        </div>
      `;
    }

    const deck = getNotebookFlashcardDeck();

    if (!deck.length) {
      return `
        <div class="card" style="text-align:center;padding:36px;">
          <div style="font-size:32px;margin-bottom:8px;">🎉</div>
          <h3>ยอดเยี่ยม! คุณจำคำศัพท์ที่จดไว้ได้ครบทุกคำแล้ว</h3>
          <button class="btn btn-primary" data-nb-fc-filter="all" type="button" style="margin-top:10px;">ทบทวนทั้งหมดอีกครั้ง</button>
        </div>
      `;
    }

    const idx = Math.max(0, Math.min(state.nbFcIdx, deck.length - 1));
    const card = deck[idx];

    return `
      <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <span class="badge badge-neutral">ใบที่ ${idx + 1} / ${deck.length} · 🏷️ ${esc(card.tag || "อื่นๆ")}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-sm ${state.nbFcOnlyUnknown ? "btn-primary" : ""}" data-nb-fc-filter="${state.nbFcOnlyUnknown ? "all" : "unknown"}" type="button">
              ${state.nbFcOnlyUnknown ? "เฉพาะคำที่ยังไม่จำ ✓" : "กรองเฉพาะคำที่ยังไม่จำ"}
            </button>
            <button class="btn btn-sm" data-nb-fc-shuffle="1" type="button">🔀 สลับการ์ด</button>
          </div>
        </div>
        <div class="flashcard-stage">
          <div class="flashcard" data-nb-fc-flip="1">
            <span class="badge badge-ink">🏷️ ${esc(card.tag || "อื่นๆ")}</span>
            <div class="flashcard-zh" style="font-size:clamp(44px,7vw,66px);">${esc(card.zh)}</div>
            ${
              state.nbFcFlipped
                ? `
                  ${card.pinyin ? `<div class="flashcard-py">${renderPinyin(card.pinyin)}</div>` : ""}
                  <div class="flashcard-th">${esc(card.meaning)}</div>
                  ${card.example ? `<div style="font-size:13.5px;color:var(--text-muted);margin-top:6px;">ตัวอย่าง: <strong>${esc(card.example)}</strong></div>` : ""}
                  ${card.note ? `<div class="nb-memo-box" style="margin-top:8px;text-align:left;">💡 ${esc(card.note)}</div>` : ""}
                `
                : `<div style="font-size:13px;color:var(--text-muted);margin-top:8px;">แตะการ์ดเพื่อพลิกดูพินอิน ความหมาย และโน้ตช่วยจำ</div>`
            }
          </div>
          <div class="flashcard-controls">
            <button class="btn" data-nb-fc-nav="-1" type="button">← ก่อนหน้า</button>
            <button class="btn" data-speak="${esc(card.zh)}" type="button">🔊 ฟังเสียง</button>
            <button class="btn ${card.mastered ? "btn-jade" : ""}" data-nb-fc-master="${esc(card.id)}" type="button">
              ${card.mastered ? "✓ จำได้แล้ว" : "○ มาร์คว่าจำได้แล้ว"}
            </button>
            <button class="btn btn-primary" data-nb-fc-nav="1" type="button">ถัดไป →</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderNotebookQuiz() {
    const notes = state.progress.myNotes || [];
    if (!notes.length) {
      return `
        <div class="nb-empty">
          <div style="font-size:34px;margin-bottom:8px;">🎯</div>
          <h3 style="margin:0 0 6px;">จดคำศัพท์อย่างน้อย 1 คำก่อนเริ่มทดสอบ</h3>
          <p style="font-size:13.5px;color:var(--text-muted);margin:0 0 12px;">ระบบจะสร้างข้อสอบจากคำที่คุณจดไว้เองโดยอัตโนมัติ!</p>
          <button class="btn btn-primary btn-sm" data-nb-tab="list" type="button">← กลับไปจดคำศัพท์</button>
        </div>
      `;
    }

    if (!state.nbQuiz || state.nbQuiz.mode !== state.nbQuizMode) {
      startNotebookQuiz();
    }
    const qz = state.nbQuiz;
    if (!qz) return "";
    let correct = 0, answered = 0;
    qz.questions.forEach((_, i) => {
      if (qz.checked[i] !== undefined) { answered++; if (qz.checked[i]) correct++; }
    });
    const letters = ["A", "B", "C", "D"];

    return `
      <div class="card" style="padding:14px 18px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="font-size:13px;font-weight:700;margin-right:4px;">โหมดทดสอบ:</span>
            <button class="btn btn-sm ${state.nbQuizMode === "zh2meaning" ? "btn-primary" : ""}" data-nb-qmode="zh2meaning" type="button">จีน → ความหมาย</button>
            <button class="btn btn-sm ${state.nbQuizMode === "meaning2hanzi" ? "btn-primary" : ""}" data-nb-qmode="meaning2hanzi" type="button">ความหมาย → จีน</button>
            <button class="btn btn-sm ${state.nbQuizMode === "listen2hanzi" ? "btn-primary" : ""}" data-nb-qmode="listen2hanzi" type="button">🔊 ฟังเสียง → จีน</button>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:13.5px;font-weight:700;color:var(--accent-jade);">คะแนน: ${correct}/${qz.questions.length}</span>
            <button class="btn btn-sm btn-primary" data-nb-qnew="1" type="button">↻ สุ่มชุดใหม่</button>
          </div>
        </div>
      </div>
      ${qz.questions
        .map((q, idx) => {
          const isChecked = qz.checked[idx] !== undefined;
          const isOk = qz.checked[idx] === true;
          const picked = qz.answers[idx];
          const t = q.target;

          let promptHtml = "";
          if (qz.mode === "zh2meaning") {
            promptHtml = `
              <div style="display:flex;align-items:center;gap:14px;margin:10px 0;flex-wrap:wrap;">
                <span style="font-family:var(--font-serif-zh);font-size:40px;font-weight:700;line-height:1.1;">${esc(t.zh)}</span>
                <button class="icon-btn btn-sm" data-speak="${esc(t.zh)}" type="button">🔊 ฟังเสียง</button>
                <span class="badge badge-neutral">🏷️ ${esc(t.tag || "อื่นๆ")}</span>
              </div>
            `;
          } else if (qz.mode === "meaning2hanzi") {
            promptHtml = `<div class="passage-box" style="font-size:16px;font-weight:600;">${esc(t.meaning)}</div>`;
          } else {
            promptHtml = `
              <div style="display:flex;align-items:center;gap:8px;margin:10px 0;">
                <button class="btn btn-primary btn-sm" data-speak="${esc(t.zh)}" data-rate="0.9" type="button">🔊 ฟังเสียงคำศัพท์</button>
                ${t.example ? `<button class="btn btn-sm" data-speak="${esc(t.example)}" data-rate="0.85" type="button">🔊 ฟังประโยคตัวอย่าง</button>` : ""}
              </div>
            `;
          }

          return `
            <div class="exercise-card ${isChecked ? (isOk ? "is-correct" : "is-wrong") : ""}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-size:13px;font-weight:700;color:var(--text-muted);">ข้อที่ ${idx + 1} / ${qz.questions.length}</span>
                ${isChecked ? `<span class="badge ${isOk ? "badge-jade" : "badge-seal"}">${isOk ? "✓ ถูกต้อง" : "✗ ยังไม่ถูก"}</span>` : ""}
              </div>
              ${promptHtml}
              <div class="option-list">
                ${q.options
                  .map((opt, oIdx) => {
                    let cls = "";
                    if (isChecked) {
                      if (oIdx === q.answerIdx) cls = "correct";
                      else if (oIdx === picked) cls = "wrong";
                    }
                    const label =
                      qz.mode === "zh2meaning"
                        ? esc(opt.meaning)
                        : `<span style="font-family:var(--font-serif-zh);font-size:24px;font-weight:700;">${esc(opt.zh)}</span> ${isChecked && opt.pinyin ? `<span style="font-size:12.5px;color:var(--text-muted);margin-left:6px;">(${esc(opt.pinyin)})</span>` : ""}`;
                    return `
                      <button class="option-btn ${cls}" data-nb-qopt="${idx}:${oIdx}" ${isChecked ? "disabled" : ""} type="button" style="align-items:center;">
                        <span class="option-key">${letters[oIdx]}</span>
                        <span>${label}</span>
                      </button>
                    `;
                  })
                  .join("")}
              </div>
              ${
                isChecked
                  ? `<div class="feedback-box ${isOk ? "ok" : "err"}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                      <div>
                        <strong>${esc(t.zh)}</strong> ${t.pinyin ? `(${renderPinyin(t.pinyin)})` : ""} — ${esc(t.meaning)}
                        ${t.note ? `<div style="margin-top:4px;font-size:12.5px;">💡 ${esc(t.note)}</div>` : ""}
                      </div>
                      <button class="btn btn-sm ${t.mastered ? "btn-jade" : ""}" data-nb-master="${esc(t.id)}" type="button">
                        ${t.mastered ? "✓ จำได้แล้ว" : "+ มาร์คว่าจำได้แล้ว"}
                      </button>
                    </div>`
                  : ""
              }
            </div>
          `;
        })
        .join("")}
    `;
  }

  // ========================================================================
  // Interactive Tianzige (田字格) Calligraphy Canvas
  // ========================================================================
  let tzStrokes = [];
  let tzCurrentStroke = null;

  function initTianzigeBoard() {
    const canvas = document.getElementById("tianzige-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const size = canvas.width;

    function getColors() {
      const cs = getComputedStyle(document.documentElement);
      return {
        bg: cs.getPropertyValue("--bg-card").trim() || "#ffffff",
        grid: cs.getPropertyValue("--border-strong").trim() || "#d3c8b7",
        watermark: cs.getPropertyValue("--border-soft").trim() || "#e6dfd3",
        ink: cs.getPropertyValue("--text-main").trim() || "#1f1c18",
        red: cs.getPropertyValue("--accent-seal").trim() || "#b63a2e"
      };
    }

    function drawBoard() {
      const c = getColors();
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, size, size);

      ctx.save();
      ctx.strokeStyle = c.grid;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size);
      ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2);
      ctx.stroke();

      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(size, size);
      ctx.moveTo(size, 0); ctx.lineTo(0, size);
      ctx.stroke();
      ctx.restore();

      if (state.showWatermark && state.selectedChar) {
        ctx.save();
        ctx.fillStyle = c.watermark;
        ctx.font = `600 330px "Noto Serif SC", "Kaiti SC", "STKaiti", "Songti SC", serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(state.selectedChar, size / 2, size / 2 + 12);
        ctx.restore();
      }

      tzStrokes.forEach((stroke) => {
        if (!stroke.pts.length) return;
        ctx.save();
        ctx.strokeStyle = stroke.color === "red" ? c.red : c.ink;
        ctx.lineWidth = 14;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(stroke.pts[0].x, stroke.pts[0].y);
        for (let i = 1; i < stroke.pts.length; i++) ctx.lineTo(stroke.pts[i].x, stroke.pts[i].y);
        ctx.stroke();
        ctx.restore();
      });
    }

    function getPos(evt) {
      const rect = canvas.getBoundingClientRect();
      return { x: (evt.clientX - rect.left) * (canvas.width / rect.width), y: (evt.clientY - rect.top) * (canvas.height / rect.height) };
    }
    canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); tzCurrentStroke = { color: state.brushColor, pts: [getPos(e)] }; tzStrokes.push(tzCurrentStroke); drawBoard(); };
    canvas.onpointermove = (e) => { if (!tzCurrentStroke) return; tzCurrentStroke.pts.push(getPos(e)); drawBoard(); };
    canvas.onpointerup = () => { tzCurrentStroke = null; };
    canvas.onpointercancel = () => { tzCurrentStroke = null; };

    const undoBtn = document.getElementById("tz-undo");
    const clearBtn = document.getElementById("tz-clear");
    const wmBtn = document.getElementById("tz-watermark");
    if (undoBtn) undoBtn.onclick = () => { tzStrokes.pop(); drawBoard(); };
    if (clearBtn) clearBtn.onclick = () => { tzStrokes = []; drawBoard(); };
    if (wmBtn) wmBtn.onclick = () => { state.showWatermark = !state.showWatermark; render(); };

    drawBoard();
  }

  // Inline Vocabulary Popover
  function showVocabPopover(wordZh, targetEl) {
    const lesson = getActiveLesson();
    const pop = document.getElementById("vocab-popover");
    if (!lesson || !pop) return;
    const entry = (lesson.vocab || []).find((v) => v.zh === wordZh);
    if (!entry) return;
    const isNoted = isSavedInNotebook(entry.zh);
    pop.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span style="font-family:var(--font-serif-zh);font-size:22px;font-weight:700;">${esc(entry.zh)}</span>
        <div style="display:flex;gap:4px;align-items:center;">
          <button class="icon-btn btn-sm" data-quick-save-vocab="${esc(lesson.id)}::${esc(entry.zh)}" type="button" style="${isNoted ? "border-color:var(--accent-jade);color:var(--accent-jade);" : ""}" title="${isNoted ? "จดลงสมุดแล้ว" : "จดคำนี้ลงสมุดส่วนตัว"}">${isNoted ? "✓📓" : "📓"}</button>
          <button class="icon-btn btn-sm" data-speak="${esc(entry.zh)}" type="button">🔊</button>
        </div>
      </div>
      <div style="font-size:14px;font-weight:600;margin:2px 0;">${renderPinyin(entry.pinyin)} <span class="badge badge-neutral">${esc(entry.pos)}</span></div>
      <div style="font-size:14px;font-weight:600;color:var(--accent-jade);margin-top:4px;">${esc(entry.th)}</div>
      <div style="font-size:12.5px;color:var(--text-muted);margin-top:6px;">${esc(entry.ex)}</div>
    `;
    const rect = targetEl.getBoundingClientRect();
    pop.style.top = `${Math.min(window.innerHeight - 165, Math.max(12, rect.bottom + 8))}px`;
    pop.style.left = `${Math.min(window.innerWidth - 312, Math.max(12, rect.left))}px`;
    pop.classList.add("open");
  }

  function handleAnswerSave(lessonId, exSt, exList) {
    let answered = 0, score = 0;
    exList.forEach((_, i) => {
      if (exSt.checked[i] !== undefined) { answered++; if (exSt.checked[i] === true) score++; }
    });
    if (answered === exList.length && exList.length > 0) {
      state.progress.exerciseScores[lessonId] = { score, total: exList.length };
      if (score >= Math.ceil(exList.length * 0.5)) state.progress.completedLessons[lessonId] = true;
      saveProgress();
    }
  }

  // Event Delegation
  document.addEventListener("click", (e) => {
    const pop = document.getElementById("vocab-popover");
    const vocabHit = e.target.closest(".vocab-hit");
    if (vocabHit) { e.stopPropagation(); showVocabPopover(vocabHit.dataset.vocabZh, vocabHit); return; }
    if (pop && pop.classList.contains("open") && !e.target.closest("#vocab-popover")) pop.classList.remove("open");

    const speakBtn = e.target.closest("[data-speak]");
    if (speakBtn) {
      const rate = speakBtn.dataset.rate ? parseFloat(speakBtn.dataset.rate) : state.audioSpeed;
      const lineId = speakBtn.dataset.speakLine;
      speakZh(speakBtn.dataset.speak, rate, lineId ? `[data-line-id="${lineId}"]` : null);
    }

    const warmupBtn = e.target.closest("[data-warmup-key]");
    if (warmupBtn) { state.warmupRevealed[warmupBtn.dataset.warmupKey] = !state.warmupRevealed[warmupBtn.dataset.warmupKey]; render(); return; }
    if (e.target.closest("[data-stop-audio]")) { stopSpeech(); return; }
    const playBlockBtn = e.target.closest("[data-play-block]");
    if (playBlockBtn) { playLineBlock(playBlockBtn.dataset.playBlock); return; }

    const modeBtn = e.target.closest("[data-app-mode]");
    if (modeBtn) { stopSpeech(); state.appMode = modeBtn.dataset.appMode; state.sidebarOpen = false; render(); return; }

    const lvBtn = e.target.closest("[data-select-level]");
    if (lvBtn) {
      stopSpeech();
      state.level = parseInt(lvBtn.dataset.selectLevel, 10);
      if (state.appMode === "core600" || state.appMode === "radicals" || state.appMode === "notebook" || state.appMode === "saved") state.appMode = "textbook";
      state.volumeFilter = "all"; state.searchQuery = "";
      const first = state.byLevel[state.level][0];
      if (first) { state.activeLessonId = first.id; state.flashcardIndex = 0; state.flashcardFlipped = false; tzStrokes = []; }
      render(); return;
    }

    // Personal Vocab Notebook & 1-Click Quick-Save Interactions
    if (e.target.closest("[data-open-notebook-toast]")) {
      stopSpeech();
      state.appMode = "notebook";
      state.nbTab = "list";
      const t = document.getElementById("app-toast");
      if (t) t.classList.remove("show");
      render(); window.scrollTo({ top: 0, behavior: "smooth" }); return;
    }
    const qsVocab = e.target.closest("[data-quick-save-vocab]");
    if (qsVocab) {
      const [lessonId, zh] = qsVocab.dataset.quickSaveVocab.split("::");
      const lesson = state.lessons.find((l) => l.id === lessonId);
      const entry = lesson && (lesson.vocab || []).find((v) => v.zh === zh);
      if (entry) {
        if (pop && qsVocab.closest("#vocab-popover")) pop.classList.remove("open");
        quickAddToNotebook({
          zh: entry.zh,
          pinyin: entry.pinyin,
          meaning: entry.th,
          tag: "HSK 1–6",
          example: entry.ex || "",
          note: `${lesson.book} บทที่ ${lesson.lesson} (${entry.pos} · ${entry.posTh})`
        });
      }
      return;
    }
    const qsC600 = e.target.closest("[data-quick-save-c600]");
    if (qsC600) {
      const rk = parseInt(qsC600.dataset.quickSaveC600, 10);
      const it = state.core600.find((c) => c.rank === rk);
      if (it) {
        quickAddToNotebook({
          zh: it.char,
          pinyin: it.pinyin,
          meaning: `${it.th} (${it.en})`,
          tag: "600 อักษรหลัก",
          example: `${it.wordZh} (${it.wordPinyin}) — ${it.wordEn}`,
          note: `600 อักษรหลัก อันดับ #${it.rank} · HSK ${it.hsk}`
        });
      }
      return;
    }
    const qsPh = e.target.closest("[data-quick-save-ph]");
    if (qsPh) {
      const [famId, idxStr] = qsPh.dataset.quickSavePh.split(":");
      const fam = (state.components.phonetics || []).find((f) => f.id === famId);
      const mem = fam && fam.members[parseInt(idxStr, 10) || 0];
      if (fam && mem) {
        quickAddToNotebook({
          zh: mem.char,
          pinyin: mem.pinyin,
          meaning: `${mem.th} (${mem.en})`,
          tag: "รากศัพท์·形声",
          example: mem.word || "",
          note: `${mem.char} = ${mem.radical} (${mem.radTh}/${mem.radEn}) + ${fam.base} (${fam.pinyin})`
        });
      }
      return;
    }
    const nbTabBtn = e.target.closest("[data-nb-tab]");
    if (nbTabBtn) { stopSpeech(); state.nbTab = nbTabBtn.dataset.nbTab; state.nbConfirmDeleteId = null; render(); return; }
    if (e.target.closest("[data-nb-lookup]")) {
      const zhInput = document.getElementById("nb-zh");
      const zhVal = (zhInput ? zhInput.value : state.nbForm.zh).trim();
      state.nbForm.zh = zhVal;
      if (!zhVal) { state.nbFormMsg = "กรุณาพิมพ์อักษรจีนก่อนกดดึงข้อมูลอัตโนมัติ"; render(); return; }
      const hit = lookupWordInApp(zhVal);
      if (hit) {
        state.nbForm.pinyin = hit.pinyin;
        state.nbForm.meaning = hit.meaning;
        if (hit.example && !state.nbForm.example) state.nbForm.example = hit.example;
        if (hit.note && !state.nbForm.note) state.nbForm.note = hit.note;
        if (hit.tag) state.nbForm.tag = hit.tag;
        state.nbFormMsg = `✨ ดึงข้อมูล 「${zhVal}」 จาก ${hit.source} สำเร็จ! (แก้ไขเพิ่มเติมได้เลย)`;
      } else {
        state.nbFormMsg = `ไม่พบ 「${zhVal}」 ในคลัง HSK/600 อักษร — พิมพ์พินอินและความหมายเองได้เลย!`;
      }
      render(); return;
    }
    if (e.target.closest("[data-nb-convert-py]")) {
      const pyInput = document.getElementById("nb-pinyin");
      const raw = pyInput ? pyInput.value : state.nbForm.pinyin;
      const converted = convertNumericPinyin(raw);
      state.nbForm.pinyin = converted;
      if (pyInput) pyInput.value = converted;
      state.nbFormMsg = converted !== raw ? `✨ แปลงพินอินเป็น "${converted}" เรียบร้อย!` : "พิมพ์ตัวเลข 1–4 หลังพยางค์ เช่น ni3 hao3 แล้วกดแปลงได้เลย";
      render(); return;
    }
    if (e.target.closest("[data-nb-clear-form]")) { resetNbForm(); render(); return; }
    if (e.target.closest("[data-nb-cancel-edit]")) { resetNbForm(); render(); return; }
    if (e.target.closest("[data-nb-focus-zh]")) {
      const el = document.getElementById("nb-zh");
      if (el) { el.focus(); el.scrollIntoView({ behavior: "smooth", block: "center" }); }
      return;
    }
    if (e.target.closest("[data-nb-load-samples]")) {
      const notes = state.progress.myNotes || (state.progress.myNotes = []);
      const now = Date.now();
      NB_SAMPLE_NOTES.forEach((s, idx) => {
        if (!notes.some((n) => n.zh === s.zh)) {
          notes.push({
            id: `nb-${now + idx}-${Math.random().toString(36).slice(2, 6)}`,
            ...s,
            mastered: false,
            createdAt: now - idx * 60000,
            updatedAt: now - idx * 60000
          });
        }
      });
      saveProgress();
      showToast("✓ เพิ่มคำศัพท์ตัวอย่าง 3 คำให้เรียบร้อย!", false);
      render(); return;
    }
    const nbTagBtn = e.target.closest("[data-nb-tag]");
    if (nbTagBtn) { state.nbTag = nbTagBtn.dataset.nbTag; render(); return; }
    const nbStatusBtn = e.target.closest("[data-nb-status]");
    if (nbStatusBtn) { state.nbStatus = nbStatusBtn.dataset.nbStatus; render(); return; }
    const nbMasterBtn = e.target.closest("[data-nb-master]");
    if (nbMasterBtn) {
      const target = (state.progress.myNotes || []).find((n) => n.id === nbMasterBtn.dataset.nbMaster);
      if (target) { target.mastered = !target.mastered; target.updatedAt = Date.now(); saveProgress(); render(); }
      return;
    }
    const nbEditBtn = e.target.closest("[data-nb-edit]");
    if (nbEditBtn) {
      const target = (state.progress.myNotes || []).find((n) => n.id === nbEditBtn.dataset.nbEdit);
      if (target) {
        state.nbEditId = target.id;
        state.nbForm = {
          zh: target.zh || "",
          pinyin: target.pinyin || "",
          meaning: target.meaning || "",
          tag: target.tag || "ชีวิตประจำวัน",
          customTag: "",
          example: target.example || "",
          note: target.note || ""
        };
        state.nbFormMsg = "";
        state.nbConfirmDeleteId = null;
        render();
        const formEl = document.getElementById("nb-form");
        if (formEl) formEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }
    const nbDelBtn = e.target.closest("[data-nb-delete]");
    if (nbDelBtn) { state.nbConfirmDeleteId = nbDelBtn.dataset.nbDelete; render(); return; }
    const nbDelConfirm = e.target.closest("[data-nb-delete-confirm]");
    if (nbDelConfirm) {
      const id = nbDelConfirm.dataset.nbDeleteConfirm;
      state.progress.myNotes = (state.progress.myNotes || []).filter((n) => n.id !== id);
      if (state.nbEditId === id) resetNbForm();
      state.nbConfirmDeleteId = null;
      state.nbQuiz = null;
      saveProgress();
      showToast("🗑️ ลบคำศัพท์ออกจากสมุดแล้ว", false);
      render(); return;
    }
    const nbExpBtn = e.target.closest("[data-nb-export]");
    if (nbExpBtn) {
      if (nbExpBtn.dataset.nbExport === "json") exportNotebookJSON();
      else exportNotebookCSV();
      return;
    }
    if (e.target.closest("[data-nb-fc-flip]")) { state.nbFcFlipped = !state.nbFcFlipped; render(); return; }
    const nbFcNav = e.target.closest("[data-nb-fc-nav]");
    if (nbFcNav) {
      const len = getNotebookFlashcardDeck().length || 1;
      state.nbFcIdx = (Math.min(state.nbFcIdx, len - 1) + parseInt(nbFcNav.dataset.nbFcNav, 10) + len) % len;
      state.nbFcFlipped = false; render(); return;
    }
    const nbFcMaster = e.target.closest("[data-nb-fc-master]");
    if (nbFcMaster) {
      const target = (state.progress.myNotes || []).find((n) => n.id === nbFcMaster.dataset.nbFcMaster);
      if (target) {
        target.mastered = !target.mastered;
        target.updatedAt = Date.now();
        saveProgress();
        if (target.mastered) {
          const newLen = getNotebookFlashcardDeck().length || 1;
          state.nbFcIdx = state.nbFcOnlyUnknown ? Math.min(state.nbFcIdx, newLen - 1) : (state.nbFcIdx + 1) % newLen;
          state.nbFcFlipped = false;
        }
        render();
      }
      return;
    }
    const nbFcFilter = e.target.closest("[data-nb-fc-filter]");
    if (nbFcFilter) { state.nbFcOnlyUnknown = nbFcFilter.dataset.nbFcFilter === "unknown"; state.nbFcIdx = 0; state.nbFcFlipped = false; render(); return; }
    if (e.target.closest("[data-nb-fc-shuffle]")) {
      const ids = (state.progress.myNotes || []).map((n) => n.id);
      for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
      state.nbFcOrder = ids; state.nbFcIdx = 0; state.nbFcFlipped = false; render(); return;
    }
    const nbQMode = e.target.closest("[data-nb-qmode]");
    if (nbQMode) { state.nbQuizMode = nbQMode.dataset.nbQmode; startNotebookQuiz(); render(); return; }
    if (e.target.closest("[data-nb-qnew]")) { startNotebookQuiz(); render(); return; }
    const nbQOpt = e.target.closest("[data-nb-qopt]");
    if (nbQOpt && state.nbQuiz) {
      const [qIdx, oIdx] = nbQOpt.dataset.nbQopt.split(":").map(Number);
      state.nbQuiz.answers[qIdx] = oIdx;
      state.nbQuiz.checked[qIdx] = oIdx === state.nbQuiz.questions[qIdx].answerIdx;
      render(); return;
    }

    // Radicals, Phonetic Swap Lab & Pinyin Picker Interactions
    const speakCmp = e.target.closest("[data-speak-compare]");
    if (speakCmp) {
      const [bChar, cChar] = speakCmp.dataset.speakCompare.split(":");
      speakCompare(bChar, cChar);
      return;
    }
    const radTabBtn = e.target.closest("[data-rad-tab]");
    if (radTabBtn) { stopSpeech(); state.radTab = radTabBtn.dataset.radTab; render(); return; }
    const radJump = e.target.closest("[data-rad-jump]");
    if (radJump) {
      stopSpeech();
      const target = radJump.dataset.radJump;
      if (target === "phonetics") { state.radTab = "phonetics"; state.phSelectedId = "ph-qing"; state.phSelectedMemberIdx = 0; }
      else if (target === "pinyin") { state.radTab = "quiz"; state.compQuizMode = "pinyin"; }
      else if (target === "pairs") { state.radTab = "quiz"; state.compQuizMode = "pairs"; }
      render(); return;
    }
    const radCatBtn = e.target.closest("[data-rad-cat]");
    if (radCatBtn) {
      state.radCat = radCatBtn.dataset.radCat;
      const list = state.radCat === "all" ? state.components.radicals : state.components.radicals.filter((r) => r.cat === state.radCat);
      if (list.length) state.radSelectedId = list[0].id;
      render(); return;
    }
    const radFilterBtn = e.target.closest("[data-rad-filter]");
    if (radFilterBtn) { state.radFilter = radFilterBtn.dataset.radFilter; render(); return; }
    const radPickBtn = e.target.closest("[data-rad-pick]");
    if (radPickBtn) { state.radSelectedId = radPickBtn.dataset.radPick; render(); return; }
    const radMasterBtn = e.target.closest("[data-rad-master]");
    if (radMasterBtn) {
      const id = radMasterBtn.dataset.radMaster;
      state.progress.masteredRadicals[id] = !state.progress.masteredRadicals[id];
      saveProgress(); render(); return;
    }
    const openPhBtn = e.target.closest("[data-open-ph]");
    if (openPhBtn) {
      const [famId, idxStr] = openPhBtn.dataset.openPh.split(":");
      state.radTab = "phonetics";
      state.phSelectedId = famId;
      state.phSelectedMemberIdx = parseInt(idxStr, 10) || 0;
      render(); return;
    }
    const phFamBtn = e.target.closest("[data-ph-family]");
    if (phFamBtn) {
      state.phSelectedId = phFamBtn.dataset.phFamily;
      state.phSelectedMemberIdx = 0;
      render(); return;
    }
    const phMemBtn = e.target.closest("[data-ph-member]");
    if (phMemBtn) {
      state.phSelectedMemberIdx = parseInt(phMemBtn.dataset.phMember, 10) || 0;
      const fam = (state.components.phonetics || []).find((f) => f.id === state.phSelectedId);
      const mem = fam && fam.members[state.phSelectedMemberIdx];
      if (mem) speakZh(mem.char, state.audioSpeed);
      render(); return;
    }
    const phMasterBtn = e.target.closest("[data-ph-master]");
    if (phMasterBtn) {
      const ch = phMasterBtn.dataset.phMaster;
      state.progress.masteredPhonetics[ch] = !state.progress.masteredPhonetics[ch];
      saveProgress(); render(); return;
    }
    const jumpWriteC600 = e.target.closest("[data-jump-write-c600]");
    if (jumpWriteC600) {
      const rk = parseInt(jumpWriteC600.dataset.jumpWriteC600, 10) || 1;
      state.appMode = "core600";
      state.core600Set = Math.min(12, Math.max(1, Math.ceil(rk / 50)));
      state.core600SelectedRank = rk;
      state.core600View = "write";
      tzStrokes = [];
      render(); window.scrollTo({ top: 0, behavior: "smooth" }); return;
    }
    const cqModeBtn = e.target.closest("[data-cq-mode]");
    if (cqModeBtn) { state.compQuizMode = cqModeBtn.dataset.cqMode; render(); return; }
    const cqNewBtn = e.target.closest("[data-cq-new]");
    if (cqNewBtn) {
      if (cqNewBtn.dataset.cqNew === "pairs") startCompPairQuiz();
      else startPinyinQuiz();
      render(); return;
    }
    const pyScopeBtn = e.target.closest("[data-py-scope]");
    if (pyScopeBtn) { state.pinyinQuizScope = pyScopeBtn.dataset.pyScope; startPinyinQuiz(); render(); return; }
    const cqOptBtn = e.target.closest("[data-cq-opt]");
    if (cqOptBtn && state.compQuiz) {
      const [qIdx, oIdx] = cqOptBtn.dataset.cqOpt.split(":").map(Number);
      state.compQuiz.answers[qIdx] = oIdx;
      state.compQuiz.checked[qIdx] = oIdx === state.compQuiz.questions[qIdx].answerIdx;
      render(); return;
    }
    const pyOptBtn = e.target.closest("[data-py-opt]");
    if (pyOptBtn && state.pinyinQuiz) {
      const [qIdx, oIdx] = pyOptBtn.dataset.pyOpt.split(":").map(Number);
      state.pinyinQuiz.answers[qIdx] = oIdx;
      state.pinyinQuiz.checked[qIdx] = oIdx === state.pinyinQuiz.items[qIdx].answer;
      render(); return;
    }

    // Core 600 Interactions
    const cSet = e.target.closest("[data-c600-set]");
    if (cSet) {
      state.core600Set = parseInt(cSet.dataset.c600Set, 10);
      state.core600FcIdx = 0; state.core600FcFlipped = false; state.core600FcOrder = null;
      const firstItem = getCore600SetItems(state.core600Set)[0];
      if (firstItem) { state.core600SelectedRank = firstItem.rank; tzStrokes = []; }
      render(); return;
    }
    const cView = e.target.closest("[data-c600-view]");
    if (cView) { state.core600View = cView.dataset.c600View; tzStrokes = []; render(); return; }
    const cPick = e.target.closest("[data-c600-pick]");
    if (cPick) {
      state.core600SelectedRank = parseInt(cPick.dataset.c600Pick, 10);
      tzStrokes = [];
      const item = state.core600.find((x) => x.rank === state.core600SelectedRank);
      if (item && state.core600AutoSpeak) speakZh(item.char, state.audioSpeed);
      render(); return;
    }
    const cMaster = e.target.closest("[data-c600-master]");
    if (cMaster) {
      const ch = cMaster.dataset.c600Master;
      state.progress.masteredCore600[ch] = !state.progress.masteredCore600[ch];
      saveProgress(); render(); return;
    }
    const cWrite = e.target.closest("[data-c600-write-char]");
    if (cWrite) {
      const it = state.core600.find((x) => x.char === cWrite.dataset.c600WriteChar);
      if (it) state.core600SelectedRank = it.rank;
      state.core600View = "write"; tzStrokes = []; render(); return;
    }
    const cFilter = e.target.closest("[data-c600-filter]");
    if (cFilter) { state.core600Filter = cFilter.dataset.c600Filter; render(); return; }
    if (e.target.closest("[data-c600-autospeak]")) { state.core600AutoSpeak = !state.core600AutoSpeak; render(); return; }
    if (e.target.closest("[data-c600-fc-flip]")) { state.core600FcFlipped = !state.core600FcFlipped; render(); return; }
    const cFcNav = e.target.closest("[data-c600-fc-nav]");
    if (cFcNav) {
      const len = getCore600SetItems(state.core600Set).length || 1;
      state.core600FcIdx = (state.core600FcIdx + parseInt(cFcNav.dataset.c600FcNav, 10) + len) % len;
      state.core600FcFlipped = false; render(); return;
    }
    const cFcMaster = e.target.closest("[data-c600-fc-master]");
    if (cFcMaster) {
      const ch = cFcMaster.dataset.c600FcMaster;
      state.progress.masteredCore600[ch] = !state.progress.masteredCore600[ch];
      saveProgress();
      if (state.progress.masteredCore600[ch]) {
        state.core600FcIdx++;
        state.core600FcFlipped = false;
      }
      render(); return;
    }
    const cFcFilter = e.target.closest("[data-c600-fc-filter]");
    if (cFcFilter) { state.core600FcOnlyUnknown = cFcFilter.dataset.c600FcFilter === "unknown"; state.core600FcIdx = 0; state.core600FcFlipped = false; render(); return; }
    if (e.target.closest("[data-c600-fc-shuffle]")) {
      const ranks = getCore600SetItems(state.core600Set).map((it) => it.rank);
      for (let i = ranks.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = ranks[i]; ranks[i] = ranks[j]; ranks[j] = t; }
      state.core600FcOrder = { set: state.core600Set, ranks }; state.core600FcIdx = 0; state.core600FcFlipped = false; render(); return;
    }
    const cQMode = e.target.closest("[data-c600-qmode]");
    if (cQMode) { state.core600QuizMode = cQMode.dataset.c600Qmode; startCore600Quiz(); render(); return; }
    if (e.target.closest("[data-c600-qnew]")) { startCore600Quiz(); render(); return; }
    const cQOpt = e.target.closest("[data-c600-qopt]");
    if (cQOpt && state.core600Quiz) {
      const [qIdx, oIdx] = cQOpt.dataset.c600Qopt.split(":").map(Number);
      state.core600Quiz.answers[qIdx] = oIdx;
      state.core600Quiz.checked[qIdx] = oIdx === state.core600Quiz.questions[qIdx].answerIdx;
      render(); return;
    }

    const volBtn = e.target.closest("[data-vol]");
    if (volBtn) { state.volumeFilter = volBtn.dataset.vol; render(); return; }

    const lessonBtn = e.target.closest("[data-select-lesson]");
    if (lessonBtn) {
      stopSpeech();
      state.activeLessonId = lessonBtn.dataset.selectLesson;
      state.flashcardIndex = 0; state.flashcardFlipped = false; state.flashcardOrder = null; state.selectedChar = ""; tzStrokes = []; state.sidebarOpen = false;
      render(); window.scrollTo({ top: 0, behavior: "smooth" }); return;
    }

    const jumpBtn = e.target.closest("[data-jump-lesson]");
    if (jumpBtn) {
      const targetId = jumpBtn.dataset.jumpLesson;
      const targetLesson = state.lessons.find((l) => l.id === targetId);
      if (targetLesson) state.level = targetLesson.level;
      state.activeLessonId = targetId;
      state.appMode = "textbook";
      state.activeTab = "all";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const tabBtn = e.target.closest("[data-tab]");
    if (tabBtn) { stopSpeech(); state.activeTab = tabBtn.dataset.tab; render(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }

    if (e.target.closest("#speak-title-btn")) { const l = getActiveLesson(); if (l) speakZh(l.title, state.audioSpeed); return; }
    if (e.target.closest("#toggle-complete-btn")) { const l = getActiveLesson(); if (l) { state.progress.completedLessons[l.id] = !state.progress.completedLessons[l.id]; saveProgress(); render(); } return; }

    const toggleBtn = e.target.closest("[data-toggle]");
    if (toggleBtn) { const k = toggleBtn.dataset.toggle; if (k === "slowAudio") state.audioSpeed = state.audioSpeed < 0.85 ? 0.95 : 0.74; else state[k] = !state[k]; render(); return; }

    const vvBtn = e.target.closest("[data-vocab-view]");
    if (vvBtn) { state.vocabView = vvBtn.dataset.vocabView; state.flashcardIndex = 0; state.flashcardFlipped = false; render(); return; }

    const knownBtn = e.target.closest("[data-toggle-known]");
    if (knownBtn) { const l = getActiveLesson(); if (l) { const k = wordKey(l.id, knownBtn.dataset.toggleKnown); state.progress.knownWords[k] = !state.progress.knownWords[k]; saveProgress(); render(); } return; }

    const vbKnown = e.target.closest("[data-vb-known]");
    if (vbKnown) { const k = vbKnown.dataset.vbKnown; state.progress.knownWords[k] = !state.progress.knownWords[k]; saveProgress(); render(); return; }
    const vbFilter = e.target.closest("[data-vb-filter]");
    if (vbFilter) { state.vocabBankFilter = vbFilter.dataset.vbFilter; render(); return; }

    if (e.target.closest("[data-fc-flip]")) { state.flashcardFlipped = !state.flashcardFlipped; render(); return; }
    const fcNav = e.target.closest("[data-fc-nav]");
    if (fcNav) { const t = (getActiveLesson().vocab || []).length || 1; state.flashcardIndex = (state.flashcardIndex + parseInt(fcNav.dataset.fcNav, 10) + t) % t; state.flashcardFlipped = false; render(); return; }
    const fcFilter = e.target.closest("[data-fc-filter]");
    if (fcFilter) { state.flashcardOnlyUnknown = fcFilter.dataset.fcFilter === "unknown"; state.flashcardIndex = 0; state.flashcardFlipped = false; render(); return; }
    if (e.target.closest("[data-fc-shuffle]")) {
      const l = getActiveLesson();
      const indices = (l.vocab || []).map((_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = indices[i]; indices[i] = indices[j]; indices[j] = t; }
      state.flashcardOrder = { lessonId: l.id, indices }; state.flashcardIndex = 0; state.flashcardFlipped = false; render(); return;
    }

    const charBtn = e.target.closest("[data-pick-char]");
    if (charBtn) { state.selectedChar = charBtn.dataset.pickChar; tzStrokes = []; render(); return; }
    const brushBtn = e.target.closest("[data-brush]");
    if (brushBtn) { state.brushColor = brushBtn.dataset.brush; render(); return; }

    const isExam = state.appMode === "exam";
    const activeLesson = getActiveLesson();
    const exList = isExam ? (state.exam ? state.exam.questions : []) : (activeLesson ? activeLesson.exercises : []);
    const exSt = isExam ? (state.exam ? state.exam.exState : null) : (activeLesson ? getLessonExState(activeLesson.id) : null);
    const scopeId = isExam ? (state.exam ? state.exam.id : "exam") : (activeLesson ? activeLesson.id : "");

    const optBtn = e.target.closest("[data-choose-opt]");
    if (optBtn && exSt) {
      const [qIdx, oIdx] = optBtn.dataset.chooseOpt.split(":").map(Number);
      exSt.answers[qIdx] = oIdx;
      exSt.checked[qIdx] = oIdx === exList[qIdx].answer;
      if (!isExam && activeLesson) handleAnswerSave(activeLesson.id, exSt, exList);
      render(); return;
    }
    const scriptBtn = e.target.closest("[data-toggle-script]");
    if (scriptBtn && exSt) { const qIdx = Number(scriptBtn.dataset.toggleScript); exSt.scriptOpen[qIdx] = !exSt.scriptOpen[qIdx]; render(); return; }
    const addOrd = e.target.closest("[data-order-add]");
    if (addOrd && exSt) { const [qIdx, sIdx] = addOrd.dataset.orderAdd.split(":").map(Number); exSt.orderPlaced[qIdx] = exSt.orderPlaced[qIdx] || []; if (!exSt.orderPlaced[qIdx].includes(sIdx)) exSt.orderPlaced[qIdx].push(sIdx); render(); return; }
    const remOrd = e.target.closest("[data-order-remove]");
    if (remOrd && exSt) { const [qIdx, pos] = remOrd.dataset.orderRemove.split(":").map(Number); if (exSt.orderPlaced[qIdx]) exSt.orderPlaced[qIdx].splice(pos, 1); render(); return; }
    const clearOrd = e.target.closest("[data-order-clear]");
    if (clearOrd && exSt) { exSt.orderPlaced[Number(clearOrd.dataset.orderClear)] = []; render(); return; }
    const checkOrd = e.target.closest("[data-order-check]");
    if (checkOrd && exSt) {
      const qIdx = Number(checkOrd.dataset.orderCheck);
      const ex = exList[qIdx];
      const shuffled = seededShuffle(ex.correctOrder || [], `${scopeId}-order-${qIdx}`);
      const built = (exSt.orderPlaced[qIdx] || []).map((sIdx) => shuffled[sIdx].item).join("");
      exSt.checked[qIdx] = built === (ex.correctOrder || []).join("");
      if (!isExam && activeLesson) handleAnswerSave(activeLesson.id, exSt, exList);
      render(); return;
    }
    if (e.target.closest("[data-reset-ex]") && activeLesson) { state.exerciseState[activeLesson.id] = { answers: {}, orderPlaced: {}, checked: {}, scriptOpen: {} }; render(); return; }
    if (e.target.closest("#new-exam-btn")) { startNewMockExam(); render(); return; }
    if (e.target.closest("#mobile-menu-btn") || e.target.closest("#sidebar-backdrop")) { state.sidebarOpen = !state.sidebarOpen; render(); return; }

    if (e.target.closest("#theme-toggle")) {
      const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", cur);
      const btn = document.getElementById("theme-toggle");
      if (btn) btn.textContent = cur === "dark" ? "☀️ โหมดสว่าง" : "🌙 โหมดมืด";
      if ((state.appMode === "textbook" && (state.activeTab === "all" || state.activeTab === "vocab")) || (state.appMode === "core600" && state.core600View === "write")) initTianzigeBoard();
      return;
    }

    // Saved Clips (Douyin / iPadOS Companion) interactions
    const savedViewBtn = e.target.closest("[data-saved-view]");
    if (savedViewBtn) { state.savedView = savedViewBtn.dataset.savedView; state.savedFcIdx = 0; state.savedFcFlipped = false; render(); return; }
    const savedFilterBtn = e.target.closest("[data-saved-filter]");
    if (savedFilterBtn) { state.savedFilter = savedFilterBtn.dataset.savedFilter; state.savedFcIdx = 0; state.savedFcFlipped = false; render(); return; }
    if (e.target.closest("[data-saved-toggle-add]")) { state.savedShowAdd = !state.savedShowAdd; state.savedShowPaste = false; render(); return; }
    if (e.target.closest("[data-saved-toggle-paste]")) { state.savedShowPaste = !state.savedShowPaste; state.savedShowAdd = false; render(); return; }
    if (e.target.closest("[data-saved-dismiss-banner]")) { state.savedBannerMsg = ""; render(); return; }
    if (e.target.closest("[data-saved-export]")) { exportSavedClipsJSON(); return; }
    if (e.target.closest("[data-saved-apply-paste]")) {
      const ta = document.getElementById("saved-paste-input");
      if (ta && ta.value.trim()) importSavedClipsFromText(ta.value.trim());
      render(); return;
    }
    if (e.target.closest("[data-saved-load-demo]")) {
      mergeSavedClips([
        {
          id: "demo-douyin-1",
          zh: "家人们谁懂啊，这家面馆真的太香了！",
          pinyin: "jiā rén men shéi dǒng a, zhè jiā miàn guǎn zhēn de tài xiāng le!",
          en: "Guys, you won't believe how insanely good this noodle shop smells!",
          note: "สำนวนฮิตใน Douyin: 家人们谁懂啊 (ทุกคนใครเข้าใจบ้าง!)",
          source: "Douyin · OCR",
          kind: "sentence",
          keywords: [
            { zh: "家人们", pinyin: "jiā rén men", en: "everyone / fam (slang)" },
            { zh: "面馆", pinyin: "miàn guǎn", en: "noodle shop" }
          ]
        },
        {
          id: "demo-douyin-2",
          zh: "我今天专门坐地铁过来打卡的。",
          pinyin: "wǒ jīn tiān zhuān mén zuò dì tiě guò lái dǎ kǎ de.",
          en: "I took the subway all the way here today just to check it out.",
          source: "Douyin · เสียง",
          kind: "sentence",
          keywords: [
            { zh: "专门", pinyin: "zhuān mén", en: "specially / specifically" },
            { zh: "打卡", pinyin: "dǎ kǎ", en: "check in at a trendy spot" }
          ]
        },
        {
          id: "demo-douyin-3",
          zh: "性价比",
          pinyin: "xìng jià bǐ",
          en: "value for money / cost-performance ratio",
          note: "จากประโยค: 一口下去直接破防，性价比拉满！",
          source: "Douyin · คำศัพท์",
          kind: "word",
          keywords: []
        }
      ]);
      state.savedBannerMsg = "โหลดตัวอย่างประโยคจาก Douyin เรียบร้อยแล้ว ลองคลิกแท็ก HSK หรือกดโหมดบัตรคำได้เลย!";
      render(); return;
    }
    const savedMasterBtn = e.target.closest("[data-saved-master]");
    if (savedMasterBtn) {
      const id = savedMasterBtn.dataset.savedMaster;
      const item = (state.progress.savedClips || []).find((x) => x.id === id);
      if (item) { item.mastered = !item.mastered; saveProgress(); }
      render(); return;
    }
    const savedDelBtn = e.target.closest("[data-saved-delete]");
    if (savedDelBtn) {
      const id = savedDelBtn.dataset.savedDelete;
      state.progress.savedClips = (state.progress.savedClips || []).filter((x) => x.id !== id);
      saveProgress();
      render(); return;
    }
    if (e.target.closest("[data-saved-fc-flip]")) { state.savedFcFlipped = !state.savedFcFlipped; render(); return; }
    const savedFcNav = e.target.closest("[data-saved-fc-nav]");
    if (savedFcNav) {
      const len = getFilteredSavedClips().length || 1;
      state.savedFcIdx = (state.savedFcIdx + parseInt(savedFcNav.dataset.savedFcNav, 10) + len) % len;
      state.savedFcFlipped = false;
      render(); return;
    }
  });

  document.addEventListener("submit", (e) => {
    if (e.target.id === "saved-add-form") {
      e.preventDefault();
      const zh = (document.getElementById("saved-add-zh")?.value || "").trim();
      if (!zh) return;
      const pinyin = (document.getElementById("saved-add-py")?.value || "").trim();
      const en = (document.getElementById("saved-add-en")?.value || "").trim();
      const note = (document.getElementById("saved-add-note")?.value || "").trim();
      const kind = document.getElementById("saved-add-kind")?.value || "sentence";
      const source = (document.getElementById("saved-add-source")?.value || "Douyin").trim();
      mergeSavedClips([{ zh, pinyin, en, note, kind, source }]);
      state.savedShowAdd = false;
      state.savedBannerMsg = `บันทึก "${zh}" เข้าคลังแล้ว`;
      render();
    }
  });

  document.addEventListener("input", (e) => {
    if (e.target.id === "chapter-search") {
      state.searchQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const el = document.getElementById("chapter-search");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    } else if (e.target.id === "vb-search") {
      state.vocabBankQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const el = document.getElementById("vb-search");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    } else if (e.target.id === "c600-search") {
      state.core600Query = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const el = document.getElementById("c600-search");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    } else if (e.target.id === "rad-search") {
      state.radQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const el = document.getElementById("rad-search");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    } else if (e.target.id === "nb-search") {
      state.nbQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const el = document.getElementById("nb-search");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    } else if (e.target.id === "nb-zh") {
      state.nbForm.zh = e.target.value;
    } else if (e.target.id === "nb-pinyin") {
      state.nbForm.pinyin = e.target.value;
    } else if (e.target.id === "nb-meaning") {
      state.nbForm.meaning = e.target.value;
    } else if (e.target.id === "nb-custom-tag") {
      state.nbForm.customTag = e.target.value;
    } else if (e.target.id === "nb-example") {
      state.nbForm.example = e.target.value;
    } else if (e.target.id === "nb-note") {
      state.nbForm.note = e.target.value;
    } else if (e.target.id === "saved-search") {
      state.savedQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const el = document.getElementById("saved-search");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    }
  });

  document.addEventListener("change", (e) => {
    if (e.target.id === "c600-hsk-select") {
      state.core600Hsk = parseInt(e.target.value, 10) || 0;
      render();
    } else if (e.target.id === "nb-sort") {
      state.nbSort = e.target.value;
      render();
    } else if (e.target.id === "nb-tag") {
      const prevCustom = state.nbForm.tag === "__custom__";
      state.nbForm.tag = e.target.value;
      if (prevCustom || e.target.value === "__custom__") render();
    } else if (e.target.id === "nb-import-file") {
      const file = e.target.files && e.target.files[0];
      if (file) importNotebookJSON(file);
      e.target.value = "";
    } else if (e.target.id === "saved-import-file") {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        importSavedClipsFromText(String(reader.result || ""));
        render();
      };
      reader.readAsText(file, "utf-8");
    }
  });

  document.addEventListener("submit", (e) => {
    if (e.target.id !== "nb-form") return;
    e.preventDefault();
    const zh = (state.nbForm.zh || "").trim();
    const meaning = (state.nbForm.meaning || "").trim();
    if (!zh || !meaning) {
      state.nbFormMsg = "⚠️ กรุณากรอกอย่างน้อย 'อักษรจีน' และ 'ความหมาย'";
      render();
      return;
    }
    const pinyin = convertNumericPinyin((state.nbForm.pinyin || "").trim());
    const resolvedTag = state.nbForm.tag === "__custom__"
      ? ((state.nbForm.customTag || "").trim() || "อื่นๆ")
      : (state.nbForm.tag || "ชีวิตประจำวัน");
    const example = (state.nbForm.example || "").trim();
    const note = (state.nbForm.note || "").trim();
    const notes = state.progress.myNotes || (state.progress.myNotes = []);
    const now = Date.now();

    if (state.nbEditId) {
      const existing = notes.find((n) => n.id === state.nbEditId);
      if (existing) {
        existing.zh = zh;
        existing.pinyin = pinyin;
        existing.meaning = meaning;
        existing.tag = resolvedTag;
        existing.example = example;
        existing.note = note;
        existing.updatedAt = now;
      }
      resetNbForm();
      state.nbQuiz = null;
      saveProgress();
      showToast(`✓ อัปเดตคำว่า 「${zh}」 เรียบร้อยแล้ว!`, false);
      render();
      return;
    }

    notes.unshift({
      id: `nb-${now}-${Math.random().toString(36).slice(2, 6)}`,
      zh,
      pinyin,
      meaning,
      tag: resolvedTag,
      example,
      note,
      mastered: false,
      createdAt: now,
      updatedAt: now
    });
    resetNbForm();
    state.nbQuiz = null;
    saveProgress();
    showToast(`✓ จดคำว่า 「${zh}」 ลงสมุดเรียบร้อย!`, false);
    render();
  });

  window.addEventListener("hashchange", () => {
    if (checkUrlImportHash()) render();
  });

  function init() {
    state.lessons = collectAllLessons();
    state.core600 = collectCore600();
    state.components = window.HSK_COMPONENTS || { radicals: [], phonetics: [], pinyinPicker: [] };
    if (state.components.radicals && state.components.radicals.length) {
      state.radSelectedId = state.components.radicals[0].id;
    }
    if (state.components.phonetics && state.components.phonetics.length) {
      state.phSelectedId = state.components.phonetics[0].id;
    }
    state.hskVocabLookup = buildHSKVocabLookup();
    state.byLevel = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    state.lessons.forEach((l) => { if (state.byLevel[l.level]) state.byLevel[l.level].push(l); });
    Object.keys(state.byLevel).forEach((k) => state.byLevel[k].sort((a, b) => a.lesson - b.lesson));
    if (state.byLevel[1].length) state.activeLessonId = state.byLevel[1][0].id;
    checkUrlImportHash();
    if ("speechSynthesis" in window && window.speechSynthesis.getVoices) window.speechSynthesis.getVoices();
    render();
  }

  window.addEventListener("DOMContentLoaded", init);
})();
