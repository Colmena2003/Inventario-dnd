# Registro de fallos: el Cofre fuera del combate · auditoría jugable 2ª vuelta (2026-12-31)

Rama `cofre/aud2-cofre` (sale de `cofre/auditoria-2`). Campaña de prueba «Prueba Pocahontas» en el Supabase de mentira de
este PC, con el Máster, tres jugadoras a la vez (Blancanieves, Cenicienta, Aurora) y una espectadora, cada una en su
navegador y sin cerrarlos entre pasos (`e2e/auditoria/c-vivo.ts`). Cada arreglo se repitió en la web construida con el
cambio, con las pantallas de las partes y lo que guarda el servidor (`leer_tablas`). Lo que se probó y lo que no:
`matriz-cofre.md`. Capturas fuera del repositorio, en `auditoria-capturas/2026-12-31-cofre/` junto al proyecto (salen
códigos de campaña de prueba: no subirlas).

## Corregidos y verificados (por importancia)

### C1 · A quien llega tarde a lo último le salía «Compra hecha» sin haber comprado (alta: dinero y objetos que parecen cambiar de manos)
- **Recorrido:** Blancanieves y Cenicienta meten las dos últimas Potion of Healing en la cesta y pulsan «Comprar» a la vez.
- **Evidencia:** la compra era correcta en el servidor (una compra; Cenicienta seguía con 215 po y sin pociones), pero
  Cenicienta veía a la vez «Alguien se te ha adelantado: No quedan tantos» y la animación «Compra hecha · Trato cerrado ·
  Todo ha cambiado de manos · Entregas 90 · Recibes 2 × Potion of Healing». Captura `p11-C.png`.
- **Causa:** la animación sale al ver el trato cerrado en el estado de este navegador, que ya llevaba la compra aplicada
  antes de que el servidor contestara.
- **Arreglo:** `6fd6b626`. El resumen espera a que no queden cambios por enviar y solo sale si el trato sigue cerrado en
  el estado guardado (`resumenesConfirmados`, `src/domain/resumenTrato.ts`; `src/ui/tiendas/ResumenTrueque.tsx`). Prueba en
  `resumenTrato.test.ts`.
- **Comprobado:** mismo recorrido con el último Acid ×2: la que gana ve «Compra hecha» y paga (193 → 148); la otra solo
  «Alguien se te ha adelantado» y su dinero no se mueve. Captura `v1-B.png`.

### C2 · El Diario perdía la nota a medio escribir al recargar o cerrar la pestaña (alta: se pierde lo escrito)
- **Recorrido:** Blancanieves › Diario › Nueva nota, escribe título y texto, recarga la página (F5) y vuelve al Diario.
- **Evidencia:** la nota había desaparecido sin aviso. Cambiar de sección y volver sí la conservaba (solo en memoria).
- **Arreglo:** `68bb17e6`. Lo que se escribe se guarda también en el navegador (`cofre:diario-a-medias`) y vuelve al
  abrir el Diario; guardar o cancelar lo olvida (`src/ui/Diario.tsx`).
- **Comprobado:** tras recargar sale el editor con «A medias» y el texto; tras «Cancelar» y recargar, ya no. Captura
  `v5-diario.png`.

### C3 · Cerrar la tienda con gente dentro la echaba sin decir nada (media: parecía un fallo; quedaba la ficha flotante)
- **Recorrido:** Blancanieves en el escaparate (con el ratón sobre un objeto) y Cenicienta en el trueque; el Máster pulsa
  «Cerrar la tienda».
- **Evidencia:** las dos ventanas se cerraban sin aviso y a Blancanieves se le quedaba la ficha del objeto flotando sobre
  «No hay ninguna tienda abierta». Captura `p20-B.png`. (Anotado sin arreglar en la 1ª vuelta.)
- **Arreglo:** `a934df9a`. Aviso «El Máster ha cerrado <tienda>», también en la tienda de la Mesa (`useTiendaQueSeCierra`,
  `src/ui/tiendas/VentanaTienda.tsx`, `src/ui/Tiendas.tsx`, `src/ui/mesa/TiendaEnMesa.tsx`); la ficha flotante se va si
  su ranura desaparece (`src/ui/Tooltip.tsx`, vale para cualquier ventana).
- **Comprobado:** las dos ven el aviso y no queda ficha flotante (`v2-B.png`); igual con la tienda abierta desde el
  vendedor del mapa.

### C4 · Un trueque que se dejaba vacío se quedaba abierto para siempre (media: sincronía)
- **Recorrido:** Cenicienta entra en «Trueque» y sale sin poner nada (o se lo cierra el Máster). Luego Blancanieves y
  Aurora entran en «Trueque».
- **Evidencia:** el trueque de Cenicienta seguía «propuesto» en el servidor y en «Trueques en marcha» del Máster, y a
  Blancanieves la mandaba directamente a «Ayudar a Cenicienta», que ya no estaba (captura `p28-B.png`). (Anotado sin
  arreglar en la 1ª vuelta.)
- **Arreglo:** `b24c2bf8`. Al salir de la tienda, el trueque propio que esté vacío se cancela solo, sin animación de «Sin
  trato» (`src/ui/tiendas/Trueque.tsx`; `conResumen` en `src/domain/resumenTrato.ts`, con prueba). Con el doble montaje de
  React en desarrollo no se cancela.
- **Comprobado:** Cenicienta y Aurora entran y salen: abiertos en el servidor 1 → 0, sin animación.

### C5 · «Al mapa» ponía el cofre encima de una ficha o de otro cofre (media: tapa a una jugadora)
- **Recorrido:** Máster › Botín y tiendas › Al mapa con las jugadoras en el centro del mapa.
- **Evidencia:** el cofre cayó en la casilla de Aurora y la tapaba; un segundo cofre cayó encima del primero
  (captura `v7.png`).
- **Arreglo:** `427beb1f` (zona de la Mesa, cambio mínimo). El botón busca la casilla libre más cercana al centro con
  `colocarCerca` (`src/ui/mesa/CapaFichas.tsx`, `soltarEn(…, libre)`; `src/ui/mesa/EsqueletoMesa.tsx`). Arrastrarlo sigue
  dejándolo donde se suelta.
- **Comprobado:** un Arcón de madera nuevo cae en 13,9, libre, junto al grupo.

### C6 · La cesta del escaparate se vaciaba al recargar (baja: uso)
- **Recorrido:** Blancanieves mete dos Alchemist's Fire en la cesta y recarga.
- **Arreglo:** `f0619494`. La cesta se guarda en el navegador por tienda y personaje (`src/ui/tiendas/Escaparate.tsx`); lo
  agotado lo quita `lineasVivas` como siempre.
- **Comprobado:** tras recargar sigue «Alchemist's Fire ×2 · 90».

### C7 · El registro de un cofre decía que las monedas iban al alijo (baja: texto)
- **Evidencia:** «abre Cofre herrado forzando la cerradura (16): Crossbow Bolts (20) y 8 po → al alijo de la party», pero
  las 8 po fueron a la bolsa común (200 → 208), como debe ser.
- **Arreglo:** `33ce67d4` (`src/domain/accionesCofres.ts`, prueba en `cofres.test.ts`): «→ al alijo de la party (las
  monedas, a la bolsa común)» o «→ a la bolsa común».

### C8 · La espectadora en la tienda: «Elige tu personaje» y «Preparando el trueque…» para siempre (baja: texto)
- **Arreglo:** `fbe311b4` (`Escaparate.tsx`, `Trueque.tsx`): «Modo espectador: solo puedes mirar».
- **Comprobado:** con Rapunzel en los dos lados de la tienda.

## Comprobado sin fallo

Crear tienda con plantilla, ciudad y reputación; precios con −10 % en todas las pantallas; tope de la cesta; doble clic en
«Comprar»; lo comprado se junta con la pila; trueque con monedas (215 → 193) y la Greatclub vendida sube a los estantes;
tiradas de la tienda (CD 15 fallida sin rebaja; CD 2 con éxito: 150 → 120 solo para quien tiró, y paga 120; la CD no llega
al servidor de la jugadora); trastienda (llamar, pedir tirada, abrir); reposición al pasar un día (0 → 2 en las dos
pantallas); tienda desde el vendedor del mapa; soltar y coger objetos y monedas del suelo, también dos a la vez; petición
de un objeto que su dueña deja en el suelo («ya no lo tiene»); cofre forzado por dos a la vez (diez intentos, abre con 16
contra CD 15, con desventaja por sobrecarga) y cofre con llave; maldición (no se quita, ni se da, ni se suelta) y
levantarla el Máster; «Recuperar» solo del Máster; Atlas (mapa, marcas, secreta escondida en pantalla, la del Máster no
la cambia la jugadora); investigación (tablero, nota, la de otra solo se mira); Diario privado y compartido (lo privado no
llega a otra); PNJ con notas secretas y pasado solo a Blancanieves (el secreto no llega a nadie); espectadora sin botones
que cambien nada. `npm test` entero en verde (3956) y tipos sin errores.

## Pendiente (menor, sin arreglar)

- Un objeto maldito y equipado sigue ofreciendo «Dar a», «Dejar en el suelo», «Meter en» y «Eliminar» en el clic derecho;
  al pulsarlos dice «está maldito: no se puede desequipar» y no pasa nada.
- «Llamas a la puerta: Madre lo pensará»: los avisos usan la primera palabra del vendedor («Madre Gothel» → «Madre»).
- Coger del suelo dice «Cenicienta ha movido 3 × Potion of Healing a Cenicienta».
- Cada intento de forzar un cofre abre la ventana de la apertura en las pantallas de todos, también en el Cofre, y hay que
  cerrarla a mano.
- Si una compra la rechaza el servidor, la cesta de quien llega tarde queda vacía (lo que quería ya está agotado).
- No probado: servicios en esta vuelta, editor de tienda (vaciar, objeto nuevo, fondo), sintonización desde la web,
  plantillas de la Biblioteca, piezas secretas del tablero de investigación.

## Para la dueña

### D1 · Abrir la trastienda a una jugadora se la abre a toda la party
- **Ejemplo:** Blancanieves llama a la trastienda de la Botica; el Máster le pide Persuasión, saca un 3 y aun así le abre.
  El aviso dice «abre la trastienda… a Blancanieves», pero Cenicienta, que no ha llamado, ya puede ver y comprar la
  Potion of Greater Healing de atrás.
- **Opción A:** dejarlo así (la party suele ir junta; el aviso podría decir «a la party»).
- **Opción B:** que se abra solo para quien llamó (pide cambiar la regla de la trastienda y probablemente SQL).
- **Recomendación:** A, cambiando el texto del aviso para que no engañe.

### D2 · Tras la tirada en la tienda, la jugadora ve la CD
- **Ejemplo:** Cenicienta tira «Regatear» y la ventana del resultado dice «Éxito · CD 2». El editor dice que «la CD o el
  porcentaje no les llegan», y antes de tirar es verdad, pero después la ve y sabe cuánto pedir la próxima vez.
- **Opción A:** dejarlo (como al forzar un cofre, se cuenta al acabar).
- **Opción B:** el resultado dice solo «Éxito» o «Fallo» y la CD la ve solo el Máster.
- **Recomendación:** B, que es lo que promete el editor.

### Lo secreto del Atlas y del tablero de investigación llega al navegador de las jugadoras
- La marca secreta del Máster («Guarida secreta de los Stabbington») no se ve en pantalla, pero sus datos sí llegan al
  navegador de Blancanieves. Está decidido así en `ATLAS.md` y `TABLERO-INVESTIGACION.md` («confiamos en los jugadores»),
  pero choca con la regla 5.4 de `AGENTS.md` («lo secreto no llega al navegador del jugador si el servidor puede
  filtrarlo»). Arreglarlo pide SQL (`nivel_fila` y `nivelFila` para `atlas` e `investigacion`): no se ha tocado. Hay que
  decidir cuál de los dos documentos manda.

### Viajes del Atlas en kilómetros
- No existen todavía (fase 4 de `docs/hoja-de-ruta/ATLAS.md`). Bloqueado para la auditoría.
