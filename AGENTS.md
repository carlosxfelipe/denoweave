# AGENTS.md — DenoWeave Engineering Guidelines

## Golden Rule: 1:1 Compatibility with MuleSoft DataWeave (>= 2.13)

All language features, syntax, operator precedence, runtime semantics, type system behavior, pattern matching, date/time formatting, and standard library functions in DenoWeave **MUST aim for 1:1 compatibility with MuleSoft DataWeave >= 2.13** (modern Mule 4 DataWeave 2.x).

1. **Follow official DataWeave (>= 2.13) syntax and semantics:**
   - Do not invent JavaScript/TypeScript/Elixir-inspired syntax or semantics when an official DataWeave equivalent exists.
   - Standard `.dwl` scripts and examples must use idiomatic DataWeave >= 2.13 constructs:
     - Use `splitBy` / `joinBy` instead of `split` / `join`.
     - Use `expr as Number` / `expr as String` instead of `toNumber(...)` / `toString(...)`.
     - Use `sizeOf(x)` instead of `length(x)`.
     - Use `obj.field?` instead of `has(obj, "field")`.
     - Use `items orderBy -$.field` (descending) instead of non-standard extra arguments to `orderBy`.
     - Import non-`dw::Core` stdlib helpers explicitly from `dw::core::Arrays`, `dw::core::Strings`, `dw::core::Objects`, `dw::core::Binaries`, `dw::core::URL`, or `dw::Crypto`.
     - Library `.dwl` module files must omit `---` and body expressions (declarations only).
   - Higher-order operators and placeholders must match DataWeave >= 2.13:
     - `reduce`: `$` is the current item, `$$` is the accumulator (`(item, acc = init) -> ...`).
     - `mapObject`: lambda receives `(value, key, index)` (`$`, `$$`, `$$$`) and returns an `Object` whose entries form the resulting object.
     - `pluck`: lambda receives `(value, key, index)` (`$`, `$$`, `$$$`).
   - Property access on `null` returns `null`; use `!` (`expr!`) for non-null assertions.
   - Equality (`==`, `!=`) performs deep structural comparison on objects, arrays, regexes, and temporal values.
   - `typeOf(v)` returns DataWeave PascalCase type names (`"String"`, `"Number"`, `"Boolean"`, `"Array"`, `"Object"`, `"Null"`, `"Function"`, `"Date"`, `"Period"`, `"Regex"`).
   - `match` supports optional `else`, object/array/`[head ~ tail]` destructuring, regex patterns, and typed bindings (`case s is String`).
   - `update { case ... -> ... }` (DW 2.2+), `then` (DW 2.3+), `using (...)`, `is` expressions, `$(expr)` string interpolation, `/regex/` literals, `-`/`--` removal, `.*`, `.@`, and negative indexing (`arr[-1]`) must behave 1:1 with DataWeave >= 2.13.
   - Date format patterns handle quoted literal text (e.g. `"yyyy-MM-dd'T'HH:mm:ss'Z'"`) per DataWeave / `DateTimeFormatter` rules.
   - Header `output` directives accept modern DataWeave MIME types (including hyphenated subtypes) and writer properties (e.g. `output application/csv header=false`).
2. **Avoid legacy DW 1.0 or non-standard syntax:**
   - Do not use or promote DW 1.0 syntax (`%output`, `%input`, `where`) or non-DW extensions (`|>`, `?.`, `toString()`, `toNumber()`, `length()`, `has()`) in `.dwl` files, docs, or tests for new features.
   - When touching existing discrepancies, migrate toward 1:1 DataWeave >= 2.13 behavior and update tests/examples/docs accordingly.
3. **Zero external npm dependencies & Bun runtime:**
   - Target Bun (`v1.4.5+`) exclusively with zero external npm dependencies.
   - Keep `src/adapters/`, `src/evaluator/`, `src/parser/`, `src/lexer/`, and `src/stdlib/` pure TypeScript.

## Verification Commands

Always run these before finishing any change:

```bash
bun test src/
bun run fmt:check
```
