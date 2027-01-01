# Registro de fallos: economía e inventario · auditoría jugable 2026-12-26

Rama `cofre/aud-economia`. Campaña de prueba «Prueba Pocahontas» en el Supabase de mentira (PGlite) de este PC, con el
Máster y cinco jugadoras en navegadores separados (`e2e/auditoria/eco-sondear.ts`). Cada fallo se repitió en la web tras
arreglarlo, con las pantallas de todas las partes y lo que guarda el servidor (`leer_tablas`). Las capturas están fuera del
repositorio (carpeta `auditoria-capturas/2026-12-26-economia` junto al proyecto).

## Corregidos y verificados

### F1 · Dar a una compañera algo que ya tiene fallaba con «pídeselo» (alta: impedía repartir munición, raciones, pociones)
- **Recorrido:** Cenicienta, clic derecho en su Greatclub › Dar a › Ariel (que ya tenía otro Greatclub). También: arrastrar
  sus virotes a una casilla vacía de la columna de Ariel.
- **Evidencia:** el servidor respondía 403 «Ese objeto es de otro personaje: pídeselo» y el objeto volvía. La app juntaba lo
  dado con la pila de Ariel (o le recolocaba la rejilla), y el servidor no deja a un jugador cambiar las filas de otro.
  Con algo que la otra no tenía (las herramientas de Blancanieves a Cenicienta) sí funcionaba.
- **Arreglo:** `cad3159e` (+ tipos de la prueba en `bafa84e1`). Si lo hace un jugador, lo dado llega como pila aparte al primer
  hueco; el Máster lo sigue juntando. `src/domain/reglas.ts` (moverObjeto) y `src/domain/acciones.ts`; prueba `darObjetos.test.ts`.
- **Comprobado:** mismo recorrido desde la web: Ariel recibe el Greatclub y los virotes, lo ve en su pantalla y en el servidor.
  Captura `a4-ariel-recibe.png`.

### F2 · Una petición de objeto se quedaba colgada si su dueño lo daba a otra (media: estado colgado en dos pantallas)
- **Recorrido:** Blancanieves pide la palanca de Ariel; antes de responder, Ariel se la da a Cenicienta; Ariel pulsa «Dárselo».
- **Evidencia:** «Crowbar ya no está en el inventario de Ariel», pero la tarjeta seguía en Ariel y en el Máster y Blancanieves
  seguía «Esperando respuesta…». Además, Blancanieves no podía pedírsela a la nueva dueña: «Ya has pedido Crowbar».
- **Arreglo:** `c6202df9`. La tarjeta dice «ya no lo tiene» con «Cerrar»; quien la pidió recibe «No te llega: …» y la ve con
  «Quitar»; pedírsela a quien lo tiene ahora cierra la vieja. `src/domain/peticiones.ts`, `src/ui/Peticiones.tsx`; prueba
  `peticiones.test.ts`.
- **Comprobado:** Máster, Blancanieves, Ariel y Aurora en la web; Blancanieves se la pide a Aurora y la recibe.
  Capturas `f1-C-peticion-caducada.png`, `f1-B-peticion-caducada.png`.

### F3 · Trueque atascado si la jugadora daba a otra lo que había ofrecido (media: trato imposible de cerrar)
- **Recorrido:** Cenicienta ofrece sus herramientas en el trueque y acepta; en otra pestaña se las da a Ariel; el Máster acepta.
- **Evidencia:** las herramientas seguían en su oferta y contando en el valor, su «acepta» seguía puesto, y al Máster le salía
  «Un objeto que vendes ya no es tuyo» (dicho como si fuera él) sin forma clara de salir.
- **Arreglo:** `bc6cfca2`. Sale tachado («ya no lo lleva: quítalo»), no vale nada, nadie puede aceptar hasta quitarlo, botón
  «Quitar lo que ya no llevas» para la jugadora y el aviso dice quién lo tiene que quitar. `src/domain/tiendas.ts`
  (`sueltoDeOferta`, `valorTrueque`), `src/domain/accionesTiendas.ts`, `src/ui/tiendas/Trueque.tsx`; prueba en `tiendasRevision.test.ts`.
- **Comprobado:** Cenicienta y el Máster en la web: quitar, aceptar los dos y se cierra (paga, recibe la espada, existencias 2→1).
  Captura `t5-C-oferta-suelta.png`.

### F4 · Dos compras a la vez del último objeto: aviso genérico a la que llega tarde (baja: textos en sincronía)
- **Recorrido:** Blancanieves y Cenicienta meten la última poción (y luego la última espada) en la cesta y pulsan «Comprar» a la vez.
- **Evidencia:** la compra era correcta (una compra, existencias a 0, nada duplicado), pero a la otra le salía «Otro jugador ha
  cambiado eso antes que tú: tu último cambio no se ha aplicado».
- **Arreglo:** `ce3bd0d0` (`src/store/sincroTablas.ts`, compartido). Si la regla da motivo, sale ese.
- **Comprobado:** con la espada: «Alguien se te ha adelantado: No quedan tantos: Longsword».

### F5 · Dos «Me lo quedo» a la vez: «pídeselo» sin decir de quién (baja: textos en sincronía)
- **Recorrido:** se abre un cofre de botín; Blancanieves y Cenicienta pulsan «Me lo quedo» en la misma cuerda a la vez. Igual
  con «Dar a» desde el alijo.
- **Evidencia:** a la que llegaba tarde, 403 «Ese objeto es de otro personaje: pídeselo» (el servidor mira el permiso con la
  fila ya cambiada, antes que el choque).
- **Arreglo:** `4e86f2eb` (`src/store/sincroTablas.ts`, compartido): ante un rechazo del servidor se baja lo nuevo y, si la
  acción ya no vale, se dice el motivo de la regla.
- **Comprobado:** «Light Crossbow es de Cenicienta: pídeselo»; el objeto, solo en Cenicienta.

### F6 · Vaciar el campo de cantidad dejaba la pila en 1 (media: pérdida de objetos)
- **Recorrido:** clic derecho en una pila › Cantidad › borrar el número y salir (o Intro); también 0 o un negativo.
- **Evidencia:** 6 pociones pasaban a 1 sin aviso.
- **Arreglo:** `1041e4c8` (`src/ui/Contador.tsx`): vacío vuelve a lo que había; 0 o negativo avisan «La cantidad mínima es 1:
  para quitarlo del todo, «Eliminar objeto»».
- **Comprobado:** vacío, 0 y −3 no cambian la pila; 2 sí.

## Comprobado sin fallo

Dar/coger del alijo; dividir pila con Mayús; doble clic para equipar; bolsa privada; usar poción; tocar lo ajeno (solo «Ver
ficha» y «Pedírselo»); deshacer lo que alcanzó a otra (lo bloquea); monedas: añadir, pasar (también doble clic y dos a la vez
de la común), cambiar, juntar, repartir (con y sin pasar a la moneda más alta), historial; tienda: crear, abrir/cerrar,
comprar, sin dinero, con la bolsa común (también dos a la vez), doble clic en «Comprar», editar existencias; trueque completo,
vender a la tienda (va a los estantes), ayuda de compañera («Véndelo por mí»), cancelar, volver tras cerrar el navegador;
servicio con contraoferta y retirar la oferta; cofre de botín con monedas a la común y objetos al alijo.

## Pendiente (menor, sin arreglar)

- **Lo comprado no se junta con lo que ya se tenía**: comprar o recuperar una poción deja «Potion ×1» y «Potion ×5» separadas
  (se juntan con «Ordenar»).
- (Arreglado el 2027-01-01) **La cesta del escaparate se pierde al recargar** (el trueque sí se guarda).
- (Arreglado el 2027-01-01) **Un trueque que se abre al entrar en la pestaña se queda abierto** en «Trueques en marcha» del Máster hasta que alguien
  pulsa «No hay trato».
- (Arreglado el 2027-01-01) **Al aceptar con la tienda cerrada mientras la jugadora estaba dentro**, el escaparate se cierra sin aviso.
- **Servidor (fuera de la pantalla):** las acciones de `tablas_tocan_otros` (por ejemplo `monedas`) dejan a un jugador escribir
  cualquier campo de la fila de otro personaje, no solo lo que la acción cambia. No se ha tocado SQL.
- **No probado:** suelo y monedas en el mapa, cofres con llave o forzados, trastienda, reputación y rebajas, reposición diaria,
  la tienda en la Mesa, maldiciones.

## Dudas de diseño (no se han cambiado)

### D1 · ¿Puede una jugadora crear cosas de la nada?
- **Ejemplo:** Blancanieves compra una Potion of Healing por 50 po. En la Biblioteca abre su ficha, «Recuperar para
  Blancanieves» ×5 y tiene cinco más gratis. También puede pulsar «+» en su bolsa de monedas o en la bolsa común.
- **Opción A:** dejarlo así (se confía entre amigos; sirve para apuntar a mano lo que el Máster da en voz).
- **Opción B:** «Recuperar» de la Biblioteca y el «+» de las monedas solo para el Máster; la jugadora pasa, cambia y gasta.

### D2 · ¿Puede una jugadora cambiar la saciedad de otra en la Despensa?
- **Ejemplo:** Blancanieves pulsa «−» en la fila de Cenicienta y le baja la saciedad de 7 a 6, sin aviso a nadie.
- **Opción A:** dejarlo (como «Pasa el tiempo · −1», que es para toda la party y lo pulsa cualquiera).
- **Opción B:** cada jugadora solo su fila; las de las demás y el paso del tiempo, el Máster.

### D3 · Las raciones del equipo y de las tiendas no se pueden comer
- **Ejemplo:** Cenicienta lleva «Rations (1 day) ×10» del equipo inicial, pero la Despensa dice «No hay comida»: solo cuenta
  lo que es «Comida» con saciedad, y lo del compendio llega como equipo de aventurero.
- **Opción A:** al importar el compendio, las raciones (y la comida de 5etools) pasan a «Comida» con una saciedad fija
  (hay que decir cuánto llena una ración en la escala 0–7 de la casa).
- **Opción B:** dejarlo y que el Máster cree la comida a mano con «Añadir comida».
