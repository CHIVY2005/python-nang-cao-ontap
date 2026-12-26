import { gradeCoding, gradeTracing, submitExam } from "../api.js?v=20261226";
import { attachPaperEditor, escapeHtml, formatInlineCode, renderNumberedCode } from "../app.js?v=20261226";

const examUi = {
  selectedExamId: "exam_1",
  active: false,
  submitting: false,
  remainingSec: 5400,
  timerHandle: null,
  answers: {},
  gradingReport: null,
  savedCurrentAttempt: false,
};

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function renderExam(container, ctx) {
  const { state, refreshProgress, setExamLock, showToast } = ctx;
  const exams = state.content.mock_exams;
  const tracingMap = new Map(state.content.tracing.map((q) => [q.id, q]));
  const codingMap = new Map(state.content.coding.map((q) => [q.id, q]));

  if (!examUi.active && !examUi.gradingReport && state.focusId && exams.some((e) => e.id === state.focusId)) {
    examUi.selectedExamId = state.focusId;
    state.focusId = null;
  }

  const currentExam = exams.find((e) => e.id === examUi.selectedExamId) || exams[0];

  const stopTimer = () => {
    if (examUi.timerHandle) {
      clearInterval(examUi.timerHandle);
      examUi.timerHandle = null;
    }
  };

  const runGradeAndShowReport = async () => {
    if (examUi.submitting || !examUi.active) return;
    examUi.submitting = true;
    const submitBtn = document.getElementById("ex-submit");
    const abortBtn = document.getElementById("ex-abort");
    if (submitBtn) submitBtn.disabled = true;
    if (abortBtn) abortBtn.disabled = true;

    try {
      stopTimer();
      examUi.active = false;
      setExamLock(false);

      const usedSec = Math.max(0, currentExam.duration_minutes * 60 - examUi.remainingSec);
      const itemsReport = [];
      let needsManualRubric = false;

      for (const sec of currentExam.sections) {
        for (const it of sec.items) {
          if (it.question_type === "tracing") {
            const q = tracingMap.get(it.question_id);
            const ans = examUi.answers[it.question_id] || "";
            const res = await gradeTracing(q, ans, false);
            const earned = Number((it.points * res.score).toFixed(2));
            itemsReport.push({
              sectionTitle: sec.title,
              type: "tracing",
              question: q,
              submittedAnswer: ans,
              maxPoints: it.points,
              earnedPoints: earned,
              manualRubric: false,
              res,
            });
          } else {
            const q = codingMap.get(it.question_id);
            const code = examUi.answers[it.question_id] ?? q.starter_code ?? "";
            if (submitBtn) submitBtn.textContent = `Đang chấm: ${q.id}...`;
            const res = await gradeCoding(q, code, false, (msg) => {
              if (submitBtn) submitBtn.textContent = msg;
            });
            if (res.status === "static_rubric" || res.status === "missing_dependency") {
              needsManualRubric = true;
              itemsReport.push({
                sectionTitle: sec.title,
                type: "coding",
                question: q,
                submittedAnswer: code,
                maxPoints: it.points,
                earnedPoints: 0,
                manualRubric: true,
                checkedIndices: [],
                res,
              });
            } else {
              const ratio = res.total_tests > 0 ? res.passed_tests / res.total_tests : 0;
              const earned = Number((it.points * ratio).toFixed(2));
              itemsReport.push({
                sectionTitle: sec.title,
                type: "coding",
                question: q,
                submittedAnswer: code,
                maxPoints: it.points,
                earnedPoints: earned,
                manualRubric: false,
                res,
              });
            }
          }
        }
      }

      examUi.gradingReport = {
        examId: currentExam.id,
        durationSec: usedSec,
        items: itemsReport,
        needsManualRubric,
      };
      examUi.savedCurrentAttempt = false;

      if (!needsManualRubric) {
        const totalScore = itemsReport.reduce((acc, x) => acc + x.earnedPoints, 0);
        const breakdown = {};
        for (const x of itemsReport) {
          breakdown[x.sectionTitle] = Number(((breakdown[x.sectionTitle] || 0) + x.earnedPoints).toFixed(2));
        }
        await submitExam(currentExam.id, totalScore, breakdown, usedSec);
        examUi.savedCurrentAttempt = true;
        await refreshProgress();
        showToast(`Đã nộp bài! Tổng điểm: ${totalScore.toFixed(2)} / 10.0`);
      } else {
        showToast("Đã chấm phần Tracing — hãy tích Rubric tự chấm các câu Coding rồi bấm Lưu điểm!");
      }

      renderExam(container, ctx);
    } finally {
      examUi.submitting = false;
    }
  };

  if (!examUi.active && !examUi.gradingReport) {
    const historyRows = (state.progress.exam_history || [])
      .map(
        (h) => `
        <tr>
          <td>${escapeHtml(h.exam_id)}</td>
          <td><strong>${h.total_score} / 10</strong></td>
          <td>${Math.round(h.duration_sec / 60)} phút</td>
          <td>${escapeHtml(String(h.submitted_at).slice(0, 16).replace("T", " "))}</td>
        </tr>
      `
      )
      .join("");

    container.innerHTML = `
      <div class="card">
        <h3 style="margin-top:0;">Phòng Thi Thử 90 Phút (Đề đóng · Thang 10)</h3>
        <p class="muted">Khi bắt đầu làm bài, đồng hồ 90:00 sẽ đếm ngược và hệ thống tự động <strong>khóa tra cứu slide</strong> cũng như tắt mọi gợi ý code giống hệt thi giấy.</p>
        <div class="toolbar">
          <select id="ex-select">
            ${exams.map((e) => `<option value="${escapeHtml(e.id)}" ${e.id === currentExam.id ? "selected" : ""}>${escapeHtml(e.title)}</option>`).join("")}
          </select>
          <button type="button" id="ex-start" class="btn btn-primary">Bắt đầu thi thử (90:00)</button>
        </div>
        <div style="margin-top: 10px;">
          <strong>Cấu trúc ${escapeHtml(currentExam.title)}:</strong>
          <ul>
            ${currentExam.sections.map((s) => `<li>${escapeHtml(s.title)} — <strong>${s.points.toFixed(1)} điểm</strong></li>`).join("")}
          </ul>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top:0;">Lịch sử điểm thi thử</h3>
        ${
          historyRows
            ? `<table class="trace-table"><thead><tr><th>Đề thi</th><th>Điểm</th><th>Thời gian làm</th><th>Thời điểm nộp</th></tr></thead><tbody>${historyRows}</tbody></table>`
            : `<p class="muted">Chưa có bài thi thử nào được nộp.</p>`
        }
      </div>
    `;

    document.getElementById("ex-select").addEventListener("change", (e) => {
      examUi.selectedExamId = e.target.value;
      renderExam(container, ctx);
    });

    document.getElementById("ex-start").addEventListener("click", () => {
      examUi.active = true;
      examUi.remainingSec = currentExam.duration_minutes * 60;
      examUi.answers = {};
      examUi.gradingReport = null;
      setExamLock(true);
      stopTimer();
      examUi.timerHandle = setInterval(() => {
        examUi.remainingSec -= 1;
        const clockEl = document.getElementById("ex-clock");
        if (clockEl) clockEl.textContent = formatClock(Math.max(0, examUi.remainingSec));
        if (examUi.remainingSec <= 0) {
          runGradeAndShowReport();
        }
      }, 1000);
      renderExam(container, ctx);
    });
    return;
  }

  if (examUi.active) {
    const sectionsHtml = currentExam.sections
      .map(
        (sec, sIdx) => `
        <div class="card">
          <h3 style="margin-top:0;">${escapeHtml(sec.title)} <span class="pill pill-accent">${sec.points.toFixed(1)}đ</span></h3>
          ${sec.items
            .map((it, iIdx) => {
              if (it.question_type === "tracing") {
                const q = tracingMap.get(it.question_id);
                const val = examUi.answers[q.id] || "";
                return `
                  <div style="margin-bottom: 16px; border-top: 1px solid var(--border); padding-top: 10px;">
                    <strong>Câu ${sIdx + 1}.${iIdx + 1} (${it.points.toFixed(1)}đ): ${escapeHtml(q.title)}</strong>
                    ${renderNumberedCode(q.code)}
                    <textarea class="plain-output-area ex-tr-input" data-qid="${escapeHtml(q.id)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Ghi kết quả print() từng dòng...">${escapeHtml(val)}</textarea>
                  </div>
                `;
              }
              const q = codingMap.get(it.question_id);
              const val = examUi.answers[q.id] ?? q.starter_code ?? "";
              const exSample = (q.sample_io || [])
                .map((s) => `Input: ${s.input}\nOutput: ${s.output}`)
                .join("\n---\n");
              return `
                <div style="margin-bottom: 16px; border-top: 1px solid var(--border); padding-top: 10px;">
                  <div class="toolbar" style="justify-content:space-between; margin-bottom:6px;">
                    <strong>Câu ${sIdx + 1}.${iIdx + 1} (${it.points.toFixed(1)}đ): ${escapeHtml(q.title)}</strong>
                    <button type="button" class="btn btn-secondary btn-sm ex-blank-btn" data-qid="${escapeHtml(q.id)}">Giấy trắng</button>
                  </div>
                  <div style="background: var(--surface-alt); border: 1px solid var(--border); padding: 10px 12px; border-radius: 8px;">${formatInlineCode(q.prompt)}</div>
                  ${exSample ? `<pre style="background:#fff; border:1px solid var(--border); padding:8px; border-radius:6px; font-size:0.82rem; margin:6px 0;">${escapeHtml(exSample)}</pre>` : ""}
                  <div class="paper-editor-wrap">
                    <div class="paper-gutter" id="ex-gutter-${escapeHtml(q.id)}">1</div>
                    <textarea class="paper-textarea ex-co-input" data-qid="${escapeHtml(q.id)}" data-gutter="ex-gutter-${escapeHtml(q.id)}">${escapeHtml(val)}</textarea>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
      `
      )
      .join("");

    container.innerHTML = `
      <div class="exam-banner">
        <div>
          <strong>${escapeHtml(currentExam.title)}</strong>
          <div style="font-size: 0.82rem; opacity: 0.85;">Chế độ Đề đóng: Đã khóa tra slide &amp; gợi ý code</div>
        </div>
        <div class="toolbar" style="margin:0;">
          <span id="ex-clock" class="exam-timer">${formatClock(examUi.remainingSec)}</span>
          <button type="button" id="ex-submit" class="btn btn-success">Nộp bài &amp; Chấm điểm</button>
          <button type="button" id="ex-abort" class="btn btn-danger btn-sm">Hủy bài</button>
        </div>
      </div>
      ${sectionsHtml}
    `;

    container.querySelectorAll(".ex-tr-input").forEach((el) => {
      el.addEventListener("input", () => {
        examUi.answers[el.dataset.qid] = el.value;
      });
    });

    container.querySelectorAll(".ex-co-input").forEach((el) => {
      const gutter = document.getElementById(el.dataset.gutter);
      attachPaperEditor(el, gutter);
      el.addEventListener("input", () => {
        examUi.answers[el.dataset.qid] = el.value;
      });
    });

    container.querySelectorAll(".ex-blank-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = btn.dataset.qid;
        examUi.answers[qid] = "";
        const ta = container.querySelector(`.ex-co-input[data-qid="${qid}"]`);
        if (ta) {
          ta.value = "";
          ta.dispatchEvent(new Event("input", { bubbles: true }));
        }
      });
    });

    document.getElementById("ex-submit").addEventListener("click", runGradeAndShowReport);
    document.getElementById("ex-abort").addEventListener("click", () => {
      stopTimer();
      examUi.active = false;
      examUi.gradingReport = null;
      setExamLock(false);
      renderExam(container, ctx);
    });
    return;
  }

  // Grading report view
  const report = examUi.gradingReport;
  const totalScore = report.items.reduce((acc, x) => acc + x.earnedPoints, 0);

  const reportCards = report.items
    .map((item, idx) => {
      if (item.type === "tracing") {
        const diffRows = (item.res.line_diffs || [])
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
          <div class="card">
            <div class="toolbar" style="justify-content:space-between;">
              <strong>${escapeHtml(item.sectionTitle)} — ${escapeHtml(item.question.title)}</strong>
              <span class="pill ${item.res.passed ? "pill-success" : "pill-danger"}">${item.earnedPoints.toFixed(2)} / ${item.maxPoints.toFixed(2)}đ</span>
            </div>
            <table class="diff-table">
              <thead><tr><th>Dòng</th><th>Trạng thái</th><th>Bạn đã nhập</th><th>Đáp án chuẩn</th></tr></thead>
              <tbody>${diffRows}</tbody>
            </table>
            <details style="margin-top:8px;">
              <summary style="cursor:pointer; font-weight:600;">Xem trace từng bước</summary>
              <table class="trace-table">
                <thead><tr><th>Dòng</th><th>Trạng thái</th><th>Output</th><th>Giải thích</th></tr></thead>
                <tbody>${(item.res.step_trace || []).map((st) => `<tr><td>L${st.line}</td><td><code>${escapeHtml(st.state)}</code></td><td><pre style="margin:0;">${escapeHtml(st.output)}</pre></td><td>${escapeHtml(st.explanation)}</td></tr>`).join("")}</tbody>
              </table>
            </details>
          </div>
        `;
      }
      if (item.manualRubric) {
        const rawMax = (item.question.rubric || []).reduce((acc, r) => acc + Number(r.points || 0), 0);
        return `
          <div class="card" style="border-color: var(--warn);">
            <div class="toolbar" style="justify-content:space-between;">
              <strong>${escapeHtml(item.sectionTitle)} — ${escapeHtml(item.question.title)} (Tự chấm Rubric)</strong>
              <span class="pill pill-warn" id="ex-item-pts-${idx}">${item.earnedPoints.toFixed(2)} / ${item.maxPoints.toFixed(2)}đ</span>
            </div>
            <p class="muted" style="margin:4px 0;">Bài bạn đã viết (đối chiếu để tích điểm Rubric):</p>
            ${renderNumberedCode(item.submittedAnswer)}
            ${(item.question.rubric || [])
              .map(
                (rb, rIdx) => `
              <label class="rubric-item">
                <input type="checkbox" class="ex-rubric-chk" data-item-idx="${idx}" data-raw-pts="${rb.points}" data-raw-max="${rawMax}" data-max-pts="${item.maxPoints}" ${item.checkedIndices.includes(rIdx) ? "checked" : ""} data-ridx="${rIdx}" />
                <span><strong>[${rb.points}đ]</strong> ${escapeHtml(rb.criterion)}</span>
              </label>
            `
              )
              .join("")}
            <details style="margin-top:8px;">
              <summary style="cursor:pointer; font-weight:600;">Xem lời giải tham khảo</summary>
              ${item.question.loop_solution ? `<p class="muted" style="margin:6px 0 2px;"><strong>Cách 1: Vòng lặp for cơ bản (dễ viết giấy)</strong></p>${renderNumberedCode(item.question.loop_solution)}<p class="muted" style="margin:6px 0 2px;"><strong>Cách 2: Viết gọn</strong></p>` : ""}
              ${renderNumberedCode(item.question.reference_solution)}
            </details>
          </div>
        `;
      }
      return `
        <div class="card">
          <div class="toolbar" style="justify-content:space-between;">
            <strong>${escapeHtml(item.sectionTitle)} — ${escapeHtml(item.question.title)}</strong>
            <span class="pill ${item.res.passed ? "pill-success" : "pill-danger"}">${item.earnedPoints.toFixed(2)} / ${item.maxPoints.toFixed(2)}đ (${item.res.passed_tests}/${item.res.total_tests} tests)</span>
          </div>
          ${item.res.error_message ? `<p style="color:var(--danger);">${escapeHtml(item.res.error_message)}</p>` : ""}
          <details style="margin-bottom:6px;">
            <summary style="cursor:pointer; font-weight:600;">Xem bài bạn đã viết</summary>
            ${renderNumberedCode(item.submittedAnswer)}
          </details>
          <details>
            <summary style="cursor:pointer; font-weight:600;">Xem lời giải tham khảo</summary>
            ${item.question.loop_solution ? `<p class="muted" style="margin:6px 0 2px;"><strong>Cách 1: Vòng lặp for cơ bản (dễ viết giấy)</strong></p>${renderNumberedCode(item.question.loop_solution)}<p class="muted" style="margin:6px 0 2px;"><strong>Cách 2: Viết gọn</strong></p>` : ""}
            ${renderNumberedCode(item.question.reference_solution)}
          </details>
        </div>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="card" style="border-color: var(--primary);">
      <div class="toolbar" style="justify-content: space-between;">
        <div>
          <h2 style="margin:0;">Kết quả ${escapeHtml(currentExam.title)}</h2>
          <p class="muted" style="margin:4px 0 0;">Thời gian làm: ${Math.round(report.durationSec / 60)} phút</p>
        </div>
        <div style="text-align:right;">
          <div id="ex-total-score" style="font-size:2rem; font-weight:800; color:var(--primary);">${totalScore.toFixed(2)} / 10.0</div>
          ${
            !examUi.savedCurrentAttempt
              ? `<button type="button" id="ex-save-manual" class="btn btn-success">Lưu điểm vào lịch sử</button>`
              : `<span class="pill pill-success">Đã lưu vào lịch sử</span>`
          }
          <button type="button" id="ex-back" class="btn btn-secondary">Quay lại danh sách đề</button>
        </div>
      </div>
    </div>
    ${reportCards}
  `;

  container.querySelectorAll(".ex-rubric-chk").forEach((chk) => {
    chk.addEventListener("change", () => {
      const idx = Number(chk.dataset.itemIdx);
      const item = report.items[idx];
      const allChks = Array.from(container.querySelectorAll(`.ex-rubric-chk[data-item-idx="${idx}"]`));
      item.checkedIndices = allChks.filter((c) => c.checked).map((c) => Number(c.dataset.ridx));
      const rawEarned = allChks.reduce((acc, c) => acc + (c.checked ? Number(c.dataset.rawPts) : 0), 0);
      const rawMax = Number(chk.dataset.rawMax) || 1;
      item.earnedPoints = Number(((rawEarned / rawMax) * item.maxPoints).toFixed(2));
      document.getElementById(`ex-item-pts-${idx}`).textContent = `${item.earnedPoints.toFixed(2)} / ${item.maxPoints.toFixed(2)}đ`;
      const newTotal = report.items.reduce((acc, x) => acc + x.earnedPoints, 0);
      document.getElementById("ex-total-score").textContent = `${newTotal.toFixed(2)} / 10.0`;
    });
  });

  const saveManualBtn = document.getElementById("ex-save-manual");
  if (saveManualBtn) {
    saveManualBtn.addEventListener("click", async () => {
      const finalTotal = report.items.reduce((acc, x) => acc + x.earnedPoints, 0);
      const breakdown = {};
      for (const x of report.items) {
        breakdown[x.sectionTitle] = Number(((breakdown[x.sectionTitle] || 0) + x.earnedPoints).toFixed(2));
      }
      await submitExam(report.examId, finalTotal, breakdown, report.durationSec);
      examUi.savedCurrentAttempt = true;
      await refreshProgress();
      showToast(`Đã lưu điểm ${finalTotal.toFixed(2)} / 10.0!`);
      renderExam(container, ctx);
    });
  }

  document.getElementById("ex-back").addEventListener("click", () => {
    examUi.gradingReport = null;
    renderExam(container, ctx);
  });
}
