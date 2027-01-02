// Una criatura que lanza conjuros (fichaCriatura.ts, `lanzador`) los lanza con el MISMO sistema que los personajes
// (lanzamiento.ts): sus conjuros son rasgos del compendio de siempre, con sus tiradas, salvaciones, áreas y efectos.
//
// Para no tener un segundo sistema, la criatura se pone en la mesa por un momento como una «sombra»: un personaje con
// su id, sus características, sus PV, sus condiciones, sus efectos y sus espacios (los de su ficha, gastando los de la
// instancia). La CD y el ataque de conjuros salen exactos a los de la ficha (un efecto de ajuste suma la diferencia).
// Con la sombra se prepara y se aplica el lanzamiento de siempre; después, lo que le ha pasado a la sombra (espacios
// gastados, concentración, efectos sobre sí misma, PV) vuelve a la instancia y la sombra desaparece. Todo puro.

import { instancia, motivoActorNoPuedeActuar, plantillaDe } from './actor';
import { gastar, gastarAtaque, recetaDeCriatura } from './economia';
import { cabeEnMultiataque, idConjuro } from './multiataque';
import { ataqueConjurosCriatura, cdConjurosCriatura, CARS, nivelLanzador } from './fichaCriatura';
import { hoja } from './hoja';
import { maximoDeEfectos } from './maximoCriatura';
import { gastarCoste, motivoNoPuede } from './ataqueCriatura';
import { aplicarLanzamiento, prepararLanzamiento, type EleccionLanzamiento, type PlanLanzamiento, type ResultadoLanzamiento } from './lanzamiento';
import { lanzaDos, SEGUNDO } from './magiaConAccion';
import { tipoAccion } from './habilidades';
import { azar } from './dados';
import { acabarAl } from './uso';
import { SACIEDAD_MAX } from './reglas';
import type { Criatura, EfectoTemporal, Estado, HabilidadPj, Instancia, Personaje } from './tipos';

/** El id del efecto que ajusta la CD y el ataque de la sombra a los de la ficha (no sale de la sombra). */
const AJUSTE = 'sombra-ajuste';

/**
 * «Cone of Cold (level 9 version)», «Charm Person (as a 3rd-level spell)»: su ficha lo lanza siempre a ese nivel. La nota
 * va delante de su descripción (`conjuroDeRef`), así que vale también para las criaturas guardadas de antes.
 */
function conSuNivel(h: HabilidadPj): HabilidadPj {
  if (!h.conjuro?.innato || h.conjuro.aNivel) return h;
  const m = h.descripcion?.match(/^\((?:level (\d) version|as a (\d)(?:st|nd|rd|th)-level spell)\b/i), n = Number(m?.[1] ?? m?.[2]);
  return n > h.conjuro.nivel ? { ...h, conjuro: { ...h.conjuro, aNivel: n } } : h;
}

/** Sus conjuros (los de su ficha), tal como se lanzan. */
export const conjurosCriatura = (c: Criatura | undefined): HabilidadPj[] => (c?.lanzador?.conjuros ?? []).map(conSuNivel);

/** Cuántas veces le queda ese conjuro innato («2/día»); undefined si es a voluntad o gasta espacios. */
export const usosInnato = (i: Pick<Instancia, 'usosGastados'>, h: HabilidadPj): number | undefined =>
  (h.conjuro?.innato && h.usosMax ? Math.max(0, h.usosMax - (i.usosGastados?.[h.id] ?? 0)) : undefined);

function sombraBase(c: Criatura, i: Instancia): Personaje {
  const l = c.lanzador!;
  const car = (k: (typeof CARS)[number]) => c.caracteristicas?.[k] ?? 10;
  return {
    id: i.id, nombre: i.nombre, raza: c.tipo ?? 'Criatura',
    clases: [{ clase: 'Criatura', nivel: nivelLanzador(c) }],
    pvActual: i.pvActual, pvMax: i.pvMax - (i.pvMaxEfectos ?? 0), ...(i.pvTemporales ? { pvTemporales: i.pvTemporales } : {}),
    fue: car('fue'), des: car('des'), con: car('con'), int: car('int'), sab: car('sab'), car: car('car'),
    condiciones: i.condiciones, ...(i.detalleCondiciones ? { detalleCondiciones: i.detalleCondiciones } : {}),
    ...(i.agotamiento ? { agotamiento: i.agotamiento } : {}),
    resistencias: [], monedas: { ppt: 0, po: 0, pe: 0, pp: 0, pc: 0 }, saciedad: SACIEDAD_MAX, color: '#7a1f1f',
    caracteristicaConjuros: l.car,
    espaciosMax: l.espacios.length ? l.espacios : [0],
    espaciosUsados: i.espaciosGastados ?? [],
    efectos: i.efectos ?? [],
    ...(i.economia ? { economia: i.economia } : {}),
    // Los innatos con usos («3/día») llevan la cuenta en la instancia, como sus otras acciones con usos
    habilidades: conjurosCriatura(c).map((h) => { const usos = usosInnato(i, h); return usos === undefined ? h : { ...h, usos }; }),
  };
}

/**
 * La mesa con la criatura puesta como sombra (null si no es una criatura lanzadora). La CD y el ataque de la sombra
 * son los de su ficha más lo que le den sus efectos.
 */
export function conSombra(e: Estado, instanciaId: string): { e: Estado; sombra: Personaje } | null {
  const i = instancia(e, instanciaId);
  const c = i && plantillaDe(e, i);
  if (!i || !c?.lanzador || e.personajes.some((p) => p.id === i.id)) return null;
  const base = sombraBase(c, i);
  // Sin sus efectos, la hoja da 8 + competencia + mod; lo que falte para la CD de la ficha va en el ajuste
  const limpia = { ...base, efectos: [] };
  const h = hoja({ ...e, personajes: [...e.personajes, limpia] }, limpia);
  const dCd = (cdConjurosCriatura(c) ?? 0) - (h.conjuros?.cd.total ?? 0);
  const dAt = (ataqueConjurosCriatura(c) ?? 0) - (h.conjuros?.ataque.total ?? 0);
  const ajuste: EfectoTemporal = {
    id: AJUSTE, nombre: 'Ficha de la criatura', duracion: { tipo: 'indefinida' },
    modificadores: [...(dCd ? [{ objetivo: 'cdConjuros' as const, valor: dCd }] : []), ...(dAt ? [{ objetivo: 'ataque:conjuro' as const, valor: dAt }] : [])],
  } as EfectoTemporal;
  const sombra: Personaje = ajuste.modificadores.length ? { ...base, efectos: [...(base.efectos ?? []), ajuste] } : base;
  return { e: { ...e, personajes: [...e.personajes, sombra] }, sombra };
}

/** Devuelve a la instancia lo que le ha pasado a su sombra y la quita de la party. */
function volcarSombra(r: Estado, instanciaId: string): Estado {
  const s = r.personajes.find((p) => p.id === instanciaId);
  if (!s) return r;
  const personajes = r.personajes.filter((p) => p.id !== instanciaId);
  const efectos = (s.efectos ?? []).filter((x) => x.id !== AJUSTE);
  const usados = (s.espaciosUsados ?? []).some((n) => n > 0) ? s.espaciosUsados : undefined;
  // Los usos de sus conjuros innatos vuelven a la instancia
  const innatos = (s.habilidades ?? []).filter((h) => h.conjuro?.innato && h.usosMax);
  const instancias = (r.instancias ?? []).map((i) => {
    if (i.id !== instanciaId) return i;
    const { efectos: _e, espaciosGastados: _g, pvTemporales: _t, detalleCondiciones: _d, economia: _ec, usosGastados: _ug, ...resto } = i;
    const usosGastados = { ...i.usosGastados };
    for (const h of innatos) {
      const n = (h.usosMax ?? 0) - (h.usos ?? h.usosMax ?? 0);
      if (n > 0) usosGastados[h.id] = n; else delete usosGastados[h.id];
    }
    // Aid sobre sí misma ya ha subido los PV de la sombra: los de la criatura los sube `ajustarMaximos`
    const subido = Math.max(0, maximoDeEfectos(efectos) - Math.max(0, i.pvMaxEfectos ?? 0));
    return {
      ...resto, pvActual: Math.min(s.pvActual - (s.pvActual > i.pvActual ? Math.min(subido, s.pvActual - i.pvActual) : 0), i.pvMax), condiciones: s.condiciones,
      ...(Object.keys(usosGastados).length ? { usosGastados } : {}),
      ...(s.pvTemporales ? { pvTemporales: s.pvTemporales } : {}),
      ...(s.detalleCondiciones && Object.keys(s.detalleCondiciones).length ? { detalleCondiciones: s.detalleCondiciones } : {}),
      ...(efectos.length ? { efectos } : {}), ...(usados ? { espaciosGastados: usados } : {}),
      ...(s.economia && Object.keys(s.economia).length ? { economia: s.economia } : {}),
    };
  });
  return { ...r, personajes, instancias };
}

/** La acción de su ficha con la que lanza el conjuro (una legendaria). */
function accionDe(e: Estado, instanciaId: string, habilidadId: string) {
  // El segundo conjuro de Hellfire Spellcasting: la acción ya está pagada
  const pagada = habilidadId.endsWith(SEGUNDO), id = pagada ? habilidadId.slice(0, -SEGUNDO.length) : habilidadId;
  const i = instancia(e, instanciaId), h = i && plantillaDe(e, i)?.habilidades.find((x) => x.id === id);
  return i && h && (!pagada || lanzaDos(h)) ? { i, h, pagada } : undefined;
}

/** Prepara el conjuro de una criatura: el lanzamiento de siempre, con `lanzadorId` = la instancia. */
export function prepararConjuroCriatura(e: Estado, el: EleccionLanzamiento, generar: (caras: number) => number = azar, conAccion?: string): ResultadoLanzamiento {
  const accion = conAccion ? accionDe(e, el.lanzadorId, conAccion) : undefined;
  if (conAccion && !accion) return { ok: false, motivo: 'Esa acción ya no está en su ficha' };
  const motivo = accion && !accion.pagada ? motivoNoPuede(e, accion.i, accion.h) : motivoActorNoPuedeActuar(e, el.lanzadorId);
  if (motivo) return { ok: false, motivo };
  const x = conSombra(e, el.lanzadorId);
  if (!x) return { ok: false, motivo: 'Esa criatura no lanza conjuros' };
  // Los objetivos «personajes» de un conjuro incluyen a la sombra (un conjuro sobre sí misma): lo demás, criaturas.
  // El conjuro, el de la sombra: lleva los usos que le quedan a esta criatura
  const suyo = x.sombra.habilidades?.find((h) => h.id === el.hechizo.id);
  // Con una acción de su ficha, al nivel que dice esa acción
  const hechizo = suyo ? { ...suyo, ...(conAccion && el.hechizo.conjuro ? { conjuro: el.hechizo.conjuro } : {}) } : el.hechizo;
  const r = prepararLanzamiento(x.e, { ...el, hechizo }, generar);
  return r.ok && conAccion ? { ...r, plan: { ...r.plan, conAccion } } : r;
}

/** Lo que gasta del turno un conjuro según su tiempo de lanzamiento (en combate, si está en el orden). */
function gastarTurno(e: Estado, instanciaId: string, h: HabilidadPj | undefined): Estado {
  if (!e.encuentro?.activo || !e.encuentro.orden.some((x) => x.id === instanciaId)) return e;
  const r = tipoAccion(h?.coste);
  if (!r) return e;
  // «It can replace one attack with a use of Spellcasting to cast Shatter»: va dentro de su Ataque múltiple. Si es lo primero que hace, solo
  // cuando el texto lo nombra: lanzar otro conjuro es su acción entera
  const receta = r === 'accion' ? recetaDeCriatura(e, instanciaId) : null;
  return receta && cabeEnMultiataque(receta, [], idConjuro(h!.nombre)) ? gastarAtaque(e, instanciaId, idConjuro(h!.nombre)) : gastar(e, instanciaId, r);
}

/** Aplica el conjuro preparado de una criatura: espacios, efectos, daño… y lo que gasta del turno. */
export function aplicarConjuroCriatura(e: Estado, plan: PlanLanzamiento): Estado {
  const accion = plan.conAccion ? accionDe(e, plan.lanzadorId, plan.conAccion) : undefined;
  if (plan.conAccion && !accion) throw new Error('Esa acción ya no está en su ficha');
  const motivo = accion && !accion.pagada ? motivoNoPuede(e, accion.i, accion.h) : motivoActorNoPuedeActuar(e, plan.lanzadorId);
  if (motivo) throw new Error(motivo);
  const x = conSombra(e, plan.lanzadorId);
  if (!x) throw new Error('Esa criatura ya no lanza conjuros');
  const h = x.sombra.habilidades?.find((y) => y.id === plan.habilidadId);
  // Lanzar un conjuro acaba con la invisibilidad que lo dice (menos con la que acaba de lanzar)
  const r = acabarAl(volcarSombra(aplicarLanzamiento(x.e, plan), plan.lanzadorId), plan.lanzadorId, 'lanzar', plan.id);
  // «The dragon uses Spellcasting to cast Fear»: paga la acción legendaria, no lo que tarda el conjuro
  if (accion?.pagada) return r;
  const tras = accion && instancia(r, plan.lanzadorId);
  return tras ? gastarCoste(r, tras, accion.h) : gastarTurno(r, plan.lanzadorId, h);
}

/** Marca o desmarca a mano un espacio de un nivel (las casillas azules de su barra). */
export function fijarEspaciosCriatura(e: Estado, instanciaId: string, nivel: number, gastados: number): Estado {
  const i = instancia(e, instanciaId);
  const c = i && plantillaDe(e, i);
  if (!i || !c?.lanzador) throw new Error('Esa criatura no lanza conjuros');
  const max = c.lanzador.espacios[nivel - 1] ?? 0;
  const n = Math.max(0, Math.min(max, Math.floor(gastados)));
  const lista = [...(i.espaciosGastados ?? [])];
  while (lista.length < nivel) lista.push(0);
  lista[nivel - 1] = n;
  const limpia = lista.some((v) => v > 0) ? lista : undefined;
  return {
    ...e, instancias: (e.instancias ?? []).map((y) => {
      if (y.id !== instanciaId) return y;
      const { espaciosGastados: _g, ...resto } = y;
      return limpia ? { ...resto, espaciosGastados: limpia } : resto;
    }),
  };
}
