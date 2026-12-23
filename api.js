const STORAGE_KEY = "py_exam_trainer_v1";

export function getMode() {
  return (window.EXAM_APP_CONFIG && window.EXAM_APP_CONFIG.mode) || "local";
}

export function normalizeOutput(text) {
  const lines = String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((ln) => ln.replace(/[ \t]+$/, ""));
  while (lines.length && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines.join("\n");
}

export function gradeTracingLocal(question, userOutput) {
  const expected = normalizeOutput(question.expected_output || "");
  const actual = normalizeOutput(userOutput || "");
  const expLines = expected === "" ? [] : expected.split("\n");
  const actLines = actual === "" ? [] : actual.split("\n");
  const total = Math.max(expLines.length, actLines.length);

  const lineDiffs = [];
  let matched = 0;
  for (let i = 0; i < total; i += 1) {
    const hasExp = i < expLines.length;
    const hasAct = i < actLines.length;
    const expVal = hasExp ? expLines[i] : "";
    const actVal = hasAct ? actLines[i] : "";
    let status = "extra";
    if (hasExp && hasAct) {
      if (expVal === actVal) {
        status = "match";
        matched += 1;
      } else {
        status = "mismatch";
      }
    } else if (hasExp) {
      status = "missing";
    }
    lineDiffs.push({ line_no: i + 1, status, expected: expVal, actual: actVal });
  }
  const passed = expected === actual;
  const score = passed ? 1.0 : total === 0 ? 0.0 : Number((matched / total).toFixed(2));
  return {
    passed,
    score,
    expected_output: expected,
    actual_output: actual,
    line_diffs: lineDiffs,
    step_trace: question.step_trace || [],
  };
}

function readLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.schema_version === 1) return parsed;
    }
  } catch (_) {}
  return { schema_version: 1, days: [], flashcards: [], attempts: [], mock_exams: [] };
}

function writeLocalState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function buildLocalSummary(state) {
  const now = new Date().toISOString();
  const days = {};
  for (const d of state.days) {
    days[String(d.day)] = {
      day: d.day,
      completed: Boolean(d.completed),
      notes: d.notes || "",
      updated_at: d.updated_at || now,
    };
  }
  const flashcards = {};
  let dueCards = 0;
  for (const c of state.flashcards) {
    flashcards[c.card_id] = { ...c };
    if (c.due_at <= now) dueCards += 1;
  }
  const latestByQ = new Map();
  const passedSet = new Set();
  for (const a of state.attempts) {
    const key = `${a.kind}::${a.question_id}`;
    latestByQ.set(key, a);
    if (a.passed) passedSet.add(key);
  }
  const wrongQueue = Array.from(latestByQ.values())
    .filter((x) => !x.passed)
    .reverse()
    .map((x) => ({
      kind: x.kind,
      question_id: x.question_id,
      score: x.score,
      created_at: x.created_at,
    }));

  const examHistory = [...state.mock_exams]
    .reverse()
    .map((e, idx) => ({
      id: idx + 1,
      exam_id: e.exam_id,
      total_score: e.total_score,
      breakdown: e.breakdown_json ? JSON.parse(e.breakdown_json) : (e.breakdown || {}),
      duration_sec: e.duration_sec || 0,
      submitted_at: e.submitted_at,
    }));

  const bestScore = examHistory.length ? Math.max(...examHistory.map((e) => e.total_score)) : null;
  return {
    days,
    flashcards,
    wrong_queue: wrongQueue,
    exam_history: examHistory,
    stats: {
      completed_days: Object.values(days).filter((d) => d.completed).length,
      reviewed_cards: Object.keys(flashcards).length,
      due_cards: dueCards,
      wrong_count: wrongQueue.length,
      passed_questions: passedSet.size,
      total_attempts: state.attempts.length,
      exams_taken: examHistory.length,
      best_exam_score: bestScore,
    },
  };
}

async function apiJson(url, options = {}) {
  const resp = await fetch(url, {
    headers: { "Content-Type": "application/json; charset=utf-8" },
    ...options,
  });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return data;
}

export async function loadMeta() {
  if (getMode() === "static") {
    const cfg = window.EXAM_APP_CONFIG || {};
    const pyodideEnabled = cfg.pyodide !== false;
    return {
      mode: "static",
      python_version: pyodideEnabled ? "Pyodide 3.13 (WASM)" : "Browser",
      has_numpy: pyodideEnabled,
      has_pandas: pyodideEnabled,
      pyodide_enabled: pyodideEnabled,
      available_slides: Array.isArray(cfg.available_slides) ? cfg.available_slides : [],
    };
  }
  return apiJson("/api/meta");
}

export async function loadContent() {
  if (getMode() === "static") {
    const opts = { cache: "no-cache" };
    const [curriculum, flashcards, tracing, debug, coding, quiz, mock_exams] = await Promise.all([
      fetch("./content/curriculum_4days.json", opts).then((r) => r.json()),
      fetch("./content/flashcards.json", opts).then((r) => r.json()),
      fetch("./content/tracing.json", opts).then((r) => r.json()),
      fetch("./content/debug.json", opts).then((r) => r.json()),
      fetch("./content/coding.json", opts).then((r) => r.json()),
      fetch("./content/quiz.json", opts).then((r) => r.json()),
      fetch("./content/mock_exams.json", opts).then((r) => r.json()),
    ]);
    return { curriculum, flashcards, tracing, debug, coding, quiz, mock_exams };
  }
  return apiJson("/api/content");
}

export async function loadProgress() {
  if (getMode() === "static") {
    return buildLocalSummary(readLocalState());
  }
  return apiJson("/api/progress");
}

export async function saveDay(day, completed, notes = "") {
  if (getMode() === "static") {
    const state = readLocalState();
    const now = new Date().toISOString();
    const entry = { day, completed: completed ? 1 : 0, notes, updated_at: now };
    const idx = state.days.findIndex((d) => d.day === day);
    if (idx >= 0) state.days[idx] = entry;
    else state.days.push(entry);
    writeLocalState(state);
    return { day, completed: Boolean(completed), notes, updated_at: now };
  }
  return apiJson("/api/progress/day", {
    method: "POST",
    body: JSON.stringify({ day, completed, notes }),
  });
}

export async function reviewFlashcard(cardId, rating) {
  if (getMode() === "static") {
    const state = readLocalState();
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const prev = state.flashcards.find((c) => c.card_id === cardId) || {
      interval_days: 0,
      ease: 2.5,
      reps: 0,
    };
    let reps = prev.reps;
    let interval = prev.interval_days;
    let ease = prev.ease;
    if (rating === "again") {
      reps = 0;
      interval = 0.25;
      ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
    } else if (rating === "hard") {
      reps += 1;
      interval = interval > 0 ? Math.max(1.0, Number((interval * 1.2).toFixed(2))) : 1.0;
      ease = Math.max(1.3, Number((ease - 0.05).toFixed(2)));
    } else {
      reps += 1;
      interval = prev.reps === 0 ? 1.0 : prev.reps === 1 ? 3.0 : Number((interval * ease).toFixed(2));
      ease = Math.min(2.8, Number((ease + 0.05).toFixed(2)));
    }
    const dueAt = new Date(nowMs + interval * 86400000).toISOString();
    const entry = { card_id: cardId, interval_days: interval, ease, reps, due_at: dueAt, last_rating: rating, updated_at: now };
    const idx = state.flashcards.findIndex((c) => c.card_id === cardId);
    if (idx >= 0) state.flashcards[idx] = entry;
    else state.flashcards.push(entry);
    writeLocalState(state);
    return entry;
  }
  return apiJson("/api/progress/flashcard", {
    method: "POST",
    body: JSON.stringify({ card_id: cardId, rating }),
  });
}

export async function gradeTracing(question, userOutput, record = true) {
  if (getMode() === "static") {
    const res = gradeTracingLocal(question, userOutput);
    if (record) {
      const state = readLocalState();
      state.attempts.push({
        kind: "tracing",
        question_id: question.id,
        passed: res.passed ? 1 : 0,
        score: res.score,
        submission: userOutput,
        created_at: new Date().toISOString(),
      });
      writeLocalState(state);
    }
    return res;
  }
  return apiJson("/api/grade/tracing", {
    method: "POST",
    body: JSON.stringify({ question_id: question.id, user_output: userOutput, record }),
  });
}

let pyodideWorker = null;
let pyodideJobSeq = 0;

function resetPyodideWorker() {
  if (pyodideWorker) {
    try {
      pyodideWorker.terminate();
    } catch (_) {}
    pyodideWorker = null;
  }
}

function rubricFallback(message) {
  return {
    status: "static_rubric",
    passed: false,
    passed_tests: 0,
    total_tests: 0,
    results: [],
    error_type: null,
    error_message: message,
    missing_packages: [],
  };
}

function runPyodideGrade(question, userCode, onStatus) {
  const cfg = window.EXAM_APP_CONFIG || {};
  if (cfg.pyodide === false || typeof Worker === "undefined") {
    return Promise.resolve(
      rubricFallback("Trình duyệt không hỗ trợ Web Worker Pyodide — hãy dùng Bảng Rubric bên dưới để tự chấm.")
    );
  }

  return new Promise((resolve) => {
    if (!pyodideWorker) {
      try {
        pyodideWorker = new Worker("./pyodide-worker.js");
      } catch (err) {
        resolve(rubricFallback(`Không khởi tạo được Pyodide Worker (${err.message}) — hãy dùng Bảng Rubric bên dưới.`));
        return;
      }
    }

    const jobId = ++pyodideJobSeq;
    let settled = false;
    let execTimer = null;
    const loadTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resetPyodideWorker();
      resolve(rubricFallback("Tải Pyodide quá lâu (kiểm tra mạng) — hãy dùng Bảng Rubric bên dưới để tự chấm."));
    }, 90000);

    const cleanup = () => {
      clearTimeout(loadTimer);
      clearTimeout(execTimer);
      if (pyodideWorker) {
        pyodideWorker.onmessage = null;
        pyodideWorker.onerror = null;
      }
    };

    pyodideWorker.onmessage = (event) => {
      const msg = event.data || {};
      if (msg.id !== jobId || settled) return;

      if (msg.type === "status") {
        if (typeof onStatus === "function") onStatus(msg.message);
        return;
      }
      if (msg.type === "exec_start") {
        clearTimeout(loadTimer);
        if (typeof onStatus === "function") onStatus("Đang chạy test case Python...");
        execTimer = setTimeout(() => {
          if (settled) return;
          settled = true;
          cleanup();
          resetPyodideWorker();
          resolve({
            status: "timeout",
            passed: false,
            passed_tests: 0,
            total_tests: 0,
            results: [],
            error_type: "TimeoutError",
            error_message: "Code chạy quá 5.0s (kiểm tra vòng lặp vô hạn hoặc đệ quy vô tận).",
            missing_packages: [],
          });
        }, 5000);
        return;
      }
      if (msg.type === "result") {
        settled = true;
        cleanup();
        resolve(msg.payload);
        return;
      }
      if (msg.type === "error") {
        settled = true;
        cleanup();
        resetPyodideWorker();
        resolve(
          rubricFallback(
            `Không thể tải Pyodide (${msg.message}) — cần mạng ở lần tải đầu tiên, hoặc dùng Bảng Rubric bên dưới để tự chấm.`
          )
        );
      }
    };

    pyodideWorker.onerror = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      resetPyodideWorker();
      resolve(
        rubricFallback(
          `Lỗi Pyodide Worker (${err.message || "offline"}) — hãy dùng Bảng Rubric bên dưới để tự chấm.`
        )
      );
    };

    pyodideWorker.postMessage({
      id: jobId,
      userCode: String(userCode || ""),
      tests: String(question.tests || ""),
      requiresPackages: Array.isArray(question.requires_packages) ? question.requires_packages : [],
    });
  });
}

export async function gradeCoding(question, userCode, record = true, onStatus = null) {
  if (getMode() === "static") {
    const res = await runPyodideGrade(question, userCode, onStatus);
    if (record && res.status !== "static_rubric") {
      const state = readLocalState();
      const score = res.total_tests > 0 ? Number((res.passed_tests / res.total_tests).toFixed(2)) : 0;
      state.attempts.push({
        kind: "coding",
        question_id: question.id,
        passed: res.passed ? 1 : 0,
        score,
        submission: userCode || "",
        created_at: new Date().toISOString(),
      });
      writeLocalState(state);
    }
    return res;
  }
  return apiJson("/api/grade/coding", {
    method: "POST",
    body: JSON.stringify({ question_id: question.id, user_code: userCode, record }),
  });
}

export async function gradeDebug(question, userCode, record = true, onStatus = null) {
  if (getMode() === "static") {
    const res = await runPyodideGrade(question, userCode, onStatus);
    if (record && res.status !== "static_rubric") {
      const state = readLocalState();
      const score = res.total_tests > 0 ? Number((res.passed_tests / res.total_tests).toFixed(2)) : 0;
      state.attempts.push({
        kind: "debug",
        question_id: question.id,
        passed: res.passed ? 1 : 0,
        score,
        submission: userCode || "",
        created_at: new Date().toISOString(),
      });
      writeLocalState(state);
    }
    return res;
  }
  return apiJson("/api/grade/debug", {
    method: "POST",
    body: JSON.stringify({ question_id: question.id, user_code: userCode, record }),
  });
}

export async function gradeQuiz(question, selectedIndex, record = true) {
  if (getMode() === "static") {
    const correctIdx = Number(question.correct_index);
    const passed = Number(selectedIndex) === correctIdx;
    const score = passed ? 1.0 : 0.0;
    if (record) {
      const state = readLocalState();
      state.attempts.push({
        kind: "quiz",
        question_id: question.id,
        passed: passed ? 1 : 0,
        score,
        submission: String(selectedIndex),
        created_at: new Date().toISOString(),
      });
      writeLocalState(state);
    }
    return {
      passed,
      score,
      selected_index: Number(selectedIndex),
      correct_index: correctIdx,
      explanation: question.explanation || "",
    };
  }
  return apiJson("/api/grade/quiz", {
    method: "POST",
    body: JSON.stringify({ question_id: question.id, selected_index: selectedIndex, record }),
  });
}

export async function recordStaticRubric(kind, questionId, passed, score, userCode) {
  if (getMode() !== "static") return;
  const state = readLocalState();
  state.attempts.push({
    kind,
    question_id: questionId,
    passed: passed ? 1 : 0,
    score,
    submission: userCode || "",
    created_at: new Date().toISOString(),
  });
  writeLocalState(state);
}

export async function recordStaticCodingRubric(questionId, passed, score, userCode) {
  return recordStaticRubric("coding", questionId, passed, score, userCode);
}

export async function submitExam(examId, totalScore, breakdown, durationSec) {
  if (getMode() === "static") {
    const state = readLocalState();
    const entry = {
      exam_id: examId,
      total_score: Number(totalScore.toFixed(2)),
      breakdown_json: JSON.stringify(breakdown || {}),
      duration_sec: durationSec,
      submitted_at: new Date().toISOString(),
    };
    state.mock_exams.push(entry);
    writeLocalState(state);
    return entry;
  }
  return apiJson("/api/progress/exam", {
    method: "POST",
    body: JSON.stringify({ exam_id: examId, total_score: totalScore, breakdown, duration_sec: durationSec }),
  });
}

export async function exportProgress() {
  if (getMode() === "static") {
    const state = readLocalState();
    return { ...state, exported_at: new Date().toISOString() };
  }
  return apiJson("/api/progress/export");
}

export async function importProgress(payload) {
  if (getMode() === "static") {
    if (!payload || typeof payload !== "object" || payload.schema_version !== 1) {
      throw new Error("File backup không đúng định dạng schema_version=1");
    }
    const keys = ["days", "flashcards", "attempts", "mock_exams"];
    for (const k of keys) {
      const val = payload[k] === undefined ? [] : payload[k];
      if (!Array.isArray(val) || val.some((item) => !item || typeof item !== "object")) {
        throw new Error(`File backup không hợp lệ ở mục '${k}'`);
      }
    }
    writeLocalState({
      schema_version: 1,
      days: payload.days || [],
      flashcards: payload.flashcards || [],
      attempts: payload.attempts || [],
      mock_exams: payload.mock_exams || [],
    });
    return { ok: true };
  }
  return apiJson("/api/progress/import", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
