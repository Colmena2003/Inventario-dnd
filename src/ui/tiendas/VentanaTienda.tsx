// La ventana de una tienda (2026-12-25): un solo marco (velo, fondo, esquinas) que se queda montado mientras se pasa
// del escaparate al trueque y vuelta. Los dos cuerpos siguen montados (el que no se ve, escondido), así que no se
// pierde la búsqueda, la cesta, la pestaña ni lo desplazado. El trueque se monta la primera vez que se entra en él:
// al montarse, el jugador empieza su trueque (Trueque.tsx), y eso no debe pasar solo por mirar el escaparate.
// La usan la pestaña de tiendas del cofre (Tiendas.tsx) y la tienda encima del tablero (mesa/TiendaEnMesa.tsx).
import { useState } from 'react';
import { trastiendaDe, type Tienda } from '../../domain/tiendas';
import { useCofre } from '../../store/cofre';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { useImagen } from '../Imagen';
import { Esquinas } from '../piezas';
import { Escaparate } from './Escaparate';
import { useTiendaEnPantalla } from './ResumenTrueque';
import { Trueque } from './Trueque';

export type CaraTienda = 'escaparate' | 'trueque';

export function VentanaTienda({ t, en, onEn, onEditar, onCerrar }: { t: Tienda; en: CaraTienda; onEn: (c: CaraTienda) => void; onEditar: () => void; onCerrar: () => void }) {
  const { estado } = useCofre();
  useEscape(onCerrar);
  // Cada cara se monta la primera vez que se ve y ya no se desmonta
  const [vistas, setVistas] = useState<Record<CaraTienda, boolean>>({ escaparate: en === 'escaparate', trueque: en === 'trueque' });
  if (!vistas[en]) setVistas({ ...vistas, [en]: true });
  useTiendaEnPantalla([t.id, trastiendaDe(estado.tiendas ?? [], t)?.id]);
  const diseno = t.diseno ?? 'taller';
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby={en === 'trueque' ? 'tq-t' : 'esc-t'}
        className={`panel dialogo esc esc-${diseno} ${en === 'trueque' ? 'tq' : ''} ${t.fondoUrl ? 'con-fondo' : ''}`}>
        {t.fondoUrl && <FondoTienda key={t.fondoUrl} url={t.fondoUrl} />}
        <Esquinas />
        {(vistas.escaparate || en === 'escaparate') && (
          <div className="esc-cara-ventana" hidden={en !== 'escaparate'}>
            <Escaparate t={t} onEditar={onEditar} onCerrar={onCerrar} onTrueque={() => onEn('trueque')} />
          </div>
        )}
        {(vistas.trueque || en === 'trueque') && (
          <div className="esc-cara-ventana" hidden={en !== 'trueque'}>
            <Trueque t={t} onVolver={() => onEn('escaparate')} onCerrar={onCerrar} />
          </div>
        )}
      </section>
    </Capa>
  );
}

/** La imagen de fondo que pone el Máster, a toda la ventana y con una capa de pergamino oscuro encima para que todo se
 *  lea. Si no llega, no se pinta nada (la ventana se queda como siempre). */
function FondoTienda({ url }: { url: string }) {
  const [buena, alFallar] = useImagen(url);
  if (!buena) return null;
  return <div className="esc-fondo" aria-hidden="true"><img src={buena} alt="" decoding="async" onError={alFallar} /></div>;
}
