import { DOUYIN_DEMO_CLIPS } from "../config.js";
import { state, saveProgress } from "../state.js";
import { esc, renderPinyin, downloadBlob, readFileText } from "../utils.js";
import { stepDeckIndex } from "../components/flashcards.js";

function findHSKMatchesInText(zhText) {
  const index = state.vocabIndex;
  if (!zhText || !index || !index.length) return [];
  const matches = [];
  const seen = new Set();
  for (let i = 0; i < index.length; i++) {
    const entry = index[i];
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
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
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
        ? raw.keywords.filter((k) => k && k.zh).map((k) => ({ zh: String(k.zh), pinyin: String(k.pinyin || ""), en: String(k.en || "") }))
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

export function checkUrlImportHash() {
  const hash = window.location.hash || "";
  const prefix = "#import=";
  if (!hash.startsWith(prefix)) return false;
  const encoded = hash.slice(prefix.length).trim();
  if (!encoded) return false;

  try {
    const parsed = JSON.parse(decodeBase64UrlUTF8(encoded));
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

export function renderSavedClipsView(root) {
  const all = state.progress.savedClips || [];
  const filtered = getFilteredSavedClips();
  const masteredCount = all.filter((x) => x.mastered).length;

  let bodyHtml = "";
  if (state.savedView === "flashcard") {
    if (!filtered.length) {
      bodyHtml = `<div style="text-align:center;padding:36px;color:var(--text-muted);">ยังไม่มีซับหรือคำศัพท์สำหรับทบทวนด้วยบัตรคำ</div>`;
    } else {
      const idx = Math.max(0, Math.min(state.savedFcIdx, filtered.length - 1));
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
                          .map((kw) => `<span class="saved-kw-chip" title="คำศัพท์เด่นจากคลิป"><strong>${esc(kw.zh)}</strong> ${kw.pinyin ? `<span>${esc(kw.pinyin)}</span>` : ""} · ${esc(kw.en)}</span>`)
                          .join("")}
                        ${hskMatches
                          .map((m) => `<button class="saved-hsk-chip" data-jump-lesson="${esc(m.lessonId)}" type="button" title="พบใน HSK ${m.level} บทที่ ${m.lessonNum}: ${esc(m.th)}">${esc(m.zh)} · HSK ${m.level}</button>`)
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

export function handleSavedClipsClick(e, { render }) {
  const savedViewBtn = e.target.closest("[data-saved-view]");
  if (savedViewBtn) { state.savedView = savedViewBtn.dataset.savedView; state.savedFcIdx = 0; state.savedFcFlipped = false; render(); return true; }

  const savedFilterBtn = e.target.closest("[data-saved-filter]");
  if (savedFilterBtn) { state.savedFilter = savedFilterBtn.dataset.savedFilter; state.savedFcIdx = 0; state.savedFcFlipped = false; render(); return true; }

  if (e.target.closest("[data-saved-toggle-add]")) { state.savedShowAdd = !state.savedShowAdd; state.savedShowPaste = false; render(); return true; }
  if (e.target.closest("[data-saved-toggle-paste]")) { state.savedShowPaste = !state.savedShowPaste; state.savedShowAdd = false; render(); return true; }
  if (e.target.closest("[data-saved-dismiss-banner]")) { state.savedBannerMsg = ""; render(); return true; }

  if (e.target.closest("[data-saved-export]")) {
    const payload = { version: 1, exportedAt: new Date().toISOString(), app: "HSK-Studio-Web", items: state.progress.savedClips || [] };
    downloadBlob("hsk_douyin_saved.json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
    return true;
  }

  if (e.target.closest("[data-saved-apply-paste]")) {
    const ta = document.getElementById("saved-paste-input");
    if (ta && ta.value.trim()) importSavedClipsFromText(ta.value.trim());
    render();
    return true;
  }

  if (e.target.closest("[data-saved-load-demo]")) {
    mergeSavedClips(DOUYIN_DEMO_CLIPS);
    state.savedBannerMsg = "โหลดตัวอย่างประโยคจาก Douyin เรียบร้อยแล้ว ลองคลิกแท็ก HSK หรือกดโหมดบัตรคำได้เลย!";
    render();
    return true;
  }

  const savedMasterBtn = e.target.closest("[data-saved-master]");
  if (savedMasterBtn) {
    const item = (state.progress.savedClips || []).find((x) => x.id === savedMasterBtn.dataset.savedMaster);
    if (item) { item.mastered = !item.mastered; saveProgress(); }
    render();
    return true;
  }

  const savedDelBtn = e.target.closest("[data-saved-delete]");
  if (savedDelBtn) {
    state.progress.savedClips = (state.progress.savedClips || []).filter((x) => x.id !== savedDelBtn.dataset.savedDelete);
    saveProgress();
    render();
    return true;
  }

  if (e.target.closest("[data-saved-fc-flip]")) { state.savedFcFlipped = !state.savedFcFlipped; render(); return true; }

  const savedFcNav = e.target.closest("[data-saved-fc-nav]");
  if (savedFcNav) {
    const len = getFilteredSavedClips().length;
    state.savedFcIdx = stepDeckIndex(state.savedFcIdx, parseInt(savedFcNav.dataset.savedFcNav, 10), len);
    state.savedFcFlipped = false;
    render();
    return true;
  }

  return false;
}

export function handleSavedClipsChange(e, { render }) {
  if (e.target.id === "saved-import-file") {
    const file = e.target.files && e.target.files[0];
    if (file) {
      readFileText(file, (text) => { importSavedClipsFromText(text); render(); });
    }
    e.target.value = "";
    return true;
  }
  return false;
}

export function handleSavedClipsSubmit(e, { render }) {
  if (e.target.id !== "saved-add-form") return false;
  e.preventDefault();
  const zh = (document.getElementById("saved-add-zh")?.value || "").trim();
  if (!zh) return true;
  mergeSavedClips([
    {
      zh,
      pinyin: (document.getElementById("saved-add-py")?.value || "").trim(),
      en: (document.getElementById("saved-add-en")?.value || "").trim(),
      note: (document.getElementById("saved-add-note")?.value || "").trim(),
      kind: document.getElementById("saved-add-kind")?.value || "sentence",
      source: (document.getElementById("saved-add-source")?.value || "Douyin").trim()
    }
  ]);
  state.savedShowAdd = false;
  state.savedBannerMsg = `บันทึก "${zh}" เข้าคลังแล้ว`;
  render();
  return true;
}
