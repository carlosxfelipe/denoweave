# Language Reference

DenoWeave implements a parser and evaluator built from scratch with **1:1
compatibility with MuleSoft DataWeave >= 2.13** as its target standard.

## Core Types

- Strings (`"Hello"`, `'World'`, with `$(expr)` string interpolation)
- Numbers (`42`, `3.14`)
- Booleans (`true`, `false`)
- Null (`null`)
- Arrays (`[1, 2, 3]`)
- Objects (`{ key: "value" }`)
- Regex literals (`/^[a-z]+$/`)
- Dates & Periods (`|2024-02-20|`, `|P1D|`)

## Dates & Math

Native `Temporal` API support for ISO 8601 Date, DateTime, Time, and Period
literals with full date/time math:

```dw
|2024-02-20|
|P1D|
|2024-02-28| + |P1D|
```

Custom date parsing and formatting follow DataWeave / `DateTimeFormatter`
patterns (including quoted literal text):

```dw
("15/08/2024" as Date { format: "dd/MM/yyyy" }) as String { format: "yyyy-MM-dd" }
now() as String { format: "yyyy-MM-dd'T'HH:mm:ss'Z'" }
```

## Modules & Namespaces

Supports wildcard, selective, aliased, and namespace `import` statements:

```dw
import * from dw::core::Strings
import camelize as toCamel from dw::core::Strings
import dw::Crypto
import sum from custom::Math
```

Built-in standard modules resolved automatically:

- `dw::core::Strings`
- `dw::core::Arrays`
- `dw::core::Objects`
- `dw::core::Binaries`
- `dw::core::URL`
- `dw::Crypto`

Library `.dwl` module files contain declarations only (`var`, `fun`, `type`,
`import`) without `output` or `---`.

## Operations

- **Arithmetic**: `+`, `-`, `*`, `/`
- **Logical**: `and`, `or`, `not` (short-circuit evaluation)
- **Comparisons**: `==`, `!=` (deep structural comparison on objects, arrays,
  regexes, and temporal values), `>`, `<`, `>=`, `<=`
- **Default**: `default`
- **Type casting & checking**: `as`, `is`
- **Concatenation & Removal**: `++` (array, string, object), `-`, `--`
- **Range Slicing**: `to` (e.g., `1 to 5`)
- **Chaining**: `then` (DW 2.3+)
- **Immutable Update**: `update { case .field -> ... }` (DW 2.2+)

## Object & XML Construction

- **Dynamic keys**: `(expr): value`
- **Shorthand**: `{ name }`
- **Dynamic expansion**: `{(expr)}`
- **Conditional properties**: `(key: value) if (cond)`
- **Duplicate keys**: automatically grouped into arrays
- **XML attributes**: `tag @(attr: value): body`

## Selectors & Null Safety

- **Null-safe navigation**: accessing a property on `null` returns `null`
  (e.g., `payload.missing.field` evaluates to `null`).
- **Non-null assertion (`!`)**: throws a `RuntimeError` if the value is `null`.
- **Field existence (`expr?`)**: returns `true` if the key exists on the object.
- **Deep descendant (`..`)**: recursively collects all values matching a key.
- **Multi-value (`.*`)**: collects all values for a key (including duplicates).
- **XML attributes (`.@`)**: reads XML attribute values (e.g., `node.@id`).
- **Negative indexing**: `arr[-1]` and `str[-1]` index from the end.

### Deep Descendant Selector (`..`) Example

```typescript
import { evaluate } from '@denoweave/engine';

const script = `
%dw 2.0
output application/json
var org = {
  company: {
    departments: [
      { employees: [{ name: "Alice", role: "Engineer" }] },
      { employees: [{ name: "Bob", role: "Manager" }] }
    ]
  }
}
---
org..name
`;

const result = evaluate(script, {});
console.log(result);
// → ["Alice", "Bob"]
```

## Functions & Lambdas

- **Named functions**: `fun myFunc(x: Number): Number = x * 2`
- **Lambdas**: `(x) -> x`, `(x, y) -> x + y`
- **Implicit placeholders**: `$`, `$$`, `$$$`
- **Infix Higher-Order Operators**: `map`, `filter`, `reduce` (`(item, acc = init) -> ...`),
  `groupBy`, `orderBy` (e.g. `items orderBy -$.price`), `distinctBy`, `flatMap`,
  `mapObject`, `filterObject`, `pluck`.

## Scoping, Variables & Types

- **Local variables**: `var myVar = "test"`
- **Type aliases & constraints**: `type Code = String { minLength: 3, pattern: "^[A-Z]+$" }`
- **Context variables (`vars`)**: inject keys in the context argument of
  `evaluate(script, { payload, vars: { region: "br" } })` and access via
  `vars.region`.
- **Properties (`p()`)**: reads properties loaded via `--props` in the CLI (or
  environment variables as fallback).
- **Module resolution**: pass `{ moduleResolver }` as the third argument to
  `evaluate(script, context, { moduleResolver })` to customize `.dwl` module
  loading.
- **Local scope blocks**: `do { var x = 1 --- x + 1 }` and `using (x = 1) x + 1`.

## Pattern Matching

`match` / `case` expressions support optional `else`, literals, type checks,
regexes, destructuring, and guards:

```dw
fun describe(val) = val match {
  case 0                     -> "ZERO"
  case q if q > 100          -> "BULK"
  case s is String           -> upper(s)
  case m matches /^ORD-(\d+)/ -> m[1]
  case [head ~ tail]         -> { first: head, rest: tail }
  case { name, active: true } -> name
  else                       -> "UNKNOWN"
}
```

## Control Flow & Error Handling

- `if / else if / else` expressions
- Safe evaluation using `try(() -> ...)` (returns `{ success: true, value }` or
  `{ success: false, error: { message } }`)

## Smart Error Suggestions

When an undefined variable is referenced, DenoWeave searches all names visible
in the current scope and suggests the closest match using the Levenshtein
distance algorithm (when edit distance is `≤ 3`). Runtime errors also report
`[line:column]` coordinates:

```text
// Script: paylaod.users map ...
ReferenceError: Undefined variable: "paylaod". Did you mean: "payload"?

// Script: payload.users map ((u) -> { name: u!.name })  (when an element is null)
[1:35] RuntimeError: Value is null but asserted non-null (!)
```

## Global (`dw::Core`) Stdlib Selection

- **String**: `upper`, `lower`, `trim`, `trimLeft`, `trimRight`, `capitalize`,
  `splitBy`, `joinBy`, `replace`, `contains`, `startsWith`, `endsWith`,
  `padLeft`, `padRight`, `substring`, `indexOf`, `repeat`, `matches`, `scan`
- **Array**: `map`, `filter`, `reduce`, `flatMap`, `groupBy`, `orderBy`,
  `distinctBy`, `pluck`, `first`, `last`, `take`, `drop`, `chunk`, `reverse`,
  `flatten`, `deepFlatten`, `zip`, `contains`, `count`, `sum`, `avg`, `min`,
  `max`, `find`, `some`, `every`, `sumBy`, `maxBy`, `minBy`, `countBy`
- **Object**: `keys`, `values`, `entries`, `fromEntries`, `merge`, `deepMerge`,
  `mapObject`, `filterObject`, `pick`, `omit`, `invert`, `update`
- **Math**: `abs`, `ceil`, `floor`, `round`, `sqrt`, `pow`, `log10`, `mod`,
  `random`, `randomInt`, `minOf`, `maxOf`, `isDecimal`, `isInteger`, `PI`, `E`
- **Type & Core**: `typeOf`, `sizeOf`, `isNull`, `isEmpty`, `now`, `uuid`, `p`,
  `try`, `log`, `read`, `write`, `readUrl`
