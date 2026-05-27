const { WalterSyntaxError } = require('./errors');

const KEYWORDS = new Set([
  'let',
  'const',
  'fn',
  'return',
  'if',
  'else',
  'while',
  'for',
  'class',
  'extends',
  'new',
  'true',
  'false',
  'null',
  'this',
  'import',
  'from',
  'as',
  'export',
]);

const MULTI_CHAR_TOKENS = [
  '===',
  '!==',
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '=>',
  '++',
  '--',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '->',
];

const SINGLE_CHAR_TOKENS = new Set([
  '(',
  ')',
  '{',
  '}',
  '[',
  ']',
  '.',
  ',',
  ';',
  ':',
  '?',
  '+',
  '-',
  '*',
  '/',
  '%',
  '=',
  '!',
  '<',
  '>',
]);

class Lexer {
  constructor(source, fileName = '<input>') {
    this.source = source;
    this.fileName = fileName;
    this.index = 0;
    this.line = 1;
    this.column = 1;
  }

  tokenize() {
    const tokens = [];
    while (!this.isAtEnd()) {
      this.skipWhitespaceAndComments();
      if (this.isAtEnd()) break;

      const start = this.location();
      const ch = this.peek();

      if (this.isIdentifierStart(ch)) {
        tokens.push(this.readIdentifierOrKeyword(start));
        continue;
      }

      if (this.isDigit(ch)) {
        tokens.push(this.readNumber(start));
        continue;
      }

      if (ch === '"' || ch === '\'') {
        tokens.push(this.readString(start, ch));
        continue;
      }

      const multi = this.readMultiCharOperator(start);
      if (multi) {
        tokens.push(multi);
        continue;
      }

      if (SINGLE_CHAR_TOKENS.has(ch)) {
        this.advance();
        tokens.push({ type: ch, value: ch, ...start });
        continue;
      }

      throw new WalterSyntaxError(
        `Caracter inesperado "${ch}" en ${this.fileName}`,
        start.line,
        start.column
      );
    }

    tokens.push({ type: 'EOF', value: null, line: this.line, column: this.column });
    return tokens;
  }

  skipWhitespaceAndComments() {
    while (!this.isAtEnd()) {
      const ch = this.peek();
      const next = this.peek(1);

      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        this.advance();
        continue;
      }

      if (ch === '#' ) {
        while (!this.isAtEnd() && this.peek() !== '\n') this.advance();
        continue;
      }

      if (ch === '/' && next === '/') {
        while (!this.isAtEnd() && this.peek() !== '\n') this.advance();
        continue;
      }

      if (ch === '/' && next === '*') {
        this.advance();
        this.advance();
        while (!this.isAtEnd()) {
          if (this.peek() === '*' && this.peek(1) === '/') {
            this.advance();
            this.advance();
            break;
          }
          this.advance();
        }
        continue;
      }

      break;
    }
  }

  readIdentifierOrKeyword(start) {
    let value = '';
    while (!this.isAtEnd() && this.isIdentifierPart(this.peek())) {
      value += this.advance();
    }
    const type = KEYWORDS.has(value) ? 'KEYWORD' : 'IDENTIFIER';
    return { type, value, ...start };
  }

  readNumber(start) {
    let value = '';
    while (!this.isAtEnd() && this.isDigit(this.peek())) {
      value += this.advance();
    }

    if (!this.isAtEnd() && this.peek() === '.' && this.isDigit(this.peek(1))) {
      value += this.advance();
      while (!this.isAtEnd() && this.isDigit(this.peek())) {
        value += this.advance();
      }
    }

    return {
      type: 'NUMBER',
      value,
      ...start,
    };
  }

  readString(start, quote) {
    this.advance();
    let value = '';

    while (!this.isAtEnd() && this.peek() !== quote) {
      if (this.peek() === '\\') {
        this.advance();
        if (this.isAtEnd()) break;
        const escaped = this.advance();
        if (escaped === 'n') value += '\n';
        else if (escaped === 't') value += '\t';
        else if (escaped === 'r') value += '\r';
        else value += escaped;
      } else {
        value += this.advance();
      }
    }

    if (this.isAtEnd()) {
      throw new WalterSyntaxError(
        `Cadena sin cerrar en ${this.fileName}`,
        start.line,
        start.column
      );
    }

    this.advance();
    return { type: 'STRING', value, ...start };
  }

  readMultiCharOperator(start) {
    for (const operator of MULTI_CHAR_TOKENS) {
      if (this.matches(operator)) {
        for (let i = 0; i < operator.length; i++) this.advance();
        return { type: operator, value: operator, ...start };
      }
    }
    return null;
  }

  matches(text) {
    if (this.index + text.length > this.source.length) return false;
    return this.source.slice(this.index, this.index + text.length) === text;
  }

  isIdentifierStart(ch) {
    return /[A-Za-z_]/.test(ch);
  }

  isIdentifierPart(ch) {
    return /[A-Za-z0-9_]/.test(ch);
  }

  isDigit(ch) {
    return /[0-9]/.test(ch);
  }

  location() {
    return { line: this.line, column: this.column };
  }

  peek(offset = 0) {
    return this.source[this.index + offset];
  }

  advance() {
    const ch = this.source[this.index++];
    if (ch === '\n') {
      this.line += 1;
      this.column = 1;
    } else {
      this.column += 1;
    }
    return ch;
  }

  isAtEnd() {
    return this.index >= this.source.length;
  }
}

module.exports = {
  Lexer,
};
