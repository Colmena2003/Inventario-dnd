// Alta, edición y baja de personajes desde el editor de la interfaz.

import { datosClase } from './catalogo';
import { fijarGuarda, pvGuarda } from './guardas';
import { hoja } from './hoja';
import { curaDeMas, FORTITUD_USADA } from './pasivasDote';
import { modificador, nivelTotal, nuevoId } from './reglas';
import type { Estado, Personaje } from './tipos';

const COLORES = ['#c8a24a', '#5aa0d8', '#9cc95e', '#b874ff', '#e0883a', '#e0534d', '#4fc1b5', '#d88ac4'];

/** Un personaje nuevo de nivel 1 con todo a 10, listo para rellenar. */
export function personajeVacio(e: Estado): Personaje {
  const usados = new Set(e.personajes.map((p) => p.color));
  return {
    id: '', nombre: '', raza: 'Humano', clases: [{ clase: 'Guerrero', nivel: 1 }], px: 0,
    pvActual: 10, pvMax: 10, fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10,
    condiciones: [], resistencias: [], habilidades: [], monedas: { ppt: 0, po: 0, pe: 0, pp: 0, pc: 0 },
    saciedad: 7, color: COLORES.find((c) => !usados.has(c)) ?? COLORES[e.personajes.length % COLORES.length],
  };
}

export function validarPersonaje(e: Estado, p: Personaje): string | null {
  if (!p.nombre.trim()) return 'Ponle un nombre';
  if (e.personajes.some((x) => x.id !== p.id && x.nombre.trim().toLowerCase() === p.nombre.trim().toLowerCase())) return 'Ya hay un personaje con ese nombre';
  if (!p.clases.length || p.clases.some((c) => !c.clase.trim() || !(c.nivel >= 1))) return 'Cada clase necesita nombre y nivel (1 o más)';
  if (p.clases.reduce((s, c) => s + c.nivel, 0) > 20) return 'El nivel total no puede pasar de 20';
  for (const k of ['fue', 'des', 'con', 'int', 'sab', 'car'] as const) if (!(p[k] >= 1 && p[k] <= 30)) return 'Las características van de 1 a 30';
  if (!(p.pvMax >= 1)) return 'Los PV máximos tienen que ser 1 o más';
  return null;
}

/** [5e y 5.5e] Los PV máximos con el valor fijo: el dado entero en el nivel 1 y la mitad más uno en los demás, con la CON en todos. */
export function pvFijos(p: Pick<Personaje, 'clases' | 'con'>): number | null {
  const dados = p.clases.flatMap((c) => Array.from({ length: Math.min(20, Math.max(0, Math.floor(c.nivel))) }, () => datosClase(c.clase)?.dadoGolpe));
  if (!dados.length || dados.some((d) => !d)) return null;
  return dados.reduce<number>((s, d, i) => s + Math.max(1, (i ? d! / 2 + 1 : d!) + modificador(p.con)), 0);
}

/** Los PV actuales se mueven lo mismo que el máximo; quien estaba en pie se queda, como poco, con 1. */
const pvTras = (actual: number, cambio: number) => (actual <= 0 ? actual : Math.max(1, actual + cambio));

/** Cuánto cambia el máximo de esa ficha con otra CON. [5e y 5.5e] El modificador cuenta en todos los niveles que ya tiene. */
const cambioPorCon = (p: Personaje, con: number) => Math.max(1, p.pvMax + (modificador(con) - modificador(p.con)) * nivelTotal(p)) - p.pvMax;

/**
 * Cambiar la CON a mano: los PV máximos la siguen, y los actuales con ellos. Se cuenta siempre desde la ficha `original`,
 * no desde lo que haya a medio teclear. Un número de PV escrito a mano en esta misma edición se respeta; en un personaje
 * nuevo (sin original) también: sus PV se copian de la hoja con la CON ya dentro.
 */
export function cambiarConstitucion(original: Personaje | undefined, p: Personaje, con: number): Partial<Personaje> {
  if (!original) return { con };
  const antes = cambioPorCon(original, p.con), ahora = cambioPorCon(original, con);
  if (p.pvMax !== original.pvMax + antes) return { con };
  return { con, pvMax: original.pvMax + ahora, ...(p.pvActual === pvTras(original.pvActual, antes) ? { pvActual: pvTras(original.pvActual, ahora) } : {}) };
}

/** Al guardar: si los PV actuales solo se movieron por la CON, se cuentan desde los de ahora, no desde los de al abrir el editor. */
export function pvActualAlGuardar(original: Personaje, p: Personaje, vivo: Personaje): number {
  const cambio = p.pvMax - original.pvMax;
  return p.con !== original.con && cambio === cambioPorCon(original, p.con) && p.pvActual === pvTras(original.pvActual, cambio) ? pvTras(vivo.pvActual, cambio) : p.pvActual;
}

/** Quita espacios y listas vacías para no guardar restos del formulario. */
function limpiar(p: Personaje): Personaje {
  const r: Personaje = {
    ...p,
    nombre: p.nombre.trim(), raza: p.raza.trim(), trasfondo: p.trasfondo?.trim() || undefined,
    clases: p.clases.map((c) => ({ clase: c.clase.trim(), nivel: Math.floor(c.nivel), ...(c.casera ? { casera: c.casera, ...(c.cuentaComo ? { cuentaComo: c.cuentaComo } : {}) } : {}), ...(c.subclase?.trim() ? { subclase: c.subclase.trim(), ...(c.subclaseId ? { subclaseId: c.subclaseId } : {}) } : {}) })),
    condiciones: p.condiciones.map((x) => x.trim()).filter(Boolean),
    resistencias: p.resistencias.map((x) => x.trim()).filter(Boolean),
    // Todo esto son números enteros, aunque el campo deje teclear «14,5»
    fue: Math.floor(p.fue), des: Math.floor(p.des), con: Math.floor(p.con), int: Math.floor(p.int), sab: Math.floor(p.sab), car: Math.floor(p.car),
    pvMax: Math.floor(p.pvMax), pvActual: Math.floor(Math.max(0, Math.min(p.pvActual, p.pvMax * 2))),
  };
  // Los rasgos van con las habilidades (versión 7)
  delete r.rasgos;
  if (r.competencias && (['salvaciones', 'habilidades', 'pericia', 'armas', 'armaduras', 'herramientas'] as const).every((k) => !r.competencias?.[k]?.length)) delete r.competencias;
  return r;
}

export function guardarPersonaje(e: Estado, p: Personaje, nuevo: boolean): Estado {
  const limpio = limpiar(p);
  // Quien llama puede traer ya el id decidido (para repetir el cambio igual o tomar el personaje como propio)
  if (nuevo) return { ...e, personajes: [...e.personajes, { ...limpio, id: limpio.id || nuevoId('pj') }] };
  return { ...e, personajes: e.personajes.map((x) => (x.id === p.id ? limpio : x)) };
}

/** ¿Lleva algo que no le deja recuperar PV (Toque helado, Endecha)? */
export const sinCuracion = (x: Pick<Personaje, 'efectos'>) => (x.efectos ?? []).some((ef) => ef.modificadores.some((m) => m.objetivo === 'sinCuracion'));

/** [5e] Tres fallos en las salvaciones de muerte (SALVACIONES_MUERTE, en automatizacion.ts, que importa este archivo). */
export const estaMuerto = (p: Pick<Personaje, 'muerte'>) => (p.muerte?.fallos ?? 0) >= 3;

/**
 * Daño (delta negativo) o curación (positivo). El daño gasta primero los PV temporales. Los PV no bajan de 0
 * ni la curación pasa del máximo con objetos y efectos; un máximo menor que los PV que ya tiene no se los quita.
 */
export function cambiarPv(e: Estado, id: string, delta: number, opciones: { resucita?: boolean } = {}): { estado: Estado; antes: number; despues: number; tempAntes: number; temp: number } {
  const p = e.personajes.find((x) => x.id === id);
  if (!p) throw new Error('El personaje ya no existe');
  // [5e] Una curación normal no levanta a un muerto: solo Revivir y similares (`resucita`)
  if (delta > 0 && !opciones.resucita && (estaMuerto(p) || sinCuracion(p))) {
    return { estado: e, antes: p.pvActual, despues: p.pvActual, tempAntes: p.pvTemporales ?? 0, temp: p.pvTemporales ?? 0 };
  }
  // El Arcane Ward se lleva el golpe antes que los PV temporales; lo que sobra sigue su camino (guardas.ts)
  const guarda = delta < 0 ? pvGuarda(p) : 0;
  if (guarda > 0) {
    const para = Math.min(guarda, -delta);
    return cambiarPv(fijarGuarda(e, id, guarda - para), id, delta + para, opciones);
  }
  // Boon of Fortitude: + su CON cada vez que se cura, una vez hasta su próximo turno
  const mas = delta > 0 ? curaDeMas(e, p) : 0;
  if (mas) {
    delta += mas;
    if (e.encuentro?.activo && e.encuentro.orden.some((x) => x.id === id)) {
      e = { ...e, personajes: e.personajes.map((x) => (x.id === id ? { ...x, efectos: [...(x.efectos ?? []), { id: `ef-fortitud-${id}`, nombre: FORTITUD_USADA, duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [] }] } : x)) };
    }
  }
  const max = hoja(e, p).pvMax.total;
  const tempAntes = p.pvTemporales ?? 0;
  const absorbe = delta < 0 ? Math.min(tempAntes, -delta) : 0;
  const temp = tempAntes - absorbe, resto = delta + absorbe;
  // Con el máximo rebajado (Agotamiento, hambre, un objeto quitado) el golpe cuenta desde los PV que enseña la ficha, no desde los
  // guardados de antes: si no, los primeros puntos de daño no quitaban nada
  const desde = Math.min(p.pvActual, max);
  const despues = resto < 0 ? Math.max(0, desde + resto) : Math.max(p.pvActual, Math.min(max, p.pvActual + resto));
  return {
    antes: resto < 0 ? desde : p.pvActual, despues, tempAntes, temp,
    estado: { ...e, personajes: e.personajes.map((x) => (x.id === id ? { ...x, pvActual: despues, pvTemporales: temp || undefined, ...(tempAntes && !temp && x.efectos?.some((ef) => ef.devuelve?.conPvTemp) ? { efectos: x.efectos.filter((ef) => !ef.devuelve?.conPvTemp) } : {}) } : x)) },
  };
}

/** Pone los PV temporales (no se suman a los que ya tenga: se quedan los nuevos); 0 los quita. */
export function fijarPvTemporales(e: Estado, id: string, n: number): Estado {
  const temp = Math.max(0, Math.floor(n || 0));
  return { ...e, personajes: e.personajes.map((x) => (x.id === id ? { ...x, pvTemporales: temp || undefined } : x)) };
}

/** Da de baja a un personaje: su equipo va al alijo, sus monedas al tesoro y sus peticiones pendientes se cancelan. */
export function eliminarPersonaje(e: Estado, id: string, ahora = Date.now()): Estado {
  const p = e.personajes.find((x) => x.id === id);
  if (!p) return e;
  const t = e.party.tesoro, m = p.monedas;
  return {
    ...e,
    party: { ...e.party, tesoro: { ppt: t.ppt + m.ppt, po: t.po + m.po, pe: t.pe + m.pe, pp: t.pp + m.pp, pc: t.pc + m.pc } },
    personajes: e.personajes.filter((x) => x.id !== id),
    objetos: e.objetos.map((o) => (o.propietario.tipo === 'personaje' && o.propietario.id === id
      // Lo suelto, en el primer hueco del alijo: su casilla de la mochila podía estar ya ocupada allí. Lo de una bolsa no se mueve
      ? { ...o, propietario: { tipo: 'alijo' as const }, equipadoEn: null, sintonizado: false, ...(o.dentroDe ? {} : { posicion: undefined }) }
      : o)),
    // Sus peticiones pendientes, las que hizo y las que le hicieron, se cancelan: ya no hay quién las conteste
    ...(e.peticiones?.some((x) => x.estado === 'pendiente' && (x.solicitante === id || x.dueno === id))
      ? { peticiones: e.peticiones.map((x) => (x.estado === 'pendiente' && (x.solicitante === id || x.dueno === id)
        ? { ...x, estado: 'cancelada' as const, resuelta: ahora, motivo: `${p.nombre} ha dejado la party` }
        : x)) }
      : {}),
  };
}
