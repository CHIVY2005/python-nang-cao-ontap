import { gradeCoding, recordStaticCodingRubric } from "../api.js?v=20261226";
import {
  attachPaperEditor,
  escapeHtml,
  formatDuration,
  formatInlineCode,
  getTopicMeta,
  renderNumberedCode,
  renderSlideRefBadge,
  renderTopicOptions,
} from "../app.js?v=20261226";

const localUi = {
  topic: "all",
  selectedId: null,
  paperMode: "starter", // "starter" | "blank"
  draftsStarter: {},
  draftsBlank: {},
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

export function renderCoding(container, ctx) {
  const { state, refreshProgress, showToast } = ctx;
  const items = state.content.coding;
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
    (state.progress.wrong_queue || []).filter((w) => w.kind === "coding").map((w) => w.question_id)
  );

  const filtered = items.filter((q) => {
    if (localUi.topic === "wrong") return wrongIds.has(q.id);
    if (localUi.topic === "warmup_all") return Boolean(q.warmup);
    if (localUi.topic === "warmup_dang2") return Boolean(q.warmup && q.exam_group === "dang2");
    if (localUi.topic === "warmup_dang3") return Boolean(q.warmup && q.exam_group === "dang3");
    if (localUi.topic === "warmup_dang4") return Boolean(q.warmup && q.exam_group === "dang4");
    if (localUi.topic === "warmup_dang5") return Boolean(q.warmup && q.exam_group === "dang5");
    if (localUi.topic !== "all" && q.topic !== localUi.topic) return false;
    return true;
  });
  const warmupCounts = {
    all: items.filter((q) => q.warmup).length,
    dang2: items.filter((q) => q.warmup && q.exam_group === "dang2").length,
    dang3: items.filter((q) => q.warmup && q.exam_group === "dang3").length,
    dang4: items.filter((q) => q.warmup && q.exam_group === "dang4").length,
    dang5: items.filter((q) => q.warmup && q.exam_group === "dang5").length,
  };

  if (!localUi.selectedId || !filtered.some((q) => q.id === localUi.selectedId)) {
    localUi.selectedId = filtered[0]?.id || null;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
  }

  const currentIdx = filtered.findIndex((q) => q.id === localUi.selectedId);
  const current = currentIdx >= 0 ? filtered[currentIdx] : null;
  const topicMeta = current ? getTopicMeta(current.topic) : null;

  const getDraft = (q) => {
    if (!q) return "";
    if (localUi.paperMode === "blank") {
      return localUi.draftsBlank[q.id] ?? "";
    }
    return localUi.draftsStarter[q.id] ?? q.starter_code ?? "";
  };

  const setDraft = (q, val) => {
    if (!q) return;
    if (localUi.paperMode === "blank") localUi.draftsBlank[q.id] = val;
    else localUi.draftsStarter[q.id] = val;
  };

  const buildConsoleBody = () => {
    if (!current) return "";
    if (localUi.consoleTab === "tests") {
      const r = localUi.lastResult;
      if (!r) {
        return `<p class="muted" style="margin:0;">Nhấn <strong>Chấm Test Case Python (Ctrl+Enter)</strong> để chạy kiểm thử bài làm viết tay của bạn.</p>`;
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
          <strong>${r.passed ? `ĐẠT ${r.passed_tests}/${r.total_tests} TEST CASE!` : `Kết quả: ${r.passed_tests}/${r.total_tests} passed (${escapeHtml(r.status)})`}</strong>
          <span class="pill ${r.passed ? "pill-success" : "pill-danger"}">${r.passed ? "PASS" : "FAIL"}</span>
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
            <input type="checkbox" class="coding-rubric-chk" data-pts="${rb.points}" data-idx="${idx}" />
            <span><strong>[${rb.points}đ]</strong> ${escapeHtml(rb.criterion)}</span>
          </label>
        `
        )
        .join("");
      return `
        <div class="toolbar" style="justify-content:space-between; margin-bottom:6px;">
          <strong>Rubric tự chấm thi giấy (Tổng ${maxPts.toFixed(2)}đ)</strong>
          <span id="co-rubric-score" class="pill pill-accent">0.00 / ${maxPts.toFixed(2)}đ</span>
        </div>
        <div>${rubricItems}</div>
        ${
          state.meta.mode === "static"
            ? `<div style="margin-top:10px;"><button type="button" id="co-save-rubric" class="btn btn-success btn-sm">Lưu điểm tự chấm vào tiến độ</button></div>`
            : ""
        }
      `;
    }

    if (current.loop_solution) {
      return `
        <h4 style="margin:0 0 6px; color:var(--success);">Cách 1: Tư duy vòng lặp for cơ bản (Khuyên dùng thi giấy)</h4>
        ${renderNumberedCode(current.loop_solution)}
        <details style="margin-top:8px;">
          <summary style="cursor:pointer; font-weight:600;">Xem Cách 2: Lời giải tham khảo (ngắn gọn hơn)</summary>
          ${renderNumberedCode(current.reference_solution)}
        </details>
        <p class="muted" style="margin:8px 0 0;">${escapeHtml(current.explanation)}</p>
      `;
    }
    return `
      <h4 style="margin:0 0 6px;">Lời giải tham khảo chuẩn</h4>
      ${renderNumberedCode(current.reference_solution)}
      <p class="muted" style="margin:8px 0 0;">${escapeHtml(current.explanation)}</p>
    `;
  };

  const sampleIoHtml = (current?.sample_io || [])
    .map(
      (s, i) => `
      <div class="hr-io-box">
        <div><strong>Ví dụ ${i + 1} — Input / Gọi hàm:</strong></div>
        <pre>${escapeHtml(s.input)}</pre>
        <div style="margin-top:6px;"><strong>Expected Output / Kết quả:</strong></div>
        <pre>${escapeHtml(s.output)}</pre>
      </div>
    `
    )
    .join("");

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
        <select id="co-filter" aria-label="Lọc theo chủ đề">
          ${renderTopicOptions(localUi.topic, items, wrongIds.size, "Tất cả chủ đề")}
          <option value="warmup_all" ${localUi.topic === "warmup_all" ? "selected" : ""}>★ Tất cả bài Làm quen (${warmupCounts.all})</option>
          <option value="warmup_dang2" ${localUi.topic === "warmup_dang2" ? "selected" : ""}>★ Làm quen Dạng 2 — Chuỗi &amp; Dict (${warmupCounts.dang2})</option>
          <option value="warmup_dang3" ${localUi.topic === "warmup_dang3" ? "selected" : ""}>★ Làm quen Dạng 3 — HOF &amp; Tuần tự (${warmupCounts.dang3})</option>
          <option value="warmup_dang4" ${localUi.topic === "warmup_dang4" ? "selected" : ""}>★ Làm quen Dạng 4 — OOP (${warmupCounts.dang4})</option>
          <option value="warmup_dang5" ${localUi.topic === "warmup_dang5" ? "selected" : ""}>★ Làm quen Dạng 5 — NumPy &amp; Pandas (${warmupCounts.dang5})</option>
        </select>
        <select id="co-picker" aria-label="Chọn bài tập" style="flex:1; min-width:240px;">
          ${problemOptions || "<option value=''>Không có bài nào khớp bộ lọc</option>"}
        </select>
      </div>
      <div class="toolbar" style="margin:0;">
        <button type="button" id="co-prev" class="btn btn-secondary btn-sm" ${filtered.length <= 1 ? "disabled" : ""}>← Bài trước</button>
        <button type="button" id="co-next" class="btn btn-secondary btn-sm" ${filtered.length <= 1 ? "disabled" : ""}>Bài sau →</button>
        ${current ? renderSlideRefBadge(current.source_file, current.source_page) : ""}
      </div>
    </div>

    ${
      current
        ? `
      <div class="hr-split">
        <section class="hr-pane-left" aria-label="Đề bài">
          <div class="toolbar" style="justify-content:space-between; margin-bottom:6px;">
            <div>
              <span class="pill pill-accent">${escapeHtml(topicMeta.short)}</span>
              <span class="pill pill-muted">${escapeHtml(current.difficulty)}</span>
              ${current.warmup ? `<span class="pill pill-success">Làm quen</span>` : ""}
              ${wrongIds.has(current.id) ? `<span class="pill pill-danger">Cần làm lại</span>` : ""}
            </div>
            <div>
              ${(current.requires_packages || []).map((p) => `<span class="pill pill-warn">${escapeHtml(p)}</span>`).join(" ")}
            </div>
          </div>
          <h2 style="margin:6px 0 10px; font-size:1.15rem;">${escapeHtml(current.title)}</h2>
          <div class="hr-statement">${formatInlineCode(current.prompt)}</div>
          ${sampleIoHtml}
        </section>

        <section class="hr-pane-right" aria-label="Trình viết code thi giấy">
          <div class="hr-editor-bar">
            <div class="toolbar" style="margin:0;">
              <div class="pill-toggle" role="group" aria-label="Chế độ giấy viết">
                <button type="button" class="pill-toggle-btn ${localUi.paperMode === "starter" ? "active" : ""}" data-pmode="starter">Khung tên hàm</button>
                <button type="button" class="pill-toggle-btn ${localUi.paperMode === "blank" ? "active" : ""}" data-pmode="blank">Giấy trắng (Từ đầu)</button>
              </div>
              <button type="button" id="co-reset-editor" class="btn btn-secondary btn-sm">${localUi.paperMode === "blank" ? "Xóa trắng" : "Khôi phục starter"}</button>
            </div>
            <div class="toolbar" style="margin:0;">
              <button type="button" id="co-font-dec" class="btn btn-secondary btn-sm" title="Thu nhỏ chữ">A-</button>
              <button type="button" id="co-font-inc" class="btn btn-secondary btn-sm" title="Phóng to chữ">A+</button>
              <span id="co-stopwatch" class="stopwatch-pill">${formatDuration(elapsed)}</span>
              <button type="button" id="co-timer-toggle" class="btn btn-secondary btn-sm">${localUi.timerPaused ? "Tiếp" : "Tạm dừng"}</button>
            </div>
          </div>

          <div class="paper-editor-wrap hr-editor-wrap">
            <div class="paper-gutter" id="co-gutter" style="font-size:${localUi.fontSizePx}px;">1</div>
            <textarea id="co-editor" class="paper-textarea" style="font-size:${localUi.fontSizePx}px;" placeholder="Viết code Python bằng tay (đã tắt hoàn toàn gợi ý/autocomplete)...">${escapeHtml(getDraft(current))}</textarea>
          </div>

          <div class="hr-actions-bar">
            <span class="muted" style="font-size:0.8rem;">Phím tắt: <code>Ctrl+Enter</code> chấm bài · <code>Tab</code> = 4 khoảng trắng</span>
            <button type="button" id="co-run-tests" class="btn btn-primary">${state.meta.mode === "local" || state.meta.pyodide_enabled ? "Chấm Test Case Python" : "Kiểm tra (Mở Rubric)"}</button>
          </div>

          <div class="hr-console">
            <div class="hr-console-tabs">
              <button type="button" class="hr-console-tab ${localUi.consoleTab === "tests" ? "active" : ""}" data-ctab="tests">Kết quả Test Cases</button>
              <button type="button" class="hr-console-tab ${localUi.consoleTab === "rubric" ? "active" : ""}" data-ctab="rubric">Rubric chấm tay</button>
              <button type="button" class="hr-console-tab ${localUi.consoleTab === "solution" ? "active" : ""}" data-ctab="solution">Lời giải chuẩn</button>
            </div>
            <div class="hr-console-body">${buildConsoleBody()}</div>
          </div>
        </section>
      </div>
    `
        : `<div class="card"><p class="muted">Không có bài tự luận nào trong bộ lọc hiện tại.</p></div>`
    }
  `;

  document.getElementById("co-filter").addEventListener("change", (e) => {
    localUi.topic = e.target.value;
    localUi.selectedId = null;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
    renderCoding(container, ctx);
  });

  document.getElementById("co-picker").addEventListener("change", (e) => {
    localUi.selectedId = e.target.value;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
    renderCoding(container, ctx);
  });

  document.getElementById("co-prev").addEventListener("click", () => {
    if (filtered.length <= 1) return;
    localUi.selectedId = filtered[(currentIdx - 1 + filtered.length) % filtered.length].id;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
    renderCoding(container, ctx);
  });

  document.getElementById("co-next").addEventListener("click", () => {
    if (filtered.length <= 1) return;
    localUi.selectedId = filtered[(currentIdx + 1) % filtered.length].id;
    localUi.lastResult = null;
    localUi.consoleTab = "tests";
    renderCoding(container, ctx);
  });

  if (!current) return;

  const runGrade = async () => {
    const editorEl = document.getElementById("co-editor");
    if (!editorEl) return;
    setDraft(current, editorEl.value);
    const btn = document.getElementById("co-run-tests");
    const origLabel = btn.textContent;
    btn.disabled = true;
    try {
      const res = await gradeCoding(current, editorEl.value, true, (msg) => {
        btn.textContent = msg;
      });
      localUi.lastResult = res;
      localUi.consoleTab = res.status === "static_rubric" || res.status === "missing_dependency" ? "rubric" : "tests";
      await refreshProgress();
      showToast(res.passed ? "Xuất sắc! Pass toàn bộ test case!" : res.error_message || "Xem chi tiết kết quả bên dưới.");
      renderCoding(container, ctx);
    } finally {
      btn.textContent = origLabel;
      btn.disabled = false;
    }
  };

  const editor = document.getElementById("co-editor");
  const gutter = document.getElementById("co-gutter");
  attachPaperEditor(editor, gutter, { onRun: runGrade });
  editor.addEventListener("input", () => {
    setDraft(current, editor.value);
  });

  container.querySelectorAll("[data-pmode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      localUi.paperMode = btn.dataset.pmode;
      renderCoding(container, ctx);
    });
  });

  document.getElementById("co-reset-editor").addEventListener("click", () => {
    setDraft(current, localUi.paperMode === "blank" ? "" : current.starter_code || "");
    renderCoding(container, ctx);
  });

  document.getElementById("co-font-dec").addEventListener("click", () => {
    localUi.fontSizePx = Math.max(12, localUi.fontSizePx - 1);
    renderCoding(container, ctx);
  });
  document.getElementById("co-font-inc").addEventListener("click", () => {
    localUi.fontSizePx = Math.min(20, localUi.fontSizePx + 1);
    renderCoding(container, ctx);
  });

  document.getElementById("co-timer-toggle").addEventListener("click", () => {
    localUi.timerPaused = !localUi.timerPaused;
    renderCoding(container, ctx);
  });

  localUi.timerHandle = setInterval(() => {
    const sw = document.getElementById("co-stopwatch");
    if (!sw) {
      clearStopwatch();
      return;
    }
    if (!localUi.timerPaused) {
      localUi.elapsedById[current.id] = (localUi.elapsedById[current.id] || 0) + 1;
      sw.textContent = formatDuration(localUi.elapsedById[current.id]);
    }
  }, 1000);

  document.getElementById("co-run-tests").addEventListener("click", runGrade);

  container.querySelectorAll("[data-ctab]").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      localUi.consoleTab = tabBtn.dataset.ctab;
      renderCoding(container, ctx);
    });
  });

  const saveRubricBtn = document.getElementById("co-save-rubric");
  if (saveRubricBtn) {
    const chks = Array.from(container.querySelectorAll(".coding-rubric-chk"));
    const maxPts = (current.rubric || []).reduce((acc, x) => acc + Number(x.points || 0), 0);
    const updateScoreText = () => {
      const earned = chks.reduce((acc, c) => acc + (c.checked ? Number(c.dataset.pts) : 0), 0);
      const lbl = document.getElementById("co-rubric-score");
      if (lbl) lbl.textContent = `${earned.toFixed(2)} / ${maxPts.toFixed(2)}đ`;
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
