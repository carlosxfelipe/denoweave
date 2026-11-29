# AGENTS.md — DenoWeave Engineering Guidelines

## Golden Rule: 1:1 Compatibility with MuleSoft DataWeave 2.x

All language features, syntax, operator precedence, runtime semantics, type system behavior, pattern matching, and standard library functions in DenoWeave **MUST aim for 1:1 compatibility with modern MuleSoft DataWeave 2.x (DW 2.0+)**.

1. **Follow official DataWeave 2.x syntax and semantics:**
   - Do not invent JavaScript/TypeScript/Elixir-inspired syntax or semantics when an official DataWeave 2.x equivalent exists.
   - Higher-order operators and placeholders must match DW 2.x:
     - `reduce`: `$` is the current item, `$$` is the accumulator (`(item, acc = init) -> ...`).
     - `mapObject`: lambda receives `(value, key, index)` (`$`, `$$`, `$$$`) and returns an `Object` whose entries form the resulting object.
     - `pluck`: lambda receives `(value, key, index)` (`$`, `$$`, `$$$`).
   - Equality (`==`, `!=`) must perform deep structural comparison on objects, arrays, and temporal values.
   - `match` expressions do not require a mandatory `else` arm (returning `null` when no `case` matches).
   - `is` works both in `match { case is Type -> ... }` and as a general expression (`expr is Type`).
   - String literals support `$(expr)` interpolation (escaped via `\$`).
   - Header `output` directives must accept modern DW 2.x MIME types (including hyphenated subtypes) and writer properties (e.g. `output application/csv header=false`).
2. **Avoid expanding legacy DW 1.0 or non-standard syntax:**
   - Do not promote or extend DW 1.0 syntax (`%output`, `%input`, `where`) or non-DW extensions (`|>`, `?.`, `toString()`, `toNumber()`, `length()`). Prefer DW 2.x equivalents (`output`, `input`, `splitBy`, `joinBy`, `sizeOf`, `as`, `$`/`$$`/`$$$`).
   - When touching existing discrepancies, migrate toward 1:1 DataWeave 2.x behavior and update tests/docs accordingly.
3. **Zero external npm dependencies & Bun runtime:**
   - Target Bun (`v1.4.5+`) exclusively with zero external npm dependencies.
   - Keep `src/adapters/`, `src/evaluator/`, `src/parser/`, `src/lexer/`, and `src/stdlib/` pure TypeScript.

## Verification Commands

Always run these before finishing any change:

```bash
bun test src/
bun run fmt:check
```
