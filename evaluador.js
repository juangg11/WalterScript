class Evaluador {
    constructor() {
        this.memoria = {}; 
    }

    evaluar(nodo) {
        if (!nodo) return 0;

        if (nodo.tipo === 'NumeroLiteral') {
            return nodo.valor;
        }

        if (nodo.tipo === 'AsignacionVariable') {
            const valorCalculado = this.evaluar(nodo.valor);
            this.memoria[nodo.nombre] = valorCalculado;
            return valorCalculado;
        }

        if (nodo.tipo === 'VariableLiteral') {
            if (nodo.nombre in this.memoria) {
                return this.memoria[nodo.nombre];
            }
            throw new Error(`Error en tiempo de ejecución: La variable "${nodo.nombre}" no está definida.`);
        }

        if (nodo.tipo === 'OperacionBinaria') {
            const valorIzquierdo = this.evaluar(nodo.izquierda);
            const valorDerecho = this.evaluar(nodo.derecha);

            if (nodo.operador === '+') return valorIzquierdo + valorDerecho;
            if (nodo.operador === '-') return valorIzquierdo - valorDerecho;
        }

        throw new Error(`Tipo de nodo desconocido: ${nodo.tipo}`);
    }
}

module.exports = { Evaluador };