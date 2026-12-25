// El botón de viaje entre las dos webs, siempre en la esquina de abajo a la izquierda y siempre el mismo: en la Mesa es
// un cofre y lleva al cofre; en el cofre es un tablero de nueve casillas (el de «Tablero virtual» del menú) y vuelve a él.
// Es una moneda: dos caras con el dibujo y un canto de capas finas. Quieta se ve solo la cara, como un círculo; al poner
// el ratón encima da una vuelta sobre su eje vertical y entonces se le ve el canto (hud.css). Sale su letrero dorado, y
// sin `title`, para que el navegador no saque además su cartel blanco. Un solo elemento que cambia de cara según
// dónde se esté (App.tsx lo pinta en el cofre y EsqueletoMesa.tsx en el tablero). Con las dos webs abiertas en dos
// ventanas (DosPantallas.tsx) no cambia esta: trae delante la otra, y lo dice.

import type { CSSProperties } from 'react';
import { UI } from './iconos';
import { Icono } from './piezas';
import { JUEGO } from './iconosJuego';
import { useOtraVentana } from '../store/ventanas';

/** Las capas del canto, de 1 px cada una: el grosor de la moneda. */
const CANTO = [1, 2, 3, 4, 5, 6, 7];

export function BotonViaje({ en, onIr }: { en: 'mesa' | 'cofre'; onIr: () => void }) {
  const enOtra = useOtraVentana()?.lado === (en === 'mesa' ? 'cofre' : 'mesa');
  const texto = `${enOtra ? 'Traer delante el' : 'Ir al'} ${en === 'mesa' ? 'cofre' : 'tablero'}`;
  const dibujo = en === 'mesa' ? <Icono d={JUEGO.cofre} size={26} /> : <Icono d={UI.tableroMoneda} size={26} />;
  return (
    <button type="button" className={`viaje en-${en}`} onClick={onIr} aria-label={texto}>
      <span className="viaje-moneda" aria-hidden="true">
        {CANTO.map((i) => <span key={i} className="viaje-canto" style={{ '--i': i } as CSSProperties} />)}
        {(['delante', 'detras'] as const).map((cara) => (
          <span key={cara} className={`viaje-cara ${cara}`}>
            <span className="viaje-gema">{dibujo}</span>
          </span>
        ))}
      </span>
      <span className="viaje-letrero" aria-hidden="true">{texto}</span>
    </button>
  );
}
