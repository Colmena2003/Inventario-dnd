// Ataque desarmado [5e]: lo tiene todo el mundo y siempre con competencia. De base hace 1 + FUE contundente; las
// Artes marciales, las dotes, el estilo de combate, las armas naturales de la raza y algunas subclases cambian
// el dado, el tipo de daño o la característica. La ficha no guarda estas cosas como datos, así que se deducen
// de la clase, de la raza y de los nombres de sus rasgos. Un rasgo de arma natural manda sobre la tabla de razas:
// si trae dados («Garras», daño 1d4 cortante), se usan esos.

import { modoDeRasgo } from './rasgosCaseros';
import { clasesDeRegla } from './reglas';
import type { Edicion } from './ediciones';
import type { Caracteristica, HabilidadPj, Personaje } from './tipos';
import { sinAcentos as norm } from './texto';

export const ID_DESARMADO = 'desarmado';
export const NOMBRE_DESARMADO = 'Ataque desarmado';

/** Lo que lleva encima y cambia las reglas: las Artes marciales piden no llevar armadura ni escudo. */
export interface EquipoDesarmado {
  conArmadura: boolean;
  conEscudo: boolean;
  /** Ni arma cuerpo a cuerpo ni escudo en las manos. */
  manosLibres: boolean;
  /** El nombre de la Demon Armor que lleva puesta: sus guanteletes golpean con 1d8 cortante. */
  guanteletes?: string;
}

export interface Desarmado {
  /** «1d6», o «1» si no tira dados (daño fijo). */
  dado: string;
  tipo: string;
  /** Características entre las que elige la mejor para atacar y dañar. */
  cars: Caracteristica[];
  /** De dónde sale el dado, para el desglose. */
  origen?: string;
  notas: string[];
}

type Fuente = { dado: string; tipo?: string; origen: string };

const mediaDado = (d: string) => { const r = /^(\d*)d(\d+)$/.exec(d); return r ? Number(r[1] || 1) * (Number(r[2]) + 1) / 2 : Number(d) || 0; };

/** [5e] Dado de Artes marciales según el nivel de monje: en 2024 empieza un escalón más arriba. */
export function dadoMonje(nivel: number, edicion: Edicion): string {
  const base = edicion === '2024' ? 6 : 4;
  return `1d${base + (nivel >= 17 ? 6 : nivel >= 11 ? 4 : nivel >= 5 ? 2 : 0)}`;
}

/** Armas naturales que un rasgo puede nombrar, con el daño que hacen si el rasgo no lo dice. */
const ARMAS_NATURALES: { re: RegExp; dado: string; tipo: string }[] = [
  { re: /\b(garras?|zarpas?|claws?|talon(es|s)?|espolon(es)?)\b/, dado: '1d6', tipo: 'cortante' },
  { re: /\b(colmillos?|mordiscos?|mordedura|bite|fangs?|cuernos?|cornada|horns?)\b/, dado: '1d6', tipo: 'perforante' },
  { re: /\b(pezunas?|hooves|hoofs?|coz|embestida|cabezazo|ram|cola|tail)\b/, dado: '1d6', tipo: 'contundente' },
  { re: /\b(armas? natura(l|les)|natural weapons?)\b/, dado: '1d6', tipo: 'contundente' },
];

/** [5e] Razas con armas naturales; con los dados de Monstruos del Multiverso cuando se revisaron allí. */
const RAZAS: { re: RegExp; dado: string; tipo: string; origen: string }[] = [
  { re: /tabaxi/, dado: '1d6', tipo: 'cortante', origen: 'Garras de felino' },
  { re: /aarakocra/, dado: '1d6', tipo: 'cortante', origen: 'Garras' },
  { re: /leonin/, dado: '1d4', tipo: 'cortante', origen: 'Garras' },
  { re: /tortle/, dado: '1d6', tipo: 'cortante', origen: 'Garras' },
  { re: /minotaur/, dado: '1d6', tipo: 'perforante', origen: 'Cuernos' },
  // «The strike deals 1d6 + your Strength modifier slashing damage» (Monstruos del Multiverso)
  { re: /lagart|lizardfolk/, dado: '1d6', tipo: 'cortante', origen: 'Mordisco' },
  { re: /centaur/, dado: '1d6', tipo: 'contundente', origen: 'Pezuñas' },
  { re: /satir|satyr/, dado: '1d6', tipo: 'contundente', origen: 'Embestida' },
  // [2024] Feral Pounce: «Your Unarmed Strikes deal Slashing damage instead of Bludgeoning damage», con el dado de siempre
  { re: /lupin/, dado: '1', tipo: 'cortante', origen: 'Zarpas' },
];

const TIPOS_DANO = /\b(cortante|perforante|contundente|fuerza|fuego|frio|acido|veneno|necrotico|radiante|relampago|trueno|psiquico)\b/;

const CAMORRISTA = /maton de taberna|camorrista|tavern brawler/;
const ESTILO_DESARMADO = /combate (desarmado|sin armas)|lucha (desarmada|sin armas)|estilo.*desarmad|unarmed fighting/;
const FORMA_BESTIA = /forma de la bestia|form of the beast/;
const BRAZOS_ASTRALES = /brazos? (del yo astral|astral)|arms of the astral self/;

/** Llevan «fang» en el nombre y no son un arma suya: los colmillos del draco (Drakewarden) y los de fuego del monje, que duran un turno. */
const NO_SON_ARMA = /^(?:bond of fang and scale|fangs of the fire snake)$/;

/** Un rasgo de arma natural con sus dados y su tipo de daño, o lo normal en esa arma si no los dice. */
function armaNatural(h: HabilidadPj): Fuente | null {
  // Uno casero ya dice lo que hace con sus piezas: por llamarse «Colmillos» no cambia además el puñetazo
  if (h.tipo === 'conjuro' || (h.casero && !modoDeRasgo(h.casero).includes('nota'))) return null;
  const nombre = norm(h.nombre);
  if (NO_SON_ARMA.test(nombre)) return null;
  const arma = ARMAS_NATURALES.find((x) => x.re.test(nombre));
  if (!arma) return null;
  const tirada = (h.tiradas ?? []).find((t) => t.tipo === 'dano');
  const texto = norm(h.descripcion ?? '');
  const dado = (tirada?.formula ?? texto).match(/\b\d*d\d+\b/)?.[0];
  const tipo = (tirada?.etiqueta ? norm(tirada.etiqueta) : texto).match(TIPOS_DANO)?.[0];
  return { dado: dado ?? arma.dado, tipo: tipo ?? arma.tipo, origen: h.nombre };
}

/** Qué dado, tipo de daño y características usa el ataque desarmado de este personaje. */
export function reglasDesarmado(p: Personaje, edicion: Edicion, eq: EquipoDesarmado, carConjuros?: Caracteristica): Desarmado {
  const rasgos = (p.habilidades ?? []).map((h) => ({ h, n: norm(h.nombre) }));
  const tiene = (re: RegExp) => rasgos.find((x) => x.h.tipo !== 'conjuro' && re.test(x.n))?.h;
  // Los rasgos que ya traen su arma (mecanicasRasgo.ts) salen como ataque propio en la hoja: aquí no se imitan
  const sinArma = (h: HabilidadPj | undefined) => (h?.mecanicas?.some((m) => m.tipo === 'arma') ? undefined : h);
  // Lo que solo vale mientras dura se mira en sus efectos y condiciones: «Furia», «Brazos astrales»
  const activo = (re: RegExp) => [...(p.efectos ?? []).map((x) => x.nombre), ...p.condiciones].some((x) => re.test(norm(x)));
  const nivelMonje = clasesDeRegla(p).filter((c) => /^(monj|monk)/i.test(c.clase.trim())).reduce((s, c) => s + c.nivel, 0);

  const notas: string[] = [];
  let cars: Caracteristica[] = ['fue'];
  // En un empate manda lo primero: el tipo de daño de un arma natural antes que el contundente
  const fuentes: Fuente[] = [];

  const naturales = rasgos.map((x) => armaNatural(x.h)).filter((x): x is Fuente => !!x);
  const raza = RAZAS.find((x) => x.re.test(norm(p.raza)));
  fuentes.push(...(naturales.length ? naturales : raza ? [raza] : []));
  const natural = fuentes[0];

  // Alter Self, «Armas naturales»: 1d6 del tipo elegido (2d6 con Wondrous Alteration). [2024] Con la característica de lanzamiento
  const alterado = (p.efectos ?? []).find((x) => x.nombre === 'Armas naturales')?.modificadores.flatMap((m) => ('texto' in m && m.texto?.match(/^Golpe desarmado.* 1d6 de (\S+?)(?:,| con|$)/)) || [])[1];
  if (alterado) {
    fuentes.push({ dado: tiene(/^wondrous alteration$/) ? '2d6' : '1d6', tipo: alterado, origen: 'Alter Self' });
    if (edicion === '2024' && carConjuros) cars.push(carConjuros);
  }

  const bestia = sinArma(tiene(FORMA_BESTIA));
  if (bestia && activo(/furia|rabia|rage/)) fuentes.push({ dado: '1d8', tipo: 'perforante', origen: `${bestia.nombre} (mordisco)` });
  else if (bestia) notas.push(`${bestia.nombre}: en furia, mordisco 1d8 perforante o garras 1d6 cortante`);

  const brazos = sinArma(tiene(BRAZOS_ASTRALES));
  if (brazos && nivelMonje && activo(/astral/)) {
    fuentes.push({ dado: dadoMonje(nivelMonje, edicion), tipo: 'fuerza', origen: brazos.nombre });
    cars = ['fue', 'des', 'sab'];
  } else if (brazos) notas.push(`${brazos.nombre}: invocados, dado de Artes marciales de fuerza y también SAB`);

  // Estilo de combate: 1d6, o 1d8 sin armas ni escudo en las manos
  const estilo = tiene(ESTILO_DESARMADO);
  // Demon Armor: «unarmed strikes with your hands… deal slashing damage, with… a damage die of 1d8»
  if (eq.guanteletes) fuentes.push({ dado: '1d8', tipo: 'cortante', origen: eq.guanteletes });
  if (estilo) {
    fuentes.push({ dado: eq.manosLibres ? '1d8' : '1d6', tipo: 'contundente', origen: estilo.nombre });
    notas.push(eq.manosLibres ? `${estilo.nombre}: 1d8 con las manos libres (1d6 con arma o escudo)` : `${estilo.nombre}: 1d6 con arma o escudo en la mano (1d8 con las manos libres)`);
  }

  const camorrista = tiene(CAMORRISTA);
  if (camorrista) {
    fuentes.push({ dado: '1d4', tipo: 'contundente', origen: camorrista.nombre });
    if (edicion === '2024') notas.push(`${camorrista.nombre}: repite los 1 del dado de daño`);
  }

  // Dragon Hide: garras retráctiles, «slashing damage equal to 1d4 + your Strength modifier»
  const escamas = tiene(/^dragon hide$/);
  if (escamas) fuentes.push({ dado: '1d4', tipo: 'cortante', origen: escamas.nombre });

  if (nivelMonje) {
    if (eq.conArmadura || eq.conEscudo) notas.push(`Sin Artes marciales: lleva ${eq.conArmadura ? 'armadura' : 'escudo'}`);
    else {
      fuentes.push({ dado: dadoMonje(nivelMonje, edicion), origen: `Artes marciales (monje ${nivelMonje})` });
      if (!cars.includes('des')) cars = [...cars, 'des'];
      notas.push('Artes marciales: tras atacar, otro golpe desarmado como acción adicional');
    }
  }

  const mejor = fuentes.reduce<Fuente | undefined>((a, b) => (!a || mediaDado(b.dado) > mediaDado(a.dado) ? b : a), undefined);
  // Las Artes marciales no fijan un tipo: un monje con garras sigue cortando
  return { dado: mejor?.dado ?? '1', tipo: mejor?.tipo ?? natural?.tipo ?? 'contundente', cars, origen: mejor?.origen, notas };
}
