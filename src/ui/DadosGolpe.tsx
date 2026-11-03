// Dados de golpe en la ficha: un rombo por dado, agrupados por tipo. Clic en uno lleno lo gasta; en uno
// vacío, lo devuelve. Los descansos los gastan (el corto) y los recuperan (el largo) solos (descanso.ts).

import { dadosGolpeDe } from '../domain/descanso';
import type { Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';

export function DadosGolpe({ p, avisar }: { p: Personaje; avisar: (texto: string, error?: boolean) => void }) {
  const { gastarDadoGolpe } = useCofre();
  const grupos = dadosGolpeDe(p);
  if (!grupos.length) return null;
  return (
    <div className="ficha-bloque dg-bloque">
      <h3 className="titulo-sec">Dados de golpe</h3>
      <div className="esp-lista">
        {grupos.map((g) => {
          const quedan = g.total - g.usados;
          return (
            <div className="esp-fila" key={g.caras}>
              <span className="esp-nivel">d{g.caras}</span>
              <span className="esp-rombos" role="group" aria-label={`Dados de golpe d${g.caras}: quedan ${quedan} de ${g.total}`}>
                {Array.from({ length: g.total }, (_, i) => {
                  const lleno = i < quedan;
                  return (
                    <button
                      key={i} type="button" className={`esp-rombo dg-rombo ${lleno ? 'lleno' : ''}`}
                      aria-label={lleno ? `Gastar un d${g.caras}` : `Recuperar un d${g.caras}`}
                      onClick={() => { const m = gastarDadoGolpe(p.id, g.caras, lleno ? 1 : -1); if (m) avisar(m, true); }}
                    />
                  );
                })}
              </span>
              <span className="esp-quedan">{quedan}/{g.total}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
