import { state } from "./state.js";

let tzStrokes = [];
let tzCurrentStroke = null;

export function clearTianzigeStrokes() {
  tzStrokes = [];
  tzCurrentStroke = null;
}

export function renderTianzigePanel({
  titleHtml,
  headerRightHtml = "",
  rightBodyHtml,
  undoLabel = "↩ ย้อนกลับ",
  clearLabel = "🗑 ล้างกระดาน",
  guideHideLabel = "👁 ซ่อนลายน้ำ",
  guideShowLabel = "👁 แสดงลายน้ำ"
}) {
  return `
    <div class="card">
      <div class="card-header">
        ${titleHtml}
        ${headerRightHtml}
      </div>
      <div class="tianzige-panel">
        <div class="tianzige-wrap">
          <canvas id="tianzige-canvas" class="tianzige-canvas" width="480" height="480"></canvas>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
            <button class="btn btn-sm" id="tz-undo" type="button">${undoLabel}</button>
            <button class="btn btn-sm" id="tz-clear" type="button">${clearLabel}</button>
            <button class="btn btn-sm ${state.showWatermark ? "btn-primary" : ""}" id="tz-watermark" type="button">
              ${state.showWatermark ? guideHideLabel : guideShowLabel}
            </button>
          </div>
        </div>
        <div>${rightBodyHtml}</div>
      </div>
    </div>
  `;
}

export function initTianzigeBoard(onToggleWatermark) {
  const canvas = document.getElementById("tianzige-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext && canvas.getContext("2d");
  if (!ctx) return;
  const size = canvas.width;

  function getColors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      bg: cs.getPropertyValue("--bg-card").trim() || "#ffffff",
      grid: cs.getPropertyValue("--border-strong").trim() || "#d3c8b7",
      watermark: cs.getPropertyValue("--border-soft").trim() || "#e6dfd3",
      ink: cs.getPropertyValue("--text-main").trim() || "#1f1c18",
      red: cs.getPropertyValue("--accent-seal").trim() || "#b63a2e"
    };
  }

  function drawBoard() {
    const c = getColors();
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2);
    ctx.stroke();

    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(size, size);
    ctx.moveTo(size, 0); ctx.lineTo(0, size);
    ctx.stroke();
    ctx.restore();

    if (state.showWatermark && state.selectedChar) {
      ctx.save();
      ctx.fillStyle = c.watermark;
      ctx.font = `600 330px "Noto Serif SC", "Kaiti SC", "STKaiti", "Songti SC", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(state.selectedChar, size / 2, size / 2 + 12);
      ctx.restore();
    }

    tzStrokes.forEach((stroke) => {
      if (!stroke.pts.length) return;
      ctx.save();
      ctx.strokeStyle = stroke.color === "red" ? c.red : c.ink;
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(stroke.pts[0].x, stroke.pts[0].y);
      for (let i = 1; i < stroke.pts.length; i++) ctx.lineTo(stroke.pts[i].x, stroke.pts[i].y);
      ctx.stroke();
      ctx.restore();
    });
  }

  function getPos(evt) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (evt.clientX - rect.left) * (canvas.width / rect.width),
      y: (evt.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    tzCurrentStroke = { color: state.brushColor, pts: [getPos(e)] };
    tzStrokes.push(tzCurrentStroke);
    drawBoard();
  };
  canvas.onpointermove = (e) => {
    if (!tzCurrentStroke) return;
    tzCurrentStroke.pts.push(getPos(e));
    drawBoard();
  };
  canvas.onpointerup = () => { tzCurrentStroke = null; };
  canvas.onpointercancel = () => { tzCurrentStroke = null; };

  const undoBtn = document.getElementById("tz-undo");
  const clearBtn = document.getElementById("tz-clear");
  const wmBtn = document.getElementById("tz-watermark");
  if (undoBtn) undoBtn.onclick = () => { tzStrokes.pop(); drawBoard(); };
  if (clearBtn) clearBtn.onclick = () => { tzStrokes = []; drawBoard(); };
  if (wmBtn) wmBtn.onclick = () => { state.showWatermark = !state.showWatermark; if (onToggleWatermark) onToggleWatermark(); };

  drawBoard();
}
