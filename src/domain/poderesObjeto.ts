// Usar un poder de un objeto que hace algo más que gastar sus cargas (habilidadesObjeto.ts): devolver un espacio de
// conjuro (Pearl of Power), poner un efecto mientras dura (volar con unas alas) o subir una característica para siempre
// (un manual que se lee). Va aparte porque necesita los espacios, los efectos y la ficha. Puro.

import { espaciosDe, gastarEspacio, gastarPacto } from './conjuros';
import { edicionPj } from './ediciones';
import { espaciosDeObjetos } from './conjurosObjeto';
import { activosDe } from './efectos';
import { deIdHabilidadObjeto, usarHabilidadObjeto } from './habilidadesObjeto';
import type { Estado, HabilidadObjeto, Objeto, Personaje } from './tipos';
import { cambiarCondicionesActor, danarActor } from './actor';
import { fijarPvTemporales } from './personajes';
import { efectoInvisible, invisibilidadDe, ponerInvisible } from './invisibles';
import { norm } from './texto';
import { aplicarEfecto, aplicarUso, textoDuracion, type PlanUso } from './uso';

/** El objeto y la habilidad de ese id de rasgo, si aún le hace efecto a ese personaje. */
export function poderDe(e: Estado, pjId: string, id: string): { o: Objeto; h: HabilidadObjeto; /** Lo vuelve invisible (invisibles.ts). */ invisible?: true } | undefined {
  const ref = deIdHabilidadObjeto(id);
  const o = ref ? activosDe(e, pjId).find((x) => x.id === ref.objetoId) : undefined;
  const h = o?.habilidades?.find((x) => x.id === ref!.habId);
  const invisible = h && !h.alUsar ? invisibilidadDe(h.descripcion) : null;
  return o && h ? { o, h: invisible ? { ...h, alUsar: efectoInvisible(h.nombre, invisible) } : h, ...(invisible ? { invisible: true as const } : {}) } : undefined;
}

/** El espacio gastado que devuelve: el del pacto si llega (Rod of the Pact Keeper) o el más alto hasta ese nivel. */
export function espacioQueVuelve(e: Estado, p: Personaje, hasta: number): { nivel: number; pacto: boolean } | null {
  const { niveles, pacto } = espaciosDe(p, espaciosDeObjetos(e, p), e.party ? edicionPj(e, p) : undefined);
  const suyo = pacto && pacto.usados > 0 && pacto.nivel <= hasta ? { nivel: pacto.nivel, pacto: true } : null;
  const otro = [...niveles].reverse().find((n) => n.usados > 0 && n.nivel <= hasta);
  return suyo && (!otro || otro.nivel <= suyo.nivel || hasta === 9) ? suyo : otro ? { nivel: otro.nivel, pacto: false } : null;
}

/** El rasgo que deja para siempre en la ficha un manual ya leído. */
const idLeido = (objetoId: string, habId: string) => `leido:${objetoId}:${habId}`;

/** Gasta (o devuelve) un uso y, al gastarlo, hace lo que hace: lanza un error, sin gastar nada, si no serviría. */
export function usarPoderObjeto(e: Estado, pjId: string, id: string, delta: number): Estado {
  const poder = poderDe(e, pjId, id);
  const p = e.personajes.find((x) => x.id === pjId);
  if (delta >= 0 || !poder || !p) return usarHabilidadObjeto(e, pjId, id, delta);
  const { o, h } = poder;
  const vuelve = h.recuperaEspacio ? espacioQueVuelve(e, p, h.recuperaEspacio) : null;
  if (h.recuperaEspacio && !vuelve) throw new Error(`${h.nombre}: no tienes gastado ningún espacio${h.recuperaEspacio < 9 ? ` de nivel ${h.recuperaEspacio} o menos` : ''}`);
  const leido = idLeido(o.id, h.id);
  if (h.paraSiempre?.length && p.habilidades?.some((x) => x.compendioId === `objeto-leido:${h.nombre}`)) throw new Error(`${h.nombre}: ya lo has leído`);
  let r = usarHabilidadObjeto(e, pjId, id, delta);
  if (vuelve) r = vuelve.pacto ? gastarPacto(r, pjId, -1) : gastarEspacio(r, pjId, vuelve.nivel, -1);
  // El id sale del objeto: repetir el cambio al sincronizar deja lo mismo
  if (h.alUsar) {
    const efecto = { ...h.alUsar, id: `ef:${id}`, origen: o.nombre, ...(h.iconoUrl ?? o.imagenUrl ? { iconoUrl: h.iconoUrl ?? o.imagenUrl } : {}) };
    r = poder.invisible ? ponerInvisible(r, pjId, efecto) : aplicarEfecto(r, [pjId], efecto);
  }
  if (h.paraSiempre?.length) {
    r = {
      ...r,
      personajes: r.personajes.map((x) => (x.id !== pjId ? x : {
        ...x,
        habilidades: [...(x.habilidades ?? []).filter((y) => y.id !== leido), {
          id: leido, nombre: h.nombre, tipo: 'otro' as const, mecanica: 'texto' as const, coste: 'Pasivo', compendioId: `objeto-leido:${h.nombre}`,
          descripcion: `Lo que te ha enseñado ${o.nombre}, para siempre.`, modificadores: h.paraSiempre!, ...(o.imagenUrl ? { iconoUrl: o.imagenUrl } : {}),
        }],
      })),
    };
  }
  return r;
}

/** Lo que ha hecho, para el aviso: «recupera un espacio de nivel 3». Se calcula con el estado de antes de usarlo. */
export function textoPoder(e: Estado, pjId: string, id: string): string {
  const poder = poderDe(e, pjId, id);
  const p = e.personajes.find((x) => x.id === pjId);
  if (!poder || !p) return '';
  const { h } = poder;
  const v = h.recuperaEspacio ? espacioQueVuelve(e, p, h.recuperaEspacio) : null;
  return [
    v ? `recuperas un espacio ${v.pacto ? 'del pacto' : `de nivel ${v.nivel}`}` : '',
    h.alUsar ? `te hace efecto (${textoDuracion(h.alUsar.duracion)})` : '',
    h.paraSiempre?.length ? 'queda en tu ficha para siempre' : '',
  ].filter(Boolean).join(' · ');
}

/** Usar un objeto y, si es una poción oficial, lo que hace además de su efecto y su curación (pociones.ts). */
export function aplicarUsoEntero(e: Estado, plan: PlanUso): Estado {
  let r = aplicarUso(e, plan);
  const id = plan.objetivoId ?? plan.personajeId, p = r.personajes.find((x) => x.id === id);
  if (!p) return r;
  if (plan.temporales && plan.temporales > (p.pvTemporales ?? 0)) r = fijarPvTemporales(r, id, plan.temporales);
  const quitar = p.condiciones.filter((c) => plan.quita?.some((x) => norm(x) === norm(c)));
  if (quitar.length || (plan.sinAgotamiento && p.agotamiento)) r = cambiarCondicionesActor(r, id, { quitar, ...(plan.sinAgotamiento ? { agotamiento: 0 } : {}) });
  if (plan.condicion && plan.efecto) {
    r = cambiarCondicionesActor(r, id, { anadir: [plan.condicion], detalle: { fuente: plan.efecto.origen, desde: 0, duracion: plan.efecto.duracion, lanzamientoId: plan.efecto.lanzamientoId } });
  }
  if (plan.dano) r = danarActor(r, id, plan.dano.n, { tipo: plan.dano.tipo, magico: true }).estado;
  return r;
}
