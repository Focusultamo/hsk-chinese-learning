import { NB_DEFAULT_TAGS, NB_SAMPLE_NOTES } from "../config.js";
import { state, saveProgress, resetNbForm } from "../state.js";
import {
  esc,
  stripTones,
  renderPinyin,
  convertNumericPinyin,
  shuffle,
  tallyChecked,
  formatThaiShortDate,
  downloadBlob,
  readFileText,
  showToast
} from "../utils.js";
import { stopSpeech } from "../speech.js";
import { ensureVocabIndex, ensureCore600, ensureComponents } from "../data-loader.js";
import { buildFlashcardDeck, stepDeckIndex, advanceAfterMaster, renderFlashcardPanel } from "../components/flashcards.js";

const LETTERS = ["A", "B", "C", "D"];

async function lookupWordInApp(zh) {
  const clean = String(zh || "").trim();
  if (!clean) return null;
  const [vocabIndex, components, core600] = await Promise.all([
    ensureVocabIndex(),
    ensureComponents(),
    ensureCore600()
  ]);

  const vHit = (vocabIndex || []).find((v) => v.zh === clean);
  if (vHit) {
    return {
      pinyin: vHit.pinyin,
      meaning: vHit.th,
      example: vHit.ex || "",
      tag: "HSK 1–6",
      note: `${vHit.book} บทที่ ${vHit.lessonNum} (${vHit.pos} · ${vHit.posTh})`,
      source: `${vHit.book} บทที่ ${vHit.lessonNum}`
    };
  }

  for (const fam of (components && components.phonetics) || []) {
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

  const c6 = (core600 || []).find((c) => c.char === clean);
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

export function quickAddToNotebook(payload, render) {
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
  state.nbQuiz = null;
  saveProgress();
  showToast(`✓ บันทึก 「${cleanZh}」 ลงสมุดจดศัพท์แล้ว!`, state.appMode !== "notebook");
  if (render) render();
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

function getNotebookFlashcardDeck() {
  return buildFlashcardDeck(state.progress.myNotes || [], {
    orderIds: state.nbFcOrder,
    getKey: (n) => n.id,
    onlyUnknown: state.nbFcOnlyUnknown,
    isKnown: (n) => !!n.mastered
  });
}

function startNotebookQuiz() {
  const notes = state.progress.myNotes || [];
  if (!notes.length) { state.nbQuiz = null; return; }
  const pool = shuffle(notes).slice(0, Math.min(10, notes.length));
  const fallbackPool = (state.core600 || []).slice(0, 120).map((c) => ({
    id: `c6-${c.rank}`,
    zh: c.char,
    pinyin: c.pinyin,
    meaning: `${c.th} (${c.en})`
  }));

  const questions = pool.map((target) => {
    const ownDistractors = shuffle(notes.filter((n) => n.id !== target.id && n.zh !== target.zh));
    const extraDistractors = shuffle(
      fallbackPool.filter((f) => f.zh !== target.zh && !ownDistractors.some((o) => o.zh === f.zh))
    );
    const options = shuffle([target, ...ownDistractors.concat(extraDistractors).slice(0, 3)]);
    return { target, options, answerIdx: options.findIndex((o) => o.zh === target.zh) };
  });
  state.nbQuiz = { mode: state.nbQuizMode, questions, answers: {}, checked: {} };
}

function exportNotebookJSON() {
  const notes = state.progress.myNotes || [];
  downloadBlob(
    `hsk-vocab-notebook-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify({ exportedAt: new Date().toISOString(), count: notes.length, notes }, null, 2),
    "application/json;charset=utf-8"
  );
  showToast(`✓ ส่งออกไฟล์ JSON สำรองไว้แล้ว (${notes.length} คำ)`, false);
}

function exportNotebookCSV() {
  const notes = state.progress.myNotes || [];
  const cell = (v) => `"${String(v || "").replace(/"/g, '""')}"`;
  const rows = [["อักษรจีน", "พินอิน", "ความหมาย", "หมวด/แท็ก", "ตัวอย่างประโยค", "โน้ตช่วยจำ", "สถานะ"]];
  notes.forEach((n) => rows.push([n.zh, n.pinyin, n.meaning, n.tag, n.example, n.note, n.mastered ? "จำได้แล้ว" : "กำลังทบทวน"]));
  const csv = "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\n");
  downloadBlob(`hsk-vocab-notebook-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv;charset=utf-8");
  showToast(`✓ ส่งออกไฟล์ CSV แล้ว (${notes.length} คำ — เปิดใน Excel/Sheets ได้ทันที)`, false);
}

function importNotebookJSON(file, render) {
  readFileText(file, (text) => {
    try {
      const parsed = JSON.parse(text || "{}");
      const incoming = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.notes) ? parsed.notes : []);
      if (!incoming.length) { showToast("ไม่พบรายการคำศัพท์ในไฟล์ที่เลือก", false); return; }
      const notes = state.progress.myNotes || (state.progress.myNotes = []);
      let added = 0;
      incoming.forEach((item) => {
        const zh = String(item.zh || "").trim();
        const meaning = String(item.meaning || "").trim();
        if (!zh || !meaning || notes.some((n) => n.zh === zh)) return;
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
      state.nbQuiz = null;
      saveProgress();
      showToast(`✓ นำเข้าคำศัพท์ใหม่ ${added} คำสำเร็จ!`, false);
      render();
    } catch (_) {
      showToast("ไฟล์ JSON ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง", false);
    }
  });
}

function renderNotebookList() {
  const notes = state.progress.myNotes || [];
  const f = state.nbForm;
  const isEditing = !!state.nbEditId;
  const filtered = getFilteredNotebookNotes();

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
    listHtml = `<div class="card" style="text-align:center;padding:28px;color:var(--text-muted);">ไม่พบคำศัพท์ที่ตรงกับตัวกรอง — ลองล้างช่องค้นหาหรือกดเลือกหมวด "ทั้งหมด"</div>`;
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
                ${n.note ? `<div class="nb-memo-box">💡 <strong>โน้ตช่วยจำ:</strong> ${esc(n.note)}</div>` : ""}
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

  return renderFlashcardPanel({
    badgeText: `ใบที่ ${idx + 1} / ${deck.length} · 🏷️ ${esc(card.tag || "อื่นๆ")}`,
    onlyUnknown: state.nbFcOnlyUnknown,
    filterAttr: "data-nb-fc-filter",
    filterOnLabel: "เฉพาะคำที่ยังไม่จำ ✓",
    filterOffLabel: "กรองเฉพาะคำที่ยังไม่จำ",
    shuffleAttr: "data-nb-fc-shuffle",
    shuffleLabel: "🔀 สลับการ์ด",
    flipAttr: "data-nb-fc-flip",
    topBadgeHtml: `<span class="badge badge-ink">🏷️ ${esc(card.tag || "อื่นๆ")}</span>`,
    frontZh: card.zh,
    zhStyle: "font-size:clamp(44px,7vw,66px);",
    flipped: state.nbFcFlipped,
    backHtml: `
      ${card.pinyin ? `<div class="flashcard-py">${renderPinyin(card.pinyin)}</div>` : ""}
      <div class="flashcard-th">${esc(card.meaning)}</div>
      ${card.example ? `<div style="font-size:13.5px;color:var(--text-muted);margin-top:6px;">ตัวอย่าง: <strong>${esc(card.example)}</strong></div>` : ""}
      ${card.note ? `<div class="nb-memo-box" style="margin-top:8px;text-align:left;">💡 ${esc(card.note)}</div>` : ""}
    `,
    promptText: "แตะการ์ดเพื่อพลิกดูพินอิน ความหมาย และโน้ตช่วยจำ",
    navAttr: "data-nb-fc-nav",
    prevLabel: "← ก่อนหน้า",
    nextLabel: "ถัดไป →",
    speakText: card.zh,
    speakLabel: "🔊 ฟังเสียง",
    masterAttr: "data-nb-fc-master",
    masterValue: card.id,
    isMastered: !!card.mastered,
    masteredLabel: "✓ จำได้แล้ว",
    unmasteredLabel: "○ มาร์คว่าจำได้แล้ว"
  });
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

  if (!state.nbQuiz || state.nbQuiz.mode !== state.nbQuizMode) startNotebookQuiz();
  const qz = state.nbQuiz;
  if (!qz) return "";
  const { correct } = tallyChecked(qz.questions.length, qz.checked);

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

export function renderNotebookView(root) {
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

  root.innerHTML = `<div class="fullpage-container">${heroHtml}${tabsHtml}${bodyHtml}</div>`;
}

export function handleNotebookClick(e, { render }) {
  const nbTabBtn = e.target.closest("[data-nb-tab]");
  if (nbTabBtn) {
    stopSpeech();
    state.nbTab = nbTabBtn.dataset.nbTab;
    state.nbConfirmDeleteId = null;
    if (state.nbTab === "quiz" && (state.progress.myNotes || []).length < 4 && !state.core600) {
      ensureCore600().then(() => { state.nbQuiz = null; render(); }).catch(() => render());
      return true;
    }
    render();
    return true;
  }

  if (e.target.closest("[data-nb-lookup]")) {
    const zhInput = document.getElementById("nb-zh");
    const zhVal = (zhInput ? zhInput.value : state.nbForm.zh).trim();
    state.nbForm.zh = zhVal;
    if (!zhVal) { state.nbFormMsg = "กรุณาพิมพ์อักษรจีนก่อนกดดึงข้อมูลอัตโนมัติ"; render(); return true; }
    state.nbFormMsg = `🔍 กำลังค้นหา 「${zhVal}」...`;
    render();
    lookupWordInApp(zhVal)
      .then((hit) => {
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
        render();
      })
      .catch(() => {
        state.nbFormMsg = "ไม่สามารถโหลดคลังคำได้ชั่วคราว — พิมพ์พินอินและความหมายเองได้เลย!";
        render();
      });
    return true;
  }

  if (e.target.closest("[data-nb-convert-py]")) {
    const pyInput = document.getElementById("nb-pinyin");
    const raw = pyInput ? pyInput.value : state.nbForm.pinyin;
    const converted = convertNumericPinyin(raw);
    state.nbForm.pinyin = converted;
    if (pyInput) pyInput.value = converted;
    state.nbFormMsg = converted !== raw
      ? `✨ แปลงพินอินเป็น "${converted}" เรียบร้อย!`
      : "พิมพ์ตัวเลข 1–4 หลังพยางค์ เช่น ni3 hao3 แล้วกดแปลงได้เลย";
    render();
    return true;
  }

  if (e.target.closest("[data-nb-clear-form]") || e.target.closest("[data-nb-cancel-edit]")) {
    resetNbForm();
    render();
    return true;
  }

  if (e.target.closest("[data-nb-focus-zh]")) {
    const el = document.getElementById("nb-zh");
    if (el) { el.focus(); el.scrollIntoView({ behavior: "smooth", block: "center" }); }
    return true;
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
    state.nbQuiz = null;
    saveProgress();
    showToast("✓ เพิ่มคำศัพท์ตัวอย่าง 3 คำให้เรียบร้อย!", false);
    render();
    return true;
  }

  const nbTagBtn = e.target.closest("[data-nb-tag]");
  if (nbTagBtn) { state.nbTag = nbTagBtn.dataset.nbTag; render(); return true; }

  const nbStatusBtn = e.target.closest("[data-nb-status]");
  if (nbStatusBtn) { state.nbStatus = nbStatusBtn.dataset.nbStatus; render(); return true; }

  const nbMasterBtn = e.target.closest("[data-nb-master]");
  if (nbMasterBtn) {
    const target = (state.progress.myNotes || []).find((n) => n.id === nbMasterBtn.dataset.nbMaster);
    if (target) { target.mastered = !target.mastered; target.updatedAt = Date.now(); saveProgress(); render(); }
    return true;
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
    return true;
  }

  const nbDelBtn = e.target.closest("[data-nb-delete]");
  if (nbDelBtn) { state.nbConfirmDeleteId = nbDelBtn.dataset.nbDelete; render(); return true; }

  const nbDelConfirm = e.target.closest("[data-nb-delete-confirm]");
  if (nbDelConfirm) {
    const id = nbDelConfirm.dataset.nbDeleteConfirm;
    state.progress.myNotes = (state.progress.myNotes || []).filter((n) => n.id !== id);
    if (state.nbEditId === id) resetNbForm();
    state.nbConfirmDeleteId = null;
    state.nbQuiz = null;
    saveProgress();
    showToast("🗑️ ลบคำศัพท์ออกจากสมุดแล้ว", false);
    render();
    return true;
  }

  const nbExpBtn = e.target.closest("[data-nb-export]");
  if (nbExpBtn) {
    if (nbExpBtn.dataset.nbExport === "json") exportNotebookJSON();
    else exportNotebookCSV();
    return true;
  }

  if (e.target.closest("[data-nb-fc-flip]")) { state.nbFcFlipped = !state.nbFcFlipped; render(); return true; }

  const nbFcNav = e.target.closest("[data-nb-fc-nav]");
  if (nbFcNav) {
    const deck = getNotebookFlashcardDeck();
    state.nbFcIdx = stepDeckIndex(state.nbFcIdx, parseInt(nbFcNav.dataset.nbFcNav, 10), deck.length);
    state.nbFcFlipped = false;
    render();
    return true;
  }

  const nbFcMaster = e.target.closest("[data-nb-fc-master]");
  if (nbFcMaster) {
    const target = (state.progress.myNotes || []).find((n) => n.id === nbFcMaster.dataset.nbFcMaster);
    if (target) {
      target.mastered = !target.mastered;
      target.updatedAt = Date.now();
      saveProgress();
      if (target.mastered) {
        const newDeck = getNotebookFlashcardDeck();
        state.nbFcIdx = advanceAfterMaster(state.nbFcIdx, newDeck.length, state.nbFcOnlyUnknown);
        state.nbFcFlipped = false;
      }
      render();
    }
    return true;
  }

  const nbFcFilter = e.target.closest("[data-nb-fc-filter]");
  if (nbFcFilter) { state.nbFcOnlyUnknown = nbFcFilter.dataset.nbFcFilter === "unknown"; state.nbFcIdx = 0; state.nbFcFlipped = false; render(); return true; }

  if (e.target.closest("[data-nb-fc-shuffle]")) {
    state.nbFcOrder = shuffle((state.progress.myNotes || []).map((n) => n.id));
    state.nbFcIdx = 0;
    state.nbFcFlipped = false;
    render();
    return true;
  }

  const nbQMode = e.target.closest("[data-nb-qmode]");
  if (nbQMode) { state.nbQuizMode = nbQMode.dataset.nbQmode; startNotebookQuiz(); render(); return true; }
  if (e.target.closest("[data-nb-qnew]")) { startNotebookQuiz(); render(); return true; }

  const nbQOpt = e.target.closest("[data-nb-qopt]");
  if (nbQOpt && state.nbQuiz) {
    const [qIdx, oIdx] = nbQOpt.dataset.nbQopt.split(":").map(Number);
    state.nbQuiz.answers[qIdx] = oIdx;
    state.nbQuiz.checked[qIdx] = oIdx === state.nbQuiz.questions[qIdx].answerIdx;
    render();
    return true;
  }

  return false;
}

const FORM_FIELD_MAP = {
  "nb-zh": "zh",
  "nb-pinyin": "pinyin",
  "nb-meaning": "meaning",
  "nb-custom-tag": "customTag",
  "nb-example": "example",
  "nb-note": "note"
};

export function handleNotebookInput(e) {
  const key = FORM_FIELD_MAP[e.target.id];
  if (key) {
    state.nbForm[key] = e.target.value;
    return true;
  }
  return false;
}

export function handleNotebookChange(e, { render }) {
  if (e.target.id === "nb-sort") {
    state.nbSort = e.target.value;
    render();
    return true;
  }
  if (e.target.id === "nb-tag") {
    const prevCustom = state.nbForm.tag === "__custom__";
    state.nbForm.tag = e.target.value;
    if (prevCustom || e.target.value === "__custom__") render();
    return true;
  }
  if (e.target.id === "nb-import-file") {
    const file = e.target.files && e.target.files[0];
    if (file) importNotebookJSON(file, render);
    e.target.value = "";
    return true;
  }
  return false;
}

export function handleNotebookSubmit(e, { render }) {
  if (e.target.id !== "nb-form") return false;
  e.preventDefault();
  const zh = (state.nbForm.zh || "").trim();
  const meaning = (state.nbForm.meaning || "").trim();
  if (!zh || !meaning) {
    state.nbFormMsg = "⚠️ กรุณากรอกอย่างน้อย 'อักษรจีน' และ 'ความหมาย'";
    render();
    return true;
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
      Object.assign(existing, { zh, pinyin, meaning, tag: resolvedTag, example, note, updatedAt: now });
    }
    resetNbForm();
    state.nbQuiz = null;
    saveProgress();
    showToast(`✓ อัปเดตคำว่า 「${zh}」 เรียบร้อยแล้ว!`, false);
    render();
    return true;
  }

  notes.unshift({
    id: `nb-${now}-${Math.random().toString(36).slice(2, 6)}`,
    zh, pinyin, meaning, tag: resolvedTag, example, note,
    mastered: false,
    createdAt: now,
    updatedAt: now
  });
  resetNbForm();
  state.nbQuiz = null;
  saveProgress();
  showToast(`✓ จดคำว่า 「${zh}」 ลงสมุดเรียบร้อย!`, false);
  render();
  return true;
}
