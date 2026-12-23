import { esc, renderPinyin, seededShuffle } from "../utils.js";

const TYPE_LABELS = {
  listening: { tag: "听力 · การฟัง", cls: "badge-seal" },
  choice: { tag: "选词填空 · คำศัพท์และแกรมมาร์", cls: "badge-ink" },
  order: { tag: "连词成句 · เรียงคำเป็นประโยค", cls: "badge-ochre" },
  reading: { tag: "阅读 / 辨析 · การอ่านและวิเคราะห์", cls: "badge-jade" }
};

const LETTERS = ["A", "B", "C", "D"];

function renderOptionsGrid(ex, idx, exSt) {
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
              <span class="option-key">${LETTERS[oIdx] || oIdx + 1}</span>
              <span>${esc(opt)}</span>
            </button>
          `;
        })
        .join("")}
    </div>
  `;
}

export function renderExerciseCard(ex, idx, scopeId, exSt, isExam = false) {
  const isChecked = exSt.checked[idx] !== undefined;
  const isOk = exSt.checked[idx] === true;
  const meta = TYPE_LABELS[ex.type] || { tag: "练习", cls: "badge-neutral" };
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
    feedbackHtml = ex.type === "order"
      ? `<div class="feedback-box ${isOk ? "ok" : "err"}">
          <strong>${isOk ? "✓ ถูกต้อง!" : "✗ ยังไม่ตรงลำดับ"}</strong><br/>
          เฉลย: <strong>${esc((ex.correctOrder || []).join(" "))}</strong><br/>
          ${ex.pinyin ? `<span>${renderPinyin(ex.pinyin)}</span> — ` : ""}${ex.th ? `<span>${esc(ex.th)}</span><br/>` : ""}
          <span style="color:var(--text-muted);">${esc(ex.explainTh || "")}</span>
        </div>`
      : `<div class="feedback-box ${isOk ? "ok" : "err"}">
          <strong>${isOk ? "✓ ถูกต้อง!" : `✗ ยังไม่ถูก · คำตอบที่ถูกต้องคือข้อ ${LETTERS[ex.answer]}`}</strong><br/>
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

export function handleExerciseClick(e, { exList, exSt, scopeId, onAfterAnswer, render }) {
  if (!exSt || !exList) return false;

  const optBtn = e.target.closest("[data-choose-opt]");
  if (optBtn) {
    const [qIdx, oIdx] = optBtn.dataset.chooseOpt.split(":").map(Number);
    exSt.answers[qIdx] = oIdx;
    exSt.checked[qIdx] = oIdx === exList[qIdx].answer;
    if (onAfterAnswer) onAfterAnswer();
    render();
    return true;
  }

  const scriptBtn = e.target.closest("[data-toggle-script]");
  if (scriptBtn) {
    const qIdx = Number(scriptBtn.dataset.toggleScript);
    exSt.scriptOpen[qIdx] = !exSt.scriptOpen[qIdx];
    render();
    return true;
  }

  const addOrd = e.target.closest("[data-order-add]");
  if (addOrd) {
    const [qIdx, sIdx] = addOrd.dataset.orderAdd.split(":").map(Number);
    exSt.orderPlaced[qIdx] = exSt.orderPlaced[qIdx] || [];
    if (!exSt.orderPlaced[qIdx].includes(sIdx)) exSt.orderPlaced[qIdx].push(sIdx);
    render();
    return true;
  }

  const remOrd = e.target.closest("[data-order-remove]");
  if (remOrd) {
    const [qIdx, pos] = remOrd.dataset.orderRemove.split(":").map(Number);
    if (exSt.orderPlaced[qIdx]) exSt.orderPlaced[qIdx].splice(pos, 1);
    render();
    return true;
  }

  const clearOrd = e.target.closest("[data-order-clear]");
  if (clearOrd) {
    exSt.orderPlaced[Number(clearOrd.dataset.orderClear)] = [];
    render();
    return true;
  }

  const checkOrd = e.target.closest("[data-order-check]");
  if (checkOrd) {
    const qIdx = Number(checkOrd.dataset.orderCheck);
    const ex = exList[qIdx];
    const shuffled = seededShuffle(ex.correctOrder || [], `${scopeId}-order-${qIdx}`);
    const built = (exSt.orderPlaced[qIdx] || []).map((sIdx) => shuffled[sIdx].item).join("");
    exSt.checked[qIdx] = built === (ex.correctOrder || []).join("");
    if (onAfterAnswer) onAfterAnswer();
    render();
    return true;
  }

  return false;
}
