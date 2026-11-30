# Decisiones antes del tablero (A.6)

Las 7 preguntas de la sección A.6 de `ANALISIS.md`, con las opciones que hay para **este** proyecto (Supabase, una
mesa de amigos, la estética medieval y lo ya hecho en el Listado A), y una recomendación para cada una. La dueña decide;
lo que elija se apunta en «Decisión» y pasa a ser la regla para el Listado B. **Todas decididas el 2026-11-30.**

Escrito el 2026-11-30. Prueba del motor: rama `prueba/pixi-lienzo` (`/prueba-pixi.html`).

---

## 1. Motor del lienzo

| Opción | A favor | En contra |
|---|---|---|
| **PixiJS 8** (WebGL, con WebGPU opcional) | Pensado para miles de sprites; filtros y máscaras para la **niebla, la luz y la visión** (B6); lo usan Foundry y Owlbear para lo mismo. Se carga solo al abrir el tablero, así que no engorda el paquete principal (A5.2). | Más bajo nivel que Konva: los menús, la selección y la regla hay que hacerlos a mano. Sin componentes de React oficiales que valgan la pena (se envuelve en un componente). |
| **Konva** (lienzo 2D) | Más sencillo: selección, transformar y arrastrar ya vienen hechos; buena integración con React (`react-konva`). | Dibuja con el lienzo 2D: con 100 fichas y un mapa grande va justo en tableta, y la luz y la niebla con varias fuentes de visión son lentas o hay que hacerlas aparte. |
| **Lienzo propio** (2D o WebGL a mano) | Ninguna dependencia. | Meses de trabajo para llegar a lo que PixiJS ya trae. |
| **three.js** | Ya está en la app para los dados 3D. | Es 3D: para un tablero 2D es más pesado y más complicado. Mejor dejarlo para los dados. |

**Prueba con PixiJS 8.23** (rama `prueba/pixi-lienzo`; mapa de 8000×5000 px pintado al azar, partido en mosaicos de
2048 px, cuadrícula de 5 pies y fichas con marco de latón que se mueven sin parar; equipo de la dueña, NVIDIA RTX 2060,
pantalla de 240 Hz, ventana de 1024×768):

| Caso | fps | Peor fotograma |
|---|---|---|
| 100 fichas, mapa entero a la vista o con zoom 0,4, 1 y 2 | 236–240 (el tope de la pantalla) | 4–26 ms |
| 500 fichas | 240 | 8 ms |
| 1000 fichas | 185 | 17 ms |
| Mapa en una sola textura de 8000 px en lugar de mosaicos | 239 | 12 ms |
| Mapa de 16000×10000 px | 239 | 9 ms |

En escritorio sobra con mucho: el objetivo de B9 (60 fps con 100 fichas y 8000 px) se cumple con 1000 fichas. **Falta
medirlo en una tableta de verdad**: la emulación de tableta del navegador usa la misma tarjeta gráfica y además frena la
pantalla al escalarla (dio 39 fps), así que no sirve como medida. Para probarlo, arrancar Vite con `--host` y abrir
`http://<ip-del-ordenador>:5174/prueba-pixi.html` en la tableta. La textura máxima de este equipo es de 16384 px, pero
muchas tabletas se quedan en 4096 u 8192: por eso los **mosaicos de 2048 px** son la forma segura, y ya se ven bien.

**Recomendación: PixiJS 8**, con el mapa en mosaicos de 2048 px, cargado solo al abrir el tablero y envuelto en un
componente propio (sin `@pixi/react`). Konva solo valdría si nunca fuera a haber luz ni visión, y B6 las pide.

**Decisión (2026-11-30): PixiJS 8**, como se recomienda. Falta medir en una tableta de verdad antes de cerrar B1.

---

## 2. Autoridad: ¿quién manda en lo que pasa?

| Opción | A favor | En contra |
|---|---|---|
| **Confiar entre amigos** (lo que hay): cada navegador calcula y tira; Postgres comprueba **permisos y versiones** con `aplicar_accion`; Realtime para lo efímero (A1.6). | Ya está hecho y probado; sin coste nuevo en Supabase; rápido. Un jugador no puede tocar lo que no es suyo (lo frena el servidor). | Quien sepa abrir la consola puede trucar **sus propias** tiradas o mover su ficha más de la cuenta. |
| **Servidor con autoridad**: una Edge Function tira los dados (tiradas firmadas), calcula la visión y valida el movimiento. | Nadie puede hacer trampas. | Mucho trabajo; cada tirada pasa por el servidor (más lenta); gasto de funciones en Supabase; y casi todo lo que ya hay se reescribe. |
| **Mixto**: confiar, pero con **tiradas firmadas opcionales** por campaña (solo las tiradas pasan por una función). | El Máster que quiera puede tenerlas. | Una pieza más que mantener. |

**Recomendación: confiar entre amigos** como ahora, y dejar las tiradas firmadas en el Listado B10 por si alguna mesa
las pide. Es una mesa de amigos: el riesgo es bajo y el coste de la otra opción, muy alto.

**Decisión (2026-11-30): confiar entre amigos**, como ahora. Tiradas firmadas, si acaso, en B10.

---

## 3. ¿Qué se filtra en el servidor?

Lo que el servidor no manda, un jugador no puede verlo ni en la pestaña de red. Lo que se manda y se esconde en
pantalla, sí.

| Opción | A favor | En contra |
|---|---|---|
| **Mínimo**: lo que ya filtra `fila_para`/`nivel_fila` (criaturas ocultas, notas y documentos del Máster, objetos ocultos y sin identificar con el SQL 15) **más las fichas, dibujos y notas de la capa del Máster** del mapa. | Encaja con lo que hay: una ficha en la capa del Máster es una fila con `acceso = 'ninguno'`. Barato. | La posición de las fichas **visibles** que un jugador no ve por niebla o muros sí le llega (se esconde solo en pantalla). |
| **Mínimo + niebla manual en el servidor**: además, las fichas que caen bajo la niebla que pinta el Máster (B6.1) no se mandan. | Tapa el caso más común (la sala que aún no han abierto). | El servidor tiene que saber dónde está la niebla y recalcular al moverla. |
| **Todo, con visión**: el servidor calcula qué ve cada personaje (muros, luz, sentidos) y solo manda eso. | Ni con la consola se ve nada. | Muy caro: geometría de visión en Postgres o en una función por cada movimiento. Ni Foundry ni Roll20 lo hacen del todo. |

**Recomendación: el mínimo**, y que el Máster use la **capa del Máster** (fichas ocultas) para lo que de verdad tiene
que estar escondido, como la emboscada. La niebla tapa en pantalla. Si un día hace falta, la segunda opción se puede
añadir sin rehacer nada.

**Decisión (2026-11-30): el mínimo más la capa del Máster.** La niebla tapa solo en pantalla.

---

## 4. Cuadrícula y diagonales

**Cuadrícula:** cuadrada primero. La hexagonal y la isométrica quedan en B10 (más adelante o nunca).

| Diagonales | A favor | En contra |
|---|---|---|
| **5 pies cada una** | Regla del Manual del jugador en 2014 y en 2024; la más rápida de contar. | Moverse en diagonal sale «barato» (un círculo de 30 pies es un cuadrado). |
| **5-10-5** (alternando) | Variante de la Guía del Máster de 2014; más realista. | Hay que contar; algunas mesas la odian. |
| **Euclídea** (distancia real) | Exacta; la que piden las plantillas redondas. | No casa con las casillas; números con decimales que se redondean a 5. |

**Recomendación:** **5 pies por defecto** para moverse y medir, con **5-10-5 como opción de la campaña** (Ajustes ›
Reglas de la partida), y euclídea solo para lo que no va por casillas (fichas sin imán, alcances de luz y visión). Todo en
pies, como siempre.

**Decisión (2026-11-30): regla de mesa que elige el Máster** (ver «Reglas de mesa» abajo). Cuadrícula cuadrada; 5 pies por defecto y 5-10-5 como opción; euclídea solo para lo que no va por casillas.

---

## 5. Plantillas de área sobre casillas

Qué casillas cubre un cono, una esfera o una línea. Hay que elegir una regla y escribirla, porque cada VTT hace una cosa:

| Regla | Cómo se decide | A favor | En contra |
|---|---|---|---|
| **El centro de la casilla** | Una casilla está dentro si su centro está dentro de la plantilla. | Es la que usa Foundry por defecto; sencilla de calcular y de explicar; en la práctica equivale a «cubre al menos la mitad». | En los bordes de un cono estrecho puede dejar fuera casillas que se tocan. |
| **Al menos la mitad de la casilla** | Se mide el área cubierta. | Es la idea de la regla de la Guía del Máster para áreas sobre cuadrícula. | Más cálculo; casi siempre da lo mismo que el centro. |
| **Cualquier parte** | Toca la casilla, la casilla cuenta. | Generosa con el que lanza. | Una bola de fuego de 20 pies acaba cubriendo mucho más de lo que debe. |

Además: el **origen** de una esfera, un cubo o un cilindro va en una **esquina de casilla**; el de un cono o una línea,
en el **borde de la ficha** que lanza; la **emanación** (2024) sale del borde de la ficha y la incluye o no según el
conjuro. Una criatura grande está dentro si **alguna** de sus casillas lo está.

**Recomendación: el centro de la casilla**, con esas reglas de origen, y que el Máster pueda añadir o quitar a mano a
alguien de la lista antes de confirmar (B5 ya lo pide).

**Decisión (2026-11-30): regla de mesa que elige el Máster** (ver «Reglas de mesa» abajo): centro, al menos la mitad o cualquier parte, con el centro por defecto. Las reglas de origen de arriba valen para las tres, y el Máster puede añadir o quitar a alguien a mano antes de confirmar.

---

## 6. Tamaño máximo de mapa y cuota de imágenes

Lo que hay (A1.10): mapas de hasta **8000 px** de lado y **16,7 Mpx** en total (por Safari en iPad), en WebP, con
miniaturas, y una cuota **provisional de 200 MB por campaña** que solo avisa. El plan gratuito de Supabase da **1 GB de
almacenamiento** para todo y 5 GB de salida al mes. Un mapa grande pesa de 1,5 a 5,3 MB, y una sesión de cinco personas
con tres mapas nuevos baja unos 50 MB.

| Opción | A favor | En contra |
|---|---|---|
| **Dejarlo así**: 8000 px, 200 MB por campaña, solo aviso. | Ya está. | Con 1 GB caben unas cinco campañas llenas; nada impide pasarse. |
| **8000 px y 200 MB con bloqueo**: al pasar del 100 %, no deja subir más hasta borrar. | Nadie se come el espacio de los demás. | Hay que borrar mapas viejos para seguir. |
| **Bajar a 100 MB** por campaña | Caben diez campañas. | 20–60 mapas grandes por campaña. |
| **Pasar a un plan de pago** de Supabase (100 GB) | Sin preocuparse. | Cuesta dinero cada mes. |

**Recomendación: 8000 px y 200 MB con bloqueo**, y un botón en Recursos para ver qué mapas pesan más y borrarlos. Si las
campañas crecen, plantear el plan de pago entonces.

**Decisión (2026-11-30): 8000 px y 200 MB por campaña con bloqueo**, y en Recursos la lista de los mapas que más pesan para borrarlos.

---

## 7. Licencias

- Lo que suben los usuarios (mapas, fichas, retratos) es **suyo**: la app solo lo guarda para su campaña y no lo comparte
  con otras.
- **No se mete arte** de Roll20, Foundry ni Baldur's Gate 3 en el tablero (marcos, fichas, efectos). El arte propio sale
  de `diseno/` y de las hojas hechas con ChatGPT, como los iconos de conjuros.
- **Excepción ya acordada:** los iconos de acción, adicional y reacción de bg3.wiki (`IconoAccion.tsx`). Son arte de
  Larian: valen en una app privada entre amigos, pero si algún día la app se abre al público habría que cambiarlos por
  unos propios.
- Las reglas y los textos salen de las fuentes oficiales vía 5etools, como el compendio: lo mismo, bien para uso
  privado; antes de abrirla al público, quedarse con lo del **SRD 5.1 y 5.2** (licencia CC BY 4.0).

**Recomendación:** escribir esto tal cual en `DECISIONES.md` y en Ajustes una línea para el que sube imágenes («Lo que
subes es tuyo y solo lo ve tu campaña»).

**Decisión (2026-11-30): así**, como se propone. Va a `DECISIONES.md`; la línea de Ajustes para quien sube imágenes, con A5.1.

---

## Reglas de mesa: lo que depende del gusto del Máster

Decidido por la dueña el 2026-11-30 al contestar las preguntas 4 y 5: **toda regla que dependa más del gusto del Máster
que del manual no se fija en la app, se pregunta.**

- **Al crear la campaña**, el asistente tiene un paso «Reglas de la mesa» que pregunta cada una.
- **Después**, el Máster las cambia en Ajustes › Reglas de la partida.
- **Las preguntas son visuales**: cada opción con un ejemplo animado que enseña la diferencia. Por ejemplo, un personaje
  que cruza la cuadrícula en diagonal con «5 pies» y con «5-10-5», y el contador de pies de cada uno; o el cono de un
  enemigo sobre la cuadrícula con las casillas que caen dentro según «centro», «al menos la mitad» o «cualquier parte».
- Cada regla tiene una opción por defecto (la del manual o la más común), para quien no quiera pensarlo.

Primeras reglas de mesa: **diagonales** (pregunta 4) y **plantillas de área** (pregunta 5). Otras que encajan y hay que
revisar antes de hacer el paso del asistente (algunas ya existen como ajuste suelto y pasarían aquí): flanqueo (regla
opcional de la Guía del Máster), PV de los monstruos tirados o medios, iniciativa por grupos, cómo se calcula el
crítico, la carga (normal o variante), descansos (normales, heroicos o realistas) y los automatismos de A5.7. Las que ya
dependen de la edición (2014/2024) siguen yendo con la edición, no aquí.

Va en el tablero (B1, junto a la cuadrícula), pero el paso del asistente y los ejemplos animados se pueden hacer antes,
porque no necesitan el lienzo.
