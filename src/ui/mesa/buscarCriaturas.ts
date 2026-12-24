// Buscar criaturas en el compendio oficial desde los cajones del Máster (Criaturas y Encuentros): se carga la primera vez
// que se escribe y salen las que aún no están en el bestiario de la campaña.
import { useEffect, useMemo, useState } from 'react';
import { normalizar } from '../../domain/actor';
import { cargarCompendioCriaturas, filtrarCompendio, yaEnBestiario, type EntradaCriatura } from '../../domain/compendioCriaturas';
import type { Edicion } from '../../domain/ediciones';
import type { Estado } from '../../domain/tipos';

/** Cuántas del compendio se enseñan como mucho. */
const DEL_COMPENDIO = 8;

export function useBuscarCompendio(estado: Estado, buscar: string, edicion: Edicion) {
  const [compendio, setCompendio] = useState<EntradaCriatura[] | null>(null);
  const buscando = buscar.trim().length >= 2;
  useEffect(() => {
    if (!buscando || compendio) return;
    let vivo = true;
    cargarCompendioCriaturas().then((l) => { if (vivo) setCompendio(l); }).catch(() => {});
    return () => { vivo = false; };
  }, [buscando, compendio]);
  const bestiario = estado.bestiario;
  const delCompendio = useMemo(() => {
    if (!buscando || !compendio) return [];
    return filtrarCompendio(compendio, { texto: buscar, edicion })
      .filter((e) => !e.invocacion && !yaEnBestiario(bestiario, e))
      // Primero la que se llama así, luego las que empiezan así y luego el resto
      .map((e) => { const n = normalizar(e.ficha.nombre), q = normalizar(buscar.trim()); return { e, r: n === q ? 0 : n.startsWith(q) ? 1 : 2 }; })
      .sort((a, b) => a.r - b.r || a.e.ficha.nombre.localeCompare(b.e.ficha.nombre, 'en'))
      .map((x) => x.e).slice(0, DEL_COMPENDIO);
  }, [buscando, compendio, buscar, bestiario, edicion]);
  return { buscando, cargado: !!compendio, delCompendio };
}
