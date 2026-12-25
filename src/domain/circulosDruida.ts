// Lo que otros círculos de druida hacen con un uso de Forma salvaje en vez de volverse una bestia: Forma estelar
// (Estrellas), Entidad simbiótica (Esporas), Ira del mar (Mar), Invocar espíritu de fuego salvaje, Ayuda de la tierra y
// Santuario de la naturaleza (Tierra 2024) y Compañero salvaje. Aquí, qué rasgo es cada uno, lo que cuesta, qué tiene
// activo y lo que gana mientras lo está; sus recetas (lo que se elige al usarlos) están en recetasCirculo.ts.
// Sin la hoja, para que la puedan leer la hoja, la economía y los conjuros de objeto sin dar vueltas. Puro.

import { nivelDruida } from './formaSalvaje';
import { norm } from './texto';
import { usoDe } from './usoTexto';
import type { EfectoTemporal, Estado, HabilidadPj, Personaje } from './tipos';

export type RasgoCirculo = 'estelar' | 'simbiotica' | 'halo' | 'esporas' | 'mar' | 'fuego' | 'tierra' | 'santuario' | 'companero';

const NOMBRES: [RegExp, RasgoCirculo][] = [
  [/^(starry form|forma estelar)$/, 'estelar'],
  [/^(symbiotic entity|entidad simbiotica)$/, 'simbiotica'],
  [/^(halo of spores|halo de esporas)$/, 'halo'],
  [/^(spreading spores|esporas extendidas)$/, 'esporas'],
  [/^(wrath of the sea|ira del mar)$/, 'mar'],
  [/^(summon wildfire spirit|invocar (al )?espiritu (del |de )?fuego salvaje)$/, 'fuego'],
  [/^(land.?s aid|ayuda de la tierra)$/, 'tierra'],
  [/^(nature.?s sanctuary|santuario de la naturaleza)$/, 'santuario'],
  [/^(wild companion|companero salvaje)$/, 'companero'],
];

/** Qué rasgo de círculo es, por su nombre. El Santuario de 2014 (Tierra, 14) es pasivo: solo cuenta el que gasta un uso. */
export function rasgoCirculo(h: Pick<HabilidadPj, 'nombre' | 'conjuro' | 'descripcion'>): RasgoCirculo | null {
  if (h.conjuro) return null;
  const n = norm(h.nombre).replace(/\s*\(.*\)$/, '');
  const r = NOMBRES.find(([re]) => re.test(n))?.[1] ?? null;
  return r === 'santuario' && !/wild shape|forma salvaje/i.test(h.descripcion ?? '') ? null : r;
}

/** Los que se pagan con un uso de Forma salvaje (el Halo y las Esporas extendidas, no). */
export const pagaUsoForma = (r: RasgoCirculo | null) => !!r && r !== 'halo' && r !== 'esporas';

const COSTE: Record<RasgoCirculo, string> = {
  estelar: 'Acción adicional', mar: 'Acción adicional', esporas: 'Acción adicional', halo: 'Reacción',
  simbiotica: 'Acción', fuego: 'Acción', tierra: 'Acción', santuario: 'Acción', companero: 'Acción',
};

/**
 * Va dentro de la acción de Atacar, en lugar de uno de sus ataques: el aliento del dracónido (2024 y Fizban), el del monje
 * del dragón ascendente y Commander's Strike (que en 2014 gasta además la adicional), y tirar ácido, aceite o una red en 2024 (consumibles.ts).
 */
export const sustituyeAtaque = (h: Partial<Pick<HabilidadPj, 'conjuro' | 'descripcion' | 'coste'>> | undefined): boolean =>
  !!h && (h.coste === 'Un ataque' && !!h.conjuro?.equipo || !h.conjuro && /replace one of (?:your|the) attacks with an exhalation|(?:replace|forgo) one of your attacks (?:to|and use a bonus action to) direct one of your companions/i.test(h.descripcion ?? ''));

/** Lo que cuesta un rasgo: lo de su ficha o, si es de un círculo y no lo trae (el compendio no lo da), lo de su regla; y si no, lo que diga su texto. */
export function costeDeRasgo(h: Pick<HabilidadPj, 'coste'> & Partial<Pick<HabilidadPj, 'nombre' | 'conjuro' | 'descripcion'>> | undefined): string | undefined {
  if (!h || h.coste || !h.nombre) return h?.coste;
  const r = rasgoCirculo({ ...h, nombre: h.nombre });
  return r ? COSTE[r] : usoDe(h)?.coste ?? (sustituyeAtaque(h) ? 'Un ataque' : undefined);
}

// ── Lo que tiene activo ───────────────────────────────────────────────

export type Constelacion = 'arquero' | 'caliz' | 'dragon';
export const EFECTO_ESTELAR: Record<Constelacion, string> = { arquero: 'Forma estelar: Arquero', caliz: 'Forma estelar: Cáliz', dragon: 'Forma estelar: Dragón' };
export const EFECTO_SIMBIOTICA = 'Entidad simbiótica';
export const EFECTO_MAR = 'Ira del mar';
export const EFECTO_ESPORAS = 'Esporas extendidas';
export const EFECTO_FUEGO = 'Espíritu de fuego salvaje';
export const EFECTO_COMPANERO = 'Compañero salvaje';
export const EFECTO_SANTUARIO = 'Santuario de la naturaleza';

const efectoDe = (p: Pick<Personaje, 'efectos'>, nombre: string) => p.efectos?.find((x) => x.nombre === nombre);

/** La constelación que brilla en su Forma estelar, con su efecto; null si no está en ella. */
export function constelacionDe(p: Pick<Personaje, 'efectos'>): { id: Constelacion; efecto: EfectoTemporal } | null {
  for (const id of Object.keys(EFECTO_ESTELAR) as Constelacion[]) {
    const efecto = efectoDe(p, EFECTO_ESTELAR[id]);
    if (efecto) return { id, efecto };
  }
  return null;
}

/** El efecto activo de ese rasgo, para poder terminarlo. */
export function activoDe(p: Pick<Personaje, 'efectos'>, r: RasgoCirculo): EfectoTemporal | undefined {
  if (r === 'estelar') return constelacionDe(p)?.efecto;
  const nombre = { simbiotica: EFECTO_SIMBIOTICA, mar: EFECTO_MAR, esporas: EFECTO_ESPORAS, fuego: EFECTO_FUEGO, companero: EFECTO_COMPANERO, santuario: EFECTO_SANTUARIO, halo: '', tierra: '' }[r];
  return nombre ? efectoDe(p, nombre) : undefined;
}

/** [5e] Arquero y Cáliz: 1d8; desde el nivel 10 (Twinkling Constellations), 2d8. */
export const dadoEstelar = (p: Pick<Personaje, 'clases'>) => (nivelDruida(p) >= 10 ? '2d8' : '1d8');

/** Dragón: en sus pruebas de INT y SAB y en las salvaciones de concentración, un d20 de 9 o menos cuenta como 10. */
export const conDragon = (p: Pick<Personaje, 'efectos'>) => constelacionDe(p)?.id === 'dragon';

export const ID_FLECHA = 'circulo:flecha';

/**
 * Lo que puede lanzar mientras dura su forma, como los conjuros de un objeto: no se guarda en la ficha. La Flecha
 * luminosa del Arquero: ataque de conjuro a distancia, 60 pies, 1d8 + SAB radiante.
 */
export function conjurosDeCirculo(p: Partial<Pick<Personaje, 'efectos' | 'clases'>>): HabilidadPj[] {
  if (constelacionDe(p)?.id !== 'arquero') return [];
  return [{
    id: ID_FLECHA, nombre: 'Flecha luminosa', tipo: 'conjuro', coste: 'Acción adicional', origen: 'Starry Form', fuente: { tipo: 'subclase', nombre: 'Forma estelar' },
    descripcion: 'Lanzas una flecha de luz a una criatura a 60 pies: ataque de conjuro a distancia. Al activar la forma, la primera va incluida en la misma acción adicional; después, una por turno con la adicional.',
    mecanica: 'tirada',
    tiradas: [{ tipo: 'ataque', formula: '1d20', bonoConjuros: true }, { tipo: 'dano', formula: dadoEstelar({ clases: p.clases ?? [] }), etiqueta: 'radiante', modConjuros: true }],
    conjuro: { nivel: 0, tipo: 'dano', objetivos: { tipo: 'enemigo', base: 1 }, alcance: '60 pies', alcancePies: { tipo: 'distancia', pies: 60 }, innato: true, caracteristica: 'sab' },
  }];
}

/**
 * Después de cada cambio (acciones.ts): la Forma estelar y la Ira del mar acaban al quedar incapacitado (o a 0 PV), y la
 * Entidad simbiótica, al perder sus PV temporales o volver a usar Forma salvaje (con ella, las Esporas extendidas).
 */
export function sincronizarCirculos(antes: Estado, despues: Estado, incapacitado: (p: Personaje) => boolean): Estado {
  if (antes.personajes === despues.personajes) return despues;
  let cambia = false;
  const personajes = despues.personajes.map((p) => {
    if (!p.efectos?.length) return p;
    const caido = p.pvActual <= 0 || incapacitado(p);
    const previo = antes.personajes.find((x) => x.id === p.id);
    const seTransforma = !!p.forma && !previo?.forma;
    const sinSimbiosis = !efectoDe(p, EFECTO_SIMBIOTICA) || !(p.pvTemporales ?? 0) || seTransforma;
    const acaba = (n: string) => (caido && (n === EFECTO_MAR || n === EFECTO_SANTUARIO || Object.values(EFECTO_ESTELAR).includes(n)))
      || (sinSimbiosis && (n === EFECTO_SIMBIOTICA || n === EFECTO_ESPORAS));
    const efectos = p.efectos.filter((x) => !acaba(x.nombre));
    if (efectos.length === p.efectos.length) return p;
    cambia = true;
    return { ...p, efectos };
  });
  return cambia ? { ...despues, personajes } : despues;
}
