// La ventana para elegir los conjuros que da una dote, una raza o un rasgo: una tabla con lo que hace falta para decidir (icono y
// nombre, nivel, lanzamiento, alcance, duración y qué hace) y, a un lado, el texto entero del que se mira. Solo salen los que
// valen para ese hueco; el que ya se tiene por otro lado se avisa.

import { useMemo, useState } from 'react';
import type { EntradaConjuro } from '../../domain/compendio';
import { sinAcentos as normal } from '../../domain/texto';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { Esquinas, Icono } from '../piezas';
import { TextoRasgo } from '../TablasRasgo';
import type { Pieza } from './Selector';
import { nivelTexto } from './piezasConjuros';

export type MarcaConjuro = Pick<Pieza, 'bloqueado' | 'aviso' | 'extra'>;

/** El icono de un conjuro; si no lo tiene o no se puede cargar, su inicial. El nombre va siempre al lado. */
export function IconoConjuro({ s }: { s: Pick<EntradaConjuro, 'nombre' | 'iconoUrl'> }) {
  const [fallo, setFallo] = useState(false);
  return s.iconoUrl && !fallo ? <img src={s.iconoUrl} alt="" loading="lazy" onError={() => setFallo(true)} /> : <span className="cw-carta-ic" aria-hidden>{s.nombre.charAt(0)}</span>;
}

const resumen = (t: string, n = 62) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')}…` : s; };

/** Qué hace, en dos palabras: si ataca o qué salvación pide, y el daño o la cura que lleva. */
function queHace(s: EntradaConjuro): string {
  const dado = s.tiradas?.find((t) => t.tipo !== 'ataque');
  return [
    s.tiradas?.some((t) => t.tipo === 'ataque') && 'Ataque', s.salvacion && `Salv. ${s.salvacion.car.toUpperCase()}`,
    dado && `${dado.formula}${dado.etiqueta ? ` ${dado.etiqueta}` : ''}`,
  ].filter(Boolean).join(' · ');
}

export function VentanaConjuros({ titulo, origen, nota, opciones, elegidos, max, marca, onCambio, onCerrar }: {
  titulo: string; origen: string;
  /** Cómo se lanzan los que se eligen aquí: «1/descanso largo sin espacio · con Sabiduría». */
  nota?: string;
  opciones: EntradaConjuro[]; elegidos: string[]; max: number; marca?: (s: EntradaConjuro) => MarcaConjuro; onCambio: (ids: string[]) => void; onCerrar: () => void;
}) {
  const [texto, setTexto] = useState('');
  const [escuela, setEscuela] = useState('');
  const [nivel, setNivel] = useState<number | null>(null);
  const [mirando, setMirando] = useState<string | null>(elegidos[0] ?? opciones[0]?.id ?? null);
  useEscape(onCerrar);
  const escuelas = useMemo(() => [...new Set(opciones.map((s) => s.conjuro.escuela).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'es')), [opciones]);
  const niveles = useMemo(() => [...new Set(opciones.map((s) => s.conjuro.nivel))].sort((a, b) => a - b), [opciones]);
  const q = normal(texto.trim());
  const visibles = opciones.filter((s) => (!q || normal(s.nombre).includes(q)) && (!escuela || s.conjuro.escuela === escuela) && (nivel === null || s.conjuro.nivel === nivel))
    .sort((a, b) => a.conjuro.nivel - b.conjuro.nivel || a.nombre.localeCompare(b.nombre, 'es'));
  const visto = opciones.find((s) => s.id === mirando), suya = visto && marca?.(visto);
  const lleno = max > 1 && elegidos.length >= max;
  const cerrado = (s: EntradaConjuro) => !elegidos.includes(s.id) && (lleno || !!marca?.(s).bloqueado);
  const alternar = (s: EntradaConjuro) => {
    setMirando(s.id);
    if (elegidos.includes(s.id)) onCambio(elegidos.filter((x) => x !== s.id));
    else if (cerrado(s)) return;
    else onCambio(max === 1 ? [s.id] : [...elegidos, s.id]);
  };
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="cw-otv-t" className="panel dialogo co cw-otv">
        <Esquinas />
        <header className="co-cab">
          <div>
            <span className="cp-eyebrow">{origen}</span>
            <h2 id="cw-otv-t">{titulo}</h2>
            {nota && <p className="cw-otv-nota">{nota}</p>}
          </div>
          <div className="co-sel">
            <span className={`co-sel-cuenta ${elegidos.length === max ? 'ok' : ''}`} role="status">Elegidos <b>{elegidos.length} / {max}</b></span>
            <button type="button" className="cv-elige" onClick={onCerrar}>Listo</button>
          </div>
        </header>
        <div className="co-barra">
          <label className="comp-buscar">
            <span className="sr-only">Buscar conjuro</span>
            <Icono d={UI.lupa} size={18} />
            <input type="search" placeholder={`Buscar entre ${opciones.length}…`} value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
          </label>
          {escuelas.length > 1 && (
            <select value={escuela} aria-label="Escuela de magia" onChange={(e) => setEscuela(e.target.value)}>
              <option value="">Todas las escuelas</option>
              {escuelas.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          )}
          {niveles.length > 1 && (
            <div className="chips" role="group" aria-label="Nivel del conjuro">
              {[null, ...niveles].map((n) => <button key={n ?? 'todos'} type="button" className={`chip ${nivel === n ? 'on' : ''}`} aria-pressed={nivel === n} onClick={() => setNivel(n)}>{n === null ? 'Todos' : nivelTexto(n)}</button>)}
            </div>
          )}
          <span className="co-cuenta">{lleno ? 'Quita uno para cambiarlo' : `${visibles.length} de ${opciones.length}`}</span>
        </div>
        <div className="cw-otv-cuerpo">
          <div className="cw-otv-tabla">
            {!visibles.length ? <p className="cr-vacio">{opciones.length ? 'Ningún conjuro con esos filtros.' : 'Ningún conjuro cumple lo que pide.'}</p> : (
              <table>
                <caption className="sr-only">{titulo}</caption>
                <thead><tr><th scope="col">Conjuro</th><th scope="col">Lanzamiento</th><th scope="col">Alcance</th><th scope="col">Duración</th><th scope="col">Qué hace</th></tr></thead>
                <tbody>
                  {visibles.map((s) => {
                    const on = elegidos.includes(s.id), m = marca?.(s) ?? {}, no = cerrado(s);
                    return (
                      <tr key={s.id} className={`${on ? 'on' : ''} ${mirando === s.id ? 'visto' : ''} ${no ? 'no' : ''}`} onClick={() => alternar(s)}>
                        <th scope="row">
                          <button type="button" aria-pressed={on} aria-disabled={no} onFocus={() => setMirando(s.id)} onClick={(e) => { e.stopPropagation(); alternar(s); }}>
                            <span className="cw-otv-ic"><IconoConjuro s={s} />{on && <i aria-hidden>✓</i>}</span>
                            <span><b>{s.nombre}</b><small>{nivelTexto(s.conjuro.nivel)} · {s.conjuro.escuela ?? '—'}</small>{!on && (m.bloqueado || m.aviso) && <small className="avisa">{m.bloqueado || m.aviso}</small>}</span>
                          </button>
                        </th>
                        <td>{s.coste.split(' · ')[0] || '—'}{s.conjuro.ritual && <small>o ritual</small>}</td>
                        <td>{s.alcance ?? '—'}</td>
                        <td>{s.duracionTexto ?? '—'}{s.conjuro.concentracion && <small>concentración</small>}</td>
                        <td>{queHace(s) || <small>{resumen(s.descripcion)}</small>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          <aside className="cw-otv-detalle" aria-live="polite">
            {visto ? (
              <>
                <header>
                  <IconoConjuro key={visto.id} s={visto} />
                  <div><h3>{visto.nombre}</h3><small>{nivelTexto(visto.conjuro.nivel)} · {visto.conjuro.escuela ?? '—'}{visto.alcance ? ` · ${visto.alcance}` : ''}</small></div>
                </header>
                {(suya?.bloqueado || suya?.aviso) && !elegidos.includes(visto.id) && <p className="se-motivo">{suya.bloqueado || suya.aviso}</p>}
                <TextoRasgo texto={visto.descripcion} />
              </>
            ) : <p className="cr-texto-sub">Pulsa un conjuro para elegirlo y leerlo.</p>}
          </aside>
        </div>
      </section>
    </Capa>
  );
}
