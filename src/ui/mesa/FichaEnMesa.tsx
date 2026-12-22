// La ficha de un personaje abierta desde el tablero (doble clic en su ficha o en el panel del grupo): sale en una
// ventana encima de la Mesa, con las mismas tres partes que en el Cofre (datos, equipo e inventario) y en el mismo
// sitio, para no tener que irse del tablero. Al cerrarla se sigue en el mapa como estaba (la dueña, 2026-12-03).

import { useEffect, type CSSProperties } from 'react';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { VentanasBolsas } from '../Bolsas';
import { Individual } from '../Individual';
import { ALTO, ANCHO_MIN, useLienzo } from '../lienzo';

export function FichaEnMesa({ personajeId, onCerrar, onCompendio }: { personajeId: string; onCerrar: () => void; onCompendio: () => void }) {
  const { estado } = useCofre();
  const avisar = useAvisar();
  const { ancho, alto, compacto } = useLienzo();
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
  // tres columnas se montaban unas sobre otras y se salían por abajo.
  const k = Math.min(ancho / ANCHO_MIN, alto / ALTO);
  const encogida: CSSProperties | undefined = compacto
    ? { inset: 'auto', width: ANCHO_MIN, height: ALTO, left: (ancho - ANCHO_MIN * k) / 2, top: (alto - ALTO * k) / 2, transform: `scale(${k})`, transformOrigin: '0 0' }
    : undefined;
  return (
    <div className="mesa-ficha" role="dialog" aria-modal="true" aria-label={`Ficha de ${p.nombre}`}>
      <div className="mesa-ficha-hoja" style={encogida}>
        <header className="mesa-ficha-cab">
          <h2>Ficha de <b>{p.nombre}</b></h2>
          <button type="button" className="btn sec" onClick={onCerrar}>Volver al tablero <span aria-hidden="true">✕</span></button>
        </header>
        <Individual personajeId={p.id} busqueda="" avisar={avisar} onCompendio={onCompendio} />
        <VentanasBolsas busqueda="" />
      </div>
    </div>
  );
}
