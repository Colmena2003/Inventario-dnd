// La barra de mano de la Mesa (A5.9), con la composición de la de Baldur's Gate 3: a la izquierda el token (su imagen de
// token, con la vida y la CA) y las armas que lleva equipadas; en medio la rejilla libre de acciones, conjuros y objetos,
// con la cresta encima (acción, adicional, reacción y los espacios de conjuro por nivel) y la franja de lo que le afecta
// flotando sobre su extremo derecho; a la derecha el candado de edición y más y menos filas (1 a 5), Pasar turno y el
// cofre. Todo sale de la ficha (domain/barraMano.ts); cómo la ha colocado cada uno se guarda en su navegador.
//
// Con el candado abierto la rejilla se edita como el inventario: cada icono se arrastra a cualquier casilla (encima de
// otro, se cambian), los separadores se arrastran entre columnas, la × aparta el icono a la bandeja de quitados y desde
// ella se devuelve arrastrándolo a una casilla (o con su +).

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { actorDe, type Actor } from '../../domain/actor';
import { afiliacionDe } from '../../domain/hudMesa';
import {
  cambiarFilas, colocarBarra, columnasValidas, contenidoBarra, devolverEntrada, FILAS_MAX, FILAS_MIN, GRUPOS_BARRA, idHab, idObj, zonaDe,
  leerDisposicion, moverACasilla, moverDivisor, quitarEntrada, type Casilla, type Colocacion, type DisposicionBarra, type GrupoBarra,
} from '../../domain/barraMano';
import { espaciosDe, nivelDeConjuro, opcionesDe } from '../../domain/conjuros';
import { conjurosDeObjetos, espaciosDeObjetos } from '../../domain/conjurosObjeto';
import { tiradasDe } from '../../domain/habilidades';
import { hoja as hojaDe, type AtaqueArma } from '../../domain/hoja';
import { bonosDeHoja } from '../../domain/lanzamiento';
import { PREFIJO_NATURAL } from '../../domain/mecanicasRasgo';
import { agotado, recetaDe } from '../../domain/rasgosAuto';
import type { HabilidadPj, Objeto, Personaje } from '../../domain/tipos';
import { objetoCura } from '../../domain/uso';
import { primerNombre } from '../../domain/reglas';
import { modoVida } from '../../domain/vidaToken';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { muerteDeActor } from '../../domain/fichasVista';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { CasillaEspacios, ROMANO } from '../EspaciosConjuro';
import { iconoArma, iconoBg3, recursoDeRasgo } from '../iconosBg3';
import { estiloTipo, textoBoton, textoOpcion, useAccionesRasgo, useTirarRasgo } from '../Habilidades';
import { UI } from '../iconos';
import { DADOS } from '../iconosJuego';
import { DialogoLanzar } from '../LanzarConjuro';
import { useLienzo } from '../lienzo';
import { useMenuContextual } from '../Menu';
import { Icono, IconoObjeto } from '../piezas';
import { TiroAtaque } from '../TirarArma';
import { Token } from '../Token';
import { enCombate } from '../../domain/accionesComunes';
import { IconoComun, MovimientoBarra, useAccionesComunes, type ComunBarra } from './MovimientoBarra';
import { DialogoRasgo } from '../UsarRasgo';
import { EconomiaActor } from './CombateMesa';
import { BarraCriatura } from '../criatura/BarraCriatura';
import { fichaArma, fichaHabilidad, fichaObjeto, iconoHabilidad, useInfoHud, type FichaInfo } from './InfoHud';
import { FilaInsignias } from './Insignias';
import { MedallonClase } from './MedallonClase';
import { costesArma, costesHabilidad, costesObjeto, sinPagar, type CosteBarra } from '../../domain/costesBarra';
import { CostesIcono, textoCostes } from './CostesIcono';

/** La ficha de un botón del HUD (sin daño ni costes): su nombre y lo que hace. */
const fichaBoton = (nombre: string, descripcion?: string, ayuda?: string): FichaInfo => ({ nombre, tono: 'neutro', ...(descripcion ? { descripcion } : {}), ...(ayuda ? { ayuda } : {}) });

const clave = (pjId: string) => `cofre:barra-mano:${pjId}`;
/** Lo que ocupa todo lo que no es la rejilla en una pantalla de 1920 (token, armas, cápsula, botones y márgenes). */
const RESTO_ANCHO = 860;
const PASO = 48;

/** A quién enseña la barra: un jugador, a su personaje; el Máster, a quien le toca. */
export function useQuienBarra(esDm: boolean) {
  const { estado, rol } = useCofre();
  const enc = estado.encuentro;
  const turno = enc?.activo ? enc.turno : null;
  const propio = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  const id = propio?.id ?? (esDm ? turno : null);
  return {
    id, turno, propio, enc,
    a: id ? actorDe(estado, id) : undefined,
    pj: id ? estado.personajes.find((p) => p.id === id) : undefined,
    teToca: !!propio && turno === propio.id,
  };
}

/** Cómo ha colocado la barra este navegador para ese personaje. */
export function useDisposicionBarra(pjId: string | null | undefined) {
  const leer = () => { try { return leerDisposicion(pjId ? localStorage.getItem(clave(pjId)) : null); } catch { return leerDisposicion(null); } };
  const [d, setD] = useState<DisposicionBarra>(leer);
  // Otro personaje (el Máster sigue los turnos): su colocación
  useEffect(() => { setD(leer()); }, [pjId]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambiar = (f: (d: DisposicionBarra) => DisposicionBarra) => setD((x) => {
    const n = f(x);
    if (n !== x && pjId) { try { localStorage.setItem(clave(pjId), JSON.stringify(n)); } catch { /* solo esta sesión */ } }
    return n;
  });
  return [d, cambiar] as const;
}

/** Las columnas que caben de verdad en la barra, medidas en pantalla (null hasta medirlas): el tope de las previstas. */
const CtxColumnas = createContext<number | null>(null);
/** Lo que la rejilla ocupa además de sus columnas: el marco (5 + 1 por lado) y los dos separadores (12 + 4 cada uno), menos el último hueco. */
const MARCO_REJILLA = 12 + 2 * 16 - 4;

/** Las columnas de la rejilla que caben en este lienzo (en tableta, las mínimas, y se desplaza). */
export function useColumnasBarra() {
  const { ancho, compacto } = useLienzo();
  const medidas = useContext(CtxColumnas);
  if (compacto) return columnasValidas(0);
  const previstas = (ancho - RESTO_ANCHO) / PASO;
  // Las previstas para el diseño, salvo que no quepan: entonces las que caben
  return columnasValidas(medidas === null ? previstas : Math.min(previstas, medidas));
}

/**
 * Mide cuántas columnas caben en la barra: su ancho menos lo que ocupa todo lo demás (token, armas, movimiento,
 * controles, Pasar turno, márgenes). Con la constante de 1920 la rejilla se salía por debajo del aro de Pasar turno en
 * cuanto lo de alrededor era más ancho de lo previsto (más armas, el movimiento en combate…).
 */
function useMedirColumnas(activo: boolean) {
  const cuerpo = useRef<HTMLDivElement>(null);
  const [columnas, setColumnas] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = cuerpo.current;
    if (!activo || !el) { setColumnas(null); return; }
    const medir = () => {
      const cs = getComputedStyle(el);
      const hijos = [...el.children].filter((h): h is HTMLElement => h instanceof HTMLElement && getComputedStyle(h).position !== 'absolute');
      if (!hijos.some((h) => h.classList.contains('bm-centro'))) return;
      const otros = hijos.filter((h) => !h.classList.contains('bm-centro')).reduce((s, h) => s + h.offsetWidth, 0);
      const hueco = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (parseFloat(cs.columnGap) || 0) * (hijos.length - 1) - otros;
      const n = Math.floor((hueco - MARCO_REJILLA) / PASO);
      setColumnas((c) => (c === n ? c : n));
    };
    const ro = new ResizeObserver(medir);
    const observar = () => {
      ro.disconnect();
      ro.observe(el);
      for (const h of el.children) if (!h.classList.contains('bm-centro')) ro.observe(h);
    };
    observar();
    const mo = new MutationObserver(() => { observar(); medir(); });
    mo.observe(el, { childList: true });
    medir();
    return () => { ro.disconnect(); mo.disconnect(); };
  }, [activo]);
  return [cuerpo, columnas] as const;
}

interface Props {
  esDm: boolean;
  abierta: boolean;
  compacto: boolean;
  onAlternar: () => void;
  disposicion: DisposicionBarra;
  onDisposicion: (f: (d: DisposicionBarra) => DisposicionBarra) => void;
}

export function BarraMano({ esDm, abierta, compacto, onAlternar, disposicion, onDisposicion }: Props) {
  const { estado, pasarTurno, terminarTurno } = useCofre();
  const avisar = useAvisar();
  const { a, pj, propio, teToca, turno, enc, id } = useQuienBarra(esDm);
  const [editando, setEditando] = useState(false);
  const info = useInfoHud();
  const puedePasar = esDm ? !!enc?.activo : teToca;
  const pasar = () => {
    const error = esDm ? pasarTurno(1) : propio ? terminarTurno(propio.id) : null;
    if (error) avisar(error, true);
  };
  const { compacto: lienzoCompacto } = useLienzo();
  const [cuerpo, columnasMedidas] = useMedirColumnas(abierta && !lienzoCompacto);
  const tituloPasar = !enc?.activo ? 'Pasar turno (sin combate)' : puedePasar ? (esDm ? 'Pasar al siguiente turno' : 'Terminar mi turno') : 'Pasar turno (aún no es tu turno)';

  const mando = (
    <div className="bm-mando">
      <button type="button" className={`bm-pasar ${teToca ? 'brilla' : ''}`} disabled={!puedePasar} onClick={pasar} aria-label={esDm ? 'Pasar turno' : 'Terminar mi turno'}
        {...info(() => fichaBoton(esDm ? 'Pasar turno' : 'Terminar mi turno', tituloPasar), 'izquierda')}>
        <span className="bm-pasar-esfera">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" /></svg>
        </span>
      </button>
    </div>
  );

  return (
    <div className={`mesa-tv-barra bm ${abierta ? 'abierta' : 'plegada'} ${editando ? 'editando' : ''}`} role="region" aria-label="Barra de mano">
      <button type="button" className="bm-asa" aria-expanded={abierta} aria-label={abierta ? 'Plegar la barra de mano' : 'Abrir la barra de mano'} onClick={onAlternar}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="mesa-flecha"><path d="M6 15l6-6 6 6" /></svg>
      </button>
      {!abierta ? <div className="bm-cuerpo plegada">{mando}</div> : (
        <CtxColumnas.Provider value={columnasMedidas}>
        <div ref={cuerpo} className="bm-cuerpo" style={{ '--filas': disposicion.filas } as CSSProperties}>
          <div className="bm-izq">
            {a ? (
              <div className="bm-quien" aria-label={`${a.nombre}${teToca ? ' · ¡te toca!' : esDm && !propio ? ' · le toca' : ''}`}>
                <Token nombre={a.nombre} token={a.tokenUrl} actorId={a.id} color={pj?.color} tam={compacto ? 66 : 104} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                  modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje: !!pj })} ca={a.ca} bando={afiliacionDe(estado, a.id)} turno={teToca || (esDm && !!turno && turno === id)} caido={a.caido} muerte={muerteDeActor(estado, a.id)} />
                {pj && <MedallonClase p={pj} />}
                {a.velocidad.caminar !== undefined && !enCombate(estado, a.id) && <span className="bm-vel" aria-label="Velocidad"><b>{a.velocidad.caminar}</b> pies</span>}
              </div>
            ) : null}
            {a && <MovimientoBarra a={a} />}
            {!a && (
              <p className="mesa-vacio bm-sin">{esDm ? 'Cuando empiece el combate, aquí verás a quien le toque.' : 'Elige tu personaje para tener su barra de mano.'}</p>
            )}
            {pj && <Armas p={pj} a={a} />}
          </div>
          {pj
            ? <Centro p={pj} a={a} d={disposicion} onD={onDisposicion} editando={editando} onEditar={() => setEditando((v) => !v)} />
            : <CentroVacio a={a} d={disposicion} onD={onDisposicion} esDm={esDm} />}
          {mando}
        </div>
        </CtxColumnas.Provider>
      )}
    </div>
  );
}

function Candado({ abierto }: { abierto: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={abierto ? 'M8 10V7a4 4 0 0 1 7.6-1.7' : 'M8 10V7a4 4 0 0 1 8 0v3'} />
      <rect x="5.5" y="10" width="13" height="10" rx="1.5" />
      <path d="M12 14v2.5" />
    </svg>
  );
}

/** La cápsula de la derecha: el candado de edición y una fila más o menos. */
function Controles({ editando, onEditar, filas, onFilas }: { editando?: boolean; onEditar?: () => void; filas: number; onFilas: (delta: number) => void }) {
  const info = useInfoHud();
  return (
    <div className="bm-controles" role="group" aria-label="Colocar la barra">
      <button type="button" className={`bm-ctl ${editando ? 'on' : ''}`} aria-pressed={!!editando} onClick={onEditar} disabled={!onEditar}
        aria-label={editando ? 'Bloquear la barra' : 'Desbloquear la barra'}
        {...info(() => (editando ? fichaBoton('Bloquear la barra', 'Deja los iconos donde están.') : fichaBoton('Desbloquear la barra', 'Mover iconos y separadores, quitar y devolver.')), 'izquierda')}>
        <Candado abierto={!!editando} />
      </button>
      <button type="button" className="bm-ctl" onClick={() => onFilas(1)} disabled={filas >= FILAS_MAX} aria-label="Una fila más" {...info(() => fichaBoton('Una fila más', `Tiene ${filas} de ${FILAS_MAX}.`), 'izquierda')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg>
      </button>
      <button type="button" className="bm-ctl" onClick={() => onFilas(-1)} disabled={filas <= FILAS_MIN} aria-label="Una fila menos" {...info(() => fichaBoton('Una fila menos', `Tiene ${filas} de ${FILAS_MAX}.`), 'izquierda')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
      </button>
    </div>
  );
}

/**
 * Las armas que lleva equipadas, junto al token: cuerpo a cuerpo arriba, a distancia y desarmado abajo. Detrás, las que
 * le dan sus rasgos (el mordisco, las garras y la cola de la Bestia, la Cuchilla psíquica…): mecanicasRasgo.ts.
 */
function casillasArmas(h: ReturnType<typeof hojaDe>) {
  const de = (r: AtaqueArma['ranura'], i: number) => h.ataques.find((x) => x.ranura === r && x.indice === i);
  const casillas: { a?: AtaqueArma; vacia: string }[] = [
    { a: de('cuerpoACuerpo', 0), vacia: 'Mano principal: sin arma' },
    { a: de('cuerpoACuerpo', 1), vacia: 'Mano secundaria: sin arma' },
    { a: de('distancia', 0), vacia: 'A distancia: sin arma' },
    { a: h.desarmado, vacia: '' },
    ...h.naturales.map((a) => ({ a, vacia: '' })),
  ];
  return casillas;
}

/**
 * Las acciones comunes que van junto a las armas: las que son un ataque (Empujar, Agarrar) ocupan los huecos de las armas
 * que no lleva, como en BG3; el resto, y las que no caben, van a la rejilla.
 */
function repartoComunes(h: ReturnType<typeof hojaDe>, comunes: ComunBarra[]) {
  const huecos = casillasArmas(h).filter((x) => !x.a).length;
  const deAtaque = comunes.filter((x) => x.c.ataque).slice(0, huecos);
  return { enArmas: deAtaque, enRejilla: comunes.filter((x) => !deAtaque.includes(x)) };
}

/** Una acción común en una casilla (de las armas): clic, con la acción; clic derecho, con la adicional si un rasgo lo deja. */
function CasillaComun({ x }: { x: ComunBarra }) {
  const info = useInfoHud();
  return (
    <button type="button" className={`bm-casilla bm-ic comun ${x.on ? 'on' : ''} ${sinPagar(x.costes) ? 'agotado' : ''}`} aria-label={[x.c.nombre, textoCostes(x.costes)].filter(Boolean).join(' · ')}
      {...info(x.ficha, 'arriba')} onClick={() => x.hacer(false)}
      onContextMenu={(e) => { e.preventDefault(); if (x.conAdicional) x.hacer(true); }}>
      <IconoComun c={x.c} tam={30} />
      <CostesIcono costes={x.costes} />
    </button>
  );
}

function Armas({ p, a: actor }: { p: Personaje; a?: Actor }) {
  const { estado } = useCofre();
  const info = useInfoHud();
  const h = useMemo(() => hojaDe(estado, p), [estado, p]);
  const comunes = useAccionesComunes(actor);
  const natural = (x: AtaqueArma) => x.objeto.id.startsWith(PREFIJO_NATURAL);
  const casillas = casillasArmas(h);
  const enArmas = [...repartoComunes(h, comunes).enArmas];
  return (
    <div className="bm-armas" role="group" aria-label="Armas equipadas">
      {casillas.map(({ a, vacia }, i) => {
        if (!a) {
          const x = enArmas.shift();
          return x ? <CasillaComun key={i} x={x} /> : <span key={i} className="bm-casilla vacia" aria-label={vacia || undefined} />;
        }
        const o = estado.objetos.find((x) => x.id === a.objeto.id);
        // Una imagen propia del objeto manda; si no, el icono de BG3 de su arma base; si no, el genérico
        const bg3 = o ? iconoArma(o) : natural(a) ? null : iconoBg3('glifo:desarmado');
        const costes = costesArma(estado, p.id);
        const icono = (tam: number) => (o?.imagenUrl ? <img src={o.imagenUrl} alt="" /> : bg3 ? <img src={bg3} alt="" draggable={false} />
          : o ? <IconoObjeto icono={o.icono} size={tam} /> : <Icono d={natural(a) ? UI.garra : UI.mano} size={tam - 2} />);
        return (
          <TiroAtaque key={i} p={p} a={a} className={`bm-casilla bm-ic arma ${sinPagar(costes) ? 'agotado' : ''}`} eventos={info(() => fichaArma(a, o, <span className="ih-icono-arma">{icono(72)}</span>), 'arriba')}>
            {icono(28)}
            <CostesIcono costes={costes} />
          </TiroAtaque>
        );
      })}
    </div>
  );
}

/**
 * Los recursos de clase en la cresta, junto a los espacios de conjuro, como en la barra de BG3: ki, puntos de
 * hechicería, furia, canalizar divinidad, inspiración bárdica, dados de superioridad… Cada uno con su icono del juego
 * repetido tantas veces como tenga (apagados los gastados); de 7 en adelante, uno solo con la cifra.
 */
function RecursosClase({ p }: { p: Personaje }) {
  const info = useInfoHud();
  const recursos = useMemo(() => {
    const vistos = new Map<string, { nombre: string; icono: string; max: number; quedan: number }>();
    for (const h of p.habilidades ?? []) {
      if (h.usosMax == null || h.usosMax <= 0 || h.conjuro) continue;
      const r = recursoDeRasgo(h.nombre);
      if (!r || vistos.has(r.clave)) continue;
      vistos.set(r.clave, { nombre: r.nombre, icono: r.icono, max: h.usosMax, quedan: Math.max(0, Math.min(h.usosMax, h.usos ?? h.usosMax)) });
    }
    return [...vistos.values()];
  }, [p.habilidades]);
  if (!recursos.length) return null;
  return (
    <span className="bm-recursos" role="group" aria-label="Recursos de clase">
      {recursos.map((r) => (
        <span key={r.nombre} className={`bm-rec ${r.quedan === 0 ? 'agotado' : ''}`} tabIndex={0} aria-label={`${r.nombre}: quedan ${r.quedan} de ${r.max}`}
          {...info(() => ({ icono: <img src={r.icono} alt="" width={64} height={64} />, nombre: r.nombre, categoria: 'Recurso de clase', tono: 'neutro', titular: `${r.quedan} de ${r.max}` }), 'arriba')}>
          {r.max > 6
            ? <><img src={r.icono} alt="" draggable={false} className={r.quedan === 0 ? 'gastado' : ''} /><b>{r.quedan}</b></>
            : Array.from({ length: r.max }, (_, i) => <img key={i} src={r.icono} alt="" draggable={false} className={i >= r.quedan ? 'gastado' : ''} />)}
        </span>
      ))}
    </span>
  );
}

/** La franja de lo que le afecta ahora (concentración, efectos, condiciones), flotando encima de la barra: las insignias. */
const Efectos = ({ a }: { a: Actor }) => <div className="bm-ins"><FilaInsignias actor={a} tam={32} lado="arriba" sinTono /></div>;

/** Acción, acción adicional y reacción, con cuántas tiene y cuántas le quedan (CombateMesa.tsx, EconomiaActor). */
const Economia = ({ actorId }: { actorId?: string }) => <EconomiaActor actorId={actorId} tam={34} />;

/** Las pistas de la rejilla: una de 44 por columna y una estrecha delante de cada separador. */
function pistas(c: Colocacion) {
  const tpl: string[] = [];
  const pistaDe: number[] = [];
  const divisorEn: number[] = [];
  for (let col = 0; col < c.columnas; col++) {
    if (c.divisores.includes(col)) { divisorEn.push(tpl.length + 1); tpl.push('12px'); }
    pistaDe.push(tpl.length + 1);
    tpl.push('44px');
  }
  return { plantilla: tpl.join(' '), pistaDe, divisorEn };
}

/**
 * El fondo de cada zona de la rejilla (acciones | conjuros | objetos), de separador a separador, con su nombre grabado
 * arriba: así se ve cuánto sitio tiene cada grupo y cambia en cuanto se mueve un separador.
 */
function Zonas({ c, pistaDe }: { c: Colocacion; pistaDe: number[] }) {
  return (
    <>
      {GRUPOS_BARRA.map((g) => {
        const [ini, fin] = zonaDe(g.id, c.divisores, c.columnas);
        if (fin <= ini) return null;
        return <span key={g.id} className={`bm-zona z-${g.id}`} data-n={g.nombre} aria-hidden="true" style={{ gridColumn: `${pistaDe[ini]} / ${pistaDe[fin - 1] + 1}`, gridRow: '1 / -1' }} />;
      })}
    </>
  );
}

/** La bandeja vacía (una criatura en su turno, o nadie): la misma rejilla, sin iconos. */
function CentroVacio({ a, d, onD, esDm }: { a?: Actor; d: DisposicionBarra; onD: (f: (d: DisposicionBarra) => DisposicionBarra) => void; esDm: boolean }) {
  const { estado } = useCofre();
  const columnas = useColumnasBarra();
  const c = useMemo(() => colocarBarra([], d, columnas), [d, columnas]);
  const { plantilla, pistaDe, divisorEn } = pistas(c);
  return (
    <>
      <div className="bm-centro">
        <div className="bm-cresta"><Economia actorId={a?.id} /></div>
        {a && <Efectos a={a} />}
        {a && esDm && !estado.personajes.some((p) => p.id === a.id) ? <BarraCriatura a={a} /> : (
        <div className="bm-bandeja" style={{ gridTemplateColumns: plantilla } as CSSProperties}>
          <Zonas c={c} pistaDe={pistaDe} />
          {c.celdas.map((fila, f) => fila.map((_, col) => <span key={`${f}-${col}`} className="bm-casilla vacia" style={{ gridRow: f + 1, gridColumn: pistaDe[col] }} />))}
          {divisorEn.map((p, i) => <span key={i} className="bm-divisor" style={{ gridColumn: p }} />)}
        </div>
        )}
      </div>
      <Controles filas={d.filas} onFilas={(n) => onD((x) => cambiarFilas(x, c, n))} />
    </>
  );
}

/** `doble`: se usa con doble clic (los objetos, que se gastan), no con un clic ni con el botón derecho; con el teclado, Intro. */
type Celda = { id: string; nombre: string; icono: ReactNode; pista: string; agotado: boolean; costes: CosteBarra[]; numeral?: string; cuenta?: string; tinte?: string; doble?: boolean; accion: (e: MouseEvent) => void; ficha: () => FichaInfo };

/** La rejilla libre de un personaje, con la cresta y los efectos encima y la cápsula de controles a su derecha. */
function Centro({ p, a, d, onD, editando, onEditar }: {
  p: Personaje; a?: Actor; d: DisposicionBarra; onD: (f: (d: DisposicionBarra) => DisposicionBarra) => void; editando: boolean; onEditar: () => void;
}) {
  const { estado, usar } = useCofre();
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const tirar = useTirarRasgo();
  const columnas = useColumnasBarra();
  const info = useInfoHud();
  const h = useMemo(() => hojaDe(estado, p), [estado, p]);
  const bonos = useMemo(() => bonosDeHoja(h), [h]);
  const acciones = useAccionesRasgo(p, bonos);
  const comunes = useAccionesComunes(a);
  const extra = useMemo(() => espaciosDeObjetos(estado, p), [estado, p]);
  const deObjetos = useMemo(() => conjurosDeObjetos(estado, p), [estado, p]);
  const cont = useMemo(() => contenidoBarra(p.habilidades ?? [], deObjetos, estado.objetos, p.id), [p.habilidades, deObjetos, estado.objetos, p.id]);
  const { niveles, pacto } = espaciosDe(p, extra, h.edicion);
  const [lanzando, setLanzando] = useState<HabilidadPj | null>(null);
  const [usando, setUsando] = useState<HabilidadPj | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const arrastrado = useRef<string | null>(null);
  const rejilla = useRef<HTMLDivElement>(null);

  const lanzar = (e: MouseEvent, x: HabilidadPj) => {
    if (!x.conjuro) { acciones.enviar(x); return; }
    const opciones = opcionesDe(p, x, extra, h.edicion);
    if (!opciones.length) { avisar(x.conjuro.innato ? `${x.nombre}: sin usos` : `${x.nombre}: no quedan espacios de nivel ${x.conjuro.nivel} o superior`, true); return; }
    if (acciones.automatico) { setLanzando(x); return; }
    if (opciones.length === 1) { acciones.lanzar(x, opciones[0]); return; }
    menu(e, [{ titulo: 'Lanzar con' }, ...opciones.map((o) => ({ texto: textoOpcion(o), icono: UI.rayo, onClick: () => acciones.lanzar(x, o) }))]);
  };
  const usarRasgo = (e: MouseEvent, x: HabilidadPj) => {
    // Lo que la app resuelve sola (la Furia, Segundo aliento, Imposición de manos, maniobras…): su diálogo, como en el
    // cofre, que gasta el uso y pone su efecto
    const receta = recetaDe(estado, p, x);
    if (receta) {
      if (agotado(x, receta)) { avisar(`${x.nombre}: sin usos${x.recarga ? ` (vuelve con un ${x.recarga.toLowerCase()})` : ''}`, true); return; }
      setUsando(x);
      return;
    }
    menu(e, [
      { titulo: x.nombre },
      ...tiradasDe(x).map((t) => ({ texto: `Tirar ${textoBoton(t, bonos)}`, icono: DADOS.d20, onClick: () => tirar(p, x, t) })),
      ...(x.usosMax != null ? [{ texto: `Gastar un uso (quedan ${x.usos ?? x.usosMax})`, icono: UI.menos, onClick: () => { if (acciones.gastar(x, -1)) acciones.enviar(x); } }] : []),
      { texto: 'Enseñar en el registro', icono: UI.ojo, onClick: () => acciones.enviar(x) },
    ]);
  };
  const usarObjeto = (e: MouseEvent, o: Objeto) => {
    const hacer = (objetivo?: string) => { const r = usar(o.id, p.id, objetivo); if (r.ok) avisar(r.texto); else avisar(r.motivo, true); };
    // Lo que cura se puede dar a un compañero (a uno caído, sobre todo): como en BG3, se elige a quién
    const otros = estado.personajes.filter((x) => x.id !== p.id);
    if (!objetoCura(o) || !otros.length) { hacer(); return; }
    menu(e, [
      { titulo: o.nombre },
      { texto: p.pvActual <= 0 ? 'Usarla tú (estás caído)' : 'Bebértela tú', icono: UI.mas, onClick: () => hacer() },
      ...otros.map((x) => ({
        texto: `Dársela a ${primerNombre(x.nombre)} · ${Math.max(0, x.pvActual)} PV${x.pvActual <= 0 ? ' · caído' : ''}`,
        icono: UI.mas, onClick: () => hacer(x.id),
      })),
    ]);
  };

  const celdaHab = (x: HabilidadPj, conjuro: boolean): Celda => {
    const est = estiloTipo(x.tipo);
    const nivel = conjuro ? nivelDeConjuro(x) : 0;
    const usos = x.usosMax != null ? x.usos ?? x.usosMax : undefined;
    const sinRecurso = conjuro ? !!x.conjuro && !opcionesDe(p, x, extra, h.edicion).length : usos === 0;
    // Como en BG3: también se oscurece si este turno ya no le queda la acción (o la adicional, o la reacción) que cuesta
    const costes = costesHabilidad(estado, p.id, x);
    const agotado = sinRecurso || sinPagar(costes);
    return {
      id: idHab(x), nombre: x.nombre, tinte: est.c, agotado, costes,
      icono: iconoHabilidad(x, 30),
      pista: [x.nombre, x.coste, conjuro ? (nivel ? `nivel ${nivel}` : 'truco') : '', usos !== undefined ? `${usos}/${x.usosMax} usos` : '', sinRecurso ? (conjuro ? 'sin espacios' : 'sin usos') : '', textoCostes(costes)].filter(Boolean).join(' · '),
      numeral: conjuro && nivel ? ROMANO[nivel] : undefined,
      cuenta: usos !== undefined && (!conjuro || x.usosGratis) ? String(usos) : undefined,
      accion: (e) => (conjuro ? lanzar(e, x) : usarRasgo(e, x)),
      ficha: () => fichaHabilidad(x, bonosDeHoja(h, x), { agotado, ayuda: conjuro ? 'Clic: lanzar' : 'Clic: usar', ...(conjuro ? {} : { lema: recetaDe(estado, p, x)?.lema }) }),
    };
  };
  const celdaObj = (o: Objeto): Celda => {
    const costes = costesObjeto(estado, p.id, o);
    return {
    id: idObj(o), nombre: o.nombre, agotado: (o.cargasMax != null && (o.cargas ?? o.cargasMax) <= 0) || sinPagar(costes), costes,
    icono: o.imagenUrl ? <img src={o.imagenUrl} alt="" draggable={false} /> : <IconoObjeto icono={o.icono} size={28} />,
    pista: [o.nombre, o.cargasMax != null ? `${o.cargas ?? o.cargasMax}/${o.cargasMax} cargas` : '', o.cantidad > 1 ? `×${o.cantidad}` : '', textoCostes(costes)].filter(Boolean).join(' · '),
    cuenta: o.cargasMax != null ? String(o.cargas ?? o.cargasMax) : o.cantidad > 1 ? String(o.cantidad) : undefined,
    doble: true,
    accion: (e) => usarObjeto(e, o),
    ficha: () => fichaObjeto(o, o.imagenUrl ? <img src={o.imagenUrl} alt="" /> : <IconoObjeto icono={o.icono} size={72} />),
    };
  };
  // Las acciones comunes (Correr, Retirarse, Esquivar…), detrás de sus rasgos, con el icono de BG3
  const celdaComun = (x: ComunBarra): Celda => ({
    id: `comun:${x.c.id}`, nombre: x.c.nombre, agotado: sinPagar(x.costes), costes: x.costes,
    icono: <IconoComun c={x.c} tam={30} />,
    pista: [x.c.nombre, textoCostes(x.costes), x.conAdicional ? 'clic derecho: con la adicional' : ''].filter(Boolean).join(' · '),
    accion: (e) => x.hacer(e.type === 'contextmenu' && x.conAdicional),
    ficha: x.ficha,
  });
  const todas: { celda: Celda; grupo: GrupoBarra }[] = [
    ...cont.acciones.map((x) => ({ celda: celdaHab(x, false), grupo: 'acciones' as const })),
    ...repartoComunes(h, comunes).enRejilla.map((x) => ({ celda: celdaComun(x), grupo: 'acciones' as const })),
    ...cont.conjuros.map((x) => ({ celda: celdaHab(x, true), grupo: 'conjuros' as const })),
    ...cont.objetos.map((o) => ({ celda: celdaObj(o), grupo: 'objetos' as const })),
  ];
  const porId = new Map(todas.map((x) => [x.celda.id, x.celda]));
  const c = colocarBarra(todas.map((x) => ({ id: x.celda.id, grupo: x.grupo })), d, columnas);
  const { plantilla, pistaDe, divisorEn } = pistas(c);
  const apartados = [...c.quitados, ...c.sinSitio];

  // Arrastrar iconos (desde una casilla o desde la bandeja) a cualquier casilla
  const empezar = (e: DragEvent, id: string) => {
    arrastrado.current = id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };
  const soltarEn = (e: DragEvent, casilla: Casilla) => {
    e.preventDefault();
    setSobre(null);
    const id = arrastrado.current;
    arrastrado.current = null;
    if (id) onD((x) => moverACasilla(x, c, id, casilla));
  };
  const soltarEnBandeja = (e: DragEvent) => {
    e.preventDefault();
    const id = arrastrado.current;
    arrastrado.current = null;
    if (id && !c.quitados.includes(id)) onD((x) => quitarEntrada(x, c, id));
  };

  // Arrastrar un separador: cae en el borde de columna más cercano al puntero
  const arrastrarDivisor = (e: PointerEvent, cual: 0 | 1) => {
    if (!editando) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const mover = (ev: globalThis.PointerEvent) => {
      const celdas = [...(rejilla.current?.querySelectorAll<HTMLElement>('[data-fila="0"]') ?? [])];
      const borde = celdas.filter((x) => { const r = x.getBoundingClientRect(); return r.left + r.width / 2 < ev.clientX; }).length;
      onD((x) => moverDivisor(x, c, cual, borde));
    };
    const fin = () => { el.removeEventListener('pointermove', mover); el.removeEventListener('pointerup', fin); el.removeEventListener('pointercancel', fin); };
    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerup', fin);
    el.addEventListener('pointercancel', fin);
  };

  return (
    <>
      <div className="bm-centro">
        <div className="bm-cresta">
          <Economia actorId={p.id} />
          {(niveles.length > 0 || pacto) && (
            <span className="bm-espacios" role="group" aria-label="Espacios de conjuro">
              {niveles.map((x) => <CasillaEspacios key={x.nivel} nivel={x.nivel} max={x.max} usados={x.usados} extra={x.extra} nombre={`Nivel ${x.nivel}`} />)}
              {pacto && <CasillaEspacios nivel={pacto.nivel} max={pacto.max} usados={pacto.usados} tono="pacto" nombre={`Magia del pacto, nivel ${pacto.nivel}`} />}
            </span>
          )}
          <RecursosClase p={p} />
        </div>
        {a && <Efectos a={a} />}
        {editando && (
          <div className="bm-apartados" onDragOver={(e) => { if (arrastrado.current) e.preventDefault(); }} onDrop={soltarEnBandeja} aria-label="Fuera de la barra">
            <span className="bm-apartados-t">{apartados.length ? 'Fuera de la barra' : 'Suelta aquí para quitar'}</span>
            {apartados.map((idE) => {
              const x = porId.get(idE)!;
              return (
                <span key={idE} className="bm-casilla bm-ic fuera" draggable onDragStart={(e) => empezar(e, idE)} style={x.tinte ? { '--t': x.tinte } as CSSProperties : undefined} aria-label={`${x.pista} · arrástralo a una casilla`}>
                  {x.icono}
                  {c.quitados.includes(idE) && (
                    <button type="button" className="bm-quitar devolver" aria-label={`Devolver ${x.nombre} a la barra`} onClick={() => onD((dd) => devolverEntrada(dd, idE))}>+</button>
                  )}
                </span>
              );
            })}
          </div>
        )}
        <div ref={rejilla} className="bm-bandeja" style={{ gridTemplateColumns: plantilla } as CSSProperties}>
          <Zonas c={c} pistaDe={pistaDe} />
          {c.celdas.map((fila, f) => fila.map((idE, col) => {
            const k = `${f}-${col}`;
            const estilo = { gridRow: f + 1, gridColumn: pistaDe[col] } as CSSProperties;
            const destino = {
              'data-fila': f,
              onDragOver: (e: DragEvent) => { if (arrastrado.current) { e.preventDefault(); setSobre(k); } },
              onDragLeave: () => setSobre((s) => (s === k ? null : s)),
              onDrop: (e: DragEvent) => soltarEn(e, [f, col]),
            };
            if (!idE) return <span key={k} className={`bm-casilla vacia ${sobre === k ? 'sobre' : ''}`} style={estilo} {...destino} />;
            const x = porId.get(idE)!;
            return (
              <span key={k} className={`bm-casilla bm-ic ${x.agotado ? 'agotado' : ''} ${sobre === k ? 'sobre' : ''}`} style={{ ...estilo, ...(x.tinte ? { '--t': x.tinte } : {}) } as CSSProperties}
                draggable={editando} onDragStart={(e) => empezar(e, idE)} onDragEnd={() => { arrastrado.current = null; setSobre(null); }} {...destino}>
                <button type="button" className="bm-ic-btn" aria-label={editando ? `${x.nombre} · arrástralo a otra casilla` : x.pista} tabIndex={editando ? -1 : undefined}
                  {...(editando ? {} : info(x.ficha, 'arriba'))}
                  onClick={(e) => { if (!editando && (!x.doble || e.detail === 0)) x.accion(e); }}
                  onDoubleClick={(e) => { if (!editando && x.doble) x.accion(e); }}
                  onContextMenu={(e) => { e.preventDefault(); if (!editando && !x.doble) x.accion(e); }}>
                  {x.icono}
                  {x.numeral && <i className="bm-numeral">{x.numeral}</i>}
                  {x.cuenta && <b className="bm-cuenta">{x.cuenta}</b>}
                  <CostesIcono costes={x.costes} />
                </button>
                {editando && (
                  <button type="button" className="bm-quitar" aria-label={`Quitar ${x.nombre} de la barra`} onClick={() => onD((dd) => quitarEntrada(dd, c, idE))}>×</button>
                )}
              </span>
            );
          }))}
          {divisorEn.map((pista, i) => (
            <span key={i} className={`bm-divisor ${editando ? 'movil' : ''}`} style={{ gridColumn: pista }} role={editando ? 'separator' : undefined}
              aria-label={editando ? `Separador ${i === 0 ? 'de acciones y conjuros' : 'de conjuros y objetos'}: arrástralo` : undefined}
              onPointerDown={(e) => arrastrarDivisor(e, i as 0 | 1)} />
          ))}
        </div>
        {lanzando && <DialogoLanzar p={p} h={lanzando} onCerrar={() => setLanzando(null)} />}
        {usando && recetaDe(estado, p, usando) && <DialogoRasgo p={p} h={usando} receta={recetaDe(estado, p, usando)!} onCerrar={() => setUsando(null)} />}
      </div>
      <Controles editando={editando} onEditar={onEditar} filas={d.filas} onFilas={(n) => onD((x) => cambiarFilas(x, c, n))} />
    </>
  );
}
