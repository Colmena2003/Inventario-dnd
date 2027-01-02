// Las acciones comunes que cualquiera puede hacer en su turno (M-3, diseno/Movimiento.dc.html §4): correr, retirarse,
// esquivar, esconderse, ayudar, empujar y agarrar. Gastan la acción (o la adicional, si un rasgo lo da: Acción astuta,
// Paso del viento…), quedan en el registro y, las que cambian algo del turno, lo apuntan en su economía (tipos.ts,
// `Economia`): ayudar contra un enemigo da ventaja al próximo ataque de un aliado contra él (apuntar.ts, contraObjetivo);
// empujar, derribar, agarrar y soltarse se resuelven con sus dados (forcejeo.ts). Correr suma otra vez la velocidad (movimiento.ts, restanteDe), retirarse quita los avisos de ataque de
// oportunidad y esquivar dura hasta su próximo turno. Todo eso se borra al empezar su turno (economia.ts, recuperar).
// Sin imports de acciones.ts: lo usa accionesMesa.ts.

import { economiaDe, gastar, gastarAtaque } from './economia';
import { instancia, plantillaDe } from './actor';
import { edicionDe, edicionPj, type Edicion } from './ediciones';
import { aplicarForcejeo, soltarPresas, type PlanForcejeo } from './forcejeo';
import { anotar } from './registro';
import type { Economia, EntradaRegistro, Estado } from './tipos';
import { norm } from './texto';
import { luzDondeEsta } from './visionMesa';

export type IdComun =
  | 'correr' | 'retirarse' | 'esquivar' | 'esconderse' | 'ayudar' | 'empujar' | 'derribar' | 'agarrar' | 'soltarse' | 'soltar' | 'dejarse-ver' | 'hacer-preparada'
  | 'buscar' | 'preparar' | 'objeto' | 'estudiar' | 'influir';

export interface AccionComun {
  id: IdComun;
  nombre: string;
  /** Lo que se lee en el registro y en su ayuda. */
  texto: string;
  /** La tirada que abre, si la hay (el id de la habilidad de la hoja). En 2024, Empujar y Agarrar no tiran: salva el otro. */
  tirada?: 'sigilo' | 'atletismo' | 'percepcion';
  /** Se puede hacer como acción adicional si un rasgo lo da (Acción astuta, Huida ágil). */
  adicional?: boolean;
  /** Va dentro de la acción de Atacar: sustituye a uno de sus ataques (Empujar, Agarrar). */
  ataque?: boolean;
  /** No está en la barra: sale como botón cuando toca (agarrado, o con alguien agarrado). */
  suelta?: 'accion' | 'gratis';
  /** Solo en esas ediciones (la del personaje; la de la campaña para las criaturas). Sin él, en las dos. */
  ediciones?: Edicion[];
}

export const ACCIONES_COMUNES: readonly AccionComun[] = [
  { id: 'correr', nombre: 'Correr', texto: 'Corre: este turno se mueve otra vez su velocidad.', adicional: true },
  { id: 'retirarse', nombre: 'Retirarse', texto: 'Se retira: su movimiento no provoca ataques de oportunidad este turno.', adicional: true },
  { id: 'esquivar', nombre: 'Esquivar', texto: 'Esquiva: hasta su próximo turno, los ataques contra él tienen desventaja y sus salvaciones de Destreza, ventaja.' },
  { id: 'esconderse', nombre: 'Esconderse', texto: 'Intenta esconderse (Sigilo). Escondido, ataca con ventaja y a él le atacan con desventaja, hasta que ataque, lance un conjuro o le vean.', tirada: 'sigilo', adicional: true },
  { id: 'ayudar', nombre: 'Ayudar', texto: 'Ayuda a un aliado: su próxima prueba o ataque tiene ventaja. Con un enemigo a 5 pies, el próximo ataque de un aliado contra él lleva la ventaja sola.', adicional: true },
  // [2014] Un ataque especial cuerpo a cuerpo dentro de la acción de Atacar: Atletismo contra Atletismo o Acrobacias.
  // [2024] Una opción del Golpe desarmado, dentro de la acción de Atacar: el otro salva Fuerza o Destreza (CD 8 + FUE + competencia).
  { id: 'empujar', nombre: 'Empujar', texto: 'Intenta apartar 5 pies a alguien. Sustituye a uno de los ataques de su acción de Atacar.', tirada: 'atletismo', ataque: true },
  { id: 'derribar', nombre: 'Derribar', texto: 'Intenta tirar a alguien al suelo. Sustituye a uno de los ataques de su acción de Atacar.', tirada: 'atletismo', ataque: true },
  { id: 'agarrar', nombre: 'Agarrar', texto: 'Intenta agarrar a alguien: su velocidad pasa a 0. Sustituye a uno de los ataques de su acción de Atacar.', tirada: 'atletismo', ataque: true },
  { id: 'soltarse', nombre: 'Soltarse', texto: 'Intenta soltarse de quien le agarra.', suelta: 'accion' },
  { id: 'soltar', nombre: 'Soltar', texto: 'Suelta a quien tenía agarrado.', suelta: 'gratis' },
  { id: 'dejarse-ver', nombre: 'Dejarse ver', texto: 'Deja de estar escondido.', suelta: 'gratis' },
  { id: 'hacer-preparada', nombre: 'Hacer lo preparado', texto: 'Hace la acción que tenía preparada (gasta su reacción).', suelta: 'gratis' },
  { id: 'buscar', nombre: 'Buscar', texto: 'Busca algo con atención (Percepción).', tirada: 'percepcion', adicional: true },
  { id: 'preparar', nombre: 'Preparar', texto: 'Prepara una acción para cuando pase algo. Fuera de su turno, lo que use de la barra gasta su reacción en vez de la acción. Se pierde al empezar su próximo turno.' },
  { id: 'objeto', nombre: 'Usar un objeto', texto: 'Usa un objeto que necesita su acción.', ediciones: ['2014'] },
  { id: 'objeto', nombre: 'Utilizar', texto: 'Utiliza un objeto que no es mágico (abrir una puerta atrancada, encender una lámpara…).', ediciones: ['2024'] },
  { id: 'estudiar', nombre: 'Estudiar', texto: 'Estudia algo (Inteligencia: Arcanos, Historia, Investigación, Naturaleza o Religión).', ediciones: ['2024'], adicional: true },
  { id: 'influir', nombre: 'Influir', texto: 'Intenta convencer a alguien (Carisma, o Sabiduría con Trato con animales).', ediciones: ['2024'] },
];

/** La edición con la que actúa: la suya, si es un personaje; la de la campaña, si es una criatura. */
export const edicionActor = (e: Estado, actorId: string): Edicion => {
  const p = e.personajes.find((x) => x.id === actorId);
  return p ? edicionPj(e, p) : edicionDe(e);
};

/** Las acciones comunes que tiene en su edición. */
export const comunesDe = (e: Estado, actorId: string): AccionComun[] => {
  const ed = edicionActor(e, actorId);
  return ACCIONES_COMUNES.filter((c) => !c.suelta && (!c.ediciones || c.ediciones.includes(ed)));
};

const normal = norm;
const SOMBRAS = /^shadow stealth$/;
/** Qué rasgos dejan hacer cuáles como acción adicional. Acción astuta (pícaro): correr, retirarse, esconderse. */
const ADICIONAL: { re: RegExp; ids: IdComun[]; texto?: RegExp }[] = [
  { re: /^(cunning action|accion astuta)\b/, ids: ['correr', 'retirarse', 'esconderse'] },
  { re: /^(nimble escape|huida agil|escape agil)\b/, ids: ['retirarse', 'esconderse'] },
  { re: /^vanish$/, ids: ['esconderse'] },
  // «While in dim light or darkness, the shadow can take the Hide action as a bonus action»: la luz se mira en adicionalDe; sin la visión de la escena encendida, lo decide la mesa
  { re: SOMBRAS, ids: ['esconderse'] },
  { re: /^master of tactics$/, ids: ['ayudar'] },
  // [2024] Las dotes de 2014 con el mismo nombre no lo dan
  { re: /^keen mind$/, ids: ['estudiar'], texto: /study action as a bonus action/i },
  { re: /^observant$/, ids: ['buscar'], texto: /search action as a bonus action/i },
];

const EN_INGLES: Record<string, IdComun> = { dash: 'correr', disengage: 'retirarse', hide: 'esconderse' };
/**
 * Las acciones comunes que hace una criatura con esa acción o ese rasgo: «The assassin takes the Dash, Disengage, or Hide action» (2024,
 * una acción adicional) o «can take the Disengage or Hide action as a bonus action» (2014). No las que van tras otra cosa (Prowl) ni Hasten, que hace dos.
 */
export function comunesDeCriatura(h: { descripcion?: string }): IdComun[] {
  const m = /^(?:while in dim light or darkness, )?the [\w' -]+? (?:takes the ([\w, ]+?) action\b|can take the ([\w, ]+?) action as a bonus action)|^on each of its turns, the [\w' -]+? can use a bonus action to take the ([\w, ]+?) action/i.exec(h.descripcion ?? '');
  return (m?.[1] ?? m?.[2] ?? m?.[3] ?? '').toLowerCase().split(/, or |, | or /).flatMap((x) => EN_INGLES[x.trim()] ?? []);
}

/** ¿Ese rasgo deja hacer alguna acción común como adicional? (Acción astuta, Nimble Escape: van en el botón de cada una). */
export const daAdicional = (h: { nombre?: string; descripcion?: string }, id?: IdComun) =>
  ADICIONAL.some((r) => (!id || r.ids.includes(id)) && r.re.test(normal(h.nombre ?? '')) && (!r.texto || r.texto.test(h.descripcion ?? '')));

/** [5e] «As a bonus action on each of your turns until the spell ends, you can take the Dash action». */
const CORRE = /^expeditious retreat$/i;

/** ¿Puede hacer esta acción común como acción adicional? Solo si un rasgo suyo lo da. */
export function adicionalDe(e: Estado, actorId: string, id: IdComun): boolean {
  const c = accionComun(id);
  if (!c?.adicional) return false;
  const p = e.personajes.find((x) => x.id === actorId);
  if (id === 'correr' && (p ?? instancia(e, actorId))?.efectos?.some((ef) => CORRE.test(ef.nombre) && ef.modificadores.some((m) => /^Correr como acción adicional/.test(m.texto ?? '')))) return true;
  const i = p ? undefined : instancia(e, actorId);
  return (p?.habilidades ?? (i ? plantillaDe(e, i)?.habilidades : undefined) ?? []).some((h) => (daAdicional(h, id) || (!p && comunesDeCriatura(h).includes(id)))
    && !(SOMBRAS.test(normal(h.nombre ?? '')) && luzDondeEsta(e, actorId) === 'brillante'));
}

/** A cuántos pies puede estar el enemigo contra el que se ayuda: 5, o 30 con Master of Tactics («rather than within 5 feet of you»). */
export const piesAyuda = (e: Estado, actorId: string) => (adicionalDe(e, actorId, 'ayudar') ? 30 : 5);

export const accionComun = (id: string) => ACCIONES_COMUNES.find((x) => x.id === id);

/** ¿Está en el combate? (Fuera de combate no se lleva la cuenta del turno.) */
export const enCombate = (e: Estado, actorId: string) => !!e.encuentro?.activo && e.encuentro.orden.some((p) => p.id === actorId);

function conEconomia(e: Estado, id: string, n: Economia): Estado {
  const poner = <T extends { id: string; economia?: Economia }>(x: T): T => {
    if (x.id !== id) return x;
    const { economia: _v, ...resto } = x;
    return (Object.keys(n).length ? { ...resto, economia: n } : resto) as T;
  };
  if (e.personajes.some((p) => p.id === id)) return { ...e, personajes: e.personajes.map(poner) };
  if (instancia(e, id)) return { ...e, instancias: (e.instancias ?? []).map(poner) };
  throw new Error('Ya no está en la campaña');
}

/** Lo que lleva la acción ya decidido: el forcejeo con sus dados tirados, o contra quién ayuda. */
export interface ExtraComun { forcejeo?: PlanForcejeo; /** Ya la ha pagado un rasgo (Spell Subterfuge): no gasta nada más. */ pagado?: true; ayuda?: { id: string; objetivo: string }; /** Se ha escondido, con ese Sigilo. */ escondido?: { total: number; desde: number } }

/**
 * Hace una acción común: gasta la acción (o la adicional), apunta lo que cambia del turno y la deja en el registro.
 * Fuera de combate solo la apunta en el registro. Gastarla otra vez no se impide (es un recordatorio).
 */
export function hacerAccionComun(e: Estado, actorId: string, id: IdComun, adicional: boolean, entrada: EntradaRegistro, extra: ExtraComun = {}): Estado {
  const c = accionComun(id);
  if (!c) throw new Error('Esa acción no existe');
  if (adicional && !adicionalDe(e, actorId, id)) throw new Error(`${c.nombre} solo se hace como acción adicional con un rasgo que lo dé (Acción astuta…)`);
  let x = e;
  if (enCombate(e, actorId) && c.suelta !== 'gratis') {
    // Empujar y Agarrar van dentro de la acción de Atacar (como un ataque más del Ataque extra)
    const pagado = extra.pagado ? e : c.ataque && !adicional ? gastarAtaque(e, actorId) : gastar(e, actorId, adicional ? 'adicional' : 'accion');
    const eco: Economia = { ...economiaDe(pagado, actorId) };
    if (id === 'correr') eco.carreras = Math.min(9, (eco.carreras ?? 0) + 1);
    if (id === 'retirarse') eco.retirado = true;
    if (id === 'esquivar') eco.esquivando = true;
    if (id === 'ayudar' && extra.ayuda) eco.ayuda = extra.ayuda;
    if (id === 'preparar') eco.preparada = true;
    if (id === 'esconderse') { delete eco.escondido; if (extra.escondido) eco.escondido = extra.escondido; }
    x = conEconomia(e, actorId, eco);
  }
  if (id === 'dejarse-ver') { const { escondido: _v, ...eco } = economiaDe(x, actorId); x = conEconomia(x, actorId, eco); }
  if (id === 'hacer-preparada' && economiaDe(x, actorId).preparada) { const { preparada: _p, ...eco } = economiaDe(gastar(x, actorId, 'reaccion'), actorId); x = conEconomia(x, actorId, eco); }
  if (id === 'soltar') x = soltarPresas(x, actorId);
  if (extra.forcejeo) x = aplicarForcejeo(x, extra.forcejeo);
  return anotar(x, entrada);
}
