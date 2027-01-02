// Lo que corroe el equipo: los cienos, el Rust Monster y el noggle saqueador. Su golpe le quita CA a la armadura de quien lo
// recibe y el arma que les da pierde daño (2014) o puntería (2024); al llegar al tope, se destruye. «Nonmagical armor worn by the
// target takes a -1 penalty to the AC it offers. The armor is destroyed if the penalty reduces its AC to 10». Solo lo que no es
// mágico. Se lee del texto de la criatura y se guarda en el objeto (`Objeto.corrosion`). Puro.

import { plantillaDe, instancia } from './actor';
import { armaDeObjeto } from './competenciasEquipo';
import { edicionPj } from './ediciones';
import { hoja } from './hoja';
import { destruido, esArmadura, esEscudo } from './reglas';
import type { EntradaRegistro, Estado, HabilidadCriatura, Objeto } from './tipos';
import type { AlImpactar } from './trasGolpe';

type Que = 'ca' | 'ataque' | 'dano';
/** Lo que corroe una acción: qué cosa y de qué está hecha. */
export interface Corroe {
  que: 'armadura' | 'arma' | 'cualquiera';
  /** Sin él, cualquier material. */
  de?: 'metal' | 'metalOMadera';
  /** Lo que pierde un arma: daño en 2014, puntería en 2024. */
  arma: 'ataque' | 'dano';
  /** Solo si falla la salvación. */
  siFalla?: true;
  /** También el escudo. */
  escudo?: true;
  /** El noggle sabotea cualquier armadura: no dice que tenga que ser corriente. */
  magica?: true;
}
/** Lo que le pasa a un objeto concreto. */
export interface CorrosionHecha { objetoId: string; que: Que; nombre: string }

const corriente = (o: Objeto) => o.rareza === 'común' && !o.bonoMagico && !o.danosExtra?.length && !o.requiereSintonizacion && !o.infusion;
const SIN_METAL = /^(?:club|greatclub|quarterstaff|sling|whip|net|blowgun|longbow|shortbow|hand-crossbow|light-crossbow|heavy-crossbow)$/;
const NI_MADERA = /^(?:sling|whip|net)$/;

/** ¿Es de ese material? La armadura ligera y la de pieles no llevan metal; el escudo del manual es «wood or metal»: se da por metal si lo dice. */
function deMaterial(o: Objeto, de: Corroe['de']): boolean {
  if (!de) return true;
  if (esArmadura(o)) return o.armadura!.tipo !== 'ligera' && !/\b(?:pieles|hide|madera|wood|hueso|bone)\b/i.test(o.nombre);
  if (esEscudo(o)) return de === 'metalOMadera' || /\b(?:metal|acero|hierro|steel|iron|bronce|bronze)\b/i.test(`${o.nombre} ${o.descripcion ?? ''}`);
  const a = (armaDeObjeto(o) ?? '').replace(/\s+/g, '-');
  return de === 'metal' ? !SIN_METAL.test(a) : !NI_MADERA.test(a);
}

const PENA_CA = /\bpenalty to the AC it offers\b/i;

/** Lo que corroe esa acción al usarla; null si nada. */
export function corroeDe(h: Pick<HabilidadCriatura, 'tipo' | 'nombre' | 'descripcion'>): Corroe | null {
  const t = h.descripcion ?? '';
  if (h.tipo === 'rasgo' || !PENA_CA.test(t)) return null;
  const arma = /\bpermanent and cumulative\b/i.test(t) ? 'dano' as const : 'ataque' as const;
  // Antennae: el objeto que elija el Máster, con una acción para cada cosa (en una ficha de antes, lo primero que lleve)
  if (/\bmetal object\b/i.test(t)) {
    const solo = /:\s*(armor|weapon)$/i.exec(h.nombre ?? '')?.[1].toLowerCase();
    return { que: solo === 'armor' ? 'armadura' : solo === 'weapon' ? 'arma' : 'cualquiera', de: 'metal', arma, siFalla: true, ...(/\bmetal shield\b/i.test(t) ? { escudo: true as const } : {}) };
  }
  return {
    que: 'armadura', arma, ...(/\bnonmagical metal armor\b/i.test(t) ? { de: 'metal' as const } : {}), ...(/\bsaving throw\b/i.test(t) ? { siFalla: true as const } : {}),
    ...(/\bnonmagical\b/i.test(t) ? {} : { magica: true as const }),
  };
}

/** Lo que corroe al arma que le da («Any nonmagical weapon made of metal that hits the ooze corrodes»). */
function corroeAlArma(h: Pick<HabilidadCriatura, 'tipo' | 'descripcion'>): Pick<Corroe, 'de' | 'arma'> | null {
  const t = h.descripcion ?? '', x = /\bany nonmagical weapon\b( made of metal or wood| made of metal)?/i.exec(t);
  if (h.tipo !== 'rasgo' || !x || !/\bpenalty to (?:damage|attack) rolls\b/i.test(t)) return null;
  return { arma: /\bpenalty to damage rolls\b/i.test(t) ? 'dano' : 'ataque', ...(x[1] ? { de: /wood/i.test(x[1]) ? 'metalOMadera' as const : 'metal' as const } : {}) };
}

const suma = (o: Objeto, que: Que) => o.corrosion?.[que] ?? 0;

/** El objeto de esa persona al que le toca; null si no lleva nada que se corroa. */
export function corroidoDe(e: Estado, personajeId: string, c: Corroe, nombre: string): CorrosionHecha | null {
  // En una forma de bestia el equipo va fundido con ella o en el suelo: no hay nada que tocar
  if (e.personajes.find((p) => p.id === personajeId)?.forma) return null;
  const l = e.objetos.filter((o) => o.equipadoEn && o.propietario.tipo === 'personaje' && o.propietario.id === personajeId && o.cantidad === 1 && (c.magica || corriente(o)) && deMaterial(o, c.de) && !destruido(o))
    .sort((a, b) => a.equipadoEn!.indice - b.equipadoEn!.indice);
  const armadura = c.que === 'arma' ? undefined : l.find(esArmadura) ?? (c.escudo ? l.find(esEscudo) : undefined);
  if (armadura) return { objetoId: armadura.id, que: 'ca', nombre };
  const arma = c.que === 'armadura' ? undefined : l.find((o) => !!o.dado && o.equipadoEn!.ranura === 'cuerpoACuerpo') ?? l.find((o) => !!o.dado);
  return arma ? { objetoId: arma.id, que: c.arma, nombre } : null;
}

const conUnoMas = (o: Objeto, que: Que): Objeto => ({ ...o, corrosion: { ...o.corrosion, [que]: suma(o, que) + 1 } });

/** «−2 a la CA», «−1 al daño y −1 al ataque». */
export const lemaCorrosion = (o: Pick<Objeto, 'corrosion'>): string =>
  ([['ca', 'a la CA'], ['ataque', 'al ataque'], ['dano', 'al daño']] as const).flatMap(([k, t]) => (o.corrosion?.[k] ? [`−${o.corrosion[k]} ${t}`] : [])).join(' y ');

/** Lo que dice la tarjeta, con cómo quedará. */
export function dichoCorrosion(e: Estado, x: CorrosionHecha): string {
  const o = e.objetos.find((y) => y.id === x.objetoId);
  if (!o) return '';
  const q = conUnoMas(o, x.que);
  return destruido(q) ? `${o.nombre}: destruida por la corrosión` : `${o.nombre} se corroe: ${lemaCorrosion(q)}`;
}

/** Le resta uno más. Si con eso se destruye, deja de estar equipada, pero no se borra: la tira quien la lleva. */
export function aplicarCorrosion(e: Estado, x: CorrosionHecha): Estado {
  const o = e.objetos.find((y) => y.id === x.objetoId);
  if (!o || destruido(o)) return e;
  const q = conUnoMas(o, x.que);
  const final: Objeto = destruido(q) ? { ...q, equipadoEn: null, posicion: undefined } : q;
  return { ...e, objetos: e.objetos.map((y) => (y.id === o.id ? final : y)) };
}

/** Un arma corriente que ahora cuenta como mágica: por un conjuro o, en 2014, por ser la del pacto. */
function hechizada(e: Estado, personajeId: string, indice: number): boolean {
  const p = e.personajes.find((y) => y.id === personajeId);
  return !!p && (!!p.efectos?.some((ef) => /^(?:magic weapon|elemental weapon|holy weapon)$/i.test(ef.nombre)) || (indice === 0 && edicionPj(e, p) === '2014' && hoja(e, p).mods.some((m) => m.objetivo === 'armaPacto')));
}

/** El ataque de un personaje con su arma contra una criatura que la corroe: va en su tarjeta y pasa si le da. */
export function conCorrosion(e: Estado, x: EntradaRegistro): EntradaRegistro {
  if (x.tipo !== 'tirada' || x.respondeA || !x.ataque || x.objetivos?.length !== 1) return x;
  const i = instancia(e, x.objetivos[0]), o = e.objetos.find((y) => y.id === x.ataque!.objetoId);
  // Con munición no la toca el arma, sino la flecha, que se pierde
  if (!i || !o || !o.dado || o.cantidad !== 1 || o.propiedades?.includes('municion') || !corriente(o) || destruido(o) || hechizada(e, x.ataque.personajeId, x.ataque.indice)) return x;
  const l = (plantillaDe(e, i)?.habilidades ?? []).flatMap((h): AlImpactar[] => {
    const c = corroeAlArma(h);
    if (!c || !deMaterial(o, c.de)) return [];
    const corroe: CorrosionHecha = { objetoId: o.id, que: c.arma, nombre: h.nombre ?? 'Corrosión' };
    return [{ nombre: corroe.nombre, alAtacante: true, consecuencia: { corroe, cambios: [dichoCorrosion(e, corroe)] } }];
  });
  return l.length ? { ...x, alImpactar: [...(x.alImpactar ?? []), ...l.slice(0, 1)] } : x;
}
