import {
  state,
  wordKey,
  getLevelInfo,
  getActiveLesson,
  getLessonExState,
  getLevelStats,
  isSavedInNotebook
} from "../state.js";
import { isSignedIn, syncProgressField, syncPreferencesIfSignedIn } from "../cloud-sync.js";
import { esc, renderPinyin, highlightVocabInLine, shuffle, tallyChecked } from "../utils.js";
import { stopSpeech, speakZh, playLineBlock } from "../speech.js";
import { clearTianzigeStrokes, initTianzigeBoard, renderTianzigePanel } from "../tianzige.js";
import { buildFlashcardDeck, stepDeckIndex, renderFlashcardPanel } from "../components/flashcards.js";
import { renderExerciseCard, handleExerciseClick } from "../components/exercises.js";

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

function renderSectionDialogue(lesson, showToolbar) {
  const dlgs = lesson.dialogues || [];
  if (!dlgs.length) {
    return `<div class="card" style="color:var(--text-muted);">ไม่พบบทสนทนาในบทเรียนนี้</div>`;
  }
  return (
    (showToolbar ? renderReadingToolbar() : "") +
    dlgs.map((dlg, idx) => renderLinesBlock(dlg, `dlg-${idx}`, `บทสนทนา ${idx + 1}`, "badge-ink", lesson)).join("")
  );
}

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

function getLessonFlashcardDeck(lesson) {
  const vocab = lesson.vocab || [];
  const orderIds =
    state.flashcardOrder && state.flashcardOrder.lessonId === lesson.id ? state.flashcardOrder.words : null;
  return buildFlashcardDeck(vocab, {
    orderIds,
    getKey: (v) => v.zh,
    onlyUnknown: state.flashcardOnlyUnknown,
    isKnown: (v) => !!state.progress.knownWords[wordKey(lesson.id, v.zh)]
  });
}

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
    const deck = getLessonFlashcardDeck(lesson);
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
      vocabBody = renderFlashcardPanel({
        badgeText: `ใบที่ ${idx + 1} / ${deck.length}`,
        onlyUnknown: state.flashcardOnlyUnknown,
        filterAttr: "data-fc-filter",
        filterOnLabel: "แสดงเฉพาะคำที่ยังไม่จำ ✓",
        filterOffLabel: "กรองเฉพาะคำที่ยังไม่จำ",
        shuffleAttr: "data-fc-shuffle",
        shuffleLabel: "🔀 สลับการ์ด",
        flipAttr: "data-fc-flip",
        cardId: "flashcard-box",
        topBadgeHtml: `<span class="badge badge-ink">${esc(card.pos)} · ${esc(card.posTh)}</span>`,
        frontZh: card.zh,
        flipped: state.flashcardFlipped,
        backHtml: `
          <div class="flashcard-py">${renderPinyin(card.pinyin)}</div>
          <div class="flashcard-th">${esc(card.th)}</div>
          <div style="font-size:14px;color:var(--text-muted);margin-top:8px;max-width:440px;">ตัวอย่าง: ${esc(card.ex)}</div>
        `,
        promptText: "แตะการ์ดเพื่อดูพินอิน ความหมาย และตัวอย่างประโยค",
        navAttr: "data-fc-nav",
        prevLabel: "← ก่อนหน้า",
        nextLabel: "ถัดไป →",
        speakText: card.zh,
        speakLabel: "🔊 ฟังเสียงคำ",
        masterAttr: "data-toggle-known",
        masterValue: card.zh,
        isMastered: isKnown,
        masteredLabel: "✓ จำได้แล้ว",
        unmasteredLabel: "○ จำได้แล้ว"
      });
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

  const sp = lesson.special || {};
  const chars = (sp.practiceChars && sp.practiceChars.length)
    ? sp.practiceChars
    : vocab.map((v) => v.zh[0]).filter(Boolean).slice(0, 5);
  if (!state.selectedChar || !chars.includes(state.selectedChar)) {
    state.selectedChar = chars[0] || "汉";
  }

  const writingBoard = renderTianzigePanel({
    titleHtml: `<h4 class="card-title"><span class="badge badge-seal">写汉字</span> กระดานฝึกคัดอักษรจีนในตารางเถียนจื้อเก๋อ (田字格)</h4>`,
    headerRightHtml: `<span style="font-size:12px;color:var(--text-muted);">เลือกตัวอักษรจากคำศัพท์ประจำบทแล้วลากเขียนตามลายน้ำ</span>`,
    rightBodyHtml: `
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
    `
  });

  return headerBar + vocabBody + writingBoard;
}

function renderSectionExercises(lesson) {
  const exList = lesson.exercises || [];
  const exSt = getLessonExState(lesson.id);
  const { answered, correct } = tallyChecked(exList.length, exSt.checked);
  const allAnswered = answered === exList.length && exList.length > 0;

  const summaryBar = `
    <div class="card" style="padding:14px 18px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <strong>แบบฝึกหัดท้ายบท (练习册)</strong>
          <span style="margin-left:10px;font-size:13px;color:var(--text-muted);">
            ตอบแล้ว ${answered}/${exList.length} ข้อ · คะแนน <strong style="color:var(--accent-jade);">${correct}/${exList.length}</strong>
          </span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${allAnswered && !isSignedIn() ? `<button class="btn btn-sm btn-primary" data-save-ex-score="1" type="button">☁️ เข้าสู่ระบบเพื่อบันทึกคะแนน</button>` : ""}
          <button class="btn btn-sm" data-reset-ex="1" type="button">↻ ทำแบบฝึกหัดใหม่</button>
        </div>
      </div>
    </div>
  `;

  return summaryBar + exList.map((ex, idx) => renderExerciseCard(ex, idx, lesson.id, exSt, false)).join("");
}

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

export function renderTextbookView(root, onRender) {
  const levelInfo = getLevelInfo(state.level);
  const levelLessons = state.byLevel[state.level] || [];
  const lesson = getActiveLesson();

  if (!lesson) {
    root.innerHTML = `<div class="fullpage-container"><div class="card loading-card">กำลังโหลดข้อมูลบทเรียน ${esc(levelInfo.name)}...</div></div>`;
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
                  .map((bk) => `<button class="vol-btn ${state.volumeFilter === bk ? "active" : ""}" data-vol="${esc(bk)}" type="button">${esc(bk.replace("HSK ", "เล่ม "))}</button>`)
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
          <button class="tab-btn ${state.activeTab === "all" ? "active" : ""}" data-tab="all" type="button">📖 ครบทุกหัวข้อ</button>
          <button class="tab-btn ${state.activeTab === "content" ? "active" : ""}" data-tab="content" type="button">① เนื้อหา <span class="tab-count">课文</span></button>
          <button class="tab-btn ${state.activeTab === "dialogue" ? "active" : ""}" data-tab="dialogue" type="button">② บทสนทนา <span class="tab-count">${(lesson.dialogues || []).length}</span></button>
          <button class="tab-btn ${state.activeTab === "grammar" ? "active" : ""}" data-tab="grammar" type="button">③ แกรมมาร์ <span class="tab-count">${(lesson.grammar || []).length}</span></button>
          <button class="tab-btn ${state.activeTab === "vocab" ? "active" : ""}" data-tab="vocab" type="button">④ คำศัพท์ <span class="tab-count">${(lesson.vocab || []).length}</span></button>
          <button class="tab-btn ${state.activeTab === "exercises" ? "active" : ""}" data-tab="exercises" type="button">⑤ แบบฝึกหัด <span class="tab-count">${(lesson.exercises || []).length}</span></button>
        </nav>

        <div id="lesson-tab-body">${renderLessonTabContent(lesson)}</div>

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

  if (state.activeTab === "all" || state.activeTab === "vocab") {
    initTianzigeBoard(onRender);
  }
}

async function saveLessonExerciseScore(lesson, exSt, forcePrompt = false) {
  const exList = lesson.exercises || [];
  const { answered, correct } = tallyChecked(exList.length, exSt.checked);
  if (answered === exList.length && exList.length > 0) {
    if (!forcePrompt && !isSignedIn()) return;
    const ok = await syncProgressField("exerciseScores", lesson.id, { score: correct, total: exList.length });
    if (ok && correct >= Math.ceil(exList.length * 0.5)) {
      await syncProgressField("completedLessons", lesson.id, true);
    }
  }
}

export function handleTextbookClick(e, { render }) {
  const warmupBtn = e.target.closest("[data-warmup-key]");
  if (warmupBtn) {
    state.warmupRevealed[warmupBtn.dataset.warmupKey] = !state.warmupRevealed[warmupBtn.dataset.warmupKey];
    render();
    return true;
  }

  if (e.target.closest("[data-stop-audio]")) { stopSpeech(); return true; }

  const playBlockBtn = e.target.closest("[data-play-block]");
  if (playBlockBtn) { playLineBlock(playBlockBtn.dataset.playBlock); return true; }

  const volBtn = e.target.closest("[data-vol]");
  if (volBtn) { state.volumeFilter = volBtn.dataset.vol; render(); return true; }

  const lessonBtn = e.target.closest("[data-select-lesson]");
  if (lessonBtn) {
    stopSpeech();
    state.activeLessonId = lessonBtn.dataset.selectLesson;
    state.flashcardIndex = 0;
    state.flashcardFlipped = false;
    state.flashcardOrder = null;
    state.selectedChar = "";
    clearTianzigeStrokes();
    state.sidebarOpen = false;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return true;
  }

  const tabBtn = e.target.closest("[data-tab]");
  if (tabBtn) {
    stopSpeech();
    state.activeTab = tabBtn.dataset.tab;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return true;
  }

  const lesson = getActiveLesson();
  if (!lesson) return false;

  if (e.target.closest("#speak-title-btn")) { speakZh(lesson.title, state.audioSpeed); return true; }
  if (e.target.closest("#toggle-complete-btn")) {
    syncProgressField("completedLessons", lesson.id, !state.progress.completedLessons[lesson.id]);
    return true;
  }

  const toggleBtn = e.target.closest("[data-toggle]");
  if (toggleBtn) {
    const k = toggleBtn.dataset.toggle;
    if (k === "slowAudio") state.audioSpeed = state.audioSpeed < 0.85 ? 0.95 : 0.74;
    else state[k] = !state[k];
    syncPreferencesIfSignedIn();
    render();
    return true;
  }

  const vvBtn = e.target.closest("[data-vocab-view]");
  if (vvBtn) {
    state.vocabView = vvBtn.dataset.vocabView;
    state.flashcardIndex = 0;
    state.flashcardFlipped = false;
    render();
    return true;
  }

  const knownBtn = e.target.closest("[data-toggle-known]");
  if (knownBtn) {
    const k = wordKey(lesson.id, knownBtn.dataset.toggleKnown);
    syncProgressField("knownWords", k, !state.progress.knownWords[k]);
    return true;
  }

  if (e.target.closest("[data-fc-flip]")) { state.flashcardFlipped = !state.flashcardFlipped; render(); return true; }

  const fcNav = e.target.closest("[data-fc-nav]");
  if (fcNav) {
    const deck = getLessonFlashcardDeck(lesson);
    state.flashcardIndex = stepDeckIndex(state.flashcardIndex, parseInt(fcNav.dataset.fcNav, 10), deck.length);
    state.flashcardFlipped = false;
    render();
    return true;
  }

  const fcFilter = e.target.closest("[data-fc-filter]");
  if (fcFilter) {
    state.flashcardOnlyUnknown = fcFilter.dataset.fcFilter === "unknown";
    state.flashcardIndex = 0;
    state.flashcardFlipped = false;
    render();
    return true;
  }

  if (e.target.closest("[data-fc-shuffle]")) {
    state.flashcardOrder = { lessonId: lesson.id, words: shuffle((lesson.vocab || []).map((v) => v.zh)) };
    state.flashcardIndex = 0;
    state.flashcardFlipped = false;
    render();
    return true;
  }

  const charBtn = e.target.closest("[data-pick-char]");
  if (charBtn) { state.selectedChar = charBtn.dataset.pickChar; clearTianzigeStrokes(); render(); return true; }

  if (e.target.closest("[data-save-ex-score]")) {
    saveLessonExerciseScore(lesson, getLessonExState(lesson.id), true);
    return true;
  }

  if (e.target.closest("[data-reset-ex]")) {
    state.exerciseState[lesson.id] = { answers: {}, orderPlaced: {}, checked: {}, scriptOpen: {} };
    render();
    return true;
  }

  const exSt = getLessonExState(lesson.id);
  return handleExerciseClick(e, {
    exList: lesson.exercises || [],
    exSt,
    scopeId: lesson.id,
    onAfterAnswer: () => saveLessonExerciseScore(lesson, exSt, false),
    render
  });
}
