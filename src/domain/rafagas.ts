// Lo que una criatura hace sola a su alrededor (rafagaTexto.ts), en la mesa: al morir y al cambiar el turno. Lo saca la ventana
// del Máster (vigiaMesa.ts), que es la única que puede tocar a todos, y sigue el camino de un aliento: a cada uno le sale su
// salvación. Al morir se sabe por `Instancia.explota` (lo apunta el golpe, actor.ts); las auras, porque el turno ha cambiado:
// no se guarda nada en el encuentro, donde un jugador que termina su turno no puede escribir campos nuevos.

import { actorDe, instancia, motivoActorNoPuedeActuar, plantillaDe } from './actor';
import { agarradoPor } from './agarres';
import { plantillaDe as formaDeArea, type Plantilla } from './areasMesa';
import { automatico } from './automatismos';
import { casillasDe, fichaDeActor } from './fichas';
import { criaturasCerca } from './formasAasimar';
import { leerRafaga, type Rafaga } from './rafagaTexto';
import { norm } from './texto';
import { tipoDeActor } from './tiposCriatura';
import type { Encuentro, Estado, HabilidadCriatura, Instancia } from './tipos';

/** Una que toca ahora. `id`: el de la tarjeta de un aura, fijo, para que no salga dos veces en el mismo turno. */
export interface RafagaPorSalir { id?: string; instanciaId: string; habilidadId: string; objetivos: string[]; estallido?: { escenaId: string; plantilla: Plantilla } }

const vivo = (e: Estado, id: string) => (actorDe(e, id)?.pvActual ?? 0) > 0;

/** ¿Es de esos? Por su ficha: su nombre, su tipo o su subtipo. */
function esDe(e: Estado, id: string, que: string): boolean {
  const c = instancia(e, id) && plantillaDe(e, instancia(e, id)!);
  if (!c) return false;
  const es = norm(`${c.nombre} ${c.subtipo ?? ''}`).toLowerCase();
  return es.includes(que) || (que === 'demon' && /demonio/.test(es)) || (que === 'devil' && /diablo/.test(es));
}

/** Ya superó la suya: «is immune to the ghast's Stench for 24 hours». Se mira en el registro. */
function yaLaSupero(e: Estado, i: Instancia, h: HabilidadCriatura, id: string, r: Rafaga): boolean {
  if (!r.inmuniza) return false;
  return (e.registro ?? []).some((x) => x.tipo === 'lanzamiento' && x.lanzamiento.nombre === h.nombre
    && (r.inmuniza === 'todas' || (x.lanzamiento.criatura === i.id && x.lanzamiento.habilidadId === h.id))
    && x.lanzamiento.objetivos.some((o) => o.personajeId === id && o.salvacion?.supera));
}

/** A quién pilla ahora, por dónde está cada uno en el mapa. */
export function alcanzados(e: Estado, i: Instancia, h: HabilidadCriatura, r: Rafaga): string[] {
  const cerca = r.agarre
    ? [...e.personajes, ...(e.instancias ?? [])].map((x) => x.id).filter((id) => agarradoPor(e, id)?.origen === i.id || agarradoPor(e, i.id)?.origen === id)
    : criaturasCerca(e, i.id, r.pies, r.enemigos);
  return cerca.filter((id) => (vivo(e, id) || !instancia(e, id))
    && !(r.menosDueno && i.invocada?.personajeId === id)
    && (!r.solo || r.solo.some((t) => tipoDeActor(e, id) === t))
    && !(r.menos && esDe(e, id, r.menos))
    && !(r.hastaMediano && ['grande', 'enorme', 'gargantuesco'].includes(actorDe(e, id)?.tamano ?? ''))
    && !yaLaSupero(e, i, h, id, r));
}

/** Su círculo en el mapa, para que destelle. */
export function circuloDe(e: Estado, i: Instancia, pies: number): { escenaId: string; plantilla: Plantilla } | null {
  const escenaId = e.mesa?.activa, f = escenaId ? fichaDeActor(e, escenaId, i.id) : undefined;
  if (!f || !pies) return null;
  const t = casillasDe(e, f), c = { x: f.x + t.ancho / 2, y: f.y + t.alto / 2 };
  return { escenaId: escenaId!, plantilla: formaDeArea({ forma: 'emanacion', pies }, true, c, c, Math.max(t.ancho, t.alto) / 2) };
}

const deSu = (e: Estado, i: Instancia) => (plantillaDe(e, i)?.habilidades ?? []).flatMap((h) => { const r = leerRafaga(h); return r ? [{ h, r }] : []; });

/** Las que han muerto y aún no han estallado. Sin nadie cerca sale igual, para que se vea. */
export function estallidosAlMorir(e: Estado): RafagaPorSalir[] {
  return (e.instancias ?? []).flatMap((i) => {
    const x = i.explota && i.pvActual <= 0 ? deSu(e, i).find(({ h }) => h.id === i.explota) : undefined;
    const estallido = x && circuloDe(e, i, x.r.pies);
    return x ? [{ instanciaId: i.id, habilidadId: x.h.id, objetivos: alcanzados(e, i, x.h, x.r), ...(estallido ? { estallido } : {}) }] : [];
  });
}

/** Las auras que tocan al pasar de un turno a otro hacia delante: las de fin de quien acaba y las de inicio de quien empieza. */
export function aurasDelCambio(e: Estado, antes: Pick<Encuentro, 'activo' | 'turno' | 'turnoDesde'> | undefined): RafagaPorSalir[] {
  const ahora = e.encuentro;
  if (!ahora?.activo || !ahora.turno || ahora.turnoDesde === undefined || !automatico(e, 'porTurno')) return [];
  // Volver a un turno anterior no repite nada
  if (antes?.activo && (antes.turnoDesde ?? 0) >= ahora.turnoDesde) return [];
  const r: RafagaPorSalir[] = [], vistas = new Set<string>();
  for (const i of e.instancias ?? []) {
    const yo = actorDe(e, i.id);
    if (!yo || i.pvActual <= 0) continue;
    for (const { h, r: x } of deSu(e, i)) {
      const toca = x.cuando === 'suyo-fin' ? !!antes?.activo && antes.turno === i.id
        : x.cuando === 'suyo-inicio' ? ahora.turno === i.id
          : x.cuando === 'empieza' && ahora.turno !== i.id;
      if (!toca || (x.capaz && motivoActorNoPuedeActuar(e, i.id))) continue;
      const todos = alcanzados(e, i, h, x), objetivos = x.cuando === 'empieza' ? todos.filter((id) => id === ahora.turno) : todos;
      const clave = x.unaDeVarias ? `${i.criaturaId}-${h.id}` : `${i.id}-${h.id}`;
      if (!objetivos.length || vistas.has(clave)) continue;
      vistas.add(clave);
      r.push({ id: `aura-${i.id}-${h.id}-${x.cuando === 'suyo-fin' ? antes!.turnoDesde : ahora.turnoDesde}`, instanciaId: i.id, habilidadId: h.id, objetivos });
    }
  }
  return r;
}
