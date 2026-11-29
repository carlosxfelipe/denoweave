import { assertEquals, test } from '../test_utils.ts';
import { evaluate } from '../evaluator/evaluator.ts';
import { SYSTEM_FUNCTIONS } from './system.ts';

// ── String functions ──────────────────────────────────────────────────────────

test('Stdlib: upper / lower / trim', () => {
  assertEquals(evaluate('upper("hello")'), 'HELLO');
  assertEquals(evaluate('lower("WORLD")'), 'world');
  assertEquals(evaluate('trim("  hi  ")'), 'hi');
  assertEquals(evaluate('trimLeft("  hi")'), 'hi');
  assertEquals(evaluate('trimRight("hi  ")'), 'hi');
});

test('Stdlib: capitalize', () => {
  assertEquals(evaluate('capitalize("hello world")'), 'Hello world');
});

test('Stdlib: contains (string)', () => {
  assertEquals(evaluate('contains("hello world", "world")'), true);
  assertEquals(evaluate('contains("hello", "xyz")'), false);
});

test('Stdlib: startsWith / endsWith', () => {
  assertEquals(evaluate('startsWith("hello", "he")'), true);
  assertEquals(evaluate('endsWith("hello", "lo")'), true);
  assertEquals(evaluate('startsWith("hello", "lo")'), false);
});

test('Stdlib: replace', () => {
  assertEquals(
    evaluate('replace("hello world", "world", "Deno")'),
    'hello Deno',
  );
});

test('Stdlib: split / join and DW 2.x splitBy / joinBy', () => {
  assertEquals(evaluate('split("a,b,c", ",")'), ['a', 'b', 'c']);
  assertEquals(evaluate('join(["a","b","c"], "-")'), 'a-b-c');
  assertEquals(evaluate('splitBy("a,b,c", ",")'), ['a', 'b', 'c']);
  assertEquals(evaluate('joinBy(["a","b","c"], "-")'), 'a-b-c');
  assertEquals(evaluate('"a,b,c" splitBy ","'), ['a', 'b', 'c']);
  assertEquals(evaluate('["a","b","c"] joinBy "-"'), 'a-b-c');
});

test('Stdlib: substring / indexOf', () => {
  assertEquals(evaluate('substring("hello", 1, 3)'), 'el');
  assertEquals(evaluate('indexOf("hello", "ll")'), 2);
});

test('Stdlib: repeat / padLeft / padRight', () => {
  assertEquals(evaluate('repeat("ab", 3)'), 'ababab');
  assertEquals(evaluate('padLeft("5", 3, "0")'), '005');
  assertEquals(evaluate('padRight("5", 3, "0")'), '500');
});

test('Stdlib: toString / toNumber via evaluator', () => {
  // These are stdlib names but clash with JS builtins as token values.
  // We test them indirectly via the evaluate context injection.
  assertEquals(
    evaluate('asStr(42)', { asStr: (v: unknown) => String(v) }),
    '42',
  );
  // toNumber is callable — it's registered as 'toNumber' which is an IDENT
  assertEquals(evaluate('toNumber("3.14")'), 3.14);
});

// ── Math functions ────────────────────────────────────────────────────────────

test('Stdlib: abs / ceil / floor / round', () => {
  assertEquals(evaluate('abs(-5)'), 5);
  assertEquals(evaluate('ceil(1.2)'), 2);
  assertEquals(evaluate('floor(1.9)'), 1);
  assertEquals(evaluate('round(1.555, 2)'), 1.56);
});

test('Stdlib: sqrt / pow / mod', () => {
  assertEquals(evaluate('sqrt(9)'), 3);
  assertEquals(evaluate('pow(2, 10)'), 1024);
  assertEquals(evaluate('mod(10, 3)'), 1);
});

test('Stdlib: randomInt', () => {
  const r = evaluate('randomInt(10)') as number;
  assertEquals(Number.isInteger(r), true);
  assertEquals(r >= 0 && r < 10, true);
});

test('Stdlib: isDecimal / isInteger', () => {
  assertEquals(evaluate('isDecimal(3.14)'), true);
  assertEquals(evaluate('isDecimal(3)'), false);
  assertEquals(evaluate('isInteger(42)'), true);
  assertEquals(evaluate('isInteger(42.5)'), false);
});

test('Stdlib: typeOf', () => {
  assertEquals(evaluate('typeOf(42)'), 'Number');
  assertEquals(evaluate('typeOf("hi")'), 'String');
  assertEquals(evaluate('typeOf(true)'), 'Boolean');
  assertEquals(evaluate('typeOf([])'), 'Array');
  assertEquals(evaluate('typeOf({ a: 1 })'), 'Object');
  assertEquals(evaluate('typeOf(null)'), 'Null');
  assertEquals(evaluate('typeOf(|2024-01-15|)'), 'Date');
  assertEquals(evaluate('typeOf(|P1D|)'), 'Period');
  assertEquals(evaluate('typeOf(/abc/)'), 'Regex');
});

test('Stdlib: isNull / isEmpty / length', () => {
  assertEquals(evaluate('isNull(null)'), true);
  assertEquals(evaluate('isNull(0)'), false);
  assertEquals(evaluate('isEmpty([])'), true);
  assertEquals(evaluate('isEmpty("")'), true);
  assertEquals(evaluate('length("hello")'), 5);
  assertEquals(evaluate('length([1,2,3])'), 3);
});

// ── Array functions ───────────────────────────────────────────────────────────

test('Stdlib: map/filter/reduce as function-call style', () => {
  // 'map', 'filter', 'reduce' are DSL keywords — they cannot start a call expression.
  // Use them via the DSL operator syntax instead, which is the canonical DataWeave way.
  // The stdlib registers them as functions too, reachable via the evaluator environment:
  const mapFn = evaluate('([1,2,3]) map ((n) -> n * 2)');
  assertEquals(mapFn, [2, 4, 6]);
  const filterFn = evaluate('([1,2,3,4]) filter ((n) -> n > 2)');
  assertEquals(filterFn, [3, 4]);
  const reduceFn = evaluate('[1,2,3,4] reduce ((acc, n) -> acc + n)');
  assertEquals(reduceFn, 10);
});

test('Stdlib: groupBy', () => {
  const result = evaluate('groupBy(items, (x) -> x.type)', {
    items: [
      { type: 'a', v: 1 },
      { type: 'b', v: 2 },
      { type: 'a', v: 3 },
    ],
  });
  assertEquals((result as Record<string, unknown>)['a'], [
    { type: 'a', v: 1 },
    {
      type: 'a',
      v: 3,
    },
  ]);
  assertEquals((result as Record<string, unknown>)['b'], [{ type: 'b', v: 2 }]);
});

test('Stdlib: orderBy (asc)', () => {
  assertEquals(evaluate('orderBy([3,1,2], (n) -> n)'), [1, 2, 3]);
});

test('Stdlib: orderBy (desc)', () => {
  assertEquals(evaluate('orderBy([3,1,2], (n) -> n, "desc")'), [3, 2, 1]);
});

test('Stdlib: distinctBy', () => {
  const result = evaluate('distinctBy(items, (x) -> x.id)', {
    items: [
      { id: 1, v: 'a' },
      { id: 2, v: 'b' },
      { id: 1, v: 'c' },
    ],
  });
  assertEquals((result as unknown[]).length, 2);
});

test('Stdlib: pluck', () => {
  assertEquals(evaluate('pluck({ a: 1, b: 2 }, (v, k) -> k)'), ['a', 'b']);
  assertEquals(evaluate('pluck({ a: 1, b: 2 }, (v, k) -> v)'), [1, 2]);
});

test('Stdlib: first / last', () => {
  assertEquals(evaluate('first([10,20,30])'), 10);
  assertEquals(evaluate('last([10,20,30])'), 30);
});

test('Stdlib: take / drop', () => {
  assertEquals(evaluate('take([1,2,3,4,5], 3)'), [1, 2, 3]);
  assertEquals(evaluate('drop([1,2,3,4,5], 2)'), [3, 4, 5]);
});

test('Stdlib: chunk', () => {
  assertEquals(evaluate('chunk([1,2,3,4,5], 2)'), [[1, 2], [3, 4], [5]]);
});

test('Stdlib: reverse', () => {
  assertEquals(evaluate('reverse([1,2,3])'), [3, 2, 1]);
});

test('Stdlib: flatten', () => {
  assertEquals(evaluate('flatten([[1,2],[3,4]])'), [1, 2, 3, 4]);
});

test('Stdlib: zip', () => {
  assertEquals(evaluate('zip([1,2,3], ["a","b","c"])'), [
    [1, 'a'],
    [2, 'b'],
    [3, 'c'],
  ]);
});

test('Stdlib: contains (array)', () => {
  assertEquals(evaluate('contains(["a","b","c"], "b")'), true);
  assertEquals(evaluate('contains(["a","b","c"], "z")'), false);
});

test('Stdlib: count', () => {
  assertEquals(evaluate('count([1,2,3,4,5])'), 5);
  assertEquals(evaluate('count([1,2,3,4,5], (n) -> n > 3)'), 2);
});

test('Stdlib: sum / avg / min / max', () => {
  assertEquals(evaluate('sum([1,2,3,4,5])'), 15);
  assertEquals(evaluate('avg([2,4,6])'), 4);
  assertEquals(evaluate('min([3,1,2])'), 1);
  assertEquals(evaluate('max([3,1,2])'), 3);
});

test('Stdlib: flatMap', () => {
  assertEquals(
    evaluate('flatMap([1,2,3], (n) -> [n, n * 10])'),
    [1, 10, 2, 20, 3, 30],
  );
});

// ── Object functions ──────────────────────────────────────────────────────────

test('Stdlib: keys / values', () => {
  assertEquals(evaluate('keys({ a: 1, b: 2 })'), ['a', 'b']);
  assertEquals(evaluate('values({ a: 1, b: 2 })'), [1, 2]);
});

test('Stdlib: entries / fromEntries roundtrip', () => {
  const result = evaluate('fromEntries(entries({ a: 1, b: 2 }))');
  assertEquals(result, { a: 1, b: 2 });
});

test('Stdlib: merge', () => {
  assertEquals(evaluate('merge({ a: 1 }, { b: 2 })'), { a: 1, b: 2 });
  assertEquals(evaluate('merge({ a: 1 }, { a: 99 })'), { a: 99 });
});

test('Stdlib: pick / omit', () => {
  assertEquals(
    evaluate('pick(obj, ["a", "b"])', { obj: { a: 1, b: 2, c: 3 } }),
    { a: 1, b: 2 },
  );
  assertEquals(evaluate('omit(obj, ["c"])', { obj: { a: 1, b: 2, c: 3 } }), {
    a: 1,
    b: 2,
  });
});

test('Stdlib: has', () => {
  assertEquals(evaluate('has({ a: 1 }, "a")'), true);
  assertEquals(evaluate('has({ a: 1 }, "z")'), false);
});

test('Stdlib: mapObject', () => {
  assertEquals(
    evaluate('mapObject({ a: 1, b: 2 }, (v, k) -> { (k): v * 10 })'),
    {
      a: 10,
      b: 20,
    },
  );
  assertEquals(
    evaluate(
      'mapObject({ a: 1, b: 2 }, (v, k, idx) -> if (v > 1) { (upper(k)): idx } else {})',
    ),
    { B: 1 },
  );
});

test('Stdlib: pluck with $$$ index', () => {
  assertEquals(
    evaluate('{ a: 10, b: 20 } pluck { idx: $$$, key: $$, val: $ }'),
    [
      { idx: 0, key: 'a', val: 10 },
      { idx: 1, key: 'b', val: 20 },
    ],
  );
});

test('Stdlib: filterObject', () => {
  assertEquals(evaluate('filterObject({ a: 1, b: 2, c: 3 }, (v) -> v > 1)'), {
    b: 2,
    c: 3,
  });
});

test('Stdlib: invert', () => {
  assertEquals(evaluate('invert({ a: "x", b: "y" })'), { x: 'a', y: 'b' });
});

test('Stdlib: update', () => {
  const obj = '{ "user": { "name": "alice", "age": 20 } }';
  assertEquals(evaluate(`update(${obj}, "user.age", (age) -> age + 1)`), {
    user: { name: 'alice', age: 21 },
  });
  assertEquals(evaluate(`update(${obj}, ["user", "name"], (n) -> upper(n))`), {
    user: { name: 'ALICE', age: 20 },
  });
});

test('Stdlib: now', () => {
  const result = evaluate('now()');
  assertEquals(result instanceof Date, true);
});

test('Stdlib: readUrl', () => {
  const path = 'src/stdlib/test_data.json';
  const result = evaluate(`readUrl("${path}", "application/json")`);
  assertEquals(result !== null && typeof result === 'object', true);
  assertEquals((result as Record<string, string>).id, '12345');
});
test('Stdlib: try', () => {
  // Sucesso (inclusive navegação nula 1:1 DW 2.x)
  assertEquals(evaluate('try(() -> 10 + 5)'), { success: true, value: 15 });
  assertEquals(evaluate('try(() -> null.foo)'), { success: true, value: null });

  // Erro (non-null assertion `!` em valor nulo lança RuntimeError)
  const errResult = evaluate('try(() -> null.foo!)') as {
    success: boolean;
    error: { message: string };
  };
  assertEquals(errResult.success, false);
  assertEquals(typeof errResult.error.message, 'string');
});

test('Stdlib: matches', () => {
  assertEquals(evaluate('matches("hello123", "[a-z]+")'), true);
  assertEquals(evaluate('matches("hello123", "^[0-9]+$")'), false);
  assertEquals(
    evaluate('matches("2024-01-15", "^\\\\d{4}-\\\\d{2}-\\\\d{2}$")'),
    true,
  );
});

test('Stdlib: scan', () => {
  assertEquals(evaluate('scan("one two three", "[a-z]+")'), [
    'one',
    'two',
    'three',
  ]);
  assertEquals(evaluate('scan("a1b2c3", "\\\\d")'), ['1', '2', '3']);
  assertEquals(evaluate('scan("no digits", "\\\\d+")'), []);
});

test('Stdlib: sizeOf (alias for length)', () => {
  assertEquals(evaluate('sizeOf("hello")'), 5);
  assertEquals(evaluate('sizeOf([1, 2, 3])'), 3);
  assertEquals(evaluate('sizeOf({ a: 1, b: 2 })'), 2);
});

test('Stdlib: find', () => {
  assertEquals(evaluate('find([1, 2, 3, 4], (n) -> n > 2)'), 3);
  assertEquals(evaluate('find([1, 2, 3], (n) -> n > 10)'), null);
});

test('Stdlib: some / every', () => {
  assertEquals(evaluate('some([1, 2, 3], (n) -> n > 2)'), true);
  assertEquals(evaluate('some([1, 2, 3], (n) -> n > 10)'), false);
  assertEquals(evaluate('every([2, 4, 6], (n) -> n > 0)'), true);
  assertEquals(evaluate('every([2, 4, 6], (n) -> n > 3)'), false);
});

test('Stdlib: sumBy / maxBy / minBy', () => {
  const data =
    '[{ "name": "A", "score": 10 }, { "name": "B", "score": 30 }, { "name": "C", "score": 20 }]';
  assertEquals(evaluate(`sumBy(${data}, (x) -> x.score)`), 60);
  assertEquals(evaluate(`maxBy(${data}, (x) -> x.score)`), {
    name: 'B',
    score: 30,
  });
  assertEquals(evaluate(`minBy(${data}, (x) -> x.score)`), {
    name: 'A',
    score: 10,
  });
});

test('Stdlib: countBy', () => {
  assertEquals(evaluate('countBy([1, 2, 3, 4, 5], (n) -> n > 3)'), 2);
});

test('Stdlib: deepFlatten', () => {
  assertEquals(evaluate('deepFlatten([1, [2, [3, [4]]]])'), [1, 2, 3, 4]);
  assertEquals(evaluate('deepFlatten([[1, 2], [3, 4]])'), [1, 2, 3, 4]);
});

test('Stdlib: uuid', () => {
  const u = evaluate('uuid()');
  assertEquals(typeof u, 'string');
  assertEquals((u as string).length, 36);
});

test('Stdlib: log', () => {
  // log returns the value it logs
  assertEquals(evaluate('log("DEBUG", 42)'), 42);
  assertEquals(evaluate('log("Just a message")'), 'Just a message');
});

test('Stdlib: read', () => {
  const jsonStr = '{"a": 1}';
  assertEquals(evaluate(`read('${jsonStr}', "application/json")`), { a: 1 });
  const csvStr = 'name,age\\nAlice,30';
  assertEquals(evaluate(`read('${csvStr}', "text/csv")`), [
    {
      name: 'Alice',
      age: 30,
    },
  ]);
});

test('Stdlib: write', () => {
  const str = evaluate('write({ "a": 1 }, "application/json")') as string;
  assertEquals(JSON.parse(str), { a: 1 });
});

import { setProperties } from './system.ts';

test('Stdlib: p() property function', () => {
  const p = SYSTEM_FUNCTIONS.p as any;
  setProperties({ 'app.name': 'DenoWeave', 'app.version': '1.0' });

  assertEquals(p('app.name'), 'DenoWeave');
  assertEquals(p('app.version'), '1.0');
  assertEquals(p('missing.prop'), null);

  // Clean up
  setProperties({});
});
