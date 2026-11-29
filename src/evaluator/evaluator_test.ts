import {
  assertEquals,
  assertMatch,
  assertThrows,
  test,
} from '../test_utils.ts';
import { evaluate, RuntimeError } from './evaluator.ts';
import type { Value } from './environment.ts';

// ── Helper ────────────────────────────────────────────────────────────────────

const ctx = (payload: Value) => ({ payload });

// ── Literals ──────────────────────────────────────────────────────────────────

test('Evaluator: number literal', () => {
  assertEquals(evaluate('42'), 42);
  assertEquals(evaluate('3.14'), 3.14);
});

test('Evaluator: string literal', () => {
  assertEquals(evaluate('"hello"'), 'hello');
  assertEquals(evaluate("'world'"), 'world');
});

test('Evaluator: boolean literals', () => {
  assertEquals(evaluate('true'), true);
  assertEquals(evaluate('false'), false);
});

test('Evaluator: null literal', () => {
  assertEquals(evaluate('null'), null);
});

// ── Arithmetic ────────────────────────────────────────────────────────────────

test('Evaluator: addition', () => {
  assertEquals(evaluate('1 + 2'), 3);
  assertEquals(evaluate('10 + 20'), 30);
});

test('Evaluator: subtraction', () => {
  assertEquals(evaluate('10 - 3'), 7);
});

test('Evaluator: multiplication', () => {
  assertEquals(evaluate('4 * 5'), 20);
});

test('Evaluator: division', () => {
  assertEquals(evaluate('10 / 4'), 2.5);
});

test('Evaluator: operator precedence a + b * c', () => {
  // 2 + 3 * 4 = 2 + 12 = 14
  assertEquals(evaluate('2 + 3 * 4'), 14);
});

test('Evaluator: unary minus', () => {
  assertEquals(evaluate('-5'), -5);
});

test('Evaluator: division by zero throws', () => {
  assertThrows(() => evaluate('1 / 0'), RuntimeError);
});

// ── String ────────────────────────────────────────────────────────────────────

test('Evaluator: string concatenation with +', () => {
  assertEquals(evaluate('"hello" + " " + "world"'), 'hello world');
});

test('Evaluator: number + string coerces to string', () => {
  assertEquals(evaluate('42 + " items"'), '42 items');
});

// ── Comparison ────────────────────────────────────────────────────────────────

test('Evaluator: equality ==', () => {
  assertEquals(evaluate('1 == 1'), true);
  assertEquals(evaluate('1 == 2'), false);
});

test('Evaluator: inequality !=', () => {
  assertEquals(evaluate('1 != 2'), true);
  assertEquals(evaluate('1 != 1'), false);
});

test('Evaluator: less than', () => {
  assertEquals(evaluate('1 < 2'), true);
  assertEquals(evaluate('2 < 1'), false);
});

test('Evaluator: greater than', () => {
  assertEquals(evaluate('5 > 3'), true);
});

test('Evaluator: less than or equal', () => {
  assertEquals(evaluate('3 <= 3'), true);
  assertEquals(evaluate('4 <= 3'), false);
});

test('Evaluator: greater than or equal', () => {
  assertEquals(evaluate('3 >= 3'), true);
});

// ── Logical ───────────────────────────────────────────────────────────────────

test('Evaluator: and — true and false = false', () => {
  assertEquals(evaluate('true and false'), false);
  assertEquals(evaluate('true and true'), true);
});

test('Evaluator: or — false or true = true', () => {
  assertEquals(evaluate('false or true'), true);
});

test('Evaluator: not', () => {
  assertEquals(evaluate('not true'), false);
  assertEquals(evaluate('not false'), true);
});

// ── Context / Identifiers ─────────────────────────────────────────────────────

test('Evaluator: resolves context variable', () => {
  assertEquals(evaluate('x', { x: 42 }), 42);
});

test('Evaluator: undefined variable throws', () => {
  assertThrows(() => evaluate('doesNotExist'), ReferenceError);
});

// ── Member access ─────────────────────────────────────────────────────────────

test('Evaluator: member access — payload.name', () => {
  assertEquals(evaluate('payload.name', ctx({ name: 'Alice' })), 'Alice');
});

test('Evaluator: chained member — payload.user.name', () => {
  assertEquals(
    evaluate('payload.user.name', ctx({ user: { name: 'Bob' } })),
    'Bob',
  );
});

test('Evaluator: member returns null for missing key', () => {
  assertEquals(evaluate('payload.missing', ctx({ x: 1 })), null);
});

test('Evaluator: array selector — payload.users.name', () => {
  // DataWeave: accessing a property on an array plucks from each element
  const result = evaluate(
    'payload.users.name',
    ctx({ users: [{ name: 'Alice' }, { name: 'Bob' }] }),
  );
  assertEquals(result, ['Alice', 'Bob']);
});

// ── Index access ──────────────────────────────────────────────────────────────

test('Evaluator: index access — arr[0]', () => {
  assertEquals(evaluate('arr[0]', { arr: [10, 20, 30] }), 10);
  assertEquals(evaluate('arr[2]', { arr: [10, 20, 30] }), 30);
});

// ── Object & Array literals ───────────────────────────────────────────────────

test('Evaluator: object literal', () => {
  assertEquals(evaluate('{ name: "Alice", age: 30 }'), {
    name: 'Alice',
    age: 30,
  });
});

test('Evaluator: nested object literal', () => {
  const result = evaluate('{ user: { name: "Bob" } }');
  assertEquals(result, { user: { name: 'Bob' } });
});

test('Evaluator: array literal', () => {
  assertEquals(evaluate('[1, 2, 3]'), [1, 2, 3]);
});

test('Evaluator: array with expressions', () => {
  assertEquals(evaluate('[1 + 1, 2 * 3]'), [2, 6]);
});

// ── Arrow functions ───────────────────────────────────────────────────────────

test('Evaluator: arrow function is callable', () => {
  // We call via the evaluate + call expression trick: fn()
  assertEquals(evaluate('((x) -> x * 2)(5)'), 10);
});

test('Evaluator: arrow function captures scope', () => {
  assertEquals(evaluate('((x) -> x + n)(3)', { n: 10 }), 13);
});

// ── Built-in stdlib functions ─────────────────────────────────────────────────

test('Evaluator: upper("hello") → "HELLO"', () => {
  assertEquals(evaluate('upper("hello")'), 'HELLO');
});

test('Evaluator: lower("HELLO") → "hello"', () => {
  assertEquals(evaluate('lower("HELLO")'), 'hello');
});

test('Evaluator: trim("  hi  ") → "hi"', () => {
  assertEquals(evaluate('trim("  hi  ")'), 'hi');
});

test('Evaluator: length("hello") = 5', () => {
  assertEquals(evaluate('length("hello")'), 5);
});

test('Evaluator: length([1,2,3]) = 3', () => {
  assertEquals(evaluate('length([1, 2, 3])'), 3);
});

test('Evaluator: keys({ a: 1, b: 2 })', () => {
  assertEquals(evaluate('keys({ a: 1, b: 2 })'), ['a', 'b']);
});

test('Evaluator: values({ a: 1, b: 2 })', () => {
  assertEquals(evaluate('values({ a: 1, b: 2 })'), [1, 2]);
});

test('Evaluator: flatten([[1,2],[3]])', () => {
  assertEquals(evaluate('flatten([[1, 2], [3]])'), [1, 2, 3]);
});

test('Evaluator: isEmpty([]) = true', () => {
  assertEquals(evaluate('isEmpty([])'), true);
  assertEquals(evaluate('isEmpty([1])'), false);
});

test('Evaluator: isNull(null) = true', () => {
  assertEquals(evaluate('isNull(null)'), true);
  assertEquals(evaluate('isNull(1)'), false);
});

// ── DSL operators ─────────────────────────────────────────────────────────────

test('Evaluator: map — extract names', () => {
  const result = evaluate(
    'payload.users map ((u) -> u.name)',
    ctx({ users: [{ name: 'Alice' }, { name: 'Bob' }] }),
  );
  assertEquals(result, ['Alice', 'Bob']);
});

test('Evaluator: map — double numbers', () => {
  const result = evaluate('payload map ((n) -> n * 2)', { payload: [1, 2, 3] });
  assertEquals(result, [2, 4, 6]);
});

test('Evaluator: map — with index param', () => {
  const result = evaluate('payload map ((item, i) -> i)', {
    payload: ['a', 'b', 'c'],
  });
  assertEquals(result, [0, 1, 2]);
});

test('Evaluator: filter — active users', () => {
  const result = evaluate(
    'payload.users filter ((u) -> u.active)',
    ctx({
      users: [
        { name: 'Alice', active: true },
        { name: 'Bob', active: false },
      ],
    }),
  );
  assertEquals(result, [{ name: 'Alice', active: true }]);
});

test('Evaluator: filter — numbers greater than 2', () => {
  const result = evaluate('nums filter ((n) -> n > 2)', {
    nums: [1, 2, 3, 4, 5],
  });
  assertEquals(result, [3, 4, 5]);
});

test('Evaluator: reduce — sum', () => {
  const result = evaluate('nums reduce ((acc, n) -> acc + n)', {
    nums: [1, 2, 3, 4],
  });
  assertEquals(result, 10);
});

test('Evaluator: reduce — single element returns it', () => {
  assertEquals(
    evaluate('nums reduce ((acc, n) -> acc + n)', { nums: [42] }),
    42,
  );
});

test('Evaluator: reduce — empty array returns null', () => {
  assertEquals(
    evaluate('nums reduce ((acc, n) -> acc + n)', { nums: [] }),
    null,
  );
});

// ── If expression ─────────────────────────────────────────────────────────────

test('Evaluator: if true branch', () => {
  assertEquals(evaluate('if (true) "yes" else "no"'), 'yes');
});

test('Evaluator: if false branch', () => {
  assertEquals(evaluate('if (false) "yes" else "no"'), 'no');
});

test('Evaluator: if with condition expression', () => {
  const result = evaluate('if (x > 0) "positive" else "non-positive"', {
    x: 5,
  });
  assertEquals(result, 'positive');
});

// ── Short-circuit logical operators ───────────────────────────────────────────

test('Evaluator: and short-circuits on false left side', () => {
  // If short-circuit works, the right side (null.foo) is never evaluated
  // and should NOT throw a RuntimeError.
  assertEquals(evaluate('false and null.foo'), false);
});

test('Evaluator: or short-circuits on true left side', () => {
  // If short-circuit works, the right side (null.foo) is never evaluated.
  assertEquals(evaluate('true or null.foo'), true);
});

test('Evaluator: and evaluates right side when left is true', () => {
  assertEquals(evaluate('true and false'), false);
  assertEquals(evaluate('true and true'), true);
});

test('Evaluator: or evaluates right side when left is false', () => {
  assertEquals(evaluate('false or false'), false);
  assertEquals(evaluate('false or true'), true);
});

// ── Pipe operator ─────────────────────────────────────────────────────────────

test('Evaluator: pipe |> applies function', () => {
  assertEquals(evaluate('"hello" |> upper'), 'HELLO');
});

// ── Integration: full DataWeave expression ────────────────────────────────────

test('Evaluator: target expression from spec', () => {
  // The canonical Phase 3 acceptance criterion
  const result = evaluate(
    `payload.users map ((u) -> u.name)`,
    ctx({ users: [{ name: 'Alice' }, { name: 'Bob' }] }),
  );
  assertEquals(result, ['Alice', 'Bob']);
});

test('Evaluator: full DataWeave expression — map with object body', () => {
  const src = `payload.users map ((u) -> {
    name: upper(u.name),
    active: u.enabled
  })`;

  const result = evaluate(
    src,
    ctx({
      users: [
        { name: 'john', enabled: true },
        { name: 'jane', enabled: false },
      ],
    }),
  );

  assertEquals(result, [
    { name: 'JOHN', active: true },
    { name: 'JANE', active: false },
  ]);
});

test('Evaluator: chained map + filter', () => {
  // First map then filter (using pipe)
  const result = evaluate(`(nums map ((n) -> n * 2)) filter ((n) -> n > 4)`, {
    nums: [1, 2, 3, 4, 5],
  });
  assertEquals(result, [6, 8, 10]);
});

test('Evaluator: default operator', () => {
  assertEquals(evaluate('x default "fallback"', { x: null }), 'fallback');
  assertEquals(evaluate('x default "fallback"', { x: 'actual' }), 'actual');
  // Error handling default
  assertEquals(
    evaluate('payload.nonexistent.key default "fallback"', { payload: null }),
    'fallback',
  );
});

test('Evaluator: as casting operator', () => {
  assertEquals(evaluate('123 as String'), '123');
  assertEquals(evaluate('"123" as Number'), 123);
  assertEquals(evaluate('"true" as Boolean'), true);
  // date formatting casting
  const dateVal = new Date(2026, 5, 6, 12, 0, 0); // Month is 0-indexed (5 = June)
  const resultStr = evaluate('d as String { format: "yyyy-MM-dd HH:mm:ss" }', {
    d: dateVal,
  });
  assertEquals(resultStr, '2026-06-06 12:00:00');
});

test('Evaluator: anonymous lambdas using $ and $$', () => {
  // map: $ is item, $$ is index
  assertEquals(evaluate('[1, 2, 3] map ($ * 10)'), [10, 20, 30]);
  assertEquals(evaluate('[1, 2, 3] map ($$ + $)'), [1, 3, 5]);

  // filter: $ is item
  assertEquals(evaluate('[1, 2, 3, 4] filter ($ > 2)'), [3, 4]);

  // reduce: $ is item, $$ is acc (DW 2.x)
  assertEquals(evaluate('[1, 2, 3, 4] reduce ($ + $$)'), 10);
  assertEquals(evaluate('["a", "b", "c"] reduce ($$ ++ $)'), 'abc');
  assertEquals(evaluate('["a", "b"] reduce ($ ++ $$)'), 'ba');
});

// ── Infix higher-order functions ──────────────────────────────────────────────

test('Evaluator: infix groupBy with shorthand lambda', () => {
  const result = evaluate('payload groupBy $.category', {
    payload: [
      { name: 'apple', category: 'fruit' },
      { name: 'carrot', category: 'veg' },
      { name: 'banana', category: 'fruit' },
    ],
  });
  assertEquals(result, {
    fruit: [
      { name: 'apple', category: 'fruit' },
      { name: 'banana', category: 'fruit' },
    ],
    veg: [{ name: 'carrot', category: 'veg' }],
  });
});

test('Evaluator: infix orderBy with arrow lambda (numeric keys)', () => {
  const result = evaluate('payload orderBy ((p) -> p.age)', {
    payload: [
      { name: 'Carol', age: 35 },
      { name: 'Alice', age: 9 },
      { name: 'Bob', age: 25 },
    ],
  });
  assertEquals(result, [
    { name: 'Alice', age: 9 },
    { name: 'Bob', age: 25 },
    { name: 'Carol', age: 35 },
  ]);
});

test('Evaluator: infix distinctBy', () => {
  const result = evaluate('payload distinctBy $.id', {
    payload: [{ id: 1 }, { id: 2 }, { id: 1 }],
  });
  assertEquals(result, [{ id: 1 }, { id: 2 }]);
});

test('Evaluator: infix flatMap', () => {
  assertEquals(evaluate('[[1, 2], [3]] flatMap $'), [1, 2, 3]);
});

test('Evaluator: infix mapObject ($ = value, $$ = key, $$$ = index)', () => {
  const result = evaluate('payload mapObject { ($$): $ * 2 }', {
    payload: { a: 1, b: 2 },
  });
  assertEquals(result, { a: 2, b: 4 });

  const renamed = evaluate('payload mapObject { (upper($$)): $$$ }', {
    payload: { first: 10, second: 20 },
  });
  assertEquals(renamed, { FIRST: 0, SECOND: 1 });
});

test('Evaluator: infix filterObject', () => {
  const result = evaluate('payload filterObject ($ > 1)', {
    payload: { a: 1, b: 2, c: 3 },
  });
  assertEquals(result, { b: 2, c: 3 });
});

test('Evaluator: infix pluck builds array from object', () => {
  const result = evaluate('payload pluck ($$ ++ "=" ++ ($ as String))', {
    payload: { a: 1, b: 2 },
  });
  assertEquals(result, ['a=1', 'b=2']);
});

test('Evaluator: chained infix filter + groupBy', () => {
  const result = evaluate('payload filter ($.active) groupBy $.role', {
    payload: [
      { name: 'a', role: 'admin', active: true },
      { name: 'b', role: 'user', active: false },
      { name: 'c', role: 'admin', active: true },
    ],
  });
  assertEquals(result, {
    admin: [
      { name: 'a', role: 'admin', active: true },
      { name: 'c', role: 'admin', active: true },
    ],
  });
});

test('Evaluator: infix function names still callable as functions', () => {
  const result = evaluate('groupBy(payload, (r) -> r.k)', {
    payload: [{ k: 'x' }, { k: 'y' }, { k: 'x' }],
  });
  assertEquals(result, { x: [{ k: 'x' }, { k: 'x' }], y: [{ k: 'y' }] });
});

test('Evaluator: header declarations', () => {
  const src = `%dw 2.0
output application/json
var x = 10
fun double(n) = n * 2
---
double(x)`;
  assertEquals(evaluate(src), 20);
});

// ── Dynamic Object Expansions & Keys ──────────────────────────────────────────

test('Evaluator: duplicate keys array-ify', () => {
  const result = evaluate('{ a: 1, a: 2, a: 3 }');
  assertEquals(result, { a: [1, 2, 3] });
});

test('Evaluator: dynamic key', () => {
  const result = evaluate('{ ("a" ++ "b"): 1 }');
  assertEquals(result, { ab: 1 });
});

test('Evaluator: dynamic expansion from object', () => {
  const result = evaluate('{ a: 1, ({ b: 2, c: 3 }) }');
  assertEquals(result, { a: 1, b: 2, c: 3 });
});

test('Evaluator: dynamic expansion from array of objects', () => {
  const result = evaluate('{ a: 1, ( [{b: 2}, {c: 3}] ) }');
  assertEquals(result, { a: 1, b: 2, c: 3 });
});

test('Evaluator: dynamic expansion with duplicate keys', () => {
  const result = evaluate('{ ( [{a: 1}, {a: 2}] ) }');
  assertEquals(result, { a: [1, 2] });
});

test('Evaluator: deep descendant selector (..)', () => {
  const payload = {
    user: { name: 'Alice', age: 30 },
    friends: [{ name: 'Bob' }, { name: 'Charlie', detail: { name: 'Dave' } }],
  };
  const result = evaluate('payload..name', { payload });
  assertEquals(result, ['Alice', 'Bob', 'Charlie', 'Dave']);
});

test('Evaluator: temporal math with ISO 8601 literals', () => {
  const result = evaluate(`
    {
      addDay: |2024-01-15| + |P1D|,
      leapYear: |2024-02-28| + |P1D|,
      subtractMonth: |2024-02-29| - |P1M|,
      addTime: |2024-01-15T10:00:00| + |PT2H30M|
    }
  `);
  // The evaluator returns Temporal objects. When stringified or compared, they can be matched via toString()
  // Since we are checking strict equality, let's just stringify both to avoid instance reference mismatch
  const stringified = JSON.parse(JSON.stringify(result));
  assertEquals(stringified, {
    addDay: '2024-01-16',
    leapYear: '2024-02-29',
    subtractMonth: '2024-01-29',
    addTime: '2024-01-15T12:30:00',
  });
});

test('Evaluator: import modules', () => {
  const mockResolver = (moduleName: string) => {
    if (moduleName === 'dw::core::Strings') {
      return `
%dw 2.0
fun upperStr(s) = "UPPER"
fun lowerStr(s) = "lower"
---
null
      `;
    }
    if (moduleName === 'custom::Utils') {
      return `
%dw 2.0
var x = 42
fun mul(a, b) = a * b
---
null
      `;
    }
    throw new Error('Unknown module: ' + moduleName);
  };

  const src1 = `
%dw 2.0
import * from dw::core::Strings
---
upperStr("test")
  `;
  assertEquals(evaluate(src1, {}, { moduleResolver: mockResolver }), 'UPPER');

  const src2 = `
%dw 2.0
import mul as multiply from custom::Utils
---
multiply(2, 3)
  `;
  assertEquals(evaluate(src2, {}, { moduleResolver: mockResolver }), 6);
  const src3 = `
%dw 2.0
import custom::Utils
---
Utils::mul(2, 3)
  `;
  assertEquals(evaluate(src3, {}, { moduleResolver: mockResolver }), 6);
});

// ── Type declarations with runtime validation ────────────────────────────────

test('Evaluator: type constraint validation on as expressions', () => {
  const header = `%dw 2.0
type PositiveNumber = Number { minimum: 0 }
---
`;
  assertEquals(evaluate(header + '5 as PositiveNumber'), 5);
  assertEquals(evaluate(header + '"7" as PositiveNumber'), 7);
  assertThrows(
    () => evaluate(header + '(-5) as PositiveNumber'),
    RuntimeError,
    'minimum',
  );
});

test('Evaluator: string type constraints (minLength, pattern)', () => {
  const header = `%dw 2.0
type Sku = String { minLength: 3, pattern: "^[A-Z]+$" }
---
`;
  assertEquals(evaluate(header + '"ABC" as Sku'), 'ABC');
  assertThrows(
    () => evaluate(header + '"AB" as Sku'),
    RuntimeError,
    'minLength',
  );
  assertThrows(
    () => evaluate(header + '"abc" as Sku'),
    RuntimeError,
    'pattern',
  );
});

test('Evaluator: type alias chain resolves and validates', () => {
  const src = `%dw 2.0
type PositiveNumber = Number { minimum: 0 }
type Score = PositiveNumber { maximum: 100 }
---
`;
  assertEquals(evaluate(src + '50 as Score'), 50);
  assertThrows(() => evaluate(src + '150 as Score'), RuntimeError, 'maximum');
  assertThrows(() => evaluate(src + '(-1) as Score'), RuntimeError, 'minimum');
});

test('Evaluator: function param type validation (built-in types)', () => {
  const src = `%dw 2.0
fun double(x: Number) = x * 2
---
`;
  assertEquals(evaluate(src + 'double(21)'), 42);
  assertThrows(
    () => evaluate(src + 'double("hi")'),
    RuntimeError,
    'expects Number',
  );
});

test('Evaluator: function param type validation (custom types)', () => {
  const src = `%dw 2.0
type PositiveNumber = Number { minimum: 0 }
fun sqrtOf(n: PositiveNumber) = sqrt(n)
---
`;
  assertEquals(evaluate(src + 'sqrtOf(16)'), 4);
  assertThrows(() => evaluate(src + 'sqrtOf(-16)'), RuntimeError, 'minimum');
  assertThrows(
    () => evaluate(src + 'sqrtOf("16")'),
    RuntimeError,
    'expects PositiveNumber',
  );
});

// ── Runtime errors with source position ──────────────────────────────────────

test('Evaluator: runtime errors carry source line/column', () => {
  const err = assertThrows(
    () => evaluate('1 +\n2 / 0'),
    RuntimeError,
    'Division by zero',
  );
  assertEquals(err.line, 2);
  assertEquals(err.message.startsWith('[2:'), true);
});

test('Evaluator: property access error includes position', () => {
  const err = assertThrows(
    () => evaluate('payload.foo!.bar', { payload: {} }),
    RuntimeError,
    'Value is null but asserted non-null (!)',
  );
  assertEquals(err.line, 1);
  assertEquals(err.column, 1);
});

test('Evaluator: param type violation includes call-site line', () => {
  const src = `%dw 2.0
fun double(x: Number) = x * 2
---
double("hi")`;
  const err = assertThrows(() => evaluate(src), RuntimeError, 'expects Number');
  assertEquals(err.line, 4);
});

test('Evaluator: params without annotations remain unchecked', () => {
  const src = `%dw 2.0
fun id(x) = x
---
id("anything")`;
  assertEquals(evaluate(src), 'anything');
});

test('Evaluator: as Date coerces string to PlainDate', () => {
  const result = evaluate(`
    %dw 2.0
    output application/json
    ---
    ("2024-03-15" as Date) + |P1D|
  `);
  // Temporal.PlainDate serialises to its ISO string
  const s = JSON.stringify(result).replace(/"/g, '');
  assertEquals(s, '2024-03-16');
});

test('Evaluator: as Date enables arithmetic from payload', () => {
  const result = evaluate(
    `%dw 2.0
output application/json
---
(payload.date as Date) + |P7D|`,
    ctx({ date: '2024-01-01' }),
  );
  const s = JSON.stringify(result).replace(/"/g, '');
  assertEquals(s, '2024-01-08');
});

test('Evaluator: as DateTime coerces date-only string (adds T00:00:00)', () => {
  const result = evaluate(`
    %dw 2.0
    output application/json
    ---
    ("2024-06-01" as DateTime) + |PT3H|
  `);
  const s = JSON.stringify(result).replace(/"/g, '');
  assertEquals(s, '2024-06-01T03:00:00');
});

test('Evaluator: as Period coerces ISO duration string', () => {
  const result = evaluate(`
    %dw 2.0
    output application/json
    ---
    |2024-01-01| + ("P1M" as Period)
  `);
  const s = JSON.stringify(result).replace(/"/g, '');
  assertEquals(s, '2024-02-01');
});

test('Evaluator: Temporal value as String returns ISO representation', () => {
  const result = evaluate(`
    %dw 2.0
    output application/json
    ---
    (|2024-03-15| as String)
  `);
  assertEquals(result, '2024-03-15');
});

// --- New Features Tests ---

test('Evaluator: field existence operator (expr?)', () => {
  const ctx = { payload: { a: 1, b: null } };

  // field a exists and has value
  assertEquals(evaluate('payload.a?', ctx), true);
  // field b exists but is null
  assertEquals(evaluate('payload.b?', ctx), true);
  // field c does not exist
  assertEquals(evaluate('payload.c?', ctx), false);
  // non-objects return false safely
  assertEquals(evaluate('payload.a.x?', ctx), false);
});

test('Evaluator: conditional properties (key: value) if (cond)', () => {
  const ctx = { payload: { a: 1, b: null } };

  const result = evaluate(
    `{
    (foo: payload.a) if (payload.a?),
    (bar: payload.c) if (payload.c?),
    (baz: 42) if true
  }`,
    ctx,
  );

  assertEquals(result, { foo: 1, baz: 42 });
});

test('Evaluator: custom date parsing and formatting', () => {
  const ctx = {};
  // Parse with custom format, then serialize with custom format
  const result = evaluate(
    `
    (|2024-08-15| as String {format: "dd/MM/yyyy"}) ++ " " ++
    ("15/08/2024" as Date {format: "dd/MM/yyyy"} as String {format: "yyyy-MM-dd"})
  `,
    ctx,
  );

  assertEquals(result, '15/08/2024 2024-08-15');
});

test('Evaluator: vars context is accessible', () => {
  const ctx = {
    payload: null,
    vars: { region: 'south-america' },
  };

  assertEquals(evaluate('vars.region', ctx), 'south-america');
  assertEquals(evaluate("vars.unknown default 'test'", ctx), 'test');
});

test('Evaluator: null-safe property navigation (DW 2.x) and optional chaining (?.)', () => {
  const ctx = { payload: { a: null } };

  // DW 2.x null-safe navigation returns null
  assertEquals(evaluate('payload.a.b', ctx), null);
  assertEquals(evaluate('payload.a.b.c', ctx), null);
  assertEquals(evaluate('payload.a?.b?.c', ctx), null);
  assertEquals(evaluate('payload.missing?.x', ctx), null);

  // Explicit non-null assertion throws
  assertThrows(
    () => evaluate('payload.a!.b', ctx),
    RuntimeError,
    'Value is null but asserted non-null (!)',
  );
});

test('Evaluator: do block without --- when no declarations are present', () => {
  assertEquals(evaluate('do { 1 + 2 * 3 }'), 7);
});

test('Evaluator: non-null assertion (!)', () => {
  const ctx = { payload: { a: 1, b: null } };

  // Exists, returns value
  assertEquals(evaluate('payload.a!', ctx), 1);

  // Null, throws
  assertThrows(
    () => evaluate('payload.b!', ctx),
    RuntimeError,
    'Value is null but asserted non-null (!)',
  );
});

// ── Error suggestions (Did you mean?) ────────────────────────────────────────

test('Evaluator: ReferenceError suggests close name', () => {
  // "paylaod" is close to "payload" (edit distance 2)
  try {
    evaluate('paylaod.name', { payload: { name: 'Alice' } });
    throw new Error('Expected ReferenceError');
  } catch (e) {
    assertMatch((e as Error).message, /Did you mean: "payload"/);
  }
});

test('Evaluator: ReferenceError no suggestion for very different name', () => {
  // "xyz123abc" has no close match in stdlib/context — no suggestion
  try {
    evaluate('xyz123abc');
    throw new Error('Expected ReferenceError');
  } catch (e) {
    const msg = (e as Error).message;
    // Should mention the variable name
    assertMatch(msg, /Undefined variable/);
  }
});

// ── groupBy with diverse key types ───────────────────────────────────────────

test('Stdlib: groupBy with numeric keys produces string keys', () => {
  const result = evaluate(
    'groupBy([1,2,3,4], (n) -> if (n > 2) 1 else 0)',
  ) as Record<string, unknown>;
  // Keys must be strings even though the function returned numbers
  assertEquals(Object.keys(result).sort(), ['0', '1']);
  assertEquals((result['1'] as number[]).sort(), [3, 4]);
  assertEquals((result['0'] as number[]).sort(), [1, 2]);
});

test('Stdlib: groupBy with null key uses "null" string key', () => {
  const result = evaluate(
    'groupBy(items, (x) -> if (x.cat?) x.cat else null)',
    { items: [{ cat: 'a', v: 1 }, { v: 2 }, { cat: 'a', v: 3 }] },
  ) as Record<string, unknown>;
  assertEquals(Object.keys(result).includes('null'), true);
  assertEquals(Object.keys(result).includes('a'), true);
});

test('Stdlib: groupBy with boolean keys', () => {
  const result = evaluate('groupBy([1,2,3,4,5], (n) -> n > 3)') as Record<
    string,
    unknown
  >;
  assertEquals(Object.keys(result).sort(), ['false', 'true']);
});

// ── Multi-output script splitting ────────────────────────────────────────────

import { splitMultiOutputScript } from './evaluator.ts';

test('splitMultiOutputScript: single output returns one block', () => {
  const src = `output application/json
---
{ a: 1 }`;
  const blocks = splitMultiOutputScript(src);
  assertEquals(blocks.length, 1);
  assertEquals(blocks[0].format, 'json');
});

test('splitMultiOutputScript: two outputs returns two blocks', () => {
  const src = `%dw 2.0
var n = 42
output application/json
---
{ value: n }
output application/csv
---
[{ col: n }]`;
  const blocks = splitMultiOutputScript(src);
  assertEquals(blocks.length, 2);
  assertEquals(blocks[0].format, 'json');
  assertEquals(blocks[1].format, 'csv');
});

test('splitMultiOutputScript: each block evaluates independently', () => {
  const src = `%dw 2.0
var x = 10
output application/json
---
{ double: x * 2 }
output application/json
---
{ triple: x * 3 }`;
  const blocks = splitMultiOutputScript(src);
  assertEquals(blocks.length, 2);
  const r1 = evaluate(blocks[0].source) as Record<string, unknown>;
  const r2 = evaluate(blocks[1].source) as Record<string, unknown>;
  assertEquals(r1['double'], 20);
  assertEquals(r2['triple'], 30);
});

test('splitMultiOutputScript: MIME to format mapping', () => {
  const src = `output text/plain
---
"hello"
output application/xml
---
{ root: 1 }`;
  const blocks = splitMultiOutputScript(src);
  assertEquals(blocks[0].format, 'text');
  assertEquals(blocks[1].format, 'xml');
});

test('splitMultiOutputScript: maps dw, ndjson, xlsx, and multipart MIME types', () => {
  const src = `output application/dw
---
{ a: 1 }
output application/ndjson
---
[{ b: 2 }]
output application/xlsx
---
[{ c: 3 }]
output application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
---
[{ d: 4 }]
output multipart/form-data
---
{ e: 5 }`;
  const blocks = splitMultiOutputScript(src);
  assertEquals(
    blocks.map((b) => b.format),
    ['dw', 'ndjson', 'xlsx', 'xlsx', 'multipart'],
  );
});

// ── DataWeave 2.x 1:1 alignment ──────────────────────────────────────────────

test('Evaluator: deep structural equality == and !=', () => {
  assertEquals(evaluate('{ a: 1, b: [2, 3] } == { b: [2, 3], a: 1 }'), true);
  assertEquals(evaluate('{ a: 1 } == { a: 2 }'), false);
  assertEquals(evaluate('[1, { x: 2 }] != [1, { x: 3 }]'), true);
  assertEquals(evaluate('|2024-01-15| == |2024-01-15|'), true);
  assertEquals(evaluate('|2024-01-15| != |2024-01-16|'), true);
});

test('Evaluator: is type-check operator in expressions', () => {
  assertEquals(evaluate('"hello" is String'), true);
  assertEquals(evaluate('42 is Number'), true);
  assertEquals(evaluate('true is Boolean'), true);
  assertEquals(evaluate('[1, 2] is Array'), true);
  assertEquals(evaluate('{ a: 1 } is Object'), true);
  assertEquals(evaluate('null is Null'), true);
  assertEquals(evaluate('|2024-01-15| is Date'), true);
  assertEquals(evaluate('|2024-01-15| is Object'), false);
  assertEquals(evaluate('|P1D| is Period'), true);
  assertEquals(evaluate('"hello" is Number'), false);
  assertEquals(
    evaluate(`%dw 2.0
type Positive = Number { minimum: 1 }
---
{ ok: 5 is Positive, bad: 0 is Positive }`),
    { ok: true, bad: false },
  );
});

test('Evaluator: match without else returns null when unmatched', () => {
  const result = evaluate(`2 match {
    case 1 -> "one"
    case 3 -> "three"
  }`);
  assertEquals(result, null);
});

test('Evaluator: string interpolation $(expr)', () => {
  const result = evaluate(
    `"Hello $(user.name), score: $(user.score + 1), escaped: \\$(raw)"`,
    { user: { name: 'Alice', score: 9 } },
  );
  assertEquals(result, 'Hello Alice, score: 10, escaped: $(raw)');
  assertEquals(evaluate(`'Nested: $(upper("dw"))!'`), 'Nested: DW!');
});

test('Evaluator: regex literals /pattern/ and division disambiguation', () => {
  assertEquals(evaluate('"hello123" matches /[a-z]+\\d+/'), true);
  assertEquals(evaluate('scan("a1b2c3", /\\d/)'), ['1', '2', '3']);
  assertEquals(evaluate('"a1b2" splitBy /\\d/'), ['a', 'b', '']);
  assertEquals(evaluate('replace("a1b2", /\\d/, "X")'), 'aXbX');
  assertEquals(evaluate('/abc/ is Regex'), true);
  assertEquals(evaluate('/abc/ == /abc/'), true);
  // Division must still work cleanly after identifiers, numbers, and parens
  assertEquals(evaluate('10 / 2'), 5);
  assertEquals(evaluate('(4 + 6) / 2'), 5);
  assertEquals(evaluate('a / b', { a: 20, b: 4 }), 5);
});

test('Evaluator: - and -- removal operators on arrays and objects', () => {
  assertEquals(evaluate('[1, 2, 3, 2] - 2'), [1, 3]);
  assertEquals(evaluate('[{ a: 1 }, { a: 2 }] - { a: 1 }'), [{ a: 2 }]);
  assertEquals(evaluate('{ a: 1, b: 2, c: 3 } - "b"'), { a: 1, c: 3 });
  assertEquals(evaluate('[1, 2, 3, 4] -- [2, 4]'), [1, 3]);
  assertEquals(evaluate('{ a: 1, b: 2, c: 3 } -- ["a", "c"]'), { b: 2 });
  assertEquals(evaluate('{ a: 1, b: 2, c: 3 } -- { a: 1, b: 99 }'), {
    b: 2,
    c: 3,
  });
});

test('Evaluator: then expression chaining (DW 2.3+)', () => {
  assertEquals(evaluate('[1, 2, 3] map ($ * 2) then (arr) -> sizeOf(arr)'), 3);
  assertEquals(evaluate('"hello" then upper($)'), 'HELLO');
});

test('Evaluator: built-in dw::* standard modules', () => {
  assertEquals(
    evaluate(`%dw 2.0
import * from dw::core::Strings
---
{
  camel: camelize("hello_world"),
  dash: dasherize("helloWorld"),
  under: underscore("helloWorld"),
  before: substringBefore("a:b:c", ":"),
  after: substringAfter("a:b:c", ":"),
  pad: leftPad("5", 3, "0")
}`),
    {
      camel: 'helloWorld',
      dash: 'hello-world',
      under: 'hello_world',
      before: 'a',
      after: 'b:c',
      pad: '005',
    },
  );

  assertEquals(
    evaluate(`%dw 2.0
import dw::core::Strings
---
Strings::upper(Strings::camelize("my_var"))`),
    'MYVAR',
  );

  assertEquals(
    evaluate(`%dw 2.0
import * from dw::core::Arrays
import * from dw::core::Objects
import * from dw::core::Binaries
import * from dw::Crypto
---
{
  split: splitAt([1, 2, 3, 4], 2),
  part: partition([1, 2, 3, 4], (x) -> x > 2),
  keys: keySet({ a: 1, b: 2 }),
  entries: entrySet({ a: 1 }),
  b64: fromBase64(toBase64("dw2")),
  hex: fromHex(toHex("dw2")),
  sha: SHA256("abc")
}`),
    {
      split: { l: [1, 2], r: [3, 4] },
      part: { success: [3, 4], failure: [1, 2] },
      keys: ['a', 'b'],
      entries: [{ key: 'a', value: 1 }],
      b64: 'dw2',
      hex: 'dw2',
      sha: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    },
  );

  // Even when a custom moduleResolver is supplied (like in playground), dw::* falls back cleanly
  assertEquals(
    evaluate(
      `%dw 2.0
import camelize from dw::core::Strings
---
camelize("foo_bar")`,
      {},
      {
        moduleResolver: (name) => {
          throw new Error(`Not on disk: ${name}`);
        },
      },
    ),
    'fooBar',
  );
});

test('Evaluator: native update { case ... -> ... } operator (DW 2.2+)', () => {
  const original = {
    user: { name: 'alice', age: 29 },
    items: [
      { id: 1, price: 50 },
      { id: 2, price: 200 },
    ],
  };

  const updated = evaluate(
    `payload update {
      case .user.name -> upper($)
      case age at .user.age -> age + 1
      case .items[1].price if ($ > 100) -> $ * 0.9
      case .items[0].price if ($ > 100) -> $ * 0.9
      case .missing -> "ignored"
      case .meta.created! -> true
    }`,
    { payload: original },
  );

  assertEquals(updated, {
    user: { name: 'ALICE', age: 30 },
    items: [
      { id: 1, price: 50 },
      { id: 2, price: 180 },
    ],
    meta: { created: true },
  });
  // Must remain immutable
  assertEquals(original.user.name, 'alice');
});

test('Evaluator: lambda parameter type annotations', () => {
  assertEquals(evaluate('((x: Number) -> x * 2)(5)'), 10);
  assertEquals(evaluate('((x: Number = 10) -> x + 1)()'), 11);
  assertThrows(
    () => evaluate('((x: Number) -> x * 2)("not-a-number")'),
    undefined,
    'expects Number, got String',
  );
});

test('Evaluator: Date / now() temporal arithmetic and property access', () => {
  const dt = new Date('2024-02-28T12:00:00.000Z');
  const next = evaluate('d + |P1D|', { d: dt }) as Date;
  assertEquals(next instanceof Date, true);
  assertEquals(next.toISOString(), '2024-02-29T12:00:00.000Z');

  const earlier = evaluate('d - |PT2H|', { d: dt }) as Date;
  assertEquals(earlier.toISOString(), '2024-02-28T10:00:00.000Z');

  assertEquals(
    evaluate(
      '{ y: |2024-02-28|.year, m: |2024-02-28|.month, d: |2024-02-28|.day }',
    ),
    { y: 2024, m: 2, d: 28 },
  );
  assertEquals(evaluate('now().year >= 2024'), true);
  assertEquals(evaluate('(now() + |P1D|) is Date'), true);
});

test('Evaluator: multi-value selector (.*) and attribute selector (.@) on objects', () => {
  const data = {
    tags: ['a', 'b'],
    single: 'only',
    '@id': '42',
    '@type': 'order',
  };
  assertEquals(evaluate('payload.*tags', { payload: data }), ['a', 'b']);
  assertEquals(evaluate('payload.*single', { payload: data }), ['only']);
  assertEquals(evaluate('payload.*missing', { payload: data }), []);
  assertEquals(evaluate('payload.@id', { payload: data }), '42');
  assertEquals(evaluate('payload.@', { payload: data }), {
    id: '42',
    type: 'order',
  });
});

test('Evaluator: match destructuring (object, array, [head ~ tail]), regex, and typed binding', () => {
  // Object destructuring + literal check + shorthand + guard
  const objScript = `payload match {
    case { kind: "admin", name: n } -> "ADMIN:" ++ upper(n)
    case { kind: "user", name } if (name != "guest") -> "USER:" ++ name
    else -> "OTHER"
  }`;
  assertEquals(
    evaluate(objScript, { payload: { kind: 'admin', name: 'alice' } }),
    'ADMIN:ALICE',
  );
  assertEquals(
    evaluate(objScript, { payload: { kind: 'user', name: 'bob' } }),
    'USER:bob',
  );
  assertEquals(
    evaluate(objScript, { payload: { kind: 'user', name: 'guest' } }),
    'OTHER',
  );

  // Array destructuring including [head ~ tail]
  const arrScript = `payload match {
    case [] -> "empty"
    case [only] -> "single:" ++ (only as String)
    case [head ~ tail] -> { first: head, rest: tail }
  }`;
  assertEquals(evaluate(arrScript, { payload: [] }), 'empty');
  assertEquals(evaluate(arrScript, { payload: [7] }), 'single:7');
  assertEquals(evaluate(arrScript, { payload: [1, 2, 3] }), {
    first: 1,
    rest: [2, 3],
  });

  // Regex matching and typed binding (`case s is String`)
  const mixedScript = `payload match {
    case parts matches /^([a-z]+)-(\\d+)$/ -> { tag: parts[1], num: parts[2] }
    case matches /^(\\d+)$/ -> $[1] as Number
    case s is String -> upper(s)
    case n is Number -> n * 10
  }`;
  assertEquals(evaluate(mixedScript, { payload: 'ord-42' }), {
    tag: 'ord',
    num: '42',
  });
  assertEquals(evaluate(mixedScript, { payload: '99' }), 99);
  assertEquals(evaluate(mixedScript, { payload: 'hello' }), 'HELLO');
  assertEquals(evaluate(mixedScript, { payload: 5 }), 50);
});

test('Evaluator: using (...) inline local bindings (DW 2.x)', () => {
  assertEquals(evaluate('using (a = 2, b = a * 3) a + b'), 8);
  assertEquals(
    evaluate(
      'payload map using (name = upper($.name), bonus = $.score + 10) { name: name, bonus: bonus }',
      { payload: [{ name: 'ana', score: 90 }] },
    ),
    [{ name: 'ANA', bonus: 100 }],
  );
});

test('Evaluator: %dw 2.13 header, module-only files, quoted date formats, and negative indexing', () => {
  assertEquals(
    evaluate('%dw 2.13\noutput application/json\n---\n[10, 20, 30][-1]'),
    30,
  );
  assertEquals(evaluate('"hello"[-1]'), 'o');
  assertEquals(evaluate('[10, 20, 30][-2]'), 20);
  assertEquals(
    evaluate(
      `|2024-01-15T10:30:00| as String { format: "yyyy-MM-dd'T'HH:mm:ss'Z'" }`,
    ),
    '2024-01-15T10:30:00Z',
  );
  assertEquals(
    evaluate(
      `%dw 2.13
import add from custom::lib
---
add(3, 4)`,
      {},
      {
        moduleResolver: () => '%dw 2.13\nfun add(a, b) = a + b',
      },
    ),
    7,
  );
});
