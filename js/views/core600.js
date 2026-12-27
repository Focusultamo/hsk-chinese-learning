import { state, isSavedInNotebook } from "../state.js";
import { syncProgressField } from "../cloud-sync.js";
import { esc, stripTones, renderPinyin, shuffle, tallyChecked } from "../utils.js";
import { speakZh } from "../speech.js";
import { clearTianzigeStrokes, initTianzigeBoard, renderTianzigePanel } from "../tianzige.js";
import { buildFlashcardDeck, stepDeckIndex, advanceAfterMaster, renderFlashcardPanel } from "../components/flashcards.js";

const MILESTONE_COV = [34, 47, 55, 61, 66, 69, 72, 74.5, 76.5, 78, 79.2, 80.5];
const LETTERS = ["A", "B", "C", "D"];

function getCore600SetItems(setNum) {
  const all = state.core600 || [];
  if (!setNum || setNum === 0) return all;
  const start = (setNum - 1) * 50;
  return all.slice(start, start + 50);
}

function getCore600FlashcardDeck() {
  const setItems = getCore600SetItems(state.core600Set);
  const orderIds =
    state.core600FcOrder && state.core600FcOrder.set === state.core600Set ? state.core600FcOrder.ranks : null;
  return buildFlashcardDeck(setItems, {
    orderIds,
    getKey: (it) => it.rank,
    onlyUnknown: state.core600FcOnlyUnknown,
    isKnown: (it) => !!state.progress.masteredCore600[it.char]
  });
}

function getCore600CoverageStats() {
  const all = state.core600 || [];
  let masteredCount = 0;
  let unlockedPct = 0;
  all.forEach((item) => {
    if (state.progress.masteredCore600[item.char]) {
      masteredCount++;
      unlockedPct += item.weight;
    }
  });
  return { masteredCount, total: all.length, unlockedPct: Math.min(80.5, unlockedPct) };
}

function startCore600Quiz() {
  const pool = getCore600SetItems(state.core600Set);
  const fullPool = (state.core600 || []).length >= 10 ? state.core600 : pool;
  const picked = shuffle(pool).slice(0, Math.min(10, pool.length));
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
    const opts = shuffle([target, ...distractors]);
    return { target, options: opts, answerIdx: opts.findIndex((o) => o.char === target.char) };
  });
  state.core600Quiz = { set: state.core600Set, mode: state.core600QuizMode, questions, answers: {}, checked: {} };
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

  const selected = (state.core600 || []).find((x) => x.rank === state.core600SelectedRank) || filtered[0] || setItems[0];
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
            ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${state.core600Hsk === n ? "selected" : ""}>HSK ${n}</option>`).join("")}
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

function renderCore600Flashcards() {
  const deck = getCore600FlashcardDeck();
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

  return renderFlashcardPanel({
    badgeText: `Card ${idx + 1} / ${deck.length} · Rank #${card.rank}`,
    onlyUnknown: state.core600FcOnlyUnknown,
    filterAttr: "data-c600-fc-filter",
    filterOnLabel: "Unmastered Only ✓",
    filterOffLabel: "Filter Unmastered Only",
    shuffleAttr: "data-c600-fc-shuffle",
    shuffleLabel: "🔀 Shuffle Deck",
    flipAttr: "data-c600-fc-flip",
    topBadgeHtml: `<div class="tag-row"><span class="badge badge-seal">Rank #${card.rank}</span><span class="badge badge-ink">HSK ${card.hsk}</span></div>`,
    frontZh: card.char,
    zhStyle: "font-size:clamp(54px,8vw,74px);",
    flipped: state.core600FcFlipped,
    backHtml: `
      <div class="flashcard-py">${renderPinyin(card.pinyin)}</div>
      <div class="flashcard-th">${esc(card.en)}</div>
      <div style="font-size:15px;color:var(--text-main);font-weight:600;">${esc(card.th)}</div>
      <div style="font-size:13.5px;color:var(--text-muted);margin-top:6px;">
        Example: <strong>${esc(card.wordZh)}</strong> (${renderPinyin(card.wordPinyin)}) — ${esc(card.wordEn)}
      </div>
    `,
    promptText: "Tap card to flip · แตะการ์ดเพื่อดูพินอินและความหมาย",
    navAttr: "data-c600-fc-nav",
    prevLabel: "← Prev",
    nextLabel: "Next →",
    speakText: card.char,
    speakLabel: "🔊 Listen",
    masterAttr: "data-c600-fc-master",
    masterValue: card.char,
    isMastered: isM,
    masteredLabel: "✓ Mastered",
    unmasteredLabel: "○ Mark Mastered"
  });
}

function renderCore600Quiz() {
  if (!state.core600Quiz || state.core600Quiz.set !== state.core600Set || state.core600Quiz.mode !== state.core600QuizMode) {
    startCore600Quiz();
  }
  const qz = state.core600Quiz;
  const qs = qz.questions;
  const { correct } = tallyChecked(qs.length, qz.checked);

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
                      <span class="option-key">${LETTERS[oIdx]}</span>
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
  const selected = (state.core600 || []).find((x) => x.rank === state.core600SelectedRank) || setItems[0];
  if (!selected) return "";
  state.selectedChar = selected.char;
  const posInSet = setItems.findIndex((x) => x.rank === selected.rank);
  const prevItem = posInSet > 0 ? setItems[posInSet - 1] : null;
  const nextItem = posInSet >= 0 && posInSet < setItems.length - 1 ? setItems[posInSet + 1] : null;
  const isM = !!state.progress.masteredCore600[selected.char];

  return renderTianzigePanel({
    titleHtml: `<h3 class="card-title"><span class="badge badge-seal">写汉字</span> Tianzige Writing Practice · Rank #${selected.rank} 「${esc(selected.char)}」</h3>`,
    headerRightHtml: `
      <div style="display:flex;gap:6px;">
        ${prevItem ? `<button class="btn btn-sm" data-c600-pick="${prevItem.rank}" type="button">← #${prevItem.rank} ${esc(prevItem.char)}</button>` : ""}
        ${nextItem ? `<button class="btn btn-sm btn-primary" data-c600-pick="${nextItem.rank}" type="button">#${nextItem.rank} ${esc(nextItem.char)} →</button>` : ""}
      </div>
    `,
    undoLabel: "↩ Undo",
    clearLabel: "🗑 Clear",
    guideHideLabel: "👁 Hide Guide",
    guideShowLabel: "👁 Show Guide",
    rightBodyHtml: `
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
          .map((it) => `<button class="char-chip ${it.rank === selected.rank ? "active" : ""}" style="width:40px;height:40px;font-size:20px;" data-c600-pick="${it.rank}" type="button">${esc(it.char)}</button>`)
          .join("")}
      </div>
    `
  });
}

export function renderCore600View(root, onRender) {
  if (!state.core600) {
    root.innerHTML = `<div class="fullpage-container"><div class="card loading-card">กำลังโหลดข้อมูล 600 อักษรจีนหลัก...</div></div>`;
    return;
  }

  const stats = getCore600CoverageStats();
  const covStr = stats.unlockedPct.toFixed(1);
  const barPct = Math.min(100, Math.round((stats.unlockedPct / 80.5) * 100));
  const setItems = getCore600SetItems(state.core600Set);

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
        <span>0%</span><span>Top 50 (~34%)</span><span>Top 150 (~55%)</span><span>Top 300 (~69%)</span><span>Top 600 (~80.5%)</span>
      </div>
    </div>
  `;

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
          <button class="milestone-pill ${state.core600Set === s ? "active" : ""} ${allDone ? "all-done" : ""}" data-c600-set="${s}" type="button" title="Cumulative coverage ~${MILESTONE_COV[idx]}%">
            Set ${s} (#${(s - 1) * 50 + 1}–${s * 50}) <span style="opacity:0.8;">${done}/50</span>
          </button>
        `;
      }).join("")}
    </div>
  `;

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
  else if (state.core600View === "flashcard") bodyHtml = renderCore600Flashcards();
  else if (state.core600View === "quiz") bodyHtml = renderCore600Quiz();
  else bodyHtml = renderCore600Write(setItems);

  root.innerHTML = `<div class="fullpage-container">${heroHtml}${milestoneHtml}${modeTabsHtml}${bodyHtml}</div>`;
  if (state.core600View === "write") initTianzigeBoard(onRender);
}

export function handleCore600Click(e, { render }) {
  const cSet = e.target.closest("[data-c600-set]");
  if (cSet) {
    state.core600Set = parseInt(cSet.dataset.c600Set, 10);
    state.core600FcIdx = 0;
    state.core600FcFlipped = false;
    state.core600FcOrder = null;
    const firstItem = getCore600SetItems(state.core600Set)[0];
    if (firstItem) { state.core600SelectedRank = firstItem.rank; clearTianzigeStrokes(); }
    render();
    return true;
  }

  const cView = e.target.closest("[data-c600-view]");
  if (cView) { state.core600View = cView.dataset.c600View; clearTianzigeStrokes(); render(); return true; }

  const cPick = e.target.closest("[data-c600-pick]");
  if (cPick) {
    state.core600SelectedRank = parseInt(cPick.dataset.c600Pick, 10);
    clearTianzigeStrokes();
    const item = (state.core600 || []).find((x) => x.rank === state.core600SelectedRank);
    if (item && state.core600AutoSpeak) speakZh(item.char, state.audioSpeed);
    render();
    return true;
  }

  const cMaster = e.target.closest("[data-c600-master]");
  if (cMaster) {
    const ch = cMaster.dataset.c600Master;
    const nextVal = !state.progress.masteredCore600[ch];
    syncProgressField("masteredCore600", ch, nextVal);
    return true;
  }

  const cWrite = e.target.closest("[data-c600-write-char]");
  if (cWrite) {
    const it = (state.core600 || []).find((x) => x.char === cWrite.dataset.c600WriteChar);
    if (it) state.core600SelectedRank = it.rank;
    state.core600View = "write";
    clearTianzigeStrokes();
    render();
    return true;
  }

  const cFilter = e.target.closest("[data-c600-filter]");
  if (cFilter) { state.core600Filter = cFilter.dataset.c600Filter; render(); return true; }
  if (e.target.closest("[data-c600-autospeak]")) { state.core600AutoSpeak = !state.core600AutoSpeak; render(); return true; }
  if (e.target.closest("[data-c600-fc-flip]")) { state.core600FcFlipped = !state.core600FcFlipped; render(); return true; }

  const cFcNav = e.target.closest("[data-c600-fc-nav]");
  if (cFcNav) {
    const deck = getCore600FlashcardDeck();
    state.core600FcIdx = stepDeckIndex(state.core600FcIdx, parseInt(cFcNav.dataset.c600FcNav, 10), deck.length);
    state.core600FcFlipped = false;
    render();
    return true;
  }

  const cFcMaster = e.target.closest("[data-c600-fc-master]");
  if (cFcMaster) {
    const ch = cFcMaster.dataset.c600FcMaster;
    const nextVal = !state.progress.masteredCore600[ch];
    syncProgressField("masteredCore600", ch, nextVal).then((ok) => {
      if (ok && nextVal) {
        const newDeck = getCore600FlashcardDeck();
        state.core600FcIdx = advanceAfterMaster(state.core600FcIdx, newDeck.length, state.core600FcOnlyUnknown);
        state.core600FcFlipped = false;
        render();
      }
    });
    return true;
  }

  const cFcFilter = e.target.closest("[data-c600-fc-filter]");
  if (cFcFilter) {
    state.core600FcOnlyUnknown = cFcFilter.dataset.c600FcFilter === "unknown";
    state.core600FcIdx = 0;
    state.core600FcFlipped = false;
    render();
    return true;
  }

  if (e.target.closest("[data-c600-fc-shuffle]")) {
    const ranks = shuffle(getCore600SetItems(state.core600Set).map((it) => it.rank));
    state.core600FcOrder = { set: state.core600Set, ranks };
    state.core600FcIdx = 0;
    state.core600FcFlipped = false;
    render();
    return true;
  }

  const cQMode = e.target.closest("[data-c600-qmode]");
  if (cQMode) { state.core600QuizMode = cQMode.dataset.c600Qmode; startCore600Quiz(); render(); return true; }
  if (e.target.closest("[data-c600-qnew]")) { startCore600Quiz(); render(); return true; }

  const cQOpt = e.target.closest("[data-c600-qopt]");
  if (cQOpt && state.core600Quiz) {
    const [qIdx, oIdx] = cQOpt.dataset.c600Qopt.split(":").map(Number);
    state.core600Quiz.answers[qIdx] = oIdx;
    state.core600Quiz.checked[qIdx] = oIdx === state.core600Quiz.questions[qIdx].answerIdx;
    render();
    return true;
  }

  return false;
}

export function handleCore600Change(e, { render }) {
  if (e.target.id === "c600-hsk-select") {
    state.core600Hsk = parseInt(e.target.value, 10) || 0;
    render();
    return true;
  }
  return false;
}
