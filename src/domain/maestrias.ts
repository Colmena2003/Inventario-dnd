// [5.5e/2024] Maestría con armas (Weapon Mastery, C-3). Bárbaro, Guerrero, Paladín, Explorador y Pícaro eligen tipos de
// arma (menú de cartas al crear y al subir de nivel: la elección «Weapon Mastery», scripts/5etools/maestrias.ts) y con
// esos tipos usan su propiedad de maestría. Cada tipo elegido es un rasgo de la ficha con `compendioId`
// «maestria:<arma>». Qué tipo de arma es un objeto: su `armaBase` o, si no la tiene, su nombre («Longsword +1»).

import { tacticaPuesta } from './pasivas';
import { ARMAS } from './catalogo';
import type { EleccionClase, EntradaClase, OpcionClase } from './compendio';
import type { EfectoAtaque, HabilidadPj, Objeto, Personaje } from './tipos';

export const PREFIJO_MAESTRIA = 'maestria:';

const clave = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** El `compendioId` del rasgo de una maestría elegida, o undefined si la opción no es una maestría. */
export const idMaestria = (o: Pick<OpcionClase, 'arma'>): string | undefined => (o.arma ? `${PREFIJO_MAESTRIA}${clave(o.arma)}` : undefined);

/** Las 8 propiedades de maestría del PHB 2024. */
export const PROPIEDADES_MAESTRIA = ['Cleave', 'Graze', 'Nick', 'Push', 'Sap', 'Slow', 'Topple', 'Vex'] as const;
export type PropiedadMaestria = (typeof PROPIEDADES_MAESTRIA)[number];

/** [2024] La maestría de cada arma del manual (la tabla de armas del PHB; las de fuego, del DMG). */
const ARMAS_DE: Record<PropiedadMaestria, string[]> = {
  Cleave: ['Greataxe', 'Halberd'],
  Graze: ['Glaive', 'Greatsword'],
  Nick: ['Dagger', 'Light Hammer', 'Scimitar', 'Sickle'],
  Push: ['Greatclub', 'Heavy Crossbow', 'Pike', 'Warhammer'],
  Sap: ['Flail', 'Longsword', 'Mace', 'Morningstar', 'Spear', 'War Pick'],
  Slow: ['Club', 'Javelin', 'Light Crossbow', 'Longbow', 'Musket', 'Sling', 'Whip'],
  Topple: ['Battleaxe', 'Lance', 'Maul', 'Quarterstaff', 'Trident'],
  Vex: ['Blowgun', 'Dart', 'Hand Crossbow', 'Handaxe', 'Pistol', 'Rapier', 'Shortbow', 'Shortsword'],
};
export const MAESTRIA_DE: Record<string, PropiedadMaestria> = Object.fromEntries(PROPIEDADES_MAESTRIA.flatMap((k) => ARMAS_DE[k].map((n) => [n, k])));

/**
 * Los tipos de arma (como clave) cuya maestría puede usar el personaje, con su propiedad (sale del nombre del rasgo:
 * «Longsword (Sap)»).
 */
export function maestriasDe(p: Pick<Personaje, 'habilidades'>): Map<string, PropiedadMaestria> {
  const r = new Map<string, PropiedadMaestria>();
  for (const h of (p.habilidades ?? []) as HabilidadPj[]) {
    // [2024] La dote Weapon Master guarda la suya, que cambia tras cada descanso largo (elegirDote.ts)
    if (h.tipo === 'dote' && h.compendioId === 'dote:weapon-master-2024' && h.opcionElegida && MAESTRIA_DE[h.opcionElegida]) r.set(clave(h.opcionElegida), MAESTRIA_DE[h.opcionElegida]);
    if (!h.compendioId?.startsWith(PREFIJO_MAESTRIA)) continue;
    const prop = /\(([A-Za-z]+)\)\s*$/.exec(h.nombre)?.[1];
    if (prop && (PROPIEDADES_MAESTRIA as readonly string[]).includes(prop)) r.set(h.compendioId.slice(PREFIJO_MAESTRIA.length), prop as PropiedadMaestria);
  }
  return r;
}

/**
 * La clave del tipo de arma de un objeto entre los tipos que se le pasan: el que diga `armaBase` o, si no, el más
 * largo con el que empiece su nombre, en inglés o en español del manual («Light Crossbow +1» es «light-crossbow», no
 * «light-hammer»; «Espada larga» es «longsword»). null si no es ninguno.
 */
export function tipoDeArma(o: Pick<Objeto, 'nombre' | 'armaBase'>, tipos: Iterable<string>): string | null {
  const lista = [...tipos];
  if (o.armaBase) return lista.includes(clave(o.armaBase)) ? clave(o.armaBase) : null;
  const nombre = clave(o.nombre);
  const empieza = (k: string) => nombre === k || nombre.startsWith(`${k}-`);
  const porIngles = lista.filter(empieza).sort((a, b) => b.length - a.length)[0];
  if (porIngles) return porIngles;
  // Con el nombre en español del manual («Espada larga +1»), el más largo que encaje
  const es = ARMAS.filter((a) => empieza(clave(a.nombre))).sort((a, b) => b.nombre.length - a.nombre.length)[0];
  return es && lista.includes(clave(es.ingles)) ? clave(es.ingles) : null;
}

/** La propiedad de maestría que el personaje puede usar con este objeto, o null. */
export function maestriaDeArma(p: Pick<Personaje, 'habilidades'> & Partial<Pick<Personaje, 'pasivas'>>, o: Pick<Objeto, 'nombre' | 'armaBase'>): PropiedadMaestria | null {
  const m = maestriasDe(p);
  const t = m.size ? tipoDeArma(o, m.keys()) : null;
  return t ? tacticaPuesta(p) ?? m.get(t)! : null;
}

/**
 * El efecto de una maestría en la tarjeta del ataque (efectosAtaque.ts), con lo que se puede calcular ya: la CD de
 * Topple (8 + el modificador del ataque + competencia) y el daño de Graze (el modificador del ataque, del tipo del
 * arma). Push lleva su empuje (empuje.ts: la Mesa enseña adónde y el Máster lo aplica); el segundo golpe de Cleave lo ofrece la Mesa
 * (otroAtaque.ts).
 */
export function efectoMaestria(prop: PropiedadMaestria, c: { mod: number; competencia: number; tipoDano?: string }): EfectoAtaque | null {
  const base = { id: `maestria-${prop.toLowerCase()}`, nombre: `Maestría: ${prop}` };
  switch (prop) {
    case 'Topple':
      return { ...base, disparo: 'impacto', tipo: 'salvacion', condicion: 'Derribado',
        descripcion: 'Si quieres, la criatura hace una salvación de Constitución; si la falla, queda derribada.',
        salvacion: { car: 'con', cd: 8 + c.mod + c.competencia, alFallar: 'queda derribada' } };
    case 'Graze':
      // El daño es solo el modificador: con 0 o menos no hace nada
      return c.mod > 0 ? { ...base, disparo: 'fallo', tipo: 'dano', formula: String(c.mod), ...(c.tipoDano ? { etiqueta: c.tipoDano } : {}),
        descripcion: `Si fallas, le haces igualmente ${c.mod} de daño (tu modificador del ataque), del tipo del arma.` } : null;
    case 'Vex':
      return { ...base, disparo: 'dano', tipo: 'otro', descripcion: 'Si le haces daño, tienes ventaja en tu siguiente tirada de ataque contra ella antes del final de tu próximo turno.' };
    case 'Sap':
      return { ...base, disparo: 'impacto', tipo: 'otro', descripcion: 'Tiene desventaja en su siguiente tirada de ataque antes del principio de tu próximo turno.' };
    case 'Slow':
      return { ...base, disparo: 'dano', tipo: 'otro', descripcion: 'Si le haces daño, puedes bajar su velocidad 10 pies hasta el principio de tu próximo turno (aunque la golpeen más armas con Slow, no baja más de 10).' };
    case 'Push':
      return { ...base, disparo: 'impacto', tipo: 'otro', descripcion: 'Si es Grande o más pequeña, puedes empujarla hasta 10 pies en línea recta, alejándola de ti.', empuje: { pies: 10, tamanoMax: 'grande' } };
    case 'Cleave':
      return { ...base, disparo: 'impacto', tipo: 'otro', descripcion: 'Una vez por turno: puedes hacer otro ataque cuerpo a cuerpo con esta arma a una segunda criatura a 5 pies de la primera y a tu alcance. Si impacta, le haces el daño del arma sin sumar tu modificador (salvo que sea negativo).' };
    case 'Nick':
      return { ...base, disparo: 'ataque', tipo: 'otro', descripcion: 'El ataque extra de la propiedad Ligera puedes hacerlo dentro de la acción de Atacar en vez de como acción adicional, una vez por turno.' };
  }
}

/** Las clases que cambian una sola maestría tras un descanso largo; las demás (paladín, explorador, pícaro), todas. */
const CAMBIAN_UNA = new Set(['clase:barbarian-2024', 'clase:fighter-2024']);

/**
 * Para cambiar de arma una maestría tras un descanso largo: las opciones de todas sus clases con maestría (sin
 * repetir) y cuántas puede cambiar cada vez («una» si todas sus clases son bárbaro o guerrero). null si no tiene.
 */
export function cambioDeMaestrias(clases: (EntradaClase | undefined)[]): { eleccion: EleccionClase; cambia: 'una' | 'todas' } | null {
  const con = clases.filter((c): c is EntradaClase => !!c?.elecciones?.some((e) => e.tipo.includes('maestria')));
  if (!con.length) return null;
  const vistas = new Set<string>();
  const opciones = con.flatMap((c) => c.elecciones!.find((e) => e.tipo.includes('maestria'))!.opciones ?? [])
    .filter((o) => !vistas.has(o.nombre) && !!vistas.add(o.nombre)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'en'));
  return {
    eleccion: { nombre: 'Weapon Mastery', tipo: ['maestria'], porNivel: {}, opciones },
    cambia: con.every((c) => CAMBIAN_UNA.has(c.id)) ? 'una' : 'todas',
  };
}

/** El rasgo de maestría con otra arma: el mismo rasgo (mismo id y sitio en la ficha) con el nombre, texto e id nuevos. */
export function cambiarMaestria(h: HabilidadPj, o: OpcionClase): HabilidadPj {
  const id = idMaestria(o);
  if (!id || !h.compendioId?.startsWith(PREFIJO_MAESTRIA)) throw new Error('Eso no es una maestría con armas');
  return { ...h, nombre: o.nombre.slice(0, 80), descripcion: o.descripcion.slice(0, 4000), compendioId: id };
}
