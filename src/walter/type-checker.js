const { WalterTypeError } = require('./errors');

class Scope {
  constructor(parent = null) {
    this.parent = parent;
    this.bindings = new Map();
  }

  define(name, value) {
    this.bindings.set(name, value);
  }

  resolve(name) {
    if (this.bindings.has(name)) return this.bindings.get(name);
    if (this.parent) return this.parent.resolve(name);
    return null;
  }
}

class TypeChecker {
  constructor(fileName = '<input>') {
    this.fileName = fileName;
    this.globalScope = new Scope();
    this.currentScope = this.globalScope;
    this.currentFunctionReturn = 'void';
    this.classTable = new Map();

    this.installBuiltins();
  }

  installBuiltins() {
    const fn = (name, params, returns) => {
      this.globalScope.define(name, {
        kind: 'function',
        name,
        params,
        returns,
      });
    };

    fn('print', ['any'], 'void');
    fn('len', ['any'], 'number');
    fn('Number', ['any'], 'number');
    fn('String', ['any'], 'string');
    fn('Boolean', ['any'], 'bool');

    this.globalScope.define('ui', {
      kind: 'namespace',
      members: new Map([
        ['app', { kind: 'function', params: ['string'], returns: 'Element' }],
        ['el', { kind: 'function', params: ['string', 'any', 'any'], returns: 'Element' }],
        ['text', { kind: 'function', params: ['any'], returns: 'TextNode' }],
        ['mount', { kind: 'function', params: ['Element', 'any'], returns: 'Element' }],
        ['query', { kind: 'function', params: ['string'], returns: 'Element' }],
        ['on', { kind: 'function', params: ['Element', 'string', 'any'], returns: 'void' }],
        ['style', { kind: 'function', params: ['Element', 'any'], returns: 'Element' }],
        ['clear', { kind: 'function', params: ['Element'], returns: 'Element' }],
      ]),
      type: 'ui',
    });
  }

  check(program) {
    this.registerTopLevel(program.body);
    for (const statement of program.body) {
      this.checkStatement(statement);
    }
  }

  registerTopLevel(statements) {
    for (const statement of statements) {
      if (statement.type === 'FunctionDeclaration') {
        this.globalScope.define(statement.name, {
          kind: 'function',
          name: statement.name,
          params: statement.params.map((p) => this.typeToString(p.type)),
          returns: this.typeToString(statement.returnType),
        });
      }

      if (statement.type === 'ClassDeclaration') {
        const classInfo = {
          kind: 'class',
          name: statement.name,
          superClass: statement.superClass,
          fields: new Map(),
          methods: new Map(),
        };

        for (const member of statement.members) {
          if (member.type === 'FieldDeclaration') {
            classInfo.fields.set(member.name, this.typeToString(member.fieldType));
          }

          if (member.type === 'MethodDeclaration') {
            classInfo.methods.set(member.name, {
              params: member.params.map((p) => this.typeToString(p.type)),
              returns: this.typeToString(member.returnType),
            });
          }
        }

        this.classTable.set(statement.name, classInfo);
        this.globalScope.define(statement.name, classInfo);
      }
    }
  }

  checkStatement(statement) {
    switch (statement.type) {
      case 'ImportDefault':
      case 'ImportNamed':
        return;
      case 'ExportStatement':
        this.checkStatement(statement.declaration);
        return;
      case 'VariableDeclaration':
        this.checkVariableDeclaration(statement);
        return;
      case 'FunctionDeclaration':
        this.checkFunctionDeclaration(statement);
        return;
      case 'ClassDeclaration':
        this.checkClassDeclaration(statement);
        return;
      case 'IfStatement':
        this.checkCondition(statement.test, statement.line, statement.column);
        this.checkBlock(statement.consequent);
        if (statement.alternate) this.checkBlock(statement.alternate);
        return;
      case 'WhileStatement':
        this.checkCondition(statement.test, statement.line, statement.column);
        this.checkBlock(statement.body);
        return;
      case 'ForStatement':
        this.pushScope();
        if (statement.init) {
          if (statement.init.type === 'VariableDeclaration') this.checkVariableDeclaration(statement.init);
          else this.inferExpressionType(statement.init);
        }
        if (statement.test) this.checkCondition(statement.test, statement.line, statement.column);
        if (statement.update) this.inferExpressionType(statement.update);
        this.checkBlock(statement.body);
        this.popScope();
        return;
      case 'ReturnStatement':
        this.checkReturnStatement(statement);
        return;
      case 'BlockStatement':
        this.checkBlock(statement);
        return;
      case 'ExpressionStatement':
        this.inferExpressionType(statement.expression);
        return;
      default:
        return;
    }
  }

  checkVariableDeclaration(statement) {
    const declared = statement.declaredType ? this.typeToString(statement.declaredType) : null;
    const inferred = statement.initializer ? this.inferExpressionType(statement.initializer) : 'any';
    const finalType = declared || inferred;

    if (declared && statement.initializer && !this.isAssignable(declared, inferred)) {
      throw new WalterTypeError(
        `No se puede asignar ${inferred} a ${declared} en ${statement.name}`,
        statement.line,
        statement.column
      );
    }

    this.currentScope.define(statement.name, {
      kind: 'variable',
      mutable: statement.kind !== 'const',
      type: finalType,
    });
  }

  checkFunctionDeclaration(statement) {
    const previousReturn = this.currentFunctionReturn;
    this.currentFunctionReturn = this.typeToString(statement.returnType);

    this.pushScope();
    for (const param of statement.params) {
      this.currentScope.define(param.name, {
        kind: 'variable',
        mutable: true,
        type: this.typeToString(param.type),
      });
    }

    this.checkBlock(statement.body, false);
    this.popScope();

    this.currentFunctionReturn = previousReturn;
  }

  checkClassDeclaration(statement) {
    const classInfo = this.classTable.get(statement.name);
    if (!classInfo) return;

    for (const member of statement.members) {
      if (member.type === 'FieldDeclaration' && member.initializer) {
        const fieldType = this.typeToString(member.fieldType);
        const valueType = this.inferExpressionType(member.initializer);
        if (!this.isAssignable(fieldType, valueType)) {
          throw new WalterTypeError(
            `Campo ${statement.name}.${member.name} espera ${fieldType} y recibe ${valueType}`,
            member.line,
            member.column
          );
        }
      }

      if (member.type === 'MethodDeclaration') {
        const previousReturn = this.currentFunctionReturn;
        this.currentFunctionReturn = this.typeToString(member.returnType);
        this.pushScope();

        this.currentScope.define('this', {
          kind: 'variable',
          mutable: false,
          type: statement.name,
        });

        for (const param of member.params) {
          this.currentScope.define(param.name, {
            kind: 'variable',
            mutable: true,
            type: this.typeToString(param.type),
          });
        }

        this.checkBlock(member.body, false);
        this.popScope();
        this.currentFunctionReturn = previousReturn;
      }
    }
  }

  checkBlock(block, createScope = true) {
    if (createScope) this.pushScope();
    for (const statement of block.body) {
      this.checkStatement(statement);
    }
    if (createScope) this.popScope();
  }

  checkCondition(expr, line, column) {
    const type = this.inferExpressionType(expr);
    if (!this.isAssignable('bool', type) && !this.isAssignable('any', type)) {
      throw new WalterTypeError(
        `Condicion invalida: se esperaba bool y se obtuvo ${type}`,
        line,
        column
      );
    }
  }

  checkReturnStatement(statement) {
    const valueType = statement.argument ? this.inferExpressionType(statement.argument) : 'void';
    if (!this.isAssignable(this.currentFunctionReturn, valueType)) {
      throw new WalterTypeError(
        `Return invalido: se esperaba ${this.currentFunctionReturn} y se obtuvo ${valueType}`,
        statement.line,
        statement.column
      );
    }
  }

  inferExpressionType(expr) {
    switch (expr.type) {
      case 'NumericLiteral':
        return 'number';
      case 'StringLiteral':
        return 'string';
      case 'BooleanLiteral':
        return 'bool';
      case 'NullLiteral':
        return 'null';
      case 'Identifier': {
        const resolved = this.currentScope.resolve(expr.name);
        if (!resolved) {
          throw new WalterTypeError(`Variable no declarada: ${expr.name}`, 0, 0);
        }
        return resolved.type || 'any';
      }
      case 'ThisExpression': {
        const resolved = this.currentScope.resolve('this');
        return resolved ? resolved.type : 'any';
      }
      case 'ArrayExpression': {
        if (expr.elements.length === 0) return 'Array<any>';
        const firstType = this.inferExpressionType(expr.elements[0]);
        for (let i = 1; i < expr.elements.length; i++) {
          const t = this.inferExpressionType(expr.elements[i]);
          if (!this.isAssignable(firstType, t)) return 'Array<any>';
        }
        return `Array<${firstType}>`;
      }
      case 'ObjectExpression':
        return 'object';
      case 'UnaryExpression':
        if (expr.operator === '!') {
          this.checkCondition(expr.argument, 0, 0);
          return 'bool';
        }
        if (expr.operator === '-' || expr.operator === '++' || expr.operator === '--') {
          const t = this.inferExpressionType(expr.argument);
          if (!this.isAssignable('number', t)) {
            throw new WalterTypeError(`Operador ${expr.operator} requiere number`, 0, 0);
          }
          return 'number';
        }
        return 'any';
      case 'BinaryExpression':
        return this.inferBinary(expr);
      case 'AssignmentExpression': {
        const leftType = this.inferExpressionType(expr.left);
        const rightType = this.inferExpressionType(expr.right);
        if (!this.isAssignable(leftType, rightType)) {
          throw new WalterTypeError(`Asignacion incompatible: ${rightType} -> ${leftType}`, 0, 0);
        }
        if (expr.left.type === 'Identifier') {
          const variable = this.currentScope.resolve(expr.left.name);
          if (variable && variable.mutable === false) {
            throw new WalterTypeError(`No se puede reasignar const ${expr.left.name}`, 0, 0);
          }
        }
        return leftType;
      }
      case 'MemberExpression': {
        if (expr.object.type === 'Identifier') {
          const objectInfo = this.currentScope.resolve(expr.object.name);
          if (objectInfo && objectInfo.kind === 'namespace' && !expr.computed && expr.property.type === 'Identifier') {
            const member = objectInfo.members.get(expr.property.name);
            if (member) return member.returns || 'any';
          }

          const objectType = objectInfo ? objectInfo.type : null;
          const classInfo = objectType ? this.classTable.get(objectType) : null;
          if (classInfo && !expr.computed && expr.property.type === 'Identifier') {
            if (classInfo.fields.has(expr.property.name)) return classInfo.fields.get(expr.property.name);
            if (classInfo.methods.has(expr.property.name)) return 'function';
          }
        }
        return 'any';
      }
      case 'CallExpression':
        return this.inferCall(expr);
      case 'NewExpression': {
        if (expr.callee.type === 'Identifier') {
          return expr.callee.name;
        }
        return 'any';
      }
      default:
        return 'any';
    }
  }

  inferCall(expr) {
    if (expr.callee.type === 'Identifier') {
      const symbol = this.currentScope.resolve(expr.callee.name);
      if (!symbol) throw new WalterTypeError(`Funcion no declarada: ${expr.callee.name}`, 0, 0);
      if (symbol.kind === 'function') {
        this.checkCallArguments(symbol.params || [], expr.args);
        return symbol.returns || 'any';
      }
      return 'any';
    }

    if (expr.callee.type === 'MemberExpression') {
      const info = this.resolveMemberCallable(expr.callee);
      if (info) {
        this.checkCallArguments(info.params || [], expr.args);
        return info.returns || 'any';
      }
    }

    for (const arg of expr.args) this.inferExpressionType(arg);
    return 'any';
  }

  resolveMemberCallable(memberExpr) {
    if (memberExpr.object.type === 'Identifier' && !memberExpr.computed && memberExpr.property.type === 'Identifier') {
      const root = this.currentScope.resolve(memberExpr.object.name);
      if (root && root.kind === 'namespace') {
        return root.members.get(memberExpr.property.name) || null;
      }

      const classInfo = root ? this.classTable.get(root.type) : null;
      if (classInfo) {
        return classInfo.methods.get(memberExpr.property.name) || null;
      }
    }

    if (memberExpr.object.type === 'ThisExpression' && !memberExpr.computed && memberExpr.property.type === 'Identifier') {
      const self = this.currentScope.resolve('this');
      const classInfo = self ? this.classTable.get(self.type) : null;
      if (classInfo) return classInfo.methods.get(memberExpr.property.name) || null;
    }

    return null;
  }

  checkCallArguments(expected, given) {
    if (expected.length > given.length) {
      throw new WalterTypeError(
        `Argumentos insuficientes: esperados ${expected.length}, recibidos ${given.length}`,
        0,
        0
      );
    }

    for (let i = 0; i < Math.min(expected.length, given.length); i++) {
      const expectedType = this.normalizeTypeName(expected[i]);
      const givenType = this.inferExpressionType(given[i]);
      if (!this.isAssignable(expectedType, givenType)) {
        throw new WalterTypeError(
          `Argumento ${i + 1} incompatible: se esperaba ${expectedType} y se obtuvo ${givenType}`,
          0,
          0
        );
      }
    }
  }

  inferBinary(expr) {
    const left = this.inferExpressionType(expr.left);
    const right = this.inferExpressionType(expr.right);

    if (['+', '-', '*', '/', '%'].includes(expr.operator)) {
      if (expr.operator === '+') {
        if (left === 'string' || right === 'string') return 'string';
      }

      if (!this.isAssignable('number', left) || !this.isAssignable('number', right)) {
        throw new WalterTypeError(`Operacion ${expr.operator} requiere numeros`, 0, 0);
      }
      return 'number';
    }

    if (['<', '>', '<=', '>='].includes(expr.operator)) {
      if (!this.isAssignable('number', left) || !this.isAssignable('number', right)) {
        throw new WalterTypeError(`Comparacion ${expr.operator} requiere numeros`, 0, 0);
      }
      return 'bool';
    }

    if (expr.operator === '==' || expr.operator === '!=') {
      throw new WalterTypeError(
        `Walter Script no permite ${expr.operator}. Usa comparacion estricta (=== o !==).`,
        0,
        0
      );
    }

    if (['===', '!=='].includes(expr.operator)) {
      return 'bool';
    }

    if (['&&', '||'].includes(expr.operator)) {
      if (!this.isAssignable('bool', left) || !this.isAssignable('bool', right)) {
        throw new WalterTypeError(`Operacion ${expr.operator} requiere booleanos`, 0, 0);
      }
      return 'bool';
    }

    return 'any';
  }

  isAssignable(targetType, sourceType) {
    const target = this.normalizeTypeName(targetType);
    const source = this.normalizeTypeName(sourceType);

    if (target === 'any' || source === 'any') return true;
    if (target === source) return true;

    if (target === 'number' && (source === 'int' || source === 'float')) return true;
    if (source === 'number' && (target === 'int' || target === 'float')) return true;

    if (source === 'null') {
      return !['number', 'string', 'bool', 'int', 'float', 'void'].includes(target);
    }

    if (target.startsWith('Array<') && source.startsWith('Array<')) {
      const t = target.slice(6, -1);
      const s = source.slice(6, -1);
      return this.isAssignable(t, s);
    }

    if (this.classTable.has(source)) {
      let current = this.classTable.get(source);
      while (current && current.superClass) {
        if (current.superClass === target) return true;
        current = this.classTable.get(current.superClass);
      }
    }

    return false;
  }

  typeToString(typeNode) {
    if (!typeNode) return 'any';
    if (!typeNode.generics || typeNode.generics.length === 0) {
      return this.normalizeTypeName(typeNode.name);
    }
    return `${this.normalizeTypeName(typeNode.name)}<${typeNode.generics
      .map((g) => this.typeToString(g))
      .join(', ')}>`;
  }

  normalizeTypeName(name) {
    if (!name) return 'any';

    const normalized = {
      entero: 'number',
      int: 'number',
      float: 'number',
      numero: 'number',
      texto: 'string',
      string: 'string',
      bool: 'bool',
      boolean: 'bool',
      logico: 'bool',
      nulo: 'null',
      vacio: 'void',
      any: 'any',
      object: 'object',
      array: 'Array',
      element: 'Element',
      elemento: 'Element',
      textnode: 'TextNode',
      void: 'void',
    };

    const key = String(name);
    const lower = key.toLowerCase();
    return normalized[lower] || key;
  }

  pushScope() {
    this.currentScope = new Scope(this.currentScope);
  }

  popScope() {
    this.currentScope = this.currentScope.parent;
  }
}

module.exports = {
  TypeChecker,
};
