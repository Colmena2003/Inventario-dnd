// Las reacciones que restan daño a un golpe que espera (ventanaRespuesta.ts), propio o de un aliado: Interception, Spirit
// Shield, Protective Field, Projected Ward, Aura of the Guardian… Es una tabla leída del compendio en las dos ediciones: a
// quién alcanza, a cuántos pies, qué hace y qué pide. Lo que gasta (sus usos, un dado de superioridad o psiónico) sale de la
// receta del rasgo (rasgosAuto.ts); los dados los tira quien responde, en su navegador.
// Las que cambian la tirada en vez del daño (Protección, Destello protector, Defensa gloriosa) son atajos: atajosTirada.ts.

import { sinRazaSeparada } from './usosRaza';
import { actorDe, ajustarDano, tipoDano } from './actor';
import { piesEntre } from './apuntar';
import type { GastoAtajo, UsoAtajo } from './atajosTirada';
import { agotadoRecurso } from './economia';
import { edicionPj, type Edicion } from './ediciones';
import { espaciosDeObjetos } from './conjurosObjeto';
import { escenaDe } from './escenas';
import { fichaDeActor } from './fichas';
import { guardaDados, pvGuarda } from './guardas';
import { hoja, type Hoja } from './hoja';
import { superioridad } from './mejorasAtaque';
import { recetaDe } from './rasgosAuto';
import { espacioPara } from './reacciones';
import { FURIA, primerNombre } from './reglas';
import { norm } from './texto';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import type { DetalleGolpe, ParteGolpe } from './ventanaRespuesta';

export type IdProteccion =
  | 'espiritus' | 'intercepcion' | 'tentaculo' | 'campo-psi' | 'parada' | 'amortiguar' | 'umbral' | 'aura-guardian' | 'lealtad' | 'enganosas' | 'reprension'
  | 'cancion' | 'espectral' | 'cazador' | 'enjambre' | 'nubes' | 'dragon' | 'calma' | 'tunica' | 'deflectar' | 'proyectada' | 'ilusoria' | 'bastion' | 'vigilante' | 'dolor' | 'vitalidad' | 'nube';

/** Qué le hace al golpe. `asume`: lo recibe quien protege. `guarda`: lo para su Arcane Ward. */
type Hace = 'resta' | 'mitad' | 'resistencia' | 'asume' | 'guarda' | 'falla';

interface Ctx { e: Estado; p: Personaje; h: HabilidadPj; ed: Edicion; hj: Hoja; nivel: (clase: RegExp) => number }
interface Def {
  id: IdProteccion;
  nombre: RegExp;
  ed?: Edicion;
  /** A quién puede proteger y a cuántos pies (solo se mira si los dos están en el mapa). */
  a: 'mi' | 'aliado' | 'todos';
  pies?: number;
  hace: Hace;
  /** Lo que resta: los dados que se tiran y lo fijo. */
  resta?: (x: Ctx) => { dados: string; fijo: number; minimo?: number } | null;
  /** Solo contra un ataque que impacta; `cac`, solo cuerpo a cuerpo. */
  ataque?: true | 'cac';
  /** Solo estos tipos de daño. */
  tipos?: string[];
  /** Gasta un espacio de conjuro (el más bajo que le quede). */
  espacio?: true;
  /** Lo que hace falta además de tener el rasgo. */
  si?: (x: Ctx, d: DetalleGolpe) => boolean;
}

const tipos = (...l: string[]) => l.map((t) => tipoDano(t)!);
const ELEMENTOS = tipos('ácido', 'frío', 'fuego', 'relámpago', 'trueno');
const conEfecto = (p: Personaje, re: RegExp) => !!p.efectos?.some((x) => re.test(norm(x.nombre)));
/** Los dados que ya dice su receta («1d8+3», Reduce el daño): el campo psiónico, el escudo de espíritus. */
const deReceta = (x: Ctx) => {
  const m = recetaDe(x.e, x.p, x.h)?.opciones?.find((o) => o.etiqueta === 'Reduce el daño')?.dados?.match(/^(\d+d\d+)([+-]\d+)?$/);
  return m ? { dados: m[1], fijo: Number(m[2] ?? 0), minimo: 1 } : null;
};
const enMano = ({ e, p }: Ctx) => e.objetos.some((o) => o.propietario.tipo === 'personaje' && o.propietario.id === p.id && !!o.equipadoEn && (!!o.dado || o.tipo === 'escudo'));

const TABLA: Def[] = [
  { id: 'espiritus', nombre: /^spirit shield$/, a: 'aliado', pies: 30, hace: 'resta', resta: deReceta, si: ({ p }) => p.efectos?.some((x) => x.nombre === FURIA) ?? false },
  { id: 'intercepcion', nombre: /^(?:interception|intercepcion)$/, a: 'aliado', pies: 5, hace: 'resta', ataque: true, resta: ({ hj }) => ({ dados: '1d10', fijo: hj.competencia.total }), si: enMano },
  // «While within 10 feet of the tentacle»: la app no sabe dónde está el tentáculo, así que no mira la distancia
  { id: 'tentaculo', nombre: /^guardian coil$/, a: 'todos', hace: 'resta', resta: ({ nivel }) => ({ dados: nivel(/^(?:brujo|warlock)$/) >= 10 ? '2d8' : '1d8', fijo: 0 }) },
  { id: 'campo-psi', nombre: /^(?:psionic power|protective field)$/, a: 'todos', pies: 30, hace: 'resta', resta: deReceta },
  // [2014] + DES; [2024] + FUE o DES, la que se elija: la mayor
  { id: 'parada', nombre: /^(?:parry|parada)$/, a: 'mi', hace: 'resta', ataque: 'cac', resta: ({ hj, ed, nivel }) => ({ dados: `1d${dadoSuperioridad(nivel(/^(?:guerrero|fighter)$/))}`, fijo: ed === '2024' ? Math.max(hj.mod.fue, hj.mod.des) : hj.mod.des }) },
  { id: 'amortiguar', nombre: /^dampen elements$/, a: 'todos', pies: 30, hace: 'resistencia', tipos: ELEMENTOS },
  { id: 'umbral', nombre: /^sentinel at death's door$/, ed: '2024', a: 'todos', pies: 60, hace: 'mitad', ataque: true, si: ({ e, p }, d) => d.actorId === p.id || ensangrentado(e, d.actorId) },
  { id: 'aura-guardian', nombre: /^aura of the guardian$/, a: 'aliado', pies: 10, hace: 'asume' },
  { id: 'lealtad', nombre: /^divine allegiance$/, a: 'aliado', pies: 5, hace: 'asume' },
  // Mark of Sentinel (la raza de 2014 y la dote de 2024): cambia de sitio con él y el ataque le da a quien protege
  { id: 'vigilante', nombre: /^(?:vigilant guardian|mark of sentinel)$/, a: 'aliado', pies: 5, hace: 'asume', ataque: true },
  { id: 'dolor', nombre: /^delicious pain$/, a: 'mi', hace: 'resistencia', tipos: tipos('contundente', 'perforante', 'cortante') },
  { id: 'vitalidad', nombre: /^vampire hunter$/, a: 'mi', hace: 'resta', tipos: tipos('necrótico'), resta: ({ hj }) => ({ dados: `${hj.competencia.total}d6`, fijo: 0 }) },
  { id: 'enganosas', nombre: /^beguiling defenses$/, ed: '2024', a: 'mi', hace: 'mitad', ataque: true },
  { id: 'reprension', nombre: /^elemental rebuke$/, ed: '2024', a: 'mi', hace: 'mitad', ataque: true },
  { id: 'cancion', nombre: /^song of defense$/, a: 'mi', hace: 'resta', espacio: true, si: ({ p }) => conEfecto(p, /^canto de la hoja$/) },
  { id: 'espectral', nombre: /^spectral defense$/, a: 'mi', hace: 'resistencia', ataque: true },
  { id: 'cazador', nombre: /^superior hunter's defense$/, ed: '2024', a: 'mi', hace: 'resistencia' },
  { id: 'enjambre', nombre: /^swarming dispersal$/, a: 'mi', hace: 'resistencia' },
  { id: 'nubes', nombre: /^guile of the cloud giant$/, a: 'mi', hace: 'resistencia', ataque: true },
  { id: 'dragon', nombre: /^gift of the chromatic dragon$/, a: 'mi', hace: 'resistencia', tipos: tipos('ácido', 'frío', 'fuego', 'relámpago', 'veneno') },
  { id: 'calma', nombre: /^righteous heritor$/, a: 'todos', pies: 30, hace: 'resta', resta: deReceta },
  { id: 'tunica', nombre: /^adept of the white robes$/, a: 'todos', pies: 30, hace: 'resta', espacio: true, resta: ({ hj }) => ({ dados: 'd6', fijo: hj.conjuros ? hj.mod[hj.conjuros.car] : 0 }) },
  { id: 'deflectar', nombre: /^body of the astral self$/, a: 'mi', hace: 'resta', tipos: [...ELEMENTOS, ...tipos('fuerza')], resta: ({ hj }) => ({ dados: '1d10', fijo: hj.mod.sab, minimo: 1 }) },
  { id: 'proyectada', nombre: /^projected ward$/, a: 'aliado', pies: 30, hace: 'guarda', si: ({ p }) => pvGuarda(p) > 0 },
  { id: 'ilusoria', nombre: /^illusory self$/, a: 'mi', hace: 'falla', ataque: true },
  // [TCE] «The chosen creature becomes the target of the attack, using the same roll»: a quien protege no le da; el otro, a mano
  { id: 'nube', nombre: /^cloud rune$/, a: 'todos', pies: 30, hace: 'falla', ataque: true },
];

/** El dado de superioridad: d8, d10 al 10 y d12 al 18. */
const dadoSuperioridad = (nivel: number) => (nivel >= 18 ? 12 : nivel >= 10 ? 10 : 8);
const ensangrentado = (e: Estado, id: string) => { const a = actorDe(e, id); return !!a && a.pvActual <= a.pvMax / 2; };

/** Una protección que ese personaje puede usar ahora en el golpe a `sobre`. */
export interface Proteccion {
  id: IdProteccion;
  nombre: string;
  /** A quién protege. */
  sobre: string;
  hace: Hace;
  /** Lo que se tira y se suma, si resta: «2d6», 3. */
  dados?: string;
  fijo?: number;
  minimo?: number;
  uso: UsoAtajo;
  /** El espacio que gasta. */
  espacio?: { nivel: number; pacto?: boolean };
  /** Los tipos de daño que toca (sin ellos, todos). */
  tipos?: string[];
  soloImpacto?: true;
  /** Los dados del Bastion of Law que gasta. */
  bastion?: number;
}

/** El rasgo de la tabla que es esa habilidad, en esa edición (para la lista de preferencias). */
export const proteccionDeRasgo = (h: Pick<HabilidadPj, 'nombre' | 'conjuro'>, ed: Edicion): IdProteccion | undefined =>
  (h.conjuro ? undefined : TABLA.find((d) => (!d.ed || d.ed === ed) && d.nombre.test(norm(h.nombre)))?.id);

/** Qué hace, en una línea: «Resta daño a un aliado a 5 pies». */
export function textoProteccion(id: IdProteccion, ed: Edicion): string {
  const d = TABLA.find((x) => x.id === id && (!x.ed || x.ed === ed));
  if (!d) return '';
  const que = { resta: 'Resta daño', mitad: 'La mitad del daño', resistencia: 'Resistencia al daño', asume: 'Recibes tú su daño', guarda: 'Tu escudo para el daño', falla: 'El ataque falla' }[d.hace];
  const quien = d.a === 'mi' ? 'cuando te golpean' : `${d.a === 'todos' ? 'a ti o a otro' : d.hace === 'asume' ? 'en lugar de un aliado' : 'a un aliado'}${d.pies ? ` a ${d.pies} pies` : ''}`;
  return `${que} ${quien}${d.espacio ? '. Gasta tu espacio más bajo' : ''}`;
}

/** Lo que gasta un rasgo, según su receta; null si no le queda. */
export function gastoDeRasgo(e: Estado, p: Personaje, h: HabilidadPj): GastoAtajo[] | null {
  // Una maniobra (Parry, Riposte) gasta un dado de superioridad, no usos suyos
  const sup = /^(?:parry|parada|riposte|contraataque|estocada de respuesta)$/.test(norm(h.nombre)) && superioridad(p);
  if (sup) return (sup.h.usos ?? sup.max) > 0 ? [{ tipo: 'usos', habilidadId: sup.h.id, max: sup.max }] : null;
  const r = recetaDe(e, p, h);
  if (r?.bloqueo) return null;
  if (r?.paga) return r.paga.quedan >= r.paga.coste ? [{ tipo: 'usos', habilidadId: r.paga.habilidadId, max: r.paga.max, n: r.paga.coste }] : null;
  const max = h.usosMax ?? r?.usos?.max;
  if (r?.sinUso || max == null) return [];
  return (h.usos ?? max) > 0 ? [{ tipo: 'usos', habilidadId: h.id, max }] : null;
}

/** A cuántos pies están en el mapa; undefined si alguno no tiene ficha en esa escena. */
export function piesActores(e: Estado, a: string, b: string): number | undefined {
  const escenaId = escenaDe(e, a)?.id ?? e.mesa?.activa;
  const fa = escenaId ? fichaDeActor(e, escenaId, a) : undefined, fb = escenaId ? fichaDeActor(e, escenaId, b) : undefined;
  return fa && fb ? piesEntre(e, fa, fb) : undefined;
}

const recibe = (d: DetalleGolpe) => (d.impacta ? d.impacto.reduce((s, p) => s + p.n, 0) : 0) + d.otro.reduce((s, p) => s + p.n, 0);

/** Las protecciones que ese personaje puede usar ahora mismo contra este golpe, propio o de un aliado. */
export function proteccionesDe(e: Estado, personajeId: string, d: DetalleGolpe): Proteccion[] {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || p.pvActual <= 0 || !e.personajes.some((x) => x.id === d.actorId) || recibe(d) <= 0) return [];
  const mia = d.actorId === p.id;
  const r: Proteccion[] = [];
  // [5e] Bastion of Law: lo gasta quien lo lleva y no cuesta reacción
  const b = mia ? guardaDados(p) : undefined;
  if (b) for (let n = 1; n <= b.guarda.dados; n++) r.push({ id: 'bastion', nombre: 'Bastion of Law', sobre: p.id, hace: 'resta', dados: `${n}d${b.guarda.caras}`, fijo: 0, uso: { personajeId: p.id, gastos: [] }, bastion: n });
  if (agotadoRecurso(e, p.id, 'reaccion')) return r;
  const ed = edicionPj(e, p);
  let hj: Hoja | undefined;
  const golpe = d.impacta && !!d.ataque && d.impacto.some((x) => x.n > 0);
  for (const h of sinRazaSeparada(p.habilidades ?? [])) {
    const id = proteccionDeRasgo(h, ed);
    const def = id && TABLA.find((x) => x.id === id)!;
    if (!def || (def.a === 'mi' && !mia) || (def.a === 'aliado' && mia) || r.some((x) => x.id === def.id)) continue;
    if (def.ataque && (!golpe || (def.ataque === 'cac' && d.ataque!.distancia))) continue;
    const x: Ctx = { e, p, h, ed, get hj() { return (hj ??= hoja(e, p)); }, nivel: (re) => p.clases.reduce((n, c) => (re.test(norm(c.clase)) ? n + c.nivel : n), 0) };
    // El cuerpo astral desvía desde el nivel 11, que es cuando da el rasgo; en 2014 el poder psiónico trae el campo dentro
    if (def.si && !def.si(x, d)) continue;
    const pies = !mia && def.pies ? piesActores(e, p.id, d.actorId) : undefined;
    if (pies !== undefined && pies > def.pies!) continue;
    const gastos = gastoDeRasgo(e, p, h);
    if (!gastos) continue;
    let espacio: Proteccion['espacio'];
    if (def.espacio) {
      const s = espacioPara(p, 1, espaciosDeObjetos(e, p), ed);
      if (!s) continue;
      espacio = s;
    }
    const q = def.id === 'cancion' ? { dados: undefined, fijo: 5 * espacio!.nivel } : def.resta?.(x);
    if (def.hace === 'resta' && !q) continue;
    const pr: Proteccion = {
      id: def.id, nombre: h.nombre, sobre: d.actorId, hace: def.hace, uso: { personajeId: p.id, gastos, reaccion: true },
      ...(q ? { ...(q.dados ? { dados: def.id === 'tunica' ? `${espacio!.nivel}d6` : q.dados } : {}), fijo: q.fijo, ...('minimo' in q && q.minimo ? { minimo: q.minimo } : {}) } : {}),
      ...(espacio ? { espacio } : {}), ...(def.tipos ? { tipos: def.tipos } : {}), ...(def.ataque ? { soloImpacto: true as const } : {}),
    };
    // Solo si cambia algo: no se ofrece la resistencia a lo que ya resiste
    if (recibe(conProteccion(e, d, pr, 1)) >= recibe(d)) continue;
    r.push(pr);
  }
  return r;
}

const suma = (l: readonly ParteGolpe[]) => l.reduce((s, p) => s + p.n, 0);
const toca = (pr: Proteccion, p: ParteGolpe) => !pr.tipos || (!!p.tipo && pr.tipos.includes(tipoDano(p.tipo)!));

/** Quita `n` de unas partes (solo de las que toca) y dice lo que sobra. */
function quitar(l: ParteGolpe[], n: number, pr: Proteccion): { partes: ParteGolpe[]; sobra: number } {
  let sobra = Math.max(0, n);
  const partes = l.map((p) => {
    if (!toca(pr, p)) return p;
    const q = Math.min(p.n, sobra);
    sobra -= q;
    return { ...p, n: p.n - q };
  });
  return { partes, sobra };
}

/** El golpe con esa protección; `valor`, lo que resta (los dados ya tirados, o lo que para el escudo). Puro. */
export function conProteccion(e: Estado, d: DetalleGolpe, pr: Proteccion, valor = 0): DetalleGolpe {
  const { impacta } = d;
  switch (pr.hace) {
    case 'falla': return { ...d, impacta: false };
    case 'asume': return { ...d, impacto: d.impacto.map((p) => ({ ...p, n: 0 })), otro: d.otro.map((p) => ({ ...p, n: 0 })) };
    // [5e] La mitad del daño del ataque, redondeando hacia abajo sobre el total
    case 'mitad': return { ...d, impacto: quitar(d.impacto, Math.ceil(suma(d.impacto) / 2), pr).partes };
    case 'resistencia': {
      const a = actorDe(e, d.actorId);
      if (!a) return d;
      const bajar = (l: ParteGolpe[]) => l.map((p) => (p.n > 0 && p.tipo && toca(pr, p) ? { ...p, n: Math.min(p.n, ajustarDano({ ...a, resistencias: [...a.resistencias, p.tipo] }, p.base, p.tipo, p.magico, p.plateada).dano) } : p));
      return { ...d, impacto: bajar(d.impacto), ...(pr.soloImpacto ? {} : { otro: bajar(d.otro) }) };
    }
    case 'resta': case 'guarda': {
      const x = impacta ? quitar(d.impacto, valor, pr) : { partes: d.impacto, sobra: valor };
      return { ...d, impacto: x.partes, ...(pr.soloImpacto ? {} : { otro: quitar(d.otro, x.sobra, pr).partes }) };
    }
  }
}

/** Lo que resta con esos dados ya tirados (el mínimo de cada rasgo). */
export const valorProteccion = (pr: Proteccion, tirado: number) => Math.max(pr.minimo ?? 0, tirado + (pr.fijo ?? 0));

/** Lo que haría, para su botón: «resta 1d10 +3», «9 en vez de 18». */
export function vistaProteccion(e: Estado, d: DetalleGolpe, pr: Proteccion): string {
  const de = d.actorId === pr.uso.personajeId ? '' : ` a ${primerNombre(actorDe(e, d.actorId)?.nombre ?? '')}`;
  const coste = pr.espacio ? ` · espacio ${pr.espacio.nivel}` : '';
  if (pr.hace === 'falla') return 'el golpe falla';
  if (pr.hace === 'asume') return `recibes tú sus ${recibe(d)}`;
  if (pr.hace === 'guarda') { const n = Math.min(recibe(d), pvGuarda(e.personajes.find((p) => p.id === pr.uso.personajeId))); return `tu escudo para ${n}${de}`; }
  if (pr.hace === 'resta') return `resta ${[pr.dados, pr.fijo ? String(pr.fijo) : ''].filter(Boolean).join(' + ')}${de}${coste}`;
  return `${recibe(conProteccion(e, d, pr))} en vez de ${recibe(d)}${de}`;
}
