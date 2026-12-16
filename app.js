import { loadContent, loadMeta, loadProgress } from "./api.js";
import { renderCoding } from "./views/coding.js";
import { renderDashboard } from "./views/dashboard.js";
import { renderExam } from "./views/exam.js";
import { renderFlashcards } from "./views/flashcards.js";
import { renderTracing } from "./views/tracing.js";

export const state = {
  meta: null,
  content: null,
  progress: null,
  activeTab: "dashboard",
  focusId: null,
  focusTopic: null,
  examActiveLock: false,
};

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderNumberedCode(code) {
  const lines = String(code || "").split("\n");
  const rows = lines
    .map(
      (ln, i) =>
        `<div class="code-line"><span class="code-ln">${i + 1}</span><span class="code-src">${escapeHtml(ln)}</span></div>`
    )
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

export function attachPaperEditor(textarea, gutterEl) {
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
  const ctx = { state, navigate, refreshProgress, renderCurrentView, setExamLock, showToast };

  if (state.activeTab === "dashboard") renderDashboard(main, ctx);
  else if (state.activeTab === "flashcards") renderFlashcards(main, ctx);
  else if (state.activeTab === "tracing") renderTracing(main, ctx);
  else if (state.activeTab === "coding") renderCoding(main, ctx);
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

  const doneDays = state.progress?.stats?.completed_days || 0;
  const remain = Math.max(0, 12 - doneDays);
  cdEl.textContent = `Còn ${remain}/12 chặng`;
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

init();
