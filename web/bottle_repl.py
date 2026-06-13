"""Thin glue between the browser REPL and the Bottle interpreter.

This is the ONLY place that knows the shape of ``Shell.execute``'s return
value. If that signature ever changes, update ``run`` here and the JavaScript
side keeps working unchanged.

The interpreter modules (lexer, parser_, interpreter, ...) are written into
Pyodide's virtual filesystem by ``app.js`` before this module is imported.
"""

from shell import Shell

# One interpreter instance for the whole session. The filename shows up in
# error messages (``File <web>: line N``).
_shell = Shell("<web>")


def run(code):
    """Evaluate one line of Bottle source.

    Returns a plain dict (string-only) so nothing has to be proxied across the
    JS/Python boundary:

        {"ok": True,  "output": "5"}     # successful evaluation
        {"ok": False, "output": "..."}   # formatted error / exception
    """
    try:
        result, error = _shell.execute(code)
    except Exception as exc:  # noqa: BLE001 - surface any interpreter crash
        # e.g. the current infinite-loop comment bug or an unhandled node type.
        # Without this guard a bug in the language would hang or kill the tab.
        return {"ok": False, "output": f"Internal error: {exc!r}"}

    if error is not None:
        # Error objects expose .as_string(); fall back to str() defensively.
        as_string = getattr(error, "as_string", None)
        return {"ok": False, "output": as_string() if callable(as_string) else str(error)}

    # Successful evaluation. ``result`` may be None (e.g. empty input).
    return {"ok": True, "output": "" if result is None else str(result)}
