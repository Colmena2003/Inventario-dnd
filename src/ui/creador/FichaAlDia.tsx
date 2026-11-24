// Pone al día, al abrir la ficha, lo que el compendio ha aprendido a hacer después de crear el personaje: los rasgos
// de su subclase separados y con sus mecánicas (subclases.ts, `conSubclasesAlDia`: las garras de la Bestia, el
// Discípulo de la vida…) y los conjuros que su clase y su subclase dan siempre preparados (conjurosSubclase.ts,
// `conConjurosDeSubclase`). Así los personajes de antes, o a los que se les cambió la subclase a mano, lo tienen también.
// No pinta nada; solo guarda si falta algo y si quien mira puede cambiar esa ficha. Va en el paquete del creador
// porque necesita el compendio.

import { useEffect, useRef, useState } from 'react';
import { cargarCompendio } from '../../data/compendio';
import type { EntradaCompendio } from '../../domain/compendio';
import { conConjurosDeSubclase } from '../../domain/conjurosSubclase';
import { conSubclasesAlDia } from '../../domain/subclases';
import { catalogoDeBorrador } from '../../domain/creador';
import { edicionPj } from '../../domain/ediciones';
import { motivoSinPermiso } from '../../domain/roles';
import { nuevoId } from '../../domain/reglas';
import type { Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';

export function FichaAlDia({ p }: { p: Personaje }) {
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
    const ids = () => nuevoId('h');
    const nuevo = conConjurosDeSubclase(cat, conSubclasesAlDia(cat.clases, edicion, p, ids), ids);
    if (nuevo !== p) ponerFichaCalculada(p.id, nuevo);
  }, [lista, puede, p, edicion, ponerFichaCalculada]);
  return null;
}
