# Formats and Adapters

DenoWeave supports a wide array of data formats out of the box. All adapters are
implemented in pure TypeScript / Bun with **zero npm dependencies**, keeping the
core engine lightweight and fast.

## Supported Formats

| Format         | Format Key (`Format`) | MIME type                                                           | Description                                                                          |
| :------------- | :-------------------- | :------------------------------------------------------------------ | :----------------------------------------------------------------------------------- |
| **JSON**       | `json`                | `application/json`                                                  | The default format for input and output.                                             |
| **CSV**        | `csv`                 | `application/csv`                                                   | RFC 4180 compliant. Supports configurable delimiter and quoting.                     |
| **XML**        | `xml`                 | `application/xml`                                                   | Hand-written recursive-descent parser with `@(...)` attribute support.               |
| **YAML**       | `yaml`                | `application/yaml`                                                  | Supported natively via Bun's built-in `Bun.YAML`.                                    |
| **NDJSON**     | `ndjson`              | `application/ndjson`                                                | Newline Delimited JSON. Ideal for logs (one JSON value per line).                    |
| **TEXT**       | `text`                | `text/plain`                                                        | Raw string pass-through for unstructured text processing.                            |
| **URLENCODED** | `urlencoded`          | `application/x-www-form-urlencoded`                                 | Parses standard form data via native `URLSearchParams`.                              |
| **MULTIPART**  | `multipart`           | `multipart/form-data`                                               | RFC 2046 compliant; auto-detects boundaries and extracts files/fields.               |
| **DW**         | `dw`                  | `application/dw`                                                    | DataWeave literal notation (e.g., unquoted keys, `\|date\|` pipes).                  |
| **XLSX**       | `xlsx`                | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | Pure TS ZIP (`CompressionStream`) + ECMA-376 Excel parser/writer (async binary API). |

## Text-Based `parse` and `serialize`

For all text-based formats (`json`, `csv`, `xml`, `yaml`, `ndjson`, `text`,
`urlencoded`, `multipart`, `dw`), use `parse` and `serialize` from
`@denoweave/engine`:

```typescript
import { parse, serialize } from '@denoweave/engine';

const rows = parse('name,score\nAlice,95\nBob,80', 'csv');
const xml = serialize({ users: { user: rows } }, 'xml', { indent: 2 });
```

## Binary XLSX (`parseXLSX` and `toXLSX`)

Because Excel `.xlsx` files are binary ZIP archives (`Uint8Array`), calling the
synchronous string-based `parse(..., 'xlsx')` or `serialize(..., 'xlsx')`
throws an error. Instead, import `parseXLSX` and `toXLSX` directly from
`src/adapters/xlsx.ts` (or `src/adapters/index.ts`):

```typescript
import { readFile, writeFile } from 'node:fs/promises';
import { evaluate } from './src/mod.ts';
import { parseXLSX, toXLSX } from './src/adapters/xlsx.ts';

const inputBytes = new Uint8Array(await readFile('sales.xlsx'));
const payload = await parseXLSX(inputBytes);

const result = evaluate(
  `%dw 2.0
   output application/json
   ---
   payload filter ($.amount > 100)`,
  { payload },
);

const outputBytes = await toXLSX(result);
await writeFile('filtered.xlsx', outputBytes);
```

## Multi-output Scripts

A single `.dwl` file can produce multiple outputs in different formats
simultaneously. Declare several `output <mime> ---` blocks, each with its own
body expression. All blocks share the same header declarations (`%dw`, `import`,
`var`, `fun`, `type`).

### Processing Multi-output Programmatically

When using `@denoweave/engine` as a library, split multi-output scripts using
`splitMultiOutputScript`:

```typescript
import {
  evaluate,
  type Format,
  serialize,
  splitMultiOutputScript,
} from '@denoweave/engine';

const multiScript = `
%dw 2.0
var items = payload.items

// Output 1: JSON Summary
output application/json
---
{ total: sizeOf(items), ids: items map ($.id) }

// Output 2: CSV Export
output application/csv
---
items map ((item) -> { name: item.name, price: item.price })
`;

// Split the script into its individual output blocks
const blocks = splitMultiOutputScript(multiScript);

// Evaluate and serialize each block independently
for (const block of blocks) {
  const result = evaluate(block.source, {
    payload: { items: [{ id: 1, name: 'Widget', price: 9.99 }] },
  });

  // block.format is a short Format key like 'json', 'csv', etc.
  const outputString = serialize(result, block.format as Format);

  console.log(`--- ${block.format} ---`);
  console.log(outputString);
}
```

Output:

```text
--- json ---
{
  "total": 1,
  "ids": [
    1
  ]
}
--- csv ---
name,price
Widget,9.99
```
