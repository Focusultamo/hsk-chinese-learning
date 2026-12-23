import { RADICAL_CATS } from "../config.js";
import { state, saveProgress, isSavedInNotebook } from "../state.js";
import { esc, stripTones, renderPinyin, shuffle, tallyChecked } from "../utils.js";
import { stopSpeech, speakZh, speakCompare } from "../speech.js";
import { clearTianzigeStrokes } from "../tianzige.js";

const LETTERS = ["A", "B", "C", "D"];

function getAllPhoneticEntries() {
  const out = [];
  ((state.components && state.components.phonetics) || []).forEach((fam) => {
    (fam.members || []).forEach((m, mIdx) => out.push({ fam, m, mIdx }));
  });
  return out;
}

function findPhoneticMatchForRadical(rad) {
  if (!rad || !state.components) return null;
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

function startCompPairQuiz() {
  const allEntries = getAllPhoneticEntries();
  if (!allEntries.length) return;
  const pool = shuffle(allEntries).slice(0, 10);

  const uniqueRadMap = new Map();
  allEntries.forEach(({ m }) => {
    if (!uniqueRadMap.has(m.radical)) {
      uniqueRadMap.set(m.radical, { radical: m.radical, radEn: m.radEn, radTh: m.radTh });
    }
  });
  const uniqueRads = Array.from(uniqueRadMap.values());

  const questions = pool.map(({ fam, m }, idx) => {
    if (idx % 2 === 0) {
      const sameFamily = shuffle(fam.members.filter((x) => x.char !== m.char));
      const others = shuffle(
        allEntries.map((e) => e.m).filter((x) => x.char !== m.char && !sameFamily.some((s) => s.char === x.char))
      );
      const options = shuffle([m, ...sameFamily.concat(others).slice(0, 3)]);
      return { qType: "build", fam, target: m, options, answerIdx: options.findIndex((o) => o.char === m.char) };
    }
    const distractors = shuffle(uniqueRads.filter((r) => r.radical !== m.radical)).slice(0, 3);
    const correctRad = { radical: m.radical, radEn: m.radEn, radTh: m.radTh };
    const options = shuffle([correctRad, ...distractors]);
    return { qType: "radical", fam, target: m, options, answerIdx: options.findIndex((o) => o.radical === m.radical) };
  });

  state.compQuiz = { questions, answers: {}, checked: {} };
}

function startPinyinQuiz() {
  const bank = (state.components && state.components.pinyinPicker) || [];
  if (!bank.length) return;
  const shuffled = shuffle(bank);
  const items = state.pinyinQuizScope === "all" ? shuffled : shuffled.slice(0, 10);
  state.pinyinQuiz = { scope: state.pinyinQuizScope, items, answers: {}, checked: {} };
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
        ${phMatch ? `<button class="btn btn-sm" data-open-ph="${esc(phMatch.famId)}:${phMatch.mIdx}" type="button">🔊 See ${esc(phMatch.char)} in Swap Lab →</button>` : ""}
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
  const inCore600 = (state.core600 || []).find((c) => c.char === mem.char);

  const familyStripHtml = `
    <div class="card" style="padding:14px 16px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <span style="font-size:13px;font-weight:700;color:var(--text-muted);">
          Choose a Phonetic Base (${phonetics.length} Families · ${getAllPhoneticEntries().length} Unlocked Characters):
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
          ${inCore600 ? `<button class="btn btn-sm" data-jump-write-c600="${inCore600.rank}" type="button">✍️ Write in 田字格</button>` : ""}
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
    const { answered, correct } = tallyChecked(qz.questions.length, qz.checked);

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
                        <span class="option-key">${LETTERS[oIdx]}</span>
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

  if (!state.pinyinQuiz || state.pinyinQuiz.scope !== state.pinyinQuizScope) startPinyinQuiz();
  const pq = state.pinyinQuiz;
  if (!pq) return modeBarHtml;
  const { answered, correct } = tallyChecked(pq.items.length, pq.checked);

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

export function renderRadicalsView(root) {
  if (!state.components) {
    root.innerHTML = `<div class="fullpage-container"><div class="card loading-card">กำลังโหลดข้อมูลรากศัพท์และตระกูลเสียง形声字...</div></div>`;
    return;
  }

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

  root.innerHTML = `<div class="fullpage-container">${heroHtml}${tabsHtml}${bodyHtml}</div>`;
}

export function handleRadicalsClick(e, { render, switchMode }) {
  const speakCmp = e.target.closest("[data-speak-compare]");
  if (speakCmp) {
    const [bChar, cChar] = speakCmp.dataset.speakCompare.split(":");
    speakCompare(bChar, cChar);
    return true;
  }

  const radTabBtn = e.target.closest("[data-rad-tab]");
  if (radTabBtn) { stopSpeech(); state.radTab = radTabBtn.dataset.radTab; render(); return true; }

  const radJump = e.target.closest("[data-rad-jump]");
  if (radJump) {
    stopSpeech();
    const target = radJump.dataset.radJump;
    if (target === "phonetics") { state.radTab = "phonetics"; state.phSelectedId = "ph-qing"; state.phSelectedMemberIdx = 0; }
    else if (target === "pinyin") { state.radTab = "quiz"; state.compQuizMode = "pinyin"; }
    else if (target === "pairs") { state.radTab = "quiz"; state.compQuizMode = "pairs"; }
    render();
    return true;
  }

  const radCatBtn = e.target.closest("[data-rad-cat]");
  if (radCatBtn) {
    state.radCat = radCatBtn.dataset.radCat;
    const all = (state.components && state.components.radicals) || [];
    const list = state.radCat === "all" ? all : all.filter((r) => r.cat === state.radCat);
    if (list.length) state.radSelectedId = list[0].id;
    render();
    return true;
  }

  const radFilterBtn = e.target.closest("[data-rad-filter]");
  if (radFilterBtn) { state.radFilter = radFilterBtn.dataset.radFilter; render(); return true; }

  const radPickBtn = e.target.closest("[data-rad-pick]");
  if (radPickBtn) { state.radSelectedId = radPickBtn.dataset.radPick; render(); return true; }

  const radMasterBtn = e.target.closest("[data-rad-master]");
  if (radMasterBtn) {
    const id = radMasterBtn.dataset.radMaster;
    state.progress.masteredRadicals[id] = !state.progress.masteredRadicals[id];
    saveProgress();
    render();
    return true;
  }

  const openPhBtn = e.target.closest("[data-open-ph]");
  if (openPhBtn) {
    const [famId, idxStr] = openPhBtn.dataset.openPh.split(":");
    state.radTab = "phonetics";
    state.phSelectedId = famId;
    state.phSelectedMemberIdx = parseInt(idxStr, 10) || 0;
    render();
    return true;
  }

  const phFamBtn = e.target.closest("[data-ph-family]");
  if (phFamBtn) { state.phSelectedId = phFamBtn.dataset.phFamily; state.phSelectedMemberIdx = 0; render(); return true; }

  const phMemBtn = e.target.closest("[data-ph-member]");
  if (phMemBtn) {
    state.phSelectedMemberIdx = parseInt(phMemBtn.dataset.phMember, 10) || 0;
    const fam = ((state.components && state.components.phonetics) || []).find((f) => f.id === state.phSelectedId);
    const mem = fam && fam.members[state.phSelectedMemberIdx];
    if (mem) speakZh(mem.char, state.audioSpeed);
    render();
    return true;
  }

  const phMasterBtn = e.target.closest("[data-ph-master]");
  if (phMasterBtn) {
    const ch = phMasterBtn.dataset.phMaster;
    state.progress.masteredPhonetics[ch] = !state.progress.masteredPhonetics[ch];
    saveProgress();
    render();
    return true;
  }

  const jumpWriteC600 = e.target.closest("[data-jump-write-c600]");
  if (jumpWriteC600) {
    const rk = parseInt(jumpWriteC600.dataset.jumpWriteC600, 10) || 1;
    state.core600Set = Math.min(12, Math.max(1, Math.ceil(rk / 50)));
    state.core600SelectedRank = rk;
    state.core600View = "write";
    clearTianzigeStrokes();
    switchMode("core600");
    window.scrollTo({ top: 0, behavior: "smooth" });
    return true;
  }

  const cqModeBtn = e.target.closest("[data-cq-mode]");
  if (cqModeBtn) { state.compQuizMode = cqModeBtn.dataset.cqMode; render(); return true; }

  const cqNewBtn = e.target.closest("[data-cq-new]");
  if (cqNewBtn) {
    if (cqNewBtn.dataset.cqNew === "pairs") startCompPairQuiz();
    else startPinyinQuiz();
    render();
    return true;
  }

  const pyScopeBtn = e.target.closest("[data-py-scope]");
  if (pyScopeBtn) { state.pinyinQuizScope = pyScopeBtn.dataset.pyScope; startPinyinQuiz(); render(); return true; }

  const cqOptBtn = e.target.closest("[data-cq-opt]");
  if (cqOptBtn && state.compQuiz) {
    const [qIdx, oIdx] = cqOptBtn.dataset.cqOpt.split(":").map(Number);
    state.compQuiz.answers[qIdx] = oIdx;
    state.compQuiz.checked[qIdx] = oIdx === state.compQuiz.questions[qIdx].answerIdx;
    render();
    return true;
  }

  const pyOptBtn = e.target.closest("[data-py-opt]");
  if (pyOptBtn && state.pinyinQuiz) {
    const [qIdx, oIdx] = pyOptBtn.dataset.pyOpt.split(":").map(Number);
    state.pinyinQuiz.answers[qIdx] = oIdx;
    state.pinyinQuiz.checked[qIdx] = oIdx === state.pinyinQuiz.items[qIdx].answer;
    render();
    return true;
  }

  return false;
}
