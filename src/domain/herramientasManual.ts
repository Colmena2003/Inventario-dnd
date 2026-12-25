// Las herramientas del manual, sin nada más: las usan competenciasEquipo.ts y lo que las razas dejan elegir (elegirRaza.ts).

/** [5e] Las herramientas del manual en inglés con su nombre en español: así «thieves' tools» y «herramientas de ladrón» son una. */
export const HERRAMIENTAS_ES: Record<string, string> = {
  "alchemist's supplies": 'útiles de alquimista', "brewer's supplies": 'útiles de cervecero', "calligrapher's supplies": 'útiles de calígrafo',
  "carpenter's tools": 'herramientas de carpintero', "cartographer's tools": 'herramientas de cartógrafo', "cobbler's tools": 'herramientas de zapatero',
  "cook's utensils": 'utensilios de cocinero', "glassblower's tools": 'herramientas de soplador de vidrio', "jeweler's tools": 'herramientas de joyero',
  "leatherworker's tools": 'herramientas de peletero', "mason's tools": 'herramientas de albañil', "painter's supplies": 'útiles de pintor',
  "potter's tools": 'herramientas de alfarero', "smith's tools": 'herramientas de herrero', "tinker's tools": 'herramientas de manitas',
  "weaver's tools": 'herramientas de tejedor', "woodcarver's tools": 'herramientas de tallador', 'disguise kit': 'útiles para disfrazarse',
  'forgery kit': 'útiles para falsificar', 'herbalism kit': 'útiles de herborista', "navigator's tools": 'herramientas de navegante',
  "poisoner's kit": 'útiles de envenenador', "thieves' tools": 'herramientas de ladrón',
  'dice set': 'juego de dados', 'dragonchess set': 'juego de ajedrez de dragones', 'playing card set': 'juego de naipes', 'three-dragon ante set': 'juego de apuesta de los tres dragones',
  bagpipes: 'instrumento musical (gaita)', drum: 'instrumento musical (tambor)', dulcimer: 'instrumento musical (dulcémele)', flute: 'instrumento musical (flauta)',
  horn: 'instrumento musical (cuerno)', lute: 'instrumento musical (laúd)', lyre: 'instrumento musical (lira)', 'pan flute': 'instrumento musical (flauta de pan)',
  shawm: 'instrumento musical (chirimía)', viol: 'instrumento musical (viola)',
  'vehicles (land)': 'vehículos terrestres', 'vehicles (water)': 'vehículos acuáticos', 'vehicles (air)': 'vehículos aéreos', 'vehicles (space)': 'vehículos espaciales',
};

/** Las herramientas del manual, en español, para elegirlas a mano. */
export const HERRAMIENTAS_CONOCIDAS = Object.values(HERRAMIENTAS_ES).sort((a, b) => a.localeCompare(b, 'es'));

/** Las de artesano, los instrumentos y los juegos del manual, por su nombre en español. */
export const DE_ARTESANO = Object.entries(HERRAMIENTAS_ES).filter(([en]) => /(?:'s tools|supplies|utensils)$/.test(en) && !/^(?:thieves|navigator)/.test(en)).map(([, es]) => es);
export const INSTRUMENTOS = HERRAMIENTAS_CONOCIDAS.filter((h) => h.startsWith('instrumento musical'));
export const JUEGOS_DE_MESA = HERRAMIENTAS_CONOCIDAS.filter((h) => h.startsWith('juego de'));
