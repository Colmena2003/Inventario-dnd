// «Poner al día» un objeto mágico que se añadió antes de que la app supiera hacer lo que dice: si su ficha del compendio
// trae ahora más (poderes, cargas), sale el botón en «Ver ficha» y un clic lo completa sin perder nada suyo.

import { useEffect, useState } from 'react';
import { cargarCompendio } from '../data/compendio';
import { alDiaConCompendio } from '../domain/objetosMagicos';
import type { EntradaCompendio } from '../domain/compendio';
import type { Objeto } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { UI } from './iconos';
import { Icono } from './piezas';

export function AlDiaObjeto({ objeto }: { objeto: Objeto }) {
  const { guardarObjeto } = useCofre();
  const avisar = useAvisar();
  const [compendio, setCompendio] = useState<EntradaCompendio[] | null>(null);
  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setCompendio(l); }).catch(() => { /* sin compendio no hay con qué comparar */ });
    return () => { vivo = false; };
  }, []);
  const nuevo = compendio && alDiaConCompendio(objeto, compendio);
  if (!nuevo) return null;
  const n = (nuevo.habilidades?.length ?? 0) - (objeto.habilidades?.length ?? 0);
  return (
    <button
      type="button" className="hab-mini" title="Su ficha del compendio trae más que este objeto: le pone sus poderes, sin tocar lo que hayas gastado o añadido tú"
      onClick={() => { const m = guardarObjeto(nuevo, false, objeto); avisar(m ?? `${objeto.nombre}: al día con el compendio`, !!m); }}
    >
      <Icono d={UI.estrella} size={12} />Poner al día con el compendio{n > 0 ? ` (${n} ${n === 1 ? 'poder nuevo' : 'poderes nuevos'})` : ''}
    </button>
  );
}
