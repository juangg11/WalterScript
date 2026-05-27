# Walter Script

Walter Script es un lenguaje tipado que compila a JavaScript moderno para navegador.

Objetivos:
- Sintaxis ordenada (inspirada en Java/C) con tipos.
- Errores tempranos de compilacion.
- API `ui.*` para no pelear con el DOM manual.
- Salida JavaScript estricta y compatible web.

## Comandos

```bash
node walt.js check examples/app.walter
node walt.js build examples/app.walter -o resultado.js
```

Tambien puedes usar:

```bash
node index.js programa.walter resultado.js
```

## Sintaxis base

```walter
const appRoot: Element = ui.app("#app");
let total: number = 0;

fn sumar(valor: number): number {
  return total + valor;
}

if (total > 0) {
  print("ok");
} else {
  print("vacio");
}
```

## Tipos soportados

- `number`
- `string`
- `bool`
- `void`
- `any`
- `Element`
- `Array<T>`
- Clases propias (`class MiClase`)

Aliases aceptados:
- `entero`, `int`, `float` -> `number`
- `texto` -> `string`
- `boolean`, `logico` -> `bool`
- `elemento` -> `Element`

## API UI integrada

- `ui.app(selector)`
- `ui.el(tag, props, children)`
- `ui.text(value)`
- `ui.mount(parent, child)`
- `ui.query(selector)`
- `ui.on(node, event, handler)`
- `ui.style(node, styles)`
- `ui.clear(node)`

## Funcionalidades del compilador

- Lexer y parser propios.
- AST estructurado.
- Type checker (variables, funciones, clases, returns, condiciones, llamadas).
- Generador JS en strict mode.
- Regla de seguridad: prohibe `==` y `!=` (solo `===` y `!==`).

## Estado actual

Esta version ya es util para construir apps web tipadas sin TypeScript, pero todavia no cubre el 100% de la sintaxis JS (por ejemplo, no incluye todavia funciones anonimas, async/await, destructuring o modulos avanzados completos).

La arquitectura ya esta preparada para seguir iterando esas partes.

## Proximo salto para llegar al 100%

- Funciones anonimas y lambdas.
- `async`/`await` y manejo de errores tipado.
- Destructuring, spread/rest y patrones avanzados.
- Sistema de modulos completo con resolucion de paquetes.
- Generacion de sourcemaps y modo watch.
