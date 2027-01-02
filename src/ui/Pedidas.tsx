// Tiradas pedidas por el DM (docs/vtt/ANALISIS.md, A3.6). El DM pide una salvación, una prueba o una habilidad a varios
// personajes, con o sin CD, en grupo o solo para él. En el registro sale una tarjeta: cada jugador tira la de su
// personaje con su botón; el DM ve los totales y quién la supera, y puede tirar por cualquiera (las ocultas, siempre
// él). Los jugadores no ven la CD ni si la han superado: eso lo cuenta el DM.

import { useState } from 'react';
import { ABREV_CAR, HABILIDADES } from '../domain/catalogo';
import { QUIEN_DM } from '../domain/dados';
import { concentracionFallada } from '../domain/concentracionFallada';
import { ConcentracionEnEspera } from './ConcentracionFallada';
import { danoPorSalvacion, resultadoPedida, textoQue, type Pedida } from '../domain/pedidas';
import { TIPOS_DANO } from './vidaCombate';
import { primerNombre } from '../domain/reglas';
import { percepcionAlSol } from '../domain/sol';
import { HERRAMIENTAS_CONOCIDAS } from '../domain/herramientasManual';
import { carHerramienta, LADRON, rotuloHerramienta } from '../domain/pruebasHerramienta';
import type { Caracteristica, Habilidad, QueTirada } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { ConLaVista } from './ConLaVista';
import { useEscape } from './Dialogos';
import { Esquinas } from './piezas';
import { EntradaNumero } from './EntradaNumero';

const CARS = Object.keys(ABREV_CAR) as Caracteristica[];
type TipoQue = QueTirada['tipo'];
const HERRAMIENTAS = [...HERRAMIENTAS_CONOCIDAS].sort((a, b) => rotuloHerramienta(a).localeCompare(rotuloHerramienta(b), 'es'));

export function DialogoPedirTirada({ onCerrar }: { onCerrar: () => void }) {
  const { estado, pedirTirada } = useCofre();
  const avisar = useAvisar();
  useEscape(onCerrar);
  const [tipo, setTipo] = useState<TipoQue>('salvacion');
  const [car, setCar] = useState<Caracteristica>('des');
  const [hab, setHab] = useState<Habilidad>('percepcion');
  const [conCd, setConCd] = useState(true);
  const [cd, setCd] = useState(15);
  const [a, setA] = useState<Set<string>>(() => new Set(estado.personajes.map((p) => p.id)));
  const [grupo, setGrupo] = useState(false);
  const [oculta, setOculta] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [herr, setHerr] = useState(LADRON);
  const que: QueTirada = tipo === 'habilidad' ? { tipo, habilidad: hab } : tipo === 'herramienta' ? { tipo, herramienta: herr, car } : { tipo, car };
  // Cada herramienta propone su característica
  const elegirHerramienta = (n: string) => { setHerr(n); setCar(carHerramienta(n)); };
  const conmutar = (id: string) => setA((s) => { const r = new Set(s); if (r.has(id)) r.delete(id); else r.add(id); return r; });

  const pedir = () => {
    const ids = estado.personajes.map((p) => p.id).filter((id) => a.has(id));
    const m = pedirTirada({ que, a: ids, ...(conCd ? { cd } : {}), ...(grupo ? { grupo: true } : {}), ...(oculta ? { oculta: true } : {}), ...(motivo.trim() ? { motivo } : {}) });
    if (m) return;
    avisar(`Pedida: ${textoQue(que)}${conCd ? ` CD ${cd}` : ''}`);
    onCerrar();
  };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="ped-t" className="panel dialogo ped-dialogo">
        <Esquinas />
        <header><h2 id="ped-t">Pedir una tirada</h2><p>A cada jugador le sale en el registro para tirarla con su hoja.</p></header>
        <div className="chips" role="radiogroup" aria-label="Qué tirada">
          {([['salvacion', 'Salvación'], ['prueba', 'Prueba de característica'], ['habilidad', 'Habilidad'], ['herramienta', 'Herramienta']] as [TipoQue, string][]).map(([k, t]) => (
            <button key={k} type="button" role="radio" aria-checked={tipo === k} className={`chip ${tipo === k ? 'on' : ''}`} onClick={() => { setTipo(k); if (k === 'herramienta') setCar(carHerramienta(herr)); }}>{t}</button>
          ))}
        </div>
        <div className="ped-campos">
          {tipo === 'habilidad' ? (
            <select value={hab} aria-label="Habilidad" onChange={(e) => setHab(e.target.value as Habilidad)}>
              {[...HABILIDADES].sort((x, y) => x[1].localeCompare(y[1], 'es')).map(([k, n, c]) => <option key={k} value={k}>{n} ({ABREV_CAR[c]})</option>)}
            </select>
          ) : (
            <>
              {tipo === 'herramienta' && (
                <select value={herr} aria-label="Herramienta" onChange={(e) => elegirHerramienta(e.target.value)}>
                  {HERRAMIENTAS.map((n) => <option key={n} value={n}>{rotuloHerramienta(n)}</option>)}
                </select>
              )}
              <div className="chips" role="radiogroup" aria-label="Característica">
                {CARS.map((k) => <button key={k} type="button" role="radio" aria-checked={car === k} className={`chip ${car === k ? 'on' : ''}`} onClick={() => setCar(k)}>{ABREV_CAR[k]}</button>)}
              </div>
            </>
          )}
          <label className="en-check"><input type="checkbox" checked={conCd} onChange={(e) => setConCd(e.target.checked)} />CD</label>
          {conCd && <EntradaNumero className="ped-cd" min={1} max={40} value={cd} aria-label="CD" onChange={(e) => setCd(Math.max(1, Math.min(40, Math.floor(Number(e.target.value)) || 10)))} />}
        </div>
        <input className="ped-motivo" type="text" maxLength={80} placeholder="Para qué (opcional): trampa de foso, oír la emboscada…" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        <ul className="ped-lista">
          {estado.personajes.map((p) => (
            <li key={p.id}><label className="en-check"><input type="checkbox" checked={a.has(p.id)} onChange={() => conmutar(p.id)} />{p.nombre}</label></li>
          ))}
        </ul>
        <label className="en-check"><input type="checkbox" checked={grupo} disabled={!conCd} onChange={(e) => setGrupo(e.target.checked)} />En grupo: la superan si la supera al menos la mitad</label>
        <label className="en-check"><input type="checkbox" checked={oculta} onChange={(e) => setOculta(e.target.checked)} />Solo para el DM: la tiras tú por ellos y no la ven</label>
        <div className="acciones">
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!a.size} onClick={pedir}>Pedir a {a.size}</button>
        </div>
      </section>
    </Capa>
  );
}

/** Para el DM: el daño de la salvación (un aliento, una trampa), entero a quien falla y la mitad o nada a quien la supera. */
function DanoDeSalvacion({ l }: { l: Pedida }) {
  const { aplicarTirada } = useCofre();
  const avisar = useAvisar();
  const [dano, setDano] = useState('');
  const [tipo, setTipo] = useState('');
  const [alSuperar, setAlSuperar] = useState<'mitad' | 'nada'>('mitad');
  const n = Math.floor(Number(dano));
  const objetivos = n > 0 ? danoPorSalvacion(l, n, alSuperar) : [];
  const aplicar = () => {
    if (!objetivos.length) return;
    // El daño de una trampa o de una criatura: en los récords, a cuenta del DM
    if (!aplicarTirada({ objetivos, de: QUIEN_DM, ...(tipo ? { tipoDano: tipo } : {}) })) avisar(`Daño aplicado a ${objetivos.length} ${objetivos.length === 1 ? 'personaje' : 'personajes'}`);
  };
  return (
    <div className="ped-dano">
      <EntradaNumero min={1} placeholder="Daño" aria-label="Daño" value={dano} onChange={(e) => setDano(e.target.value)} />
      <select aria-label="Tipo de daño" value={tipo} onChange={(e) => setTipo(e.target.value)}>
        {TIPOS_DANO.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select>
      <select aria-label="Si la supera" value={alSuperar} onChange={(e) => setAlSuperar(e.target.value as 'mitad' | 'nada')}>
        <option value="mitad">mitad si la supera</option>
        <option value="nada">nada si la supera</option>
      </select>
      <button type="button" className="apl-btn" disabled={!objetivos.length} onClick={aplicar}>Aplicar</button>
    </div>
  );
}

/** La petición en el registro, con una fila por personaje. */
export function TarjetaPedida({ l }: { l: Pedida }) {
  const { estado, rol, responderTirada } = useCofre();
  const [tirando, setTirando] = useState<Set<string>>(new Set());
  // Sensibles al sol que tiran Percepción sin depender de la vista
  const [sinVista, setSinVista] = useState<Set<string>>(new Set());
  const dePercepcion = l.que.tipo === 'habilidad' && l.que.habilidad === 'percepcion';
  const esDm = rol?.tipo === 'dm';
  // La de concentración (A5.7) es una regla a la vista: su CD y su resultado los ve toda la mesa
  const veCd = esDm || !!l.concentracion;
  const r = resultadoPedida(l);
  const tirar = (id: string) => {
    setTirando((s) => new Set(s).add(id));
    void responderTirada(l.id, id, !sinVista.has(id)).finally(() => setTirando((s) => { const x = new Set(s); x.delete(id); return x; }));
  };
  const puede = (id: string) => esDm || (!l.oculta && rol?.tipo === 'jugador' && rol.personajeId === id);
  const nombre = (id: string) => primerNombre(estado.personajes.find((p) => p.id === id)?.nombre ?? '¿?');
  return (
    <article className={`tj ped ${l.oculta ? 'local' : ''}`}>
      <p className="ped-cab">
        <b>{l.quien === QUIEN_DM ? 'El DM' : l.autor}</b> pide: <strong>{textoQue(l.que)}</strong>
        {veCd && l.cd !== undefined && <span className="ped-cd-t"> · CD {l.cd}</span>}
        {l.grupo && <em> · en grupo</em>}
        {l.oculta && <em> · solo para el DM</em>}
      </p>
      {l.motivo && <p className="ped-motivo-t">{l.motivo}</p>}
      <ul className="ped-filas">
        {l.a.map((id) => {
          const resp = l.respuestas?.[id];
          const sup = r.supera[id];
          return (
            <li key={id} className={veCd && sup !== null ? (sup ? 'supera' : 'falla') : ''}>
              <span>{nombre(id)}</span>
              {resp ? (
                <b>{resp.tirada.por === 'dm' && <small className="ped-por">por el Máster</small>}{resp.total}{veCd && sup !== null && <i>{sup ? ' supera' : ' falla'}</i>}</b>
              ) : puede(id) ? (
                <>
                  {dePercepcion && percepcionAlSol(estado, id) && (
                    <ConLaVista si={!sinVista.has(id)} onCambio={(si) => setSinVista((s) => { const x = new Set(s); if (si) x.delete(id); else x.add(id); return x; })} />
                  )}
                  <button type="button" className="btn-oro" disabled={tirando.has(id)} onClick={() => tirar(id)}>
                    {tirando.has(id) ? 'Tirando…' : 'Tirar'}
                  </button>
                </>
              ) : <small>pendiente</small>}
            </li>
          );
        })}
      </ul>
      {esDm && r.faltan.length > 1 && (
        <button type="button" className="tj-boton sec" onClick={() => r.faltan.forEach(tirar)}>Tirar por los {r.faltan.length} que faltan</button>
      )}
      {esDm && r.grupo !== null && <p className={`ped-grupo ${r.grupo ? 'supera' : 'falla'}`}>El grupo {r.grupo ? 'la supera' : 'falla'}</p>}
      {l.concentracion && l.a.map((id) => r.supera[id] === null ? null : (
        <p key={id} className={`ped-grupo ${r.supera[id] ? 'supera' : 'falla'}`}>{r.supera[id] ? `Mantiene ${l.concentracion}` : concentracionFallada(estado, id)?.entradaId === l.id ? `Aún puede evitar perder ${l.concentracion}` : `Pierde la concentración en ${l.concentracion}`}</p>
      ))}
      {l.concentracion && <ConcentracionEnEspera entradaId={l.id} personajeId={l.a[0]} />}
      {esDm && !l.concentracion && l.que.tipo === 'salvacion' && l.cd !== undefined && r.faltan.length < l.a.length && <DanoDeSalvacion l={l} />}
    </article>
  );
}
