// [TCE] Mote of Potential (colegio de la Creación, 3): el dado de Inspiración bárdica que da lleva una mota, y al gastarlo hace
// algo más según para qué se use. Va escrita en el efecto que lleva quien tiene el dado, que es quien la usa: la CD y el
// Carisma son del bardo.

import { hoja } from './hoja';
import { nota } from './piezasRasgo';
import { norm } from './texto';
import type { EfectoTemporal, Estado, Modificador, Personaje } from './tipos';

/** Lo que se añade al efecto de la inspiración que da ese bardo; nada si no tiene el rasgo. */
export function motaDe(e: Estado, p: Personaje): Modificador[] {
  if (!(p.habilidades ?? []).some((h) => !h.conjuro && norm(h.nombre) === 'mote of potential')) return [];
  const h = hoja(e, p);
  return [nota(`Mota de potencial: en una prueba tiras el dado dos veces y cuenta el mejor; en un ataque estalla (salvación de CON, CD ${h.conjurosPorCar?.car?.cd.total ?? 8 + h.competencia.total + h.mod.car}, o ese daño de trueno, él y los que elijas a 5 pies); en una salvación ganas el dado +${Math.max(0, h.mod.car)} PV temporales`)];
}

/** La mota que lleva esa inspiración: la CD de quien salva y lo que suma a los PV temporales. */
export function leerMota(ef: Pick<EfectoTemporal, 'modificadores'>): { cd: number; car: number } | null {
  const m = /^Mota de potencial:.*CD (\d+).*el dado \+(\d+) PV/.exec(ef.modificadores.map((x) => ('texto' in x ? x.texto ?? '' : '')).find((t) => t.startsWith('Mota de potencial')) ?? '');
  return m && { cd: Number(m[1]), car: Number(m[2]) };
}

/** Lo que dice la tirada de ataque al estallar, con lo que ha salido en el dado. */
export const estallaMota = (cd: number, n: number) => `la mota estalla: él y los que elijas a 5 pies salvan CON (CD ${cd}) o reciben ${n} de trueno`;
