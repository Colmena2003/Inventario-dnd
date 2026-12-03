// El combate en el tablero (M-4, diseno/CombateMesa.dc.html). Todo en los bordes del mapa, sin ventanas:
//   · la cinta de iniciativa de arriba: los que esperan su tirada (en gris), «Tirar las criaturas» y «Empezar» del
//     Máster, clic en un retrato para centrar su ficha, la marca de la guarida (solo el Máster), el reloj del turno y
//     el menú de la ronda (seguir el turno, reloj, terminar el combate);
//   · encima de la barra de mano, lo que hay que tirar en el turno (tarjetas) y el «Tirar iniciativa» del jugador;
//   · la barra de mano de una criatura (Máster): sus acciones clicables, legendarias, reacciones y anunciar conjuro;
//   · la cámara que sigue al que actúa y el aviso de la guarida al cruzar el 20; los atajos Intro y F.
// La lógica pura está en domain/combateMesa.ts; el motor, en iniciativa.ts, turnos.ts y porTurno.ts.

import { TipoDanoBg3 } from '../danoBg3';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent, type MutableRefObject, type RefObject } from 'react';
import { afiliacionDe, NOMBRE_AFILIACION, reordenarIniciativa } from '../../domain/hudMesa';
import { actorDe, type Actor } from '../../domain/actor';
import { estadoMuerte } from '../../domain/automatizacion';
import { centroDeActor, criaturasConGuarida, cruzaGuarida, esperandoDe, huecoGuarida, pendientesPara, tiempoRestante } from '../../domain/combateMesa';
import { origenesRecurso, RECURSOS_TURNO, recursoDe } from '../../domain/economia';
import { enCombate } from '../../domain/accionesComunes';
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
import { ACCIONES, IconoAccion } from '../IconoAccion';
import { fichaRecurso, useInfoHud, type FichaInfo } from './InfoHud';
import { FilaInsignias } from './Insignias';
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

/// ── La cinta de iniciativa ───────────────────────────────────────

/**
 * Anima los cambios de sitio de los hijos con `data-id` de una lista (FLIP): cada uno parte de donde estaba y se desliza
 * al nuevo; el que salta de la cabeza a la cola (acaba de actuar) se desvanece y entra por la derecha. Sin movimiento si
 * el sistema pide menos animaciones.
 */
function useDeslizar(lista: RefObject<HTMLElement>, clave: string) {
  const antes = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const el = lista.current;
    if (!el) return;
    const quieto = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const ahora = new Map<string, number>();
    const hijos = [...el.querySelectorAll<HTMLElement>(':scope > [data-id]')];
    for (const h of hijos) ahora.set(h.dataset.id!, h.getBoundingClientRect().left);
    if (!quieto) {
      for (const h of hijos) {
        const x0 = antes.current.get(h.dataset.id!);
        const x1 = ahora.get(h.dataset.id!)!;
        if (x0 === undefined || Math.abs(x0 - x1) < 1) continue;
        const salta = x1 - x0 > h.offsetWidth * 2.5;
        h.animate(salta
          ? [{ transform: 'translateX(46px) scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }]
          : [{ transform: `translateX(${x0 - x1}px)` }, { transform: 'none' }],
        { duration: salta ? 520 : 460, easing: 'cubic-bezier(.22,.8,.3,1)', delay: salta ? 140 : 0, fill: 'backwards' });
      }
    }
    antes.current = ahora;
  }, [clave, lista]);
}

/**
 * La cinta de iniciativa, arriba y en medio, flotando sobre el mapa (a lo BG3): un retrato por participante con su token
 * entero, su tirada en una placa y el color de su lado en el filo de la placa (azul la party, verde aliados, rojo
 * enemigos, amarillo neutrales). Quien actúa va primero, más grande e iluminado, con la marca debajo; al pasar el turno
 * todos se deslizan un puesto a la izquierda y el que ha acabado se va al final, tras la marca de la ronda siguiente.
 * Solo existe mientras hay combate. El Máster tiene a la derecha sus mandos: cambiar el orden, volver, avanzar el turno
 * y terminar el combate.
 */
export function CintaIniciativa({ esDm, onCentrar, seguir, onSeguir }: {
  esDm: boolean; onCentrar: (id: string) => void; seguir: boolean; onSeguir: () => void;
}) {
  const { estado, rol, pasarTurno, tirarIniciativa, fijarIniciativa, quitarDeIniciativa, empezarCombate, terminarCombate, hacerMesa } = useCofre();
  const info = useInfoHud();
  const fichaPuesto = (nombre: string, categoria: string, ayuda: string): FichaInfo => ({ nombre, categoria, tono: 'neutro', ayuda });
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const { compacto } = useLienzo();
  const [agrupar, setAgrupar] = useState(true);
  const [tirando, setTirando] = useState(false);
  // El Máster elige un token con un clic para enseñarlo con Mayús + Z (también vale dejar el ratón encima)
  const [sel, setSel] = useState<string | null>(null);
  // «Cambiar el orden»: el orden que va dejando el Máster al arrastrar, hasta que lo guarda
  const [reorden, setReorden] = useState<string[] | null>(null);
  const arrastrado = useRef<string | null>(null);
  const lista = useRef<HTMLOListElement>(null);
  const enc = estado.encuentro;
  const orden = ordenVisible(estado, esDm);
  const esperan = esperandoDe(estado, esDm);
  const turno = enc?.activo ? enc.turno : null;
  const cinta = reorden
    ? reorden.flatMap((id) => { const item = orden.find((p) => p.id === id); return item ? [{ item, vuelta: false }] : []; })
    : ordenDesdeTurno(orden, turno);
  useDeslizar(lista, cinta.map((x) => x.item.id).join('|') + (reorden ? '#' : ''));
  if (!enc || (orden.length === 0 && esperan.length === 0)) return null;
  const propio = rol?.tipo === 'jugador' ? rol.personajeId : null;
  const fallo = (error: string | null | undefined) => { if (error) avisar(error, true); };
  const guarida = esDm && !reorden && criaturasConGuarida(estado).length > 0 ? huecoGuarida(orden) : null;
  const criaturasEsperan = esperan.filter((id) => !estado.personajes.some((p) => p.id === id));
  const tam = (actua: boolean) => (compacto ? (actua ? 56 : 42) : (actua ? 78 : 56));
  const vida = (pj: boolean) => modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje: pj });

  const tirar = async (ids: string[], o: { sorprendidos?: string[]; agrupar?: boolean } = {}) => {
    if (tirando || !ids.length) return;
    setTirando(true);
    try { fallo(await tirarIniciativa(ids, o)); } finally { setTirando(false); }
  };
  const sacar = (id: string) => {
    if (enc.orden.some((p) => p.id === id)) fallo(quitarDeIniciativa([id]));
    if (enc.esperando?.includes(id)) fallo(hacerMesa({ tipo: 'fuera-del-combate', actorIds: [id] }));
  };
  const terminar = () => { if (window.confirm('¿Terminar el combate? Se olvidan la iniciativa y las rondas.')) fallo(terminarCombate()); };
  const guardarOrden = () => {
    if (!reorden) return;
    const cambios = reordenarIniciativa(enc.orden, [...reorden, ...enc.orden.map((p) => p.id).filter((id) => !reorden.includes(id))]);
    if (!cambios) { avisar('Ese orden no cabe en las iniciativas posibles', true); return; }
    for (const c of cambios) { const error = fijarIniciativa(c.id, c.iniciativa); if (error) { avisar(error, true); break; } }
    setReorden(null);
  };
  const menuDe = (ev: MouseEvent, id: string, espera: boolean) => {
    if (!esDm || reorden) return;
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
      ] : []),
    ]);
  };
  // Arrastrar en «Cambiar el orden»: al pasar por encima de otro, el arrastrado ocupa su puesto
  const arrastre = (id: string) => (!reorden ? {} : {
    draggable: true,
    onDragStart: (ev: DragEvent) => { arrastrado.current = id; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', id); },
    onDragOver: (ev: DragEvent) => {
      const a = arrastrado.current;
      if (!a) return;
      ev.preventDefault();
      if (a === id) return;
      setReorden((r) => {
        if (!r) return r;
        const sin = r.filter((x) => x !== a);
        const i = sin.indexOf(id) + (r.indexOf(a) < r.indexOf(id) ? 1 : 0);
        return [...sin.slice(0, i), a, ...sin.slice(i)];
      });
    },
    onDrop: (ev: DragEvent) => { ev.preventDefault(); arrastrado.current = null; },
    onDragEnd: () => { arrastrado.current = null; },
  });
  const marcaGuarida = (k: string) => (
    <li key={k} data-id={k} className="ini-guarida" title="Acciones de guarida: actúan en la iniciativa 20 y pierden los empates (solo lo ves tú)">
      <span aria-hidden="true">✦</span><b>20</b>
    </li>
  );

  return (
    <div className={`mesa-tv-ini ${reorden ? 'reordenando' : ''}`} role="region" aria-label="Orden de iniciativa">
      <button type="button" className="mesa-ronda" title={`${enc.activo ? `Ronda ${enc.ronda}` : 'Aún no ha empezado'} · clic: seguir el turno${esDm ? ' y reloj del turno' : ''}`}
        onClick={menuRonda} onContextMenu={(ev) => { ev.preventDefault(); menuRonda(ev); }}>
        <span>Ronda</span><b>{enc.activo ? enc.ronda : '–'}</b>
      </button>
      <ol ref={lista} className="ini-lista">
        {cinta.map(({ item: p, vuelta }, i) => {
          const a = actorDe(estado, p.id);
          if (!a) return null;
          const pj = estado.personajes.find((x) => x.id === p.id);
          const actua = !reorden && !!turno && turno === p.id;
          const oculta = !pj && !!estado.instancias?.find((x) => x.id === p.id)?.oculta;
          const marca = !reorden && vuelta && !cinta[i - 1]?.vuelta;
          const idx = orden.indexOf(p);
          const af = afiliacionDe(estado, p.id);
          // La guarida, delante del primero que actúa por debajo de 20 (o detrás del último)
          const guaridaAntes = guarida !== null && idx === guarida;
          const guaridaDespues = guarida !== null && guarida === orden.length && idx === orden.length - 1;
          return [
            marca ? <li key="ronda-sig" data-id="ronda-sig" className="ini-ronda" title={`Ronda ${enc.ronda + 1}`}><span><b>{enc.ronda + 1}</b></span></li> : null,
            guaridaAntes ? marcaGuarida('guarida-a') : null,
            <li key={p.id} data-id={p.id} className={`ini-p af-${af} ${actua ? 'turno' : ''} ${vuelta ? 'hecho' : ''} ${oculta ? 'oculta' : ''}`}
              aria-current={actua ? 'step' : undefined}
              aria-label={`${a.nombre} · iniciativa ${p.iniciativa}`}
              {...info(() => fichaPuesto(a.nombre, `Iniciativa ${p.iniciativa} · ${NOMBRE_AFILIACION[af]}${oculta ? ' · oculta' : ''}`, reorden ? 'Arrástralo a su puesto' : `Clic: ver su ficha en el mapa${esDm ? ' · Mayús + Z: enseñarlo · Clic derecho: más' : ''}`), 'abajo')}
              onClick={() => { if (reorden) return; onCentrar(p.id); if (esDm) setSel((x) => (x === p.id ? null : p.id)); }}
              onContextMenu={(ev) => menuDe(ev, p.id, false)} {...arrastre(p.id)}>
              <span className="ini-retrato">
                <Token nombre={a.nombre} token={a.tokenUrl} actorId={a.id} seleccionado={esDm && sel === p.id} color={pj?.color} tam={tam(actua)} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                  modoVida={vida(!!pj)} ca={pj || esDm ? a.ca : undefined} bando={af} turno={actua} caido={a.caido} />
                <span className="ini-ins" onClick={(ev) => ev.stopPropagation()}><FilaInsignias actor={a} max={3} tam={17} lado="abajo" sinTono /></span>
              </span>
              <span className="ini-placa"><b>{p.iniciativa}</b></span>
              {actua && enc.reloj ? <Reloj desde={enc.turnoDesde} segundos={enc.reloj} /> : null}
            </li>,
            guaridaDespues ? marcaGuarida('guarida-d') : null,
          ];
        })}
        {!reorden && esperan.map((id) => {
          const a = actorDe(estado, id);
          if (!a) return null;
          const pj = estado.personajes.find((x) => x.id === id);
          const mio = !!propio && propio === id;
          const af = afiliacionDe(estado, id);
          return (
            <li key={`esp-${id}`} data-id={`esp-${id}`} className={`ini-p af-${af} espera ${mio ? 'mia' : ''}`}
              aria-label={`${a.nombre} · sin iniciativa todavía`}
              {...info(() => fichaPuesto(a.nombre, 'Sin iniciativa todavía', mio ? 'Clic: tirarla' : esDm ? 'Clic derecho: tirarla, ponerla a mano o sacarlo' : 'Espera a tirar la iniciativa'), 'abajo')}
              onClick={() => { if (mio) void tirar([id]); else onCentrar(id); }}
              onContextMenu={(ev) => menuDe(ev, id, true)}>
              <span className="ini-retrato">
                <Token nombre={a.nombre} token={a.tokenUrl} actorId={a.id} color={pj?.color} tam={tam(false)} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                  modoVida={vida(!!pj)} ca={pj || esDm ? a.ca : undefined} bando={af} caido={a.caido} />
              </span>
              <span className="ini-placa"><b>?</b></span>
            </li>
          );
        })}
      </ol>
      {esDm && (
        <div className="ini-mando" role="group" aria-label="Mandos del Máster">
          {reorden ? (
            <>
              <button type="button" className="ini-btn texto pri" onClick={guardarOrden}>Guardar orden</button>
              <button type="button" className="ini-btn texto" onClick={() => setReorden(null)}>Cancelar</button>
            </>
          ) : (
            <>
              {criaturasEsperan.length > 0 && (
                <span className="ini-tirar">
                  <button type="button" className="ini-btn texto" disabled={tirando} onClick={() => void tirar(criaturasEsperan, { agrupar })}
                    title="Tira la iniciativa de las criaturas que esperan (la mesa enseña los dados)">Tirar criaturas</button>
                  <label title="Las criaturas iguales («Lobos») con una sola tirada"><input type="checkbox" checked={agrupar} onChange={(ev) => setAgrupar(ev.target.checked)} /> agrupar</label>
                </span>
              )}
              {!enc.activo && orden.length > 0 && (
                <button type="button" className="ini-btn texto pri" onClick={() => fallo(empezarCombate())}
                  title={esperan.length ? `Empezar ya (quedan sin tirar: ${esperan.map((id) => actorDe(estado, id)?.nombre).join(', ')}; pueden entrar luego)` : 'Empezar el combate'}>Empezar</button>
              )}
              <button type="button" className="ini-btn" disabled={orden.length < 2} onClick={() => { setSel(null); setReorden(enc.orden.filter((p) => orden.includes(p)).map((p) => p.id)); }}
                title="Cambiar el orden: arrastra los retratos a su puesto" aria-label="Cambiar el orden">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-3-3M20 16H6l3 3" /></svg>
              </button>
              {enc.activo && (
                <button type="button" className="ini-btn" onClick={() => fallo(pasarTurno(-1))} title="Volver al turno anterior (Mayús + Intro)" aria-label="Volver al turno anterior">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
                </button>
              )}
              {enc.activo && (
                <button type="button" className="ini-btn grande" onClick={() => fallo(pasarTurno(1))} title="Avanzar el turno (Intro)" aria-label="Avanzar el turno">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l6 6-6 6M12 6l6 6-6 6" /></svg>
                </button>
              )}
              <button type="button" className="ini-btn peligro" onClick={terminar} title="Terminar el combate" aria-label="Terminar el combate">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * «Tu turno»: al jugador al que le toca (solo a él) le cruza la pantalla un letrero rápido, como en BG3. No recoge el
 * ratón y se va solo en menos de dos segundos.
 */
export function AvisoTuTurno({ esDm }: { esDm: boolean }) {
  const { estado, rol } = useCofre();
  const propio = !esDm && rol?.tipo === 'jugador' ? rol.personajeId : null;
  const enc = estado.encuentro;
  const clave = propio && enc?.activo && enc.turno === propio ? `${enc.ronda}:${enc.turnoDesde ?? ''}` : null;
  const [visible, setVisible] = useState<string | null>(null);
  useEffect(() => {
    if (!clave) return;
    setVisible(clave);
    const t = setTimeout(() => setVisible(null), 1900);
    return () => clearTimeout(t);
  }, [clave]);
  if (!visible) return null;
  return (
    <div key={visible} className="mesa-tu-turno" role="status" aria-live="assertive">
      <i aria-hidden="true" /><b>Tu turno</b><i aria-hidden="true" />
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
  const { estado, rol, tirarIniciativa, tirarSalvacionMuerte, tirarSalvacionCondicion, resolverPendiente, resolverAreaTurno } = useCofre();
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
            if (p.tipo === 'area') return resolverAreaTurno(p, aplicar);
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
  if (p.tipo === 'area') {
    return (
      <div className="mesa-tv-pend area">
        <b>{p.salvacion ? `${ABREV_CAR[p.salvacion.car]} · ${p.nombre} (CD ${p.salvacion.cd})` : p.nombre}</b>
        <span>{nombre} · empieza su turno dentro del área</span>
        <span className="mesa-tv-pend-botones">
          <button type="button" className="btn peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 {p.salvacion ? 'Tirar salvación' : 'Tirar daño'}</button>
          <button type="button" className="btn sec peq" disabled={ocupado} onClick={() => onTirar(false)} title="Este turno no le afecta (ya lo recibió al entrar, está protegido…)">Sin efecto</button>
        </span>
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
      <b>{x.formula} {x.cura ? 'de curación' : x.tipoDano ? <>de <TipoDanoBg3 tipo={x.tipoDano} minusculas /></> : 'de daño'} · {p.nombre}</b>
      <span>{nombre} · {x.momento === 'fin' ? 'al acabar su turno' : 'al empezar su turno'}</span>
      <span className="mesa-tv-pend-botones">
        <button type="button" className="btn peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 Tirar y aplicar</button>
        <button type="button" className="btn sec peq" disabled={ocupado} onClick={() => onTirar(false)} title="Este turno no le hace nada (superó la salvación, el trol recibió fuego…)">Sin efecto</button>
      </span>
    </div>
  );
}

// ── La barra de mano de una criatura (Máster) ────────────────────

/**
 * Acción, adicional y reacción con los iconos de siempre, como en la referencia de BG3: cada tipo en su casilla y, dentro,
 * tantos iconos como tenga (uno grande; dos en fila; tres, dos y uno; cuatro, dos por dos; de cinco en adelante, uno con
 * la cifra de los que le quedan). En combate, los gastados se apagan. Cuántos tiene lo dice economia.ts (rasgos,
 * objetos, efectos como Acelerar y lo concedido en el turno, como la Oleada de acción).
 */
export function EconomiaActor({ actorId, tam = 36 }: { actorId?: string; tam?: number }) {
  const { estado } = useCofre();
  const info = useInfoHud();
  const combate = !!actorId && enCombate(estado, actorId);
  return (
    <span className="bm-eco racc" role="group" aria-label="Acción, acción adicional y reacción">
      {RECURSOS_TURNO.map((r) => {
        const x = actorId ? recursoDe(estado, actorId, r) : { max: 1, gastadas: 0, quedan: 1 };
        const quedan = combate ? x.quedan : x.max;
        const src = ACCIONES.find((y) => y.id === r)!;
        const muchas = x.max >= 5;
        const cls = `racc-casilla ${muchas ? 'muchas' : `n${Math.max(1, x.max)}`} ${quedan === 0 ? 'agotada' : ''}`;
        return (
          <span key={r} className={cls} tabIndex={0} style={{ '--e': `${tam}px` } as CSSProperties}
            aria-label={`${src.texto}: ${combate ? `quedan ${quedan} de ${x.max}` : `${x.max} por turno`}`}
            {...info(() => fichaRecurso(r, { ...x, quedan }, actorId ? origenesRecurso(estado, actorId, r) : [], combate), 'arriba')}>
            {muchas
              ? <><img src={src.src} alt="" draggable={false} className={quedan === 0 ? 'gastada' : ''} /><b>{quedan}</b></>
              : Array.from({ length: Math.max(1, x.max) }, (_, i) => <img key={i} src={src.src} alt="" draggable={false} className={i >= quedan ? 'gastada' : ''} />)}
          </span>
        );
      })}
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
