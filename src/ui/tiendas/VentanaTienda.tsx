// La ventana de una tienda (2026-12-25): un solo marco (velo, fondo, esquinas) que se queda montado mientras se pasa
// del escaparate al trueque y vuelta. Los dos cuerpos siguen montados (el que no se ve, escondido), así que no se
// pierde la búsqueda, la cesta, la pestaña ni lo desplazado. El trueque se monta la primera vez que se entra en él:
// al montarse, el jugador empieza su trueque (Trueque.tsx), y eso no debe pasar solo por mirar el escaparate.
// La usan la pestaña de tiendas del cofre (Tiendas.tsx) y la tienda encima del tablero (mesa/TiendaEnMesa.tsx).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { trastiendaDe, type Tienda } from '../../domain/tiendas';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { useImagen } from '../Imagen';
import { Esquinas } from '../piezas';
import { Escaparate } from './Escaparate';
import { useTiendaEnPantalla } from './ResumenTrueque';
import { Trueque } from './Trueque';

export type CaraTienda = 'escaparate' | 'trueque';

/** Si el Máster cierra la tienda mientras una jugadora está dentro, su ventana se va y se le dice por qué (antes se
 *  cerraba sin más y parecía un fallo; auditoría 2026-12-31). `id`: la tienda que se mira; `t`: la que sigue a la vista. */
export function useTiendaQueSeCierra(id: string | null | undefined, t: Tienda | undefined, cerrar: () => void) {
  const { rol } = useCofre();
  const avisar = useAvisar();
  const nombre = useRef<string | undefined>(undefined);
  if (t) nombre.current = t.nombre;
  useEffect(() => {
    if (!id || t) return;
    if (rol?.tipo !== 'dm' && nombre.current) avisar(`El Máster ha cerrado ${nombre.current}`);
    nombre.current = undefined;
    cerrar();
  }, [id, t]); // eslint-disable-line react-hooks/exhaustive-deps
}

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
          <Cara visible={en === 'escaparate'}>
            <Escaparate t={t} onEditar={onEditar} onCerrar={onCerrar} onTrueque={() => onEn('trueque')} />
          </Cara>
        )}
        {(vistas.trueque || en === 'trueque') && (
          <Cara visible={en === 'trueque'}>
            <Trueque t={t} onVolver={() => onEn('escaparate')} onCerrar={onCerrar} />
          </Cara>
        )}
      </section>
    </Capa>
  );
}

/** Una cara de la tienda: escondida sigue montada. El navegador olvida lo desplazado de lo que se esconde, así que se
 *  apunta al desplazarse y se repone al volver a verla. */
function Cara({ visible, children }: { visible: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pos = useRef(new Map<Element, number>());
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apuntar = (e: Event) => { if (e.target instanceof Element) pos.current.set(e.target, e.target.scrollTop); };
    el.addEventListener('scroll', apuntar, true);
    return () => el.removeEventListener('scroll', apuntar, true);
  }, []);
  useLayoutEffect(() => {
    if (!visible) return;
    for (const [el, y] of pos.current) { if (el.isConnected) el.scrollTop = y; else pos.current.delete(el); }
  }, [visible]);
  return <div ref={ref} className="esc-cara-ventana" hidden={!visible}>{children}</div>;
}

/** La imagen de fondo que pone el Máster, a toda la ventana y con una capa de pergamino oscuro encima para que todo se
 *  lea. Si no llega, no se pinta nada (la ventana se queda como siempre). */
function FondoTienda({ url }: { url: string }) {
  const [buena, alFallar] = useImagen(url);
  if (!buena) return null;
  return <div className="esc-fondo" aria-hidden="true"><img src={buena} alt="" decoding="async" onError={alFallar} /></div>;
}
