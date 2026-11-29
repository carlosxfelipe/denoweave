# DenoWeave

[![Bun](https://img.shields.io/badge/Bun-1.4.5%2B-f9f1e1?logo=bun&logoColor=000)](https://bun.sh/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org/)
[![CI](https://github.com/carlosxfelipe/denoweave/actions/workflows/ci.yml/badge.svg)](https://github.com/carlosxfelipe/denoweave/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/tests-383%20passing-brightgreen)](#tests--code-formatting)
[![Dependencies](https://img.shields.io/badge/dependencies-0-blue)](#supported-formats)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

> Independent, zero-dependency **DataWeave** transformation runtime for **Bun**, written from scratch in TypeScript with **1:1 compatibility with MuleSoft DataWeave >= 2.13** as its guiding standard.

> [!NOTE]
> **Why "DenoWeave" on Bun?**
> DenoWeave was originally created for Deno and keeps its name for continuity. Due to uncertainties surrounding the future of the Deno project after its sale to Cloudflare, the runtime was migrated exclusively to **Bun** (`v1.4.5+`). All commands, tests, tooling, and native runtime integrations (`Temporal`, `Bun.YAML`, `Bun.serve`, `Bun.Glob`, `Bun.CryptoHasher`, and `bun build --compile`) now run on Bun.

---

## Table of Contents

- [What is DenoWeave?](#what-is-denoweave)
- [Requirements & Setup](#requirements--setup)
- [Three Ways to Use DenoWeave](#three-ways-to-use-denoweave)
  - [1. Interactive Web Playground](#1-interactive-web-playground)
  - [2. Command-Line Interface (CLI)](#2-command-line-interface-cli)
  - [3. TypeScript / Bun Library](#3-typescript--bun-library)
- [Learn by Example](#learn-by-example)
- [Supported Language Features](#supported-language-features)
- [Standard Library & Built-in Modules](#standard-library--built-in-modules)
- [Supported Formats](#supported-formats)
- [Smart Error Suggestions](#smart-error-suggestions)
- [Running the `examples/` Directory](#running-the-examples-directory)
- [Standalone Binary Compilation](#standalone-binary-compilation)
- [Tests & Code Formatting](#tests--code-formatting)
- [Architecture & Design Notes](#architecture--design-notes)
- [Documentation](#documentation)
- [VS Code Extension](#vs-code-extension)
- [Disclaimer & License](#disclaimer--license)

---

## What is DenoWeave?

[DataWeave](https://docs.mulesoft.com/dataweave/latest/) is MuleSoft's functional expression language designed for querying and transforming structured data across formats (JSON, CSV, XML, YAML, and more).

DenoWeave implements a complete **Lexer → Parser → Evaluator → Format Adapters** pipeline in pure TypeScript with **zero external npm dependencies**. You can use it to:

- **Learn and practice DataWeave >= 2.13** locally in a fast web playground or from the terminal — no JVM or Anypoint Studio required.
- **Transform data from the CLI** in shell pipelines, scripts, or CI workflows.
- **Embed a DataWeave engine** inside Bun / TypeScript applications (APIs, ETL flows, CLI tools) or compile it into a standalone executable binary.

As defined in [AGENTS.md](./AGENTS.md), DenoWeave's engineering golden rule is **1:1 compatibility with MuleSoft DataWeave >= 2.13** for syntax, operator precedence, runtime semantics, pattern matching, date/time formatting, and standard library modules.

---

## Requirements & Setup

- [Bun](https://bun.sh/) **v1.4.5 or newer**
- [Bun for Visual Studio Code](https://marketplace.visualstudio.com/items?itemName=oven.bun-vscode) (optional, for VS Code debugging)

Because DenoWeave has **zero npm dependencies**, there is no `npm install` or `bun install` step required to run it from source:

```bash
git clone https://github.com/carlosxfelipe/denoweave.git
cd denoweave

# Verify everything works
bun test src/
```

---

## Three Ways to Use DenoWeave

### 1. Interactive Web Playground

The fastest way to explore DataWeave is the built-in browser playground, which supports live evaluation, script formatting, multi-output scripts, and built-in examples.

```bash
bun run playground
```

Open `http://localhost:8787/` in your browser, pick an example or paste your own input payload and `.dwl` script, and inspect the result in real time.

---

### 2. Command-Line Interface (CLI)

Run inline expressions (`--expr`) or `.dwl` script files (`--script`) directly against piped `stdin` or input files (`--input`).

**Transform JSON from `stdin`:**

```bash
echo '[{"name":"alice","active":true},{"name":"bob","active":false}]' | \
  bun run cli \
  --expr 'payload filter ($.active) map ((u) -> { name: upper(u.name) })'
```

Output:

```json
[
  {
    "name": "ALICE"
  }
]
```

**Transform CSV to XML:**

```bash
bun run cli \
  --input examples/csv-to-xml/input.csv \
  --script examples/csv-to-xml/transform.dwl \
  --out xml
```

**Inject runtime variables (`--var`) and properties (`--props`):**

```bash
bun run cli \
  --input examples/ecommerce/input.json \
  --script examples/ecommerce/transform.dwl \
  --props examples/ecommerce/app.properties \
  --var 'region=south-america' \
  --var 'agentId=worker-07'
```

Inside `.dwl` scripts, `--var` entries are read via `vars.region` and `--props` entries (or environment variables as fallback) are read via `p("store.id")`.

**Main CLI flags:**

| Flag          | Short | Argument     | Description                                                                                    |
| :------------ | :---: | :----------- | :--------------------------------------------------------------------------------------------- |
| `--input`     | `-i`  | `<file>`     | Input file path (omit or use `-` to read from `stdin`)                                         |
| `--expr`      | `-e`  | `<expr>`     | Inline DataWeave expression                                                                    |
| `--script`    | `-s`  | `<file>`     | `.dwl` script file path                                                                        |
| `--in`        |       | `<format>`   | Input format (`json`, `csv`, `xml`, `yaml`, `ndjson`, `text`, `urlencoded`, `multipart`, `dw`) |
| `--out`       | `-o`  | `<format>`   | Output format (same formats as `--in`; default: `json` or script `output` directive)           |
| `--indent`    |       | `<n>`        | Indentation width for JSON / XML / DW output (default: `2`)                                    |
| `--delimiter` |       | `<char>`     | CSV column delimiter (default: `,`)                                                            |
| `--no-pretty` |       |              | Compact JSON output (disables indentation)                                                     |
| `--var`       |       | `<key=val>`  | Inject a `vars` entry (repeatable; parses JSON literals or falls back to string)               |
| `--props`     |       | `<file>`     | Load `.properties`, `.json`, or `.yaml` file for `p("key")`                                    |
| `--target`    |       | `<idx:file>` | Route multi-output block `<idx>` (1-based) to `<file>` (repeatable)                            |
| `--help`      | `-h`  |              | Show CLI help                                                                                  |
| `--version`   | `-v`  |              | Show CLI version                                                                               |

> [!NOTE]
> File extensions `.json`, `.csv`, `.xml`, `.yaml`, and `.yml` are auto-detected for `--input`. For `ndjson`, `text`, `urlencoded`, `multipart`, or `dw`, pass `--in <format>` explicitly. Binary `xlsx` files are supported through the TypeScript API (`parseXLSX` / `toXLSX`) and the web playground rather than the text-based CLI.

See [docs/cli.md](./docs/cli.md) for more CLI examples.

---

### 3. TypeScript / Bun Library

Import `evaluate`, `parse`, `serialize`, and `splitMultiOutputScript` from `./src/mod.ts` (exported as `@denoweave/engine` in `package.json`):

```ts
import { evaluate, serialize } from './src/mod.ts';

const script = `
%dw 2.0
output application/json
---
payload.users map ((u) -> {
  name: upper(u.name),
  active: u.enabled
})
`;

const result = evaluate(script, {
  payload: {
    users: [
      { name: 'alice', enabled: true },
      { name: 'bob', enabled: false },
    ],
  },
});

console.log(serialize(result, 'json', { indent: 2 }));
```

Output:

```json
[
  {
    "name": "ALICE",
    "active": true
  },
  {
    "name": "BOB",
    "active": false
  }
]
```

See [docs/getting-started.md](./docs/getting-started.md) for setting up a separate Bun project with `@denoweave/engine`.

---

## Learn by Example

### Core Transformation: `fun`, `match`, `do`, and `map`

Input `payload`:

```json
{
  "items": [
    { "name": "Notebook", "qty": 1, "price": 999.99 },
    { "name": "Mouse", "qty": 2, "price": 29.99 },
    { "name": "Keyboard", "qty": 0, "price": 79.99 }
  ]
}
```

Script:

```dw
%dw 2.0
output application/json

fun stockStatus(qty: Number) = qty match {
  case 0            -> "OUT_OF_STOCK"
  case q if q > 100 -> "BULK"
  case q if q > 0   -> "AVAILABLE"
  else              -> "UNKNOWN"
}

---
payload.items map (item, index) -> do {
  var total = item.qty * item.price * 1.10
  ---
  {
    position: index + 1,
    product: item.name,
    status: stockStatus(item.qty),
    totalWithTax: round(total * 100) / 100
  }
}
```

Output:

```json
[
  {
    "position": 1,
    "product": "Notebook",
    "status": "AVAILABLE",
    "totalWithTax": 1099.99
  },
  {
    "position": 2,
    "product": "Mouse",
    "status": "AVAILABLE",
    "totalWithTax": 65.98
  },
  {
    "position": 3,
    "product": "Keyboard",
    "status": "OUT_OF_STOCK",
    "totalWithTax": 0
  }
]
```

### Deep Descendant Selector (`..`)

Recursively extract every matching key at any nesting depth:

```dw
%dw 2.0
output application/json
var payload = {
  company: {
    departments: [
      {
        employees: [
          { name: "Alice", role: "Engineer" },
          { name: "Bob", role: "Manager" }
        ]
      },
      {
        employees: [
          { name: "Charlie", contacts: [{ name: "Dave" }] }
        ]
      }
    ]
  }
}
---
{
  all_names: payload..name,
  roles: (payload..role) distinctBy $
}
```

Output:

```json
{
  "all_names": ["Alice", "Bob", "Charlie", "Dave"],
  "roles": ["Engineer", "Manager"]
}
```

### String Interpolation, Negative Indexing & Immutable `update`

Input `payload`:

```json
{
  "user": { "name": "Alice", "role": "admin" },
  "tags": ["v1", "v2", "latest"]
}
```

Script:

```dw
%dw 2.0
output application/json
---
{
  greeting: "Hello, $(payload.user.name)!",
  lastTag: payload.tags[-1],
  updated: payload.user update {
    case .role -> upper($)
  }
}
```

Output:

```json
{
  "greeting": "Hello, Alice!",
  "lastTag": "latest",
  "updated": {
    "name": "Alice",
    "role": "ADMIN"
  }
}
```

### Multi-output Scripts

A single `.dwl` file can declare multiple `output <mime> ---` blocks sharing the same header declarations (`%dw`, `import`, `var`, `fun`, `type`):

```dw
%dw 2.0
var items = payload.items

output application/json
---
{ total: sizeOf(items), ids: items map ($.id) }

output application/csv
---
items map ((item) -> { name: item.name, price: item.price })
```

Given `items` with 3 entries (`Widget`, `Gadget`, `Doohickey`), running the script prints both blocks separated by a blank line:

```bash
bun run cli --script report.dwl --input data.json
```

Output:

```text
{
  "total": 3,
  "ids": [
    1,
    2,
    3
  ]
}

name,price
Widget,9.99
Gadget,24.99
Doohickey,4.49
```

You can also route individual blocks (1-based) to separate files with `--target <idx>:<file>` (any unmapped blocks print to `stdout`):

```bash
bun run cli --script report.dwl --input data.json \
  --target 1:report.json \
  --target 2:report.csv
```

---

## Supported Language Features

DenoWeave implements modern DataWeave 2.x (`>= 2.13`) syntax and semantics:

- **Core Types**: Strings (with `$(expr)` interpolation), Numbers, Booleans, `null`, Arrays, Objects, Regex literals (`/pattern/`), Dates, and Periods.
- **Dates & Temporal Math**: Native `Temporal` support for ISO 8601 literals (`|2024-02-20|`, `|P1D|`), date/period arithmetic (`|2024-02-28| + |P1D|`), and custom format patterns (`as Date { format: "dd/MM/yyyy" }`, `as String { format: "yyyy-MM-dd'T'HH:mm:ss'Z'" }`).
- **Modules & Imports**: `import * from ...`, `import fn from ...`, `import fn as alias from ...`, and namespace imports (`import dw::core::Strings`) for both built-in `dw::*` modules and external `.dwl` files (via filesystem or custom `moduleResolver`).
- **Operators**: Arithmetic (`+`, `-`, `*`, `/`), short-circuit boolean logic (`and`, `or`, `not`), deep structural equality (`==`, `!=`) on objects, arrays, regexes, and temporal values, comparisons (`<`, `<=`, `>`, `>=`), `default`, type casting (`as`) and checking (`is`), concatenation (`++`), removal (`-`, `--`), ranges (`to`), `then` chaining, and immutable `update { case ... -> ... }`.
- **Object & XML Construction**: Dynamic keys `(expr): value`, shorthand `{ name }`, dynamic expansion `{(expr)}`, conditional properties `(key: value) if (cond)`, duplicate key grouping, and XML attributes `tag @(attr: val): body`.
- **Selectors & Null Safety**: Null-safe property navigation (accessing properties on `null` returns `null`), non-null assertion (`!`), field existence (`expr?`), deep descendant (`..`), multi-value (`.*`), XML attributes (`.@`), and negative indexing (`arr[-1]`).
- **Functions, Lambdas & Scoping**: `fun` declarations (with optional type annotations & runtime validation), explicit lambdas (`(x, y) -> ...`), implicit placeholders (`$`, `$$`, `$$$`), `var`, `type` aliases (including constraints like `minLength` and `pattern`), `do { ... }` blocks, and `using (...)` expressions.
- **Infix Higher-Order Operators**: `map`, `filter`, `reduce` (`(item, acc = init) -> ...`), `groupBy`, `orderBy` (e.g. `items orderBy -$.price`), `distinctBy`, `flatMap`, `mapObject` (`$`, `$$`, `$$$`), `filterObject`, and `pluck`.
- **Pattern Matching**: `match` / `case` expressions with optional `else`, literal matching, type checks (`case s is String`), regex patterns, object/array/`[head ~ tail]` destructuring, and guards (`case q if q > 100`).
- **Control Flow & Safe Evaluation**: `if / else` expressions and `try(() -> ...)`.

---

## Standard Library & Built-in Modules

### Global (`dw::Core`) Functions (Selection)

| Category        | Functions                                                                                                                                                                                                                                                                               |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **String**      | `upper`, `lower`, `trim`, `trimLeft`, `trimRight`, `capitalize`, `splitBy`, `joinBy`, `replace`, `contains`, `startsWith`, `endsWith`, `padLeft`, `padRight`, `substring`, `indexOf`, `repeat`, `matches`, `scan`                                                                       |
| **Array**       | `map`, `filter`, `reduce`, `flatMap`, `groupBy`, `orderBy`, `distinctBy`, `pluck`, `first`, `last`, `take`, `drop`, `chunk`, `reverse`, `flatten`, `deepFlatten`, `zip`, `contains`, `count`, `sum`, `avg`, `min`, `max`, `find`, `some`, `every`, `sumBy`, `maxBy`, `minBy`, `countBy` |
| **Object**      | `keys`, `values`, `entries`, `fromEntries`, `merge`, `deepMerge`, `mapObject`, `filterObject`, `pick`, `omit`, `invert`, `update`                                                                                                                                                       |
| **Math**        | `abs`, `ceil`, `floor`, `round`, `sqrt`, `pow`, `log10`, `mod`, `random`, `randomInt`, `minOf`, `maxOf`, `isDecimal`, `isInteger`, `PI`, `E`                                                                                                                                            |
| **Type & Core** | `typeOf`, `sizeOf`, `isNull`, `isEmpty`, `now`, `uuid`, `p`, `try`, `log`, `read`, `write`, `readUrl`                                                                                                                                                                                   |

### Built-in Importable Modules (`dw::*`)

| Module               | Sample Exports                                                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dw::core::Strings`  | `camelize`, `dasherize`, `underscore`, `substringBefore`, `substringAfter`, `substringBeforeLast`, `substringAfterLast`, `wrapWith`, `wrapIfMissing`, `unwrap`, `lines`, `words`, `countMatches`, `isAlpha`, `isNumeric`, `isAlphanumeric`, `isWhitespace`, `leftPad`, `rightPad`, `charCode`, `fromCharCode` |
| `dw::core::Arrays`   | `splitAt`, `splitWhere`, `takeWhile`, `dropWhile`, `partition`, `slice`, `indexOf`, `divideBy`, `firstWith`, `countBy`, `every`, `some`, `sumBy`, `take`, `drop`                                                                                                                                              |
| `dw::core::Objects`  | `entrySet`, `keySet`, `nameSet`, `valueSet`, `everyEntry`, `someEntry`, `takeWhile`, `divideBy`, `mergeWith`                                                                                                                                                                                                  |
| `dw::core::Binaries` | `toBase64`, `fromBase64`, `toHex`, `fromHex`                                                                                                                                                                                                                                                                  |
| `dw::core::URL`      | `encodeURI`, `decodeURI`, `encodeURIComponent`, `decodeURIComponent`                                                                                                                                                                                                                                          |
| `dw::Crypto`         | `MD5`, `SHA1`, `SHA256`, `SHA512`, `hashWith`                                                                                                                                                                                                                                                                 |

---

## Supported Formats

All format adapters are implemented in pure TypeScript / Bun with **zero npm dependencies**:

| Format         | MIME type                                                           | Input | Output | Notes                                                                     |
| -------------- | ------------------------------------------------------------------- | :---: | :----: | ------------------------------------------------------------------------- |
| **JSON**       | `application/json`                                                  |  ✅   |   ✅   | Default format                                                            |
| **CSV**        | `application/csv`                                                   |  ✅   |   ✅   | RFC 4180; configurable delimiter & quoting                                |
| **XML**        | `application/xml`                                                   |  ✅   |   ✅   | Hand-written recursive-descent parser + `@(...)` attributes               |
| **YAML**       | `application/yaml`                                                  |  ✅   |   ✅   | Native `Bun.YAML` parser & serializer                                     |
| **NDJSON**     | `application/ndjson`                                                |  ✅   |   ✅   | One JSON value per line                                                   |
| **TEXT**       | `text/plain`                                                        |  ✅   |   ✅   | Raw string pass-through                                                   |
| **URLENCODED** | `application/x-www-form-urlencoded`                                 |  ✅   |   ✅   | Native `URLSearchParams`                                                  |
| **MULTIPART**  | `multipart/form-data`                                               |  ✅   |   ✅   | RFC 2046; auto-detects boundary                                           |
| **DW**         | `application/dw`                                                    |  ✅   |   ✅   | DataWeave literal notation (unquoted keys, `\|date\|` pipes)              |
| **XLSX**       | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` |  ✅   |   ✅   | Pure TS ZIP (`CompressionStream`) + ECMA-376; TypeScript API & Playground |

---

## Smart Error Suggestions

When an undefined variable is referenced, DenoWeave computes the Levenshtein edit distance against all names visible in the current scope (locals, `var`s, `fun`s, and the stdlib) and suggests the closest match when the distance is `≤ 3`:

```text
# Script: paylaod.users map ...
ReferenceError: Undefined variable: "paylaod". Did you mean: "payload"?
```

Runtime errors also track source `[line:column]` coordinates — for example, when asserting non-null (`!`) on a `null` value:

```text
# Script: payload.users map ((u) -> { name: u!.name })   (when an element is null)
[1:35] RuntimeError: Value is null but asserted non-null (!)
```

---

## Running the `examples/` Directory

The `examples/` directory contains runnable scripts and `.dwl` files covering common use cases. Run any of them from the repository root:

- **JSON Transformation (`var`, `fun`, `match`, `do`):**
  ```bash
  bun run examples/json-to-json/run.ts
  ```
- **JSON to DataWeave Literal (`application/dw`):**
  ```bash
  bun run examples/json-to-dw/run.ts
  ```
- **Deep Descendant Selector (`..`):**
  ```bash
  bun run examples/descendant-selector/run.ts
  ```
- **ISO 8601 Date Math (`Temporal`):**
  ```bash
  bun run examples/date-math/run.ts
  ```
- **Module System (`import` from `.dwl` files):**
  ```bash
  bun run examples/modules/run.ts
  ```
- **CSV to XML (`groupBy`, `pluck`, `@(...)` XML attributes):**
  ```bash
  bun run examples/csv-to-xml/run.ts
  ```
- **YAML Kubernetes Pod Extraction:**
  ```bash
  bun run examples/yaml-k8s-pod/run.ts
  ```
- **Error Handling with `try()`:**
  ```bash
  bun run examples/error-handling/run.ts
  ```
- **Multi-output Report (JSON + CSV):**
  ```bash
  bun run examples/multi-output/run.ts
  ```
- **NDJSON Logs Processing:**
  ```bash
  bun run examples/ndjson-to-json/run.ts
  ```
- **Multipart Form Data:**
  ```bash
  bun run examples/multipart-to-json/run.ts
  ```
- **URLEncoded Forms:**
  ```bash
  bun run examples/urlencoded-to-json/run.ts
  ```
- **XLSX Aggregation (Binary Excel parsing):**
  ```bash
  bun run examples/xlsx-to-json/run.ts
  ```
- **Plain Text Processing:**
  ```bash
  bun run examples/text-processing/run.ts
  ```
- **HTTP Server (`Bun.serve` + `.dwl`):**
  ```bash
  bun run examples/http-server/server.ts
  ```
- **Connectors / ETL Flow (requires network access):**
  ```bash
  bun run examples/connectors/flow.ts
  ```
- **Docs-as-Code Pipeline (requires network access):**
  ```bash
  bun run examples/pipeline/run.ts
  ```
- **E-commerce Order Enrichment via CLI (`--props`, `--var`, `expr?`):**
  ```bash
  bun run cli \
    --input  examples/ecommerce/input.json \
    --script examples/ecommerce/transform.dwl \
    --props  examples/ecommerce/app.properties \
    --var 'region=south-america' \
    --var 'agentId=worker-07'
  ```

> [!TIP]
> File-based examples (`json-to-json`, `json-to-dw`, `csv-to-xml`, `yaml-k8s-pod`, `ndjson-to-json`, `multipart-to-json`, `urlencoded-to-json`, `xlsx-to-json`, `text-processing`) prompt interactively at the end asking whether you want to save the generated output file (`y/n`). Pipe `<<< "n"` if running them non-interactively.

---

## Standalone Binary Compilation

You can compile the DenoWeave CLI into a single self-contained executable that runs without Bun or Node.js installed:

```bash
bun run compile
./build/denoweave --script examples/json-to-json/transform.dwl --input examples/json-to-json/input.json
```

Cross-compile for other operating systems with Bun's `--target` flag:

```bash
# Linux (x64)
bun build --compile --target=bun-linux-x64 src/cli/main.ts --outfile build/denoweave-linux

# Windows (x64)
bun build --compile --target=bun-windows-x64 src/cli/main.ts --outfile build/denoweave-win

# macOS (Apple Silicon)
bun build --compile --target=bun-darwin-arm64 src/cli/main.ts --outfile build/denoweave-mac
```

---

## Tests & Code Formatting

The repository includes **383 automated tests across 7 files** covering the lexer, parser, evaluator, stdlib, CLI, and all data adapters:

```bash
bun test src/
```

Watch mode:

```bash
bun run test:watch
```

DenoWeave uses Bun's native formatter (`bun fmt`, configured in [bunfig.toml](./bunfig.toml)) for TypeScript/JSON/Markdown and a custom pretty-printer ([tools/fmt_dwl.ts](./tools/fmt_dwl.ts)) for `.dwl` scripts:

```bash
bun run fmt           # Format both .ts/.json/.md and .dwl files
bun run fmt:check     # Check formatting without modifying files (used in CI)

bun run fmt:ts        # Format TypeScript / JSON / Markdown only
bun run fmt:ts:check
bun run fmt:dwl       # Format .dwl scripts only
bun run fmt:dwl:check
```

---

## Architecture & Design Notes

```text
DSL Code (.dwl / --expr)
    ↓ Lexer          (src/lexer/)
Tokens
    ↓ Parser         (src/parser/)
AST                  (src/ast/)
    ↓ Evaluator      (src/evaluator/)
Value
    ↓ Adapter        (src/adapters/)
JSON / CSV / XML / YAML / NDJSON / TEXT / URLENCODED / MULTIPART / DW / XLSX
```

- **Educational & Practical Focus:** DenoWeave is an independent, experimental project built as an accessible bridge for developers learning DataWeave and practicing data transformations in modern TypeScript environments.
- **In-Memory Processing:** Payloads are currently loaded into memory, parsed into runtime values, and evaluated against the AST. This works fast for small-to-medium payloads within JavaScript runtime memory limits.
- **Native Bun Execution:** Powered by Bun and JavaScriptCore, `.ts` files and `tsconfig.json` path aliases (`@denoweave/*`) run directly without a build step.
- **Possible Future Evolution:** To handle very large streams in the future, adapters could adopt the Web Streams API for chunked processing, or the core evaluator could be ported to Zig/Rust and compiled to WebAssembly.

---

## Documentation

Detailed guides are available in the `docs/` directory:

- [Getting Started](./docs/getting-started.md) — Programmatic usage in a Bun project
- [CLI Reference](./docs/cli.md) — Complete CLI flags and usage patterns
- [Language Reference](./docs/language-reference.md) — Syntax, operators, selectors, and stdlib
- [Formats and Adapters](./docs/formats-and-adapters.md) — Supported formats and multi-output scripts
- [Examples](./docs/examples.md) — Self-contained TypeScript snippets

---

## VS Code Extension

Using the official MuleSoft DataWeave VS Code extension with DenoWeave scripts can produce false-positive linting diagnostics due to differences in local workspace resolution. A lightweight syntax-highlighting extension is available here:

- [DataWeave Syntax Extension](https://github.com/carlosxfelipe/dataweave-syntax-extension)

---

## Disclaimer & License

DenoWeave is an independent, open-source project implemented from scratch in TypeScript and Bun for educational and interoperability purposes. It does not include or redistribute any proprietary code. While 1:1 compatibility with DataWeave >= 2.13 is the project's guiding target, full compatibility across every edge case and MuleSoft-specific module is not guaranteed.

_MuleSoft, Anypoint Platform, and DataWeave are registered trademarks of MuleSoft, LLC, a subsidiary of Salesforce, Inc. This project has no affiliation, sponsorship, association, or endorsement of any kind with MuleSoft or Salesforce._

Licensed under the [MIT License](./LICENSE).
