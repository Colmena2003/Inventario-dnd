# Registro de la ciudad · auditoría jugable 3ª vuelta (2027-01)

Campaña «Prueba Rapunzel» (2014), intriga en Corona en dos sesiones. Método y cobertura en `matriz.md`. Rama
`cofre/aud3-rapunzel` sobre `cofre/auditoria-2`. Arneses nuevos: `e2e/auditoria/r-crear.ts` (crea la campaña) y
`e2e/auditoria/r-verificar.ts` (abre otra web con la sesión que cada persona ya tiene en la común, para comprobar arreglos).

## Corregidos y verificados (por importancia)

### R1 · El pícaro y el bardo de 2014 salían del creador con las dagas en las manos y el estoque en la mochila (media: ataca con 1d4 en vez de 1d8)

- **Recorrido:** Rapunzel crea una pícara 3 con el equipo «(a) a rapier»; Pocahontas, una barda 3 con «Rapier».
- **Evidencia:** en `leer_tablas`, Rapunzel tiene dos Dagger en `cuerpoACuerpo` 0 y 1 y el Rapier sin equipar; Pocahontas,
  la Dagger en la mano del arma y el Rapier en la otra. La barra y la vista grupal tiran con la daga.
- **Causa:** el creador equipaba la primera arma del kit, y el kit fijo del pícaro 2014 («Leather armor, two daggers, and
  thieves' tools») va antes que la elección. No es una regla: es el orden de los objetos.
- **Arreglo:** `1f8aaf40` (`creador.ts`, `equiparLoQueSePueda`): la mano del arma lleva el arma de más daño; el escudo sigue
  detrás (el arreglo F-4 de la 2ª vuelta no cambia).
- **Prueba:** `progresion.test.ts`, «la mano del arma lleva el arma elegida del kit y no la daga fija».
- **Verificación:** prueba del dominio y suite entera (3972) en verde. En la web no se repitió la creación: los personajes ya
  creados se corrigen con doble clic (no hay migración, para no cambiar la mano de nadie sin preguntar).

### R2 · La bolsa de cada personaje decía «0» con 100 po en platino (media: parece que no tiene dinero)

- **Recorrido:** el Máster da 10 piezas de platino a cada una; Pocahontas paga 45 po en la tienda y se queda con 7 ppt.
- **Evidencia:** la cabecera de su columna en la vista grupal decía «0» con la moneda de oro, aunque su etiqueta dice
  «Bolsa de Pocahontas: 100 po». La carta de la campaña en la pantalla de inicio decía «1 en la bolsa común» con 11 po.
  Captura `auditoria-capturas/2027-01-ciudad/R2-bolsas-antes-y-sintonizacion.png`.
- **Arreglo:** `4a5d2013` (`Grupal.tsx`, `Inicio.tsx`): el total en po (`totalEnPo`), como ya hacía la bolsa común del alijo.
- **Verificación en la web propia (`r-verificar.ts`):** «Bolsa de Pocahontas: 100 po → se ve 100», también en el Máster y en
  Rapunzel. La carta de inicio no se pudo capturar con el arnés (se queda en la portada); el cambio es el mismo.

### R3 · En el tablero de investigación, un PNJ que la jugadora no conoce salía como «Ya no está en la campaña» (baja: texto que engaña)

- **Recorrido:** el Máster pasa «Madre Gothel» solo a Rapunzel y la clava a la vista en el tablero con «Traer › Personajes
  conocidos».
- **Evidencia:** a Pocahontas y Jasmine no les llega nada de ella (0 veces su nombre en la red y en el servidor: bien), pero
  la carta decía «Ya no está en la campaña». Capturas `R3-tablero-antes.png` / `R3-tablero-despues.png`.
- **Arreglo:** `3cb97cb0` (`Investigacion.tsx`, `fichaDe`): para quien no es Máster, un conocido que no llega es «Algo que no
  tienes a la vista», como los documentos y objetos que no le tocan.
- **Verificación en la web propia:** Pocahontas ve «Algo que no tienes a la vista»; el Máster y Rapunzel, «Madre Gothel».

## Comprobado sin fallo

Campaña 2014 y tres personajes de habilidad desde el asistente (pericias, invocaciones, pacto, subclases de XGE y TCE);
tienda con plantilla, objeto nuevo secreto en la trastienda, servicios, tirada de regatear habilitada (25 contra CD 15: 50 →
45 solo para Pocahontas); servicio «Otro» pagado (115 → 110); trueque aceptado por la jugadora, recarga y cierre por el
Máster (115 → 70 y la poción llega); trastienda abierta «para la party» y lo último comprado; «Quitar todo» pregunta y se
deshace; petición rechazada y luego aceptada; reparto de la bolsa común (101 po: 30 a cada una, 11 se quedan); PNJ con nota
secreta pasado solo a Rapunzel sin notas; Diario con documento para nadie y otro solo para Jasmine; chat privado; cuatro
objetos con sintonización (el 4.º pide cuál dejar); espectadora que pide un personaje ocupado y se le niega; dos sesiones con
los navegadores cerrados entre medias. `npm test` entero (3972), tipos y build en verde.

**Aislamiento entre campañas:** con «Prueba Moana» y «Prueba Mulán» jugando a la vez en el mismo servidor, ninguna de las
cuatro personas de «Prueba Rapunzel» (tres jugadoras y la espectadora) recibió `SECRETO-MOANA`, `SECRETO-MULAN` ni los
nombres Moana, Raya, Elena, Tiana, Vaiana, Mulán, Mérida, Ariel o Bella: 0 en toda su red (respuestas y tiempo real, unos
30 MB por jugadora en dos sesiones) y 0 en `leer_tablas`.

## Pendiente (menor, sin arreglar)

- Un trato ya cerrado («Trato con Ulf el Mimo · Trato cerrado») se queda flotando abajo a la derecha hasta pulsar «Cerrar», y
  en el Máster tapa el «Cancelar/Guardar» del editor de la tienda: hay que cerrarlo para poder guardar.
- Dentro de la tienda, Ctrl+Z no deshace y el botón «Deshacer» queda tapado, aunque el aviso de «Quitar todo» dice «se deshace
  con Deshacer». Fuera de la tienda sí funciona.
- Si el Máster quita de la tienda lo que una jugadora tiene en la cesta, la cesta se vacía sin aviso.
- Tras recargar a mitad de un trueque, la jugadora vuelve al inventario y en «Tiendas» no ve que tiene un trato pendiente (el
  Máster sí, en «Trueques en marcha»).
- Las peticiones entre jugadoras solo se ven con el registro abierto; con la tienda abierta no llega ningún aviso.
- Al entrar sin personaje, los que ya llevan otras salen como «Libre» (al pulsarlos se piden, que es lo correcto).
- Para una jugadora nueva, `mi_rol` da 401 en la consola antes de elegir personaje.
- Las casillas del trueque (existencias e inventario) no son botones: no se llega con el teclado.
- No probado: fondo del escaparate (pide subir una imagen), pelea callejera (dos Thugs en el mapa; el combate es de «Prueba
  Moana»), plantillas de la Biblioteca.

## Para la dueña

### D1 · En el trueque hay dos botones de Persuasión

- **Ejemplo:** en la Botica, Pocahontas ve «Regatear · Tirar» (la tirada que puso el Máster: un intento, rebaja si la supera)
  y, abajo, «Tirar Persuasión», que tira sin límite y no cambia nada: solo apunta el resultado en el registro. Pocahontas tiró
  primero el segundo, sacó 13 y creyó que había gastado su intento.
- **Opción A:** dejarlo (el segundo sirve para regatear «de palabra» cuando el Máster no ha puesto tirada).
- **Opción B:** que «Tirar Persuasión» desaparezca cuando la tienda tiene una tirada habilitada de Persuasión.
- **Recomendación:** B: una sola forma de regatear por tienda, sin confusión.

### D2 · «Maldecir», «Editar objeto» y «Ocultar en la biblioteca» en el menú de la jugadora

- **Ejemplo:** Rapunzel hace clic derecho en la llave de misión que le acaba de dar Jasmine y puede maldecirla, cambiarle el
  nombre y la descripción, u ocultarla en la biblioteca.
- **Opción A:** dejarlo (somos amigos; el objeto es suyo).
- **Opción B:** «Maldecir» solo para el Máster (una maldición es cosa suya) y el resto igual.
- **Recomendación:** B, pero es gusto de mesa.
