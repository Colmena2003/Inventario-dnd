// Los conjuros que hay sobre la party, para acabar con uno (Cleansing Touch, Spell Breaker): cada efecto que dejó un lanzamiento.

import type { Parche } from './efectosRasgo';
import { primero } from './piezasRasgo';
import { norm } from './texto';
import type { EfectoTemporal, Estado } from './tipos';

export function conjurosPuestos(e: Estado): Parche[] {
  const deRasgo = (ef: EfectoTemporal) => !!e.personajes.find((q) => q.id === ef.lanzadorId)?.habilidades?.some((h) => !h.conjuro && norm(h.nombre) === norm(ef.nombre));
  return e.personajes.flatMap((q) => (q.efectos ?? []).filter((ef) => ef.lanzamientoId && !deRasgo(ef)).map((ef): Parche => ({
    id: `acaba-${q.id}-${ef.id}`, texto: `${ef.nombre} (${primero(q)})`, lema: `Acaba con ${ef.nombre}, que lleva ${primero(q)}`, objetivos: 'yo', acaba: { de: q.id, efectoId: ef.id }, pendiente: `se acaba ${ef.nombre} en ${primero(q)}.`,
  })));
}
