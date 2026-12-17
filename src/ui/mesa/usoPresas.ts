import { useEffect, useRef } from 'react';
import { actorDe } from '../../domain/actor';
import { presasTrasMover } from '../../domain/forcejeo';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';

/**
 * Los agarres, al día solos: quien agarra arrastra a su presa, y si no puede seguir o se separan, queda suelta. Solo en la
 * ventana del Máster, la única que puede mover y cambiar a todos (domain/forcejeo.ts, presasTrasMover).
 */
export function usePresas(activo: boolean) {
  const { estado, hacerMesa, condicionesActor } = useCofre();
  const avisar = useAvisar();
  const antes = useRef(estado.fichas);
  useEffect(() => {
    const previas = antes.current;
    antes.current = estado.fichas;
    if (!activo) return;
    const { movs, sueltas } = presasTrasMover(previas ?? [], estado);
    if (movs.length) hacerMesa({ tipo: 'mover-fichas', movs, arrastradas: true });
    for (const s of sueltas) if (!condicionesActor(s.id, { quitar: [s.condicion] })) avisar(`${actorDe(estado, s.id)?.nombre} queda suelto: ${s.motivo}`);
  }, [estado, activo, hacerMesa, condicionesActor, avisar]);
}
