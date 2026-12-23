import { gradeTracing } from "../api.js?v=20261223b";
import {
  escapeHtml,
  formatDuration,
  getTopicMeta,
  renderNumberedCode,
  renderSlideRefBadge,
  renderTopicOptions,
} from "../app.js?v=20261223b";

const localUi = {
  topic: "all",
  selectedId: null,
  drafts: {},
  scratchpads: {},
  showScratchpad: true,
  consoleTab: "diff", // "diff" | "steps"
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

export function renderTracing(container, ctx) {
  const { state, refreshProgress, showToast } = ctx;
  const items = state.content.tracing;
  clearStopwatch();

  if (state.focusId && items.some((x) => x.id === state.focusId)) {
    localUi.topic = "all";
    localUi.selectedId = state.focusId;
    localUi.lastResult = null;
    localUi.consoleTab = "diff";
    state.focusId = null;
    state.focusTopic = null;
  } else if (state.focusTopic) {
    localUi.topic = state.focusTopic;
    localUi.selectedId = null;
    localUi.lastResult = null;
    localUi.consoleTab = "diff";
    state.focusTopic = null;
  }

  const wrongIds = new Set(
    (state.progress.wrong_queue || []).filter((w) => w.kind === "tracing").map((w) => w.question_id)
  );

  const filtered = items.filter((q) => {
    if (localUi.topic === "wrong") return wrongIds.has(q.id);
    if (localUi.topic === "warmup_dang1") return Boolean(q.warmup);
    if (localUi.topic !== "all" && q.topic !== localUi.topic) return false;
    return true;
  });
  const warmupCount = items.filter((q) => q.warmup).length;

  if (!localUi.selectedId || !filtered.some((q) => q.id === localUi.selectedId)) {
    localUi.selectedId = filtered[0]?.id || null;
    localUi.lastResult = null;
    localUi.consoleTab = "diff";
  }

  const currentIdx = filtered.findIndex((q) => q.id === localUi.selectedId);
  const current = currentIdx >= 0 ? filtered[currentIdx] : null;
  const topicMeta = current ? getTopicMeta(current.topic) : null;
  const draft = current ? localUi.drafts[current.id] ?? "" : "";
  const scratch = current ? localUi.scratchpads[current.id] ?? "" : "";

  const buildConsoleBody = () => {
    if (!current) return "";
    if (localUi.consoleTab === "diff") {
      const r = localUi.lastResult;
      if (!r) {
        return `<p class="muted" style="margin:0;">Điền kết quả từng dòng <code>print(...)</code> rồi nhấn <strong>Chấm Output (Ctrl+Enter)</strong> để so sánh từng dòng.</p>`;
      }
      const rows = r.line_diffs
        .map(
          (d) => `
          <tr class="diff-${d.status}">
            <td>${d.line_no}</td>
            <td>${escapeHtml(d.status)}</td>
            <td><pre style="margin:0;">${escapeHtml(d.actual)}</pre></td>
            <td><pre style="margin:0;">${escapeHtml(d.expected)}</pre></td>
          </tr>
        `
        )
        .join("");
      return `
        <div class="toolbar" style="justify-content: space-between; margin-bottom:8px;">
          <strong>${r.passed ? "CHÍNH XÁC 100%!" : `Chưa khớp hết (${Math.round(r.score * 100)}%)`}</strong>
          <span class="pill ${r.passed ? "pill-success" : "pill-danger"}">${r.passed ? "PASS" : "FAIL"}</span>
        </div>
        <table class="diff-table">
          <thead><tr><th>Dòng</th><th>Trạng thái</th><th>Bạn nhập</th><th>Đáp án chuẩn</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
    }

    const stepRows = (current.step_trace || [])
      .map(
        (st) => `
        <tr>
          <td>L${st.line}</td>
          <td><code>${escapeHtml(st.state)}</code></td>
          <td><pre style="margin:0;">${escapeHtml(st.output)}</pre></td>
          <td>${escapeHtml(st.explanation)}</td>
        </tr>
      `
      )
      .join("");
    return `
      <h4 style="margin:0 0 6px;">Trace từng bước (Tham chiếu &amp; Bộ nhớ)</h4>
      <table class="trace-table">
        <thead><tr><th>Dòng</th><th>Trạng thái biến</th><th>Output</th><th>Giải thích</th></tr></thead>
        <tbody>${stepRows}</tbody>
      </table>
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
        <select id="tr-filter" aria-label="Lọc theo chủ đề">
          ${renderTopicOptions(localUi.topic, items, wrongIds.size, "Tất cả chủ đề")}
          <option value="warmup_dang1" ${localUi.topic === "warmup_dang1" ? "selected" : ""}>★ Làm quen Dạng 1 — 10 bài dễ (${warmupCount})</option>
        </select>
        <select id="tr-picker" aria-label="Chọn bài tracing" style="flex:1; min-width:240px;">
          ${problemOptions || "<option value=''>Không có bài nào khớp bộ lọc</option>"}
        </select>
      </div>
      <div class="toolbar" style="margin:0;">
        <button type="button" id="tr-prev" class="btn btn-secondary btn-sm" ${filtered.length <= 1 ? "disabled" : ""}>← Bài trước</button>
        <button type="button" id="tr-next" class="btn btn-secondary btn-sm" ${filtered.length <= 1 ? "disabled" : ""}>Bài sau →</button>
        ${current ? renderSlideRefBadge(current.source_file, current.source_page) : ""}
      </div>
    </div>

    ${
      current
        ? `
      <div class="hr-split">
        <section class="hr-pane-left" aria-label="Đề bài Code Tracing">
          <div class="toolbar" style="justify-content:space-between; margin-bottom:6px;">
            <div>
              <span class="pill pill-accent">${escapeHtml(topicMeta.short)}</span>
              <span class="pill pill-muted">${escapeHtml(current.difficulty)}</span>
              ${current.warmup ? `<span class="pill pill-success">Làm quen</span>` : ""}
              ${wrongIds.has(current.id) ? `<span class="pill pill-danger">Cần làm lại</span>` : ""}
            </div>
          </div>
          <h2 style="margin:6px 0 8px; font-size:1.15rem;">${escapeHtml(current.title)}</h2>
          <p class="muted" style="margin: 0 0 10px;">Cho biết kết quả in ra màn hình (chính xác từng dòng <code>print(...)</code>) khi thực hiện đoạn code sau:</p>
          ${renderNumberedCode(current.code)}
        </section>

        <section class="hr-pane-right" aria-label="Khu vực ghi nháp và nộp kết quả">
          <div class="hr-editor-bar">
            <div class="toolbar" style="margin:0;">
              <strong>Bài làm Tracing</strong>
              <button type="button" id="tr-toggle-scratch" class="btn btn-secondary btn-sm">${localUi.showScratchpad ? "Ẩn giấy nháp biến" : "Mở giấy nháp biến"}</button>
            </div>
            <div class="toolbar" style="margin:0;">
              <span id="tr-stopwatch" class="stopwatch-pill">${formatDuration(elapsed)}</span>
              <button type="button" id="tr-timer-toggle" class="btn btn-secondary btn-sm">${localUi.timerPaused ? "Tiếp" : "Tạm dừng"}</button>
            </div>
          </div>

          <div style="padding:12px 14px;">
            ${
              localUi.showScratchpad
                ? `
              <div style="margin-bottom:10px;">
                <label for="tr-scratch" class="muted" style="display:block; font-size:0.82rem; margin-bottom:4px;">Giấy nháp theo dõi biến / id() (tự lưu, không chấm):</label>
                <textarea id="tr-scratch" class="plain-output-area" style="min-height:86px; background:#fffbeb;" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Ví dụ: L3: list1 -> [0, 1, 0], list2 -> ...">${escapeHtml(scratch)}</textarea>
              </div>
            `
                : ""
            }
            <label for="tr-output" style="display:block; margin-bottom:4px;"><strong>Kết quả in ra màn hình (chấm tự động từng dòng):</strong></label>
            <textarea id="tr-output" class="plain-output-area" style="min-height:170px;" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Nhập từng dòng output giống hệt Python print()...">${escapeHtml(draft)}</textarea>
          </div>

          <div class="hr-actions-bar">
            <span class="muted" style="font-size:0.8rem;">Phím tắt: <code>Ctrl+Enter</code> chấm Output</span>
            <button type="button" id="tr-submit" class="btn btn-primary">Chấm Output</button>
          </div>

          <div class="hr-console">
            <div class="hr-console-tabs">
              <button type="button" class="hr-console-tab ${localUi.consoleTab === "diff" ? "active" : ""}" data-ttab="diff">So sánh từng dòng (Diff)</button>
              <button type="button" class="hr-console-tab ${localUi.consoleTab === "steps" ? "active" : ""}" data-ttab="steps">Trace từng bước</button>
            </div>
            <div class="hr-console-body">${buildConsoleBody()}</div>
          </div>
        </section>
      </div>
    `
        : `<div class="card"><p class="muted">Không có bài Tracing nào khớp bộ lọc.</p></div>`
    }
  `;

  document.getElementById("tr-filter").addEventListener("change", (e) => {
    localUi.topic = e.target.value;
    localUi.selectedId = null;
    localUi.lastResult = null;
    localUi.consoleTab = "diff";
    renderTracing(container, ctx);
  });

  document.getElementById("tr-picker").addEventListener("change", (e) => {
    localUi.selectedId = e.target.value;
    localUi.lastResult = null;
    localUi.consoleTab = "diff";
    renderTracing(container, ctx);
  });

  document.getElementById("tr-prev").addEventListener("click", () => {
    if (filtered.length <= 1) return;
    localUi.selectedId = filtered[(currentIdx - 1 + filtered.length) % filtered.length].id;
    localUi.lastResult = null;
    localUi.consoleTab = "diff";
    renderTracing(container, ctx);
  });

  document.getElementById("tr-next").addEventListener("click", () => {
    if (filtered.length <= 1) return;
    localUi.selectedId = filtered[(currentIdx + 1) % filtered.length].id;
    localUi.lastResult = null;
    localUi.consoleTab = "diff";
    renderTracing(container, ctx);
  });

  if (!current) return;

  const outBox = document.getElementById("tr-output");
  const scratchBox = document.getElementById("tr-scratch");
  if (scratchBox) {
    scratchBox.addEventListener("input", () => {
      localUi.scratchpads[current.id] = scratchBox.value;
    });
  }

  const runSubmit = async () => {
    localUi.drafts[current.id] = outBox.value;
    const res = await gradeTracing(current, outBox.value, true);
    localUi.lastResult = res;
    localUi.consoleTab = "diff";
    await refreshProgress();
    showToast(res.passed ? "Đúng tuyệt đối!" : "Chưa khớp hết — xem bảng diff hoặc tab Trace từng bước.");
    renderTracing(container, ctx);
  };

  outBox.addEventListener("input", () => {
    localUi.drafts[current.id] = outBox.value;
  });
  outBox.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      runSubmit();
    }
  });

  document.getElementById("tr-toggle-scratch").addEventListener("click", () => {
    localUi.showScratchpad = !localUi.showScratchpad;
    renderTracing(container, ctx);
  });

  document.getElementById("tr-timer-toggle").addEventListener("click", () => {
    localUi.timerPaused = !localUi.timerPaused;
    renderTracing(container, ctx);
  });

  localUi.timerHandle = setInterval(() => {
    const sw = document.getElementById("tr-stopwatch");
    if (!sw) {
      clearStopwatch();
      return;
    }
    if (!localUi.timerPaused) {
      localUi.elapsedById[current.id] = (localUi.elapsedById[current.id] || 0) + 1;
      sw.textContent = formatDuration(localUi.elapsedById[current.id]);
    }
  }, 1000);

  document.getElementById("tr-submit").addEventListener("click", runSubmit);

  container.querySelectorAll("[data-ttab]").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      localUi.consoleTab = tabBtn.dataset.ttab;
      renderTracing(container, ctx);
    });
  });
}
