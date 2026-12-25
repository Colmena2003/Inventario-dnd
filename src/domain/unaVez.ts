// Lo que suma a «una tirada de daño» de un conjuro con varios ataques (Empowered Evocation en Scorching Ray): lo lleva el
// primer daño que se tire, y los demás rayos del mismo lanzamiento ya no. Los rayos comparten `unaVez.id` (lanzamiento.ts).

import type { Estado, SiguienteDano } from './tipos';

/** El daño de ese ataque con lo de una sola vez ya sumado, si ningún otro rayo se lo ha llevado. */
export function conUnaVez(e: Pick<Estado, 'registro'>, entradaId: string, s: SiguienteDano): SiguienteDano {
  const partes = [s, ...(s.mas ?? [])];
  if (!partes.some((x) => x.unaVez)) return s;
  const lista = e.registro ?? [];
  const gastado = (id: string) => lista.some((x) => x.tipo === 'tirada' && x.id !== entradaId && [x.siguiente, ...(x.siguiente?.mas ?? [])].some((y) => y?.unaVez?.id === id)
    && lista.some((d) => d.tipo === 'tirada' && d.respondeA === x.id && !d.efectoId));
  const poner = <T extends SiguienteDano | NonNullable<SiguienteDano['mas']>[number]>({ unaVez, ...x }: T) => (unaVez && !gastado(unaVez.id) ? { ...x, formula: `${x.formula}${unaVez.suma}` } : x);
  return { ...poner(s), ...(s.mas ? { mas: s.mas.map(poner) } : {}) };
}
