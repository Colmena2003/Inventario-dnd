# Matriz del Cofre fuera del combate · auditoría jugable 2ª vuelta (2026-12-31)

Campaña de prueba «Prueba Pocahontas» en el Supabase de mentira de este PC (PGlite, puerto 54431), creada desde la
pantalla con `e2e/auditoria/s1-preparar.ts`: Máster («Hada Madrina») y cinco jugadoras (Blancanieves, Aurora y Bella,
clérigas de 2024; Cenicienta y Ariel, artífices de 2014), más una espectadora (Rapunzel). Cada una en su navegador, a la
vez y sin cerrarlos entre paso y paso (`e2e/auditoria/c-vivo.ts`). Fallos y arreglos en `registro-cofre.md` (C1…).

**Estado**: *probado* = hecho desde la web (sus botones) y contrastado en las pantallas de las partes y en lo que guarda
el servidor (`leer_tablas` con la sesión de cada una); *no probado* = no dio tiempo; *bloqueado* = no se pudo y por qué.

## Tiendas (mejoradas en el PR #258)

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Crear tienda (plantilla Alquimista, ciudad, reputación, existencias, reposición, trastienda, servicio) | Máster | Se guarda y sale en la lista | probado |
| Abrir la tienda a la party / cerrarla | Máster | La ven o no | probado |
| Cerrar la tienda con jugadoras dentro (escaparate y trueque abiertos) | Máster + 2 jugadoras | Se les cierra con aviso; nada se pierde | probado (se cerraba sin aviso y dejaba la ficha flotante: C3, corregido) |
| Escaparate: rareza con color, precios con rebaja, ficha del objeto | Jugadora | Se ve y se lee | probado |
| Cesta: meter, más de lo que hay | Jugadora | Tope = existencias | probado (3 clics con 2 en estante: 2) |
| Recargar con la cesta llena | Jugadora | La cesta sigue | probado (se vaciaba: C6, corregido) |
| Comprar; doble clic en «Comprar» | Jugadora | Paga una vez, recibe, bajan existencias | probado |
| Comprar dos a la vez lo último | 2 jugadoras | Una lo compra, la otra aviso | probado (a la que llegaba tarde le salía «Compra hecha»: C1, corregido) |
| Lo comprado se junta con lo que ya tenía | Jugadora | Una sola pila | probado (Potion of Healing ×2 + 1 → ×3) |
| Trueque: pedir, ofrecer, monedas, aceptar los dos | Jugadora + Máster | Todo cambia de manos a la vez | probado (215 → 193 po; la Greatclub sube a los estantes) |
| Trueque que se deja sin poner nada | Jugadora | No se queda abierto | probado (se quedaba para siempre: C4, corregido) |
| Tiradas de habilidad de la tienda (d20 contra CD, intentos, descuento al éxito) | Máster configura, jugadora tira | Rebaja solo para quien la gana | probado (fallo: sin rebaja; éxito: 150 → 120 solo para Cenicienta; paga 120) |
| Trastienda: llamar, pedir tirada, abrir | Jugadora + Máster | Se abre | probado (ver duda D1) |
| Reputación y rebajas | Máster | Cambian los precios | probado (Amistosa −10 % en todas las pantallas) |
| Reposición al pasar el día | Máster (reloj) | Vuelven las existencias | probado (Potion of Healing 0 → 2 en el Máster y en la jugadora) |
| Servicios | Jugadora + Máster | Paga lo acordado | no probado en esta vuelta (probado en la 1ª) |
| Editor: vaciar, objeto nuevo, fondo | Máster | Se guarda | no probado |
| La tienda dentro de la Mesa (vendedor en el mapa) | Todos | La misma ventana | probado (también el aviso al cerrarla) |
| Espectadora en la tienda | Espectadora | Solo mirar | probado (textos confusos: C8, corregido) |

## Cofres de botín

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Crear cofre, cerrarlo con llave, forzar con Atletismo, enseñarlo | Máster (Mesa) | Se guarda | probado |
| «Al mapa» desde «Botín y tiendas» | Máster | En una casilla libre | probado (caía encima de una ficha o de otro cofre: C5, corregido) |
| Forzar a la vez dos jugadoras | 2 jugadoras | Dos tiradas, se abre una vez | probado (10 intentos; abre con 16 contra CD 15, desventaja por sobrecarga) |
| Abrir con la llave (la llave en el alijo) | Jugadora | Se abre | probado |
| Monedas a la bolsa común, objetos al alijo | Todos | Sin duplicar | probado (200 → 208 → 217 po) |
| Registro de la apertura | Todos | Dice adónde va cada cosa | probado (decía «al alijo» también de las monedas: C7, corregido) |

## Suelo del mapa

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Soltar un objeto a los pies («Dejar en el suelo») | Jugadora con ficha | Sale en el suelo | probado |
| Soltar monedas («Pasar… › Al suelo») | Jugadora | Bajan de su bolsa | probado (82 → 52 po) |
| Coger del suelo dos a la vez (objeto y monedas) | 2 jugadoras | Una lo coge; la otra, aviso | probado («es de Cenicienta: pídeselo» / «Esas monedas ya no están») |
| Petición de un objeto que su dueña deja en el suelo | 2 jugadoras | La petición dice «ya no lo tiene» | probado |

## Inventario a fondo

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Objeto maldito: maldecir, quitar, dar, al suelo, meter en bolsa, eliminar | Jugadora | Nada de eso se deja | probado (el menú sigue ofreciéndolo: anotado) |
| Levantar la maldición | Máster | Ya se puede quitar | probado |
| Sintonización (tope 3) | Jugadora | Aviso al pasar de 3 | no probado desde la web (lo cubren las pruebas del dominio) |
| Arrastrar, bolsas llenas, peticiones aceptar/rechazar | Jugadoras | — | no probado en esta vuelta (probado en la 1ª) |

## Biblioteca del Máster

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| «Recuperar para…» | Máster | Lo tiene | probado (sale el botón) |
| «Recuperar» como jugadora | Jugadora | No sale (decidido 2026-12-26) | probado |
| Plantillas de objetos | Máster | — | no probado |

## Atlas

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Subir mapa, marcas del Máster y de la jugadora | Máster, jugadora | Se guardan y se ven | probado |
| Marca secreta | Máster | La jugadora no la ve | probado en pantalla; los datos sí llegan a su navegador (decidido así, ver «Para la dueña») |
| Quién cambia qué | Jugadora | La del Máster, no | probado («Del DM: solo la cambia quien la puso») |
| Viaje en km | — | — | bloqueado: no existe todavía (fase 4 de `docs/hoja-de-ruta/ATLAS.md`) |

## Tablero de investigación

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Crear tablero y nota | Jugadora | Lo ven todos | probado |
| Tocar la nota de otra | Jugadora | Solo mirar y atar cordel | probado («Lo puso Blancanieves: solo lo cambia quien lo puso») |
| Piezas secretas del Máster | Máster | — | no probado desde la web (igual que el Atlas: se esconden en pantalla) |

## Diario

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Nota propia (privada) | Jugadora | Solo ella y el Máster | probado (no llega al navegador de otra) |
| Nota para toda la party | Jugadora | La ve la party | probado |
| Cambiar de sección a mitad de escribir | Jugadora | Sigue al volver | probado |
| Recargar a mitad de escribir | Jugadora | No se pierde | probado (se perdía: C2, corregido) |

## PNJ y Personajes conocidos

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Crear PNJ con notas y notas solo del Máster | Máster (Mesa) | Se guarda; nada llega a la party | probado |
| Pasar a la party, solo a algunos personajes | Máster | Lo ve quien se elige, sin lo secreto | probado (Blancanieves sí, Cenicienta no; el secreto no llega) |

## Espectadora

| Función | Quién | Qué debe pasar | Estado |
|---|---|---|---|
| Tiendas, Atlas, Investigación, Diario, Conocidos | Espectadora | Ve; ningún botón que cambie nada | probado (Atlas: «Modo espectador: solo puedes mirar») |
| Comprar, truecar | Espectadora | No se deja y lo dice | probado (C8) |
