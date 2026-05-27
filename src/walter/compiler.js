const { Lexer } = require('./lexer');
const { Parser } = require('./parser');
const { TypeChecker } = require('./type-checker');
const { Generator } = require('./generator');

function compileWalter(source, options = {}) {
  const fileName = options.fileName || '<input>';

  const lexer = new Lexer(source, fileName);
  const tokens = lexer.tokenize();

  const parser = new Parser(tokens, fileName);
  const ast = parser.parseProgram();

  const checker = new TypeChecker(fileName);
  checker.check(ast);

  const generator = new Generator();
  const code = generator.generate(ast);

  return {
    tokens,
    ast,
    code,
  };
}

module.exports = {
  compileWalter,
};
