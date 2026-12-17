import { exportProgress, importProgress, saveDay } from "../api.js";
import { EXAM_TOPICS, escapeHtml, renderSlideRefBadge } from "../app.js";

const KIND_META = {
  tracing: { label: "Tracing", tab: "tracing", badge: "pill-accent" },
  debug: { label: "Tìm lỗi", tab: "debug", badge: "pill-danger" },
  coding: { label: "Tự luận", tab: "coding", badge: "pill-warn" },
  quiz: { label: "Trắc nghiệm", tab: "quiz", badge: "pill-muted" },
};

export function renderDashboard(container, ctx) {
  const { state, navigate, refreshProgress, renderCurrentView, showToast } = ctx;
  const { curriculum, tracing, coding, flashcards } = state.content;
  const debugItems = state.content.debug || [];
  const quizItems = state.content.quiz || [];
  const progress = state.progress;
  const stats = progress.stats;

  const tracingMap = new Map(tracing.map((q) => [q.id, q]));
  const debugMap = new Map(debugItems.map((q) => [q.id, q]));
  const codingMap = new Map(coding.map((q) => [q.id, q]));
  const quizMap = new Map(quizItems.map((q) => [q.id, q]));

  const totalDays = curriculum.length || 4;
  const doneDays = curriculum.filter((d) => progress.days[String(d.day)]?.completed).length;

  const wrongHtml = progress.wrong_queue.length
    ? progress.wrong_queue
        .map((w) => {
          const meta = KIND_META[w.kind] || { label: w.kind, tab: "coding", badge: "pill-muted" };
          let item = null;
          if (w.kind === "tracing") item = tracingMap.get(w.question_id);
          else if (w.kind === "debug") item = debugMap.get(w.question_id);
          else if (w.kind === "quiz") item = quizMap.get(w.question_id);
          else item = codingMap.get(w.question_id);
          const title = item ? item.title || item.question : w.question_id;
          return `
            <div class="rubric-item" style="justify-content: space-between; align-items: center;">
              <div>
                <span class="pill ${meta.badge}">${escapeHtml(meta.label)}</span>
                <strong>${escapeHtml(title)}</strong>
              </div>
              <button type="button" class="btn btn-primary btn-sm jump-wrong-btn" data-tab="${meta.tab}" data-qid="${escapeHtml(w.question_id)}">Làm lại ngay</button>
            </div>
          `;
        })
        .join("")
    : `<p class="muted">Tuyệt vời! Chưa có câu nào trong hàng đợi câu sai.</p>`;

  const topicsHtml = EXAM_TOPICS.map((tp) => {
    const trCnt = tracing.filter((x) => x.topic === tp.id).length;
    const dbgCnt = debugItems.filter((x) => x.topic === tp.id).length;
    const coCnt = coding.filter((x) => x.topic === tp.id).length;
    const qzCnt = quizItems.filter((x) => x.topic === tp.id).length;
    const fcCnt = flashcards.filter((x) => x.topic === tp.id).length;
    return `
      <div class="topic-card">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong>${escapeHtml(tp.short)}</strong>
            ${renderSlideRefBadge(tp.slide, tp.page, "Slide")}
          </div>
          <div class="muted" style="font-size:0.8rem; margin-top:2px;">${escapeHtml(tp.title)}</div>
        </div>
        <div class="toolbar" style="margin:0; gap:5px;">
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="tracing" data-topic="${tp.id}">Tracing (${trCnt})</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="debug" data-topic="${tp.id}">Tìm lỗi (${dbgCnt})</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="coding" data-topic="${tp.id}">Code (${coCnt})</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="quiz" data-topic="${tp.id}">Trắc nghiệm (${qzCnt})</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="flashcards" data-topic="${tp.id}">Thẻ (${fcCnt})</button>
        </div>
      </div>
    `;
  }).join("");

  const daysHtml = curriculum
    .map((d) => {
      const saved = progress.days[String(d.day)] || { completed: false, notes: "" };
      const slidesHtml = (d.slide_refs || [])
        .map((r) => renderSlideRefBadge(r.file, String(r.pages).split("-")[0].trim(), `${r.file} (tr. ${r.pages})`))
        .join(" ");

      const traceBtns = (d.tracing_ids || [])
        .slice(0, 4)
        .map((tid) => {
          const tq = tracingMap.get(tid);
          return `<button type="button" class="btn btn-secondary btn-sm jump-q-btn" data-tab="tracing" data-qid="${escapeHtml(tid)}">Trace: ${escapeHtml(tq ? tq.title.slice(0, 26) : tid)}</button>`;
        })
        .join(" ");

      const debugBtns = (d.debug_ids || [])
        .slice(0, 4)
        .map((did) => {
          const dq = debugMap.get(did);
          return `<button type="button" class="btn btn-secondary btn-sm jump-q-btn" data-tab="debug" data-qid="${escapeHtml(did)}">Debug: ${escapeHtml(dq ? dq.title.slice(0, 26) : did)}</button>`;
        })
        .join(" ");

      const codeBtns = (d.coding_ids || [])
        .slice(0, 4)
        .map((cid) => {
          const cq = codingMap.get(cid);
          return `<button type="button" class="btn btn-secondary btn-sm jump-q-btn" data-tab="coding" data-qid="${escapeHtml(cid)}">Code: ${escapeHtml(cq ? cq.title.slice(0, 26) : cid)}</button>`;
        })
        .join(" ");

      const quizBtns = (d.quiz_topics || [])
        .slice(0, 3)
        .map(
          (tp) =>
            `<button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="quiz" data-topic="${escapeHtml(tp)}">Trắc nghiệm ${escapeHtml(tp.toUpperCase())}</button>`
        )
        .join(" ");

      const examIds = Array.isArray(d.mock_exam_ids) ? d.mock_exam_ids : d.mock_exam_id ? [d.mock_exam_id] : [];
      const examBtns = examIds
        .map(
          (eid) =>
            `<button type="button" class="btn btn-primary btn-sm jump-q-btn" data-tab="exam" data-qid="${escapeHtml(eid)}">Thi thử: ${escapeHtml(eid)}</button>`
        )
        .join(" ");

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
          <div class="toolbar" style="margin-bottom: 8px;">${traceBtns} ${debugBtns} ${codeBtns} ${quizBtns} ${examBtns}</div>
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
        <div class="stat-label">Tiến độ lộ trình 4 ngày</div>
        <div class="stat-value">${doneDays} / ${totalDays}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Thẻ thực chiến (Đến hạn: ${stats.due_cards})</div>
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
          <strong>Luyện theo 8 Chủ đề Slide Ôn Tập Cuối Kỳ (OnTap tr. 3)</strong>
          <p class="muted" style="margin:2px 0 0;">Chọn thẳng từng chủ đề để luyện Code Tracing, Tìm lỗi sai, Tự luận viết tay, Trắc nghiệm hoặc Flashcard.</p>
        </div>
      </div>
      <div class="topic-grid">${topicsHtml}</div>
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
      <h3 style="margin-top:0;">Lộ trình nước rút 4 ngày (Chốt 10 điểm đề đóng)</h3>
      ${daysHtml}
    </div>
  `;

  container.querySelectorAll(".jump-wrong-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      navigate(btn.dataset.tab, { focusId: btn.dataset.qid });
    });
  });

  container.querySelectorAll(".jump-q-btn").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.dataset.tab, { focusId: btn.dataset.qid }));
  });

  container.querySelectorAll(".jump-topic-btn").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.dataset.tab, { focusTopic: btn.dataset.topic }));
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
