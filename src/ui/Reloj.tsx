// El reloj de la campaña (reloj.ts) bajo el nombre de la campaña: «Día 3 · 14:20». Lo ven todos; el DM lo pulsa para
// ponerlo en un día y una hora o para hacer pasar el tiempo (que también gasta las duraciones de los efectos).

import { useState } from 'react';
import { leerReloj, segundosDe } from '../domain/reloj';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { Esquinas } from './piezas';

const FRANJA = { madrugada: 'De madrugada', mañana: 'Por la mañana', tarde: 'Por la tarde', noche: 'De noche' } as const;

export function Reloj() {
  const { estado, rol } = useCofre();
  const [abierto, setAbierto] = useState(false);
  const r = leerReloj(segundosDe(estado));
  const esDm = rol?.tipo === 'dm';
  return (
    <>
      <button type="button" className={`marca-reloj ${r.franja}`} disabled={!esDm} title={`${FRANJA[r.franja]}${esDm ? ' · clic: cambiar el día y la hora' : ''}`}
        onClick={() => setAbierto(true)}>
        {r.texto}
      </button>
      {abierto && <DialogoReloj onCerrar={() => setAbierto(false)} />}
    </>
  );
}

function DialogoReloj({ onCerrar }: { onCerrar: () => void }) {
  const { estado, fijarReloj, pasarTiempo } = useCofre();
  const avisar = useAvisar();
  useEscape(onCerrar);
  const r = leerReloj(segundosDe(estado));
  const [dia, setDia] = useState(r.dia);
  const [hora, setHora] = useState(r.hora);
  const [minuto, setMinuto] = useState(r.minuto);
  const pasar = (s: number, texto: string) => {
    const fin = pasarTiempo(s);
    avisar(`Pasa${texto}${fin.length ? ` · se acaba ${fin.join(', ')}` : ''}`);
    onCerrar();
  };
  const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Math.floor(Number(v)) || min));
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="rl-t" className="panel dialogo rl-dialogo">
        <Esquinas />
        <header><h2 id="rl-t">El reloj de la campaña</h2><p>Avanza solo con los descansos, las rondas de combate y «Pasa el tiempo».</p></header>
        <div className="rl-campos">
          <label><span>Día</span><input type="number" min={1} value={dia} onChange={(e) => setDia(num(e.target.value, 1, 99999))} /></label>
          <label><span>Hora</span><input type="number" min={0} max={23} value={hora} onChange={(e) => setHora(num(e.target.value, 0, 23))} /></label>
          <label><span>Minuto</span><input type="number" min={0} max={59} value={minuto} onChange={(e) => setMinuto(num(e.target.value, 0, 59))} /></label>
          <button type="button" className="btn sec" onClick={() => { if (!fijarReloj(dia, hora, minuto)) onCerrar(); }}>Ponerlo así</button>
        </div>
        <div className="rl-pasar">
          <span>Hacer pasar el tiempo (también para los efectos):</span>
          <div className="chips">
            <button type="button" className="chip" onClick={() => pasar(600, 'n 10 minutos')}>10 min</button>
            <button type="button" className="chip" onClick={() => pasar(3600, ' 1 hora')}>1 hora</button>
            <button type="button" className="chip" onClick={() => pasar(4 * 3600, 'n 4 horas')}>4 horas</button>
            <button type="button" className="chip" onClick={() => pasar(24 * 3600, ' un día')}>1 día</button>
          </div>
        </div>
        <div className="acciones"><button type="button" className="btn sec" onClick={onCerrar}>Cerrar</button></div>
      </section>
    </Capa>
  );
}
