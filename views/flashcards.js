import { reviewFlashcard } from "../api.js?v=20261223b";
import { EXAM_TOPICS, escapeHtml, getTopicMeta, renderNumberedCode, renderSlideRefBadge } from "../app.js?v=20261223b";

const localUi = {
  topic: "all",
  tag: "practical",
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
  const { state, navigate, refreshProgress, showToast } = ctx;
  if (state.focusTopic) {
    localUi.topic = state.focusTopic;
    localUi.mode = "all";
    localUi.tag = "practical";
    localUi.index = 0;
    localUi.flipped = false;
    state.focusTopic = null;
  }

  const allCards = state.content.flashcards;
  const srsMap = state.progress.flashcards || {};
  const nowIso = new Date().toISOString();

  const filtered = allCards.filter((c) => {
    if (localUi.topic !== "all" && c.topic !== localUi.topic) return false;
    if (localUi.tag === "practical") {
      if (c.tag !== "trap" && c.tag !== "syntax") return false;
    } else if (localUi.tag !== "all" && c.tag !== localUi.tag) {
      return false;
    }
    if (localUi.mode === "due") {
      const rec = srsMap[c.id];
      if (rec && rec.due_at > nowIso) return false;
    }
    return true;
  });

  if (localUi.index >= filtered.length) localUi.index = 0;
  const card = filtered[localUi.index] || null;
  const srs = card ? srsMap[card.id] : null;
  const tpMeta = card ? getTopicMeta(card.topic) : null;
  const activeTopicForJump = localUi.topic !== "all" ? localUi.topic : card ? card.topic : null;

  container.innerHTML = `
    <div class="card">
      <div class="toolbar" style="justify-content: space-between;">
        <div class="toolbar" style="margin:0;">
          <label>Chủ đề ôn tập:
            <select id="fc-topic">
              <option value="all">Tất cả (8 chủ đề · ${allCards.length} thẻ)</option>
              ${EXAM_TOPICS.map((tp) => `<option value="${tp.id}" ${localUi.topic === tp.id ? "selected" : ""}>${escapeHtml(tp.short)}</option>`).join("")}
            </select>
          </label>
          <label>Nhóm thẻ:
            <select id="fc-tag">
              <option value="practical" ${localUi.tag === "practical" ? "selected" : ""}>Thực chiến (Bẫy + Cú pháp)</option>
              <option value="trap" ${localUi.tag === "trap" ? "selected" : ""}>Chỉ Bẫy thi giấy</option>
              <option value="syntax" ${localUi.tag === "syntax" ? "selected" : ""}>Chỉ Cú pháp viết tay</option>
              <option value="core" ${localUi.tag === "core" ? "selected" : ""}>Kiến thức lõi</option>
              <option value="all" ${localUi.tag === "all" ? "selected" : ""}>Tất cả nhãn (${allCards.length})</option>
            </select>
          </label>
          <label>Chế độ SRS:
            <select id="fc-mode">
              <option value="due" ${localUi.mode === "due" ? "selected" : ""}>Cần ôn hôm nay</option>
              <option value="all" ${localUi.mode === "all" ? "selected" : ""}>Tất cả thẻ</option>
            </select>
          </label>
        </div>
        <div class="toolbar" style="margin:0;">
          ${
            activeTopicForJump
              ? `<button type="button" id="fc-to-quiz" class="btn btn-secondary btn-sm">Trắc nghiệm ${escapeHtml(getTopicMeta(activeTopicForJump).short)}</button>
                 <button type="button" id="fc-to-debug" class="btn btn-secondary btn-sm">Tìm lỗi ${escapeHtml(getTopicMeta(activeTopicForJump).short)}</button>`
              : ""
          }
          <span class="pill pill-accent">${filtered.length ? `Thẻ ${localUi.index + 1} / ${filtered.length}` : "0 thẻ"}</span>
        </div>
      </div>
    </div>

    ${
      card
        ? `
      <div class="flashcard-box" id="fc-card-box">
        <div>
          <div class="toolbar" style="justify-content: space-between;">
            <div>
              <span class="pill pill-accent">${escapeHtml(tpMeta.short)}</span>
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
              : `<p class="muted">Nhấp vào thẻ hoặc bấm "Lật đáp án" để kiểm tra trí nhớ trước khi chuyển sang làm Trắc nghiệm / Code.</p>`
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
        <p class="muted">Bạn có thể chuyển sang "Tất cả thẻ", mở rộng nhóm thẻ sang "Tất cả nhãn", hoặc luyện ngay Trắc nghiệm / Tìm lỗi sai.</p>
        <div class="toolbar" style="margin-bottom:0;">
          <button type="button" id="fc-show-all" class="btn btn-primary">Hiện tất cả thẻ</button>
          <button type="button" id="fc-show-all-tags" class="btn btn-secondary">Mở cả Kiến thức lõi</button>
        </div>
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

  const toQuizBtn = document.getElementById("fc-to-quiz");
  if (toQuizBtn && activeTopicForJump) {
    toQuizBtn.addEventListener("click", () => navigate("quiz", { focusTopic: activeTopicForJump }));
  }
  const toDebugBtn = document.getElementById("fc-to-debug");
  if (toDebugBtn && activeTopicForJump) {
    toDebugBtn.addEventListener("click", () => navigate("debug", { focusTopic: activeTopicForJump }));
  }

  const showAllBtn = document.getElementById("fc-show-all");
  if (showAllBtn) {
    showAllBtn.addEventListener("click", () => {
      localUi.mode = "all";
      localUi.index = 0;
      renderFlashcards(container, ctx);
    });
  }
  const showAllTagsBtn = document.getElementById("fc-show-all-tags");
  if (showAllTagsBtn) {
    showAllTagsBtn.addEventListener("click", () => {
      localUi.mode = "all";
      localUi.tag = "all";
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
