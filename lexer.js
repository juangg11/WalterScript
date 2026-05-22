const TIPOS = {
    TIPO_ENTERO: 'TIPO_ENTERO',
    TIPO_TEXTO: 'TIPO_TEXTO',
    TIPO_ELEMENTO: 'TIPO_ELEMENTO',
    NUMERO: 'NUMERO',
    CADENA: 'CADENA',
    IDENTIFIER: 'IDENTIFIER',
    ASSIGN: 'ASSIGN',
    SUMA: 'SUMA',
    RESTA: 'RESTA',
    MULTIPLICACION: 'MULTIPLICACION',
    DIVISION: 'DIVISION',
    IGUALDAD: 'IGUALDAD',
    MAYOR_QUE: 'MAYOR_QUE',
    MENOR_QUE: 'MENOR_QUE',
    LOGICO_Y: 'LOGICO_Y',
    LOGICO_O: 'LOGICO_O',
    LPAREN: 'LPAREN',
    RPAREN: 'RPAREN',
    LBRACE: 'LBRACE',
    RBRACE: 'RBRACE',
    PUNTO_Y_COMA: 'PUNTO_Y_COMA',
    COMA: 'COMA',
    INYECTAR: 'INYECTAR',
    CREAR_PARRAFO: 'CREAR_PARRAFO',
    CREAR_BOTON: 'CREAR_BOTON',
    CREAR_CONTENEDOR: 'CREAR_CONTENEDOR',
    CREAR_IMAGEN: 'CREAR_IMAGEN',
    PROPIEDAD_ESTILO: 'PROPIEDAD_ESTILO',
    EVENTO_CLICAR: 'EVENTO_CLICAR',
    CONDICIONAL_SI: 'CONDICIONAL_SI',
    CONDICIONAL_SINO: 'CONDICIONAL_SINO',
    BUCLE_REPETIR: 'BUCLE_REPETIR',
    BUCLE_MIENTRAS: 'BUCLE_MIENTRAS',
    BUCLE_PARA: 'BUCLE_PARA',
    DESDE: 'DESDE',
    HASTA: 'HASTA',
    ALEATORIO: 'ALEATORIO',
    EOF: 'EOF'
};

class Lexer {
    constructor(codigo) {
        this.codigo = codigo;
        this.posicion = 0;
        this.caracterActual = this.codigo[0];
    }

    avanzar() {
        this.posicion++;
        this.caracterActual = this.posicion < this.codigo.length ? this.codigo[this.posicion] : null;
    }

    saltarEspaciosYComentarios() {
        while (this.caracterActual !== null) {
            // Si es un espacio, tabulador o salto de línea, avanzamos
            if (this.caracterActual === ' ' || this.caracterActual === '\t' || this.caracterActual === '\r' || this.caracterActual === '\n') {
                this.avanzar();
            } 
            // Si empieza por '#', ignoramos todo hasta encontrar el final de la línea (\n)
            else if (this.caracterActual === '#') {
                while (this.caracterActual !== null && this.caracterActual !== '\n') {
                    this.avanzar();
                }
            } 
            // Si no es un espacio ni un comentario, dejamos de saltar
            else {
                break;
            }
        }
    }

    leerCadena() {
        this.avanzar();
        let resultado = '';
        while (this.caracterActual !== null && this.caracterActual !== '"') {
            resultado += this.caracterActual;
            this.avanzar();
        }
        this.avanzar();
        return { tipo: TIPOS.CADENA, valor: resultado };
    }

    leerNumero() {
        let resultado = '';
        while (this.caracterActual !== null && /\d/.test(this.caracterActual)) {
            resultado += this.caracterActual;
            this.avanzar();
        }
        return { tipo: TIPOS.NUMERO, valor: Number(resultado) };
    }

    leerIdentificadorOComando() {
        let resultado = '';
        while (this.caracterActual !== null && /[a-zA-Z0-9\.]/.test(this.caracterActual)) {
            resultado += this.caracterActual;
            this.avanzar();
        }

        // 1. COMPROBACIONES DE PALABRAS EXACTAS (Prioridad máxima)
        if (resultado === 'repetir') return { tipo: TIPOS.BUCLE_REPETIR, valor: 'repetir' };
        if (resultado === 'mientras') return { tipo: TIPOS.BUCLE_MIENTRAS, valor: 'mientras' };
        if (resultado === 'para') return { tipo: TIPOS.BUCLE_PARA, valor: 'para' };
        if (resultado === 'desde') return { tipo: TIPOS.DESDE, valor: 'desde' };
        if (resultado === 'hasta') return { tipo: TIPOS.HASTA, valor: 'hasta' };
        if (resultado === 'si') return { tipo: TIPOS.CONDICIONAL_SI, valor: 'si' };
        if (resultado === 'sino') return { tipo: TIPOS.CONDICIONAL_SINO, valor: 'sino' };
        if (resultado === 'entero') return { tipo: TIPOS.TIPO_ENTERO, valor: 'entero' };
        if (resultado === 'texto') return { tipo: TIPOS.TIPO_TEXTO, valor: 'texto' };
        if (resultado === 'elemento') return { tipo: TIPOS.TIPO_ELEMENTO, valor: 'elemento' };
        if (resultado === 'crear.parrafo') return { tipo: TIPOS.CREAR_PARRAFO, valor: 'crear.parrafo' };
        if (resultado === 'crear.boton') return { tipo: TIPOS.CREAR_BOTON, valor: 'crear.boton' };
        if (resultado === 'crear.contenedor') return { tipo: TIPOS.CREAR_CONTENEDOR, valor: 'crear.contenedor' };
        if (resultado === 'crear.imagen') return { tipo: TIPOS.CREAR_IMAGEN, valor: 'crear.imagen' };
        if (resultado === 'matematica.aleatorio') return { tipo: TIPOS.ALEATORIO, valor: 'matematica.aleatorio' };

        // 2. COMPROBACIONES DE SUFIJOS (Acciones del DOM)
        if (resultado.endsWith('.alClicar')) return { tipo: TIPOS.EVENTO_CLICAR, valor: resultado.split('.')[0] };
        if (resultado.endsWith('.estilo')) return { tipo: TIPOS.PROPIEDAD_ESTILO, valor: resultado.split('.')[0] };

        // 3. VARIABLE ESTÁNDAR
        return { tipo: TIPOS.IDENTIFIER, valor: resultado };
    }

    obtenerSiguienteToken() {
        while (this.caracterActual !== null) {
            this.saltarEspaciosYComentarios();
            if (this.caracterActual === null) break;

            if (this.caracterActual === '"') return this.leerCadena();
            if (/\d/.test(this.caracterActual)) return this.leerNumero();
            if (/[a-zA-Z]/.test(this.caracterActual)) return this.leerIdentificadorOComando();

            if (this.caracterActual === ';') { this.avanzar(); return { tipo: TIPOS.PUNTO_Y_COMA, valor: ';' }; }
            if (this.caracterActual === ',') { this.avanzar(); return { tipo: TIPOS.COMA, valor: ',' }; }
            if (this.caracterActual === '+') { this.avanzar(); return { tipo: TIPOS.SUMA, valor: '+' }; }
            if (this.caracterActual === '-') { this.avanzar(); return { tipo: TIPOS.RESTA, valor: '-' }; }
            if (this.caracterActual === '*') { this.avanzar(); return { tipo: TIPOS.MULTIPLICACION, valor: '*' }; }
            if (this.caracterActual === '/') { this.avanzar(); return { tipo: TIPOS.DIVISION, valor: '/' }; }
            if (this.caracterActual === '>') { this.avanzar(); return { tipo: TIPOS.MAYOR_QUE, valor: '>' }; }
            
            if (this.caracterActual === '&') {
                this.avanzar();
                if (this.caracterActual === '&') { this.avanzar(); return { tipo: TIPOS.LOGICO_Y, valor: '&&' }; }
                throw new Error(`Operador incompleto. Se esperaba '&&'`);
            }
            if (this.caracterActual === '|') {
                this.avanzar();
                if (this.caracterActual === '|') { this.avanzar(); return { tipo: TIPOS.LOGICO_O, valor: '||' }; }
                throw new Error(`Operador incompleto. Se esperaba '||'`);
            }

            if (this.caracterActual === '<') {
                this.avanzar();
                if (this.caracterActual === '-') { this.avanzar(); return { tipo: TIPOS.INYECTAR, valor: '<-' }; }
                return { tipo: TIPOS.MENOR_QUE, valor: '<' };
            }
            if (this.caracterActual === '=') {
                this.avanzar();
                if (this.caracterActual === '=') { this.avanzar(); return { tipo: TIPOS.IGUALDAD, valor: '===' }; }
                return { tipo: TIPOS.ASSIGN, valor: '=' };
            }
            if (this.caracterActual === '(') { this.avanzar(); return { tipo: TIPOS.LPAREN, valor: '(' }; }
            if (this.caracterActual === ')') { this.avanzar(); return { tipo: TIPOS.RPAREN, valor: ')' }; }
            if (this.caracterActual === '{') { this.avanzar(); return { tipo: TIPOS.LBRACE, valor: '{' }; }
            if (this.caracterActual === '}') { this.avanzar(); return { tipo: TIPOS.RBRACE, valor: '}' }; }

            throw new Error(`Carácter inesperado en WalterScript: "${this.caracterActual}"`);
        }
        return { tipo: TIPOS.EOF, valor: null };
    }
}

module.exports = { Lexer, TIPOS };