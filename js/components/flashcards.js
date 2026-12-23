import { esc } from "../utils.js";

// Shared flashcard deck ordering, filtering, wrap-around navigation, and card UI renderer.

export function buildFlashcardDeck(items, { orderIds = null, getKey, onlyUnknown = false, isKnown } = {}) {
  let deck = [...items];
  if (orderIds && orderIds.length && getKey) {
    const byKey = new Map(items.map((it) => [getKey(it), it]));
    const ordered = orderIds.map((k) => byKey.get(k)).filter(Boolean);
    const seen = new Set(orderIds);
    const missing = items.filter((it) => !seen.has(getKey(it)));
    deck = ordered.concat(missing);
  }
  if (onlyUnknown && isKnown) {
    deck = deck.filter((it) => !isKnown(it));
  }
  return deck;
}

export function stepDeckIndex(currentIdx, delta, deckLength) {
  const len = deckLength || 1;
  return (Math.min(Math.max(0, currentIdx), len - 1) + delta + len) % len;
}

export function advanceAfterMaster(currentIdx, newDeckLength, onlyUnknown) {
  const len = newDeckLength || 1;
  return onlyUnknown ? Math.min(Math.max(0, currentIdx), len - 1) : (currentIdx + 1) % len;
}

export function renderFlashcardPanel({
  badgeText,
  onlyUnknown,
  filterAttr,
  filterOnLabel,
  filterOffLabel,
  shuffleAttr,
  shuffleLabel,
  flipAttr,
  cardId = "",
  topBadgeHtml,
  frontZh,
  zhStyle = "",
  flipped,
  backHtml,
  promptText,
  navAttr,
  prevLabel,
  nextLabel,
  speakText,
  speakLabel,
  masterAttr,
  masterValue,
  isMastered,
  masteredLabel,
  unmasteredLabel
}) {
  return `
    <div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
        <span class="badge badge-neutral">${badgeText}</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-sm ${onlyUnknown ? "btn-primary" : ""}" ${filterAttr}="${onlyUnknown ? "all" : "unknown"}" type="button">
            ${onlyUnknown ? filterOnLabel : filterOffLabel}
          </button>
          <button class="btn btn-sm" ${shuffleAttr}="1" type="button">${shuffleLabel}</button>
        </div>
      </div>
      <div class="flashcard-stage">
        <div class="flashcard" ${cardId ? `id="${cardId}"` : ""} ${flipAttr}="1">
          ${topBadgeHtml}
          <div class="flashcard-zh"${zhStyle ? ` style="${zhStyle}"` : ""}>${esc(frontZh)}</div>
          ${flipped ? backHtml : `<div style="font-size:13px;color:var(--text-muted);margin-top:8px;">${promptText}</div>`}
        </div>
        <div class="flashcard-controls">
          <button class="btn" ${navAttr}="-1" type="button">${prevLabel}</button>
          <button class="btn" data-speak="${esc(speakText)}" type="button">${speakLabel}</button>
          <button class="btn ${isMastered ? "btn-jade" : ""}" ${masterAttr}="${esc(masterValue)}" type="button">
            ${isMastered ? masteredLabel : unmasteredLabel}
          </button>
          <button class="btn btn-primary" ${navAttr}="1" type="button">${nextLabel}</button>
        </div>
      </div>
    </div>
  `;
}
