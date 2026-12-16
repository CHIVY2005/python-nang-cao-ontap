import { reviewFlashcard } from "../api.js";
import { escapeHtml, renderNumberedCode, renderSlideRefBadge } from "../app.js";

const localUi = {
  topic: "all",
  tag: "all",
  mode: "due",
  index: 0,
  flipped: false,
};

const TAG_LABEL = {
  trap: "Bẫy thi giấy",
  core: "Kiến thức lõi",
  syntax: "Cú pháp viết tay",
};

export function renderFlashcards(container, ctx) {
  const { state, refreshProgress, showToast } = ctx;
  if (state.focusTopic) {
    localUi.topic = state.focusTopic;
    localUi.mode = "all";
    localUi.index = 0;
    localUi.flipped = false;
    state.focusTopic = null;
  }

  const allCards = state.content.flashcards;
  const srsMap = state.progress.flashcards || {};
  const nowIso = new Date().toISOString();

  const filtered = allCards.filter((c) => {
    if (localUi.topic !== "all" && c.topic !== localUi.topic) return false;
    if (localUi.tag !== "all" && c.tag !== localUi.tag) return false;
    if (localUi.mode === "due") {
      const rec = srsMap[c.id];
      if (rec && rec.due_at > nowIso) return false;
    }
    return true;
  });

  if (localUi.index >= filtered.length) localUi.index = 0;
  const card = filtered[localUi.index] || null;
  const srs = card ? srsMap[card.id] : null;

  container.innerHTML = `
    <div class="card">
      <div class="toolbar" style="justify-content: space-between;">
        <div class="toolbar" style="margin:0;">
          <label>Chương:
            <select id="fc-topic">
              <option value="all">Tất cả (Ch.1–8)</option>
              ${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="ch${n}" ${localUi.topic === `ch${n}` ? "selected" : ""}>Chương ${n}</option>`).join("")}
            </select>
          </label>
          <label>Nhãn:
            <select id="fc-tag">
              <option value="all" ${localUi.tag === "all" ? "selected" : ""}>Tất cả</option>
              <option value="trap" ${localUi.tag === "trap" ? "selected" : ""}>Bẫy thi giấy</option>
              <option value="core" ${localUi.tag === "core" ? "selected" : ""}>Kiến thức lõi</option>
              <option value="syntax" ${localUi.tag === "syntax" ? "selected" : ""}>Cú pháp viết tay</option>
            </select>
          </label>
          <label>Chế độ:
            <select id="fc-mode">
              <option value="due" ${localUi.mode === "due" ? "selected" : ""}>Cần ôn hôm nay (SRS)</option>
              <option value="all" ${localUi.mode === "all" ? "selected" : ""}>Tất cả thẻ</option>
            </select>
          </label>
        </div>
        <span class="pill pill-accent">${filtered.length ? `Thẻ ${localUi.index + 1} / ${filtered.length}` : "0 thẻ"}</span>
      </div>
    </div>

    ${
      card
        ? `
      <div class="flashcard-box" id="fc-card-box">
        <div>
          <div class="toolbar" style="justify-content: space-between;">
            <div>
              <span class="pill pill-accent">${escapeHtml(card.topic.toUpperCase())}</span>
              <span class="pill ${card.tag === "trap" ? "pill-danger" : card.tag === "syntax" ? "pill-warn" : "pill-success"}">${TAG_LABEL[card.tag] || card.tag}</span>
              ${srs ? `<span class="pill pill-muted">Ôn ${srs.reps} lần · chu kỳ ${srs.interval_days}d</span>` : `<span class="pill pill-muted">Thẻ mới</span>`}
            </div>
            <div>${renderSlideRefBadge(card.source_file, card.source_page)}</div>
          </div>
          <div class="flashcard-front">${escapeHtml(card.front)}</div>
          ${
            localUi.flipped
              ? `
            <div class="flashcard-back">
              <p style="margin-top:0;">${escapeHtml(card.back)}</p>
              ${card.code_example ? renderNumberedCode(card.code_example) : ""}
            </div>
          `
              : `<p class="muted">Nhấp vào thẻ hoặc bấm "Lật đáp án" để kiểm tra trí nhớ trước khi xem.</p>`
          }
        </div>
        <div class="toolbar" style="margin-top: 14px; margin-bottom: 0; justify-content: space-between;">
          <div class="toolbar" style="margin:0;">
            <button type="button" id="fc-prev" class="btn btn-secondary btn-sm">← Trước</button>
            <button type="button" id="fc-flip" class="btn btn-primary">${localUi.flipped ? "Ẩn đáp án" : "Lật đáp án"}</button>
            <button type="button" id="fc-next" class="btn btn-secondary btn-sm">Sau →</button>
          </div>
          <div class="toolbar" style="margin:0;">
            <button type="button" class="btn btn-danger fc-rate" data-rating="again">Quên (ôn lại sớm)</button>
            <button type="button" class="btn btn-warn fc-rate" data-rating="hard">Khó</button>
            <button type="button" class="btn btn-success fc-rate" data-rating="good">Nhớ chắc</button>
          </div>
        </div>
      </div>
    `
        : `
      <div class="card">
        <h3>Không còn thẻ nào đến hạn ở bộ lọc này!</h3>
        <p class="muted">Chuyển sang chế độ "Tất cả thẻ" để xem lại toàn bộ hoặc đổi Chương khác.</p>
        <button type="button" id="fc-show-all" class="btn btn-primary">Hiện tất cả thẻ</button>
      </div>
    `
    }
  `;

  document.getElementById("fc-topic").addEventListener("change", (e) => {
    localUi.topic = e.target.value;
    localUi.index = 0;
    localUi.flipped = false;
    renderFlashcards(container, ctx);
  });

  document.getElementById("fc-tag").addEventListener("change", (e) => {
    localUi.tag = e.target.value;
    localUi.index = 0;
    localUi.flipped = false;
    renderFlashcards(container, ctx);
  });

  document.getElementById("fc-mode").addEventListener("change", (e) => {
    localUi.mode = e.target.value;
    localUi.index = 0;
    localUi.flipped = false;
    renderFlashcards(container, ctx);
  });

  const showAllBtn = document.getElementById("fc-show-all");
  if (showAllBtn) {
    showAllBtn.addEventListener("click", () => {
      localUi.mode = "all";
      localUi.index = 0;
      renderFlashcards(container, ctx);
    });
  }

  if (!card) return;

  document.getElementById("fc-flip").addEventListener("click", (e) => {
    e.stopPropagation();
    localUi.flipped = !localUi.flipped;
    renderFlashcards(container, ctx);
  });

  document.getElementById("fc-card-box").addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    localUi.flipped = !localUi.flipped;
    renderFlashcards(container, ctx);
  });

  document.getElementById("fc-prev").addEventListener("click", (e) => {
    e.stopPropagation();
    localUi.index = (localUi.index - 1 + filtered.length) % filtered.length;
    localUi.flipped = false;
    renderFlashcards(container, ctx);
  });

  document.getElementById("fc-next").addEventListener("click", (e) => {
    e.stopPropagation();
    localUi.index = (localUi.index + 1) % filtered.length;
    localUi.flipped = false;
    renderFlashcards(container, ctx);
  });

  container.querySelectorAll(".fc-rate").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const rating = btn.dataset.rating;
      const res = await reviewFlashcard(card.id, rating);
      await refreshProgress();
      showToast(`Đã lưu SRS (${rating}) — hẹn lại sau ${res.interval_days} ngày`);
      if (localUi.mode === "all") {
        localUi.index = (localUi.index + 1) % Math.max(1, filtered.length);
      }
      localUi.flipped = false;
      renderFlashcards(container, ctx);
    });
  });
}
