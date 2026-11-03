// Diálogo de descanso corto o largo, para un personaje o para toda la party. Enseña qué recupera cada uno
// con las reglas de la edición de la party (descanso.ts) y, en uno corto, deja elegir cuántos dados de golpe
// gasta cada personaje. Se abre desde la ficha, la hoguera de la barra de retratos y la despensa.

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { dadosGolpeDe, MIN_POR_DADO, prepararDescanso, type Caras, type Descanso, type GastoDados } from '../domain/descanso';
import { edicionDe, nombreEdicion } from '../domain/ediciones';
import { usa } from '../domain/herramientas';
import { hoja } from '../domain/hoja';
import { primerNombre, SACIEDAD_DESCANSO_LARGO } from '../domain/reglas';
import { useCofre, type ResultadoDescanso } from '../store/cofre';
import { useAvisar } from './avisos';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import { BarraVida } from './Vida';

type Abrir = (opciones?: { tipo?: Descanso; ids?: string[] }) => void;

const Ctx = createContext<Abrir>(() => {});

/** Abre el diálogo de descanso; sin `ids`, para toda la party. */
export const useDescanso = () => useContext(Ctx);

/** Hoguera (llama sobre dos troncos cruzados): descansar. */
export const HOGUERA = 'M256 24c30 68 116 112 116 222 0 66-52 114-116 114s-116-48-116-114c0-60 36-96 58-126 6 40 20 62 38 72-6-64 4-120 20-168zm6 146c-14 44-52 66-52 114 0 30 22 50 48 50s46-20 46-48c0-42-30-66-42-116zM104.8 378.5l312 70-9.6 43-312-70zM416.8 421.5l-312 70-9.6-43 312-70z';

export function DescansoProvider({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState<{ tipo: Descanso; ids?: string[] } | null>(null);
  const abrir = useCallback<Abrir>((o = {}) => setAbierto({ tipo: o.tipo ?? 'corto', ids: o.ids }), []);
  const cerrar = useCallback(() => setAbierto(null), []);
  return (
    <Ctx.Provider value={abrir}>
      {children}
      {abierto && <DialogoDescanso inicial={abierto} onCerrar={cerrar} />}
    </Ctx.Provider>
  );
}

/** Aviso con lo que ha pasado; con dados de golpe, cuando se paran (antes destriparía el número). */
export function avisarDescanso(avisar: (t: string, error?: boolean) => void, tipo: Descanso, r: ResultadoDescanso, nombre: (id: string) => string) {
  const partes = [
    r.textos.length ? `recuperan ${r.textos.join(', ')}` : '',
    r.terminados.length ? `se acaba ${r.terminados.join(', ')}` : '',
    r.bloqueados.length ? `no descansan ${r.bloqueados.map((b) => `${nombre(b.id)} (${b.motivo})`).join(', ')}` : '',
  ].filter(Boolean);
  const texto = `Descanso ${tipo}${partes.length ? `: ${partes.join(' · ')}` : ''}`;
  const error = !r.hechos.length;
  if (r.tras) void r.tras.then(() => avisar(texto, error));
  else avisar(texto, error);
}

const AYUDA: Record<Descanso, Record<'2014' | '2024', string>> = {
  corto: {
    '2014': 'Una hora de pausa. Cada dado de golpe que gastes cura lo que salga + tu modificador de CON. Vuelven la magia del pacto y lo que se recarga con un descanso corto.',
    '2024': 'Una hora de pausa. Cada dado de golpe que gastes cura lo que salga + tu modificador de CON (al menos 1). Vuelven la magia del pacto y lo que se recarga con un descanso corto.',
  },
  largo: {
    '2014': 'Ocho horas. Todos los PV, la mitad de los dados de golpe (al menos 1), los espacios de conjuro, todos los usos y un nivel de agotamiento menos. Hace falta empezar con 1 PV o más.',
    '2024': 'Ocho horas. Todos los PV y todos los dados de golpe, los espacios de conjuro, todos los usos y un nivel de agotamiento menos. Hace falta empezar con 1 PV o más.',
  },
};

function DialogoDescanso({ inicial, onCerrar }: { inicial: { tipo: Descanso; ids?: string[] }; onCerrar: () => void }) {
  const { estado, descansar, sinPermiso } = useCofre();
  const avisar = useAvisar();
  const [tipo, setTipo] = useState<Descanso>(inicial.tipo);
  const [elegidos, setElegidos] = useState<string[]>(() => inicial.ids ?? estado.personajes.map((p) => p.id));
  const [gastos, setGastos] = useState<Record<string, GastoDados>>({});
  useEscape(onCerrar);

  const edicion = edicionDe(estado);
  const hambre = usa(estado, 'hambre');
  const nombre = (id: string) => primerNombre(estado.personajes.find((p) => p.id === id)?.nombre ?? '');
  // Vista previa sin gastar dados: los números al azar salen al confirmar
  const vista = useMemo(() => prepararDescanso(estado, elegidos, tipo, {}, () => 0.5, () => 1), [estado, elegidos, tipo]);
  const personajes = inicial.ids ? estado.personajes.filter((p) => inicial.ids!.includes(p.id)) : estado.personajes;

  const cambiarGasto = (id: string, caras: Caras, n: number) =>
    setGastos((g) => ({ ...g, [id]: { ...g[id], [caras]: n } }));
  const alternar = (id: string) => setElegidos((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  const confirmar = () => {
    if (!elegidos.length) return;
    const r = descansar(elegidos, tipo, tipo === 'corto' ? gastos : {});
    avisarDescanso(avisar, tipo, r, nombre);
    onCerrar();
  };

  return (
    <>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="desc-t" className="panel dialogo desc-dialogo">
        <Esquinas />
        <header>
          <h2 id="desc-t">Descansar</h2>
          <div className="desc-tipos" role="radiogroup" aria-label="Tipo de descanso">
            {(['corto', 'largo'] as const).map((t) => (
              <button key={t} type="button" role="radio" aria-checked={tipo === t} className={`chip ${tipo === t ? 'on' : ''}`} onClick={() => setTipo(t)}>
                <Icono d={HOGUERA} size={14} />Descanso {t}
                {hambre && <small> · −{t === 'largo' ? SACIEDAD_DESCANSO_LARGO : 1} saciedad</small>}
              </button>
            ))}
          </div>
        </header>
        <p className="desc-ayuda">{AYUDA[tipo][edicion]} <span className="desc-ed">{nombreEdicion(edicion)}</span></p>

        <ul className="desc-lista">
          {personajes.map((p) => {
            const h = hoja(estado, p);
            const max = h.pvMax.total;
            const dentro = elegidos.includes(p.id);
            const bloqueo = vista.bloqueados.find((b) => b.id === p.id);
            const lineas = vista.textos.filter((t) => t.startsWith(`${primerNombre(p.nombre)}:`)).map((t) => t.slice(t.indexOf(':') + 2));
            const propio = !sinPermiso({ personajeId: p.id });
            const gasto = gastos[p.id] ?? {};
            const min = MIN_POR_DADO[edicion];
            const media = dadosGolpeDe(p).reduce((s, g) => s + (gasto[g.caras] ?? 0) * Math.max(min, (g.caras + 1) / 2 + h.mod.con), 0);
            return (
              <li key={p.id} className={`desc-fila ${dentro ? '' : 'fuera'} ${bloqueo ? 'bloqueada' : ''}`}>
                <label className="desc-quien">
                  <input type="checkbox" checked={dentro} onChange={() => alternar(p.id)} aria-label={`${p.nombre} descansa`} />
                  <span className="desc-color" style={{ background: p.color }} />
                  <span className="desc-nombre">{primerNombre(p.nombre)}</span>
                </label>
                <div className="desc-pv">
                  <BarraVida actual={p.pvActual} max={max} temp={p.pvTemporales ?? 0} alto={8} etiqueta={`PV de ${p.nombre}`} />
                  <span><b>{p.pvActual}</b> / {max}</span>
                </div>
                <div className="desc-dados">
                  {dadosGolpeDe(p).map((g) => {
                    const quedan = g.total - g.usados;
                    const n = Math.min(quedan, gasto[g.caras] ?? 0);
                    return (
                      <span key={g.caras} className="desc-dado" title={`Dados de golpe d${g.caras}: quedan ${quedan} de ${g.total}`}>
                        <b>d{g.caras}</b> {quedan}/{g.total}
                        {tipo === 'corto' && dentro && !bloqueo && propio && quedan > 0 && (
                          <span className="desc-paso">
                            <button type="button" className="ibtn" aria-label={`Un d${g.caras} menos`} disabled={n <= 0} onClick={() => cambiarGasto(p.id, g.caras, n - 1)}><Icono d={UI.menos} /></button>
                            <output aria-label={`d${g.caras} que gasta`}>{n}</output>
                            <button type="button" className="ibtn" aria-label={`Gastar un d${g.caras} más`} disabled={n >= quedan} onClick={() => cambiarGasto(p.id, g.caras, n + 1)}><Icono d={UI.mas} /></button>
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
                <div className="desc-resultado">
                  {!dentro ? <span className="vacio">No descansa</span>
                    : bloqueo ? <span className="mal">No puede: {bloqueo.motivo}</span>
                    : (
                      <>
                        {tipo === 'corto' && media > 0 && <span className="bien">≈ +{Math.round(media)} PV</span>}
                        {lineas.map((l) => <span key={l}>{l}</span>)}
                        {!lineas.length && !(tipo === 'corto' && media > 0) && <span className="vacio">Nada que recuperar</span>}
                      </>
                    )}
                </div>
              </li>
            );
          })}
        </ul>

        {(vista.recarga.objetos.length > 0 || vista.terminados.length > 0) && (
          <div className="desc-extra">
            {vista.recarga.objetos.length > 0 && (
              <span><b>Se recargan:</b> {vista.recarga.objetos.map((x) => estado.objetos.find((o) => o.id === x.objetoId)?.nombre).filter(Boolean).join(', ')}</span>
            )}
            {vista.terminados.length > 0 && <span><b>Se acaba:</b> {vista.terminados.join(', ')}</span>}
          </div>
        )}

        <div className="acciones">
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!vista.hechos.length} onClick={confirmar}>
            <Icono d={HOGUERA} size={15} />Descanso {tipo}
          </button>
        </div>
      </section>
    </>
  );
}
