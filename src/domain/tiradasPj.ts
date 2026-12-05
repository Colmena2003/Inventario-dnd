// Lo que cambia el d20 de un personaje una vez tirado, sin que nadie tenga que acordarse (automatismo «d20»):
//
// - Afortunado (mediano, rasgosRaza.ts): [5e] un 1 natural en el d20 de un ataque, una prueba o una salvación se vuelve
//   a tirar y vale la nueva tirada, aunque vuelva a ser 1. Con ventaja o desventaja, se vuelve a tirar el d20 que cuenta.
// - Talento fiable (pícaro de nivel 11, las dos ediciones): [5e] en una prueba de una habilidad en la que es
//   competente, un d20 de 9 o menos cuenta como 10. Se hace con el `minimo` de la tirada: el total no baja de 10 + lo
//   que suma, y el dado se ve tal como salió.
//
// Puro. Se aplica al crear la tirada en el dominio (iniciativa, salvaciones de área, pedidas, muerte…) y al anotar las
// que tira la ficha (registro.ts). Es idempotente: lo que ya se aplicó queda dicho en el motivo y no se repite.

import { automatico } from './automatismos';
import { NOMBRE_HAB } from './catalogo';
import { azar, descartados, type Tirada } from './dados';
import { hoja } from './hoja';
import { claseDe } from './records';
import { esAfortunado } from './rasgosRaza';
import { norm } from './texto';
import type { Estado, Habilidad, Personaje } from './tipos';

const MAX_MOTIVO = 120;
const AFORTUNADO = 'Afortunado';
const FIABLE = 'Talento fiable';

/** Añade una nota al final del motivo sin pasar del largo máximo (recorta el motivo, no la nota). */
const conNota = (motivo: string, nota: string) => `${motivo.slice(0, MAX_MOTIVO - nota.length)}${nota}`;

/** ¿Tiene Afortunado? */
export const tieneAfortunado = (p: Pick<Personaje, 'habilidades'>) => !!p.habilidades?.some(esAfortunado);

/** [5e] Talento fiable: pícaro de nivel 11 o más, o el rasgo escrito a mano. */
export const tieneTalentoFiable = (p: Pick<Personaje, 'clases' | 'habilidades'>) =>
  p.clases.reduce((n, c) => (/picaro|rogue/.test(norm(c.clase)) ? n + c.nivel : n), 0) >= 11
  || !!p.habilidades?.some((h) => /^(talento fiable|reliable talent)$/.test(norm(h.nombre)));

/** La habilidad de una tirada por su motivo («Sigilo», «Sigilo · para colarse»), o null si no es de habilidad. */
export function habilidadDeMotivo(motivo: string | undefined): Habilidad | null {
  const cabeza = norm((motivo ?? '').split(' · ')[0]);
  const k = (Object.keys(NOMBRE_HAB) as Habilidad[]).find((x) => norm(NOMBRE_HAB[x]) === cabeza);
  return k ?? null;
}

/** El índice del d20 que cuenta (con ventaja o desventaja, el que se queda), o -1 si no hay un único d20 de prueba. */
function d20QueCuenta(t: Pick<Tirada, 'dados' | 'modo'>): number {
  const fuera = descartados(t);
  const cuentan = t.dados.map((d, i) => (d.tipo === 'd20' && !fuera.has(i) ? i : -1)).filter((i) => i >= 0);
  return cuentan.length === 1 ? cuentan[0] : -1;
}

/**
 * La tirada con lo que le hacen los rasgos del personaje que la tira. Sin cambios si no es de un personaje, no es una
 * prueba de d20 con motivo (un d20 suelto del tirador no se sabe qué es), es daño o curación, o la campaña lo apaga.
 */
export function ajustarD20(e: Estado, t: Tirada, generar: (caras: number) => number = azar): Tirada {
  const p = e.personajes.find((x) => x.id === t.quien);
  if (!p || !t.motivo || !automatico(e, 'd20')) return t;
  const clase = claseDe(t);
  if (clase === 'dano' || clase === 'curacion') return t;
  let i = d20QueCuenta(t);
  if (i < 0) return t;
  let r = t;
  // Afortunado: el 1 que cuenta se vuelve a tirar, una vez
  if (r.dados[i].valor === 1 && !r.motivo!.includes(AFORTUNADO) && tieneAfortunado(p)) {
    const nuevo = generar(20);
    r = { ...r, dados: r.dados.map((d, j) => (j === i ? { ...d, valor: nuevo } : d)), motivo: conNota(r.motivo!, ` · ${AFORTUNADO} (1 → ${nuevo})`) };
    // Con ventaja o desventaja, el que cuenta puede ser ahora el otro
    i = d20QueCuenta(r);
  }
  // Talento fiable: solo en las pruebas de habilidad en las que es competente
  const k = habilidadDeMotivo(r.motivo);
  if (k && i >= 0 && r.dados[i].valor < 10 && !r.motivo!.includes(FIABLE) && tieneTalentoFiable(p) && hoja(e, p).habilidades[k].competente) {
    // El total como si el d20 fuera 10: los otros dados (Guía, Bendecir) y el modificador siguen contando
    const fuera = descartados(r);
    const otros = r.dados.reduce((s, d, j) => (j === i || fuera.has(j) || d.tipo === 'd20' ? s : s + d.valor), 0);
    const minimo = 10 + otros + r.modificador;
    r = { ...r, minimo: Math.max(r.minimo ?? -Infinity, minimo), motivo: conNota(r.motivo!, ` · ${FIABLE} (${r.dados[i].valor} → 10)`) };
  }
  return r;
}
