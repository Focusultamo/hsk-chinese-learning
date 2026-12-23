import { state, saveProgress, getLevelInfo } from "../state.js";
import { esc, shuffle, tallyChecked } from "../utils.js";
import { renderExerciseCard, handleExerciseClick } from "../components/exercises.js";

function startNewMockExam() {
  const lvLessons = state.byLevel[state.level] || [];
  const pool = shuffle(
    lvLessons.flatMap((l) => (l.exercises || []).map((ex) => ({ ...ex, _sourceLesson: l.lesson, _sourceTitle: l.title })))
  );
  const chosen = ["listening", "choice", "order", "reading"].flatMap((t) =>
    pool.filter((q) => q.type === t).slice(0, t === "choice" || t === "reading" ? 3 : 2)
  );
  state.exam = {
    level: state.level,
    id: `exam-${state.level}-${Date.now()}`,
    questions: chosen.slice(0, 10),
    exState: { answers: {}, orderPlaced: {}, checked: {}, scriptOpen: {} },
    saved: false
  };
}

export function renderMockExamView(root) {
  const levelInfo = getLevelInfo(state.level);
  if (!state.byLevel[state.level]) {
    root.innerHTML = `<div class="fullpage-container"><div class="card loading-card">กำลังเตรียมข้อสอบจำลอง ${esc(levelInfo.name)}...</div></div>`;
    return;
  }
  if (!state.exam || state.exam.level !== state.level) startNewMockExam();
  const exam = state.exam;
  const qs = exam.questions;
  const { answered, correct } = tallyChecked(qs.length, exam.exState.checked);

  if (answered === qs.length && qs.length > 0 && !exam.saved) {
    exam.saved = true;
    state.progress.examHistory.unshift({
      level: exam.level,
      score: correct,
      total: qs.length,
      date: new Date().toLocaleDateString("th-TH")
    });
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
      ${qs.map((q, idx) => renderExerciseCard(q, idx, exam.id, exam.exState, true)).join("")}
    </div>
  `;
}

export function handleExamClick(e, { render }) {
  if (e.target.closest("#new-exam-btn")) {
    startNewMockExam();
    render();
    return true;
  }
  if (!state.exam) return false;
  return handleExerciseClick(e, {
    exList: state.exam.questions,
    exSt: state.exam.exState,
    scopeId: state.exam.id,
    render
  });
}
