// Iniciativa y turnos (docs/vtt/ANALISIS.md, A3.2 y A3.3), en la pestaña Combate: el orden de iniciativa con la ronda
// y a quién le toca, cómo está cada uno (PV o, para los jugadores, «Herida», «Ensangrentada»…), sus condiciones y si se
// concentra. El DM tira la iniciativa (de todos, de las criaturas o de los que faltan, con los sorprendidos), empieza
// el combate y pasa los turnos; cada jugador tira la de su personaje y termina su turno. Las criaturas escondidas no
// salen en la lista de los jugadores. Al cambiar de turno (A3.4) se ve lo que ha acabado y lo que le toca tirar a quien
// empieza (salvación de muerte, salvaciones que repiten sus condiciones), y quien quiera oye una campanada en su turno.

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { actorDe, type Actor } from '../domain/actor';
import { condicionDe, defCondicion, type IdCondicion } from '../domain/condiciones';
import { edicionDe } from '../domain/ediciones';
import { actua, ordenVisible, sinIniciativa } from '../domain/iniciativa';
import type { PuestoIniciativa } from '../domain/tipos';
import { ABREV_CAR } from '../domain/catalogo';
import { avisosVisibles, pendientesTurno, type Pendiente } from '../domain/turnos';
import { economiaDe, RECURSOS, velocidadDe } from '../domain/economia';
import { IconoAccion } from './IconoAccion';
import { alternarObjetivo, useObjetivo } from '../store/objetivo';
import { concentracionDe } from '../domain/uso';
import { useCofre } from '../store/cofre';
import { Capa } from './Capa';
import { estadoVida } from './vidaCombate';
import { useEscape } from './Dialogos';
import { IconoCondicion } from './IconoCondicion';
import { ICONOS, UI } from './iconos';
import { Esquinas, Icono, iniciales } from './piezas';
import { DialogoPedirTirada } from './Pedidas';

export function Iniciativa() {
  const { estado, rol, tirarIniciativa, empezarCombate, pasarTurno, terminarTurno, terminarCombate } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const miPj = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const [tirar, setTirar] = useState(false);
  const [confirmarFin, setConfirmarFin] = useState(false);
  const [pedir, setPedir] = useState(false);
  const enc = estado.encuentro;
  const orden = ordenVisible(estado, esDm);
  const activo = !!enc?.activo;
  const turno = activo ? enc!.turno : null;
  const miTurno = !!miPj && turno === miPj;
  const faltaLaMia = !!miPj && estado.personajes.some((p) => p.id === miPj) && !enc?.orden.some((p) => p.id === miPj);
  const nombreTurno = turno ? (actorDe(estado, turno) && orden.some((p) => p.id === turno) ? actorDe(estado, turno)!.nombre : null) : null;
  // Lo de una criatura escondida no lo ve un jugador
  const pendientes = nombreTurno ? pendientesTurno(estado) : [];
  const avisos = activo ? avisosVisibles(estado, esDm) : [];
  const [sonido, setSonido] = useSonidoTurno();
  const turnoDesde = enc?.turnoDesde;
  const primera = useRef(true);
  useEffect(() => {
    // Al abrir la pestaña no suena: solo cuando el turno pasa a ser tuyo
    if (primera.current) { primera.current = false; return; }
    if (miTurno && sonido) campanada();
  }, [miTurno, turnoDesde]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="panel en-ini" aria-label="Iniciativa">
      <Esquinas />
      <header className="en-ini-cab">
        <h2>Iniciativa</h2>
        {miPj && (
          <button type="button" className={`chip en-sonido ${sonido ? 'on' : ''}`} aria-pressed={sonido} title="Una campanada cuando te toca"
            onClick={() => { setSonido(!sonido); if (!sonido) campanada(); }}>
            Sonido
          </button>
        )}
        {activo ? <span className="en-ronda">Ronda <b>{enc!.ronda}</b></span> : enc ? <span className="en-ronda">Sin empezar</span> : null}
      </header>

      {miTurno && <p className="en-te-toca" role="status">¡Te toca!</p>}
      {activo && !miTurno && (
        <p className="en-turno-de">{nombreTurno ? <>Turno de <b>{nombreTurno}</b></> : 'Turno del DM'}</p>
      )}
      {nombreTurno && turno && <EnEsteTurno id={turno} />}
      {pendientes.length > 0 && (
        <ul className="en-pendientes" aria-label="Lo que toca tirar en este turno">
          {pendientes.map((p) => <PorTirar key={p.tipo === 'muerte' ? 'muerte' : p.clave} p={p} />)}
        </ul>
      )}
      {avisos.length > 0 && <p className="en-avisos"><b>Acaba:</b> {avisos.join(', ')}</p>}

      {orden.length ? (
        <ol className="en-ini-lista">
          {orden.map((p) => <Puesto key={p.id} p={p} turno={turno === p.id} ronda={activo ? enc!.ronda : 1} />)}
        </ol>
      ) : (
        <p className="en-vacio en-ini-vacio">
          {esDm ? 'Nadie ha tirado aún. Pulsa «Tirar iniciativa» para empezar el combate.' : 'Aún no hay orden de iniciativa.'}
        </p>
      )}

      <footer className="en-ini-pie">
        {esDm && activo && (
          <div className="en-ini-turnos">
            <button type="button" className="btn sec en-btn" aria-label="Turno anterior" title="Turno anterior" onClick={() => pasarTurno(-1)}>
              <Icono d={UI.flecha} className="en-atras" />
            </button>
            <button type="button" className="btn pri en-btn en-sig" onClick={() => pasarTurno(1)}>
              Siguiente turno<Icono d={UI.flecha} />
            </button>
          </div>
        )}
        {miTurno && (
          <button type="button" className="btn pri en-btn en-ancho" onClick={() => terminarTurno(miPj!)}>
            <Icono d={UI.check} />Terminar mi turno
          </button>
        )}
        {faltaLaMia && (
          <button type="button" className="btn sec en-btn en-ancho" onClick={() => void tirarIniciativa([miPj!])}>
            <Icono d={UI.dado} />Tirar mi iniciativa
          </button>
        )}
        {esDm && (
          <div className="en-ini-turnos">
            <button type="button" className="btn sec en-btn" onClick={() => setTirar(true)}>
              <Icono d={UI.dado} />Tirar iniciativa
            </button>
            {!activo && (
              <button type="button" className="btn pri en-btn" disabled={!enc?.orden.length} onClick={() => empezarCombate()}
                title={enc?.orden.length ? undefined : 'Tirad antes la iniciativa'}>
                <Icono d={ICONOS.sword} />Empezar
              </button>
            )}
          </div>
        )}
        {esDm && (
          <button type="button" className="btn sec en-btn en-ancho" title="Una salvación o una prueba a varios personajes" onClick={() => setPedir(true)}>
            <Icono d={UI.dado} />Pedir una tirada a la party
          </button>
        )}
        {esDm && enc && (
          confirmarFin ? (
            <div className="en-ini-turnos en-confirmar">
              <span>¿Terminar el combate?</span>
              <button type="button" className="btn sec en-btn" onClick={() => setConfirmarFin(false)}>No</button>
              <button type="button" className="btn pri en-btn" onClick={() => { terminarCombate(); setConfirmarFin(false); }}>Sí</button>
            </div>
          ) : (
            <button type="button" className="pbtn en-fin" onClick={() => setConfirmarFin(true)}>Terminar el combate</button>
          )
        )}
      </footer>

      {tirar && <TirarIniciativa onCerrar={() => setTirar(false)} />}
      {pedir && <DialogoPedirTirada onCerrar={() => setPedir(false)} />}
    </section>
  );
}

function Puesto({ p, turno, ronda }: { p: PuestoIniciativa; turno: boolean; ronda: number }) {
  const { estado, rol, fijarIniciativa, quitarDeIniciativa, gastarRecurso } = useCofre();
  const objetivo = useObjetivo();
  const esDm = rol?.tipo === 'dm';
  const [editando, setEditando] = useState<string | null>(null);
  const a = actorDe(estado, p.id);
  if (!a) return null;
  const puedeFijar = esDm || (rol?.tipo === 'jugador' && rol.personajeId === p.id);
  const sorprendido = !!p.sorprendido && edicionDe(estado) === '2014' && ronda === 1;
  const fuera = !actua(estado, p, ronda);
  const conc = a.tipo === 'personaje' ? concentracionDe(estado, a.id) : null;
  const ids = [...new Set(a.condiciones.map(condicionDe).filter((x): x is IdCondicion => !!x))];

  const guardar = () => {
    const n = Math.round(Number(editando));
    if (editando !== null && editando.trim() !== '' && Number.isFinite(n) && n !== p.iniciativa) fijarIniciativa(p.id, n);
    setEditando(null);
  };
  const tecla = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') guardar();
    if (e.key === 'Escape') { e.stopPropagation(); setEditando(null); }
  };

  return (
    <li className={`en-ini-fila ${a.tipo} ${turno ? 'turno' : ''} ${fuera ? 'fuera' : ''} ${objetivo === p.id ? 'objetivo' : ''}`} aria-current={turno ? 'true' : undefined}>
      {editando !== null ? (
        <input className="en-ini-n" type="number" autoFocus value={editando} aria-label={`Iniciativa de ${a.nombre}`}
          onChange={(e) => setEditando(e.target.value)} onKeyDown={tecla} onBlur={guardar} />
      ) : (
        <button type="button" className="en-ini-n" disabled={!puedeFijar} title={puedeFijar ? 'Cambiar la iniciativa a mano' : undefined}
          aria-label={`Iniciativa ${p.iniciativa}${puedeFijar ? ': cambiar' : ''}`} onClick={() => setEditando(String(p.iniciativa))}>
          {p.iniciativa}
        </button>
      )}
      <span className="en-ini-retrato" aria-hidden="true">
        {a.imagenUrl ? <img src={a.imagenUrl} alt="" /> : a.tipo === 'criatura' ? <Icono d={UI.calavera} /> : <b>{iniciales(a.nombre)}</b>}
      </span>
      <div className="en-ini-nombre">
        <b title={a.nombre}>{a.nombre}</b>
        <span>
          <Vida a={a} />
          {sorprendido && <i className="en-ini-sorpresa">Sorprendido</i>}
          {esDm && a.tipo === 'criatura' && estado.instancias?.find((i) => i.id === a.id)?.oculta && (
            <i className="en-ini-oculta" title="Escondida: la party no la ve"><Icono d={UI.ojo} size={13} />Escondida</i>
          )}
        </span>
      </div>
      {(() => {
        // La reacción se puede gastar en cualquier turno: se ve en todas las filas
        const gastada = !!economiaDe(estado, p.id).reaccion;
        const puede = esDm || (rol?.tipo === 'jugador' && rol.personajeId === p.id);
        return (
          <button type="button" className={`en-ini-reac ${gastada ? 'gastada' : ''}`} disabled={!puede} aria-pressed={gastada}
            title={gastada ? 'Reacción gastada (vuelve al empezar su turno)' : 'Reacción disponible'} onClick={() => gastarRecurso(p.id, 'reaccion', !gastada)}>
            <IconoAccion tipo="reaccion" tam={16} />
          </button>
        );
      })()}
      <span className="en-ini-conds">
        {ids.slice(0, 4).map((id) => <span key={id} title={defCondicion(id).nombre}><IconoCondicion id={id} tam={18} /></span>)}
        {ids.length > 4 && <span className="en-ini-mas" title={ids.slice(4).map((id) => defCondicion(id).nombre).join(', ')}>+{ids.length - 4}</span>}
        {conc && <span className="en-ini-conc" title={`Concentrado en ${conc}`}>Conc.</span>}
      </span>
      {rol && rol.tipo !== 'espectador' && (
        <button type="button" className={`en-diana ${objetivo === p.id ? 'on' : ''}`} aria-pressed={objetivo === p.id}
          aria-label={objetivo === p.id ? `Dejar de apuntar a ${a.nombre}` : `Apuntar a ${a.nombre}`} title={objetivo === p.id ? 'Tu objetivo: tus ataques van contra él' : 'Marcar como tu objetivo'}
          onClick={() => alternarObjetivo(p.id)}>
          <Icono d={UI.radar} size={14} />
        </button>
      )}
      {esDm && (
        <button type="button" className="ibtn en-ini-quitar" aria-label={`Sacar a ${a.nombre} de la iniciativa`} title="Sacar de la iniciativa" onClick={() => quitarDeIniciativa([p.id])}>
          <Icono d={UI.cruz} />
        </button>
      )}
    </li>
  );
}

/** Lo que lleva gastado quien tiene el turno: acción, adicional, reacción, objeto y movimiento (economia.ts). */
function EnEsteTurno({ id }: { id: string }) {
  const { estado, rol, gastarRecurso, moverseActor } = useCofre();
  const g = economiaDe(estado, id);
  const esCriatura = !estado.personajes.some((x) => x.id === id);
  const puede = rol?.tipo === 'dm' || (!esCriatura && rol?.tipo === 'jugador' && rol.personajeId === id);
  const vel = velocidadDe(estado, id);
  const pies = g.pies ?? 0;
  return (
    <div className="en-turno-eco" aria-label="Lo que lleva gastado en este turno">
      {(['accion', 'adicional', 'reaccion'] as const).map((r) => (
        <button key={r} type="button" className={`en-eco ${g[r] ? 'gastada' : ''}`} disabled={!puede} aria-pressed={!!g[r]}
          title={`${RECURSOS.find((x) => x.id === r)!.nombre}${g[r] ? ': gastada' : ''}`} onClick={() => gastarRecurso(id, r, !g[r])}>
          <IconoAccion tipo={r} tam={22} />
        </button>
      ))}
      <button type="button" className={`en-eco en-eco-obj ${g.objeto ? 'gastada' : ''}`} disabled={!puede} aria-pressed={!!g.objeto}
        title={`Interacción con un objeto${g.objeto ? ': gastada' : ''}`} onClick={() => gastarRecurso(id, 'objeto', !g.objeto)}>
        <Icono d={UI.mano} size={18} />
      </button>
      <span className={`en-eco-pies ${pies > vel ? 'pasado' : ''}`} title="Pies movidos en este turno (correr dobla la velocidad)">
        {puede && <button type="button" className="ibtn" aria-label="5 pies menos" disabled={!pies} onClick={() => moverseActor(id, pies - 5)}><Icono d={UI.menos} /></button>}
        <b>{pies}</b>/{vel} pies
        {puede && <button type="button" className="ibtn" aria-label="5 pies más" onClick={() => moverseActor(id, pies + 5)}><Icono d={UI.mas} /></button>}
      </span>
    </div>
  );
}

/** Algo que tirar en este turno, con su botón si quien mira puede tirarlo (su personaje o, el DM, cualquiera). */
function PorTirar({ p }: { p: Pendiente }) {
  const { estado, rol, tirarSalvacionMuerte, tirarSalvacionCondicion } = useCofre();
  const [tirando, setTirando] = useState(false);
  const esCriatura = !estado.personajes.some((x) => x.id === p.actorId);
  const puede = rol?.tipo === 'dm' || (!esCriatura && rol?.tipo === 'jugador' && rol.personajeId === p.actorId);
  const tirar = async () => {
    setTirando(true);
    try { await (p.tipo === 'muerte' ? tirarSalvacionMuerte(p.actorId) : tirarSalvacionCondicion(p.actorId, p.clave)); } finally { setTirando(false); }
  };
  return (
    <li className="en-pendiente">
      <span>
        {p.tipo === 'muerte'
          ? <><b>A 0 PV:</b> salvación de muerte</>
          : <><b>{p.condicion}:</b> salvación de {ABREV_CAR[p.car]} CD {p.cd} {p.cuando === 'inicio' ? 'al empezar' : 'al acabar'} su turno</>}
      </span>
      {puede && <button type="button" className="pbtn" disabled={tirando} onClick={() => void tirar()}><Icono d={UI.dado} size={14} />Tirar</button>}
    </li>
  );
}

const CLAVE_SONIDO = 'cofre:sonido-turno';

/** Si quien mira quiere oír su turno (solo en este navegador). */
function useSonidoTurno(): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(() => { try { return localStorage.getItem(CLAVE_SONIDO) === '1'; } catch { return false; } });
  const poner = (x: boolean) => { setV(x); try { localStorage.setItem(CLAVE_SONIDO, x ? '1' : '0'); } catch { /* sin almacenamiento: solo esta vez */ } };
  return [v, poner];
}

/** Dos notas de campana, hechas con el navegador (sin archivos de sonido). */
function campanada() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const t = ctx.currentTime;
    [659.25, 987.77].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t0 = t + i * 0.2;
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 1.2);
    });
    setTimeout(() => void ctx.close(), 1800);
  } catch { /* sin sonido */ }
}

/** Los PV (los de las criaturas, solo el DM) o cómo está. */
function Vida({ a }: { a: Actor }) {
  const { rol } = useCofre();
  if (a.tipo === 'criatura' && rol?.tipo !== 'dm') {
    const v = estadoVida(a.pvActual, a.pvMax);
    return <span className={`en-ini-vida ${v.clase}`}>{v.texto}</span>;
  }
  return <span className={`en-ini-pv ${a.caido ? 'caido' : ''}`}><b>{a.pvActual}</b>/{a.pvMax} PV</span>;
}

type Grupo = 'faltan' | 'criaturas' | 'todos';

function TirarIniciativa({ onCerrar }: { onCerrar: () => void }) {
  const { estado, tirarIniciativa } = useCofre();
  useEscape(onCerrar);
  const ed = edicionDe(estado);
  const actores = [
    ...estado.personajes.map((p) => actorDe(estado, p.id)!),
    ...(estado.instancias ?? []).filter((i) => i.pvActual > 0).map((i) => actorDe(estado, i.id)!),
  ].filter(Boolean);
  const faltan = new Set(sinIniciativa(estado, true));
  const de = (g: Grupo) => new Set(actores.filter((a) => g === 'todos' || (g === 'criaturas' ? a.tipo === 'criatura' : faltan.has(a.id))).map((a) => a.id));
  const [grupo, setGrupo] = useState<Grupo>(faltan.size ? 'faltan' : 'todos');
  const [elegidos, setElegidos] = useState<Set<string>>(() => de(faltan.size ? 'faltan' : 'todos'));
  const [sorprendidos, setSorprendidos] = useState<Set<string>>(new Set());
  const [agrupar, setAgrupar] = useState(false);
  const conmutar = (s: Set<string>, id: string) => { const r = new Set(s); if (r.has(id)) r.delete(id); else r.add(id); return r; };
  const elegir = (g: Grupo) => { setGrupo(g); setElegidos(de(g)); };

  const tirar = () => {
    const ids = actores.map((a) => a.id).filter((id) => elegidos.has(id));
    void tirarIniciativa(ids, { sorprendidos: ids.filter((id) => sorprendidos.has(id)), ...(agrupar ? { agrupar: true } : {}) });
    onCerrar();
  };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="en-tirar-t" className="panel dialogo en-tirar">
        <Esquinas />
        <header>
          <h2 id="en-tirar-t">Tirar iniciativa</h2>
          <p>
            {ed === '2014'
              ? 'Los sorprendidos tiran normal, pero no actúan en la primera ronda (reglas de 2014).'
              : 'Los sorprendidos tiran con desventaja (reglas de 2024).'}
          </p>
        </header>
        <div className="chips" role="radiogroup" aria-label="A quién">
          {([['faltan', `Los que faltan (${faltan.size})`], ['criaturas', 'Solo criaturas'], ['todos', 'Todos']] as [Grupo, string][]).map(([g, t]) => (
            <button key={g} type="button" role="radio" aria-checked={grupo === g} className={`chip ${grupo === g ? 'on' : ''}`} onClick={() => elegir(g)}>{t}</button>
          ))}
        </div>
        <ul className="en-tirar-lista">
          {actores.map((a) => (
            <li key={a.id} className={a.tipo}>
              <label className="en-check">
                <input type="checkbox" checked={elegidos.has(a.id)} onChange={() => setElegidos((s) => conmutar(s, a.id))} />
                <span className="en-tirar-nombre">{a.nombre}</span>
                {!faltan.has(a.id) && <i className="en-tirar-ya">ya tiró</i>}
              </label>
              <button type="button" className={`chip ${sorprendidos.has(a.id) ? 'on' : ''}`} aria-pressed={sorprendidos.has(a.id)} disabled={!elegidos.has(a.id)}
                onClick={() => setSorprendidos((s) => conmutar(s, a.id))}>
                Sorprendido
              </button>
            </li>
          ))}
        </ul>
        <label className="en-check">
          <input type="checkbox" checked={agrupar} onChange={(e) => setAgrupar(e.target.checked)} />
          Las criaturas iguales tiran juntas (una tirada para todos los goblins)
        </label>
        <div className="acciones">
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!elegidos.size} onClick={tirar}>Tirar {elegidos.size}</button>
        </div>
      </section>
    </Capa>
  );
}
