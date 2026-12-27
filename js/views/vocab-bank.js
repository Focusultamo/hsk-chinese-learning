import { state, wordKey, getLevelInfo, isSavedInNotebook } from "../state.js";
import { syncProgressField } from "../cloud-sync.js";
import { esc, renderPinyin } from "../utils.js";

export function renderVocabBankView(root) {
  const lvLessons = state.byLevel[state.level];
  const levelInfo = getLevelInfo(state.level);
  if (!lvLessons) {
    root.innerHTML = `<div class="fullpage-container"><div class="card loading-card">กำลังโหลดคลังคำศัพท์ ${esc(levelInfo.name)}...</div></div>`;
    return;
  }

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

export function handleVocabBankClick(e, { render }) {
  const vbKnown = e.target.closest("[data-vb-known]");
  if (vbKnown) {
    const k = vbKnown.dataset.vbKnown;
    const nextVal = !state.progress.knownWords[k];
    syncProgressField("knownWords", k, nextVal);
    return true;
  }
  const vbFilter = e.target.closest("[data-vb-filter]");
  if (vbFilter) {
    state.vocabBankFilter = vbFilter.dataset.vbFilter;
    render();
    return true;
  }
  return false;
}
