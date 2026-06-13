#!/usr/bin/env python3
"""Assemble the files the web shell loads into Pyodide.

Run from anywhere:

    python web/build_manifest.py

It copies every interpreter source file from the repo root into ``web/lib/``,
adds the in-Pyodide glue (``web/bottle_repl.py``), and writes
``web/manifest.json`` listing them. The browser fetches each file in the
manifest and writes it into Pyodide's virtual filesystem before importing.

Because it globs the repo root, new language modules are picked up
automatically -- no frontend changes needed when you grow the language.
"""

import json
import shutil
from pathlib import Path

WEB_DIR = Path(__file__).resolve().parent
REPO_ROOT = WEB_DIR.parent
LIB_DIR = WEB_DIR / "lib"

# Web-side Python that also needs to live in the Pyodide FS.
EXTRA_SOURCES = [WEB_DIR / "bottle_repl.py"]

# Root-level .py files we should never ship (build scripts, etc.).
EXCLUDE = {"build_manifest.py"}


def collect_sources():
    files = [
        p
        for p in sorted(REPO_ROOT.glob("*.py"))
        if p.name not in EXCLUDE
    ]
    files.extend(EXTRA_SOURCES)
    return files


def main():
    if LIB_DIR.exists():
        shutil.rmtree(LIB_DIR)
    LIB_DIR.mkdir(parents=True)

    names = []
    for src in collect_sources():
        shutil.copy2(src, LIB_DIR / src.name)
        names.append(src.name)

    manifest = {"files": names}
    (WEB_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")

    print(f"Wrote {len(names)} files to {LIB_DIR} and manifest.json:")
    for name in names:
        print(f"  - {name}")


if __name__ == "__main__":
    main()
