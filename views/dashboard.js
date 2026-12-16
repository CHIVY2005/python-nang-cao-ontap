import { exportProgress, importProgress, saveDay } from "../api.js";
import { escapeHtml, renderSlideRefBadge } from "../app.js";

export function renderDashboard(container, ctx) {
  const { state, navigate, refreshProgress, renderCurrentView, showToast } = ctx;
  const { curriculum, tracing, coding, flashcards } = state.content;
  const progress = state.progress;
  const stats = progress.stats;

  const tracingMap = new Map(tracing.map((q) => [q.id, q]));
  const codingMap = new Map(coding.map((q) => [q.id, q]));

  const wrongHtml = progress.wrong_queue.length
    ? progress.wrong_queue
        .map((w) => {
          const item = w.kind === "tracing" ? tracingMap.get(w.question_id) : codingMap.get(w.question_id);
          const title = item ? item.title : w.question_id;
          return `
            <div class="rubric-item" style="justify-content: space-between; align-items: center;">
              <div>
                <span class="pill ${w.kind === "tracing" ? "pill-accent" : "pill-warn"}">${w.kind === "tracing" ? "Tracing" : "Coding"}</span>
                <strong>${escapeHtml(title)}</strong>
              </div>
              <button type="button" class="btn btn-primary btn-sm jump-wrong-btn" data-kind="${w.kind}" data-qid="${escapeHtml(w.question_id)}">Làm lại ngay</button>
            </div>
          `;
        })
        .join("")
    : `<p class="muted">Tuyệt vời! Chưa có câu nào trong hàng đợi câu sai.</p>`;

  const daysHtml = curriculum
    .map((d) => {
      const saved = progress.days[String(d.day)] || { completed: false, notes: "" };
      const slidesHtml = d.slide_refs
        .map((r) => renderSlideRefBadge(r.file, String(r.pages).split("-")[0].trim(), `${r.file} (tr. ${r.pages})`))
        .join(" ");

      const traceBtns = d.tracing_ids
        .map((tid) => {
          const tq = tracingMap.get(tid);
          return `<button type="button" class="btn btn-secondary btn-sm jump-q-btn" data-tab="tracing" data-qid="${escapeHtml(tid)}">Tracing: ${escapeHtml(tq ? tq.title.slice(0, 32) : tid)}</button>`;
        })
        .join(" ");

      const codeBtns = d.coding_ids
        .map((cid) => {
          const cq = codingMap.get(cid);
          return `<button type="button" class="btn btn-secondary btn-sm jump-q-btn" data-tab="coding" data-qid="${escapeHtml(cid)}">Code: ${escapeHtml(cq ? cq.title.slice(0, 32) : cid)}</button>`;
        })
        .join(" ");

      const fcBtns = d.flashcard_topics
        .map(
          (tp) =>
            `<button type="button" class="btn btn-secondary btn-sm jump-fc-btn" data-topic="${escapeHtml(tp)}">Flashcard ${escapeHtml(tp.toUpperCase())}</button>`
        )
        .join(" ");

      const examBtn = d.mock_exam_id
        ? `<button type="button" class="btn btn-primary btn-sm jump-q-btn" data-tab="exam" data-qid="${escapeHtml(d.mock_exam_id)}">Thi thử: ${escapeHtml(d.mock_exam_id)}</button>`
        : "";

      return `
        <div class="day-card ${saved.completed ? "done" : ""}">
          <div class="toolbar" style="justify-content: space-between; margin-bottom: 6px;">
            <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
              <input type="checkbox" class="day-check" data-day="${d.day}" ${saved.completed ? "checked" : ""} />
              <strong>${escapeHtml(d.title)}</strong>
            </label>
            <span class="pill ${saved.completed ? "pill-success" : "pill-muted"}">${saved.completed ? "Đã xong" : "Chưa xong"}</span>
          </div>
          <p class="muted" style="margin: 4px 0 8px;">${escapeHtml(d.goal)}</p>
          <div class="toolbar" style="margin-bottom: 8px;">${slidesHtml}</div>
          <div class="toolbar" style="margin-bottom: 8px;">${fcBtns} ${traceBtns} ${codeBtns} ${examBtn}</div>
          <div style="display:flex; gap:8px; align-items:center;">
            <input type="text" class="day-note-input" data-day="${d.day}" value="${escapeHtml(saved.notes)}" placeholder="Ghi chú phần cần xem lại..." style="flex:1;" />
            <button type="button" class="btn btn-secondary btn-sm save-note-btn" data-day="${d.day}">Lưu ghi chú</button>
          </div>
        </div>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="grid-4">
      <div class="stat-card">
        <div class="stat-label">Tiến độ lộ trình 12 ngày</div>
        <div class="stat-value">${stats.completed_days} / 12</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Flashcards đã ôn (Đến hạn: ${stats.due_cards})</div>
        <div class="stat-value">${stats.reviewed_cards} / ${flashcards.length}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Câu cần làm lại (Wrong Queue)</div>
        <div class="stat-value">${stats.wrong_count}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Điểm thi thử cao nhất (${stats.exams_taken} lần)</div>
        <div class="stat-value">${stats.best_exam_score !== null ? `${stats.best_exam_score} / 10` : "—"}</div>
      </div>
    </div>

    <div class="card">
      <div class="toolbar" style="justify-content: space-between;">
        <div>
          <strong>Đồng bộ tiến độ &amp; Chia sẻ cho bạn bè</strong>
          <p class="muted" style="margin:2px 0 0;">Xuất file JSON để chuyển tiến độ giữa máy cá nhân và bản Web Tĩnh, hoặc gửi cho bạn bè so điểm thi thử.</p>
        </div>
        <div class="toolbar" style="margin:0;">
          <button type="button" id="btn-export-progress" class="btn btn-secondary">Xuất tiến độ (.json)</button>
          <label class="btn btn-primary" style="cursor:pointer;">
            Nhập tiến độ (.json)
            <input type="file" id="input-import-progress" accept=".json,application/json" class="hidden" />
          </label>
        </div>
      </div>
    </div>

    <div class="card">
      <h3 style="margin-top:0;">Hàng đợi câu sai cần vá ngay</h3>
      ${wrongHtml}
    </div>

    <div class="card">
      <h3 style="margin-top:0;">Lộ trình chi tiết 12 ngày (Chốt 10 điểm đề đóng)</h3>
      ${daysHtml}
    </div>
  `;

  container.querySelectorAll(".jump-wrong-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      navigate(btn.dataset.kind === "tracing" ? "tracing" : "coding", { focusId: btn.dataset.qid });
    });
  });

  container.querySelectorAll(".jump-q-btn").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.dataset.tab, { focusId: btn.dataset.qid }));
  });

  container.querySelectorAll(".jump-fc-btn").forEach((btn) => {
    btn.addEventListener("click", () => navigate("flashcards", { focusTopic: btn.dataset.topic }));
  });

  container.querySelectorAll(".day-check").forEach((chk) => {
    chk.addEventListener("change", async () => {
      const day = Number(chk.dataset.day);
      const noteEl = container.querySelector(`.day-note-input[data-day="${day}"]`);
      await saveDay(day, chk.checked, noteEl ? noteEl.value : "");
      await refreshProgress();
      showToast(`Đã cập nhật Ngày ${day}`);
      renderCurrentView();
    });
  });

  container.querySelectorAll(".save-note-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const day = Number(btn.dataset.day);
      const chk = container.querySelector(`.day-check[data-day="${day}"]`);
      const noteEl = container.querySelector(`.day-note-input[data-day="${day}"]`);
      await saveDay(day, chk ? chk.checked : false, noteEl ? noteEl.value : "");
      await refreshProgress();
      showToast(`Đã lưu ghi chú Ngày ${day}`);
    });
  });

  document.getElementById("btn-export-progress").addEventListener("click", async () => {
    const data = await exportProgress();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "exam-progress-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Đã tải xuống exam-progress-backup.json");
  });

  document.getElementById("input-import-progress").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await importProgress(parsed);
      await refreshProgress();
      showToast("Đã nhập tiến độ thành công!");
      renderCurrentView();
    } catch (err) {
      showToast(`Lỗi nhập file: ${err.message}`);
    }
  });
}
