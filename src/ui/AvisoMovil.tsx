// En un móvil el Cofre (lienzo fijo de 1920 × 1080) sale diminuto. Se dice una vez, a tamaño legible y fuera del lienzo, y
// se ofrece el tablero, que sí se adapta.
import { useState } from 'react';
import { useLienzo } from './lienzo';
import { UI } from './iconos';
import { Icono } from './piezas';

const CLAVE = 'cofre:aviso-movil';
/** Por debajo de esta escala la letra del Cofre no se lee. */
export const ESCALA_ILEGIBLE = 0.45;

export function AvisoMovil({ onMesa }: { onMesa?: () => void }) {
  const { escala } = useLienzo();
  const [visto, setVisto] = useState(() => { try { return !!sessionStorage.getItem(CLAVE); } catch { return false; } });
  if (visto || escala >= ESCALA_ILEGIBLE) return null;
  const cerrar = () => { setVisto(true); try { sessionStorage.setItem(CLAVE, '1'); } catch { /* sin sitio: vuelve a salir al recargar */ } };
  return (
    <aside className="aviso-movil" role="status">
      <p>El cofre está pensado para un ordenador. {window.innerHeight > window.innerWidth ? 'Con el móvil tumbado se ve bastante más grande.' : 'Amplía con dos dedos para leerlo.'}{onMesa ? ' El tablero sí se adapta al móvil.' : ''}</p>
      {onMesa && <button type="button" className="btn sec" onClick={() => { cerrar(); onMesa(); }}>Ir al tablero</button>}
      <button type="button" className="ibtn" aria-label="Cerrar el aviso" onClick={cerrar}><Icono d={UI.cruz} /></button>
    </aside>
  );
}
