// El reloj de la campaña (reloj.ts) bajo el nombre de la campaña: «Día 3 · 14:20» o, con calendario (calendario.ts,
// A4.4), «3 de Mirtul de 1492 DR · 14:20». Lo ven todos; el DM lo pulsa para ponerlo en una fecha y una hora, para
// hacer pasar el tiempo (que también gasta las duraciones de los efectos) o para elegir el calendario.

import { useState } from 'react';
import {
  calendarioParaHoy, conMeses, diaDeFecha, fechaDeDia, leerMeses, mesesDe, mesesDelAnyo, textoDeMeses, textoReloj, TIPOS_CALENDARIO,
  conInicio, type Fecha,
} from '../domain/calendario';
import { leerReloj, segundosDe } from '../domain/reloj';
import type { Calendario } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { Esquinas } from './piezas';

const FRANJA = { madrugada: 'De madrugada', mañana: 'Por la mañana', tarde: 'Por la tarde', noche: 'De noche' } as const;

/** `sinTitulo`: sin el letrero del navegador (en la tira de la Mesa ya lleva el suyo). */
export function Reloj({ sinTitulo = false }: { sinTitulo?: boolean } = {}) {
  const { estado, rol } = useCofre();
  const [abierto, setAbierto] = useState(false);
  const s = segundosDe(estado);
  const r = leerReloj(s);
  const esDm = rol?.tipo === 'dm';
  return (
    <>
      <button type="button" className={`marca-reloj ${r.franja}`} disabled={!esDm} title={sinTitulo ? undefined : `${FRANJA[r.franja]}${esDm ? ' · clic: cambiar la fecha, la hora o el calendario' : ''}`}
        onClick={() => setAbierto(true)}>
        {textoReloj(estado.party.calendario, s)}
      </button>
      {abierto && <DialogoReloj onCerrar={() => setAbierto(false)} />}
    </>
  );
}

const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Math.floor(Number(v)) || min));

function DialogoReloj({ onCerrar }: { onCerrar: () => void }) {
  const { estado, pasarTiempo } = useCofre();
  const avisar = useAvisar();
  useEscape(onCerrar);
  const r = leerReloj(segundosDe(estado));
  const cal = estado.party.calendario;
  const [ver, setVer] = useState(false);
  const pasar = (s: number, texto: string) => {
    const fin = pasarTiempo(s);
    avisar(`Pasa${texto}${fin.length ? ` · se acaba ${fin.join(', ')}` : ''}`);
    onCerrar();
  };
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="rl-t" className="panel dialogo rl-dialogo">
        <Esquinas />
        <header><h2 id="rl-t">El reloj de la campaña</h2><p>Avanza solo con los descansos, las rondas de combate y «Pasa el tiempo».</p></header>
        {/* Con otro calendario, los campos vuelven a empezar desde la fecha de hoy */}
        <CamposFecha key={JSON.stringify(cal ?? null)} onCerrar={onCerrar} />
        <div className="rl-pasar">
          <span>Hacer pasar el tiempo (también para los efectos):</span>
          <div className="chips">
            <button type="button" className="chip" onClick={() => pasar(600, 'n 10 minutos')}>10 min</button>
            <button type="button" className="chip" onClick={() => pasar(3600, ' 1 hora')}>1 hora</button>
            <button type="button" className="chip" onClick={() => pasar(4 * 3600, 'n 4 horas')}>4 horas</button>
            <button type="button" className="chip" onClick={() => pasar(24 * 3600, ' un día')}>1 día</button>
          </div>
        </div>
        {ver ? <EditorCalendario diaHoy={r.dia} onListo={() => setVer(false)} /> : (
          <button type="button" className="rl-ver-cal" onClick={() => setVer(true)}>
            Calendario: <b>{TIPOS_CALENDARIO.find((t) => t.id === (cal?.tipo ?? 'dias'))?.nombre}</b> · cambiarlo
          </button>
        )}
        <div className="acciones"><button type="button" className="btn sec" onClick={onCerrar}>Cerrar</button></div>
      </section>
    </Capa>
  );
}

/** Poner el reloj en una fecha (o un día, sin calendario) y una hora. */
function CamposFecha({ onCerrar }: { onCerrar: () => void }) {
  const { estado, fijarReloj, cambiarCalendario } = useCofre();
  const avisar = useAvisar();
  const r = leerReloj(segundosDe(estado));
  const cal = estado.party.calendario;
  const meses = !!cal && conMeses(cal);
  const hoy = cal && meses ? fechaDeDia(cal, r.dia) : null;
  const [dia, setDia] = useState(hoy?.dia ?? r.dia);
  const [mes, setMes] = useState(hoy?.mes ?? 0);
  const [anyo, setAnyo] = useState(hoy?.anyo ?? 1);
  const [hora, setHora] = useState(r.hora);
  const [minuto, setMinuto] = useState(r.minuto);
  const ponerlo = () => {
    if (!cal || !meses) { if (!fijarReloj(dia, hora, minuto)) onCerrar(); return; }
    const f: Fecha = { anyo, mes, dia };
    const n = diaDeFecha(cal, f);
    if (n === null) { avisar('Esa fecha no existe en el calendario', true); return; }
    // Antes del día 1 de la campaña: esa fecha pasa a ser el día 1
    if (n < 1) {
      const nuevo = conInicio(cal, f);
      if (!nuevo || cambiarCalendario(nuevo)) return;
      if (!fijarReloj(1, hora, minuto)) onCerrar();
      return;
    }
    if (!fijarReloj(n, hora, minuto)) onCerrar();
  };
  const delAnyo = cal && meses ? mesesDelAnyo(cal, anyo) : [];
  const maxDia = delAnyo[mes]?.dias ?? 99999;
  return (
    <div className="rl-campos">
      {cal && meses ? (
        <>
          <label><span>Día</span><input type="number" min={1} max={maxDia} value={dia} onChange={(e) => setDia(num(e.target.value, 1, maxDia))} /></label>
          <label className="rl-mes"><span>Mes</span>
            <select value={mes} onChange={(e) => { const m = Number(e.target.value); setMes(m); setDia((d) => Math.min(d, delAnyo[m]?.dias ?? d)); }}>
              {delAnyo.map((m, i) => <option key={`${m.nombre}-${i}`} value={i}>{m.nombre}</option>)}
            </select>
          </label>
          <label><span>Año</span><input type="number" value={anyo} onChange={(e) => {
            const y = Math.floor(Number(e.target.value)) || 0;
            // El mismo mes por su nombre: los años bisiestos (Encuentro de Escudos en Harptos) cambian las posiciones
            const nuevos = mesesDelAnyo(cal, y);
            const nombre = delAnyo[mes]?.nombre;
            const i = nombre ? nuevos.findIndex((x) => x.nombre === nombre) : -1;
            const m = i >= 0 ? i : Math.min(mes, nuevos.length - 1);
            setAnyo(y); setMes(m); setDia((d) => Math.min(d, nuevos[m]?.dias ?? d));
          }} /></label>
        </>
      ) : (
        <label><span>Día</span><input type="number" min={1} value={dia} onChange={(e) => setDia(num(e.target.value, 1, 99999))} /></label>
      )}
      <label><span>Hora</span><input type="number" min={0} max={23} value={hora} onChange={(e) => setHora(num(e.target.value, 0, 23))} /></label>
      <label><span>Minuto</span><input type="number" min={0} max={59} value={minuto} onChange={(e) => setMinuto(num(e.target.value, 0, 59))} /></label>
      <button type="button" className="btn sec" onClick={ponerlo}>Ponerlo así</button>
    </div>
  );
}

/** Elegir el calendario: el día de hoy pasa a ser el primero del año que se diga (luego se ajusta la fecha arriba). */
function EditorCalendario({ diaHoy, onListo }: { diaHoy: number; onListo: () => void }) {
  const { estado, cambiarCalendario } = useCofre();
  const avisar = useAvisar();
  const actual = estado.party.calendario;
  const [tipo, setTipo] = useState<Calendario['tipo']>(actual?.tipo ?? 'dias');
  const hoy = actual && conMeses(actual) ? fechaDeDia(actual, diaHoy) : null;
  const [anyo, setAnyo] = useState(hoy?.anyo ?? (tipo === 'harptos' ? 1492 : 1));
  const [era, setEra] = useState(actual?.era ?? (actual?.tipo === 'harptos' || !actual ? 'DR' : ''));
  const [texto, setTexto] = useState(actual?.tipo === 'propio' ? textoDeMeses(mesesDe(actual)) : '');
  const [error, setError] = useState<string | null>(null);

  const usar = () => {
    let base: Calendario;
    if (tipo === 'dias') base = { tipo: 'dias' };
    else if (tipo === 'harptos') base = { tipo: 'harptos', ...(era.trim() ? { era: era.trim() } : {}) };
    else {
      const m = leerMeses(texto);
      if (!m.ok) { setError(m.motivo); return; }
      base = { tipo: 'propio', meses: m.meses, ...(era.trim() ? { era: era.trim() } : {}) };
    }
    // Si sigue siendo el mismo calendario, el día de hoy no se mueve de fecha; si no, hoy es el 1 del primer mes
    const mismo = actual && actual.tipo === base.tipo && JSON.stringify(mesesDe(actual)) === JSON.stringify(mesesDe(base));
    const f: Fecha = mismo && hoy ? { ...hoy, anyo } : { anyo, mes: 0, dia: 1 };
    const listo = base.tipo === 'dias' ? base : calendarioParaHoy(base, diaHoy, f);
    if (!listo) { setError('Esa fecha no existe en ese calendario'); return; }
    if (cambiarCalendario(listo)) return;
    avisar('Calendario cambiado');
    onListo();
  };

  return (
    <div className="rl-cal">
      <div className="chips" role="radiogroup" aria-label="Calendario">
        {TIPOS_CALENDARIO.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} className={`chip ${tipo === t.id ? 'on' : ''}`}
            onClick={() => { setTipo(t.id); setError(null); if (t.id === 'harptos' && !hoy) { setAnyo(1492); setEra('DR'); } }}>{t.nombre}</button>
        ))}
      </div>
      <small>{TIPOS_CALENDARIO.find((t) => t.id === tipo)?.texto}</small>
      {tipo === 'propio' && (
        <label className="rl-meses"><span>Meses, uno por línea, con sus días («Germinal 30»; los de 1 día son festivos)</span>
          <textarea value={texto} placeholder={'Despertar 30\nSiembra 30\nFiesta del Sol 1\nCosecha 30'} onChange={(e) => { setTexto(e.target.value); setError(null); }} />
        </label>
      )}
      {tipo !== 'dias' && (
        <div className="rl-campos">
          <label><span>Año</span><input type="number" value={anyo} onChange={(e) => setAnyo(Math.floor(Number(e.target.value)) || 0)} /></label>
          <label><span>Era</span><input type="text" maxLength={12} value={era} placeholder="DR" onChange={(e) => setEra(e.target.value)} /></label>
        </div>
      )}
      {error && <span className="ed-error" role="alert">{error}</span>}
      <div className="rl-cal-acc">
        <button type="button" className="btn sec" onClick={onListo}>Cancelar</button>
        <button type="button" className="btn pri" onClick={usar}>Usar este calendario</button>
      </div>
    </div>
  );
}
