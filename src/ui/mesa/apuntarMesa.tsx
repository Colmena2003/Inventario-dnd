// Atacar con un arma desde el tablero (M-6, diseno/Combate.dc.html §1 y §4: «clic en una casilla: elegir objetivo en
// el mapa y tirar»). El clic en el arma de la barra de mano va contra el objetivo marcado (T sobre una ficha) o, si no
// hay ninguno, pide elegirlo en el mapa. Antes de tirar mira el alcance, la desventaja por distancia o por un enemigo
// pegado y la cobertura de los muros (domain/apuntar.ts); el ataque lleva su objetivo y su cobertura al registro. Si
// la CA se conoce y el objetivo no puede reaccionar (Escudo…), «Impacta» o «Falla» se confirma solo.

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { actorDe } from '../../domain/actor';
import { apuntarArma, bonoCobertura, contraObjetivo, fuentesApunte, modoConMapa, piesEntre, textoContra, NOMBRE_COBERTURA, probabilidadAcierto, textoProbabilidad, unicoEnemigoAlAlcance, type Apunte } from '../../domain/apuntar';
import { criticoContra } from '../../domain/marcas';
import { mandoMesa } from './mandoMesa';
import { fuentesDeValor } from '../../domain/ataques';
import { criticoDe, total, type Modo } from '../../domain/dados';
import { mejorasTrasPifia, podriaAcertar } from '../../domain/mejorasAtaque';
import { escenaDe } from '../../domain/escenas';
import { fichaDeActor } from '../../domain/fichas';
import type { AtaqueArma } from '../../domain/hoja';
import { hostiles } from '../../domain/movimiento';
import { contraCa } from '../../domain/objetivos';
import { reaccionesCriatura, reaccionesDe, sirveReaccionCriatura } from '../../domain/reacciones';
import type { EntradaRegistro, Estado, OtroAtaque, Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { marcarObjetivo, objetivosActuales, useObjetivos } from '../../store/objetivo';
import { ataqueLanzado, porResolver, resolverAtaquesCon } from '../../store/ataquesPropios';
import { useAvisar } from '../avisos';
import { useTirarArma } from '../TirarArma';
import type { FichaInfo } from './InfoHud';

// ---- Pedir un objetivo en el mapa ----

/** Lo que espera la capa de fichas: que se haga clic en una ficha (Esc o clic derecho cancelan). */
export interface PeticionObjetivo {
  atacanteId: string;
  escenaId: string;
  texto: string;
  /** Recibe el actor elegido. */
  elegir: (actorId: string) => void;
  /** Para pintar en el mapa a quién llega (y a quién no) mientras se elige. */
  llega?: (actorId: string) => boolean;
  /** Por qué a ese no se puede: se dice y se sigue eligiendo, sin perder el ataque ni la acción. */
  impide?: (actorId: string) => string | null | undefined;
  /** Se eligen varios (un conjuro): sigue pidiendo tras cada clic, con los ya elegidos marcados. */
  varios?: { elegidos: readonly string[]; /** Cuántos rayos o dardos le tocan a cada uno. */ cuantos?: (actorId: string) => number };
  /** Quien lanza también se puede elegir. */
  conmigo?: boolean;
  /** Lo que se lee sobre cada ficha mientras se elige (la probabilidad de que le entre). */
  rotulo?: (actorId: string) => string | undefined;
  /** Se ha dejado (Esc, clic derecho, otra escena) o se ha pedido otra cosa. */
  alDejar?: () => void;
  /** Quién la pide: renovarla no cuenta como dejarla. */
  dueno?: string;
}

let peticion: PeticionObjetivo | null = null;
const oyentes = new Set<() => void>();
const fijar = (p: PeticionObjetivo | null) => { peticion = p; oyentes.forEach((f) => f()); };
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

export const pedirObjetivo = (p: PeticionObjetivo) => {
  const antes = peticion;
  fijar(p);
  if (antes?.alDejar && antes.dueno !== p.dueno) antes.alDejar();
};
export const cancelarPeticion = () => { const p = peticion; if (!p) return; fijar(null); p.alDejar?.(); };
/** Quien la pidió ya no la necesita (ha lanzado, se ha cerrado): se quita sin avisarle. */
export const retirarPeticion = (dueno: string) => { if (peticion?.dueno === dueno) fijar(null); };
/** La capa de fichas avisa de la ficha elegida. Devuelve por qué no vale, si no vale: entonces se sigue eligiendo. */
export function responderPeticion(actorId: string): string | null {
  const p = peticion;
  if (!p || (actorId === p.atacanteId && !p.conmigo)) return null;
  const no = p.impide?.(actorId);
  if (no) return no;
  if (!p.varios) fijar(null);
  p.elegir(actorId);
  return null;
}
export const usePeticionObjetivo = () => useSyncExternalStore(suscribir, () => peticion, () => peticion);

// ---- Lo que se resuelve solo ----

/** ¿Puede el objetivo reaccionar a que le ataquen (Escudo, Esquiva asombrosa, la reacción de una criatura)? */
const puedeReaccionar = (e: Estado, id: string, ataque: EntradaRegistro) =>
  reaccionesDe(e, id, 'te-atacan').length > 0 || reaccionesCriatura(e, id, 'te-atacan').some((r) => sirveReaccionCriatura(e, id, r.habilidad, ataque));

/**
 * Confirma solo «Impacta» o «Falla» en los ataques del tablero de este navegador: si se conoce la CA (con su cobertura)
 * y el objetivo no puede reaccionar. Si puede, se queda la tarjeta con sus botones y su reacción, como siempre. Va una
 * vez en la capa de fichas.
 */
export function ResolverAtaques() {
  const { estado, confirmarImpacto } = useCofre();
  const vivo = useRef({ estado, confirmarImpacto });
  vivo.current = { estado, confirmarImpacto };
  const intentar = useCallback((id: string) => {
    const { estado: e, confirmarImpacto: confirmar } = vivo.current;
    const r = (e.registro ?? []).find((x) => x.id === id);
    if (!r) return;
    porResolver.delete(id);
    if (r.tipo !== 'tirada' || !r.objetivos?.length) return;
    // El crítico y la pifia ya se ven solos en la tarjeta (sin confirmar); un 1 natural que aún se puede salvar, espera
    const crit = criticoDe(r.tirada);
    if (crit === 'pifia' && r.quien && mejorasTrasPifia(e, r.quien).length) porResolver.add(id);
    if (crit) return;
    if ((e.registro ?? []).some((x) => x.tipo === 'impacto' && x.respondeA === id)) return;
    const [c] = contraCa(e, r.tirada, r.objetivos.slice(0, 1), r.cobertura, r.masCa);
    if (!c || c.impacta === null) return;
    // Sigue esperando: cuando reaccione, se vuelve a mirar con la CA que tenga
    if (puedeReaccionar(e, c.id, r)) { porResolver.add(id); return; }
    // Falla, pero quien ataca puede gastar algo que lo haga acertar (Ataque preciso…): lo decide él en la tarjeta
    // (sigue esperando: tras gastarlo, se vuelve a mirar con el ataque nuevo)
    if (!c.impacta && c.ca !== undefined && r.quien && podriaAcertar(e, r.quien, total(r.tirada), c.ca)) { porResolver.add(id); return; }
    confirmar(id, c.impacta);
  }, []);
  useEffect(() => resolverAtaquesCon(intentar), [intentar]);
  useEffect(() => { for (const id of [...porResolver]) intentar(id); }, [estado.registro, intentar]);
  return null;
}

// ---- Atacar desde la barra de mano ----

/** Quien mira ve la CA de ese objetivo: el Máster siempre; un jugador, la de los personajes (la de las criaturas, no). */
const veCa = (e: Estado, esDm: boolean, id: string) => esDm || e.personajes.some((p) => p.id === id);

/** El primer objetivo marcado que está en el mapa de quien ataca (y no es él). */
function objetivoEnMapa(e: Estado, escenaId: string, atacanteId: string, marcados: readonly string[]): string | undefined {
  // Una criatura ya derrotada deja de ser el objetivo: el siguiente ataque pregunta (o va al único que queda cerca)
  return marcados.find((id) => id !== atacanteId && !!fichaDeActor(e, escenaId, id) && (e.personajes.some((p) => p.id === id) || !actorDe(e, id)?.caido));
}

/**
 * Alguien a 5 pies, para lo que no es un arma (Ayudar, Empujar, Agarrar): el marcado con T, el único enemigo que hay o, con
 * varios, el que se elija en el mapa. `sirve`: contra quién se puede. «nadie» si no hay nadie cerca y «sin-mapa» si no tiene ficha.
 */
export function useElegirCerca() {
  const { estado } = useCofre();
  const vivo = useRef(estado);
  vivo.current = estado;
  return (actorId: string, texto: string, hacer: (id: string) => void, sirve: (id: string) => boolean, hasta = 5): 'elegido' | 'nadie' | 'sin-mapa' => {
    const e = vivo.current;
    const escenaId = e.personajes.some((p) => p.id === actorId) ? escenaDe(e, actorId)?.id : e.mesa?.activa;
    const yo = escenaId ? fichaDeActor(e, escenaId, actorId) : undefined;
    if (!escenaId || !yo) return 'sin-mapa';
    const cerca = (mandoMesa()?.fichas() ?? []).map((v) => v.ficha)
      .filter((f) => f.escenaId === escenaId && f.actorId !== actorId && piesEntre(e, yo, f) <= hasta && (actorDe(e, f.actorId)?.pvActual ?? 0) > 0).map((f) => f.actorId);
    const marcado = objetivosActuales().find((id) => cerca.includes(id) && hostiles(e, actorId, id));
    const enemigos = cerca.filter((id) => hostiles(e, actorId, id));
    const unico = marcado ?? (enemigos.length === 1 ? enemigos[0] : undefined);
    if (unico) { hacer(unico); return 'elegido'; }
    if (!enemigos.length) return 'nadie';
    pedirObjetivo({ atacanteId: actorId, escenaId, texto, elegir: hacer, llega: (id) => cerca.includes(id) && sirve(id),
      impide: (id) => {
        const ahora = vivo.current, mia = fichaDeActor(ahora, escenaId, actorId), suya = fichaDeActor(ahora, escenaId, id);
        const pies = mia && suya ? piesEntre(ahora, mia, suya) : 0;
        return pies > hasta ? `${actorDe(ahora, id)?.nombre ?? 'Esa criatura'} está a ${pies} pies: tiene que estar a ${hasta}` : null;
      },
    });
    return 'elegido';
  };
}

/**
 * A qué criatura va un rasgo que alcanza a una sola (Maldición del filo, una maniobra, Inspiración bárdica): la que se pulsa en el mapa, dentro de
 * lo que dice su texto («within 30 feet of you»). false si quien lo usa no está en el mapa: se elige en su ventana.
 */
export function useElegirMarcado() {
  const { estado } = useCofre();
  const vivo = useRef(estado);
  vivo.current = estado;
  return (actorId: string, nombre: string, textoRasgo: string | undefined, hacer: (id: string) => void, a: 'enemigo' | 'aliado' | 'otro' = 'enemigo'): boolean => {
    const escenaId = escenaDe(vivo.current, actorId)?.id;
    if (!escenaId || !fichaDeActor(vivo.current, escenaId, actorId)) return false;
    const pies = Number(textoRasgo?.match(/within (\d+) feet/i)?.[1]) || Infinity;
    pedirObjetivo({
      atacanteId: actorId, escenaId, texto: `${nombre}: ¿a quién?`, elegir: (id) => { if (a === 'enemigo') marcarObjetivo(id); hacer(id); }, ...(a === 'aliado' ? { conmigo: true } : {}),
      llega: (id) => { const e = vivo.current, yo = fichaDeActor(e, escenaId, actorId), f = fichaDeActor(e, escenaId, id); return !!yo && !!f && (a === 'enemigo' ? hostiles(e, actorId, id) : e.personajes.some((p) => p.id === id)) && piesEntre(e, yo, f) <= pies; },
    });
    return true;
  };
}

const textoMotivos = (a: Apunte) => textoContra({ vent: a.vent, desv: a.motivos, autoCrit: a.autoCrit });

/**
 * El clic en un arma de la barra de mano y lo que su ficha informativa cuenta del objetivo. Sin ficha en el mapa (o sin
 * escena) ataca como siempre: sin objetivo ni distancias.
 */
export function useAtaqueMesa(p: Personaje) {
  const { estado, rol } = useCofre();
  const arma = useTirarArma();
  const avisar = useAvisar();
  const marcados = useObjetivos();
  const vivo = useRef(estado);
  vivo.current = estado;
  const esDm = rol?.tipo === 'dm';

  /** El arma con el rango de crítico que le dé su marca en ese objetivo (Maldición del filo: 19–20). */
  const conCritico = (e: Estado, a: AtaqueArma, id: string): AtaqueArma => ({ ...a, critico: Math.min(a.critico, criticoContra(e, p.id, id)) });
  const lanzar = (a: AtaqueArma, modo: Modo | null | undefined, escenaId: string, objetivoId: string, otro?: OtroAtaque) => {
    const e = vivo.current;
    const ap = apuntarArma(e, escenaId, p.id, objetivoId, a.alcancePies, a.objeto.nombre);
    if (ap?.motivoNo) { avisar(ap.motivoNo, true); return; }
    const motivos = ap ? textoMotivos(ap) : '';
    if (motivos) avisar(motivos);
    const cob = bonoCobertura(ap?.cobertura);
    void arma.atacar(p, conCritico(e, a, objetivoId), modoConMapa(modo, fuentesDeValor(a.bono, a.modoBase), ...fuentesApunte(ap)), {
      objetivos: [objetivoId], ...(cob ? { cobertura: { [objetivoId]: cob } } : {}), ...(motivos ? { nota: motivos } : {}), ...(ap?.autoCrit ? { criticoSiImpacta: true as const } : {}), ...(ap?.ayuda ? { ayuda: ap.ayuda } : {}),
      // Lanzada desde lejos no es cuerpo a cuerpo: el golpe no letal no vale
      ...(ap && ap.pies > (a.alcancePies?.cuerpo ?? 0) && a.alcancePies ? { noLetal: undefined } : {}),
    }, otro)
      .then((x) => { if (x?.tipo === 'tirada') ataqueLanzado(x.id, true); });
  };

  const atacar = (a: AtaqueArma, modo?: Modo | null) => {
    // Sin pedir objetivo: con una luz en la otra mano, el arma a dos manos no ataca (hoja.ts, `bloqueo`)
    if (a.bloqueo) { avisar(a.bloqueo, true); return; }
    const e = vivo.current;
    const escenaId = escenaDe(e, p.id)?.id;
    if (!escenaId || !fichaDeActor(e, escenaId, p.id)) { void arma.atacar(p, a, modo).then((x) => { if (x) ataqueLanzado(x.id, false); }); return; }
    const objetivo = objetivoEnMapa(e, escenaId, p.id, objetivosActuales());
    if (objetivo) { lanzar(a, modo, escenaId, objetivo); return; }
    const unico = unicoEnemigoAlAlcance(e, escenaId, p.id, a.alcancePies, (id) => mandoMesa()?.fichas().some((v) => v.ficha.actorId === id) ?? false);
    if (unico) { marcarObjetivo(unico); lanzar(a, modo, escenaId, unico); return; }
    // Sin objetivo: se elige en el mapa (y queda marcado para los siguientes ataques)
    pedirObjetivo({
      atacanteId: p.id, escenaId, texto: `¿A quién atacas con ${a.objeto.nombre}?`,
      llega: (id) => !apuntarArma(vivo.current, escenaId, p.id, id, a.alcancePies)?.motivoNo,
      impide: (id) => apuntarArma(vivo.current, escenaId, p.id, id, a.alcancePies, a.objeto.nombre)?.motivoNo,
      rotulo: (id) => probabilidadDe(vivo.current, escenaId, a, id, modo),
      elegir: (id) => { marcarObjetivo(id); lanzar(a, modo, escenaId, id); },
    });
  };

  /** La probabilidad de acertar a ese, si quien mira conoce su CA. */
  const probabilidadDe = (e: Estado, escenaId: string, a: AtaqueArma, id: string, elegido?: Modo | null): string | undefined => {
    const ca = veCa(e, esDm, id) ? actorDe(e, id)?.ca : undefined;
    const ap = ca === undefined ? null : apuntarArma(e, escenaId, p.id, id, a.alcancePies, a.objeto.nombre);
    if (ca === undefined || !ap || ap.motivoNo) return undefined;
    const modo = modoConMapa(elegido, fuentesDeValor(a.bono, a.modoBase), ...fuentesApunte(ap));
    return textoProbabilidad(probabilidadAcierto(a.bono.total, ca + bonoCobertura(ap.cobertura), {
      ...(modo ? { modo } : {}), critMin: conCritico(e, a, id).critico, ...(a.tresD20 ? { tresD20: true } : {}), dados: (a.bono.dados ?? []).map((x) => x.dado),
    }));
  };

  /** Lo que se suma a la ficha del arma: contra quién, a cuántos pies, la probabilidad y lo que la cambia. */
  const fichaContra = (a: AtaqueArma): Pick<FichaInfo, 'lineas' | 'aviso' | 'titular'> => {
    if (a.bloqueo) return { aviso: a.bloqueo };
    const escenaId = escenaDe(estado, p.id)?.id;
    if (!escenaId || !fichaDeActor(estado, escenaId, p.id)) return {};
    const id = objetivoEnMapa(estado, escenaId, p.id, marcados);
    const objetivo = id && actorDe(estado, id);
    if (!id || !objetivo) return { lineas: ['Sin objetivo: si solo hay un enemigo a tu alcance, va a él; si no, al atacar eliges a quién en el mapa (o márcalo antes con T)'] };
    const ap = apuntarArma(estado, escenaId, p.id, id, a.alcancePies, a.objeto.nombre);
    if (!ap) return {};
    const lineas = [`Contra ${objetivo.nombre}, a ${ap.pies} pies`];
    if (ap.motivoNo) return { lineas, aviso: ap.motivoNo };
    if (ap.cobertura !== 0 && ap.cobertura !== 'total') lineas.push(`Tiene ${NOMBRE_COBERTURA[ap.cobertura]} (+${ap.cobertura} a su CA)`);
    const motivos = textoMotivos(ap);
    if (motivos) lineas.push(motivos);
    const pr = probabilidadDe(estado, escenaId, a, id);
    return pr ? { titular: `${pr} de acertar`, lineas } : { lineas };
  };

  /** El segundo golpe de Cleave o de Horde Breaker, a quien se haya elegido en su tarjeta. */
  const otro = (a: AtaqueArma, cual: OtroAtaque, objetivoId: string) => {
    const escenaId = escenaDe(vivo.current, p.id)?.id;
    if (escenaId) lanzar(cual === 'cleave' ? { ...a, alcancePies: { cuerpo: a.alcancePies?.cuerpo ?? 5 } } : a, undefined, escenaId, objetivoId, cual);
  };

  return { atacar, fichaContra, otro };
}

/**
 * Un ataque de oportunidad con un arma: gasta la reacción y va a quien se marcha, sin mirar la distancia (cuando sale la
 * tarjeta su ficha ya está lejos: el golpe es de justo antes de irse).
 */
export function useAtaqueOportunidad() {
  const { estado } = useCofre();
  const arma = useTirarArma();
  /** `libre`: sin gastar la reacción (Vigilant Defender). */
  return (p: Personaje, a: AtaqueArma, objetivoId: string, libre = false) => {
    const c = contraObjetivo(estado, objetivoId, { cac: true, pies: a.alcancePies?.cuerpo ?? 5, atacante: p.id });
    const nota = textoContra(c);
    void arma.atacar(p, { ...a, critico: Math.min(a.critico, criticoContra(estado, p.id, objetivoId)) }, modoConMapa(undefined, fuentesDeValor(a.bono, a.modoBase), ...fuentesApunte({ vent: c.vent, motivos: c.desv })), {
      objetivos: [objetivoId], ...(nota ? { nota } : {}), ...(c.autoCrit ? { criticoSiImpacta: true as const } : {}), ...(c.ayuda ? { ayuda: c.ayuda } : {}),
    }, libre ? 'libre' : 'reaccion')
      .then((x) => { if (x?.tipo === 'tirada') ataqueLanzado(x.id, true); });
  };
}
