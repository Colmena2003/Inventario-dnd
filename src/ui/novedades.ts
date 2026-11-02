// Registro de actualizaciones que ven los jugadores en Ajustes. Cada cambio visible de la app añade aquí
// una entrada arriba del todo, contada para quien la usa (qué puede hacer ahora), no para quien la programa.
// El id es la fecha (AAAA-MM-DD); si un día hay dos entradas, la segunda lleva sufijo: 2026-11-02b.

export type TipoCambio = 'nuevo' | 'cambio' | 'arreglo' | 'quitado';

export type Novedad = { id: string; titulo: string; cambios: { tipo: TipoCambio; texto: string }[] };

export const NOVEDADES: Novedad[] = [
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
