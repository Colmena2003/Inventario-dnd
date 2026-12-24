// Los rasgos, dotes y objetos que tocan la iniciativa de un personaje, con la regla de SU edición (cada personaje usa la
// suya). Se reconocen por el id del compendio o por el nombre (en inglés o en español, por si se escribió a mano). Tres
// clases de cosas:
//   · lo que se aplica solo: una suma fija o de característica o competencia (Alerta, Conciencia temporal, Acechador de
//     la penumbra…) o una ventaja (Instinto salvaje). Las que el texto dice «puedes» (`opcional`) se usan por defecto
//     y se pueden quitar en la ventana de tirar;
//   · lo que pide una elección o gasta algo (Emboscada, Afortunado, Presagio, el intercambio de Alerta 2024): se ofrece
//     y, si se usa, se apunta en el desglose; nunca se hace solo;
//   · lo que pasa «al tirar iniciativa» (recuperar Furia, Inspiración…) o un aviso: solo se recuerda.
// La ficha manda: si el rasgo ya trae un modificador de iniciativa (Alerta 2014 trae +5 en el compendio, o el Máster
// puso uno de la casa), no se suma otra vez. Así una regla casera («Alerta da +10») se escribe en el rasgo y se ve de
// dónde sale. Puro.
//
// Qué dice el reglamento (compendio local, `dotes.json`, `clases.json`, `razas.json`):
//   · Alert 2014 (PHB): «You gain a +5 bonus to initiative» y no puede ser sorprendido consciente.
//   · Alert 2024 (XPHB): «you can add your Proficiency Bonus to the roll» e Initiative Swap con un aliado dispuesto.
//   · Temporal Awareness (Cronurgia, EGW, 2014): «add your Intelligence modifier to your initiative rolls».
//   · Dread Ambusher (Acechador de la penumbra, XGE 2014 y XPHB 2024): + modificador de SAB a la iniciativa.
//   · Jack of All Trades: en 2014, mitad de competencia a cualquier prueba sin competencia (la iniciativa es una prueba
//     de DES); en 2024 solo a pruebas de habilidad, así que no toca la iniciativa.
//   · Remarkable Athlete: en 2014, mitad de competencia (hacia arriba) a pruebas de FUE, DES y CON; en 2024, ventaja.

import type { Edicion } from './ediciones';
import type { Caracteristica, HabilidadPj, Objeto, Personaje } from './tipos';
import { sinAcentos } from './texto';

export type EfectoRasgoIniciativa =
  /** Suma `valor` al modificador. */
  | 'suma'
  /** Ventaja en la tirada. */
  | 'ventaja'
  /** Pide una elección o gastar algo: no se aplica solo. */
  | 'eleccion'
  /** Permite repetir el d20 (o cambiarlo por otro número). */
  | 'repetir'
  /** Permite cambiar la iniciativa con un aliado (Alerta 2024). */
  | 'intercambio'
  /** No puede ser sorprendido mientras esté consciente (Alerta 2014, Yelmo de alerta). */
  | 'sinSorpresa'
  /** Algo que pasa al tirar la iniciativa, o un aviso: solo se recuerda. */
  | 'aviso';

export interface RasgoIniciativa {
  /** Clave estable para elegirlo en la ventana de tirar. */
  id: string;
  efecto: EfectoRasgoIniciativa;
  /** El nombre con el que sale en el desglose: «Alert (2024)». */
  origen: string;
  /** Lo que hace, en una frase. */
  texto: string;
  valor?: number;
  /** Un dado que se añade si se elige (Emboscada: el dado de superioridad). */
  dado?: string;
  /** El texto dice «puedes»: se usa por defecto, pero se puede quitar. */
  opcional?: boolean;
}

export interface ContextoRasgos {
  /** La edición del personaje. */
  edicion: Edicion;
  mod: Record<Caracteristica, number>;
  prof: number;
  /** Sus objetos que hacen efecto (equipados y sintonizados). */
  activos: Objeto[];
  /** Nivel de guerrero, para el dado de superioridad. */
  nivelGuerrero?: number;
}

const n = (s: string) => sinAcentos(s).replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
const slug = (s: string) => n(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** La edición de un rasgo: la del compendio si lo dice su id («…-2024…»), si no, la del personaje. */
export function edicionDeRasgo(h: Pick<HabilidadPj, 'compendioId'>, ed: Edicion): Edicion {
  const id = h.compendioId ?? '';
  if (/-2024(\b|-|:|$)/.test(id)) return '2024';
  if (/^(dote|clase|subclase|raza):/.test(id)) return '2014';
  return ed;
}

/** ¿Este rasgo es el de esos nombres? Por el final de su id de compendio («…:dread-ambusher») o por su nombre. */
function es(h: HabilidadPj, nombres: string[], ids: RegExp[] = []): boolean {
  const id = h.compendioId ?? '';
  if (ids.some((r) => r.test(id))) return true;
  const slugs = nombres.map(slug);
  if (id && slugs.some((s) => id.endsWith(`:${s}`))) return true;
  const nombre = n(h.nombre).replace(/\s*\(.*\)\s*$/, '');
  return nombres.some((x) => n(x) === nombre);
}

/** El rasgo ya trae un número para la iniciativa (del compendio o puesto a mano): manda ese. */
const traeIniciativa = (h: HabilidadPj) => (h.modificadores ?? []).some((m) => m.objetivo === 'iniciativa' && typeof m.valor === 'number');

const signo = (x: number) => (x >= 0 ? `+${x}` : `${x}`);

/** Lo que pasa «al tirar la iniciativa» y solo se recuerda (no se hace solo: lo decide quien juega). */
const AL_TIRAR: { nombres: string[]; texto: string }[] = [
  { nombres: ['Persistent Rage', 'Furia persistente'], texto: 'puede recuperar todos sus usos de Furia (una vez por descanso largo; 2024).' },
  { nombres: ['Superior Inspiration', 'Inspiración superior'], texto: 'recupera Inspiración bárdica si le falta.' },
  { nombres: ['Perfect Self', 'Perfect Focus', 'Uncanny Metabolism', 'Metabolismo asombroso'], texto: 'recupera ki o puntos de concentración según su rasgo.' },
  { nombres: ['Relentless', 'Implacable'], texto: 'recupera un dado de superioridad si no le queda ninguno.' },
  { nombres: ['Ever-Ready Shot'], texto: 'recupera un uso de Disparo arcano.' },
  { nombres: ['Tireless Spirit'], texto: 'recupera un uso de Espíritu de lucha si no le queda.' },
  { nombres: ['Legion of One'], texto: 'recupera un uso de Liberar encarnación si no le queda.' },
  { nombres: ['Archdruid', 'Archidruida'], texto: 'recupera un uso de Forma salvaje si no le queda.' },
  { nombres: ["Death's Friend"], texto: 'gana una baratija de alma si no le queda ninguna.' },
  { nombres: ['Tandem Footwork'], texto: 'puede gastar Inspiración bárdica para sumar su dado a su iniciativa y la de sus aliados cercanos.' },
  { nombres: ['Purple Dragon Rook'], texto: 'puede dar Inspiración heroica a tantos aliados como su bonificador por competencia.' },
  { nombres: ['Zhentarim Ruffian'], texto: 'puede gastar Inspiración heroica para darse ventaja a sí y a sus aliados en esta iniciativa.' },
  { nombres: ['Lorwyn Changeling'], texto: 'puede moverse la mitad de su velocidad al tirar (si no tiene desventaja).' },
  { nombres: ['Boon of Fate', 'Boon of Erupting Spellpower', 'Second Chance'], texto: 'recupera el uso de su beneficio.' },
  { nombres: ['Steel Defender', 'Homunculus Servant', 'Drake Companion', 'Summon Wildfire Spirit', 'Animating Performance'], texto: 'su compañero comparte su iniciativa y actúa justo después.' },
  { nombres: ["Thief's Reflexes", 'Reflejos de ladrón'], texto: 'en la primera ronda tiene dos turnos: el segundo a su iniciativa − 10 (el Máster lo lleva a mano).' },
];

/** Los objetos que dan ventaja en la iniciativa (por nombre; si el objeto ya trae su modificador, manda ese). */
const OBJETOS_VENTAJA: { nombres: string[]; sinSorpresa?: boolean }[] = [
  { nombres: ['Helm of Awareness', 'Yelmo de alerta', 'Yelmo de la alerta'], sinSorpresa: true },
  { nombres: ['Weapon of Warning', 'Arma de advertencia', 'Arma de alerta'] },
  { nombres: ['Sentinel Shield', 'Escudo centinela', 'Escudo del centinela'] },
];

/** Todo lo que toca la iniciativa de este personaje, en el orden de sus rasgos. */
export function rasgosIniciativa(p: Pick<Personaje, 'habilidades' | 'raza' | 'efectos'>, c: ContextoRasgos): RasgoIniciativa[] {
  const r: RasgoIniciativa[] = [];
  const hs = p.habilidades ?? [];
  const add = (x: RasgoIniciativa) => { if (!r.some((y) => y.id === x.id)) r.push(x); };
  const { mod, prof } = c;
  let mitadCompetencia: RasgoIniciativa | null = null;
  // ¿Suma ya el bonificador por competencia entero? (Jack of All Trades y Remarkable Athlete 2014 no se suman entonces)
  let competenciaEntera = false;

  for (const h of hs) {
    const ed = edicionDeRasgo(h, c.edicion);
    const nombre = h.nombre.replace(/\s*\(.*\)\s*$/, '');
    // ── Dotes ──
    if (es(h, ['Alert', 'Alerta'], [/^dote:alert(-2024)?$/])) {
      if (ed === '2024') {
        if (!traeIniciativa(h)) { add({ id: 'alerta-2024', efecto: 'suma', origen: 'Alerta (2024)', valor: prof, texto: `Suma su bonificador por competencia (${signo(prof)}) a la iniciativa.` }); competenciaEntera = true; }
        add({ id: 'alerta-intercambio', efecto: 'intercambio', origen: 'Alerta (2024)', texto: 'Justo después de tirar puede cambiar su iniciativa con la de un aliado dispuesto (ninguno incapacitado).' });
      } else {
        if (!traeIniciativa(h)) add({ id: 'alerta-2014', efecto: 'suma', origen: 'Alerta (2014)', valor: 5, texto: '+5 a la iniciativa.' });
        add({ id: 'alerta-sorpresa', efecto: 'sinSorpresa', origen: 'Alerta (2014)', texto: 'No puede ser sorprendido mientras esté consciente.' });
      }
      continue;
    }
    if (es(h, ['Lucky', 'Afortunado'], [/^dote:lucky(-2024)?$/])) {
      add(ed === '2024'
        ? { id: 'afortunado', efecto: 'eleccion', origen: 'Afortunado (2024)', texto: 'Puede gastar un punto de suerte para tirar con ventaja.' }
        : { id: 'afortunado', efecto: 'repetir', origen: 'Afortunado (2014)', texto: 'Puede gastar un punto de suerte para tirar otro d20 y quedarse con el que quiera.' });
      continue;
    }
    if (es(h, ['Survivor', 'Superviviente'], [/^dote:survivor-2024/])) {
      add({ id: 'superviviente', efecto: 'repetir', origen: 'Superviviente (hipervigilancia)', texto: 'Si el d20 sale 9 o menos, puede repetirlo y se queda con el nuevo.' });
      continue;
    }
    // ── Razas ──
    if (es(h, ['Hare-Trigger', 'Gatillo de liebre'], [/^raza:harengon/]) && !traeIniciativa(h)) {
      add({ id: 'liebre', efecto: 'suma', origen: 'Gatillo de liebre (harengon)', valor: prof, texto: `Suma su bonificador por competencia (${signo(prof)}) a la iniciativa.` });
      competenciaEntera = true;
      continue;
    }
    if (es(h, ['Halfling', 'Mediano', 'Halfling Luck', 'Luck', 'Suerte'], [/^raza:halfling/])) {
      add({ id: 'suerte-mediano', efecto: 'repetir', origen: 'Suerte del mediano', texto: 'Si el d20 sale 1, puede repetirlo y se queda con el nuevo.' });
      continue;
    }
    // ── Clases y subclases ──
    if (es(h, ['Feral Instinct', 'Instinto salvaje'])) {
      add({ id: 'instinto', efecto: 'ventaja', origen: 'Instinto salvaje', texto: 'Ventaja en la iniciativa.' });
      if (ed === '2014') add({ id: 'instinto-sorpresa', efecto: 'aviso', origen: 'Instinto salvaje (2014)', texto: 'Si está sorprendido y no incapacitado, puede actuar en su primer turno si antes entra en furia.' });
      continue;
    }
    if (es(h, ['Remarkable Athlete', 'Atleta excepcional', 'Atleta notable'])) {
      if (ed === '2024') add({ id: 'atleta', efecto: 'ventaja', origen: 'Atleta excepcional (2024)', texto: 'Ventaja en la iniciativa.' });
      else {
        const v = Math.ceil(prof / 2);
        if (!mitadCompetencia || v > (mitadCompetencia.valor ?? 0)) mitadCompetencia = { id: 'atleta', efecto: 'suma', origen: 'Atleta excepcional (2014)', valor: v, texto: `La iniciativa es una prueba de DES: suma la mitad de su competencia, hacia arriba (${signo(v)}).` };
      }
      continue;
    }
    if (es(h, ['Jack of All Trades', 'Aprendiz de mucho', 'Polifacético', 'Todoterreno'])) {
      // [5e 2024] Solo a pruebas de habilidad: la iniciativa no lo es
      if (ed === '2014') {
        const v = Math.floor(prof / 2);
        if (!mitadCompetencia || v > (mitadCompetencia.valor ?? 0)) mitadCompetencia = { id: 'polifacetico', efecto: 'suma', origen: 'Aprendiz de mucho (2014)', valor: v, texto: `La iniciativa es una prueba de DES: suma la mitad de su competencia (${signo(v)}).` };
      }
      continue;
    }
    if (es(h, ['Dread Ambusher', 'Acechador temible', 'Emboscador temible'])) {
      add({ id: 'acechador', efecto: 'suma', origen: `${nombre} (Acechador de la penumbra)`, valor: mod.sab, opcional: true, texto: `Puede sumar su modificador de SAB (${signo(mod.sab)}) a la iniciativa.` });
      continue;
    }
    if (es(h, ['Temporal Awareness', 'Conciencia temporal'])) {
      add({ id: 'cronurgia', efecto: 'suma', origen: `${nombre} (Cronurgia)`, valor: mod.int, opcional: true, texto: `Puede sumar su modificador de INT (${signo(mod.int)}) a la iniciativa.` });
      continue;
    }
    if (es(h, ['Tactical Wit', 'Ingenio táctico'])) {
      add({ id: 'ingenio', efecto: 'suma', origen: `${nombre} (Magia de guerra)`, valor: mod.int, opcional: true, texto: `Puede sumar su modificador de INT (${signo(mod.int)}) a la iniciativa.` });
      continue;
    }
    if (es(h, ['Rakish Audacity', 'Audacia temeraria', 'Audacia granuja'])) {
      add({ id: 'audacia', efecto: 'suma', origen: `${nombre} (Espadachín)`, valor: mod.car, opcional: true, texto: `Puede sumar su modificador de CAR (${signo(mod.car)}) a la iniciativa.` });
      continue;
    }
    if (es(h, ['Aura of the Sentinel', 'Aura del centinela'])) {
      add({ id: 'centinela', efecto: 'suma', origen: `${nombre} (Vigilantes)`, valor: prof, texto: `Suma su bonificador por competencia (${signo(prof)}); también los aliados que elija a 10 pies (30 desde nivel 18): el Máster se lo añade como ajuste.` });
      continue;
    }
    if (es(h, ['Assassinate', 'Asesinar']) && ed === '2024') {
      add({ id: 'asesinar', efecto: 'ventaja', origen: 'Asesinar (2024)', texto: 'Ventaja en la iniciativa.' });
      continue;
    }
    if (es(h, ['Ambush Master', 'Maestro de emboscadas'])) {
      add({ id: 'emboscadas', efecto: 'ventaja', origen: 'Maestro de emboscadas', texto: 'Ventaja en la iniciativa.' });
      continue;
    }
    if (es(h, ['Ambush', 'Emboscada'])) {
      const dado = c.nivelGuerrero ? `1d${c.nivelGuerrero >= 18 ? 12 : c.nivelGuerrero >= 10 ? 10 : 8}` : '1d8';
      add({ id: 'emboscada', efecto: 'eleccion', origen: 'Emboscada (maniobra)', dado, texto: `Puede gastar un dado de superioridad y sumarlo (${dado}), si no está incapacitado.` });
      continue;
    }
    if (es(h, ['Portent', 'Presagio'])) {
      add({ id: 'presagio', efecto: 'repetir', origen: 'Presagio', texto: 'Puede cambiar el d20 por uno de sus presagios.' });
      continue;
    }
    const al = AL_TIRAR.find((x) => es(h, x.nombres));
    if (al) add({ id: `al-${slug(al.nombres[0])}`, efecto: 'aviso', origen: nombre, texto: `Al tirar iniciativa ${al.texto}` });
  }
  if (mitadCompetencia && !competenciaEntera) add(mitadCompetencia);

  for (const o of c.activos) {
    const x = OBJETOS_VENTAJA.find((y) => y.nombres.some((nm) => n(nm) === n(o.nombre)));
    if (!x) continue;
    const ya = (o.modificadores ?? []).some((m) => m.objetivo === 'iniciativa' || (m.objetivo === 'ventaja' && m.aplicaA?.includes('iniciativa')));
    if (!ya) add({ id: `obj-${o.id}`, efecto: 'ventaja', origen: o.nombre, texto: 'Ventaja en la iniciativa.' });
    if (x.sinSorpresa) add({ id: `obj-${o.id}-sorpresa`, efecto: 'sinSorpresa', origen: o.nombre, texto: 'No puede ser sorprendido mientras no esté incapacitado.' });
  }
  return r;
}

/** Lo que se aplica solo (sumas y ventajas), sin las opcionales que se hayan quitado. */
export const automaticos = (l: RasgoIniciativa[], sin: readonly string[] = []) =>
  l.filter((x) => (x.efecto === 'suma' || x.efecto === 'ventaja') && !sin.includes(x.id));
