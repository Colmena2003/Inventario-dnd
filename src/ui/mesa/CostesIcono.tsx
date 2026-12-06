// Los costes de un icono de la barra de mano (domain/costesBarra.ts): una marca pequeña por cada uno, abajo a la
// izquierda del icono, con los iconos de BG3 de toda la app (IconoAccion.tsx): acción, el círculo verde; acción
// adicional, el triángulo naranja; reacción, la estrella violeta. La que no se puede pagar este turno sale apagada (y el
// icono entero se oscurece, en la barra).

import type { CosteBarra } from '../../domain/costesBarra';
import type { RecursoTurno } from '../../domain/economia';
import { ACCIONES } from '../IconoAccion';

const NOMBRE: Record<RecursoTurno, string> = { accion: 'acción', adicional: 'acción adicional', reaccion: 'reacción' };
const SRC = Object.fromEntries(ACCIONES.map((a) => [a.id, a.src])) as Record<RecursoTurno, string>;

/** «Cuesta una acción (no te queda)»: para la pista del icono. */
export function textoCostes(costes: CosteBarra[]): string {
  if (!costes.length) return '';
  const partes = costes.map((c) => `${NOMBRE[c.tipo]}${c.falta ? ' (no te queda)' : ''}`);
  return `Cuesta ${partes.join(' y ')}`;
}

export function CostesIcono({ costes }: { costes: CosteBarra[] }) {
  if (!costes.length) return null;
  return (
    <span className="bm-costes" aria-hidden="true">
      {costes.map((c, i) => <img key={i} src={SRC[c.tipo]} alt="" draggable={false} className={c.falta ? 'falta' : ''} />)}
    </span>
  );
}
