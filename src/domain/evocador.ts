// El mago evocador, en sus propios conjuros (lanzamiento.ts los mira por el nombre del rasgo, así que valen para los
// personajes ya creados):
//
// - Sculpt Spells [PHB y XPHB]: «When you cast an evocation spell that affects other creatures that you can see, you can
//   choose a number of them equal to 1 + the spell's level. The chosen creatures automatically succeed on their saving
//   throws against the spell, and they take no damage if they would normally take half damage on a successful save».
// - Potent Cantrip: quien supera la salvación contra su truco recibe la mitad del daño; en 2024, también si falla el ataque.

import type { Edicion } from './ediciones';
import { afiliacionDe } from './hudMesa';
import { norm } from './texto';
import type { EfectoAtaque, Estado, HabilidadPj, Personaje, TiradaHab } from './tipos';

export const ESCULPIR = 'Sculpt Spells';
const POTENTE = 'Potent Cantrip';
const tiene = (p: Pick<Personaje, 'habilidades'>, nombre: string) => (p.habilidades ?? []).some((h) => norm(h.nombre) === norm(nombre));

/** ¿Vale Sculpt Spells en ese conjuro? De evocación y con salvación. */
export const esculpe = (p: Pick<Personaje, 'habilidades'>, h: Pick<HabilidadPj, 'conjuro' | 'salvacion'>) =>
  !!h.salvacion && norm(h.conjuro?.escuela ?? '') === 'evocacion' && tiene(p, ESCULPIR);

/** A quiénes protege con ese conjuro, de entre los que pilla: los de su lado, nunca a sí mismo, hasta 1 + su nivel. */
export function esculpidos(e: Pick<Estado, 'personajes' | 'instancias' | 'bestiario'>, p: Pick<Personaje, 'id' | 'habilidades'>, h: Pick<HabilidadPj, 'conjuro' | 'salvacion'>, nivel: number, pillados: readonly string[]): Set<string> {
  if (!esculpe(p, h)) return new Set();
  const lado = (id: string) => ['party', 'aliado'].indexOf(afiliacionDe(e, id));
  const suyos = [...new Set(pillados)].filter((id) => id !== p.id && lado(id) >= 0).sort((a, b) => lado(a) - lado(b));
  return new Set(suyos.slice(0, 1 + nivel));
}

/** El truco con su «si la supera»: con Potent Cantrip, la mitad de un daño que si no se perdería. */
export function conTrucoPotente<T extends Pick<HabilidadPj, 'conjuro' | 'salvacion' | 'tiradas'>>(p: Pick<Personaje, 'habilidades'>, h: T): T {
  const dana = (h.tiradas ?? []).some((t) => t.tipo === 'dano');
  if (h.conjuro?.nivel !== 0 || h.conjuro.equipo || !h.salvacion || !dana || /mitad|half/i.test(h.salvacion.exito ?? '') || !tiene(p, POTENTE)) return h;
  return { ...h, salvacion: { ...h.salvacion, exito: 'mitad de daño, sin más efecto' } };
}

/** El conjuro cuyo texto hace la mitad del daño al fallar (Melf's Acid Arrow: «on a miss… half as much of the initial damage»). */
export function falloMitad(h: Pick<HabilidadPj, 'nombre'>, tiradas: readonly TiradaHab[]): EfectoAtaque[] {
  const dano = tiradas.find((t) => t.tipo === 'dano');
  return dano ? [{ id: 'fallo-mitad', nombre: h.nombre, disparo: 'fallo', tipo: 'dano', formula: dano.formula, mitad: true, ...(dano.etiqueta ? { etiqueta: dano.etiqueta } : {}), descripcion: 'Aunque falle el ataque, le hace la mitad del daño, y nada más.' }] : [];
}

/** [2024] El truco que falla el ataque hace la mitad de su daño: un efecto «al fallar» en la tarjeta del ataque. */
export function falloPotente(p: Pick<Personaje, 'habilidades'>, ed: Edicion, h: Pick<HabilidadPj, 'conjuro'>, tiradas: readonly TiradaHab[]): EfectoAtaque[] {
  const dano = tiradas.find((t) => t.tipo === 'dano');
  if (ed !== '2024' || h.conjuro?.nivel !== 0 || h.conjuro.equipo || !dano || !tiene(p, POTENTE)) return [];
  return [{
    id: 'potent-cantrip', nombre: POTENTE, disparo: 'fallo', tipo: 'dano', formula: dano.formula, mitad: true, ...(dano.etiqueta ? { etiqueta: dano.etiqueta } : {}),
    descripcion: 'Aunque falles el ataque, le haces la mitad del daño del truco, sin más efecto.',
  }];
}
