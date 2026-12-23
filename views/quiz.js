import { gradeQuiz } from "../api.js?v=20261223b";
import {
  escapeHtml,
  formatDuration,
  formatInlineCode,
  getTopicMeta,
  renderNumberedCode,
  renderSlideRefBadge,
  renderTopicOptions,
} from "../app.js?v=20261223b";

const localUi = {
  topic: "all",
  mode: "practice", // "practice" | "timed"
  index: 0,
  resultsById: {},
  timedActive: false,
  timedQuestions: [],
  timedSelected: {},
  timedSubmitted: false,
  timedRemainingSec: 900,
  timedHandle: null,
};

const LETTERS = ["A", "B", "C", "D"];

function clearQuizTimer() {
  if (localUi.timedHandle) {
    clearInterval(localUi.timedHandle);
    localUi.timedHandle = null;
  }
}

function pickTimedQuestions(pool, count = 15) {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export function renderQuiz(container, ctx) {
  const { state, refreshProgress, showToast } = ctx;
  const items = state.content.quiz || [];
  clearQuizTimer();

  if (state.focusId && items.some((x) => x.id === state.focusId)) {
    const targetIdx = items.findIndex((x) => x.id === state.focusId);
    localUi.mode = "practice";
    localUi.timedActive = false;
    localUi.topic = "all";
    localUi.index = Math.max(0, targetIdx);
    delete localUi.resultsById[state.focusId];
    state.focusId = null;
    state.focusTopic = null;
  } else if (state.focusTopic) {
    localUi.mode = "practice";
    localUi.timedActive = false;
    localUi.topic = state.focusTopic;
    localUi.index = 0;
    state.focusTopic = null;
  }

  const wrongIds = new Set(
    (state.progress.wrong_queue || []).filter((w) => w.kind === "quiz").map((w) => w.question_id)
  );

  const filtered = items.filter((q) => {
    if (localUi.topic === "wrong") return wrongIds.has(q.id);
    if (localUi.topic !== "all" && q.topic !== localUi.topic) return false;
    return true;
  });

  if (localUi.index >= filtered.length) localUi.index = 0;

  if (localUi.mode === "timed") {
    const qList = localUi.timedQuestions;
    const submitTimedQuiz = async () => {
      if (localUi.timedSubmitted) return;
      clearQuizTimer();
      let correctCount = 0;
      for (const q of qList) {
        const picked = localUi.timedSelected[q.id];
        if (picked !== undefined) {
          const res = await gradeQuiz(q, picked, true);
          if (res.passed) correctCount += 1;
        }
      }
      localUi.timedSubmitted = true;
      await refreshProgress();
      showToast(`Hoàn thành đề nhanh: ${correctCount}/${qList.length} câu đúng!`);
      renderQuiz(container, ctx);
    };

    const timedBodyHtml = qList
      .map((q, idx) => {
        const chosen = localUi.timedSelected[q.id];
        const tp = getTopicMeta(q.topic);
        const optsHtml = q.options
          .map((opt, oIdx) => {
            let cls = "quiz-option";
            if (!localUi.timedSubmitted && chosen === oIdx) cls += " selected";
            if (localUi.timedSubmitted) {
              if (oIdx === q.correct_index) cls += " correct";
              else if (chosen === oIdx && chosen !== q.correct_index) cls += " wrong";
            }
            return `
              <button type="button" class="${cls} tq-opt-btn" data-qid="${escapeHtml(q.id)}" data-oidx="${oIdx}" ${localUi.timedSubmitted ? "disabled" : ""}>
                <span class="quiz-letter">${LETTERS[oIdx]}</span>
                <span>${formatInlineCode(opt)}</span>
              </button>
            `;
          })
          .join("");
        return `
          <div class="card">
            <div class="toolbar" style="justify-content:space-between; margin-bottom:6px;">
              <div>
                <strong>Câu ${idx + 1}/${qList.length}</strong>
                <span class="pill pill-accent">${escapeHtml(tp.short)}</span>
              </div>
              ${localUi.timedSubmitted ? renderSlideRefBadge(q.source_file, q.source_page) : ""}
            </div>
            <div style="margin:6px 0;">${formatInlineCode(q.question)}</div>
            ${q.code ? renderNumberedCode(q.code) : ""}
            <div class="quiz-options">${optsHtml}</div>
            ${
              localUi.timedSubmitted
                ? `<div class="muted" style="border-top:1px dashed var(--border); padding-top:8px;"><strong>Giải thích:</strong> ${formatInlineCode(q.explanation)}</div>`
                : ""
            }
          </div>
        `;
      })
      .join("");

    const correctTotal = localUi.timedSubmitted
      ? qList.filter((q) => localUi.timedSelected[q.id] === q.correct_index).length
      : 0;

    container.innerHTML = `
      <div class="card">
        <div class="toolbar" style="justify-content:space-between; margin:0;">
          <div>
            <strong>Thi Trắc Nghiệm Nhanh (${qList.length} câu)</strong>
            <div class="muted">Câu trả lời sai sẽ tự động vào Hàng đợi câu sai để ôn lại.</div>
          </div>
          <div class="toolbar" style="margin:0;">
            ${
              localUi.timedSubmitted
                ? `<span class="pill pill-success" style="font-size:0.95rem;">Kết quả: ${correctTotal}/${qList.length}</span>`
                : `<span id="qz-clock" class="stopwatch-pill" style="background:#0f172a; color:#fde047;">${formatDuration(localUi.timedRemainingSec)}</span>`
            }
            ${
              !localUi.timedSubmitted
                ? `<button type="button" id="qz-timed-submit" class="btn btn-success">Nộp bài Trắc nghiệm</button>`
                : `<button type="button" id="qz-timed-retry" class="btn btn-primary">Tạo đề mới</button>`
            }
            <button type="button" id="qz-exit-timed" class="btn btn-secondary">Quay lại Luyện từng câu</button>
          </div>
        </div>
      </div>
      ${timedBodyHtml}
    `;

    container.querySelectorAll(".tq-opt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (localUi.timedSubmitted) return;
        localUi.timedSelected[btn.dataset.qid] = Number(btn.dataset.oidx);
        renderQuiz(container, ctx);
      });
    });

    const subBtn = document.getElementById("qz-timed-submit");
    if (subBtn) subBtn.addEventListener("click", submitTimedQuiz);

    const retryBtn = document.getElementById("qz-timed-retry");
    if (retryBtn) {
      retryBtn.addEventListener("click", () => {
        const pool = localUi.topic === "all" || localUi.topic === "wrong" ? items : filtered;
        localUi.timedQuestions = pickTimedQuestions(pool.length ? pool : items, 15);
        localUi.timedSelected = {};
        localUi.timedSubmitted = false;
        localUi.timedRemainingSec = 900;
        renderQuiz(container, ctx);
      });
    }

    document.getElementById("qz-exit-timed").addEventListener("click", () => {
      clearQuizTimer();
      localUi.mode = "practice";
      renderQuiz(container, ctx);
    });

    if (!localUi.timedSubmitted) {
      localUi.timedHandle = setInterval(() => {
        const clk = document.getElementById("qz-clock");
        if (!clk) {
          clearQuizTimer();
          return;
        }
        localUi.timedRemainingSec -= 1;
        clk.textContent = formatDuration(Math.max(0, localUi.timedRemainingSec));
        if (localUi.timedRemainingSec <= 0) {
          submitTimedQuiz();
        }
      }, 1000);
    }
    return;
  }

  const current = filtered[localUi.index] || null;
  const currentRes = current ? localUi.resultsById[current.id] : null;
  const tp = current ? getTopicMeta(current.topic) : null;

  const optsHtml = current
    ? current.options
        .map((opt, idx) => {
          let cls = "quiz-option";
          if (currentRes) {
            if (idx === currentRes.correct_index) cls += " correct";
            else if (idx === currentRes.selected_index && !currentRes.passed) cls += " wrong";
          }
          return `
            <button type="button" class="${cls} qz-choice-btn" data-oidx="${idx}" ${currentRes ? "disabled" : ""}>
              <span class="quiz-letter">${LETTERS[idx]}</span>
              <span>${formatInlineCode(opt)}</span>
            </button>
          `;
        })
        .join("")
    : "";

  container.innerHTML = `
    <div class="card">
      <div class="toolbar" style="justify-content:space-between; margin:0;">
        <div class="toolbar" style="margin:0;">
          <label>Chủ đề:
            <select id="qz-topic">
              ${renderTopicOptions(localUi.topic, items, wrongIds.size, "Tất cả chủ đề")}
            </select>
          </label>
          <button type="button" id="qz-start-timed" class="btn btn-primary btn-sm">Thi nhanh 15 câu (15 phút)</button>
        </div>
        <span class="pill pill-accent">${filtered.length ? `Câu ${localUi.index + 1} / ${filtered.length}` : "0 câu"}</span>
      </div>
    </div>

    ${
      current
        ? `
      <div class="card">
        <div class="toolbar" style="justify-content:space-between; margin-bottom:8px;">
          <div>
            <span class="pill pill-accent">${escapeHtml(tp.short)}</span>
            <span class="pill pill-muted">${escapeHtml(current.difficulty)}</span>
            ${wrongIds.has(current.id) ? `<span class="pill pill-danger">Đang trong câu sai</span>` : ""}
          </div>
          <div>${renderSlideRefBadge(current.source_file, current.source_page)}</div>
        </div>
        <div style="font-size:1.05rem; font-weight:600; margin:8px 0;">${formatInlineCode(current.question)}</div>
        ${current.code ? renderNumberedCode(current.code) : ""}
        <div class="quiz-options">${optsHtml}</div>
        ${
          currentRes
            ? `
          <div class="card" style="margin:10px 0 0; border-color:${currentRes.passed ? "var(--success)" : "var(--danger)"}; background:${currentRes.passed ? "#f0fdf4" : "#fef2f2"};">
            <strong>${currentRes.passed ? "Chính xác!" : `Chưa đúng — Đáp án đúng là ${LETTERS[currentRes.correct_index]}`}</strong>
            <p style="margin:6px 0 0;">${formatInlineCode(currentRes.explanation)}</p>
          </div>
        `
            : `<p class="muted" style="margin:6px 0 0;">Chọn một đáp án A/B/C/D để kiểm tra ngay.</p>`
        }
        <div class="toolbar" style="justify-content:space-between; margin:14px 0 0;">
          <div class="toolbar" style="margin:0;">
            <button type="button" id="qz-prev" class="btn btn-secondary btn-sm" ${filtered.length <= 1 ? "disabled" : ""}>← Câu trước</button>
            <button type="button" id="qz-next" class="btn btn-primary btn-sm" ${filtered.length <= 1 ? "disabled" : ""}>Câu tiếp →</button>
          </div>
          ${currentRes ? `<button type="button" id="qz-retry" class="btn btn-secondary btn-sm">Làm lại câu này</button>` : ""}
        </div>
      </div>
    `
        : `<div class="card"><p class="muted">Không có câu trắc nghiệm nào trong bộ lọc này.</p></div>`
    }
  `;

  document.getElementById("qz-topic").addEventListener("change", (e) => {
    localUi.topic = e.target.value;
    localUi.index = 0;
    renderQuiz(container, ctx);
  });

  document.getElementById("qz-start-timed").addEventListener("click", () => {
    const pool = localUi.topic === "all" || localUi.topic === "wrong" ? items : filtered;
    localUi.mode = "timed";
    localUi.timedQuestions = pickTimedQuestions(pool.length ? pool : items, 15);
    localUi.timedSelected = {};
    localUi.timedSubmitted = false;
    localUi.timedRemainingSec = 900;
    renderQuiz(container, ctx);
  });

  if (!current) return;

  container.querySelectorAll(".qz-choice-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.dataset.oidx);
      const res = await gradeQuiz(current, idx, true);
      localUi.resultsById[current.id] = res;
      await refreshProgress();
      showToast(res.passed ? "Đúng!" : "Sai rồi — đã lưu vào Hàng đợi câu sai.");
      renderQuiz(container, ctx);
    });
  });

  document.getElementById("qz-prev").addEventListener("click", () => {
    localUi.index = (localUi.index - 1 + filtered.length) % filtered.length;
    renderQuiz(container, ctx);
  });
  document.getElementById("qz-next").addEventListener("click", () => {
    localUi.index = (localUi.index + 1) % filtered.length;
    renderQuiz(container, ctx);
  });

  const retryBtn = document.getElementById("qz-retry");
  if (retryBtn) {
    retryBtn.addEventListener("click", () => {
      delete localUi.resultsById[current.id];
      renderQuiz(container, ctx);
    });
  }
}
