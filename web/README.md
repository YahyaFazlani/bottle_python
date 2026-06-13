# Bottle web shell

An in-browser REPL for the Bottle language. Everything runs **client-side** via
[Pyodide](https://pyodide.org) (CPython compiled to WebAssembly) — there is no
backend, so it hosts for free on static hosting like GitHub Pages.

## How it works

The page only ever calls `Shell.execute(code)` from the interpreter (via the
thin `bottle_repl.run` wrapper). It never knows about individual tokens, AST
nodes, or runtime values — so **adding language features or fixing bugs needs no
changes here**. You just redeploy the `.py` files and the shell adapts.

```
index.html / style.css   retro CRT terminal UI
app.js                   boots Pyodide, loads sources into its FS, runs the REPL
bottle_repl.py           the only glue that knows execute()'s return shape
build_manifest.py        copies repo .py files into web/lib/ + writes manifest.json
lib/ , manifest.json     generated (gitignored) — produced by build_manifest.py
```

`build_manifest.py` globs the repo root for `*.py`, so new modules are picked up
automatically.

## Run locally

From the **repo root**:

```bash
python web/build_manifest.py        # generate web/lib/ + web/manifest.json
python -m http.server 8000          # serve the repo
```

Then open <http://localhost:8000/web/>. First load fetches the Pyodide runtime
(a few MB) and shows a "booting…" line until ready.

Try: `2 + 3`, `(2 + 3) * 4`, `-5 * 2`, `3.14 / 2`. Use ↑/↓ for history.

## Deploy

`.github/workflows/deploy-pages.yml` runs `build_manifest.py` and publishes the
`web/` directory to GitHub Pages on every push to `main`. To make the live site
track a different branch, add it to the workflow's `branches:` list and set
**Settings → Pages → Source** to **GitHub Actions**.
