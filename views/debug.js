import { gradeDebug, recordStaticRubric } from "../api.js?v=20261223b";
import {
  attachPaperEditor,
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
  selectedId: null,
  drafts: {},
  fontSizePx: 14,
  consoleTab: "tests", // "tests" | "rubric" | "solution"
  lastResult: null,
  elapsedById: {},
  timerPaused: false,
  timerHandle: null,
};

function clearStopwatch() {
  if (localUi.timerHandle) {
    clearInterval(localUi.timerHandle);
    localUi.timerHandle = null;
  }
}

export function renderDebug(container, ctx) {
  const { state, refreshProgress, showToast } = ctx;
  const items = state.content.debug || [];
  clearStopwatch();

  if (state.focusId && items.some((x) => x.id === state.focusId)) {
    localUi.topic = "all";
    localUi.selectedId = state.focusId;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
    state.focusId = null;
    state.focusTopic = null;
  } else if (state.focusTopic) {
    localUi.topic = state.focusTopic;
    localUi.selectedId = null;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
    state.focusTopic = null;
  }

  const wrongIds = new Set(
    (state.progress.wrong_queue || []).filter((w) => w.kind === "debug").map((w) => w.question_id)
  );

  const filtered = items.filter((q) => {
    if (localUi.topic === "wrong") return wrongIds.has(q.id);
    if (localUi.topic !== "all" && q.topic !== localUi.topic) return false;
    return true;
  });

  if (!localUi.selectedId || !filtered.some((q) => q.id === localUi.selectedId)) {
    localUi.selectedId = filtered[0]?.id || null;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
  }

  const currentIdx = filtered.findIndex((q) => q.id === localUi.selectedId);
  const current = currentIdx >= 0 ? filtered[currentIdx] : null;
  const topicMeta = current ? getTopicMeta(current.topic) : null;
  const draft = current ? localUi.drafts[current.id] ?? current.buggy_code ?? "" : "";

  const buildConsoleBody = () => {
    if (!current) return "";
    if (localUi.consoleTab === "tests") {
      const r = localUi.lastResult;
      if (!r) {
        return `<p class="muted" style="margin:0;">Sửa trực tiếp đoạn code bên trên rồi bấm <strong>Chấm bản sửa lỗi (Ctrl+Enter)</strong>.</p>`;
      }
      if (r.status === "static_rubric" || r.status === "missing_dependency") {
        return `
          <div style="border-left: 4px solid var(--warn); padding-left: 10px;">
            <strong>${r.status === "missing_dependency" ? "Thiếu thư viện trong Python hiện tại" : "Chế độ Web Tĩnh — Tự chấm theo Rubric"}</strong>
            <p class="muted" style="margin:4px 0 0;">${escapeHtml(r.error_message)}</p>
          </div>
        `;
      }
      const testsHtml = (r.results || [])
        .map(
          (t) => `
          <div class="rubric-item" style="justify-content:space-between;">
            <span><code>${escapeHtml(t.name)}</code> ${t.detail ? `<span class="muted">(${escapeHtml(t.detail)})</span>` : ""}</span>
            <span class="pill ${t.passed ? "pill-success" : "pill-danger"}">${t.passed ? "PASS" : "FAIL"}</span>
          </div>
        `
        )
        .join("");
      return `
        <div class="toolbar" style="justify-content:space-between; margin-bottom:8px;">
          <strong>${r.passed ? "ĐÃ SỬA ĐÚNG LỖI! Pass toàn bộ test case!" : `Chưa sửa xong (${r.passed_tests}/${r.total_tests} passed)`}</strong>
          <span class="pill ${r.passed ? "pill-success" : "pill-danger"}">${r.passed ? "FIXED" : "BUGGY"}</span>
        </div>
        ${r.error_message ? `<pre style="color:var(--danger); background:var(--danger-soft); padding:8px; border-radius:6px; margin:4px 0 8px;">${escapeHtml(r.error_message)}</pre>` : ""}
        ${testsHtml}
      `;
    }

    if (localUi.consoleTab === "rubric") {
      const maxPts = (current.rubric || []).reduce((acc, x) => acc + Number(x.points || 0), 0);
      const rubricItems = (current.rubric || [])
        .map(
          (rb, idx) => `
          <label class="rubric-item">
            <input type="checkbox" class="debug-rubric-chk" data-pts="${rb.points}" data-idx="${idx}" />
            <span><strong>[${rb.points}đ]</strong> ${escapeHtml(rb.criterion)}</span>
          </label>
        `
        )
        .join("");
      return `
        <div class="toolbar" style="justify-content:space-between; margin-bottom:6px;">
          <strong>Tiêu chí sửa lỗi (${maxPts.toFixed(2)}đ)</strong>
          <span id="dbg-rubric-score" class="pill pill-accent">0.00 / ${maxPts.toFixed(2)}đ</span>
        </div>
        <div>${rubricItems}</div>
        ${
          state.meta.mode === "static"
            ? `<div style="margin-top:10px;"><button type="button" id="dbg-save-rubric" class="btn btn-success btn-sm">Lưu kết quả tự chấm vào tiến độ</button></div>`
            : ""
        }
      `;
    }

    return `
      <div class="toolbar" style="justify-content:space-between; margin-bottom:8px;">
        <strong>Loại lỗi: <span class="pill pill-danger">${escapeHtml(current.bug_type)}</span></strong>
        <span class="muted">Dòng lỗi: ${(current.bug_lines || []).map((ln) => `L${ln}`).join(", ")}</span>
      </div>
      <div style="margin-bottom:8px;"><strong>Code gốc bị đánh dấu dòng lỗi:</strong></div>
      ${renderNumberedCode(current.buggy_code, current.bug_lines || [])}
      <div style="margin:10px 0 4px;"><strong>Bản sửa chuẩn:</strong></div>
      ${renderNumberedCode(current.reference_solution)}
      <p class="muted" style="margin:8px 0 0;">${escapeHtml(current.explanation)}</p>
    `;
  };

  const problemOptions = filtered
    .map((q, i) => {
      const mark = wrongIds.has(q.id) ? " [Sai]" : "";
      return `<option value="${escapeHtml(q.id)}" ${q.id === localUi.selectedId ? "selected" : ""}>${i + 1}. ${escapeHtml(q.title)}${mark}</option>`;
    })
    .join("");

  const elapsed = current ? localUi.elapsedById[current.id] || 0 : 0;

  container.innerHTML = `
    <div class="hr-topbar">
      <div class="toolbar" style="margin:0; flex:1;">
        <select id="dbg-filter" aria-label="Lọc theo chủ đề">
          ${renderTopicOptions(localUi.topic, items, wrongIds.size, "Tất cả chủ đề")}
        </select>
        <select id="dbg-picker" aria-label="Chọn bài tìm lỗi" style="flex:1; min-width:240px;">
          ${problemOptions || "<option value=''>Không có bài nào khớp bộ lọc</option>"}
        </select>
      </div>
      <div class="toolbar" style="margin:0;">
        <button type="button" id="dbg-prev" class="btn btn-secondary btn-sm" ${filtered.length <= 1 ? "disabled" : ""}>← Bài trước</button>
        <button type="button" id="dbg-next" class="btn btn-secondary btn-sm" ${filtered.length <= 1 ? "disabled" : ""}>Bài sau →</button>
        ${current ? renderSlideRefBadge(current.source_file, current.source_page) : ""}
      </div>
    </div>

    ${
      current
        ? `
      <div class="hr-split">
        <section class="hr-pane-left" aria-label="Đề bài tìm lỗi sai">
          <div class="toolbar" style="justify-content:space-between; margin-bottom:6px;">
            <div>
              <span class="pill pill-accent">${escapeHtml(topicMeta.short)}</span>
              <span class="pill pill-muted">${escapeHtml(current.difficulty)}</span>
              ${wrongIds.has(current.id) ? `<span class="pill pill-danger">Cần làm lại</span>` : ""}
            </div>
            <div>
              ${(current.requires_packages || []).map((p) => `<span class="pill pill-warn">${escapeHtml(p)}</span>`).join(" ")}
            </div>
          </div>
          <h2 style="margin:6px 0 10px; font-size:1.15rem;">${escapeHtml(current.title)}</h2>
          <div class="hr-statement">${formatInlineCode(current.prompt)}</div>
          <div class="hr-symptom-box">
            <strong>Triệu chứng khi chạy code lỗi:</strong>
            <pre>${escapeHtml(current.symptom)}</pre>
          </div>
          <div style="margin-top:10px;">
            <strong>Đoạn code cần sửa (đánh số dòng):</strong>
            ${renderNumberedCode(current.buggy_code)}
          </div>
        </section>

        <section class="hr-pane-right" aria-label="Trình sửa code thi giấy">
          <div class="hr-editor-bar">
            <div class="toolbar" style="margin:0;">
              <strong>Sửa lỗi trực tiếp (Tắt gợi ý code)</strong>
              <button type="button" id="dbg-reset-code" class="btn btn-secondary btn-sm">Khôi phục code lỗi gốc</button>
            </div>
            <div class="toolbar" style="margin:0;">
              <button type="button" id="dbg-font-dec" class="btn btn-secondary btn-sm">A-</button>
              <button type="button" id="dbg-font-inc" class="btn btn-secondary btn-sm">A+</button>
              <span id="dbg-stopwatch" class="stopwatch-pill">${formatDuration(elapsed)}</span>
              <button type="button" id="dbg-timer-toggle" class="btn btn-secondary btn-sm">${localUi.timerPaused ? "Tiếp" : "Tạm dừng"}</button>
            </div>
          </div>

          <div class="paper-editor-wrap hr-editor-wrap">
            <div class="paper-gutter" id="dbg-gutter" style="font-size:${localUi.fontSizePx}px;">1</div>
            <textarea id="dbg-editor" class="paper-textarea" style="font-size:${localUi.fontSizePx}px;">${escapeHtml(draft)}</textarea>
          </div>

          <div class="hr-actions-bar">
            <span class="muted" style="font-size:0.8rem;">Phím tắt: <code>Ctrl+Enter</code> chấm bài</span>
            <button type="button" id="dbg-run-tests" class="btn btn-primary">${state.meta.mode === "local" || state.meta.pyodide_enabled ? "Chấm bản sửa lỗi" : "Kiểm tra (Mở Rubric)"}</button>
          </div>

          <div class="hr-console">
            <div class="hr-console-tabs">
              <button type="button" class="hr-console-tab ${localUi.consoleTab === "tests" ? "active" : ""}" data-dtab="tests">Kết quả Test Cases</button>
              <button type="button" class="hr-console-tab ${localUi.consoleTab === "rubric" ? "active" : ""}" data-dtab="rubric">Rubric chấm tay</button>
              <button type="button" class="hr-console-tab ${localUi.consoleTab === "solution" ? "active" : ""}" data-dtab="solution">Chỉ ra dòng lỗi &amp; Cách sửa</button>
            </div>
            <div class="hr-console-body">${buildConsoleBody()}</div>
          </div>
        </section>
      </div>
    `
        : `<div class="card"><p class="muted">Không có bài tìm lỗi sai nào khớp bộ lọc.</p></div>`
    }
  `;

  document.getElementById("dbg-filter").addEventListener("change", (e) => {
    localUi.topic = e.target.value;
    localUi.selectedId = null;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
    renderDebug(container, ctx);
  });

  document.getElementById("dbg-picker").addEventListener("change", (e) => {
    localUi.selectedId = e.target.value;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
    renderDebug(container, ctx);
  });

  document.getElementById("dbg-prev").addEventListener("click", () => {
    if (filtered.length <= 1) return;
    localUi.selectedId = filtered[(currentIdx - 1 + filtered.length) % filtered.length].id;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
    renderDebug(container, ctx);
  });

  document.getElementById("dbg-next").addEventListener("click", () => {
    if (filtered.length <= 1) return;
    localUi.selectedId = filtered[(currentIdx + 1) % filtered.length].id;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
    renderDebug(container, ctx);
  });

  if (!current) return;

  const runGrade = async () => {
    const editorEl = document.getElementById("dbg-editor");
    if (!editorEl) return;
    localUi.drafts[current.id] = editorEl.value;
    const btn = document.getElementById("dbg-run-tests");
    const origLabel = btn.textContent;
    btn.disabled = true;
    try {
      const res = await gradeDebug(current, editorEl.value, true, (msg) => {
        btn.textContent = msg;
      });
      localUi.lastResult = res;
      localUi.consoleTab = res.status === "static_rubric" || res.status === "missing_dependency" ? "rubric" : "tests";
      await refreshProgress();
      showToast(res.passed ? "Xuất sắc! Bạn đã sửa đúng lỗi!" : res.error_message || "Lỗi vẫn còn — xem chi tiết bên dưới.");
      renderDebug(container, ctx);
    } finally {
      btn.textContent = origLabel;
      btn.disabled = false;
    }
  };

  const editor = document.getElementById("dbg-editor");
  const gutter = document.getElementById("dbg-gutter");
  attachPaperEditor(editor, gutter, { onRun: runGrade });
  editor.addEventListener("input", () => {
    localUi.drafts[current.id] = editor.value;
  });

  document.getElementById("dbg-reset-code").addEventListener("click", () => {
    localUi.drafts[current.id] = current.buggy_code || "";
    renderDebug(container, ctx);
  });

  document.getElementById("dbg-font-dec").addEventListener("click", () => {
    localUi.fontSizePx = Math.max(12, localUi.fontSizePx - 1);
    renderDebug(container, ctx);
  });
  document.getElementById("dbg-font-inc").addEventListener("click", () => {
    localUi.fontSizePx = Math.min(20, localUi.fontSizePx + 1);
    renderDebug(container, ctx);
  });
  document.getElementById("dbg-timer-toggle").addEventListener("click", () => {
    localUi.timerPaused = !localUi.timerPaused;
    renderDebug(container, ctx);
  });

  localUi.timerHandle = setInterval(() => {
    const sw = document.getElementById("dbg-stopwatch");
    if (!sw) {
      clearStopwatch();
      return;
    }
    if (!localUi.timerPaused) {
      localUi.elapsedById[current.id] = (localUi.elapsedById[current.id] || 0) + 1;
      sw.textContent = formatDuration(localUi.elapsedById[current.id]);
    }
  }, 1000);

  document.getElementById("dbg-run-tests").addEventListener("click", runGrade);

  container.querySelectorAll("[data-dtab]").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      localUi.consoleTab = tabBtn.dataset.dtab;
      renderDebug(container, ctx);
    });
  });

  const saveRubricBtn = document.getElementById("dbg-save-rubric");
  if (saveRubricBtn) {
    const chks = Array.from(container.querySelectorAll(".debug-rubric-chk"));
    const maxPts = (current.rubric || []).reduce((acc, x) => acc + Number(x.points || 0), 0);
    const updateScoreText = () => {
      const earned = chks.reduce((acc, c) => acc + (c.checked ? Number(c.dataset.pts) : 0), 0);
      const lbl = document.getElementById("dbg-rubric-score");
      if (lbl) lbl.textContent = `${earned.toFixed(2)} / ${maxPts.toFixed(2)}đ`;
    };
    chks.forEach((c) => c.addEventListener("change", updateScoreText));

    saveRubricBtn.addEventListener("click", async () => {
      const earned = chks.reduce((acc, c) => acc + (c.checked ? Number(c.dataset.pts) : 0), 0);
      const ratio = maxPts > 0 ? earned / maxPts : 0;
      await recordStaticRubric("debug", current.id, ratio >= 0.99, Number(ratio.toFixed(2)), editor.value);
      await refreshProgress();
      showToast("Đã lưu kết quả tự chấm Tìm lỗi sai!");
    });
  }
}
