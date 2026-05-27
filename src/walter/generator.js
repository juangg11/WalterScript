const { runtimeSource } = require('./runtime');

class Generator {
  generate(program) {
    const importStatements = [];
    const bodyStatements = [];
    for (const statement of program.body) {
      if (statement.type === 'ImportDefault' || statement.type === 'ImportNamed') {
        importStatements.push(statement);
      } else {
        bodyStatements.push(statement);
      }
    }

    const lines = [];
    for (const statement of importStatements) {
      lines.push(this.generateStatement(statement, 0));
    }
    if (importStatements.length > 0) lines.push('');
    lines.push('"use strict";');
    lines.push('');
    lines.push(runtimeSource.trimEnd());
    lines.push('');

    for (const statement of bodyStatements) {
      lines.push(this.generateStatement(statement, 0));
    }

    return lines.filter((line) => line != null).join('\n');
  }

  generateStatement(statement, level) {
    const indent = this.indent(level);

    switch (statement.type) {
      case 'ImportDefault':
        return `${indent}import ${statement.local} from ${JSON.stringify(statement.source)};`;
      case 'ImportNamed': {
        const specifiers = statement.specifiers
          .map((s) => (s.imported === s.local ? s.imported : `${s.imported} as ${s.local}`))
          .join(', ');
        return `${indent}import { ${specifiers} } from ${JSON.stringify(statement.source)};`;
      }
      case 'ExportStatement': {
        const generated = this.generateStatement(statement.declaration, level);
        if (!generated) return null;
        return generated.replace(indent, `${indent}export `);
      }
      case 'VariableDeclaration': {
        const init = statement.initializer ? ` = ${this.generateExpression(statement.initializer)}` : '';
        return `${indent}${statement.kind} ${statement.name}${init};`;
      }
      case 'FunctionDeclaration':
        return this.generateFunction(statement, level, false);
      case 'ClassDeclaration':
        return this.generateClass(statement, level);
      case 'IfStatement':
        return this.generateIf(statement, level);
      case 'WhileStatement':
        return `${indent}while (${this.generateExpression(statement.test)}) ${this.generateBlock(statement.body, level)}`;
      case 'ForStatement': {
        const init = statement.init
          ? statement.init.type === 'VariableDeclaration'
            ? this.generateForVariable(statement.init)
            : this.generateExpression(statement.init)
          : '';
        const test = statement.test ? this.generateExpression(statement.test) : '';
        const update = statement.update ? this.generateExpression(statement.update) : '';
        return `${indent}for (${init}; ${test}; ${update}) ${this.generateBlock(statement.body, level)}`;
      }
      case 'ReturnStatement': {
        if (!statement.argument) return `${indent}return;`;
        return `${indent}return ${this.generateExpression(statement.argument)};`;
      }
      case 'BlockStatement':
        return `${indent}${this.generateBlock(statement, level)}`;
      case 'ExpressionStatement':
        return `${indent}${this.generateExpression(statement.expression)};`;
      default:
        return null;
    }
  }

  generateFunction(statement, level, isMethod) {
    const indent = this.indent(level);
    const params = statement.params.map((p) => p.name).join(', ');
    const header = isMethod
      ? `${statement.name}(${params}) `
      : `function ${statement.name}(${params}) `;
    return `${indent}${header}${this.generateBlock(statement.body, level)}`;
  }

  generateClass(statement, level) {
    const indent = this.indent(level);
    const ext = statement.superClass ? ` extends ${statement.superClass}` : '';
    const lines = [`${indent}class ${statement.name}${ext} {`];

    for (const member of statement.members) {
      if (member.type === 'FieldDeclaration') {
        const init = member.initializer ? ` = ${this.generateExpression(member.initializer)}` : '';
        lines.push(`${this.indent(level + 1)}${member.name}${init};`);
      }

      if (member.type === 'MethodDeclaration') {
        const methodName = member.name === 'init' ? 'constructor' : member.name;
        const params = member.params.map((p) => p.name).join(', ');
        lines.push(`${this.indent(level + 1)}${methodName}(${params}) ${this.generateBlock(member.body, level + 1)}`);
      }
    }

    lines.push(`${indent}}`);
    return lines.join('\n');
  }

  generateIf(statement, level) {
    const indent = this.indent(level);
    let output = `${indent}if (${this.generateExpression(statement.test)}) ${this.generateBlock(statement.consequent, level)}`;

    if (statement.alternate) {
      if (
        statement.alternate.type === 'BlockStatement' &&
        statement.alternate.body.length === 1 &&
        statement.alternate.body[0].type === 'IfStatement'
      ) {
        output += ` else ${this.generateIf(statement.alternate.body[0], 0).trimStart()}`;
      } else {
        output += ` else ${this.generateBlock(statement.alternate, level)}`;
      }
    }

    return output;
  }

  generateBlock(block, level) {
    const lines = ['{'];
    for (const statement of block.body) {
      lines.push(this.generateStatement(statement, level + 1));
    }
    lines.push(`${this.indent(level)}}`);
    return lines.join('\n');
  }

  generateForVariable(statement) {
    const init = statement.initializer ? ` = ${this.generateExpression(statement.initializer)}` : '';
    return `${statement.kind} ${statement.name}${init}`;
  }

  generateExpression(expr) {
    switch (expr.type) {
      case 'NumericLiteral':
        return String(expr.value);
      case 'StringLiteral':
        return JSON.stringify(expr.value);
      case 'BooleanLiteral':
        return expr.value ? 'true' : 'false';
      case 'NullLiteral':
        return 'null';
      case 'Identifier':
        return expr.name;
      case 'ThisExpression':
        return 'this';
      case 'ArrayExpression':
        return `[${expr.elements.map((item) => this.generateExpression(item)).join(', ')}]`;
      case 'ObjectExpression':
        return `{ ${expr.properties
          .map((property) => `${this.generateObjectKey(property.key)}: ${this.generateExpression(property.value)}`)
          .join(', ')} }`;
      case 'UnaryExpression': {
        if (expr.prefix === false) {
          return `${this.generateExpression(expr.argument)}${expr.operator}`;
        }
        return `${expr.operator}${this.generateExpression(expr.argument)}`;
      }
      case 'BinaryExpression': {
        const operator = expr.operator === '==' ? '===' : expr.operator === '!=' ? '!==' : expr.operator;
        return `(${this.generateExpression(expr.left)} ${operator} ${this.generateExpression(expr.right)})`;
      }
      case 'AssignmentExpression':
        return `${this.generateExpression(expr.left)} ${expr.operator} ${this.generateExpression(expr.right)}`;
      case 'MemberExpression': {
        if (expr.computed) {
          return `${this.generateExpression(expr.object)}[${this.generateExpression(expr.property)}]`;
        }
        return `${this.generateExpression(expr.object)}.${this.generateExpression(expr.property)}`;
      }
      case 'CallExpression':
        return `${this.generateExpression(expr.callee)}(${expr.args.map((arg) => this.generateExpression(arg)).join(', ')})`;
      case 'NewExpression':
        if (expr.callee.type === 'CallExpression') {
          return `new ${this.generateExpression(expr.callee.callee)}(${expr.callee.args
            .map((arg) => this.generateExpression(arg))
            .join(', ')})`;
        }
        return `new ${this.generateExpression(expr.callee)}(${(expr.args || [])
          .map((arg) => this.generateExpression(arg))
          .join(', ')})`;
      default:
        return 'undefined';
    }
  }

  generateObjectKey(key) {
    if (key.type === 'Identifier') return key.name;
    if (key.type === 'NumericLiteral') return String(key.value);
    return JSON.stringify(key.value);
  }

  indent(level) {
    return '  '.repeat(level);
  }
}

module.exports = {
  Generator,
};
