import { Lexer } from '../lexer/lexer.ts';
import { KEYWORDS, Token, TokenType } from '../lexer/token.ts';
import type * as AST from '../ast/nodes.ts';

// ── Error ────────────────────────────────────────────────────────────────────

export class ParseError extends Error {
  constructor(
    message: string,
    public readonly token: Token,
  ) {
    super(
      `[${token.line}:${token.column}] ParseError: ${message} (got "${token.value}")`,
    );
    this.name = 'ParseError';
  }
}

// ── Parser ───────────────────────────────────────────────────────────────────

/**
 * Recursive-descent parser for the DataWeave-inspired DSL.
 *
 * Grammar (simplified, in order of increasing precedence):
 *
 *   program        → expression EOF
 *   expression     → pipe
 *   pipe           → infix ("|>" infix)*
 *   infix          → logical (("map"|"filter"|"reduce"|"groupBy"|"orderBy"
 *                             |"distinctBy"|"flatMap"|"mapObject"
 *                             |"filterObject"|"pluck") lambda)*
 *   logical        → comparison (("and"|"or") comparison)*
 *   comparison     → range (compOp range)*
 *   range          → additive ("to" additive)*
 *   additive       → multiplicative (("+"|"-") multiplicative)*
 *   multiplicative → unary (("*"|"/") unary)*
 *   unary          → ("not"|"-") unary | postfix
 *   postfix        → primary ("." IDENT | "[" expr "]" | "(" args ")")*
 *   primary        → NUMBER | STRING | BOOLEAN | NULL | IDENT
 *                  | "(" parenOrArrow ")"
 *                  | "{" object "}"
 *                  | "[" array "]"
 *                  | "if" "(" expr ")" expr "else" expr
 */
/**
 * Higher-order stdlib functions that can be used in infix position,
 * DataWeave style: `payload groupBy $.category`.
 */
const HIGHER_ORDER_INFIX_FUNCTIONS: ReadonlySet<string> = new Set([
  'groupBy',
  'orderBy',
  'distinctBy',
  'flatMap',
  'mapObject',
  'filterObject',
  'pluck',
  'sumBy',
  'minBy',
  'maxBy',
  'countBy',
]);

const VALUE_INFIX_FUNCTIONS: ReadonlySet<string> = new Set([
  'take',
  'drop',
  'joinBy',
  'splitBy',
  'contains',
  'startsWith',
  'endsWith',
  'matches',
  'scan',
  'find',
  'zip',
  'chunk',
]);

export class Parser {
  private tokens: Token[];
  private pos: number = 0;
  private inInfixLambda: boolean = false;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  /** Convenience factory: lex source and build a parser in one step. */
  static fromSource(source: string): Parser {
    return new Parser(new Lexer(source).tokenize());
  }

  /** Parse the full program and return the root AST node. */
  parse(): AST.Program {
    // Only treat `---` as a header separator if it appears at brace-depth 0.
    // This prevents `do { var x = 1 --- x }` from being misidentified as a header.
    let _depth = 0;
    const hasHeader = this.tokens.some((t) => {
      if (t.type === TokenType.LBRACE) {
        _depth++;
        return false;
      }
      if (t.type === TokenType.RBRACE) {
        _depth--;
        return false;
      }
      return t.type === TokenType.HEADER_SEPARATOR && _depth === 0;
    });
    const declarations: AST.Declaration[] = [];

    const isModuleOnly =
      !hasHeader &&
      (this.check(TokenType.PERCENT) ||
        this.check(TokenType.VAR) ||
        this.check(TokenType.FUN) ||
        this.check(TokenType.TYPE) ||
        this.check(TokenType.IMPORT));

    if (hasHeader || isModuleOnly) {
      while (
        !this.check(TokenType.HEADER_SEPARATOR) &&
        !this.check(TokenType.EOF)
      ) {
        const tok = this.peek();
        if (tok.type === TokenType.PERCENT) {
          this.advance(); // consume %
          const directive = this.expect(TokenType.IDENT); // dw | input | output | ns | ...
          if (directive.value === 'dw') {
            // %dw 2.0 / 2.13 — consume version token
            this.advance();
          } else {
            // %input, %output, %ns, %function, etc. (DW 1.0 compatibility)
            this.consumeHeaderDirectiveTokens();
          }
        } else if (tok.type === TokenType.IDENT && tok.value === 'output') {
          this.advance(); // output
          this.consumeHeaderDirectiveTokens();
        } else if (tok.type === TokenType.VAR) {
          declarations.push(this.parseVarDeclaration());
        } else if (tok.type === TokenType.FUN) {
          declarations.push(this.parseFunDeclaration());
        } else if (tok.type === TokenType.TYPE) {
          declarations.push(this.parseTypeDeclaration());
        } else if (tok.type === TokenType.IMPORT) {
          declarations.push(this.parseImportDeclaration());
        } else if (tok.type === TokenType.IDENT && tok.value === 'input') {
          // bare `input payload application/json` — DW 2.x standalone syntax
          this.advance(); // input
          this.consumeHeaderDirectiveTokens();
        } else {
          this.advance();
        }
      }
      if (hasHeader) {
        this.expect(TokenType.HEADER_SEPARATOR);
      } else {
        this.expect(TokenType.EOF);
        return {
          type: 'Program',
          declarations,
          body: { type: 'Literal', value: null, raw: 'null' },
        };
      }
    }

    const body = this.parseExpression();
    this.expect(TokenType.EOF);
    return { type: 'Program', declarations, body };
  }

  /** Consume tokens belonging to a header directive (`output`, `input`, `%...`). */
  private consumeHeaderDirectiveTokens(): void {
    while (
      !this.check(TokenType.EOF) &&
      !this.check(TokenType.HEADER_SEPARATOR) &&
      !this.check(TokenType.PERCENT) &&
      !this.check(TokenType.VAR) &&
      !this.check(TokenType.FUN) &&
      !this.check(TokenType.TYPE) &&
      !this.check(TokenType.IMPORT)
    ) {
      const cur = this.peek();
      if (
        cur.type === TokenType.IDENT &&
        (cur.value === 'output' || cur.value === 'input')
      ) {
        break;
      }
      this.advance();
    }
  }

  private parseVarDeclaration(): AST.VariableDeclaration {
    const start = this.expect(TokenType.VAR);
    const name = this.expect(TokenType.IDENT).value;
    if (this.check(TokenType.COLON)) {
      this.advance();
      this.parseTypeAnnotation();
    }
    this.expect(TokenType.ASSIGN);
    const value = this.parseExpression();
    return {
      type: 'VariableDeclaration',
      name,
      value,
      line: start.line,
      column: start.column,
    };
  }

  private parseFunDeclaration(): AST.FunctionDeclaration {
    const start = this.expect(TokenType.FUN);
    const name = this.expect(TokenType.IDENT).value;
    this.expect(TokenType.LPAREN);
    const params: AST.Identifier[] = [];
    while (!this.check(TokenType.RPAREN) && !this.check(TokenType.EOF)) {
      const p = this.expect(TokenType.IDENT);
      const paramNode: AST.Identifier = {
        type: 'Identifier',
        name: p.value,
        line: p.line,
        column: p.column,
      };
      if (this.check(TokenType.COLON)) {
        this.advance();
        paramNode.typeAnnotation = this.parseTypeAnnotation();
      }
      params.push(paramNode);
      if (this.check(TokenType.COMMA)) this.advance();
    }
    this.expect(TokenType.RPAREN);
    if (this.check(TokenType.COLON)) {
      this.advance();
      this.parseTypeAnnotation();
    }
    this.expect(TokenType.ASSIGN);
    const body = this.parseExpression();
    return {
      type: 'FunctionDeclaration',
      name,
      params,
      body,
      line: start.line,
      column: start.column,
    };
  }

  private parseTypeDeclaration(): AST.TypeDeclaration {
    const start = this.expect(TokenType.TYPE);
    const name = this.expect(TokenType.IDENT).value;
    this.expect(TokenType.ASSIGN);

    // Try a structured parse first: `BaseType` optionally followed by a
    // constraint object, e.g. `Number { minimum: 0 }`.
    const savedPos = this.pos;
    let baseType: string | undefined;
    let constraints: AST.ObjectExpression | undefined;
    if (this.check(TokenType.IDENT)) {
      baseType = this.advance().value;
      if (this.check(TokenType.LBRACE)) {
        try {
          constraints = this.parseObjectExpression();
        } catch {
          baseType = undefined;
          constraints = undefined;
          this.pos = savedPos;
        }
      }
      if (baseType !== undefined && !this.atTypeDeclarationBoundary()) {
        baseType = undefined;
        constraints = undefined;
        this.pos = savedPos;
      }
    }

    if (baseType !== undefined) {
      const def = this.tokens
        .slice(savedPos, this.pos)
        .map((t) => t.value)
        .join(' ');
      return {
        type: 'TypeDeclaration',
        name,
        definition: def,
        baseType,
        constraints,
        line: start.line,
        column: start.column,
      };
    }

    // Fallback: consume the raw definition tokens as before.
    let def = '';
    let braceCount = 0;
    while (!this.check(TokenType.EOF)) {
      const tok = this.peek();
      if (
        braceCount === 0 &&
        (tok.type === TokenType.VAR ||
          tok.type === TokenType.FUN ||
          tok.type === TokenType.TYPE ||
          tok.type === TokenType.HEADER_SEPARATOR)
      ) {
        break;
      }
      if (tok.type === TokenType.LBRACE) braceCount++;
      if (tok.type === TokenType.RBRACE) braceCount--;
      def += ' ' + tok.value;
      this.advance();
    }
    return {
      type: 'TypeDeclaration',
      name,
      definition: def.trim(),
      line: start.line,
      column: start.column,
    };
  }

  /** True when the current token can follow a complete type declaration. */
  private atTypeDeclarationBoundary(): boolean {
    return (
      this.check(TokenType.EOF) ||
      this.check(TokenType.VAR) ||
      this.check(TokenType.FUN) ||
      this.check(TokenType.TYPE) ||
      this.check(TokenType.IMPORT) ||
      this.check(TokenType.HEADER_SEPARATOR)
    );
  }

  private parseImportDeclaration(): AST.ImportDeclaration {
    const start = this.expect(TokenType.IMPORT);

    let imports: '*' | 'namespace' | { name: string; alias?: string }[] = [];
    let moduleName = '';

    if (this.check(TokenType.STAR)) {
      this.advance();
      imports = '*';
      this.expect(TokenType.FROM);
    } else {
      const firstTok = this.expect(TokenType.IDENT);

      // If we see '::' or we are directly at EOF/next token without 'from'/'as'/','
      if (
        this.check(TokenType.DOUBLE_COLON) ||
        (!this.check(TokenType.AS) &&
          !this.check(TokenType.COMMA) &&
          !this.check(TokenType.FROM))
      ) {
        imports = 'namespace';
        moduleName = firstTok.value;
        while (this.check(TokenType.DOUBLE_COLON)) {
          this.advance();
          moduleName += '::' + this.expect(TokenType.IDENT).value;
        }
        return {
          type: 'ImportDeclaration',
          moduleName,
          imports,
          line: start.line,
          column: start.column,
        };
      } else {
        imports = [];
        let alias: string | undefined = undefined;
        if (this.check(TokenType.AS)) {
          this.advance();
          alias = this.expect(TokenType.IDENT).value;
        }
        imports.push({ name: firstTok.value, alias });

        while (this.check(TokenType.COMMA)) {
          this.advance();
          const nameTok = this.expect(TokenType.IDENT);
          alias = undefined;
          if (this.check(TokenType.AS)) {
            this.advance();
            alias = this.expect(TokenType.IDENT).value;
          }
          imports.push({ name: nameTok.value, alias });
        }
        this.expect(TokenType.FROM);
      }
    }

    if (moduleName === '') {
      moduleName = this.expect(TokenType.IDENT).value;
      while (this.check(TokenType.DOUBLE_COLON)) {
        this.advance();
        moduleName += '::' + this.expect(TokenType.IDENT).value;
      }
    }

    return {
      type: 'ImportDeclaration',
      moduleName,
      imports,
      line: start.line,
      column: start.column,
    };
  }

  private parseTypeAnnotation(): string | undefined {
    let braceCount = 0;
    let typeName: string | undefined;
    while (!this.check(TokenType.EOF)) {
      const tok = this.peek();
      if (
        braceCount === 0 &&
        (tok.type === TokenType.ASSIGN ||
          tok.type === TokenType.RPAREN ||
          tok.type === TokenType.COMMA)
      ) {
        break;
      }
      if (tok.type === TokenType.LBRACE) braceCount++;
      if (tok.type === TokenType.RBRACE) braceCount--;
      if (typeName === undefined && tok.type === TokenType.IDENT) {
        typeName = tok.value;
      }
      this.advance();
    }
    return typeName;
  }

  // ── Precedence levels (low → high) ─────────────────────────────────────

  private parseExpression(): AST.Expression {
    return this.parsePipe();
  }

  /** pipe → default (("|>" | "then") default)* */
  private parsePipe(): AST.Expression {
    let left = this.parseDefault();
    while (this.check(TokenType.PIPE) || this.check(TokenType.THEN)) {
      const op = this.advance();
      if (op.type === TokenType.THEN) {
        const lambda = this.parseLambda();
        left = {
          type: 'ThenExpression',
          left,
          lambda,
          line: op.line,
          column: op.column,
        };
      } else {
        const right = this.parseDefault();
        left = {
          type: 'PipeExpression',
          left,
          right,
          line: op.line,
          column: op.column,
        };
      }
    }
    return left;
  }

  private parseDefault(): AST.Expression {
    let left = this.parseInfix();
    while (this.check(TokenType.DEFAULT)) {
      const op = this.advance();
      const right = this.parseInfix();
      left = {
        type: 'DefaultExpression',
        expression: left,
        alternate: right,
        line: op.line,
        column: op.column,
      };
    }
    return left;
  }

  private parseInfix(): AST.Expression {
    let left = this.parseLogical();

    while (
      this.check(TokenType.MAP) ||
      this.check(TokenType.FILTER) ||
      this.check(TokenType.REDUCE) ||
      (this.check(TokenType.IDENT) &&
        this.peek().value === 'update' &&
        this.peekAhead(1)?.type === TokenType.LBRACE) ||
      this.checkInfixFunction()
    ) {
      const op = this.advance();

      if (
        op.type === TokenType.IDENT &&
        op.value === 'update' &&
        this.check(TokenType.LBRACE)
      ) {
        left = this.parseUpdateExpression(left, op.line, op.column);
        continue;
      }

      // Determine if we need to parse a lambda or just a regular expression
      const isHigherOrder =
        op.type === TokenType.MAP ||
        op.type === TokenType.FILTER ||
        op.type === TokenType.REDUCE ||
        HIGHER_ORDER_INFIX_FUNCTIONS.has(op.value);

      if (isHigherOrder) {
        const lambda = this.parseLambda();

        if (op.type === TokenType.MAP) {
          left = {
            type: 'MapExpression',
            source: left,
            lambda,
            line: op.line,
            column: op.column,
          };
        } else if (op.type === TokenType.FILTER) {
          left = {
            type: 'FilterExpression',
            source: left,
            lambda,
            line: op.line,
            column: op.column,
          };
        } else if (op.type === TokenType.REDUCE) {
          left = {
            type: 'ReduceExpression',
            source: left,
            lambda,
            line: op.line,
            column: op.column,
          };
        } else {
          left = {
            type: 'InfixFunctionExpression',
            name: op.value,
            source: left,
            lambda,
            line: op.line,
            column: op.column,
          };
        }
      } else {
        // Value infix functions like `take`, `drop`, `joinBy`
        const prev = this.inInfixLambda;
        this.inInfixLambda = false; // Don't absorb into implicit lambda
        const right = this.parseLogical();
        this.inInfixLambda = prev;

        left = {
          type: 'CallExpression',
          callee: {
            type: 'Identifier',
            name: op.value,
            line: op.line,
            column: op.column,
          },
          arguments: [left, right],
          line: op.line,
          column: op.column,
        };
      }
    }

    return left;
  }

  /**
   * True when the current token is a stdlib function name used
   * in infix position (e.g. `payload groupBy ...` or `... take 3`). Requires a token after it
   * that can plausibly start an expression.
   */
  private checkInfixFunction(): boolean {
    if (!this.check(TokenType.IDENT)) return false;
    const val = this.peek().value;
    if (
      !HIGHER_ORDER_INFIX_FUNCTIONS.has(val) &&
      !VALUE_INFIX_FUNCTIONS.has(val)
    ) {
      return false;
    }
    const next = this.peekAhead(1);
    if (!next) return false;
    switch (next.type) {
      case TokenType.EOF:
      case TokenType.RPAREN:
      case TokenType.RBRACKET:
      case TokenType.RBRACE:
      case TokenType.COMMA:
        return false;
      default:
        return true;
    }
  }

  /** logical → comparison (("and"|"or") comparison)* */
  private parseLogical(): AST.Expression {
    let left = this.parseComparison();
    while (this.check(TokenType.AND) || this.check(TokenType.OR)) {
      const op = this.advance();
      const right = this.parseComparison();
      left = {
        type: 'BinaryExpression',
        operator: op.value,
        left,
        right,
        line: op.line,
        column: op.column,
      };
    }
    return left;
  }

  /** comparison → range (compOp range | "is" IDENT)* */
  private parseComparison(): AST.Expression {
    let left = this.parseRange();
    while (
      this.check(TokenType.EQ) ||
      this.check(TokenType.NEQ) ||
      this.check(TokenType.LT) ||
      this.check(TokenType.LTE) ||
      this.check(TokenType.GT) ||
      this.check(TokenType.GTE) ||
      this.check(TokenType.IS)
    ) {
      const op = this.advance();
      if (op.type === TokenType.IS) {
        const targetType = this.expect(TokenType.IDENT).value;
        left = {
          type: 'IsExpression',
          expression: left,
          targetType,
          line: op.line,
          column: op.column,
        };
      } else {
        const right = this.parseRange();
        left = {
          type: 'BinaryExpression',
          operator: op.value,
          left,
          right,
          line: op.line,
          column: op.column,
        };
      }
    }
    return left;
  }

  /** range → additive ("to" additive)* */
  private parseRange(): AST.Expression {
    let left = this.parseAdditive();
    while (this.check(TokenType.TO)) {
      const op = this.advance();
      const right = this.parseAdditive();
      left = {
        type: 'BinaryExpression',
        operator: op.value,
        left,
        right,
        line: op.line,
        column: op.column,
      };
    }
    return left;
  }

  /** additive → multiplicative (("+"|"++"|"-"|"--") multiplicative)* */
  private parseAdditive(): AST.Expression {
    let left = this.parseMultiplicative();
    while (
      this.check(TokenType.PLUS) ||
      this.check(TokenType.PLUS_PLUS) ||
      this.check(TokenType.MINUS) ||
      this.check(TokenType.MINUS_MINUS)
    ) {
      const op = this.advance();
      const right = this.parseMultiplicative();
      left = {
        type: 'BinaryExpression',
        operator: op.value,
        left,
        right,
        line: op.line,
        column: op.column,
      };
    }
    return left;
  }

  /** multiplicative → unary (("*"|"/") unary)* */
  private parseMultiplicative(): AST.Expression {
    let left = this.parseUnary();
    while (this.check(TokenType.STAR) || this.check(TokenType.SLASH)) {
      const op = this.advance();
      const right = this.parseUnary();
      left = {
        type: 'BinaryExpression',
        operator: op.value,
        left,
        right,
        line: op.line,
        column: op.column,
      };
    }
    return left;
  }

  /** unary → ("not"|"-") unary | postfix */
  private parseUnary(): AST.Expression {
    if (this.check(TokenType.NOT)) {
      const op = this.advance();
      return {
        type: 'UnaryExpression',
        operator: op.value,
        operand: this.parseUnary(),
        line: op.line,
        column: op.column,
      };
    }
    if (this.check(TokenType.MINUS)) {
      const op = this.advance();
      return {
        type: 'UnaryExpression',
        operator: '-',
        operand: this.parseUnary(),
        line: op.line,
        column: op.column,
      };
    }
    return this.parsePostfix();
  }

  /**
   * postfix → primary ("." IDENT | "[" expr "]" | "(" args ")")*
   *
   * Handles member access, computed index, and call expressions
   * with left-associativity.
   */
  private parsePostfix(): AST.Expression {
    let expr = this.parsePrimary();

    while (true) {
      if (
        this.check(TokenType.DOT) ||
        this.check(TokenType.DOTDOT) ||
        this.check(TokenType.DOT_AT) ||
        this.check(TokenType.DOT_STAR) ||
        this.check(TokenType.DOUBLE_COLON) ||
        this.check(TokenType.OPTIONAL_CHAIN)
      ) {
        const isDeep = this.check(TokenType.DOTDOT);
        const isAttr = this.check(TokenType.DOT_AT);
        const isMulti = this.check(TokenType.DOT_STAR);
        const isOptional = this.check(TokenType.OPTIONAL_CHAIN);
        const opTok = this.advance();
        let prop: Token;
        if (isAttr && !this.isPropNameToken(this.peek())) {
          // `node.@` without attribute name returns the attribute map
          prop = {
            type: TokenType.IDENT,
            value: '',
            line: opTok.line,
            column: opTok.column,
          };
        } else {
          prop = this.expectPropName();
        }
        expr = {
          type: 'MemberExpression',
          object: expr,
          property: {
            type: 'Identifier',
            name: prop.value,
            line: prop.line,
            column: prop.column,
          },
          isDeep: isDeep || undefined,
          isMulti: isMulti || undefined,
          isAttr: isAttr || undefined,
          optional: isOptional || undefined,
          line: expr.line,
          column: expr.column,
        };
      } else if (this.check(TokenType.BANG)) {
        this.advance();
        expr = {
          type: 'NonNullExpression',
          argument: expr,
          line: expr.line,
          column: expr.column,
        } as AST.NonNullExpression;
      } else if (this.check(TokenType.LBRACKET)) {
        const open = this.advance();
        const index = this.parseExpression();
        this.expect(TokenType.RBRACKET);
        expr = {
          type: 'IndexExpression',
          object: expr,
          index,
          line: expr.line ?? open.line,
          column: expr.column ?? open.column,
        };
      } else if (this.check(TokenType.LPAREN)) {
        const open = this.advance();
        const args = this.parseArgList(TokenType.RPAREN);
        this.expect(TokenType.RPAREN);
        expr = {
          type: 'CallExpression',
          callee: expr,
          arguments: args,
          line: expr.line ?? open.line,
          column: expr.column ?? open.column,
        };
      } else if (this.check(TokenType.AS)) {
        const start = this.advance();
        const targetType = this.expect(TokenType.IDENT).value;
        let properties: AST.ObjectExpression | undefined = undefined;
        if (this.check(TokenType.LBRACE)) {
          properties = this.parseObjectExpression();
        }
        expr = {
          type: 'AsExpression',
          expression: expr,
          targetType,
          properties,
          line: start.line,
          column: start.column,
        };
      } else if (this.check(TokenType.MATCH)) {
        const mTok = this.advance(); // consume `match`
        expr = this.parseMatchExpression(expr, mTok.line, mTok.column);
      } else if (this.check(TokenType.QUESTION)) {
        const qTok = this.advance(); // consume `?`
        expr = {
          type: 'KeyExistenceExpression',
          expression: expr,
          line: qTok.line,
          column: qTok.column,
        };
      } else {
        break;
      }
    }

    return expr;
  }

  // ── Primary expressions ─────────────────────────────────────────────────

  private parsePrimary(): AST.Expression {
    const tok = this.peek();

    // Number literal
    if (tok.type === TokenType.NUMBER) {
      this.advance();
      return {
        type: 'Literal',
        value: parseFloat(tok.value),
        raw: tok.value,
        line: tok.line,
        column: tok.column,
      };
    }

    // Temporal literals
    if (
      tok.type === TokenType.DATE_LITERAL ||
      tok.type === TokenType.PERIOD_LITERAL
    ) {
      this.advance();
      return {
        type: 'TemporalLiteral',
        temporalType: tok.type === TokenType.DATE_LITERAL ? 'date' : 'period',
        value: tok.value,
        raw: `|${tok.value}|`,
        line: tok.line,
        column: tok.column,
      };
    }

    // Regex literal: /pattern/
    if (tok.type === TokenType.REGEX) {
      this.advance();
      return {
        type: 'RegexLiteral',
        pattern: tok.value,
        flags: '',
        line: tok.line,
        column: tok.column,
      };
    }

    // String literal
    if (tok.type === TokenType.STRING) {
      this.advance();
      return {
        type: 'Literal',
        value: tok.value,
        raw: `"${tok.value}"`,
        line: tok.line,
        column: tok.column,
      };
    }

    // Interpolated string literal: "Hello $(expr)!"
    if (tok.type === TokenType.TEMPLATE_START) {
      this.advance();
      const parts: (string | AST.Expression)[] = [];
      if (tok.value.length > 0) parts.push(tok.value);
      while (true) {
        const prev = this.inInfixLambda;
        this.inInfixLambda = false;
        const expr = this.parseExpression();
        this.inInfixLambda = prev;
        parts.push(expr);

        const nextTok = this.peek();
        if (nextTok.type === TokenType.TEMPLATE_MID) {
          this.advance();
          if (nextTok.value.length > 0) parts.push(nextTok.value);
        } else if (nextTok.type === TokenType.TEMPLATE_END) {
          this.advance();
          if (nextTok.value.length > 0) parts.push(nextTok.value);
          break;
        } else {
          throw new ParseError('Unterminated string interpolation', nextTok);
        }
      }
      return {
        type: 'TemplateStringExpression',
        parts,
        line: tok.line,
        column: tok.column,
      };
    }

    // Boolean literal
    if (tok.type === TokenType.BOOLEAN) {
      this.advance();
      return {
        type: 'Literal',
        value: tok.value === 'true',
        raw: tok.value,
        line: tok.line,
        column: tok.column,
      };
    }

    // Null literal
    if (tok.type === TokenType.NULL) {
      this.advance();
      return {
        type: 'Literal',
        value: null,
        raw: 'null',
        line: tok.line,
        column: tok.column,
      };
    }

    // Dollar / Double Dollar / Triple Dollar (Anonymous args)
    if (
      tok.type === TokenType.DOLLAR ||
      tok.type === TokenType.DOUBLE_DOLLAR ||
      tok.type === TokenType.TRIPLE_DOLLAR
    ) {
      this.advance();
      return {
        type: 'AnonymousArgExpression',
        name: tok.value as '$' | '$$' | '$$$',
        line: tok.line,
        column: tok.column,
      };
    }

    // Identifier — could also be the start of `ident -> body` (short arrow)
    if (tok.type === TokenType.IDENT) {
      this.advance();
      // Single-param short arrow: `x -> x * 2`
      if (this.check(TokenType.ARROW)) {
        this.advance();
        const body = this.inInfixLambda
          ? this.parseLogical()
          : this.parseExpression();
        return {
          type: 'ArrowFunction',
          params: [
            {
              type: 'Identifier',
              name: tok.value,
              line: tok.line,
              column: tok.column,
            },
          ],
          body,
          line: tok.line,
          column: tok.column,
        };
      }
      return {
        type: 'Identifier',
        name: tok.value,
        line: tok.line,
        column: tok.column,
      };
    }

    // Parenthesized expression or arrow function: ( ... )
    if (tok.type === TokenType.LPAREN) {
      return this.parseParenOrArrow();
    }

    // Object literal: { ... }
    if (tok.type === TokenType.LBRACE) {
      return this.parseObjectExpression();
    }

    // Array literal: [ ... ]
    if (tok.type === TokenType.LBRACKET) {
      return this.parseArrayExpression();
    }

    // If expression
    if (tok.type === TokenType.IF) {
      return this.parseIfExpression();
    }

    // Do block: do { var ... --- body }
    if (tok.type === TokenType.DO) {
      return this.parseDoExpression();
    }

    // Using expression: using (x = 1, y = 2) x + y
    if (tok.type === TokenType.USING) {
      return this.parseUsingExpression();
    }

    throw new ParseError(`Unexpected token "${tok.value}" (${tok.type})`, tok);
  }

  // ── Paren disambiguation ────────────────────────────────────────────────

  /**
   * Ambiguity: `(` can start:
   *   a) A grouped expression:      `(1 + 2)`
   *   b) An arrow function:         `(x) -> x + 1`
   *   c) A multi-param arrow:       `(x, y) -> x + y`
   *   d) The outer wrap in DataWeave style: `((x) -> x.name)`
   *
   * Strategy: speculatively try to parse arrow params. If we can consume
   * `IDENT (, IDENT)* )` and the next token is `->`, we have an arrow.
   * Otherwise backtrack and parse as a grouped expression.
   */
  private parseParenOrArrow(): AST.Expression {
    const openParen = this.expect(TokenType.LPAREN);

    // Empty parens must be an arrow: () -> expr
    if (this.check(TokenType.RPAREN)) {
      this.advance();
      this.expect(TokenType.ARROW);
      const body = this.inInfixLambda
        ? this.parseLogical()
        : this.parseExpression();
      return {
        type: 'ArrowFunction',
        params: [],
        body,
        line: openParen.line,
        column: openParen.column,
      };
    }

    // Save position for backtracking
    const savedPos = this.pos;

    // Speculatively parse arrow params: IDENT (, IDENT)* )
    const maybeParams = this.tryParseArrowParams();

    if (maybeParams !== null && this.check(TokenType.ARROW)) {
      // Confirmed arrow function
      this.advance(); // consume ->
      const body = this.inInfixLambda
        ? this.parseLogical()
        : this.parseExpression();
      return {
        type: 'ArrowFunction',
        params: maybeParams,
        body,
        line: openParen.line,
        column: openParen.column,
      };
    }

    // Not an arrow function
    // Backtrack and parse as grouped expression
    this.pos = savedPos;
    const prev = this.inInfixLambda;
    this.inInfixLambda = false;
    const expr = this.parseExpression();
    this.inInfixLambda = prev;
    this.expect(TokenType.RPAREN);
    return expr;
  }

  /**
   * Try to consume `IDENT (, IDENT)* )`.
   * Returns the param list on success,
   * or null if the pattern doesn't match.
   * On failure the caller must restore
   * `this.pos` to the saved position.
   */
  private tryParseArrowParams(): AST.Identifier[] | null {
    const params: AST.Identifier[] = [];

    while (true) {
      const tok = this.peek();
      if (tok.type !== TokenType.IDENT) return null;

      const paramNode: AST.Identifier = {
        type: 'Identifier',
        name: tok.value,
        line: tok.line,
        column: tok.column,
      };
      this.advance();

      if (this.check(TokenType.COLON)) {
        this.advance();
        paramNode.typeAnnotation = this.parseTypeAnnotation();
      }

      if (this.check(TokenType.ASSIGN)) {
        this.advance(); // consume =
        const valTok = this.peek();
        if (valTok.type === TokenType.NUMBER) {
          this.advance();
          paramNode.defaultValue = {
            type: 'Literal',
            value: Number(valTok.value),
            raw: valTok.value,
            line: valTok.line,
            column: valTok.column,
          };
        } else if (valTok.type === TokenType.STRING) {
          this.advance();
          paramNode.defaultValue = {
            type: 'Literal',
            value: valTok.value,
            raw: `"${valTok.value}"`,
            line: valTok.line,
            column: valTok.column,
          };
        } else if (valTok.type === TokenType.BOOLEAN) {
          this.advance();
          paramNode.defaultValue = {
            type: 'Literal',
            value: valTok.value === 'true',
            raw: valTok.value,
            line: valTok.line,
            column: valTok.column,
          };
        } else if (valTok.type === TokenType.NULL) {
          this.advance();
          paramNode.defaultValue = {
            type: 'Literal',
            value: null,
            raw: 'null',
            line: valTok.line,
            column: valTok.column,
          };
        } else if (valTok.type === TokenType.LBRACE) {
          this.advance();
          if (this.check(TokenType.RBRACE)) {
            this.advance();
            paramNode.defaultValue = {
              type: 'ObjectExpression',
              properties: [],
              line: valTok.line,
              column: valTok.column,
            };
          } else {
            return null;
          }
        } else {
          return null;
        }
      }

      params.push(paramNode);

      if (this.check(TokenType.COMMA)) {
        this.advance();
      } else if (this.check(TokenType.RPAREN)) {
        this.advance(); // consume closing )
        return params;
      } else {
        return null;
      }
    }
  }

  // ── Collection parsers ───────────────────────────────────────────────────

  private parseObjectExpression(): AST.ObjectExpression {
    const open = this.expect(TokenType.LBRACE);
    const properties = this.parseObjectProperties(TokenType.RBRACE);
    this.expect(TokenType.RBRACE);
    return {
      type: 'ObjectExpression',
      properties,
      line: open.line,
      column: open.column,
    };
  }

  private parseAttributeObject(): AST.ObjectExpression {
    const atTok = this.expect(TokenType.AT);
    this.expect(TokenType.LPAREN);
    const properties = this.parseObjectProperties(TokenType.RPAREN);
    this.expect(TokenType.RPAREN);
    return {
      type: 'ObjectExpression',
      properties,
      line: atTok.line,
      column: atTok.column,
    };
  }

  private parseObjectProperties(
    stopToken: TokenType,
  ): (AST.Property | AST.DynamicExpansion)[] {
    const properties: (AST.Property | AST.DynamicExpansion)[] = [];

    while (!this.check(stopToken) && !this.check(TokenType.EOF)) {
      const keyTok = this.peek();

      if (this.check(TokenType.LPAREN)) {
        const parenTok = this.advance();

        // Peek ahead: is the pattern `(ident :` or `("string" :`?
        // That means a literal-key conditional property: (key: value) if (cond)
        const nextTok = this.peek();
        const nextNextTok = this.peekAhead(1);
        const isLiteralKeyProp =
          (nextTok.type === TokenType.IDENT ||
            Object.values(KEYWORDS).includes(nextTok.type) ||
            nextTok.type === TokenType.STRING) &&
          nextNextTok?.type === TokenType.COLON;

        if (isLiteralKeyProp) {
          // `(key: value) [if (cond)]`
          const keyTokInner = this.advance(); // consume key identifier/string
          const propKey: AST.Identifier | AST.Literal =
            keyTokInner.type === TokenType.STRING
              ? {
                  type: 'Literal',
                  value: keyTokInner.value,
                  raw: `"${keyTokInner.value}"`,
                  line: keyTokInner.line,
                  column: keyTokInner.column,
                }
              : {
                  type: 'Identifier',
                  name: keyTokInner.value,
                  line: keyTokInner.line,
                  column: keyTokInner.column,
                };
          this.expect(TokenType.COLON);
          const propValue = this.parseExpression();
          this.expect(TokenType.RPAREN);

          // Optional conditional: `if (cond)` or `if cond`
          if (this.check(TokenType.IF)) {
            this.advance();
            const hasParen = this.check(TokenType.LPAREN);
            if (hasParen) this.advance();
            const cond = this.parseExpression();
            if (hasParen) this.expect(TokenType.RPAREN);
            // Wrap in DynamicExpansion of an if-expression:
            // produces {} when false, {key: value} when true
            const ifExpr: AST.IfExpression = {
              type: 'IfExpression',
              condition: cond,
              consequent: {
                type: 'ObjectExpression',
                properties: [
                  {
                    type: 'Property',
                    key: propKey,
                    value: propValue,
                    shorthand: false,
                    line: parenTok.line,
                    column: parenTok.column,
                  },
                ],
                line: parenTok.line,
                column: parenTok.column,
              },
              alternate: {
                type: 'ObjectExpression',
                properties: [],
                line: parenTok.line,
                column: parenTok.column,
              },
              line: parenTok.line,
              column: parenTok.column,
            };
            properties.push({
              type: 'DynamicExpansion',
              expression: ifExpr,
              line: parenTok.line,
              column: parenTok.column,
            });
          } else {
            properties.push({
              type: 'Property',
              key: propKey,
              value: propValue,
              shorthand: false,
              line: parenTok.line,
              column: parenTok.column,
            });
          }
        } else {
          // Dynamic expression key: `(expr) [@(attrs)]: value` or dynamic expansion `(expr)`
          const expr = this.parseExpression();
          this.expect(TokenType.RPAREN);
          const attrs = this.check(TokenType.AT)
            ? this.parseAttributeObject()
            : undefined;

          if (attrs || this.check(TokenType.COLON)) {
            this.expect(TokenType.COLON);
            const value = this.parseExpression();
            properties.push({
              type: 'Property',
              key: expr,
              value,
              shorthand: false,
              dynamic: true,
              ...(attrs ? { attrs } : {}),
              line: parenTok.line,
              column: parenTok.column,
            });
          } else {
            // Dynamic expansion `(expr)` — optionally followed by `if`
            if (this.check(TokenType.IF)) {
              this.advance();
              const hasParen = this.check(TokenType.LPAREN);
              if (hasParen) this.advance();
              const cond = this.parseExpression();
              if (hasParen) this.expect(TokenType.RPAREN);
              const ifExpr: AST.IfExpression = {
                type: 'IfExpression',
                condition: cond,
                consequent: {
                  type: 'ObjectExpression',
                  properties: [
                    {
                      type: 'DynamicExpansion',
                      expression: expr,
                      line: parenTok.line,
                      column: parenTok.column,
                    },
                  ],
                  line: parenTok.line,
                  column: parenTok.column,
                },
                alternate: {
                  type: 'ObjectExpression',
                  properties: [],
                  line: parenTok.line,
                  column: parenTok.column,
                },
                line: parenTok.line,
                column: parenTok.column,
              };
              properties.push({
                type: 'DynamicExpansion',
                expression: ifExpr,
                line: parenTok.line,
                column: parenTok.column,
              });
            } else {
              properties.push({
                type: 'DynamicExpansion',
                expression: expr,
                line: parenTok.line,
                column: parenTok.column,
              });
            }
          }
        }
      } else {
        let key: AST.Identifier | AST.Literal;

        const isProp =
          keyTok.type === TokenType.IDENT ||
          Object.values(KEYWORDS).includes(keyTok.type);

        if (isProp) {
          this.advance();
          key = {
            type: 'Identifier',
            name: keyTok.value,
            line: keyTok.line,
            column: keyTok.column,
          };
        } else if (keyTok.type === TokenType.STRING) {
          this.advance();
          key = {
            type: 'Literal',
            value: keyTok.value,
            raw: `"${keyTok.value}"`,
            line: keyTok.line,
            column: keyTok.column,
          };
        } else {
          throw new ParseError(
            `Expected property key (identifier or string) or dynamic expansion "("`,
            keyTok,
          );
        }

        const attrs = this.check(TokenType.AT)
          ? this.parseAttributeObject()
          : undefined;

        // Shorthand: `{ name }` → `{ name: name }`
        if (!attrs && !this.check(TokenType.COLON)) {
          if (key.type !== 'Identifier') {
            throw new ParseError(
              'Shorthand only valid for identifier keys',
              keyTok,
            );
          }
          properties.push({
            type: 'Property',
            key,
            value: key,
            shorthand: true,
          });
        } else {
          this.expect(TokenType.COLON);
          const value = this.parseExpression();
          properties.push({
            type: 'Property',
            key,
            value,
            shorthand: false,
            ...(attrs ? { attrs } : {}),
          });
        }
      }

      if (this.check(TokenType.COMMA)) this.advance();
    }

    return properties;
  }

  private parseArrayExpression(): AST.ArrayExpression {
    const open = this.expect(TokenType.LBRACKET);
    const elements = this.parseArgList(TokenType.RBRACKET);
    this.expect(TokenType.RBRACKET);
    return {
      type: 'ArrayExpression',
      elements,
      line: open.line,
      column: open.column,
    };
  }

  private parseIfExpression(): AST.IfExpression {
    const kw = this.expect(TokenType.IF);
    this.expect(TokenType.LPAREN);
    const condition = this.parseExpression();
    this.expect(TokenType.RPAREN);
    const consequent = this.parseExpression();
    this.expect(TokenType.ELSE);
    const alternate = this.parseExpression();
    return {
      type: 'IfExpression',
      condition,
      consequent,
      alternate,
      line: kw.line,
      column: kw.column,
    };
  }

  // ── Lambda helper ────────────────────────────────────────────────────────

  /**
   * Parses a lambda (ArrowFunction) expected after map/filter/reduce
   * or an infix stdlib function. DataWeave allows both:
   *   - `((u) -> u.name)`   — outer parens wrap the arrow function
   *   - `(u) -> u.name`     — direct arrow (no outer parens)
   *
   * Parses BELOW infix precedence so chained operators associate left:
   * `payload distinctBy $.id groupBy $.category` applies distinctBy first.
   */
  private parseLambda(): AST.Expression {
    const prev = this.inInfixLambda;
    this.inInfixLambda = true;
    const res = this.parseLogical();
    this.inInfixLambda = prev;
    return res;
  }

  // ── do block ────────────────────────────────────────────────────────────────

  /**
   * Parse `do { declarations* --- body }`.
   * Creates a local scope with its own var/fun declarations.
   */
  private parseDoExpression(): AST.DoExpression {
    const start = this.expect(TokenType.DO);
    this.expect(TokenType.LBRACE);
    const declarations: AST.Declaration[] = [];
    while (
      !this.check(TokenType.HEADER_SEPARATOR) &&
      !this.check(TokenType.RBRACE) &&
      !this.check(TokenType.EOF)
    ) {
      if (this.check(TokenType.VAR)) {
        declarations.push(this.parseVarDeclaration());
      } else if (this.check(TokenType.FUN)) {
        declarations.push(this.parseFunDeclaration());
      } else {
        break; // unexpected token — will fail on expect(HEADER_SEPARATOR) below
      }
    }
    if (this.check(TokenType.HEADER_SEPARATOR) || declarations.length > 0) {
      this.expect(TokenType.HEADER_SEPARATOR); // consume ---
    }
    const body = this.parseExpression();
    this.expect(TokenType.RBRACE);
    return {
      type: 'DoExpression',
      declarations,
      body,
      line: start.line,
      column: start.column,
    };
  }

  private parseUsingExpression(): AST.UsingExpression {
    const start = this.expect(TokenType.USING);
    this.expect(TokenType.LPAREN);
    const bindings: Array<{ name: string; value: AST.Expression }> = [];
    while (!this.check(TokenType.RPAREN) && !this.check(TokenType.EOF)) {
      const name = this.expect(TokenType.IDENT).value;
      this.expect(TokenType.ASSIGN);
      const value = this.parseExpression();
      bindings.push({ name, value });
      if (this.check(TokenType.COMMA)) this.advance();
    }
    this.expect(TokenType.RPAREN);
    const body = this.inInfixLambda
      ? this.parseLogical()
      : this.parseExpression();
    return {
      type: 'UsingExpression',
      bindings,
      body,
      line: start.line,
      column: start.column,
    };
  }

  // ── match / case ──────────────────────────────────────────────────────────

  /**
   * Parse `match { case pattern (if guard)? -> body ... (else -> body)? }`.
   */
  private parseMatchExpression(
    subject: AST.Expression,
    line?: number,
    column?: number,
  ): AST.MatchExpression {
    this.expect(TokenType.LBRACE);
    const cases: AST.MatchCase[] = [];
    let elseBody: AST.Expression | null = null;

    while (!this.check(TokenType.RBRACE) && !this.check(TokenType.EOF)) {
      if (this.check(TokenType.ELSE)) {
        this.advance(); // else
        this.expect(TokenType.ARROW);
        elseBody = this.parseExpression();
      } else if (this.check(TokenType.CASE)) {
        this.advance(); // case

        const pattern = this.parseMatchPattern();

        // Optional guard: `if (expr)` or `if expr` — name or $ refers to the matched value
        let guard: AST.Expression | undefined;
        if (this.check(TokenType.IF)) {
          this.advance(); // if
          const hasParen = this.check(TokenType.LPAREN);
          if (hasParen) this.advance();
          guard = this.parseExpression();
          if (hasParen) this.expect(TokenType.RPAREN);
        }

        this.expect(TokenType.ARROW);
        const body = this.parseExpression();
        cases.push({ pattern, guard, body });
      } else {
        this.advance(); // skip unexpected token
      }

      if (this.check(TokenType.COMMA)) this.advance();
    }

    this.expect(TokenType.RBRACE);

    return {
      type: 'MatchExpression',
      subject,
      cases,
      ...(elseBody !== null ? { elseBody } : {}),
      line,
      column,
    };
  }

  private parseMatchPattern(): AST.MatchPattern {
    if (this.check(TokenType.IS)) {
      this.advance();
      const typeName = this.expect(TokenType.IDENT).value;
      return { kind: 'type', typeName };
    }

    if (
      this.check(TokenType.IDENT) &&
      this.peek().value === 'matches' &&
      this.peekAhead(1)?.type === TokenType.REGEX
    ) {
      this.advance(); // matches
      const regexTok = this.expect(TokenType.REGEX);
      return { kind: 'regex', pattern: regexTok.value };
    }

    if (
      this.check(TokenType.IDENT) &&
      this.peekAhead(1)?.type === TokenType.IS
    ) {
      const name = this.advance().value;
      this.advance(); // is
      const typeName = this.expect(TokenType.IDENT).value;
      return { kind: 'type', typeName, name };
    }

    if (
      this.check(TokenType.IDENT) &&
      this.peekAhead(1)?.type === TokenType.IDENT &&
      this.peekAhead(1)?.value === 'matches' &&
      this.peekAhead(2)?.type === TokenType.REGEX
    ) {
      const name = this.advance().value;
      this.advance(); // matches
      const regexTok = this.expect(TokenType.REGEX);
      return { kind: 'regex', pattern: regexTok.value, name };
    }

    if (this.check(TokenType.LBRACE)) {
      this.advance(); // {
      const fields: Array<{ key: string; subpattern: AST.MatchPattern }> = [];
      while (!this.check(TokenType.RBRACE) && !this.check(TokenType.EOF)) {
        const keyTok = this.expectPropName();
        let subpattern: AST.MatchPattern;
        if (this.check(TokenType.COLON)) {
          this.advance();
          subpattern = this.parseMatchPattern();
        } else {
          // Shorthand `{ a, b }` binds field value to identifier of same name
          subpattern = { kind: 'capture', name: keyTok.value };
        }
        fields.push({ key: keyTok.value, subpattern });
        if (this.check(TokenType.COMMA)) this.advance();
      }
      this.expect(TokenType.RBRACE);
      return { kind: 'object', fields };
    }

    if (this.check(TokenType.LBRACKET)) {
      this.advance(); // [
      const elements: AST.MatchPattern[] = [];
      let tailName: string | undefined;
      while (!this.check(TokenType.RBRACKET) && !this.check(TokenType.EOF)) {
        const el = this.parseMatchPattern();
        elements.push(el);
        if (this.check(TokenType.TILDE)) {
          this.advance(); // ~
          tailName = this.expect(TokenType.IDENT).value;
          break;
        }
        if (this.check(TokenType.COMMA)) this.advance();
      }
      this.expect(TokenType.RBRACKET);
      return {
        kind: 'array',
        elements,
        ...(tailName !== undefined ? { tailName } : {}),
      };
    }

    if (this.check(TokenType.IDENT)) {
      const next = this.peekAhead(1);
      if (
        next &&
        (next.type === TokenType.IF ||
          next.type === TokenType.ARROW ||
          next.type === TokenType.COMMA ||
          next.type === TokenType.RBRACE ||
          next.type === TokenType.RBRACKET ||
          next.type === TokenType.TILDE)
      ) {
        const name = this.advance().value;
        return { kind: 'capture', name };
      }
    }

    const value = this.parseAdditive();
    return { kind: 'literal', value };
  }

  // ── update { case ... -> ... } ────────────────────────────────────────────

  private parseUpdateExpression(
    target: AST.Expression,
    line: number,
    column: number,
  ): AST.UpdateExpression {
    this.expect(TokenType.LBRACE);
    const cases: AST.UpdateCase[] = [];

    while (!this.check(TokenType.RBRACE) && !this.check(TokenType.EOF)) {
      this.expect(TokenType.CASE);

      let bindingName: string | undefined;
      if (
        this.check(TokenType.IDENT) &&
        this.peekAhead(1)?.type === TokenType.IDENT &&
        this.peekAhead(1)?.value === 'at'
      ) {
        bindingName = this.advance().value;
        this.advance(); // consume `at`
      }

      const path: AST.UpdatePathSegment[] = [];
      while (this.check(TokenType.DOT) || this.check(TokenType.LBRACKET)) {
        if (this.check(TokenType.DOT)) {
          this.advance();
          const prop = this.expectPropName();
          path.push({ kind: 'key', name: prop.value });
        } else {
          this.advance(); // [
          const index = this.parseExpression();
          this.expect(TokenType.RBRACKET);
          path.push({ kind: 'index', index });
        }
      }

      if (path.length === 0) {
        throw new ParseError(
          'update case requires a path starting with "." or "["',
          this.peek(),
        );
      }

      let upsert = false;
      if (this.check(TokenType.BANG)) {
        this.advance();
        upsert = true;
      }

      let guard: AST.Expression | undefined;
      if (this.check(TokenType.IF)) {
        this.advance();
        const hasParen = this.check(TokenType.LPAREN);
        if (hasParen) this.advance();
        guard = this.parseExpression();
        if (hasParen) this.expect(TokenType.RPAREN);
      }

      this.expect(TokenType.ARROW);
      const value = this.parseExpression();
      cases.push({ path, upsert, bindingName, guard, value });

      if (this.check(TokenType.COMMA)) this.advance();
    }

    this.expect(TokenType.RBRACE);
    return { type: 'UpdateExpression', target, cases, line, column };
  }

  // ── Utilities ─────────────────────────────────────────────────────────────

  /** Parse a comma-separated list of expressions until `stopToken`. */
  private parseArgList(stopToken: TokenType): AST.Expression[] {
    const args: AST.Expression[] = [];
    while (!this.check(stopToken) && !this.check(TokenType.EOF)) {
      args.push(this.parseExpression());
      if (this.check(TokenType.COMMA)) this.advance();
    }
    return args;
  }

  private peek(): Token {
    return this.tokens[this.pos] ?? this.tokens[this.tokens.length - 1];
  }

  /** Look ahead by `offset` positions without consuming tokens. */
  private peekAhead(offset: number): Token | undefined {
    return this.tokens[this.pos + offset];
  }

  private advance(): Token {
    const tok = this.tokens[this.pos];
    if (tok.type !== TokenType.EOF) this.pos++;
    return tok;
  }

  private check(type: TokenType): boolean {
    return this.peek().type === type;
  }

  private expect(type: TokenType): Token {
    const tok = this.peek();
    if (tok.type !== type) {
      throw new ParseError(`Expected ${type} but got ${tok.type}`, tok);
    }
    return this.advance();
  }

  private isPropNameToken(tok: Token): boolean {
    return (
      tok.type === TokenType.IDENT ||
      tok.type === TokenType.STRING ||
      Object.values(KEYWORDS).includes(tok.type)
    );
  }

  private expectPropName(): Token {
    const tok = this.peek();
    if (!this.isPropNameToken(tok)) {
      throw new ParseError(`Expected property name but got ${tok.type}`, tok);
    }
    return this.advance();
  }
}
