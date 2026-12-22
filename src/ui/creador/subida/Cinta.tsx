// La cinta de los veinte niveles: por dónde va, cuál se está decidiendo y qué trae cada uno de los que vienen.

import { useEffect, useRef } from 'react';
import type { HitoNivel } from '../../../domain/avanceNivel';
import { iconoBg3Archivo } from '../../iconosBg3';

export interface NodoCinta {
  n: number;
  estado: 'hecho' | 'destino' | 'luego';
  hito?: HitoNivel;
  /** En «Cambiar lo elegido», los niveles que se pueden abrir. */
  alPulsar?: () => void;
  titulo?: string;
}

const icono = (h?: HitoNivel) => (!h ? null : h.subclase ? 'generic-feature' : h.mejora ? 'abilities' : h.conjuros ? 'spell-slot' : h.elecciones.length ? 'feat-cc' : null);

/** Lo que trae un nivel, en palabras y sin repetir. */
export const traeNivel = (h?: HitoNivel) => (!h ? [] : [...new Set([...(h.subclase ? ['Subclase'] : []), ...(h.mejora ? ['Mejora o dote'] : []), ...(h.conjuros ? [`Conjuros de nivel ${h.conjuros}`] : []), ...h.elecciones, ...h.rasgos])]);

export function Cinta({ nodos, rotulo }: { nodos: NodoCinta[]; rotulo: string }) {
  const destino = useRef<HTMLLIElement>(null);
  const actual = nodos.find((x) => x.estado === 'destino')?.n;
  useEffect(() => { destino.current?.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }, [actual]);
  return (
    <ol className="sn-cinta" aria-label={rotulo}>
      {nodos.map((x) => {
        const ic = icono(x.hito), lista = traeNivel(x.hito);
        const dentro = <><b>{x.n}</b>{ic && <img src={iconoBg3Archivo(ic) ?? ''} alt="" draggable={false} />}</>;
        return (
          <li key={x.n} ref={x.estado === 'destino' ? destino : undefined} className={`${x.estado} ${ic ? 'hito' : ''}`} aria-current={x.estado === 'destino' ? 'step' : undefined}>
            {x.alPulsar ? <button type="button" aria-label={`Nivel ${x.n}`} aria-pressed={x.estado === 'destino'} onClick={x.alPulsar}>{dentro}</button> : <span className="sn-nodo">{dentro}</span>}
            {(lista.length > 0 || x.titulo) && <div className="sn-globo" role="tooltip"><b>{x.titulo ?? `Nivel ${x.n}`}</b>{lista.slice(0, 7).map((t) => <span key={t}>{t}</span>)}</div>}
          </li>
        );
      })}
    </ol>
  );
}
