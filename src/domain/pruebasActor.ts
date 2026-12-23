// Las pruebas de un actor cualquiera (personaje o criatura) para lo que se resuelve en el tablero enfrentando a dos:
// Atletismo, Acrobacias y si puede resistirse. Aparte de forcejeo.ts para que también las tire quien responde a lo
// pendiente (salvacionesPendientes.ts).

import { actorDe, instancia } from './actor';
import { tiradaDeValor } from './ataques';
import { efectosCondiciones } from './condiciones';
import { crearTirada, ESTILO_DM, estiloDe, QUIEN_DM, type Tirada } from './dados';
import { edicionDeActor } from './ediciones';
import { conVentaja, valor, type Valor } from './efectos';
import { hoja } from './hoja';
import { pruebaCarDelToken, pruebasDelToken } from './monstruo';
import { primerNombre } from './reglas';
import type { Estado } from './tipos';

export type PruebaForcejeo = 'atletismo' | 'acrobacias' | 'sigilo' | 'arcanos' | 'investigacion' | 'fue' | 'des' | 'int';
export const NOMBRE_PRUEBA: Record<PruebaForcejeo, string> = { atletismo: 'Atletismo', acrobacias: 'Acrobacias', sigilo: 'Sigilo', arcanos: 'Arcanos', investigacion: 'Investigación', fue: 'Fuerza', des: 'Destreza', int: 'Inteligencia' };

export const nombreCorto = (e: Estado, id: string) => { const a = actorDe(e, id); return a?.tipo === 'personaje' ? primerNombre(a.nombre) : a?.nombre ?? '?'; };

/** Con qué tira una prueba: la de su hoja o la de su ficha de criatura. */
export function pruebaDe(e: Estado, id: string, h: PruebaForcejeo): Valor {
  const p = e.personajes.find((x) => x.id === id);
  const deCar = h === 'fue' || h === 'des' || h === 'int';
  if (p) return deCar ? hoja(e, p).pruebas[h] : hoja(e, p).habilidades[h];
  const i = instancia(e, id);
  if (deCar) return i ? pruebaCarDelToken(e, i, h) : valor(0, h);
  return (i && pruebasDelToken(e, i, 'habilidad').find((x) => x.id === h)?.valor) || valor(0, h);
}

/** Lo que suele sacar de más: su bono, con 5 por ventaja o desventaja. */
export const esperado = (v: Valor) => v.total + (v.vent?.length && !v.desv?.length ? 5 : 0) - (v.desv?.length && !v.vent?.length ? 5 : 0);

/** La mejor de Atletismo y Acrobacias: la elige quien la tira, y siempre elige la que más le da. */
export const mejorPrueba = (e: Estado, id: string): PruebaForcejeo => (esperado(pruebaDe(e, id, 'acrobacias')) > esperado(pruebaDe(e, id, 'atletismo')) ? 'acrobacias' : 'atletismo');

/** Tira esa prueba (la de una criatura escondida, en privado). */
export function tirarPrueba(e: Estado, id: string, h: PruebaForcejeo, motivo: string, generar: (caras: number) => number, ventaja?: string): Tirada {
  const p = e.personajes.find((x) => x.id === id);
  return crearTirada({
    quien: p ? p.id : QUIEN_DM, nombre: nombreCorto(e, id), estilo: p ? estiloDe(p) : ESTILO_DM, ...tiradaDeValor(conVentaja(pruebaDe(e, id, h), ventaja), motivo, { salvacion: true }),
    ...(instancia(e, id)?.oculta ? { privada: true } : {}),
  }, generar);
}

const INCAPACES = ['incapacitado', 'paralizado', 'aturdido', 'inconsciente', 'petrificado'];
/** A 0 PV o con algo que le impide actuar: ni forcejea ni se resiste. */
export function incapaz(e: Estado, id: string): boolean {
  const a = actorDe(e, id);
  return !a || a.pvActual <= 0 || efectosCondiciones(a, edicionDeActor(e, id), a.inmuneCondiciones).activas.some((x) => INCAPACES.includes(x));
}
