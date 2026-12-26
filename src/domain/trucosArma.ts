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

import { carDeConjuro } from './carDeClase';
import { armaDeObjeto } from './competenciasEquipo';
import type { Edicion } from './ediciones';
import type { ReglaConjuro } from './efectosConjuro';
import { nivelTotal } from './reglas';
import { norm } from './texto';
import type { Caracteristica, EfectoAtaque, Modificador, ObjetivoMod, Objeto, Personaje } from './tipos';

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

/**
 * [5e] Shillelagh: «you can use your spellcasting ability instead of Strength for the attack and damage rolls of melee attacks
 * using that weapon, and the weapon's damage die becomes a d8»; en 2024, d10 a nivel 5, d12 a 11 y 2d6 a 17, y puede hacer
 * fuerza. La característica es la del truco (la de su clase, o la de la dote o raza que lo da). Vale para la clava o el bastón
 * que lleva en la mano; con dos, para el de la principal.
 */
export function garroteDe(p: Personaje, edicion: Edicion, o: Objeto, otra: Objeto | undefined, indice: number, carConjuros: Caracteristica | undefined): { car?: Caracteristica; dado: string; nota: string } | null {
  if (!p.efectos?.some((x) => x.nombre === 'Shillelagh')) return null;
  const vale = (x: Objeto | undefined) => !!x && /^(club|quarterstaff)$/.test(armaDeObjeto(x) ?? '');
  if (!vale(o) || (indice === 1 && vale(otra))) return null;
  const truco = p.habilidades?.find((x) => x.conjuro && x.nombre.toLowerCase() === 'shillelagh');
  const nivel = nivelTotal(p);
  const dado = edicion === '2014' || nivel < 5 ? '1d8' : nivel < 11 ? '1d10' : nivel < 17 ? '1d12' : '2d6';
  return { car: (truco && carDeConjuro(p, truco)) ?? carConjuros, dado, nota: edicion === '2014' ? `Shillelagh: ${dado} y cuenta como mágica` : `Shillelagh: ${dado}; puede hacer fuerza en vez de su daño` };
}
