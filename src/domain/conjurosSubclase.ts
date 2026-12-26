// Las listas de conjuros que da una subclase, sacadas de las tablas que trae el texto de sus rasgos en el compendio:
//   «Fiend Expanded Spells / Spell Level | Spells / 1st | burning hands, command»  → lista ampliada: se suman a la
//     lista de la clase y se eligen como cualquier otro (la fila es el nivel de conjuro);
//   «Life Domain Spells / Cleric Level | Spells / 1st | bless, cure wounds»          → siempre preparados al llegar a
//     ese nivel de clase (dominios, juramentos, círculos, subclases de 2024…).
// Lo que depende de una elección (la afinidad del Alma divina, el genio, la tierra del círculo) lo dice eleccionConjuros.ts.
// Puro: el texto entra y salen las filas con los nombres, y aparte se buscan sus fichas en el catálogo.

import { origenDeRegla, origenesDeRegla, rasgoDeOpcionTexto, rasgoQueSigue, reglasDe } from './decisiones';
import { deDonde, opcionElegida, rasgoElegido, reglaDeConjuros, subConEleccion, type SubclaseElegida } from './eleccionConjuros';
import { conjurosDeCelda, tablasDeTexto, tituloDeTabla } from './tablasTexto';
import { rasgoDeEntrada, type EntradaClase, type EntradaConjuro, type SubclaseCompendio } from './compendio';
import type { Edicion } from './ediciones';
import { comoPagado, CONJUROS_CONOCIDOS, CONJUROS_PAGADOS, nivelDePagado, origenPagado, type ConjuroPagado } from './conjurosPagados';
import { CONJUROS_GRATIS, conMaximo, origenGratis, usosGratisDe } from './conjurosGratis';
import { vaAparte } from './conjuros';
import { claseDelCompendio } from './subclases';
import { conVariante, EXPLORADOR_2014 } from './variantesTasha';
import type { Caracteristica, FuenteConjuro, HabilidadPj, Personaje } from './tipos';

export interface TablaConjuros {
  /** «Fiend Expanded Spells», «Arctic»: la línea que la encabeza, si la hay. */
  titulo?: string;
  /** Lista ampliada (se eligen) o conjuros que se tienen siempre preparados. */
  ampliada: boolean;
  /** «Spell», «Cleric», «Warlock»…: de qué es el nivel de cada fila. */
  columna: string;
  /**
   * Cada fila: su nivel (de conjuro en la ampliada, de clase en la otra; 0, los trucos) y los nombres en inglés. Si la tabla
   * tiene varias columnas de conjuros («Genie Spells | Dao Spells…»), `porColumna` los lleva separados, en el orden de `columnas`.
   */
  filas: { nivel: number; nombres: string[]; porColumna?: string[][] }[];
  /** Los nombres de las columnas de conjuros, si hay más de una. */
  columnas?: string[];
  /** Primera y última línea del texto que ocupa (con el título), para pintarla en su sitio. */
  desde: number;
  hasta: number;
}

const CABECERA = /^\s*(.+?) Level\s*\|\s*(.*Spells?.*)$/i;
const FILA = /^\s*(?:(\d+)(?:st|nd|rd|th)?|Cantrips?)\s*\|\s*(.+)$/i;
const nombresDe = (celda: string) => celda.split(',').map((s) => s.trim()).filter((s) => s && !/^[—–-]$/.test(s));

/** Las tablas de conjuros de un texto, con las líneas que ocupan. */
export function tablasDeConjuros(texto: string): TablaConjuros[] {
  const lineas = texto.split('\n');
  const r: TablaConjuros[] = [];
  for (let i = 0; i < lineas.length; i++) {
    const cab = CABECERA.exec(lineas[i]);
    if (!cab) continue;
    const filas: TablaConjuros['filas'] = [];
    const columnas = cab[2].split('|').map((c) => c.trim());
    const varias = columnas.length > 1;
    let j = i + 1;
    for (; j < lineas.length; j++) {
      const f = FILA.exec(lineas[j]);
      if (!f) break;
      const porColumna = f[2].split('|').map(nombresDe);
      filas.push({ nivel: Number(f[1] ?? 0), nombres: porColumna.flat(), ...(varias ? { porColumna } : {}) });
    }
    if (!filas.length) continue;
    // El título es la línea de antes si es corta y no es un párrafo («Fiend Expanded Spells», «Arctic»)
    const previa = tituloDeTabla(lineas[i - 1]);
    const columna = cab[1].trim();
    r.push({
      ...(previa ? { titulo: previa } : {}),
      ampliada: /^spell$/i.test(columna) || (!!previa && /expanded/i.test(previa)),
      columna, filas, ...(varias ? { columnas } : {}), desde: previa ? i - 1 : i, hasta: j - 1,
    });
    i = j - 1;
  }
  return r;
}

const clave = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '');

/** La ficha de un conjuro por su nombre en inglés («blindness/deafness»), o undefined si el catálogo no lo tiene. */
export function conjuroPorNombre(conjuros: EntradaConjuro[], nombre: string): EntradaConjuro | undefined {
  const k = clave(nombre);
  return conjuros.find((x) => clave(x.nombre) === k);
}

/** La nota entre paréntesis de un conjuro en una tabla: «summon elemental (water only)», «Fireball (level 5 version)». */
export const notaDeConjuro = (nombre: string): string | undefined => / \(([^()]+)\)$/.exec(nombre.trim())?.[1];
/** Un conjuro tal y como lo nombra una tabla, con nota o sin ella. */
export const conjuroDeTabla = (conjuros: EntradaConjuro[], nombre: string): EntradaConjuro | undefined =>
  conjuroPorNombre(conjuros, nombre) ?? (notaDeConjuro(nombre) ? conjuroPorNombre(conjuros, nombre.trim().replace(/ \([^()]+\)$/, '')) : undefined);

/** Una tabla con solo una de sus columnas de conjuros. */
const soloColumna = (t: TablaConjuros, i: number): TablaConjuros => {
  const { columnas, ...resto } = t;
  return { ...resto, titulo: columnas?.[i] ?? t.titulo, filas: t.filas.map((f) => ({ nivel: f.nivel, nombres: f.porColumna?.[i] ?? [] })).filter((f) => f.nombres.length) };
};

/** Lo que da una de las opciones de la subclase (Good, Dao, Arctic, Full Moon), como tabla: para enseñarla y para aplicarla. */
export function tablaDeOpcion(sub: SubclaseCompendio, opcion: string): TablaConjuros | undefined {
  const regla = reglaDeConjuros(sub), modo = deDonde(sub);
  const empieza = (s: string | undefined) => !!s && s.toLowerCase().startsWith(opcion.toLowerCase());
  const texto = sub.rasgos.find((r) => r.nombre === regla?.rasgo && r.nivel === regla.nivel)?.descripcion;
  if (!regla || !modo || !texto) return undefined;
  if (modo === 'fila') {
    const t = tablasDeTexto(texto)[0];
    const fila = t?.filas.find((f) => empieza(f[0]));
    return fila && { titulo: opcion, ampliada: false, columna: 'Class', filas: [{ nivel: regla.nivel, nombres: conjurosDeCelda(fila[1], () => true)?.nombres ?? [] }], desde: t.desde, hasta: t.hasta };
  }
  const tablas = tablasDeConjuros(texto);
  if (modo === 'titulo') return tablas.find((t) => empieza(t.titulo));
  const t = tablas.find((x) => x.columnas?.some(empieza));
  return t && soloColumna(t, t.columnas!.findIndex(empieza));
}

/** Las tablas de los rasgos de la subclase que ya tiene a ese nivel de clase, sin contar lo que depende de una elección. */
function tablasDeSubclase(sub: SubclaseCompendio | undefined, nivelClase: number): TablaConjuros[] {
  // Si un rasgo trae varias tablas sin título de «Spells» (las tierras del círculo del druida), son alternativas: no se suman
  return (sub?.rasgos ?? []).filter((r) => r.nivel <= nivelClase).flatMap((r) => {
    const t = tablasDeConjuros(r.descripcion);
    return t.length > 1 ? t.filter((x) => /spells/i.test(x.titulo ?? '')) : t;
    // De una lista ampliada con varias columnas (el genio) solo la primera es para todos; las demás, según lo elegido
  }).map((t) => (t.ampliada && t.columnas ? soloColumna(t, 0) : t));
}

/** Lo que suma la opción elegida (`subConEleccion`). La fase lunar no suma conjuros: ya los tiene todos. */
const tablaElegida = (sub: SubclaseElegida | undefined): TablaConjuros[] => {
  const t = sub?.opcionConjuros && deDonde(sub) !== 'fase' ? tablaDeOpcion(sub, sub.opcionConjuros) : undefined;
  return t ? [t] : [];
};

const fichas = (conjuros: EntradaConjuro[], nombres: string[]) =>
  [...new Set(nombres.map((n) => conjuroDeTabla(conjuros, n)).filter((x): x is EntradaConjuro => !!x))];
const deTablas = (conjuros: EntradaConjuro[], tablas: TablaConjuros[], ampliada: boolean, tope: number) =>
  fichas(conjuros, tablas.filter((t) => t.ampliada === ampliada).flatMap((t) => t.filas.filter((f) => f.nivel <= tope).flatMap((f) => f.nombres)));

/** Los conjuros de la lista ampliada de la subclase hasta ese nivel de conjuro, para añadirlos a los elegibles. */
export function listaAmpliada(conjuros: EntradaConjuro[], sub: SubclaseElegida | undefined, nivelClase: number, nivelMax: number): EntradaConjuro[] {
  return deTablas(conjuros, [...tablasDeSubclase(sub, nivelClase), ...tablaElegida(sub)], true, nivelMax);
}

/** Los que la subclase da siempre preparados (o sabidos de siempre) hasta ese nivel de clase. */
export function siemprePreparados(conjuros: EntradaConjuro[], sub: SubclaseElegida | undefined, nivelClase: number): EntradaConjuro[] {
  return deTablas(conjuros, [...tablasDeSubclase(sub, nivelClase), ...tablaElegida(sub)], false, nivelClase);
}

/**
 * Las listas que suman a la clase la raza, el trasfondo y las dotes del personaje: «If you have the Spellcasting or Pact
 * Magic class feature, the spells on the … Spells table are added to the spell list» (las marcas de Eberron de las dos
 * ediciones, los gremios de Ravnica, los estudiantes de Strixhaven). Van por el id del compendio de sus rasgos.
 */
export function listasDeOrigen(cat: { razas: Origen[]; trasfondos: Origen[]; dotes: Origen[]; conjuros: EntradaConjuro[] }, ids: ReadonlySet<string>, nivelMax: number): { nombre: string; conjuros: EntradaConjuro[] }[] {
  return [...cat.razas, ...cat.trasfondos, ...cat.dotes].filter((x) => ids.has(x.id))
    .map((x) => ({ nombre: x.nombre, conjuros: deTablas(cat.conjuros, tablasDeConjuros(x.descripcion), true, nivelMax) })).filter((x) => x.conjuros.length);
}
type Origen = { id: string; nombre: string; descripcion: string };

const esDeConjuro = (h: HabilidadPj) => !!h.conjuro || h.tipo === 'conjuro';

/** La ficha del compendio de un conjuro de la ficha: por su id o, si no, por su nombre. */
const entradaDe = (conjuros: EntradaConjuro[], h: HabilidadPj) => conjuros.find((x) => x.id === h.compendioId) ?? conjuroPorNombre(conjuros, h.nombre);

/** Lanzamientos gratis que da un rasgo junto a su conjuro siempre preparado. */
export type GratisRasgo = { usos: number; descanso: 'largo' | 'corto' };

const SIEMPRE = /always (?:have|has) (?:the )?([^.;]+?)(?: spells?)? prepared/gi;
const GRATIS = /cast (?:it|the spell|this spell)(?: (once|twice))?[^.]*?without (?:expending )?a spell slot[^.]*\.([^.]*\.)?/i;

/**
 * [5.5e] Los conjuros que un rasgo dice en una frase que se tienen siempre preparados («You always have the Hunter's
 * Mark spell prepared», «You always have Counterspell prepared», «the Power Word Heal and Power Word Kill spells»), con
 * los lanzamientos sin espacio que da («You can cast it twice without expending a spell slot… Long Rest»). Lo que no
 * es un nombre del catálogo («certain spells», «the listed spells», «these spells») no cuenta.
 */
export function conjurosDeFrase(conjuros: EntradaConjuro[], texto: string): { fichas: EntradaConjuro[]; gratis?: GratisRasgo } {
  const fichas: EntradaConjuro[] = [];
  let gratis: GratisRasgo | undefined;
  for (const m of texto.matchAll(SIEMPRE)) {
    const nombres = m[1].split(/,\s*(?:and\s+)?|\s+and\s+/).map((x) => x.trim()).filter(Boolean);
    const suyas = nombres.map((n) => conjuroPorNombre(conjuros, n)).filter((x): x is EntradaConjuro => !!x);
    if (!suyas.length) continue;
    fichas.push(...suyas.filter((x) => !fichas.includes(x)));
    const g = GRATIS.exec(texto.slice(m.index! + m[0].length, m.index! + m[0].length + 400));
    if (g) gratis = { usos: g[1] === 'twice' ? 2 : 1, descanso: /short or long rest/i.test(g[0]) ? 'corto' : 'largo' };
  }
  return { fichas, ...(gratis ? { gratis } : {}) };
}

/**
 * [2024] Conjuros del vestigio (brujo): el dominio de clérigo que eligió (decisiones.ts, «Dominio del vestigio») da su
 * tabla de conjuros por nivel de brujo. Clave: «subclase del brujo|rasgo|nivel».
 */
export const DOMINIO_VESTIGIO = { sub: 'subclase:warlock-vestige-2024-au', rasgo: 'Vestige Spells', nivel: 3 } as const;

/** El dominio de clérigo de 2024 que eligió para su vestigio, o undefined. */
function dominioDelVestigio(clases: EntradaClase[], p: Personaje): SubclaseCompendio | undefined {
  const eleccion = (p.habilidades ?? []).find((h) => h.compendioId?.startsWith(`${DOMINIO_VESTIGIO.sub}:vestige-spells:`));
  const dominio = eleccion?.compendioId?.split(':').pop();
  return dominio ? clases.flatMap((c) => c.subclases ?? []).find((s) => s.id === `subclase:cleric-${dominio}-2024`) : undefined;
}

/** La tabla de una opción, también la del dominio del vestigio, que está en la subclase del clérigo. */
export function tablaDeEleccion(clases: EntradaClase[], sub: SubclaseCompendio, opcion: string): TablaConjuros | undefined {
  if (sub.id !== DOMINIO_VESTIGIO.sub) return tablaDeOpcion(sub, opcion);
  return tablasDeSubclase(clases.flatMap((c) => c.subclases ?? []).find((s) => s.id === `subclase:cleric-${opcion.toLowerCase()}-2024`), 20)[0];
}

/** Los siempre preparados de la subclase con lo elegido, contando el dominio del vestigio (su tabla es la del clérigo). */
export function siempreConEleccion(cat: { clases: EntradaClase[]; conjuros: EntradaConjuro[] }, sub: SubclaseElegida | undefined, nivelClase: number): EntradaConjuro[] {
  const dominio = sub?.id === DOMINIO_VESTIGIO.sub && sub.opcionConjuros ? tablaDeEleccion(cat.clases, sub, sub.opcionConjuros) : undefined;
  return [...new Set([...siemprePreparados(cat.conjuros, sub, nivelClase), ...(dominio ? deTablas(cat.conjuros, [dominio], false, nivelClase) : [])])];
}

const SOLO_RITUAL = /cast the ([^.;]+?) spells?,? but only as (?:a )?rituals?\b[^.]*\.(?: (Wisdom|Intelligence|Charisma) is your spellcasting ability)?/gi;
const CAR_INGLES: Record<string, Caracteristica> = { wisdom: 'sab', intelligence: 'int', charisma: 'car' };
/** Los que un rasgo deja lanzar, pero «only as a ritual» (Spirit Seeker, Nature Speaker, Knightly Envoy), con su característica. */
export function soloRitualDeFrase(conjuros: EntradaConjuro[], texto: string): { ficha: EntradaConjuro; car?: Caracteristica }[] {
  return [...texto.matchAll(SOLO_RITUAL)].flatMap((m) => fichas(conjuros, m[1].split(/,\s*(?:and\s+)?|\s+and\s+/).map((x) => x.trim()))
    .map((ficha) => ({ ficha, ...(m[2] ? { car: CAR_INGLES[m[2].toLowerCase()] } : {}) })));
}

type Concesion = { /** Se paga con una reserva de la clase. */ pagado?: ConjuroPagado; origen: string; fuente: FuenteConjuro; ficha: EntradaConjuro; gratis?: GratisRasgo; car?: Caracteristica; /** Solo se lanza con los usos de ese rasgo (conjurosGratis.ts). */ suelto?: string; /** Solo como ritual, por ese rasgo. */ ritual?: string };

/** El origen de los conjuros que dependen de lo elegido en la subclase. */
const origenElegidos = (subId: string) => `${subId}:conjuros-elegidos`;

/** [5.5e] Vástago de los Tres (Dread Allegiance): resistencia y truco del dios. La tabla no se lee porque el tipo va en inglés. */
const TRUCO_DE_RESISTENCIA: Record<string, string> = { 'psíquico': 'Minor Illusion', veneno: 'Blade Ward', 'necrótico': 'Chill Touch' };
const trucoDeResistencia = (sub: SubclaseCompendio, p: Personaje) => (sub.id === 'subclase:rogue-scion-of-the-three-2024-frhof'
  ? TRUCO_DE_RESISTENCIA[(p.habilidades ?? []).find((h) => h.compendioId === `${sub.id}:dread-allegiance`)?.resistenciaElegida ?? ''] : undefined);

/** Lo que dan siempre preparado la clase y la subclase de cada clase del personaje, hasta su nivel. */
function concesiones(cat: { edicion: Edicion; clases: EntradaClase[]; conjuros: EntradaConjuro[] }, p: Personaje): { lista: Concesion[]; vigentes: Set<string> } {
  const lista: Concesion[] = [];
  const vigentes = new Set<string>();
  const poner = (origen: string, fuente: FuenteConjuro, ficha: EntradaConjuro, gratis?: GratisRasgo, car?: Caracteristica) => {
    if (!lista.some((x) => x.ficha.id === ficha.id)) lista.push({ origen, fuente, ficha, ...(gratis ? { gratis } : {}), ...(car ? { car } : {}) });
  };
  /** Los que un rasgo deja lanzar sin espacio (conjurosGratis.ts): los suyos aparte, y los que ya da la tabla, con sus usos. */
  const conGratis = (de: string, fuente: FuenteConjuro, rasgos: { nombre: string; nivel: number }[], nivel: number) => {
    for (const g of CONJUROS_GRATIS.filter((y) => y.de === de && rasgos.some((r) => r.nombre === y.rasgo && r.nivel <= nivel))) {
      const origen = origenGratis(g), usos = usosGratisDe(p, g, nivel), gratis: GratisRasgo | undefined = usos ? { usos, descanso: g.descanso } : undefined;
      vigentes.add(origen);
      const suyos = g.conjuros === 'elegidos' ? lista.filter((y) => y.origen === origen).map((y) => y.ficha) : fichas(cat.conjuros, g.conjuros);
      for (const ficha of suyos) {
        const ya = g.suelto ? undefined : lista.find((y) => y.ficha.id === ficha.id);
        if (!ya) lista.push({ origen, fuente, ficha, gratis, ...(g.car ? { car: g.car } : {}), ...(g.suelto ? { suelto: g.rasgo } : {}) });
        else if (ya.origen === origen) Object.assign(ya, { gratis }, g.car ? { car: g.car } : {});
      }
    }
  };
  /** Los que un rasgo enseña sin más y los que deja pagar con ki, hechicería o Canalizar divinidad (conjurosPagados.ts). */
  const conPagados = (de: string, fuente: FuenteConjuro, rasgos: { nombre: string; nivel: number }[], nivel: number) => {
    for (const k of CONJUROS_CONOCIDOS.filter((y) => y.de === de && y.nivel <= nivel && rasgos.some((r) => r.nombre === y.rasgo))) fichas(cat.conjuros, [k.conjuro]).forEach((x) => poner(de, fuente, x, undefined, k.car));
    for (const g of CONJUROS_PAGADOS.filter((y) => y.de === de && rasgos.some((r) => r.nombre === y.rasgo && nivelDePagado(y, r.nivel) <= nivel))) {
      vigentes.add(origenPagado(g));
      for (const ficha of fichas(cat.conjuros, g.conjuros)) lista.push({ origen: origenPagado(g), fuente, ficha, pagado: g });
    }
  };
  for (const c of p.clases) {
    const clase = claseDelCompendio(cat.clases, c, cat.edicion);
    if (!clase) continue;
    vigentes.add(clase.id);
    const deClase: FuenteConjuro = { tipo: 'clase', nombre: clase.nombre };
    for (const r of (clase.rasgos ?? []).filter((x) => x.nivel <= c.nivel)) {
      const { fichas, gratis } = conjurosDeFrase(cat.conjuros, r.descripcion);
      fichas.forEach((x) => poner(clase.id, deClase, x, gratis));
    }
    // [5e] Primal Awareness, la variante de Tasha del explorador: su tabla, cada conjuro una vez sin espacio por descanso largo
    if (clase.id === EXPLORADOR_2014 && conVariante(p, 'Primal Awareness')) {
      const tablas = tablasDeConjuros(clase.rasgos?.find((r) => r.nombre === 'Primal Awareness')?.descripcion ?? '');
      deTablas(cat.conjuros, tablas, false, c.nivel).forEach((x) => poner(clase.id, deClase, x, { usos: 1, descanso: 'largo' }));
    }
    conGratis(clase.id, deClase, clase.rasgos ?? [], c.nivel);
    // Una clase casera que parte de una del manual lanza lo mismo que ella
    conPagados(clase.reglasDe ?? clase.id, deClase, clase.rasgos ?? [], c.nivel);
    const sub = c.subclaseId ? clase.subclases?.find((s) => s.id === c.subclaseId) : undefined;
    if (!sub) continue;
    vigentes.add(sub.id);
    const deSub: FuenteConjuro = { tipo: 'subclase', nombre: sub.nombre };
    // [5e] Hechicería lunar: el conjuro de nivel 1 de la fase elegida, una vez sin espacio por descanso largo
    const opcion = opcionElegida(p, sub);
    const deFase = opcion && deDonde(sub) === 'fase' ? tablaDeOpcion(sub, opcion)?.filas[0]?.nombres.map((n) => conjuroPorNombre(cat.conjuros, n)?.id) ?? [] : [];
    siemprePreparados(cat.conjuros, sub, c.nivel).forEach((x) => poner(sub.id, deSub, x, deFase.includes(x.id) ? { usos: 1, descanso: 'largo' } : undefined));
    // Los de la opción elegida llevan su propio origen: al cambiarla, los de la anterior se van
    siemprePreparados(cat.conjuros, subConEleccion(sub, p), c.nivel).forEach((x) => poner(origenElegidos(sub.id), deSub, x));
    // [5.5e] Vástago de los Tres: el truco del dios elegido va con su resistencia (el selector de Dread Allegiance)
    const truco = trucoDeResistencia(sub, p);
    const ficha = truco && conjuroPorNombre(cat.conjuros, truco);
    if (ficha) poner(origenElegidos(sub.id), deSub, ficha, undefined, 'int');
    vigentes.add(origenElegidos(sub.id));
    if (sub.id === DOMINIO_VESTIGIO.sub && c.nivel >= DOMINIO_VESTIGIO.nivel) siemprePreparados(cat.conjuros, dominioDelVestigio(cat.clases, p), c.nivel).forEach((x) => poner(sub.id, deSub, x));
    for (const r of sub.rasgos.filter((x) => x.nivel <= c.nivel)) {
      const { fichas, gratis } = conjurosDeFrase(cat.conjuros, r.descripcion);
      fichas.forEach((x) => poner(sub.id, deSub, x, gratis));
      // Aparte del que tenga de otra clase, que sí se lanza con espacios
      const origen = `${sub.id}:gratis:ritual`;
      soloRitualDeFrase(cat.conjuros, r.descripcion).forEach((x) => { vigentes.add(origen); lista.push({ origen, fuente: deSub, ...x, ritual: r.nombre }); });
    }
    conGratis(sub.id, deSub, sub.rasgos, c.nivel);
    conPagados(sub.id, deSub, sub.rasgos, c.nivel);
  }
  return { lista, vigentes };
}

/** Los que su clase y su subclase le dan siempre preparados a sus niveles de ahora, con los de los rasgos (Paladin's Smite, Words of Creation). */
export const conjurosQueDan = (cat: { edicion: Edicion; clases: EntradaClase[]; conjuros: EntradaConjuro[] }, p: Personaje) => concesiones(cat, p).lista.filter((x) => !x.suelto && !x.ritual && !x.pagado).map((x) => x.ficha);

const esDeClase = (h: HabilidadPj) => h.fuente?.tipo === 'clase' || h.fuente?.tipo === 'subclase';

/**
 * Pone en la ficha los conjuros que su clase y su subclase dan siempre preparados hasta su nivel: las tablas de
 * dominios, juramentos, círculos y patrones, y las frases de los rasgos (el Hunter's Mark del explorador de 2024, el
 * Divine Smite del paladín…), con sus lanzamientos gratis. Van marcados con su `fuente`, así que no ocupan cupo de
 * preparados ni se pueden quitar. Si ya los tenía elegidos a mano, los marca en vez de duplicarlos; los de una clase o
 * subclase que ya no tiene, se quitan. Devuelve el mismo personaje si no hay nada que cambiar. Puro.
 */
export function conConjurosDeSubclase(cat: { edicion: Edicion; clases: EntradaClase[]; conjuros: EntradaConjuro[] }, p: Personaje, ids: () => string): Personaje {
  const { lista, vigentes } = concesiones(cat, p);
  let cambia = false;
  // Lo de una clase o subclase que ya no tiene se va
  let habilidades = (p.habilidades ?? []).filter((h) => {
    const fuera = esDeClase(h) && !!h.origen && (!vigentes.has(h.origen)
      // Lo de la opción de antes (otra tierra, otra afinidad)
      || (h.origen.endsWith(':conjuros-elegidos') && !lista.some((x) => x.origen === h.origen && x.ficha.id === entradaDe(cat.conjuros, h)?.id)));
    if (fuera) cambia = true;
    return !fuera;
  });
  // Los que cambió por otros al subir de nivel (Psionic Spells, Clockwork Magic) no vuelven
  const cambiados = new Set(habilidades.map((h) => h.enLugarDe));
  for (const { origen, fuente, ficha: x, gratis, car, suelto, ritual, pagado } of lista) {
    if (pagado) {
      if (habilidades.some((h) => esDeConjuro(h) && h.origen === origen && entradaDe(cat.conjuros, h)?.id === x.id)) continue;
      habilidades = [...habilidades, { ...comoPagado(rasgoDeEntrada(x, ids()), pagado), origen, fuente, preparado: true }];
      cambia = true;
      continue;
    }
    if (ritual) {
      if (habilidades.some((h) => esDeConjuro(h) && h.origen === origen && entradaDe(cat.conjuros, h)?.id === x.id)) continue;
      const nueva = rasgoDeEntrada(x, ids());
      habilidades = [...habilidades, {
        ...nueva, coste: [nueva.coste, ritual].filter(Boolean).join(' · '), origen, fuente, preparado: true,
        conjuro: { ...nueva.conjuro!, soloRitual: true, ...(car ? { caracteristica: car } : {}) },
      }];
      cambia = true;
      continue;
    }
    if (suelto && gratis) {
      const j = habilidades.findIndex((h) => esDeConjuro(h) && h.origen === origen && entradaDe(cat.conjuros, h)?.id === x.id), h = habilidades[j];
      if (h?.usosMax === gratis.usos) continue;
      const nueva = h ?? rasgoDeEntrada(x, ids());
      const puesto: HabilidadPj = {
        ...nueva, ...(h ? {} : { coste: [nueva.coste, suelto].filter(Boolean).join(' · '), conjuro: { ...nueva.conjuro!, innato: true, ...(car ? { caracteristica: car } : {}) } }),
        origen, fuente, usosMax: gratis.usos, usos: conMaximo(h, gratis.usos), recarga: gratis.descanso === 'corto' ? 'Descanso corto' : 'Descanso largo',
      };
      habilidades = h ? habilidades.map((y, k) => (k === j ? puesto : y)) : [...habilidades, puesto];
      cambia = true;
      continue;
    }
    if (cambiados.has(x.id)) continue;
    const i = habilidades.findIndex((h) => esDeConjuro(h) && (h.origen === origen || !vaAparte(h)) && !h.origen?.includes(':gratis:') && entradaDe(cat.conjuros, h)?.id === x.id);
    const h = i >= 0 ? habilidades[i] : undefined;
    // Ya lo da otra cosa (la raza, una dote, otra clase) y se lanza con espacios: se queda como está
    if (h?.origen && h.origen !== origen) continue;
    const usos = gratis && x.conjuro.nivel > 0
      ? { usosMax: gratis.usos, usos: conMaximo(h, gratis.usos), recarga: gratis.descanso === 'corto' ? 'Descanso corto' : 'Descanso largo', usosGratis: true }
      : {};
    const marca = { origen, fuente, ...(x.conjuro.nivel > 0 ? { preparado: true } : {}), ...usos };
    if (!h) {
      const nueva = rasgoDeEntrada(x, ids());
      habilidades = [...habilidades, { ...nueva, ...(car && nueva.conjuro ? { conjuro: { ...nueva.conjuro, caracteristica: car } } : {}), ...marca }];
      cambia = true;
      continue;
    }
    const nuevo: HabilidadPj = { ...h, ...marca, ...(car && h.conjuro && !h.conjuro.caracteristica ? { conjuro: { ...h.conjuro, caracteristica: car } } : {}) };
    // Ya no se lanza gratis (otra fase lunar): sin sus usos
    if (!gratis && h.usosGratis) { delete nuevo.usosGratis; delete nuevo.usosMax; delete nuevo.usos; delete nuevo.recarga; }
    if (JSON.stringify(nuevo) === JSON.stringify(h)) continue;
    habilidades = habilidades.map((y, j) => (j === i ? nuevo : y));
    cambia = true;
  }
  return cambia ? { ...p, habilidades } : p;
}

/**
 * Elige (o cambia) desde la ficha la opción que decide los conjuros de la subclase de la clase `i`: su rasgo, lo que la
 * continúa (la resistencia del Elemental Gift o del Nature's Ward) y sus conjuros. Vale para personajes hechos antes de
 * que la app lo pidiera y para lo que se cambia tras un descanso largo. Devuelve el mismo personaje si no se puede. Puro.
 */
export function elegirOpcionConjuros(cat: Parameters<typeof conConjurosDeSubclase>[0], p: Personaje, i: number, opcion: string, ids: () => string): Personaje {
  const c = p.clases[i];
  const sub = c && claseDelCompendio(cat.clases, c, cat.edicion)?.subclases?.find((s) => s.id === c.subclaseId);
  const regla = reglaDeConjuros(sub);
  if (!sub || !regla || c.nivel < regla.nivel) return p;
  const antes = rasgoElegido(p, sub, regla);
  const rasgo = rasgoDeOpcionTexto(sub, regla, opcion, antes?.id ?? ids());
  if (!rasgo) return p;
  const siguen = reglasDe(sub).filter((r) => r.sigue?.rasgo === regla.rasgo && r.sigue.nivel === regla.nivel && r.nivel <= c.nivel);
  const deAntes = siguen.flatMap((r) => origenesDeRegla(sub, r));
  const suelta = (h: HabilidadPj) => h !== antes && !deAntes.some((o) => h.compendioId?.startsWith(`${o}:`));
  let r: Personaje = { ...p, habilidades: antes ? (p.habilidades ?? []).filter((h) => h === antes || suelta(h)).map((h) => (h === antes ? rasgo : h)) : [...(p.habilidades ?? []).filter(suelta), rasgo] };
  for (const g of siguen) {
    const x = rasgoQueSigue(r, sub, g, (p.habilidades ?? []).find((h) => h.compendioId?.startsWith(`${origenDeRegla(sub, g)}:`))?.id ?? ids());
    if (x) r = { ...r, habilidades: [...(r.habilidades ?? []), x] };
  }
  return conConjurosDeSubclase(cat, r, ids);
}
