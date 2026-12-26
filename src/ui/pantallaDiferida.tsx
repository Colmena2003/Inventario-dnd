// Las pantallas que se bajan al abrirlas. Si no se pueden bajar (sin conexión o recién publicada una versión nueva), se avisa
// en su sitio sin tumbar el resto de la app, y se abren solas al volver la conexión. `React.lazy` a secas guarda el fallo para
// siempre: la pantalla se quedaba en el aviso, aunque ya hubiera internet, hasta recargar la página.

import { lazy, useCallback, useEffect, useState, type ComponentType } from 'react';

/** `titulo`: con su artículo, para el aviso («las tiendas»). */
export function pantallaDiferida<P extends object>(titulo: string, traer: () => Promise<ComponentType<P>>) {
  function SinBajar(props: P) {
    const [Pantalla, setPantalla] = useState<ComponentType<P> | null>(null);
    const reintentar = useCallback(() => { traer().then((c) => setPantalla(() => c), () => { /* sigue el aviso */ }); }, []);
    useEffect(() => {
      // Pudo volver la conexión con la pantalla cerrada: se prueba también al entrar
      if (navigator.onLine) reintentar();
      window.addEventListener('online', reintentar);
      return () => window.removeEventListener('online', reintentar);
    }, [reintentar]);
    if (Pantalla) return <Pantalla {...props} />;
    return (
      <section className="pronto" role="alert">
        <h2>No se pudo abrir {titulo}</h2>
        <p>Comprueba la conexión: se abrirá al volver. Si no, recarga la página.</p>
        <button type="button" className="btn sec" onClick={() => window.location.reload()}>Recargar</button>
      </section>
    );
  }
  return lazy<ComponentType<P>>(() => traer().then((c) => ({ default: c }), () => ({ default: SinBajar })));
}
