const { Lexer, TIPOS } = require('./lexer');

class Parser {
    constructor(lexer) {
        this.lexer = lexer;
        this.tokenActual = this.lexer.obtenerSiguienteToken();
    }

    consumir(tipoToken) {
        if (this.tokenActual.tipo === tipoToken) {
            this.tokenActual = this.lexer.obtenerSiguienteToken();
        } else {
            throw new Error(`Error de sintaxis: Se esperaba ${tipoToken} pero se obtuvo ${this.tokenActual.tipo}`);
        }
    }

    factor() {
        const token = this.tokenActual;
        
        if (token.tipo === TIPOS.NUMERO) {
            this.consumir(TIPOS.NUMERO);
            return { tipo: 'NumeroLiteral', valor: token.valor };
        }
        if (token.tipo === TIPOS.CADENA) {
            this.consumir(TIPOS.CADENA);
            return { tipo: 'TextoLiteral', valor: token.valor };
        }
        if (token.tipo === TIPOS.IDENTIFIER) {
            this.consumir(TIPOS.IDENTIFIER);
            return { tipo: 'VariableLiteral', nombre: token.valor };
        }
        
        if (token.tipo === TIPOS.ALEATORIO) {
            this.consumir(TIPOS.ALEATORIO);
            this.consumir(TIPOS.LPAREN);
            const minNodo = this.expresion();
            this.consumir(TIPOS.COMA);
            const maxNodo = this.expresion();
            this.consumir(TIPOS.RPAREN);
            return { tipo: 'FuncionAleatorio', minimo: minNodo, maximo: maxNodo };
        }
        
        if (token.tipo === TIPOS.CREAR_PARRAFO || token.tipo === TIPOS.CREAR_BOTON || token.tipo === TIPOS.CREAR_CONTENEDOR || token.tipo === TIPOS.CREAR_IMAGEN) {
            const tipoComando = token.tipo;
            this.consumir(tipoComando);
            this.consumir(TIPOS.LPAREN);
            const argumentoNodo = this.expresion();
            this.consumir(TIPOS.RPAREN);
            
            let etiqueta = 'p';
            if (tipoComando === TIPOS.CREAR_BOTON) etiqueta = 'button';
            if (tipoComando === TIPOS.CREAR_CONTENEDOR) etiqueta = 'div';
            if (tipoComando === TIPOS.CREAR_IMAGEN) etiqueta = 'img';
            
            return { tipo: 'CrearElemento', etiqueta: etiqueta, argumento: argumentoNodo };
        }

        throw new Error(`Token inesperado en Parser: ${token.tipo}`);
    }

    termino() {
        let nodoIzquierdo = this.factor();
        while (this.tokenActual.tipo === TIPOS.MULTIPLICACION || this.tokenActual.tipo === TIPOS.DIVISION) {
            const operador = this.tokenActual.valor;
            this.consumir(this.tokenActual.tipo);
            const nodoDerecho = this.factor();
            nodoIzquierdo = {
                tipo: 'OperacionBinaria',
                operador: operador,
                izquierda: nodoIzquierdo,
                derecha: nodoDerecho
            };
        }
        return nodoIzquierdo;
    }

    expresion() {
        let nodoIzquierdo = this.termino();
        while (
            this.tokenActual.tipo === TIPOS.SUMA || 
            this.tokenActual.tipo === TIPOS.RESTA || 
            this.tokenActual.tipo === TIPOS.IGUALDAD ||
            this.tokenActual.tipo === TIPOS.MAYOR_QUE ||
            this.tokenActual.tipo === TIPOS.MENOR_QUE ||
            this.tokenActual.tipo === TIPOS.LOGICO_Y ||
            this.tokenActual.tipo === TIPOS.LOGICO_O
        ) {
            const operador = this.tokenActual.valor;
            this.consumir(this.tokenActual.tipo);
            const nodoDerecho = this.termino();
            nodoIzquierdo = {
                tipo: 'OperacionBinaria',
                operador: operador,
                izquierda: nodoIzquierdo,
                derecha: nodoDerecho
            };
        }
        return nodoIzquierdo;
    }

    parsear() {
        const token = this.tokenActual;

        if (token.tipo === TIPOS.RBRACE) {
            this.consumir(TIPOS.RBRACE);
            return { tipo: 'FinBloque' };
        }

        if (token.tipo === TIPOS.BUCLE_REPETIR) {
            this.consumir(TIPOS.BUCLE_REPETIR);
            const vecesNodo = this.factor();
            this.consumir(TIPOS.LBRACE);
            return { tipo: 'InicioRepetir', veces: vecesNodo.valor };
        }

        if (token.tipo === TIPOS.BUCLE_MIENTRAS) {
            this.consumir(TIPOS.BUCLE_MIENTRAS);
            this.consumir(TIPOS.LPAREN);
            const condicionNodo = this.expresion();
            this.consumir(TIPOS.RPAREN);
            this.consumir(TIPOS.LBRACE);
            return { tipo: 'InicioMientras', condicion: condicionNodo };
        }

        if (token.tipo === TIPOS.BUCLE_PARA) {
            this.consumir(TIPOS.BUCLE_PARA);
            const nombreVar = this.tokenActual.valor;
            this.consumir(TIPOS.IDENTIFIER);
            this.consumir(TIPOS.DESDE);
            const inicioNodo = this.expresion();
            this.consumir(TIPOS.HASTA);
            const finNodo = this.expresion();
            this.consumir(TIPOS.LBRACE);
            return { tipo: 'InicioPara', variable: nombreVar, inicio: inicioNodo, fin: finNodo };
        }

        if (token.tipo === TIPOS.CONDICIONAL_SI) {
            this.consumir(TIPOS.CONDICIONAL_SI);
            this.consumir(TIPOS.LPAREN);
            const condicionNodo = this.expresion();
            this.consumir(TIPOS.RPAREN);
            this.consumir(TIPOS.LBRACE);
            return { tipo: 'InicioSi', condicion: condicionNodo };
        }

        if (token.tipo === TIPOS.CONDICIONAL_SINO) {
            this.consumir(TIPOS.CONDICIONAL_SINO);
            this.consumir(TIPOS.LBRACE);
            return { tipo: 'InicioSino' };
        }

        if (token.tipo === TIPOS.TIPO_ENTERO || token.tipo === TIPOS.TIPO_TEXTO || token.tipo === TIPOS.TIPO_ELEMENTO) {
            const tipoDatoEsperado = token.valor;
            this.consumir(token.tipo);
            const nombreVar = this.tokenActual.valor;
            this.consumir(TIPOS.IDENTIFIER);
            this.consumir(TIPOS.ASSIGN);
            const nodoValor = this.expresion();
            this.consumir(TIPOS.PUNTO_Y_COMA);
            return { tipo: 'DeclaracionTipada', tipoDato: tipoDatoEsperado, nombre: nombreVar, valor: nodoValor };
        }

        if (token.tipo === TIPOS.PROPIEDAD_ESTILO) {
            const nombreVar = token.valor;
            this.consumir(TIPOS.PROPIEDAD_ESTILO);
            this.consumir(TIPOS.ASSIGN);
            const nodoValor = this.expresion();
            this.consumir(TIPOS.PUNTO_Y_COMA);
            return { tipo: 'ModificarEstilo', nombre: nombreVar, valor: nodoValor };
        }

        if (token.tipo === TIPOS.EVENTO_CLICAR) {
            const nombreVar = token.valor;
            this.consumir(TIPOS.EVENTO_CLICAR);
            this.consumir(TIPOS.LBRACE);
            return { tipo: 'InicioEventoClicar', nombre: nombreVar };
        }

        if (token.tipo === TIPOS.IDENTIFIER) {
            const nombreVar = token.valor;
            this.consumir(TIPOS.IDENTIFIER);
            
            if (this.tokenActual.tipo === TIPOS.INYECTAR) {
                this.consumir(TIPOS.INYECTAR);
                const elementoHijo = this.tokenActual.valor;
                this.consumir(TIPOS.IDENTIFIER);
                this.consumir(TIPOS.PUNTO_Y_COMA);
                return { tipo: 'InyeccionDOM', padre: nombreVar, hijo: elementoHijo };
            }
            
            if (this.tokenActual.tipo === TIPOS.ASSIGN) {
                this.consumir(TIPOS.ASSIGN);
                const nodoValor = this.expresion();
                this.consumir(TIPOS.PUNTO_Y_COMA);
                return { tipo: 'MutacionVariable', nombre: nombreVar, valor: nodoValor };
            }
            
            throw new Error(`Identificador inesperado: "${nombreVar}"`);
        }

        throw new Error(`Línea inválida en WalterScript: No es una declaración ni una acción válida.`);
    }
}

module.exports = { Parser };