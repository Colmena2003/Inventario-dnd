// Los costes de un icono de la barra de mano (domain/costesBarra.ts): una marca pequeña por cada uno, abajo a la
// izquierda del icono. Acción, un círculo verde; acción adicional, un triángulo naranja; reacción, un rombo violeta.
// La que no se puede pagar este turno sale apagada (y el icono entero se oscurece, en la barra).

import type { CosteBarra } from '../../domain/costesBarra';
import type { RecursoTurno } from '../../domain/economia';

const FORMA: Record<RecursoTurno, { d: string; color: string; nombre: string }> = {
  accion: { d: 'M6 1a5 5 0 1 0 0 10A5 5 0 1 0 6 1z', color: '#6fbf4f', nombre: 'acción' },
  adicional: { d: 'M6 1 11 10.5H1z', color: '#e69a35', nombre: 'acción adicional' },
  reaccion: { d: 'M6 .5 11.5 6 6 11.5 .5 6z', color: '#b57be0', nombre: 'reacción' },
};

/** «Cuesta una acción (no te queda)»: para la pista del icono. */
export function textoCostes(costes: CosteBarra[]): string {
  if (!costes.length) return '';
  const partes = costes.map((c) => `${FORMA[c.tipo].nombre}${c.falta ? ' (no te queda)' : ''}`);
  return `Cuesta ${partes.join(' y ')}`;
}

export function CostesIcono({ costes }: { costes: CosteBarra[] }) {
  if (!costes.length) return null;
  return (
    <span className="bm-costes" aria-hidden="true">
      {costes.map((c, i) => (
        <svg key={i} viewBox="0 0 12 12" className={c.falta ? 'falta' : ''}>
          <path d={FORMA[c.tipo].d} fill={FORMA[c.tipo].color} stroke="#0b0907" strokeWidth="1.2" />
        </svg>
      ))}
    </span>
  );
}
