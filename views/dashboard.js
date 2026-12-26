import { exportProgress, importProgress } from "../api.js?v=20261226";
import { EXAM_TOPICS, escapeHtml, renderSlideRefBadge } from "../app.js?v=20261226";

const KIND_META = {
  tracing: { label: "Tracing", tab: "tracing", badge: "pill-accent" },
  debug: { label: "Tìm lỗi", tab: "debug", badge: "pill-danger" },
  coding: { label: "Tự luận", tab: "coding", badge: "pill-warn" },
  quiz: { label: "Trắc nghiệm", tab: "quiz", badge: "pill-muted" },
};

export function renderDashboard(container, ctx) {
  const { state, navigate, refreshProgress, renderCurrentView, showToast } = ctx;
  const { tracing, coding, flashcards } = state.content;
  const debugItems = state.content.debug || [];
  const quizItems = state.content.quiz || [];
  const mockExams = state.content.mock_exams || [];
  const progress = state.progress;
  const stats = progress.stats;

  const tracingMap = new Map(tracing.map((q) => [q.id, q]));
  const debugMap = new Map(debugItems.map((q) => [q.id, q]));
  const codingMap = new Map(coding.map((q) => [q.id, q]));
  const quizMap = new Map(quizItems.map((q) => [q.id, q]));

  const totalBank = tracing.length + coding.length + debugItems.length + quizItems.length;
  const trW1 = tracing.filter((x) => x.warmup).length;
  const coW2 = coding.filter((x) => x.warmup && x.exam_group === "dang2").length;
  const coW3 = coding.filter((x) => x.warmup && x.exam_group === "dang3").length;
  const coW4 = coding.filter((x) => x.warmup && x.exam_group === "dang4").length;
  const coW5 = coding.filter((x) => x.warmup && x.exam_group === "dang5").length;

  const chCount = (topic) => coding.filter((x) => x.topic === topic).length;
  const ch1Count = chCount("ch1");
  const ch2Count = chCount("ch2");
  const ch3Count = chCount("ch3");
  const ch5Count = chCount("ch5");
  const ch6Count = chCount("ch6");
  const ch7Count = chCount("ch7");
  const ch8Count = chCount("ch8");

  const predictedExam = mockExams[0];
  const predictedListHtml = predictedExam
    ? predictedExam.sections
        .map(
          (s) =>
            `<li><strong>${escapeHtml(s.title.split("—")[0].trim())}</strong> (${s.points.toFixed(1)}đ): <span class="muted">${escapeHtml(
              s.items
                .map((it) => {
                  const q = it.question_type === "tracing" ? tracingMap.get(it.question_id) : codingMap.get(it.question_id);
                  return q ? q.title.replace(/^\[[^\]]+\]\s*/, "") : it.question_id;
                })
                .join(" + ")
            )}</span></li>`
        )
        .join("")
    : "";

  const heroCardsHtml = `
    <div class="hero-cards-2">
      <div class="card exam-predict-card">
        <div>
          <div class="toolbar" style="justify-content:space-between; margin-bottom:6px;">
            <span class="pill pill-accent">ĐỀ DỰ ĐOÁN CAO NHẤT</span>
            <span class="pill pill-success">90 phút · Đề đóng · 10đ</span>
          </div>
          <h3 style="margin:4px 0 6px;">Đề Tủ Số 1 — Sát OnTap &amp; TH 5_OOP nhất</h3>
          <p class="muted" style="margin:0 0 8px;">Gồm đúng 5 phần trọng tâm ra thi, có sẵn lời giải theo <strong>tư duy vòng lặp for cơ bản</strong> sau khi nộp:</p>
          <ul style="margin:0 0 12px; padding-left:18px; font-size:0.86rem;">
            ${predictedListHtml}
          </ul>
        </div>
        <div class="toolbar" style="margin:0; gap:8px;">
          <button type="button" class="btn btn-primary jump-q-btn" data-tab="exam" data-qid="exam_1">Làm ngay Đề Dự Đoán (90:00)</button>
          <button type="button" class="btn btn-secondary btn-sm jump-q-btn" data-tab="exam" data-qid="exam_2">Đề 2</button>
          <button type="button" class="btn btn-secondary btn-sm jump-q-btn" data-tab="exam" data-qid="exam_3">Đề 3</button>
        </div>
      </div>

      <div class="card">
        <div>
          <div class="toolbar" style="justify-content:space-between; margin-bottom:6px;">
            <span class="pill pill-warn">SỔ TAY CÚ PHÁP</span>
            <span class="pill pill-muted">Tư duy vòng lặp for</span>
          </div>
          <h3 style="margin:4px 0 6px;">Các Cú Pháp Hay Dùng &amp; Khuôn Vòng Lặp Cơ Bản</h3>
          <p class="muted" style="margin:0 0 8px;">Dành cho bạn đang yếu viết code — không viết tắt rối mắt, tách từng bước rõ ràng:</p>
          <ul style="margin:0 0 12px; padding-left:18px; font-size:0.86rem;">
            <li><strong>Vòng lặp cơ bản:</strong> tổng (<code>tong = tong + x</code>), đếm, lọc (<code>kq.append(x)</code>), tìm min/max bằng <code>for</code>.</li>
            <li><strong>Tách chuỗi → Dict:</strong> <code>s.split(',')</code> → ép <code>int/float</code> → kiểm tra <code>if k not in d:</code>.</li>
            <li><strong>Tách hàm <code>def</code>:</strong> thay <code>lambda</code> phức tạp trong <code>sorted/map/filter</code> + khung Decorator 6 dòng.</li>
            <li><strong>OOP &amp; NumPy/Pandas:</strong> <code>super().__init__</code>, <code>PHANSO</code>, <code>.copy()</code>, lọc <code>dk1 &amp; dk2</code>, <code>groupby().agg()</code>.</li>
          </ul>
        </div>
        <div class="toolbar" style="margin:0; gap:8px;">
          <button type="button" class="btn btn-success jump-topic-btn" data-tab="syntax" data-topic="all">Mở Bảng Cú Pháp &amp; Vòng lặp →</button>
        </div>
      </div>
    </div>
  `;

  const fiveTypesHtml = `
    <div style="display:flex; flex-direction:column; gap:10px;">
      <div class="rubric-item" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <span class="pill pill-accent">Dạng 1 · ~2đ</span>
          <strong>Code Tracing &amp; Quản lý biến</strong>
          <span class="muted" style="font-size:0.85rem;">(alias, rebinding, copy, LEGB, list/set/dict)</span>
        </div>
        <div class="toolbar" style="margin:0; gap:6px;">
          <button type="button" class="btn btn-primary btn-sm jump-topic-btn" data-tab="tracing" data-topic="warmup_dang1">${trW1} bài làm quen</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="tracing" data-topic="all">Tất cả Tracing (${tracing.length})</button>
        </div>
      </div>

      <div class="rubric-item" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <span class="pill pill-success">Dạng 2 · ~2đ</span>
          <strong>Chuỗi, List, Tuple, Set &amp; Dictionary</strong>
          <span class="muted" style="font-size:0.85rem;">(split, int/float, dict, min/max/sum, set)</span>
        </div>
        <div class="toolbar" style="margin:0; gap:6px;">
          <button type="button" class="btn btn-primary btn-sm jump-topic-btn" data-tab="coding" data-topic="warmup_dang2">${coW2} bài làm quen</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="coding" data-topic="ch1">Tất cả Code Ch.1 (${ch1Count})</button>
        </div>
      </div>

      <div class="rubric-item" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <span class="pill pill-warn">Dạng 3 · ~2đ</span>
          <strong>HOF, Closure, Decorator &amp; Tuần tự</strong>
          <span class="muted" style="font-size:0.85rem;">(tách def cho sorted/map/filter, wraps, iterator, yield)</span>
        </div>
        <div class="toolbar" style="margin:0; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm jump-topic-btn" data-tab="coding" data-topic="warmup_dang3">${coW3} bài làm quen</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="coding" data-topic="ch2">Code Ch.2 HOF (${ch2Count})</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="coding" data-topic="ch3">Code Ch.3 Tuần tự (${ch3Count})</button>
        </div>
      </div>

      <div class="rubric-item" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <span class="pill pill-danger">Dạng 4 · ~2đ</span>
          <strong>Lập trình Hướng đối tượng (OOP)</strong>
          <span class="muted" style="font-size:0.85rem;">(class, super(), kế thừa, nạp chồng toán tử PHANSO)</span>
        </div>
        <div class="toolbar" style="margin:0; gap:6px;">
          <button type="button" class="btn btn-primary btn-sm jump-topic-btn" data-tab="coding" data-topic="warmup_dang4">${coW4} bài làm quen</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="coding" data-topic="ch5">Tất cả Code OOP (${ch5Count})</button>
        </div>
      </div>

      <div class="rubric-item" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <span class="pill pill-muted">Dạng 5 · ~2đ</span>
          <strong>NumPy, Pandas &amp; Dữ liệu cơ bản</strong>
          <span class="muted" style="font-size:0.85rem;">(.copy(), axis, loc/iloc, groupby, uint8, regex)</span>
        </div>
        <div class="toolbar" style="margin:0; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm jump-topic-btn" data-tab="coding" data-topic="warmup_dang5">${coW5} bài làm quen</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="coding" data-topic="ch6">NumPy (${ch6Count})</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="coding" data-topic="ch8">Pandas (${ch8Count})</button>
          <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="coding" data-topic="ch7">DL cơ bản (${ch7Count})</button>
        </div>
      </div>
    </div>
  `;

  const quickExtrasHtml = `
    <div class="toolbar" style="margin:12px 0 0; padding-top:12px; border-top:1px solid var(--border); gap:8px; flex-wrap:wrap;">
      <strong style="margin-right:4px;">Luyện thêm:</strong>
      <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="debug" data-topic="all">Tìm lỗi sai (${debugItems.length})</button>
      <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="quiz" data-topic="all">Trắc nghiệm (${quizItems.length})</button>
      <button type="button" class="btn btn-secondary btn-sm jump-topic-btn" data-tab="flashcards" data-topic="all">Flashcard (${flashcards.length})</button>
    </div>
  `;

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
    : `<p class="muted" style="margin:0;">Tuyệt vời! Chưa có câu nào trong hàng đợi câu sai.</p>`;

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

  container.innerHTML = `
    <div class="grid-4">
      <div class="stat-card">
        <div class="stat-label">Câu đã vượt qua</div>
        <div class="stat-value">${stats.passed_questions || 0} / ${totalBank}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Tổng lượt nộp bài</div>
        <div class="stat-value">${stats.total_attempts || 0}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Câu đang sai cần vá</div>
        <div class="stat-value">${stats.wrong_count}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Điểm thi thử cao nhất (${stats.exams_taken} lần)</div>
        <div class="stat-value">${stats.best_exam_score !== null ? `${stats.best_exam_score} / 10` : "—"}</div>
      </div>
    </div>

    ${heroCardsHtml}

    <div class="card">
      <div class="toolbar" style="justify-content: space-between; margin-bottom:10px;">
        <div>
          <strong>Cày trực tiếp 5 Dạng Đề Thi (Làm quen → Bài chuẩn đề)</strong>
          <p class="muted" style="margin:2px 0 0;">Chọn thẳng dạng đang yếu để làm bài liên tục đến khi thuần tay (mỗi bài Coding đều có lời giải Cách 1: Vòng lặp for cơ bản).</p>
        </div>
      </div>
      ${fiveTypesHtml}
      ${quickExtrasHtml}
    </div>

    <div class="card">
      <h3 style="margin-top:0;">Hàng đợi câu sai cần vá ngay</h3>
      ${wrongHtml}
    </div>

    <div class="card">
      <div class="toolbar" style="justify-content: space-between;">
        <div>
          <strong>Luyện sâu theo 8 Chủ đề Slide</strong>
          <p class="muted" style="margin:2px 0 0;">Chọn thẳng từng chương để cày Code Tracing, Tìm lỗi sai, Tự luận viết tay, Trắc nghiệm hoặc Flashcard.</p>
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
