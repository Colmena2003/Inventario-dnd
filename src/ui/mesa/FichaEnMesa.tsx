// La ficha de un personaje abierta desde el tablero (doble clic en su ficha o en el panel del grupo): sale en una
// ventana encima de la Mesa, con las mismas tres partes que en el Cofre (datos, equipo e inventario) y en el mismo
// sitio, para no tener que irse del tablero. Al cerrarla se sigue en el mapa como estaba (la dueña, 2026-12-03).

import { useEffect, type CSSProperties } from 'react';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { VentanasBolsas } from '../Bolsas';
import { Individual } from '../Individual';
import { ALTO, ANCHO_MIN, useLienzo } from '../lienzo';

/** Si para caber hay que encogerla más que esto, la letra no se lee. */
const LEGIBLE = 0.45;
/** Lo mismo, ya en la pantalla de verdad: en un móvil apaisado el propio lienzo sale encogido. */
const LEGIBLE_PANTALLA = 0.44;
/** A lo que se ve en pantalla la ficha que se arrastra: una letra de 16 px queda en 8. */
const PANTALLA_MOVIL = 0.5;
/** La escala en un móvil: la primera columna (datos) ocupa todo el ancho y lo demás se ve arrastrando. */
const ESCALA_MOVIL = 0.6;
/** Los márgenes de la ficha de escritorio (el menú y la barra de arriba), que en el móvil sobran. */
const MARGEN = { x: 112, y: 80 };

export function FichaEnMesa({ personajeId, onCerrar, onCompendio }: { personajeId: string; onCerrar: () => void; onCompendio: () => void }) {
  const { estado } = useCofre();
  const avisar = useAvisar();
  const { ancho, alto, compacto, escala } = useLienzo();
  const p = estado.personajes.find((x) => x.id === personajeId);
  // Esc cierra la ventana, salvo que haya otra cosa abierta encima (un editor, un menú) que ya se ocupe de esa tecla
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('.mesa-ficha ~ *[role="dialog"], .panel.ec, .panel.lz, .menu')) return;
      onCerrar();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [onCerrar]);
  // Si el personaje deja de existir (lo han borrado), la ventana se cierra sola
  useEffect(() => { if (!p) onCerrar(); }, [p, onCerrar]);
  if (!p) return null;
  // La ficha está pensada para el lienzo de escritorio: en compacto (tableta) se encoge entera hasta caber. Sin esto, sus
  // tres columnas se montaban unas sobre otras y se salían por abajo. En un móvil, encogida del todo no se leería:
  // se arrastra para ver el resto, con la cabecera fija.
  const cabe = Math.min(ancho / ANCHO_MIN, alto / ALTO);
  const movil = compacto && (cabe < LEGIBLE || cabe * escala < LEGIBLE_PANTALLA);
  const k = movil ? Math.max(ESCALA_MOVIL, PANTALLA_MOVIL / Math.max(escala, 0.6)) : cabe;
  const encogida: CSSProperties | undefined = compacto
    ? { inset: 'auto', width: ANCHO_MIN, height: ALTO, left: movil ? -MARGEN.x * k : (ancho - ANCHO_MIN * k) / 2, top: movil ? -MARGEN.y * k : (alto - ALTO * k) / 2, transform: `scale(${k})`, transformOrigin: '0 0' }
    : undefined;
  const cabecera = (
    <header className="mesa-ficha-cab">
      <h2>Ficha de <b>{p.nombre}</b></h2>
      <button type="button" className="btn sec" onClick={onCerrar}>{movil ? 'Volver' : 'Volver al tablero'} <span aria-hidden="true">✕</span></button>
    </header>
  );
  const hoja = (
    <div className="mesa-ficha-hoja" style={encogida}>
      {!movil && cabecera}
      <Individual personajeId={p.id} busqueda="" avisar={avisar} onCompendio={onCompendio} />
      <VentanasBolsas busqueda="" />
    </div>
  );
  return (
    <div className={`mesa-ficha ${movil ? 'movil' : ''}`} role="dialog" aria-modal="true" aria-label={`Ficha de ${p.nombre}`}>
      {movil ? <>{cabecera}<div className="mesa-ficha-rueda"><div style={{ position: 'relative', overflow: 'hidden', width: (ANCHO_MIN - MARGEN.x) * k, height: (ALTO - MARGEN.y) * k }}>{hoja}</div></div></> : hoja}
    </div>
  );
}
