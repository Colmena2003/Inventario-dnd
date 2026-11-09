// Campaña compartida: el código y el enlace para invitar, compartir la de este navegador o volver a la
// pantalla de inicio para cambiar de campaña.

import { useState } from 'react';
import { useCofre } from '../store/cofre';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';

/** `nueva`: se abre solo nada más crear la campaña, para invitar al resto. */
export function DialogoParty({ onCerrar, avisar, nueva }: { onCerrar: () => void; avisar: (texto: string, error?: boolean) => void; nueva?: boolean }) {
  const { sync, estado } = useCofre();
  const [ocupado, setOcupado] = useState(false);
  useEscape(onCerrar);

  const enlace = sync.codigo ? `${window.location.origin}${window.location.pathname}?party=${sync.codigo}` : '';
  const volver = () => { sync.salir(); onCerrar(); };

  return (
    <>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="pt-t" className="panel dialogo party-dialogo">
        <Esquinas />
        <header><h2 id="pt-t">{estado.party.nombre}</h2></header>

        {sync.codigo ? (
          <>
            <p>
              {nueva ? 'Tu campaña ya está lista. ' : 'Estáis jugando con la misma campaña. '}
              Para invitar a alguien, pásale el código (lo escribe en la pantalla de inicio, en «¿Tienes un código?») o el enlace.
              Solo quien lo tenga puede entrar, y cada cambio les llega a todos al momento.
            </p>
            <div className="party-codigo" aria-label={`Código ${sync.codigo}`}>{sync.codigo}</div>
            <div className="party-enlace">
              <button
                type="button" className="btn sec"
                onClick={() => { void navigator.clipboard?.writeText(sync.codigo!).then(() => avisar('Código copiado')).catch(() => avisar('No se pudo copiar el código', true)); }}
              >
                Copiar código
              </button>
              <input readOnly value={enlace} aria-label="Enlace para invitar" onFocus={(e) => e.target.select()} />
              <button
                type="button" className="btn sec"
                onClick={() => { void navigator.clipboard?.writeText(enlace).then(() => avisar('Enlace copiado')).catch(() => avisar('No se pudo copiar el enlace', true)); }}
              >
                <Icono d={UI.enlace} size={16} /> Copiar enlace
              </button>
            </div>
          </>
        ) : !sync.disponible ? (
          <p>
            La sincronización no está configurada. Hay que crear el archivo <code>.env</code> con
            <code> VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> y ejecutar
            <code> supabase/esquema.sql</code> (lo explica el README). Mientras tanto, las campañas se guardan solo en este navegador.
          </p>
        ) : (
          <>
            <p>Esta campaña solo está en este navegador. Compártela para que todos veáis y mováis lo mismo: tendrá un código para invitar al resto de la mesa.</p>
            <div className="acciones">
              <button type="button" className="btn pri" disabled={ocupado} onClick={() => { setOcupado(true); void sync.crear().finally(() => setOcupado(false)); }}>Compartir campaña</button>
            </div>
          </>
        )}
        {sync.error && <span className="ed-error" role="alert">{sync.error}</span>}
        <div className="acciones">
          <button type="button" className="btn sec" onClick={volver}><Icono d={UI.cofre} size={16} /> Volver a las campañas</button>
          <button type="button" className="btn pri" onClick={onCerrar}>Hecho</button>
        </div>
      </section>
    </>
  );
}
