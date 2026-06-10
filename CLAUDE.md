# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

Bottle is an early-stage custom programming language interpreter written in Python. It implements a classic three-stage pipeline: lexing → parsing → interpretation. Currently only arithmetic expressions are fully functional end-to-end.

## Running the Interpreter

```bash
python shell.py
```

This starts an interactive REPL with the `bottle >>` prompt. There is no build step, no package manager, and no test suite.

## Architecture

The pipeline is orchestrated by `Shell.execute()` in `shell.py`:

```
Source string
    → Lexer(fn, code).tokenize()        → List[Lexeme], error
    → Parser(tokens).parse_bin_expr()   → ParseResult (holds AST node)
    → Interpreter().visit(ast.node)     → Number
```

### Stage Details

**`lexer.py`** — Tokenization  
- `TokenType` enum defines all token types with naming prefixes: `DT_` (data types), `KW_` (keywords), `OP_` (operators), `ERR_` (error tokens).
- `Lexeme` has a `pos_start` property setter that auto-initialises `pos_end` to the next position when unset.
- `Lexer.gettok()` returns a `(Lexeme | None, Error | None)` two-tuple — exactly one will be non-None.
- `Lexer.tokenize()` calls `gettok()` in a loop until `EOF` and returns the full token list.

**`parser_.py`** — Recursive descent parser  
- Named with a trailing underscore to avoid shadowing Python's built-in `parser` module.
- AST node types: `NumberNode`, `BinOpNode`, `UnaryOpNode`. Extend here when adding new syntax.
- `ParseResult` is a monad-like wrapper with `.register(res)`, `.success(node)`, `.failure(error)`. Every parser method returns one.
- Operator precedence is encoded structurally: `parse_bin_expr → expr → term → factor`.

**`interpreter.py`** — AST visitor  
- `Interpreter.visit(node)` dispatches dynamically to `visit_{ClassName}` methods (e.g. `visit_NumberNode`). Add a new `visit_XNode` method when adding a new AST node type.
- `Number` is the only runtime value type. It holds a scalar and exposes `.add()`, `.subtract()`, `.multiply()`, `.divide()`.
- `RTResult` mirrors `ParseResult` with `.register()`, `.success()`, `.failure()`.

**`error_handling.py`** — All error classes extend `Error(pos_start, pos_end, name, details)`. `as_string()` formats filename and 1-based line number from the `Position`.

**`position.py`** — `Position` tracks `(idx, ln, col, fn, ftxt)`. Call `.next(current_char)` to advance; it handles newline-triggered line increments. Always `.copy()` before storing a position snapshot.

## Known Bugs

- `shell.py:16` — `if ast.error: return None, error` returns the lexer's `error` variable (always `None` here) instead of `ast.error`.
- `lexer.py:243` — comment-skipping loop condition `!= "EOF" or == "\n"` is logically inverted; it should be `and not`, causing an infinite loop on `#` comments.
- `interpreter.py` — `visit_BinOpNode` and `visit_UnaryOpNode` return a bare `Number`, not an `RTResult`, which is inconsistent with `RTResult` being the declared return contract and causes `shell.py` to read `.val` directly from `Number`.

## Extension Points

When adding new language features, the typical order is:
1. Add `TokenType` variants and tokenization logic in `lexer.py`.
2. Add AST node class(es) in `parser_.py`.
3. Add a parse method and wire it into the precedence chain.
4. Add a `visit_XNode` method in `interpreter.py`.

The `grammar.txt` file defines the intended BNF grammar; keep it in sync with parser changes.
