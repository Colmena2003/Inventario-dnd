// En qué sección del Cofre está esta ventana: al recargar (también cuando la web se recarga sola por una versión nueva)
// se vuelve a ella, y el botón Atrás del navegador va a la anterior en vez de salir de la página.

import { useEffect, useRef } from 'react';
import { hayDialogoAbierto } from './Dialogos';
import { PESTANAS, type Pestana } from './Marco';

const CLAVE = 'cofre:seccion';
const esPestana = (x: unknown): x is Pestana => PESTANAS.some((p) => p.id === x);

/** La sección en la que estaba esta ventana antes de recargar, si era de esta campaña. */
export function seccionGuardada(campana: string | undefined): Pestana {
  try {
    const g = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as { campana?: string; pestana?: unknown } | null;
    if (campana && g?.campana === campana && esPestana(g.pestana)) return g.pestana;
  } catch { /* sin almacenamiento: la primera */ }
  return 'grupal';
}

const enHistorial = (): unknown => (window.history.state as { seccion?: unknown } | null)?.seccion;

/** `a la vista`: la campaña ya ha cargado y lo que se ve es el Cofre, no la Mesa. */
export function useSeccionRecordada(campana: string | undefined, pestana: Pestana, aLaVista: boolean, ir: (p: Pestana) => void) {
  const anterior = useRef<string | undefined>();
  useEffect(() => {
    const antes = anterior.current;
    anterior.current = campana;
    // Al salir de la campaña se olvida: la próxima vez se entra por la vista grupal
    if (!campana) { if (antes) try { sessionStorage.removeItem(CLAVE); } catch { /* da igual */ } return; }
    // Recién entrada, App aún va a cambiar a la guardada: no se apunta la de paso
    if (!aLaVista || (campana !== antes && pestana !== seccionGuardada(campana))) return;
    try { sessionStorage.setItem(CLAVE, JSON.stringify({ campana, pestana })); } catch { /* solo se pierde al recargar */ }
    const a = enHistorial();
    if (a === pestana) return;
    if (esPestana(a)) window.history.pushState({ seccion: pestana }, '');
    else window.history.replaceState({ seccion: pestana }, '');
  }, [campana, pestana, aLaVista]);

  const vivo = useRef({ pestana, ir, activo: false });
  vivo.current = { pestana, ir, activo: !!campana && aLaVista };
  useEffect(() => {
    const f = () => {
      const { pestana: aqui, ir: irA, activo } = vivo.current;
      const a = enHistorial();
      if (!activo || !esPestana(a) || a === aqui) return;
      // Con una ventana abierta no se cambia lo de debajo: se perdería lo que se esté escribiendo
      if (hayDialogoAbierto()) window.history.pushState({ seccion: aqui }, '');
      else irA(a);
    };
    window.addEventListener('popstate', f);
    return () => window.removeEventListener('popstate', f);
  }, []);
}
