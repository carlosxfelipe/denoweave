import { assertEquals, test } from '../test_utils.ts';
import { Lexer } from './lexer.ts';
import { TokenType } from './token.ts';

// ── Helper ──────────────────────────────────────────────────────────────────

function types(src: string): TokenType[] {
  return new Lexer(src).tokenize().map((t) => t.type);
}

function values(src: string): string[] {
  return new Lexer(src).tokenize().map((t) => t.value);
}

// ── Literals ─────────────────────────────────────────────────────────────────

test('Lexer: integer number', () => {
  assertEquals(types('42'), [TokenType.NUMBER, TokenType.EOF]);
  assertEquals(values('42'), ['42', '']);
});

test('Lexer: float number', () => {
  assertEquals(types('3.14'), [TokenType.NUMBER, TokenType.EOF]);
  assertEquals(values('3.14'), ['3.14', '']);
});

test('Lexer: double-quoted string', () => {
  const toks = new Lexer('"hello world"').tokenize();
  assertEquals(toks[0].type, TokenType.STRING);
  assertEquals(toks[0].value, 'hello world');
});

test('Lexer: single-quoted string', () => {
  const toks = new Lexer("'hello'").tokenize();
  assertEquals(toks[0].type, TokenType.STRING);
  assertEquals(toks[0].value, 'hello');
});

test('Lexer: escape sequences in string', () => {
  const toks = new Lexer('"line1\\nline2"').tokenize();
  assertEquals(toks[0].value, 'line1\nline2');
});

test('Lexer: boolean true', () => {
  assertEquals(types('true'), [TokenType.BOOLEAN, TokenType.EOF]);
  assertEquals(values('true'), ['true', '']);
});

test('Lexer: boolean false', () => {
  assertEquals(types('false'), [TokenType.BOOLEAN, TokenType.EOF]);
});

test('Lexer: null', () => {
  assertEquals(types('null'), [TokenType.NULL, TokenType.EOF]);
});

// ── Identifiers & Keywords ───────────────────────────────────────────────────

test('Lexer: identifier', () => {
  assertEquals(types('payload'), [TokenType.IDENT, TokenType.EOF]);
  assertEquals(values('payload'), ['payload', '']);
});

test('Lexer: keyword map', () => {
  assertEquals(types('map'), [TokenType.MAP, TokenType.EOF]);
});

test('Lexer: keyword filter', () => {
  assertEquals(types('filter'), [TokenType.FILTER, TokenType.EOF]);
});

test('Lexer: keyword reduce', () => {
  assertEquals(types('reduce'), [TokenType.REDUCE, TokenType.EOF]);
});

test('Lexer: keyword where', () => {
  assertEquals(types('where'), [TokenType.WHERE, TokenType.EOF]);
});

// ── Operators ────────────────────────────────────────────────────────────────

test('Lexer: dot operator', () => {
  assertEquals(types('.'), [TokenType.DOT, TokenType.EOF]);
});

test('Lexer: double dot (descendant)', () => {
  assertEquals(types('..'), [TokenType.DOTDOT, TokenType.EOF]);
});

test('Lexer: arrow ->', () => {
  assertEquals(types('->'), [TokenType.ARROW, TokenType.EOF]);
});

test('Lexer: fat arrow =>', () => {
  assertEquals(types('=>'), [TokenType.FAT_ARROW, TokenType.EOF]);
});

test('Lexer: equality ==', () => {
  assertEquals(types('=='), [TokenType.EQ, TokenType.EOF]);
});

test('Lexer: inequality !=', () => {
  assertEquals(types('!='), [TokenType.NEQ, TokenType.EOF]);
});

test('Lexer: less than <', () => {
  assertEquals(types('<'), [TokenType.LT, TokenType.EOF]);
});

test('Lexer: less than or equal <=', () => {
  assertEquals(types('<='), [TokenType.LTE, TokenType.EOF]);
});

test('Lexer: greater than >', () => {
  assertEquals(types('>'), [TokenType.GT, TokenType.EOF]);
});

test('Lexer: greater than or equal >=', () => {
  assertEquals(types('>='), [TokenType.GTE, TokenType.EOF]);
});

test('Lexer: pipe operator |>', () => {
  assertEquals(types('|>'), [TokenType.PIPE, TokenType.EOF]);
});

test('Lexer: arithmetic operators', () => {
  assertEquals(types('+ - * /'), [
    TokenType.PLUS,
    TokenType.MINUS,
    TokenType.STAR,
    TokenType.SLASH,
    TokenType.EOF,
  ]);
});

// ── Punctuation ──────────────────────────────────────────────────────────────

test('Lexer: punctuation ( ) { } [ ] , : ;', () => {
  assertEquals(types('(){}[],: ;'), [
    TokenType.LPAREN,
    TokenType.RPAREN,
    TokenType.LBRACE,
    TokenType.RBRACE,
    TokenType.LBRACKET,
    TokenType.RBRACKET,
    TokenType.COMMA,
    TokenType.COLON,
    TokenType.SEMICOLON,
    TokenType.EOF,
  ]);
});

// ── Comments ─────────────────────────────────────────────────────────────────

test('Lexer: single-line comment is ignored', () => {
  assertEquals(types('// this is a comment\n42'), [
    TokenType.NUMBER,
    TokenType.EOF,
  ]);
});

test('Lexer: multi-line comment is ignored', () => {
  assertEquals(types('/* hello */ 42'), [TokenType.NUMBER, TokenType.EOF]);
});

// ── Line / Column tracking ───────────────────────────────────────────────────

test('Lexer: tracks line and column', () => {
  const toks = new Lexer('hello\nworld').tokenize();
  assertEquals(toks[0].line, 1);
  assertEquals(toks[0].column, 1);
  assertEquals(toks[1].line, 2);
  assertEquals(toks[1].column, 1);
});

// ── Integration: DataWeave expression ───────────────────────────────────────

test('Lexer: payload.users map ((u) -> u.name)', () => {
  const src = 'payload.users map ((u) -> u.name)';
  const toks = new Lexer(src).tokenize();
  const expectedTypes = [
    TokenType.IDENT, // payload
    TokenType.DOT, // .
    TokenType.IDENT, // users
    TokenType.MAP, // map
    TokenType.LPAREN, // (
    TokenType.LPAREN, // (
    TokenType.IDENT, // u
    TokenType.RPAREN, // )
    TokenType.ARROW, // ->
    TokenType.IDENT, // u
    TokenType.DOT, // .
    TokenType.IDENT, // name
    TokenType.RPAREN, // )
    TokenType.EOF,
  ];
  assertEquals(
    toks.map((t) => t.type),
    expectedTypes,
  );
});

test('Lexer: object expression { name: upper(u.name), active: u.enabled }', () => {
  const src = '{ name: upper(u.name), active: u.enabled }';
  const toks = new Lexer(src).tokenize();
  assertEquals(toks[0].type, TokenType.LBRACE);
  assertEquals(toks[1].type, TokenType.IDENT);
  assertEquals(toks[1].value, 'name');
  assertEquals(toks[2].type, TokenType.COLON);
});

test('Lexer: number does not consume .. operator', () => {
  // "1..10" should tokenize as NUMBER("1"), DOTDOT, NUMBER("10")
  const toks = new Lexer('1..10').tokenize();
  assertEquals(toks[0].type, TokenType.NUMBER);
  assertEquals(toks[0].value, '1');
  assertEquals(toks[1].type, TokenType.DOTDOT);
  assertEquals(toks[2].type, TokenType.NUMBER);
  assertEquals(toks[2].value, '10');
});

test('Lexer: new tokens %, ---, default, as, var, fun, type, $, $$', () => {
  const src = '% --- default as var fun type $ $$';
  assertEquals(types(src), [
    TokenType.PERCENT,
    TokenType.HEADER_SEPARATOR,
    TokenType.DEFAULT,
    TokenType.AS,
    TokenType.VAR,
    TokenType.FUN,
    TokenType.TYPE,
    TokenType.DOLLAR,
    TokenType.DOUBLE_DOLLAR,
    TokenType.EOF,
  ]);
});

test('Lexer: temporal literals', () => {
  const tokens = new Lexer('|2024-01-15| |P1Y2M| |-P1D|').tokenize();
  assertEquals(tokens[0].type, TokenType.DATE_LITERAL);
  assertEquals(tokens[0].value, '2024-01-15');

  assertEquals(tokens[1].type, TokenType.PERIOD_LITERAL);
  assertEquals(tokens[1].value, 'P1Y2M');

  assertEquals(tokens[2].type, TokenType.PERIOD_LITERAL);
  assertEquals(tokens[2].value, '-P1D');
});
