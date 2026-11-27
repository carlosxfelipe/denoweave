import { assertEquals, test } from '../test_utils.ts';
import { detectFormat, parseArgs } from './args.ts';

// ── parseArgs ─────────────────────────────────────────────────────────────────

test('CLI args: --help flag', () => {
  const args = parseArgs(['--help']);
  assertEquals(args.help, true);
});

test('CLI args: -h short flag', () => {
  assertEquals(parseArgs(['-h']).help, true);
});

test('CLI args: --version flag', () => {
  assertEquals(parseArgs(['--version']).version, true);
});

test('CLI args: --input and --expr', () => {
  const args = parseArgs(['--input', 'data.json', '--expr', 'payload.users']);
  assertEquals(args.input, 'data.json');
  assertEquals(args.expr, 'payload.users');
});

test('CLI args: -i and -e short flags', () => {
  const args = parseArgs([
    '-i',
    'data.csv',
    '-e',
    'payload map ((r) -> r.name)',
  ]);
  assertEquals(args.input, 'data.csv');
  assertEquals(args.expr, 'payload map ((r) -> r.name)');
});

test('CLI args: --script', () => {
  const args = parseArgs(['--script', 'transform.dw']);
  assertEquals(args.script, 'transform.dw');
});

test('CLI args: --in / --out formats', () => {
  const args = parseArgs(['--in', 'csv', '--out', 'xml']);
  assertEquals(args.inFormat, 'csv');
  assertEquals(args.outFormat, 'xml');
});

test('CLI args: -o short flag', () => {
  assertEquals(parseArgs(['-o', 'yaml']).outFormat, 'yaml');
});

test('CLI args: --indent', () => {
  assertEquals(parseArgs(['--indent', '4']).indent, 4);
});

test('CLI args: --delimiter', () => {
  assertEquals(parseArgs(['--delimiter', ';']).delimiter, ';');
});

test('CLI args: --no-pretty', () => {
  assertEquals(parseArgs(['--no-pretty']).pretty, false);
});

test('CLI args: positional input file', () => {
  assertEquals(parseArgs(['data.json']).input, 'data.json');
});

test('CLI args: defaults', () => {
  const args = parseArgs([]);
  assertEquals(args.input, null);
  assertEquals(args.expr, null);
  assertEquals(args.script, null);
  assertEquals(args.inFormat, null);
  assertEquals(args.outFormat, 'json');
  assertEquals(args.indent, 2);
  assertEquals(args.delimiter, ',');
  assertEquals(args.help, false);
  assertEquals(args.version, false);
  assertEquals(args.pretty, true);
});

// ── detectFormat ──────────────────────────────────────────────────────────────

test('CLI detectFormat: .json', () => {
  assertEquals(detectFormat('data.json'), 'json');
});

test('CLI detectFormat: .csv', () => {
  assertEquals(detectFormat('users.csv'), 'csv');
});

test('CLI detectFormat: .xml', () => {
  assertEquals(detectFormat('config.xml'), 'xml');
});

test('CLI detectFormat: .yaml', () => {
  assertEquals(detectFormat('config.yaml'), 'yaml');
});

test('CLI detectFormat: .yml', () => {
  assertEquals(detectFormat('config.yml'), 'yaml');
});

test('CLI detectFormat: unknown extension returns null', () => {
  assertEquals(detectFormat('data.txt'), null);
  assertEquals(detectFormat('noext'), null);
});
