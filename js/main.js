import { LEVELS, TOTAL_LESSONS } from "./config.js";
import { state, getLessonById, getLevelStats, getTotalCompletedCount } from "./state.js";
import { ensureModeData } from "./data-loader.js";
import {
  initCloudSync,
  signInWithGoogle,
  signOutAccount,
  syncPreferencesIfSignedIn
} from "./cloud-sync.js";
import { esc, updateSearchWithFocus } from "./utils.js";
import { stopSpeech, speakZh } from "./speech.js";
import { clearTianzigeStrokes, initTianzigeBoard } from "./tianzige.js";
import { showVocabPopover, closeVocabPopover } from "./components/popover.js";

import { renderTextbookView, handleTextbookClick } from "./views/textbook.js";
import { renderVocabBankView, handleVocabBankClick } from "./views/vocab-bank.js";
import { renderMockExamView, handleExamClick } from "./views/exam.js";
import { renderCore600View, handleCore600Click, handleCore600Change } from "./views/core600.js";
import { renderRadicalsView, handleRadicalsClick } from "./views/radicals.js";
import {
  quickAddToNotebook,
  renderNotebookView,
  handleNotebookClick,
  handleNotebookInput,
  handleNotebookChange,
  handleNotebookSubmit
} from "./views/notebook.js";

const NON_LEVEL_MODES = new Set(["core600", "radicals", "notebook"]);

function renderSyncAccountSlot() {
  const slot = document.getElementById("sync-auth-slot");
  if (!slot) return;
  const { ready, user, syncStatus, menuOpen } = state.auth;

  if (!ready && !user) {
    slot.innerHTML = `<span class="badge badge-neutral" style="font-size:12px;">⏳ กำลังเชื่อมบัญชี...</span>`;
    return;
  }

  if (!user) {
    const busy = syncStatus === "syncing";
    slot.innerHTML = `
      <button class="btn btn-sm btn-primary sync-signin-btn" data-auth-signin="1" type="button" title="เข้าสู่ระบบด้วย Google เพื่อซิงก์สมุดจดศัพท์และบทเรียนข้ามทุกอุปกรณ์">
        ${busy ? "⏳ กำลังเปิดหน้าต่าง Google..." : "☁️ เข้าสู่ระบบด้วย Google"}
      </button>
    `;
    return;
  }

  const label = (user.displayName || user.email || "บัญชีของฉัน").split(" ")[0].slice(0, 14);
  const dotClass = syncStatus === "syncing" ? "syncing" : (syncStatus === "error" ? "error" : "synced");
  const statusText = syncStatus === "syncing"
    ? "กำลังซิงก์..."
    : (syncStatus === "error" ? "ซิงก์ขัดข้อง" : "ซิงก์ครบทุกอุปกรณ์แล้ว");

  slot.innerHTML = `
    <div class="sync-user-wrap">
      <button class="icon-btn sync-user-btn" data-auth-menu="1" type="button" title="${esc(user.email || label)} · ${esc(statusText)}">
        <span class="sync-dot ${dotClass}" aria-hidden="true"></span>
        <span class="sync-user-label">${esc(label)}</span>
      </button>
      ${
        menuOpen
          ? `<div class="sync-menu" role="menu">
               <div class="sync-menu-email">${esc(user.displayName || "บัญชี Google")}</div>
               <div class="sync-menu-sub">${esc(user.email)}</div>
               <div class="sync-menu-status">
                 <span class="sync-dot ${dotClass}" aria-hidden="true"></span>
                 <span>${esc(statusText)}</span>
               </div>
               <div style="font-size:11.5px;color:var(--text-faint);margin-top:4px;">✓ จำการเข้าสู่ระบบบนอุปกรณ์นี้ให้อัตโนมัติ</div>
               <button class="btn btn-sm" style="width:100%;justify-content:center;margin-top:8px;" data-auth-signout="1" type="button">ออกจากระบบ</button>
             </div>`
          : ""
      }
    </div>
  `;
}

function renderAuthBanner() {
  const slot = document.getElementById("auth-banner-slot");
  if (!slot) return;
  const { error, popupFallbackUrl, user } = state.auth;
  if (!error && !popupFallbackUrl) {
    slot.innerHTML = "";
    return;
  }
  slot.innerHTML = `
    <div class="auth-banner" role="alert">
      <div class="auth-banner-inner">
        <span>⚠️ ${esc(error || "ไม่สามารถเปิดหน้าต่างเข้าสู่ระบบได้")}</span>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          ${!user ? `<button class="btn btn-sm btn-primary" data-auth-signin="1" type="button">ลองเข้าสู่ระบบอีกครั้ง</button>` : ""}
          ${
            popupFallbackUrl
              ? `<a class="btn btn-sm" href="${esc(popupFallbackUrl)}" target="_blank" rel="noopener noreferrer">เปิดในเบราว์เซอร์เต็มจอ ↗</a>`
              : ""
          }
          <button class="btn btn-sm" data-auth-dismiss="1" type="button">ปิด</button>
        </div>
      </div>
    </div>
  `;
}

function updateHeaderProgress() {
  const badge = document.getElementById("overall-progress-badge");
  if (badge) {
    if (state.appMode === "notebook") {
      const notes = state.progress.myNotes || [];
      const mCount = notes.filter((n) => n.mastered).length;
      badge.textContent = `จดแล้ว ${notes.length} คำ (จำได้ ${mCount})`;
    } else {
      badge.textContent = `เรียนจบ ${getTotalCompletedCount()} / ${TOTAL_LESSONS} บท`;
    }
  }
  const nbBtn = document.querySelector('.mode-btn[data-app-mode="notebook"]');
  if (nbBtn) {
    const nLen = (state.progress.myNotes || []).length;
    nbBtn.textContent = nLen > 0 ? `สมุดจดศัพท์ (${nLen})` : "สมุดจดศัพท์";
  }
  renderSyncAccountSlot();
  renderAuthBanner();
}

function renderLevelStrip() {
  const container = document.getElementById("level-strip-inner");
  if (!container) return;
  container.innerHTML = LEVELS.map((lv) => {
    const stats = getLevelStats(lv.level);
    const isActive = state.level === lv.level && !NON_LEVEL_MODES.has(state.appMode);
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

  if (state.loadError) {
    root.innerHTML = `
      <div class="fullpage-container">
        <div class="card loading-card">
          <p style="margin:0 0 12px;color:var(--accent-seal);font-weight:600;">${esc(state.loadError)}</p>
          <button class="btn btn-primary btn-sm" data-retry-load="1" type="button">↻ ลองโหลดใหม่</button>
        </div>
      </div>
    `;
    return;
  }

  if (state.appMode === "textbook") renderTextbookView(root, render);
  else if (state.appMode === "core600") renderCore600View(root, render);
  else if (state.appMode === "radicals") renderRadicalsView(root);
  else if (state.appMode === "notebook") renderNotebookView(root);
  else if (state.appMode === "vocab") renderVocabBankView(root);
  else renderMockExamView(root);
}

let navToken = 0;
async function loadAndRender(mode = state.appMode, level = state.level) {
  const token = ++navToken;
  state.loadError = "";
  render();
  try {
    await ensureModeData(mode, level);
    if (token !== navToken) return;
    if (mode === "textbook" && state.byLevel[level] && state.byLevel[level].length) {
      if (!state.byLevel[level].some((l) => l.id === state.activeLessonId)) {
        state.activeLessonId = state.byLevel[level][0].id;
      }
    }
    render();
  } catch (err) {
    if (token !== navToken) return;
    state.loadError = `ไม่สามารถโหลดข้อมูลได้ (${err && err.message ? err.message : "network error"})`;
    render();
  }
}

function switchMode(mode) {
  stopSpeech();
  state.appMode = mode;
  state.sidebarOpen = false;
  state.auth.menuOpen = false;
  loadAndRender(mode, state.level);
}

function switchLevel(level) {
  stopSpeech();
  state.level = level;
  if (NON_LEVEL_MODES.has(state.appMode)) state.appMode = "textbook";
  state.volumeFilter = "all";
  state.searchQuery = "";
  state.flashcardIndex = 0;
  state.flashcardFlipped = false;
  clearTianzigeStrokes();
  const list = state.byLevel[level];
  state.activeLessonId = list && list.length ? list[0].id : `hsk${level}-1`;
  loadAndRender(state.appMode, level);
}

async function jumpToLesson(lessonId) {
  stopSpeech();
  const m = /^hsk(\d+)-/.exec(lessonId);
  const targetLevel = m ? parseInt(m[1], 10) : state.level;
  state.level = targetLevel;
  state.activeLessonId = lessonId;
  state.appMode = "textbook";
  state.activeTab = "all";
  state.sidebarOpen = false;
  clearTianzigeStrokes();
  await loadAndRender("textbook", targetLevel);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function applyTheme(theme, syncToCloud = true) {
  const resolved = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", resolved);
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.textContent = resolved === "dark" ? "☀️" : "🌙";
  if (syncToCloud) syncPreferencesIfSignedIn();
}

const viewContext = { render, switchMode };

// Global + active-view click dispatch
document.addEventListener("click", (e) => {
  const pop = document.getElementById("vocab-popover");
  const vocabHit = e.target.closest(".vocab-hit");
  if (vocabHit) { e.stopPropagation(); showVocabPopover(vocabHit.dataset.vocabZh, vocabHit); return; }
  if (pop && pop.classList.contains("open") && !e.target.closest("#vocab-popover")) closeVocabPopover();

  if (state.auth.menuOpen && !e.target.closest(".sync-user-wrap")) {
    state.auth.menuOpen = false;
    renderSyncAccountSlot();
  }

  if (e.target.closest("[data-auth-signin]")) { signInWithGoogle(); return; }
  if (e.target.closest("[data-auth-menu]")) { state.auth.menuOpen = !state.auth.menuOpen; renderSyncAccountSlot(); return; }
  if (e.target.closest("[data-auth-signout]")) { state.auth.menuOpen = false; signOutAccount(); return; }
  if (e.target.closest("[data-auth-dismiss]")) { state.auth.error = ""; state.auth.popupFallbackUrl = ""; renderAuthBanner(); return; }

  const speakBtn = e.target.closest("[data-speak]");
  if (speakBtn) {
    const rate = speakBtn.dataset.rate ? parseFloat(speakBtn.dataset.rate) : state.audioSpeed;
    const lineId = speakBtn.dataset.speakLine;
    speakZh(speakBtn.dataset.speak, rate, lineId ? `[data-line-id="${lineId}"]` : null);
  }

  if (e.target.closest("[data-retry-load]")) { loadAndRender(state.appMode, state.level); return; }

  const modeBtn = e.target.closest("[data-app-mode]");
  if (modeBtn) { switchMode(modeBtn.dataset.appMode); return; }

  const lvBtn = e.target.closest("[data-select-level]");
  if (lvBtn) { switchLevel(parseInt(lvBtn.dataset.selectLevel, 10)); return; }

  const jumpBtn = e.target.closest("[data-jump-lesson]");
  if (jumpBtn) { jumpToLesson(jumpBtn.dataset.jumpLesson); return; }

  if (e.target.closest("#mobile-menu-btn") || e.target.closest("#sidebar-backdrop")) {
    state.sidebarOpen = !state.sidebarOpen;
    render();
    return;
  }

  if (e.target.closest("#theme-toggle")) {
    const nextTheme = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(nextTheme, true);
    if (
      (state.appMode === "textbook" && (state.activeTab === "all" || state.activeTab === "vocab")) ||
      (state.appMode === "core600" && state.core600View === "write")
    ) {
      initTianzigeBoard(render);
    }
    return;
  }

  const brushBtn = e.target.closest("[data-brush]");
  if (brushBtn) { state.brushColor = brushBtn.dataset.brush; render(); return; }

  // Cross-view 1-click Save to Personal Notebook triggers
  if (e.target.closest("[data-open-notebook-toast]")) {
    state.nbTab = "list";
    const t = document.getElementById("app-toast");
    if (t) t.classList.remove("show");
    switchMode("notebook");
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const qsVocab = e.target.closest("[data-quick-save-vocab]");
  if (qsVocab) {
    const [lessonId, zh] = qsVocab.dataset.quickSaveVocab.split("::");
    const lesson = getLessonById(lessonId);
    const entry = lesson && (lesson.vocab || []).find((v) => v.zh === zh);
    if (entry) {
      if (qsVocab.closest("#vocab-popover")) closeVocabPopover();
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
    const it = (state.core600 || []).find((c) => c.rank === rk);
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
    const fam = ((state.components && state.components.phonetics) || []).find((f) => f.id === famId);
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

  if (state.appMode === "textbook") handleTextbookClick(e, viewContext);
  else if (state.appMode === "vocab") handleVocabBankClick(e, viewContext);
  else if (state.appMode === "exam") handleExamClick(e, viewContext);
  else if (state.appMode === "core600") handleCore600Click(e, viewContext);
  else if (state.appMode === "radicals") handleRadicalsClick(e, viewContext);
  else if (state.appMode === "notebook") handleNotebookClick(e, viewContext);
});

const SEARCH_BINDINGS = {
  "chapter-search": (v) => { state.searchQuery = v; },
  "vb-search": (v) => { state.vocabBankQuery = v; },
  "c600-search": (v) => { state.core600Query = v; },
  "rad-search": (v) => { state.radQuery = v; },
  "nb-search": (v) => { state.nbQuery = v; }
};

document.addEventListener("input", (e) => {
  const searchSetter = SEARCH_BINDINGS[e.target.id];
  if (searchSetter) {
    updateSearchWithFocus(e.target, searchSetter, render);
    return;
  }
  handleNotebookInput(e);
});

document.addEventListener("change", (e) => {
  if (handleCore600Change(e, viewContext)) return;
  handleNotebookChange(e, viewContext);
});

document.addEventListener("submit", (e) => {
  handleNotebookSubmit(e, viewContext);
});

async function init() {
  initCloudSync({
    onStateChange: render,
    onAuthSlotChange: () => {
      renderSyncAccountSlot();
      renderAuthBanner();
    },
    onApplyTheme: (theme) => applyTheme(theme, false)
  });
  if ("speechSynthesis" in window && window.speechSynthesis.getVoices) window.speechSynthesis.getVoices();
  await loadAndRender(state.appMode, state.level);
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
