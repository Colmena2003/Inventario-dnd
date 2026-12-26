# Registro de fallos del tablero (Mesa) · auditoría jugable 2026-12-26

Rama `cofre/aud-tablero` (desde `cofre/auditoria-jugable`). Todo contra el Supabase de mentira local, en la campaña
«Prueba Pocahontas»: el Máster y cinco jugadoras, cada una en su navegador. Las capturas están fuera del repositorio,
en la carpeta de datos de la auditoría (`AUD_DATOS/capturas/`, con el prefijo del recorrido: `t3-…`, `t6-…`).

## Fallos

### F-1 · Dos jugadoras tiran la iniciativa a la vez y la tirada de una se pierde · CORREGIDO Y VERIFICADO

- **Impacto:** se pierde un dato y se rompe la continuidad. Al empezar cada combate todas pulsan «Tirar iniciativa» a la
  vez; a una le desaparece el botón, ve «Tu iniciativa: N» y, sin embargo, no entra en la cinta. Nadie recibe aviso.
- **Cómo se reproduce:** el Máster mete a todos en combate (Ctrl+A, C); Aurora y Bella pulsan «Tirar iniciativa» en el
  mismo instante (`e2e/auditoria/t5c-ini-a-la-vez.ts`).
- **Evidencia:** la cinta del Máster y de las dos tiene a Aurora y no a Bella. La consola de Bella muestra un
  `403 (Forbidden)`. En t5 «b», con tres jugadoras pulsando una tras otra, también se perdió la de Ariel.
- **Causa:** `aplicar_accion` revisa, fila por fila, la versión y luego el permiso. El permiso lo compara con lo que tiene
  el servidor: el encuentro ya trae el puesto de la otra jugadora. Así parece que Bella «quita» un puesto ajeno, y salta
  «Solo el DM lleva la iniciativa…» (42501) antes de que la función conteste que había un choque de versiones. El
  navegador tomaba el 42501 como definitivo y tiraba la acción.
- **Arreglo:** commit `de1e7460`, en `src/store/sincroTablas.ts` (archivo compartido). Ante un 42501, el navegador baja
  lo nuevo. Si había algo nuevo, repite la acción encima: el reductor y el servidor la vuelven a mirar entera. Si no
  había nada nuevo, la quita y dice por qué, como antes. Vale para cualquier acción de jugadora que choque con otra en
  la misma fila: iniciativa, terminar turno, puertas…
- **Cómo lo comprobé:**
  - Prueba nueva en `src/store/sincroTablas.red.test.ts`: tres navegadores contra el servidor local y dos tiradas a la
    vez. Fallaba antes del arreglo y pasa después.
  - `npx vitest run src/store/` en verde (51) y tipos en verde.
  - En la web, recompilada (t6 «i»): las cinco jugadoras pulsan a la vez y entran las cinco. Hubo dos 403 en consola,
    recuperados solos. Las cinco se ven en la cinta del Máster tras unos segundos: con cinco a la vez, la última tardó
    unos 10 s en llegar a todos.
- **Propuesta aparte (no aplicada, necesita SQL y el sí de la dueña):** en `aplicar_accion`, no mirar el permiso de una
  fila cuyo número de versión ya no coincide (`continue when conflicto`). El servidor contestaría «choque» a la primera,
  sin el 403 ni la vuelta de más.

## Dudas de diseño (no cambiadas)

### D-1 · Al encender la visión, las jugadoras exploran el mapa entero antes de que dé tiempo a poner la oscuridad

- **Ejemplo de partida:** la Máster prepara una cueva a oscuras. Abre «Visión y luz» y enciende «Cada jugador ve lo que
  ven sus fichas». La luz por defecto es «Luz del día», y los radios de la luz solo salen con la visión encendida. Durante
  el segundo que tarda en pulsar «Oscuridad», cada jugadora «ve» la cueva entera y queda guardada como explorada.
  Después, a oscuras, todas ven el plano velado de toda la cueva: t3 «a», 609 casillas exploradas; captura
  `t3-c-izquierda-Blancanieves.png`. Hay que pulsar «Borrar lo explorado» para arreglarlo.
- **Opción A:** dejar elegir la luz de la escena antes de encender la visión. Encender la visión sale ya con esa luz.
- **Opción B:** mantener el panel como está y que lo visto en los primeros segundos tras encender la visión no se
  guarde como explorado, o que cambiar la luz justo después de encender la visión borre solo lo explorado.

### D-2 · «Quitar del mapa» (Supr) deja a la criatura en el combate

- **Ejemplo de partida:** en pleno combate, el Máster quita del mapa un goblin que huye. Sigue en la cinta con su
  iniciativa y su vida, aunque ya no tiene ficha. Al derrotar al resto, no sale «No quedan enemigos en pie» porque cuenta
  a ese goblin (t6 «f» y «h», captura `t6-h-derrotadas-Bella.png`: la «CD» sigue viva en la cinta).
- **Opción A:** quitar del mapa a una criatura que está en combate la saca también del combate (con Ctrl+Z para
  deshacerlo).
- **Opción B:** se queda en la cinta, pero marcada «fuera del mapa». No cuenta para «No quedan enemigos» y su turno se
  salta o avisa.

### D-3 · Fuera de su turno, una jugadora puede mover su ficha y tiene los ataques encendidos

- **Ejemplo de partida:** es el turno de Cenicienta. Ariel mueve su ficha con las flechas: gasta 5 de sus 10 pies, sin
  aviso. Su botón «Tirar ataque con Greatclub» también está activo (t6 «j», captura `t6-j-fuera-Ariel.png`). La app ya
  usa la reacción para las acciones preparadas, así que puede que sea a propósito: confiar entre amigos.
- **Opción A:** fuera de turno, mover y atacar salen apagados con «No es tu turno». Lo preparado y las reacciones siguen
  funcionando.
- **Opción B:** dejarlo libre, pero que el registro marque «fuera de su turno» y el Máster pueda deshacerlo.

### D-4 · No deja llevar una antorcha con un arma a dos manos guardada en la mano

- **Ejemplo de partida:** Cenicienta, con su Greatclub en la mano, intenta coger una antorcha: «Greatclub ocupa las dos
  manos» (t3, `t3b-antorcha.ts`). En el manual, «dos manos» se pide al atacar con el arma, no para llevarla. Ojo: el
  texto de la propiedad no está en el compendio local (`objetos.json` solo guarda la etiqueta), así que no lo he podido
  citar como pide la regla del proyecto. Por eso es una duda y no un fallo. Además, es una regla del inventario (lo
  comprueba `validarMovimiento`).
- **Opción A:** la antorcha va a la otra mano y el arma de dos manos queda «en una mano»: no se puede atacar con ella
  hasta soltar la luz.
- **Opción B:** como ahora: con un arma a dos manos equipada no cabe la luz.

## Observaciones de otras áreas (para quien las audita)

- **Carga (inventario):**
  - Ariel y Cenicienta (artífices de 2014) andan 10 pies, y las clérigas de 2024, 20. El Cofre las marca «Sobrecargado»
    y «Cargado».
  - Se nota mucho en la Mesa: «10 de 10 pies».
  - Habría que mirar si la carga variante del manual de 2014 se aplica por defecto, y también a los personajes de 2024.
- **Imágenes de criaturas (visual):** el navegador del Máster llena la consola de errores CORS al pedir los tokens de
  5e.tools (`Goblin.webp`, `Wolf.webp`). Parece que viene del contorno de la imagen (`--img` en `Token.tsx`, que se pide
  con CORS). El token se ve igualmente.
- **Velocidad de propagación:** con cinco a la vez, una acción que choca puede tardar unos 10 s en llegar a todos (ver
  F-1).

## Observaciones menores del tablero (sin arreglar)

- **Exploración en este navegador:** se guarda en `localStorage` una clave por cada vuelta de «Borrar lo explorado»
  (`mesa-explorado:…:<reinicio>:…`), y las vueltas viejas no se borran nunca.
- **Nombre accesible:** el nombre accesible de las criaturas (aria-label) dice «Criatura desconocida N» también para el
  Máster, aunque él ve el nombre real en la ficha.
- **Muertas en el combate nuevo:** tras terminar un combate, Ctrl+A y C mete también a las criaturas muertas en el
  combate nuevo (salen con «0/7 ?» en la cinta).
- **Títulos de las canciones:** sin red hacia YouTube, todas las canciones se llaman «Canción de YouTube», y en la lista
  no se distinguen.

## Bloqueado

- **Sonido real de la música y desfase en segundos:** en este PC se cortó la salida a YouTube. Se comprobó el estado que
  ve cada una (qué suena, pausa, siguiente, parada, incorporación tarde, recarga y volumen propio), no el audio.
- **Visión en la oscuridad (en gris):** las cinco personajes son humanas.
