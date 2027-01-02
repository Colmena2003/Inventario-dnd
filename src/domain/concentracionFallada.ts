// La salvación de concentración fallada que aún se puede salvar: el conjuro no acaba hasta que quien se concentra ha tenido su
// momento (Mind Sharpener, Indomitable, una Inspiración bárdica, la Suerte de 2014…). No guarda nada aparte: se lee del registro
// (la tirada lleva en qué se concentraba y su CD), y deja de esperar al subir la tirada hasta la CD o al perder el conjuro. Puro.

import { atajosPara, type Atajo } from './atajosTirada';
import { total, type Tirada } from './dados';
import type { Estado } from './tipos';
import { concentracionDe } from './uso';

export interface ConcentracionFallada { entradaId: string; conjuro: string; tirada: Tirada; cd: number; remedios: Atajo[] }

/** Lo suyo que puede cambiar esa salvación fallada. */
export const remediosConcentracion = (e: Estado, personajeId: string, t: Tirada, cd: number): Atajo[] =>
  atajosPara(e, personajeId, { t, de: personajeId, salvacion: { cd, car: 'con', concentracion: true } }).filter((a) => a.uso.personajeId === personajeId);

/** La salvación que ese personaje ha fallado y por la que aún no ha perdido el conjuro, o null. */
export function concentracionFallada(e: Estado, personajeId: string): ConcentracionFallada | null {
  const conjuro = concentracionDe(e, personajeId);
  if (!conjuro) return null;
  for (const x of e.registro ?? []) {
    // Lo de antes de lanzarlo era de otra concentración
    if (x.tipo === 'lanzamiento' && x.quien === personajeId && x.lanzamiento.concentracion) return null;
    const t = x.tipo === 'tirada' && x.quien === personajeId ? x.tirada : x.tipo === 'pedida' ? x.respuestas?.[personajeId]?.tirada : undefined;
    const c = x.tipo === 'tirada' ? x.concentracion : x.tipo === 'pedida' && x.concentracion && x.cd !== undefined ? { conjuro: x.concentracion, cd: x.cd } : undefined;
    if (!t || !c || c.conjuro !== conjuro || total(t) >= c.cd) continue;
    return { entradaId: x.id, conjuro, tirada: t, cd: c.cd, remedios: remediosConcentracion(e, personajeId, t, c.cd) };
  }
  return null;
}
