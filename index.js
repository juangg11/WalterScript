const path = require('path');
const fs = require('fs');
const { compileWalter } = require('./src/walter/compiler');
const { WalterError } = require('./src/walter/errors');

const inputArg = process.argv[2] || 'programa.walter';
const outputArg = process.argv[3] || 'resultado.js';

try {
  const inputPath = path.resolve(__dirname, inputArg);
  const outputPath = path.resolve(__dirname, outputArg);

  if (!fs.existsSync(inputPath)) {
    throw new Error(`No existe el archivo ${inputPath}`);
  }

  const source = fs.readFileSync(inputPath, 'utf8');
  const compiled = compileWalter(source, { fileName: inputPath });
  fs.writeFileSync(outputPath, compiled.code, 'utf8');

  console.log(`Compilado: ${inputPath}`);
  console.log(`Generado: ${outputPath}`);
} catch (error) {
  if (error instanceof WalterError) {
    console.error(error.toString());
  } else {
    console.error(`Error: ${error.message}`);
  }
  process.exit(1);
}
