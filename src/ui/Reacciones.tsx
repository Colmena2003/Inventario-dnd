// Las reacciones que ofrece una tarjeta del registro (reacciones.ts, A2.9): al ser atacado o al recibir daño, a quien
// tiene una reacción del catálogo disponible le sale su botón. Solo lo ven su jugador y el DM.

import { primerNombre } from '../domain/reglas';
import { reaccionesDe, type Disparo } from '../domain/reacciones';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { IconoAccion } from './IconoAccion';

export function Reacciones({ ids, disparo }: { ids: string[]; disparo: Disparo }) {
  const { estado, rol, usarReaccion } = useCofre();
  const avisar = useAvisar();
  const puede = (id: string) => rol?.tipo === 'dm' || (rol?.tipo === 'jugador' && rol.personajeId === id);
  const filas = ids.filter(puede).flatMap((id) => reaccionesDe(estado, id, disparo).map((r) => ({ id, r })));
  if (!filas.length) return null;
  return (
    <div className="tj-reacciones">
      {filas.map(({ id, r }) => {
        const p = estado.personajes.find((x) => x.id === id)!;
        return (
          <button key={`${id}:${r.habilidad.id}`} type="button" className="apl-btn tj-reaccion" title={r.def.texto}
            onClick={() => { if (!usarReaccion(id, r.habilidad.id)) avisar(`${primerNombre(p.nombre)} usa ${r.habilidad.nombre}`); }}>
            <IconoAccion tipo="reaccion" tam={15} />{ids.length > 1 || rol?.tipo === 'dm' ? `${primerNombre(p.nombre)}: ` : ''}{r.habilidad.nombre}
          </button>
        );
      })}
    </div>
  );
}
