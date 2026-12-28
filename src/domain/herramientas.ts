// Herramientas de la campaña: las pestañas y sistemas que el DM elige usar en cada campaña (al crearla o en
// Ajustes › Datos de la campaña). Lo que se apaga desaparece para toda la mesa, pero sus datos se guardan: al
// volver a encenderlo está todo como se dejó. El inventario (grupal e individual) es el corazón del cofre y
// no se apaga. Cada pantalla nueva que se añada a la app entra aquí con su ficha y su valor por defecto.

import type { Estado } from './tipos';

export type IdHerramienta = 'estadisticas' | 'creador' | 'compendio' | 'lanzamientos' | 'automatizacion' | 'biblioteca' | 'bestiario' | 'hambre' | 'carga' | 'registro' | 'dados' | 'crafteo' | 'diario' | 'recursos' | 'pnj' | 'tablero' | 'atlas' | 'tiendas' | 'investigacion' | 'cofres' | 'musica' | 'peso';

export type GrupoHerramienta = 'personajes' | 'mundo' | 'mesa';

export interface DefHerramienta {
  id: IdHerramienta;
  nombre: string;
  /** Una línea: para qué sirve. */
  lema: string;
  /** Lo que añade a la campaña, en frases cortas. */
  incluye: string[];
  /** Qué pasa si se apaga. */
  sinElla: string;
  grupo: GrupoHerramienta;
  /** Si una campaña no ha dicho nada, ¿la usa? */
  porDefecto: boolean;
  /** La que necesita encendida para hacer algo: con esa apagada, esta tampoco cuenta (pero se guarda lo elegido). */
  requiere?: IdHerramienta;
  /** Aún no está hecha: se enseña, pero no se puede encender. */
  pronto?: boolean;
}

export const GRUPOS: { id: GrupoHerramienta; nombre: string; lema: string }[] = [
  { id: 'personajes', nombre: 'Personajes y reglas', lema: 'Lo que llevan encima y cómo les afecta' },
  { id: 'mundo', nombre: 'Mundo y botín', lema: 'Lo que hay ahí fuera y lo que se llevan' },
  { id: 'mesa', nombre: 'La mesa', lema: 'Lo que pasa mientras jugáis' },
];

export const HERRAMIENTAS: DefHerramienta[] = [
  {
    id: 'estadisticas', grupo: 'personajes', porDefecto: true, nombre: 'Fichas y estadísticas',
    lema: 'La hoja de cada personaje calculada con su equipo',
    incluye: ['CA, ataques, salvaciones y habilidades', 'Bonos de objetos sintonizados', 'Rasgos con usos y recargas'],
    sinElla: 'Desaparece la pestaña Estadísticas; el inventario sigue igual.',
  },
  {
    id: 'creador', grupo: 'personajes', porDefecto: true, nombre: 'Creador de personajes',
    lema: 'Crear y subir de nivel paso a paso, con el compendio de la edición de la mesa',
    incluye: ['Pestañas de clase, origen, características, conjuros y equipo', 'Rasgos, subclase, dotes y opciones de clase añadidos solos', 'Subir de nivel con PV, mejoras y conjuros nuevos'],
    sinElla: 'Los personajes se crean y se suben de nivel a mano, con el formulario de la ficha.',
  },
  {
    id: 'compendio', grupo: 'personajes', porDefecto: true, nombre: 'Compendio',
    lema: 'Conjuros, dotes, razas, trasfondos, clases y sus opciones, objetos y condiciones listos para añadir',
    incluye: ['Fichas ilustradas con filtros por edición, categoría y clase', 'Dotes y razas que cambian la hoja', 'Conjuros que gastan espacios y magia del pacto'],
    sinElla: 'Desaparece la pestaña Compendio. Lo que ya se haya añadido a las fichas se queda.',
  },
  {
    id: 'lanzamientos', grupo: 'personajes', porDefecto: true, nombre: 'Lanzamiento de conjuros',
    lema: 'Al lanzar un conjuro, la app aplica lo que hace',
    incluye: ['Elegir espacio y objetivos con sus retratos', 'Curación, PV y efectos aplicados solos', 'Concentración y tarjeta en el registro'],
    sinElla: 'Los conjuros solo gastan su espacio y dejan su tarjeta: los PV y los efectos se ponen a mano.',
  },
  {
    id: 'automatizacion', grupo: 'personajes', porDefecto: true, nombre: 'Reglas automáticas',
    lema: 'La app aplica sola lo que siempre hay que acordarse de hacer',
    incluye: ['Imposición de manos, Segundo aliento, Furia y curaciones de rasgos: se eligen, se aplican y gastan solos', 'Caer a 0 PV deja inconsciente y curarse lo levanta', 'Salvación de concentración al recibir daño', 'Aviso al tener PX para subir de nivel'],
    sinElla: 'Los rasgos solo gastan su uso y dejan su tarjeta; los PV, las condiciones y la concentración se llevan a mano.',
  },
  {
    id: 'hambre', grupo: 'personajes', porDefecto: true, nombre: 'Despensa y hambre',
    lema: 'Regla casera de supervivencia: hay que comer',
    incluye: ['Saciedad de 0 a 7 en cada retrato', 'Penalizaciones por hambre', 'Descansos que gastan saciedad'],
    sinElla: 'Nadie pasa hambre: se quitan la despensa, las barras de saciedad y sus efectos. Los descansos pasan a la barra de retratos.',
  },
  {
    id: 'carga', grupo: 'personajes', porDefecto: true, requiere: 'peso', nombre: 'Carga variante',
    lema: 'Regla variante del Manual: cuanto más peso, más lento',
    incluye: ['Cargado (más de ⅓ de su máximo): −10 pies', 'Sobrecargado (más de ⅔): −20 pies y desventaja en FUE, DES y CON'],
    sinElla: 'Solo cuenta la carga máxima (FUE × 15 lb): se ve el peso y no se puede pasar del máximo, pero no hay tramos ni penalizaciones.',
  },
  // «Tesoro y monedas» ya no es una herramienta (2026-12-11): las monedas van siempre en la bolsa de cada uno
  {
    id: 'biblioteca', grupo: 'mundo', porDefecto: true, nombre: 'Biblioteca de objetos',
    lema: 'Catálogo de objetos listos para dar a la party',
    incluye: ['Objetos de 2014 y 2024', 'Fichas propias del DM', 'Dar un objeto con un clic'],
    sinElla: 'Desaparece la pestaña Biblioteca. Los objetos se siguen creando a mano.',
  },
  {
    id: 'bestiario', grupo: 'mundo', porDefecto: true, nombre: 'Bestiario',
    lema: 'Criaturas y encuentros del DM',
    incluye: ['Fichas de criaturas', 'Montar encuentros', 'Filtrar por edición y desafío', 'Compendio de criaturas oficiales listas para jugar (Mesa)'],
    sinElla: 'Desaparece la pestaña Bestiario.',
  },
  {
    id: 'diario', grupo: 'mundo', porDefecto: true, nombre: 'Diario',
    lema: 'Las notas de la party y los documentos del DM: lugares, PNJ, cartas, pistas',
    incluye: ['Los jugadores apuntan sus notas, para ellos o para toda la party', 'El DM comparte documentos con toda la party, con algunos o con nadie', 'Lo que no es para ti no llega a tu navegador'],
    sinElla: 'Desaparece la pestaña Diario; los documentos se guardan para cuando vuelva.',
  },
  {
    id: 'pnj', grupo: 'mesa', porDefecto: true, nombre: 'PNJ',
    lema: 'El registro de personajes no jugadores: el del Máster y el de la party',
    incluye: ['Región, facción, relaciones entre ellos y notas; lo secreto, solo para el Máster', 'Ficha completa si hace falta: con el creador de personajes o a mano', 'El Máster pasa a la party lo que quiera: aparece en «Personajes conocidos»', 'La party apunta a la gente que conoce y escribe sus notas', 'Si uno acaba siendo enemigo, pasa al bestiario con un clic'],
    sinElla: 'Desaparecen PNJ de la Mesa y «Personajes conocidos» del cofre; todo se guarda para cuando vuelva.',
  },
  {
    id: 'recursos', grupo: 'mesa', porDefecto: true, nombre: 'Recursos',
    lema: 'Las imágenes de la campaña en la Mesa: mapas, fichas y retratos',
    incluye: ['Importar muchas a la vez, con el nombre del archivo', 'Carpetas, etiquetas y la cuadrícula de cada mapa en pies', 'Compartir cada una con toda la party, con algunos o con nadie'],
    sinElla: 'Desaparecen Mapas y Recursos de la Mesa; las imágenes se guardan para cuando vuelva.',
  },
  {
    id: 'crafteo', grupo: 'mundo', porDefecto: false, pronto: true, nombre: 'Crafteo',
    lema: 'Recetas para forjar, cocinar y preparar pociones',
    incluye: ['Recetas con ingredientes', 'Pruebas de herramientas', 'Tiempo y coste de fabricación'],
    sinElla: 'Todavía no está construida: podrás encenderla cuando llegue.',
  },
  {
    id: 'tablero', grupo: 'mesa', porDefecto: true, nombre: 'Tablero virtual',
    lema: 'La Mesa: otra web, aparte del cofre, para jugar sobre el mapa',
    incluye: ['Las herramientas del DM a la izquierda: mapas, recursos, fichas y bestiario del Máster', 'El tablero con mapas y fichas (en construcción)', 'Se abre desde el menú del cofre o en la dirección #mesa'],
    sinElla: 'Desaparece la entrada «Tablero virtual» del menú; el cofre sigue igual.',
  },
  {
    id: 'musica', grupo: 'mesa', porDefecto: true, nombre: 'Música de la mesa',
    lema: 'Listas de canciones de YouTube que el Máster pone para todos a la vez',
    incluye: ['El Máster prepara listas (taberna, viaje, combate…) pegando enlaces de YouTube', 'La canción suena a la vez para todos, por el mismo sitio', 'Cada jugador pone su volumen o la silencia'],
    sinElla: 'Desaparece el botón de la música de la Mesa; las listas se guardan para cuando vuelva.',
  },
  {
    id: 'dados', grupo: 'mesa', porDefecto: true, nombre: 'Bandeja de dados',
    lema: 'Tirar cualquier dado en la mesa 3D',
    incluye: ['Dados d4 a d100 con modificador', 'Tiradas privadas del DM', 'Estilo de dados de cada uno'],
    sinElla: 'Se quita la bandeja de la esquina. Los ataques de las armas se siguen tirando desde la ficha.',
  },
  {
    id: 'registro', grupo: 'mesa', porDefecto: true, nombre: 'Registro de partida',
    lema: 'Lo que pasa en la mesa, mensaje a mensaje, y el chat de la party',
    incluye: ['Tiradas de toda la party', 'Chat entre jugadores y DM, con mensajes privados', 'Tarjetas de rasgos y ataques', 'Tirar el daño desde el ataque'],
    sinElla: 'Se quita el panel del borde derecho y el chat. Las tiradas se siguen viendo en la mesa de dados.',
  },
  {
    id: 'tiendas', grupo: 'mundo', porDefecto: true, nombre: 'Tiendas',
    lema: 'Tiendas de los PNJ y trueque con el Máster: comprar, vender y regatear',
    incluye: ['El Máster monta tiendas con artículos de la biblioteca o del compendio, precio y existencias', 'La party compra y vende desde su cesta, con la bolsa del personaje o la bolsa común', 'Regatear: oferta, Persuasión y contraoferta del Máster', 'El trato se cierra entero: monedas, objetos y existencias a la vez'],
    sinElla: 'Desaparece la pestaña Tiendas; las tiendas y los tratos se guardan para cuando vuelva.',
  },
  {
    id: 'cofres', grupo: 'mundo', porDefecto: true, nombre: 'Cofres de botín',
    lema: 'Cofres que prepara el Máster y que la party abre a la vez, con el botín directo al alijo',
    incluye: ['Cinco tiers de cofre, del arcón de madera al arca rúnica, con su forma y un tinte a elegir', 'Objetos fijos de la biblioteca, al azar de una carpeta, etiqueta o categoría (con pesos por rareza) y monedas con dados', 'El Máster ve lo que saldrá, relanza o fija cada línea, o lo deja en sorpresa', 'Cofres escondidos, a la vista o con llave; al abrirlos, todos ven la misma apertura y el botín va al alijo'],
    sinElla: 'Desaparece el taller de cofres de la Mesa; los cofres se guardan para cuando vuelva.',
  },
  {
    id: 'atlas', grupo: 'mundo', porDefecto: true, nombre: 'Atlas',
    lema: 'El mapa del mundo, donde la party y el DM apuntan lo que descubren de cada lugar',
    incluye: ['Varios mapas: continente, región y ciudad', 'Marcas con icono, color y estado: rumor, confirmado o despejado', 'Marcas secretas del DM que enseña con un clic', 'Distancias en kilómetros'],
    sinElla: 'Desaparece la pestaña Atlas; los mapas y las marcas se guardan para cuando vuelva.',
  },
  {
    id: 'investigacion', grupo: 'mundo', porDefecto: true, nombre: 'Tablero de investigación',
    lema: 'Una mesa de pergaminos donde la party une pistas, retratos y sospechas con cordel',
    incluye: ['Varios tableros: trama principal, facciones, misterios…', 'Imágenes, notas, pistas y fichas de la campaña sujetas con sellos de lacre', 'Cordeles con color, a trazos para las sospechas y con su etiqueta', 'Toda la party a la vez, cada cosa firmada por quien la puso'],
    sinElla: 'Desaparece la pestaña del tablero; los pergaminos y los cordeles se guardan para cuando vuelva.',
  },
  {
    id: 'peso', grupo: 'personajes', porDefecto: true, nombre: 'Peso y carga',
    lema: 'Cuánto pesa lo que lleva cada uno y cuánto puede cargar',
    incluye: ['Carga máxima según la Fuerza (FUE × 15 lb)', 'El peso de cada objeto, de las bolsas y del alijo', 'La barra de carga de cada personaje'],
    sinElla: 'Nadie lleva peso: sin límite, sin barra y sin ir más lento. Los pesos se guardan para cuando vuelva.',
  },
];

export const defHerramienta = (id: IdHerramienta) => HERRAMIENTAS.find((h) => h.id === id)!;

export type SeleccionHerramientas = Record<IdHerramienta, boolean>;

export const HERRAMIENTAS_DEFECTO = Object.fromEntries(HERRAMIENTAS.map((h) => [h.id, h.porDefecto && !h.pronto])) as SeleccionHerramientas;

/** Qué herramientas usa la campaña. Lo que no ha decidido el DM (o llegó después) toma su valor por defecto. */
export function herramientasDe(e: Pick<Estado, 'party'>): SeleccionHerramientas {
  const elegidas = e.party.reglas?.herramientas ?? {};
  return Object.fromEntries(HERRAMIENTAS.map((h) => [h.id, !h.pronto && (elegidas[h.id] ?? h.porDefecto)])) as SeleccionHerramientas;
}

/** Si la campaña usa una herramienta (sin montar la selección entera: se llama en cada ficha). */
export function usa(e: Pick<Estado, 'party'>, id: IdHerramienta): boolean {
  const h = defHerramienta(id);
  if (h.requiere && !usa(e, h.requiere)) return false;
  return !h.pronto && (e.party.reglas?.herramientas?.[id] ?? h.porDefecto);
}

export const mismasHerramientas = (a: SeleccionHerramientas, b: SeleccionHerramientas) => HERRAMIENTAS.every((h) => a[h.id] === b[h.id]);

/** Guarda la elección entera (también lo que coincide con el defecto, para que no cambie si cambia el defecto). */
export function cambiarHerramientas<E extends Pick<Estado, 'party'>>(e: E, sel: Partial<SeleccionHerramientas>): E {
  const actual = herramientasDe(e);
  const herramientas = Object.fromEntries(
    HERRAMIENTAS.filter((h) => !h.pronto).map((h) => [h.id, typeof sel[h.id] === 'boolean' ? sel[h.id]! : actual[h.id]]),
  ) as Partial<SeleccionHerramientas>;
  return { ...e, party: { ...e.party, reglas: { ...e.party.reglas, herramientas } } };
}

// ── Plantillas: puntos de partida para no tener que elegir una a una ──

export type IdPlantilla = 'completa' | 'clasica' | 'ligera';

/** Las herramientas hechas: lo que entra en «Todo el cofre» (y lo que se añada después, solo). */
const HECHAS = HERRAMIENTAS.filter((h) => !h.pronto).map((h) => h.id);

export const PLANTILLAS: { id: IdPlantilla; nombre: string; lema: string; activas: IdHerramienta[] }[] = [
  { id: 'completa', nombre: 'Todo el cofre', lema: 'Todas las herramientas, también el hambre', activas: HECHAS },
  { id: 'clasica', nombre: 'Clásica', lema: 'Todo menos la regla casera del hambre', activas: HECHAS.filter((id) => id !== 'hambre') },
  { id: 'ligera', nombre: 'Solo inventario', lema: 'El cofre y las bolsas de monedas, sin nada más', activas: [] },
];

export const seleccionDePlantilla = (id: IdPlantilla): SeleccionHerramientas => {
  const activas = PLANTILLAS.find((p) => p.id === id)!.activas;
  return Object.fromEntries(HERRAMIENTAS.map((h) => [h.id, activas.includes(h.id)])) as SeleccionHerramientas;
};

/** La plantilla que coincide exactamente con la selección; null si es a medida. */
export function plantillaDe(sel: SeleccionHerramientas): IdPlantilla | null {
  const p = PLANTILLAS.find((x) => HERRAMIENTAS.every((h) => h.pronto || sel[h.id] === x.activas.includes(h.id)));
  return p?.id ?? null;
}

export const cuantasActivas = (sel: SeleccionHerramientas) => HERRAMIENTAS.filter((h) => !h.pronto && sel[h.id]).length;
export const cuantasDisponibles = HECHAS.length;
