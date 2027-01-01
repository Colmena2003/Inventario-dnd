# Matriz de la ciudad · auditoría jugable 3ª vuelta (2027-01)

Campaña «Prueba Rapunzel» (D&D 2014) en el Supabase local común de esta vuelta, a la vez que «Prueba Moana» y «Prueba
Mulán». Creada desde la pantalla (`e2e/auditoria/r-crear.ts`). Máster («Hada Madrina») y tres jugadoras creadas con el
asistente, nivel 3: Rapunzel (pícara Mastermind), Pocahontas (barda College of Eloquence) y Jasmine (bruja Archfey, Pact of
the Chain); más una espectadora (Aurora). Cada una en su navegador, a la vez (`e2e/auditoria/c-vivo.ts`). Dos sesiones:
se cerraron todos los navegadores y se volvió a entrar. Fallos y arreglos en `registro.md` (R1…).

**Estado**: *probado* = hecho con sus botones y contrastado en las pantallas de las partes y en lo que el servidor da a
cada una (`leer_tablas` con su sesión, y la red espiada: respuestas y tiempo real); *no probado* = no dio tiempo;
*bloqueado* = no se pudo y por qué.

## Creación

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Campaña 2014 desde la pantalla | Máster | Se crea con su código | probado |
| Pícara 3 (Mastermind), barda 3 (Eloquence), bruja 3 (Archfey, invocaciones, pacto) | Jugadoras | «Todo decidido» y ficha correcta | probado (PV 24, pericia +4/+7 bien) |
| El arma elegida en el kit va en la mano del arma | Jugadoras | El estoque en la mano, no la daga del kit | probado (dos dagas en las manos y el estoque en la mochila: R1, corregido) |

## Tiendas

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Crear tienda con plantilla (Boticario, Mercado negro), vendedor y frase | Máster | Se guarda | probado |
| Editor: «Objeto nuevo» (llave de misión secreta, solo trastienda) | Máster | Va a la trastienda y no llega a nadie hasta abrirla | probado (la llave y su descripción no llegaban a ninguna jugadora) |
| Editor: servicios (curación, «Otro» con nombre y precio) | Máster | Salen en el escaparate | probado |
| Editor: tirada «Regatear» (Persuasión CD 15, 10 %), habilitarla | Máster | Solo la ve la party cuando se habilita | probado |
| Editor: «Quitar todo» con jugadora dentro y cesta llena | Máster + jugadora | Pregunta, se guarda, la jugadora ve la tienda vacía | probado (la cesta se vacía sin aviso: anotado) |
| Deshacer lo del editor | Máster | Vuelven los 12 objetos | probado fuera de la tienda; dentro, Ctrl+Z no hace nada (anotado) |
| Editor: fondo del escaparate | Máster | — | no probado (pide subir una imagen) |
| Servicio «Otro» (Rumores del puerto, 5 po) | Jugadora + Máster | Paga lo acordado | probado (115 → 110) |
| Regatear con la tirada de la tienda | Jugadora | Éxito: rebaja solo para ella | probado (25 contra CD 15: 50 → 45) |
| Trueque con monedas y recarga a mitad (ella ya había aceptado) | Jugadora + Máster | El trato sigue y se cierra bien | probado (115 → 70, la poción llega) |
| Trastienda: llamar, el Máster abre, comprar lo último | Jugadora + Máster | Se abre para la party y se compra | probado (el aviso ya dice «para la party») |
| Dos tiendas en la misma ciudad | Máster | Comparten reputación | probado (lo dice el editor) |
| Espectadora en la tienda | Espectadora | Solo mira | probado en la 2ª vuelta; aquí solo se comprobó que no recibe secretos |

## Entre jugadoras, encargos y recompensas

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Pedir un objeto a otra; rechazar; pedirlo otra vez; dárselo | 2 jugadoras | Cambia de manos solo al aceptar | probado (aviso «Jasmine no te da…»; al segundo, la llave pasa a Rapunzel) |
| Recompensa: el Máster llena la bolsa común y reparte | Máster | A partes iguales; lo que no se divide se queda | probado (101 po: 30 a cada una, 11 en la bolsa común) |
| Encargos como sistema propio | — | — | no existe: se lleva con objetos «Llave o misión» y la bolsa |

## PNJ, conocidos, Diario, investigación, chat

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| PNJ con nota «Solo el Máster», pasado solo a Rapunzel sin las notas | Máster | Rapunzel lo ve sin notas; las otras, nada | probado (ni el nombre llega a Pocahontas ni a Jasmine) |
| Conocido apuntado por el Máster en el Cofre | Máster | Lo ve la party | probado |
| Documento del Diario «Nadie» y otro solo para Jasmine | Máster | Solo lo ve quien toca | probado (el de «Nadie» no llega a nadie; la carta solo a Jasmine) |
| Tablero: pista secreta del Máster | Máster | Oculta en pantalla | probado (los datos llegan al navegador: duda ya abierta, no se reabre) |
| Tablero: retrato de un conocido que no todas conocen, a la vista | Máster + jugadoras | Quien no lo conoce no ve nada de él | probado (no llega nada, pero decía «Ya no está en la campaña»: R3, corregido) |
| Tablero: cerrar la pista a medio escribir | Máster | Pregunta antes de perderla | probado |
| Chat privado de Rapunzel a Jasmine | Jugadoras | Solo lo reciben ellas dos | probado |

## Objetos mágicos y sintonización

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| «Añadir al inventario de…» desde el compendio | Máster | Lo tiene | probado (cuatro objetos con sintonización) |
| Sintonizar 3 y un 4.º | Jugadora | El 4.º pide elegir cuál deja | probado («Límite de sintonización alcanzado», 3/3) |

## Sesiones, espectadora y Mesa

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Cerrar todos los navegadores y volver | Todas | Mismo rol, dinero, objetos y sintonía | probado (140/100/95 po; tres sintonizados) |
| Entrar sin personaje y pulsar uno ocupado | Espectadora | Se pide; a la dueña le llega el aviso | probado (Rapunzel dice «No» y Aurora sigue de espectadora) |
| Bolsas de la vista grupal | Todas | Dicen lo que hay | probado (solo contaban el oro: R2, corregido) |
| Pelea callejera corta | Máster + jugadoras | — | no probado: dos Thugs en el mapa (a las jugadoras les salen como «Criatura desconocida»); el combate es el foco de «Prueba Moana» |

## Aislamiento entre campañas

| Comprobación | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Ninguna marca `SECRETO-MOANA` ni `SECRETO-MULAN` en la red ni en `leer_tablas` | Rapunzel, Pocahontas, Jasmine, Aurora | 0 | probado: 0 en unos 30 MB de respuestas y tiempo real por jugadora en dos sesiones, con las otras dos campañas jugando |
| Ningún nombre de sus personajes (Moana, Raya, Elena, Tiana, Vaiana, Mulán, Mérida, Ariel, Bella) | Las mismas | 0 | probado: 0 |
| Secretos propios (`SECRETO-RAPUNZEL-…`) | Las mismas | Solo a quien toca | probado: PNJ y nota del Máster a nadie; carta solo a Jasmine; chat solo a Rapunzel y Jasmine; llave de la trastienda solo tras abrirla; pista del tablero a todas (duda ya abierta) |
