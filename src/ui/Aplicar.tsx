// Aplicar desde el registro (docs/vtt/ANALISIS.md, A3.5). Cada tirada de daño o de curación del registro lleva una fila
// «Aplicar»: entera, a la mitad, al doble o como curación. Se eligen los objetivos (cada uno puede recibir la mitad, el
// que supera la salvación) y se ve cuánto le entra con sus resistencias. El DM lo aplica; un jugador se lo propone y la
// propuesta sale en el registro para que el DM la confirme o la descarte. La última aplicación se puede deshacer.

import { automatico } from '../domain/automatismos';
import { useEffect, useRef, useState } from 'react';
import { actorDe } from '../domain/actor';
import { aplicacionesDe, previa, tipoDanoDeMotivo, ultimaHecha, type Aplicacion } from '../domain/aplicar';
import { tipoDano } from '../domain/actor';
import { colchon } from '../domain/guardas';
import { partesDe, QUIEN_DM, total, type Tirada } from '../domain/dados';
import type { ParteAplicada } from '../domain/tipos';
import { ABREV_CAR } from '../domain/catalogo';
import { salvacionDe, segunSalvacion, tirarSalvaciones, type SalvacionObjetivo } from '../domain/salvaciones';
import { useCofre } from '../store/cofre';
import { useObjetivo } from '../store/objetivo';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { TIPOS_DANO } from './vidaCombate';
import { modoVida } from '../domain/vidaToken';
import { reglasMesaDe } from '../domain/reglasMesa';
import { useEscape } from './Dialogos';
import { estiloTipoDano, IconoLinea } from './iconosFicha';
import { Esquinas } from './piezas';
import { Reacciones } from './Reacciones';
import { Imagen } from './Imagen';

type Modo = 'dano' | 'mitad' | 'doble' | 'cura';

const TEXTO_DEFENSA = { inmune: 'inmune', resistente: 'resiste', vulnerable: 'vulnerable' } as const;
const nombreTipo = (k?: string) => TIPOS_DANO.find(([x]) => x === k)?.[1].toLowerCase() ?? k;

/** Lo que entra de cada tipo, con su defensa: «relámpago: resiste». */
const textoDefensas = (ps?: ParteAplicada[]) => (ps ?? []).filter((x) => x.defensa).map((x) => `${nombreTipo(x.tipoDano)}: ${TEXTO_DEFENSA[x.defensa!]}`).join(', ');

/** La mitad de un daño: con varios tipos, la de cada uno (cada tipo redondea hacia abajo). */
const mitadDe = (ns: number[]) => ns.map((n) => Math.floor(n / 2));

/** ¿Es una curación? Lo dice el motivo de la tirada («Curar heridas · curación»). */
const esCuracion = (t: Tirada) => /·\s*curaci[oó]n/i.test(t.motivo ?? '');

/** La fila «Aplicar» de una tirada de daño o de curación. */
export function BotonesAplicar({ t, respondeA, cura, objetivos }: { t: Tirada; respondeA?: string; cura?: boolean; objetivos?: string[] }) {
  const { estado, rol } = useCofre();
  const [modo, setModo] = useState<Modo | null>(null);
  // Con el objetivo del ataque ya elegido, el daño va directo a él (sin la ventana de elegir); «…» la abre igual
  const [elegir, setElegir] = useState(false);
  const directo = !!objetivos?.length && !elegir;
  // Va con el registro: aplicar el daño o la curación de una tirada a quien la recibe
  if (!rol || rol.tipo === 'espectador') return null;
  const n = total(t);
  const porTipo = partesDe(t);
  const mitad = porTipo ? mitadDe(porTipo.map((x) => x.total)).reduce((a, b) => a + b, 0) : Math.floor(n / 2);
  const curacion = cura ?? esCuracion(t);
  const hechas = aplicacionesDe(estado, t.id);
  const aplicadas = hechas.filter((x) => x.estado === 'hecha').length;
  const propuestas = hechas.length - aplicadas;
  return (
    <div className="apl-fila">
      <span className="apl-k">Aplicar</span>
      {curacion ? (
        <button type="button" className="apl-btn cura" onClick={() => setModo('cura')}>Curar {n}</button>
      ) : (
        <>
          <button type="button" className="apl-btn" onClick={() => setModo('dano')}>Daño {n}</button>
          <button type="button" className="apl-btn" title={`La mitad: ${mitad}`} onClick={() => setModo('mitad')}>½</button>
          <button type="button" className="apl-btn" title={`El doble: ${n * 2}`} onClick={() => setModo('doble')}>×2</button>
          <button type="button" className="apl-btn cura" title="Como curación" onClick={() => setModo('cura')}>Curar</button>
        </>
      )}
      {(aplicadas > 0 || propuestas > 0) && (
        <small className="apl-hecho">{aplicadas > 0 ? `aplicado ${aplicadas === 1 ? 'una vez' : `${aplicadas} veces`}` : ''}{aplicadas && propuestas ? ' · ' : ''}{propuestas > 0 ? 'propuesto' : ''}</small>
      )}
      {directo && <button type="button" className="apl-btn" title="Elegir a quién se aplica" onClick={() => setElegir(true)}>…</button>}
      {modo && <DialogoAplicar t={t} respondeA={respondeA} modo={modo} objetivos={objetivos} directo={directo} onCerrar={() => { setModo(null); setElegir(false); }} />}
    </div>
  );
}

function DialogoAplicar({ t, respondeA, modo, objetivos, directo, onCerrar }: { t: Tirada; respondeA?: string; modo: Modo; objetivos?: string[]; directo?: boolean; onCerrar: () => void }) {
  const { estado, rol, aplicarTirada } = useCofre();
  const avisar = useAvisar();
  useEscape(onCerrar);
  const esDm = rol?.tipo === 'dm';
  const reglas = reglasMesaDe(estado);
  const base = total(t);
  const cura = modo === 'cura';
  // Un daño de varios tipos se aplica por tipos: cada uno con su cantidad y sus defensas
  const porTipo = cura ? null : partesDe(t);
  const escalar = (n: number) => (modo === 'mitad' ? Math.floor(n / 2) : modo === 'doble' ? n * 2 : n);
  const [cantidades, setCantidades] = useState<number[]>(() => (porTipo ?? []).map((x) => escalar(x.total)));
  const [tipos, setTipos] = useState<string[]>(() => (porTipo ?? []).map((x) => tipoDano(x.tipo) ?? ''));
  const [unaCantidad, setCantidad] = useState(escalar(base));
  const cantidad = porTipo ? cantidades.reduce((a, b) => a + b, 0) : unaCantidad;
  const [tipo, setTipo] = useState(cura ? '' : tipoDanoDeMotivo(t.motivo) ?? '');
  // Empieza con el objetivo del ataque o, si no, con el que tiene marcado este jugador (A2.8)
  const marcado = useObjetivo();
  const [elegidos, setElegidos] = useState<Set<string>>(() => new Set((objetivos?.length ? objetivos : marcado ? [marcado] : [])));
  const [mitad, setMitad] = useState<Set<string>>(new Set());
  // A2.8: la salvación de cada objetivo, de una vez (la del conjuro o rasgo del que sale el daño); solo el DM, que sabe
  // las salvaciones de las criaturas
  const salv = !cura && modo !== 'doble' && esDm && automatico(estado, 'salvacionesArea') ? salvacionDe(estado, respondeA) : null;
  const [salvaciones, setSalvaciones] = useState<Record<string, SalvacionObjetivo>>({});
  const tirarTodas = () => setSalvaciones((s) => ({ ...s, ...tirarSalvaciones(estado, [...elegidos].filter((id) => !s[id]), salv!.car, salv!.cd, salv!.nombre) }));
  const actores = [
    ...estado.personajes.map((p) => actorDe(estado, p.id)!),
    ...(estado.instancias ?? []).filter((i) => esDm || !i.oculta).map((i) => actorDe(estado, i.id)!),
  ].filter(Boolean);
  const conmutar = (s: Set<string>, id: string) => { const r = new Set(s); if (r.has(id)) r.delete(id); else r.add(id); return r; };
  /** Lo que recibe cada uno de cada tipo (quien supera la salvación, la mitad de cada uno). */
  /** Con su salvación tirada, lo que le toca por ella; si no, el ½ a mano. */
  const ajustar = (id: string, n: number) => (salvaciones[id] && salv ? segunSalvacion(n, salvaciones[id], salv.alSuperar) : mitad.has(id) ? Math.floor(n / 2) : n);
  const partesA = (id: string): ParteAplicada[] | undefined => (porTipo
    ? cantidades.map((n, i) => ({ ...(tipos[i] ? { tipoDano: tipos[i] } : {}), cantidad: ajustar(id, n) }))
    : undefined);
  const cuantoA = (id: string) => (porTipo ? partesA(id)!.reduce((s, x) => s + x.cantidad, 0) : ajustar(id, cantidad));

  const aplicar = () => {
    const objetivos = actores.filter((a) => elegidos.has(a.id)).map((a) => ({
      id: a.id, cantidad: cuantoA(a.id), ...(porTipo ? { partes: partesA(a.id) } : {}), ...(salvaciones[a.id] ? { salvacion: salvaciones[a.id] } : {}),
    }));
    const m = aplicarTirada({ tiradaId: t.id, de: t.quien, ...(respondeA ? { respondeA } : {}), ...(cura ? { cura: true } : { ...(tipo ? { tipoDano: tipo } : {}) }), objetivos });
    if (m) return;
    avisar(esDm ? `${cura ? 'Curación' : 'Daño'} aplicado a ${objetivos.length === 1 ? actores.find((a) => a.id === objetivos[0].id)?.nombre : `${objetivos.length} objetivos`}` : 'Propuesto al DM: lo verá en el registro');
    onCerrar();
  };
  // Directo: se aplica una vez a los objetivos del ataque, sin enseñar la ventana
  const hecho = useRef(false);
  useEffect(() => {
    if (!directo || hecho.current) return;
    hecho.current = true;
    aplicar();
  });
  if (directo) return null;

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="apl-t" className="panel dialogo apl-dialogo">
        <Esquinas />
        <header>
          <h2 id="apl-t">{cura ? 'Aplicar curación' : 'Aplicar daño'}</h2>
          <p>{(porTipo ? t.motivo?.replace(/·\s*daño\s+[^(]*/i, '· daño ').replace(/\s+/g, ' ').trim() : t.motivo) ?? 'Tirada'}: {base}{modo === 'mitad' ? ', a la mitad' : modo === 'doble' ? ', al doble' : ''}.{!esDm && ' El DM tendrá que confirmarlo.'}</p>
        </header>
        {porTipo ? (
          <div className="apl-tipos">
            {porTipo.map((x, i) => {
              const e = estiloTipoDano(tipos[i] || x.tipo);
              return (
                <div key={i} className={`apl-tipo ${e.color ? `tjd tjd-${e.color}` : ''}`}>
                  <span className="apl-tipo-k"><Imagen className="ic-dano" src={e.icono} alt="" width={16} height={16} draggable={false} siFalla={e.d && <IconoLinea d={e.d} size={12} />} />{e.nombre}</span>
                  <input type="number" min={0} max={9999} aria-label={`Daño ${e.nombre.toLowerCase()}`} value={cantidades[i]}
                    onChange={(ev) => { const v = Math.max(0, Math.floor(Number(ev.target.value)) || 0); setCantidades((l) => l.map((n, j) => (j === i ? v : n))); }} />
                  <select aria-label="Tipo" value={tipos[i]} onChange={(ev) => { const v = ev.target.value; setTipos((l) => l.map((k, j) => (j === i ? v : k))); }}>
                    {TIPOS_DANO.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                  </select>
                </div>
              );
            })}
            <p className="apl-tipos-total">Total: <b>{cantidad}</b> · cada tipo con sus resistencias</p>
          </div>
        ) : (
        <div className="apl-campos">
          <label>
            <span>{cura ? 'Cura' : 'Daño'}</span>
            <input type="number" min={0} max={9999} value={cantidad} onChange={(e) => setCantidad(Math.max(0, Math.floor(Number(e.target.value)) || 0))} />
          </label>
          {!cura && (
            <label>
              <span>Tipo</span>
              <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                {TIPOS_DANO.map(([k, x]) => <option key={k} value={k}>{x}</option>)}
              </select>
            </label>
          )}
        </div>
        )}
        {salv && (
          <div className="apl-salv">
            <span>Salvación de <b>{ABREV_CAR[salv.car]}</b> CD <b>{salv.cd}</b> · al superarla, {salv.alSuperar === 'nada' ? 'nada' : salv.alSuperar === 'todo' ? 'el mismo daño' : 'la mitad'}</span>
            <button type="button" className="tj-boton" disabled={![...elegidos].some((id) => !salvaciones[id])} onClick={tirarTodas}>
              {Object.keys(salvaciones).length ? 'Tirar las que faltan' : 'Tirar las salvaciones'}
            </button>
          </div>
        )}
        <ul className="apl-lista">
          {actores.map((a) => {
            const sel = elegidos.has(a.id);
            const p = sel ? previa(estado, a.id, cuantoA(a.id), { cura, tipoDano: tipo || undefined, partes: partesA(a.id), respondeA }) : null;
            // De una criatura, el jugador ve lo que dejan las reglas de mesa: con «solo la barra» o «nada», ni cómo quedaría
            // (probando cantidades se sacaban sus PV exactos); sin las defensas a la vista, tampoco si resiste
            const verPv = modoVida(reglas.vidaMonstruos, { esDm, esPersonaje: a.tipo === 'personaje' }) === 'cifras';
            const verDefensas = esDm || a.tipo === 'personaje' || reglas.defensasMonstruos === 'visibles';
            const tras = p ? (cura ? Math.min(a.pvMax, a.pvActual + p.hecho) : Math.max(0, a.pvActual - Math.max(0, p.hecho - colchon(a)))) : null;
            return (
              <li key={a.id} className={`${a.tipo} ${sel ? 'on' : ''}`}>
                <label className="en-check">
                  <input type="checkbox" checked={sel} onChange={() => setElegidos((s) => conmutar(s, a.id))} />
                  <span className="apl-nombre">{a.nombre}</span>
                </label>
                {!cura && sel && salvaciones[a.id] ? (
                  <span className={`apl-salvo ${salvaciones[a.id].supera ? 'supera' : 'falla'}`} title={salvaciones[a.id].supera ? 'Supera la salvación' : 'Falla la salvación'}>
                    {salvaciones[a.id].total} {salvaciones[a.id].supera ? '✓' : '✗'}
                  </span>
                ) : !cura && (
                  <button type="button" className={`chip ${mitad.has(a.id) ? 'on' : ''}`} aria-pressed={mitad.has(a.id)} disabled={!sel}
                    title="Supera la salvación: recibe la mitad" onClick={() => setMitad((s) => conmutar(s, a.id))}>½</button>
                )}
                <span className="apl-previa">
                  {p && (verDefensas
                    ? <>{cura ? `+${p.hecho}` : `−${p.hecho}`}{p.defensa && <i> ({TEXTO_DEFENSA[p.defensa]})</i>}{textoDefensas(p.partes) && <i> ({textoDefensas(p.partes)})</i>}</>
                    : <>{cura ? '+' : '−'}{cuantoA(a.id)}</>)}
                  {p && tras !== null && verPv && <b> {a.pvActual} → {tras} PV</b>}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="acciones">
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!elegidos.size} onClick={aplicar}>{esDm ? 'Aplicar' : 'Proponer al DM'}</button>
        </div>
      </section>
    </Capa>
  );
}

/** Una aplicación en el registro: quién, qué y a quién; con sus botones según el estado. */
export function TarjetaAplicacion({ l }: { l: Aplicacion }) {
  const { estado, rol, confirmarAplicacion, descartarAplicacion, deshacerAplicacion } = useCofre();
  const esDm = rol?.tipo === 'dm';
  // A un jugador no le llega nada de las criaturas escondidas
  const objetivos = l.objetivos.filter((o) => esDm || !o.oculto);
  if (!objetivos.length) return null;
  const mia = rol?.tipo === 'jugador' && l.quien === rol.personajeId;
  const ultima = l.estado === 'hecha' && ultimaHecha(estado)?.id === l.id;
  // Con varios tipos, sus nombres: «daño perforante y relámpago»
  const tiposAp = [...new Set(l.objetivos.flatMap((o) => (o.partes ?? []).map((x) => nombreTipo(x.tipoDano) || 'sin tipo')))];
  const que = l.cura ? 'curación' : tiposAp.length ? `daño ${tiposAp.join(tiposAp.length === 2 ? ' y ' : ', ')}` : `daño${l.tipoDano ? ` ${nombreTipo(l.tipoDano)}` : ''}`;
  const verPv = (id: string) => esDm || estado.personajes.some((p) => p.id === id);
  return (
    <article className={`tj apl ${l.estado}`}>
      <p className="apl-cab">
        <b>{l.autor}</b> {l.estado === 'propuesta' ? 'propone' : 'aplica'} {que}
        {l.estado !== 'propuesta' && l.quien && l.quien !== QUIEN_DM && <em>, con el visto bueno del DM</em>}
        {l.estado === 'deshecha' && <em> · deshecho</em>}
        {l.estado === 'descartada' && <em> · descartado</em>}
      </p>
      <ul className="apl-objetivos">
        {objetivos.map((o) => (
          <li key={o.id}>
            <span>{o.nombre}{o.salvacion && <small className={`apl-salvo ${o.salvacion.supera ? 'supera' : 'falla'}`}> {ABREV_CAR[o.salvacion.car]} {o.salvacion.total} {o.salvacion.supera ? '✓' : '✗'}</small>}</span>
            {l.estado === 'propuesta' || o.hecho === undefined ? (
              <b>{l.cura ? '+' : '−'}{o.cantidad}</b>
            ) : (
              <b>
                {l.cura ? '+' : '−'}{o.hecho}{o.defensa && <i> ({TEXTO_DEFENSA[o.defensa]})</i>}{textoDefensas(o.partes) && <i> ({textoDefensas(o.partes)})</i>}{o.guarda && o.guarda[0] > o.guarda[1] && <i> (su escudo para {o.guarda[0] - o.guarda[1]})</i>}{o.noqueado && <i> · inconsciente</i>}
                {o.pv && verPv(o.id) && <small> {o.pv[0]} → {o.pv[1]} PV</small>}
              </b>
            )}
          </li>
        ))}
      </ul>
      {l.estado === 'hecha' && !l.cura && <Reacciones ids={objetivos.filter((o) => (o.hecho ?? 0) > 0).map((o) => o.id)} disparo="te-danan" />}
      {(l.estado === 'propuesta' && (esDm || mia)) || (ultima && esDm) ? (
        <div className="tj-botones">
          {l.estado === 'propuesta' && esDm && <button type="button" className="tj-boton" onClick={() => confirmarAplicacion(l.id)}>Confirmar</button>}
          {l.estado === 'propuesta' && <button type="button" className="tj-boton sec" onClick={() => descartarAplicacion(l.id)}>Descartar</button>}
          {ultima && <button type="button" className="tj-boton sec" onClick={() => deshacerAplicacion(l.id)}>Deshacer</button>}
        </div>
      ) : null}
    </article>
  );
}
