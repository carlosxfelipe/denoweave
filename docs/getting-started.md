# Getting Started with DenoWeave

DenoWeave is an independent, zero-dependency implementation of a
**DataWeave (>= 2.13)**-compatible runtime for **Bun**, written from scratch in
TypeScript.

This guide shows how to connect the DenoWeave engine to a Bun project and run
transformations programmatically.

## 1. Create a New Project

If you don't have a Bun project set up yet, create one using the Bun CLI (Bun
v1.4.5+):

```bash
mkdir my-denoweave-app
cd my-denoweave-app
bun init -y
```

This generates a basic project structure with an `index.ts` file and a
`package.json` configuration file.

## 2. Connect DenoWeave

Because DenoWeave has zero external npm dependencies, you can either:

- **Link the repository locally** in your `package.json`:
  ```json
  {
    "dependencies": {
      "@denoweave/engine": "file:../denoweave"
    }
  }
  ```
  Then run `bun install` and import from `'@denoweave/engine'`.
- **Or work directly inside the repository** and import from `'./src/mod.ts'`.

## 3. Basic Usage (Evaluating Scripts)

The core function is `evaluate`. It takes a DataWeave script (or expression) and
a context object (conventionally containing `payload`, `vars`, etc.).

Open your `index.ts` and add the following:

```typescript
import { evaluate } from '@denoweave/engine';

// 1. Define your DataWeave script
const script = `
%dw 2.0
output application/json
---
payload.users map ((u) -> {
  name: upper(u.name),
  active: u.enabled
})
`;

// 2. Define your input data
const inputData = {
  payload: {
    users: [
      { name: 'alice', enabled: true },
      { name: 'bob', enabled: false },
    ],
  },
};

// 3. Evaluate the script
const result = evaluate(script, inputData);

console.log(result);
// Output:
// [
//   { name: 'ALICE', active: true },
//   { name: 'BOB', active: false }
// ]
```

Run your code:

```bash
bun run index.ts
```

## 4. Advanced Usage

The `@denoweave/engine` entrypoint (`src/mod.ts`) exports utilities for
parsing, serializing, and handling multi-output scripts.

### Working with Multi-output Scripts

DataWeave scripts can generate multiple outputs (e.g., a JSON report and a CSV
summary) in a single file using multiple `output` blocks.

You can split and evaluate these blocks using `splitMultiOutputScript`:

```typescript
import { evaluate, splitMultiOutputScript } from '@denoweave/engine';

const multiScript = `
%dw 2.0
var items = payload.items

output application/json
---
{ total: sizeOf(items) }

output application/csv
---
items map ((item) -> { name: item.name })
`;

// Split the script into its individual output blocks
const blocks = splitMultiOutputScript(multiScript);

for (const block of blocks) {
  // Evaluate each block independently against the same payload
  const result = evaluate(block.source, {
    payload: { items: [{ name: 'Widget' }] },
  });

  console.log(`Generated Format: ${block.format}`);
  console.log(result);
}
```

### Serializing Data

`evaluate` returns a JavaScript runtime value (`Value`). To serialize that
value into a formatted string (like JSON, CSV, XML, YAML, or DW notation), pass
it to `serialize(value, format)` using one of the `Format` short names (`'json'`,
`'csv'`, `'xml'`, `'yaml'`, `'ndjson'`, `'text'`, `'urlencoded'`, `'multipart'`,
`'dw'`):

```typescript
import { evaluate, type Format, serialize } from '@denoweave/engine';

const script = `
%dw 2.0
output application/csv
---
[{ name: "Alice", age: 30 }, { name: "Bob", age: 25 }]
`;

// 1. Evaluate the script (returns a JS Array/Object directly)
const result = evaluate(script, {});

// 2. Serialize the result to a CSV string using the Format key ('csv')
const csvString = serialize(result, 'csv' satisfies Format);

console.log(csvString);
// Output:
// name,age
// Alice,30
// Bob,25
```

### Resolving Custom `.dwl` Modules

To load custom `.dwl` module files during `import`, pass a `moduleResolver`
callback as the third argument to `evaluate`:

```typescript
import { readFileSync } from 'node:fs';
import { evaluate } from '@denoweave/engine';

const result = evaluate(
  script,
  { payload },
  {
    moduleResolver: (moduleName) =>
      readFileSync(`./modules/${moduleName.replace(/::/g, '/')}.dwl`, 'utf8'),
  },
);
```

Built-in standard modules (`dw::core::Strings`, `dw::core::Arrays`,
`dw::core::Objects`, `dw::core::Binaries`, `dw::core::URL`, `dw::Crypto`) are
resolved automatically without needing a custom resolver.

## Next Steps

- Explore the [Language Reference](./language-reference.md) to learn more about
  the supported DataWeave (>= 2.13) syntax.
- Check out [Formats and Adapters](./formats-and-adapters.md) to see all
  supported data formats (including binary XLSX).
- See [Examples](./examples.md) for runnable TypeScript snippets.
- Check the [CLI Reference](./cli.md) to learn how to use the command-line tool.
