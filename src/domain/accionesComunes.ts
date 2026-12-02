// Las acciones comunes que cualquiera puede hacer en su turno (M-3, diseno/Movimiento.dc.html §4): correr, retirarse,
// esquivar, esconderse, ayudar, empujar y agarrar. Gastan la acción (o la adicional, si un rasgo lo da: Acción astuta,
// Paso del viento…), quedan en el registro y, las que cambian algo del turno, lo apuntan en su economía (tipos.ts,
// `Economia`): correr suma otra vez la velocidad (movimiento.ts, restanteDe), retirarse quita los avisos de ataque de
// oportunidad y esquivar dura hasta su próximo turno. Todo eso se borra al empezar su turno (economia.ts, recuperar).
// Sin imports de acciones.ts: lo usa accionesMesa.ts.

import { economiaDe, gastar } from './economia';
import { instancia } from './actor';
import { anotar } from './registro';
import type { Economia, EntradaRegistro, Estado } from './tipos';

export type IdComun = 'correr' | 'retirarse' | 'esquivar' | 'esconderse' | 'ayudar' | 'empujar' | 'agarrar';

export interface AccionComun {
  id: IdComun;
  nombre: string;
  /** Lo que se lee en el registro y en su ayuda. */
  texto: string;
  /** La tirada que abre, si la hay (el id de la habilidad de la hoja). */
  tirada?: 'sigilo' | 'atletismo';
  /** Se puede hacer como acción adicional si un rasgo lo da. */
  adicional?: boolean;
}

export const ACCIONES_COMUNES: readonly AccionComun[] = [
  { id: 'correr', nombre: 'Correr', texto: 'Corre: este turno se mueve otra vez su velocidad.', adicional: true },
  { id: 'retirarse', nombre: 'Retirarse', texto: 'Se retira: su movimiento no provoca ataques de oportunidad este turno.', adicional: true },
  { id: 'esquivar', nombre: 'Esquivar', texto: 'Esquiva: hasta su próximo turno, los ataques contra él tienen desventaja y sus salvaciones de Destreza, ventaja.' },
  { id: 'esconderse', nombre: 'Esconderse', texto: 'Intenta esconderse (Sigilo).', tirada: 'sigilo', adicional: true },
  { id: 'ayudar', nombre: 'Ayudar', texto: 'Ayuda a un aliado: su próxima prueba o ataque tiene ventaja.' },
  { id: 'empujar', nombre: 'Empujar', texto: 'Intenta empujar o derribar (Atletismo).', tirada: 'atletismo' },
  { id: 'agarrar', nombre: 'Agarrar', texto: 'Intenta agarrar (Atletismo).', tirada: 'atletismo' },
];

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

/**
 * Hace una acción común: gasta la acción (o la adicional), apunta lo que cambia del turno y la deja en el registro.
 * Fuera de combate solo la apunta en el registro. Gastarla otra vez no se impide (es un recordatorio).
 */
export function hacerAccionComun(e: Estado, actorId: string, id: IdComun, adicional: boolean, entrada: EntradaRegistro): Estado {
  const c = accionComun(id);
  if (!c) throw new Error('Esa acción no existe');
  if (adicional && !c.adicional) throw new Error(`${c.nombre} no se puede hacer como acción adicional`);
  let x = e;
  if (enCombate(e, actorId)) {
    const eco: Economia = { ...economiaDe(gastar(e, actorId, adicional ? 'adicional' : 'accion'), actorId) };
    if (id === 'correr') eco.carreras = Math.min(9, (eco.carreras ?? 0) + 1);
    if (id === 'retirarse') eco.retirado = true;
    if (id === 'esquivar') eco.esquivando = true;
    x = conEconomia(e, actorId, eco);
  }
  return anotar(x, entrada);
}
