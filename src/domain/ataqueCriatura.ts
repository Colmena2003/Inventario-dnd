// Una criatura usa una acción de su ficha en combate (fichaCriatura.ts), con todo resuelto por la mesa:
//   1. comprueba que le quede lo que gasta (acción, adicional, reacción, legendarias, usos o recarga);
//   2. tira el ataque contra la CA de cada objetivo (ventaja y desventaja por condiciones y pasivas; crítico con su
//      rango y automático contra paralizados o inconscientes a 5 pies);
//   3. tira el daño de cada componente (el crítico dobla sus dados y suma los de más);
//   4. aplica las inmunidades, resistencias y vulnerabilidades de cada objetivo (actor.ts, ajustarDano: una vez cada una);
//   5. tira las salvaciones que pida (con las pasivas del objetivo) y decide la mitad o nada;
//   6. pone los estados de quien falla (salvo inmunes) y lo que digan sus pasivas «al impactar»;
//   7. baja la vida (los personajes, con su concentración y sus salvaciones de muerte);
//   8. gasta lo que cuesta.
// Igual que los conjuros (lanzamiento.ts): los dados se tiran en el navegador (`prepararAtaqueCriatura`), la acción
// lleva el resultado y `aplicarAtaqueCriatura` es puro y repetible. La tarjeta del registro es la de siempre
// (TarjetaLanzamiento, con sus filas de salvación y de daño).
//
// Las acciones de texto (5etools o apuntadas a mano) también valen: su bono y sus daños se leen de su texto
// (monstruo.ts, leerAccion), como hasta ahora; la ficha estructurada manda si la tiene.

import { absorbe, actorDe, ajustarDano, curarActor, danarAjustado, fijarPvTemporalesActor, instancia, motivoActorNoPuedeActuar, modsCriatura, plantillaDe, tipoDano, type Actor } from './actor';
import { leerAccionTexto, TRAGADO, type AQuienNo, type CondicionLeida } from './accionTexto';
import { areaDeAccion } from './areaCriatura';
import { agarradoPor, TAMANOS } from './agarres';
import { piesDeEmbestida } from './embestida';
import { armasMagicas } from './rasgosCriatura';
import { comoAccion, leerRafaga } from './rafagaTexto';
import { conTurno } from './duracionTurno';
import { danoDelGolpe, danosDeRasgo, embestidaDe, type DanoCondicional } from './golpeTexto';
import { sorpresaDe, aliadoPegado, apuntarArma, bonoCobertura, caPorAlcance, contraObjetivo, textoContra } from './apuntar';
import { conDadosDe, dadosQueRestan, minimoConResta, tiradaDeValor } from './ataques';
import { cdPorDano } from './automatizacion';
import { represaliasDe } from './pasivasNivel';
import { ABREV_CAR } from './catalogo';
import { condicionDe, efectosCondiciones, type IdCondicion } from './condiciones';
import { colchon, pvGuarda } from './guardas';
import { azar, CASEROS, crearTirada, ESTILO_DM, parsearFormula, QUIEN_DM, rango, total, type Modo, type Seleccion, type Tirada } from './dados';
import { reglasMesaDe, type ReglaCritico } from './reglasMesa';
import { atacando, gastar, gastarAtaque, recursoDe, sigueMultiataque, type RecursoTurno, vaPreparada } from './economia';
import { cabeEnMultiataque, recetaMultiataque } from './multiataque';
import { edicionDe } from './ediciones';
import { activosDe, aplicar, sumar, valor, type ModActivo } from './efectos';
import { quitaCriticos } from './pasivasObjeto';
import {
  bonoAtaque, cdSalvacion, competenciaDe, costeLegendario, disparosDe, efectoDePasiva, formulaParte, gastoDe, idPasiva, modDe, NOMBRE_GASTO, unaVezPorRonda,
  nombreDano,
} from './fichaCriatura';
import { gastarLegendarias, leerAccion, legendariasMax } from './monstruo';
import { recargaDe, usarRecarga } from './porTurno';
import { anotar } from './registro';
import { aplicarCorrosion, corroeDe, corroidoDe, dichoCorrosion } from './corrosion';
import { seApagaAlAtacar } from './defensaCriatura';
import { gastarRepresalia, represaliasContra } from './devolverGolpe';
import { golpeADoble, romperDobles } from './dobles';
import { ayudaDeCriatura, type AyudaCriatura } from './ayudaCriatura';
import { estaMuerto } from './personajes';
import { usarCaPropia } from './caPropia';
import { dejarSecuelas, efectosDeSecuelas, lemaSecuela, secuelasDe, type Secuela } from './secuelas';
import { aplicarDrenaje, danoDrenado, drenajeDe, drenajesDe, lemaDrenaje, type DrenajeHecho } from './drenaje';
import { usarInvisible } from './invisibles';
import { aplicarEfecto } from './uso';
import { defensaMultiple } from './opcionesMapa';
import { esquivaAlIrse } from './opcionesSubclase';
import { esquivaOportunidad, reduccionArmadura } from './pasivasDote';
import { primerNombre } from './reglas';
import { evasionDe, mitadDelTotal, salvacionDeTirada } from './lanzamiento';
import { tirarSalvacion } from './salvaciones';
import { ventajaContraCondicion } from './resistenciaMagica';
import { alCaer, aplicarConsecuencia, salvacionesPedidas, type Consecuencia } from './salvacionesPendientes';
import { tipoDeActor } from './tiposCriatura';
import { trasAtacar } from './trasGolpe';
import { desvioDe, prepararDesvio } from './desviar';
import { danosDe, esCritico, estadosDe, golpesDe, tiposEn, type DetalleGolpe, type EsperaRespuesta, type EstadoGolpe } from './ventanaRespuesta';
import type {
  Caracteristica, Criatura, EfectoTemporal, EntradaRegistro, Estado, GastoCriatura, GolpeObjetivo, HabilidadCriatura, Instancia, ObjetivoMod,
  ResultadoObjetivo, TarjetaLanzamiento,
} from './tipos';

// ── Lo que hace una acción, venga de la ficha o del texto ──────────

export interface ParteResuelta { formula: string; tipo?: string; critExtra?: string }

export interface DatosAccionCriatura {
  /** Bono de ataque; sin él, no tira ataque. */
  ataque?: number;
  critMin?: number;
  cac: boolean;
  /** Es un conjuro (su daño es mágico). */
  conjuro: boolean;
  /** El daño cuenta como mágico frente a resistencias a ataques no mágicos. */
  magico: boolean;
  /** El daño cuenta como plateado frente a resistencias que lo excluyen. */
  plateada: boolean;
  /** Alcance en pies (cuerpo a cuerpo) y distancia normal y larga. */
  alcance?: { cuerpo?: number; distancia?: number; largo?: number };
  /** Cuántos objetivos (0: los que haya en el área). */
  objetivos: number;
  danos: ParteResuelta[];
  /** El que solo hace si pasa algo (golpeTexto.ts). */
  condicional?: DanoCondicional[];
  salvacion?: {
    car: Caracteristica; cd: number; alSuperar: 'mitad' | 'nada'; soloSiImpacta: boolean;
    condicion?: string; alFallar?: string; danos?: ParteResuelta[];
    /** Todo lo que deja al fallarla (con lo que dura, lo que se repite y lo que cuelga de otra) y lo que deja aunque la supere. */
    falla?: CondicionQueDeja[]; supera?: CondicionQueDeja[];
    /** A quién no le afecta («other than an elf or undead»). */
    aQuien?: AQuienNo;
    /** Quien falla cae a 0 PV; con `hasta`, solo si le quedan esos o menos. */
    aCero?: { hasta?: number };
  };
  /** Lo que deja al impactar, sin salvación. */
  siempre?: CondicionQueDeja[];
  /** Un veneno que a 0 PV deja estable, envenenado y paralizado una hora. */
  duerme?: true;
  /** Cura o da PV temporales en vez de hacer daño (ayudaCriatura.ts). */
  ayuda?: AyudaCriatura;
}

/** Una condición que deja la acción: lo leído del texto (accionTexto.ts) o lo puesto en su ficha. */
export type CondicionQueDeja = Omit<CondicionLeida, 'condicion' | 'despues'> & { condicion: string; nota?: string; despues?: CondicionQueDeja[] };

/** «Makes one bite attack against a … target it is grappling. If the attack hits, the target is swallowed»: el ataque que hace. */
function ataqueQueTraga(c: Criatura, h: HabilidadCriatura): HabilidadCriatura | undefined {
  const m = h.ataque ? null : /makes? one ([\w' -]+?) attack against an? [\w ]*?target it is grappling/i.exec(h.descripcion ?? '');
  return m ? c.habilidades.find((x) => x.id !== h.id && !!x.ataque?.tirada && (x.nombre ?? '').toLowerCase().startsWith(m[1].toLowerCase())) : undefined;
}

/** Junta lo de su ficha con lo que dice su texto: si la ficha pone una condición que el texto no nombra, la ha puesto alguien y manda. */
function juntarCondiciones(ficha: readonly CondicionQueDeja[], texto: readonly CondicionQueDeja[]): CondicionQueDeja[] {
  const clave = (x: string) => condicionDe(x) ?? x;
  if (ficha.length && !ficha.some((x) => texto.some((y) => clave(y.condicion) === clave(x.condicion)))) return [...ficha];
  const deFicha = (y: CondicionQueDeja) => ficha.find((x) => clave(x.condicion) === clave(y.condicion));
  return [...texto.map((y) => ({ ...y, ...deFicha(y) })), ...ficha.filter((x) => !texto.some((y) => clave(y.condicion) === clave(x.condicion)))];
}

/** Lo que hace la acción: de su ficha estructurada si la tiene, con las condiciones que dice su texto; si no, lo que se lee de él. */
export function datosAccionCriatura(c: Criatura, h: HabilidadCriatura): DatosAccionCriatura {
  const l = leerAccionTexto(h.ataque ? h.descripcion : [h.detalle, h.descripcion].filter(Boolean).join('. ')), traga = ataqueQueTraga(c, h);
  const { salvacion: s0, ...d } = traga ? { ...datosBasicos(c, traga), salvacion: undefined } : datosBasicos(c, h);
  const a = h.ataque, conTirada = d.ataque !== undefined;
  // Sin ataque ni salvación, el texto habla de otra cosa (un aura, una transformación); menos la rana que se traga a quien agarra
  const siempre = conTirada || s0 || l.salvacion || l.siempre.some((x) => x.condicion === TRAGADO && x.siAgarrado)
    ? juntarCondiciones((traga ? [] : a?.impacto ?? []).map((x) => ({ condicion: x.condicion, ...(x.tamanoMax ? { tamanoMax: x.tamanoMax } : {}), ...(x.nota ? { nota: x.nota } : {}), ...(x.escapeCd ? { escapeCd: x.escapeCd } : {}) })), l.siempre) : [];
  // La salvación que su ficha no tenía
  const s: DatosAccionCriatura['salvacion'] = s0 ?? (l.salvacion && (a || conTirada || !/^(?:reaccion)$/.test(h.tipo)) ? {
    car: l.salvacion.car, cd: l.salvacion.cd, alSuperar: l.salvacion.mitad ? 'mitad' : 'nada', soloSiImpacta: conTirada,
    ...(l.danos.length ? { danos: l.danos } : {}), ...(!l.falla.length && !l.danos.length && !l.aCero && l.nota ? { alFallar: l.nota } : {}),
  } : undefined);
  if (!s) return { ...d, ...(siempre.length ? { siempre } : {}) };
  const sf = a?.salvacion;
  const falla = juntarCondiciones(s.condicion ? [{
    condicion: s.condicion, ...(sf?.duracion ? { duracion: sf.duracion } : {}), ...(sf?.repite ? { repite: 'fin' as const } : {}), ...(sf?.escapeCd ? { escapeCd: sf.escapeCd } : {}),
  }] : [], l.falla);
  // El ácido del estómago es de cada turno, no de cuando se lo traga
  const deTurno = l.salvacion && !l.danos.length ? l.falla.flatMap((x) => (x.porTurno ? [x.porTurno.formula] : [])) : [];
  const { danos: ds, condicion: _c, ...sResto } = s;
  const danos = ds?.filter((x) => !deTurno.includes(x.formula.replace(/\s+/g, '')));
  const primera = falla.find((x) => !x.porCinco)?.condicion;
  return {
    ...d, ...(siempre.length ? { siempre } : {}), ...(l.duerme ? { duerme: true as const } : {}),
    salvacion: {
      ...sResto, ...(danos?.length ? { danos } : {}), ...(primera ? { condicion: primera } : {}), ...(falla.length ? { falla } : {}), ...(l.supera.length ? { supera: l.supera } : {}),
      ...(l.aQuien ? { aQuien: l.aQuien } : {}), ...(l.aCero ? { aCero: l.aCero } : {}),
    },
  };
}

function datosBasicos(c: Criatura, h: HabilidadCriatura): DatosAccionCriatura {
  const a = h.ataque;
  if (a) {
    const s = a.salvacion;
    const golpe = danoDelGolpe(h);
    return {
      ...(a.tirada ? { ataque: bonoAtaque(c, a), ...(a.tirada.critMin ? { critMin: a.tirada.critMin } : {}) } : {}),
      cac: (a.tirada?.alcance ?? 'cac') === 'cac' && !a.rango,
      conjuro: a.tirada?.clase === 'conjuro',
      magico: a.tirada?.clase === 'conjuro' || !!a.magico,
      plateada: !!a.plateada,
      alcance: a.rango ? { distancia: a.rango.normal, ...(a.rango.largo ? { largo: a.rango.largo } : {}) } : { cuerpo: a.alcancePies ?? 5 },
      objetivos: a.objetivos ?? 1,
      ...(golpe.condicional.length ? { condicional: golpe.condicional } : {}),
      danos: golpe.danos.map((p) => ({ formula: formulaParte(c, p), ...(p.tipo ? { tipo: tipoDano(p.tipo) } : {}), ...(p.critExtra ? { critExtra: p.critExtra } : {}) })),
      ...(s ? { salvacion: {
        car: s.car, cd: cdSalvacion(c, s), alSuperar: s.alSuperar, soloSiImpacta: !!s.soloSiImpacta && !!a.tirada,
        ...(s.condicion ? { condicion: s.condicion } : {}), ...(s.alFallar ? { alFallar: s.alFallar } : {}),
        ...(s.danos?.length ? { danos: s.danos.map((p) => ({ formula: formulaParte(c, p), ...(p.tipo ? { tipo: tipoDano(p.tipo) } : {}) })) } : {}),
      } } : {}),
    };
  }
  // De texto: «+5 to hit… Hit: 7 (2d6) slashing», «DC 13 Dexterity saving throw… half as much damage»
  const d = leerAccion(h);
  const texto = `${h.detalle ?? ''} ${h.descripcion ?? ''}`, ayuda = ayudaDeCriatura(h);
  const sal = h.salvacion ?? (d.salvacion ? { car: d.salvacion.car, cd: d.salvacion.cd } : undefined);
  // «Hit: 5 (1d6 + 2) piercing damage, and the target must make a DC 11 Constitution saving throw, taking 10 (3d6) poison damage…»:
  // el veneno es de la salvación, no del golpe. Y lo de cada turno, de ninguno de los dos
  const l = leerAccionTexto(texto.trim());
  const deTurno = [...l.siempre, ...l.falla].flatMap((x) => (x.porTurno ? [x.porTurno.formula] : []));
  const deSalvar = d.ataque !== undefined && l.salvacion ? d.danos.filter((x) => l.danos.some((y) => y.formula === x.formula && y.tipo === x.tipo)) : [];
  d.danos = d.danos.filter((x) => !deTurno.includes(x.formula) || l.danos.some((y) => y.formula === x.formula));
  // Divine Eminence: los 3d6 son de sus golpes de este turno, no de este botón
  if (ayuda?.animo?.modificadores.some((m) => m.objetivo === 'danoExtra')) d.danos = [];
  return {
    ...(d.ataque !== undefined ? { ataque: d.ataque } : {}),
    cac: !d.alcance?.distancia,
    conjuro: /spell attack|ataque de conjuro|ataque con conjuro/i.test(texto),
    magico: /spell attack|ataque de conjuro|ataque con conjuro|magic weapon|arma magica|ataque magico/i.test(texto),
    plateada: /silvered attack|ataque plateado|arma plateada/i.test(texto),
    ...(d.alcance ? { alcance: d.alcance } : {}),
    objetivos: ayuda?.tope ?? (ayuda?.quien === 'varios' || areaDeAccion(h) ? 0 : 1),
    ...(ayuda ? { ayuda } : {}),
    danos: d.danos.filter((x) => !deSalvar.includes(x)).map((x) => ({ formula: x.formula, ...(x.tipo ? { tipo: x.tipo } : {}) })),
    ...(sal?.cd != null ? { salvacion: {
      ...(deSalvar.length ? { danos: deSalvar } : {}),
      car: sal.car, cd: sal.cd, alSuperar: /half|mitad/i.test(texto) ? 'mitad' : 'nada', soloSiImpacta: d.ataque !== undefined,
    } } : {}),
  };
}

/** ¿Hace algo que la mesa pueda resolver sola? (si no, su botón solo la anuncia). */
export const accionResoluble = (d: DatosAccionCriatura) => d.ataque !== undefined || d.danos.length > 0 || !!d.salvacion || !!d.siempre?.length || (!!d.ayuda && d.ayuda.quien !== 'propia');

// ── Lo que gasta ───────────────────────────────────────────────────

/** ¿Es un ataque con tirada (de los que entran en su Ataque múltiple)? Los de texto, si su texto trae el bono. */
export const esAtaque = (h: HabilidadCriatura): boolean => (h.ataque ? !!h.ataque.tirada : leerAccion(h).ataque !== undefined);

/** ¿Entra en su Ataque múltiple? Lo que dice su texto (multiataque.ts); si no se entiende, sus ataques y las acciones que nombra. */
export function entraEnMultiataque(c: Criatura | undefined | null, h: HabilidadCriatura): boolean {
  const receta = recetaMultiataque(c);
  if (receta) return cabeEnMultiataque(receta, [], h.id);
  return esAtaque(h) || (!!c?.ataquesPorAccion && c.ataquesPorAccion > 1 && !!c.multiataque?.includes(normalizarNombre(h.nombre ?? '')));
}
const normalizarNombre = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

const RECURSO: Partial<Record<GastoCriatura, RecursoTurno>> = { accion: 'accion', adicional: 'adicional', reaccion: 'reaccion' };

/** ¿Va dentro de la acción que ya está gastando: le queda en su Ataque múltiple, o tiene un ataque ya pagado? */
export function dentroDeSuAtaque(e: Estado, i: Instancia, h: HabilidadCriatura): boolean {
  const c = plantillaDe(e, i);
  if (!recetaMultiataque(c) || (i.economia?.sueltos ?? 0) > 0) return entraEnMultiataque(c, h) && atacando(e, i.id);
  return sigueMultiataque(e, i.id, h.id);
}

/** Lo que le falta para usarla ahora (null si puede): recurso del turno, legendarias, usos o recarga. */
export function motivoNoPuede(e: Estado, i: Instancia, h: HabilidadCriatura): string | null {
  const motivoActor = motivoActorNoPuedeActuar(e, i.id);
  if (motivoActor) return motivoActor;
  const g = gastoDe(h);
  const enCombate = !!e.encuentro?.activo && e.encuentro.orden.some((x) => x.id === i.id);
  if (g === 'legendaria') {
    const max = legendariasMax(e, i);
    const quedan = max - (i.legendarias?.usadas ?? 0);
    const cuesta = costeLegendario(h);
    if (quedan < cuesta) return `Le quedan ${Math.max(0, quedan)} de ${max} acciones legendarias y ${h.nombre ?? 'esta'} cuesta ${cuesta}`;
    if (i.legendarias?.hechas?.includes(h.id)) return `${h.nombre ?? 'Esa acción'}: no puede repetirla hasta su próximo turno`;
  } else if (g && RECURSO[g] && enCombate) {
    // A mitad de su Ataque múltiple, el siguiente ataque va dentro de la misma acción; lo preparado se paga con la reacción
    if (!(g === 'accion' && (dentroDeSuAtaque(e, i, h) || vaPreparada(e, i.id))) && recursoDe(e, i.id, RECURSO[g]!).quedan <= 0) return g === 'accion' && atacando(e, i.id) ? `${h.nombre ?? 'Eso'} ya no le queda en este Ataque múltiple` : `Ya ha gastado su ${NOMBRE_GASTO[g].toLowerCase()} de este turno`;
  }
  if ((i.recargando ?? []).includes(h.id)) return `${h.nombre ?? 'Esa acción'} se está recargando`;
  // La que comparte recarga con otra que se está recargando (el otro aliento del dragón)
  if (h.recargaGrupo) {
    const otra = plantillaDe(e, i)?.habilidades.find((x) => x.id !== h.id && x.recargaGrupo === h.recargaGrupo && (i.recargando ?? []).includes(x.id));
    if (otra) return `${h.nombre ?? 'Esa acción'} comparte la recarga con ${otra.nombre ?? 'otra'}, que se está recargando`;
  }
  if (h.usosMax && (i.usosGastados?.[h.id] ?? 0) >= h.usosMax) return `${h.nombre ?? 'Esa acción'}: sin usos (${h.usosMax})`;
  return null;
}

/** Gasta lo que cuesta. Fuera de combate solo cuentan los usos y la recarga. */
export function gastarCoste(e: Estado, i: Instancia, h: HabilidadCriatura): Estado {
  let r = e;
  const g = gastoDe(h);
  const enCombate = !!e.encuentro?.activo && e.encuentro.orden.some((x) => x.id === i.id);
  if (g === 'legendaria') r = gastarLegendarias(r, i.id, costeLegendario(h), unaVezPorRonda(h) ? h.id : undefined);
  // [5e] Un ataque con su acción cuenta dentro de su Ataque múltiple: el primero gasta la acción y los demás no
  else if (g === 'accion' && enCombate && entraEnMultiataque(plantillaDe(e, i), h)) r = gastarAtaque(r, i.id, h.id);
  else if (g && RECURSO[g] && enCombate) r = gastar(r, i.id, RECURSO[g]!);
  if (recargaDe(h)) r = usarRecarga(r, i.id, h.id);
  if (h.usosMax) r = { ...r, instancias: (r.instancias ?? []).map((x) => (x.id === i.id ? { ...x, usosGastados: { ...x.usosGastados, [h.id]: (x.usosGastados?.[h.id] ?? 0) + 1 } } : x)) };
  return r;
}

// ── Preparar y aplicar ─────────────────────────────────────────────

export interface EleccionAtaqueCriatura {
  instanciaId: string;
  habilidadId: string;
  objetivos: string[];
  /** Objetivos a 5 pies medidos en el tablero; se usa para los críticos automáticos. */
  objetivosA5?: string[];
  /** El área que se puso en el mapa (un aliento): destella en el tablero de todos, como la de un conjuro. */
  estallido?: TarjetaLanzamiento['estallido'];
  /** Ventaja o desventaja elegida a mano (se suma a las de las reglas). */
  modo?: 'ventaja' | 'desventaja' | null;
  /** Es un ataque de oportunidad: gasta su reacción en vez de la acción. */
  reaccion?: boolean;
  /** Ya la ha pagado otra cosa: el ataque que da una reacción que le ha subido la CA (replica.ts). */
  libre?: true;
  /** Un rasgo que sale solo, al morir o al cambiar el turno (rafagas.ts): no gasta nada ni pide poder actuar. */
  rafaga?: true;
  /** Una legendaria que usa otra acción de su ficha («makes one Claw or Tail attack»): cuál (accionLegendaria.ts). */
  con?: string;
}

export interface PlanAtaqueCriatura {
  id: string;
  instanciaId: string;
  habilidadId: string;
  nombre: string;
  /** Todos los dados, para la mesa 3D, en orden. */
  dados: Tirada[];
  /** Daño ya ajustado a las defensas de cada uno (puede haber varias líneas por actor); `critico`, si le ha llegado con un crítico. */
  danos: { actorId: string; n: number; critico?: true; tipos?: string[] }[];
  /** Estados que se ponen (a quien falla la salvación o recibe el impacto). */
  estados: EstadoGolpe[];
  curas: { actorId: string; n: number }[];
  /** PV temporales que da (no se suman: se queda el mayor). */
  temporales?: { actorId: string; n: number }[];
  /** El efecto que deja a quien anima (Battle Cry, Rally). */
  animos?: { actorId: string; efecto: EfectoTemporal }[];
  /** Lo de cada objetivo, separado en lo que solo pasa si impacta, para la ventana de respuesta (ventanaRespuesta.ts). */
  detalle: DetalleGolpe[];
  tarjeta: TarjetaLanzamiento;
  texto: string;
  privada: boolean;
  /** Gasta la reacción (un ataque de oportunidad). */
  reaccion?: boolean;
  /** No gasta nada: ya va pagada. */
  libre?: true;
  /** Un rasgo que sale solo (rafagas.ts). */
  rafaga?: true;
  /** La otra acción de su ficha que hace esta legendaria. */
  con?: string;
  /** Cuántos dobles de Mirror Image ha roto a cada uno (dobles.ts). */
  dobles?: Record<string, number>;
  /** Los efectos que han devuelto el golpe y solo pueden una vez por turno (devolverGolpe.ts). */
  devueltos?: { actorId: string; efectoId: string }[];
  /** Rasgos suyos gastados que solo valen una vez por turno (Martial Advantage, Sneak Attack). */
  unaVez?: string[];
}

/** La acción de una legendaria hecha con otra de su ficha (`con`, su id). */
export type HabilidadConOtra = HabilidadCriatura & { con: string };

/** Una legendaria hecha con otra acción de su ficha: lo que hace, de la otra; el nombre, el id y lo que cuesta, suyos. */
export function conOtra(h: HabilidadCriatura, otra: HabilidadCriatura): HabilidadConOtra {
  const { recarga: _r, recargaGrupo: _g, coste: _c, usosMax: _u, ...hace } = otra;
  return {
    ...hace, id: h.id, con: otra.id, nombre: `${h.nombre}: ${otra.nombre}`, ...(gastoDe(h) === 'adicional' ? { tipo: 'accion' as const, gasto: 'adicional' as const } : { tipo: 'legendaria' as const, gasto: 'legendaria' as const, gastoLegendario: costeLegendario(h) }),
    ...(unaVezPorRonda(h) ? { descripcion: `${otra.descripcion ?? ''} ${h.descripcion}` } : {}),
  };
}

/** La acción de ese plan; como ataque de oportunidad, gasta la reacción en vez de lo suyo. */
const habilidadDePlan = (c: Criatura | undefined | null, p: { habilidadId: string; reaccion?: boolean; libre?: true; con?: string; rafaga?: true }): HabilidadCriatura | undefined => {
  if (p.rafaga) { const x = c?.habilidades.find((y) => y.id === p.habilidadId), r = x && leerRafaga(x); return r ? comoAccion(x, r) : undefined; }
  const suya = c?.habilidades.find((x) => x.id === p.habilidadId), otra = p.con ? c?.habilidades.find((x) => x.id === p.con) : undefined;
  const h = suya && otra ? conOtra(suya, otra) : suya;
  return h && (p.reaccion || p.libre) ? { ...h, gasto: p.libre ? 'libre' : 'reaccion' } : h;
};

/**
 * Los dados de una fórmula en un crítico y los de más: doblados [5e] o, con la regla de mesa «Máximo + tirada», una
 * tanda al máximo (que va al número fijo) y la otra tirada. Los dados de más del ataque se tiran siempre.
 */
function formulaCritica(formula: string, extra?: string, mesa: ReglaCritico = 'doblar'): string {
  const f = parsearFormula(formula, CASEROS);
  if (!f) return formula;
  const maximo = mesa === 'maximo';
  const dados = Object.entries(f.seleccion).map(([t, n]) => `${(n ?? 0) * (maximo ? 1 : 2)}${t}`);
  const fijo = f.modificador + (maximo ? rango(f.seleccion).max : 0);
  return [...dados, ...(extra ? [extra] : []), ...(fijo ? [String(fijo)] : [])].join('+').replace(/\+-/g, '-');
}

/** Lo que habría salido sin el crítico: los primeros dados de cada tipo, los que son del golpe normal, y lo fijo. */
function sinCritico(t: Tirada, formula: string): number {
  const f = parsearFormula(formula, CASEROS);
  const dados = Object.entries(f?.seleccion ?? {}).flatMap(([tipo, n]) => t.dados.filter((x) => x.valor > 0 && x.tipo === tipo).slice(0, n ?? 0));
  // Lo que le resta un efecto no se dobla: cuenta entero también sin el crítico
  return Math.max(t.minimo ?? 0, [...dados, ...t.dados.filter((x) => x.valor < 0)].reduce((s, x) => s + x.valor, f ? f.modificador : Number(formula) || 0));
}

/** ¿Ataca con Fuerza? Lo dice su ficha; en una acción de texto, si su bono sale con Fuerza o es cuerpo a cuerpo y no sale con Destreza. */
function atacaConFuerza(c: Criatura, h: HabilidadCriatura, bono: number, cac: boolean): boolean {
  const car = h.ataque?.tirada?.car;
  if (car) return car === 'fue';
  const sale = (k: 'fue' | 'des') => modDe(c, k) + competenciaDe(c) === bono;
  return sale('fue') || (cac && !sale('des'));
}

/** Tira una fórmula (con mínimo 0) y la deja lista para la mesa. */
function tirarFormula(i: Instancia, formula: string, motivo: string, generar: (caras: number) => number, restan: { dado: string; origen: string }[] = []): Tirada | null {
  const f0 = parsearFormula(formula, CASEROS) ?? (restan.length && Number.isFinite(Number(formula)) ? { seleccion: {} as Seleccion, modificador: Number(formula) } : null);
  const r = f0 && conDadosDe(f0.seleccion, { dados: restan });
  const f = f0 && r && { seleccion: r.seleccion, modificador: f0.modificador + r.modificador };
  if (f) return crearTirada({ quien: QUIEN_DM, nombre: i.nombre, estilo: ESTILO_DM, seleccion: f.seleccion, modificador: f.modificador, minimo: minimoConResta(restan), motivo: motivo.slice(0, 120), ...(i.oculta ? { privada: true } : {}) }, generar);
  const n = Number(formula);
  return Number.isFinite(n) ? crearTirada({ quien: QUIEN_DM, nombre: i.nombre, estilo: ESTILO_DM, seleccion: {} as Seleccion, modificador: n, minimo: 0, motivo: motivo.slice(0, 120), ...(i.oculta ? { privada: true } : {}) }, generar) : null;
}

/** Bajo Ray of Enfeeblement de 2014 (en 2024 resta 1d8, que va en sus modificadores). */
const debilitada = (i: Pick<Instancia, 'efectos'>) => (i.efectos ?? []).some((ef) => ef.nombre === 'Ray of Enfeeblement' && ef.modificadores.some((m) => m.objetivo === 'nota' && /mitad de da/.test(m.texto ?? '')));
const parteGolpe = (base: number, n: number, tipo?: string, magico?: boolean, plateada?: boolean) =>
  ({ base, n, ...(tipo ? { tipo } : {}), ...(magico ? { magico: true } : {}), ...(plateada ? { plateada: true } : {}) });
/**
 * Lo que queda de cada parte del daño tras la salvación: entero si falla; si la supera, la mitad del total
 * (`mitadDelTotal`: 7 de fuego y 7 de frío hacen 7) o nada. Con Evasión: nada si la supera, la mitad si no.
 */
const quitarMitad = (ns: number[], supera: boolean | undefined, alSuperar: 'mitad' | 'nada', evade = false) =>
  (evade ? (supera ? ns.map(() => 0) : mitadDelTotal(ns)) : !supera ? ns : alSuperar === 'mitad' ? mitadDelTotal(ns) : ns.map(() => 0));
const nombreDe = (e: Estado, id: string) => { const a = actorDe(e, id); return a?.tipo === 'personaje' ? primerNombre(a.nombre) : a?.nombre ?? '?'; };

/**
 * Prepara la acción: comprueba que pueda, tira todos los dados y decide lo que le pasa a cada objetivo. Los números
 * viajan en el plan; `aplicarAtaqueCriatura` solo los aplica.
 */
export function prepararAtaqueCriatura(e: Estado, el: EleccionAtaqueCriatura, generar: (caras: number) => number = azar): { ok: true; plan: PlanAtaqueCriatura } | { ok: false; motivo: string } {
  const i = instancia(e, el.instanciaId);
  if (!i) return { ok: false, motivo: 'Esa criatura ya no está en la mesa' };
  const c = plantillaDe(e, i);
  const h = habilidadDePlan(c, el);
  if (!c || !h) return { ok: false, motivo: 'Esa acción ya no está en su ficha' };
  const motivo = el.rafaga ? null : motivoNoPuede(e, i, h);
  if (motivo) return { ok: false, motivo };
  const d = datosAccionCriatura(c, h);
  const objetivos = [...new Set(el.objetivos)].filter((id) => !!actorDe(e, id));
  if (accionResoluble(d) && !objetivos.length && !el.rafaga) return { ok: false, motivo: 'Elige al menos un objetivo' };
  if (d.objetivos > 0 && objetivos.length > d.objetivos) return { ok: false, motivo: `${h.nombre} afecta como mucho a ${d.objetivos} ${d.objetivos === 1 ? 'objetivo' : 'objetivos'}` };

  const yo = actorDe(e, i.id)!;
  const nombre = h.nombre || 'Ataque';
  const plan: PlanAtaqueCriatura = {
    id: `ac-${crypto.randomUUID().slice(0, 12)}`, instanciaId: i.id, habilidadId: h.id, nombre,
    dados: [], danos: [], estados: [], curas: [], detalle: [], texto: '', privada: !!i.oculta, ...(el.reaccion ? { reaccion: true } : {}), ...(el.libre ? { libre: true as const } : {}), ...(el.con ? { con: el.con } : {}), ...(el.rafaga ? { rafaga: true as const } : {}),
    tarjeta: {
      rasgo: true, criatura: i.id, habilidadId: h.id, nombre, tipo: 'dano', nivel: 0, nivelEspacio: 0, tiradas: [], objetivos: [],
      ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}),
      ...(el.estallido && !i.oculta ? { estallido: el.estallido } : {}),
      ...(gastoDe(h) ? { coste: gastoDe(h) === 'legendaria' ? `${costeLegendario(h)} ${costeLegendario(h) === 1 ? 'acción legendaria' : 'acciones legendarias'}` : NOMBRE_GASTO[gastoDe(h)!] } : el.rafaga ? { coste: 'Rasgo' } : {}),
      ...(h.descripcion ? { descripcion: h.descripcion.slice(0, 600) } : {}),
    },
  };
  const drena = drenajeDe(h), secuelas = secuelasDe(h), corroe = corroeDe(h);
  /** A quién le ha valido la Evasión (para decirlo una vez en su fila). */
  const evasionAnotada = new Set<string>();
  const golpes: GolpeObjetivo[] = [];
  const resultados = new Map<string, ResultadoObjetivo>();
  const res = (id: string) => {
    if (!resultados.has(id)) resultados.set(id, { personajeId: id, nombre: nombreDe(e, id), cambios: [] });
    return resultados.get(id)!;
  };
  const danoA = new Map<string, number>();
  const sumarDano = (id: string, n: number) => danoA.set(id, (danoA.get(id) ?? 0) + n);
  /** El daño que absorbe (un gólem, una vez de cada golpe): se cura. */
  const curarse = (id: string, partes: readonly { base: number; tipo?: string }[]) => {
    const cura = absorbe(e, id, partes.map((x) => ({ tipo: x.tipo, n: x.base })));
    if (!cura) return;
    plan.curas.push({ actorId: id, n: cura.n });
    res(id).cambios.push(`Recupera ${cura.n} PV: ${cura.nombre}`);
  };
  // El daño de un ataque de conjuro es mágico; el de un ataque con arma, no (la resistencia «de ataques no mágicos» cuenta)
  const magico = d.magico || (d.ataque !== undefined && armasMagicas(c.habilidades));
  // Lo que le dan sus pasivas y sus efectos al atacar: bono al ataque y al daño, daño de más, ventaja
  const todosMods = modsCriatura(c, i);
  // Con Fuerza (Ray of Enfeeblement 2024: desventaja en sus ataques con Fuerza)
  const conFuerza = d.ataque !== undefined && !d.conjuro && atacaConFuerza(c, h, d.ataque, d.cac);
  const objetivosAtq: ObjetivoMod[] = ['ataque', d.cac ? 'ataque:cac' : 'ataque:dist', ...(d.conjuro ? ['ataque:conjuro' as const] : []), ...(conFuerza ? ['ataque:fue' as const, ...(d.cac ? ['ataque:cac:fue' as const] : [])] : [])];
  const objetivosDano: ObjetivoMod[] = ['dano', d.cac ? 'dano:cac' : 'dano:dist'];
  const bonoDano = todosMods.filter((m) => objetivosDano.includes(m.objetivo) && typeof m.valor === 'number').reduce((s, m) => s + (m.valor ?? 0), 0);
  // El daño de más va en el texto («1d4 fuego» de un efecto: Enlarge) o, en una ficha, en su dado. Como en un personaje: con
  // armas, no con conjuros, y sin los que esperan a un solo golpe de quien los lanzó
  const conArma = d.ataque !== undefined && !d.conjuro;
  const deUnGolpe = new Set((i.efectos ?? []).filter((ef) => ef.golpe).map((ef) => `efecto:${ef.id}`));
  const extrasDano = todosMods.filter((m) => m.objetivo === 'danoExtra').flatMap((m) => {
    if (m.dado) return [{ formula: m.dado, ...(m.texto ? { tipo: tipoDano(m.texto) } : {}) }];
    const [formula, ...tipo] = m.texto?.trim().split(/\s+/) ?? [];
    if (!conArma || !formula || m.condicion || deUnGolpe.has(m.objetoId) || m.aplicaA?.includes(d.cac ? 'dano:dist' : 'dano:cac')) return [];
    return [{ formula, ...(tipo.length ? { tipo: tipoDano(tipo.join(' ')) } : d.danos[0]?.tipo ? { tipo: d.danos[0].tipo } : {}) }];
  });
  /** Los dados que le quitan al daño: de todas sus tiradas (Ray of Enfeeblement) o solo de las de sus armas (Reducir). */
  const restan = dadosQueRestan(todosMods.filter((m) => m.dado && (m.objetivo === 'dano' || (conArma && objetivosDano.includes(m.objetivo)))).map((m) => ({ dado: m.dado!, origen: m.origen })));
  const alImpactar = disparosDe(c, 'al-impactar');
  const misCond = efectosCondiciones(yo, edicionDe(e), yo.inmuneCondiciones);

  const tirarDanos = (partes: ParteResuelta[], critico: boolean, etiqueta: string) => partes.map((p, k) => {
    const formula = critico ? formulaCritica(p.formula, p.critExtra, reglasMesaDe(e).critico) : p.formula;
    const conBono = k === 0 && bonoDano ? `${formula}${bonoDano > 0 ? '+' : '-'}${Math.abs(bonoDano)}` : formula;
    const t = tirarFormula(i, conBono, `${nombre} · ${etiqueta}${p.tipo ? ` ${nombreDano(p.tipo)}` : ''}${critico ? ' (crítico)' : ''}`, generar, k === 0 ? restan : []);
    return t ? { t, tipo: p.tipo, ...(critico ? { normal: sinCritico(t, k === 0 && bonoDano ? `${p.formula}${bonoDano > 0 ? '+' : '-'}${Math.abs(bonoDano)}` : p.formula) } : {}) } : null;
  }).filter((x) => !!x);
  /**
   * El daño contra uno, con sus dados en la tarjeta. Lo que no lleva tirada de ataque (un aliento, una explosión) se tira
   * una sola vez y vale para todos: los dos manuales, «if a spell or other effect deals damage to more than one target at
   * the same time, roll the damage once for all of them».
   */
  let paraTodos: ReturnType<typeof tirarDanos> | null = null;
  const danosContra = (id: string, partes: ParteResuelta[], critico: boolean) => {
    if (paraTodos) return paraTodos;
    const tirados = tirarDanos(partes, critico, 'daño');
    const deCadaUno = d.ataque !== undefined && objetivos.length > 1;
    for (const { t, tipo } of tirados) {
      plan.dados.push(t);
      plan.tarjeta.tiradas.push({ tipo: 'dano', etiqueta: `${tipo ?? ''}${deCadaUno ? ` · ${nombreDe(e, id)}` : ''}`.trim() || undefined, tirada: t });
    }
    if (d.ataque === undefined) paraTodos = tirados;
    return tirados;
  };

  // Lo que solo suma a veces: la embestida, Martial Advantage, Sneak Attack… (golpeTexto.ts)
  const embestida = d.cac && d.ataque !== undefined ? embestidaDe(h, c.habilidades) : null;
  const deRasgo = d.ataque !== undefined && !d.conjuro ? danosDeRasgo(c.habilidades) : [];
  const turno = e.encuentro?.activo ? e.encuentro.turnoDesde : undefined;
  let salvaEmbestida: DatosAccionCriatura['salvacion'];
  /** El daño del golpe contra ese objetivo, con lo que toca ahora. */
  const partesDelGolpe = (id: string, objetivo: Actor, modo: Modo | undefined): { partes: ParteResuelta[]; cambios: string[]; embiste: boolean; /** Cuál de las partes se gana además como PV temporales (Skewer). */ conTemporales?: number } => {
    let conTemporales: number | undefined;
    const partes = [...d.danos], cambios: string[] = [], suTipo = d.danos[0]?.tipo ? { tipo: d.danos[0].tipo } : {};
    const mitad = (a: Pick<Actor, 'pvActual' | 'pvMax'>) => a.pvActual * 2 <= a.pvMax;
    const tiene = (x: IdCondicion) => objetivo.condiciones.some((y) => condicionDe(y) === x);
    const pasa: Record<DanoCondicional['cuando'], () => boolean> = {
      ventaja: () => modo === 'ventaja', 'objetivo-herido': () => objetivo.pvActual < objetivo.pvMax, 'objetivo-ensangrentado': () => mitad(objetivo), 'yo-ensangrentado': () => mitad(yo),
      asustado: () => tiene('asustado'), inconsciente: () => tiene('inconsciente'), agarrado: () => agarradoPor(e, id)?.origen === i.id, nunca: () => false,
    };
    const poner = (x: { formula: string; tipo?: string; sustituye?: true }) => {
      const parte = { formula: x.formula, ...(x.tipo ? { tipo: x.tipo } : suTipo) };
      if (x.sustituye) partes[0] = parte; else partes.push(parte);
    };
    for (const x of d.condicional ?? []) if (pasa[x.cuando]()) { poner(x); cambios.push(x.sustituye ? `Daño ${x.formula}` : `+${x.formula}`); }
    for (const x of deRasgo) {
      if (x.unaVez && (plan.unaVez?.includes(x.id) || (turno !== undefined && i.turnoHecho?.[`extra:${x.id}`] === turno))) continue;
      const vale = x.con === 'sorprendido' ? turno !== undefined && e.encuentro!.ronda === 1 && !!sorpresaDe(e, id)?.sorprendido : x.con === 'herido' ? d.cac && yo.pvActual <= x.hasta! : x.con === 'arma' ? d.cac && (h.nombre ?? '').toLowerCase().includes(x.arma!) : x.con === 'aliado' ? aliadoPegado(e, i.id, id) : modo !== 'desventaja' && (modo === 'ventaja' || aliadoPegado(e, i.id, id));
      if (!vale) continue;
      poner(x);
      cambios.push(`${x.nombre}: +${x.formula}`);
      if (x.temporales) conTemporales = partes.length - 1;
      if (x.unaVez) (plan.unaVez ??= []).push(x.id);
    }
    const cabe = !embestida?.tamanoMax || !objetivo.tamano || TAMANOS.indexOf(objetivo.tamano) <= TAMANOS.indexOf(embestida.tamanoMax);
    const embiste = !!embestida && cabe && piesDeEmbestida(e, i.id, id) >= embestida.pies;
    if (embiste) { if (embestida.dano) poner(embestida.dano); cambios.push(`${embestida.nombre}: ${embestida.pies} pies en línea recta${embestida.dano && !embestida.dano.sustituye ? `, +${embestida.dano.formula}` : ''}`); }
    return { partes, cambios, embiste, ...(conTemporales !== undefined ? { conTemporales } : {}) };
  };

  const sinEncanto = !!yo.inmuneCondiciones?.includes('hechizado') || yo.condiciones.some((x) => condicionDe(x) === 'ensordecido');
  /** «Cada uno tira su salvación»: las salvaciones esperan a su botón (salvacionesPendientes.ts). Los golpes a quien
   * puede reaccionar no: esos los lleva la ventana de respuesta (ventanaRespuesta.ts, P1). */
  const pedirSalv = salvacionesPedidas(e);
  for (const id of objetivos) {
    const objetivo = actorDe(e, id)!;
    let impacta = true;
    let critico = false;
    let s = d.salvacion;
    let modo: Modo | undefined;
    const det: DetalleGolpe = { actorId: id, impacta: true, impacto: [], otro: [], atacanteId: i.id, ...(sinEncanto ? { sinEncanto: true as const } : {}) };
    /** El daño del golpe antes de las defensas de nadie: el de un crítico y el que sería sin serlo. */
    const bruto: { tipo?: string; base: number; normal: number }[] = [];
    plan.detalle.push(det);
    // 2. El ataque
    if (d.ataque !== undefined) {
      // Con las fichas en el mapa, lo mismo que a un personaje: alcance largo, un enemigo pegado y la cobertura. En un ataque
      // de oportunidad el objetivo ya se ha ido: cuenta como a su alcance
      const alc = d.alcance && { ...(d.alcance.cuerpo !== undefined ? { cuerpo: d.alcance.cuerpo } : {}), ...(d.alcance.distancia !== undefined ? { normal: d.alcance.distancia } : {}), ...(d.alcance.largo !== undefined ? { largo: d.alcance.largo } : {}) };
      const ap = el.reaccion || !alc ? null : apuntarArma(e, e.mesa?.activa, i.id, id, alc, undefined, d.conjuro);
      const contra = ap ? { vent: ap.vent, desv: ap.motivos, autoCrit: !!ap.autoCrit, ayuda: ap.ayuda }
        : contraObjetivo(e, id, { cac: d.cac, atacante: i.id, ...(d.conjuro ? { conjuro: true as const } : {}), ...(el.objetivosA5?.includes(id) ? { pies: 5 } : el.reaccion ? { pies: alc?.cuerpo ?? 5 } : {}) });
      const quienHuye = el.reaccion ? e.personajes.find((q) => q.id === id) : undefined;
      const veloz = esquivaOportunidad(quienHuye) ?? esquivaAlIrse(e, quienHuye);
      if (veloz) contra.desv = [...contra.desv, `${veloz}: ataque de oportunidad`];
      if (contra.ayuda) plan.tarjeta.ayuda = contra.ayuda;
      const multiple = defensaMultiple(e, id, i.id), porGolpes = multiple?.ed === '2014' ? 4 : 0;
      const ca = objetivo.ca === undefined ? undefined : objetivo.ca + bonoCobertura(ap?.cobertura) + caPorAlcance(objetivo, d.cac) + porGolpes;
      let v = aplicar(valor(d.ataque, 'Ataque'), [...todosMods, ...restaAQuienAtaca(objetivo)], objetivosAtq);
      // [2024] El agotamiento resta 2 por nivel a cada prueba d20 (también a las criaturas)
      if (misCond.penD20) v = sumar(v, `Agotamiento ${misCond.agotamiento}`, -misCond.penD20);
      const vent = [...(v.vent ?? []), ...misCond.ventAtaques, ...contra.vent, ...(el.modo === 'ventaja' ? ['A mano'] : [])];
      if (contra.sinVentaja) vent.length = 0;
      const desv = [...(v.desv ?? []), ...misCond.desvAtaques, ...contra.desv, ...(el.modo === 'desventaja' ? ['A mano'] : [])];
      v = { ...v, ...(vent.length ? { vent } : {}), ...(desv.length ? { desv } : {}) };
      const prep = tiradaDeValor(v, `${nombre} · ataque contra ${objetivo.nombre}`, { salvacion: false });
      const t = crearTirada({
        quien: QUIEN_DM, nombre: i.nombre, estilo: ESTILO_DM, seleccion: prep.seleccion, modificador: prep.modificador, motivo: prep.motivo,
        ...(prep.modo ? { modo: prep.modo } : {}), ...(d.critMin ? { critMin: d.critMin } : {}), ...(i.oculta ? { privada: true } : {}),
      }, generar);
      modo = prep.modo;
      plan.dados.push(t);
      plan.tarjeta.tiradas.push({ tipo: 'ataque', etiqueta: `contra ${nombreDe(e, id)}`, tirada: t });
      const nat = natural(t);
      const n = total(t);
      critico = nat !== null && nat >= (d.critMin ?? 20);
      impacta = critico || (nat !== 1 && ca !== undefined ? n >= ca : nat !== 1);
      if (impacta && contra.autoCrit) { if (!critico) det.critSiempre = true; critico = true; }
      // Armadura de adamantina: «any critical hit against you becomes a normal hit»
      const dura = critico ? activosDe(e, id).find(quitaCriticos) : undefined;
      if (dura) { critico = false; delete det.critSiempre; res(id).cambios.push(`${dura.nombre}: el crítico es un golpe normal`); }
      // Los dobles de Mirror Image: el golpe se lo lleva uno (dobles.ts)
      const doble = golpeADoble(e, i.id, id, { total: n, critico, pifia: nat === 1, da: impacta }, generar, plan.dobles?.[id], ap ? e.mesa?.activa : undefined);
      if (doble?.desvia) { impacta = false; critico = false; delete det.critSiempre; det.fallado = true; }
      if (doble?.rompe) plan.dobles = { ...plan.dobles, [id]: (plan.dobles?.[id] ?? 0) + 1 };
      det.ataque = { total: n, nat, ...(ca !== undefined ? { ca } : {}), distancia: !d.cac, ...(d.conjuro ? { conjuro: true as const } : {}) };
      det.impacta = impacta;
      res(id).cambios.push(critico ? `¡Crítico! (${n}${ca !== undefined ? ` contra CA ${ca}` : ''})` : impacta ? `Impacta (${n}${ca !== undefined ? ` contra CA ${ca}` : ''})` : doble?.desvia ? `No le da a él (${n}${ca !== undefined ? ` contra CA ${ca}` : ''})` : nat === 1 ? 'Pifia: falla' : `Falla (${n} contra CA ${ca})`);
      if (doble) res(id).cambios.push(doble.texto);
      const porque = [textoContra({ vent: contra.vent, desv: contra.desv }), ap && bonoCobertura(ap.cobertura) ? `+${bonoCobertura(ap.cobertura)} a la CA por cobertura` : '', porGolpes ? `+${porGolpes} a la CA: ${multiple!.nombre}` : ''].filter(Boolean).join(' · ');
      if (porque) res(id).cambios.push(porque);
    }
    // 3 y 4. El daño del ataque, con sus defensas (el de la salvación va aparte si la acción lo tiene propio)
    const danoPropio = !(s && !s.danos?.length && d.ataque === undefined);
    if (impacta && danoPropio && (d.ataque !== undefined || !s)) {
      const golpe = partesDelGolpe(id, objetivo, modo);
      res(id).cambios.push(...golpe.cambios);
      // La salvación de la embestida (Charge, Pounce), si la acción no pide ya otra
      if (golpe.embiste && embestida?.salvacion && !s) s = salvaEmbestida = { ...embestida.salvacion, alSuperar: 'nada', soloSiImpacta: true, condicion: 'derribado' };
      const partes = [...golpe.partes, ...extrasDano, ...alImpactar.filter((x) => x.formula && !x.cura).map((x) => ({ formula: x.formula!, ...(x.tipo ? { tipo: tipoDano(x.tipo) } : {}) }))];
      let suma = 0, frenado = 0;
      const tirados = danosContra(id, partes, critico);
      // Ray of Enfeeblement de 2014: «deals only half damage with weapon attacks that use Strength». Del total, hacia abajo
      const aMedias = (ns: number[]) => (conFuerza && debilitada(i) ? mitadDelTotal(ns) : ns);
      const totales = aMedias(tirados.map(({ t }) => Math.max(0, total(t)))), sinCrit = aMedias(tirados.map(({ t, normal }) => Math.max(0, normal ?? total(t))));
      if (golpe.conTemporales !== undefined && totales[golpe.conTemporales]) {
        (plan.temporales ??= []).push({ actorId: i.id, n: totales[golpe.conTemporales] });
        res(i.id).cambios.push(`Hasta ${totales[golpe.conTemporales]} PV temporales`);
      }
      if (conFuerza && debilitada(i)) res(id).cambios.push('Ray of Enfeeblement: la mitad de daño');
      for (const [k, { tipo, normal }] of tirados.entries()) {
        // Heavy Armor Master quita antes de las resistencias, y una vez por golpe (pasivasDote.ts)
        const quita = reduccionArmadura(e, id, tipo, magico);
        const n = quita ? Math.min(quita.n - frenado, totales[k]) : 0;
        if (n > 0) { frenado += n; res(id).cambios.push(`${quita!.origen}: −${n} al daño`); }
        const base = Math.max(0, totales[k] - n), sinCritico = normal === undefined ? undefined : Math.max(0, sinCrit[k] - n);
        const aj = ajustarDano(objetivo, base, tipo, magico, d.plateada);
        det.impacto.push(parteGolpe(base, aj.dano, tipo, magico, d.plateada));
        if (sinCritico !== undefined) (det.normal ??= []).push(parteGolpe(sinCritico, ajustarDano(objetivo, sinCritico, tipo, magico, d.plateada).dano, tipo, magico, d.plateada));
        bruto.push({ ...(tipo ? { tipo } : {}), base, normal: sinCritico ?? base });
        suma += aj.dano;
        if (aj.defensa) res(id).cambios.push(`${aj.defensa === 'inmune' ? 'Inmune' : aj.defensa === 'resistente' ? 'Resiste' : 'Vulnerable'} al ${tipo ? nombreDano(tipo) : 'daño'}`);
      }
      sumarDano(id, suma);
      curarse(id, det.impacto);
      // Lo que pone el propio ataque al impactar, sin salvación (agarrado, derribado si es Mediano o menor…)
      const deja = estadosDeLeidas(id, d.siempre ?? [], undefined, d.ataque !== undefined);
      plan.estados.push(...deja.estados);
      res(id).cambios.push(...deja.cambios);
      if (golpe.embiste && embestida?.derriba) ponerEstado(id, 'derribado', embestida.nombre, undefined, true);
      // Las pasivas «al impactar» que ponen un estado
      for (const x of alImpactar.filter((y) => y.condicion)) ponerEstado(id, x.condicion!, x.nombre, x.salvacion, d.ataque !== undefined);
      // Las pasivas del objetivo «al recibir daño» cuerpo a cuerpo (Forma de fuego: quien le golpea a 5 pies se quema)
      const pj = suma > 0 ? e.personajes.find((x) => x.id === id) : undefined;
      for (const x of pj ? represaliasDe(e, pj, { cac: d.cac, partes: det.impacto.map((y) => ({ tipo: y.tipo, dano: y.n })) }) : []) {
        const aj = ajustarDano(yo, x.dano, x.tipo, true);
        sumarDano(i.id, aj.dano);
        det.devuelto = (det.devuelto ?? 0) + aj.dano;
        res(i.id).cambios.push(`${x.nombre} de ${nombreDe(e, id)}: ${aj.dano} de daño ${nombreDano(x.tipo)}`);
      }
      // Y lo que quema a quien le golpea: su cuerpo o un conjuro (devolverGolpe.ts)
      const devuelve = represaliasContra(e, i.id, id, { cac: d.cac }).filter((x) => !x.gasta || !plan.devueltos?.some((y) => y.efectoId === x.gasta!.efectoId));
      for (const x of devuelve) {
        const t = tirarFormula(i, x.dados, `${x.nombre} · contra ${i.nombre}`, generar);
        if (!t) continue;
        plan.dados.push(t);
        const tipo = x.tipo;
        if (x.gasta) (plan.devueltos ??= []).push(x.gasta);
        plan.tarjeta.tiradas.push({ tipo: 'dano', etiqueta: `${x.nombre} → ${i.nombre}`, tirada: t });
        const aj = ajustarDano(yo, Math.max(0, total(t)), tipo, true);
        sumarDano(i.id, aj.dano);
        det.devuelto = (det.devuelto ?? 0) + aj.dano;
        res(i.id).cambios.push(`${x.nombre} de ${nombreDe(e, id)}: ${aj.dano} de daño${tipo ? ` ${nombreDano(tipo)}` : ''}`);
      }
    }
    // Instinctive Charm (desviar.ts): si puede desviar el golpe, se deja tirado cómo le iría a cada otro
    const desvio = d.ataque !== undefined ? desvioDe(e, id, i.id) : null;
    if (desvio) {
      // Si contra él ha fallado, el daño contra el otro no se ha tirado: se tira aparte, sin enseñarlo
      if (!impacta) for (const { t, tipo } of tirarDanos([...d.danos, ...extrasDano], false, 'daño')) bruto.push({ ...(tipo ? { tipo } : {}), base: Math.max(0, total(t)), normal: Math.max(0, total(t)) });
      const x = prepararDesvio(e, det, { ...desvio, alcance: d.alcance, cac: d.cac, magico, plateada: d.plateada, bruto, mas: !!h.ataque?.impacto?.length || !!s?.soloSiImpacta || alImpactar.some((y) => y.condicion) }, generar);
      if (x) det.desvio = x;
    }
    // 5. La salvación, si le afecta («a creature other than an elf or undead»)
    const libra = s && (!s.soloSiImpacta || impacta) ? noLeAfecta(e, id, s.aQuien) : null;
    if (libra) { res(id).cambios.push(`${nombre}: no le afecta, ${libra}`); s = undefined; }
    // Lo que frena, quita la reacción, da desventaja…: lo del impacto, con él; lo de la salvación, según salga
    const efectosDe = (...cuando: Secuela['cuando'][]) => efectosDeSecuelas(e, i, id, h, secuelas.filter((x) => cuando.includes(x.cuando)), s);
    const conSecuelas = (donde: 'impacta' | 'otras', ...cuando: Secuela['cuando'][]) => {
      const efectos = efectosDe(...cuando);
      if (!efectos.length) return;
      det.secuelas = { ...det.secuelas, [donde]: [...(det.secuelas?.[donde] ?? []), ...efectos] };
      res(id).cambios.push(...efectos.map(lemaSecuela));
    };
    if (impacta && d.ataque !== undefined) conSecuelas('impacta', 'impacta');
    // El mordisco que drena: con la salvación resuelta aquí, al aplicar; con la suya pendiente, en su rama
    const marcarDrenaje = () => { if (!drena) return; const { siFalla: _s, ...x } = drena; det.drena = { ...x, nombre }; res(id).cambios.push(lemaDrenaje(x)); };
    if (drena && (s ? s.soloSiImpacta && !drena.siFalla && impacta : impacta)) marcarDrenaje();
    // La armadura o el arma que corroe, si lleva algo que se corroa
    const corroido = corroe ? corroidoDe(e, id, corroe, nombre) : null;
    const marcarCorrosion = (siempre: boolean) => { if (!corroido) return; det.corroe = { ...corroido, ...(siempre ? { siempre: true as const } : {}) }; res(id).cambios.push(dichoCorrosion(e, corroido)); };
    if (impacta && d.ataque !== undefined && !corroe?.siFalla) marcarCorrosion(false);
    if (s && (!s.soloSiImpacta || impacta) && pedirSalv) {
      // Cada uno tira la suya con su botón (salvacionesPendientes.ts): el daño se tira ya y cada rama queda calculada
      const partes = s.danos?.length ? s.danos : !d.ataque && d.danos.length ? d.danos : [];
      const tiradasS = partes.length ? danosContra(id, partes, false) : [];
      const evade = s.alSuperar === 'mitad' && evasionDe(e, id, s.car);
      const baseSi = (supera: boolean) => {
        const bases = quitarMitad(tiradasS.map(({ t }) => Math.max(0, total(t))), supera, s.alSuperar, evade);
        return tiradasS.map(({ tipo }, k) => ({ ...(tipo ? { tipo } : {}), base: bases[k] }));
      };
      const danoSi = (supera: boolean) => baseSi(supera).reduce((n, p) => n + ajustarDano(objetivo, p.base, p.tipo, true).dano, 0);
      const deja = estadosDeLeidas(id, (s.falla ?? []).filter((x) => !x.porCinco), s), cinco = estadosDeLeidas(id, (s.falla ?? []).filter((x) => x.porCinco), s, false, deja.estados), igual = estadosDeLeidas(id, s.supera ?? [], s);
      const cae = caeACero(s, objetivo);
      const drenaSi = (supera: boolean): { drena?: DrenajeHecho } => {
        if (!drena || det.drena || (drena.siFalla && supera)) return {};
        const { siFalla: _s, ...x } = drena;
        const n = danoDrenado(x, drena.siFalla ? det.impacto : baseSi(supera).map((y) => ({ tipo: y.tipo, n: ajustarDano(objetivo, y.base, y.tipo, true).dano })));
        return n > 0 ? { drena: { ...x, n, de: i.id, nombre } } : {};
      };
      const leDrena = (x: { drena?: DrenajeHecho }) => (x.drena ? [lemaDrenaje(x.drena)] : []);
      res(id).pendiente = {
        tipo: 'salvacion', car: s.car, cd: s.cd,
        falla: {
          ...(cae ? { dano: objetivo.pvActual + colchon(objetivo) } : tiradasS.length ? { dano: danoSi(false), partes: baseSi(false) } : {}), ...consecuencias([...deja.estados, ...dormido(id)], i.id),
          ...(efectosDe('falla', 'siempre').length ? { efectos: efectosDe('falla', 'siempre') } : {}), ...drenaSi(false), ...(corroido && corroe?.siFalla ? { corroe: corroido } : {}), ...(cinco.estados.length ? { porCinco: { ...consecuencias(cinco.estados, i.id), cambios: cinco.cambios } } : {}),
          cambios: [...(evade ? ['Evasión'] : []), ...(cae ? ['Cae a 0 PV'] : []), ...deja.cambios, ...efectosDe('falla', 'siempre').map(lemaSecuela), ...leDrena(drenaSi(false)), ...(corroido && corroe?.siFalla ? [dichoCorrosion(e, corroido)] : []), ...(s.alFallar && !drena?.siFalla && !corroe?.siFalla ? [s.alFallar] : [])],
        },
        supera: { ...(tiradasS.length ? { dano: danoSi(true), partes: baseSi(true) } : {}), ...consecuencias([...igual.estados, ...dormido(id)], i.id), ...(efectosDe('siempre').length ? { efectos: efectosDe('siempre') } : {}), ...drenaSi(true), ...(evade || igual.cambios.length || efectosDe('siempre').length || drenaSi(true).drena ? { cambios: [...efectosDe('siempre').map(lemaSecuela), ...(evade ? ['Evasión'] : []), ...igual.cambios, ...leDrena(drenaSi(true))] } : {}) },
      };
    } else if (s && (!s.soloSiImpacta || impacta)) {
      const st = tirarSalvacion(e, id, s.car, s.cd, `Salvación de ${ABREV_CAR[s.car]} · ${nombre} (CD ${s.cd})`, generar, undefined,
        ventajaContraCondicion(e, id, (s.falla ?? []).map((x) => x.condicion), (s.danos ?? []).map((x) => x.tipo)));
      if (st) {
        plan.dados.push(st.tirada);
        res(id).salvacion = salvacionDeTirada(st.tirada, s.car, s.cd);
        const partes = s.danos?.length ? s.danos : !d.ataque && d.danos.length ? d.danos : [];
        if (partes.length) {
          let suma = 0;
          const tiradasD = danosContra(id, partes, false);
          const evade = s.alSuperar === 'mitad' && evasionDe(e, id, s.car);
          const bases = quitarMitad(tiradasD.map(({ t }) => Math.max(0, total(t))), st.supera, s.alSuperar, evade);
          for (const [k, { tipo }] of tiradasD.entries()) {
            // Lo que pide salvación no es un ataque: la resistencia «de ataques no mágicos» no la para
            // [5e] Evasión (el aliento de un dragón, con salvación de Destreza a mitad): nada si la supera, la mitad si no
            const base = bases[k];
            const aj = ajustarDano(objetivo, base, tipo, true);
            (s.soloSiImpacta && d.ataque !== undefined ? det.impacto : det.otro).push(parteGolpe(base, aj.dano, tipo, true));
            if (det.normal && s.soloSiImpacta) det.normal.push(parteGolpe(base, aj.dano, tipo, true));
            if (evade && !evasionAnotada.has(id)) { evasionAnotada.add(id); res(id).cambios.push('Evasión'); }
            suma += aj.dano;
            if (aj.defensa) res(id).cambios.push(`${aj.defensa === 'inmune' ? 'Inmune' : aj.defensa === 'resistente' ? 'Resiste' : 'Vulnerable'} al ${tipo ? nombreDano(tipo) : 'daño'}`);
          }
          sumarDano(id, suma);
          curarse(id, s.soloSiImpacta && d.ataque !== undefined ? det.impacto : det.otro);
        }
        const deImpacto = s.soloSiImpacta && d.ataque !== undefined;
        if (!st.supera && caeACero(s, objetivo)) { const n = objetivo.pvActual + colchon(objetivo); (deImpacto ? det.impacto : det.otro).push(parteGolpe(n, n, undefined, true)); sumarDano(id, n); res(id).cambios.push('Cae a 0 PV'); }
        const porCinco = total(st.tirada) <= s.cd - 5;
        const deja = estadosDeLeidas(id, st.supera ? s.supera ?? [] : (s.falla ?? []).filter((x) => !x.porCinco || porCinco), s, deImpacto);
        plan.estados.push(...deja.estados, ...dormido(id));
        res(id).cambios.push(...deja.cambios);
        if (!st.supera && corroe?.siFalla) marcarCorrosion(!deImpacto);
        if (!st.supera && s.alFallar && !drena?.siFalla && !corroe?.siFalla) res(id).cambios.push(s.alFallar);
        if (!det.drena && !(drena?.siFalla && st.supera)) marcarDrenaje();
        conSecuelas(s.soloSiImpacta && d.ataque !== undefined ? 'impacta' : 'otras', ...(st.supera ? ['siempre'] as const : ['falla', 'siempre'] as const));
      }
    }
  }

  /** Los estados que dejan esas condiciones a ese objetivo, sin las que no le caben o a las que es inmune, y lo que dice la tarjeta. */
  function estadosDeLeidas(id: string, leidas: readonly CondicionQueDeja[], salv?: { car: Caracteristica; cd: number }, deImpacto = false, ya: readonly EstadoGolpe[] = []): { estados: EstadoGolpe[]; cambios: string[] } {
    const a = actorDe(e, id), estados: EstadoGolpe[] = [], cambios: string[] = [];
    const inmune = (x: string) => !!a?.inmuneCondiciones?.includes(condicionDe(x) ?? x);
    const dura = (x: CondicionQueDeja) => ({
      ...(x.duracion ? { duracion: conTurno(x.duracion.tipo === 'turno' && x.deQuien ? { ...x.duracion, de: i!.id } : x.duracion, e) } : {}),
      ...(x.repite && salv ? { salvacion: { car: salv.car, cd: salv.cd, cuando: x.repite } } : {}), ...(x.alDano ? { alDano: x.alDano } : {}),
    });
    for (const x of a ? leidas : []) {
      if (x.siAgarrado && agarradoPor(e, id)?.origen !== i!.id) { if (d.ataque === undefined) cambios.push('No lo tiene agarrado'); continue; }
      if (x.tamanoMax && a!.tamano && TAMANOS.indexOf(a!.tamano) > TAMANOS.indexOf(x.tamanoMax)) { cambios.push(`Demasiado grande para quedar ${x.condicion}`); continue; }
      if (inmune(x.condicion)) { cambios.push(`Inmune a ${x.condicion}`); continue; }
      // Lo que cuelga de otra solo llega si ha llegado la otra
      if (x.mientras && ![...plan.estados.filter((y) => y.actorId === id), ...estados, ...ya].some((y) => y.condicion === x.mientras)) continue;
      const despues = (x.despues ?? []).filter((y) => !inmune(y.condicion)).map((y) => ({ condicion: y.condicion, ...dura(y) }));
      estados.push({
        actorId: id, condicion: x.condicion, fuente: x.nota ? `${nombre} (${x.nota})` : nombre, ...(deImpacto ? { deImpacto: true } : {}), ...dura(x), ...(x.escapeCd ? { escapeCd: x.escapeCd } : {}),
        ...(x.mientras ? { mientras: x.mientras } : {}), ...(x.porTurno ? { porTurno: x.porTurno } : {}), ...(despues.length ? { alFallar: despues } : {}), ...(x.condicion === TRAGADO ? { quita: ['agarrado'] } : {}),
      });
      cambios.push(`Queda ${x.condicion}`);
    }
    return { estados, cambios };
  }
  /** [2014] El veneno de la araña: a 0 PV, estable, envenenado una hora y paralizado mientras tanto. */
  function dormido(id: string): EstadoGolpe[] {
    if (!d.duerme || !e.personajes.some((x) => x.id === id)) return [];
    const base = { actorId: id, fuente: nombre, siCae: true as const, ...(d.ataque !== undefined ? { deImpacto: true } : {}) };
    return [{ ...base, condicion: 'envenenado', duracion: { tipo: 'tiempo', segundos: 3600 } }, { ...base, condicion: 'paralizado', mientras: 'envenenado' }];
  }

  function ponerEstado(id: string, condicion: string, fuente: string, salv?: { car: Caracteristica; cd: number }, deImpacto = false) {
    const a = actorDe(e, id);
    if (!a) return;
    const clave = condicionDe(condicion) ?? condicion;
    if ((a.inmuneCondiciones ?? []).includes(clave)) { res(id).cambios.push(`Inmune a ${condicion}`); return; }
    if (salv) {
      const st = tirarSalvacion(e, id, salv.car, salv.cd, `Salvación de ${ABREV_CAR[salv.car]} · ${fuente} (CD ${salv.cd})`, generar, undefined, ventajaContraCondicion(e, id, [condicion]));
      if (st) { plan.dados.push(st.tirada); if (st.supera) { res(id).cambios.push(`Se libra de ${condicion}`); return; } }
    }
    plan.estados.push({ actorId: id, condicion, fuente, ...(deImpacto ? { deImpacto: true } : {}) });
    res(id).cambios.push(`Queda ${condicion}`);
  }

  // 6. Lo que cura o los PV temporales que da: una tirada para todos
  if (d.ayuda) {
    plan.detalle = []; // no es un golpe: nadie tiene que responder
    const { que, formula, fijo = 0, quien, animo, aCambio, soloElla } = d.ayuda, etiqueta = que === 'cura' ? 'curación' : 'PV temporales';
    const t = formula ? tirarFormula(i, formula, `${nombre} · ${etiqueta}`, generar) : null;
    if (t) { plan.dados.push(t); plan.tarjeta.tiradas.push({ tipo: que === 'cura' ? 'curacion' : 'otra', etiqueta, tirada: t }); }
    const n = Math.max(0, t ? total(t) : fijo);
    const aQuien = quien === 'propia' ? [i.id] : objetivos;
    for (const id of animo ? aQuien : []) {
      for (const [n, ef] of [animo!, ...(aCambio ? [aCambio] : [])].entries()) {
        (plan.animos ??= []).push({ actorId: id, efecto: { ...ef, id: `animo:${h.id}${n ? '-2' : ''}`, lanzadorId: i.id, ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}), duracion: ef.duracion.tipo === 'turno' && ef.duracion.enTurno === undefined ? { ...ef.duracion, de: i.id } : ef.duracion } });
      }
      res(id).cambios.push(`Queda con ${nombre}`);
    }
    for (const id of !que ? [] : soloElla ? [i.id] : aQuien) {
      const a = actorDe(e, id)!, pj = e.personajes.find((x) => x.id === id);
      if (que === 'cura' && pj && estaMuerto(pj)) { res(id).cambios.push('Ha muerto: una curación normal no le hace efecto'); continue; }
      if (que === 'cura') { plan.curas.push({ actorId: id, n }); res(id).cambios.push(`PV ${a.pvActual} → ${Math.max(a.pvActual, Math.min(a.pvMax, a.pvActual + n))}`); continue; }
      (plan.temporales ??= []).push({ actorId: id, n });
      res(id).cambios.push(a.pvTemporales >= n ? `Se queda con sus ${a.pvTemporales} PV temporales` : `${n} PV temporales`);
    }
  }

  // 7. Lo que baja la vida de cada uno (y la concentración de quien la tenga)
  for (const [id, n] of danoA) {
    const a = actorDe(e, id)!;
    const despues = Math.max(0, a.pvActual - Math.max(0, n - colchon(a)));
    const conc = cdPorDano(e, id, n - pvGuarda(a));
    golpes.push({ personajeId: id, nombre: nombreDe(e, id), n, pvAntes: a.pvActual, pvDespues: despues, pvMax: a.pvMax, ...(conc ? { concentracion: conc } : {}) });
    if (n > 0) plan.danos.push({ actorId: id, n, ...tiposEn(plan.detalle, id), ...(plan.detalle.some((d) => d.actorId === id && esCritico(d)) ? { critico: true as const } : {}) });
  }
  // Una acción sin nada que resolver (un rugido, una orden): solo se anuncia y gasta lo suyo
  plan.tarjeta.objetivos = [...resultados.values()];
  if (golpes.length) plan.tarjeta.golpes = golpes;
  const atacados = ataquesDe(plan.detalle);
  if (atacados.length) plan.tarjeta.ataques = atacados;
  const s = d.salvacion ?? salvaEmbestida;
  if (s) plan.tarjeta.salvacion = { car: s.car, cd: s.cd, exito: s.alSuperar === 'mitad' ? 'mitad de daño' : 'no le afecta', ...(s.alFallar ? { alFallar: s.alFallar } : {}), ...(s.soloSiImpacta ? { soloSiImpacta: true } : {}) };
  const nombres = plan.tarjeta.objetivos.map((x) => x.nombre);
  plan.texto = `${i.nombre}: ${nombre}${nombres.length ? ` → ${nombres.join(', ')}` : ''}`;
  return { ok: true, plan };
}

/** A quién ha atacado y si le da, para quien pueda contraatacar (contraataque.ts). */
const ataquesDe = (detalle: readonly DetalleGolpe[]) => detalle.flatMap((d) => (d.ataque ? [{ actorId: d.actorId, impacta: d.impacta, cac: !d.ataque.distancia }] : []));

/** El d20 que cuenta (con ventaja, el mayor; con desventaja, el menor). */
function natural(t: Tirada): number | null {
  const d20 = t.dados.filter((x) => x.tipo === 'd20').map((x) => x.valor);
  if (!d20.length) return null;
  return t.modo === 'ventaja' ? Math.max(...d20) : t.modo === 'desventaja' ? Math.min(...d20) : d20[0];
}

/** [2024] Blade Ward: «Whenever a creature makes an attack roll against you before the spell ends, the attacker subtracts 1d4 from the attack roll». */
const restaAQuienAtaca = (a: { efectos: EfectoTemporal[] }): ModActivo[] =>
  a.efectos.flatMap((ef) => (ef.modificadores.some((m) => /^Quien te ataque resta 1d4/.test(m.texto ?? '')) ? [{ objetivo: 'ataque' as const, dado: '-1d4', origen: ef.nombre, objetoId: ef.id }] : []));

/** Apunta lo que solo vale una vez por turno (Martial Advantage, Sneak Attack). */
function marcarUnaVez(e: Estado, plan: PlanAtaqueCriatura): Estado {
  const turno = e.encuentro?.activo ? e.encuentro.turnoDesde : undefined;
  if (turno === undefined || !plan.unaVez?.length) return e;
  return conInstancia(e, plan.instanciaId, (x) => ({ ...x, turnoHecho: { ...x.turnoHecho, ...Object.fromEntries(plan.unaVez!.map((id) => [`extra:${id}`, turno])) } }));
}

const sinDobles = (e0: Estado, plan: PlanAtaqueCriatura, e = marcarUnaVez(e0, plan)) => (plan.devueltos ?? []).reduce(gastarRepresalia, Object.entries(plan.dobles ?? {}).reduce((r, [id, n]) => romperDobles(r, id, n), e));

/** Lo que era para «su siguiente ataque» o «el siguiente contra él» se gasta con este (trasGolpe.ts). */
const alAtacar = (e: Estado, id: string, entrada: EntradaRegistro): Estado => {
  const l = entrada.tipo === 'lanzamiento' ? entrada.lanzamiento.ataques : undefined;
  return l?.length ? trasAtacar(e, id, l.map((x) => x.actorId)) : e;
};

/** Aplica el ataque preparado: gasta su coste, baja la vida, pone los estados y deja la tarjeta. Falla si ya no puede. */
export function aplicarAtaqueCriatura(e: Estado, plan: PlanAtaqueCriatura, entrada: EntradaRegistro): Estado {
  if ((e.registro ?? []).some((x) => x.id === entrada.id)) return e;
  const i = instancia(e, plan.instanciaId);
  const h = i && habilidadDePlan(plantillaDe(e, i), plan);
  if (!i || !h) throw new Error('Esa criatura o su acción ya no están');
  const m = plan.rafaga ? null : motivoNoPuede(e, i, h);
  if (m) throw new Error(m);
  if (plan.rafaga) {
    // Lo que estalla al morir sale una vez por muerte; otra ventana puede haberlo sacado ya
    const alMorir = leerRafaga({ ...h, tipo: 'rasgo' })?.cuando === 'morir';
    if (alMorir && i.explota !== h.id) return e;
    const sin = alMorir ? conInstancia(e, i.id, (x) => { const { explota: _x, ...resto } = x; return resto; }) : e;
    return anotar(aplicarResultado(sin, i.id, plan.danos, plan.curas, plan.estados, entrada.fecha), entrada);
  }
  const r = drenar(aplicarResultado(sinDobles(alAtacar(gastarCoste(e, i, h), i.id, entrada), plan), plan.instanciaId, plan.danos, plan.curas, plan.estados, entrada.fecha), plan.instanciaId, plan.detalle);
  // Diabolic Ward: al atacar deja de protegerle hasta su siguiente turno (defensaCriatura.ts)
  const sinGuarda = plan.detalle.some((x) => x.ataque) ? seApagaAlAtacar(e, i.id) : null;
  const conTemp = (plan.temporales ?? []).reduce((x, { actorId, n }) => ((actorDe(x, actorId)?.pvTemporales ?? n) < n ? fijarPvTemporalesActor(x, actorId, n) : x), r);
  const animados = (plan.animos ?? []).reduce((x, { actorId, efecto }) => (actorDe(x, actorId) ? aplicarEfecto(x, [actorId], efecto) : x), sinGuarda ? aplicarEfecto(conTemp, [i.id], sinGuarda) : conTemp);
  return anotar(usarCaPropia(usarInvisible(animados, i.id, h), i.id, h, plan.tarjeta.objetivos[0]?.personajeId), entrada);
}

/** Lo que deja y lo que drena cada golpe, con el daño que ha llegado. */
const drenar = (e: Estado, de: string, detalle: readonly DetalleGolpe[]) => drenajesDe(de, detalle).reduce((r, x) => (actorDe(r, x.actorId) ? aplicarDrenaje(r, x.actorId, x.d) : r), corroer(dejarSecuelas(e, detalle), detalle));

const corroer = (e: Estado, detalle: readonly DetalleGolpe[]) => detalle.reduce((r, x) => (x.corroe && (x.corroe.siempre || x.impacta) ? aplicarCorrosion(r, x.corroe) : r), e);

/** Baja la vida, cura y pone los estados (el daño ya lleva contadas sus defensas: se aplica tal cual). */
function aplicarResultado(e: Estado, instanciaId: string, danos: readonly { actorId: string; n: number; critico?: true; tipos?: string[] }[], curas: readonly { actorId: string; n: number }[], estados: readonly EstadoGolpe[], desde: number): Estado {
  let r = e;
  for (const { actorId, n, critico, tipos } of danos) if (actorDe(r, actorId)) r = danarAjustado(r, actorId, n, !!critico, tipos);
  for (const { actorId, n } of curas) if (actorDe(r, actorId)) r = curarActor(r, actorId, n);
  for (const x of estados) if (actorDe(r, x.actorId) && !x.siCae) r = aplicarConsecuencia(r, x.actorId, consecuencias([x], instanciaId, desde));
  // El veneno que duerme, si estaba en pie y con este golpe ha caído
  for (const id of new Set(estados.filter((x) => x.siCae).map((x) => x.actorId))) {
    const c = consecuencias(estados.filter((x) => x.siCae && x.actorId === id), instanciaId, desde).siCae;
    if (c && (actorDe(e, id)?.pvActual ?? 0) > 0) r = alCaer(r, id, c);
  }
  return r;
}

/** Los estados de un golpe, como lo que deja una salvación pendiente: cada uno con su detalle. */
function consecuencias(todos: readonly EstadoGolpe[], origen: string, desde = 0): Consecuencia {
  const caido = todos.filter((x) => x.siCae).map(({ siCae: _s, ...x }) => x);
  if (caido.length) return { ...consecuencias(todos.filter((x) => !x.siCae), origen, desde), siCae: consecuencias(caido, origen, desde) };
  const [primera, ...mas] = todos.map(({ actorId: _a, deImpacto: _d, condicion, quita, ...detalle }) => ({ condiciones: { anadir: [condicion], ...(quita ? { quitar: quita } : {}), detalle: { origen, desde, ...detalle } } }));
  return { ...primera, ...(mas.length ? { mas } : {}) };
}

/** Por qué no le afecta esa salvación («es muerto viviente»); null si le afecta. */
function noLeAfecta(e: Estado, id: string, q: AQuienNo | undefined): string | null {
  if (!q) return null;
  const p = e.personajes.find((x) => x.id === id), t = tipoDeActor(e, id);
  if (q.elfos && /\b(?:elf[oa]?|elves|drow|eladrin|shadar-kai)\b/i.test(p ? p.raza.replace(/\b(?:half|semi|medio)[ -]?elf[oa]?\b/gi, '') : `${instancia(e, id)?.nombre ?? ''} ${actorDe(e, id)?.plantilla?.nombre ?? ''}`)) return 'es elfo';
  return t && q.no?.includes(t) ? `es ${t}` : t && q.solo && q.solo !== t ? `no es ${q.solo}` : null;
}

const caeACero = (s: NonNullable<DatosAccionCriatura['salvacion']>, a: Actor) => !!s.aCero && (s.aCero.hasta === undefined || a.pvActual <= s.aCero.hasta);

/**
 * Ventana de respuesta (ventanaRespuesta.ts): gasta lo que cuesta y deja la tarjeta en el registro esperando las
 * reacciones de `quienes` hasta `hasta`, sin tocar todavía la vida ni los estados de nadie.
 */
export function anunciarAtaqueCriatura(e: Estado, plan: PlanAtaqueCriatura, entrada: EntradaRegistro, hasta: number, quienes: EsperaRespuesta['quienes'], alMaster = false): Estado {
  if ((e.registro ?? []).some((x) => x.id === entrada.id)) return e;
  if (entrada.tipo !== 'lanzamiento') throw new Error('La tarjeta del ataque no es válida');
  const i = instancia(e, plan.instanciaId);
  const h = i && habilidadDePlan(plantillaDe(e, i), plan);
  if (!i || !h) throw new Error('Esa criatura o su acción ya no están');
  const m = plan.rafaga ? null : motivoNoPuede(e, i, h);
  if (m) throw new Error(m);
  const espera: EsperaRespuesta = { hasta, quienes, respuestas: {}, atacanteId: plan.instanciaId, detalle: plan.detalle, estados: plan.estados, curas: plan.curas, ...(alMaster ? { alMaster: true as const } : {}) };
  // Las filas de daño aún no van en la tarjeta: mientras espera, la tarjeta las calcula de `espera` (lo que pasará si
  // nadie hace nada); al resolver se ponen las de verdad, sumadas a las de las salvaciones que se tiren mientras
  const { golpes: _g, ...sinGolpes } = entrada.lanzamiento;
  return anotar(sinDobles(alAtacar(gastarCoste(e, i, h), i.id, entrada), plan), { ...entrada, lanzamiento: { ...sinGolpes, espera } });
}

/**
 * Aplica el golpe que esperaba (con lo que hayan cambiado las reacciones) y deja la tarjeta como cualquier otra. Si ya
 * no espera (otro navegador lo resolvió antes), no hace nada: es repetible.
 */
export function resolverAtaqueCriatura(e: Estado, entradaId: string): Estado {
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  if (!x || x.tipo !== 'lanzamiento' || !x.lanzamiento.espera) return e;
  const w = x.lanzamiento.espera;
  // Si mientras tanto alguien ya tiró su salvación pendiente (salvacionesPendientes.ts), su fila de daño se suma
  const previos = x.lanzamiento.golpes ?? [];
  const nuevos = golpesDe(e, w.atacanteId, w.detalle);
  const golpes = [
    ...previos.filter((g) => !nuevos.some((n) => n.personajeId === g.personajeId)),
    ...nuevos.map((n) => { const p = previos.find((g) => g.personajeId === n.personajeId); return p ? { ...n, n: n.n + p.n } : n; }),
  ];
  const r = drenar(aplicarResultado(e, w.atacanteId, danosDe(w.atacanteId, w.detalle), w.curas, estadosDe(w.estados, w.detalle), x.fecha), w.atacanteId, w.detalle);
  const { espera: _w, golpes: _g, ...resto0 } = x.lanzamiento;
  // La salvación que solo pide el impacto ya no toca si una reacción lo ha hecho fallar
  const libre = (id: string) => !!resto0.salvacion?.soloSiImpacta && w.detalle.some((d) => d.actorId === id && d.ataque && !d.impacta);
  const resto = { ...resto0, objetivos: resto0.objetivos.map((o) => { if (!o.pendiente || !libre(o.personajeId)) return o; const { pendiente: _p, ...sin } = o; return sin; }) };
  const ataques = ataquesDe(w.detalle);
  const tarjeta: TarjetaLanzamiento = { ...resto, ...(golpes.length ? { golpes } : {}), ...(ataques.length ? { ataques } : {}) };
  return { ...r, registro: (r.registro ?? []).map((y) => (y.id === entradaId ? { ...x, lanzamiento: tarjeta } : y)) };
}

// ── Pasivas manuales y reponer ─────────────────────────────────────

const conInstancia = (e: Estado, id: string, f: (i: Instancia) => Instancia): Estado => {
  if (!instancia(e, id)) throw new Error('Esa criatura ya no está en la mesa');
  return { ...e, instancias: (e.instancias ?? []).map((x) => (x.id === id ? f(x) : x)) };
};

/**
 * Enciende o apaga una pasiva de activación manual (el Máster decide cuándo cuenta: «Furia», «Forma de niebla»): se
 * pone como un efecto de la instancia, con sus modificadores, hasta que se apague.
 */
export function encenderPasiva(e: Estado, instanciaId: string, habilidadId: string, encendida: boolean, _fecha?: number): Estado {
  const i = instancia(e, instanciaId);
  const h = i && plantillaDe(e, i)?.habilidades.find((x) => x.id === habilidadId);
  if (!i || !h) throw new Error('Esa pasiva ya no está en su ficha');
  const id = idPasiva(h);
  const sin = (i.efectos ?? []).filter((x) => x.id !== id);
  if (!encendida && sin.length === (i.efectos ?? []).length) return e;
  if (encendida && sin.length !== (i.efectos ?? []).length) return e;
  const efectos = encendida ? [...sin, { ...efectoDePasiva(h), id }] : sin;
  return conInstancia(e, instanciaId, (x) => { const { efectos: _e, ...resto } = x; return efectos.length ? { ...resto, efectos } : resto; });
}

/** Le devuelve sus espacios de conjuro, sus usos, sus recargas y sus acciones legendarias. */
export function reponerCriatura(e: Estado, instanciaId: string): Estado {
  return conInstancia(e, instanciaId, (x) => {
    const { espaciosGastados: _g, usosGastados: _u, recargando: _r, legendarias, ...resto } = x;
    const leg = legendarias?.max !== undefined ? { legendarias: { max: legendarias.max } } : {};
    return { ...resto, ...leg };
  });
}
