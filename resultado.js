let dado = (Math.floor(Math.random() * (6 - 1 + 1)) + 1);
let p1 = (() => { const el = document.createElement("p"); el.innerText = "Resultado del dado aleatorio: " + dado; return el; })();
document.body.appendChild(p1);
for (let i = 1; i <= 5; i++) {
let lineaLista = (() => { const el = document.createElement("p"); el.innerText = "Línea indexada número: " + i; return el; })();
lineaLista.style.cssText = "color: #00b0ff; margin-left: 20px;";
document.body.appendChild(lineaLista);
}
let energia = 3;
while (energia > 0) {
let pEnergia = (() => { const el = document.createElement("p"); el.innerText = "Generando energía... Quedan: " + energia; return el; })();
document.body.appendChild(pEnergia);
energia = energia - 1;
}