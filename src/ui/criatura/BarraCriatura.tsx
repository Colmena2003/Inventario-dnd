// La barra de mano de una criatura del Máster, igual que la de un personaje (mesa/RejillaBarra.tsx): sus ataques en las
// casillas de las armas, junto al token; sus acciones, adicionales, reacciones, legendarias y pasivas como iconos en la
// zona de acciones; sus conjuros en la de conjuros, con sus espacios en la cresta (lanzados con el diálogo de siempre,
// LanzarConjuro.tsx, sobre su «sombra»: lanzadorCriatura.ts); las legendarias que le quedan, también en la cresta; y su
// ficha, anunciar un conjuro y reponer, en la cápsula de controles. Pulsar una acción la resuelve entera
// (ataqueCriatura.ts): ataque, daño con resistencias, salvaciones, estados, PV y recursos.

import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import type { Actor } from '../../domain/actor';
import { actorDe } from '../../domain/actor';
import { alrededorDe, areaDeAccion, type AreaAccion } from '../../domain/areaCriatura';
import { teletransportar } from '../../store/teletransporte';
import { movimientoDeCriatura } from '../../domain/teletransporte';
import { comunesDeCriatura } from '../../domain/accionesComunes';
import { queHaceLegendaria, type HaceLegendaria } from '../../domain/accionLegendaria';
import { lanzaDos, SEGUNDO } from '../../domain/magiaConAccion';
import { accionResoluble, conOtra, datosAccionCriatura, motivoNoPuede, type HabilidadConOtra } from '../../domain/ataqueCriatura';
import type { DisposicionBarra } from '../../domain/barraMano';
import { nivelDeLanzar } from '../../domain/conjuros';
import { costesCriatura, costesHabilidad, faltaRecurso, sinPagar } from '../../domain/costesBarra';
import { ataquesDeFicha, recetaMultiataque } from '../../domain/multiataque';
import { hechosEnTurno, motivoMultiataque, serieMultiataque } from '../../domain/serieMultiataque';
import { casillasDe, fichaDeActor } from '../../domain/fichas';
import { automatizacionDe, costeLegendario, espaciosLibres, nivelLanzador, pasivaEncendida } from '../../domain/fichaCriatura';
import { hoja as hojaDe } from '../../domain/hoja';
import { candidatosObjetivo } from '../../domain/hudMesa';
import { bonosDeHoja } from '../../domain/lanzamiento';
import { conSombra, conjurosCriatura, usosInnato } from '../../domain/lanzadorCriatura';
import { legendariasMax } from '../../domain/monstruo';
import { distanciaEntre } from '../../domain/movimiento';
import { nivelTotal } from '../../domain/reglas';
import { reglasMesaDe } from '../../domain/reglasMesa';
import type { Criatura, HabilidadCriatura, HabilidadPj, Instancia, TarjetaLanzamiento } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useObjetivo } from '../../store/objetivo';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { CasillaEspacios, ROMANO } from '../EspaciosConjuro';
import { DialogoLanzar } from '../LanzarConjuro';
import { DialogoLeerConjuro } from '../LeerConjuro';
import { useMenuContextual } from '../Menu';
import { Esquinas } from '../piezas';
import { useAccionesCriatura } from '../mesa/accionesCriatura';
import { apuntarArma, unicoEnemigoAlAlcance } from '../../domain/apuntar';
import { DANO } from '../glifos';
import { pedirObjetivo } from '../mesa/apuntarMesa';
import { usePedirArea } from '../mesa/AreaMesa';
import { AnunciarConjuro } from '../mesa/CombateMesa';
import { CostesIcono, textoCostes } from '../mesa/CostesIcono';
import { fichaHabilidad, iconoHabilidad, useInfoHud } from '../mesa/InfoHud';
import { IconoComun, useAccionesComunes, type ComunBarra } from '../mesa/MovimientoBarra';
import { CasillaComun, RejillaBarra, type BotonControl, type Celda, type CeldaEnGrupo } from '../mesa/RejillaBarra';
import { fichaAccionCriatura, IconoCriatura, seccionDe, type SeccionCriatura } from './piezasCriatura';
import { SerieMultiataque } from './SerieMultiataque';
import { TallerCriatura } from './TallerCriatura';
import '../../styles/criatura.css';

/** El velo de cada casilla según lo que es (como el color del origen en la barra de un personaje). */
const TINTE: Record<SeccionCriatura | 'conjuro', string> = {
  ataque: '#e2c27a', accion: '#e2c27a', adicional: '#ea8a3e', reaccion: '#6fa9e6', legendaria: '#f0d38a', pasiva: '#8fc25a', conjuro: '#a98bf0',
};
/** Cuántas casillas de armas tiene como mínimo, como un personaje (dos manos, a distancia y desarmado). */
const CASILLAS_ARMAS = 4;

type Estado = ReturnType<typeof useCofre>['estado'];

/** Sus ataques y, en las casillas de armas que sobran, las acciones comunes que son un ataque (Empujar, Agarrar). */
function repartoCriatura(c: Criatura, comunes: ComunBarra[]) {
  const ataques = c.habilidades.filter((h) => h.nombre && seccionDe(h) === 'ataque');
  // Su Ataque múltiple, delante de sus ataques: una sola acción que los va haciendo (SerieMultiataque.tsx)
  const receta = recetaMultiataque(c), multi = receta ? c.habilidades.find((h) => h.id === receta.id) : undefined;
  const huecos = Math.max(0, CASILLAS_ARMAS - ataques.length - (multi ? 1 : 0));
  const enArmas = comunes.filter((x) => x.c.ataque).slice(0, huecos);
  return { ataques, multi, huecos, enArmas, enRejilla: comunes.filter((x) => !enArmas.includes(x)) };
}

/** Lo que comparten sus armas y su rejilla: la instancia, su ficha y usar una acción (eligiendo a quién si hace falta). */
function useUsoCriatura(a: Actor, alLanzar?: (h: HabilidadPj, conAccion: string) => void, /** La acción a la que le queda su segundo conjuro (Hellfire Spellcasting). */ segundoDe?: string | null) {
  const { estado } = useCofre();
  const avisar = useAvisar();
  const acc = useAccionesCriatura();
  const comunes = useAccionesComunes(a);
  const menu = useMenuContextual();
  const objetivo = useObjetivo();
  const [eligiendo, setEligiendo] = useState<HabilidadCriatura | null>(null);
  const pedirArea = usePedirArea();
  const i = (estado.instancias ?? []).find((x) => x.id === a.id);
  const c = a.plantilla;

  const resultado = (r: { ok: true; texto: string; tras?: Promise<void> } | { ok: false; motivo: string }) => {
    if (!r.ok) { avisar(r.motivo, true); return; }
    avisar(r.texto);
    r.tras?.catch((e: unknown) => avisar((e as Error).message, true));
  };
  // `con`: una legendaria hecha con otra acción de su ficha (accionLegendaria.ts), que se resuelve como esa y la paga ella
  const usar = (h: HabilidadCriatura | HabilidadConOtra, objetivos: string[], modo?: 'ventaja' | 'desventaja' | null, estallido?: TarjetaLanzamiento['estallido']) => {
    if (!i) return;
    resultado(acc.usar({ instanciaId: i.id, habilidadId: h.id, ...('con' in h ? { con: h.con } : {}), objetivos, objetivosA5: objetivosA5EnTablero(estado, i.id, objetivos), ...(modo ? { modo } : {}), ...(estallido ? { estallido } : {}) }));
  };
  /** Un aliento o una explosión: se pone en el mapa y el clic que la fija ya la usa contra quien quede dentro. */
  const apuntarArea = async (h: HabilidadCriatura, x: AreaAccion) => {
    if (!i || !c || !pedirArea) return;
    const d = datosAccionCriatura(c, h);
    const color = DANO[d.salvacion?.danos?.[0]?.tipo ?? d.danos[0]?.tipo ?? '']?.color ?? '#e9a64a';
    const puesta = await pedirArea({ nombre: h.nombre ?? '', area: x.area, personal: x.personal, lanzadorId: i.id, color, ...(x.alcancePies ? { alcancePies: x.alcancePies } : {}) });
    if (!puesta) return;
    if (!puesta.ids.length) { avisar('No hay nadie dentro: no se ha usado', true); return; }
    usarVivo.current(h, puesta.ids, null, { escenaId: puesta.escenaId, plantilla: puesta.plantilla, color });
  };
  const pulsar = (h: HabilidadCriatura, modo?: 'ventaja' | 'desventaja' | null) => {
    if (!i || !c) return;
    const motivo = motivoNoPuede(estado, i, h);
    if (motivo) { avisar(motivo, true); return; }
    const d = datosAccionCriatura(c, h);
    if (!accionResoluble(d)) { usar(h, []); return; }
    // Con un objetivo marcado en el tablero y una acción de un solo objetivo, va directa (lo que cura, no: el marcado suele ser un enemigo)
    if (d.objetivos === 1 && !d.ayuda && objetivo && objetivo !== i.id && actorDe(estado, objetivo)) { usar(h, [objetivo], modo); return; }
    // Sin objetivo marcado: se elige en el mapa, como con las armas de un personaje. No queda marcado: la criatura
    // siguiente puede ir a por otro. Con varios objetivos (o sin ficha en el mapa), la lista de siempre
    const escenaId = estado.mesa?.activa;
    if (d.objetivos === 1 && escenaId && fichaDeActor(estado, escenaId, i.id)) {
      const alc = d.alcance && { ...(d.alcance.cuerpo !== undefined ? { cuerpo: d.alcance.cuerpo } : {}), ...(d.alcance.distancia !== undefined ? { normal: d.alcance.distancia } : {}), ...(d.alcance.largo !== undefined ? { largo: d.alcance.largo } : {}) };
      // Un ataque cuerpo a cuerpo con un solo enemigo al alcance: no hay nada que elegir
      const unico = d.ataque !== undefined && alc ? unicoEnemigoAlAlcance(estado, escenaId, i.id, alc, () => true) : null;
      if (unico) { usar(h, [unico], modo); return; }
      pedirObjetivo({
        atacanteId: i.id, escenaId, texto: `${a.nombre} · ${h.nombre}: ¿a quién?`, elegir: (id) => usarVivo.current(h, [id], modo), ...(d.ayuda?.conmigo ? { conmigo: true } : {}),
        // Solo colorea a quién llega: el Máster puede elegir a cualquiera
        ...(alc ? { llega: (id: string) => !apuntarArma(estado, escenaId, i.id, id, alc)?.motivoNo } : {}),
      });
      return;
    }
    // De área: se apunta en el mapa. Lo que la rodea entera no se apunta: salen ya marcados los que están cerca
    const zona = escenaId && fichaDeActor(estado, escenaId, i.id) ? areaDeAccion(h) : null;
    if (zona && !zona.alrededor && pedirArea) { void apuntarArea(h, zona); return; }
    setEligiendo(h);
  };
  /** Una casilla de su rejilla: la legendaria que remite a un conjuro, a otra acción o a una prueba hace eso; si hay varias, se elige. */
  const pulsarCasilla = (h: HabilidadCriatura, e?: MouseEvent, yaMovida = false) => {
    // «The goblin takes the Disengage or Hide action» (2024): hace esa acción común, como adicional
    const suyas = h.tipo === 'accion' ? comunesDeCriatura(h).flatMap((id) => comunes.find((x) => x.c.id === id) ?? []) : [];
    if (i && suyas.length) {
      const motivo = motivoNoPuede(estado, i, h);
      if (motivo) { avisar(motivo, true); return; }
      const comun = (x: ComunBarra) => { if (x.conAdicional) x.hacer(true); else avisar('Con luz brillante no puede esconderse así', true); };
      if (suyas.length === 1 || !e) comun(suyas[0]);
      else menu(e, [{ titulo: h.nombre ?? '' }, ...suyas.map((x) => ({ texto: x.c.nombre, onClick: () => comun(x) }))]);
      return;
    }
    // «Moves up to half its Speed, and it makes one Bite attack»: primero se mueve en el mapa; si solo se mueve y se deja, no la gasta
    const mov = i ? movimientoDeCriatura(h, a.velocidad ?? {}) : null, escena = estado.mesa?.activa;
    if (i && c && !yaMovida && mov?.cuando === 'antes' && escena && fichaDeActor(estado, escena, i.id)) {
      const no = motivoNoPuede(estado, i, h);
      if (no) { avisar(no, true); return; }
      const solo = !accionResoluble(datosAccionCriatura(c, h)) && !queHaceLegendaria(c, h).length;
      teletransportar({ actorId: i.id, nombre: [h.nombre, mov.aviso].filter(Boolean).join(' · '), pies: mov.pies, andando: true, alAcabar: (movido) => { if (movido || !solo) casillaViva.current(h, undefined, true); } });
      return;
    }
    const hace = c ? queHaceLegendaria(c, h) : [];
    if (!i || !hace.length) { pulsar(h); return; }
    const pagada = segundoDe === h.id, motivo = pagada ? null : motivoNoPuede(estado, i, h);
    if (motivo) { avisar(motivo, true); return; }
    const hacer = (x: HaceLegendaria) => {
      if (x.que === 'conjuro') alLanzar?.(x.conjuro, pagada ? h.id + SEGUNDO : h.id);
      else if (x.que === 'percepcion') resultado(acc.percepcion(i, h));
      else pulsar(conOtra(h, x.con));
    };
    if (hace.length === 1 || !e) hacer(hace[0]);
    else menu(e, [{ titulo: h.nombre ?? '' }, ...hace.map((x) => ({ texto: x.nombre, onClick: () => hacer(x) }))]);
  };
  const casillaViva = useRef(pulsarCasilla);
  casillaViva.current = pulsarCasilla;
  // Al elegir en el mapa puede haber pasado un rato: se usa con el estado de ese momento
  const usarVivo = useRef(usar);
  usarVivo.current = usar;
  const dialogo: ReactNode = eligiendo && i && c
    ? <DialogoObjetivos c={c} i={i} h={eligiendo} onCerrar={() => setEligiendo(null)} onUsar={(ids, modo) => { setEligiendo(null); usar(eligiendo, ids, modo); }} />
    : null;
  // Clic derecho en un ataque: con ventaja o con desventaja, como en las armas de un personaje
  const opciones = (e: MouseEvent, h: HabilidadCriatura) => {
    e.preventDefault();
    if (c && areaDeAccion(h)) {
      menu(e, [{ titulo: h.nombre ?? '' }, { texto: 'Usar', onClick: () => pulsar(h) }, { texto: 'Elegir de la lista…', onClick: () => setEligiendo(h) }]);
      return;
    }
    if (!c || datosAccionCriatura(c, h).ataque === undefined) { pulsar(h); return; }
    menu(e, [
      { titulo: h.nombre ?? '' },
      { texto: 'Tirada normal', onClick: () => pulsar(h) },
      { texto: 'Con ventaja', onClick: () => pulsar(h, 'ventaja') },
      { texto: 'Con desventaja', onClick: () => pulsar(h, 'desventaja') },
      { texto: 'Elegir de la lista…', onClick: () => setEligiendo(h) },
    ]);
  };
  return { i, c, pulsar, pulsarCasilla, opciones, dialogo, acc, avisar, comunes };
}

/** La casilla de una acción de su ficha: si no puede, por qué; sus usos y, en una legendaria, lo que cuesta. */
function celdaAccion(estado: Estado, c: Criatura, i: Instancia, h: HabilidadCriatura, pulsar: (h: HabilidadCriatura, e?: MouseEvent) => void, opciones?: (e: MouseEvent, h: HabilidadCriatura) => void): Celda {
  const s = seccionDe(h);
  const zona = areaDeAccion(h), hace = queHaceLegendaria(c, h);
  const motivo = motivoNoPuede(estado, i, h);
  const usos = h.usosMax ? Math.max(0, h.usosMax - (i.usosGastados?.[h.id] ?? 0)) : undefined;
  const costes = costesCriatura(estado, i.id, h);
  const leg = s === 'legendaria' ? costeLegendario(h) : 0;
  return {
    id: `cri:${h.id}`, nombre: h.nombre ?? '', tinte: TINTE[s], agotado: !!motivo, costes,
    icono: <IconoCriatura c={c} h={h} tam={44} />,
    pista: [h.nombre, motivo ?? '', usos !== undefined ? `${usos}/${h.usosMax} usos` : '', leg > 1 ? `cuesta ${leg} legendarias` : '', textoCostes(costes)].filter(Boolean).join(' · '),
    ...(leg > 1 ? { numeral: String(leg) } : {}),
    ...(usos !== undefined ? { cuenta: String(usos) } : {}),
    accion: (e) => pulsar(h, e),
    ...(opciones && zona ? { derecho: (e: MouseEvent) => opciones(e, h) } : {}),
    ficha: () => fichaAccionCriatura(c, h, { i, aviso: motivo, ayuda: s === 'ataque' ? 'Clic: al único enemigo a su alcance o, si hay varios, al que elijas en el mapa · Clic derecho: ventaja, desventaja o elegir de la lista' : zona ? `Clic: ${zona.alrededor ? 'usar, con los de cerca ya marcados' : 'apuntar en el mapa'} · Clic derecho: elegir de la lista` : hace.length ? `Clic: ${hace[0].que === 'conjuro' ? 'lanzar' : hace[0].que === 'percepcion' ? 'tirar' : 'usar'} ${hace.map((x) => x.nombre).join(' o ')}` : 'Clic: usar' }),
  };
}

/** Sus ataques, en las casillas de las armas junto al token; en las que sobran, Empujar y Agarrar (como un personaje). */
export function ArmasCriatura({ a }: { a: Actor }) {
  const { estado } = useCofre();
  const info = useInfoHud();
  const { i, c, pulsar, opciones, dialogo, avisar, comunes } = useUsoCriatura(a);
  const [serie, setSerie] = useState(false);
  if (!i || !c) return null;
  const { ataques, multi, huecos, enArmas } = repartoCriatura(c, comunes);
  const total = ataquesDeFicha(c), quedan = serieMultiataque(estado, i, hechosEnTurno(estado, i.id));
  const motivoMulti = multi ? motivoMultiataque(estado, i) : null;
  const cuentaMulti = quedan ? quedan.total - quedan.hechas : total;
  const costesMulti = quedan?.hechas ? [{ tipo: 'accion' as const, falta: false }] : [{ tipo: 'accion' as const, falta: faltaRecurso(estado, i.id, 'accion') }];
  return (
    <div className="bm-armas" role="group" aria-label="Ataques">
      {multi && (
        <button type="button" className={`bm-casilla bm-ic arma ${motivoMulti ? 'agotado' : ''}`} aria-label={[multi.nombre, motivoMulti ?? `${cuentaMulti} ${cuentaMulti === 1 ? 'ataque' : 'ataques'} en una acción`].join(' · ')} onClick={() => { if (motivoMulti) avisar(motivoMulti, true); else setSerie(true); }}
          {...info(() => fichaAccionCriatura(c, multi, { i, aviso: motivoMulti, ayuda: 'Clic: va pidiendo a quién va cada ataque, todo con una acción' }), 'arriba')}>
          <IconoCriatura c={c} h={multi} tam={44} />
          <b className="bm-cuenta">{cuentaMulti}</b>
          <CostesIcono costes={costesMulti} />
        </button>
      )}
      {serie && multi && <SerieMultiataque i={i} c={c} multi={multi} onCerrar={() => setSerie(false)} />}
      {ataques.map((h) => {
        const x = celdaAccion(estado, c, i, h, (y) => pulsar(y));
        return (
          <button key={h.id} type="button" className={`bm-casilla bm-ic arma ${x.agotado ? 'agotado' : ''}`} aria-label={x.pista} onClick={() => pulsar(h)} onContextMenu={(e) => opciones(e, h)} {...info(x.ficha, 'arriba')}>
            {x.icono}
            {x.cuenta && <b className="bm-cuenta">{x.cuenta}</b>}
            <CostesIcono costes={x.costes} />
          </button>
        );
      })}
      {Array.from({ length: huecos }, (_, n) => (enArmas[n] ? <CasillaComun key={`c${n}`} x={enArmas[n]} /> : <span key={`v${n}`} className="bm-casilla vacia" />))}
      {dialogo}
    </div>
  );
}

/** Las acciones legendarias que le quedan, en la cresta: un clic en una llena la gasta; en una vacía, la devuelve. */
function Legendarias({ i }: { i: Instancia }) {
  const { estado, usarLegendaria } = useCofre();
  const avisar = useAvisar();
  const info = useInfoHud();
  const max = legendariasMax(estado, i);
  if (!max) return null;
  const usadas = i.legendarias?.usadas ?? 0;
  return (
    <span className="bm-leg" role="group" aria-label={`Acciones legendarias: ${max - usadas} de ${max}`}
      {...info(() => ({ nombre: 'Acciones legendarias', categoria: 'Recurso', tono: 'neutro', titular: `${max - usadas} de ${max}`, ayuda: 'Clic en una llena: gastarla · en una vacía: devolverla' }), 'arriba')}>
      {Array.from({ length: max }, (_, n) => {
        const libre = n < max - usadas;
        return <button key={n} type="button" className={libre ? 'libre' : ''} aria-label={libre ? 'Gastar una acción legendaria' : 'Devolver una acción legendaria'}
          onClick={() => { const e = usarLegendaria(i.id, libre ? 1 : -1); if (e) avisar(e, true); }} />;
      })}
    </span>
  );
}

const svg = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

/** La rejilla de la criatura: la misma que la de un personaje, con sus habilidades. */
export function CentroCriatura({ a, d, onD }: { a: Actor; d: DisposicionBarra; onD: (f: (d: DisposicionBarra) => DisposicionBarra) => void }) {
  const { estado, anunciarConjuro } = useCofre();
  const menu = useMenuContextual();
  const [lanzando, setLanzando] = useState<{ h: HabilidadPj; conAccion?: string } | null>(null);
  // «Casts Fireball twice»: al lanzar el primero, la misma casilla espera al segundo sin volver a pagarla
  const [segundo, setSegundo] = useState<string | null>(null);
  const turno = useCofre().estado.encuentro?.turnoDesde;
  useEffect(() => setSegundo(null), [a.id, turno]);
  const { i, c, pulsarCasilla, opciones, dialogo, acc, avisar, comunes } = useUsoCriatura(a, (h, conAccion) => setLanzando({ h, conAccion }), segundo);
  const [leyendo, setLeyendo] = useState<HabilidadPj | null>(null);
  const [taller, setTaller] = useState(false);
  const sombra = useMemo(() => (i && c?.lanzador ? conSombra(estado, i.id) : null), [estado, i, c?.lanzador]);
  if (!i || !c) return <RejillaBarra a={a} todas={[]} d={d} onD={onD} />;

  const slots = espaciosLibres(c, i);
  const hojaSombra = sombra ? hojaDe(sombra.e, sombra.sombra) : null;
  const { enRejilla, multi } = repartoCriatura(c, comunes);
  const acciones = c.habilidades.filter((h) => h.nombre && h.tipo !== 'rasgo' && seccionDe(h) !== 'ataque');
  const pasivas = c.habilidades.filter((h) => h.nombre && h.tipo === 'rasgo' && h !== multi);

  const celdaPasiva = (h: HabilidadCriatura): Celda => {
    const manual = automatizacionDe(h) === 'manual';
    const on = manual && pasivaEncendida(i, h);
    return {
      id: `cri:${h.id}`, nombre: h.nombre ?? '', tinte: TINTE.pasiva, agotado: false, costes: [],
      icono: <IconoCriatura c={c} h={h} tam={44} />,
      pista: [h.nombre, 'pasiva', manual ? (on ? 'encendida' : 'apagada') : ''].filter(Boolean).join(' · '),
      ...(manual ? { on } : {}),
      accion: () => { if (!manual) return; const e = acc.pasiva(i.id, h.id, !on); if (e) avisar(e, true); },
      ficha: () => fichaAccionCriatura(c, h, { i, ayuda: manual ? (on ? 'Clic: apagar' : 'Clic: encender') : undefined }),
    };
  };
  const esperarSegundo = (conAccion: string | undefined) => {
    const h = conAccion && c.habilidades.find((x) => x.id === conAccion);
    setSegundo(h && lanzaDos(h) ? h.id : null);
    if (h && lanzaDos(h)) avisar(`${h.nombre}: le queda el segundo conjuro. Vuelve a pulsar su casilla`);
  };
  const celdaConjuro = (h: HabilidadPj): Celda => {
    // Al que lo lanza su ficha: «Cone of Cold (level 9 version)»
    const nivel = nivelDeLanzar(h);
    // Un innato no gasta espacios, sino sus usos (o nada, si es a voluntad)
    const innato = !!h.conjuro?.innato, usos = usosInnato(i, h);
    const sinEspacio = innato ? usos === 0 : !!nivel && !slots.some((x) => x.nivel >= nivel && x.quedan > 0);
    const costes = costesHabilidad(estado, i.id, h);
    return {
      id: `cri-conj:${h.id}`, nombre: h.nombre, tinte: TINTE.conjuro, agotado: sinEspacio || sinPagar(costes), costes,
      icono: iconoHabilidad(h, 30),
      pista: [h.nombre, nivel ? `nivel ${nivel}` : 'truco', sinEspacio ? (innato ? 'sin usos' : 'sin espacios') : usos !== undefined ? `${usos}/${h.usosMax} usos` : innato && nivel ? 'a voluntad' : '', textoCostes(costes)].filter(Boolean).join(' · '),
      ...(nivel ? { numeral: ROMANO[nivel] } : {}),
      ...(usos !== undefined ? { cuenta: String(usos) } : {}),
      accion: () => setLanzando({ h }),
      derecho: () => setLeyendo(h),
      ficha: () => fichaHabilidad(h, bonosDeHoja(hojaSombra, h), { agotado: sinEspacio, nivelPj: nivelLanzador(c), ayuda: 'Clic: lanzar · Clic derecho: leer entero' }),
    };
  };
  // Las acciones comunes (Correr, Retirarse, Esquivar…), como en la de un personaje
  const celdaComun = (x: ComunBarra): Celda => ({
    id: `comun:${x.c.id}`, nombre: x.c.nombre, agotado: sinPagar(x.costes), costes: x.costes, on: x.on,
    icono: <IconoComun c={x.c} tam={30} />,
    pista: [x.c.nombre, textoCostes(x.costes), x.conAdicional ? 'clic derecho: con la adicional' : ''].filter(Boolean).join(' · '),
    accion: (e) => x.hacer(e.type === 'contextmenu' && x.conAdicional),
    ficha: x.ficha,
  });
  const conjuros = sombra ? conjurosCriatura(c).filter((h) => !h.conjuro?.soloAccion).map((h, n) => ({ h, n })).sort((p, q) => nivelDeLanzar(p.h) - nivelDeLanzar(q.h) || p.n - q.n).map((x) => x.h) : [];
  const todas: CeldaEnGrupo[] = [
    ...acciones.map((h) => ({ celda: segundo === h.id ? { ...celdaAccion(estado, c, i, h, pulsarCasilla, opciones), agotado: false, on: true, costes: [], pista: `${h.nombre} · le queda el segundo conjuro` } : celdaAccion(estado, c, i, h, pulsarCasilla, opciones), grupo: 'acciones' as const })),
    ...enRejilla.map((x) => ({ celda: celdaComun(x), grupo: 'acciones' as const })),
    ...pasivas.map((h) => ({ celda: celdaPasiva(h), grupo: 'acciones' as const })),
    ...conjuros.map((h) => ({ celda: celdaConjuro(h), grupo: 'conjuros' as const })),
  ];

  const gastado = !!(i.espaciosGastados?.some(Boolean) || i.usosGastados || i.recargando?.length);
  const controles: BotonControl[] = [
    { id: 'ficha', nombre: 'Ficha', descripcion: `Abre la ficha de ${c.nombre} para verla o cambiarla.`, icono: svg('M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4'), onClick: () => setTaller(true) },
  ];
  if (!c.lanzador) {
    controles.push({
      id: 'anunciar', nombre: 'Anunciar conjuro', descripcion: 'Un conjuro que no está en su ficha: sale su tarjeta en el registro y, a quien pueda, el Contrahechizo.',
      icono: svg('M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z'),
      onClick: (ev) => menu(ev, [{ titulo: `${a.nombre} lanza un conjuro` }, { nodo: <AnunciarConjuro onAnunciar={(nombre, nivel) => { const e = anunciarConjuro(a.id, nombre, nivel); if (e) avisar(e, true); }} /> }]),
    });
  }
  if (gastado) {
    controles.push({
      id: 'reponer', nombre: 'Reponer', descripcion: 'Repone sus espacios, usos y recargas (tras un descanso).',
      icono: svg('M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4'),
      onClick: () => { const e = acc.reponer(i.id); if (e) avisar(e, true); },
    });
  }

  return (
    <RejillaBarra a={a} todas={todas} d={d} onD={onD} controles={controles} cresta={(
      <>
        {slots.length > 0 && sombra && (
          <span className="bm-espacios" role="group" aria-label="Espacios de conjuro">
            {slots.map((x) => (
              <CasillaEspacios key={x.nivel} nivel={x.nivel} max={x.max} usados={x.max - x.quedan} nombre={`Nivel ${x.nivel}`}
                onPip={(lleno) => { const e = acc.espacios(i.id, x.nivel, Math.max(0, Math.min(x.max, x.max - x.quedan + (lleno ? 1 : -1)))); if (e) avisar(e, true); }} />
            ))}
          </span>
        )}
        <Legendarias i={i} />
      </>
    )}>
      {dialogo}
      {lanzando && sombra && (
        <DialogoLanzar key={lanzando.h.id} p={sombra.sombra} h={lanzando.h} onCerrar={() => setLanzando(null)} criatura={{ estado: sombra.e, lanzar: (el) => { const r = acc.lanzar(el, lanzando.conAccion); if (r.ok) esperarSegundo(lanzando.conAccion); if (r.ok) r.tras.catch((e: unknown) => avisar((e as Error).message, true)); return r; } }} />
      )}
      {leyendo && hojaSombra && sombra && <DialogoLeerConjuro h={leyendo} bonos={bonosDeHoja(hojaSombra, leyendo)} nivelPj={nivelTotal(sombra.sombra)} onCerrar={() => setLeyendo(null)} />}
      {taller && i.criaturaId && <TallerCriatura criaturaId={i.criaturaId} instanciaId={i.id} onCerrar={() => setTaller(false)} />}
    </RejillaBarra>
  );
}

/** Los críticos automáticos de parálisis e inconsciencia solo cuentan si las fichas están a 5 pies. */
export function objetivosA5EnTablero(estado: Estado, atacanteId: string, objetivos: string[]): string[] {
  const escenaId = estado.mesa?.activa;
  if (!escenaId) return [];
  const origen = fichaDeActor(estado, escenaId, atacanteId);
  if (!origen) return [];
  const huella = (f: NonNullable<typeof origen>) => ({ ...f, ...casillasDe(estado, f) });
  const a = huella(origen);
  const diagonal = reglasMesaDe(estado).diagonales;
  return objetivos.filter((id) => {
    const destino = fichaDeActor(estado, escenaId, id);
    if (!destino) return false;
    const horizontal = distanciaEntre(a, huella(destino), diagonal);
    const vertical = Math.abs((origen.altura ?? 0) - (destino.altura ?? 0));
    return Math.hypot(horizontal, vertical) <= 5;
  });
}

/** Elegir a quién va la acción (los del tablero), y ventaja o desventaja a mano. */
export function DialogoObjetivos({ c, i, h, onCerrar, onUsar }: {
  c: Criatura; i: Instancia; h: HabilidadCriatura; onCerrar: () => void; onUsar: (ids: string[], modo: 'ventaja' | 'desventaja' | null) => void;
}) {
  const { estado } = useCofre();
  const marcado = useObjetivo();
  useEscape(onCerrar);
  const d = datosAccionCriatura(c, h);
  const max = d.objetivos;
  const candidatos = candidatosObjetivo(estado, i.id, true).filter((x) => x.id !== i.id || max === 0);
  // «Each creature within 10 feet»: los que están cerca, ya marcados
  const zona = areaDeAccion(h);
  const [elegidos, setElegidos] = useState<string[]>(() => (zona?.alrededor ? alrededorDe(estado, estado.mesa?.activa, i.id, zona).filter((id) => candidatos.some((x) => x.id === id)) : marcado && candidatos.some((x) => x.id === marcado) ? [marcado] : []));
  const [modo, setModo] = useState<'ventaja' | 'desventaja' | null>(null);
  const alternar = (id: string) => setElegidos((l) => (l.includes(id) ? l.filter((x) => x !== id) : max === 1 ? [id] : max > 0 && l.length >= max ? l : [...l, id]));
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="bcr-ob-t" className="panel dialogo bcr-objetivos" style={{ width: 400, overflowY: 'auto', padding: '20px 24px', zIndex: 40 }}>
        <Esquinas />
        <h2 id="bcr-ob-t" style={{ margin: 0, font: '600 22px var(--f-titulo)' }}>{h.nombre}</h2>
        <span className="ed-nota">{max === 0 ? (d.ayuda ? 'A quién ayuda' : zona?.alrededor ? `Marcados: ${zona.elige ? 'sus enemigos' : 'los que están'} a ${zona.area.pies} pies o menos` : 'Todos los que estén en el área') : max === 1 ? 'Un objetivo' : `Hasta ${max} objetivos`}</span>
        {candidatos.map((x) => {
          const act = actorDe(estado, x.id);
          return (
            <label key={x.id}>
              <input type={max === 1 ? 'radio' : 'checkbox'} name="bcr-ob" checked={elegidos.includes(x.id)} onChange={() => alternar(x.id)} />
              {act?.nombre ?? x.id}
            </label>
          );
        })}
        {d.ataque !== undefined && (
          <div className="chips" role="radiogroup" aria-label="Ventaja">
            {([[null, 'Normal'], ['ventaja', 'Ventaja'], ['desventaja', 'Desventaja']] as const).map(([v, t]) => (
              <button key={t} type="button" role="radio" aria-checked={modo === v} className={`chip ${modo === v ? 'on' : ''}`} onClick={() => setModo(v)}>{t}</button>
            ))}
          </div>
        )}
        <div className="chips">
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!elegidos.length} onClick={() => onUsar(elegidos, modo)}>Usar</button>
        </div>
      </section>
    </Capa>
  );
}
