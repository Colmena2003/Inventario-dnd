// Condiciones de D&D y niveles de agotamiento, con lo que hacen en cada edición (ediciones.ts). Cada
// condición trae su texto para la ficha y la parte que se puede calcular (desventajas, velocidad 0…), que
// aplica hoja.ts. Lo que depende de la situación (quién te ataca, a quién ves) solo se explica en el texto.
// Los textos resumen las reglas con palabras propias; no copian el manual.

import type { Edicion } from './ediciones';
import type { Estado, Personaje } from './tipos';
import { norm } from './texto';

export const AGOTAMIENTO_MAX = 6;

export type IdCondicion =
  | 'agarrado' | 'apresado' | 'asustado' | 'aturdido' | 'cegado' | 'derribado' | 'ensordecido' | 'envenenado'
  | 'hechizado' | 'incapacitado' | 'inconsciente' | 'invisible' | 'paralizado' | 'petrificado';

/** Lo que una condición cambia en la hoja de quien la sufre. */
interface Mecanica {
  desvAtaques?: boolean;
  ventAtaques?: boolean;
  desvPruebas?: boolean;
  desvSalvDes?: boolean;
  /** Falla sin tirar las salvaciones de FUE y DES. */
  fallaFueDes?: boolean;
  velocidadCero?: boolean;
  desvIniciativa?: boolean;
  ventIniciativa?: boolean;
  /** Además está incapacitado (en 2024, eso da desventaja en la iniciativa). */
  incapacitado?: boolean;
  /** Además cae derribado (desventaja en sus ataques). */
  derribado?: boolean;
  resistenciaTodo?: boolean;
  /** Condiciones a las que le hace inmune (Petrificado: Envenenado). */
  inmuneCondiciones?: IdCondicion[];
  /** Tipos de daño a los que le hace inmune (Petrificado de 2014: veneno). */
  inmuneDano?: string[];
}

type Regla = { texto: string[]; mecanica: Mecanica };

interface DefCondicion {
  id: IdCondicion;
  nombre: string;
  /** Si una edición no aparece, usa la de 2014. */
  reglas: { '2014': Regla; '2024'?: Regla };
}

const ATAQUES_CONTRA = 'Los ataques contra ti tienen ventaja.';
const CRITICO_CERCA = 'Los ataques contra ti tienen ventaja y, a 5 pies, todo impacto es crítico.';
const FALLA_FUE_DES = 'Fallas sin tirar las salvaciones de FUE y DES.';

export const DEF_CONDICIONES: DefCondicion[] = [
  {
    id: 'agarrado', nombre: 'Agarrado',
    reglas: {
      '2014': { texto: ['Tu velocidad es 0 y nada la aumenta.', 'Se acaba si quien te agarra queda incapacitado o algo os separa.'], mecanica: { velocidadCero: true } },
      '2024': {
        texto: ['Tu velocidad es 0 y nada la aumenta.', 'Desventaja en los ataques contra cualquiera que no sea quien te agarra.', 'Quien te agarra puede arrastrarte: cada pie que se mueve le cuesta uno más.'],
        mecanica: { velocidadCero: true },
      },
    },
  },
  {
    id: 'apresado', nombre: 'Apresado',
    reglas: {
      '2014': { texto: ['Tu velocidad es 0.', 'Desventaja en tus ataques y en las salvaciones de DES.', ATAQUES_CONTRA], mecanica: { velocidadCero: true, desvAtaques: true, desvSalvDes: true } },
    },
  },
  {
    id: 'asustado', nombre: 'Asustado',
    reglas: {
      '2014': {
        texto: ['Desventaja en pruebas de característica y ataques mientras veas la fuente de tu miedo.', 'No puedes acercarte a ella por voluntad propia.'],
        mecanica: { desvPruebas: true, desvAtaques: true },
      },
    },
  },
  {
    id: 'aturdido', nombre: 'Aturdido',
    reglas: {
      '2014': { texto: ['Incapacitado: sin acciones ni reacciones.', 'No puedes moverte y apenas hablas.', FALLA_FUE_DES, ATAQUES_CONTRA], mecanica: { incapacitado: true, velocidadCero: true, fallaFueDes: true } },
      '2024': { texto: ['Incapacitado: sin acciones, acciones adicionales ni reacciones, y pierdes la concentración.', FALLA_FUE_DES, ATAQUES_CONTRA], mecanica: { incapacitado: true, fallaFueDes: true } },
    },
  },
  {
    id: 'cegado', nombre: 'Cegado',
    reglas: {
      '2014': { texto: ['No ves: fallas las pruebas que dependen de la vista.', 'Desventaja en tus ataques.', ATAQUES_CONTRA], mecanica: { desvAtaques: true } },
    },
  },
  {
    id: 'derribado', nombre: 'Derribado',
    reglas: {
      '2014': {
        texto: ['Solo te mueves arrastrándote (cada pie cuesta uno más); levantarte gasta la mitad de tu velocidad.', 'Desventaja en tus ataques.', 'Los ataques contra ti a 5 pies tienen ventaja; desde más lejos, desventaja.'],
        mecanica: { desvAtaques: true },
      },
    },
  },
  {
    id: 'ensordecido', nombre: 'Ensordecido',
    reglas: { '2014': { texto: ['No oyes: fallas las pruebas que dependen del oído.'], mecanica: {} } },
  },
  {
    id: 'envenenado', nombre: 'Envenenado',
    reglas: { '2014': { texto: ['Desventaja en tus ataques y en las pruebas de característica.'], mecanica: { desvAtaques: true, desvPruebas: true } } },
  },
  {
    id: 'hechizado', nombre: 'Hechizado',
    reglas: {
      '2014': {
        texto: ['No puedes atacar a quien te hechiza ni hacerle objetivo de efectos dañinos.', 'Quien te hechiza tiene ventaja en sus pruebas sociales contigo.'],
        mecanica: {},
      },
    },
  },
  {
    id: 'incapacitado', nombre: 'Incapacitado',
    reglas: {
      '2014': { texto: ['No puedes llevar a cabo acciones ni reacciones.'], mecanica: { incapacitado: true } },
      '2024': { texto: ['Sin acciones, acciones adicionales ni reacciones.', 'Pierdes la concentración y no puedes hablar.', 'Desventaja en la iniciativa.'], mecanica: { incapacitado: true } },
    },
  },
  {
    id: 'inconsciente', nombre: 'Inconsciente',
    reglas: {
      '2014': {
        texto: ['Incapacitado, sin moverte ni hablar y sin enterarte de lo que pasa.', 'Sueltas lo que lleves y caes derribado.', FALLA_FUE_DES, CRITICO_CERCA],
        mecanica: { incapacitado: true, velocidadCero: true, fallaFueDes: true, derribado: true },
      },
      '2024': {
        texto: ['Incapacitado y derribado; sueltas lo que lleves y no te enteras de lo que pasa.', 'Tu velocidad es 0.', FALLA_FUE_DES, CRITICO_CERCA],
        mecanica: { incapacitado: true, velocidadCero: true, fallaFueDes: true, derribado: true },
      },
    },
  },
  {
    id: 'invisible', nombre: 'Invisible',
    reglas: {
      '2014': { texto: ['Nadie te ve sin magia o un sentido especial; para esconderte cuentas como muy oscurecido.', 'Ventaja en tus ataques; los ataques contra ti tienen desventaja.'], mecanica: { ventAtaques: true } },
      '2024': {
        texto: ['Ventaja en la iniciativa.', 'Lo que necesita verte no te afecta si no te ven.', 'Ventaja en tus ataques y desventaja en los ataques contra ti, salvo que te vean.'],
        mecanica: { ventAtaques: true, ventIniciativa: true },
      },
    },
  },
  {
    id: 'paralizado', nombre: 'Paralizado',
    reglas: {
      '2014': { texto: ['Incapacitado: no puedes moverte ni hablar.', FALLA_FUE_DES, CRITICO_CERCA], mecanica: { incapacitado: true, velocidadCero: true, fallaFueDes: true } },
      '2024': { texto: ['Incapacitado y con velocidad 0.', FALLA_FUE_DES, CRITICO_CERCA], mecanica: { incapacitado: true, velocidadCero: true, fallaFueDes: true } },
    },
  },
  {
    id: 'petrificado', nombre: 'Petrificado',
    reglas: {
      // [5e] 2014: «immune to poison and disease» (se lee como el daño de veneno y la condición Envenenado)
      '2014': {
        texto: ['Te conviertes en piedra con lo que llevas: incapacitado, sin moverte ni hablar.', FALLA_FUE_DES, ATAQUES_CONTRA, 'Resistencia a todo el daño e inmunidad al veneno.'],
        mecanica: { incapacitado: true, velocidadCero: true, fallaFueDes: true, resistenciaTodo: true, inmuneCondiciones: ['envenenado'], inmuneDano: ['veneno'] },
      },
      // [5.5e] 2024: inmunidad solo a la condición Envenenado; el daño de veneno lo cubre la resistencia a todo
      '2024': {
        texto: ['Te conviertes en piedra con lo que llevas: incapacitado y con velocidad 0, que no puede aumentar.', FALLA_FUE_DES, ATAQUES_CONTRA, 'Resistencia a todo el daño e inmunidad a la condición Envenenado.'],
        mecanica: { incapacitado: true, velocidadCero: true, fallaFueDes: true, resistenciaTodo: true, inmuneCondiciones: ['envenenado'] },
      },
    },
  },
];

export const IDS_CONDICION = DEF_CONDICIONES.map((c) => c.id);


/** Nombres con los que también se escriben a mano. */
const ALIAS: Record<string, IdCondicion> = { restringido: 'apresado', neutralizado: 'apresado', hechizada: 'hechizado' };

/** La condición de D&D que nombra un texto («Envenenado», «envenenada»), o null si es otra cosa. */
export function condicionDe(texto: string): IdCondicion | null {
  const t = norm(texto);
  if (ALIAS[t]) return ALIAS[t];
  return DEF_CONDICIONES.find((c) => t === c.id || (t.length > 4 && t.slice(0, -1) === c.id.slice(0, -1)))?.id ?? null;
}

export const defCondicion = (id: IdCondicion) => DEF_CONDICIONES.find((c) => c.id === id)!;
export const reglaDe = (id: IdCondicion, ed: Edicion): Regla => { const d = defCondicion(id); return d.reglas[ed] ?? d.reglas['2014']; };

// ── Agotamiento ────────────────────────────────────────────────────

/** Lo que hace cada nivel en 2014: se acumulan (el 3 también tiene lo del 1 y el 2). */
const AGOTAMIENTO_2014 = [
  'Desventaja en las pruebas de característica',
  'Velocidad a la mitad',
  'Desventaja en ataques y salvaciones',
  'PV máximos a la mitad',
  'Velocidad 0',
  'Muerte',
];

export const nivelAgotamiento = (p: Pick<Personaje, 'agotamiento'>) => Math.max(0, Math.min(AGOTAMIENTO_MAX, Math.floor(p.agotamiento ?? 0)));

/** Qué supone un nivel de agotamiento, en frases cortas. */
export function textoAgotamiento(nivel: number, ed: Edicion): string[] {
  if (nivel <= 0) return [];
  if (nivel >= AGOTAMIENTO_MAX) return ['Muerte'];
  if (ed === '2014') return AGOTAMIENTO_2014.slice(0, nivel);
  return [`−${2 * nivel} a todas las pruebas d20 (características, ataques y salvaciones)`, `−${5 * nivel} pies de velocidad`];
}

export const REGLA_DESCANSO_AGOTAMIENTO: Record<Edicion, string> = {
  '2014': 'Un descanso largo con comida y bebida quita un nivel.',
  '2024': 'Un descanso largo quita un nivel.',
};

// ── Efectos en la hoja ─────────────────────────────────────────────

/** Lo que las condiciones y el agotamiento cambian en la hoja. Cada lista lleva el nombre de lo que lo causa. */
export interface EfectosCondiciones {
  /** Condiciones de D&D activas, sin las que no le afectan por inmunidad. */
  activas: IdCondicion[];
  /** Condiciones (o «agotamiento») que tiene pero no le afectan. */
  inmunes: string[];
  agotamiento: number;
  desvAtaques: string[];
  ventAtaques: string[];
  desvPruebas: string[];
  desvSalv: string[];
  desvSalvDes: string[];
  fallaFueDes: string[];
  velocidadCero: string[];
  velocidadMitad: string[];
  desvIniciativa: string[];
  ventIniciativa: string[];
  resistenciaTodo: string[];
  /** Tipos de daño a los que le hacen inmune sus condiciones, con la que lo causa. */
  inmuneDano: { tipo: string; origen: string }[];
  /** 2024: lo que resta el agotamiento a cada prueba d20 y a la velocidad. */
  penD20: number;
  penVelocidad: number;
  pvMitad: boolean;
  muerto: boolean;
}

/**
 * Lo que hacen las condiciones y el agotamiento de un personaje con las reglas de una edición. `inmunes`:
 * condiciones a las que es inmune (por objetos o efectos), que se ignoran.
 */
export function efectosCondiciones(p: Pick<Personaje, 'condiciones' | 'agotamiento'>, ed: Edicion, inmunes: string[] = []): EfectosCondiciones {
  const inmune = new Set(inmunes.map((x) => condicionDe(x) ?? norm(x)));
  const r: EfectosCondiciones = {
    activas: [], inmunes: [], agotamiento: 0, desvAtaques: [], ventAtaques: [], desvPruebas: [], desvSalv: [], desvSalvDes: [], fallaFueDes: [],
    velocidadCero: [], velocidadMitad: [], desvIniciativa: [], ventIniciativa: [], resistenciaTodo: [], inmuneDano: [], penD20: 0, penVelocidad: 0, pvMitad: false, muerto: false,
  };
  const ids = [...new Set(p.condiciones.map(condicionDe).filter((x): x is IdCondicion => !!x))];
  // Lo que unas condiciones hacen inmune a otras (Petrificado: Envenenado)
  for (const id of ids) if (!inmune.has(id)) for (const x of reglaDe(id, ed).mecanica.inmuneCondiciones ?? []) inmune.add(x);
  for (const id of ids) {
    if (inmune.has(id)) { r.inmunes.push(defCondicion(id).nombre); continue; }
    r.activas.push(id);
    const n = defCondicion(id).nombre;
    const m = reglaDe(id, ed).mecanica;
    if (m.desvAtaques) r.desvAtaques.push(n);
    if (m.derribado) r.desvAtaques.push(`${n} (derribado)`);
    if (m.ventAtaques) r.ventAtaques.push(n);
    if (m.desvPruebas) r.desvPruebas.push(n);
    if (m.desvSalvDes) r.desvSalvDes.push(n);
    if (m.fallaFueDes) r.fallaFueDes.push(n);
    if (m.velocidadCero) r.velocidadCero.push(n);
    if (m.ventIniciativa) r.ventIniciativa.push(n);
    if (m.desvIniciativa || (m.incapacitado && ed === '2024')) r.desvIniciativa.push(m.incapacitado && id !== 'incapacitado' ? `${n} (incapacitado)` : n);
    if (m.resistenciaTodo) r.resistenciaTodo.push(n);
    for (const tipo of m.inmuneDano ?? []) r.inmuneDano.push({ tipo, origen: n });
  }

  const nivel = nivelAgotamiento(p);
  if (nivel && inmune.has('agotamiento')) r.inmunes.push(`Agotamiento ${nivel}`);
  else if (nivel) {
    r.agotamiento = nivel;
    const n = `Agotamiento ${nivel}`;
    r.muerto = nivel >= AGOTAMIENTO_MAX;
    if (ed === '2014') {
      if (nivel >= 1) r.desvPruebas.push(n);
      if (nivel >= 2) r.velocidadMitad.push(n);
      if (nivel >= 3) { r.desvAtaques.push(n); r.desvSalv.push(n); }
      if (nivel >= 4) r.pvMitad = true;
      if (nivel >= 5) r.velocidadCero.push(n);
    } else {
      r.penD20 = 2 * nivel;
      r.penVelocidad = 5 * nivel;
    }
  }
  return r;
}

// ── Cambios ────────────────────────────────────────────────────────

/** Pone las condiciones y el nivel de agotamiento de un personaje (sin repetidas; agotamiento de 0 a 6). */
/**
 * [5e] Quien queda inconsciente cae derribado y sigue así al despertar: 2014 «falls prone»; 2024 «You have the
 * Incapacitated and Prone conditions […] When this condition ends, you remain Prone» (condiciones.json). Si en
 * `despues` aparece una condición que derriba y antes no estaba, añade Derribado (si no lo lleva ya).
 */
export function conDerribado(antes: readonly string[], despues: string[]): string[] {
  const derriba = (l: readonly string[]) => l.some((c) => { const id = condicionDe(c); return !!id && !!reglaDe(id, '2014').mecanica.derribado; });
  if (!derriba(despues) || derriba(antes) || despues.some((c) => condicionDe(c) === 'derribado')) return despues;
  return [...despues, 'Derribado'];
}

export function cambiarCondiciones<E extends Pick<Estado, 'personajes'>>(e: E, id: string, cambio: { condiciones?: string[]; agotamiento?: number }): E {
  if (!e.personajes.some((p) => p.id === id)) throw new Error('Ese personaje ya no existe');
  return {
    ...e,
    personajes: e.personajes.map((p) => {
      if (p.id !== id) return p;
      const sig = { ...p };
      if (cambio.condiciones) {
        const vistas = new Set<string>();
        sig.condiciones = conDerribado(p.condiciones, cambio.condiciones.map((c) => c.trim()).filter((c) => c && !vistas.has(norm(c)) && (vistas.add(norm(c)), true)));
      }
      if (cambio.agotamiento !== undefined) {
        const n = Math.max(0, Math.min(AGOTAMIENTO_MAX, Math.round(cambio.agotamiento)));
        if (n) sig.agotamiento = n; else delete sig.agotamiento;
      }
      return sig;
    }),
  };
}

/** Pone o quita una condición de D&D. */
export function alternarCondicion(p: Pick<Personaje, 'condiciones'>, id: IdCondicion): string[] {
  return p.condiciones.some((c) => condicionDe(c) === id) ? p.condiciones.filter((c) => condicionDe(c) !== id) : [...p.condiciones, id];
}

/** [5e] Un descanso largo quita un nivel de agotamiento (en las dos ediciones). */
export function descansarAgotamiento<E extends Pick<Estado, 'personajes'>>(e: E, ids: string[]): E {
  return { ...e, personajes: e.personajes.map((p) => (ids.includes(p.id) && p.agotamiento ? cambiarCondiciones({ personajes: [p] }, p.id, { agotamiento: p.agotamiento - 1 }).personajes[0] : p)) };
}

/** Antes de la versión 9 el agotamiento era un texto más entre las condiciones («Agotamiento 2»). */
export function separarAgotamiento(p: Personaje): Personaje {
  let nivel = p.agotamiento ?? 0;
  const condiciones = p.condiciones.filter((c) => {
    const m = /^agotamiento(?:\s*(?:nivel\s*)?(\d))?$/i.exec(c.trim());
    if (!m) return true;
    nivel = Math.max(nivel, Number(m[1] ?? 1));
    return false;
  });
  if (condiciones.length === p.condiciones.length) return p;
  return { ...p, condiciones, ...(nivel ? { agotamiento: Math.min(AGOTAMIENTO_MAX, nivel) } : {}) };
}

/** [5e] Con esas condiciones, ¿aún le vale haber Esquivado? Se pierde incapacitado o con velocidad 0. */
export const esquivaCon = (c: Pick<EfectosCondiciones, 'activas' | 'velocidadCero'>, ed: Edicion) =>
  !c.velocidadCero.length && !c.activas.some((x) => reglaDe(x, ed).mecanica.incapacitado);
