// Diálogo para usar un rasgo que la app sabe resolver (domain/rasgosAuto.ts): se elige a quién y, si gasta de una
// reserva como Imposición de manos, cuántos puntos. Sale con lo más probable ya puesto: el más herido de la party y
// lo que le falta. Al confirmar, se gasta, se cura o se aplica el efecto y queda la tarjeta en el registro.

import { useEffect, useState, type CSSProperties } from 'react';
import { condicionDe } from '../domain/condiciones';
import { hoja } from '../domain/hoja';
import { prepararRasgo, quedanDe, type RecetaRasgo } from '../domain/rasgosAuto';
import { primerNombre } from '../domain/reglas';
import type { Estado, HabilidadPj, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useChat } from './chatCtx';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { CosteConIcono } from './IconoAccion';
import { Esquinas, Icono, iniciales } from './piezas';

const faltaDe = (e: Estado, p: Personaje) => Math.max(0, hoja(e, p).pvMax.total - p.pvActual);

/** Quien más lo necesita: el de menos vida en proporción; si nadie está herido, quien lo usa. */
function masHerido(e: Estado, p: Personaje): string {
  const heridos = e.personajes.filter((q) => faltaDe(e, q) > 0);
  if (!heridos.length) return p.id;
  const parte = (q: Personaje) => q.pvActual / hoja(e, q).pvMax.total;
  return heridos.reduce((a, b) => (parte(b) < parte(a) ? b : a)).id;
}

export function DialogoRasgo({ p, h, receta, onCerrar }: { p: Personaje; h: HabilidadPj; receta: RecetaRasgo; onCerrar: () => void }) {
  const { estado, usarRasgo } = useCofre();
  const avisar = useAvisar();
  const chat = useChat();
  useEscape(onCerrar);

  const [objetivoId, setObjetivoId] = useState(() => (receta.objetivos === 'yo' ? p.id : masHerido(estado, p)));
  const objetivo = estado.personajes.find((q) => q.id === objetivoId) ?? p;
  const quedan = quedanDe(h, receta);
  const falta = faltaDe(estado, objetivo);
  const [puntos, setPuntos] = useState(0);
  const [veneno, setVeneno] = useState(false);
  const envenenado = objetivo.condiciones.some((c) => condicionDe(c) === 'envenenado');
  const quitaVeneno = veneno && envenenado && receta.costeVeneno != null;
  const libres = Math.max(0, (quedan ?? 0) - (quitaVeneno ? receta.costeVeneno! : 0));

  // Al cambiar de objetivo, se propone justo lo que le falta (sin pasarse de la reserva)
  useEffect(() => {
    if (receta.reserva) setPuntos(Math.min(falta, libres));
    // Solo al elegir objetivo o el veneno: después manda lo que escriba el jugador
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objetivoId, quitaVeneno]);

  const eleccion = { personajeId: p.id, habilidadId: h.id, objetivoId: objetivo.id, ...(receta.reserva ? { puntos } : {}), ...(quitaVeneno ? { quitarVeneno: true } : {}) };
  const prueba = prepararRasgo(estado, eleccion);
  const motivo = prueba.ok ? null : prueba.motivo;

  const usar = () => {
    const r = usarRasgo(eleccion);
    if (!r.ok) { avisar(r.motivo, true); return; }
    if (!chat.abierto) chat.abrir('registro');
    avisar(r.texto);
    onCerrar();
  };

  const estadoPv = (q: Personaje) => { const hq = hoja(estado, q); return `${hq.pvActual}/${hq.pvMax.total} PV`; };
  const paso = (d: number) => setPuntos((n) => Math.max(0, Math.min(libres, n + d)));
  const maximo = h.usosMax ?? receta.usos?.max;

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="rz-t" className="panel lz">
        <Esquinas />
        <header className="lz-cab">
          <span className="lz-ic" aria-hidden="true">{h.iconoUrl ? <img src={h.iconoUrl} alt="" /> : <Icono d={UI.estrella} size={26} />}</span>
          <div>
            <h2 id="rz-t">{h.nombre}</h2>
            <small>{h.coste ? <CosteConIcono coste={h.coste} /> : 'Rasgo'}{quedan != null && ` · quedan ${quedan}${maximo ? ` de ${maximo}` : ''}`}</small>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        <ul className="lz-hace"><li>{receta.lema}</li></ul>

        <div className="lz-bloque">
          <h3>{receta.objetivos === 'yo' ? 'Objetivo' : 'A quién'}</h3>
          {receta.objetivos === 'yo' ? <p>{primerNombre(p.nombre)}: solo sobre sí.</p> : (
            <div className="lz-pjs" role="radiogroup" aria-label="Personajes">
              {estado.personajes.map((q) => (
                <button
                  key={q.id} type="button" role="radio" aria-checked={q.id === objetivo.id} className={q.id === objetivo.id ? 'on' : ''}
                  style={{ '--c': q.color } as CSSProperties} onClick={() => setObjetivoId(q.id)} title={estadoPv(q)}
                >
                  <span className="lz-retrato">{q.imagenUrl ? <img src={q.imagenUrl} alt="" /> : iniciales(q.nombre)}</span>
                  <b>{primerNombre(q.nombre)}</b>
                  <small>{estadoPv(q)}</small>
                </button>
              ))}
            </div>
          )}
        </div>

        {receta.reserva && (
          <div className="lz-bloque">
            <h3>Puntos que gasta</h3>
            <div className="rz-puntos">
              <button type="button" className="ibtn" aria-label="Un punto menos" disabled={puntos <= 0} onClick={() => paso(-1)}><Icono d={UI.menos} /></button>
              <input
                type="number" min={0} max={libres} inputMode="numeric" aria-label="Puntos" value={puntos}
                onChange={(e) => setPuntos(Math.max(0, Math.min(libres, Math.floor(Number(e.target.value) || 0))))}
              />
              <button type="button" className="ibtn" aria-label="Un punto más" disabled={puntos >= libres} onClick={() => paso(1)}><Icono d={UI.mas} /></button>
              <button type="button" className="chip" disabled={!falta || !libres} onClick={() => setPuntos(Math.min(falta, libres))}>Lo que le falta ({falta})</button>
            </div>
            {receta.costeVeneno != null && envenenado && (
              <label className="rz-veneno">
                <input type="checkbox" checked={veneno} onChange={(e) => setVeneno(e.target.checked)} />
                Quitarle Envenenado ({receta.costeVeneno} puntos)
              </label>
            )}
          </div>
        )}

        <footer className="ed-pie">
          {motivo && <span className="lz-falta" role="status">{motivo}</span>}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!!motivo} onClick={usar}><Icono d={UI.rayo} size={15} />Usar</button>
        </footer>
      </section>
    </Capa>
  );
}
