// La barra de mano de la Mesa (A5.9), con la composición de la de Baldur's Gate 3: a la izquierda el token (su imagen de
// token, con la vida y la CA) y las armas que lleva equipadas; en medio la rejilla libre de acciones, conjuros y objetos,
// con la cresta encima (acción, adicional, reacción y los espacios de conjuro por nivel) y la franja de lo que le afecta
// flotando sobre su extremo derecho; a la derecha el candado de edición y más y menos filas (1 a 5), Pasar turno y el
// cofre. Todo sale de la ficha (domain/barraMano.ts); cómo la ha colocado cada uno se guarda en su navegador.
// La rejilla es la misma para una criatura del Máster (mesa/RejillaBarra.tsx, criatura/BarraCriatura.tsx).

import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { lanzamientosPagados } from '../../domain/conjurosPagados';
import { actorDe, type Actor } from '../../domain/actor';
import { afiliacionDe } from '../../domain/hudMesa';
import { accionesActivas, esAccionActiva } from '../../domain/accionesActivas';
import { contenidoBarra, idHab, idObj, leerDisposicion, type DisposicionBarra } from '../../domain/barraMano';
import { espaciosDe, nivelDeConjuro, opcionesDe } from '../../domain/conjuros';
import { conjurosDeObjetos, espaciosDeObjetos } from '../../domain/conjurosObjeto';
import { textoRecarga, tiradasDe } from '../../domain/habilidades';
import { hoja as hojaDe, idObjetoDeAtaque, type AtaqueArma } from '../../domain/hoja';
import { bonosDeHoja } from '../../domain/lanzamiento';
import { paraCambiar } from '../../domain/invocaciones';
import { PREFIJO_NATURAL } from '../../domain/mecanicasRasgo';
import { esRasgoForma, habilidadesDeForma } from '../../domain/formaSalvaje';
import { mantieneForma } from '../../domain/polimorfar';
import { sinRasgosPropios } from '../../domain/transformaciones';
import { consumible, idConsumible, usosPorUnidad, usosQueQuedan } from '../../domain/consumibles';
import { costeDeRasgo } from '../../domain/circulosDruida';
import { pagaConForma, usosFormaDe } from '../../domain/formasDruida';
import { lemaDeRasgo } from '../../domain/misReacciones';
import { agotado, quedanDe, recetaDe } from '../../domain/rasgosAuto';
import { faltaElegirRaza } from '../../domain/elegirRaza';
import { objetivoUnico, usoDirecto } from '../../domain/recetaTexto';
import { gastoAPreguntar } from '../../domain/economia';
import type { HabilidadPj, Objeto, Personaje } from '../../domain/tipos';
import { sePuedeDar } from '../../domain/uso';
import { nivelTotal, primerNombre } from '../../domain/reglas';
import { turnosHasta } from '../../domain/combateMesa';
import { modoVida } from '../../domain/vidaToken';
import { agotadoRecurso, atacando } from '../../domain/economia';
import { restanteDe } from '../../domain/movimiento';
import { puedePasarYa } from './avisoPasar';
import { modoDe } from './Trazos';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { muerteDeActor } from '../../domain/fichasVista';
import { useCofre } from '../../store/cofre';
import { actorDeBarra, llevarEnMano, useEnMano } from '../../store/enMano';
import { useAvisar } from '../avisos';
import { useTeclasBarra } from './teclasBarra';
import { CasillaEspacios, ROMANO } from '../EspaciosConjuro';
import { iconoArma, iconoBg3, iconoBg3Archivo, iconoElegido, recursoDeRasgo } from '../iconosBg3';
import { estiloTipo, textoBoton, textoOpcion, useAccionesRasgo, useTirarRasgo } from '../Habilidades';
import { UI } from '../iconos';
import { DADOS } from '../iconosJuego';
import { DialogoLanzar } from '../LanzarConjuro';
import { DialogoOpcionRasgo, tieneOpcionesDeUso } from '../OpcionesRasgo';
import { DialogoLeerConjuro } from '../LeerConjuro';
import { useMenuContextual } from '../Menu';
import { Icono, IconoObjeto } from '../piezas';
import { TiroAtaque } from '../TirarArma';
import { useAtaqueMesa, useElegirMarcado } from './apuntarMesa';
import { Token } from '../Token';
import { enCombate } from '../../domain/accionesComunes';
import { IconoComun, MovimientoBarra, useAccionesComunes, type ComunBarra } from './MovimientoBarra';
import { DialogoRasgo } from '../UsarRasgo';
import { ArmasCriatura, CentroCriatura } from '../criatura/BarraCriatura';
import { fichaArma, fichaHabilidad, fichaObjeto, iconoHabilidad, useInfoHud, type FichaInfo } from './InfoHud';
import { Interruptores } from './AlGusto';
import { MedallonClase } from './MedallonClase';
import { useVistaObjeto } from './VistaObjetoMesa';
import { deIdHabilidadObjeto, habilidadesDeObjetos, poderLanzable } from '../../domain/habilidadesObjeto';
import { conArma, costesArma, costesHabilidad, costesObjeto, sinPagar } from '../../domain/costesBarra';
import { CostesIcono, textoCostes } from './CostesIcono';
import { useLienzo } from '../lienzo';
import { CasillaComun, CtxColumnas, fichaBoton, RejillaBarra, useMedirColumnas, type Celda, type CeldaEnGrupo } from './RejillaBarra';
import { Imagen } from '../Imagen';

export { useColumnasBarra } from './RejillaBarra';

const clave = (pjId: string) => `cofre:barra-mano:${pjId}`;

/** A quién enseña la barra: un jugador, a su personaje; el Máster, a la ficha que ha elegido o a quien le toca. */
export function useQuienBarra(esDm: boolean) {
  const { estado, rol } = useCofre();
  const enc = estado.encuentro;
  const turno = enc?.activo ? enc.turno : null;
  const propio = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  const enMano = useEnMano();
  // La elegida que ya no está (una criatura borrada) no deja la barra vacía: vuelve a quien actúa
  const elegido = esDm ? actorDeBarra(enMano, turno) : null;
  const id = propio?.id ?? (elegido && actorDe(estado, elegido) ? elegido : esDm ? turno : null);
  const a = id ? actorDe(estado, id) : undefined;
  const pj = id ? estado.personajes.find((p) => p.id === id) : undefined;
  return {
    id, turno, propio, enc, a, pj,
    /** Con qué se guarda su colocación: la del personaje; la de una criatura, la de su ficha del bestiario (todos los
     *  goblins comparten la que les ponga el Máster). */
    clave: pj ? pj.id : a?.plantilla ? `criatura:${a.plantilla.id}` : id,
    teToca: !!propio && turno === propio.id,
  };
}

/** Cómo ha colocado la barra este navegador para ese personaje (o esa criatura del bestiario). */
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

interface Props {
  esDm: boolean;
  abierta: boolean;
  compacto: boolean;
  onAlternar: () => void;
  disposicion: DisposicionBarra;
  onDisposicion: (f: (d: DisposicionBarra) => DisposicionBarra) => void;
  /** Pulsar el retrato de un personaje abre su hoja. */
  onVerFicha: (id: string) => void;
}

export function BarraMano({ esDm, abierta, compacto, onAlternar, disposicion, onDisposicion, onVerFicha }: Props) {
  const { estado, pasarTurno, terminarTurno, rol } = useCofre();
  const avisar = useAvisar();
  const { a, pj, propio, teToca, turno, enc, id } = useQuienBarra(esDm);
  const info = useInfoHud();
  const raiz = useRef<HTMLDivElement>(null);
  useTeclasBarra(raiz, abierta);
  // Tras pulsar con el ratón, el foco no se queda en la casilla: si no, Intro (terminar el turno) repetía el ataque
  const soltarFoco = (e: MouseEvent) => {
    const b = (e.target as Element).closest?.('button');
    if (e.detail > 0 && b && raiz.current?.contains(b) && document.activeElement === b) b.blur();
  };
  // Una criatura del Máster (con su ficha del bestiario): la misma barra que un personaje, con sus habilidades
  const criatura = !pj && esDm && a?.plantilla ? a : undefined;
  const puedePasar = esDm ? !!enc?.activo : teToca;
  const pasar = () => {
    if (!puedePasarYa(estado, avisar)) return;
    const error = esDm ? pasarTurno(1) : propio ? terminarTurno(propio.id) : null;
    if (error) avisar(error, true);
  };
  // El DM pasa cualquier turno, también el de un jugador (por si se ausenta o se le olvida): se dice de quién es. La
  // barra puede enseñar a otro (la ficha que ha elegido), así que el nombre sale siempre de quien actúa
  const actua = turno ? actorDe(estado, turno) : undefined;
  const fueraDeTurno = esDm && !propio && !!actua && id !== turno;
  // Mientras espera, el reloj del jugador cuenta los turnos que le faltan
  const espera = propio && !teToca ? turnosHasta(estado, propio.id) : null;
  // Ya ha gastado la acción (y sus ataques) y el movimiento: el reloj lo dice, para que nadie se quede esperando
  const listo = !!turno && id === turno && puedePasar && agotadoRecurso(estado, turno, 'accion') && !atacando(estado, turno) && restanteDe(estado, turno, modoDe(estado, turno)).queda < 5;
  const { compacto: lienzoCompacto } = useLienzo();
  const [cuerpo, columnasMedidas] = useMedirColumnas(abierta && !lienzoCompacto);
  const tituloPasar = !enc?.activo ? 'Pasar turno (sin combate)'
    : esDm ? (actua ? `Pasar el turno de ${actua.nombre}${estado.personajes.some((p) => p.id === turno) ? ' (aunque sea de un jugador)' : ''}` : 'Pasar al siguiente turno')
    : puedePasar ? (listo ? 'Ya has gastado la acción y el movimiento: termina tu turno (Intro)' : 'Terminar mi turno (Intro)')
    : espera ? `${espera.faltan === 1 ? 'Eres el siguiente' : `Te toca dentro de ${espera.faltan} turnos`}${espera.tras ? `, después de ${actorDe(estado, espera.tras)?.nombre}` : ''}`
    : 'Pasar turno (aún no es tu turno)';

  // Quien mira no tiene turno que pasar: el reloj le salía apagado para siempre
  const mando = rol?.tipo === 'espectador' ? null : (
    <div className="bm-mando">
      <button type="button" className={`bm-pasar ${listo ? 'listo' : ''} ${teToca ? 'brilla' : ''} ${espera ? 'espera' : ''} ${espera?.faltan === 1 ? 'pronto' : ''}`} disabled={!puedePasar} onClick={pasar} aria-label={espera ? tituloPasar : esDm ? 'Pasar turno' : 'Terminar mi turno'}
        {...info(() => fichaBoton(espera ? 'Esperando tu turno' : esDm ? 'Pasar turno' : 'Terminar mi turno', tituloPasar), 'izquierda')}>
        <span className="bm-pasar-esfera">
          {espera
            ? <span className="bm-espera" aria-hidden="true"><b>{espera.faltan}</b><small>{espera.faltan === 1 ? 'turno' : 'turnos'}</small></span>
            : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" /></svg>}
        </span>
      </button>
    </div>
  );

  return (
    <div ref={raiz} className={`mesa-tv-barra bm ${abierta ? 'abierta' : 'plegada'}`} role="region" aria-label="Barra de mano" onClick={soltarFoco}>
      <button type="button" className="bm-asa" aria-expanded={abierta} aria-label={abierta ? 'Plegar la barra de mano' : 'Abrir la barra de mano'} onClick={onAlternar}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="mesa-flecha"><path d="M6 15l6-6 6 6" /></svg>
      </button>
      {!abierta ? <div className="bm-cuerpo plegada">{mando}</div> : (
        <CtxColumnas.Provider value={columnasMedidas}>
        <div ref={cuerpo} className="bm-cuerpo" style={{ '--filas': disposicion.filas } as CSSProperties}>
          <div className="bm-izq">
            {a ? (
              <div className="bm-quien" aria-label={`${a.nombre}${teToca ? ' · ¡te toca!' : esDm && !!turno && turno === id ? ' · le toca' : ''}`}>
                <Token nombre={a.nombre} token={a.tokenUrl} actorId={a.id} color={pj?.color} tam={compacto ? 66 : 104} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                  modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje: !!pj })} ca={a.ca} bando={afiliacionDe(estado, a.id)} turno={teToca || (esDm && !!turno && turno === id)} caido={a.caido} muerte={muerteDeActor(estado, a.id)} />
                {pj && <button type="button" className="bm-abrir" aria-label={`Abrir la hoja de ${pj.nombre}`} title={`Abrir la hoja de ${pj.nombre}`} onClick={() => onVerFicha(pj.id)} />}
                {pj && <MedallonClase p={pj} />}
                {a.velocidad.caminar !== undefined && !enCombate(estado, a.id) && <span className="bm-vel" aria-label="Velocidad"><b>{a.velocidad.caminar}</b> pies</span>}
              </div>
            ) : null}
            <div className="bm-sobre">
              {fueraDeTurno && actua && (
                <button type="button" className="bm-fuera" onClick={() => llevarEnMano(null)} title={`${a?.nombre ?? 'Esta ficha'} no actúa ahora: es el turno de ${actua.nombre}`}>
                  Fuera de su turno · <b>volver a {actua.nombre}</b>
                </button>
              )}
              {a && <MovimientoBarra a={a} />}
            </div>
            {!a && (
              <p className={`mesa-vacio bm-sin ${rol?.tipo === 'espectador' ? 'mira' : ''}`}>{esDm ? 'Pulsa una ficha del mapa para llevarla desde aquí. En combate, sale sola la de quien actúa.' : rol?.tipo === 'espectador' ? 'Estás mirando la partida: la barra es de quien juega.' : 'Elige tu personaje para tener su barra de mano.'}</p>
            )}
            {pj && <Armas p={pj} a={a} />}
            {pj && <Interruptores p={pj} />}
            {criatura && <ArmasCriatura a={criatura} />}
          </div>
          {pj ? <Centro p={pj} a={a} d={disposicion} onD={onDisposicion} />
            : criatura ? <CentroCriatura a={criatura} d={disposicion} onD={onDisposicion} />
            : rol?.tipo === 'espectador' ? null : <RejillaBarra a={a} todas={[]} d={disposicion} onD={onDisposicion} />}
          {mando}
        </div>
        </CtxColumnas.Provider>
      )}
    </div>
  );
}

/**
 * Las armas que lleva equipadas, junto al token: cuerpo a cuerpo arriba, a distancia y desarmado abajo. Detrás, las que
 * le dan sus rasgos (el mordisco, las garras y la cola de la Bestia, la Cuchilla psíquica…): mecanicasRasgo.ts.
 */
function casillasArmas(h: ReturnType<typeof hojaDe>) {
  // En forma salvaje no lleva sus armas: solo los ataques de la bestia (formaSalvaje.ts)
  if (h.p.forma) return h.naturales.map((a) => ({ a, vacia: '' }));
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

function Armas({ p, a: actor }: { p: Personaje; a?: Actor }) {
  const { estado } = useCofre();
  const info = useInfoHud();
  const h = useMemo(() => hojaDe(estado, p), [estado, p]);
  const comunes = useAccionesComunes(actor);
  // M-6: el clic apunta en el mapa (objetivo, alcance, cobertura) y la ficha dice contra quién y con qué probabilidad
  const apunta = useAtaqueMesa(p);
  const conObjetivo = (a: AtaqueArma, f: FichaInfo): FichaInfo => {
    const x = apunta.fichaContra(a);
    return { ...f, ...x, lineas: [...(x.lineas ?? []), ...(f.lineas ?? [])], ...(x.aviso || f.aviso ? { aviso: x.aviso ?? f.aviso } : {}) };
  };
  const natural = (x: AtaqueArma) => x.objeto.id.startsWith(PREFIJO_NATURAL);
  const casillas = casillasArmas(h);
  const enArmas = [...repartoComunes(h, comunes).enArmas];
  // Clic derecho: la ficha del arma, con atacar normal, con ventaja o con desventaja
  const vista = useVistaObjeto();
  const verArma = (a: AtaqueArma, el: Element) => vista.abrir(a.objeto.id, el, (cerrar) => (
    <>
      <button type="button" className="btn pri" onClick={() => { cerrar(); apunta.atacar(a, null); }}><Icono d={DADOS.d20} size={16} />Atacar</button>
      <button type="button" className="btn sec" onClick={() => { cerrar(); apunta.atacar(a, 'ventaja'); }}>Con ventaja</button>
      <button type="button" className="btn sec" onClick={() => { cerrar(); apunta.atacar(a, 'desventaja'); }}>Con desventaja</button>
    </>
  ));
  return (
    <div className="bm-armas" role="group" aria-label="Armas equipadas">
      {vista.nodo}
      {casillas.map(({ a, vacia }, i) => {
        if (!a) {
          const x = enArmas.shift();
          return x ? <CasillaComun key={i} x={x} /> : <span key={i} className="bm-casilla vacia" aria-label={vacia || undefined} />;
        }
        const o = estado.objetos.find((x) => x.id === idObjetoDeAtaque(a.objeto.id));
        // Una imagen propia del objeto manda; si no, el icono de BG3 de su arma base; si no, el genérico
        const bg3 = o ? iconoArma(o) : natural(a) ? null : iconoBg3('glifo:desarmado');
        const costes = costesArma(estado, p.id, conArma(a));
        const icono = (tam: number) => (<Imagen src={o?.imagenUrl} alt="" siFalla={bg3 ? <img src={bg3} alt="" draggable={false} />
          : o ? <IconoObjeto icono={o.icono} size={tam} /> : <Icono d={natural(a) ? (a.ranura === 'distancia' ? UI.rayo : UI.garra) : UI.mano} size={tam - 2} />} />);
        return (
          <TiroAtaque key={i} p={p} a={a} className={`bm-casilla bm-ic arma ${sinPagar(costes) || a.bloqueo ? 'agotado' : ''}`} alAtacar={(modo) => apunta.atacar(a, modo)}
            onDerecho={o ? (e) => verArma(a, e.currentTarget) : undefined}
            eventos={info(() => conObjetivo(a, fichaArma(a, o, <span className="ih-icono-arma">{icono(72)}</span>)), 'arriba')}>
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
      const r = h.casero?.esRecurso ? { clave: `casero:${h.id}`, nombre: h.nombre, icono: h.iconoUrl ?? iconoElegido(h.icono) ?? recursoDeRasgo(h.nombre)?.icono ?? iconoBg3Archivo('channel-divinity-charges') ?? '' } : recursoDeRasgo(h.nombre);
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

/** La rejilla libre de un personaje, con la cresta y los efectos encima y la cápsula de controles a su derecha. */
function Centro({ p, a, d, onD }: { p: Personaje; a?: Actor; d: DisposicionBarra; onD: (f: (d: DisposicionBarra) => DisposicionBarra) => void }) {
  const { estado, usar, usarRasgo: usarReceta, hacerMesa } = useCofre();
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const tirar = useTirarRasgo();
  const h = useMemo(() => hojaDe(estado, p), [estado, p]);
  const bonos = useMemo(() => bonosDeHoja(h), [h]);
  const acciones = useAccionesRasgo(p, bonos);
  const comunes = useAccionesComunes(a);
  const extra = useMemo(() => espaciosDeObjetos(estado, p), [estado, p]);
  const deObjetos = useMemo(() => conjurosDeObjetos(estado, p), [estado, p]);
  // Las habilidades de los objetos que lleva (un poder con cargas, un ataque especial…) van con sus acciones
  const habsObjetos = useMemo(() => habilidadesDeObjetos(estado, p), [estado, p]);
  // En forma salvaje, también las acciones de la bestia que no son un ataque (el Remolino, el Pisotón): formaSalvaje.ts
  const deForma = useMemo(() => (p.forma ? habilidadesDeForma(p.forma.ficha) : []), [p.forma]);
  // Polimorfado no tiene ni sus rasgos ni sus objetos (transformaciones.ts)
  const ajeno = sinRasgosPropios(p);
  const cont = useMemo(() => contenidoBarra([...(ajeno ? [] : [...(p.habilidades ?? []), ...habsObjetos]), ...deForma], ajeno ? accionesActivas(p) : [...accionesActivas(p), ...deObjetos], ajeno ? [] : estado.objetos, p.id, (x) => { const r = recetaDe(estado, p, x); return !!r && r.id !== 'infundir'; }, h.edicion), [h.edicion, p, estado, ajeno, habsObjetos, deForma, deObjetos]);
  const vista = useVistaObjeto();
  const { niveles, pacto } = espaciosDe(p, extra, h.edicion);
  const [lanzando, setLanzando] = useState<HabilidadPj | null>(null);
  const [usando, setUsando] = useState<HabilidadPj | null>(null);
  const [eligiendo, setEligiendo] = useState<HabilidadPj | null>(null);
  const [leyendo, setLeyendo] = useState<HabilidadPj | null>(null);

  const lanzar = (e: MouseEvent, x: HabilidadPj) => {
    if (!x.conjuro) { acciones.enviar(x); return; }
    // Cambiarse de sitio con su eco (o su vestigio): un clic, o con cuál si tiene dos
    if (x.cambia) {
      const con = paraCambiar(estado, p.id, x);
      const hacer = (actorId: string) => { const motivo = hacerMesa({ tipo: 'cambiar-con-invocada', personajeId: p.id, habilidadId: x.id, actorId }); if (motivo) avisar(motivo, true); else acciones.enviar(x); };
      if (con.length < 2) { if (con[0]) hacer(con[0].id); else avisar('No está en el mapa contigo', true); return; }
      menu(e, [{ titulo: 'Cambiarte de sitio con' }, ...con.map((c) => ({ texto: `${c.nombre} (a ${c.pies} pies)`, icono: UI.rayo, onClick: () => hacer(c.id) }))]);
      return;
    }
    if (acciones.automatico && mantieneForma(estado, p.id, x)) { setLanzando(x); return; }
    const opciones = opcionesDe(p, x, extra, h.edicion);
    if (!opciones.length) { avisar(x.conjuro.innato ? `${x.nombre}: sin usos` : `${x.nombre}: no quedan espacios de nivel ${x.conjuro.nivel} o superior`, true); return; }
    if (acciones.automatico) { setLanzando(x); return; }
    if (opciones.length === 1) { acciones.lanzar(x, opciones[0]); return; }
    menu(e, [{ titulo: 'Lanzar con' }, ...opciones.map((o) => ({ texto: textoOpcion(o), icono: UI.rayo, onClick: () => acciones.lanzar(x, o) }))]);
  };
  const elegirMarcado = useElegirMarcado();
  const usarRasgo = (e: MouseEvent, x: HabilidadPj) => {
    // Lo que la app resuelve sola (la Furia, Segundo aliento, Imposición de manos, maniobras…): su diálogo, como en el
    // cofre, que gasta el uso y pone su efecto
    const receta = recetaDe(estado, p, x);
    if (receta) {
      if (agotado(x, receta)) { avisar(`${x.nombre}: sin usos${x.recarga ? ` (${textoRecarga(x.recarga)})` : ''}`, true); return; }
      // Le falta elegir su dragón o su mejora: se elige en la ventana
      if (faltaElegirRaza(p, x)) { setUsando(x); return; }
      // Sin nada que elegir (ni a quién ni cuánto), un clic lo usa
      if (usoDirecto(receta) && !gastoAPreguntar(estado, p.id, x.id)) {
        const r = usarReceta({ personajeId: p.id, habilidadId: x.id });
        avisar(r.ok ? r.texto : r.motivo, !r.ok);
        return;
      }
      // A una sola criatura: se pulsa en el mapa, sin ventana
      const aQuien = objetivoUnico(receta);
      if (aQuien && !gastoAPreguntar(estado, p.id, x.id) && elegirMarcado(p.id, x.nombre, x.descripcion, (id) => {
        const r = usarReceta({ personajeId: p.id, habilidadId: x.id, ...(aQuien === 'enemigo' ? { criaturas: [id] } : { objetivoId: id }) });
        avisar(r.ok ? r.texto : r.motivo, !r.ok);
      }, aQuien)) return;
      setUsando(x);
      return;
    }
    // Lo que se elige cada vez que se usa (Golpe astuto, el aliento dracónico…): su ventana con una carta por opción
    if (tieneOpcionesDeUso(x)) { setEligiendo(x); return; }
    // El que va contra otros (la parálisis de una varita, el cono de un cuerno) se apunta y se lanza como un conjuro
    const poder = deIdHabilidadObjeto(x.id) ? poderLanzable(estado, p.id, x) : null;
    if (poder) { lanzar(e, poder); return; }
    // El poder de un objeto: un clic lo usa (gasta lo suyo y hace su efecto) y deja su tarjeta con los dados y la salvación
    if (deIdHabilidadObjeto(x.id)) { acciones.usarPoder(x); return; }
    menu(e, [
      { titulo: x.nombre },
      ...tiradasDe(x).map((t) => ({ texto: `Tirar ${textoBoton(t, bonosDeHoja(h, x))}`, icono: DADOS.d20, onClick: () => tirar(p, x, t) })),
      ...(x.usosMax != null ? [{ texto: `Gastar un uso (quedan ${x.usos ?? x.usosMax})`, icono: UI.menos, onClick: () => { if (acciones.gastar(x, -1)) acciones.enviar(x); } }] : []),
      // Forma estelar, Compañero salvaje…: se pagan con un uso de Forma salvaje
      ...(pagaConForma(x) ? [{ texto: `Gastar un uso de Forma salvaje (quedan ${usosFormaDe(estado, p)})`, icono: UI.menos, onClick: () => { if (acciones.gastar(x, -1)) acciones.enviar(x); } }] : []),
      { texto: 'Enseñar en el registro', icono: UI.ojo, onClick: () => acciones.enviar(x) },
    ]);
  };
  // El ácido, una red, un veneno: se apunta y se lanza como un conjuro (consumibles.ts)
  const lanzable = (o: Objeto) => consumible(estado, p, idConsumible(o.id), h.edicion);
  const usarObjeto = (e: MouseEvent, o: Objeto) => {
    const tira = lanzable(o);
    if (tira) { lanzar(e, tira); return; }
    const hacer = (objetivo?: string) => { const r = usar(o.id, p.id, objetivo); if (r.ok) avisar(r.texto); else avisar(r.motivo, true); };
    // Una poción se puede dar a un compañero (a uno caído, sobre todo): se elige a quién
    const otros = estado.personajes.filter((x) => x.id !== p.id);
    if (!sePuedeDar(o) || !otros.length) { hacer(); return; }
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
    const activa = esAccionActiva(x);
    const nivel = conjuro && !activa ? nivelDeConjuro(x) : 0;
    // Lo que se paga con Forma salvaje (Forma estelar, Compañero salvaje…) cuenta los usos de ella
    const pagaForma = !conjuro && pagaConForma(x);
    // Los que salen de su texto cuentan los suyos o los de la reserva de la que se pagan (Canalizar divinidad, ki…)
    const deTexto = !conjuro ? recetaDe(estado, p, x) : null;
    const conTexto = deTexto?.id === 'texto' || deTexto?.id === 'reserva' ? deTexto : null;
    const usos = conTexto?.sinUso ? undefined : conTexto ? quedanDe(x, conTexto) ?? undefined : x.usosMax != null ? x.usos ?? x.usosMax : conjuro ? lanzamientosPagados(p, x) : pagaForma ? usosFormaDe(estado, p) : undefined;
    // Transformado, Forma salvaje es volver a su forma: no se apaga aunque no le queden usos, y lleva la cara de la bestia
    const formaActiva = !conjuro && !!p.forma && !p.forma.conjuro && esRasgoForma(x.nombre);
    // [2024] Sin usos pero con Resurgimiento salvaje, su ventana deja recuperar uno con un espacio
    // La Forma estelar puesta, sin usos, aún deja curar con el Cáliz o cambiar de constelación
    const rc = pagaForma ? recetaDe(estado, p, x) : null;
    const resurge = !conjuro && !formaActiva && esRasgoForma(x.nombre) && !!recetaDe(estado, p, x)?.sinUso;
    const sinRecurso = conjuro ? !!x.conjuro && !opcionesDe(p, x, extra, h.edicion).length && !mantieneForma(estado, p.id, x) : conTexto ? agotado(x, conTexto) : usos === 0 && !formaActiva && !resurge && !(rc && !agotado(x, rc));
    // Como en BG3: también se oscurece si este turno ya no le queda la acción (o la adicional, o la reacción) que cuesta
    const costes = costesHabilidad(estado, p.id, x);
    // Con algo que hacer sin gastar nada (la forma de la Furia salvaje, tras gastar la adicional en la Furia), sigue encendido
    const gratis = !!deTexto?.opciones?.some((o) => o.sinAccion && !o.bloqueo);
    const apagado = sinRecurso || (!gratis && sinPagar(costes));
    return {
      id: idHab(x), nombre: x.nombre, tinte: est.c, agotado: apagado, costes,
      icono: <Imagen src={formaActiva ? p.forma?.ficha.tokenUrl : undefined} alt="" draggable={false} className="bm-forma" siFalla={iconoHabilidad(x, 30)} />,
      pista: [formaActiva ? `${x.nombre}: volver a tu forma (eres ${p.forma!.ficha.nombre})` : '', x.nombre, costeDeRasgo(x), conjuro && !x.conjuro?.repite ? (!nivel ? 'truco' : /nivel \d/i.test(costeDeRasgo(x) ?? '') ? '' : `nivel ${nivel}`) : '', usos !== undefined ? (pagaForma ? `gasta Forma salvaje (quedan ${usos})` : conTexto?.paga ? `gasta ${conTexto.paga.coste} (quedan ${usos} ${conTexto.paga.unidad})` : `${usos}/${x.usosMax ?? conTexto?.usos?.max} usos`) : '', sinRecurso ? (conjuro && !x.conjuro?.innato ? 'sin espacios' : 'sin usos') : '', textoCostes(costes)].filter(Boolean).join(' · '),
      // «↻»: no se lanza otra vez, es de un conjuro que ya está en marcha
      numeral: activa ? '↻' : conjuro && nivel ? ROMANO[nivel] : undefined,
      cuenta: usos !== undefined && (!conjuro || x.usosGratis || x.conjuro?.innato) ? String(usos) : undefined,
      accion: (e) => (conjuro ? lanzar(e, x) : usarRasgo(e, x)),
      ...(conjuro ? { derecho: () => setLeyendo(x) } : {}),
      ficha: () => fichaHabilidad(x, bonosDeHoja(h, x), { agotado: apagado, nivelPj: nivelTotal(p), ayuda: conjuro ? 'Clic: lanzar · Clic derecho: leer entero' : 'Clic: usar', ...(conjuro ? {} : { lema: deTexto ? lemaDeRasgo(estado, p, x, deTexto) : undefined }) }),
    };
  };
  const celdaObj = (o: Objeto): Celda => {
    const tira = lanzable(o), costes = tira ? costesHabilidad(estado, p.id, tira) : costesObjeto(estado, p.id, o);
    return {
    id: idObj(o), nombre: o.nombre, agotado: (o.cargasMax != null && (o.cargas ?? o.cargasMax) <= 0) || sinPagar(costes), costes,
    icono: <Imagen src={o.imagenUrl} alt="" draggable={false} siFalla={<IconoObjeto icono={o.icono} size={28} />} />,
    pista: [o.nombre, o.cargasMax != null ? `${o.cargas ?? o.cargasMax}/${o.cargasMax} cargas` : '', o.cantidad > 1 ? `×${o.cantidad}` : '', textoCostes(costes)].filter(Boolean).join(' · '),
    cuenta: usosPorUnidad(o) > 1 ? String(usosQueQuedan(o)) : o.cargasMax != null ? String(o.cargas ?? o.cargasMax) : o.cantidad > 1 ? String(o.cantidad) : undefined,
    doble: true,
    accion: (e) => usarObjeto(e, o),
    derecho: (e) => vista.abrir(o.id, e.currentTarget as Element, (cerrar) => (
      <button type="button" className="btn pri" onClick={(ev) => { cerrar(); usarObjeto(ev, o); }}>{o.categoria === 'Comida' ? 'Comer' : 'Usar'}</button>
    )),
    ficha: () => fichaObjeto(o, <Imagen src={o.imagenUrl} alt="" siFalla={<IconoObjeto icono={o.icono} size={72} />} />),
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
  const todas: CeldaEnGrupo[] = [
    ...cont.acciones.map((x) => ({ celda: celdaHab(x, false), grupo: 'acciones' as const })),
    ...repartoComunes(h, comunes).enRejilla.map((x) => ({ celda: celdaComun(x), grupo: 'acciones' as const })),
    ...cont.conjuros.map((x) => ({ celda: celdaHab(x, true), grupo: 'conjuros' as const })),
    ...cont.objetos.map((o) => ({ celda: celdaObj(o), grupo: 'objetos' as const })),
  ];
  return (
    <RejillaBarra a={a} todas={todas} d={d} onD={onD} cresta={(
      <>
        {(niveles.length > 0 || pacto) && (
          <span className="bm-espacios" role="group" aria-label="Espacios de conjuro">
            {niveles.map((x) => <CasillaEspacios key={x.nivel} nivel={x.nivel} max={x.max} usados={x.usados} extra={x.extra} creados={x.creados} nombre={`Nivel ${x.nivel}`} />)}
            {pacto && <CasillaEspacios nivel={pacto.nivel} max={pacto.max} usados={pacto.usados} tono="pacto" nombre={`Magia del pacto, nivel ${pacto.nivel}`} />}
          </span>
        )}
        <RecursosClase p={p} />
      </>
    )}>
      {lanzando && <DialogoLanzar key={lanzando.id} p={p} h={lanzando} onCerrar={() => setLanzando(null)} />}
      {leyendo && <DialogoLeerConjuro h={leyendo} bonos={bonosDeHoja(h, leyendo)} nivelPj={nivelTotal(p)} onCerrar={() => setLeyendo(null)} />}
      {eligiendo && <DialogoOpcionRasgo p={p} h={eligiendo} acciones={acciones} onCerrar={() => setEligiendo(null)} />}
      {usando && recetaDe(estado, p, usando) && <DialogoRasgo p={p} h={usando} receta={recetaDe(estado, p, usando)!} onCerrar={() => setUsando(null)} />}
      {vista.nodo}
    </RejillaBarra>
  );
}
