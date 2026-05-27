const { WalterSyntaxError } = require('./errors');

class Parser {
  constructor(tokens, fileName = '<input>') {
    this.tokens = tokens;
    this.fileName = fileName;
    this.current = 0;
  }

  parseProgram() {
    const body = [];
    while (!this.isAtEnd()) {
      body.push(this.parseStatement());
    }
    return { type: 'Program', body };
  }

  parseStatement() {
    if (this.matchKeyword('import')) return this.parseImportStatement();
    if (this.matchKeyword('export')) return this.parseExportStatement();
    if (this.matchKeyword('let')) return this.parseVariableDeclaration(false);
    if (this.matchKeyword('const')) return this.parseVariableDeclaration(true);
    if (this.matchKeyword('fn')) return this.parseFunctionDeclaration(false, true);
    if (this.matchKeyword('class')) return this.parseClassDeclaration();
    if (this.matchKeyword('if')) return this.parseIfStatement();
    if (this.matchKeyword('while')) return this.parseWhileStatement();
    if (this.matchKeyword('for')) return this.parseForStatement();
    if (this.matchKeyword('return')) return this.parseReturnStatement();
    if (this.match('{')) return this.finishBlockStatement();

    const expression = this.parseExpression();
    this.consume(';', 'Se esperaba ; al final de la expresion');
    return { type: 'ExpressionStatement', expression };
  }

  parseImportStatement() {
    const start = this.previous();

    if (this.match('{')) {
      const specifiers = [];
      do {
        const imported = this.consumeIdentifier('Se esperaba identificador en import').value;
        let local = imported;
        if (this.matchKeyword('as')) {
          local = this.consumeIdentifier('Se esperaba alias despues de as').value;
        }
        specifiers.push({ imported, local });
      } while (this.match(','));
      this.consume('}', 'Se esperaba } en import');
      this.consumeKeyword('from', 'Se esperaba from en import');
      const source = this.consume('STRING', 'Se esperaba cadena en import').value;
      this.consume(';', 'Se esperaba ; al final de import');
      return { type: 'ImportNamed', specifiers, source, line: start.line, column: start.column };
    }

    const defaultImport = this.consumeIdentifier('Se esperaba identificador despues de import').value;
    this.consumeKeyword('from', 'Se esperaba from en import');
    const source = this.consume('STRING', 'Se esperaba cadena en import').value;
    this.consume(';', 'Se esperaba ; al final de import');
    return { type: 'ImportDefault', local: defaultImport, source, line: start.line, column: start.column };
  }

  parseExportStatement() {
    if (this.matchKeyword('fn')) {
      const declaration = this.parseFunctionDeclaration(false, true);
      return { type: 'ExportStatement', declaration };
    }

    if (this.matchKeyword('class')) {
      const declaration = this.parseClassDeclaration(true);
      return { type: 'ExportStatement', declaration };
    }

    if (this.matchKeyword('let')) {
      const declaration = this.parseVariableDeclaration(false);
      return { type: 'ExportStatement', declaration };
    }

    if (this.matchKeyword('const')) {
      const declaration = this.parseVariableDeclaration(true);
      return { type: 'ExportStatement', declaration };
    }

    throw this.error(this.peek(), 'Solo se puede exportar fn, class, let o const');
  }

  parseVariableDeclaration(isConst) {
    const name = this.consumeIdentifier('Se esperaba nombre de variable');
    let declaredType = null;

    if (this.match(':')) {
      declaredType = this.parseType();
    }

    let initializer = null;
    if (this.match('=')) {
      initializer = this.parseExpression();
    }

    if (!initializer && isConst) {
      throw this.error(name, 'const requiere un valor inicial');
    }

    this.consume(';', 'Se esperaba ; al final de la declaracion');
    return {
      type: 'VariableDeclaration',
      kind: isConst ? 'const' : 'let',
      name: name.value,
      declaredType,
      initializer,
      line: name.line,
      column: name.column,
    };
  }

  parseFunctionDeclaration(isMethod, alreadyConsumedKeyword = false) {
    const fnToken = alreadyConsumedKeyword ? this.previous() : this.consumeKeyword('fn', 'Se esperaba fn');
    const name = this.consumeIdentifier('Se esperaba nombre de funcion');
    this.consume('(', 'Se esperaba ( en funcion');

    const params = [];
    if (!this.check(')')) {
      do {
        const paramName = this.consumeIdentifier('Se esperaba nombre de parametro');
        this.consume(':', 'Se esperaba : en tipo de parametro');
        const paramType = this.parseType();
        params.push({ name: paramName.value, type: paramType, line: paramName.line, column: paramName.column });
      } while (this.match(','));
    }
    this.consume(')', 'Se esperaba ) al cerrar parametros');

    let returnType = { kind: 'NamedType', name: 'void' };
    if (this.match(':')) {
      returnType = this.parseType();
    }

    this.consume('{', 'Se esperaba { para iniciar bloque de funcion');
    const body = this.finishBlockStatement();

    return {
      type: isMethod ? 'MethodDeclaration' : 'FunctionDeclaration',
      name: name.value,
      params,
      returnType,
      body,
      line: fnToken.line,
      column: fnToken.column,
    };
  }

  parseClassDeclaration() {
    const classToken = this.previous();
    const name = this.consumeIdentifier('Se esperaba nombre de clase');

    let superClass = null;
    if (this.matchKeyword('extends')) {
      superClass = this.consumeIdentifier('Se esperaba nombre de clase base').value;
    }

    this.consume('{', 'Se esperaba { en clase');
    const members = [];

    while (!this.check('}') && !this.isAtEnd()) {
      if (this.matchKeyword('fn')) {
        members.push(this.parseFunctionDeclaration(true, true));
        continue;
      }

      const fieldName = this.consumeIdentifier('Se esperaba miembro de clase');
      this.consume(':', 'Se esperaba : en campo de clase');
      const fieldType = this.parseType();
      let initializer = null;
      if (this.match('=')) {
        initializer = this.parseExpression();
      }
      this.consume(';', 'Se esperaba ; despues de campo de clase');
      members.push({
        type: 'FieldDeclaration',
        name: fieldName.value,
        fieldType,
        initializer,
        line: fieldName.line,
        column: fieldName.column,
      });
    }

    this.consume('}', 'Se esperaba } para cerrar clase');

    return {
      type: 'ClassDeclaration',
      name: name.value,
      superClass,
      members,
      line: classToken.line,
      column: classToken.column,
    };
  }

  parseIfStatement() {
    const token = this.previous();
    this.consume('(', 'Se esperaba ( en if');
    const test = this.parseExpression();
    this.consume(')', 'Se esperaba ) en if');
    this.consume('{', 'Se esperaba { en if');
    const consequent = this.finishBlockStatement();

    let alternate = null;
    if (this.matchKeyword('else')) {
      if (this.matchKeyword('if')) {
        alternate = {
          type: 'BlockStatement',
          body: [this.parseIfStatement()],
        };
      } else {
        this.consume('{', 'Se esperaba { en else');
        alternate = this.finishBlockStatement();
      }
    }

    return {
      type: 'IfStatement',
      test,
      consequent,
      alternate,
      line: token.line,
      column: token.column,
    };
  }

  parseWhileStatement() {
    const token = this.previous();
    this.consume('(', 'Se esperaba ( en while');
    const test = this.parseExpression();
    this.consume(')', 'Se esperaba ) en while');
    this.consume('{', 'Se esperaba { en while');
    const body = this.finishBlockStatement();
    return {
      type: 'WhileStatement',
      test,
      body,
      line: token.line,
      column: token.column,
    };
  }

  parseForStatement() {
    const token = this.previous();
    this.consume('(', 'Se esperaba ( en for');

    let init = null;
    if (!this.check(';')) {
      if (this.matchKeyword('let')) init = this.parseVariableDeclarationForHeader(false);
      else if (this.matchKeyword('const')) init = this.parseVariableDeclarationForHeader(true);
      else init = this.parseExpression();
    }
    this.consume(';', 'Se esperaba ; tras inicializacion del for');

    let test = null;
    if (!this.check(';')) {
      test = this.parseExpression();
    }
    this.consume(';', 'Se esperaba ; tras condicion del for');

    let update = null;
    if (!this.check(')')) {
      update = this.parseExpression();
    }
    this.consume(')', 'Se esperaba ) tras cabecera del for');

    this.consume('{', 'Se esperaba { en for');
    const body = this.finishBlockStatement();

    return {
      type: 'ForStatement',
      init,
      test,
      update,
      body,
      line: token.line,
      column: token.column,
    };
  }

  parseVariableDeclarationForHeader(isConst) {
    const name = this.consumeIdentifier('Se esperaba nombre de variable');
    let declaredType = null;

    if (this.match(':')) {
      declaredType = this.parseType();
    }

    let initializer = null;
    if (this.match('=')) {
      initializer = this.parseExpression();
    }

    if (!initializer && isConst) {
      throw this.error(name, 'const requiere un valor inicial');
    }

    return {
      type: 'VariableDeclaration',
      kind: isConst ? 'const' : 'let',
      name: name.value,
      declaredType,
      initializer,
      line: name.line,
      column: name.column,
    };
  }

  parseReturnStatement() {
    const token = this.previous();
    let argument = null;
    if (!this.check(';')) {
      argument = this.parseExpression();
    }
    this.consume(';', 'Se esperaba ; tras return');
    return {
      type: 'ReturnStatement',
      argument,
      line: token.line,
      column: token.column,
    };
  }

  finishBlockStatement() {
    const body = [];
    while (!this.check('}') && !this.isAtEnd()) {
      body.push(this.parseStatement());
    }
    this.consume('}', 'Se esperaba } para cerrar bloque');
    return { type: 'BlockStatement', body };
  }

  parseType() {
    const base = this.consumeIdentifier('Se esperaba tipo');
    let node = { kind: 'NamedType', name: base.value, generics: [] };

    if (this.match('<')) {
      do {
        node.generics.push(this.parseType());
      } while (this.match(','));
      this.consume('>', 'Se esperaba > en tipo generico');
    }

    while (this.match('[')) {
      this.consume(']', 'Se esperaba ] en arreglo tipado');
      node = {
        kind: 'NamedType',
        name: 'Array',
        generics: [node],
      };
    }

    return node;
  }

  typeToString(typeNode) {
    if (!typeNode) return 'any';
    if (!typeNode.generics || typeNode.generics.length === 0) return typeNode.name;
    return `${typeNode.name}<${typeNode.generics.map((g) => this.typeToString(g)).join(', ')}>`;
  }

  parseExpression() {
    return this.parseAssignment();
  }

  parseAssignment() {
    const expr = this.parseLogicalOr();

    if (this.match('=', '+=', '-=', '*=', '/=', '%=')) {
      const operator = this.previous().type;
      const value = this.parseAssignment();

      if (!this.isAssignable(expr)) {
        throw this.error(this.previous(), 'Asignacion invalida. Solo variables o propiedades.');
      }

      return { type: 'AssignmentExpression', operator, left: expr, right: value };
    }

    return expr;
  }

  parseLogicalOr() {
    let expr = this.parseLogicalAnd();
    while (this.match('||')) {
      const operator = this.previous().type;
      const right = this.parseLogicalAnd();
      expr = { type: 'BinaryExpression', operator, left: expr, right };
    }
    return expr;
  }

  parseLogicalAnd() {
    let expr = this.parseEquality();
    while (this.match('&&')) {
      const operator = this.previous().type;
      const right = this.parseEquality();
      expr = { type: 'BinaryExpression', operator, left: expr, right };
    }
    return expr;
  }

  parseEquality() {
    let expr = this.parseComparison();
    while (this.match('===', '!==', '==', '!=')) {
      const operator = this.previous().type;
      const right = this.parseComparison();
      expr = { type: 'BinaryExpression', operator, left: expr, right };
    }
    return expr;
  }

  parseComparison() {
    let expr = this.parseTerm();
    while (this.match('<', '>', '<=', '>=')) {
      const operator = this.previous().type;
      const right = this.parseTerm();
      expr = { type: 'BinaryExpression', operator, left: expr, right };
    }
    return expr;
  }

  parseTerm() {
    let expr = this.parseFactor();
    while (this.match('+', '-')) {
      const operator = this.previous().type;
      const right = this.parseFactor();
      expr = { type: 'BinaryExpression', operator, left: expr, right };
    }
    return expr;
  }

  parseFactor() {
    let expr = this.parseUnary();
    while (this.match('*', '/', '%')) {
      const operator = this.previous().type;
      const right = this.parseUnary();
      expr = { type: 'BinaryExpression', operator, left: expr, right };
    }
    return expr;
  }

  parseUnary() {
    if (this.match('!', '-', '++', '--')) {
      const operator = this.previous().type;
      const argument = this.parseUnary();
      return { type: 'UnaryExpression', operator, argument, prefix: true };
    }

    if (this.matchKeyword('new')) {
      const callee = this.parseCallMemberExpression();
      return { type: 'NewExpression', callee, args: [] };
    }

    return this.parseCallMemberExpression();
  }

  parseCallMemberExpression() {
    let expr = this.parsePrimary();

    while (true) {
      if (this.match('(')) {
        expr = this.finishCallExpression(expr);
        continue;
      }

      if (this.match('.')) {
        const property = this.consumeIdentifier('Se esperaba propiedad tras .').value;
        expr = {
          type: 'MemberExpression',
          object: expr,
          property: { type: 'Identifier', name: property },
          computed: false,
        };
        continue;
      }

      if (this.match('[')) {
        const property = this.parseExpression();
        this.consume(']', 'Se esperaba ] en acceso por indice');
        expr = { type: 'MemberExpression', object: expr, property, computed: true };
        continue;
      }

      if (this.match('++', '--')) {
        const operator = this.previous().type;
        expr = { type: 'UnaryExpression', operator, argument: expr, prefix: false };
        continue;
      }

      break;
    }

    return expr;
  }

  finishCallExpression(callee) {
    const args = [];
    if (!this.check(')')) {
      do {
        args.push(this.parseExpression());
      } while (this.match(','));
    }
    this.consume(')', 'Se esperaba ) en llamada');
    return { type: 'CallExpression', callee, args };
  }

  parsePrimary() {
    if (this.match('NUMBER')) {
      return { type: 'NumericLiteral', value: Number(this.previous().value) };
    }

    if (this.match('STRING')) {
      return { type: 'StringLiteral', value: this.previous().value };
    }

    if (this.matchKeyword('true')) return { type: 'BooleanLiteral', value: true };
    if (this.matchKeyword('false')) return { type: 'BooleanLiteral', value: false };
    if (this.matchKeyword('null')) return { type: 'NullLiteral', value: null };

    if (this.matchKeyword('this')) {
      return { type: 'ThisExpression' };
    }

    if (this.match('IDENTIFIER')) {
      return { type: 'Identifier', name: this.previous().value };
    }

    if (this.match('(')) {
      const expr = this.parseExpression();
      this.consume(')', 'Se esperaba ) tras expresion agrupada');
      return expr;
    }

    if (this.match('[')) {
      const elements = [];
      if (!this.check(']')) {
        do {
          elements.push(this.parseExpression());
        } while (this.match(','));
      }
      this.consume(']', 'Se esperaba ] en arreglo');
      return { type: 'ArrayExpression', elements };
    }

    if (this.match('{')) {
      const properties = [];
      if (!this.check('}')) {
        do {
          const keyToken = this.peek();
          let key = null;

          if (this.match('IDENTIFIER')) key = { type: 'Identifier', name: this.previous().value };
          else if (this.match('KEYWORD')) key = { type: 'Identifier', name: this.previous().value };
          else if (this.match('STRING')) key = { type: 'StringLiteral', value: this.previous().value };
          else if (this.match('NUMBER')) key = { type: 'NumericLiteral', value: Number(this.previous().value) };
          else throw this.error(keyToken, 'Clave invalida en objeto');

          this.consume(':', 'Se esperaba : en objeto');
          const value = this.parseExpression();
          properties.push({ key, value });
        } while (this.match(','));
      }
      this.consume('}', 'Se esperaba } en objeto');
      return { type: 'ObjectExpression', properties };
    }

    throw this.error(this.peek(), `Token inesperado: ${this.peek().type}`);
  }

  isAssignable(expr) {
    return expr.type === 'Identifier' || expr.type === 'MemberExpression';
  }

  match(...types) {
    for (const type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  matchKeyword(keyword) {
    if (this.checkKeyword(keyword)) {
      this.advance();
      return true;
    }
    return false;
  }

  consumeKeyword(keyword, message) {
    if (this.checkKeyword(keyword)) return this.advance();
    throw this.error(this.peek(), message);
  }

  checkKeyword(keyword) {
    if (this.isAtEnd()) return false;
    const token = this.peek();
    return token.type === 'KEYWORD' && token.value === keyword;
  }

  consume(type, message) {
    if (this.check(type)) return this.advance();
    throw this.error(this.peek(), message);
  }

  consumeIdentifier(message) {
    if (this.check('IDENTIFIER')) return this.advance();
    throw this.error(this.peek(), message);
  }

  check(type) {
    if (this.isAtEnd()) return false;
    return this.peek().type === type;
  }

  advance() {
    if (!this.isAtEnd()) this.current += 1;
    return this.previous();
  }

  isAtEnd() {
    return this.peek().type === 'EOF';
  }

  peek() {
    return this.tokens[this.current];
  }

  previous() {
    return this.tokens[this.current - 1];
  }

  error(token, message) {
    return new WalterSyntaxError(`${message} (${this.fileName})`, token.line, token.column);
  }
}

module.exports = {
  Parser,
};
