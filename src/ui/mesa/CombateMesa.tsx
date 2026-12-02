// El combate en el tablero (M-4, diseno/CombateMesa.dc.html). Todo en los bordes del mapa, sin ventanas:
//   · la cinta de iniciativa de arriba: los que esperan su tirada (en gris), «Tirar las criaturas» y «Empezar» del
//     Máster, clic en un retrato para centrar su ficha, la marca de la guarida (solo el Máster), el reloj del turno y
//     el menú de la ronda (seguir el turno, reloj, terminar el combate);
//   · encima de la barra de mano, lo que hay que tirar en el turno (tarjetas) y el «Tirar iniciativa» del jugador;
//   · la barra de mano de una criatura (Máster): sus acciones clicables, legendarias, reacciones y anunciar conjuro;
//   · la cámara que sigue al que actúa y el aviso de la guarida al cruzar el 20; los atajos Intro y F.
// La lógica pura está en domain/combateMesa.ts; el motor, en iniciativa.ts, turnos.ts y porTurno.ts.

import { useEffect, useRef, useState, type MouseEvent, type MutableRefObject } from 'react';
import { actorDe, type Actor } from '../../domain/actor';
import { estadoMuerte } from '../../domain/automatizacion';
import { centroDeActor, criaturasConGuarida, cruzaGuarida, esperandoDe, huecoGuarida, pendientesPara, tiempoRestante } from '../../domain/combateMesa';
import { economiaDe, type Recurso } from '../../domain/economia';
import { ordenVisible } from '../../domain/iniciativa';
import { ordenDesdeTurno } from '../../domain/mesaPaneles';
import { legendariasMax } from '../../domain/monstruo';
import { ABREV_CAR } from '../../domain/catalogo';
import { reglasMesaDe } from '../../domain/reglasMesa';
import type { Pendiente } from '../../domain/turnos';
import { modoVida } from '../../domain/vidaToken';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { TiradasCriatura } from '../HabilidadCriatura';
import { IconoAccion } from '../IconoAccion';
import { useMenuContextual, type OpcionMenu } from '../Menu';
import { useLienzo } from '../lienzo';
import { Token } from '../Token';
import type { ControlTablero } from './TableroLienzo';
import type { VistaEscena } from '../../tablero/vista';

const CLAVE_SEGUIR = 'cofre:mesa:seguir-turno';
const RELOJES = [30, 60, 120, 180, 300];
const textoReloj = (s: number) => (s < 60 ? `${s} s` : `${s / 60} min`);

/** «Seguir el turno»: la cámara va sola a quien actúa. Se guarda en este navegador. */
export function useSeguirTurno() {
  const [si, setSi] = useState(() => { try { return localStorage.getItem(CLAVE_SEGUIR) !== 'no'; } catch { return true; } });
  const alternar = () => setSi((v) => {
    try { localStorage.setItem(CLAVE_SEGUIR, v ? 'no' : 'si'); } catch { /* solo esta sesión */ }
    return !v;
  });
  return [si, alternar] as const;
}

/**
 * Centra la vista en la ficha de un actor (si quien mira la ve en la escena abierta). Devuelve si ha podido. La cámara
 * del lienzo va en píxeles del mapa: casillas × lado de la casilla + el desplazamiento de la rejilla.
 */
export function useCentrarActor(esDm: boolean, escenaId: string | undefined, vista: Pick<VistaEscena, 'pxCasilla' | 'rejilla'>, control: MutableRefObject<ControlTablero | null>) {
  const { estado } = useCofre();
  return (actorId: string | null | undefined): boolean => {
    const c = centroDeActor(estado, escenaId, actorId, esDm);
    if (!c || !control.current) return false;
    const px = vista.pxCasilla, ox = vista.rejilla?.dx ?? 0, oy = vista.rejilla?.dy ?? 0;
    control.current.mirar(ox + c.x * px, oy + c.y * px);
    return true;
  };
}

/**
 * Lo que pasa al cambiar de turno, en este navegador: la cámara sigue al nuevo (si «Seguir el turno») y, al Máster, el
 * aviso de la guarida si el turno ha cruzado la iniciativa 20. Y los atajos: Intro pasa o termina el turno (Mayús +
 * Intro: el anterior, el Máster) y F centra en quien actúa.
 */
export function useTurnoEnMesa(esDm: boolean, seguir: boolean, centrar: (id: string | null | undefined) => boolean) {
  const { estado, rol, pasarTurno, terminarTurno } = useCofre();
  const avisar = useAvisar();
  const enc = estado.encuentro;
  const turno = enc?.activo ? enc.turno : null;
  const antes = useRef<string | null>(turno);
  const vivo = useRef({ estado, centrar, seguir });
  vivo.current = { estado, centrar, seguir };
  useEffect(() => {
    const previo = antes.current;
    antes.current = turno;
    if (!turno || previo === turno) return;
    const { estado: e, centrar: c, seguir: s } = vivo.current;
    if (s) c(turno);
    if (esDm) {
      const con = criaturasConGuarida(e);
      if (con.length && cruzaGuarida(e.encuentro?.orden ?? [], previo, turno)) {
        avisar(`✦ Acciones de guarida (iniciativa 20): ${con.map((id) => actorDe(e, id)?.nombre ?? '').filter(Boolean).join(', ')}`);
      }
    }
  }, [turno, esDm, avisar]);

  const propio = rol?.tipo === 'jugador' ? rol.personajeId : null;
  useEffect(() => {
    const f = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement | null;
      if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName)))) return;
      const e = vivo.current.estado;
      const tu = e.encuentro?.activo ? e.encuentro.turno : null;
      if (ev.key.toLowerCase() === 'f' && !ev.shiftKey && tu) { ev.preventDefault(); vivo.current.centrar(tu); return; }
      if (ev.key !== 'Enter' || !tu) return;
      let error: string | null = null;
      if (esDm) error = pasarTurno(ev.shiftKey ? -1 : 1);
      else if (propio && tu === propio && !ev.shiftKey) error = terminarTurno(propio);
      else return;
      ev.preventDefault();
      if (error) avisar(error, true);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [esDm, propio, pasarTurno, terminarTurno, avisar]);
}

// ── La cinta de iniciativa ───────────────────────────────────────

/**
 * La cinta de iniciativa, arriba y en medio, sobre el mapa. Solo existe mientras hay combate: sin él no queda ni el
 * hueco. Empieza por quien actúa; los que ya actuaron esta ronda van al final, tras la marca de la ronda siguiente.
 * Los que esperan su tirada, al final y en gris.
 */
export function CintaIniciativa({ esDm, onCentrar, seguir, onSeguir }: {
  esDm: boolean; onCentrar: (id: string) => void; seguir: boolean; onSeguir: () => void;
}) {
  const { estado, rol, pasarTurno, tirarIniciativa, fijarIniciativa, quitarDeIniciativa, empezarCombate, terminarCombate, hacerMesa } = useCofre();
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const { compacto } = useLienzo();
  const [agrupar, setAgrupar] = useState(true);
  const [tirando, setTirando] = useState(false);
  // El Máster elige un token con un clic para enseñarlo con Mayús + Z (también vale dejar el ratón encima)
  const [sel, setSel] = useState<string | null>(null);
  const enc = estado.encuentro;
  const orden = ordenVisible(estado, esDm);
  const esperan = esperandoDe(estado, esDm);
  if (!enc || (orden.length === 0 && esperan.length === 0)) return null;
  const turno = enc.activo ? enc.turno : null;
  const propio = rol?.tipo === 'jugador' ? rol.personajeId : null;
  const fallo = (error: string | null | undefined) => { if (error) avisar(error, true); };
  const atras = () => fallo(pasarTurno(-1));
  const cinta = ordenDesdeTurno(orden, turno);
  const guarida = esDm && criaturasConGuarida(estado).length > 0 ? huecoGuarida(orden) : null;
  const criaturasEsperan = esperan.filter((id) => !estado.personajes.some((p) => p.id === id));
  const tam = (actua: boolean) => (compacto ? (actua ? 52 : 42) : (actua ? 70 : 54));

  const tirar = async (ids: string[], o: { sorprendidos?: string[]; agrupar?: boolean } = {}) => {
    if (tirando || !ids.length) return;
    setTirando(true);
    try { fallo(await tirarIniciativa(ids, o)); } finally { setTirando(false); }
  };
  const sacar = (id: string) => {
    if (enc.orden.some((p) => p.id === id)) fallo(quitarDeIniciativa([id]));
    if (enc.esperando?.includes(id)) fallo(hacerMesa({ tipo: 'fuera-del-combate', actorIds: [id] }));
  };
  const menuDe = (ev: MouseEvent, id: string, espera: boolean) => {
    if (!esDm) return;
    ev.preventDefault();
    const nombre = actorDe(estado, id)?.nombre ?? '';
    const puesto = enc.orden.find((p) => p.id === id);
    menu(ev, [
      { titulo: nombre },
      ...(espera ? [
        { texto: 'Tirar su iniciativa', onClick: () => void tirar([id]) },
        { texto: 'Tirarla sorprendido', onClick: () => void tirar([id], { sorprendidos: [id] }) },
      ] : []),
      { titulo: 'Poner a mano' },
      { nodo: <PonerAMano inicial={puesto?.iniciativa} onPoner={(n) => fallo(fijarIniciativa(id, n))} /> },
      'separador',
      { texto: 'Sacar del combate', peligro: true, onClick: () => sacar(id) },
    ]);
  };
  const menuRonda = (ev: MouseEvent) => {
    menu(ev, [
      { texto: `${seguir ? '✓ ' : ''}Seguir el turno con la cámara`, onClick: onSeguir },
      ...(esDm ? [
        { titulo: `Reloj del turno${enc.reloj ? ` · ${textoReloj(enc.reloj)}` : ''}` },
        ...RELOJES.map((s): OpcionMenu => ({ texto: `${enc.reloj === s ? '✓ ' : ''}${textoReloj(s)}`, onClick: () => fallo(hacerMesa({ tipo: 'reloj-turno', segundos: s })) })),
        ...(enc.reloj ? [{ texto: 'Sin reloj', onClick: () => fallo(hacerMesa({ tipo: 'reloj-turno', segundos: null })) }] : []),
        'separador' as const,
        {
          texto: 'Terminar el combate', peligro: true,
          onClick: () => { if (window.confirm('¿Terminar el combate? Se olvidan la iniciativa y las rondas.')) fallo(terminarCombate()); },
        },
      ] : []),
    ]);
  };
  const marcaGuarida = (k: string) => (
    <li key={k} className="mesa-tv-guarida" title="Acciones de guarida: actúan en la iniciativa 20 y pierden los empates (solo lo ves tú)">
      <span className="mesa-tv-guarida-disco" aria-hidden="true">✦</span><span>Guarida · 20</span>
    </li>
  );

  return (
    <div className="mesa-tv-ini" role="region" aria-label="Orden de iniciativa">
      <button type="button" className="mesa-ronda" title={`${enc.activo ? `Ronda ${enc.ronda}` : 'Aún no ha empezado'} · clic: seguir el turno${esDm ? ', reloj y terminar el combate' : ''}`}
        onClick={menuRonda} onContextMenu={(ev) => { ev.preventDefault(); menuRonda(ev); }}>
        <span>Ronda</span><b>{enc.activo ? enc.ronda : '–'}</b>
      </button>
      {esDm && enc.activo && (
        <button type="button" className="mesa-tv-redondo chico" onClick={atras} title="Volver al turno anterior (Mayús + Intro)" aria-label="Volver al turno anterior">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="mesa-flecha"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
      )}
      <ol className="mesa-tv-ini-lista">
        {cinta.map(({ item: p, vuelta }, i) => {
          const a = actorDe(estado, p.id);
          if (!a) return null;
          const pj = estado.personajes.find((x) => x.id === p.id);
          const actua = !!turno && turno === p.id;
          const oculta = !pj && !!estado.instancias?.find((x) => x.id === p.id)?.oculta;
          const marca = vuelta && !cinta[i - 1]?.vuelta;
          const idx = orden.indexOf(p);
          // La guarida, delante del primero que actúa por debajo de 20 (o detrás del último)
          const guaridaAntes = guarida !== null && idx === guarida;
          const guaridaDespues = guarida !== null && guarida === orden.length && idx === orden.length - 1;
          return [
            guaridaAntes ? marcaGuarida('guarida-a') : null,
            <li key={p.id} className={`${actua ? 'turno' : ''} ${oculta ? 'oculta' : ''}`} aria-current={actua ? 'step' : undefined}
              title={`${a.nombre} · ${p.iniciativa}${oculta ? ' · oculta' : ''} · clic: ver su ficha en el mapa${esDm ? '; Mayús + Z: enseñarlo; clic derecho: más' : ''}`}
              onClick={() => { onCentrar(p.id); if (esDm) setSel((x) => (x === p.id ? null : p.id)); }}
              onContextMenu={(ev) => menuDe(ev, p.id, false)}>
              {marca && <span className="mesa-tv-ini-ronda" title={`Ronda ${enc.ronda + 1}`} data-n={enc.ronda + 1}>{enc.ronda + 1}</span>}
              <span className="mesa-tv-ini-tok">
                <Token nombre={a.nombre} token={a.tokenUrl} actorId={a.id} seleccionado={esDm && sel === p.id} color={pj?.color} tam={tam(actua)} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                  modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje: !!pj })} ca={pj || esDm ? a.ca : undefined}
                  bando={pj ? 'aliado' : 'enemigo'} turno={actua} caido={a.caido} marca={p.iniciativa} />
                {actua && enc.reloj ? <Reloj desde={enc.turnoDesde} segundos={enc.reloj} /> : null}
              </span>
            </li>,
            guaridaDespues ? marcaGuarida('guarida-d') : null,
          ];
        })}
        {esperan.map((id) => {
          const a = actorDe(estado, id);
          if (!a) return null;
          const pj = estado.personajes.find((x) => x.id === id);
          const mio = !!propio && propio === id;
          return (
            <li key={`esp-${id}`} className={`espera ${mio ? 'mia' : ''}`}
              title={`${a.nombre} · sin iniciativa todavía${mio ? ' · clic: tirarla' : esDm ? ' · clic derecho: tirarla, ponerla a mano o sacarlo' : ''}`}
              onClick={() => { if (mio) void tirar([id]); else onCentrar(id); }}
              onContextMenu={(ev) => menuDe(ev, id, true)}>
              <span className="mesa-tv-ini-tok">
                <Token nombre={a.nombre} token={a.tokenUrl} actorId={a.id} color={pj?.color} tam={tam(false)} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                  modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje: !!pj })} ca={pj || esDm ? a.ca : undefined}
                  bando={pj ? 'aliado' : 'enemigo'} caido={a.caido} marca="?" />
              </span>
            </li>
          );
        })}
      </ol>
      {esDm && (criaturasEsperan.length > 0 || (!enc.activo && orden.length > 0)) && (
        <div className="mesa-tv-ini-acciones">
          {criaturasEsperan.length > 0 && (
            <>
              <button type="button" className="btn sec peq" disabled={tirando} onClick={() => void tirar(criaturasEsperan, { agrupar })}
                title="Tira la iniciativa de las criaturas que esperan (la mesa enseña los dados)">🎲 Tirar las criaturas</button>
              <label className="mesa-tv-ini-agrupar" title="Las criaturas iguales («Lobos») con una sola tirada">
                <input type="checkbox" checked={agrupar} onChange={(ev) => setAgrupar(ev.target.checked)} /> agrupar iguales
              </label>
            </>
          )}
          {!enc.activo && orden.length > 0 && (
            <button type="button" className="btn peq" onClick={() => fallo(empezarCombate())}
              title={esperan.length ? `Empezar ya (quedan sin tirar: ${esperan.map((id) => actorDe(estado, id)?.nombre).join(', ')}; pueden entrar luego)` : 'Empezar el combate'}>
              Empezar
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** El número a mano, dentro del menú de clic derecho. */
function PonerAMano({ inicial, onPoner }: { inicial?: number; onPoner: (n: number) => void }) {
  const [v, setV] = useState(inicial !== undefined ? String(inicial) : '');
  const n = Number(v);
  const vale = v.trim() !== '' && Number.isInteger(n) && n >= -10 && n <= 50;
  return (
    <span className="mesa-tv-amano">
      <input type="number" value={v} min={-10} max={50} aria-label="Iniciativa" onChange={(ev) => setV(ev.target.value)}
        onKeyDown={(ev) => { if (ev.key === 'Enter' && vale) { ev.preventDefault(); onPoner(n); } }} />
      <button type="button" className="btn sec peq" disabled={!vale} onClick={() => onPoner(n)}>Poner</button>
    </span>
  );
}

/** La tira del reloj bajo el retrato de quien actúa: se vacía y, al acabarse, se pone roja (no pasa el turno). */
function Reloj({ desde, segundos }: { desde: number | undefined; segundos: number }) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const queda = tiempoRestante(desde, ahora, segundos);
  if (queda === null) return null;
  const pct = Math.max(0, Math.min(100, (queda / segundos) * 100));
  const texto = queda >= 0 ? `Quedan ${queda} s del turno` : `Se ha pasado ${-queda} s`;
  return (
    <span className={`mesa-tv-reloj ${queda < 0 ? 'tarde' : queda <= 10 ? 'poco' : ''}`} role="timer" aria-label={texto} title={texto}>
      <i style={{ width: `${pct}%` }} />
    </span>
  );
}

// ── Encima de la barra de mano ───────────────────────────────────

/** Lo pendiente del turno (tarjetas) y el «Tirar iniciativa» del jugador, pegados encima de la barra de mano. */
export function EncimaBarra({ esDm }: { esDm: boolean }) {
  const { estado, rol, tirarIniciativa, tirarSalvacionMuerte, tirarSalvacionCondicion, resolverPendiente } = useCofre();
  const avisar = useAvisar();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const personajes = rol?.tipo === 'jugador' ? [rol.personajeId] : [];
  const pendientes = pendientesPara(estado, { esDm, personajes });
  const mios = esperandoDe(estado, false).filter((id) => personajes.includes(id));
  if (!pendientes.length && !mios.length) return null;
  const hacer = async (clave: string, f: () => Promise<string | null>) => {
    if (ocupado) return;
    setOcupado(clave);
    try { const error = await f(); if (error) avisar(error, true); } finally { setOcupado(null); }
  };
  return (
    <div className="mesa-tv-encima" role="region" aria-label="Lo que toca en este turno">
      {mios.map((id) => (
        <button key={`ini-${id}`} type="button" className="btn mesa-tv-tirar-ini" disabled={!!ocupado}
          onClick={() => void hacer(`ini-${id}`, () => tirarIniciativa([id]))}>
          🎲 Tirar iniciativa · {actorDe(estado, id)?.nombre}
        </button>
      ))}
      {pendientes.map((p) => (
        <TarjetaPendiente key={claveDe(p)} p={p} ocupado={!!ocupado}
          onTirar={(aplicar) => void hacer(claveDe(p), () => {
            if (p.tipo === 'muerte') return tirarSalvacionMuerte(p.actorId);
            if (p.tipo === 'salvacion') return tirarSalvacionCondicion(p.actorId, p.clave);
            return resolverPendiente(p, aplicar);
          })} />
      ))}
    </div>
  );
}

const claveDe = (p: Pendiente) => `${p.actorId}:${p.tipo === 'muerte' ? 'muerte' : p.clave}`;

function TarjetaPendiente({ p, ocupado, onTirar }: { p: Pendiente; ocupado: boolean; onTirar: (aplicar: boolean) => void }) {
  const { estado } = useCofre();
  const nombre = actorDe(estado, p.actorId)?.nombre ?? '';
  if (p.tipo === 'muerte') {
    const pj = estado.personajes.find((x) => x.id === p.actorId);
    const m = pj?.muerte;
    return (
      <div className="mesa-tv-pend muerte">
        <b>Salvación de muerte</b>
        <span>{nombre}{pj && estadoMuerte(pj) === 'cayendo' ? ` · ${m?.exitos ?? 0} éxitos, ${m?.fallos ?? 0} fallos` : ''}</span>
        <button type="button" className="btn peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 Tirar</button>
      </div>
    );
  }
  if (p.tipo === 'salvacion') {
    return (
      <div className="mesa-tv-pend">
        <b>{ABREV_CAR[p.car]} · {p.condicion} (CD {p.cd})</b>
        <span>{nombre} · si la supera, se acaba</span>
        <button type="button" className="btn peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 Tirar</button>
      </div>
    );
  }
  if (p.tipo === 'recarga') {
    return (
      <div className="mesa-tv-pend">
        <b>Recarga · {p.nombre} ({p.minimo}-6)</b>
        <span>{nombre}</span>
        <button type="button" className="btn peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 Tirar 1d6</button>
      </div>
    );
  }
  const x = p.efecto;
  return (
    <div className="mesa-tv-pend">
      <b>{x.formula} {x.cura ? 'de curación' : x.tipoDano ? `de ${x.tipoDano}` : 'de daño'} · {p.nombre}</b>
      <span>{nombre} · {x.momento === 'fin' ? 'al acabar su turno' : 'al empezar su turno'}</span>
      <span className="mesa-tv-pend-botones">
        <button type="button" className="btn peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 Tirar y aplicar</button>
        <button type="button" className="btn sec peq" disabled={ocupado} onClick={() => onTirar(false)} title="Este turno no le hace nada (superó la salvación, el trol recibió fuego…)">Sin efecto</button>
      </span>
    </div>
  );
}

// ── La barra de mano de una criatura (Máster) ────────────────────

/** Acción, adicional y reacción con los iconos de siempre; las gastadas, apagadas. */
export function EconomiaActor({ actorId, tam = 22 }: { actorId?: string; tam?: number }) {
  const { estado } = useCofre();
  const eco = actorId ? economiaDe(estado, actorId) : null;
  const gastada = (r: Recurso) => !!eco?.[r];
  const tipos: Exclude<Recurso, 'objeto'>[] = ['accion', 'adicional', 'reaccion'];
  return (
    <span className="bm-eco" aria-label="Acción, acción adicional y reacción">
      {tipos.map((t) => (
        <span key={t} className={gastada(t) ? 'gastada' : ''} title={gastada(t) ? 'Gastada en este turno' : 'Libre'}><IconoAccion tipo={t} tam={tam} /></span>
      ))}
    </span>
  );
}

/** Su bloque, en la barra: acciones con sus dados, legendarias, reacciones y anunciar conjuro. */
export function BarraCriatura({ a }: { a: Actor }) {
  const { estado, usarLegendaria, reaccionCriatura, anunciarConjuro } = useCofre();
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const i = (estado.instancias ?? []).find((x) => x.id === a.id);
  const c = a.plantilla;
  if (!i || !c) return <p className="mesa-vacio bm-sin">Esta criatura no tiene bloque en el bestiario.</p>;
  const fallo = (error: string | null) => { if (error) avisar(error, true); };
  const acciones = c.habilidades.filter((h) => h.tipo === 'accion' && h.nombre);
  const reacciones = c.habilidades.filter((h) => h.tipo === 'reaccion' && h.nombre);
  const legMax = legendariasMax(estado, i);
  const legUsadas = i.legendarias?.usadas ?? 0;
  const anunciar = (ev: MouseEvent) => menu(ev, [
    { titulo: `${a.nombre} lanza un conjuro` },
    { nodo: <AnunciarConjuro onAnunciar={(nombre, nivel) => fallo(anunciarConjuro(a.id, nombre, nivel))} /> },
  ]);
  return (
    <div className="bm-criatura" role="group" aria-label={`El bloque de ${a.nombre}`}>
      {acciones.length > 0 && (
        <div className="bm-cri-col">
          <span className="bm-cri-cab">Acciones</span>
          <ul>
            {acciones.map((h) => (
              <li key={h.id} title={h.descripcion ?? h.detalle ?? ''}>
                <IconoAccion tipo="accion" tam={16} /><b>{h.nombre}</b>
                <TiradasCriatura h={h} origen={i} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="bm-cri-col">
        {legMax > 0 && (
          <>
            <span className="bm-cri-cab">Legendarias</span>
            <span className="bm-cri-leg" role="group" aria-label={`Acciones legendarias: ${legMax - legUsadas} de ${legMax}`}>
              {Array.from({ length: legMax }, (_, n) => {
                const libre = n < legMax - legUsadas;
                return (
                  <button key={n} type="button" className={libre ? 'libre' : ''} title={libre ? 'Gastar una acción legendaria' : 'Devolver una acción legendaria'}
                    aria-label={libre ? 'Gastar una acción legendaria' : 'Devolver una acción legendaria'}
                    onClick={() => fallo(usarLegendaria(a.id, libre ? 1 : -1))} />
                );
              })}
            </span>
          </>
        )}
        {reacciones.length > 0 && <span className="bm-cri-cab">Reacción</span>}
        {reacciones.map((h) => (
          <button key={h.id} type="button" className="btn sec peq bm-cri-rea" title={h.descripcion ?? ''} onClick={() => fallo(reaccionCriatura(a.id, h.id))}>
            <IconoAccion tipo="reaccion" tam={16} />{h.nombre}
          </button>
        ))}
        <button type="button" className="btn sec peq" onClick={anunciar} title="Sale su tarjeta en el registro y, a quien pueda, el Contrahechizo">✦ Anunciar conjuro</button>
      </div>
    </div>
  );
}

function AnunciarConjuro({ onAnunciar }: { onAnunciar: (nombre: string, nivel: number) => void }) {
  const [nombre, setNombre] = useState('');
  const [nivel, setNivel] = useState(1);
  const vale = nombre.trim().length > 0;
  return (
    <span className="mesa-tv-amano conjuro">
      <input type="text" value={nombre} placeholder="Conjuro" aria-label="Conjuro" onChange={(ev) => setNombre(ev.target.value)}
        onKeyDown={(ev) => { if (ev.key === 'Enter' && vale) { ev.preventDefault(); onAnunciar(nombre.trim(), nivel); } }} />
      <select value={nivel} aria-label="Nivel" onChange={(ev) => setNivel(Number(ev.target.value))}>
        {Array.from({ length: 10 }, (_, n) => <option key={n} value={n}>{n === 0 ? 'Truco' : `Nivel ${n}`}</option>)}
      </select>
      <button type="button" className="btn peq" disabled={!vale} onClick={() => onAnunciar(nombre.trim(), nivel)}>Anunciar</button>
    </span>
  );
}
