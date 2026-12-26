import { loadContent, loadMeta, loadProgress } from "./api.js?v=20261226";
import { renderCoding } from "./views/coding.js?v=20261226";
import { renderDashboard } from "./views/dashboard.js?v=20261226";
import { renderDebug } from "./views/debug.js?v=20261226";
import { renderExam } from "./views/exam.js?v=20261226";
import { renderFlashcards } from "./views/flashcards.js?v=20261226";
import { renderQuiz } from "./views/quiz.js?v=20261226";
import { renderSyntax } from "./views/syntax.js?v=20261226";
import { renderTracing } from "./views/tracing.js?v=20261226";

export const EXAM_TOPICS = [
  { id: "ch1", num: 1, title: "Giới thiệu & Kiểu dữ liệu cơ bản", short: "1. Giới thiệu", slide: "Advanced_Python_1_Gioi_thieu.pdf", page: 1 },
  { id: "ch2", num: 2, title: "Higher-order function", short: "2. Higher-order function", slide: "Advanced_Python_2_ Higher order function.pdf", page: 1 },
  { id: "ch3", num: 3, title: "Đối tượng dữ liệu tuần tự", short: "3. Dữ liệu tuần tự", slide: "Advanced_Python_3_ Đối tượng dữ liệu tuần tự.pdf", page: 1 },
  { id: "ch4", num: 4, title: "Quản lý biến trong Python", short: "4. Quản lý biến", slide: "Advanced_Python_4_ Quản lý biến.pdf", page: 1 },
  { id: "ch5", num: 5, title: "Lập trình hướng đối tượng (OOP)", short: "5. OOP", slide: "Advanced_Python_5_ OOP.pdf", page: 1 },
  { id: "ch6", num: 6, title: "NumPy cốt lõi", short: "6. NumPy", slide: "Advanced_Python_6_ Numpy and matplotlib.pdf", page: 9 },
  { id: "ch8", num: 7, title: "Pandas cốt lõi & SF Salaries", short: "7. Pandas", slide: "Advanced_Python_8_ Pandas_scikit-learn.pdf", page: 5 },
  { id: "ch7", num: 8, title: "Xử lý dữ liệu cơ bản", short: "8. Xử lý DL cơ bản", slide: "Advanced_Python_7_ Các dữ liệu cơ bản.pdf", page: 8 },
];

export const state = {
  meta: null,
  content: null,
  progress: null,
  activeTab: "dashboard",
  focusId: null,
  focusTopic: null,
  examActiveLock: false,
};

export function getTopicMeta(topicId) {
  return EXAM_TOPICS.find((t) => t.id === topicId) || { id: topicId, num: 0, title: topicId, short: topicId, slide: "Python nang cao_OnTap.pptx.pdf", page: 3 };
}

export function renderTopicOptions(selected, items, wrongCount = null, allLabel = "Tất cả chủ đề") {
  const counts = {};
  for (const it of items) {
    counts[it.topic] = (counts[it.topic] || 0) + 1;
  }
  const wrongOpt =
    wrongCount !== null
      ? `<option value="wrong" ${selected === "wrong" ? "selected" : ""}>Câu đang sai (${wrongCount})</option>`
      : "";
  const topicOpts = EXAM_TOPICS.map((tp) => {
    const cnt = counts[tp.id] || 0;
    return `<option value="${tp.id}" ${selected === tp.id ? "selected" : ""}>${escapeHtml(tp.short)} (${cnt})</option>`;
  }).join("");
  return `
    <option value="all" ${selected === "all" ? "selected" : ""}>${escapeHtml(allLabel)} (${items.length})</option>
    ${wrongOpt}
    ${topicOpts}
  `;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatInlineCode(text) {
  const escaped = escapeHtml(text);
  const withCode = escaped.replace(/`([^`]+)`/g, (_, inner) => `<code class="inline-code">${inner}</code>`);
  return withCode.replace(/\n/g, "<br>");
}

export function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function renderNumberedCode(code, highlightLines = []) {
  const hlSet = new Set(Array.isArray(highlightLines) ? highlightLines.map(Number) : []);
  const lines = String(code || "").split("\n");
  const rows = lines
    .map((ln, i) => {
      const lnNo = i + 1;
      const cls = hlSet.has(lnNo) ? "code-line bug-highlight" : "code-line";
      return `<div class="${cls}"><span class="code-ln">${lnNo}</span><span class="code-src">${escapeHtml(ln)}</span></div>`;
    })
    .join("");
  return `<div class="code-view">${rows}</div>`;
}

export function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2600);
}

export function attachPaperEditor(textarea, gutterEl, opts = {}) {
  textarea.setAttribute("autocomplete", "off");
  textarea.setAttribute("autocorrect", "off");
  textarea.setAttribute("autocapitalize", "off");
  textarea.setAttribute("spellcheck", "false");

  const updateGutter = () => {
    if (!gutterEl) return;
    const count = Math.max(1, textarea.value.split("\n").length);
    gutterEl.textContent = Array.from({ length: count }, (_, i) => i + 1).join("\n");
  };
  updateGutter();
  textarea.addEventListener("input", updateGutter);
  textarea.addEventListener("scroll", () => {
    if (gutterEl) gutterEl.scrollTop = textarea.scrollTop;
  });

  textarea.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      if (typeof opts.onRun === "function") {
        e.preventDefault();
        opts.onRun();
      }
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      textarea.value = textarea.value.slice(0, start) + "    " + textarea.value.slice(end);
      textarea.selectionStart = textarea.selectionEnd = start + 4;
      updateGutter();
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (e.key === "Enter") {
      const start = textarea.selectionStart;
      const lineStart = textarea.value.lastIndexOf("\n", start - 1) + 1;
      const curLine = textarea.value.slice(lineStart, start);
      const indentMatch = curLine.match(/^[ ]*/);
      const indent = indentMatch ? indentMatch[0] : "";
      const extra = curLine.trimEnd().endsWith(":") ? "    " : "";
      if (indent || extra) {
        e.preventDefault();
        const insert = "\n" + indent + extra;
        textarea.value = textarea.value.slice(0, start) + insert + textarea.value.slice(textarea.selectionEnd);
        textarea.selectionStart = textarea.selectionEnd = start + insert.length;
        updateGutter();
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
  });
}

export function canOpenSlide(fileName) {
  if (!state.meta) return false;
  return (state.meta.available_slides || []).includes(fileName);
}

export function renderSlideRefBadge(fileName, page, label = "") {
  const text = label || `${fileName} · tr. ${page}`;
  if (state.examActiveLock) {
    return `<span class="pill pill-muted" title="Đã khóa tra slide trong lúc thi thử">Đề đóng: ${escapeHtml(text)}</span>`;
  }
  if (canOpenSlide(fileName)) {
    return `<button type="button" class="btn btn-secondary btn-sm slide-ref-btn" data-slide-file="${escapeHtml(fileName)}" data-slide-page="${page}">Xem slide (${escapeHtml(text)})</button>`;
  }
  return `<span class="pill pill-muted">Nguồn: ${escapeHtml(text)}</span>`;
}

export function openSlideModal(fileName, page) {
  if (state.examActiveLock) {
    showToast("Đang thi thử 90 phút — tra cứu slide bị khóa!");
    return;
  }
  if (!canOpenSlide(fileName)) {
    showToast(`Tham chiếu: ${fileName} (trang ${page})`);
    return;
  }
  const url = `./slides/${encodeURIComponent(fileName)}#page=${encodeURIComponent(page || 1)}`;
  document.getElementById("slide-modal-title").textContent = fileName;
  document.getElementById("slide-modal-sub").textContent = `Trang ${page}`;
  document.getElementById("slide-open-tab").href = url;
  document.getElementById("slide-iframe").src = url;
  document.getElementById("slide-modal").classList.remove("hidden");
}

function closeSlideModal() {
  document.getElementById("slide-modal").classList.add("hidden");
  document.getElementById("slide-iframe").src = "about:blank";
}

export async function refreshProgress() {
  state.progress = await loadProgress();
  updateTopbarStatus();
}

export function setExamLock(locked) {
  state.examActiveLock = Boolean(locked);
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    const isExam = btn.dataset.tab === "exam";
    btn.classList.toggle("locked", state.examActiveLock && !isExam);
  });
}

export function navigate(tab, opts = {}) {
  if (state.examActiveLock && tab !== "exam") {
    showToast("Hãy nộp bài hoặc hủy bài thi thử 90 phút trước khi chuyển tab!");
    return;
  }
  state.activeTab = tab;
  state.focusId = opts.focusId || null;
  state.focusTopic = opts.focusTopic || null;
  renderCurrentView();
}

export function renderCurrentView() {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === state.activeTab);
  });

  const main = document.getElementById("app-main");
  const isWide = state.activeTab === "coding" || state.activeTab === "debug" || state.activeTab === "tracing";
  main.classList.toggle("container-wide", isWide);

  const ctx = { state, navigate, refreshProgress, renderCurrentView, setExamLock, showToast };

  if (state.activeTab === "dashboard") renderDashboard(main, ctx);
  else if (state.activeTab === "syntax") renderSyntax(main, ctx);
  else if (state.activeTab === "tracing") renderTracing(main, ctx);
  else if (state.activeTab === "debug") renderDebug(main, ctx);
  else if (state.activeTab === "coding") renderCoding(main, ctx);
  else if (state.activeTab === "quiz") renderQuiz(main, ctx);
  else if (state.activeTab === "flashcards") renderFlashcards(main, ctx);
  else if (state.activeTab === "exam") renderExam(main, ctx);
}

function updateTopbarStatus() {
  const modeEl = document.getElementById("mode-pill");
  const venvEl = document.getElementById("venv-pill");
  const cdEl = document.getElementById("countdown-pill");

  if (state.meta.mode === "local") {
    modeEl.textContent = `Local Full · Py ${state.meta.python_version}`;
    modeEl.className = "pill pill-success";
    if (state.meta.has_numpy && state.meta.has_pandas) {
      venvEl.textContent = "NumPy & Pandas OK";
      venvEl.className = "pill pill-success";
    } else {
      venvEl.textContent = "Chưa có .venv NumPy/Pandas";
      venvEl.className = "pill pill-warn";
    }
  } else {
    const slideCount = (state.meta.available_slides || []).length;
    modeEl.textContent = state.meta.pyodide_enabled ? "Web Tĩnh · Pyodide" : "Web Tĩnh (Share Mode)";
    modeEl.className = "pill pill-accent";
    const runtimeLabel = state.meta.pyodide_enabled ? "Python + NumPy/Pandas (WASM)" : "Lưu trình duyệt";
    venvEl.textContent = slideCount ? `${runtimeLabel} · ${slideCount} PDF` : runtimeLabel;
    venvEl.className = state.meta.pyodide_enabled ? "pill pill-success" : "pill pill-muted";
  }

  const totalBank =
    (state.content?.tracing?.length || 0) +
    (state.content?.coding?.length || 0) +
    (state.content?.debug?.length || 0) +
    (state.content?.quiz?.length || 0);
  const passedCount = state.progress?.stats?.passed_questions || 0;
  cdEl.textContent = `Đã qua ${passedCount}/${totalBank} câu`;
}

async function init() {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.dataset.tab));
  });

  document.getElementById("slide-close-btn").addEventListener("click", closeSlideModal);
  document.querySelector("#slide-modal .modal-backdrop").addEventListener("click", closeSlideModal);
  document.getElementById("app-main").addEventListener("click", (e) => {
    const btn = e.target.closest(".slide-ref-btn");
    if (btn) {
      openSlideModal(btn.dataset.slideFile, Number(btn.dataset.slidePage || 1));
    }
  });

  try {
    const [meta, content, progress] = await Promise.all([loadMeta(), loadContent(), loadProgress()]);
    state.meta = meta;
    state.content = content;
    state.progress = progress;
    updateTopbarStatus();
    renderCurrentView();
  } catch (err) {
    document.getElementById("app-main").innerHTML =
      `<div class="card"><h3>Không thể tải dữ liệu</h3><p class="muted">${escapeHtml(err.message)}</p></div>`;
  }
}

if (!window.__EXAM_APP_BOOTED__) {
  window.__EXAM_APP_BOOTED__ = true;
  init();
}
