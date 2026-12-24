// Lo que una dote de 2024 deja cambiar tras cada descanso largo: la habilidad con pericia (Echoing Soul, Zhentarim Tactics), el arma
// con maestría (Weapon Master) y las dos resistencias de Boon of Energy Resistance. Se elige con las mismas cartas, la misma acción
// y el mismo «una vez por descanso» que lo de las razas (elegirRaza.ts, que lo reparte). Lo elegido al crear vale hasta que se cambia.

import { ABREV_CAR, ARMAS, HABILIDADES, NOMBRE_HAB, OTRAS_ARMAS_MAESTRIA } from './catalogo';
import type { EleccionRaza, OpcionRaza } from './elegirRaza';
import { MAESTRIA_DE } from './maestrias';
import { norm } from './texto';
import type { Habilidad, HabilidadPj, Modificador } from './tipos';

const RESISTIBLES = ['ácido', 'frío', 'fuego', 'relámpago', 'necrótico', 'veneno', 'psíquico', 'radiante', 'trueno'];
const mayuscula = (s: string) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1);

interface Def { nombre: RegExp; titulo: string; cuantas: number; opciones: OpcionRaza[]; /** Qué modificador guarda lo elegido al crear. */ objetivo?: Modificador['objetivo']; aTexto?: (nombre: string) => string; deTexto?: (texto: string) => string; /** Se elige al lanzar el conjuro, no tras un descanso: se cambia cuando se quiera. */ alLanzar?: true }

const PERICIA: Omit<Def, 'nombre'> = {
  titulo: 'Tu habilidad con pericia hasta el próximo descanso largo', cuantas: 1, objetivo: 'pericia',
  opciones: HABILIDADES.map(([, nombre, car]) => ({ nombre, texto: ABREV_CAR[car] })),
  aTexto: (n) => HABILIDADES.find(([, nombre]) => nombre === n)![0], deTexto: (t) => NOMBRE_HAB[t as Habilidad],
};
const DEFS: Def[] = [
  { nombre: /^(?:echoing soul|zhentarim tactics)$/, ...PERICIA },
  {
    nombre: /^weapon master$/, titulo: 'El arma cuya maestría usas hasta el próximo descanso largo', cuantas: 1,
    opciones: [
      ...ARMAS.filter((a) => MAESTRIA_DE[a.ingles]).map((a) => ({ nombre: a.ingles, texto: `${a.nombre}: ${MAESTRIA_DE[a.ingles]}`, grupo: a.tipoArma === 'marcial' ? 'Marciales' : 'Sencillas' })),
      ...OTRAS_ARMAS_MAESTRIA.filter((n) => MAESTRIA_DE[n]).map((n) => ({ nombre: n, texto: MAESTRIA_DE[n], grupo: 'Marciales' })),
    ].sort((a, b) => a.nombre.localeCompare(b.nombre, 'en')),
  },
  {
    nombre: /^boon of energy resistance$/, titulo: 'Tus dos resistencias hasta el próximo descanso largo', cuantas: 2, objetivo: 'resistencia',
    opciones: RESISTIBLES.map((t) => ({ nombre: mayuscula(t), texto: '' })), aTexto: (n) => n.toLocaleLowerCase('es'), deTexto: mayuscula,
  },
  // «When you cast the Find Familiar spell, choose…»: vale para el próximo familiar (companeros.ts)
  { nombre: /^elemental familiar$/, titulo: 'La energía de tu próximo familiar', cuantas: 1, alLanzar: true, opciones: ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'].map((t) => ({ nombre: mayuscula(t), texto: 'Resistencia y estallido' })) },
  { nombre: /^otherworldly familiar$/, titulo: 'La resistencia de tu próximo familiar', cuantas: 1, alLanzar: true, opciones: ['necrótico', 'veneno', 'psíquico', 'radiante', 'trueno'].map((t) => ({ nombre: mayuscula(t), texto: '' })) },
];

// Weapon Master también existe en 2014 y allí no elige maestría: la edición, por su ficha del compendio
const defDe = (h: Pick<HabilidadPj, 'tipo' | 'nombre' | 'compendioId'>): Def | undefined => {
  const d = h.tipo === 'dote' ? DEFS.find((x) => x.nombre.test(norm(h.nombre))) : undefined;
  return d && (norm(h.nombre) !== 'weapon master' || /-2024$/.test(h.compendioId ?? '')) ? d : undefined;
};
const guardadas = (h: Pick<HabilidadPj, 'opcionElegida'>, d: Def) => (h.opcionElegida ?? '').split(', ').filter((x) => d.opciones.some((o) => o.nombre === x));

/** Lo que esa dote deja elegir ahora, con lo elegido (si no lo ha cambiado, lo del creador). */
export function eleccionesDeDote(h: HabilidadPj): EleccionRaza[] {
  const d = defDe(h);
  if (!d) return [];
  const suyas = guardadas(h, d);
  const deAntes = suyas.length || !d.deTexto ? suyas : (h.modificadores ?? []).filter((m) => m.objetivo === d.objetivo && m.texto).map((m) => d.deTexto!(m.texto!)).filter((n) => d.opciones.some((o) => o.nombre === n));
  return [{ titulo: d.titulo, cuantas: d.cuantas, opciones: d.opciones, elegidas: deAntes.slice(0, d.cuantas) }];
}

/** ¿Se vuelve a elegir tras cada descanso largo? */
export const esDoteDelDescanso = (h: HabilidadPj): boolean => { const d = defDe(h); return !!d && !d.alLanzar; };
/** Las resistencias que Elemental Familiar y Otherworldly Familiar dan al familiar que se invoque ahora. */
export const resistenciasDeFamiliar = (habs: readonly HabilidadPj[] = []): string[] => habs.flatMap((h) => { const d = defDe(h); return d?.alLanzar ? guardadas(h, d).map((n) => n.toLocaleLowerCase('es')) : []; });

/** Lo que cambia en la hoja lo elegido. La maestría la lee maestrias.ts. */
export function modsElegidosDote(h: HabilidadPj): Modificador[] {
  const d = h.opcionElegida ? defDe(h) : undefined;
  return d?.objetivo ? guardadas(h, d).map((n) => ({ objetivo: d.objetivo!, texto: d.aTexto!(n) })) : [];
}

/** ¿Ha elegido otra y lo del creador ya no cuenta? */
export function sustituidoEnDote(h: HabilidadPj, m: Modificador): boolean {
  const d = h.opcionElegida ? defDe(h) : undefined;
  return !!d && !!guardadas(h, d).length && (m.objetivo === d.objetivo || (d.objetivo === 'pericia' && m.objetivo === 'nota' && /^pericia en una habilidad/i.test(m.texto ?? '')));
}
