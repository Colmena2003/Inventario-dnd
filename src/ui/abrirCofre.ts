// Abrir un cofre de botín desde donde esté: el aviso (CofresEnJuego.tsx) o el mapa (mesa/CosasMesa.tsx). El Máster lo abre
// para todos; un jugador lo pide con su personaje (con la llave, o forzándolo con su tirada) y lo resuelve la app del
// Máster, la única que sabe qué hay dentro.
import { useState } from 'react';
import { alDia, contextoSorteo, prepararCofre, type Cofre } from '../domain/cofres';
import { total as totalTirada } from '../domain/dados';
import { prepararForzar } from '../domain/pedidas';
import type { Estado } from '../domain/tipos';
import { useCofre } from '../store/cofre';

/** Lo que se sortea al abrirlo ya (sorpresa, o sin nada preparado), con lo que ya tiene la party y si sube de tier; de lo preparado, lo que falte. */
export const alAbrir = (e: Estado, c: Cofre) => {
  const bib = e.biblioteca ?? [], ctx = contextoSorteo(e);
  return c.sorpresa || !c.preparado?.length ? prepararCofre(c, bib, Math.random, [], ctx) : { preparado: alDia(c, bib, c.preparado, ctx) };
};

export function useAbrirCofre() {
  const { estado, rol, hacerCofres, tirarYAnotar } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const abrir = (c: Cofre, metodo?: 'llave' | 'forzar', total?: number) => {
    if (esDm) hacerCofres({ tipo: 'abrir-cofre', cofreId: c.id, ...alAbrir(estado, c) });
    else if (pjId) hacerCofres({ tipo: 'pedir-cofre', cofreId: c.id, personajeId: pjId, ...(metodo ? { metodo } : {}), ...(total !== undefined ? { total } : {}) });
  };
  // Forzarlo: la tirada de la hoja va a la mesa y al registro como cualquier otra; con su total se pide abrirlo
  const [forzando, setForzando] = useState<string | null>(null);
  const forzar = (c: Cofre) => {
    if (!pjId || !c.prueba || forzando) return;
    const t = prepararForzar(estado, pjId, c.prueba, c.nombre);
    if (!t) return;
    setForzando(c.id);
    void tirarYAnotar(t).then((r) => { if (r?.tipo === 'tirada') abrir(c, 'forzar', totalTirada(r.tirada)); }).finally(() => setForzando(null));
  };
  return { esDm, pjId, abrir, forzar, forzando };
}
