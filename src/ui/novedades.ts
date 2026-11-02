// Registro de actualizaciones que ven los jugadores en Ajustes. Cada cambio visible de la app añade aquí
// una entrada arriba del todo, contada para quien la usa (qué puede hacer ahora), no para quien la programa.
// El id es la fecha (AAAA-MM-DD); si un día hay dos entradas, la segunda lleva sufijo: 2026-11-02b.

export type TipoCambio = 'nuevo' | 'cambio' | 'arreglo' | 'quitado';

export type Novedad = { id: string; titulo: string; cambios: { tipo: TipoCambio; texto: string }[] };

export const NOVEDADES: Novedad[] = [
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
