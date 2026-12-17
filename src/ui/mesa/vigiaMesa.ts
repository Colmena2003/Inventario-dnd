import { useEffect, useRef } from 'react';
import { actorDe, instancia } from '../../domain/actor';
import { QUIEN_DM } from '../../domain/dados';
import { descubiertos } from '../../domain/esconderse';
import { presasTrasMover } from '../../domain/forcejeo';
import { nombreCorto } from '../../domain/pruebasActor';
import { crearEntrada } from '../../domain/registro';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';

/**
 * Lo que la ventana del Máster pone al día sola, porque es la única que puede tocar a todos y que lo sabe todo:
 * - los agarres: quien agarra arrastra a su presa, y si no puede seguir o se separan, queda suelta (presasTrasMover);
 * - a quien se ha escondido y un enemigo ve (esconderse.ts, `descubiertos`).
 */
export function useVigiaMesa(activo: boolean) {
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
    for (const { id, por } of descubiertos(estado)) {
      // Una criatura que los jugadores no ven no se delata por haber visto a nadie
      const quien = instancia(estado, por)?.oculta ? 'Alguien' : nombreCorto(estado, por);
      const entrada = crearEntrada({ autor: quien, quien: QUIEN_DM, tipo: 'mensaje', emote: true, texto: `ve a ${nombreCorto(estado, id)}, que deja de estar a escondidas`, ...(instancia(estado, id)?.oculta ? { para: QUIEN_DM } : {}) });
      hacerMesa({ tipo: 'accion-comun', actorId: id, comun: 'dejarse-ver', entrada });
    }
  }, [estado, activo, hacerMesa, condicionesActor, avisar]);
}
