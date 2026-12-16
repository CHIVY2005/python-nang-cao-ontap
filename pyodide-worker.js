/* Classic Web Worker running Python / NumPy / Pandas tests via Pyodide WASM. */

const PYODIDE_INDEX = "https://cdn.jsdelivr.net/pyodide/v0.29.4/full/";

let pyodideInstance = null;
const loadedPackages = new Set();

const PY_GRADE_HARNESS = `
import contextlib
import io
import json
import sys
import traceback
import types

def _coerce_results(items):
    out = []
    for r in items:
        if isinstance(r, dict):
            out.append({
                "name": str(r.get("name", "test")),
                "passed": bool(r.get("passed")),
                "detail": str(r.get("detail", "")),
            })
    return out

def _run_grade(user_code, tests_code):
    payload = {
        "status": "runtime_error",
        "passed": False,
        "passed_tests": 0,
        "total_tests": 0,
        "results": [],
        "error_type": None,
        "error_message": "",
        "missing_packages": [],
    }
    try:
        compiled = compile(user_code or "", "submission.py", "exec")
    except SyntaxError as exc:
        payload["status"] = "syntax_error"
        payload["error_type"] = "SyntaxError"
        payload["error_message"] = f"Dòng {exc.lineno}: {exc.msg}"
        return json.dumps(payload, ensure_ascii=False, default=str)

    sub_mod = types.ModuleType("submission")
    prev_mod = sys.modules.get("submission")
    sys.modules["submission"] = sub_mod
    __RESULTS__ = []
    buf = io.StringIO()

    try:
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            exec(compiled, sub_mod.__dict__)
            ns = {"submission": sub_mod, "__RESULTS__": __RESULTS__}
            exec(compile(tests_code or "", "tests_harness.py", "exec"), ns, ns)
        results = _coerce_results(__RESULTS__)
        passed_count = sum(1 for r in results if r["passed"])
        total_count = len(results)
        passed = total_count > 0 and passed_count == total_count
        payload["results"] = results
        payload["passed_tests"] = passed_count
        payload["total_tests"] = total_count
        payload["passed"] = passed
        payload["status"] = "passed" if passed else "failed"
        if not passed:
            failed_names = [r["name"] for r in results if not r["passed"]]
            payload["error_type"] = "TestFailure"
            payload["error_message"] = f"Chưa đạt {total_count - passed_count}/{total_count} test: {', '.join(failed_names)}"
    except Exception as exc:
        tb_lines = traceback.format_exc().strip().splitlines()
        results = _coerce_results(__RESULTS__)
        payload["status"] = "runtime_error"
        payload["results"] = results
        payload["passed_tests"] = sum(1 for r in results if r["passed"])
        payload["total_tests"] = len(results)
        payload["error_type"] = type(exc).__name__
        payload["error_message"] = f"{type(exc).__name__}: {exc} ({tb_lines[-1] if tb_lines else ''})"
    finally:
        if prev_mod is not None:
            sys.modules["submission"] = prev_mod
        else:
            sys.modules.pop("submission", None)

    return json.dumps(payload, ensure_ascii=False, default=str)
`;

async function ensurePyodide(id) {
  if (!pyodideInstance) {
    self.postMessage({
      type: "status",
      id,
      message: "Đang tải Python WebAssembly (lần đầu ~5–10s)...",
    });
    importScripts(PYODIDE_INDEX + "pyodide.js");
    pyodideInstance = await loadPyodide({ indexURL: PYODIDE_INDEX });
    pyodideInstance.runPython(PY_GRADE_HARNESS);
  }
}

self.onmessage = async (event) => {
  const { id, userCode, tests, requiresPackages } = event.data || {};
  try {
    await ensurePyodide(id);

    const needed = new Set(requiresPackages || []);
    if (needed.has("pandas")) needed.add("numpy");
    const toLoad = Array.from(needed).filter((pkg) => !loadedPackages.has(pkg));
    if (toLoad.length > 0) {
      self.postMessage({
        type: "status",
        id,
        message: "Đang nạp thư viện " + toLoad.join(", ") + "...",
      });
      await pyodideInstance.loadPackage(toLoad);
      for (const pkg of toLoad) loadedPackages.add(pkg);
    }

    self.postMessage({ type: "exec_start", id });
    pyodideInstance.globals.set("__USER_CODE__", String(userCode || ""));
    pyodideInstance.globals.set("__TESTS_CODE__", String(tests || ""));
    const jsonStr = pyodideInstance.runPython("_run_grade(__USER_CODE__, __TESTS_CODE__)");
    pyodideInstance.globals.delete("__USER_CODE__");
    pyodideInstance.globals.delete("__TESTS_CODE__");

    self.postMessage({ type: "result", id, payload: JSON.parse(jsonStr) });
  } catch (err) {
    self.postMessage({
      type: "error",
      id,
      message: err && err.message ? err.message : String(err),
    });
  }
};
