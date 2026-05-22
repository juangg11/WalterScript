const fs = require('fs');
const path = require('path');
const { Lexer, TIPOS } = require('./lexer');
const { Parser } = require('./parser');
const { Generador } = require('./generador');

console.log("=== COMPILADOR WALTERSCRIPT ===");

// Tomar el archivo de los argumentos (ej: node index.js mega_test.walter)
const archivoOrigen = process.argv[2] || 'mega_test.walter';
const rutaArchivo = path.join(__dirname, archivoOrigen);

if (!fs.existsSync(rutaArchivo)) {
    console.error(`❌ El archivo "${archivoOrigen}" no existe.`);
    process.exit(1);
}

try {
    // 1. Leer TODO el código del tirón, no línea por línea
    const codigoCompleto = fs.readFileSync(rutaArchivo, 'utf-8');

    // 2. Inicializar el Lexer con todo el bloque
    const lexer = new Lexer(codigoCompleto);
    const parser = new Parser(lexer);
    const generador = new Generador();

    let astLineas = [];

    // 3. Parsear de forma continua hasta llegar al final del archivo (EOF)
    while (parser.tokenActual.tipo !== TIPOS.EOF) {
        // Ignorar comentarios o líneas completamente vacías si el lexer las encuentra
        if (parser.tokenActual.tipo === TIPOS.PUNTO_Y_COMA) {
            parser.consumir(TIPOS.PUNTO_Y_COMA);
            continue;
        }
        
        const nodo = parser.parsear();
        if (nodo) {
            astLineas.push(nodo);
        }
    }

    // 4. Pasar el árbol completo al generador
    const codigoJS = generador.generar(astLineas);

    // 5. Guardar el resultado sedoso
    const rutaDestino = path.join(__dirname, 'resultado.js');
    fs.writeFileSync(rutaDestino, codigoJS, 'utf-8');

    console.log("\n🚀 ¡COMPILACIÓN COMPLETADA CON ÉXITO!");
    console.log("👉 Archivo generado: resultado.js\n");

} catch (error) {
    console.error(`\n❌ ¡FALLO DE COMPILACIÓN!`);
    console.error(`Detalle: ${error.message}`);
    process.exit(1);
}