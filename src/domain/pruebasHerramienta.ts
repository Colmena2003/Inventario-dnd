// Las pruebas con herramientas: la característica, la competencia, la pericia y los dados que dan algunos rasgos. Las usan la
// hoja del tablero y el buscador rápido (tiradasHoja.ts) y quien fuerza la cerradura de un cofre (pedidas.ts). Puro.
//   · [2024] Cada herramienta dice su característica («Ability: Dexterity», en su ficha del compendio).
//   · [2014] La elige el Máster según lo que se haga: se propone la misma y se cambia al tirar. Los vehículos, con DES: los
//     manuales no la fijan.

import { conAjusteD20, sumar, type Valor } from './efectos';
import type { Hoja } from './hoja';
import { DE_ARTESANO } from './herramientasManual';
import { mitadCompetencia, talentoFiable } from './pasivasClase';
import { norm } from './texto';
import type { Caracteristica, Personaje } from './tipos';

export const LADRON = 'herramientas de ladrón';

/** «Herramientas de ladrón»; de un instrumento basta su nombre: «Laúd». */
export const rotuloHerramienta = (n: string) => { const x = n.match(/^instrumento musical \((.+)\)$/)?.[1] ?? n; return x.charAt(0).toUpperCase() + x.slice(1); };

const CARACTERISTICA: [RegExp, Caracteristica][] = [
  [/de carpintero|de albanil|de herrero/, 'fue'],
  [/de alquimista|de cervecero|de soplador|de joyero|de alfarero|de herborista|de envenenador/, 'int'],
  [/de cartografo|de cocinero|de navegante|de pintor|^juego de/, 'sab'],
  [/^instrumento|para disfrazarse/, 'car'],
];

/** La característica con la que se usa de costumbre. */
export const carHerramienta = (nombre: string): Caracteristica => CARACTERISTICA.find(([re]) => re.test(norm(nombre)))?.[1] ?? 'des';

/**
 * Por qué se duplica su competencia con esa herramienta. Experto del pícaro con las de ladrón; [2014] Tool Expertise (artífice) y
 * Fire Rune (caballero de las runas): «your proficiency bonus is doubled for any ability check you make that uses your
 * proficiency with a tool».
 */
function periciaCon(p: Pick<Personaje, 'habilidades'>, nombre: string): string | null {
  const h = (p.habilidades ?? []).find((x) => !x.conjuro && (/^(?:tool expertise|fire rune)$/.test(norm(x.nombre))
    || (nombre === LADRON && !!x.origen?.endsWith(':expertise') && !!x.descripcion?.includes(LADRON))));
  return h?.nombre ?? null;
}

/** «+1d4 también en las pruebas con útiles de cervecero o utensilios de cocinero» (pasivasRaza.ts). */
function dadosCon(h: Hoja, nombre: string): { dado: string; origen: string }[] {
  return h.notas.flatMap((x) => {
    const m = x.texto.match(/^\+(\d+d\d+) también en las pruebas con (.+)$/);
    const vale = m?.[2].split(' o ').some((y) => y === nombre || (y === 'herramientas de artesano' && DE_ARTESANO.includes(nombre)));
    return m && vale ? [{ dado: m[1], origen: x.origen }] : [];
  });
}

export interface PruebaHerramienta { nombre: string; car: Caracteristica; valor: Valor; comp: 0 | 1 | 2 }

/** La prueba con esa herramienta, con su característica de costumbre o con la que se elija. Sin competencia, la característica sola. */
export function pruebaHerramienta(h: Hoja, nombre: string, car: Caracteristica = carHerramienta(nombre)): PruebaHerramienta {
  const base = h.pruebas[car], dados = dadosCon(h, nombre);
  const con = (v: Valor): Valor => (dados.length ? { ...v, dados: [...(v.dados ?? []), ...dados] } : v);
  if (!h.compEquipo.herramientas.includes(nombre)) return { nombre, car, valor: con(base), comp: 0 };
  // Con la competencia entera ya no cuenta la mitad (Aprendiz de mucho, Atleta excepcional)
  const media = mitadCompetencia(h.p, h.edicion, h.competencia.total, { car, habilidad: false });
  const sinMedia = media ? { ...base, total: base.total - media.valor, fuentes: base.fuentes.filter((f) => !(f.origen === media.origen && f.valor === media.valor)) } : base;
  const pericia = periciaCon(h.p, nombre), fiable = talentoFiable(h.p);
  const v = sumar(sinMedia, pericia ? `Pericia (${pericia})` : 'Competencia', h.competencia.total * (pericia ? 2 : 1));
  return { nombre, car, comp: pericia ? 2 : 1, valor: con(fiable ? conAjusteD20(v, { minimo: fiable.valor, origen: fiable.origen }) : v) };
}

/** Las herramientas en las que es competente. */
export const pruebasHerramienta = (h: Hoja): PruebaHerramienta[] => h.compEquipo.herramientas.map((n) => pruebaHerramienta(h, n));
