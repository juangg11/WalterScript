class Generador {
    compilarNodo(nodo) {
        if (!nodo) return '';
        if (nodo.tipo === 'NumeroLiteral') return nodo.valor;
        if (nodo.tipo === 'TextoLiteral') return `"${nodo.valor}"`;
        if (nodo.tipo === 'VariableLiteral') return nodo.nombre;
        
        if (nodo.tipo === 'OperacionBinaria') {
            return `${this.compilarNodo(nodo.izquierda)} ${nodo.operador} ${this.compilarNodo(nodo.derecha)}`;
        }

        if (nodo.tipo === 'FuncionAleatorio') {
            const min = this.compilarNodo(nodo.minimo);
            const max = this.compilarNodo(nodo.maximo);
            return `(Math.floor(Math.random() * (${max} - ${min} + 1)) + ${min})`;
        }

        if (nodo.tipo === 'CrearElemento') {
            const argSrc = this.compilarNodo(nodo.argumento);
            if (nodo.etiqueta === 'img') {
                return `(() => { const el = document.createElement("img"); el.src = ${argSrc}; return el; })()`;
            }
            return `(() => { const el = document.createElement("${nodo.etiqueta}"); el.innerText = ${argSrc}; return el; })()`;
        }

        if (nodo.tipo === 'DeclaracionTipada') {
            return `let ${nodo.nombre} = ${this.compilarNodo(nodo.valor)};`;
        }

        if (nodo.tipo === 'MutacionVariable') {
            return `${nodo.nombre} = ${this.compilarNodo(nodo.valor)};`;
        }

        if (nodo.tipo === 'ModificarEstilo') {
            return `${nodo.nombre}.style.cssText = ${this.compilarNodo(nodo.valor)};`;
        }

        if (nodo.tipo === 'InicioEventoClicar') {
            return `${nodo.nombre}.addEventListener('click', () => {`;
        }

        if (nodo.tipo === 'InicioSi') {
            return `if (${this.compilarNodo(nodo.condicion)}) {`;
        }

        if (nodo.tipo === 'InicioSino') {
            return `else {`;
        }

        if (nodo.tipo === 'InicioRepetir') {
            const idBucle = Math.floor(Math.random() * 1000);
            return `for (let i_${idBucle} = 0; i_${idBucle} < ${nodo.veces}; i_${idBucle}++) {`;
        }

        if (nodo.tipo === 'InicioMientras') {
            return `while (${this.compilarNodo(nodo.condicion)}) {`;
        }

        if (nodo.tipo === 'InicioPara') {
            const start = this.compilarNodo(nodo.inicio);
            const end = this.compilarNodo(nodo.fin);
            return `for (let ${nodo.variable} = ${start}; ${nodo.variable} <= ${end}; ${nodo.variable}++) {`;
        }

        if (nodo.tipo === 'InyeccionDOM') {
            if (nodo.padre === 'pantalla' || nodo.padre === 'body') {
                return `document.body.appendChild(${nodo.hijo});`;
            }
            return `${nodo.padre}.appendChild(${nodo.hijo});`;
        }

        if (nodo.tipo === 'FinBloque') {
            return `}`;
        }
    }

    generar(astLíneas) {
        let abrirEventos = 0;
        let abrirBuclesOCondicionales = 0;
        
        const lineasJS = astLíneas.map(nodo => {
            if (nodo.tipo === 'InicioEventoClicar') abrirEventos++;
            if (nodo.tipo === 'InicioRepetir' || nodo.tipo === 'InicioSi' || nodo.tipo === 'InicioSino' || nodo.tipo === 'InicioMientras' || nodo.tipo === 'InicioPara') abrirBuclesOCondicionales++;
            
            if (nodo.tipo === 'FinBloque') {
                if (abrirBuclesOCondicionales > 0) {
                    abrirBuclesOCondicionales--;
                    return '}'; 
                } else if (abrirEventos > 0) {
                    abrirEventos--;
                    return '});'; 
                }
                return '}';
            }
            return this.compilarNodo(nodo);
        });

        return lineasJS.join('\n');
    }
}

module.exports = { Generador };