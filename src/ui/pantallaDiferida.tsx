// Las pantallas y ventanas que se bajan al abrirlas. Si no se pueden bajar (sin conexión o recién publicada una versión nueva),
// se avisa en su sitio sin tumbar el resto de la app, y se abren solas al volver la conexión. `React.lazy` a secas guarda el
// fallo para siempre: había que recargar la página aunque ya hubiera internet.

import { lazy, useCallback, useEffect, useState, type ComponentType } from 'react';

// Confirmar trae a módulos que llaman a `ventanaDiferida` al cargarse: con un import normal sería un ciclo y la web se quedaba en
// blanco. Ya está bajado (las preguntas de App lo usan), así que esto no pide nada por la red.
const Confirmar = lazy(() => import('./Confirmar').then((m) => ({ default: m.Confirmar })));

/** `lazy` que, si no puede bajar el componente, enseña `Aviso` y lo vuelve a pedir al volver la conexión. */
function diferida<P extends object>(traer: () => Promise<ComponentType<P>>, Aviso: ComponentType<P>) {
  function SinBajar(props: P) {
    const [Bajada, setBajada] = useState<ComponentType<P> | null>(null);
    const reintentar = useCallback(() => { traer().then((c) => setBajada(() => c), () => { /* sigue el aviso */ }); }, []);
    useEffect(() => {
      // Pudo volver la conexión con la pantalla cerrada: se prueba también al entrar
      if (navigator.onLine) reintentar();
      window.addEventListener('online', reintentar);
      return () => window.removeEventListener('online', reintentar);
    }, [reintentar]);
    return Bajada ? <Bajada {...props} /> : <Aviso {...props} />;
  }
  return lazy<ComponentType<P>>(() => traer().then((c) => ({ default: c }), () => ({ default: SinBajar })));
}

const recargar = () => window.location.reload();
const CONSEJO = 'Comprueba la conexión: se abrirá al volver. Si no, recarga la página.';

/** Una pantalla entera. `titulo`: con su artículo, para el aviso («las tiendas»). */
export function pantallaDiferida<P extends object>(titulo: string, traer: () => Promise<ComponentType<P>>) {
  return diferida<P>(traer, () => (
    <section className="pronto" role="alert">
      <h2>No se pudo abrir {titulo}</h2>
      <p>{CONSEJO}</p>
      <button type="button" className="btn sec" onClick={recargar}>Recargar</button>
    </section>
  ));
}

/** Una ventana que se cierra con `onCerrar`. */
export function ventanaDiferida<P extends { onCerrar: () => void }>(titulo: string, traer: () => Promise<ComponentType<P>>) {
  return diferida<P>(traer, ({ onCerrar }) => (
    <Confirmar titulo={`No se pudo abrir ${titulo}`} confirmar="Recargar" cancelar="Cerrar" onConfirmar={recargar} onCancelar={() => onCerrar()}>{CONSEJO}</Confirmar>
  ));
}
