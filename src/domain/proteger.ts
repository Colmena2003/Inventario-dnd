// Las reacciones que restan daño a un golpe que espera (ventanaRespuesta.ts), propio o de un aliado: Interception, Spirit
// Shield, Protective Field, Projected Ward, Aura of the Guardian… Es una tabla leída del compendio en las dos ediciones: a
// quién alcanza, a cuántos pies, qué hace y qué pide. Lo que gasta (sus usos, un dado de superioridad o psiónico) sale de la
// receta del rasgo (rasgosAuto.ts); los dados los tira quien responde, en su navegador.
// También las de los objetos mágicos que lleva puestos (`objeto` en la tabla): gastan los usos o las cargas del objeto.
// Aquí también lo que hace fallar el golpe, le quita el crítico o lo desvía a otro (desviar.ts).
// Las que cambian la tirada en vez del daño (Protección, Destello protector, Defensa gloriosa) son atajos: atajosTirada.ts.

import { sinRazaSeparada } from './usosRaza';
import { actorDe, ajustarDano, tipoDano } from './actor';
import { piesEntre } from './apuntar';
import { dadoBardo, type GastoAtajo, type UsoAtajo } from './atajosTirada';
import { conTurno } from './duracionTurno';
import { agotadoRecurso, enTurnoDeCombate } from './economia';
import { edicionPj, type Edicion } from './ediciones';
import { espaciosDeObjetos } from './conjurosObjeto';
import { escenaDe } from './escenas';
import { fichaDeActor } from './fichas';
import { guardaDados, pvGuarda } from './guardas';
import { deIdHabilidadObjeto, habilidadesDeObjetos } from './habilidadesObjeto';
import { hoja, type Hoja } from './hoja';
import { reservaSuperioridad } from './maniobras';
import { ESTE_TURNO, marcaUsado } from './piezasRasgo';
import { recetaDe } from './rasgosAuto';
import { espacioPara } from './reacciones';
import { clasesDeRegla, FURIA, primerNombre } from './reglas';
import { norm } from './texto';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import type { DetalleGolpe, ParteGolpe } from './ventanaRespuesta';

export type IdProteccion =
  | 'espiritus' | 'intercepcion' | 'tentaculo' | 'campo-psi' | 'parada' | 'amortiguar' | 'umbral' | 'aura-guardian' | 'lealtad' | 'enganosas' | 'reprension'
  | 'cancion' | 'espectral' | 'cazador' | 'enjambre' | 'nubes' | 'dragon' | 'calma' | 'tunica' | 'deflectar' | 'proyectada' | 'ilusoria' | 'bastion' | 'vigilante' | 'dolor' | 'vitalidad' | 'nube' | 'maleficios' | 'cortantes' | 'instintivo' | 'chispa' | 'vinculados' | 'vinculo'
  | 'proyectiles' | 'orbe' | 'emblema' | 'tatuaje' | 'sombra-tatuaje' | 'escapada' | 'atlas' | 'paria' | 'reflejo';

/** Qué le hace al golpe. `asume`: lo recibe quien protege. `guarda`: lo para su Arcane Ward. `normal`: le quita el crítico. `desvia`: va a otro. `inmune`: nada de ese tipo. */
type Hace = 'resta' | 'mitad' | 'resistencia' | 'inmune' | 'asume' | 'guarda' | 'falla' | 'normal' | 'desvia';

interface Ctx { e: Estado; p: Personaje; h: HabilidadPj; ed: Edicion; hj: Hoja; nivel: (clase: RegExp) => number }
interface Def {
  id: IdProteccion;
  nombre: RegExp;
  ed?: Edicion;
  /** A quién puede proteger y a cuántos pies (solo se mira si los dos están en el mapa). */
  a: 'mi' | 'aliado' | 'todos';
  pies?: number;
  /** Los pies se miden hasta quien ataca, no hasta el atacado. */
  alAtacante?: true;
  hace: Hace;
  /** Hay que sacar esto o más en el dado de `resta` para que haga lo suyo. */
  umbral?: number;
  /** No gasta usos, diga lo que diga su receta. */
  sinUso?: true;
  /** Ni la reacción: una vez por turno. */
  sinReaccion?: true;
  /** Lo que resta: los dados que se tiran y lo fijo. */
  resta?: (x: Ctx) => { dados: string; fijo: number; minimo?: number } | null;
  /** Solo contra un ataque que impacta; `cac`, solo cuerpo a cuerpo; `arma`, solo un arma a distancia. */
  ataque?: true | 'cac' | 'arma';
  /** Solo estos tipos de daño. */
  tipos?: string[];
  /** El tipo lo dice su texto: «When you take acid damage». */
  tipoDelTexto?: true;
  /** Es de un objeto mágico, no de la ficha. */
  objeto?: true;
  /** Cura la mitad del daño que quita. */
  cura?: true;
  /** Lo que queda a mano, para su botón. */
  aMano?: string;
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

/** ¿Lleva esa marca, puesta por ese personaje? (la maldición del Hexblade, el Voto de enemistad). */
export const tieneMarca = (e: Estado, actorId: string | undefined, nombre: string, de: string) =>
  !!actorId && !!actorDe(e, actorId)?.efectos.some((x) => x.nombre === nombre && x.lanzadorId === de);

/** Instinctive Charm: a quién va el golpe y la salvación de quien ataca vienen preparadas con él (desviar.ts). */
export const ENCANTO = /^(?:instinctive charm|encanto instintivo)$/;

const TABLA: Def[] = [
  { id: 'espiritus', nombre: /^spirit shield$/, a: 'aliado', pies: 30, hace: 'resta', resta: deReceta, si: ({ p }) => p.efectos?.some((x) => x.nombre === FURIA) ?? false },
  { id: 'intercepcion', nombre: /^(?:interception|intercepcion)$/, a: 'aliado', pies: 5, hace: 'resta', ataque: true, resta: ({ hj }) => ({ dados: '1d10', fijo: hj.competencia.total }), si: enMano },
  // «While within 10 feet of the tentacle»: la app no sabe dónde está el tentáculo, así que no mira la distancia
  { id: 'tentaculo', nombre: /^guardian coil$/, a: 'todos', hace: 'resta', resta: ({ nivel }) => ({ dados: nivel(/^(?:brujo|warlock)$/) >= 10 ? '2d8' : '1d8', fijo: 0 }) },
  { id: 'campo-psi', nombre: /^(?:psionic power|protective field)$/, a: 'todos', pies: 30, hace: 'resta', resta: deReceta },
  // [2014] + DES; [2024] + FUE o DES, la que se elija: la mayor
  { id: 'parada', nombre: /^(?:parry|parada)$/, a: 'mi', hace: 'resta', ataque: 'cac', resta: ({ hj, ed, p }) => ({ dados: reservaSuperioridad(p)?.dado ?? '1d8', fijo: ed === '2024' ? Math.max(hj.mod.fue, hj.mod.des) : hj.mod.des }) },
  { id: 'amortiguar', nombre: /^dampen elements$/, a: 'todos', pies: 30, hace: 'resistencia', tipos: ELEMENTOS },
  { id: 'umbral', nombre: /^sentinel at death's door$/, ed: '2024', a: 'todos', pies: 60, hace: 'mitad', ataque: true, si: ({ e, p }, d) => d.actorId === p.id || ensangrentado(e, d.actorId) },
  // [XGE] «turn that hit into a normal hit»: sin los dados del crítico, sea de quien sea el golpe
  { id: 'umbral', nombre: /^sentinel at death's door$/, ed: '2014', a: 'todos', pies: 30, hace: 'normal', ataque: true, si: (_, d) => !!d.normal },
  // [XGE] «If the target cursed by your Hexblade's Curse hits you… roll a d6. On a 4 or higher, the attack instead misses you»
  { id: 'maleficios', nombre: /^armor of hexes$/, a: 'mi', hace: 'falla', ataque: true, umbral: 4, resta: () => ({ dados: '1d6', fijo: 0 }), si: ({ e, p }, d) => tieneMarca(e, d.atacanteId, 'Maldición del filo', p.id) },
  // Su mitad sobre la tirada de ataque es un atajo con el mismo id (atajosTirada.ts): una sola preferencia para las dos
  { id: 'cortantes', nombre: /^(?:cutting words|palabras cortantes|palabras hirientes)$/, a: 'todos', pies: 60, alAtacante: true, hace: 'resta', resta: ({ nivel }) => ({ dados: `1d${dadoBardo(nivel(/^(?:bardo|bard)$/))}`, fijo: 0 }), si: ({ ed }, d) => ed === '2024' || !d.sinEncanto },
  { id: 'instintivo', nombre: ENCANTO, ed: '2014', a: 'mi', hace: 'desvia', sinUso: true },
  { id: 'instintivo', nombre: ENCANTO, ed: '2024', a: 'mi', hace: 'desvia' },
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
  // [2024, FRHoF] «Once per turn, when you take damage from a spell or magical effect, you reduce the total damage taken by 1d4»
  { id: 'chispa', nombre: /^spellfire spark$/, a: 'mi', hace: 'resta', sinReaccion: true, resta: () => ({ dados: '1d4', fijo: 0 }), si: (_, d) => [...d.impacto, ...d.otro].some((x) => x.magico) },
  // [FToD] «When either you or the drake takes damage while you're within 30 feet of each other… resistance»: el golpe del draco, a mano
  { id: 'vinculo', nombre: /^perfected bond$/, a: 'mi', hace: 'resistencia', si: ({ p }) => conEfecto(p, /^drake companion$/) },
  // [TCE] «When a creature affected by your Emboldening Bond is about to take damage, a second bonded creature within 30 feet… can use its reaction to teleport… takes all the damage instead»;
  // 60 pies con Expansive Bond, y resistencia (a mano). Los demás vinculados, a mano: el rasgo es de quien los une
  {
    id: 'vinculados', nombre: /^protective bond$/, a: 'aliado', pies: 60, hace: 'asume', sinUso: true,
    si: ({ e, p }, d) => conEfecto(p, /^vinculo alentador$/) && !!actorDe(e, d.actorId)?.efectos.some((x) => norm(x.nombre) === 'vinculo alentador')
      && (piesActores(e, p.id, d.actorId) ?? 0) <= (p.habilidades?.some((h) => norm(h.nombre) === 'expansive bond') ? 60 : 30),
  },
  { id: 'proyectada', nombre: /^projected ward$/, a: 'aliado', pies: 30, hace: 'guarda', si: ({ p }) => pvGuarda(p) > 0 },
  { id: 'ilusoria', nombre: /^illusory self$/, a: 'mi', hace: 'falla', ataque: true },
  // [TCE] «The chosen creature becomes the target of the attack, using the same roll»: a quien protege no le da; el otro, a mano
  { id: 'nube', nombre: /^cloud rune$/, a: 'todos', pies: 30, hace: 'falla', ataque: true },
  // Objetos mágicos
  // [2014] «When a ranged weapon attack hits you… reduce the damage by 1d10 + your Dexterity modifier»; [2024] igual, y un arma arrojada
  { id: 'proyectiles', nombre: /^gloves of missile snaring$/, objeto: true, a: 'mi', hace: 'resta', ataque: 'arma', resta: ({ hj }) => ({ dados: '1d10', fijo: hj.mod.des }) },
  // [ERLW] «If you're holding the orb when you take fire damage, you can use your reaction to reduce the damage by 1d4»: uno por tipo
  { id: 'orbe', nombre: /^orb of shielding\b/, objeto: true, a: 'mi', hace: 'resta', tipoDelTexto: true, resta: () => ({ dados: '1d4', fijo: 0 }) },
  // [TCE] «When you or a creature you can see within 30 feet of you suffers a critical hit… turn the critical hit into a normal hit»
  { id: 'emblema', nombre: /^guardian emblem$/, objeto: true, a: 'todos', pies: 30, hace: 'normal', ataque: true, si: (_, d) => !!d.normal },
  // [TCE] Absorbing Tattoo: «gain immunity against that instance of the damage, and you regain a number of hit points equal to half the damage you would have taken»
  { id: 'tatuaje', nombre: /^damage absorption$/, objeto: true, a: 'mi', hace: 'inmune', tipoDelTexto: true, cura: true },
  // [TCE] Shadowfell Brand Tattoo: «become insubstantial for a moment, halving the damage you take»
  { id: 'sombra-tatuaje', nombre: /^shadowy defense$/, objeto: true, a: 'mi', hace: 'mitad' },
  // [BMT] Jester's Mask: «You take no damage and instead teleport… within 30 feet»: el salto, a mano
  { id: 'escapada', nombre: /^marvelous escape$/, objeto: true, a: 'mi', hace: 'falla', ataque: true, aMano: 'muévete hasta 30 pies' },
  // [TCE] «teleport up to 10 feet… If your new position is out of range of the attack, it misses you»: el salto, a mano
  { id: 'atlas', nombre: /^atlas of endless horizons · reaccion/, objeto: true, a: 'mi', hace: 'falla', ataque: true, aMano: 'muévete hasta 10 pies, fuera de su alcance' },
  // [EGW] «When a creature you can see within 5 feet of you takes damage, you can use your reaction to take that damage»
  { id: 'paria', nombre: /^pariah's shield$/, objeto: true, a: 'aliado', pies: 5, hace: 'asume' },
  // [CRCotN] Ruidium Shield: «choose another creature… That creature takes the psychic damage you would have taken»: el otro, a mano
  { id: 'reflejo', nombre: /^psychic reflection$/, objeto: true, a: 'mi', hace: 'inmune', tipos: tipos('psíquico'), aMano: 'va a otro a 30 pies: aplícaselo' },
];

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
  /** Lo mínimo en el dado para que haga lo suyo. */
  umbral?: number;
  /** A quién desvía el golpe (sin él: falla, o lo decide el Máster). */
  destino?: string;
  /** La CD que tiene que superar quien ataca. */
  cd?: number;
  /** Se decide antes de saber si el ataque impacta. */
  ciega?: true;
  /** Recupera la mitad del daño que quita. */
  cura?: true;
  aMano?: string;
}

/** El rasgo de la tabla que es esa habilidad, en esa edición (para la lista de preferencias). */
export const proteccionDeRasgo = (h: Pick<HabilidadPj, 'id' | 'nombre' | 'conjuro'>, ed: Edicion): IdProteccion | undefined =>
  definicion(h, ed)?.id;

/** Las de un objeto solo las da el objeto, y las de un rasgo, la ficha: un poder que se llame igual no cuenta. */
const definicion = (h: Pick<HabilidadPj, 'id' | 'nombre' | 'conjuro'>, ed: Edicion): Def | undefined =>
  (h.conjuro ? undefined : TABLA.find((d) => !!d.objeto === !!deIdHabilidadObjeto(h.id) && (!d.ed || d.ed === ed) && d.nombre.test(norm(h.nombre))));

/** «When you take acid damage», «acid or poison damage»: los tipos que dice su texto. */
function tipoDelTexto(h: HabilidadPj): string[] | null {
  const m = h.descripcion?.match(/\btake (\w+)(?: or (\w+))? damage\b/i);
  return m ? m.slice(1).flatMap((x) => (x ? [tipoDano(x)!] : [])) : null;
}

/** Qué hace, en una línea: «Resta daño a un aliado a 5 pies». */
export function textoProteccion(id: IdProteccion, ed: Edicion): string {
  const d = TABLA.find((x) => x.id === id && (!x.ed || x.ed === ed));
  if (!d) return '';
  if (id === 'cortantes') return `Resta tu dado de Inspiración bárdica al ataque o al daño de una criatura a ${d.pies} pies`;
  if (id === 'maleficios') return `Tu maldito te golpea: con ${d.umbral} o más en 1d6, falla`;
  if (id === 'instintivo') return `${ed === '2014' ? 'Te atacan' : 'Te golpean'} a 30 pies: si falla su salvación de SAB, el ataque va contra otro. ${ed === '2014' ? 'Se decide antes de saber si acierta' : 'Una vez por descanso largo o tras lanzar un encantamiento'}`;
  const que = { resta: 'Resta daño', mitad: 'La mitad del daño', resistencia: 'Resistencia al daño', inmune: d.cura ? 'No recibes el daño de su tipo y recuperas la mitad' : 'No recibes el daño', asume: 'Recibes tú su daño', guarda: 'Tu escudo para el daño', falla: 'El ataque falla', normal: 'El crítico pasa a golpe normal', desvia: 'El ataque va contra otro' }[d.hace];
  const quien = d.a === 'mi' ? 'cuando te golpean' : `${d.a === 'todos' ? 'a ti o a otro' : d.hace === 'asume' ? 'en lugar de un aliado' : 'a un aliado'}${d.pies ? ` a ${d.pies} pies` : ''}`;
  return `${que} ${quien}${d.espacio ? '. Gasta tu espacio más bajo' : ''}${d.aMano ? `; ${d.aMano}` : ''}`;
}

/** Lo que gasta un rasgo, según su receta; null si no le queda. */
export function gastoDeRasgo(e: Estado, p: Personaje, h: HabilidadPj): GastoAtajo[] | null {
  // Una maniobra (Parry, Riposte) gasta un dado de superioridad, no usos suyos
  const sup = /^(?:parry|parada|riposte|contraataque|estocada de respuesta)$/.test(norm(h.nombre)) && reservaSuperioridad(p);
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

/** Lo que no gasta la reacción deja en combate su marca hasta que acabe el turno. */
const unaVezPorTurno = (e: Estado, id: string, h: HabilidadPj): Pick<UsoAtajo, 'deja'> =>
  (enTurnoDeCombate(e, id) ? { deja: { id, efecto: { id: `ef-usado-${h.id}`, nombre: marcaUsado(h.nombre, h.nombre), modificadores: [], duracion: conTurno(ESTE_TURNO, e) } } } : {});

/** Las protecciones que ese personaje puede usar ahora mismo contra este golpe, propio o de un aliado. */
export function proteccionesDe(e: Estado, personajeId: string, d: DetalleGolpe): Proteccion[] {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || p.pvActual <= 0 || !e.personajes.some((x) => x.id === d.actorId)) return [];
  const duele = recibe(d) > 0;
  if (!duele && !d.desvio) return [];
  const mia = d.actorId === p.id;
  const r: Proteccion[] = [];
  // [5e] Bastion of Law: lo gasta quien lo lleva y no cuesta reacción
  const b = mia && duele ? guardaDados(p) : undefined;
  if (b) for (let n = 1; n <= b.guarda.dados; n++) r.push({ id: 'bastion', nombre: 'Bastion of Law', sobre: p.id, hace: 'resta', dados: `${n}d${b.guarda.caras}`, fijo: 0, uso: { personajeId: p.id, gastos: [] }, bastion: n });
  const sinReaccion = agotadoRecurso(e, p.id, 'reaccion');
  const ed = edicionPj(e, p);
  let hj: Hoja | undefined;
  const golpe = d.impacta && !!d.ataque && d.impacto.some((x) => x.n > 0);
  for (const h of [...sinRazaSeparada(p.habilidades ?? []), ...habilidadesDeObjetos(e, p)]) {
    const def = definicion(h, ed);
    if (def?.sinReaccion ? p.efectos?.some((x) => x.nombre === marcaUsado(h.nombre, h.nombre)) : sinReaccion) continue;
    if (!def || (def.a === 'mi' && !mia) || (def.a === 'aliado' && mia) || r.some((x) => x.id === def.id)) continue;
    if (def.hace === 'desvia') { r.push(...desvios(e, p, h, def, ed, d)); continue; }
    if (!duele) continue;
    if (def.ataque && (!golpe || (def.ataque === 'cac' && d.ataque!.distancia) || (def.ataque === 'arma' && (!d.ataque!.distancia || d.ataque!.conjuro)))) continue;
    const suTipo = def.tipoDelTexto ? tipoDelTexto(h) : def.tipos;
    if (def.tipoDelTexto && !suTipo) continue;
    const x: Ctx = { e, p, h, ed, get hj() { return (hj ??= hoja(e, p)); }, nivel: (re) => clasesDeRegla(p).reduce((n, c) => (re.test(norm(c.clase)) ? n + c.nivel : n), 0) };
    // El cuerpo astral desvía desde el nivel 11, que es cuando da el rasgo; en 2014 el poder psiónico trae el campo dentro
    if (def.si && !def.si(x, d)) continue;
    const pies = !def.pies ? undefined : def.alAtacante ? (d.atacanteId ? piesActores(e, p.id, d.atacanteId) : undefined) : mia ? undefined : piesActores(e, p.id, d.actorId);
    if (pies !== undefined && pies > def.pies!) continue;
    const gastos = def.sinReaccion ? [] : gastoDeRasgo(e, p, h);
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
      id: def.id, nombre: (def.objeto && h.fuente?.nombre) || h.nombre, sobre: d.actorId, hace: def.hace, uso: { personajeId: p.id, gastos, ...(def.sinReaccion ? unaVezPorTurno(e, p.id, h) : { reaccion: true as const }) },
      ...(q ? { ...(q.dados ? { dados: def.id === 'tunica' ? `${espacio!.nivel}d6` : q.dados } : {}), fijo: q.fijo, ...('minimo' in q && q.minimo ? { minimo: q.minimo } : {}) } : {}),
      ...(espacio ? { espacio } : {}), ...(suTipo ? { tipos: suTipo } : {}), ...(def.cura ? { cura: true as const } : {}), ...(def.aMano ? { aMano: def.aMano } : {}), ...(def.ataque ? { soloImpacto: true as const } : {}), ...(def.umbral ? { umbral: def.umbral } : {}),
    };
    // Solo si cambia algo: no se ofrece la resistencia a lo que ya resiste
    if (recibe(conProteccion(e, d, pr, pr.umbral ?? 1)) >= recibe(d)) continue;
    r.push(pr);
  }
  return r;
}

/** Instinctive Charm: en 2024 elige a quién va, uno por criatura a su alcance; en 2014, a la más cercana a quien ataca. */
function desvios(e: Estado, p: Personaje, h: HabilidadPj, def: Def, ed: Edicion, d: DetalleGolpe): Proteccion[] {
  const x = d.desvio;
  const gastos = def.sinUso ? [] : gastoDeRasgo(e, p, h);
  if (!x || d.actorId !== p.id || !gastos || (ed === '2024' && !d.impacta)) return [];
  const base: Proteccion = { id: def.id, nombre: h.nombre, sobre: p.id, hace: 'desvia', cd: x.cd, uso: { personajeId: p.id, gastos, reaccion: true }, ...(ed === '2014' ? { ciega: true as const } : {}) };
  // Empatadas en 2014, elige quien ataca: el Máster
  if (!x.destinos?.length || (ed === '2014' && x.destinos.length > 1)) return [base];
  return x.destinos.map((y) => ({ ...base, destino: y.actorId }));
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
  const r = protegido(e, d, pr, valor);
  // Un crítico lleva al lado lo que habría sido sin serlo: se le hace lo mismo, por si luego se le quita
  return r.normal && r.impacta ? { ...r, normal: protegido(e, { ...d, impacto: d.normal! }, pr, valor).impacto } : r;
}

function protegido(e: Estado, d: DetalleGolpe, pr: Proteccion, valor: number): DetalleGolpe {
  const { impacta } = d;
  switch (pr.hace) {
    case 'falla': return pr.umbral && valor < pr.umbral ? d : { ...d, impacta: false, fallado: true };
    // Lo hace la ventana, que además pone el golpe en el otro (desviar.ts)
    case 'desvia': return { ...d, impacta: false, fallado: true };
    case 'normal': { const { normal, ...sin } = d; return normal ? { ...sin, impacto: normal } : d; }
    case 'asume': return { ...d, impacto: d.impacto.map((p) => ({ ...p, n: 0 })), otro: d.otro.map((p) => ({ ...p, n: 0 })) };
    // [5e] La mitad del daño del ataque, redondeando hacia abajo sobre el total
    // La de un objeto vale para cualquier daño, no solo el de un ataque
    case 'mitad': {
      if (pr.soloImpacto) return { ...d, impacto: quitar(d.impacto, Math.ceil(suma(d.impacto) / 2), pr).partes };
      const x = quitar(impacta ? d.impacto : [], Math.ceil(recibe(d) / 2), pr);
      return { ...d, ...(impacta ? { impacto: x.partes } : {}), otro: quitar(d.otro, x.sobra, pr).partes };
    }
    case 'inmune': {
      const nada = (l: ParteGolpe[]) => l.map((p) => (toca(pr, p) ? { ...p, n: 0 } : p));
      return { ...d, impacto: nada(d.impacto), otro: nada(d.otro) };
    }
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
  if (pr.umbral) return `${pr.dados}: con ${pr.umbral} o más, falla`;
  if (pr.hace === 'falla') return `el golpe falla${pr.aMano ? `; ${pr.aMano}` : ''}`;
  if (pr.hace === 'desvia') return `salva SAB (CD ${pr.cd}) o ${pr.destino ? `ataca a ${primerNombre(actorDe(e, pr.destino)?.nombre ?? 'otro')}` : pr.ciega ? 'ataca al más cercano' : 'falla'}`;
  if (pr.hace === 'asume') return `recibes tú sus ${recibe(d)}`;
  if (pr.hace === 'guarda') { const n = Math.min(recibe(d), pvGuarda(e.personajes.find((p) => p.id === pr.uso.personajeId))); return `tu escudo para ${n}${de}`; }
  if (pr.hace === 'resta') return `resta ${[pr.dados, pr.fijo ? String(pr.fijo) : ''].filter(Boolean).join(' + ')}${pr.id === 'cortantes' ? ' al daño' : ''}${de}${coste}`;
  const queda = recibe(conProteccion(e, d, pr)), cura = curaDeProteccion(pr, recibe(d) - queda);
  return `${queda} en vez de ${recibe(d)}${de}${cura ? ` y recuperas ${cura}` : ''}${pr.aMano ? `; ${pr.aMano}` : ''}`;
}

/** Lo que recupera quien la usa con lo que ha dejado de recibir. */
export const curaDeProteccion = (pr: Proteccion, quitado: number) => (pr.cura ? Math.floor(quitado / 2) : 0);
