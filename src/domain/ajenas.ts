import { claveCondicion } from './actor';
import { motivoSinPermiso } from './roles';
import type { Accion, CuerpoAccion } from './acciones';
import type { EfectoTemporal, Estado, Instancia, Personaje } from './tipos';

// Lo que hace un jugador y toca a otro. El servidor solo le deja escribir en la ficha de otro personaje o en una criatura
// con las acciones de `tablas_tocan_otros` (supabase/28-cerrar-una-fila.sql); con cualquier otra la rechaza ENTERA: el ataque
// contra alguien marcado con Vex desaparecía, con sus dados y su tarjeta. Esas acciones se parten: la suya hace solo lo suyo
// (`soloLoSuyo`, en el reductor) y lo que le llega al otro va detrás con las acciones que sí le tocan (`secuelas`).

/** Las acciones con las que un jugador puede cambiar a otros: la misma lista que el servidor (lo compara ajenas.test.ts). */
export const TOCAN_OTROS = [
  'cambiar-pv', 'pv-temporales', 'aplicar-efecto', 'editar-efecto', 'quitar-efecto', 'terminar-concentracion', 'pasar-tiempo', 'descansar',
  'lanzar-hechizo', 'dano-conjuro', 'usar-rasgo', 'usar-objeto', 'saciedad', 'monedas', 'condiciones', 'agotamiento', 'salvacion-muerte',
  'marcar-muerte', 'comer', 'confirmar-impacto', 'terminar-turno', 'contrahechizo', 'eliminar-personaje',
] as const satisfies readonly Accion['tipo'][];

/** Las que se parten: son de un jugador, no están en la lista y a veces alcanzan a otro. */
const SE_PARTEN: ReadonlySet<string> = new Set<Accion['tipo']>(['anotar-tirada', 'mejorar-ataque', 'ajustar-tirada', 'salvar-pendiente', 'responder-ventana']);

/**
 * La única con la que el servidor deja a un jugador mover su ficha (y «Deshacer»). Lo que le cambia el sitio con otra (el eco, el
 * familiar del Tag Team) o la altura (Reverse Gravity sobre sí) va detrás con ella. La ficha de otro la mueve el Máster; a lo
 * invocado, su ventana sola (`pedirMover`, invocaciones.ts).
 */
const MUEVEN: ReadonlySet<string> = new Set<Accion['tipo']>(['mover-fichas', 'deshacer']);

const deJugador = (a: Accion, cuales: ReadonlySet<string>): boolean => a.quien.rol?.tipo === 'jugador' && cuales.has(a.tipo);

/** El cambio, sin lo que toca a criaturas y a personajes que no lleva quien hace la acción. */
export function soloLoSuyo(antes: Estado, despues: Estado, a: Accion): Estado {
  if (antes === despues) return despues;
  if (a.quien.rol?.tipo === 'jugador' && !MUEVEN.has(a.tipo) && antes.fichas && despues.fichas !== antes.fichas) despues = { ...despues, fichas: antes.fichas };
  if (!deJugador(a, SE_PARTEN)) return despues;
  const previos = new Map(antes.personajes.map((p) => [p.id, p]));
  const personajes = despues.personajes.map((p) => (motivoSinPermiso(antes, a.quien.rol, { personajeId: p.id }) ? previos.get(p.id) ?? p : p));
  return { ...despues, personajes, ...(antes.instancias ? { instancias: antes.instancias } : {}) };
}

type Otro = Personaje | Instancia;
const igual = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Lo primero que le falta a `va` para quedar como `meta`, dicho con una acción que el servidor admite. */
function siguiente(va: Otro, meta: Otro): CuerpoAccion | null {
  const id = va.id, efVa = va.efectos ?? [], efMeta = meta.efectos ?? [];
  const sobra = efVa.find((x) => !efMeta.some((y) => y.id === x.id) && !efMeta.some((y) => y.nombre === x.nombre));
  if (sobra) return { tipo: 'quitar-efecto', personajeId: id, efectoId: sobra.id };
  const falta = efMeta.find((x) => !igual(x, efVa.find((y) => y.id === x.id)));
  if (falta) return { tipo: 'aplicar-efecto', ids: [id], efecto: falta as EfectoTemporal };
  const pv = (x: Otro) => x.pvActual + (x.pvTemporales ?? 0);
  if (pv(va) !== pv(meta)) return { tipo: 'cambiar-pv', personajeId: id, delta: pv(meta) - pv(va) };
  const tiene = (x: Otro, c: string) => x.condiciones.some((y) => claveCondicion(y) === claveCondicion(c));
  const quitar = va.condiciones.filter((c) => !tiene(meta, c));
  if (quitar.length) return { tipo: 'condiciones', personajeId: id, quitar };
  const nueva = meta.condiciones.find((c) => !tiene(va, c));
  if (nueva) {
    const detalle = meta.detalleCondiciones?.[claveCondicion(nueva)];
    return { tipo: 'condiciones', personajeId: id, anadir: [nueva], ...(detalle ? { detalle } : {}) };
  }
  return null;
}

/** Como mucho, estas detrás de una: lo normal es una o dos. */
const TOPE = 12;

/**
 * Las acciones que van detrás de la de un jugador para que a los demás les llegue lo suyo (vacío si no alcanza a nadie más).
 * `entera` es la acción aplicada sin partir y `partida`, lo que ha quedado; `aplicar` prueba cada una sobre lo que va quedando.
 */
export function secuelas(a: Accion, entera: Estado, partida: Estado, aplicar: (e: Estado, c: CuerpoAccion, n: number) => Estado): CuerpoAccion[] {
  const r: CuerpoAccion[] = [], rol = a.quien.rol;
  const f = rol?.tipo === 'jugador' && entera.fichas !== partida.fichas && entera.fichas?.find((x) => x.actorId === rol.personajeId
    && partida.fichas?.some((y) => y.id === x.id && (y.x !== x.x || y.y !== x.y || y.altura !== x.altura)));
  if (f) r.push({ tipo: 'mover-fichas', teleporta: true, movs: [{ fichaId: f.id, x: f.x, y: f.y, altura: f.altura ?? null }] });
  if (!deJugador(a, SE_PARTEN)) return r;
  let va = partida;
  const todos = (e: Estado): Otro[] => [...e.personajes, ...(e.instancias ?? [])];
  const atascados = new Set<string>();
  while (r.length < TOPE) {
    let c: CuerpoAccion | null = null, quien = '';
    for (const meta of todos(entera)) {
      const x = atascados.has(meta.id) ? undefined : todos(va).find((y) => y.id === meta.id);
      c = x && x !== meta ? siguiente(x, meta) : null;
      if (c) { quien = meta.id; break; }
    }
    if (!c) break;
    const sig = aplicar(va, c, r.length);
    // Lo que no cambia nada (inmune, permiso) no se manda ni se repite
    if (sig === va || igual(todos(sig), todos(va))) { atascados.add(quien); continue; }
    r.push(c);
    va = sig;
  }
  return r;
}
