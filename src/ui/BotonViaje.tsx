// El botón de viaje entre las dos webs, siempre en la esquina de abajo a la izquierda y siempre el mismo: en la Mesa es
// un cofre y lleva al cofre; en el cofre es un tablero de nueve casillas (el de «Tablero virtual» del menú) y vuelve a él.
// Al poner el ratón encima, el medallón da una vuelta y sale su letrero dorado (hud.css); sin `title`, para que el
// navegador no saque además su cartel blanco. Un solo elemento que cambia de cara según
// dónde se esté (App.tsx lo pinta en el cofre y EsqueletoMesa.tsx en el tablero).

import { UI } from './iconos';
import { Icono } from './piezas';
import { JUEGO } from './iconosJuego';

export function BotonViaje({ en, onIr }: { en: 'mesa' | 'cofre'; onIr: () => void }) {
  const texto = en === 'mesa' ? 'Ir al cofre' : 'Volver al tablero';
  return (
    <button type="button" className={`viaje en-${en}`} onClick={onIr} aria-label={texto}>
      <span className="viaje-gema" aria-hidden="true">
        {en === 'mesa' ? <Icono d={JUEGO.cofre} size={26} /> : <Icono d={UI.tablero} size={24} />}
      </span>
      <span className="viaje-letrero" aria-hidden="true">{en === 'mesa' ? 'Cofre' : 'Tablero'}</span>
    </button>
  );
}
