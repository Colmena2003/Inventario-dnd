// Pone al día, al abrir la ficha, lo que el compendio ha aprendido a hacer después de crear el personaje: los rasgos
// de su subclase separados y con sus mecánicas (subclases.ts, `conSubclasesAlDia`: las garras de la Bestia, el
// Discípulo de la vida…) y los conjuros que su clase y su subclase dan siempre preparados (conjurosSubclase.ts,
// `conConjurosDeSubclase`), y los de su raza y sus dotes con sus usos bien (conjurosOtorgados.ts, `conjurosAlDia`). Así los personajes de antes, o a los que se les cambió la subclase a mano, lo tienen también.
// No pinta nada; solo guarda si falta algo y si quien mira puede cambiar esa ficha. Va en el paquete del creador
// porque necesita el compendio.

import { useEffect, useRef, useState } from 'react';
import { conCarDeLista } from '../../domain/conjurosFicha';
import { cargarCompendio } from '../../data/compendio';
import type { EntradaCompendio } from '../../domain/compendio';
import { conCaserasAlDia } from '../../domain/clasesCaseras';
import { conjurosAlDia } from '../../domain/conjurosOtorgados';
import { conConjurosDeSubclase } from '../../domain/conjurosSubclase';
import { conSubclasesAlDia } from '../../domain/subclases';
import { catalogoDeBorrador } from '../../domain/creador';
import { edicionPj } from '../../domain/ediciones';
import { motivoSinPermiso } from '../../domain/roles';
import { nivelTotal, nuevoId } from '../../domain/reglas';
import type { Personaje } from '../../domain/tipos';
import { conTamanoDeNivel } from '../../domain/usosRaza';
import { useCofre } from '../../store/cofre';

/**
 * Lo que ya se comprobó en este navegador: el personaje tal cual (una huella de su ficha) con esta compilación de la
 * web. Si no ha cambiado ni el personaje ni la web, ya está al día y no hace falta bajar el compendio entero (más de
 * 600 kB, y varios MB que el navegador tiene que leer) cada vez que se abre su ficha.
 */
const claveAlDia = (id: string) => `cofre:al-dia:${id}`;
function huella(p: Personaje): string {
  const t = JSON.stringify(p);
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  return `${__COMPILACION__}|${t.length}|${h >>> 0}`;
}
function yaAlDia(p: Personaje): boolean {
  try { return localStorage.getItem(claveAlDia(p.id)) === huella(p); } catch { return false; }
}
function apuntarAlDia(p: Personaje) {
  try { localStorage.setItem(claveAlDia(p.id), huella(p)); } catch { /* sin almacén se vuelve a mirar la próxima vez */ }
}

export function FichaAlDia({ p }: { p: Personaje }) {
  const { estado, rol, ponerFichaCalculada } = useCofre();
  const [lista, setLista] = useState<EntradaCompendio[] | null>(null);
  // Lo ya intentado con esas clases: si no se pudo guardar (sin permiso, sin conexión), no se reintenta en cada render
  const hecho = useRef('');
  const edicion = edicionPj(estado, p);
  const puede = !motivoSinPermiso(estado, rol, { personajeId: p.id });
  // Solo se baja el compendio si hay algo que mirar: quien no puede cambiar la ficha no la pone al día
  const hayQueMirar = puede && !lista && !yaAlDia(p);
  useEffect(() => {
    if (!hayQueMirar) return;
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setLista(l); }).catch(() => { /* sin compendio no hay nada que poner */ });
    return () => { vivo = false; };
  }, [hayQueMirar]);
  useEffect(() => {
    if (!lista || !puede) return;
    // La resistencia elegida cuenta: en el Vástago de los Tres va con el truco de su dios; y el rasgo elegido de un linaje, que puede dar conjuros o no
    const firma = `${p.id}|${edicion}|${p.edicionConjuros ?? ''}|${JSON.stringify(p.clases)}|${JSON.stringify([p.clasesCaseras, p.subclasesCaseras])}|${(p.habilidades ?? []).map((h) => `${h.resistenciaElegida ?? ''}${h.tipo === 'raza' ? h.opcionElegida ?? '' : h.tipo === 'dote' ? h.nombre : ''}`).join('')}`;
    if (hecho.current === firma) return;
    hecho.current = firma;
    const cat = catalogoDeBorrador(lista, { edicion, edicionConjuros: p.edicionConjuros, clasesCaseras: p.clasesCaseras, subclasesCaseras: p.subclasesCaseras });
    const ids = () => nuevoId('h');
    // Sin nivel todavía (una ficha a medias) no se sabe qué conjuros de su raza le tocan
    const conRaza = nivelTotal(p) ? conjurosAlDia(conTamanoDeNivel(p), [...cat.razas, ...cat.dotes, ...cat.opciones], cat.conjuros, ids) : p;
    const nuevo = conCarDeLista(cat, conCaserasAlDia(cat, conConjurosDeSubclase(cat, conSubclasesAlDia(cat.clases, edicion, conRaza, ids), ids), ids));
    if (nuevo !== p) ponerFichaCalculada(p.id, nuevo);
    // Nada que poner: se apunta para no volver a bajar el compendio hasta que cambie el personaje o la web
    else apuntarAlDia(p);
  }, [lista, puede, p, edicion, ponerFichaCalculada]);
  return null;
}
