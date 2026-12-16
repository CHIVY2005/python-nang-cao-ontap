import { gradeTracing } from "../api.js";
import { escapeHtml, renderNumberedCode, renderSlideRefBadge } from "../app.js";

const localUi = {
  topic: "all",
  selectedId: null,
  drafts: {},
  lastResult: null,
  showSteps: false,
};

export function renderTracing(container, ctx) {
  const { state, refreshProgress, showToast } = ctx;
  const items = state.content.tracing;

  if (state.focusId && items.some((x) => x.id === state.focusId)) {
    localUi.topic = "all";
    localUi.selectedId = state.focusId;
    localUi.lastResult = null;
    localUi.showSteps = false;
    state.focusId = null;
  }

  const wrongIds = new Set(
    (state.progress.wrong_queue || []).filter((w) => w.kind === "tracing").map((w) => w.question_id)
  );

  const filtered = items.filter((q) => {
    if (localUi.topic === "wrong") return wrongIds.has(q.id);
    if (localUi.topic !== "all" && q.topic !== localUi.topic) return false;
    return true;
  });

  if (!localUi.selectedId || !filtered.some((q) => q.id === localUi.selectedId)) {
    localUi.selectedId = filtered[0]?.id || null;
    localUi.lastResult = null;
    localUi.showSteps = false;
  }

  const current = filtered.find((q) => q.id === localUi.selectedId) || null;
  const draft = current ? localUi.drafts[current.id] ?? "" : "";

  const listHtml = filtered
    .map((q) => {
      const isWrong = wrongIds.has(q.id);
      return `
        <button type="button" class="q-item ${q.id === localUi.selectedId ? "active" : ""}" data-qid="${escapeHtml(q.id)}">
          <div class="q-item-meta">
            <span>${escapeHtml(q.topic.toUpperCase())} · ${escapeHtml(q.difficulty)}</span>
            ${isWrong ? `<span class="pill pill-danger">Cần làm lại</span>` : ""}
          </div>
          <div><strong>${escapeHtml(q.title)}</strong></div>
        </button>
      `;
    })
    .join("");

  let resultHtml = "";
  if (localUi.lastResult) {
    const r = localUi.lastResult;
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
    resultHtml = `
      <div class="card" style="margin-top: 12px; border-color: ${r.passed ? "var(--success)" : "var(--danger)"};">
        <div class="toolbar" style="justify-content: space-between;">
          <strong>${r.passed ? "CHÍNH XÁC 100%!" : `Chưa khớp hết (${Math.round(r.score * 100)}%)`}</strong>
          <span class="pill ${r.passed ? "pill-success" : "pill-danger"}">${r.passed ? "PASS" : "FAIL"}</span>
        </div>
        <table class="diff-table">
          <thead><tr><th>Dòng</th><th>Trạng thái</th><th>Bạn nhập</th><th>Đáp án chuẩn</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  let stepsHtml = "";
  if (current && localUi.showSteps) {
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
    stepsHtml = `
      <div class="card" style="margin-top: 12px;">
        <h4 style="margin-top:0;">Trace từng bước (Tham chiếu &amp; Bộ nhớ)</h4>
        <table class="trace-table">
          <thead><tr><th>Dòng</th><th>Trạng thái biến</th><th>Output</th><th>Giải thích</th></tr></thead>
          <tbody>${stepRows}</tbody>
        </table>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="split-layout">
      <div class="list-panel">
        <div class="toolbar">
          <select id="tr-filter" style="width:100%;">
            <option value="all" ${localUi.topic === "all" ? "selected" : ""}>Tất cả bài Tracing (${items.length})</option>
            <option value="wrong" ${localUi.topic === "wrong" ? "selected" : ""}>Câu đang sai (${wrongIds.size})</option>
            ${[1, 2, 3, 4, 5, 6, 8].map((n) => `<option value="ch${n}" ${localUi.topic === `ch${n}` ? "selected" : ""}>Chương ${n}</option>`).join("")}
          </select>
        </div>
        ${listHtml || '<p class="muted">Không có bài nào khớp bộ lọc.</p>'}
      </div>

      <div>
        ${
          current
            ? `
          <div class="card">
            <div class="toolbar" style="justify-content: space-between;">
              <div>
                <span class="pill pill-accent">${escapeHtml(current.topic.toUpperCase())}</span>
                <span class="pill pill-muted">${escapeHtml(current.difficulty)}</span>
              </div>
              <div>${renderSlideRefBadge(current.source_file, current.source_page)}</div>
            </div>
            <h3 style="margin: 6px 0;">${escapeHtml(current.title)}</h3>
            <p class="muted" style="margin: 0 0 8px;">Hãy tự chạy tay trên giấy rồi điền chính xác từng dòng kết quả <code>print(...)</code> vào ô bên dưới.</p>
            ${renderNumberedCode(current.code)}
            <label for="tr-output"><strong>Kết quả in ra màn hình:</strong></label>
            <textarea id="tr-output" class="plain-output-area" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Nhập từng dòng output giống hệt Python print()...">${escapeHtml(draft)}</textarea>
            <div class="toolbar" style="margin-top: 10px; margin-bottom: 0;">
              <button type="button" id="tr-submit" class="btn btn-primary">Chấm Output</button>
              <button type="button" id="tr-toggle-steps" class="btn btn-secondary">${localUi.showSteps ? "Ẩn bảng trace" : "Xem trace từng bước"}</button>
            </div>
            ${resultHtml}
            ${stepsHtml}
          </div>
        `
            : `<div class="card"><p class="muted">Chọn một bài bên trái để bắt đầu.</p></div>`
        }
      </div>
    </div>
  `;

  document.getElementById("tr-filter").addEventListener("change", (e) => {
    localUi.topic = e.target.value;
    localUi.selectedId = null;
    localUi.lastResult = null;
    localUi.showSteps = false;
    renderTracing(container, ctx);
  });

  container.querySelectorAll(".q-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      localUi.selectedId = btn.dataset.qid;
      localUi.lastResult = null;
      localUi.showSteps = false;
      renderTracing(container, ctx);
    });
  });

  if (!current) return;

  const outBox = document.getElementById("tr-output");
  outBox.addEventListener("input", () => {
    localUi.drafts[current.id] = outBox.value;
  });

  document.getElementById("tr-submit").addEventListener("click", async () => {
    localUi.drafts[current.id] = outBox.value;
    const res = await gradeTracing(current, outBox.value, true);
    localUi.lastResult = res;
    if (!res.passed) localUi.showSteps = true;
    await refreshProgress();
    showToast(res.passed ? "Đúng tuyệt đối!" : "Chưa khớp hết — xem bảng diff & trace bên dưới.");
    renderTracing(container, ctx);
  });

  document.getElementById("tr-toggle-steps").addEventListener("click", () => {
    localUi.showSteps = !localUi.showSteps;
    renderTracing(container, ctx);
  });
}
