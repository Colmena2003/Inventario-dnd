# Matriz de economía e inventario · auditoría jugable 2026-12-26

Campaña de prueba «Prueba Pocahontas» (D&D 2014) en el Supabase de mentira de este PC: Máster («Hada Madrina») y cinco
jugadoras (Blancanieves y Aurora, clérigas de 2024; Cenicienta y Ariel, artífices de 2014; Bella, clériga de 2024), cada
una en su navegador. Recorridos en `e2e/auditoria/eco-sondear.ts` (abre a quien se pida y ejecuta un paso).

**Estado**: *probado* = hecho desde su flujo normal en la web y contrastado en las pantallas de las partes y en lo que
guarda el servidor; *no probado* = no dio tiempo; *bloqueado* = no se pudo y por qué.

## Inventario individual y grupal

| Función | Quién | Dónde | Qué debe pasar | Estado |
|---|---|---|---|---|
| Dar un objeto a otra jugadora (menú «Dar a») | Jugador, Máster | Grupal/Individual, clic derecho | Pasa entero a la otra; las dos lo ven | probado (fallaba si la otra ya tenía uno igual: F1, corregido) |
| Arrastrar a la columna/casilla de otra | Jugador, Máster | Grupal | Igual que dar | probado (fallaba: F1, corregido) |
| Dar al alijo y coger del alijo | Jugador, Máster | Grupal | Cualquiera deja y coge | probado |
| Dos jugadoras cogen a la vez lo mismo del alijo | Jugadores | Grupal | Una lo coge; la otra recibe un aviso claro | probado (aviso confuso: F5, corregido) |
| Dividir pila (Mayús + arrastrar) | Jugador | Grupal | Diálogo «Dividir pila», mueve N, queda el resto | probado |
| Juntar pilas al soltar / ordenar | Jugador | Grupal | Se juntan las iguales | probado (al soltar en lo propio) |
| Cambiar la cantidad (contador del clic derecho) | Jugador, Máster | Grupal, ficha del objeto | Entero ≥ 1, tope 9999 y carga | probado (campo vacío dejaba 1: F6, corregido) |
| Equipar / quitar con doble clic | Jugador | Grupal | Va a su ranura y saca lo que había | probado |
| Meter en una bolsa / sacar | Jugador | Clic derecho «Meter en» | Entra si cabe | probado (solo en la propia) |
| Bolsa privada | Jugador | Clic derecho «Hacer privada» | Los demás no ven lo de dentro | probado |
| Usar/consumir (poción) | Jugador | Clic derecho «Usar» | Gasta una | probado |
| Tocar lo de otra jugadora | Jugador | Clic derecho sobre lo ajeno | Solo «Ver ficha» y «Pedírselo» | probado |
| Deshacer (Ctrl+Z) lo que alcanzó a otra | Jugador | Barra | No se deja: solo el DM | probado |
| Dejar en el suelo / coger del suelo | Jugador | Clic derecho, mapa | A los pies, con alcance | no probado (no había fichas en el mapa) |
| Maldecir / levantar maldición | Jugador, Máster | Clic derecho | Equipado no se quita | no probado |

## Peticiones entre jugadoras

| Función | Quién | Dónde | Qué debe pasar | Estado |
|---|---|---|---|---|
| Pedir un objeto de otra | Jugador | Clic derecho «Pedírselo a…» | Tarjeta al dueño y al Máster | probado |
| Pedir dos veces lo mismo | Jugador | Igual | «Ya has pedido…» | probado |
| Aceptar («Dárselo») / rechazar («No») | Dueño, Máster | Bandeja «Peticiones» | Se mueve o no; quien pidió recibe aviso | probado |
| Cancelar la propia | Jugador | Bandeja | Desaparece en las dos | probado |
| El dueño da el objeto a otra con la petición pendiente | Dueño | Bandeja | La petición se cierra con motivo; se puede pedir a la nueva dueña | probado (se quedaba colgada: F2, corregido) |

## Bolsa de monedas

| Función | Quién | Dónde | Qué debe pasar | Estado |
|---|---|---|---|---|
| Añadir / quitar monedas a mano | Máster (cualquiera), jugador (la suya y la común) | Bolsa | Cambia el saldo y queda en el historial | probado (ver duda D1) |
| Pasar monedas a otra / a la común | Jugador, Máster | «Pasar…» | Sale de una y entra en la otra; tope = lo que tiene | probado |
| Pasar con doble clic | Jugador | «Dar a…» | Una sola vez | probado |
| Dos jugadoras sacan a la vez lo último de la común | Jugadores | «Pasar…» | Una lo saca; la otra, aviso | probado |
| Cambiar divisa | Jugador | «Cambiar» | Sin crear ni perder valor | probado |
| Juntar monedas | Jugador | «Juntar monedas» | Mismo valor en menos monedas | probado |
| Repartir la común (con y sin pasar a la más alta) | Máster | Bolsa común «Repartir» | A partes iguales; lo que sobra se queda | probado |
| Abrir la bolsa de otra | Jugador | Retrato | Solo mirar e historial | probado |
| Historial de cada bolsa | Todos | «Historial» | Quién, qué y cuándo | probado |
| Deshacer un pase que ya gastó la otra | Jugador | Ctrl+Z | No se deja | probado |
| Soltar/coger monedas en el mapa | Jugador | «Al suelo» | A los pies | no probado (sin fichas en el mapa) |

## Biblioteca de objetos

| Función | Quién | Dónde | Qué debe pasar | Estado |
|---|---|---|---|---|
| Dar un objeto desde la Biblioteca («Recuperar para…») | Máster | Biblioteca, ficha | Lo crea en quien se elija | probado |
| Lo mismo como jugadora | Jugador | Biblioteca, ficha | — | probado: puede crear copias gratis (duda D1) |
| Carpetas, etiquetas, lote | Máster | Biblioteca (Tabla) | — | no probado (fuera de la economía) |

## Tiendas

| Función | Quién | Dónde | Qué debe pasar | Estado |
|---|---|---|---|---|
| Crear tienda con género del compendio, existencias y precio | Máster | Tiendas › Nueva tienda | Se guarda y sale en la lista | probado |
| Abrir / cerrar la tienda | Máster | Escaparate | Los jugadores la ven o no | probado (cerrarla echa a quien está dentro) |
| Comprar al precio marcado | Jugador | Escaparate › cesta | Paga, recibe, bajan existencias, va al registro | probado |
| Comprar sin dinero bastante | Jugador | Cesta | «Te falta…», botón apagado | probado |
| Pagar con la bolsa común | Jugador | Cesta «Con qué pagas» | Sale de la común | probado (también dos a la vez) |
| Dos jugadoras compran a la vez el último | Jugadores | Cesta | Una lo compra; la otra, aviso con motivo | probado (aviso genérico: F4, corregido) |
| Doble clic en «Comprar» | Jugador | Cesta | Una sola compra | probado |
| Meter en la cesta más de lo que queda | Jugador | Escaparate | «No quedan más» | probado |
| Editar tienda (existencias, precio, servicios) | Máster | Escaparate › Editar | Se guarda | probado |
| Trueque: pedir, ofrecer, monedas de los dos, aceptar los dos | Jugador, Máster | Pestaña Trueque | Todo cambia de manos a la vez | probado |
| Trueque: cambiar la oferta quita las aceptaciones | Jugador | Trueque | El «acepta» del otro se quita | probado |
| Trueque: ofrecer algo y dárselo a otra antes de cerrar | Jugador | Trueque + inventario | No debe quedarse atascado | probado (se atascaba: F3, corregido) |
| Trueque: vender (la tienda paga) y que vaya a los estantes | Jugador, Máster | Trueque | Cobra y sube a existencias | probado |
| Trueque: ayuda de una compañera («Véndelo por mí») | Jugadores, Máster | Trueque «Ayudar a…» | La app del Máster lo cierra y le paga a la compañera | probado |
| Trueque: cancelar («No hay trato») | Jugador | Trueque | Nadie pierde nada | probado |
| Trueque tras cerrar el navegador y volver | Jugador | Trueque | Sigue como estaba | probado (la cesta del escaparate se pierde al recargar: anotado) |
| Servicio (curación): contratar, contraoferta del Máster, aceptar | Jugador, Máster | Escaparate › Servicios, ventanita del trato | Paga el precio acordado | probado |
| Retirar la oferta de un servicio | Jugador | Ventanita del trato | Desaparece para el Máster | probado |
| Trastienda (llamar, tirada, abrir/negar) | Jugador, Máster | Escaparate | — | no probado |
| Reputación y rebajas | Máster | Crear tienda | Cambian los precios | no probado |
| Reponer existencias al pasar el día | Máster (su app) | Reloj | — | no probado |
| La tienda en la Mesa (vendedor en el mapa) | Todos | Mesa | Misma pieza que el escaparate | no probado |

## Cofres de botín

| Función | Quién | Dónde | Qué debe pasar | Estado |
|---|---|---|---|---|
| Crear cofre (monedas y objetos al azar) | Máster | Mesa › Botín y tiendas › Cofres de botín | Se sortea y se guarda | probado |
| Enseñar a la party y abrir desde el aviso | Jugador (pide), Máster (su app abre) | Aviso «Cofres a la vista» | Todos ven la apertura; monedas a la común, objetos al alijo | probado |
| «Me lo quedo» a la vez dos jugadoras | Jugadores | Resumen de la apertura | Una lo coge; la otra, aviso | probado (aviso confuso: F5, corregido) |
| Cerrado con llave / forzar con tirada | Jugador, Máster | Cofre | — | no probado |

## Despensa

| Función | Quién | Dónde | Qué debe pasar | Estado |
|---|---|---|---|---|
| Ver la comida de la party | Todos | Despensa | Lista de comida | probado: las raciones del equipo no salen (duda D3) |
| Comer | Jugador | Despensa | Baja una ración y sube la saciedad | bloqueado: no hay comida que la Despensa reconozca (duda D3) |
| Subir/bajar la saciedad de otra | Jugador | Despensa | — | probado: se deja (duda D2) |
