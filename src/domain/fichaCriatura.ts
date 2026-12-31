// La ficha estructurada de una criatura (monstruo, enemigo o PNJ de combate): lo que el Máster configura una vez en su
// editor y la Mesa usa sola en combate. Es la única fuente: la ficha visual, el token, la barra de acciones, el daño que
// recibe y las tiradas que hace salen de aquí.
//
// Convive con el bestiario de texto (el de 5etools o el que se apuntó a mano): cada número se lee del campo
// estructurado si está y, si no, del texto de siempre («DES +4», «fuego; contundente de ataques no mágicos»). El editor
// escribe los dos, así que lo de antes (la copia para la party, el bloque del cofre) sigue viendo lo mismo.
//
// Nada aquí interpreta una descripción para ejecutar efectos: las pasivas solo hacen lo que tienen configurado
// (modificadores y disparos); sin eso, son texto.

import { ABREV_CAR, HABILIDADES, TIPOS_DANO } from './catalogo';
import type { ModActivo } from './efectos';
import { plantillaDe, plantillaPropia } from './plantilla';
import { modificador } from './reglas';
import { norm } from './texto';
import { reglasMesaDe } from './reglasMesa';
import { tamanoDe } from './distancias';
import type { DisparoPasiva,
  AtaqueCriatura, Caracteristica, Criatura, EfectoTemporal, GastoCriatura, Habilidad, HabilidadCriatura, Instancia,
  Estado, ParteDanoCriatura, SalvacionCriatura,
} from './tipos';

export const CARS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];

// ── Números básicos ────────────────────────────────────────────────

/** «1/2» → 0,5; vacío → 0. */
export function desafioNumero(vd?: string): number {
  if (!vd?.trim()) return 0;
  const [a, b] = vd.trim().split('/').map(Number);
  return b ? a / b : Number.isFinite(a) ? a : 0;
}

/** [5e] La bonificación por competencia de un monstruo según su desafío (VD 0–4: +2 … VD 29–30: +9). */
export const competenciaPorDesafio = (vd?: string) => 2 + Math.max(0, Math.floor((Math.max(1, Math.ceil(desafioNumero(vd))) - 1) / 4));

/** La suya: la apuntada o la de su desafío. */
export const competenciaDe = (c: Pick<Criatura, 'competencia' | 'desafio'>) => c.competencia ?? competenciaPorDesafio(c.desafio);

/** El modificador de una característica (10 si no se sabe). */
export const modDe = (c: Pick<Criatura, 'caracteristicas'>, car: Caracteristica) => modificador(c.caracteristicas?.[car] ?? 10);

/** El modificador de una característica o, con `magia`, el de su característica mágica (0 si no es lanzadora). */
export function modParte(c: Pick<Criatura, 'caracteristicas' | 'lanzador'>, car?: Caracteristica | 'magia'): number {
  if (!car) return 0;
  if (car === 'magia') return c.lanzador ? modDe(c, c.lanzador.car) : 0;
  return modDe(c, car);
}

const signo = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

// ── Salvaciones y habilidades ──────────────────────────────────────

/** El bono de una salvación con la ficha estructurada (null si no la tiene). */
export function bonoSalvacionFicha(c: Criatura, car: Caracteristica): number | null {
  if (!c.salvacionesFicha) return null;
  const s = c.salvacionesFicha[car];
  return modDe(c, car) + (s?.comp ? competenciaDe(c) : 0) + (s?.bono ?? 0);
}

/** Las seis salvaciones con la ficha estructurada; null si no la tiene (entonces manda el texto). */
export function salvacionesDeFicha(c?: Criatura): Partial<Record<Caracteristica, number>> | null {
  if (!c?.salvacionesFicha) return null;
  return Object.fromEntries(CARS.map((k) => [k, bonoSalvacionFicha(c, k)!]));
}

/** El bono de una habilidad con la ficha estructurada (null si no la tiene). */
export function bonoHabilidadFicha(c: Criatura, h: Habilidad): number | null {
  if (!c.habilidadesFicha) return null;
  const car = HABILIDADES.find(([id]) => id === h)?.[2] ?? 'des';
  const x = c.habilidadesFicha[h];
  return modDe(c, car) + (x?.nivel ? competenciaDe(c) * x.nivel : 0) + (x?.bono ?? 0);
}

/** «DES +4, SAB +2»: las salvaciones con competencia o bono, para el texto de siempre. */
export function textoSalvaciones(c: Criatura): string {
  return CARS.filter((k) => c.salvacionesFicha?.[k]?.comp || c.salvacionesFicha?.[k]?.bono)
    .map((k) => `${ABREV_CAR[k]} ${signo(bonoSalvacionFicha(c, k)!)}`).join(', ');
}

/** «Percepción +4, Sigilo +6»: las habilidades con competencia o bono, para el texto de siempre. */
export function textoPericias(c: Criatura): string {
  return HABILIDADES.filter(([id]) => c.habilidadesFicha?.[id]?.nivel || c.habilidadesFicha?.[id]?.bono)
    .map(([id, nombre]) => `${nombre} ${signo(bonoHabilidadFicha(c, id)!)}`).join(', ');
}

/** [5e] Percepción pasiva: 10 + su Percepción. */
export function percepcionPasiva(c: Criatura): number {
  return 10 + (bonoHabilidadFicha(c, 'percepcion') ?? modDe(c, 'sab'));
}

// ── Magia ──────────────────────────────────────────────────────────

/** CD de sus conjuros (la apuntada o 8 + competencia + mod). */
export const cdConjurosCriatura = (c: Criatura) => (c.lanzador ? c.lanzador.cd ?? 8 + competenciaDe(c) + modDe(c, c.lanzador.car) : undefined);
/** Bono de ataque de sus conjuros. */
export const ataqueConjurosCriatura = (c: Criatura) => (c.lanzador ? c.lanzador.ataque ?? competenciaDe(c) + modDe(c, c.lanzador.car) : undefined);
/** Nivel de lanzador (el apuntado o, si no, su desafío, al menos 1). */
export const nivelLanzador = (c: Criatura) => c.lanzador?.nivel ?? Math.max(1, Math.ceil(desafioNumero(c.desafio)));

/** Los espacios que le quedan a una instancia de cada nivel (índice 0 = nivel 1). */
export function espaciosLibres(c: Criatura | undefined, i: Pick<Instancia, 'espaciosGastados'> | undefined): { nivel: number; max: number; quedan: number }[] {
  return (c?.lanzador?.espacios ?? []).map((max, k) => ({ nivel: k + 1, max, quedan: Math.max(0, max - (i?.espaciosGastados?.[k] ?? 0)) })).filter((x) => x.max > 0);
}

// ── Ataques ────────────────────────────────────────────────────────

/** El bono de ataque de un ataque estructurado: mod + competencia + bono. */
export function bonoAtaque(c: Criatura, a: Pick<AtaqueCriatura, 'tirada'>): number | undefined {
  const t = a.tirada;
  if (!t) return undefined;
  return modParte(c, t.car) + (t.competente ? competenciaDe(c) : 0) + (t.bono ?? 0);
}

/** «2d6+3», «1d6», «5»: la fórmula de una parte con su modificador ya sumado. */
export function formulaParte(c: Criatura, p: ParteDanoCriatura): string {
  const fijo = modParte(c, p.car) + (p.bono ?? 0);
  const dados = p.cantidad > 0 && p.caras > 0 ? `${p.cantidad}d${p.caras}` : '';
  if (!dados) return String(Math.max(0, fijo));
  return fijo ? `${dados}${fijo > 0 ? '+' : '-'}${Math.abs(fijo)}` : dados;
}

/** La media de una parte, como la ponen los bloques del manual: «10 (2d6 + 3)». */
export function mediaParte(c: Criatura, p: ParteDanoCriatura): number {
  const fijo = modParte(c, p.car) + (p.bono ?? 0);
  return Math.max(0, Math.floor(p.cantidad * (p.caras + 1) / 2) + fijo);
}

/** Lo menos y lo más que hace una lista de partes (para la ficha informativa: «5~15»). */
export function rangoPartes(c: Criatura, ps: ParteDanoCriatura[]): { min: number; max: number } {
  return ps.reduce((r, p) => {
    const fijo = modParte(c, p.car) + (p.bono ?? 0);
    return { min: r.min + Math.max(0, p.cantidad + fijo), max: r.max + Math.max(0, p.cantidad * p.caras + fijo) };
  }, { min: 0, max: 0 });
}

/** La CD de una salvación de criatura (la fija o 8 + competencia + mod). */
export function cdSalvacion(c: Criatura, s: SalvacionCriatura): number {
  if (s.cd != null) return s.cd;
  if (s.cdDe === 'magia') return cdConjurosCriatura(c) ?? 8 + competenciaDe(c);
  return 8 + competenciaDe(c) + (s.cdDe ? modDe(c, s.cdDe) : 0);
}

/** Un ataque nuevo cuerpo a cuerpo con su característica y competencia, como los del manual. */
export const ataqueNuevo = (): AtaqueCriatura => ({
  tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true },
  alcancePies: 5, objetivos: 1,
  danos: [{ cantidad: 1, caras: 6, car: 'fue', tipo: 'contundente' }],
});

/** «Ataque cuerpo a cuerpo con arma: +6, alcance 5 pies, un objetivo»: la línea del bloque. */
export function lineaAtaque(c: Criatura, a: AtaqueCriatura): string {
  const t = a.tirada;
  const partes: string[] = [];
  if (t) {
    const clase = `${t.alcance === 'cac' ? 'cuerpo a cuerpo' : 'a distancia'} con ${t.clase === 'arma' ? 'arma' : 'conjuro'}`;
    partes.push(`Ataque ${clase}: ${signo(bonoAtaque(c, a)!)}`);
  }
  if (!t || t.alcance === 'cac') partes.push(`alcance ${a.alcancePies ?? 5} pies`);
  if (a.rango) partes.push(`alcance ${a.rango.normal}${a.rango.largo ? `/${a.rango.largo}` : ''} pies`);
  if (a.area) partes.push(a.area);
  const n = a.objetivos ?? 1;
  partes.push(n === 0 ? 'todos los del área' : n === 1 ? 'un objetivo' : `${n} objetivos`);
  return partes.join(', ');
}

/** «10 (2d6 + 3) cortante más 3 (1d6) frío». */
export function lineaDanos(c: Criatura, ps: ParteDanoCriatura[]): string {
  return ps.map((p) => `${mediaParte(c, p)} (${formulaParte(c, p).replace(/([+-])/, ' $1 ')})${p.tipo ? ` ${nombreDano(p.tipo)}` : ''}`).join(' más ');
}

// ── Coste en la economía de acción ─────────────────────────────────

/** Lo que gasta usarla: el suyo, o el que dice su tipo (y su coste en texto, «acción adicional»). */
export function gastoDe(h: Pick<HabilidadCriatura, 'gasto' | 'tipo' | 'coste'>): GastoCriatura | null {
  if (h.gasto) return h.gasto;
  if (h.tipo === 'legendaria') return 'legendaria';
  if (h.tipo === 'reaccion') return 'reaccion';
  if (h.tipo === 'accion') return /adicional|bonus/i.test(h.coste ?? '') ? 'adicional' : 'accion';
  return null;
}

/** Cuántas acciones legendarias cuesta («Cuesta 2 acciones» en el texto de antes). */
export function costeLegendario(h: Pick<HabilidadCriatura, 'gastoLegendario' | 'coste' | 'nombre'>): number {
  if (h.gastoLegendario) return Math.max(1, Math.floor(h.gastoLegendario));
  const m = `${h.coste ?? ''} ${h.nombre ?? ''}`.match(/(?:cuesta|costs)\s*(\d+)/i);
  return m ? Math.max(1, Number(m[1])) : 1;
}

/** «The dragon can't take this action again until the start of its next turn»: una vez por ronda. */
export const unaVezPorRonda = (h: Pick<HabilidadCriatura, 'descripcion'>) => /can(?:'|’)t take this action again until the start of its next turn/i.test(h.descripcion ?? '');

/** Los conjuros que nombra un texto («Dimension Door or Hypnotic Pattern», «Command (level 2 version)»), con su nivel si lo dice. */
export function conjurosNombrados(texto: string): { nombre: string; nivel?: number }[] {
  const m = texto.match(/\b(?:uses Spellcasting to cast|casts) ([A-Z].*?)(?:\.|, (?:using|requiring|and it)|$)/);
  if (!m) return [];
  return m[1].split(/,? or |, /).map((x) => {
    const nivel = x.match(/\(level (\d) version\)/i)?.[1];
    return { nombre: x.replace(/\s*\([^)]*\)/g, '').replace(/ on itself$/, '').replace(/^the | spell$/g, '').trim(), ...(nivel ? { nivel: Number(nivel) } : {}) };
  }).filter((x) => x.nombre);
}

export const NOMBRE_GASTO: Record<GastoCriatura, string> = {
  accion: 'Acción', adicional: 'Acción adicional', reaccion: 'Reacción', legendaria: 'Acción legendaria', libre: 'Sin coste',
};

/** Cuántas tiene de cada en su turno (lo apuntado, o 1) y legendarias por ronda (lo apuntado, o 3 si tiene alguna). */
export function recursosDe(c?: Criatura): { acciones: number; adicionales: number; reacciones: number; legendarias: number } {
  const r = c?.recursos ?? {};
  const tieneLeg = !!c?.habilidades.some((h) => h.tipo === 'legendaria');
  return {
    acciones: r.acciones ?? 1, adicionales: r.adicionales ?? 1, reacciones: r.reacciones ?? 1,
    legendarias: r.legendarias ?? (tieneLeg ? 3 : 0),
  };
}

// ── Pasivas ────────────────────────────────────────────────────────

/** Una pasiva que solo se lee, que hace efecto sola o que se enciende a mano. */
export const automatizacionDe = (h: Pick<HabilidadCriatura, 'automatizacion' | 'modificadores' | 'disparos'>) =>
  h.automatizacion ?? (h.modificadores?.length || h.disparos?.length ? 'auto' : 'texto');

/** El id del efecto con el que una pasiva manual se enciende en una instancia. */
export const idPasiva = (h: Pick<HabilidadCriatura, 'id'>) => `pasiva-${h.id}`;

/** ¿Está encendida esa pasiva manual en esa instancia? */
export const pasivaEncendida = (i: Pick<Instancia, 'efectos'> | undefined, h: Pick<HabilidadCriatura, 'id'>) => !!i?.efectos?.some((x) => x.id === idPasiva(h));

/** El efecto que pone encender una pasiva manual: sus modificadores, hasta que se apague. */
export function efectoDePasiva(h: HabilidadCriatura): Omit<EfectoTemporal, 'id'> {
  return {
    nombre: h.nombre || 'Pasiva', modificadores: h.modificadores?.length ? h.modificadores : [{ objetivo: 'nota', texto: h.descripcion?.slice(0, 120) || 'Activa' }],
    duracion: { tipo: 'indefinida' }, ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}), origen: 'Pasiva',
  };
}

/** Los modificadores de sus pasivas que hacen efecto solas (las manuales van como efecto en cada instancia). */
export function modsPasivas(c?: Criatura): ModActivo[] {
  return (c?.habilidades ?? []).filter((h) => h.tipo === 'rasgo' && automatizacionDe(h) === 'auto')
    .flatMap((h) => (h.modificadores ?? []).map((m) => ({ ...m, origen: h.nombre || 'Pasiva', objetoId: `habilidad:${h.id}` })));
}

/** «A creature that touches the azer or hits it with a melee attack while within 5 feet of it takes 5 (1d10) fire damage». La que solo vale en una de sus formas («Fire Form Only») se queda a mano. */
function quemaAlGolpear(h: Pick<HabilidadCriatura, 'nombre' | 'descripcion'>): DisparoPasiva[] {
  const m = / only\)/i.test(h.nombre ?? '') ? null : /\bhits (?:it|the [\w ]+?) with a melee attack\b([^.]*?) takes (?:\d+ \()?(\d+d\d+(?: ?\+ ?\d+)?)\)? (\w+) damage/i.exec(h.descripcion ?? '');
  return m ? [{ cuando: 'al-recibir-dano', formula: m[2].replace(/ /g, ''), tipo: nombreDano(tipoDePalabra(m[3]) ?? m[3]), ...(/within 5 feet/i.test(m[1]) ? { pies: 5 } : {}) }] : [];
}

/** Los disparos de sus pasivas automáticas en un momento («al impactar»…). */
export function disparosDe(c: Criatura | undefined, cuando: NonNullable<HabilidadCriatura['disparos']>[number]['cuando']) {
  // Las de los libros que queman a quien las golpea lo dicen solo en su texto; lo configurado a mano manda
  if (cuando === 'al-recibir-dano') {
    return (c?.habilidades ?? []).filter((h) => h.tipo === 'rasgo').flatMap((h) => {
      const suyos = automatizacionDe(h) === 'auto' ? (h.disparos ?? []).filter((d) => d.cuando === cuando) : [];
      return (h.disparos?.length ? suyos : quemaAlGolpear(h)).map((d) => ({ ...d, nombre: h.nombre || 'Pasiva', habilidadId: h.id }));
    });
  }
  return (c?.habilidades ?? []).filter((h) => h.tipo === 'rasgo' && automatizacionDe(h) === 'auto')
    .flatMap((h) => (h.disparos ?? []).filter((d) => d.cuando === cuando).map((d) => ({ ...d, nombre: h.nombre || 'Pasiva', habilidadId: h.id })));
}

// ── Defensas: el texto de siempre, con selectores ──────────────────

/** Una línea de defensa con selector y las excepciones de daño mágico o plateado. */
export interface DefensaTipo { tipo: string; noMagico?: boolean; noPlateado?: boolean }

/** La clave sin tildes de un tipo de daño («frío» → «frio»), como la usa actor.ts. */
export const claveDano = (t: string) => norm(t);

const INGLES: Record<string, string> = {
  acid: 'acido', bludgeoning: 'contundente', slashing: 'cortante', piercing: 'perforante', fire: 'fuego', cold: 'frio', lightning: 'relampago',
  thunder: 'trueno', poison: 'veneno', necrotic: 'necrotico', radiant: 'radiante', psychic: 'psiquico', force: 'fuerza', rayo: 'relampago',
};
const CLAVES = TIPOS_DANO.map(claveDano);
/** El nombre con tildes de un tipo («frio» → «frío»). */
export const nombreDano = (clave: string) => TIPOS_DANO[CLAVES.indexOf(claveDano(clave))] ?? clave;

/**
 * Comas y conjunciones («y», «o», «and», «or») sueltas. Los límites miran letras Unicode, no `\b`: con `\b` la «o»
 * final de «frío» (tras la «í») contaba como la conjunción «o» y «frío» no se reconocía.
 */
const CONJUNCIONES = /,|(?<!\p{L})(?:y|and|o|or)(?!\p{L})/iu;
/** Lo que va delante del tipo en una frase («inmune al frío», «resistente al daño de fuego», «immune to cold»). */
const RELLENO = /^(?:(?:inmunes?|inmunidad|resistentes?|resistencia|vulnerables?|vulnerabilidad|immune|resistant|vulnerable|to|al?|el|del?|da[nñ]o|damage)(?!\p{L})\s*)+/iu;

/** El tipo de daño que nombra una palabra (en español o en inglés), en su clave, o null. */
function tipoDePalabra(p: string): string | null {
  const n = claveDano(p);
  const k = CLAVES.find((x) => n.startsWith(x)) ?? Object.entries(INGLES).find(([en]) => n.startsWith(en))?.[1];
  return k ?? null;
}

/**
 * Lee un texto de defensas («fuego, frío; contundente, perforante y cortante de ataques no mágicos», o el inglés de
 * 5etools) a tipos con selector; lo que no se entiende queda en `otras`, tal cual.
 */
export function leerDefensas(texto?: string): { tipos: DefensaTipo[]; otras: string[] } {
  const tipos: DefensaTipo[] = [];
  const otras: string[] = [];
  for (const trozo of (texto ?? '').split(';').map((x) => x.trim()).filter(Boolean)) {
    const n = norm(trozo);
    const noMagico = /non.?magical|no magico/.test(n);
    const noPlateado = /aren['’]?t silvered|are not silvered|not silvered|no platead[oa]s?|no sean platead[oa]s?|no esten platead[oa]s?/.test(n);
    const limpio = trozo.replace(/\b(from|de)\s+(ataques\s+)?(nonmagical|non-magical|no m[aá]gicos?)\b.*$/i, '').replace(/\bthat aren't .*$/i, '');
    const palabras = limpio.split(CONJUNCIONES).map((x) => x.trim().replace(RELLENO, '').trim()).filter(Boolean);
    const reconocidas = palabras.map(tipoDePalabra);
    if (palabras.length && reconocidas.every(Boolean)) {
      for (const t of reconocidas as string[]) if (!tipos.some((x) => x.tipo === t && !!x.noMagico === noMagico && !!x.noPlateado === noPlateado)) tipos.push({ tipo: t, ...(noMagico ? { noMagico: true } : {}), ...(noPlateado ? { noPlateado: true } : {}) });
    } else otras.push(trozo);
  }
  return { tipos, otras };
}

/**
 * El texto de siempre a partir de los selectores: «fuego; frío; contundente de ataques no mágicos». Un tipo por línea
 * (separadas por «;»), así actor.ts los lee uno a uno y lo no mágico solo cubre su línea.
 */
export function escribirDefensas(tipos: DefensaTipo[], otras: string[] = []): string {
  return [...tipos.map((t) => `${nombreDano(t.tipo)}${t.noMagico || t.noPlateado ? ` de ataques${t.noMagico ? ' no mágicos' : ''}${t.noPlateado ? ' que no sean plateados' : ''}` : ''}`), ...otras.map((x) => x.trim()).filter(Boolean)].join('; ');
}

/** Las defensas de la ficha que los jugadores pueden ver sobre el token (nunca las vulnerabilidades). */
export function defensasPublicas(c: Criatura): NonNullable<Instancia['defensasVistas']> {
  const r = leerDefensas(c.resistencias), i = leerDefensas(c.inmunidades);
  const linea = (d: DefensaTipo) => `${nombreDano(d.tipo)}${d.noMagico || d.noPlateado ? ` (${[d.noMagico ? 'no mágico' : '', d.noPlateado ? 'salvo plata' : ''].filter(Boolean).join('; ')})` : ''}`;
  const resistencias = [...r.tipos.map(linea), ...r.otras];
  const inmunidades = [...i.tipos.map(linea), ...i.otras];
  const condiciones = c.inmuneCondiciones ?? [];
  return { ...(resistencias.length ? { resistencias } : {}), ...(inmunidades.length ? { inmunidades } : {}), ...(condiciones.length ? { condiciones } : {}) };
}

/** ¿Tiene algo de la ficha estructurada? (para decidir qué editor y qué ficha se abren). */
export const tieneFicha = (c: Criatura) => !!(c.salvacionesFicha || c.habilidadesFicha || c.recursos || c.lanzador || c.inmuneCondiciones
  || c.habilidades.some((h) => h.ataque || h.gasto || h.modificadores?.length || h.disparos?.length));

// ── Lo que ven los jugadores ───────────────────────────────────────

/**
 * Pone en cada instancia la copia pública de sus defensas (`defensasVistas`), si la regla de la mesa las deja a la
 * vista; si no, la quita. Los jugadores no reciben la plantilla del Máster: es lo único que les llega. Las
 * vulnerabilidades no van nunca. Puro: lo llaman los reductores al meter criaturas, al editar una y al cambiar la regla.
 */
export function sincronizarDefensas(e: Estado, soloCriatura?: string): Estado {
  if (!e.instancias?.length) return e;
  const visibles = reglasMesaDe(e).defensasMonstruos === 'visibles';
  let cambia = false;
  const instancias = e.instancias.map((i0) => {
    if (soloCriatura && i0.criaturaId !== soloCriatura) return i0;
    const c = plantillaPropia(e, i0) && plantillaDe(e, i0);
    // El tamaño, siempre (no es un secreto: se ve en el mapa); los jugadores lo necesitan para medir el alcance
    const i = c ? conTamanoVisto(i0, c) : i0;
    if (i !== i0) cambia = true;
    // Sin su plantilla (un jugador no la recibe) se queda como está: solo el Máster la pone al día
    if (visibles && !c) return i;
    const nuevas = visibles && c ? defensasPublicas(c) : {};
    const hay = Object.keys(nuevas).length > 0;
    if (JSON.stringify(i.defensasVistas ?? {}) === JSON.stringify(nuevas)) return i;
    cambia = true;
    const { defensasVistas: _d, ...resto } = i;
    return hay ? { ...resto, defensasVistas: nuevas } : resto;
  });
  return cambia ? { ...e, instancias } : e;
}

/** La instancia con el tamaño de su plantilla a la vista (`tamanoVisto`) si no es mediana; sin él si lo es. */
function conTamanoVisto(i: Instancia, c: Criatura): Instancia {
  const t = tamanoDe(c.tamano);
  const visto = t && t !== 'mediano' ? c.tamano : undefined;
  if (i.tamanoVisto === visto) return i;
  const { tamanoVisto: _t, ...resto } = i;
  return visto ? { ...resto, tamanoVisto: visto } : resto;
}
