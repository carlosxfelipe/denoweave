# CLI Reference

The DenoWeave CLI is available in two ways:

1. **From source** (when working inside the repository):
   ```bash
   bun run cli [OPTIONS]
   ```
2. **As a compiled standalone binary** (no Bun required on the target machine):
   ```bash
   bun run compile
   ./build/denoweave [OPTIONS]
   ```

> [!NOTE]
> The CLI is a standalone entrypoint (`src/cli/main.ts`) in the source
> repository and is not exported by `@denoweave/engine`. For programmatic use
> inside your own Bun projects, see [Getting Started](./getting-started.md).

---

## Options

| Flag          | Short | Argument     | Description                                                                                                   |
| :------------ | :---: | :----------- | :------------------------------------------------------------------------------------------------------------ |
| `--input`     | `-i`  | `<file>`     | Input data file. Omit or use `-` to read from **stdin**                                                       |
| `--expr`      | `-e`  | `<expr>`     | Inline DataWeave expression to evaluate                                                                       |
| `--script`    | `-s`  | `<file>`     | DataWeave script file (`.dwl`) to run                                                                         |
| `--in`        |       | `<format>`   | Input format: `json` \| `csv` \| `xml` \| `yaml` \| `ndjson` \| `text` \| `urlencoded` \| `multipart` \| `dw` |
| `--out`       | `-o`  | `<format>`   | Output format (same formats as `--in`). Default: script `output` directive or `json`                          |
| `--indent`    |       | `<n>`        | Indentation width for JSON / XML / DW output. Default: `2`                                                    |
| `--delimiter` |       | `<char>`     | CSV column delimiter character. Default: `,`                                                                  |
| `--no-pretty` |       |              | Disable indentation (`indent: 0`, produces compact JSON)                                                      |
| `--var`       |       | `<key=val>`  | Inject a runtime variable (repeatable). Parses JSON literals or falls back to plain string                    |
| `--props`     |       | `<file>`     | Load a properties file (`.properties`, `.json`, or `.yaml`) to populate `p()`                                 |
| `--target`    |       | `<idx:file>` | Route a specific multi-output block to a file (1-based index, repeatable)                                     |
| `--help`      | `-h`  |              | Show the help message                                                                                         |
| `--version`   | `-v`  |              | Show the CLI version                                                                                          |

> [!NOTE]
>
> - **Auto-detection (`--in`):** When `--in` is omitted, the CLI auto-detects
>   `.json`, `.csv`, `.xml`, `.yaml`, and `.yml` from the `--input` file
>   extension, falling back to `json` for stdin or unknown extensions. Pass
>   `--in` explicitly for `ndjson`, `text`, `urlencoded`, `multipart`, or `dw`.
> - **Output format (`--out`):** For single-output scripts, `--out` overrides
>   the script's `output` directive unless left at the default (`json`), in which
>   case the script's `output` directive is honored. For multi-output scripts,
>   each block always uses its own declared `output` format (`--out` is ignored).
> - **Binary XLSX:** Because the CLI reads and writes UTF-8 text streams, `xlsx`
>   must be processed via `parseXLSX` / `toXLSX` in TypeScript (see
>   [Formats and Adapters](./formats-and-adapters.md)) or via the Playground.

---

## Examples

### Filter from a file

```bash
bun run cli \
  --input data.json \
  --expr 'payload.users filter ((u) -> u.active)'
```

### Inline expression with piped stdin

```bash
echo '[{"name":"alice"},{"name":"bob"}]' | bun run cli \
  --expr 'payload map ((u) -> upper(u.name))'
```

### Run a `.dwl` script file

```bash
bun run cli --input data.json --script transform.dwl
```

### CSV → JSON

```bash
bun run cli \
  --input users.csv --out json \
  --expr 'payload map ((r) -> { name: upper(r.name) })'
```

### JSON → XML

```bash
bun run cli \
  --input data.json --out xml \
  --expr 'payload groupBy (r) -> r.category'
```

### Injecting `vars` and a properties file

```bash
bun run cli \
  --input examples/ecommerce/input.json \
  --script examples/ecommerce/transform.dwl \
  --props examples/ecommerce/app.properties \
  --var 'region=south-america' \
  --var 'agentId=worker-07'
```

Inside the script, access them with `vars.region`, `vars.agentId`, and
`p("store.id")`.

### Multi-output: routing blocks to separate files

When a `.dwl` script contains multiple `output` blocks, use `--target` to route
each block to its own file. The `<idx>` is 1-based:

```bash
bun run cli \
  --input examples/multi-output/input.json \
  --script examples/multi-output/transform.dwl \
  --target 1:report.json \
  --target 2:report.csv
```

Status messages for written target files are printed to `stderr`, while any
unmapped blocks are printed to `stdout` (separated by a blank line).

### Compact output (no indentation)

```bash
bun run cli --no-pretty --input data.json --expr 'payload'
```
