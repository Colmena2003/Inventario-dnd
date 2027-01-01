# Registro de fallos: experiencia de escritorio (auditoría jugable, 2026-12-26)

Rama `cofre/aud-visual` (desde `cofre/auditoria-jugable`). Servidor local de mentira y campaña «Prueba Pocahontas».
Las capturas están fuera del repositorio, en la carpeta `auditoria-capturas/2026-12-26-visual/` junto a él, en este PC (nombre de archivo
entre paréntesis). Los recorridos que las sacan están en `e2e/auditoria/v1…v13`.

Estados: **corregido y verificado** · **pendiente** · **duda de diseño**.

## Fallos, por importancia

### 1. El editor de criatura perdía todo lo escrito con Escape, la cruz o un clic fuera
- **Recorrido:** Bestiario › «Apuntar criatura» › escribir el nombre › Escape (o la cruz, o un clic en el fondo).
- **Evidencia:** se cerraba sin preguntar y se perdía la ficha (`v3-1920-bestiario-editor.png`, salida de `v3-jugadora.ts`).
  El resto de editores ya preguntaba («¿Cerrar sin guardar?»), como pide la regla de la interfaz.
- **Arreglo:** `18ffbf56`. Escape, la cruz y el velo pasan por `useCerrarSinPerder`; Cancelar sigue descartando.
- **Verificación:** `v7-verificar.ts` a 1920 y 1366 en Chromium y a 1920 en Chrome: las tres formas preguntan,
  «Seguir editando» conserva lo escrito, sin tocar nada cierra a la primera y guardar sigue funcionando
  (`v7-1366-criatura-pregunta.png`).
- **Estado:** corregido y verificado.

### 2. El espectador veía botones para apuntar y editar criaturas; rellenaba la ficha y al final se le negaba
- **Recorrido:** como espectadora (Rapunzel), Bestiario › «Apuntar criatura» › escribir › «Añadir al bestiario».
- **Evidencia:** «Modo espectador: solo puedes mirar» después de rellenar la ficha (`v5-1920-espectadora-Bestiario.png`,
  `v6-espectadora-bestiario-guardar.png`). En la ficha de la criatura también veía Editar, Encuentro, Abatida y Subir imagen.
- **Arreglo:** `18ffbf56`. Ocultos al espectador, como ya pasaba con los botones de los retratos.
- **Verificación:** `v7-verificar.ts` (1920, 1366, Chrome): la espectadora no los ve; la jugadora sí
  (`v7-1920-espectadora-criatura.png`).
- **Estado:** corregido y verificado.

### 3. Despensa: «Pasa el tiempo» anunciaba un cambio que no se hacía (espectador)
- **Recorrido:** espectadora › Despensa › «Pasa el tiempo · −1».
- **Evidencia:** aviso «Pasa el tiempo: −1 de saciedad a todos», pero la saciedad seguía en 7/7 y la hora igual
  (`v6-espectadora-despensa.png`).
- **Arreglo:** `4ff9492e` (archivo de la zona de inventario: cambio mínimo, commit aparte). El espectador ya no ve
  «Pasa el tiempo», los descansos de la Despensa ni «Añadir comida».
- **Verificación:** `v7-verificar.ts`: la espectadora no los ve y la jugadora sí (`v7-1920-espectadora-despensa.png`).
- **Estado:** corregido y verificado.

### 4. Al cerrar un menú con Escape se perdía el foco; el botón de un menú abierto no lo cerraba
- **Recorrido:** con el teclado, ☰ › Intro › Escape; hoguera › Intro › Escape; y con el ratón, hoguera › clic › clic.
- **Evidencia:** `v11-menus.ts` antes del arreglo: foco en `BODY` tras Escape en los dos menús, y «otro clic cierra=false»
  (el segundo clic lo cerraba y lo volvía a abrir).
- **Arreglo:** `12a7018e`. Con Escape desde dentro, el foco vuelve al botón que abrió el menú; pulsar ese botón ya no
  cuenta como clic fuera. Vale para todos los menús de botón (descansos, opciones de cada columna, menú del registro…).
- **Verificación:** `v11-menus.ts` a 1920 y 1366 en Chromium y a 1920 en Chrome: foco de vuelta en «Secciones del cofre» y
  en «Descansos y paso del tiempo», segundo clic cierra, clic fuera cierra, elegir una opción sigue funcionando.
- **Estado:** corregido y verificado.

### 5. Buscador (Ctrl+K): «sigilo» no daba nada al DM ni al espectador, sin decir por qué
- **Recorrido:** Máster › Ctrl+K › «sigilo».
- **Evidencia:** «No hay nada con ese nombre.», aunque la ventana de atajos pone «sigilo» de ejemplo (`v1-dm-1920-buscador.png`).
- **Arreglo:** `00143b6f`. Sin personaje propio, el mensaje añade que las tiradas de habilidad y salvación salen cuando
  juegas con un personaje.
- **Verificación:** `v7-verificar.ts` (1920, 1366, Chrome); la jugadora sigue viendo «Sigilo» para tirar (`v7-1920-buscador-dm.png`).
- **Estado:** corregido y verificado.

### 6. Nombres largos cortados sin forma de leerlos (Inicio y Biblioteca)
- **Recorrido:** jugadora con el nombre «Blancanieves de los Siete Enanitos y del Bosque Encantado del Reino»; 30 fichas
  «Amuleto número N de la colección de la princesa Jasmine…» en la Biblioteca (alta rápida con Intro).
- **Evidencia:** la vista previa de la campaña en Inicio y la columna Nombre de la Biblioteca cortan con «…» y la ayuda
  no traía el nombre (`v5-1920-inicio.png`, `v12-1366-biblioteca-muchas.png`).
- **Arreglo:** `00143b6f` (Inicio) y `0967f8d1` (Biblioteca, zona de inventario: solo el texto de la ayuda, commit aparte).
- **Verificación:** `v13-titulo.ts` a 1366 como Máster y como jugadora: la ayuda empieza por el nombre entero.
- **Estado:** corregido y verificado.

## Pendientes (no los he tocado)

- **La ficha (Individual) enseña al espectador Daño, Curar, Temp., Descanso corto/largo y «Añadir» condiciones y efectos.**
  Al pulsarlos sale «Modo espectador: solo puedes mirar», así que no rompe nada, pero confunde
  (`v5-1920-espectadora-Individual.png`). Ocultarlos toca varias piezas de la ficha: lo dejo propuesto.
- **Despensa: «Comer» sigue visible para el espectador**, aunque deshabilitado mientras no se elige comida.
- **Biblioteca escribe «po» como texto en el valor** (`v1-dm-1920-Biblioteca.png`); la regla de la interfaz pide `Moneda`/`Precio`.
  Es de la zona de economía.
- **Un 401 en la consola al entrar por primera vez** con el código (jugadoras y espectadora). No se ve nada raro en la pantalla.
- Diálogos con `role="dialog"` sin `aria-modal` (panel de Ajustes, filtros, Vida, condiciones, bolsa de monedas, filtros del
  Compendio): el foco no queda atrapado. Funcionan con Escape; no los he cambiado.
  *(2027-01-01: se quedan así, son flotantes y no tapan lo de detrás; al cerrarlos con Escape el foco vuelve a su botón.)*

## Dudas de diseño (decide la dueña)

1. **El registro abierto tapa los botones de la cabecera de cada pantalla** («Apuntar criatura», «Apuntar a alguien»…) y se
   recuerda abierto al recargar (`v3-1920-fallo-bestiario_escape.png`).
   A) Dejarlo como está: se cierra con R o la cruz. B) Que las pantallas dejen hueco a la derecha mientras está abierto.
   *Recomiendo A* (el lienzo es fijo y B lo estrecharía todo); como mucho, que no se recuerde abierto al recargar.
2. **Escape no cierra el registro** (la ayuda dice «Esc: cerrar el diálogo o el menú abierto»; el registro es un panel).
   A) Seguir así (R lo abre y lo cierra). B) Que Escape lo cierre si el foco está dentro. *Recomiendo B.*
3. **Cancelar descarta sin preguntar** en el Diario (editor en la página), el editor de objeto, el de personaje, Datos de la
   campaña, Atlas e Investigación, mientras que Escape y la cruz sí preguntan.
   A) Cancelar es una decisión explícita: se queda así. B) Que Cancelar también pregunte si hay cambios. *Recomiendo A.*
4. **«Homebrew» en la interfaz** (botón del panel de rasgos, «Clase homebrew» en el creador). Es inglés, pero parece un
   término elegido. A) Dejarlo. B) «Casero» o «Propio». *Recomiendo A* si la mesa lo usa así.
5. **«Cambiar de campaña» y «Volver a las campañas» salen sin preguntar.** No se pierde nada (es salir).
   A) Así. B) Pedir confirmación. *Recomiendo A.*
6. **A 1366×768 todo el Cofre se ve al 71 %**: la letra pequeña es difícil de leer (ya estaba en el análisis de ergonomía
   del 2026-12-24). A) Dejarlo. B) Un tamaño de letra mayor para portátil. Sin recomendación nueva: ya está propuesto.

## Lo que se revisó y estaba bien

Las 12 secciones del Cofre como Máster, jugadora y espectadora a los dos tamaños, sin nada fuera de la pantalla ni textos
en inglés propios. Ventana de atajos e «Invitar»: el foco no se escapa con Tab y vuelve al botón al cerrar. Registro: el
doble Intro no duplica el mensaje, una palabra de 80 letras se parte dentro de la tarjeta y los mensajes siguen tras
recargar. Diario: el doble clic en Guardar crea un solo documento y sigue tras recargar. Atlas, Investigación y Personajes
conocidos preguntan antes de perder lo escrito. Copia de campaña: se descarga y se abre como campaña nueva. Sin errores de
consola en los recorridos, salvo el 401 de arriba.
