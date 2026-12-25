// El compendio que se baja al abrir el creador, la subida de nivel o el propio Compendio. Si no llega (sin conexión), quien
// lo espera lo dice con un botón para reintentar, y al volver la conexión se pide solo. Todos comparten la misma carga.
import { useEffect, useSyncExternalStore } from 'react';
import { cargarCompendio } from '../data/compendio';
import type { EntradaCompendio } from '../domain/compendio';

type Carga = { lista: EntradaCompendio[] | null; fallo: boolean };
let carga: Carga = { lista: null, fallo: false };
let pidiendo = false;
const oyentes = new Set<() => void>();
const poner = (c: Carga) => { carga = c; oyentes.forEach((f) => f()); };

function pedirCompendio() {
  if (carga.lista || pidiendo) return;
  pidiendo = true;
  if (carga.fallo) poner({ lista: null, fallo: false });
  cargarCompendio().then((lista) => poner({ lista, fallo: false }), () => poner({ lista: null, fallo: true })).finally(() => { pidiendo = false; });
}

const oir = (f: () => void) => {
  if (!oyentes.size) window.addEventListener('online', pedirCompendio);
  oyentes.add(f);
  return () => { oyentes.delete(f); if (!oyentes.size) window.removeEventListener('online', pedirCompendio); };
};

/** La lista entera (null mientras llega), si ha fallado y cómo volver a pedirla. */
export function useCompendio(): Carga & { reintentar: () => void } {
  const c = useSyncExternalStore(oir, () => carga);
  useEffect(pedirCompendio, []);
  return { ...c, reintentar: pedirCompendio };
}

/** Lo que se ve en el sitio del contenido mientras llega el compendio, o si no llega. */
export function EsperaCompendio() {
  const { fallo, reintentar } = useCompendio();
  if (!fallo) return <p className="cr-cargando">Abriendo el compendio…</p>;
  return (
    <div className="cr-cargando" role="alert">
      <div className="cr-fallo">
        <p>No se pudo abrir el compendio. Comprueba la conexión: lo que llevas hecho no se pierde.</p>
        <button type="button" className="btn sec" onClick={reintentar}>Reintentar</button>
      </div>
    </div>
  );
}
