// Revelación celestial, la transformación del aasimar. [2024, PHB] Al llegar a nivel 3 se transforma como acción adicional y
// elige la forma cada vez: Heavenly Wings, Inner Radiance o Necrotic Shroud. [2014, MPMM] La forma es la de su linaje (Radiant
// Soul, Radiant Consumption, Necrotic Shroud). Dura 1 minuto y, una vez en cada uno de sus turnos, suma su bonificador de
// competencia al daño de un ataque o un conjuro. Su ventana es ui/RevelacionAasimar.tsx.
//
// También el daño que hace un efecto al acabar el turno de quien lo lleva a las criaturas de alrededor (`EfectoTemporal.aura`):
// lo aplica turnos.ts. Puro y repetible: la cantidad es fija, no tira nada.

import { actorDe, danarActor, instancia } from './actor';
import type { Edicion } from './ediciones';
import { hoja } from './hoja';
import { afiliacionDe } from './hudMesa';
import { efecto, hastaTurno, nota, tiempo } from './piezasRasgo';
import { piesActores } from './proteger';
import type { OpcionRasgo, RecetaRasgo } from './rasgosAuto';
import { bonoCompetencia, nivelTotal, primerNombre } from './reglas';
import { norm } from './texto';
import type { Estado, HabilidadPj, Modificador, Personaje } from './tipos';
import { MINUTO } from './uso';

export type FormaAasimar = 'alas' | 'resplandor' | 'sudario';

/** Los pies del Resplandor interior y del Sudario necrótico, en las dos ediciones. */
export const RADIO_REVELACION = 10;
const NIVEL = 3;
const NOMBRE_EFECTO = 'Revelación celestial';

interface DatosForma { id: FormaAasimar; texto: string; /** Su nombre en cada libro. */ libro: Record<Edicion, string>; re: RegExp; tipo: 'radiante' | 'necrótico'; icono: string }
export const FORMAS_AASIMAR: DatosForma[] = [
  { id: 'alas', texto: 'Alas celestiales', libro: { 2014: 'Radiant Soul', 2024: 'Heavenly Wings' }, re: /radiant soul|alma radiante|heavenly wings|alas/, tipo: 'radiante', icono: 'fly' },
  { id: 'resplandor', texto: 'Resplandor interior', libro: { 2014: 'Radiant Consumption', 2024: 'Inner Radiance' }, re: /radiant consumption|consuncion|inner radiance|resplandor/, tipo: 'radiante', icono: 'radiance of the dawn' },
  { id: 'sudario', texto: 'Sudario necrótico', libro: { 2014: 'Necrotic Shroud', 2024: 'Necrotic Shroud' }, re: /necrotic|necrotica|sudario|shroud/, tipo: 'necrótico', icono: 'umbral shroud' },
];

export const esRevelacion = (nombre: string) => /^(?:celestial revelation|revelacion celestial)/.test(norm(nombre));

/** El efecto de su forma, si está transformado. */
export const revelacionActiva = (p: Pick<Personaje, 'efectos'>) => p.efectos?.find((x) => x.nombre.startsWith(NOMBRE_EFECTO));

export function recetaRevelacion(e: Estado, p: Personaje, h: HabilidadPj, ed: Edicion): RecetaRasgo {
  const pb = bonoCompetencia(nivelTotal(p));
  const enNombre = norm(h.nombre).match(/\((.+)\)/)?.[1];
  const suya = enNombre ? FORMAS_AASIMAR.find((f) => f.re.test(enNombre)) : undefined;
  const base = { id: 'revelacion' as const, usos: null };
  const activa = revelacionActiva(p);
  if (activa) {
    const f = FORMAS_AASIMAR.find((x) => activa.nombre.includes(x.texto)) ?? suya;
    const tipo = f?.tipo ?? 'radiante';
    const lema = `+${pb} ${tipo} a quien acabas de dañar con un conjuro o un ataque; una vez en cada turno tuyo`;
    return {
      ...base, objetivos: 'enemigo', lema, activo: { id: activa.id, nombre: activa.nombre },
      opciones: [
        { id: 'danar', texto: 'Añadir su daño', lema, objetivos: 'enemigo', marca: true, coste: 0, sinAccion: true, dados: String(pb), tipoDados: 'dano', etiqueta: tipo, icono: f?.icono },
        {
          id: 'terminar', texto: 'Terminar la transformación', objetivos: 'yo', coste: 0, acaba: { de: p.id, efectoId: activa.id },
          lema: ed === '2024' ? 'Vuelves a tu aspecto, sin gastar ninguna acción' : 'Vuelves a tu aspecto como acción adicional', ...(ed === '2024' ? { sinAccion: true } : { recurso: 'adicional' as const }),
        },
      ],
    };
  }
  const opciones = (suya ? [suya] : FORMAS_AASIMAR).map((f): OpcionRasgo => {
    const mods: Modificador[] = [{ objetivo: 'danoExtra', texto: `${pb} ${f.tipo}`, condicion: 'una vez por turno' }];
    const comun = { id: f.id, texto: f.texto, icono: f.icono };
    const puesto = (mas: Modificador[], resto = {}) => efecto(`${NOMBRE_EFECTO}: ${f.texto}`, tiempo(MINUTO), [...mods, ...mas], resto);
    if (f.id === 'alas') {
      const v = hoja(e, p).velocidad.caminar.total;
      return { ...comun, objetivos: 'yo', lema: `Vuelas a ${v} pies, lo mismo que caminas`, cambio: `Vuela a ${v} pies`, efecto: puesto([{ objetivo: 'vel:volar', texto: 'caminar' }]) };
    }
    if (f.id === 'resplandor') {
      const lema = `Al acabar cada turno tuyo, ${pb} radiante a cada criatura a ${RADIO_REVELACION} pies, también a tus aliados. Das luz a 10 pies y tenue a 20`;
      return { ...comun, objetivos: 'yo', lema, cambio: `Al acabar sus turnos, ${pb} radiante a cada criatura a ${RADIO_REVELACION} pies`, efecto: puesto([nota(`Al acabar tu turno, ${pb} radiante a cada criatura a ${RADIO_REVELACION} pies`)], { aura: { pies: RADIO_REVELACION, dano: pb, tipo: 'radiante' } }) };
    }
    const cd = 8 + pb + hoja(e, p).mod.car;
    return {
      ...comun, objetivos: 'enemigo', varias: true, radio: RADIO_REVELACION, soloContrarios: true,
      lema: `Las criaturas a ${RADIO_REVELACION} pies que no son tus aliados salvan CAR (CD ${cd}) o quedan asustadas hasta el final de tu próximo turno`,
      cambio: 'Se envuelve en su sudario', salvacion: { car: 'car', cd, exito: 'no le afecta' }, condicion: 'Asustado', duracionFallo: hastaTurno('fin', p.id), efecto: puesto([]),
    };
  });
  const dano = `una vez en cada turno, +${pb} de daño ${[...new Set((suya ? [suya] : FORMAS_AASIMAR).map((f) => f.tipo))].join(' o ')} a un objetivo`;
  return {
    ...base, objetivos: opciones[0].objetivos!, opciones,
    lema: suya ? `Te transformas 1 minuto: ${dano}. ${opciones[0].lema}` : `Te transformas 1 minuto en la forma que elijas: ${dano}`,
    ...(nivelTotal(p) < NIVEL ? { bloqueo: 'Se consigue a nivel 3' } : {}),
  };
}

/** Los que tiene a esa distancia o menos en el mapa: todos, o solo los que no son de los suyos. Vacío si su ficha no está. */
export function criaturasCerca(e: Estado, actorId: string, pies: number, soloContrarios = false): string[] {
  const bando = (id: string) => { const a = afiliacionDe(e, id); return a === 'party' || a === 'aliado' ? 'nuestro' : a; };
  return [...e.personajes, ...(e.instancias ?? [])].map((x) => x.id).filter((id) => {
    if (id === actorId || (soloContrarios && bando(id) === bando(actorId))) return false;
    const d = piesActores(e, actorId, id);
    return d !== undefined && d <= pies;
  });
}

/** Al acabar el turno de `actorId`, el daño de sus auras. Lo que ha recibido cada uno, con de quién es. */
export function aurasAlAcabarTurno(e: Estado, actorId: string): { estado: Estado; golpes: { id: string; nombre: string; dano: number; tipo: string; aura: string }[] } {
  const portador = [...e.personajes, ...(e.instancias ?? [])].find((x) => x.id === actorId);
  let estado = e;
  const golpes: { id: string; nombre: string; dano: number; tipo: string; aura: string }[] = [];
  for (const ef of portador?.efectos ?? []) {
    if (!ef.aura) continue;
    for (const id of criaturasCerca(e, actorId, ef.aura.pies)) {
      const a = actorDe(estado, id);
      // A una criatura que ya ha caído no le hace nada más; un personaje a 0 PV sí lo recibe
      if (!a || (a.tipo !== 'personaje' && instancia(estado, id)!.pvActual <= 0)) continue;
      const r = danarActor(estado, id, ef.aura.dano, { tipo: ef.aura.tipo, magico: true });
      estado = r.estado;
      if (r.dano) golpes.push({ id, nombre: a.tipo === 'personaje' ? primerNombre(a.nombre) : a.nombre, dano: r.dano, tipo: ef.aura.tipo, aura: ef.nombre });
    }
  }
  return { estado, golpes };
}
