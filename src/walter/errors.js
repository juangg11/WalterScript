class WalterError extends Error {
  constructor(message, line = 0, column = 0) {
    super(message);
    this.name = this.constructor.name;
    this.line = line;
    this.column = column;
  }

  toString() {
    if (!this.line || !this.column) {
      return `${this.name}: ${this.message}`;
    }
    return `${this.name} (${this.line}:${this.column}): ${this.message}`;
  }
}

class WalterSyntaxError extends WalterError {}
class WalterTypeError extends WalterError {}

module.exports = {
  WalterError,
  WalterSyntaxError,
  WalterTypeError,
};
