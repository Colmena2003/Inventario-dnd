// Lo que hace en la mesa la opción que se eligió en un rasgo de subclase (se guarda como un rasgo aparte: «Espíritu
// totémico: Bear», «Presa del cazador: Colossus Slayer», decisiones.ts) y las formas de la Furia que se eligen cada vez:
//   · los botones de la barra, `REGLAS_OPCION` (efectosRasgo.ts las busca con las demás). Las pasivas, en pasivasNivel.ts;
//   · los ataques de oportunidad que se dan mal contra él y el aura de Shielding Storm.
// Lo que cambia un ataque según quién esté junto a quién va en opcionesMapa.ts.
// Se reconocen por el nombre, así que valen para los personajes ya hechos. Puro.

import type { ModActivo } from './efectos';
import type { ContextoRasgo, Parche, Regla } from './efectosRasgo';
import { fichasDe } from './fichas';
import { enPie, piesEntre } from './pasivasClase';
import { conSuma, efecto, hastaTurno, marca, nota, tiempo } from './piezasRasgo';
import { conArmaduraPesada, equipadoEn, FURIA } from './reglas';
import { norm } from './texto';
import type { Estado, Modificador, Personaje, PlantillaEfecto } from './tipos';

type ConEfectos = Pick<Personaje, 'efectos'>;
export const lleva = (p: ConEfectos, nombre: string) => !!p.efectos?.some((x) => x.nombre === nombre);
/** El rasgo de una opción elegida, por el nombre con el que se guarda. */
export const opcionElegida = (p: Pick<Personaje, 'habilidades'>, re: RegExp) => p.habilidades?.find((h) => !h.conjuro && h.tipo !== 'raza' && h.tipo !== 'dote' && re.test(norm(h.nombre)));

export const TOTEM = {
  aguila: /^(?:espiritu totemico|totem spirit): (?:eagle|aguila)$/, lobo: /^(?:espiritu totemico|totem spirit): (?:wolf|lobo)$/,
  osoFuria: /^(?:vinculo totemico|totemic attunement): (?:bear|oso)$/,
};
export const CAZADOR = {
  horda: /^(?:tacticas defensivas|defensive tactics): escape the horde$/, multiple: /^(?:tacticas defensivas|defensive tactics): multiattack defense$/,
};

// ── La Furia de 2024 que se elige al entrar ──────────────────────────

/** Los estados que deja la Furia salvaje; con `mientras`, se van cuando se acaba la Furia (automatizacion.ts). */
export const SALVAJE = { oso: 'Furia salvaje: oso', aguila: 'Furia salvaje: águila', lobo: 'Furia salvaje: lobo', halcon: 'Poder salvaje: halcón', leon: 'Poder salvaje: león', carnero: 'Poder salvaje: carnero' } as const;
const TRES = [SALVAJE.oso, SALVAJE.aguila, SALVAJE.lobo], PODER = [SALVAJE.halcon, SALVAJE.leon, SALVAJE.carnero];
const TIPOS = ['contundente', 'perforante', 'cortante', 'ácido', 'frío', 'fuego', 'fuerza', 'necrótico', 'psíquico', 'radiante', 'relámpago', 'trueno', 'veneno'];
/** Resistencia a todo menos a estos tipos (sin los físicos, que ya los da la Furia). */
export const todoMenos = (...fuera: string[]): Modificador[] => TIPOS.slice(3).filter((t) => !fuera.includes(t)).map((texto) => ({ objetivo: 'resistencia', texto }));

export const enFuria = (p: ConEfectos) => lleva(p, FURIA);
const soloEnFuria = (p: ConEfectos): Partial<Parche> => (enFuria(p) ? {} : { bloqueo: 'Solo en Furia' });
const conFuria = (nombre: string, mods: Modificador[], duracion: PlantillaEfecto['duracion'] = tiempo(600)) => efecto(nombre, duracion, mods, { mientras: FURIA });

/** Una de las formas que se eligen al entrar en Furia: no gasta nada y quita la que hubiera. */
const forma = (p: Personaje, id: string, texto: string, lema: string, nombre: string, grupo: string[], mods: Modificador[], mas: Partial<Parche> = {}): Parche =>
  ({ id, texto, lema, objetivos: 'yo', sinAccion: true, efecto: conFuria(nombre, mods), sustituye: grupo.filter((x) => x !== nombre), cambio: lema, ...soloEnFuria(p), ...mas });

/** El entorno del Heraldo de la tormenta: el que eligió, o los tres si su ficha aún no lo dice. */
const ENTORNO = /^(?:entorno de la tormenta|storm aura): (desert|sea|tundra)$/;
const suEntorno = <T extends { id: string }>(p: Personaje, l: T[]): T[] => {
  const x = opcionElegida(p, ENTORNO), cual = x && norm(x.nombre).match(ENTORNO)![1];
  return cual ? l.filter((o) => o.id.startsWith(cual)) : l;
};
const cdCon = ({ hj }: ContextoRasgo) => 8 + hj().competencia.total + hj().mod.con;

export const REGLAS_OPCION: Regla[] = [
  // [2024] Rage of the Wilds: «Whenever you activate your Rage, you gain one of the following options of your choice»
  {
    nombre: /^rage of the wilds$/, ed: '2024', usos: () => null,
    pon: ({ p }) => [
      forma(p, 'oso', 'Oso', 'Resistencia a todo salvo fuerza, necrótico, psíquico y radiante', SALVAJE.oso, TRES, todoMenos('fuerza', 'necrótico', 'psíquico', 'radiante')),
      forma(p, 'aguila', 'Águila', 'Al entrar en Furia, Correr y Retirarse a la vez', SALVAJE.aguila, TRES, [nota('Con una acción adicional, Correr y Retirarse')], { comunes: ['correr', 'retirarse'] }),
      ...(lleva(p, SALVAJE.aguila) ? [{ id: 'aguila-otra', texto: 'Águila: otra vez', lema: 'Correr y Retirarse con una acción adicional', objetivos: 'yo', recurso: 'adicional', comunes: ['correr', 'retirarse'] } as Parche] : []),
      forma(p, 'lobo', 'Lobo', 'Tus aliados atacan con ventaja a los enemigos que tengas a 5 pies', SALVAJE.lobo, TRES, [nota('Sus aliados atacan con ventaja a los enemigos que tenga a 5 pies')]),
    ],
  },
  // [2024] Power of the Wilds, nivel 14
  {
    nombre: /^power of the wilds$/, ed: '2024', usos: () => null,
    pon: ({ e, p }) => [
      forma(p, 'halcon', 'Halcón', 'Vuelas a tu velocidad, sin armadura puesta', SALVAJE.halcon, PODER, [{ objetivo: 'vel:volar', texto: 'caminar' }],
        enFuria(p) && equipadoEn(e, p.id, 'armadura', 0) ? { bloqueo: 'Solo sin armadura' } : {}),
      forma(p, 'leon', 'León', 'Los enemigos a 5 pies atacan con desventaja a todos menos a ti', SALVAJE.leon, PODER, [nota('Los enemigos que tenga a 5 pies atacan con desventaja a los demás')]),
      forma(p, 'carnero', 'Carnero', 'Al acertar cuerpo a cuerpo, derribas a quien sea Grande o menor', SALVAJE.carnero, PODER, [nota('Al acertar cuerpo a cuerpo, derriba a quien sea Grande o menor')]),
      ...(lleva(p, SALVAJE.carnero) ? [marca('A quien acabas de acertar cuerpo a cuerpo, si es Grande o menor: derribado', efecto('', tiempo(1), []), { id: 'derribar', texto: 'Carnero: derribar', condicion: 'Derribado', sinAccion: true, efecto: undefined })] : []),
    ],
  },
  // [2024] Rage of the Gods (Fanático, nivel 14): dura 1 minuto o hasta quedarse a 0 PV, siga o no la Furia
  {
    nombre: /^rage of the gods$/, ed: '2024', usos: () => ({ max: 1, recarga: 'Descanso largo' }),
    pon: ({ p, nivel }) => ({
      lema: 'Vuelas a tu velocidad y resistes necrótico, psíquico y radiante durante 1 minuto', objetivos: 'yo', sinAccion: true, cambio: 'Toma la forma de un guerrero divino',
      efecto: efecto('Furia de los dioses', tiempo(60), [{ objetivo: 'vel:volar', texto: 'caminar' }, ...['necrótico', 'psíquico', 'radiante'].map((texto): Modificador => ({ objetivo: 'resistencia', texto })),
        nota(`Si alguien a 30 pies va a caer a 0 PV: con tu reacción y un uso de Furia, se queda en ${nivel}`), nota('Acaba si caes a 0 PV')]), ...soloEnFuria(p),
    }),
  },

  // ── Guerrero totémico (2014) ──
  { nombre: TOTEM.aguila, usos: () => null, pon: ({ e, p }) => ({ lema: 'Correr como acción adicional, en Furia', objetivos: 'yo', recurso: 'adicional', comunes: ['correr'], ...(enFuria(p) && conArmaduraPesada(e, p.id) ? { bloqueo: 'No con armadura pesada' } : soloEnFuria(p)) }) },
  {
    nombre: /^(?:vinculo totemico|totemic attunement): (?:elk|alce)$/, usos: () => null,
    pon: ({ p, pb, hj }) => ({
      lema: `Cruzas el espacio de una criatura Grande o menor: salva FUE o cae y recibe ${conSuma('1d12', hj().mod.fue)}`, objetivos: 'enemigo', recurso: 'adicional',
      dados: conSuma('1d12', hj().mod.fue), tipoDados: 'dano', etiqueta: 'contundente', salvacion: { car: 'fue', cd: 8 + pb + hj().mod.fue, exito: 'no le afecta' }, condicion: 'Derribado', ...soloEnFuria(p),
    }),
  },
  { nombre: /^(?:vinculo totemico|totemic attunement): (?:tiger|tigre)$/, usos: () => null, pon: ({ p }) => ({ lema: 'Tras 20 pies en línea recta hacia él, un ataque cuerpo a cuerpo más contra ese objetivo Grande o menor', objetivos: 'yo', recurso: 'adicional', ataques: 1, ...soloEnFuria(p) }) },
  { nombre: /^(?:vinculo totemico|totemic attunement): (?:wolf|lobo)$/, usos: () => null, pon: ({ p }) => ({ lema: 'A quien acabas de acertar cuerpo a cuerpo, si es Grande o menor: derribado', objetivos: 'enemigo', marca: true, recurso: 'adicional', condicion: 'Derribado', ...soloEnFuria(p) }) },

  // ── Heraldo de la tormenta (2014): el efecto salta al entrar en Furia y, después, con una adicional en cada turno ──
  {
    nombre: /^storm aura$/, usos: () => null,
    pon: (x) => {
      const { p, nivel } = x, n = nivel >= 20 ? 6 : nivel >= 15 ? 5 : nivel >= 10 ? 4 : nivel >= 5 ? 3 : 2, d = nivel >= 20 ? 4 : nivel >= 15 ? 3 : nivel >= 10 ? 2 : 1;
      const base: Parche[] = [
        { id: 'desert', texto: 'Desierto', lema: `${n} de fuego a todas las demás criaturas a 10 pies`, objetivos: 'enemigo', marca: true, varias: true, radio: 10, dados: String(n), tipoDados: 'dano', etiqueta: 'fuego' },
        { id: 'sea', texto: 'Mar', lema: `Una criatura a 10 pies: ${d}d6 de relámpago; con DES, la mitad`, objetivos: 'enemigo', radio: 10, soloContrarios: true, dados: `${d}d6`, tipoDados: 'dano', etiqueta: 'relámpago', salvacion: { car: 'des', cd: cdCon(x), exito: 'mitad de daño' } },
        { id: 'tundra', texto: 'Tundra', lema: `${n} PV temporales a quienes elijas a 10 pies`, objetivos: 'aliado', varios: 20, radio: 10, dados: String(n), tipoDados: 'otra', etiqueta: 'PV temporales', temporales: true },
      ];
      return suEntorno(p, base as (Parche & { id: string })[]).flatMap((o) => {
        const dos: Parche[] = [
          { ...o, ...soloEnFuria(p), recurso: 'adicional' },
          { ...o, id: `${o.id}-entrar`, texto: `${o.texto}: al entrar en Furia`, ...soloEnFuria(p), sinAccion: true },
        ];
        // Con la adicional gastada en la propia Furia, delante va la que no cuesta nada
        return p.economia?.adicional ? dos.reverse() : dos;
      });
    },
  },
  {
    nombre: /^raging storm$/, usos: () => null,
    pon: (x) => {
      const { p, nivel } = x, cd = cdCon(x), salva = (car: 'des' | 'fue') => ({ car, cd, exito: 'no le afecta' });
      return suEntorno(p, ([
        { id: 'desert', texto: 'Desierto', lema: `Quien te golpea a 10 pies: salva DES o recibe ${Math.floor(nivel / 2)} de fuego`, objetivos: 'enemigo', recurso: 'reaccion', dados: String(Math.floor(nivel / 2)), tipoDados: 'dano', etiqueta: 'fuego', salvacion: salva('des') },
        { id: 'sea', texto: 'Mar', lema: 'A quien aciertas a 10 pies: salva FUE o cae', objetivos: 'enemigo', recurso: 'reaccion', dados: undefined, etiqueta: undefined, salvacion: salva('fue'), condicion: 'Derribado' },
        { id: 'tundra', texto: 'Tundra', lema: 'Al activar tu aura, una criatura a 10 pies: salva FUE o su velocidad es 0 hasta tu próximo turno', objetivos: 'enemigo', sinAccion: true, dados: undefined, etiqueta: undefined, salvacion: salva('fue'),
          efectoFallo: efecto('Escarcha', hastaTurno('inicio', p.id), [{ objetivo: 'velocidadCero' }], { lanzadorId: p.id }) },
      ] as (Parche & { id: string })[]).map((o) => ({ ...o, ...soloEnFuria(p) })));
    },
  },

  // [2024] Superior Hunter's Prey: el dado de la Marca del cazador, también a otro a 30 pies del primero
  {
    nombre: /^superior hunter's prey$/, ed: '2024', usos: () => null,
    pon: ({ nivel }) => ({ lema: 'Al dañar a quien lleva tu Hunter\'s Mark: el mismo daño de más a otra criatura a 30 pies de él', objetivos: 'enemigo', marca: true, sinAccion: true, unaVez: 'turno', dados: nivel >= 20 ? '1d10' : '1d6', tipoDados: 'dano', etiqueta: 'fuerza' }),
  },
];

// ── En el mapa ───────────────────────────────────────────────────────

/** ¿Están a esos pies o menos en alguna escena? */
export function aPies(e: Estado, a: string, b: string, pies: number, escenaId?: string): boolean {
  const todas = fichasDe(e).filter((f) => !escenaId || f.escenaId === escenaId);
  return todas.some((f) => f.actorId === a && todas.some((g) => g.actorId === b && g.escenaId === f.escenaId && piesEntre(e, f, g) <= pies));
}

/** Por qué se le da con desventaja un ataque de oportunidad: Escape the Horde, o el águila en Furia sin armadura pesada. */
export function esquivaAlIrse(e: Estado, p: Personaje | undefined): string | null {
  if (!p) return null;
  if (opcionElegida(p, CAZADOR.horda)) return 'Escape the Horde';
  return enFuria(p) && opcionElegida(p, TOTEM.aguila) && !conArmaduraPesada(e, p.id) ? 'Águila totémica' : null;
}

// ── La tormenta del Heraldo ──────────────────────────────────────────

const TIPO_TORMENTA = { desert: 'fuego', sea: 'relámpago', tundra: 'frío' } as const;
/** Shielding Storm: los aliados a 10 pies de su aura, en Furia, resisten el mismo tipo de daño que él. */
export function auraTormenta(e: Estado, p: Personaje): ModActivo[] {
  for (const q of e.personajes) {
    if (q.id === p.id || !enFuria(q) || conArmaduraPesada(e, q.id) || !opcionElegida(q, /^shielding storm$/)) continue;
    const x = opcionElegida(q, ENTORNO);
    if (x && enPie(e, q) && aPies(e, q.id, p.id, 10)) return [{ objetivo: 'resistencia', texto: TIPO_TORMENTA[norm(x.nombre).match(ENTORNO)![1] as keyof typeof TIPO_TORMENTA], origen: `Shielding Storm (${q.nombre.trim().split(/\s+/)[0]})`, objetoId: 'aura:shielding-storm' }];
  }
  return [];
}
