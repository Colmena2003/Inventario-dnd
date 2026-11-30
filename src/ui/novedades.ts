// Registro de actualizaciones que ven los jugadores en Ajustes, contado para quien la usa (qué puede hacer ahora), no
// para quien la programa.
//
// Desde el 2026-11-30 cada entrada nueva va en SU PROPIO ARCHIVO dentro de `src/ui/novedades/` (lee allí LEEME.md):
// así dos ordenadores pueden añadir novedades a la vez sin chocar al fusionar. No añadas nada a ANTERIORES.
// Las de antes siguen aquí, con su id de fecha y sufijo (2026-11-02b).

export type TipoCambio = 'nuevo' | 'cambio' | 'arreglo' | 'quitado';

export type Novedad = { id: string; titulo: string; cambios: { tipo: TipoCambio; texto: string }[] };

/** Las entradas sueltas de `src/ui/novedades/`, un archivo cada una (`export default { id, titulo, cambios }`). */
const SUELTAS: Novedad[] = Object.values(import.meta.glob<Novedad>('./novedades/*.ts', { eager: true, import: 'default' }));

/** Todas, de la más nueva a la más vieja: el orden es el del id, que Ajustes usa para el punto de novedades. */
export const ordenarNovedades = (lista: Novedad[]): Novedad[] =>
  [...lista].sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));

/** Las entradas de antes del 2026-11-30, congeladas. */
const ANTERIORES: Novedad[] = [
  {
    // «zs»: después de la «zr» de hoy
    id: '2026-11-30zs',
    titulo: 'El espacio de las criaturas grandes, bien leído',
    cambios: [
      { tipo: 'arreglo', texto: 'Si un rasgo de una criatura dice cuánto ocupa («occupies a 20-by-20-foot space», «ocupa un espacio de 15 pies»), se coge esa medida y no otra que salga antes en el texto, como la línea de su aliento.' },
    ],
  },
  {
    // «zr»: la otra línea de trabajo ha llegado hoy hasta la «z»; así va después y sale como nueva
    id: '2026-11-30zr',
    titulo: 'Elegir la opción al usar un rasgo',
    cambios: [
      { tipo: 'nuevo', texto: 'Los rasgos en los que se elige algo cada vez que se usan tienen en su tarjeta «Al usarlo, elige», con un botón por opción: Golpe astuto y Golpes taimados del pícaro, Golpe brutal y Furia salvaje del bárbaro, la técnica de la mano abierta, los floreos del bardo de las espadas, el cañón del artillero, la descarga arcana del herrero de batalla, el enjambre del guardián de enjambres, las fases lunares, el tipo de daño del aliento o la ráfaga elemental, y más. Al pulsar, al registro va lo elegido con su texto y, si los tiene, sus dados para tirar.' },
    ],
  },
  {
    // Sufijo «z»: por encima de la «y» anterior, para que salga el punto de novedades
    id: '2026-11-30z',
    titulo: 'Tu propio token y una barra de mano que se coloca a tu gusto',
    cambios: [
      { tipo: 'nuevo', texto: 'Al crear o editar tu personaje puedes subir la imagen de su token, aparte del retrato. Se usa tal cual, con su marco y su transparencia, en el grupo, la iniciativa, tu barra y el tablero: se ve entera, sin deformarla ni recortarla, a la medida de cada sitio. Sin token, sale un disco con tus iniciales (nunca el retrato).' },
      { tipo: 'arreglo', texto: 'El velo rojo de la vida estaba al revés: ahora tapa la vida que te falta. Con toda la vida no hay velo, a 40 de 50 cubre una quinta parte y a 0 cubre el token entero.' },
      { tipo: 'cambio', texto: 'El escudo de la CA es más grande y su número, también, con la misma letra que la CA del grupo.' },
      { tipo: 'nuevo', texto: 'El Máster puede enseñar un token en grande a todos: deja el ratón encima (o lo elige con un clic en la iniciativa) y pulsa Mayús + Z. A cada jugador le sale en su pantalla y lo cierra con un clic.' },
      { tipo: 'cambio', texto: 'La barra de mano tiene muchas más columnas y se coloca como el inventario: con el candado abierto, arrastras cualquier icono a cualquier casilla (encima de otro, se cambian), mueves los separadores entre columnas, y con la × lo apartas a una bandeja de la que lo devuelves arrastrándolo a una casilla o con su +.' },
      { tipo: 'cambio', texto: 'Más como en Baldur’s Gate 3: la cresta con la acción, la adicional, la reacción y los espacios de conjuro va sobre el principio de la rejilla, y lo que te afecta flota sobre su final, junto al candado y las filas.' },
    ],
  },
  {
    // Sufijo «y»: tiene que quedar por encima de la «s» de la otra línea para que salga el punto de novedades
    id: '2026-11-30y',
    titulo: 'La barra de mano, a lo Baldur’s Gate 3',
    cambios: [
      { tipo: 'nuevo', texto: 'La barra de mano de la Mesa ya se llena sola con tu ficha: tus rasgos de combate (los que tiran, tienen usos o cuestan una acción), tus trucos y conjuros preparados de menor a mayor nivel, y los objetos que llevas y se pueden usar, cada grupo con su separador. Un clic lanza el conjuro (con su ventana de siempre), usa el objeto o abre lo que puedes hacer con el rasgo.' },
      { tipo: 'nuevo', texto: 'Junto a tu ficha redonda están las armas que llevas equipadas (y el ataque desarmado): un clic tira el ataque y el clic derecho, con ventaja o desventaja.' },
      { tipo: 'cambio', texto: 'Los espacios de conjuro (I, II, III…) van ahora en la cresta de encima de la rejilla, junto a la acción, la acción adicional y la reacción, con los mismos cuadrados azules de la pestaña de Conjuros.' },
      { tipo: 'nuevo', texto: 'Encima de la barra, a la derecha, flota la franja de lo que te afecta: condiciones, agotamiento y efectos con su duración (los de concentración, marcados).' },
      { tipo: 'nuevo', texto: 'A la derecha tienes el candado y los botones + y −: con la barra desbloqueada arrastras los iconos para cambiarlos de sitio dentro de su grupo, los quitas con la × y los devuelves con el +; con + y − pones de 1 a 5 filas. Se guarda en tu navegador para cada personaje.' },
      { tipo: 'cambio', texto: 'Más acabado: bandejas hundidas con filete de latón y remaches, casillas con relieve, separadores carmesí entre grupos y Pasar turno como una esfera con su reloj de arena.' },
    ],
  },
  {
    // Sufijo «s» (reglas, segundo del día): la otra línea de trabajo usa las letras desde la «b»; así no chocan
    id: '2026-11-30s',
    titulo: 'Más cosas automáticas que el Máster puede apagar',
    cambios: [
      { tipo: 'nuevo', texto: 'En Ajustes › Reglas de la partida, el Máster puede apagar una a una más cosas que la app hace sola: caer a 0 PV y las tiradas de muerte, los rasgos que se aplican solos (Segundo aliento, Furia, maniobras, metamagia…), las salvaciones de todos en un área, las reacciones y el Contrahechizo, el daño continuo con la regeneración y la recarga, y el aviso para subir de nivel. Apagado, eso se lleva a mano en la mesa.' },
      { tipo: 'cambio', texto: '«Pedir las salvaciones del turno» ya solo trata las condiciones que se repiten; la tirada de muerte va con «Caer a 0 PV» y el daño continuo con el suyo.' },
    ],
  },
  {
    // Sufijo «r» (reglas): la otra línea de trabajo de este día usa las letras desde la «b»; así no chocan al juntarlas
    id: '2026-11-30r',
    titulo: 'Más elecciones con su menú al crear y al subir de nivel',
    cambios: [
      { tipo: 'nuevo', texto: 'Las razas y dotes que dan resistencia a un tipo de daño «a elegir» (Reborn, Boon of Energy Resistance, Dragonscarred, Portal Jumper, Spell Resistant) la piden con un botón por tipo de daño, también al añadirlas desde el compendio. En Scion of the Outer Planes la decide el plano que eliges para su truco.' },
      { tipo: 'nuevo', texto: 'Clérigo y druida de 2024: la orden divina o primigenia (nivel 1) y los golpes benditos o la furia elemental (nivel 7) se eligen con cartas; su mejora de los niveles 14 y 15 llega sola con lo que elegiste. Lanzamiento potente suma tu Sabiduría al daño de tus trucos.' },
      { tipo: 'nuevo', texto: 'Cazador de 2014: el ataque múltiple del nivel 11 (Volea o Ataque en torbellino) también se elige con cartas.' },
      { tipo: 'nuevo', texto: 'Caballero rúnico: cada runa da su ventaja o su resistencia en la hoja (la de la colina, resistencia al veneno) y cuenta su invocación por descanso corto. Tumba de Levistus, Manto de moscas y otras invocaciones cuentan sus usos; las disciplinas elementales y lo demás salen como recordatorio en la ficha. Las infusiones del artífice recuerdan que el bono va en el objeto infundido, no en él.' },
      { tipo: 'nuevo', texto: 'Diez dotes más y el minotauro aplican lo que pueden: Transmuted Anatomy suma 5 pies de velocidad, Vampire Hunter y Survivor cuentan su reacción por descanso, y lo demás sale como recordatorio en la ficha.' },
      { tipo: 'nuevo', texto: 'Dominio de la tumba: el Círculo de mortalidad da el máximo de los dados de curación de tus conjuros a quien estaba a 0 PV (a los demás, la tirada normal). La tarjeta lo dice.' },
      { tipo: 'nuevo', texto: 'Las resistencias que se eligen y se cambian (Resiliencia infernal del brujo del Infernal, Epítome elemental del monje, Aura de protección elemental del paladín de los genios nobles, Lealtad temible del vástago de los Tres y la dote Planar Wanderer) tienen un selector en su tarjeta de rasgos: pulsa el tipo de daño y la ficha lo aplica; «Ninguna» la quita. Debajo pone cuándo se puede cambiar.' },
      { tipo: 'arreglo', texto: 'Los dracónidos Draconblood y Ravenite ya no dicen «resistencia a elegir»: su libro no les da ninguna.' },
    ],
  },
  {
    id: '2026-11-30e',
    titulo: 'Retratos con la vida dentro y una barra más compacta',
    cambios: [
      { tipo: 'cambio', texto: 'Los retratos de la Mesa (el grupo, la iniciativa y tu barra) son ahora fichas redondas con la vida dentro: una capa roja que sube desde abajo hasta la vida que queda, con los puntos de vida escritos encima (y los temporales entre paréntesis). La CA va en un escudo de acero engarzado en el borde.' },
      { tipo: 'cambio', texto: 'De los enemigos sigues viendo solo cuánto les queda, a cuartos, sin números.' },
      { tipo: 'cambio', texto: 'La navegación de la Mesa es una tira de iconos: el nombre de cada uno sale al pasar el ratón. Están todas las secciones, el diario, Ir al cofre, deshacer, el reloj, quién eres, la campaña y los ajustes.' },
      { tipo: 'cambio', texto: 'La barra de mano es más baja y aprovecha mejor el sitio: tu ficha redonda asoma por encima, la acción, la acción adicional y la reacción van en una columna estrecha, la mano en dos filas de huecos por grupos, tus espacios de conjuro como en la pestaña de Conjuros, y Pasar turno e Ir al cofre como botones redondos a la derecha.' },
    ],
  },
  {
    id: '2026-11-30d',
    titulo: 'El tablero, a pantalla completa',
    cambios: [
      { tipo: 'cambio', texto: 'El tablero virtual ocupa ahora toda la pantalla: el mapa es lo principal y lo demás va en sus bordes, sin ventanas. Ya no hay barra de arriba ni columna a la izquierda.' },
      { tipo: 'nuevo', texto: 'En el borde izquierdo hay dos pestañas pequeñas: la de las tres rayas abre la navegación (Mapas, Recursos, Fichas, Bestiario y PNJ del Máster, Ir al cofre, deshacer, quién eres, la campaña, los ajustes y el diario) y la del lápiz, las herramientas del mapa y el registro. Empiezan cerradas.' },
      { tipo: 'nuevo', texto: 'La iniciativa sale arriba, con los retratos en orden, solo mientras hay combate. Empieza por quien actúa y avanza con cada turno; los que ya actuaron pasan al final, tras la marca de la ronda siguiente. Sin combate desaparece del todo.' },
      { tipo: 'cambio', texto: 'El grupo pasa a una columna a la izquierda, encima del mapa: retrato, nombre, vida, CA y los iconos de sus condiciones. Un clic en un personaje abre su ficha.' },
      { tipo: 'cambio', texto: 'La barra de mano va incrustada en el borde de abajo y se pliega con su asa. Lleva tus espacios de conjuro con los mismos cuadrados azules de la pestaña de Conjuros y, a la derecha, «Pasar turno» y «Cofre», que siguen a mano aunque la pliegues.' },
      { tipo: 'nuevo', texto: 'El engranaje de la esquina de arriba a la derecha del mapa tiene sus ajustes: la cuadrícula, la pantalla completa y, para el Máster, elegir el mapa.' },
    ],
  },
  {
    id: '2026-11-30c',
    titulo: 'La Mesa en tableta y en el móvil',
    cambios: [
      { tipo: 'nuevo', texto: 'La Mesa se adapta a la tableta y al móvil: la letra y los botones salen a su tamaño, el grupo y el diario se abren por encima del mapa y abajo tienes tu ficha corta, con tu vida, tu CA, tu velocidad y lo que te queda en el turno. El inventario y las fichas siguen pensados para el ordenador.' },
      { tipo: 'nuevo', texto: 'Cuando te toca en combate, tu barra lo dice («¡Te toca!») y tiene el botón «Terminar mi turno». El Máster pasa los turnos desde la iniciativa con «Anterior» y «Siguiente».' },
    ],
  },
  {
    id: '2026-11-30b',
    titulo: 'La Mesa se prepara para el tablero',
    cambios: [
      { tipo: 'nuevo', texto: 'En la Mesa, el hueco del tablero queda en medio y alrededor salen paneles que se pliegan con un clic: la iniciativa arriba (con la ronda y a quién le toca), las herramientas a la izquierda, el grupo con su vida y su CA y el diario a la derecha, y abajo el sitio de tu barra de mano. Cada uno recuerda en tu navegador qué paneles tienes abiertos.' },
      { tipo: 'nuevo', texto: 'La vida va en cintas de cuero: rojas, ocres cuando el personaje está ensangrentado y granates al final. De los enemigos solo ves si están heridos, no sus puntos de vida.' },
      { tipo: 'cambio', texto: 'Las herramientas del mapa (medir, dibujar, señalar…) ya tienen su sitio, pero se activarán cuando llegue el tablero. El registro se abre también desde ahí.' },
    ],
  },
  {
    id: '2026-11-30',
    titulo: 'Espacio de las criaturas grandes',
    cambios: [
      { tipo: 'nuevo', texto: 'Las criaturas y los personajes tienen un campo «Espacio (pies)» para cuando no ocupan lo de su tamaño: gargantuesco es 20 × 20 pies o más, y la Tarasca o el Kraken ocupan 30 (6 × 6 casillas). También vale un rectángulo, como «20 × 60» para un barco, y un personaje con Agrandar puede poner 10. Si una criatura dice en sus rasgos que «occupies a 30-by-30-foot space», se lee solo.' },
    ],
  },
  {
    id: '2026-11-29e',
    titulo: 'Maniobras, Disparo arcano y metamagia, desde la ficha',
    cambios: [
      { tipo: 'nuevo', texto: 'Maestro de batalla: «Superioridad en combate» cuenta tus dados de superioridad (4, 5 a nivel 7 y 6 a nivel 15; d8, d10 a nivel 10 y d12 a nivel 18) y te deja elegir la maniobra que conoces. Gasta un dado, lo tira y, si la maniobra pide salvación, la tarjeta pone su CD (8 + competencia + Fuerza o Destreza).' },
      { tipo: 'nuevo', texto: 'Arquero arcano: «Disparo arcano» cuenta sus usos y tira el daño de la opción que elijas, con la salvación y su CD de Inteligencia, según tu edición (en 2024, con el dado de disparo arcano).' },
      { tipo: 'nuevo', texto: 'Hechicero: en los puntos de hechicería salen las metamagias que conoces, cada una con lo que cuesta.' },
    ],
  },
  {
    id: '2026-11-29d',
    titulo: 'Contrahechizo',
    cambios: [
      { tipo: 'nuevo', texto: 'Cuando alguien lanza un conjuro, a quien tiene Contrahechizo, su reacción y un espacio de nivel 3 le sale el botón en la tarjeta del conjuro. Con las reglas de su edición: en 2014 anula el conjuro de nivel igual o menor que el espacio (si no, prueba con CD 10 + su nivel); en 2024, quien lo lanzó hace una salvación de Constitución y, si la falla, el conjuro se pierde y no gasta el espacio.' },
      { tipo: 'nuevo', texto: 'Si el conjuro falla, se quita lo que ya había dejado (sus efectos y la concentración), y la tarjeta lo dice.' },
    ],
  },
  {
    id: '2026-11-29c',
    titulo: 'Conjuros de área: las salvaciones de todos de una vez',
    cambios: [
      { tipo: 'nuevo', texto: 'Al aplicar el daño de un conjuro o rasgo con salvación (una Bola de fuego), el DM marca a todos los que están en la zona y pulsa «Tirar las salvaciones»: cada uno tira la suya con su bono, y quien la supera recibe la mitad (o nada, si el conjuro lo dice). En el registro queda lo que sacó cada uno.' },
    ],
  },
  {
    id: '2026-11-29b',
    titulo: 'Mapas más grandes y la biblioteca de recursos más ligera',
    cambios: [
      { tipo: 'cambio', texto: 'Recursos: los mapas se guardan mucho más grandes (hasta 8000 píxeles de lado; en un iPad o un iPhone caben algo menos, así que los muy anchos y altos a la vez se reducen un poco para que se vean en todos los aparatos).' },
      { tipo: 'cambio', texto: 'La lista de recursos enseña una miniatura de cada imagen: carga al momento y solo se baja el mapa entero al abrirlo.' },
      { tipo: 'nuevo', texto: 'El DM ve cuánto espacio ocupan las imágenes de la campaña, con aviso cuando queda poco. Las imágenes de más de 40 MB no se aceptan.' },
    ],
  },
  {
    id: '2026-11-29',
    titulo: 'Objetos ocultos, sin identificar y solo para algunos',
    cambios: [
      { tipo: 'nuevo', texto: 'El DM puede esconder objetos (el botín que aún no habéis encontrado): no os llegan de ninguna forma hasta que los muestre.' },
      { tipo: 'nuevo', texto: 'Objetos sin identificar: veis «Poción desconocida» (o lo que el DM ponga) con un interrogante en la esquina, sin su nombre ni sus propiedades. Se pueden coger, dar y guardar, pero no editar; cuando el DM los identifica, veis lo que son.' },
      { tipo: 'nuevo', texto: 'El DM puede dejar un objeto a la vista solo de algunos personajes.' },
      { tipo: 'arreglo', texto: 'La biblioteca de objetos ya no enseña a los demás lo que guardas en una bolsa privada, ni lo que el DM tiene escondido.' },
      { tipo: 'cambio', texto: 'Ojo: hasta que el servidor se ponga al día (lo hará la dueña), lo oculto y lo sin identificar solo se esconde en la pantalla de los jugadores, no en lo que les llega por la red. Y en las campañas de 2024, Contrahechizo aún no puede devolver el espacio a quien lanzó el conjuro.' },
    ],
  },
  {
    id: '2026-11-28',
    titulo: 'Al crear una campaña, los cambios llegan al momento desde el principio',
    cambios: [
      { tipo: 'arreglo', texto: 'Quien creaba o abría una copia de una campaña compartida se quedaba sin los avisos al momento hasta recargar la página: lo que hacía tardaba hasta 15 segundos en llegar a los demás, y lo de los demás en llegarle a él. Ahora todo llega al momento desde que se crea.' },
    ],
  },
  {
    id: '2026-11-27m',
    titulo: 'Tiradas de ataque y de daño más claras, y animación de crítico',
    cambios: [
      { tipo: 'cambio', texto: 'El botón para tirar el daño de un ataque o de un conjuro ya no enseña la fórmula entera: lleva el nombre del arma, del conjuro o del rasgo. La fórmula sale al pasar el ratón por encima.' },
      { tipo: 'cambio', texto: 'La tirada de ataque sale en números grandes, como en Roll20: con ventaja o desventaja se ven los dos resultados, el que cuenta brillante y el otro apagado. Debajo, en pequeño, el alcance del arma o del conjuro.' },
      { tipo: 'nuevo', texto: 'Un 20 natural sale en verde y un 1 natural en rojo, aunque sea el d20 que no cuenta por ventaja o desventaja.' },
      { tipo: 'nuevo', texto: 'Cuando alguien saca un crítico o una pifia, toda la mesa ve una animación en medio de la pantalla al pararse los dados. Se puede apagar en Ajustes → Animaciones de crítico y pifia (solo en tu navegador).' },
      { tipo: 'cambio', texto: 'El daño ya no enseña cada dado: el total en grande y cada tipo de daño en su fila, con su color, su número y una barra de lo que pesa. Pasa el ratón por el total o por un tipo para ver lo que sacó cada dado (los máximos en verde y los 1 en rojo).' },
      { tipo: 'cambio', texto: 'Dados 3D: un daño de varios tipos rueda cada dado con el color de su tipo (fuego naranja, frío azul, necrótico morado…) en lugar del color de tus dados. Los físicos siguen con tu color.' },
    ],
  },
  {
    id: '2026-11-27l',
    titulo: 'La tarjeta de la campaña ya no se desborda',
    cambios: [
      { tipo: 'arreglo', texto: 'Elegir campaña: con muchas herramientas encendidas, sus iconos se salían por la derecha de la tarjeta. Ahora bajan a su propia línea, debajo del rótulo, y si aún no caben se reparten en varias.' },
      { tipo: 'arreglo', texto: 'En la misma tarjeta, un nombre, una ambientación o una premisa con palabras muy largas se parte dentro del marco en lugar de salirse.' },
    ],
  },
  {
    id: '2026-11-27k',
    titulo: 'Barras de vida y de peso alineadas',
    cambios: [
      { tipo: 'arreglo', texto: 'Inventario grupal: el corazón y la pesa quedan en la misma columna y centrados con su barra, y las dos barras empiezan a la misma altura. «Normal», «Cargado»… ya no quedan tapados por la esquina de la columna.' },
    ],
  },
  {
    id: '2026-11-27j',
    titulo: 'Velocidades sin decimales y razas de 2024',
    cambios: [
      { tipo: 'arreglo', texto: 'Enanos, medianos y gnomos de 2024 hechos a mano andan 30 pies (en 2014 siguen con 25). Si escribiste tu velocidad en la ficha, se respeta.' },
      { tipo: 'arreglo', texto: 'La velocidad a la mitad (agotamiento de 2014, hambre) ya no da decimales: se redondea hacia abajo, como en la mesa. 25 pies a la mitad son 12.' },
    ],
  },
  {
    id: '2026-11-27i',
    titulo: 'El daño de conjuros y armas mágicas cuenta como mágico',
    cambios: [
      { tipo: 'arreglo', texto: 'Al aplicar daño desde el registro, el de un conjuro o el de un arma mágica (sintonizada, si lo pide) cuenta como mágico: una criatura que resiste el daño «de ataques no mágicos» lo recibe entero. El de un arma normal o una tirada suelta sigue contando como no mágico.' },
    ],
  },
  {
    id: '2026-11-27h',
    titulo: 'Petrificado y el veneno, según la edición',
    cambios: [
      { tipo: 'arreglo', texto: 'Petrificado de 2014: no recibe daño de veneno y la condición Envenenado no le afecta mientras esté petrificado.' },
      { tipo: 'arreglo', texto: 'Petrificado de 2024: la condición Envenenado no le afecta; el daño de veneno se reduce a la mitad como cualquier otro. La ficha enseña ya el texto de Petrificado de 2024.' },
    ],
  },
  {
    id: '2026-11-27g',
    titulo: 'El daño se calcula igual se aplique desde donde se aplique',
    cambios: [
      { tipo: 'arreglo', texto: 'El daño de un conjuro a los compañeros atrapados y el daño que se aplica desde el registro o a mano usan ahora la misma cuenta, así que el mismo golpe quita siempre los mismos PV. Por ejemplo, una resistencia apuntada como «fuego y frío» ya cuenta también con los conjuros.' },
      { tipo: 'arreglo', texto: 'Resistencia y vulnerabilidad al mismo daño: primero se divide entre dos (hacia abajo) y luego se dobla, como dice el reglamento. 11 de fuego se quedan en 10.' },
    ],
  },
  {
    id: '2026-11-27f',
    titulo: 'La Furia no funciona con armadura pesada',
    cambios: [
      { tipo: 'arreglo', texto: 'Furia del bárbaro con armadura pesada, según la edición del personaje. En 2014 puedes entrar en Furia, pero mientras la lleves no te da ni el daño extra, ni las resistencias, ni la ventaja en Fuerza (la ficha lo avisa). En 2024 no puedes entrar en Furia con ella, y si te la pones estando en Furia, la Furia se acaba.' },
    ],
  },
  {
    id: '2026-11-27e',
    titulo: 'Petrificado ya resiste todo el daño',
    cambios: [
      { tipo: 'arreglo', texto: 'Petrificado: quien lo está recibe la mitad de cualquier daño, también del que se pone a mano sin tipo. Antes la ficha lo decía pero no se aplicaba. Si además resiste ese tipo de daño, se divide entre dos una sola vez.' },
      { tipo: 'arreglo', texto: 'Las criaturas del Máster petrificadas también tienen esa resistencia.' },
    ],
  },
  {
    id: '2026-11-27d',
    titulo: 'La Furia solo suma daño con Fuerza',
    cambios: [
      { tipo: 'arreglo', texto: 'Furia del bárbaro: el daño extra ya no se suma a los ataques con Destreza (un estoque o una daga usados con DES). Solo cuenta con Fuerza: en 2014, en los ataques cuerpo a cuerpo; en 2024, en cualquier ataque con Fuerza, también al lanzar una jabalina o un hacha de mano.' },
    ],
  },
  {
    id: '2026-11-27c',
    titulo: 'Los rasgos de clase siguen la edición de cada personaje',
    cambios: [
      { tipo: 'arreglo', texto: 'En una campaña con personajes de 2014 y de 2024, los rasgos de clase que la app calcula sola (Canalizar divinidad, Furia, Ki, Puntos de hechicería, Ataque furtivo y Golpe astuto, Imposición de manos, Castigo…) siguen ahora la edición del personaje y no la de la campaña.' },
      { tipo: 'arreglo', texto: 'Al editar un personaje a mano, la lista de subclases es la de su edición.' },
    ],
  },
  {
    id: '2026-11-27b',
    titulo: 'Espacios de conjuro del Paladín y el Explorador de 2024',
    cambios: [
      { tipo: 'arreglo', texto: 'Paladín y Explorador de 2024: ya tienen sus 2 espacios de nivel 1 desde el nivel 1, para lanzar los conjuros que elegiste al crearlos. Los de 2014 siguen empezando a nivel 2.' },
      { tipo: 'arreglo', texto: 'Multiclase: cada personaje cuenta sus espacios con su edición. En 2024, los niveles de Paladín y Explorador cuentan la mitad redondeando hacia arriba (en 2014, hacia abajo), así que algún multiclase de 2024 gana el espacio que le faltaba.' },
    ],
  },
  {
    id: '2026-11-27',
    titulo: 'Editar un objeto ya no deshace lo que hizo otro mientras tanto',
    cambios: [
      { tipo: 'arreglo', texto: 'Si alguien se lleva unas pociones (o la pila entera) mientras otro tiene abierto «Editar objeto», al guardar ya no vuelven a aparecer en la pila ni regresan al alijo: solo se guarda lo que has cambiado en el editor. Si cambias la cantidad o el dueño en el editor, se guarda lo que pongas.' },
    ],
  },
  {
    id: '2026-11-25',
    titulo: 'Rasgos con tiradas para los PNJs y las criaturas del Máster',
    cambios: [
      { tipo: 'nuevo', texto: 'Bestiario: cada rasgo o acción de una criatura se escribe con el mismo formulario que los de tu ficha: coste o uso, qué hace, si tira (ataque, daño, curación) o pide una salvación con su CD, sus efectos y sus usos. Sale plegado en una línea con lo que tira; pulsa para abrirlo.' },
      { tipo: 'nuevo', texto: 'En la ficha de una criatura, el Máster tiene los botones de sus tiradas debajo de cada habilidad, y ve la salvación con su CD. Quedan guardadas para poder usarlas en la Mesa más adelante.' },
      { tipo: 'cambio', texto: 'PNJs y fichas «a mano»: añadir o modificar un rasgo ya no es solo nombre y descripción; tiene el formulario entero de la ficha, con tiradas, salvación, efectos, modificadores y usos.' },
      { tipo: 'cambio', texto: 'Al pasar un PNJ al bestiario, sus rasgos llevan sus tiradas y su salvación, con su ataque y su CD de conjuros ya sumados, y los que cuestan una reacción van a Reacciones.' },
    ],
  },
  {
    id: '2026-11-24f',
    titulo: 'Más armas de subclase y la CA sin armadura del Bardo de la Danza',
    cambios: [
      { tipo: 'nuevo', texto: 'Armorer (artífice): al elegir la subclase, el creador te pide el modelo de armadura en cartas (Guardian o Infiltrator; en 2024 también Dreadnaught). El arma del modelo sale en tu hoja lista para tirar, con tu INT si es mejor que tu FUE o DES: guanteletes o pulso de trueno, lanzador de relámpagos con su descarga extra de 1d6, o demoledor de fuerza con alcance. En el nivel 15 sube el dado si tu edición lo dice, y el Infiltrator suma +5 pies de velocidad y ventaja en Sigilo.' },
      { tipo: 'nuevo', texto: 'Camino del yo astral (monje): los brazos astrales salen como ataque en tu hoja, con tu dado de Artes marciales, daño de fuerza, tu SAB si es mejor y 10 pies de alcance.' },
      { tipo: 'arreglo', texto: 'Bardo de la Danza (2024): la Defensa sin armadura ya cuenta en tu CA (10 + DES + CAR, sin armadura ni escudo), y su golpe desarmado sale aparte con tu dado de Inspiración bárdica + DES.' },
      { tipo: 'arreglo', texto: 'Lo mismo con las otras CA sin armadura de subclase: la Resiliencia dracónica del hechicero (13 + DES en 2014; 10 + DES + CAR en 2024) y el esplendor del Juramento de los genios nobles. La Resiliencia dracónica también suma ya sus PV: +1 por cada nivel de hechicero.' },
      { tipo: 'arreglo', texto: 'Los personajes que ya tenías con estas subclases se ponen al día solos al abrir su ficha.' },
    ],
  },
  {
    id: '2026-11-24e',
    titulo: 'Los rasgos de subclase, uno a uno y funcionando solos',
    cambios: [
      { tipo: 'cambio', texto: 'Al elegir subclase, cada rasgo llega a la ficha por separado: la Senda de la Bestia ya no es un bloque de texto con todo dentro, sino «Path of the Beast» y «Form of the Beast»; el Dominio de la Vida trae «Bonus Proficiency» y «Disciple of Life» aparte. Pasa en todas las subclases (unos 470 rasgos que antes iban pegados).' },
      { tipo: 'nuevo', texto: 'Las armas que da tu subclase salen solas en la ficha, bajo el ataque desarmado, listas para tirar: el mordisco, las garras y la cola de la Senda de la Bestia, y las cuchillas psíquicas del Soulknife. Su bono y su daño se calculan con tu Fuerza (o la mejor característica que permitan) y tu competencia.' },
      { tipo: 'nuevo', texto: 'Las pasivas de subclase se aplican solas al lanzar conjuros: Disciple of Life suma 2 + el nivel del espacio a tus curaciones, Blessed Healer te cura a ti al curar a otro, Supreme Healing da el máximo de los dados, y Potent Spellcasting, Empowered Evocation, Radiant Soul y la Afinidad elemental del hechicero dracónico suman su característica al daño. La ventana de lanzar y la tarjeta del registro dicen qué pasiva ha actuado y cuánto.' },
      { tipo: 'nuevo', texto: 'En el creador, los rasgos que la app hace sola llevan la marca «automático» y una línea con lo que hacen; en la pestaña Rasgos de la ficha también.' },
      { tipo: 'arreglo', texto: 'Los personajes que ya tenías se ponen al día solos al abrir su ficha: el rasgo largo se recorta, llegan los rasgos que ahora van aparte y sus armas aparecen en combate. Lo que hayas reescrito a mano en un rasgo no se toca.' },
    ],
  },
  {
    id: '2026-11-24d',
    titulo: 'Espacios de conjuro junto a cada nivel',
    cambios: [
      { tipo: 'cambio', texto: 'En la pestaña Conjuros, las casillas de espacios vuelven a la derecha de cada nivel del libro, con su dibujo nuevo y los cuadraditos algo más grandes. Si aprendes muchos conjuros de un nivel, pasan a otra línea sin taparlas.' },
      { tipo: 'cambio', texto: 'Las acciones de clase ya no salen en Conjuros (siguen en Rasgos): ese sitio es ahora solo para los trucos.' },
    ],
  },
  {
    id: '2026-11-24c',
    titulo: 'El daño de varios tipos, por separado',
    cambios: [
      { tipo: 'arreglo', texto: 'Un arma con varios daños (una Morningstar de 1d8 perforante +5 y 2d6 de relámpago) ya no lo suma todo como si fuera perforante: en el registro sale cada tipo en su fila, con sus dados, su fórmula y lo que suma, y el daño total en grande. El +5 del arma solo va al perforante.' },
      { tipo: 'nuevo', texto: 'Los daños elementales llevan el color y el icono de su resistencia en la ficha: el fuego naranja, el relámpago amarillo, el frío azul… Los físicos, el color de tus dados.' },
      { tipo: 'arreglo', texto: 'Al aplicar el daño, cada tipo pasa por sus defensas: si el objetivo resiste el relámpago, de 10 perforante y 8 de relámpago recibe 10 + 4 = 14. La ventana de «Aplicar» enseña una fila por tipo, y el registro dice qué resistió.' },
      { tipo: 'cambio', texto: 'En un crítico se doblan los dados de cada tipo (2d8 + 5 perforante y 4d6 relámpago), no los modificadores. Lo mismo vale para los rasgos y conjuros con ataque que hacen varios tipos de daño: ahora salen en una sola tirada con su total.' },
      { tipo: 'nuevo', texto: 'Las tiradas de un arma llevan su dibujo en el mensaje del registro.' },
      { tipo: 'arreglo', texto: 'Las resistencias al «relámpago» de la ficha ya salen con su color y su rayo, en lugar del gris de los daños físicos.' },
    ],
  },
  {
    id: '2026-11-24b',
    titulo: 'Conjuros siempre preparados, conjuros de objetos y espacios más claros',
    cambios: [
      { tipo: 'arreglo', texto: 'Los conjuros que te da siempre preparados tu subclase (el dominio del clérigo, el juramento del paladín, el círculo del druida, el patrón del brujo…) ya llegan a la ficha y salen en «Preparados», con borde dorado. No ocupan sitio en tu cupo de preparados ni se pueden quitar. Los personajes que ya tenías se ponen al día solos al abrir su pestaña de Conjuros.' },
      { tipo: 'arreglo', texto: 'Lo mismo con los rasgos de 2024 que lo dicen en una frase: el Hunter’s Mark del explorador (con sus 2 lanzamientos gratis por descanso largo), el Divine Smite y el Find Steed del paladín, el Speak with Animals del druida, el Contact Other Plane del brujo y otros de subclase.' },
      { tipo: 'nuevo', texto: 'Al crear o editar un objeto mágico, en «Conjuros y espacios» puedes darle conjuros del compendio: o los aprende quien lo lleve (salen en su ficha con borde ámbar, marcados con el nombre del objeto) o se suman a su lista para elegirlos en «Elegir conjuros disponibles», en un apartado «De tus objetos».' },
      { tipo: 'nuevo', texto: 'A un conjuro que se aprende por un objeto le puedes poner lanzamientos gratis, sin gastar espacio, que vuelven con un descanso largo o corto. Al lanzarlo sale la opción «Gratis» con los que quedan.' },
      { tipo: 'nuevo', texto: 'Un objeto también puede dar espacios de conjuro de más, por nivel. Se suman a los de tu clase mientras lo lleves y se ven aparte, en ámbar.' },
      { tipo: 'cambio', texto: 'Los espacios de conjuro tienen un dibujo nuevo, más compacto: una casilla por nivel con su número y un cuadradito luminoso por cada espacio (azul los de la clase, violeta la magia del pacto, ámbar los de un objeto). Clic en un cuadradito para gastarlo o recuperarlo, y al lanzar un conjuro eliges el nivel con las mismas casillas.' },
    ],
  },
  {
    id: '2026-11-24',
    titulo: 'PNJ del Máster, y enemigos hechos con el creador',
    cambios: [
      { tipo: 'nuevo', texto: 'En la Mesa, entre las herramientas del Máster, está «PNJ»: la tabernera, el capitán de la guardia o el mago rival, hechos con el creador de personajes de siempre (raza, clase, rasgos, conjuros y equipo) y sin entrar en la party.' },
      { tipo: 'nuevo', texto: '«Nuevo PNJ» abre directamente la ficha a mano, la misma de «Crear a mano» de los personajes: para el PNJ que no sigue las reglas de clase o que quieres apuntar rápido.' },
      { tipo: 'nuevo', texto: 'Cada PNJ tiene su ficha como las del bestiario, con CA, PV, características, salvaciones, habilidades, ataques, rasgos, conjuros y equipo, todo calculado. Se vuelve a abrir donde se hizo (el asistente o la ficha a mano) para cambiarlo, o se borra.' },
      { tipo: 'nuevo', texto: 'Solo los ve el Máster: a los jugadores no les llegan ni al navegador.' },
      { tipo: 'nuevo', texto: '«Llevar al bestiario», en la ficha de un PNJ, hace una copia como criatura del bestiario del Máster: para cuando el aliado de ayer es el enemigo de hoy.' },
      { tipo: 'nuevo', texto: 'El bestiario del Máster tiene un botón «Con el asistente»: si el enemigo es una persona y no una bestia (un bandido, un sacerdote oscuro), se hace como un personaje y entra al bestiario con su ficha calculada y su equipo como botín.' },
      { tipo: 'quitado', texto: 'Las «fichas de enemigos» de esta mañana se van: repetían el bestiario del Máster. Lo que hacían bien queda en PNJ y en el botón del bestiario.' },
    ],
  },
  {
    id: '2026-11-23e',
    titulo: 'Rasgo personalizado en lugar de mejora o dote',
    cambios: [
      { tipo: 'nuevo', texto: 'En los niveles en que se elige «Aumento de características» o «Una dote» (al crear el personaje o al subir de nivel) hay una tercera opción, «Rasgo personalizado», en una barra fina debajo: para las cajas que el DM prepara a cada personaje o cualquier rasgo casero.' },
      { tipo: 'nuevo', texto: 'Al pulsarla ocupa el sitio de las dos cartas con el mismo formulario de los rasgos de la ficha: nombre, tipo (Homebrew, Dote…), texto, usos y descanso, tiradas, efectos y modificadores. Con el nombre puesto ya cuenta como la elección del nivel, y va a tus rasgos con sus modificadores sumados en la ficha.' },
      { tipo: 'nuevo', texto: '«← Volver a mejora o dote» deshace la elección si la pulsaste sin querer.' },
      { tipo: 'nuevo', texto: 'El editor de rasgos de la ficha también deja ya poner modificadores (+1 CA, +2 FUE, una resistencia…), que cambian la ficha mientras tengas el rasgo.' },
    ],
  },
  {
    id: '2026-11-23d',
    titulo: 'Iconos de conjuros sin recuadro negro',
    cambios: [
      { tipo: 'cambio', texto: 'Los iconos propios de los conjuros ya no llevan el cuadro oscuro detrás: el trazo luminoso se apoya directamente en la carta, igual que los demás.' },
      { tipo: 'arreglo', texto: 'Los iconos que salían descentrados o con un trozo del icono vecino en el borde (Control Flames, Create Bonfire…) ahora salen enteros, centrados y limpios.' },
      { tipo: 'cambio', texto: 'Silvery Barbs estrena icono.' },
    ],
  },
  {
    id: '2026-11-23c',
    titulo: 'Barras de desplazamiento más discretas',
    cambios: [
      { tipo: 'arreglo', texto: 'Desaparecen las barras de desplazamiento horizontales que salían sin motivo en algunas ventanas, como «¿Quién eres?» o la columna de niveles al elegir conjuros.' },
      { tipo: 'cambio', texto: 'Las barras que sí hacen falta (listas largas) son ahora finas y del color del cuero en toda la app, en lugar de las blancas del sistema.' },
    ],
  },
  {
    id: '2026-11-23b',
    titulo: 'Elegir conjuros desde la ficha',
    cambios: [
      { tipo: 'nuevo', texto: 'En la pestaña Conjuros de la ficha, «Elegir conjuros disponibles» abre el mismo catálogo que al crear el personaje, filtrado por sus clases, su subclase y su nivel de ahora: sirve si lo creaste sin elegirlos, al subir de nivel o para cambiar los preparados tras un descanso largo.' },
      { tipo: 'nuevo', texto: 'Lo que ya tienes sale marcado en oro para no repetirlo. Marca varios para añadir (en verde) o quitar (en rojo) y aplícalos todos juntos; se deshace de una vez con ↶.' },
      { tipo: 'nuevo', texto: 'Con varias clases, cada una tiene su pestaña con su cupo de trucos y conjuros. «Mostrar todos los conjuros» quita el filtro para los que te dé una dote, un objeto o la casa.' },
    ],
  },
  {
    id: '2026-11-23',
    titulo: 'Deshacer y rehacer',
    cambios: [
      { tipo: 'nuevo', texto: 'Las flechas ↶ ↷ de la barra (en el cofre y en la Mesa), o Ctrl+Z y Ctrl+Y, deshacen y rehacen lo último que has hecho tú: mover un objeto, gastar un espacio, lanzar un conjuro, cambiar unos PV… Al pasar el ratón dicen qué van a deshacer.' },
      { tipo: 'nuevo', texto: 'Solo se deshace si nadie lo ha tocado después: nunca se pisa lo que ha hecho otro jugador. Lo que alcanzó a otros (pasar el tiempo, dañar al personaje de otro o a una criatura) lo deshace el DM.' },
      { tipo: 'nuevo', texto: 'Las tiradas no se deshacen: lo tirado queda en el registro, y deshacer deja también su nota para que la mesa lo vea.' },
    ],
  },
  {
    id: '2026-11-22y',
    titulo: 'Diario de la party',
    cambios: [
      { tipo: 'nuevo', texto: 'Los jugadores también escriben en el Diario: «Nueva nota» apunta una pista, un nombre o lo que os han contado, con carpeta, imagen o tabla aleatoria si hace falta.' },
      { tipo: 'nuevo', texto: 'Cada nota es «Solo yo» o «Toda la party», y solo la cambia o la borra quien la escribió. El DM ve todo el diario.' },
    ],
  },
  {
    id: '2026-11-22x',
    titulo: 'Bestiario del Máster y bestiario de la party',
    cambios: [
      { tipo: 'cambio', texto: 'Hay dos bestiarios. El de la party, en el cofre, es el vuestro: las criaturas que habéis visto y lo que sabéis de ellas, apuntado por vosotros.' },
      { tipo: 'nuevo', texto: 'El del Máster está en la Mesa: sus criaturas con todos los datos, que la party no ve.' },
      { tipo: 'nuevo', texto: '«Pasar a la party»: el DM pasa una criatura suya al bestiario de la party eligiendo qué se sabe (combate, características, defensas, rasgos, botín, notas). Si ya estaba, la pone al día sin borrar lo que hayáis apuntado.' },
    ],
  },
  {
    id: '2026-11-22w',
    titulo: 'El cofre y la Mesa, por separado',
    cambios: [
      { tipo: 'cambio', texto: 'Las secciones ya no van en pestañas arriba: el botón de la izquierda de la barra abre un menú desplegable, por grupos y con el número de su atajo de teclado.' },
      { tipo: 'nuevo', texto: '«Tablero virtual», al pie del menú, abre la Mesa: otra web aparte del cofre (también en la dirección #mesa), con su propia barra. «Ir al cofre» y el botón Atrás del navegador vuelven.' },
      { tipo: 'nuevo', texto: 'En la Mesa, el DM tiene sus herramientas a la izquierda: Mapas, Recursos, Fichas y su Bestiario. El tablero aún está en construcción: de momento enseña lo que llevará.' },
      { tipo: 'cambio', texto: 'Recursos (mapas, fichas y retratos) pasa del cofre a la Mesa.' },
    ],
  },
  {
    id: '2026-11-22v',
    titulo: 'Menos ventanas',
    cambios: [
      { tipo: 'quitado', texto: 'Fuera la pestaña Combate: se jugará sobre el tablero de la Mesa. Aplicar el daño y la curación desde el registro sigue igual.' },
      { tipo: 'cambio', texto: 'El compendio ya no tiene apartado de «Opciones de clase»: las invocaciones, la metamagia, las maniobras… se ven dentro de su clase, en el nivel en que se eligen.' },
    ],
  },
  {
    id: '2026-11-22u',
    titulo: 'Calendario de la campaña',
    cambios: [
      { tipo: 'nuevo', texto: 'El DM elige el calendario al pulsar el reloj: solo días (como hasta ahora), el de Harptos de los Reinos Olvidados (con sus festivos y el Encuentro de Escudos cada 4 años) o uno propio con los meses que escriba.' },
      { tipo: 'nuevo', texto: 'Con calendario, bajo el nombre de la campaña se lee la fecha: «3 de Mirtul de 1492 DR · 14:00». El DM la pone eligiendo día, mes y año.' },
    ],
  },
  {
    id: '2026-11-22t',
    titulo: 'Áreas en la ficha',
    cambios: [
      { tipo: 'nuevo', texto: 'Los conjuros y rasgos de los personajes dicen su área («cono de 15 pies», «esfera de 20 pies de radio») en su detalle y al lanzarlos, también si solo lo cuenta la descripción en español.' },
    ],
  },
  {
    id: '2026-11-22s',
    titulo: 'Reglas automáticas que preguntan',
    cambios: [
      { tipo: 'nuevo', texto: 'En Ajustes › Reglas de la partida, cada cosa que hace la app sola tiene tres posiciones: «Sola», «Preguntando» (donde se puede) o «Nada».' },
      { tipo: 'nuevo', texto: 'Concentración preguntando: al recibir daño, el jugador ve en el registro su salvación de CON con la CD y la tira él. Si la falla, el conjuro acaba solo.' },
      { tipo: 'nuevo', texto: 'Gasto de la acción preguntando: al usar un rasgo o lanzar un conjuro en combate, una casilla «Gasta su acción» deja decir que no.' },
    ],
  },
  {
    id: '2026-11-22r',
    titulo: 'Biblioteca de recursos',
    cambios: [
      { tipo: 'nuevo', texto: 'Nueva pestaña Recursos: las imágenes de la campaña (mapas, fichas, retratos) en una cuadrícula, por carpetas, con filtros por tipo y por etiqueta.' },
      { tipo: 'nuevo', texto: 'El DM importa muchas a la vez con el botón o soltándolas encima: cada una toma el nombre de su archivo y el tipo según su tamaño. Luego le pone carpeta, etiquetas y con quién la comparte.' },
      { tipo: 'nuevo', texto: 'A un mapa se le dice su cuadrícula (casillas de ancho o píxeles por casilla) y dice lo que mide en casillas y en pies. Es la base del tablero que vendrá.' },
    ],
  },
  {
    id: '2026-11-22q',
    titulo: 'Reacciones desde el registro',
    cambios: [
      { tipo: 'nuevo', texto: 'Cuando atacan o dañan a tu personaje y tiene a mano Escudo, Esquiva asombrosa, Desviar proyectiles, Represión infernal o Absorber elementos, en la tarjeta del registro sale un botón para usarla.' },
      { tipo: 'nuevo', texto: 'Al pulsarlo gasta tu reacción (y el espacio de conjuro, si lo es) y lo cuenta en el registro. Escudo, además, suma +5 a la CA hasta el inicio de tu próximo turno, y la tarjeta del ataque lo tiene en cuenta.' },
    ],
  },
  {
    id: '2026-11-22p',
    titulo: 'Áreas de los conjuros',
    cambios: [
      { tipo: 'nuevo', texto: 'En el compendio, los conjuros con área dicen su forma y su tamaño en pies: «esfera de 20 pies de radio», «cono de 15 pies», «línea de 100 × 5 pies»…' },
    ],
  },
  {
    id: '2026-11-22o',
    titulo: 'Elegir qué hace la app sola',
    cambios: [
      { tipo: 'nuevo', texto: 'En Ajustes › Reglas de la partida, el DM puede apagar por separado lo que la app hace sola: la salvación de concentración, lo que acaba al pasar el turno, gastar la acción al usar un rasgo y pedir las salvaciones del turno.' },
    ],
  },
  {
    id: '2026-11-22n',
    titulo: 'El reloj de la campaña',
    cambios: [
      { tipo: 'nuevo', texto: 'Bajo el nombre de la campaña está el día y la hora de la partida («Día 3 · 14:20»). Avanza solo: un descanso corto es 1 hora, uno largo 8, cada ronda de combate 6 segundos, y también con «Pasa el tiempo».' },
      { tipo: 'nuevo', texto: 'El DM lo pulsa para ponerlo en el día y la hora que quiera o para hacer pasar 10 minutos, 1 hora, 4 horas o un día (y con ellos, las duraciones de los efectos).' },
    ],
  },
  {
    id: '2026-11-22m',
    titulo: 'La app abre antes',
    cambios: [
      { tipo: 'cambio', texto: 'La app pesa menos al abrirla: el creador de personajes, el editor de conjuros, el registro de partida y la lista de novedades se cargan cuando se abren por primera vez.' },
    ],
  },
  {
    id: '2026-11-22l',
    titulo: 'Atajos de teclado',
    cambios: [
      { tipo: 'nuevo', texto: 'Atajos: del 1 al 9 cambian de pestaña, R abre o cierra el registro y, en combate, Espacio pasa el turno (el DM, al siguiente; el jugador, termina el suyo).' },
      { tipo: 'nuevo', texto: 'La tecla ? (o Ajustes › Atajos de teclado) enseña todos, también los que ya había: +/− en un objeto, Mayús al soltar, Ctrl+clic, las flechas en la ficha…' },
    ],
  },
  {
    id: '2026-11-22k',
    titulo: 'Iniciativa en grupo',
    cambios: [
      { tipo: 'nuevo', texto: 'Al tirar la iniciativa, el DM puede marcar «Las criaturas iguales tiran juntas»: todos los goblins tiran una vez y actúan seguidos, cada uno en su turno.' },
    ],
  },
  {
    id: '2026-11-22j',
    titulo: 'Daño desde una salvación pedida',
    cambios: [
      { tipo: 'nuevo', texto: 'Cuando el DM pide una salvación con CD, en la misma tarjeta del registro puede escribir el daño y su tipo: se aplica entero a quien la ha fallado y la mitad (o nada) a quien la ha superado, con las resistencias de cada uno.' },
    ],
  },
  {
    id: '2026-11-22i',
    titulo: 'Tablas aleatorias',
    cambios: [
      { tipo: 'nuevo', texto: 'Un documento del diario puede ser una tabla aleatoria: encuentros, botín, nombres, rumores… Se escribe una fila por línea («1-2 Patrulla de goblins») o sin números, y se numeran solas.' },
      { tipo: 'nuevo', texto: '«Tirar» lanza el dado en la mesa y lo que sale queda en el registro y resaltado en la tabla. Si la tabla no es para toda la party, la tirada es privada.' },
    ],
  },
  {
    id: '2026-11-22h',
    titulo: 'El diario',
    cambios: [
      { tipo: 'nuevo', texto: 'Nueva pestaña Diario: los documentos del DM (lugares, PNJ, cartas, notas de la sesión) ordenados por carpetas, con su imagen y su texto.' },
      { tipo: 'nuevo', texto: 'El DM decide con quién comparte cada documento: con toda la party, con algunos personajes o con nadie. Cada jugador solo ve lo que es para él; en las campañas compartidas, lo demás ni siquiera llega a su navegador.' },
      { tipo: 'nuevo', texto: 'Es una herramienta más de la campaña: el DM la puede apagar en Ajustes › Herramientas.' },
    ],
  },
  {
    id: '2026-11-22g',
    titulo: 'Copias de la campaña',
    cambios: [
      { tipo: 'nuevo', texto: 'El DM puede descargar una copia de la campaña entera (Ajustes › Datos de la campaña › «Descargar una copia»). Es un archivo para guardarlo como copia de seguridad.' },
      { tipo: 'nuevo', texto: 'En la pantalla de inicio, bajo «Nueva campaña», «o abrir una copia» crea una campaña nueva con lo que haya en ese archivo y entras como DM. Nunca pisa una campaña que ya exista.' },
    ],
  },
  {
    id: '2026-11-22f',
    titulo: 'Apuntar a un objetivo',
    cambios: [
      { tipo: 'nuevo', texto: 'Cada uno puede marcar su objetivo con la diana que hay en las cartas del Combate y en la columna de iniciativa. Tus ataques van contra él.' },
      { tipo: 'nuevo', texto: 'La tarjeta del ataque dice contra quién va y si, con su CA, parece que impacta o que falla; el botón sugerido brilla. La CA de las criaturas solo la ve el DM.' },
      { tipo: 'nuevo', texto: 'Al aplicar el daño de ese ataque, el objetivo ya viene marcado.' },
    ],
  },
  {
    id: '2026-11-22e',
    titulo: 'Acción, adicional y reacción',
    cambios: [
      { tipo: 'nuevo', texto: 'En la columna de iniciativa, quien tiene el turno ve lo que lleva gastado: acción, acción adicional, reacción, la interacción con un objeto y los pies que se ha movido. Se marcan con un clic y se recuperan solos al empezar su turno.' },
      { tipo: 'nuevo', texto: 'Usar en combate un rasgo o un conjuro con coste («1 acción», «1 acción adicional», «1 reacción») lo gasta solo.' },
      { tipo: 'nuevo', texto: 'Cada fila de la iniciativa enseña si esa criatura o ese personaje tiene aún su reacción.' },
    ],
  },
  {
    id: '2026-11-22d',
    titulo: 'Récords de combate',
    cambios: [
      { tipo: 'nuevo', texto: 'Estadísticas › Récords cuenta ahora lo que pasa en combate: el daño que cada uno ha hecho de verdad (tras resistencias), las criaturas que ha abatido, el daño que ha recibido y lo que ha curado.' },
      { tipo: 'nuevo', texto: 'Nuevos destacados: «Más daño hecho», «Más abatidos», «El más castigado» y «Mejor sanador». Se cuentan al aplicar el daño desde el registro; si el DM lo deshace, se descuenta.' },
    ],
  },
  {
    id: '2026-11-22c',
    titulo: 'Dificultad del encuentro y PX',
    cambios: [
      { tipo: 'nuevo', texto: 'Para el DM, en la cabecera del Combate: la dificultad de lo que hay en pie para la party, con las reglas de la edición de la campaña (2014: fácil, media, difícil o mortal; 2024: baja, moderada o alta). Al pasar el ratón se ven los PX y los umbrales.' },
      { tipo: 'nuevo', texto: '«Repartir PX»: suma los PX de las criaturas del combate y los reparte a partes iguales entre los personajes que elijas. Se suman en su ficha.' },
    ],
  },
  {
    id: '2026-11-22b',
    titulo: 'El bloque del monstruo en combate',
    cambios: [
      { tipo: 'nuevo', texto: 'Para el DM: pulsando el nombre de una criatura en el Combate (o la lupa) se abre su bloque, con CA, PV, velocidad, condiciones y sus acciones.' },
      { tipo: 'nuevo', texto: 'Las acciones con números se tiran de un clic: «Atacar +5» saca el ataque al registro con su botón de daño (y de ahí se aplica a los objetivos), y las que no atacan tiran su daño. Se leen del bestiario, también en inglés («+4 to hit… Hit: 7 (1d10 + 2) piercing damage»).' },
      { tipo: 'nuevo', texto: 'Salvaciones y pruebas de la criatura con un clic, con la desventaja de sus condiciones. Las de una criatura escondida se tiran en privado.' },
      { tipo: 'nuevo', texto: 'Contador de acciones legendarias: se gastan con un clic y se recuperan solas al empezar su turno.' },
    ],
  },
  {
    id: '2026-11-22',
    titulo: 'El DM pide tiradas',
    cambios: [
      { tipo: 'nuevo', texto: 'El DM puede pedir una salvación, una prueba de característica o una habilidad a varios personajes a la vez («Salvación de DES», «Sigilo»…), con CD o sin ella. Está en la columna de iniciativa del Combate y en el menú del registro.' },
      { tipo: 'nuevo', texto: 'A cada jugador le sale la petición en el registro con su botón «Tirar», y un aviso si llega mientras juega. Se tira con su hoja: sus bonos, ventajas y desventajas. Los jugadores no ven la CD.' },
      { tipo: 'nuevo', texto: 'El DM ve el total de cada uno y si la supera o la falla, y puede tirar por los que falten. En las pruebas de grupo, la app dice si el grupo la supera (cuando la supera al menos la mitad).' },
      { tipo: 'nuevo', texto: 'Tiradas solo para el DM: las tira él por los personajes y la party no las ve, ni siquiera en el registro (por ejemplo, Percepción para notar una emboscada).' },
    ],
  },
  {
    id: '2026-11-21j',
    titulo: 'Aplicar el daño desde el registro',
    cambios: [
      { tipo: 'nuevo', texto: 'Cada tirada de daño o de curación del registro lleva sus botones: «Daño», «½», «×2» y «Curar». Eliges a quién se aplica (cada uno puede recibir la mitad, si ha superado su salvación) y ves antes cuánto le entra con sus resistencias, inmunidades y vulnerabilidades.' },
      { tipo: 'nuevo', texto: 'El DM lo aplica directamente. Si eres jugador, se lo propones: la propuesta sale en el registro y el DM la confirma o la descarta.' },
      { tipo: 'nuevo', texto: 'Lo aplicado queda en el registro con los PV de antes y de después. El DM puede deshacer la última aplicación mientras nadie haya vuelto a tocar los PV de esos objetivos.' },
    ],
  },
  {
    id: '2026-11-21i',
    titulo: 'Lo que pasa en cada turno',
    cambios: [
      { tipo: 'nuevo', texto: 'Al dar la vuelta a la iniciativa pasa una ronda para todos: los efectos y condiciones que duran unas rondas o unos minutos bajan solos, sin pulsar «Pasa 1 ronda».' },
      { tipo: 'nuevo', texto: 'Nuevas duraciones para efectos y condiciones: «hasta el inicio de su próximo turno» y «hasta el final de su próximo turno». En el combate, también «hasta el final del próximo turno» de quien tiene el turno, como el Golpe aturdidor del monje. Acaban solas al pasar el turno.' },
      { tipo: 'nuevo', texto: 'Al poner una condición en el combate se puede decir cuánto dura y qué salvación repite al empezar o al acabar su turno (por ejemplo, CON CD 13). Cuando le toca, la salvación sale en la columna de iniciativa con su botón «Tirar»; si la supera, la condición se acaba.' },
      { tipo: 'nuevo', texto: 'Un personaje a 0 PV ve en su turno el botón para tirar su salvación de muerte. Al cambiar de turno se enseña lo que acaba de terminar.' },
      { tipo: 'nuevo', texto: 'Botón «Sonido» en la columna de iniciativa: suena una campanada cuando te toca. Se guarda en tu navegador.' },
    ],
  },
  {
    id: '2026-11-21h',
    titulo: 'Iniciativa y turnos',
    cambios: [
      { tipo: 'nuevo', texto: 'En la pestaña Combate, a la izquierda, está el orden de iniciativa: la ronda, a quién le toca y cómo está cada uno, con sus condiciones y si se está concentrando. La carta de quien tiene el turno brilla en oro.' },
      { tipo: 'nuevo', texto: 'El DM tira la iniciativa de todos, solo de las criaturas o de los que faltan, con los dados en la mesa. Sale de la hoja de cada personaje (con la ventaja o desventaja de sus condiciones) y de la Destreza de cada criatura; en un empate va antes quien tiene más Destreza.' },
      { tipo: 'nuevo', texto: 'Sorpresa según la edición de la campaña: con las reglas de 2014 el sorprendido no actúa en la primera ronda; con las de 2024 tira la iniciativa con desventaja.' },
      { tipo: 'nuevo', texto: 'Cada jugador puede tirar la iniciativa de su personaje o escribir la que ha sacado con sus dados. Cuando le toca, ve «¡Te toca!» y un botón para terminar su turno.' },
      { tipo: 'nuevo', texto: 'El DM pasa al siguiente turno o vuelve al anterior. Los turnos se saltan a las criaturas derrotadas y nadie ve en la lista a las que están escondidas. Un personaje a 0 PV no se salta: le toca tirar sus salvaciones de muerte.' },
    ],
  },
  {
    id: '2026-11-21g',
    titulo: 'Pestaña de Combate',
    cambios: [
      { tipo: 'nuevo', texto: 'Nueva pestaña Combate con la party y las criaturas del encuentro. El DM mete criaturas del bestiario («Goblin 1», «Goblin 2»…), cada una con sus propios PV, fijos o tirados con sus dados de golpe.' },
      { tipo: 'nuevo', texto: 'Desde cada carta se aplica daño o curación. Si eliges el tipo de daño, cuentan solas las resistencias, inmunidades y vulnerabilidades de la criatura (un esqueleto recibe el doble de contundente y nada de veneno).' },
      { tipo: 'nuevo', texto: 'Las condiciones se ponen y se quitan con su icono, a personajes y a criaturas.' },
      { tipo: 'nuevo', texto: 'Los jugadores no ven los PV de las criaturas, solo cómo están: Ilesa, Herida, Ensangrentada o Derrotada. El DM puede esconder criaturas (una emboscada) y retirar las derrotadas, que cuentan como abatidas en el bestiario.' },
      { tipo: 'cambio', texto: 'Si las pestañas de arriba no caben, las que no tienes abiertas se quedan solo con su icono; el nombre sale al pasar el ratón.' },
    ],
  },
  {
    id: '2026-11-21f',
    titulo: 'Quién está en la mesa',
    cambios: [
      { tipo: 'nuevo', texto: 'En el registro de partida sale «Nerys está escribiendo…» mientras alguien escribe un mensaje para toda la mesa (los privados no se anuncian).' },
      { tipo: 'nuevo', texto: 'En Ajustes › Quién hay en la campaña, quien tiene la campaña abierta ahora sale como «en la mesa ahora».' },
    ],
  },
  {
    id: '2026-11-21e',
    titulo: 'Lo secreto se queda en secreto',
    cambios: [
      { tipo: 'nuevo', texto: 'Bestiario: al apuntar o editar una criatura, el DM elige qué ve la party: «A la vista» (todo lo apuntado), «Solo de vista» (el nombre y la imagen) u «Oculta» (solo el DM). También tiene sus propias notas, que la party no ve.' },
      { tipo: 'cambio', texto: 'Las campañas nuevas se guardan por partes en el servidor: cada uno recibe solo lo que puede ver. Lo de dentro de una bolsa privada, los mensajes privados, las criaturas ocultas y las notas del DM ya no llegan al navegador de quien no debe verlos.' },
      { tipo: 'cambio', texto: 'El servidor comprueba cada cambio: un jugador no puede tocar la ficha ni el inventario de otro personaje, ni los ajustes de la campaña, aunque lo intente saltándose la pantalla. Si dos personas tocan cosas distintas a la vez se guardan las dos.' },
      { tipo: 'cambio', texto: 'Si alguien tiene la página abierta desde antes de este cambio en una campaña nueva, al guardar le saldrá que recargue la página.' },
    ],
  },
  {
    id: '2026-11-21d',
    titulo: 'Tus cambios no se pierden y la ficha no pisa la de los demás',
    cambios: [
      { tipo: 'cambio', texto: 'Si te quedas sin conexión, lo que hagas se guarda en tu navegador aunque recargues o cierres la pestaña, y se envía en cuanto vuelvas a abrir la campaña con red. El botón de la campaña (arriba a la derecha) dice cuántos cambios esperan.' },
      { tipo: 'arreglo', texto: 'Al guardar el editor de personaje solo se guarda lo que has tocado en él. Si el DM te quitó PV o gastaste un rasgo desde la ficha mientras lo tenías abierto, ya no vuelven los valores de antes.' },
      { tipo: 'arreglo', texto: 'Si el DM y tú marcáis a la vez condiciones distintas en el mismo personaje (Envenenado y Cegado), se quedan las dos; antes solo se quedaba la última.' },
      { tipo: 'cambio', texto: 'Si un cambio tuyo ya no está permitido cuando llega (por ejemplo, el objeto ya es de otro personaje), se descarta y te dice por qué.' },
    ],
  },
  {
    id: '2026-11-21c',
    titulo: 'Cada personaje tiene su jugador',
    cambios: [
      { tipo: 'cambio', texto: 'En «¿Quién eres?» cada personaje dice si es tuyo, si está libre o quién lo lleva. Uno libre se coge con un clic y pasa a ser tuyo. Uno que ya lleva otro jugador se pide con «Pedírselo»: a su jugador y al DM les llega un aviso para aceptarlo, y en cuanto aceptan pasas a llevarlo. Sirve también para entrar con tu personaje desde otro dispositivo (el móvil y el ordenador cuentan como dos).' },
      { tipo: 'nuevo', texto: 'Arriba de «¿Quién eres?» puedes poner tu nombre en la mesa, para que sepan quién pide cada personaje.' },
      { tipo: 'nuevo', texto: 'En Ajustes › Quién hay en la campaña se ven los personajes de cada uno. El DM puede darle un personaje a alguien o quitárselo, y cada jugador puede dejar los suyos. El DM puede llevar cualquier personaje sin quitárselo a su jugador.' },
      { tipo: 'arreglo', texto: 'Un DM que está jugando con un personaje sigue pudiendo borrar su campaña desde la pantalla de inicio, y solo un DM puede borrarla (también en el servidor).' },
    ],
  },
  {
    id: '2026-11-21b',
    titulo: 'El permiso de DM lo guarda la campaña',
    cambios: [
      { tipo: 'cambio', texto: 'Quién eres en cada campaña se guarda en el servidor para tu navegador, no solo en él. Quien crea una campaña es su DM; en las campañas que ya existían, el primero que elija «Soy el DM» pasa a serlo.' },
      { tipo: 'cambio', texto: 'Si la campaña ya tiene DM y tú no tienes el permiso, la carta «Soy el DM» sale apagada: pídele al DM que te nombre. Un DM puede jugar con un personaje y volver a DM cuando quiera, porque el permiso no se pierde al cambiar.' },
      { tipo: 'nuevo', texto: 'Ajustes › Quién hay en la campaña: lista de quién ha entrado y qué lleva. El DM puede nombrar a otro DM o quitarle el permiso (la campaña nunca se queda sin ninguno).' },
    ],
  },
  {
    id: '2026-11-21',
    titulo: 'Multiclase, daño mínimo, tamaño gargantuesco y avisos al guardar',
    cambios: [
      { tipo: 'arreglo', texto: 'En multiclase, la ficha busca en todas tus clases: un Guerrero 2 / Mago 3 ya tiene CD y ataque de conjuros con INT aunque el guerrero vaya primero. Si eres bárbaro y monje, cuenta la defensa sin armadura que más CA te dé (solo una, como dice el manual).' },
      { tipo: 'arreglo', texto: 'El daño ya no sale negativo: una daga con −3 que saca un 1 hace 0 de daño, no −2. Vale para las armas y para el daño que se tira desde una tarjeta del registro.' },
      { tipo: 'nuevo', texto: 'En el editor de personaje se puede elegir el tamaño Gargantuesco.' },
      { tipo: 'cambio', texto: 'Si el servidor rechaza un cambio (por ejemplo, porque la campaña ocupa demasiado), te dice por qué y lo descarta, en lugar de quedarse en «Sin conexión» reintentándolo para siempre. Tus demás cambios se guardan igual.' },
    ],
  },
  {
    id: '2026-11-19',
    titulo: 'Comparativa de ataques más fiel en Estadísticas',
    cambios: [
      { tipo: 'arreglo', texto: 'En la comparativa de Estadísticas, «Mejor ataque (bono)» y «Daño medio por golpe» se eligen por separado: el arma que más acierta y la que más daño hace pueden ser distintas. El daño medio sale de la misma tirada que lanzarías en la mesa, con todos sus dados y modificadores, y al pasar el ratón ves esa fórmula.' },
    ],
  },
  {
    id: '2026-11-17c',
    titulo: 'Entrar en una campaña con tu propio personaje',
    cambios: [
      { tipo: 'arreglo', texto: 'Quien llega nuevo a una campaña ya puede crear su personaje desde «¿Quién eres?», con la carta «Crear mi personaje», sin tener que entrar antes como otro jugador. Al crearlo pasa a ser tuyo; si cancelas, vuelves a la elección.' },
      { tipo: 'arreglo', texto: 'Si ya llevabas un personaje y creas otro, pasas a llevar el nuevo en lugar de seguir con el primero que elegiste. El DM sigue siendo DM al crear personajes.' },
    ],
  },
  {
    id: '2026-11-17b',
    titulo: 'Conjuros de raza y de dote en la ficha, colores de dracónido y elecciones de subclase en cartas',
    cambios: [
      { tipo: 'nuevo', texto: 'Los conjuros que da tu raza llegan solos a la ficha: el yuan-ti tiene Poison Spray y Animal Friendship desde el principio y Suggestion al llegar a nivel 3; el tiefling, el drow, el aasimar, los linajes de elfo y gnomo de 2024… igual. Los que se lanzan sin espacio llevan sus usos por descanso, y todos usan la característica que elijas para ellos (INT, SAB o CAR), aunque tu clase no lance conjuros.' },
      { tipo: 'nuevo', texto: 'Las dotes que dan conjuros (Iniciado en la magia, Tocado por los feéricos, Tocado por las sombras, Telepático, Lanzador de rituales…) también los ponen en la ficha, tanto en la dote de origen del trasfondo como en la mejora de nivel 4, 8… Si hay que elegir, se abre una ventanita con los conjuros posibles en cartas con su icono y su texto. El trasfondo de 2024 ya fija la lista del Iniciado en la magia (el Sabio, la de mago).' },
      { tipo: 'nuevo', texto: 'El humano variante (2014) y el humano de 2024 piden su dote al elegir la raza, con todo lo que la dote pida elegir, en lugar de dejar una nota para añadirla a mano.' },
      { tipo: 'cambio', texto: 'Las razas con variantes salen como una sola carta: al pulsar Dracónido, Elfo, Tiefling… eliges la variante en un mini menú. Los dracónidos llevan una escama con el color de su dragón y el daño de su aliento y su resistencia, que se aplican solos.' },
      { tipo: 'arreglo', texto: 'Los dracónidos de Fizban (cromáticos, metálicos y de gema) ya tienen la resistencia de su color y su arma de aliento con sus dados y usos; antes decían «resistencia a elegir».' },
      { tipo: 'nuevo', texto: 'Las elecciones cortas de una subclase se hacen en cartas a la vista: el dragón del Linaje dracónico del hechicero (y su Afinidad elemental a nivel 6 lo sigue sola), la Afinidad elemental de la Hechicería dracónica de 2024 (que da la resistencia elegida), la esencia del draco del Guardián dracónico, el espíritu totémico…' },
      { tipo: 'arreglo', texto: 'Al subir de nivel, el Experto ya reconoce las competencias que tienes y deja elegirlas.' },
    ],
  },
  {
    id: '2026-11-17',
    titulo: 'Opciones de clase con su ventana, listas de conjuros de subclase y arreglos en el creador',
    cambios: [
      { tipo: 'cambio', texto: 'En la etapa Clase, todo lo que se elige de la clase (estilos de combate, invocaciones, dones del pacto, metamagia, maniobras, infusiones…) tiene el mismo botón que el compendio: abre la ventana con todas las opciones, el buscador y el filtro por nivel, y cada una lleva su botón «Elegir». Las que aún no puedes coger salen atenuadas con el motivo. Lo elegido queda debajo en tarjetas que se despliegan o se quitan.' },
      { tipo: 'nuevo', texto: 'Las listas de conjuros de las subclases (la lista ampliada del patrón del brujo, los conjuros de dominio, juramento o círculo…) ya no son una tabla de texto: salen por niveles con el icono, la escuela y el tiempo de lanzamiento de cada conjuro, y al pulsar uno lees su resumen.' },
      { tipo: 'nuevo', texto: 'En la etapa Conjuros, la lista ampliada de tu subclase aparece aparte, en una banda destacada encima de los conjuros de tu clase, y los niveles que la tienen llevan un rombo morado. Los que tu subclase da siempre preparados salen en tu selección, en su propio grupo, y no se pueden elegir dos veces.' },
      { tipo: 'arreglo', texto: 'Al elegir una subclase en el nivel 1 (el patrón del brujo, por ejemplo), el recuadro de habilidades de clase ya no se estira hasta ocupar media pantalla. En el bestiario, la ficha de criatura recupera su aspecto, que el creador le estaba cambiando.' },
      { tipo: 'arreglo', texto: 'Las invocaciones que piden un don del pacto (Pact of the Blade, of the Tome…) quedan bloqueadas hasta que lo tengas, y cuenta el don elegido en un nivel anterior aunque aún no hayas elegido sus conjuros. Hex se lee bien en los requisitos: «Conjuro Hex o un rasgo que maldiga».' },
      { tipo: 'arreglo', texto: 'La ficha de la izquierda enseña el nivel, los PV y las mejoras de verdad aunque todavía no hayas elegido los conjuros: un brujo de nivel 5 ya no aparece como de nivel 1 hasta la etapa de Conjuros.' },
      { tipo: 'arreglo', texto: 'Si una habilidad de clase o de multiclase repite una que ya te da el origen u otra clase, el nivel 1 avisa y se queda «Por decidir» en lugar de marcarse como listo.' },
      { tipo: 'arreglo', texto: 'Los trasfondos de 2014 vuelven a dar el dinero de su bolsa (10 PO el Sage o el Soldier, 25 PO el Noble…).' },
      { tipo: 'cambio', texto: 'En el equipo inicial, cada opción A / B dice lo que trae sin tener que desplegarla, y las propiedades de las armas salen en español («a dos manos», «munición», «versátil»).' },
    ],
  },
  {
    id: '2026-11-15b',
    titulo: 'Aumentos de característica de tu origen, tienda más cuidada y monedas nuevas',
    cambios: [
      { tipo: 'arreglo', texto: 'Los aumentos de característica de la raza (2014) o del trasfondo (2024) ahora se ven y se aplican siempre, también mientras te falta elegir alguna habilidad. Antes, una elección pendiente en la raza o el trasfondo escondía todos sus aumentos.' },
      { tipo: 'cambio', texto: 'En Características aparece un panel «Aumentos de origen» y, en cada característica, su puntuación base, el aumento con su procedencia («+2 raza», «+1 trasfondo») y el valor final. Los aumentos fijos se suman solos; los que se eligen (semielfo, trasfondos de 2024, Tasha) se reparten ahí mismo con los botones 0 / +1 / +2, con cualquier método: tiradas, matriz estándar, compra por puntos o a mano. Cambiar de método no los duplica ni los pierde.' },
      { tipo: 'nuevo', texto: 'Las reglas opcionales de Tasha también se pueden usar con 2024: los aumentos del trasfondo (+2 y +1, o +1 en tres) pueden ir a cualquiera de las seis características. En 2014 sirven además para las razas de Monstruos del Multiverso, que no traen aumentos fijos.' },
      { tipo: 'cambio', texto: 'Tienda del creador: botones de «Comprar», cantidades y quitar con medidas fijas y bien alineadas, y una selección más clara con nombre, cantidad y precio en su sitio. Las tarjetas ya no cambian de tamaño al comprar.' },
      { tipo: 'cambio', texto: 'Las monedas tienen un dibujo nuevo (platino, oro, electro, plata y cobre) en toda la app, y los precios y valores de objetos, el presupuesto, el tesoro, el reparto de botín y el historial muestran su moneda al lado de la cantidad.' },
    ],
  },
  {
    id: '2026-11-15',
    titulo: 'El creador de personajes, rehecho a pantalla completa',
    cambios: [
      { tipo: 'nuevo', texto: 'Antes de empezar eliges las reglas del personaje, D&D 5e de 2014 o de 2024, y quedan guardadas en su ficha. Los conjuros se pueden elegir de otra edición: un personaje de 2014 puede usar los conjuros de 2024 sin que cambie su clase ni sus rasgos.' },
      { tipo: 'nuevo', texto: 'El asistente ocupa toda la pantalla, con una barra de progreso que solo da por hechas las etapas que has decidido de verdad, y tu retrato siempre a la vista a la izquierda: puedes añadirlo, cambiarlo o quitarlo en cualquier momento.' },
      { tipo: 'nuevo', texto: 'Origen: nombre, aspecto físico, raza y trasfondo en galerías de cartas que muestran todo lo que da cada una (competencias, velocidad, rasgos, mejoras de característica y dote de origen).' },
      { tipo: 'nuevo', texto: 'Clase: elige el nivel con el que empiezas (del 1 al 20) y verás lo que gana tu clase nivel a nivel, como en un compendio. Cada decisión aparece en su nivel: subclase, estilo de combate, invocaciones y, cada cuatro niveles, dos cartas para elegir entre subir características o una dote.' },
      { tipo: 'nuevo', texto: 'Características: pulsa «Te sientes con suerte» para tirar 4d6 y descartar el más bajo (seis tiradas como máximo, con la tirada también en la bandeja de dados). Reparte los resultados arrastrándolos a cada característica; sigues pudiendo usar la matriz estándar, la compra por puntos o poner los valores a mano.' },
      { tipo: 'nuevo', texto: 'Equipo: el equipo inicial de tu clase y de tu trasfondo se elige con cartas, opción por opción, y puedes cambiarlo por oro en 2014. Después hay una tienda con categorías, buscador y filtros, que no te deja gastar más oro del que tienes. Armadura, escudo y armas salen ya puestos en su ranura.' },
      { tipo: 'nuevo', texto: 'Resumen: tu personaje terminado como una ficha, con sus características, salvaciones, rasgos, conjuros, equipo y monedas, y un enlace a cada etapa para cambiarlo.' },
      { tipo: 'cambio', texto: '«Crear a mano» usa ahora el mismo estilo, con el retrato siempre a la vista y un apartado para añadir, leer, modificar y quitar los rasgos del personaje. Las condiciones ya no se editan ahí (siguen en la ficha).' },
    ],
  },
  {
    id: '2026-11-14f',
    titulo: 'Creador de personajes paso a paso y subida de nivel',
    cambios: [
      { tipo: 'nuevo', texto: 'Nuevo personaje se hace ahora por pestañas, como la ficha de 2024: Clase, Origen (trasfondo y raza o especie), Características, Conjuros, Equipo y Resumen. Todo sale del compendio de la edición de la campaña y a la derecha ves cómo queda la hoja mientras eliges.' },
      { tipo: 'nuevo', texto: 'Al elegir, la ficha se rellena sola: rasgos de clase y de subclase, estilo de combate, invocaciones o metamagia, dote de origen, mejoras de característica (matriz estándar, compra por puntos o a mano), habilidades, trucos y conjuros, y el equipo con tu oro inicial.' },
      { tipo: 'nuevo', texto: 'Botón «Subir de nivel» en la ficha: elige la clase (o una nueva, para multiclasear), los PV (valor fijo, tirar el dado o tu tirada) y lo que pida ese nivel: subclase, mejora de característica o dote, opciones de clase y conjuros nuevos.' },
      { tipo: 'cambio', texto: 'El DM puede apagar el creador en Ajustes › Herramientas de la campaña; entonces se vuelve al formulario de siempre, que sigue disponible con «Crear a mano».' },
    ],
  },
  {
    id: '2026-11-14e',
    titulo: 'Reglas más fieles al manual',
    cambios: [
      { tipo: 'arreglo', texto: 'La visión en la oscuridad que se deduce de la raza (elfos, enanos, tieflings…) sale ahora con 60 pies, no con 18.' },
      { tipo: 'arreglo', texto: 'Con las reglas de 2024: Imposición de manos deja quitar Envenenado (5 puntos) desde el nivel 1, la Furia recupera un uso con el descanso corto, y la propiedad Pesada da desventaja si la FUE (cuerpo a cuerpo) o la DES (a distancia) es menor de 13, en vez de por el tamaño.' },
      { tipo: 'arreglo', texto: 'Una curación normal (poción, Curar heridas, Imposición de manos) ya no levanta a un personaje muerto; solo conjuros como Revivir. Quedar incapacitado (paralizado, aturdido…) rompe la concentración, y la salvación de muerte suma los bonos a todas las salvaciones, como los dados de Bendecir.' },
      { tipo: 'arreglo', texto: 'Cambiar la edición de la campaña pone al día los usos de los rasgos (Segundo aliento, Furia…); la CD de concentración de la nota de un conjuro respeta el tope de 30 de 2024; un daño tirado nunca baja de 0; y una recarga escrita «Nunca» ya no se recupera al amanecer.' },
    ],
  },
  {
    id: '2026-11-14d',
    titulo: 'Compendio: cabecera de conjuro como en el manual',
    cambios: [
      { tipo: 'nuevo', texto: 'Todos los conjuros enseñan ahora su duración (Instantánea, 1 hora, Hasta 1 minuto, Hasta que se disipe…), justo debajo del nombre y antes del texto.' },
      { tipo: 'cambio', texto: 'Debajo del nombre va un recuadro con cuatro casillas iguales: tiempo de lanzamiento, alcance, componentes y duración, con el material debajo. Y dos sellos que se encienden en dorado si el conjuro es de concentración o se puede lanzar como ritual (apagados si no).' },
    ],
  },
  {
    id: '2026-11-14c',
    titulo: 'Compendio: opciones de clase para añadir a la ficha',
    cambios: [
      { tipo: 'nuevo', texto: 'Nuevo apartado Opciones de clase con lo que se elige dentro de cada clase: invocaciones sobrenaturales, dones del pacto, metamagia, maniobras, disparos arcanos, runas, infusiones, disciplinas elementales y los estilos de combate de 2014 (los de 2024 son dotes y están en Dotes). Se filtran por tipo, clase y edición, enseñan su prerrequisito y se añaden a la ficha como un rasgo de clase.' },
      { tipo: 'nuevo', texto: 'Algunas cambian la hoja solas, como Archery (+2 a los ataques a distancia), Devil\'s Sight (visión en la oscuridad de 120 pies) o Eldritch Mind (ventaja para mantener la concentración); el resto deja una nota con lo que hace.' },
    ],
  },
  {
    id: '2026-11-14b',
    titulo: 'Crea tu campaña e invita con su código',
    cambios: [
      { tipo: 'nuevo', texto: 'Cualquiera puede crear una campaña desde la pantalla de inicio y entra en ella como DM. Antes solo podía quien ya era DM en otra.' },
      { tipo: 'nuevo', texto: 'Nada más crearla sale su código con los botones Copiar código y Copiar enlace. Quien lo reciba lo escribe en «¿Tienes un código?» o abre el enlace, y entra. El código también se ve en la tarjeta de la campaña y en el sello de sincronización de la barra de arriba.' },
      { tipo: 'cambio', texto: 'La pantalla de inicio enseña solo las campañas en las que has entrado desde este navegador (y la del enlace con el que te invitan), no las de todo el mundo. Las que ya tenías siguen ahí.' },
      { tipo: 'nuevo', texto: 'Quien no es DM de una campaña puede quitarla de su lista con «Quitar de mi lista». No se borra para nadie: se vuelve a entrar con el código.' },
    ],
  },
  {
    id: '2026-11-14',
    titulo: 'Compendio: iconos propios para los conjuros',
    cambios: [
      { tipo: 'nuevo', texto: 'Los conjuros que no tenían icono estrenan uno propio, dibujado a pincel luminoso sobre negro: 355 nuevos, con lo que ya son 370. Valen para las dos ediciones.' },
    ],
  },
  {
    id: '2026-11-10',
    titulo: 'Iconos para Concentración, Ensangrentado y Sorprendido',
    cambios: [
      { tipo: 'cambio', texto: 'En el compendio de condiciones, los estados Concentración, Ensangrentado y Sorprendido estrenan su propio icono, como el resto de condiciones.' },
    ],
  },
  {
    id: '2026-11-09e',
    titulo: 'Condiciones: ventana al pulsarlas',
    cambios: [
      { tipo: 'nuevo', texto: 'En la ficha, al pulsar una condición se abre una ventanita con su icono en grande y lo que hace con las reglas de vuestra edición. Se cierra al pulsar fuera, con Escape o volviendo a pulsarla.' },
      { tipo: 'cambio', texto: 'Los iconos de las condiciones y del agotamiento se ven más grandes en las etiquetas de la ficha.' },
      { tipo: 'cambio', texto: 'El compendio de condiciones usa los mismos iconos en la lista, la ficha y la portada. Concentración, Sorprendido y Ensangrentado, que no son condiciones, siguen con el icono del apartado.' },
    ],
  },
  {
    id: '2026-11-09d',
    titulo: 'Iconos para las condiciones',
    cambios: [
      { tipo: 'cambio', texto: 'Cada condición de D&D y el agotamiento tienen su propio icono ilustrado y de color. Salen en las etiquetas de la ficha y en la lista para ponerlas o quitarlas, donde las que no están puestas aparecen apagadas.' },
      { tipo: 'cambio', texto: 'La esquina del retrato enseña los iconos del agotamiento (con su nivel) y de las condiciones en lugar de solo cuántas hay. Caben tres; si hay más, el último dice cuántas faltan («+2») y al pasar el ratón salen todas.' },
    ],
  },
  {
    id: '2026-11-09c',
    titulo: 'Trasfondos y condiciones en el compendio',
    cambios: [
      { tipo: 'nuevo', texto: 'Trasfondos: 166, de 2014 y 2024, con sus habilidades, herramientas e idiomas y, en los de 2024, las tres características que mejora y su dote de origen. Al añadirlo pasa a ser el trasfondo del personaje, con sus competencias, y te deja repartir los 3 puntos (+2 y +1, o +1 a cada una).' },
      { tipo: 'nuevo', texto: 'Condiciones: las 15 del manual en las dos ediciones (Cegado, Derribado, Invisible…), con su nombre en español y su texto. También los estados Concentración, Sorprendido y, en 2024, Ensangrentado. Las condiciones se pueden poner a un personaje desde aquí; el agotamiento y los estados son de consulta.' },
    ],
  },
  {
    id: '2026-11-09b',
    titulo: 'Las clases, nivel a nivel y con todas sus opciones',
    cambios: [
      { tipo: 'nuevo', texto: 'En el compendio, Clases pregunta primero con qué reglas juegas (2014 o 2024) y enseña sus clases en cartas, con su dado de golpe, característica principal y salvaciones. Volver deshace cada paso.' },
      { tipo: 'nuevo', texto: 'Una clase se abre a pantalla completa. A la izquierda, su resumen: datos, competencias, habilidades, lo que se elige por el camino, el equipo inicial y el botón de añadirla. A la derecha, los niveles del 1 al 20, cada uno con su competencia, lo que sube en la tabla y sus rasgos, que se despliegan al pulsarlos. Una columna de números lleva a cada nivel.' },
      { tipo: 'nuevo', texto: 'Lo que se elige (estilo de combate, invocaciones, metamagia, dones de pacto, infusiones, dones épicos) tiene su botón en el nivel en que toca. Abre una ventana con todas las opciones de esa edición, su nivel mínimo y su prerrequisito, un buscador y el filtro «hasta nivel». Cada opción despliega su texto al pulsarla.' },
      { tipo: 'nuevo', texto: 'Las subclases tienen su pestaña, con la lista a un lado y los rasgos de la elegida por nivel al otro. También traen lo suyo que se elige: las maniobras del Battle Master, los disparos del Arcane Archer, las runas del Rune Knight y las disciplinas del monje de los Cuatro Elementos.' },
    ],
  },
  {
    id: '2026-11-09',
    titulo: 'Compendio nuevo: portada, filtros y objetos',
    cambios: [
      { tipo: 'nuevo', texto: 'El compendio abre con una portada: una carta grande por apartado (Clases, Razas, Dotes, Conjuros y Objetos), un buscador que busca en todo a la vez y lo que tengas fijado. Al pulsar una carta se abre ese apartado, y «Volver» te devuelve a la portada.' },
      { tipo: 'nuevo', texto: 'Dentro de cada apartado, la lista ocupa la izquierda y la ficha elegida la derecha, más ancha. Sobre la lista, una barra de filtros rápidos: la edición y lo más usado de cada apartado (la categoría de un objeto, el nivel de un conjuro, el tipo de dote), de un clic.' },
      { tipo: 'nuevo', texto: '«Más filtros» despliega un panel sobre la lista, que se sigue viendo y cambia mientras marcas. Los números van en medallas y las categorías en losetas con su icono. Cada opción dice cuántas fichas quedarían con ella, y las que dejarían la lista vacía se apagan.' },
      { tipo: 'nuevo', texto: 'Objetos sustituye a Armas y Armaduras, con cinco categorías: Armas, Armaduras, Equipo, Kits de oficio (albañil, joyero, herrero…) y Pociones. Entran todas las pociones de las guías del DM, también las mágicas, con su rareza; las de curación traen su tirada.' },
      { tipo: 'nuevo', texto: 'Los paquetes de equipo (de explorador, de sacerdote…) se añaden como una bolsa con todo su contenido dentro. La mochila, el saco, el cofre o el carcaj llegan ya como bolsas vacías.' },
      { tipo: 'cambio', texto: 'Las armas y armaduras usan ahora los precios, pesos y propiedades del manual en lugar de los de Baldur’s Gate 3. Se añaden las que faltaban (cerbatana, dardo, honda, látigo, red, lanza de caballería) y, en 2024, la maestría de cada arma con su regla.' },
    ],
  },
  {
    id: '2026-11-07j',
    titulo: 'Combate: efectos, críticos y ventaja',
    cambios: [
      { tipo: 'nuevo', texto: 'Armas, rasgos y conjuros pueden llevar efectos: daño adicional, curación, una salvación con su CD o una condición. Salen en la tarjeta del ataque en el registro, plegables, y se tiran con su botón cuando toca: al atacar, al impactar, en un crítico, al fallar o después del daño.' },
      { tipo: 'nuevo', texto: 'Atacar ya no es impactar: la tarjeta del ataque pregunta «¿Impacta?» y lo que depende del impacto espera a que quien ataca (o el DM) lo confirme. Un crítico impacta solo, una pifia falla sola y tirar el daño también cuenta como impacto.' },
      { tipo: 'nuevo', texto: 'Cada ataque puede tener su rango de crítico (20, 19–20, 18–20… hasta 15–20) y su propio daño de crítico: el doble de dados de siempre, unos dados que se suman (2d4 con 3d4 son 5d4) o el máximo más una tirada.' },
      { tipo: 'nuevo', texto: 'Ventaja o desventaja predeterminada en armas, rasgos y conjuros. En la barra del registro, «Siguiente d20» elige Normal, Ventaja o Desventaja solo para tu próxima tirada de d20, sin cambiar nada guardado.' },
      { tipo: 'nuevo', texto: 'En la barra del registro, vt1d20+5 tira con ventaja y dt1d20+5 con desventaja. También valen en las tiradas de los rasgos.' },
      { tipo: 'cambio', texto: 'Ventaja y desventaja a la vez se anulan, y varias del mismo tipo no dan más dados. El registro enseña los dos d20 con el descartado apagado y una etiqueta de Ventaja o Desventaja.' },
      { tipo: 'cambio', texto: 'Las salvaciones ya no marcan crítico ni pifia con un 20 o un 1, y no cuentan en los récords de críticos. Los récords sí cuentan los críticos con rango ampliado.' },
    ],
  },
  {
    id: '2026-11-07i',
    titulo: 'Elige la subclase en la ficha',
    cambios: [
      { tipo: 'nuevo', texto: 'Al editar un personaje, cada clase tiene su selector de subclase con las de la edición de vuestra mesa (2014 o 2024). Aparece desde el nivel en que esa clase la elige; antes dice «Subclase a nivel 3».' },
      { tipo: 'nuevo', texto: 'Al elegirla se añaden a la pestaña Rasgos los rasgos de la subclase hasta el nivel de la clase, con su texto. Si la cambias, se quitan los de la anterior. Al subir de nivel, el botón «Añadir rasgos» pone los nuevos.' },
      { tipo: 'cambio', texto: 'La ficha enseña la subclase junto a la clase: «Bárbaro 6 (Path of the Berserker)».' },
    ],
  },
  {
    id: '2026-11-07h',
    titulo: 'Las clases, con todos sus rasgos y sus subclases',
    cambios: [
      { tipo: 'nuevo', texto: 'El compendio tiene las 13 clases de 2014 y las 13 de 2024. Cada una enseña sus competencias, las habilidades que elige, a qué nivel coge subclase, cómo lanza conjuros y lo que se elige por el camino (estilo de combate, invocaciones, metamagia…).' },
      { tipo: 'nuevo', texto: 'Dentro de cada clase, tres apartados: Rasgos (todos los de cada nivel, se despliegan para leerlos), Tabla (nivel, competencia, rasgos y sus columnas: furias, ataque furtivo, espacios de conjuro…) y Subclases, con las 194 subclases oficiales y sus rasgos por nivel.' },
      { tipo: 'arreglo', texto: 'El artífice escrito con tilde («Artífice») ya se reconoce como artífice: cuenta sus espacios de conjuro y su dado de golpe.' },
    ],
  },
  {
    id: '2026-11-07g',
    titulo: 'Todas las razas y especies oficiales',
    cambios: [
      { tipo: 'nuevo', texto: 'El compendio tiene 187 razas y especies de los libros oficiales: 136 de 2014 y 51 de 2024. Cada subraza de 2014 (Elf (High), Dwarf (Hill)…) y cada linaje o legado de 2024 (Elf (Drow Lineage), Tiefling (Infernal Legacy), Goliath (Fire Giant Ancestry)…) es su propia ficha, lista para elegir.' },
      { tipo: 'nuevo', texto: 'Al añadirla se aplica lo que da: velocidad (también de vuelo, nado o trepar), tamaño, mejora de característica (fija o a repartir, como la del semielfo), visión en la oscuridad, resistencias, competencias y PV por nivel del enano.' },
      { tipo: 'nuevo', texto: 'Los diez dracónidos de 2014 y de 2024 tiran su arma de aliento con su daño y su resistencia; el semiorco y el orco tienen Aguante incansable con su uso por descanso; elfos, gnomos y medianos llevan sus ventajas en las salvaciones.' },
      { tipo: 'cambio', texto: 'Las razas que venían de Baldur\'s Gate 3 pasan a su versión de mesa, con el mismo icono. Las fichas que ya las tenían no cambian.' },
    ],
  },
  {
    id: '2026-11-07f',
    titulo: 'Todas las dotes oficiales, de 2014 y de 2024',
    cambios: [
      { tipo: 'nuevo', texto: 'El compendio tiene 303 dotes de los libros oficiales: 106 de las reglas de 2014 y 197 de las de 2024. Las de 2024 dicen su categoría (Origen, General, Estilo de combate o Don épico) y se pueden filtrar por ella en la nueva columna Tipo.' },
      { tipo: 'nuevo', texto: 'Al añadir una dote se aplica lo que da: la mejora de característica (fija o a repartir; los dones épicos suben hasta 30), competencias en habilidades y salvaciones, resistencias, visión en la oscuridad y PV por nivel (Tough). Alert suma +5 a la iniciativa en 2014, Mobile y Speedy +10 de velocidad, Archery +2 a los ataques a distancia.' },
      { tipo: 'nuevo', texto: 'Las dotes de combate (Great Weapon Master, Sentinel, Sharpshooter, los estilos de combate…) dejan en la hoja un recordatorio de lo que hacen, y las que dan conjuros dicen cuáles para añadirlos desde el compendio.' },
      { tipo: 'cambio', texto: 'Las dotes que venían de Baldur\'s Gate 3 pasan a su versión de mesa. Las fichas que ya las tenían no cambian.' },
    ],
  },
  {
    id: '2026-11-07e',
    titulo: 'Conjuros de nivel 6 a 9',
    cambios: [
      { tipo: 'nuevo', texto: 'Foresight, Mind Blank, Holy Aura y True Seeing dejan su efecto en la hoja (ventajas, inmunidad a hechizado, visión verdadera de 120 pies…).' },
      { tipo: 'nuevo', texto: 'Power Word Heal, Resurrection y True Resurrection devuelven todos los PV; Regenerate cura 4d8+15 y sigue curando 1 PV por turno; Mass Heal quita condiciones y te recuerda repartir los 700 PV.' },
      { tipo: 'nuevo', texto: 'Antimagic Field, Etherealness, Shapechange, Telepathy, Mordenkainen\'s Magnificent Mansion y los demás de utilidad llevan su tiempo; Teleport, Gate, Time Stop, Clone o Simulacrum resumen en su tarjeta lo que hacen.' },
      { tipo: 'cambio', texto: 'Los de control de nivel 6 a 9 (Divine Word, Power Word Stun, Dominate Monster, Earthquake, Prismatic Spray, Symbol, Wish…) dicen en su tarjeta exactamente lo que queda para la mesa, en vez de un aviso genérico.' },
    ],
  },
  {
    id: '2026-11-07d',
    titulo: 'Textos más grandes y conjuros de nivel 4 y 5',
    cambios: [
      { tipo: 'cambio', texto: 'El texto de los conjuros y rasgos se lee mejor: más grande y en letra de libro en el compendio, en el pergamino de los rasgos, en las tarjetas del registro y en la ayuda que sale al pasar el ratón por un conjuro.' },
      { tipo: 'cambio', texto: 'Los conjuros de 2024 llevan el mismo icono que su versión de 2014.' },
      { tipo: 'nuevo', texto: 'Aura of Life, Aura of Purity, Circle of Power, Fount of Moonlight y Swift Quiver dejan su efecto en la hoja; Raise Dead devuelve a 1 PV a un aliado caído.' },
      { tipo: 'nuevo', texto: 'Los conjuros de utilidad e invocación de nivel 4 y 5 (Arcane Eye, Scrying, Wall of Force, Summon…) llevan la cuenta del tiempo y la concentración o resumen en su tarjeta lo que hacen.' },
    ],
  },
  {
    id: '2026-11-07c',
    titulo: 'Conjuros de nivel 2 y 3 que se resuelven solos',
    cambios: [
      { tipo: 'nuevo', texto: 'Fly da velocidad de vuelo de 60 pies a quien elijas (uno más por nivel extra), y Water Breathing, Water Walk, Tongues, Spider Climb y Nondetection dejan su efecto en los objetivos.' },
      { tipo: 'nuevo', texto: 'Darkness, Silence, Major Image, Clairvoyance, Leomund\'s Tiny Hut, Rope Trick y el resto de conjuros de utilidad de nivel 2 y 3 llevan la cuenta del tiempo y la concentración en quien los lanza. Los instantáneos (Dispel Magic, Sending, Augury…) resumen en su tarjeta lo que hacen.' },
      { tipo: 'cambio', texto: 'Suggestion, Magic Circle, Zone of Truth, Wind Wall, Shining Smite, Mind Spike y Aura of Vitality dicen en la tarjeta exactamente lo que queda para la mesa.' },
    ],
  },
  {
    id: '2026-11-07b',
    titulo: 'Todo en pies y más conjuros que se resuelven solos',
    cambios: [
      { tipo: 'cambio', texto: 'Todas las distancias van en pies, como en el manual: alcance de los conjuros («60 pies», «Personal (cono de 15 pies)»), distancia de las armas («20/60 pies»), visión en la oscuridad y textos de reglas. Lo que ya teníais guardado en metros se pasa solo.' },
      { tipo: 'nuevo', texto: 'Spare the Dying deja estable de verdad a un aliado que está tirando salvaciones de muerte.' },
      { tipo: 'nuevo', texto: 'Los conjuros de utilidad de nivel 0 y 1 que duran (Detect Magic, Mage Hand, Light, Alarm, Fog Cloud…) dejan un efecto en quien los lanza: la app cuenta el tiempo y la concentración, y el efecto resume qué hacen. Los instantáneos (Mending, Identify…) lo dicen en su tarjeta.' },
      { tipo: 'arreglo', texto: 'Las herramientas de la campaña (en Ajustes y al crear una campaña) ya no se salen de la pantalla: el título y los botones se quedan fijos y la lista se desplaza. Ningún otro diálogo puede pasar ya de la altura de la pantalla.' },
    ],
  },
  {
    id: '2026-11-07',
    titulo: 'Todos los conjuros oficiales, de 2014 y de 2024',
    cambios: [
      { tipo: 'nuevo', texto: 'El compendio tiene ahora 965 conjuros de los libros oficiales: 521 de las reglas de 2014 (Manual del Jugador, Xanathar, Tasha y el resto) y 444 de las de 2024. Filtra por edición para ver solo los de tu mesa.' },
      { tipo: 'nuevo', texto: 'Cada conjuro dice de qué libro sale, sus componentes (y el material, si lo pide) y si es ritual.' },
      { tipo: 'cambio', texto: 'Los conjuros que venían de Baldur\'s Gate 3 pasan a su versión de mesa: alcance, dados, objetivos y clases como en el manual. Las fichas que ya los tenían no cambian; si quieres la versión nueva, vuelve a añadirla desde el compendio.' },
      { tipo: 'cambio', texto: 'Los de 2024 se lanzan con sus propias reglas: Curar heridas cura 2d8, Palabra curativa 2d4, los castigos se lanzan después de impactar…' },
      { tipo: 'quitado', texto: 'Fuera los conjuros que solo existen en el videojuego: Bursting Sinew, Grant Flight, Warden of Vitality, Dethrone y Divine Revelry.' },
    ],
  },
  {
    id: '2026-11-05d',
    titulo: 'Rasgos renovados y una ficha de pergamino y cuero',
    cambios: [
      { tipo: 'nuevo', texto: 'Ordena tus rasgos arrastrándolos con el ratón para dejar arriba los que más usas. El orden es el mismo en la ficha y en el registro, y lo ve toda la mesa. Con el teclado: Alt+↑ o Alt+↓ sobre la fila.' },
      { tipo: 'nuevo', texto: 'Cada rasgo lleva el color de su origen en el borde, el icono y la etiqueta: verde para raza, oro para clase, naranja para subclase, azul para dote, turquesa para origen, violeta para conjuro y rosa para homebrew.' },
      { tipo: 'nuevo', texto: 'Tira con un solo clic desde la lista, en la ficha y en el registro: ataque, daño, curación o dados especiales salen en 3D y dejan su tarjeta. Las salvaciones se enseñan en el registro con su CD y los dados de su efecto.' },
      { tipo: 'cambio', texto: 'El detalle de un rasgo se ve de un vistazo: tipo de acción, origen, CD y dados en cajas, una zona para las tiradas, usos con rombos que se pulsan y el texto en un pergamino. En el registro, las tarjetas se despliegan al pulsarlas con esa misma estética.' },
      { tipo: 'cambio', texto: 'Las pestañas Datos, Conjuros y Rasgos de la ficha tienen ahora aire de libro medieval: cuero y oro grabado, atributos en escudos, números en letra de libro y espacios de conjuro como gemas.' },
      { tipo: 'cambio', texto: 'Añadir un rasgo es ahora un «+» fijo arriba a la derecha, y los filtros por origen son pequeños iconos de color con su cuenta.' },
      { tipo: 'quitado', texto: 'Quitados el buscador y «Desplegar todo» de los rasgos, y las flechas de la izquierda de cada fila. Las flechas de subir y bajar siguen dentro del editor del rasgo, para quien juegue en pantalla táctil.' },
    ],
  },
  {
    id: '2026-11-05c',
    titulo: 'Crea tus propios hechizos y tira el daño cuando toca',
    cambios: [
      { tipo: 'nuevo', texto: 'Creador de hechizos: en la pestaña de conjuros de la ficha o en el compendio, pulsa «Crear hechizo». Empieza por una plantilla, enciende lo que hace y mira a la derecha cómo saldrá al lanzarlo. Los números de tu personaje se ponen solos.' },
      { tipo: 'nuevo', texto: 'Un hechizo ya puede tener ataque y salvación a la vez, cada uno con su daño: primero el ataque y luego una tarjeta con la CD.' },
      { tipo: 'nuevo', texto: 'Los hechizos guardan alcance, componentes y duración, y pueden ser rituales (se lanzan sin gastar espacio) o innatos (van por usos, o a voluntad).' },
      { tipo: 'cambio', texto: 'El daño ya no sale al lanzar el hechizo. El registro enseña la CD, qué pasa si se falla o se supera y un botón «Tirar daño». A los aliados atrapados en una zona se les aplica al pulsarlo, con la salvación que ya tiraron.' },
      { tipo: 'cambio', texto: 'Editar un hechizo abre el creador nuevo, también los que vienen del compendio.' },
      { tipo: 'cambio', texto: 'Los hechizos enseñan su icono en el registro, también en la tirada de ataque. Si no tienen, no sale ninguno.' },
      { tipo: 'arreglo', texto: 'Los hechizos de ataque con varios tipos de daño tiran todos al pulsar el botón, no solo el primero.' },
    ],
  },
  {
    id: '2026-11-05b',
    titulo: 'Más rasgos que se resuelven solos y salvaciones de muerte',
    cambios: [
      { tipo: 'nuevo', texto: 'Castigo divino: pulsa Usar, elige el espacio y tira el daño según su nivel. Marca si el ataque fue crítico o si el enemigo es un muerto viviente o infernal. En 2014 tiene un tope de 5d8; en 2024 no, y una vez por descanso largo no gasta espacio.' },
      { tipo: 'nuevo', texto: 'Inspiración bárdica: da el dado que toca por nivel a otro personaje y le queda como efecto (10 minutos en 2014, 1 hora en 2024). A nivel 5 pasa a volver con un descanso corto.' },
      { tipo: 'nuevo', texto: 'Canalizar divinidad: elige entre sus opciones según tu clase y edición, como Expulsar muertos vivientes o Chispa divina, y la tarjeta deja los dados y la CD.' },
      { tipo: 'nuevo', texto: 'Ataque furtivo tira los d6 de tu nivel, con dados dobles en un crítico. En 2024 puedes gastar dados en Golpe astuto.' },
      { tipo: 'nuevo', texto: 'Puntos de ki y de hechicería: Ráfaga de golpes, Golpe aturdidor con su CD, metamagia, recuperar espacios gastados con puntos y convertir espacios en puntos. Basta con que el rasgo se llame así en la ficha.' },
      { tipo: 'nuevo', texto: 'Salvaciones de muerte: a 0 PV, la ficha enseña los éxitos y fallos y un botón para tirar. Un 20 natural levanta con 1 PV, un 1 natural son dos fallos y se reinician al curarte.' },
      { tipo: 'nuevo', texto: 'Recibir daño a 0 PV cuenta como un fallo, y si el golpe es enorme, la muerte es directa. Un crítico son dos fallos: márcalo a mano en los círculos.' },
      { tipo: 'arreglo', texto: 'En 2024, Segundo aliento y Canalizar divinidad recuperan un solo uso con el descanso corto y todos con el largo. Los rasgos que ya tengas se ponen al día al guardar la ficha.' },
    ],
  },
  {
    id: '2026-11-05',
    titulo: 'Chat en el registro y más cosas que se hacen solas',
    cambios: [
      { tipo: 'nuevo', texto: 'El registro ya tiene chat: escribe en la misma barra de las tiradas. Lo que empieza por dados se tira y lo demás es un mensaje. La pestaña Chat enseña solo la conversación.' },
      { tipo: 'nuevo', texto: 'Mensajes privados entre jugadores y con el DM: elige a quién en «Para» o escribe /w Nombre tu mensaje. Si llega uno con el chat cerrado, sale un aviso. También hay /me para contar una acción.' },
      { tipo: 'cambio', texto: 'Individual se abre en tu personaje. El DM y los espectadores vuelven al último que miraron.' },
      { tipo: 'nuevo', texto: 'Imposición de manos se resuelve sola: pulsa Usar, elige a quién y cuántos puntos (sale ya el más herido y lo que le falta), y cura y gasta la reserva. También puede quitar el veneno.' },
      { tipo: 'nuevo', texto: 'Segundo aliento y Furia también se aplican solos, igual que cualquier rasgo con una tirada de curación. Basta con que el rasgo se llame así en la ficha.' },
      { tipo: 'nuevo', texto: 'Al caer a 0 PV se queda Inconsciente y pierde la concentración; al curarse, se levanta.' },
      { tipo: 'nuevo', texto: 'Al recibir daño concentrado en un conjuro, se tira sola la salvación con su CD. Si falla, el conjuro acaba en todos sus objetivos.' },
      { tipo: 'nuevo', texto: 'La ficha avisa cuando hay PX para subir de nivel, y al subir crecen las reservas que dependen del nivel.' },
      { tipo: 'nuevo', texto: 'Todo esto es una herramienta más, «Reglas automáticas»: el DM puede apagarla en los ajustes de la campaña.' },
      { tipo: 'cambio', texto: 'La app arranca más rápido, arrastrar objetos va más fluido y varios clics seguidos se guardan juntos. Si se corta internet, vuelve a sincronizar sola.' },
      { tipo: 'cambio', texto: 'Solo el DM puede vaciar el registro, porque ahora también borra la conversación.' },
      { tipo: 'arreglo', texto: 'Las tiradas ocultas ya no pasan a la siguiente campaña que abras, ni las bolsas abiertas.' },
      { tipo: 'arreglo', texto: 'Un número de daño a medio escribir ya no se queda al cambiar de personaje, y un espectador ya no ve avisos de daño que no se han aplicado.' },
    ],
  },
  {
    id: '2026-11-04k',
    titulo: 'Ficha con pestañas: Datos, Conjuros y Rasgos',
    cambios: [
      { tipo: 'cambio', texto: 'En Individual, la ficha ocupa ahora un solo panel ancho que se alterna entre Datos, Conjuros y Rasgos. Recuerda la última pestaña que usaste.' },
      { tipo: 'cambio', texto: 'Los Datos tienen los números más grandes y los puntos de golpe temporales salen en blanco junto a tus PV, solo cuando tienes.' },
      { tipo: 'nuevo', texto: 'Pestaña de Conjuros: trucos, acciones de clase, un estante de preparados y el libro de aprendidos por nivel. Pasa el ratón por un icono para leer qué hace y usa el clic derecho para el resto de opciones.' },
      { tipo: 'nuevo', texto: 'Ahora se preparan conjuros: un clic en el libro lo prepara o lo quita. El límite sale de tu clase y de la edición de la partida; si te pasas, el contador se pone en rojo pero te deja. Al estrenarlo, ningún conjuro está preparado todavía.' },
      { tipo: 'cambio', texto: 'Los espacios de conjuro vuelven a la ficha: cada nivel muestra los suyos a la derecha. Un clic gasta o recupera uno. La magia del pacto sale en morado.' },
      { tipo: 'cambio', texto: 'Pestaña de Rasgos renovada: lista agrupada por origen a la izquierda y, a la derecha, el rasgo elegido con su texto, sus usos y sus botones. Los conjuros ya no se mezclan con los rasgos.' },
    ],
  },
  {
    id: '2026-11-04j',
    titulo: 'Emblema de clase más visible',
    cambios: [
      { tipo: 'cambio', texto: 'En la ficha de Individual, el emblema de clase es más grande y ya no lleva el círculo morado de fondo.' },
    ],
  },
  {
    id: '2026-11-04i',
    titulo: 'Ficha de personaje renovada',
    cambios: [
      { tipo: 'cambio', texto: 'La columna izquierda de Individual estrena diseño: emblema junto al nombre, tarjeta de puntos de golpe, atributos en tarjetas y etiquetas con icono para condiciones, efectos y resistencias.' },
      { tipo: 'nuevo', texto: 'Ya puedes editar un efecto activo después de ponerlo: pulsa su lápiz, cambia lo que quieras y guarda. No se duplica.' },
      { tipo: 'nuevo', texto: 'Las condiciones se pueden quitar directamente con la X de su etiqueta, y la cantidad de daño o curación se sube y se baja con − y +.' },
      { tipo: 'quitado', texto: 'Los espacios de conjuro y la Percepción pasiva ya no se ven en esta columna. Los datos siguen guardados y los conjuros siguen gastando sus espacios.' },
    ],
  },
  {
    id: '2026-11-04h',
    titulo: 'Alcance sin duplicados',
    cambios: [
      { tipo: 'arreglo', texto: 'El filtro de alcance de los conjuros tenía «1,5 m» y «1.5 m» por separado. Ahora es una sola opción y marca todos los conjuros de esa distancia.' },
    ],
  },
  {
    id: '2026-11-04g',
    titulo: 'Menos filtros en el compendio',
    cambios: [
      { tipo: 'quitado', texto: 'Fuera la opción «Sin dato» de todos los filtros.' },
      { tipo: 'quitado', texto: 'Fuera los filtros de prerrequisito en las dotes, de raza base en las razas y de dados en las armas, que siguen filtrando por tipo de daño.' },
      { tipo: 'quitado', texto: 'Las armaduras solo se filtran por edición, 2014 o 2024. Sus columnas siguen ordenando al pulsarlas.' },
    ],
  },
  {
    id: '2026-11-04f',
    titulo: 'Compendio más cómodo de ordenar y filtrar',
    cambios: [
      { tipo: 'cambio', texto: 'Las categorías del compendio estrenan iconos: un grimorio para los conjuros, una estrella para las dotes, unas figuras para las razas, unas armas para las clases, unas espadas para las armas y una armadura para las armaduras.' },
      { tipo: 'cambio', texto: 'Los títulos de las columnas ahora ordenan: pulsa Nivel para ver primero los de menos nivel y vuelve a pulsarlo para ver primero los de más.' },
      { tipo: 'cambio', texto: 'Los filtros salen a la izquierda, debajo de las categorías, al elegir una. Pulsa las opciones que quieras para marcarlas o desmarcarlas.' },
      { tipo: 'cambio', texto: 'En los conjuros ya puedes marcar varias clases a la vez.' },
      { tipo: 'cambio', texto: 'El buscador sube a la cabecera de la lista, a la derecha.' },
    ],
  },
  {
    id: '2026-11-04e',
    titulo: 'Más sitio para los inventarios',
    cambios: [
      { tipo: 'quitado', texto: 'Fuera la leyenda de rarezas de abajo y la carga total de la barra lateral: los inventarios del grupal ganan altura.' },
      { tipo: 'quitado', texto: 'Fuera la fila de categorías (Todo, Armas, Pociones…) del inventario y del alijo. Para filtrar, usa el embudo de la barra superior.' },
      { tipo: 'quitado', texto: 'La barra de vida ya no dice «Magullado» o «Herido»: quedan la barra y los PV. El corazón es siempre rojo.' },
      { tipo: 'cambio', texto: 'La hoguera de los descansos baja a la esquina inferior de la barra lateral.' },
      { tipo: 'cambio', texto: 'La barra de carga solo dice el estado (Normal, Cargado o Sobrecargado) y los pesos donde cambia. El peso exacto sale al pasar el ratón.' },
      { tipo: 'cambio', texto: 'El botón del dado es un 50 % más grande y, en el inventario grupal, va dentro del alijo.' },
    ],
  },
  {
    id: '2026-11-04d',
    titulo: 'Los conjuros ya hacen lo que dicen',
    cambios: [
      { tipo: 'nuevo', texto: 'Al lanzar un conjuro eliges el espacio, viendo los que te quedan de cada nivel y lo que hace a ese nivel, y a qué aliados afecta, con sus retratos. Bless a nivel 2 deja elegir a 4; Aid a nivel 3 da +10 PV.' },
      { tipo: 'nuevo', texto: 'La app aplica el resultado sola: Healing Word cura al objetivo tras tirar los dados, Barkskin deja su CA en 16 como mínimo, Aid sube los PV máximos y actuales, Bless suma 1d4 de verdad a ataques y salvaciones, y Mage Armour o False Life funcionan solos.' },
      { tipo: 'nuevo', texto: 'Cada lanzamiento deja una tarjeta en el registro con los dados, lo que le ha pasado a cada uno y lo que queda para la mesa. Los enemigos todavía no tienen PV en la app: de ellos, la tarjeta da el total y la CD.' },
      { tipo: 'nuevo', texto: 'Si un conjuro de zona atrapa a un aliado, márcalo: tira su salvación con lo que lleve encima y recibe el daño con sus resistencias.' },
      { tipo: 'nuevo', texto: 'La concentración se cumple: lanzar otro conjuro de concentración acaba con el anterior en todos sus objetivos, y el diálogo te avisa antes.' },
      { tipo: 'nuevo', texto: 'En Estadísticas, pulsa una salvación, una habilidad o la iniciativa para tirarla con todos sus bonos, dados incluidos.' },
      { tipo: 'nuevo', texto: 'Es una herramienta nueva, «Lanzamiento de conjuros», encendida por defecto: el DM puede apagarla en Datos de la campaña y volver a poner los PV y efectos a mano.' },
      { tipo: 'cambio', texto: 'Los 213 conjuros del compendio usan ahora los valores del Manual de 2014: Barkskin dura 1 hora con concentración y Magic Missile lanza 3 dardos, por ejemplo. El texto de las fichas sigue en inglés y viene de Baldur\'s Gate 3, así que puede no coincidir en algún número.' },
      { tipo: 'arreglo', texto: 'Cuando se acaba Aid, ya no te quedas con PV por encima del máximo, y los retratos de la barra lateral cuentan los PV máximos con objetos y efectos.' },
    ],
  },
  {
    id: '2026-11-04c',
    titulo: 'Filtros en cada columna del compendio',
    cambios: [
      { tipo: 'nuevo', texto: 'Cada columna del compendio tiene al lado un botón para filtrar por lo que enseña: conjuros de reacción, armas cortantes, dotes que suben CON… Puedes marcar varias opciones y combinar columnas; el botón se queda en dorado mientras filtra.' },
      { tipo: 'cambio', texto: 'La edición y el nivel de los conjuros se eligen ahora desde sus columnas, en vez de en el panel de la izquierda.' },
      { tipo: 'arreglo', texto: 'Los títulos de las columnas ya cuadran con sus datos.' },
    ],
  },
  {
    id: '2026-11-04b',
    titulo: 'Compendio más claro: filas, fijados y buscador',
    cambios: [
      { tipo: 'cambio', texto: 'El compendio ya no enseña todo de golpe: primero eliges qué quieres ver (conjuros, dotes, razas, clases, armas o armaduras) y sale la lista en filas, con lo importante de cada tipo a la vista: tiempo, escuela, concentración y alcance en un conjuro; prerrequisito y mejora en una dote.' },
      { tipo: 'nuevo', texto: 'Nueva categoría de clases, con su dado de golpe, característica principal, salvaciones, competencias y subclases. Al añadir una se suma a nivel 1 a las que ya tenga el personaje; sus PV máximos los sigues ajustando tú.' },
      { tipo: 'nuevo', texto: 'Buscador por nombre dentro de cada categoría.' },
      { tipo: 'nuevo', texto: 'Fijados: pulsa la chincheta de una ficha y se queda en un panel aparte, a mano aunque busques otra cosa. Se guardan en este navegador.' },
      { tipo: 'nuevo', texto: 'La acción, la acción adicional y la reacción llevan ahora sus iconos de Baldur\'s Gate 3 en toda la app: compendio, habilidades de la ficha, registro de partida y bestiario.' },
      { tipo: 'cambio', texto: 'Si juegas con un personaje, lo que añades va siempre a tu ficha, sin tener que elegir. El DM elige a quién tocando su retrato.' },
      { tipo: 'quitado', texto: 'Las fichas ya no llevan las etiquetas «Parcial» y «Solo texto».' },
    ],
  },
  {
    id: '2026-11-04',
    titulo: 'Compendio de Baldur\'s Gate 3 y emblemas de clase',
    cambios: [
      { tipo: 'nuevo', texto: 'Nueva pestaña Compendio: conjuros, dotes, razas y armas y armaduras base de Baldur\'s Gate 3 listos para añadir a un personaje. Busca arriba y filtra por edición, categoría, clase y nivel. Los textos están en inglés, como en la wiki de la que salen.' },
      { tipo: 'nuevo', texto: 'Lo que añades cambia la hoja solo: una dote o una raza sube características, CA, velocidad, PV, resistencias, inmunidades, competencias o ventajas, y si la borras deja de contar. Cada ficha avisa de si es automática, parcial o solo texto.' },
      { tipo: 'nuevo', texto: 'Los conjuros del compendio se lanzan desde la ficha: eliges el espacio o la magia del pacto, se gasta y los dados suben si usas un nivel superior. Los trucos no gastan nada.' },
      { tipo: 'nuevo', texto: 'La vista individual enseña el emblema de cada clase, entre la barra de experiencia y los puntos de golpe.' },
      { tipo: 'cambio', texto: 'Al crear o editar un objeto eliges primero el icono general (espada, arco, casco…) y se abre un subapartado con todos sus iconos concretos. El elegido se ve en la casilla del objeto.' },
      { tipo: 'cambio', texto: 'El DM puede apagar el compendio en Ajustes › Herramientas de la campaña.' },
    ],
  },
  {
    id: '2026-11-03f',
    titulo: 'Ataque desarmado y habilidades a la vista',
    cambios: [
      { tipo: 'nuevo', texto: 'Todos los personajes tienen siempre su ataque desarmado: clic en el bono para atacar y en el daño para tirarlo, como con un arma. Sale en la ficha individual, en la vista de grupo y en las estadísticas, y su tarjeta del registro lleva el botón «Tirar daño».' },
      { tipo: 'nuevo', texto: 'Se calcula solo: 1 + FUE contundente de base; el monje usa la mejor entre FUE y DES y su dado sube con el nivel (según la edición de la partida, y sin armadura ni escudo).' },
      { tipo: 'nuevo', texto: 'También cambia con la raza y con los rasgos de la ficha: garras, cuernos o mordisco (si el rasgo trae dados, se usan esos), Camorrista o Matón de taberna (1d4) y el estilo de combate desarmado (1d6, o 1d8 con las manos libres).' },
      { tipo: 'cambio', texto: 'En la vista individual, la imagen del personaje va pegada a la derecha y los rasgos y habilidades pasan a estar a su izquierda, siempre a la vista.' },
    ],
  },
  {
    id: '2026-11-03e',
    titulo: 'Dados caseros en el registro y hoguera para descansar',
    cambios: [
      { tipo: 'cambio', texto: 'En la barra del registro ya puedes tirar dados fuera de lo normal, de 2 a 1000 caras: 1d7, 3d30+2, 1d15 Rareza…' },
      { tipo: 'cambio', texto: 'Los descansos corto y largo llevan una hoguera en vez de la luna: en la ficha, en el diálogo y en la barra de retratos.' },
    ],
  },
  {
    id: '2026-11-03d',
    titulo: 'Icono del cofre en la pestaña',
    cambios: [
      { tipo: 'nuevo', texto: 'La app tiene icono propio: el cofre dorado sale en la pestaña del navegador, en los marcadores y al añadirla a la pantalla de inicio del móvil.' },
    ],
  },
  {
    id: '2026-11-03c',
    titulo: 'Retrato bien encuadrado',
    cambios: [
      { tipo: 'arreglo', texto: 'En la vista individual, la imagen del personaje vuelve a verse entera y centrada, sin el zoom que le cortaba la cabeza.' },
    ],
  },
  {
    id: '2026-11-03b',
    titulo: 'Descansos cortos y largos de verdad',
    cambios: [
      { tipo: 'nuevo', texto: 'Botones «Descanso corto» y «Descanso largo» en la ficha de cada personaje, en la luna de la barra de retratos (toda la party) y en la despensa. Abren un diálogo que enseña qué recupera cada uno antes de confirmar.' },
      { tipo: 'nuevo', texto: 'Dados de golpe: cada personaje tiene uno por nivel, del tipo de su clase (d6 a d12, también con multiclase). Salen en la ficha como rombos que se gastan y recuperan con un clic.' },
      { tipo: 'nuevo', texto: 'En un descanso corto eliges cuántos dados de golpe gasta cada uno: se tiran en la mesa 3D con sus dados, curan lo que salga + CON y quedan en el registro de partida.' },
      { tipo: 'nuevo', texto: 'El descanso largo devuelve todos los PV, quita los temporales y recupera dados de golpe: la mitad en 2014, todos en 2024. Quien está a 0 PV no puede empezarlo.' },
      { tipo: 'cambio', texto: 'Los descansos juntan todo lo que ya existía: hambre, cargas de objetos, usos de rasgos, espacios de conjuro, magia del pacto, agotamiento y efectos que acaban. La luna de la barra de retratos sale siempre, también con despensa.' },
      { tipo: 'arreglo', texto: 'Juntar dos pilas del mismo objeto ya no inventa cargas (una varita gastada con una llena) ni borra una maldición.' },
      { tipo: 'arreglo', texto: 'Reordenar el inventario o meter un objeto en una bolsa ya no le quita la sintonización.' },
      { tipo: 'arreglo', texto: 'Una bolsa privada que pasa a otro personaje deja de ser privada, para que su nuevo dueño pueda abrirla.' },
      { tipo: 'arreglo', texto: 'Una poción de curación ya no baja los PV de quien estaba por encima del máximo, y Sobrecargado solo da desventaja a los ataques de conjuro de FUE, DES o CON.' },
      { tipo: 'arreglo', texto: 'El registro de partida sigue bajando solo y avisando de lo nuevo aunque esté lleno.' },
      { tipo: 'arreglo', texto: 'Escape cierra solo el diálogo de encima, y al cerrarlo vuelves a donde estabas.' },
      { tipo: 'arreglo', texto: 'Si una campaña local no cabe en el navegador, ahora avisa; y si cierras la pestaña con cambios sin guardar, el navegador pregunta antes.' },
      { tipo: 'arreglo', texto: 'El color de un personaje en Estadísticas se guarda aunque el resto de la mesa esté tirando dados.' },
      { tipo: 'cambio', texto: 'La página carga más rápido al volver: las librerías van aparte y el navegador las guarda.' },
    ],
  },
  {
    id: '2026-11-03',
    titulo: 'Cada campaña con sus herramientas',
    cambios: [
      { tipo: 'nuevo', texto: 'Al crear una campaña, el segundo paso es elegir sus herramientas: fichas y estadísticas, despensa y hambre, tesoro, biblioteca, bestiario, bandeja de dados y registro de partida. Cada una es una carta que dice qué trae y qué pasa si la quitas.' },
      { tipo: 'nuevo', texto: 'Plantillas para empezar rápido: «Todo el cofre», «Clásica» (sin hambre) y «Solo inventario». Toca cualquier carta para dejarla a tu medida.' },
      { tipo: 'nuevo', texto: 'El DM cambia las herramientas cuando quiera en Ajustes › Herramientas de la campaña (o en la pestaña Herramientas de Datos de la campaña). Lo que se apaga desaparece para toda la mesa, pero no se borra nada.' },
      { tipo: 'nuevo', texto: 'Sin despensa nadie pasa hambre: se quitan las barras de saciedad y sus efectos, y los descansos y el paso del tiempo pasan al botón de la luna en la barra de retratos.' },
      { tipo: 'nuevo', texto: 'La vista previa de cada campaña en la pantalla de inicio enseña qué herramientas usa.' },
      { tipo: 'cambio', texto: 'Sin la regla del hambre, la comida se sigue pudiendo comer (se gasta), pero ya no sale la saciedad en los detalles, el tooltip ni el editor de objetos.' },
      { tipo: 'cambio', texto: 'Si la campaña no usa la biblioteca, el editor de objetos no enseña su apartado; sin tesoro, la vista previa no cuenta el oro del tesoro.' },
      { tipo: 'arreglo', texto: 'Los iconos de herramientas de la vista previa ya no se salen del margen.' },
    ],
  },
  {
    id: '2026-11-02f',
    titulo: 'Varias campañas a la vez',
    cambios: [
      { tipo: 'nuevo', texto: 'Al abrir la web sale una presentación del Cofre de la Compañía y después todas vuestras campañas, cada una con su portada.' },
      { tipo: 'nuevo', texto: 'Pasa el ratón por una campaña para ver su premisa, sus personajes, el nivel de la party, quién dirige, la edición y cuándo es la próxima sesión.' },
      { tipo: 'nuevo', texto: 'Cada campaña guarda lo suyo: personajes, objetos, tesoro, registro, reglas y monedas. Puedes ser DM en una y jugador en otra.' },
      { tipo: 'nuevo', texto: 'Quien es DM puede crear campañas nuevas con nombre, portada, premisa, ambientación, quién dirige, próxima sesión y edición de las reglas.' },
      { tipo: 'nuevo', texto: 'El DM cambia los datos de su campaña en Ajustes › Datos de la campaña, y puede borrarla para siempre desde la pantalla de inicio.' },
      { tipo: 'nuevo', texto: 'Ajustes › Cambiar de campaña te devuelve a la lista. Si recargas la página, vuelves a la campaña en la que estabas.' },
      { tipo: 'cambio', texto: 'El enlace de invitación lleva siempre el código de la campaña y la destaca en la pantalla de inicio.' },
    ],
  },
  {
    id: '2026-11-02e',
    titulo: 'Monedas de la campaña e inventario más estrecho',
    cambios: [
      { tipo: 'nuevo', texto: 'El DM decide qué monedas existen en la campaña (Ajustes → Reglas de la partida). Si en vuestra partida no hay electro, se quita y desaparece del tesoro, las fichas y el reparto.' },
      { tipo: 'nuevo', texto: 'Al quitar una moneda, lo que tuviera cada uno se cambia por las que quedan con el mismo valor.' },
      { tipo: 'cambio', texto: 'En la vista individual, el inventario ocupa la mitad de ancho (6 casillas por fila) y el personaje con su equipo gana el espacio.' },
    ],
  },
  {
    id: '2026-11-02d',
    titulo: 'Barra de vida nueva y ayuda del agotamiento',
    cambios: [
      { tipo: 'nuevo', texto: 'En la vista grupal, la barra de vida está abajo de cada personaje: cambia de verde a rojo según los PV que le quedan y dice si está ileso, herido o malherido.' },
      { tipo: 'nuevo', texto: 'Pulsa la barra de vida para cambiar los PV: botones de −5, −1, +1 y +5, o escribe una cantidad y elige Daño o Curar.' },
      { tipo: 'nuevo', texto: 'PV temporales: se ven en blanco en la barra y el daño los gasta primero. Se ponen desde la barra de vida o con el botón «Temp.» de la ficha.' },
      { tipo: 'nuevo', texto: 'Pasa el ratón por encima del agotamiento para ver los seis niveles, en cuál estás y cómo quitarlo.' },
      { tipo: 'cambio', texto: 'El oro de cada personaje lleva un icono de monedas.' },
      { tipo: 'quitado', texto: 'La barra de hambre ya no sale en la vista grupal; sigue en la ficha y en la Despensa.' },
      { tipo: 'quitado', texto: 'La imagen del personaje ya solo se cambia desde su ficha individual.' },
    ],
  },
  {
    id: '2026-11-02c',
    titulo: 'Ediciones 2014 y 2024, condiciones y agotamiento',
    cambios: [
      { tipo: 'nuevo', texto: 'Reglas de la partida en Ajustes: el DM elige si jugáis con D&D 5e (2014) o 5.5e (2024), y toda la mesa lo ve igual.' },
      { tipo: 'nuevo', texto: 'Condiciones de D&D en la ficha: el lápiz de «Condiciones» deja poner o quitar las catorce, y al pasar el ratón explica qué hace cada una con las reglas de vuestra edición.' },
      { tipo: 'nuevo', texto: 'Niveles de agotamiento de 0 a 6. En 2014 sus efectos se acumulan; en 2024 restan 2 por nivel a las tiradas d20 y 5 pies de velocidad. Un descanso largo quita un nivel.' },
      { tipo: 'nuevo', texto: 'Condiciones y agotamiento cambian la hoja de verdad: desventajas, ventajas, velocidad 0 o a la mitad, PV máximos a la mitad…' },
      { tipo: 'nuevo', texto: 'Biblioteca y Bestiario tienen un botón de edición para ver lo de 2014, lo de 2024 o las dos; cada objeto y criatura puede decir a qué edición pertenece.' },
      { tipo: 'nuevo', texto: 'Los retratos marcan el nivel de agotamiento y cuántas condiciones tiene cada personaje.' },
      { tipo: 'cambio', texto: 'El agotamiento que estaba escrito como condición («Agotamiento 2») pasa solo a su nivel.' },
    ],
  },
  {
    id: '2026-11-02b',
    titulo: 'Dados caseros y color del personaje',
    cambios: [
      { tipo: 'nuevo', texto: 'Armas, objetos, pociones y rasgos pueden tirar dados caseros con las caras que quieras: 1d15, 2d14, 1d3…' },
      { tipo: 'nuevo', texto: 'Los dados caseros no ruedan en 3D, pero se tiran igual: su resultado sale en la mesa y en la tarjeta del registro, con forma de octógono.' },
      { tipo: 'nuevo', texto: 'En Estadísticas puedes cambiar el color de tu personaje, el que lo representa en toda la página.' },
      { tipo: 'cambio', texto: 'El tirador de la esquina y la barra del registro siguen con los dados de siempre (d4 a d100).' },
    ],
  },
  {
    id: '2026-11-02',
    titulo: 'Menú de ajustes',
    cambios: [
      { tipo: 'nuevo', texto: 'El engranaje de arriba a la derecha abre ahora un menú de ajustes, que irá creciendo.' },
      { tipo: 'nuevo', texto: 'Registro de actualizaciones: lo que se añade, cambia o quita en el cofre. Un punto verde en el engranaje avisa cuando hay algo que aún no has visto.' },
      { tipo: 'cambio', texto: 'El color del tema está dentro de Ajustes, en «Cambiar tema».' },
    ],
  },
  {
    id: '2026-11-01',
    titulo: 'Bolsas, roles, registro de partida y récords',
    cambios: [
      { tipo: 'nuevo', texto: 'Bolsas: un clic abre su propia rejilla en una ventana movible. Se mete y se saca arrastrando, desde el clic derecho o con Ctrl+clic. Pueden ser mágicas, tener capacidad y ser privadas.' },
      { tipo: 'nuevo', texto: 'Al entrar eliges quién eres: tu personaje, el DM o espectador. Un jugador gestiona su personaje y el alijo; el espectador lo ve todo sin cambiar nada.' },
      { tipo: 'nuevo', texto: 'Peticiones de objetos: lo que lleva otro personaje se pide, y a su jugador (o al DM) le sale una tarjeta para dártelo o no.' },
      { tipo: 'nuevo', texto: 'Registro de partida en el borde derecho: tiradas como tarjetas con el retrato y el color de cada personaje, y una barra para tirar dados o fórmulas, visibles u ocultas.' },
      { tipo: 'nuevo', texto: 'Rasgos y habilidades en la ficha, plegables, con su tipo, usos y tiradas propias de ataque, daño, curación o salvación. El ataque deja a mano el botón de su daño, doble si es crítico.' },
      { tipo: 'nuevo', texto: 'Vista Récords en Estadísticas: críticos, pifias, media de cada dado, mayor golpe, mayor curación y lo más usado. Se pueden limpiar por personaje o, el DM, los de toda la party.' },
      { tipo: 'nuevo', texto: 'Objetos malditos: equipados no se pueden quitar, mover ni dar, y llevan brillo morado y una calavera. Cualquier jugador puede marcar los suyos; una vez equipado, solo el DM levanta la maldición.' },
      { tipo: 'nuevo', texto: 'Cambiar la cantidad de un objeto sin abrir el editor: − / + en el clic derecho y en su ficha, o con el ratón encima, las teclas + y − (con Mayús, de 10 en 10).' },
      { tipo: 'cambio', texto: 'En la vista grupal, el alijo es más estrecho y los personajes ganan casillas por fila.' },
      { tipo: 'arreglo', texto: 'La barra de desplazamiento ya no tapa la última columna de casillas.' },
    ],
  },
  {
    id: '2026-10-31',
    titulo: 'Imágenes más nítidas',
    cambios: [
      { tipo: 'arreglo', texto: 'Las imágenes de los objetos se ven con la misma calidad se suban desde donde se suban.' },
    ],
  },
  {
    id: '2026-10-30',
    titulo: 'Dados en 3D y temas de color',
    cambios: [
      { tipo: 'nuevo', texto: 'Tiradas de dados en 3D, con el color de cada personaje.' },
      { tipo: 'nuevo', texto: 'Los objetos y armas con dados se tiran con un clic.' },
      { tipo: 'nuevo', texto: 'Cada jugador puede elegir el color del tema; las pestañas también lo toman.' },
      { tipo: 'cambio', texto: 'Iconos nuevos para objetos, clases, bestiario y botones.' },
      { tipo: 'cambio', texto: 'Cascos, guantes y botas pasan a ser de tipo armadura.' },
      { tipo: 'cambio', texto: 'La app ocupa todo el ancho de la ventana.' },
      { tipo: 'arreglo', texto: 'El retrato se ve a la misma calidad desde la vista grupal.' },
      { tipo: 'arreglo', texto: 'La casilla resaltada de la primera fila ya no se corta.' },
    ],
  },
  {
    id: '2026-10-29',
    titulo: 'Party compartida, biblioteca y bestiario',
    cambios: [
      { tipo: 'nuevo', texto: 'La party se sincroniza entre todos los jugadores; basta con el enlace para entrar.' },
      { tipo: 'nuevo', texto: 'Biblioteca de objetos y bestiario.' },
      { tipo: 'nuevo', texto: 'Usar objetos con efecto real, efectos temporales y espacios de conjuro.' },
      { tipo: 'nuevo', texto: 'Editor de personajes y PV rápidos en la ficha.' },
      { tipo: 'nuevo', texto: 'Filtros de búsqueda por rareza, categoría y rasgos.' },
      { tipo: 'nuevo', texto: 'Propiedades de arma, alta de objetos por tipo y hambre de mazmorra.' },
      { tipo: 'cambio', texto: 'La velocidad de los personajes se muestra en pies.' },
      { tipo: 'cambio', texto: 'Letra más grande, diálogos centrados y estadísticas en vistas.' },
      { tipo: 'cambio', texto: 'Una party nueva empieza vacía, sin datos de ejemplo.' },
      { tipo: 'quitado', texto: 'La pestaña de Crafteo se oculta hasta que esté terminada.' },
    ],
  },
  {
    id: '2026-10-27',
    titulo: 'Primera versión del cofre',
    cambios: [
      { tipo: 'nuevo', texto: 'Inventario grupal e individual, con ficha, equipo y sintonización.' },
      { tipo: 'nuevo', texto: 'Tesoro común, monedas por personaje y reparto del botín.' },
    ],
  },
];

export const NOVEDADES: Novedad[] = ordenarNovedades([...SUELTAS, ...ANTERIORES]);

/** Para las pruebas: las sueltas por separado. */
export const NOVEDADES_SUELTAS = SUELTAS;
