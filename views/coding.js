import { gradeCoding, recordStaticCodingRubric } from "../api.js";
import { attachPaperEditor, escapeHtml, renderNumberedCode, renderSlideRefBadge } from "../app.js";

const localUi = {
  topic: "all",
  selectedId: null,
  drafts: {},
  lastResult: null,
  showSolution: false,
};

export function renderCoding(container, ctx) {
  const { state, refreshProgress, showToast } = ctx;
  const items = state.content.coding;

  if (state.focusId && items.some((x) => x.id === state.focusId)) {
    localUi.topic = "all";
    localUi.selectedId = state.focusId;
    localUi.lastResult = null;
    localUi.showSolution = false;
    state.focusId = null;
  }

  const wrongIds = new Set(
    (state.progress.wrong_queue || []).filter((w) => w.kind === "coding").map((w) => w.question_id)
  );

  const filtered = items.filter((q) => {
    if (localUi.topic === "wrong") return wrongIds.has(q.id);
    if (localUi.topic !== "all" && q.topic !== localUi.topic) return false;
    return true;
  });

  if (!localUi.selectedId || !filtered.some((q) => q.id === localUi.selectedId)) {
    localUi.selectedId = filtered[0]?.id || null;
    localUi.lastResult = null;
    localUi.showSolution = false;
  }

  const current = filtered.find((q) => q.id === localUi.selectedId) || null;
  const draft = current ? (localUi.drafts[current.id] ?? current.starter_code ?? "") : "";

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
    if (r.status === "static_rubric" || r.status === "missing_dependency") {
      resultHtml = `
        <div class="card" style="margin-top:12px; border-color: var(--warn);">
          <strong>${r.status === "missing_dependency" ? "Thiếu thư viện trong Python hiện tại" : "Chế độ Web Tĩnh — Tự chấm theo Rubric"}</strong>
          <p class="muted">${escapeHtml(r.error_message)}</p>
        </div>
      `;
    } else {
      const testsHtml = (r.results || [])
        .map(
          (t) => `
          <div class="rubric-item" style="justify-content:space-between;">
            <span>${escapeHtml(t.name)} ${t.detail ? `<span class="muted">(${escapeHtml(t.detail)})</span>` : ""}</span>
            <span class="pill ${t.passed ? "pill-success" : "pill-danger"}">${t.passed ? "PASS" : "FAIL"}</span>
          </div>
        `
        )
        .join("");
      resultHtml = `
        <div class="card" style="margin-top:12px; border-color: ${r.passed ? "var(--success)" : "var(--danger)"};">
          <div class="toolbar" style="justify-content: space-between;">
            <strong>${r.passed ? `ĐẠT ${r.passed_tests}/${r.total_tests} TEST CASE!` : `Trạng thái: ${escapeHtml(r.status)}`}</strong>
            <span class="pill ${r.passed ? "pill-success" : "pill-danger"}">${r.passed ? "PASS" : "FAIL"}</span>
          </div>
          ${r.error_message ? `<p style="color:var(--danger); margin:4px 0;">${escapeHtml(r.error_message)}</p>` : ""}
          ${testsHtml}
        </div>
      `;
    }
  }

  let rubricSolHtml = "";
  if (current && localUi.showSolution) {
    const maxPts = (current.rubric || []).reduce((acc, x) => acc + Number(x.points || 0), 0);
    const rubricItems = (current.rubric || [])
      .map(
        (rb, idx) => `
        <label class="rubric-item">
          <input type="checkbox" class="coding-rubric-chk" data-pts="${rb.points}" data-idx="${idx}" />
          <span><strong>[${rb.points}đ]</strong> ${escapeHtml(rb.criterion)}</span>
        </label>
      `
      )
      .join("");
    rubricSolHtml = `
      <div class="card" style="margin-top:12px;">
        <h4 style="margin-top:0;">Rubric tự chấm (${maxPts.toFixed(2)}đ) &amp; Lời giải chuẩn</h4>
        <div>${rubricItems}</div>
        ${
          state.meta.mode === "static"
            ? `<div class="toolbar" style="margin-top:10px;"><button type="button" id="co-save-rubric" class="btn btn-success btn-sm">Lưu kết quả tự chấm vào tiến độ</button> <span id="co-rubric-score" class="muted">Điểm tích chọn: 0 / ${maxPts.toFixed(2)}</span></div>`
            : ""
        }
        <h4 style="margin:12px 0 4px;">Lời giải tham khảo</h4>
        ${renderNumberedCode(current.reference_solution)}
        <p class="muted">${escapeHtml(current.explanation)}</p>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="split-layout">
      <div class="list-panel">
        <div class="toolbar">
          <select id="co-filter" style="width:100%;">
            <option value="all" ${localUi.topic === "all" ? "selected" : ""}>Tất cả bài Tự luận (${items.length})</option>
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
                ${(current.requires_packages || []).map((p) => `<span class="pill pill-warn">Cần ${escapeHtml(p)}</span>`).join(" ")}
              </div>
              <div>${renderSlideRefBadge(current.source_file, current.source_page)}</div>
            </div>
            <h3 style="margin: 6px 0;">${escapeHtml(current.title)}</h3>
            <pre style="background: var(--surface-alt); border: 1px solid var(--border); padding: 10px 12px; border-radius: 8px; font-family: var(--sans);">${escapeHtml(current.prompt)}</pre>
            <div class="toolbar" style="justify-content: space-between; margin-bottom: 4px;">
              <strong>Bài làm (Paper-Exam Editor — tắt hoàn toàn gợi ý code)</strong>
              <button type="button" id="co-reset-starter" class="btn btn-secondary btn-sm">Khôi phục khung starter</button>
            </div>
            <div class="paper-editor-wrap">
              <div class="paper-gutter" id="co-gutter">1</div>
              <textarea id="co-editor" class="paper-textarea">${escapeHtml(draft)}</textarea>
            </div>
            <div class="toolbar" style="margin-bottom: 0;">
              <button type="button" id="co-run-tests" class="btn btn-primary">${state.meta.mode === "local" || state.meta.pyodide_enabled ? "Chấm Test Case Python" : "Kiểm tra (Mở Rubric)"}</button>
              <button type="button" id="co-toggle-sol" class="btn btn-secondary">${localUi.showSolution ? "Ẩn Rubric & Lời giải" : "Xem Rubric & Lời giải"}</button>
            </div>
            ${resultHtml}
            ${rubricSolHtml}
          </div>
        `
            : `<div class="card"><p class="muted">Chọn một bài bên trái để bắt đầu.</p></div>`
        }
      </div>
    </div>
  `;

  document.getElementById("co-filter").addEventListener("change", (e) => {
    localUi.topic = e.target.value;
    localUi.selectedId = null;
    localUi.lastResult = null;
    localUi.showSolution = false;
    renderCoding(container, ctx);
  });

  container.querySelectorAll(".q-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      localUi.selectedId = btn.dataset.qid;
      localUi.lastResult = null;
      localUi.showSolution = false;
      renderCoding(container, ctx);
    });
  });

  if (!current) return;

  const editor = document.getElementById("co-editor");
  const gutter = document.getElementById("co-gutter");
  attachPaperEditor(editor, gutter);
  editor.addEventListener("input", () => {
    localUi.drafts[current.id] = editor.value;
  });

  document.getElementById("co-reset-starter").addEventListener("click", () => {
    localUi.drafts[current.id] = current.starter_code || "";
    renderCoding(container, ctx);
  });

  document.getElementById("co-run-tests").addEventListener("click", async () => {
    localUi.drafts[current.id] = editor.value;
    const btn = document.getElementById("co-run-tests");
    const origLabel = btn.textContent;
    btn.disabled = true;
    try {
      const res = await gradeCoding(current, editor.value, true, (msg) => {
        btn.textContent = msg;
      });
      localUi.lastResult = res;
      if (res.status === "static_rubric" || res.status === "missing_dependency") {
        localUi.showSolution = true;
      }
      await refreshProgress();
      showToast(res.passed ? "Xuất sắc! Pass toàn bộ test case!" : res.error_message || "Xem chi tiết kết quả bên dưới.");
      renderCoding(container, ctx);
    } finally {
      btn.textContent = origLabel;
      btn.disabled = false;
    }
  });

  document.getElementById("co-toggle-sol").addEventListener("click", () => {
    localUi.showSolution = !localUi.showSolution;
    renderCoding(container, ctx);
  });

  const saveRubricBtn = document.getElementById("co-save-rubric");
  if (saveRubricBtn) {
    const chks = Array.from(container.querySelectorAll(".coding-rubric-chk"));
    const maxPts = (current.rubric || []).reduce((acc, x) => acc + Number(x.points || 0), 0);
    const updateScoreText = () => {
      const earned = chks.reduce((acc, c) => acc + (c.checked ? Number(c.dataset.pts) : 0), 0);
      document.getElementById("co-rubric-score").textContent = `Điểm tích chọn: ${earned.toFixed(2)} / ${maxPts.toFixed(2)}`;
    };
    chks.forEach((c) => c.addEventListener("change", updateScoreText));

    saveRubricBtn.addEventListener("click", async () => {
      const earned = chks.reduce((acc, c) => acc + (c.checked ? Number(c.dataset.pts) : 0), 0);
      const ratio = maxPts > 0 ? earned / maxPts : 0;
      await recordStaticCodingRubric(current.id, ratio >= 0.99, Number(ratio.toFixed(2)), editor.value);
      await refreshProgress();
      showToast("Đã lưu điểm tự chấm vào tiến độ!");
    });
  }
}
