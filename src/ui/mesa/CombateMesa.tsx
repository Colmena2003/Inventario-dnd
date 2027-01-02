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
import { cuantos } from '../../domain/texto';
import { afiliacionDe, NOMBRE_AFILIACION, reordenarIniciativa as reordenarHuecos } from '../../domain/hudMesa';
import { actorDe } from '../../domain/actor';
import { estadoMuerte } from '../../domain/automatizacion';
import { centroDeActor, criaturasConGuarida, sinEnemigos, cruzaGuarida, esperandoDe, huecoGuarida, pendientesPara, tiempoRestante } from '../../domain/combateMesa';
import { origenesRecurso, RECURSOS_TURNO, recursoDe } from '../../domain/economia';
import { enCombate } from '../../domain/accionesComunes';
import { actua, ordenVisible } from '../../domain/iniciativa';
import { Confirmar } from '../Confirmar';
import { VentanaIniciativa } from './VentanaIniciativa';
import { ordenDesdeTurno } from '../../domain/mesaPaneles';
import { ABREV_CAR } from '../../domain/catalogo';
import { reglasMesaDe } from '../../domain/reglasMesa';
import type { Pendiente } from '../../domain/turnos';
import { modoVida } from '../../domain/vidaToken';
import { muerteDeActor } from '../../domain/fichasVista';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { ACCIONES } from '../IconoAccion';
import { puedePasarYa } from './avisoPasar';
import { fichaRecurso, useInfoHud, type FichaInfo } from './InfoHud';
import { FilaInsignias } from './Insignias';
import { useMenuContextual, type OpcionMenu } from '../Menu';
import { useLienzo } from '../lienzo';
import { Token } from '../Token';
import { TarjetaDivision, TarjetaMunicion, TarjetaOportunidad, TarjetaPaso, TarjetaPropuesta, TarjetaReaccion, TarjetaReplica, useSiguePaso } from './SiguePaso';
import { porRecoger } from '../../domain/municion';
import { fotoTurno, resumenTurno, type Foto, type ParteResumen } from '../../domain/resumenTurno';
import { enManoActual } from '../../store/enMano';
import { propsSenalar } from '../../store/senalado';
import type { ControlTablero } from './TableroLienzo';
import type { VistaEscena } from '../../tablero/vista';
import { pendientesPara as salvacionesQueEsperan, textoPendiente } from '../../domain/salvacionesPendientes';
import { BotonPendiente } from '../SalvarPendiente';
import { callarAtajo, tapado } from './teclasMesa';
import { MasAlLado } from '../MasAlLado';
import { EntradaNumero } from '../EntradaNumero';

const CLAVE_SEGUIR = 'cofre:mesa:seguir-turno';
const RELOJES = [30, 60, 120, 180, 300];
/** Lo que mide en pantalla, como poco, una casilla al centrar una ficha con F. */
const CASILLA_LEGIBLE = 64;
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
  return (actorId: string | null | undefined, acercar = false): boolean => {
    const c = centroDeActor(estado, escenaId, actorId, esDm);
    if (!c || !control.current) return false;
    const px = vista.pxCasilla, ox = vista.rejilla?.dx ?? 0, oy = vista.rejilla?.dy ?? 0;
    // «Acercar» (la tecla F): con el mapa muy alejado, hasta que la ficha se lea; nunca aleja
    control.current.mirar(ox + c.x * px, oy + c.y * px, undefined, acercar ? CASILLA_LEGIBLE / px : 0);
    return true;
  };
}

/**
 * Lo que pasa al cambiar de turno, en este navegador: la cámara sigue al nuevo (si «Seguir el turno») y, al Máster, el
 * aviso de la guarida si el turno ha cruzado la iniciativa 20. Y los atajos: Intro pasa o termina el turno (Mayús +
 * Intro: el anterior, el Máster) y F centra en quien actúa.
 */
export function useTurnoEnMesa(esDm: boolean, seguir: boolean, centrar: (id: string | null | undefined, acercar?: boolean) => boolean) {
  const { estado, rol, pasarTurno, terminarTurno } = useCofre();
  const avisar = useAvisar();
  const enc = estado.encuentro;
  const turno = enc?.activo ? enc.turno : null;
  const antes = useRef<string | null>(turno);
  const pasarTurnoRef = useRef(pasarTurno);
  pasarTurnoRef.current = pasarTurno;
  const vivo = useRef({ estado, centrar, seguir });
  vivo.current = { estado, centrar, seguir };
  useEffect(() => {
    const previo = antes.current;
    antes.current = turno;
    if (!turno || previo === turno) return;
    const { estado: e, centrar: c, seguir: s } = vivo.current;
    // Al empezar el combate, además se acerca: con el mapa entero a la vista, las fichas son puntos
    if (s) c(turno, !previo);
    // El turno cae en alguien que no puede actuar (una criatura derrotada y oculta que el jugador no veía al terminar su
    // turno, INC-12 n.º 1): el navegador del Máster lo pasa solo
    const pt = e.encuentro?.orden.find((p) => p.id === turno);
    if (esDm && pt && e.encuentro && !actua(e, pt, e.encuentro.ronda)) {
      const error = pasarTurnoRef.current(1);
      if (error) avisar(error, true);
      return;
    }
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
      // Ni mantenida (pasaba varios turnos), ni con una ventana o un cajón encima, ni sobre un botón con el foco del
      // teclado (Intro lo pulsa). Tras un clic con el ratón el botón ya no se queda el foco (useSoltarFocoTrasClic)
      const t = ev.target as HTMLElement | null;
      if (callarAtajo(ev) || (t && t.tagName === 'BUTTON')) return;
      const e = vivo.current.estado;
      const tu = e.encuentro?.activo ? e.encuentro.turno : null;
      if (ev.key.toLowerCase() === 'f' && !ev.shiftKey) {
        // Quien actúa; sin combate, la ficha que lleva el Máster o el personaje de cada jugador
        const a = tu ?? (esDm ? enManoActual()?.actorId : propio);
        if (a) { ev.preventDefault(); vivo.current.centrar(a, true); }
        return;
      }
      if (ev.key !== 'Enter' || !tu) return;
      if (!ev.shiftKey && (esDm || tu === propio) && !puedePasarYa(e, avisar)) { ev.preventDefault(); return; }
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
  const { estado, rol, pasarTurno, tirarIniciativa, fijarIniciativa, reordenarIniciativa, quitarDeIniciativa, empezarCombate, terminarCombate, hacerMesa } = useCofre();
  const info = useInfoHud();
  const fichaPuesto = (nombre: string, categoria: string, ayuda: string): FichaInfo => ({ nombre, categoria, tono: 'neutro', ayuda });
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const { compacto } = useLienzo();
  const [agrupar, setAgrupar] = useState(true);
  const [tirando, setTirando] = useState(false);
  // La ventana de la iniciativa de uno (desglose, tirar con opciones, corregir…) y la confirmación de terminar
  const [ventana, setVentana] = useState<string | null>(null);
  const [terminando, setTerminando] = useState(false);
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
  const abrir = (id: string) => {
    // El Máster, cualquiera; un jugador, los personajes (el suyo para cambiarlo; los demás, solo para ver de dónde sale)
    if (esDm || estado.personajes.some((p) => p.id === id)) setVentana(id);
  };
  const propio = rol?.tipo === 'jugador' ? rol.personajeId : null;
  const fallo = (error: string | null | undefined) => { if (error) avisar(error, true); };
  const guarida = esDm && !reorden && criaturasConGuarida(estado).length > 0 ? huecoGuarida(orden) : null;
  const criaturasEsperan = esperan.filter((id) => !estado.personajes.some((p) => p.id === id));
  const tam = (actua: boolean) => (compacto ? (actua ? 56 : 42) : (actua ? 78 : 56));
  const vida = (pj: boolean) => modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje: pj });

  const tirar = async (ids: string[], o: { sorprendidos?: string[]; agrupar?: boolean } = {}) => {
    if (tirando || !ids.length) return;
    setTirando(true);
    // Solo los que aún no la tienen: un doble clic o un retraso no la tiran dos veces
    try { fallo(await tirarIniciativa(ids, { ...o, siFalta: true, alHecho: (ps) => avisar(`Iniciativa tirada: ${ps.length === 1 ? `${actorDe(estado, ps[0].id)?.nombre ?? ''} ${ps[0].iniciativa}` : `${ps.length} participantes`}`) })); } finally { setTirando(false); }
  };
  const sacar = (id: string) => {
    if (enc.orden.some((p) => p.id === id)) fallo(quitarDeIniciativa([id]));
    if (enc.esperando?.includes(id)) fallo(hacerMesa({ tipo: 'fuera-del-combate', actorIds: [id] }));
  };
  const terminar = () => setTerminando(true);
  const guardarOrden = () => {
    if (!reorden) return;
    const cambios = reordenarHuecos(enc.orden, [...reorden, ...enc.orden.map((p) => p.id).filter((id) => !reorden.includes(id))]);
    if (!cambios) { avisar('Ese orden no cabe en las iniciativas posibles', true); return; }
    // Todo en una sola acción: si no se puede, no queda a medias
    const error = reordenarIniciativa(cambios);
    if (error) { avisar(error, true); return; }
    if (cambios.length) avisar('Orden guardado: cada cambio sale como ajuste del Máster');
    setReorden(null);
  };
  const menuDe = (ev: MouseEvent, id: string, espera: boolean) => {
    if (!esDm || reorden) return;
    ev.preventDefault();
    const nombre = actorDe(estado, id)?.nombre ?? '';
    const puesto = enc.orden.find((p) => p.id === id);
    menu(ev, [
      { titulo: nombre },
      { texto: espera ? 'Tirar con opciones… (ventaja, a mano)' : 'Ver y cambiar su iniciativa…', onClick: () => setVentana(id) },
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
            <li key={p.id} data-id={p.id} {...propsSenalar(p.id)} className={`ini-p af-${af} ${actua ? 'turno' : ''} ${vuelta ? 'hecho' : ''} ${oculta ? 'oculta' : ''}`}
              aria-current={actua ? 'step' : undefined}
              aria-label={`${a.nombre} · iniciativa ${p.iniciativa}`}
              {...info(() => fichaPuesto(a.nombre, `Iniciativa ${p.iniciativa} · ${NOMBRE_AFILIACION[af]}${oculta ? ' · oculta' : ''}`, reorden ? 'Arrástralo a su puesto' : `Clic: ver su ficha en el mapa · Clic en el número: de dónde sale${esDm ? ' · Mayús + Z: enseñarlo · Clic derecho: más' : ''}`), 'abajo')}
              onClick={() => { if (reorden) return; onCentrar(p.id); if (esDm) setSel((x) => (x === p.id ? null : p.id)); }}
              onContextMenu={(ev) => menuDe(ev, p.id, false)} {...arrastre(p.id)}>
              <span className="ini-retrato">
                <Token nombre={a.nombre} token={a.tokenUrl} actorId={a.id} seleccionado={esDm && sel === p.id} color={pj?.color} tam={tam(actua)} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                  modoVida={vida(!!pj)} ca={pj || esDm ? a.ca : undefined} bando={af} turno={actua} caido={a.caido} muerte={muerteDeActor(estado, a.id)} />
                <span className="ini-ins" onClick={(ev) => ev.stopPropagation()}><FilaInsignias actor={a} max={3} tam={17} lado="abajo" sinTono /></span>
              </span>
              <button type="button" className="ini-placa" aria-label={`Iniciativa ${p.iniciativa} de ${a.nombre}: ver de dónde sale${esDm || propio === p.id ? ' y cambiarla' : ''}`}
                title={p.detalle?.ajustes?.length ? `Con ajustes: ${p.detalle.ajustes.map((x) => `${x.motivo} ${x.valor > 0 ? '+' : ''}${x.valor}`).join(', ')}` : undefined}
                onClick={(ev) => { ev.stopPropagation(); if (!reorden) abrir(p.id); }}>
                <b>{p.iniciativa}</b>{p.detalle?.ajustes?.length ? <i className="ini-ajustada" aria-hidden="true">*</i> : null}
              </button>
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
            <li key={`esp-${id}`} data-id={`esp-${id}`} {...propsSenalar(id)} className={`ini-p af-${af} espera ${mio ? 'mia' : ''}`}
              aria-label={`${a.nombre} · sin iniciativa todavía`}
              {...info(() => fichaPuesto(a.nombre, 'Sin iniciativa todavía', mio ? 'Clic: tirarla · Clic derecho: con ventaja, a mano…' : esDm ? 'Clic derecho: tirarla, con opciones, a mano o sacarlo' : 'Espera a que su jugador la tire'), 'abajo')}
              onClick={() => { if (mio) void tirar([id]); else onCentrar(id); }}
              onContextMenu={(ev) => { if (mio) { ev.preventDefault(); setVentana(id); } else menuDe(ev, id, true); }}>
              <span className="ini-retrato">
                <Token nombre={a.nombre} token={a.tokenUrl} actorId={a.id} color={pj?.color} tam={tam(false)} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                  modoVida={vida(!!pj)} ca={pj || esDm ? a.ca : undefined} bando={af} caido={a.caido} muerte={muerteDeActor(estado, a.id)} />
              </span>
              <span className="ini-placa"><b>?</b></span>
            </li>
          );
        })}
      </ol>
      <MasAlLado fila={lista} quienes="en la iniciativa" />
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
              {/* Quien no está o no contesta: el Máster tira de una vez por los personajes que faltan */}
              {criaturasEsperan.length === 0 && esperan.length > 0 && (
                <button type="button" className="ini-btn texto" disabled={tirando} onClick={() => void tirar(esperan)}
                  title={`Tirar tú por quien falta: ${esperan.map((id) => actorDe(estado, id)?.nombre).join(', ')}`}>Tirar por {esperan.length === 1 ? actorDe(estado, esperan[0])?.nombre : `los ${esperan.length} que faltan`}</button>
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
                <button type="button" className="ini-btn grande" onClick={() => { if (puedePasarYa(estado, avisar)) fallo(pasarTurno(1)); }} title="Avanzar el turno (Intro)" aria-label="Avanzar el turno">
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
      {ventana && <VentanaIniciativa actorId={ventana} esDm={esDm} onCerrar={() => setVentana(null)} />}
      {terminando && (
        <Confirmar titulo="¿Terminar el combate?" confirmar="Terminar el combate" cancelar="Seguir con el combate" peligro
          onCancelar={() => setTerminando(false)}
          onConfirmar={() => { const error = terminarCombate(); if (error) avisar(error, true); else avisar('Combate terminado'); setTerminando(false); }}>
          <p>Se borra para toda la mesa:</p>
          <ul>
            <li>el orden de iniciativa ({orden.length} {orden.length === 1 ? 'participante' : 'participantes'}{esperan.length ? ` y ${esperan.length} sin tirar` : ''}) con sus tiradas y ajustes;</li>
            <li>{enc.activo ? `la ronda (${enc.ronda}) y de quién era el turno` : 'el combate preparado (aún no había empezado)'}{enc.reloj ? ', y el reloj del turno' : ''}.</li>
          </ul>
          <p>No se pierde nada más: los puntos de golpe, las condiciones y efectos, las criaturas y fichas del mapa y el registro se quedan como están. Si cancelas, el combate sigue igual.</p>
        </Confirmar>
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
  const [visible, setVisible] = useState<{ clave: string; texto: string } | null>(null);
  // Una ronda nueva, para todos (también el Máster): «Ronda 3». La primera no (ya lo dice empezar el combate)
  const ronda = enc?.activo ? enc.ronda : null;
  const rondaAntes = useRef(ronda);
  useEffect(() => {
    const antes = rondaAntes.current;
    rondaAntes.current = ronda;
    if (ronda == null || antes == null || ronda <= antes || ronda < 2 || clave) return;
    setVisible({ clave: `r${ronda}`, texto: `Ronda ${ronda}` });
    const t = setTimeout(() => setVisible(null), 1900);
    return () => clearTimeout(t);
  }, [ronda, clave]);
  useEffect(() => {
    if (!clave) return;
    // Si a la vez empieza una ronda nueva, lo dice también
    const nueva = enc?.ronda && enc.ronda >= 2 && rondaAntes.current !== null && clave.startsWith(`${enc.ronda}:`) && enc.turno === enc.orden?.[0]?.id;
    setVisible({ clave, texto: nueva ? `Ronda ${enc!.ronda} · Tu turno` : 'Tu turno' });
    const t = setTimeout(() => setVisible(null), 1900);
    return () => clearTimeout(t);
  }, [clave]); // eslint-disable-line react-hooks/exhaustive-deps
  // En otra pestaña (la ficha, un manual), el título de la web avisa: se quita al volver o al acabar el turno
  const tira = !!propio && esperandoDe(estado, false).includes(propio);
  const llama = clave ? '⚔ ¡Tu turno!' : tira ? '🎲 Tira iniciativa' : null;
  useEffect(() => {
    if (!llama) return;
    const normal = document.title;
    const poner = () => { document.title = document.hidden ? `${llama} · ${normal}` : normal; };
    poner();
    document.addEventListener('visibilitychange', poner);
    return () => { document.removeEventListener('visibilitychange', poner); document.title = normal; };
  }, [llama]);
  const resumen = useResumenTurno(propio, clave);
  return (
    <>
      {visible && (
        <div key={visible.clave} className="mesa-tu-turno" role="status" aria-live="assertive">
          <i aria-hidden="true" /><b>{visible.texto}</b><i aria-hidden="true" />
        </div>
      )}
      {resumen && (
        <p key={`r-${clave}`} className="mesa-resumen" role="status">
          <span>Desde tu último turno</span>
          {resumen.map((x, i) => <b key={i} className={x.tono}>{x.texto}</b>)}
        </p>
      )}
    </>
  );
}

/** Cuánto se queda el resumen de lo que ha pasado mientras esperabas. */
const RESUMEN_MS = 7000;

/**
 * Lo que le ha pasado a mi personaje desde que acabé mi turno (resumenTurno.ts): la foto se hace al dejar de ser mi
 * turno (o al empezar el combate) y se compara cuando vuelve a tocarme.
 */
function useResumenTurno(propio: string | null, clave: string | null): ParteResumen[] | null {
  const { estado } = useCofre();
  const activo = !!estado.encuentro?.activo;
  const vivo = useRef(estado);
  vivo.current = estado;
  const foto = useRef<Foto | null>(null);
  const [partes, setPartes] = useState<ParteResumen[] | null>(null);
  useEffect(() => {
    setPartes(null);
    if (!propio || !activo) { foto.current = null; return; }
    const ahora = fotoTurno(vivo.current, propio);
    if (!clave) { foto.current = ahora; return; }
    const r = foto.current && ahora ? resumenTurno(foto.current, ahora, vivo.current) : [];
    if (!r.length) return;
    setPartes(r);
    const t = setTimeout(() => setPartes(null), RESUMEN_MS);
    return () => clearTimeout(t);
  }, [propio, clave, activo]);
  return partes;
}

/** El número a mano, dentro del menú de clic derecho. */
function PonerAMano({ inicial, onPoner }: { inicial?: number; onPoner: (n: number) => void }) {
  const [v, setV] = useState(inicial !== undefined ? String(inicial) : '');
  const n = Number(v);
  const vale = v.trim() !== '' && Number.isInteger(n) && n >= -10 && n <= 50;
  return (
    <span className="mesa-tv-amano">
      <EntradaNumero value={v} min={-10} max={50} aria-label="Iniciativa" onChange={(ev) => setV(ev.target.value)}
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

/** El botón principal de cada tarjeta de encima de la barra: ni la ×, ni las opciones, ni los que están tirando (ni lo que no tiene vuelta atrás, .sin-tecla). */
const BOTON_QUE_TOCA = 'button.btn-oro:enabled:not(.sin-tecla), button.btn:not(.sec):enabled, button.apl-btn:enabled';

/** Lo pendiente del turno (tarjetas) y el «Tirar iniciativa» del jugador, pegados encima de la barra de mano. */
export function EncimaBarra({ esDm }: { esDm: boolean }) {
  const { estado, rol, tirarIniciativa, tirarSalvacionMuerte, tirarSalvacionCondicion, resolverPendiente, resolverAreaTurno, terminarCombate } = useCofre();
  const avisar = useAvisar();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [ventana, setVentana] = useState<string | null>(null);
  // El aviso de un área recién pulsado: lo que ponga en el registro se tira sin pedir otro toque
  const [seguido, setSeguido] = useState<{ actorId: string; salva: boolean; antes: ReadonlySet<string> } | null>(null);
  const esSeguido = (entradaId: string, salva: boolean) => !!seguido && seguido.salva === salva && !seguido.antes.has(entradaId);
  const personajes = rol?.tipo === 'jugador' ? [rol.personajeId] : [];
  const pendientes = pendientesPara(estado, { esDm, personajes });
  const mios = esperandoDe(estado, false).filter((id) => personajes.includes(id));
  // Las salvaciones (y golpes) que esperan a este jugador o, al Máster, a sus criaturas: dentro y fuera de combate
  const salvaciones = salvacionesQueEsperan(estado, { esDm, personajes });
  // Lo que sigue a lo que ha tirado quien mira (impacto, daño, aplicarlo) y lo que le proponen al Máster
  const sigue = useSiguePaso(esDm);
  // No queda ningún enemigo en pie: al Máster le sale terminar el combate, sin buscarlo en la cinta
  const claveGanado = esDm && sinEnemigos(estado) ? `${estado.encuentro?.orden.map((p) => p.id).join()}` : null;
  const [seguimos, setSeguimos] = useState<string | null>(null);
  const ganado = !!claveGanado && claveGanado !== seguimos && !sigue.pasos.length && !sigue.propuestas.length && !sigue.reacciones.length && !sigue.divisiones.length && !sigue.replicas.length;
  // D: el primer botón de lo que toca (tirar el daño, aplicarlo, la salvación, la iniciativa), sin ir a buscarlo
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'd' || e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (tapado(document, false)) return;
      const b = raiz.current?.querySelector<HTMLButtonElement>(BOTON_QUE_TOCA);
      if (b) { e.preventDefault(); b.click(); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  // El botón que pulsa la D lleva su letra (se repasa en cada pintado: la tarjeta de delante va cambiando)
  useEffect(() => {
    const b = raiz.current?.querySelector(BOTON_QUE_TOCA);
    raiz.current?.querySelectorAll('[data-tecla-d]').forEach((x) => { if (x !== b) x.removeAttribute('data-tecla-d'); });
    b?.setAttribute('data-tecla-d', '');
  });
  const recoger = personajes.filter((id) => porRecoger(estado, id).length);
  if (!ventana && !recoger.length && !pendientes.length && !mios.length && !salvaciones.length && !sigue.pasos.length && !sigue.propuestas.length && !sigue.oportunidades.length && !sigue.reacciones.length && !sigue.divisiones.length && !sigue.replicas.length && !ganado) return null;
  const hacer = async (clave: string, f: () => Promise<string | null>) => {
    if (ocupado) return;
    setOcupado(clave);
    try { const error = await f(); if (error) avisar(error, true); } finally { setOcupado(null); }
  };
  return (
    <div ref={raiz} className="mesa-tv-encima" role="region" aria-label="Lo que toca en este turno">
      {mios.map((id) => (
        <span key={`ini-${id}`} className="mesa-tv-ini-mia">
          <button type="button" className="btn pri mesa-tv-tirar-ini" disabled={!!ocupado} aria-busy={ocupado === `ini-${id}` || undefined}
            onClick={() => void hacer(`ini-${id}`, () => tirarIniciativa([id], { siFalta: true, alHecho: (ps) => avisar(`Tu iniciativa: ${ps[0]?.iniciativa}`) }))}>
            {ocupado === `ini-${id}` ? '🎲 Tirando…' : `🎲 Tirar iniciativa · ${actorDe(estado, id)?.nombre}`}
          </button>
          <button type="button" className="btn sec mesa-tv-ini-op" disabled={!!ocupado} onClick={() => setVentana(id)}
            title="Con ventaja o desventaja, con tus propios dados o solo el total">Opciones…</button>
        </span>
      ))}
      {ventana && <VentanaIniciativa actorId={ventana} esDm={esDm} onCerrar={() => setVentana(null)} />}
      {salvaciones.map((x) => (
        <div key={`salv-${x.entradaId}-${x.actorId}`} className="mesa-tv-pend salv">
          <b>{textoPendiente(x.pendiente, true)}</b>
          <span>{x.nombre} · {x.fuente}</span>
          <BotonPendiente entradaId={x.entradaId} actorId={x.actorId} pendiente={x.pendiente} alSalir={x.actorId === seguido?.actorId && esSeguido(x.entradaId, true)} />
        </div>
      ))}
      {sigue.oportunidades.map((x) => <TarjetaOportunidad key={x.id} x={x} onQuitar={sigue.quitar} />)}
      {sigue.replicas.map((x) => <TarjetaReplica key={`${x.entradaId}:${x.instanciaId}`} x={x} onQuitar={sigue.quitar} />)}
      {sigue.divisiones.map((x) => <TarjetaDivision key={`${x.entradaId}:${x.instanciaId}`} x={x} onQuitar={sigue.quitar} />)}
      {sigue.reacciones.map((x) => <TarjetaReaccion key={`${x.ataqueId}:${x.instanciaId}`} x={x} onQuitar={sigue.quitar} />)}
      {sigue.propuestas.map((x) => <TarjetaPropuesta key={x.id} x={x} onQuitar={sigue.quitar} />)}
      {sigue.pasos.map((x) => <TarjetaPaso key={`${x.id}:${x.paso}`} x={x} onQuitar={sigue.quitar} alSalir={x.paso === 'conjuro' && esSeguido(x.id, false)} />)}
      {recoger.map((id) => <TarjetaMunicion key={`muni-${id}`} personajeId={id} />)}
      {pendientes.map((p) => (
        <TarjetaPendiente key={claveDe(p)} p={p} ocupado={!!ocupado}
          onTirar={(aplicar) => void hacer(claveDe(p), () => {
            if (p.tipo === 'muerte') return tirarSalvacionMuerte(p.actorId);
            if (p.tipo === 'salvacion') return tirarSalvacionCondicion(p.actorId, p.clave);
            if (p.tipo === 'area') {
              setSeguido(aplicar && !p.tabla ? { actorId: p.actorId, salva: !!p.salvacion, antes: new Set((estado.registro ?? []).map((x) => x.id)) } : null);
              // Un momento para que salga su tarjeta; lo que se lance después lleva su propio botón
              return resolverAreaTurno(p, aplicar).finally(() => setTimeout(() => setSeguido(null), 1500));
            }
            return resolverPendiente(p, aplicar);
          })} />
      ))}
      {ganado && (
        <div className="mesa-tv-pend ganado">
          <b>No quedan enemigos en pie</b>
          <span>La vida, los efectos y las fichas se quedan como están</span>
          <div className="sigue-btns">
            {/* Sin la D: quien la pulsa dos veces al aplicar el último daño no puede acabar el combate sin querer */}
            <button type="button" className="btn-oro sin-tecla" onClick={() => { const error = terminarCombate(); avisar(error ?? 'Combate terminado', !!error); }}>Terminar el combate</button>
            <button type="button" className="btn sec peq" onClick={() => setSeguimos(claveGanado)}>Sigue</button>
          </div>
        </div>
      )}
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
        <span>{nombre}{pj && estadoMuerte(pj) === 'cayendo' ? ` · ${cuantos(m?.exitos ?? 0, 'éxito', 'éxitos')}, ${cuantos(m?.fallos ?? 0, 'fallo', 'fallos')}` : ''}</span>
        <button type="button" className="btn pri peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 Tirar</button>
      </div>
    );
  }
  if (p.tipo === 'salvacion') {
    return (
      <div className="mesa-tv-pend">
        <b>{ABREV_CAR[p.car]} · {p.condicion} (CD {p.cd})</b>
        <span>{nombre} · {p.cuando === 'lanzador' ? 'si la falla, desaparece en otro plano' : `si la supera, se acaba${p.siFalla ? `; si la falla, ${p.siFalla}` : ''}`}</span>
        <button type="button" className="btn pri peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 Tirar</button>
      </div>
    );
  }
  if (p.tipo === 'area') {
    return (
      <div className="mesa-tv-pend area">
        <b>{p.salvacion ? `${ABREV_CAR[p.salvacion.car]} · ${p.nombre} (CD ${p.salvacion.cd})` : p.nombre}</b>
        <span>{nombre} · {p.tabla ? 'empieza su turno: su conjuro cambia' : p.fin ? 'si acaba su turno dentro del área' : p.pies ? `ha hecho ${p.pies} pies por dentro` : p.entra ? 'ha entrado en el área' : 'está dentro del área: al entrar o al empezar su turno'}</span>
        <span className="mesa-tv-pend-botones">
          <button type="button" className="btn pri peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 {p.tabla ? 'Tirar en su tabla' : p.salvacion ? 'Tirar salvación' : 'Tirar daño'}</button>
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
        <button type="button" className="btn pri peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 Tirar 1d6</button>
      </div>
    );
  }
  const x = p.efecto;
  return (
    <div className="mesa-tv-pend">
      <b>{x.formula} {x.cura ? 'de curación' : x.tipoDano ? <>de <TipoDanoBg3 tipo={x.tipoDano} minusculas /></> : 'de daño'} · {p.nombre}</b>
      <span>{nombre} · {x.momento === 'fin' ? 'al acabar su turno' : 'al empezar su turno'}</span>
      <span className="mesa-tv-pend-botones">
        <button type="button" className="btn pri peq" disabled={ocupado} onClick={() => onTirar(true)}>🎲 Tirar y aplicar</button>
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

/** Anunciar un conjuro que no está en su ficha: sale su tarjeta y, a quien pueda, el Contrahechizo. */
export function AnunciarConjuro({ onAnunciar }: { onAnunciar: (nombre: string, nivel: number) => void }) {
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
      <button type="button" className="btn pri peq" disabled={!vale} onClick={() => onAnunciar(nombre.trim(), nivel)}>Anunciar</button>
    </span>
  );
}
