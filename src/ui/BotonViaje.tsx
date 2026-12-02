// El botón de viaje entre las dos webs, siempre en la esquina de abajo a la izquierda y siempre el mismo: en la Mesa es
// un cofre y lleva al cofre; en el cofre es una moneda y vuelve al tablero. Un solo elemento que cambia de cara según
// dónde se esté (App.tsx lo pinta en el cofre y EsqueletoMesa.tsx en el tablero).

import { Icono, Moneda } from './piezas';
import { JUEGO } from './iconosJuego';

export function BotonViaje({ en, onIr }: { en: 'mesa' | 'cofre'; onIr: () => void }) {
  const texto = en === 'mesa' ? 'Ir al cofre' : 'Volver al tablero';
  return (
    <button type="button" className={`viaje en-${en}`} onClick={onIr} title={texto} aria-label={texto}>
      <span className="viaje-gema" aria-hidden="true">
        {en === 'mesa' ? <Icono d={JUEGO.cofre} size={26} /> : <Moneda k="po" tam={30} titulo={false} />}
      </span>
      <span className="viaje-letrero" aria-hidden="true">{en === 'mesa' ? 'Cofre' : 'Tablero'}</span>
    </button>
  );
}
