// Los rasgos pasivos de clase que la hoja aplica sola, como BG3 (antes solo eran texto: los datos de 5etools no traen
// sus números). Se reconocen por el final del id del compendio o por el nombre, en inglés o en castellano, así valen
// también para los personajes ya hechos. Tres tipos:
//   · modificadores de siempre (Crítico mejorado, Sentido del peligro, Alma de diamante, Campeón primigenio…);
//   · lo que depende de lo que lleva puesto (Movimiento rápido, Movimiento sin armadura, Deambular): `velocidadClase`;
//   · media competencia en las pruebas sin competencia (Aprendiz de mucho, Atleta excepcional de 2014):
//     `mitadCompetencia` (la iniciativa ya la cuenta iniciativaRasgos.ts);
//   · las auras del paladín, que miran el mapa: Protección (+CAR a las salvaciones) y Valor (no puede asustarse) para
//     quien esté a 10 pies (30 desde el nivel 18) de un paladín consciente, él incluido: `auras`.
// Puro.

import { sinRasgosPropios } from './transformaciones';
import { DANO_CONJUROS } from './actor';
import { mediaCoberturaDe } from './mediaCobertura';
import { reglaDe, condicionDe } from './condiciones';
import { edicionPj, type Edicion } from './ediciones';
import { caracteristica, modsPersonaje, type ModActivo } from './efectos';
import { doteDe } from './pasivasDote';
import { rasgoRacial } from './pasivasRaza';
import { ESPACIO_PIES } from './distancias';
import { casillasDe, fichasDe, type Ficha } from './fichas';
import { clasesDeRegla, modificador } from './reglas';
import type { Caracteristica, Estado, HabilidadPj, Modificador, Personaje } from './tipos';

type ModClase = ModActivo;
import { sinAcentos } from './texto';

const n = (s: string) => sinAcentos(s).replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
const slug = (s: string) => n(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** ¿Este rasgo es el de esos nombres? Por el final de su id de compendio o por su nombre (sin lo de entre paréntesis). */
function es(h: Pick<HabilidadPj, 'nombre' | 'compendioId'>, nombres: string[]): boolean {
  const id = h.compendioId ?? '';
  if (id && nombres.some((x) => id.endsWith(`:${slug(x)}`))) return true;
  const nombre = n(h.nombre).replace(/\s*\(.*\)\s*$/, '');
  return nombres.some((x) => n(x) === nombre);
}

const tiene = (p: Pick<Personaje, 'habilidades'>, nombres: string[]) => (p.habilidades ?? []).find((h) => es(h, nombres));
const nivelDe = (p: Pick<Personaje, 'clases'>, clase: RegExp) => clasesDeRegla(p).reduce((s, c) => (clase.test(n(c.clase)) ? s + c.nivel : s), 0);
const MONJE = /^(monj|monk)/;
const PALADIN = /^(paladin)/;

export const NOMBRES = {
  criticoMejorado: ['Improved Critical', 'Crítico mejorado'],
  criticoSuperior: ['Superior Critical', 'Crítico superior'],
  sentidoPeligro: ['Danger Sense', 'Sentido del peligro'],
  almaDiamante: ['Diamond Soul', 'Alma de diamante', 'Disciplined Survivor', 'Superviviente disciplinado'],
  menteEscurridiza: ['Slippery Mind', 'Mente escurridiza'],
  campeonPrimigenio: ['Primal Champion', 'Campeón primigenio', 'Campeón primordial'],
  cuerpoMente: ['Body and Mind', 'Cuerpo y mente'],
  movimientoRapido: ['Fast Movement', 'Movimiento rápido'],
  movimientoSinArmadura: ['Unarmored Movement', 'Movimiento sin armadura'],
  deambular: ['Roving', 'Deambular', 'Trotamundos'],
  aprendiz: ['Jack of All Trades', 'Aprendiz de mucho', 'Polifacético', 'Todoterreno'],
  atleta: ['Remarkable Athlete', 'Atleta excepcional', 'Atleta notable'],
  auraProteccion: ['Aura of Protection', 'Aura de protección'],
  auraValor: ['Aura of Courage', 'Aura de valor', 'Aura de coraje'],
  criticoBrutal: ['Brutal Critical', 'Crítico brutal'],
  castigoMejorado: ['Improved Divine Smite', 'Castigo divino mejorado', 'Radiant Strikes', 'Golpes radiantes'],
  purezaCorporal: ['Purity of Body', 'Pureza corporal', 'Pureza de cuerpo'],
  auraDevocion: ['Aura of Devotion', 'Aura de devoción'],
  auraResguardo: ['Aura of Warding', 'Aura de resguardo'],
  talentoFiable: ['Reliable Talent', 'Talento fiable', 'Talento confiable'],
  ataquesSalvajes: ['Savage Attacks', 'Ataques salvajes'],
};

const CARS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];

/** Los modificadores de siempre que dan sus rasgos de clase, con el nombre del rasgo como origen. */
export function modsPasivasClase(p: Pick<Personaje, 'habilidades' | 'clases'>, ed: Edicion): ModClase[] {
  const r: ModClase[] = [];
  const con = (nombres: string[], mods: Modificador[]) => { const h = tiene(p, nombres); if (h) r.push(...mods.map((m) => ({ ...m, origen: h.nombre, objetoId: `clase:${h.id}` }))); };
  // Campeón: 19-20 y, desde el 15, 18-20 (rebajaCritico suma los dos)
  con(NOMBRES.criticoMejorado, [{ objetivo: 'critico', valor: 1 }]);
  con(NOMBRES.criticoSuperior, [{ objetivo: 'critico', valor: 1 }]);
  con(NOMBRES.sentidoPeligro, [{ objetivo: 'ventaja', texto: 'salvaciones de Destreza (contra lo que ve)', aplicaA: ['salv:des'] }]);
  con(NOMBRES.almaDiamante, CARS.map((c) => ({ objetivo: 'compSalv' as const, texto: c })));
  // 2014: salvaciones de SAB; 2024: de SAB y CAR
  con(NOMBRES.menteEscurridiza, (ed === '2024' ? ['sab', 'car'] : ['sab']).map((c) => ({ objetivo: 'compSalv' as const, texto: c })));
  // +4 a FUE y CON (hasta 24 en 2014; 25 en 2024); el monje de 2024, a DES y SAB hasta 25
  const tope = ed === '2024' ? 25 : 24;
  con(NOMBRES.campeonPrimigenio, [{ objetivo: 'car:fue', valor: 4, hasta: tope }, { objetivo: 'car:con', valor: 4, hasta: tope }]);
  con(NOMBRES.cuerpoMente, [{ objetivo: 'car:des', valor: 4, hasta: 25 }, { objetivo: 'car:sab', valor: 4, hasta: 25 }]);
  // Pureza corporal del monje (2014): inmune al veneno y a quedar envenenado
  con(NOMBRES.purezaCorporal, [{ objetivo: 'inmunidad', texto: 'veneno' }, { objetivo: 'inmuneCondicion', texto: 'envenenado' }]);
  // Atleta excepcional de 2024: ventaja en Atletismo (y en la iniciativa, que ya cuenta iniciativaRasgos.ts)
  const atleta = tiene(p, NOMBRES.atleta);
  if (atleta && ed === '2024') r.push({ objetivo: 'ventaja', texto: 'pruebas de Fuerza (Atletismo)', aplicaA: ['hab:atletismo'], origen: atleta.nombre, objetoId: `clase:${atleta.id}` });
  return r;
}

/** [5e] Movimiento sin armadura del monje: +10 pies en el nivel 2, y 5 más en el 6, 10, 14 y 18. */
const sinArmaduraMonje = (nivel: number) => (nivel >= 18 ? 30 : nivel >= 14 ? 25 : nivel >= 10 ? 20 : nivel >= 6 ? 15 : nivel >= 2 ? 10 : 0);

/** La velocidad que suman sus rasgos de clase con lo que lleva puesto. */
export function velocidadClase(p: Pick<Personaje, 'habilidades' | 'clases'>, puesto: { armadura?: string; escudo: boolean }, ed: Edicion): { origen: string; valor: number }[] {
  const r: { origen: string; valor: number }[] = [];
  const pesada = puesto.armadura === 'pesada';
  const rapido = tiene(p, NOMBRES.movimientoRapido);
  if (rapido && !pesada) r.push({ origen: rapido.nombre, valor: 10 });
  const deambular = tiene(p, NOMBRES.deambular);
  // 2024: +10 sin armadura pesada; la de Tasha (2014), +5 con cualquiera
  if (deambular && (ed === '2014' || !pesada)) r.push({ origen: deambular.nombre, valor: ed === '2014' ? 5 : 10 });
  const monje = tiene(p, NOMBRES.movimientoSinArmadura);
  const v = monje ? sinArmaduraMonje(nivelDe(p, MONJE) || 2) : 0;
  if (monje && v && !puesto.armadura && !puesto.escudo) r.push({ origen: monje.nombre, valor: v });
  return r;
}

/**
 * Lo que suma a una prueba sin competencia: Aprendiz de mucho (mitad hacia abajo; 2014 a cualquier prueba, 2024 solo
 * a las de habilidad) o Atleta excepcional de 2014 (mitad hacia arriba a FUE, DES y CON). No se suman: la mejor.
 */
export function mitadCompetencia(p: Pick<Personaje, 'habilidades'>, ed: Edicion, prof: number, prueba: { car: Caracteristica; habilidad: boolean }): { origen: string; valor: number } | null {
  let mejor: { origen: string; valor: number } | null = null;
  const aprendiz = tiene(p, NOMBRES.aprendiz);
  if (aprendiz && (ed === '2014' || prueba.habilidad)) mejor = { origen: aprendiz.nombre, valor: Math.floor(prof / 2) };
  const atleta = tiene(p, NOMBRES.atleta);
  if (atleta && ed === '2014' && ['fue', 'des', 'con'].includes(prueba.car)) {
    const v = Math.ceil(prof / 2);
    if (!mejor || v > mejor.valor) mejor = { origen: atleta.nombre, valor: v };
  }
  return mejor && mejor.valor > 0 ? mejor : null;
}

/** Pies entre dos fichas, como el alcance: 5 si se tocan, y 5 más por cada casilla de hueco entre ellas. */
export function piesEntre(e: Estado, a: Ficha, b: Ficha): number {
  // Sin pedir la hoja (que es quien llama a esto): lo que ha puesto el Máster o el espacio de su tamaño
  // (una criatura sí puede preguntar su espacio: no pasa por la hoja)
  const lado = (f: Ficha) => {
    const q = e.personajes.find((x) => x.id === f.actorId);
    if (!q) return casillasDe(e, f);
    const c = Math.max(1, ESPACIO_PIES[q.tamano ?? 'mediano'] / 5);
    return f.tam ?? { ancho: c, alto: c };
  };
  const ta = lado(a), tb = lado(b);
  const dx = Math.max(0, b.x - (a.x + ta.ancho), a.x - (b.x + tb.ancho));
  const dy = Math.max(0, b.y - (a.y + ta.alto), a.y - (b.y + tb.alto));
  return Math.round(Math.max(dx, dy)) * 5 + 5;
}

/** Puede dar su aura: con PV y sin nada que le incapacite (2014: consciente; 2024: no incapacitado). */
export function enPie(e: Estado, q: Personaje): boolean {
  if (q.pvActual <= 0) return false;
  const ed = edicionPj(e, q);
  return !q.condiciones.some((c) => { const id = condicionDe(c); return !!id && !!reglaDe(id, ed).mecanica.incapacitado; });
}

/**
 * Las auras de paladín que llegan a `p` en el mapa (la suya también): la de Protección suma el CAR del paladín (mínimo
 * +1) a sus salvaciones y la de Valor le hace inmune a Asustado. Con varios paladines, cuenta la mejor de cada una.
 */
export function auras(e: Estado, p: Personaje): ModClase[] {
  const r: ModClase[] = [];
  const todas = fichasDe(e);
  const mias = todas.filter((f) => f.actorId === p.id);
  let proteccion: { origen: string; valor: number } | null = null;
  let valor: string | null = null;
  let devocion: string | null = null;
  let resguardo: { origen: string; ed: Edicion } | null = null;
  for (const q of e.personajes) {
    // Polimorfado, un paladín no tiene sus auras
    if (sinRasgosPropios(q)) continue;
    const prot = tiene(q, NOMBRES.auraProteccion), val = tiene(q, NOMBRES.auraValor), dev = tiene(q, NOMBRES.auraDevocion), res = tiene(q, NOMBRES.auraResguardo);
    if ((!prot && !val && !dev && !res) || !enPie(e, q)) continue;
    const alcance = nivelDe(q, PALADIN) >= 18 ? 30 : 10;
    // El paladín mismo siempre; los demás, si alguna de sus fichas está a su alcance en la misma escena
    const cerca = q.id === p.id || mias.some((f) => todas.some((g) => g.actorId === q.id && g.escenaId === f.escenaId && piesEntre(e, f, g) <= alcance));
    if (!cerca) continue;
    const quien = q.id === p.id ? '' : ` (${q.nombre.split(' ')[0]})`;
    if (prot) {
      const car = Math.max(1, modificador(caracteristica(q, modsPersonaje(e, q), 'car').total));
      if (!proteccion || car > proteccion.valor) proteccion = { origen: `${prot.nombre}${quien}`, valor: car };
    }
    if (val && !valor) valor = `${val.nombre}${quien}`;
    if (res && !resguardo) resguardo = { origen: `${res.nombre}${quien}`, ed: edicionPj(e, q) };
    if (dev && !devocion) devocion = `${dev.nombre}${quien}`;
  }
  // Las dotes: Child of the Sun (a 10 pies, contra Cegado) y Order's Resilience (a 5 pies de otro que pueda actuar, los dos)
  const juntos = (q: string, pies: number) => mias.some((f) => todas.some((g) => g.actorId === q && g.escenaId === f.escenaId && piesEntre(e, f, g) <= pies));
  const de = (q: Personaje) => (q.id === p.id ? '' : ` (${q.nombre.split(' ')[0]})`);
  const sol = e.personajes.find((q) => doteDe(q, /^child of the sun$/) && (q.id === p.id || juntos(q.id, 10)));
  if (sol) r.push({ objetivo: 'ventaja', texto: 'salvaciones contra Cegado', origen: `Child of the Sun${de(sol)}`, objetoId: 'aura:child-of-the-sun' });
  const orden = e.personajes.find((q) => doteDe(q, /^order's resilience$/) && enPie(e, q)
    && (q.id === p.id ? e.personajes.some((x) => x.id !== p.id && enPie(e, x) && juntos(x.id, 5)) : juntos(q.id, 5) && enPie(e, p)));
  if (orden) r.push({ objetivo: 'ventaja', texto: 'salvaciones de FUE', aplicaA: ['salv:fue'], origen: `Order's Resilience${de(orden)}`, objetoId: 'aura:orders-resilience' });
  if (proteccion) r.push({ objetivo: 'salv:todas', valor: proteccion.valor, origen: proteccion.origen, objetoId: 'aura:proteccion' });
  if (valor) r.push({ objetivo: 'inmuneCondicion', texto: 'asustado', origen: valor, objetoId: 'aura:valor' });
  if (devocion) r.push({ objetivo: 'inmuneCondicion', texto: 'hechizado', origen: devocion, objetoId: 'aura:devocion' });
  // Aura of Warding: 2014, resistencia al daño de los conjuros; 2024, al necrótico, psíquico y radiante
  if (resguardo) for (const texto of resguardo.ed === '2024' ? ['necrótico', 'psíquico', 'radiante'] : [DANO_CONJUROS]) r.push({ objetivo: 'resistencia', texto, origen: resguardo.origen, objetoId: 'aura:resguardo' });
  // [5e] La media cobertura es +2 a la CA (al apuntar) y a las salvaciones de Destreza
  const cubierto = mediaCoberturaDe(e, p.id);
  if (cubierto) r.push({ objetivo: 'salv:des', valor: 2, origen: `${cubierto} (media cobertura)`, objetoId: 'aura:media-cobertura' });
  return r;
}

const BARBARO = /^(barbar)/;
const PICARO = /^(picar|rogue)/;

/** Ataque furtivo: sus dados (la mitad de su nivel de pícaro, hacia arriba, en d6), para las armas sutiles o a distancia. */
export function furtivoDe(p: Pick<Personaje, 'habilidades' | 'clases'>): { dado: string; origen: string } | null {
  const h = tiene(p, ['Sneak Attack', 'Ataque furtivo']);
  const n = nivelDe(p, PICARO);
  return h && n ? { dado: `${Math.ceil(n / 2)}d6`, origen: h.nombre.replace(/\s*\(.*\)$/, '') } : null;
}

export const CONDICION_FURTIVO = 'Ataque furtivo (una vez por turno)';
/** El Ataque furtivo con el que además se paga un Golpe astuto: se ofrece cuando se cumple el furtivo, y se suma uno o el otro. */
export const CONDICION_ASTUTO = 'Ataque furtivo con Golpe astuto (una vez por turno)';
/**
 * [2024] Cunning Strike: «the number of Sneak Attack damage dice you must forgo… You remove the die before rolling». 1 dado desde el 5;
 * 2 con dos efectos (nivel 11, Improved Cunning Strike) o Daze; 3 y 6, Obscure y Knock Out (14, Devious Strikes).
 */
export function furtivoAstuto(p: Pick<Personaje, 'habilidades' | 'clases'>, ed: Edicion): { dado: string; condicion: string; origen: string; grupo: string }[] {
  const f = furtivoDe(p), dados = f ? parseInt(f.dado, 10) : 0;
  if (!f || ed !== '2024' || !tiene(p, ['Cunning Strike'])) return [];
  const costes = [1, ...(tiene(p, ['Improved Cunning Strike']) || tiene(p, ['Devious Strikes']) ? [2] : []), ...(tiene(p, ['Devious Strikes']) ? [3, 6] : [])];
  return costes.filter((n) => n < dados).map((n) => ({ dado: `${dados - n}d6`, condicion: CONDICION_ASTUTO, origen: `${f.origen} −${n}d6 (Golpe astuto)`, grupo: f.origen }));
}
/** [2014 y 2024] Colossus Slayer (cazador): «an extra 1d8 damage if it's below its hit point maximum… only once per turn». */
export const CONDICION_COLOSOS = 'si le faltan PV (una vez por turno)';
export const matacolosos = (p: Pick<Personaje, 'habilidades'>): boolean => (p.habilidades ?? []).some((h) => /^(?:presa del cazador|hunter's prey): colossus slayer$/.test(n(h.nombre)));

/** Castigo divino mejorado (2014) o Golpes radiantes (2024) del paladín: +1d8 radiante en cada golpe cuerpo a cuerpo. */
export function danoExtraCac(p: Pick<Personaje, 'habilidades'>): { dado: string; tipo: string; origen: string }[] {
  const h = tiene(p, NOMBRES.castigoMejorado);
  return h ? [{ dado: '1d8', tipo: 'radiante', origen: h.nombre }] : [];
}

/** Suerte del mediano (rasgo de raza, no la dote): repite los 1 naturales del d20 de ataques, pruebas y salvaciones. */
export function suerteMediano(p: Pick<Personaje, 'habilidades'>): { repetir: number; origen: string } | null {
  const h = (p.habilidades ?? []).find((x) => es(x, ['Lucky', 'Suerte', 'Afortunado', 'Suerte del mediano']) && (x.tipo === 'raza' || !!x.compendioId?.startsWith('raza:')));
  // El rasgo va dentro del de la raza entera: «Lucky» en 2014 y «Luck» en 2024 (medianos y kithkin)
  const origen = h?.nombre ?? rasgoRacial(p, /^luck(?:y)?$/);
  return origen ? { repetir: 1, origen } : null;
}

/** Talento fiable del pícaro: en las pruebas de habilidad con competencia, un d20 de 9 o menos cuenta como 10. */
export function talentoFiable(p: Pick<Personaje, 'habilidades'>): { valor: number; origen: string } | null {
  const h = tiene(p, NOMBRES.talentoFiable);
  return h ? { valor: 10, origen: h.nombre } : null;
}

/**
 * El d20 que no baja de un número en una habilidad, se domine o no. [2014] Silver Tongue: «When you make a Charisma (Persuasion)
 * or Charisma (Deception) check, you can treat a d20 roll of 9 or lower as a 10»; Ear for Deceit: «Whenever you make a Wisdom
 * (Insight) check to determine whether a creature is lying, treat a roll of 7 or lower on the d20 as an 8».
 */
export function minimoHabilidad(p: Pick<Personaje, 'habilidades'>, hab: string): { valor: number; origen: string } | null {
  if ((hab === 'persuasion' || hab === 'engano') && tiene(p, ['Silver Tongue'])) return { valor: 10, origen: 'Silver Tongue' };
  return hab === 'perspicacia' && tiene(p, ['Ear for Deceit']) ? { valor: 8, origen: 'Ear for Deceit, al buscar mentiras' } : null;
}

/**
 * [2014] Los dados de arma de más en un crítico cuerpo a cuerpo: Crítico brutal del bárbaro (1 dado en el nivel 9, 2
 * en el 13 y 3 en el 17) y Ataques salvajes del semiorco (1). Se suman; el dado es uno de los del arma («2d6» → d6).
 */
export function critExtraArma(p: Pick<Personaje, 'habilidades' | 'clases'>, ed: Edicion, dadoArma: string): { dado: string; origen: string }[] {
  const cara = dadoArma.match(/d(\d+)/)?.[1];
  if (!cara || ed !== '2014') return [];
  const r: { dado: string; origen: string }[] = [];
  const brutal = tiene(p, NOMBRES.criticoBrutal);
  const nb = nivelDe(p, BARBARO);
  const dados = nb >= 17 ? 3 : nb >= 13 ? 2 : nb >= 9 || (brutal && !nb) ? 1 : 0;
  if (brutal && dados) r.push({ dado: `${dados}d${cara}`, origen: brutal.nombre.replace(/\s*\(.*\)$/, '') });
  const salvaje = tiene(p, NOMBRES.ataquesSalvajes)?.nombre ?? rasgoRacial(p, /^savage attacks$/);
  if (salvaje) r.push({ dado: `1d${cara}`, origen: salvaje });
  return r;
}
