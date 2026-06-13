"use strict";

// ---------------------------------------------------------------------------
// Bottle web shell — boots Pyodide, loads the interpreter source into its
// virtual filesystem, and wires up a retro REPL. The page only ever calls
// bottle_repl.run(code), so new language features/bugfixes are picked up just
// by redeploying the .py files — no changes needed here.
// ---------------------------------------------------------------------------

const PYODIDE_INDEX_URL = "https://cdn.jsdelivr.net/pyodide/v0.26.2/full/";
const FS_DIR = "/bottle"; // where interpreter sources live inside Pyodide

const outputEl = document.getElementById("output");
const terminalEl = document.getElementById("terminal");
const inputlineEl = document.getElementById("inputline");
const cmdEl = document.getElementById("cmd");

let bottleRun = null; // PyProxy of bottle_repl.run once ready
const history = [];
let historyIndex = 0; // points one past the last entry

// ---- terminal output helpers ---------------------------------------------

function print(text, cls) {
  const line = document.createElement("div");
  line.className = "line" + (cls ? " " + cls : "");
  line.textContent = text;
  outputEl.appendChild(line);
  scrollToBottom();
  return line;
}

function printEcho(code) {
  const line = document.createElement("div");
  line.className = "line echo";
  const prompt = document.createElement("span");
  prompt.className = "prompt";
  prompt.textContent = "bottle >>";
  line.appendChild(prompt);
  line.appendChild(document.createTextNode(" " + code));
  outputEl.appendChild(line);
  scrollToBottom();
}

function scrollToBottom() {
  terminalEl.scrollTop = terminalEl.scrollHeight;
}

// ---- boot ------------------------------------------------------------------

async function boot() {
  print("Bottle 🍾 — booting Python on WebAssembly…", "system");
  print("loading pyodide runtime…", "dim");

  let pyodide;
  try {
    pyodide = await loadPyodide({ indexURL: PYODIDE_INDEX_URL });
  } catch (err) {
    print("Failed to load the Pyodide runtime. Check your connection and reload.", "error");
    print(String(err), "dim");
    return;
  }

  try {
    await loadInterpreter(pyodide);
  } catch (err) {
    print("Failed to load the Bottle interpreter sources.", "error");
    print(String(err), "dim");
    return;
  }

  bottleRun = pyodide.pyimport("bottle_repl").run;

  print("ready. type an expression and press Enter.", "system");
  print("try:  2 + 3    |    (2 + 3) * 4    |    -5 * 2    |    3.14 / 2", "dim");
  print("", null);

  inputlineEl.hidden = false;
  focusInput();
}

// Fetch every file listed in manifest.json and drop it into Pyodide's FS.
async function loadInterpreter(pyodide) {
  const manifest = await (await fetch("manifest.json", { cache: "no-cache" })).json();
  const files = manifest.files || [];

  if (!files.length) {
    throw new Error("manifest.json is empty — run web/build_manifest.py");
  }

  try {
    pyodide.FS.mkdir(FS_DIR);
  } catch (_) {
    /* already exists */
  }

  await Promise.all(
    files.map(async (name) => {
      const res = await fetch("lib/" + name, { cache: "no-cache" });
      if (!res.ok) throw new Error(`could not fetch lib/${name} (${res.status})`);
      pyodide.FS.writeFile(`${FS_DIR}/${name}`, await res.text());
    })
  );

  pyodide.runPython(`import sys\nif ${JSON.stringify(FS_DIR)} not in sys.path:\n    sys.path.insert(0, ${JSON.stringify(FS_DIR)})`);
}

// ---- REPL ------------------------------------------------------------------

function evaluate(code) {
  printEcho(code);

  if (code.trim() !== "") {
    history.push(code);
  }
  historyIndex = history.length;

  if (!bottleRun) return;

  const res = bottleRun(code);
  const ok = res.get("ok");
  const output = res.get("output");
  res.destroy();

  if (output !== "") {
    print(output, ok ? "result" : "error");
  }
}

function focusInput() {
  cmdEl.focus();
}

cmdEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    const code = cmdEl.value;
    cmdEl.value = "";
    evaluate(code);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (historyIndex > 0) {
      historyIndex--;
      cmdEl.value = history[historyIndex];
      moveCaretToEnd();
    }
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    if (historyIndex < history.length - 1) {
      historyIndex++;
      cmdEl.value = history[historyIndex];
    } else {
      historyIndex = history.length;
      cmdEl.value = "";
    }
    moveCaretToEnd();
  }
});

function moveCaretToEnd() {
  // defer so the value is set before we move the caret
  requestAnimationFrame(() => {
    const len = cmdEl.value.length;
    cmdEl.setSelectionRange(len, len);
  });
}

// clicking anywhere on the screen focuses the prompt
terminalEl.addEventListener("click", focusInput);

boot();
