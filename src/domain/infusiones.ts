// [5e] Las infusiones del artífice de 2014 (TCE): «Whenever you finish a long rest, you can touch a nonmagical object and imbue it with
// one of your artificer infusions, turning it into a magic item». Aquí está qué objeto admite cada una, qué le pone y lo que se
// deshace al acabar: el objeto guarda cómo era (`infusion.antes`). Cada infusión, en un solo objeto; si se pasa del máximo de
// su nivel, acaba la más antigua. Homunculus Servant trae su compañero (companeros.ts): no va aquí.
//
// Replicate Magic Item (2014 y 2024) hace el objeto entero: cada plano de la ficha (planesArtifice.ts) crea el suyo, cuenta en el
// mismo máximo («If you try to exceed your maximum number of magic items for this feature, the oldest item vanishes») y al
// acabar desaparece. Puro.

import { hoja } from './hoja';
import { repararContenedores } from './contenedores';
import type { Edicion } from './ediciones';
import { cambiosObjeto, conCambiosObjeto, crearObjeto, juntarConSuPila } from './objetos';
import { maxSintonizados } from './pasivasNivel';
import { clasesDeRegla, nuevoId, sintonizadosDe } from './reglas';
import { norm, sinAcentos } from './texto';
import type { Estado, HabilidadObjeto, HabilidadPj, Modificador, Objeto, Personaje } from './tipos';

interface Datos { nivel: number; cd: number; dano: string }
interface Infusion {
  /** «una armadura o un escudo». */
  en: string;
  cabe: (o: Objeto) => boolean;
  pone: (d: Datos, o: Objeto) => Partial<Objeto>;
  sintonia?: true;
  /** Se elige un tipo de daño al infundirla. */
  eligeDano?: true;
}

/** [5e] Resistant Armor: «acid, cold, fire, force, lightning, necrotic, poison, psychic, radiant, or thunder». */
export const DANOS_INFUSION = ['ácido', 'frío', 'fuego', 'fuerza', 'relámpago', 'necrótico', 'veneno', 'psíquico', 'radiante', 'trueno'] as const;

const es = (o: Objeto, re: RegExp) => re.test(sinAcentos(`${o.nombre} ${o.armaBase ?? ''}`).toLowerCase());
const arma = (o: Objeto) => o.tipo === 'arma';
const armadura = (o: Objeto) => o.tipo === 'armadura' && (!o.ranuraEquipo || o.ranuraEquipo === 'armadura');
const escudo = (o: Objeto) => o.tipo === 'escudo';
const mejora = ({ nivel }: Datos) => (nivel >= 10 ? 2 : 1);
const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const poder = (id: string, nombre: string, coste: string, descripcion: string, mas: Partial<HabilidadObjeto> = {}): HabilidadObjeto =>
  ({ id: `inf-${id}`, nombre, tipo: 'otro', mecanica: 'texto', coste, descripcion, ...mas });
const cargas = (n: number, recarga: string) => ({ cargas: n, cargasMax: n, recarga });

const TABLA: Record<string, Infusion> = {
  'enhanced defense': { en: 'una armadura o un escudo', cabe: (o) => armadura(o) || escudo(o), pone: (d) => ({ bonoMagico: mejora(d) }) },
  'enhanced weapon': { en: 'un arma', cabe: arma, pone: (d) => ({ bonoMagico: mejora(d) }) },
  'enhanced arcane focus': {
    en: 'una vara, un bastón o una varita', sintonia: true, cabe: (o) => es(o, /\b(?:rod|staff|quarterstaff|wand|vara|baston|varita|cetro)\b/),
    pone: (d) => ({ modificadores: [{ objetivo: 'ataque:conjuro', valor: mejora(d) }, nota('Tus ataques de conjuro ignoran la cobertura media')] }),
  },
  'returning weapon': {
    en: 'un arma arrojadiza', cabe: (o) => arma(o) && !!o.propiedades?.includes('arrojadiza'),
    pone: (_d, o) => ({ bonoMagico: 1, otrasPropiedades: [...(o.otrasPropiedades ?? []), 'Vuelve a la mano al lanzarla'] }),
  },
  'repeating shot': {
    en: 'un arma de munición', sintonia: true, cabe: (o) => arma(o) && !!o.propiedades?.includes('municion'),
    pone: (_d, o) => ({ bonoMagico: 1, propiedades: o.propiedades!.filter((x) => x !== 'recarga'), otrasPropiedades: [...(o.otrasPropiedades ?? []), 'Crea su propia munición'] }),
  },
  'boots of the winding path': {
    en: 'unas botas', sintonia: true, cabe: (o) => o.ranuraEquipo === 'botas' || es(o, /\b(?:boots|botas)\b/),
    pone: () => ({ tipo: 'equipable', ranuraEquipo: 'botas', habilidades: [poder('winding-path', 'Boots of the Winding Path', 'Acción adicional', 'While wearing these boots, a creature can teleport up to 15 feet as a bonus action to an unoccupied space the creature can see. The creature must have occupied that space at some point during the current turn.')] }),
  },
  'helm of awareness': {
    en: 'un casco', sintonia: true, cabe: (o) => o.ranuraEquipo === 'cabeza' || es(o, /\b(?:helm|helmet|casco|yelmo)\b/),
    pone: () => ({ tipo: 'equipable', ranuraEquipo: 'cabeza', modificadores: [{ objetivo: 'ventaja', texto: 'Iniciativa', aplicaA: ['iniciativa'] }, nota('No te pueden sorprender, salvo que estés incapacitado')] }),
  },
  'spell-refueling ring': {
    en: 'un anillo', sintonia: true, cabe: (o) => o.ranuraEquipo === 'anillo' || es(o, /\b(?:ring|anillo)\b/),
    pone: () => ({ tipo: 'equipable', ranuraEquipo: 'anillo', habilidades: [poder('spell-refueling', 'Spell-Refueling Ring', 'Acción', "While wearing this ring, the creature can recover one expended spell slot as an action. The recovered slot can be of 3rd level or lower. Once used, the ring can't be used again until the next dawn.", { usos: 1, usosMax: 1, recarga: 'Al amanecer', recuperaEspacio: 3 })] }),
  },
  'radiant weapon': {
    en: 'un arma', sintonia: true, cabe: arma,
    pone: (d) => ({
      bonoMagico: 1, ...cargas(4, '1d4 al amanecer'), habilidades: [
        poder('radiant-blind', 'Radiant Weapon', 'Reacción', "As a reaction immediately after being hit by an attack, the wielder can expend 1 charge and cause the attacker to be blinded until the end of the attacker's next turn, unless the attacker succeeds on a Constitution saving throw against your spell save DC.",
          { mecanica: 'salvacion', salvacion: { car: 'con', cd: d.cd, exito: 'no le afecta', alFallar: 'queda cegado hasta el final de su siguiente turno' }, cargas: 1 }),
        poder('radiant-light', 'Radiant Weapon · luz', 'Acción adicional', 'While holding it, the wielder can take a bonus action to cause it to shed bright light in a 30-foot radius and dim light for an additional 30 feet. The wielder can extinguish the light as a bonus action.'),
      ],
    }),
  },
  'repulsion shield': {
    en: 'un escudo', sintonia: true, cabe: escudo,
    pone: () => ({ bonoMagico: 1, ...cargas(4, '1d4 al amanecer'), habilidades: [poder('repulsion', 'Repulsion Shield', 'Reacción', "While holding it, the wielder can use a reaction immediately after being hit by a melee attack to expend 1 of the shield's charges and push the attacker up to 15 feet away.", { cargas: 1 })] }),
  },
  'resistant armor': { en: 'una armadura', sintonia: true, eligeDano: true, cabe: armadura, pone: (d) => ({ modificadores: [{ objetivo: 'resistencia', texto: d.dano }] }) },
  'arcane propulsion armor': {
    en: 'una armadura', sintonia: true, cabe: armadura,
    pone: () => ({ modificadores: [{ objetivo: 'velocidad', valor: 5 }, nota('Guanteletes: armas mágicas cuerpo a cuerpo con las que eres competente, 1d8 de fuerza, arrojadizas (20/60 pies) y vuelven solas. No te la pueden quitar contra tu voluntad')] }),
  },
  'armor of magical strength': {
    en: 'una armadura', sintonia: true, cabe: armadura,
    pone: () => ({ ...cargas(6, '1d6 al amanecer'), habilidades: [
      poder('strength', 'Armor of Magical Strength', 'Sin acción', 'When the wearer makes a Strength check or a Strength saving throw, it can expend 1 charge to add a bonus to the roll equal to its Intelligence modifier.', { cargas: 1 }),
      poder('strength-prone', 'Armor of Magical Strength · no caer', 'Reacción', 'If the creature would be knocked prone, it can use its reaction to expend 1 charge to avoid being knocked prone.', { cargas: 1 }),
    ] }),
  },
  'mind sharpener': {
    en: 'una armadura o una túnica', cabe: (o) => armadura(o) || es(o, /\b(?:robes?|tunica|toga)\b/),
    pone: () => ({ ...cargas(4, '1d4 al amanecer'), habilidades: [poder('mind', 'Mind Sharpener', 'Reacción', "When the wearer fails a Constitution saving throw to maintain concentration on a spell, the wearer can use its reaction to expend 1 of the item's charges to succeed instead.", { cargas: 1 })] }),
  },
};

const deNombre = (n: string) => norm(n).replace(/^(?:infusion|infusiones): /, '');
/** La infusión de ese rasgo de la ficha; null si no es una de las que se ponen en un objeto. */
export const infusionDe = (h: Pick<HabilidadPj, 'nombre' | 'compendioId'>): Infusion | null =>
  (h.compendioId?.startsWith('opcion:') && h.compendioId.endsWith('-tce') ? TABLA[deNombre(h.nombre)] ?? null : null);

/** El objeto que hace ese plano (2024) o esa réplica (2014) de la ficha; null si no es uno. Los escribe planesArtifice.ts. */
export function planoDe(h: Pick<HabilidadPj, 'descripcion'>): { objeto: string; edicion: Edicion } | null {
  const m = /^(?:Infusión|(Plano) de objeto mágico) \(Replicate Magic Item\)\. Sabes (?:replicar|crear) (.+?): al terminar/.exec(h.descripcion ?? '');
  return m && { objeto: m[2], edicion: m[1] ? '2024' : '2014' };
}

const nivelArtifice = (p: Personaje) => clasesDeRegla(p).reduce((n, c) => (/^(?:artifice|artificer)$/.test(norm(c.clase)) ? n + c.nivel : n), 0);
/** [5e] Columna «Infused Items» de la tabla del artífice de 2014; en 2024, «Magic Items», con los mismos números. */
export function maxInfundidos(p: Personaje): number {
  const n = nivelArtifice(p);
  return n >= 18 ? 6 : n >= 14 ? 5 : n >= 10 ? 4 : n >= 6 ? 3 : n >= 2 ? 2 : 0;
}

/** Los objetos que tienen infusiones suyas, de la más antigua a la más nueva. */
export const infundidosDe = (e: Estado, pjId: string): Objeto[] =>
  e.objetos.filter((o) => o.infusion?.de === pjId).sort((a, b) => a.infusion!.fecha - b.infusion!.fecha);

/** «A nonmagical object»: nada que ya sea especial. */
const corriente = (o: Objeto) => o.rareza === 'común' && !o.infusion && !o.monedas && !o.acceso && !o.maldito && !o.requiereSintonizacion && !o.bonoMagico && !o.bonoAtaque && !o.bonoDano &&
  !o.cargasMax && !o.modificadores?.length && !o.habilidades?.length && !o.danosExtra?.length && !o.efectosAtaque?.length && !o.conjuros?.length && !o.contenedor;

/** Lo que puede infundir con ella: lo que lleva encima y lo del alijo. */
export function objetosParaInfundir(e: Estado, p: Personaje, h: HabilidadPj): Objeto[] {
  const inf = infusionDe(h);
  return inf ? e.objetos.filter((o) => (o.propietario.tipo === 'alijo' || (o.propietario.tipo === 'personaje' && o.propietario.id === p.id)) && corriente(o) && inf.cabe(o)) : [];
}

/** Las que acaban al poner esta: la misma en otro objeto y, si no cabe otra, la más antigua. */
export function acabanAlInfundir(e: Estado, p: Personaje, h: HabilidadPj): Objeto[] {
  const suyas = infundidosDe(e, p.id), nombre = deNombre(h.nombre);
  const repetida = suyas.filter((o) => deNombre(o.infusion!.nombre) === nombre);
  const resto = suyas.filter((o) => !repetida.includes(o));
  return [...repetida, ...resto.slice(0, Math.max(0, resto.length + 1 - maxInfundidos(p)))];
}

/** Por qué no se puede (null: se puede). Un jugador no toca lo que lleva otro: su infusión la acaba quien lo lleva o el Máster. */
export function motivoInfundir(e: Estado, p: Personaje, h: HabilidadPj | undefined, objetoId: string, esDm: boolean, dano?: string): string | null {
  const inf = h && infusionDe(h);
  if (!inf) return 'Esa infusión ya no está en la ficha';
  if (!maxInfundidos(p)) return 'Las infusiones empiezan en el nivel 2 de artífice';
  if (!objetosParaInfundir(e, p, h).some((o) => o.id === objetoId)) return `Tiene que ser ${inf.en} sin magia, tuyo o del alijo`;
  if (inf.eligeDano && !(DANOS_INFUSION as readonly string[]).includes(dano ?? '')) return 'Elige el tipo de daño';
  return motivoAcabar(e, p, h, esDm);
}

function motivoAcabar(e: Estado, p: Personaje, h: HabilidadPj, esDm: boolean): string | null {
  const ajeno = !esDm && acabanAlInfundir(e, p, h).find((o) => o.propietario.tipo === 'personaje' && o.propietario.id !== p.id);
  return ajeno ? `Acabaría ${ajeno.nombre}, que lleva ${e.personajes.find((x) => x.id === (ajeno.propietario as { id: string }).id)?.nombre ?? 'otro'}: que te lo devuelva antes` : null;
}

/** Lo mismo para hacer el objeto de un plano. */
export function motivoCrear(e: Estado, p: Personaje, h: HabilidadPj | undefined, esDm: boolean): string | null {
  if (!h || !planoDe(h)) return 'Ese plano ya no está en la ficha';
  if (!maxInfundidos(p)) return 'Se hacen desde el nivel 2 de artífice';
  return motivoAcabar(e, p, h, esDm);
}

const datosDe = (e: Estado, p: Personaje, dano = ''): Datos => {
  const h = hoja(e, p);
  return { nivel: nivelArtifice(p), cd: h.conjurosPorCar?.int?.cd.total ?? 8 + h.competencia.total + h.mod.int, dano };
};

function infundido(o: Objeto, h: HabilidadPj, inf: Infusion, d: Datos, p: Personaje, fecha: number): Objeto {
  const con: Objeto = {
    ...o, ...inf.pone(d, o), nombre: `${o.nombre} (${h.nombre})`, ...(inf.sintonia ? { requiereSintonizacion: true } : {}),
    // Con el nombre cambiado, sigue siendo la misma arma
    ...(o.tipo === 'arma' && !o.armaBase ? { armaBase: o.nombre } : {}),
  };
  delete con.fichaId;
  return { ...con, infusion: { nombre: h.nombre, de: p.id, fecha, ...(d.dano ? { dano: d.dano } : {}), antes: cambiosObjeto(con, o) } };
}

/** El objeto como era. El nombre que le hayan puesto después se respeta. */
export function sinInfusion(o: Objeto): Objeto {
  if (!o.infusion) return o;
  const { antes, nombre } = o.infusion;
  const campos = { ...antes.campos };
  if (!o.nombre.endsWith(`(${nombre})`)) delete campos.nombre;
  // La biblioteca le ha abierto su ficha de objeto infundido: vuelve a la de antes
  const { fichaId: _f, infusion: _i, ...suyo } = o;
  const r = conCambiosObjeto(suyo, { campos, quitar: antes.quitar });
  delete r.infusion;
  return r;
}

/** Lo infundido vuelve a como era y lo creado desaparece: «its contents harmlessly appear in and around its space». */
const acabar = (e: Estado, ids: readonly string[]): Estado => (ids.length
  ? repararContenedores({ ...e, objetos: e.objetos.flatMap((o) => (!ids.includes(o.id) ? [o] : o.infusion?.creado ? [] : [sinInfusion(o)])) }) : e);
/** El que se apartó de una pila para infundirlo vuelve con los suyos. */
const apilar = (e: Estado, ids: readonly string[]): Estado => ids.reduce((x, id) => (x.objetos.some((o) => o.id === id) ? juntarConSuPila(x, id) : x), e);
export const quitarInfusion = (e: Estado, objetoId: string): Estado => apilar(acabar(e, [objetoId]), [objetoId]);

/** Infunde uno (de una pila se aparta una unidad) y acaba las que tocan. Si pide sintonía y le queda hueco, la coge ya. */
export function infundir(e: Estado, p: Personaje, h: HabilidadPj, objetoId: string, fecha: number, dano?: string): Estado {
  const inf = infusionDe(h)!;
  const acaban = acabanAlInfundir(e, p, h).map((o) => o.id);
  const r = acabar(e, acaban);
  const o = r.objetos.find((x) => x.id === objetoId)!;
  const suya = o.cantidad > 1 ? { ...o, id: nuevoId('o'), cantidad: 1, equipadoEn: null } : o;
  if (suya !== o) delete suya.posicion;
  let n = infundido(suya, h, inf, datosDe(r, p, inf.eligeDano ? dano : undefined), p, fecha);
  // [5e] «you can attune yourself to it the instant you infuse the item»
  if (inf.sintonia && n.propietario.tipo === 'personaje' && sintonizadosDe(r, p.id).length < maxSintonizados(r, p.id)) n = { ...n, sintonizado: true };
  return apilar({ ...r, objetos: suya === o ? r.objetos.map((x) => (x.id === o.id ? n : x)) : [...r.objetos.map((x) => (x.id === o.id ? { ...x, cantidad: x.cantidad - 1 } : x)), n] }, acaban);
}

/** Hace el objeto de un plano (`o`, del compendio y con su id) y acaba los que tocan. Si pide sintonía y le queda hueco, la coge ya. */
export function crearDePlano(e: Estado, p: Personaje, h: HabilidadPj, o: Objeto, fecha: number, actor: string): Estado {
  if (e.objetos.some((x) => x.id === o.id)) return e; // ya creado (la acción repetida)
  const acaban = acabanAlInfundir(e, p, h).map((x) => x.id);
  const r = crearObjeto(acabar(e, acaban), { ...o, propietario: { tipo: 'personaje', id: p.id }, infusion: { nombre: h.nombre, de: p.id, fecha, creado: true, antes: { campos: {} } } }, actor, o.id);
  const ya = o.requiereSintonizacion && sintonizadosDe(r, p.id).length < maxSintonizados(r, p.id);
  return apilar(ya ? { ...r, objetos: r.objetos.map((x) => (x.id === o.id ? { ...x, sintonizado: true } : x)) } : r, acaban);
}

/**
 * Al cambiar la ficha: acaban las que ya no conoce («The infusion also vanishes if you give up your knowledge of the infusion»)
 * y las demás suben con su nivel (+2 desde el 10). Solo las de lo que lleva él o el alijo: lo de otro no es suyo para tocarlo.
 */
export function infusionesAlDia(e: Estado, pjId: string): Estado {
  const p = e.personajes.find((x) => x.id === pjId);
  const suyas = infundidosDe(e, pjId).filter((o) => o.propietario.tipo === 'alijo' || (o.propietario.tipo === 'personaje' && o.propietario.id === pjId));
  if (!p || !suyas.length) return e;
  const suya = (o: Objeto) => p.habilidades?.find((x) => x.nombre === o.infusion!.nombre && (o.infusion!.creado ? planoDe(x) : infusionDe(x)));
  const d = datosDe(e, p), r = acabar(e, suyas.filter((o) => !suya(o)).map((o) => o.id));
  return {
    ...r,
    objetos: r.objetos.map((o) => {
      const h = suyas.includes(o) && !o.infusion!.creado && suya(o);
      if (!h) return o;
      const pone = infusionDe(h)!.pone({ ...d, dano: o.infusion!.dano ?? '' }, sinInfusion(o));
      // Solo la mejora con el nivel: lo demás puede llevar cargas gastadas o retoques a mano
      if (pone.bonoMagico && o.bonoMagico && pone.bonoMagico > o.bonoMagico) return { ...o, bonoMagico: pone.bonoMagico };
      const sube = pone.modificadores?.find((m) => m.objetivo === 'ataque:conjuro')?.valor;
      return sube && o.modificadores?.some((m) => m.objetivo === 'ataque:conjuro' && (m.valor ?? 0) < sube)
        ? { ...o, modificadores: o.modificadores.map((m) => (m.objetivo === 'ataque:conjuro' ? { ...m, valor: sube } : m)) } : o;
    }),
  };
}
