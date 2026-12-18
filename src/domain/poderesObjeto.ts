// Usar un poder de un objeto que hace algo más que gastar sus cargas (habilidadesObjeto.ts): devolver un espacio de
// conjuro (Pearl of Power), poner un efecto mientras dura (volar con unas alas) o subir una característica para siempre
// (un manual que se lee). Va aparte porque necesita los espacios, los efectos y la ficha. Puro.

import { espaciosDe, gastarEspacio, gastarPacto } from './conjuros';
import { edicionPj } from './ediciones';
import { espaciosDeObjetos } from './conjurosObjeto';
import { activosDe } from './efectos';
import { deIdHabilidadObjeto, usarHabilidadObjeto } from './habilidadesObjeto';
import type { Estado, HabilidadObjeto, Objeto, Personaje } from './tipos';
import { aplicarEfecto, textoDuracion } from './uso';

/** El objeto y la habilidad de ese id de rasgo, si aún le hace efecto a ese personaje. */
export function poderDe(e: Estado, pjId: string, id: string): { o: Objeto; h: HabilidadObjeto } | undefined {
  const ref = deIdHabilidadObjeto(id);
  const o = ref ? activosDe(e, pjId).find((x) => x.id === ref.objetoId) : undefined;
  const h = o?.habilidades?.find((x) => x.id === ref!.habId);
  return o && h ? { o, h } : undefined;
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
  if (h.alUsar) r = aplicarEfecto(r, [pjId], { ...h.alUsar, id: `ef:${id}`, origen: o.nombre, ...(h.iconoUrl ?? o.imagenUrl ? { iconoUrl: h.iconoUrl ?? o.imagenUrl } : {}) });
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
