// Pone al día, al abrir la pestaña de conjuros, los que su clase y su subclase dan siempre preparados
// (conjurosSubclase.ts, `conConjurosDeSubclase`): así los personajes creados antes de que la app los pusiera sola, o
// a los que se les cambió la subclase a mano, los tienen también. No pinta nada; solo guarda si falta algo y si quien
// mira puede cambiar esa ficha. Va en el paquete del creador porque necesita el compendio.

import { useEffect, useRef, useState } from 'react';
import { cargarCompendio } from '../../data/compendio';
import type { EntradaCompendio } from '../../domain/compendio';
import { conConjurosDeSubclase } from '../../domain/conjurosSubclase';
import { catalogoDeBorrador } from '../../domain/creador';
import { edicionPj } from '../../domain/ediciones';
import { motivoSinPermiso } from '../../domain/roles';
import { nuevoId } from '../../domain/reglas';
import type { Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';

export function ConjurosDeClaseAlDia({ p }: { p: Personaje }) {
  const { estado, rol, ponerFichaCalculada } = useCofre();
  const [lista, setLista] = useState<EntradaCompendio[] | null>(null);
  // Lo ya intentado con esas clases: si no se pudo guardar (sin permiso, sin conexión), no se reintenta en cada render
  const hecho = useRef('');
  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setLista(l); }).catch(() => { /* sin compendio no hay nada que poner */ });
    return () => { vivo = false; };
  }, []);
  const edicion = edicionPj(estado, p);
  const puede = !motivoSinPermiso(estado, rol, { personajeId: p.id });
  useEffect(() => {
    if (!lista || !puede) return;
    const firma = `${p.id}|${edicion}|${p.edicionConjuros ?? ''}|${JSON.stringify(p.clases)}`;
    if (hecho.current === firma) return;
    hecho.current = firma;
    const cat = catalogoDeBorrador(lista, { edicion, edicionConjuros: p.edicionConjuros });
    const nuevo = conConjurosDeSubclase(cat, p, () => nuevoId('h'));
    if (nuevo !== p) ponerFichaCalculada(p.id, nuevo);
  }, [lista, puede, p, edicion, ponerFichaCalculada]);
  return null;
}
