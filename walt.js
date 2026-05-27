#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { compileWalter } = require('./src/walter/compiler');
const { WalterError } = require('./src/walter/errors');

function printHelp() {
  console.log('Walter Script Compiler');
  console.log('');
  console.log('Uso:');
  console.log('  node walt.js build <entrada.walter> [-o salida.js]');
  console.log('  node walt.js check <entrada.walter>');
  console.log('');
  console.log('Opciones:');
  console.log('  -o, --out     Archivo destino para build (por defecto: <nombre>.js)');
}

function parseArgs(argv) {
  const args = [...argv];
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    return { help: true };
  }

  const command = args.shift();
  const input = args.shift();
  let output = null;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '-o' || arg === '--out') {
      output = args[i + 1];
      i += 1;
    }
  }

  return { command, input, output };
}

function ensureWalterFile(filePath) {
  if (!filePath || !filePath.endsWith('.walter')) {
    throw new Error('El archivo de entrada debe tener extension .walter');
  }
}

function resolveOutput(inputPath, givenOutput) {
  if (givenOutput) return path.resolve(process.cwd(), givenOutput);
  const dir = path.dirname(inputPath);
  const name = path.basename(inputPath, '.walter');
  return path.join(dir, `${name}.js`);
}

function main() {
  const parsed = parseArgs(process.argv.slice(2));

  if (parsed.help) {
    printHelp();
    return;
  }

  const command = parsed.command || 'build';
  const inputArg = parsed.input;

  if (!inputArg) {
    printHelp();
    process.exitCode = 1;
    return;
  }

  ensureWalterFile(inputArg);
  const inputPath = path.resolve(process.cwd(), inputArg);

  if (!fs.existsSync(inputPath)) {
    throw new Error(`No existe el archivo: ${inputPath}`);
  }

  const source = fs.readFileSync(inputPath, 'utf8');
  const result = compileWalter(source, { fileName: inputPath });

  if (command === 'check') {
    console.log(`OK: ${inputPath}`);
    return;
  }

  if (command !== 'build') {
    throw new Error(`Comando desconocido: ${command}`);
  }

  const outputPath = resolveOutput(inputPath, parsed.output);
  fs.writeFileSync(outputPath, result.code, 'utf8');
  console.log(`Compilado: ${inputPath}`);
  console.log(`Generado: ${outputPath}`);
}

try {
  main();
} catch (error) {
  if (error instanceof WalterError) {
    console.error(error.toString());
  } else {
    console.error(`Error: ${error.message}`);
  }
  process.exitCode = 1;
}
