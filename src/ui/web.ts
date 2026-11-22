// Las dos «webs» de la app, separadas como si fueran sitios distintos sobre la misma campaña:
//   · el Cofre (inventario, fichas, compendio, bestiario de la party, diario…), en la dirección normal;
//   · la Mesa (el tablero virtual y las herramientas del DM: mapas, recursos, fichas, bestiario del Máster), en `#mesa`.
// Cada una tiene su barra, su menú y sus pantallas; comparten la campaña abierta, el registro y los dados. La dirección
// propia deja guardar la Mesa en favoritos, abrirla en otra pestaña y volver con el botón Atrás del navegador.

import { useCallback, useEffect, useState } from 'react';

export type Web = 'cofre' | 'mesa';

export const HASH_MESA = '#mesa';

export const webDeHash = (hash: string): Web => (hash.replace(/^#\/?/, '').toLowerCase() === 'mesa' ? 'mesa' : 'cofre');

const TITULO: Record<Web, string> = { cofre: 'Cofre de la Compañía', mesa: 'Mesa de juego · Cofre de la Compañía' };

export function useWeb(): [Web, (w: Web) => void] {
  const [web, setWeb] = useState<Web>(() => webDeHash(window.location.hash));
  useEffect(() => {
    const f = () => setWeb(webDeHash(window.location.hash));
    window.addEventListener('hashchange', f);
    window.addEventListener('popstate', f);
    return () => { window.removeEventListener('hashchange', f); window.removeEventListener('popstate', f); };
  }, []);
  useEffect(() => { document.title = TITULO[web]; }, [web]);
  const ir = useCallback((w: Web) => {
    const url = `${window.location.pathname}${window.location.search}${w === 'mesa' ? HASH_MESA : ''}`;
    if (webDeHash(window.location.hash) !== w) window.history.pushState(null, '', url);
    setWeb(w);
  }, []);
  return [web, ir];
}
