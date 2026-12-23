import { getActiveLesson, isSavedInNotebook } from "../state.js";
import { esc, renderPinyin } from "../utils.js";

export function showVocabPopover(wordZh, targetEl) {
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

export function closeVocabPopover() {
  const pop = document.getElementById("vocab-popover");
  if (pop) pop.classList.remove("open");
}
