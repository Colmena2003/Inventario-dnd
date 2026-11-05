// Registro de actualizaciones que ven los jugadores en Ajustes. Cada cambio visible de la app añade aquí
// una entrada arriba del todo, contada para quien la usa (qué puede hacer ahora), no para quien la programa.
// El id es la fecha (AAAA-MM-DD); si un día hay dos entradas, la segunda lleva sufijo: 2026-11-02b.

export type TipoCambio = 'nuevo' | 'cambio' | 'arreglo' | 'quitado';

export type Novedad = { id: string; titulo: string; cambios: { tipo: TipoCambio; texto: string }[] };

export const NOVEDADES: Novedad[] = [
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
