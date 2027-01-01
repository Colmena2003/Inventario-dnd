// Dados de golpe en la ficha: un rombo por dado, agrupados por tipo. Clic en uno lleno lo gasta; en uno
// vacío, lo devuelve. Los descansos los gastan (el corto) y los recuperan (el largo) solos (descanso.ts).

import { dadosGolpeDe } from '../domain/descanso';
import type { Personaje } from '../domain/tipos';
import { motivoSinPermiso } from '../domain/roles';
import { useCofre } from '../store/cofre';

export function DadosGolpe({ p, avisar }: { p: Personaje; avisar: (texto: string, error?: boolean) => void }) {
  const { estado, rol, gastarDadoGolpe } = useCofre();
  const mira = !!motivoSinPermiso(estado, rol, { personajeId: p.id });
  const grupos = dadosGolpeDe(p);
  if (!grupos.length) return null;
  return (
    <div className="fx-seccion">
      <h3 className="fx-titulo">Dados de golpe</h3>
      {grupos.map((g) => {
        const quedan = g.total - g.usados;
        return (
          <div className="fx-dg" key={g.caras}>
            <span className="fx-dg-tipo">d{g.caras}:</span>
            <span className="fx-rombos" role="group" aria-label={`Dados de golpe d${g.caras}: quedan ${quedan} de ${g.total}`}>
              {Array.from({ length: g.total }, (_, i) => {
                const lleno = i < quedan;
                return (
                  <button
                    key={i} type="button" disabled={mira} className={`fx-rombo ${lleno ? 'lleno' : ''}`}
                    aria-label={lleno ? `Gastar un d${g.caras}` : `Recuperar un d${g.caras}`}
                    title={lleno ? 'Gastar dado de golpe' : 'Recuperar dado'}
                    onClick={() => { const m = gastarDadoGolpe(p.id, g.caras, lleno ? 1 : -1); if (m) avisar(m, true); }}
                  />
                );
              })}
            </span>
            <span className="fx-dg-quedan"><b>{quedan}</b> / {g.total} <small>(disp.)</small></span>
          </div>
        );
      })}
    </div>
  );
}
