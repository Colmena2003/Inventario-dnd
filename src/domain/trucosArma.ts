// Los trucos que son un ataque con el arma: Booming Blade y Green-Flame Blade (Tasha) y True Strike de 2024. No tiran un
// ataque de conjuro: al lanzarlos, el siguiente ataque con arma de ese turno va incluido (acciones.ts, `darAtaques`) y lleva
// lo del truco, con la misma espera que los castigos (trasGolpe.ts). Sus dados suben a los niveles 5, 11 y 17.
//
// - Booming Blade: «make a melee attack with it […] If the target willingly moves 5 feet or more before then, the target takes
//   1d8 thunder damage […] At 5th level, the melee attack deals an extra 1d8 thunder damage […] the damage the target takes for
//   moving increases to 2d8».
// - Green-Flame Blade: «The second creature takes fire damage equal to your spellcasting ability modifier […] At 5th level, the
//   melee attack deals an extra 1d8 fire damage […] the fire damage to the second creature increases to 1d8 + your modifier».
// - True Strike [2024]: «The attack uses your spellcasting ability for the attack and damage rolls […] the attack deals extra
//   Radiant damage when you reach levels 5 (1d6), 11 (2d6), and 17 (3d6)».

import type { Edicion } from './ediciones';
import type { ReglaConjuro } from './efectosConjuro';
import { norm } from './texto';
import type { Caracteristica, EfectoAtaque, Modificador, ObjetivoMod } from './tipos';

/** ¿Es un truco que ataca con el arma, en esa edición? El True Strike de 2014 solo da ventaja. */
export function esTrucoDeArma(nombre: string, ed: Edicion): boolean {
  const n = norm(nombre);
  return n === 'booming blade' || n === 'green-flame blade' || (n === 'true strike' && ed === '2024');
}

/** Lo que hace, con los números de quien lo lanza; null si no es uno de ellos. */
export function reglaTrucoArma(nombre: string, ed: Edicion, quien: { nivel: number; mod: number; car?: Caracteristica }): ReglaConjuro | null {
  if (!esTrucoDeArma(nombre, ed)) return null;
  const { nivel, mod, car } = quien;
  const tramo = nivel >= 17 ? 3 : nivel >= 11 ? 2 : nivel >= 5 ? 1 : 0;
  const mas = (dado: string, tipo: string, aplicaA?: ObjetivoMod[]): Modificador => (tramo
    ? { objetivo: 'danoExtra', texto: `${tramo}${dado} ${tipo}`, ...(aplicaA ? { aplicaA } : {}) }
    : { objetivo: 'nota', texto: `En tu ataque con el arma de ${nombre}` });
  const regla = (modificador: Modificador, golpe: ReglaConjuro['golpe'], queda: string): ReglaConjuro => ({
    tiradas: [], salva: null, queda, golpe: { ...golpe, unAtaque: true },
    conjuro: { tipo: 'mejora', objetivos: { tipo: 'yo', base: 1 }, efecto: { nombre, duracion: { tipo: 'turno', momento: 'fin', enTurno: -1 }, modificadores: [modificador] } },
  });
  if (norm(nombre) === 'true strike') {
    return regla(mas('d6', 'radiante'), { ...(car ? { conCar: car } : {}) }, 'Ataca ahora con tu arma: va incluido en el truco. Su daño puede ser radiante, si quieres');
  }
  if (norm(nombre) === 'booming blade') {
    return regla(mas('d8', 'trueno', ['dano:cac']), {
      con: 'cac', falla: () => ({ dura: 'inicio-tuyo', nota: `Si se mueve 5 pies o más por su voluntad, recibe ${tramo + 1}d8 de trueno` }),
    }, 'Ataca ahora cuerpo a cuerpo con tu arma: va incluido en el truco');
  }
  const salto = [tramo ? `${tramo}d8` : '', mod > 0 ? String(mod) : ''].filter(Boolean).join('+');
  const llama: EfectoAtaque[] = salto ? [{
    id: 'green-flame-blade', nombre, disparo: 'impacto', tipo: 'otro', formula: salto, etiqueta: 'fuego',
    descripcion: 'El fuego salta a otra criatura que elijas a 5 pies de la que has golpeado.',
  }] : [];
  return regla(mas('d8', 'fuego', ['dano:cac']), { con: 'cac', efectos: llama }, 'Ataca ahora cuerpo a cuerpo con tu arma: va incluido en el truco');
}
