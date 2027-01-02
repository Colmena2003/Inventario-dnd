// Lo que una criatura hace sola alrededor suyo, leído del texto de sus rasgos (2014 y 2024): lo que pasa al morir (Death Burst,
// Death Throes) y las auras que tocan al empezar o acabar un turno (Stench, Fire Aura, Fear Aura…). Aquí solo se lee; a quién
// pilla y cuándo sale, en rafagas.ts. Lo que la criatura decide hacer o no («can force»: Petrifying Gaze, Stony Lethargy) tiene su
// botón (`SE_USA` de plantilla.ts); lo que depende de verla en su forma real (Horrific Appearance) y lo que cambia con su variante se queda en el texto: lo lleva el Máster.

import { tipoDano } from './actor';
import type { Caracteristica, Duracion, HabilidadCriatura, ParteDanoCriatura, SalvacionCriatura } from './tipos';

export type CuandoRafaga =
  | 'morir'
  /** Al empezar o acabar el turno de la propia criatura. */
  | 'suyo-inicio' | 'suyo-fin'
  /** Al empezar su turno cada uno que esté cerca. */
  | 'empieza';

export interface Rafaga {
  cuando: CuandoRafaga;
  pies: number;
  danos: ParteDanoCriatura[];
  salvacion?: SalvacionCriatura;
  /** Solo a sus enemigos: «of its choice», «hostile to». */
  enemigos?: true;
  /** A su invocador no: «other than you». */
  menosDueno?: true;
  /** Solo a quien agarra o a quien la agarra (Barbed Hide). */
  agarre?: true;
  /** Solo a esos tipos: «any humanoid», «any Beast or Humanoid». */
  solo?: ('bestia' | 'humanoide')[];
  /** A esos no: «isn't a demon», «other than a troglodyte». En inglés y en minúsculas. */
  menos?: string;
  /** Solo hasta Mediano. */
  hastaMediano?: true;
  /** Quien la supera ya no la tira más; `todas`: ni contra las demás como ella. */
  inmuniza?: 'suya' | 'todas';
  /** No sale mientras está incapacitada. */
  capaz?: true;
  /** Varias juntas cuentan como una («within 20 feet of one or more nupperibos»). */
  unaDeVarias?: true;
}

const CAR: Record<string, Caracteristica> = { strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car' };
const CONDICION: [RegExp, string][] = [
  [/\bblinded\b/i, 'cegado'], [/\bpoisoned\b/i, 'envenenado'], [/\bfrightened\b/i, 'asustado'], [/\brestrained\b/i, 'apresado'],
  [/\bunconscious\b/i, 'inconsciente'], [/\bprone\b/i, 'derribado'], [/\bcharmed\b/i, 'hechizado'], [/\bstunned\b/i, 'aturdido'],
];

function duracionDe(t: string): Duracion | undefined {
  const turno = /until the (start|end) of (?:its|the (?:creature|target)'s) next turn/i.exec(t);
  if (turno) return { tipo: 'turno', momento: turno[1].toLowerCase() === 'end' ? 'fin' : 'inicio' };
  const rato = /for (\d+) (minute|hour)s?/i.exec(t);
  return rato ? { tipo: 'tiempo', segundos: Number(rato[1]) * (rato[2].toLowerCase() === 'hour' ? 3600 : 60) } : undefined;
}

/** Cuándo toca y a cuántos pies; null si no es una de estas. */
function momento(t: string): Pick<Rafaga, 'cuando' | 'pies' | 'agarre'> | null {
  if (/leaves behind/i.test(t)) return null; // una nube que se queda (Cinder Hulk, Smoke Mephit 2014): no es un golpe
  const pies = /within (\d+) feet/i.exec(t) ?? /(\d+)-foot(?:-radius)? (?:Emanation|sphere|radius)/i.exec(t);
  if (/when (?:the [\w' -]+?|it) (?:dies|drops to 0 hit points|is reduced to 0 hit points)/i.test(t)) return pies && { cuando: 'morir', pies: Number(pies[1]) };
  const cerca = /starts its turn (?:within|in) (?:a )?(\d+)(?: feet|-foot emanation)/i.exec(t);
  if (cerca) return { cuando: 'empieza', pies: Number(cerca[1]) };
  const suyo = /at the (start|end) of each of [\w' -]+? turns/i.exec(t);
  if (!suyo) return null;
  const cuando = suyo[1].toLowerCase() === 'end' ? 'suyo-fin' : 'suyo-inicio';
  if (/deals [^.]*damage to any creature (?:grappling it|it is grappling|that it is grappling)/i.test(t)) return { cuando, pies: 0, agarre: true };
  return pies && /each creature/i.test(t) ? { cuando, pies: Number(pies[1]) } : null;
}

export function leerRafaga(h: Pick<HabilidadCriatura, 'tipo' | 'nombre' | 'descripcion'>): Rafaga | null {
  if (h.tipo !== 'rasgo' || /only\)/i.test(h.nombre ?? '')) return null;
  const t = (h.descripcion ?? '').replace(/\s+/g, ' ');
  const m = momento(t);
  if (!m || /\bcan (?:magically )?(?:force|target|increase)|true form|one of the following effects/i.test(t)) return null;

  // Lo que hace: su frase, sin lo que devuelve a quien la toca o le pega («A creature that touches the balor…»)
  const hace = t.split(/(?<=\.) (?=A creature that touches|If the balor dies|In addition)/)[0];
  const falla = /Failure: (.*?)(?= Success:| Failure or Success:|$)/.exec(hace)?.[1] ?? hace;
  const danos: ParteDanoCriatura[] = [...falla.matchAll(/(?:\d+ \()?(\d+)d(\d+)(?: ?\+ ?(\d+))?\)? (\w+) damage/gi)].map((x) => {
    const tipo = tipoDano(x[4].toLowerCase());
    return { cantidad: Number(x[1]), caras: Number(x[2]), ...(x[3] ? { bono: Number(x[3]) } : {}), ...(tipo ? { tipo } : {}) };
  });
  const car = /(strength|dexterity|constitution|intelligence|wisdom|charisma) saving throw/i.exec(hace), cd = /DC (?:equals DC )?(\d+)/i.exec(hace);
  let salvacion: SalvacionCriatura | undefined;
  if (car && cd) {
    const enferma = /infected with a disease/i.test(falla);
    const condicion = enferma ? undefined : CONDICION.find(([re]) => re.test(falla.replace(/[^.]*(?:repeat|already|while)[^.]*\./gi, '')))?.[1];
    const duracion = condicion ? duracionDe(falla) : undefined;
    const repite = condicion && /repeats? the sav(?:e|ing throw)/i.test(t) && /turns/i.test(t);
    // Lo que la app no sabe hacer se cuenta: la tabla del d8, el ataque obligado, la velocidad
    const nota = enferma ? 'Queda infectado con la enfermedad de su rasgo' : !danos.length && !condicion ? falla.replace(/^.*?(?:On a failed? sav\w*|On a failure|or it must|saving throw, or it must),? ?/i, '').slice(0, 300) : undefined;
    salvacion = {
      car: CAR[car[1].toLowerCase()], cd: Number(cd[1]), alSuperar: /half (?:as much )?damage|half as much/i.test(hace) ? 'mitad' : 'nada',
      ...(condicion ? { condicion } : {}), ...(duracion ? { duracion } : {}), ...(repite ? { repite: true as const } : {}), ...(nota ? { alFallar: nota } : {}),
    };
  } else if (car || !danos.length) return null;

  const tipos = /any (?:(beast) or )?(humanoid) that starts/i.exec(t);
  const menos = /(?:isn't an?|other than an?) (\w+)|to which (\w+?)s are immune/i.exec(t);
  return {
    ...m, danos, ...(salvacion ? { salvacion } : {}),
    ...(/of (?:the [\w' -]+?|its)(?:'s)? choice|hostile to the|any enemy/i.test(t) ? { enemigos: true as const } : {}),
    ...(tipos ? { solo: tipos[1] ? ['bestia' as const, 'humanoide' as const] : ['humanoide' as const] } : {}),
    ...(/other than you\b/i.test(t) ? { menosDueno: true as const } : {}),
    ...(menos ? { menos: (menos[1] ?? menos[2]).toLowerCase() } : {}),
    ...(/each medium or smaller creature/i.test(t) ? { hastaMediano: true as const } : {}),
    ...(/is immune to/i.test(t) && m.cuando === 'empieza' ? { inmuniza: /immune to (?:the \w+ of )?all /i.test(t) ? 'todas' as const : 'suya' as const } : {}),
    ...(/incapacitated/i.test(t.replace(/While Charmed[^.]*\./gi, '')) ? { capaz: true as const } : {}),
    ...(/of one or more /i.test(t) ? { unaDeVarias: true as const } : {}),
  };
}

/** El rasgo, como una acción con su área: así lo resuelve el mismo camino que un aliento (ataqueCriatura.ts). */
export function comoAccion(h: HabilidadCriatura, r: Rafaga): HabilidadCriatura {
  const { usosMax: _u, recarga: _r, coste: _c, gasto: _g, ...resto } = h;
  return { ...resto, ataque: { objetivos: 0, magico: true, danos: r.danos, ...(r.salvacion ? { salvacion: r.salvacion } : {}) } };
}

/** El rasgo que estalla al morir, si tiene uno. */
export const alMorir = (hs: readonly HabilidadCriatura[] | undefined): HabilidadCriatura | undefined => hs?.find((h) => leerRafaga(h)?.cuando === 'morir');
