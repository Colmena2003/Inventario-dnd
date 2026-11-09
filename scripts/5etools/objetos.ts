// Objetos no mágicos de 5etools → entradas del compendio: armas, armaduras y escudos, y todo el equipo (aventurero,
// herramientas, monturas, comida, tesoro…). Cada uno lleva ya su `objeto` listo para el inventario, con los números
// del manual (peso en kg, valor en PO) y, en 2024, la maestría del arma.

import type { ClaseObjeto, EntradaObjeto } from '../../src/domain/compendio';
import type { ClaveIcono } from '../../src/ui/iconos';
import type { Categoria, PropiedadArma, TipoArmadura, TipoObjeto } from '../../src/domain/tipos';
import type { Con } from './cargar';
import { slug } from './conjuros';
import { aTexto, limpiar } from './texto';

/** Solo los libros de reglas básicos: los de ambientación traen equipo de su mundo (naves, armas de fuego…). */
export const FUENTES_OBJETOS = new Set(['PHB', 'DMG', 'XGE', 'TCE', 'XPHB', 'XDMG']);

interface Tipo5e { clase: ClaseObjeto; grupo: string; tipo: TipoObjeto; categoria: Categoria; icono: ClaveIcono }

const eq = (grupo: string, icono: ClaveIcono, tipo: TipoObjeto = 'varios', categoria: Categoria = 'Varios'): Tipo5e => ({ clase: 'equipo', grupo, tipo, categoria, icono });

/** Lo que es cada tipo de objeto de 5etools (`type`, sin la fuente). Los que no están aquí no entran. */
const TIPOS: Record<string, Tipo5e> = {
  M: { clase: 'arma', grupo: 'Arma cuerpo a cuerpo', tipo: 'arma', categoria: 'Armas', icono: 'sword' },
  R: { clase: 'arma', grupo: 'Arma a distancia', tipo: 'arma', categoria: 'Armas', icono: 'bow' },
  LA: { clase: 'armadura', grupo: 'Armadura ligera', tipo: 'armadura', categoria: 'Armaduras', icono: 'armor' },
  MA: { clase: 'armadura', grupo: 'Armadura media', tipo: 'armadura', categoria: 'Armaduras', icono: 'armor' },
  HA: { clase: 'armadura', grupo: 'Armadura pesada', tipo: 'armadura', categoria: 'Armaduras', icono: 'armor' },
  S: { clase: 'armadura', grupo: 'Escudo', tipo: 'escudo', categoria: 'Armaduras', icono: 'shield' },
  A: eq('Munición', 'bow', 'municion', 'Armas'),
  G: eq('Equipo de aventurero', 'bag'),
  T: eq('Herramientas', 'hammer'),
  AT: eq('Herramientas de artesano', 'hammer'),
  GS: eq('Juegos', 'gem'),
  INS: eq('Instrumentos musicales', 'gem'),
  SCF: eq('Canalizadores mágicos', 'staff'),
  FD: eq('Comida y bebida', 'bread', 'comida', 'Comida'),
  EXP: eq('Explosivos', 'flask'),
  MNT: eq('Monturas y vehículos', 'bag'),
  TAH: eq('Monturas y vehículos', 'bag'),
  VEH: eq('Monturas y vehículos', 'bag'),
  SHP: eq('Monturas y vehículos', 'bag'),
  AIR: eq('Monturas y vehículos', 'bag'),
  $A: eq('Tesoro', 'gem', 'varios', 'Varios'),
  $G: eq('Tesoro', 'gem', 'material', 'Materiales'),
  $C: eq('Tesoro', 'gem'),
  TB: eq('Tesoro', 'ore', 'material', 'Materiales'),
  TG: eq('Mercancías', 'ore', 'material', 'Materiales'),
  OTH: eq('Otros', 'bag'),
};

/** El dibujo del objeto por su nombre, cuando su tipo no basta (una antorcha no es una bolsa). */
const ICONO_NOMBRE: [RegExp, ClaveIcono][] = [
  [/dagger|knife|sickle|dart/i, 'dagger'], [/axe|halberd|glaive/i, 'axe'], [/hammer|maul|mace|club|flail|morningstar|pick/i, 'hammer'],
  [/staff|quarterstaff|spear|pike|lance|trident|javelin|rod|wand|totem|pole/i, 'staff'], [/bow|crossbow|sling|blowgun|arrow|bolt|needle/i, 'bow'],
  [/torch|lantern|lamp|candle|tinderbox/i, 'torch'], [/potion|vial|flask|bottle|acid|oil|antitoxin|holy water|poison|perfume|ink\b|jug/i, 'flask'],
  [/book|journal|paper|parchment|map|spellbook/i, 'book'], [/scroll/i, 'scroll'], [/key|lock|manacles|chain/i, 'key'],
  [/ration|bread|food|feed/i, 'bread'], [/\bale\b|wine|meat|meal/i, 'meat'], [/amulet|emblem|reliquary|symbol/i, 'amulet'], [/ring/i, 'ring'],
  [/gem|diamond|ruby|pearl|crystal|orb/i, 'gem'], [/robe|cloak|clothes|costume|vestments/i, 'cloak'], [/boot/i, 'boots'], [/glove|gauntlet/i, 'gloves'],
  [/herb|herbalism/i, 'herb'],
];

const PROPIEDAD: Record<string, PropiedadArma> = {
  L: 'ligera', F: 'sutil', H: 'pesada', '2H': 'dosManos', V: 'versatil', R: 'alcance', T: 'arrojadiza', A: 'municion', LD: 'recarga', S: 'especial',
};
const NOMBRE_PROPIEDAD: Record<string, string> = { BF: 'Ráfaga', RLD: 'Recarga (cargador)', AF: 'Munición de arma de fuego' };
const DANO: Record<string, string> = { B: 'contundente', P: 'perforante', S: 'cortante', N: 'necrótico', R: 'radiante', O: 'fuerza', F: 'fuego', C: 'frío', L: 'relámpago', T: 'trueno', I: 'veneno', Y: 'psíquico', A: 'ácido' };
const ARMADURA: Record<string, TipoArmadura> = { LA: 'ligera', MA: 'media', HA: 'pesada' };

const sinFuente = (s: string) => s.split('|')[0];

/** El tipo de 5etools del objeto, si entra en el compendio. */
export const tipoDe = (x: Con): Tipo5e | undefined => (x.type ? TIPOS[sinFuente(String(x.type))] : undefined);

/** Libras → kg, al décimo; lo que pesa algo nunca se queda en 0. */
const kg = (lb: unknown) => {
  const n = Number(lb) || 0;
  return n ? Math.max(0.1, Math.round(n * 4.5) / 10) : 0;
};

export interface MaestriaCruda { name: string; source: string; entries: unknown[] }

export interface CtxObjeto {
  nombreFuente: (s: string) => string;
  maestrias: MaestriaCruda[];
  /** Icono de bg3.wiki, por nombre del manual: lo heredan las dos ediciones. */
  icono?: { iconoUrl?: string; iconoArchivo?: string };
}

export function objetoDe5e(x: Con, ctx: CtxObjeto): EntradaObjeto {
  const t = tipoDe(x)!;
  const nombre = String(x.name);
  const propsCrudas = ((x.property as (string | { uid: string })[] | undefined) ?? []).map((p) => sinFuente(typeof p === 'string' ? p : p.uid));
  const propiedades = [...new Set(propsCrudas.flatMap((p) => PROPIEDAD[p] ?? []))];
  const otras = propsCrudas.filter((p) => !PROPIEDAD[p]).map((p) => NOMBRE_PROPIEDAD[p] ?? p);
  const m0 = (x.mastery as (string | { uid: string })[] | undefined)?.[0];
  const maestriaCruda = typeof m0 === 'string' ? m0 : m0?.uid;
  const m = maestriaCruda ? ctx.maestrias.find((q) => `${q.name}|${q.source}`.toLowerCase() === maestriaCruda.toLowerCase() || q.name === sinFuente(maestriaCruda)) : undefined;
  const icono = ICONO_NOMBRE.find(([re]) => re.test(nombre))?.[1] ?? t.icono;
  const tipoCod = sinFuente(String(x.type));

  const contenido = ((x.packContents as (string | { item?: string; quantity?: number; special?: string })[] | undefined) ?? []).map((c) => {
    if (typeof c === 'string') return sinFuente(c);
    return `${c.quantity && c.quantity > 1 ? `${c.quantity} × ` : ''}${sinFuente(c.item ?? c.special ?? '')}`;
  });
  const texto = aTexto(x.entries as never);
  // El contenido de un paquete, solo si su texto no lo cuenta ya
  const descripcion = texto || (contenido.length ? `Contains: ${contenido.join(', ')}.` : '');

  const objeto: EntradaObjeto['objeto'] = {
    nombre: nombre.slice(0, 80), icono, categoria: t.categoria, tipo: t.tipo, rareza: 'común', pesoKg: kg(x.weight), valorPo: (Number(x.value) || 0) / 100,
    subtipo: t.grupo,
  };
  // [casera] Lo que se come llena 1 punto de saciedad; lo que se bebe, nada
  if (t.categoria === 'Comida') objeto.saciedad = /ration|bread|cheese|meal|meat|feast|food|feed/i.test(nombre) ? 1 : 0;
  if (t.clase === 'arma') {
    Object.assign(objeto, {
      ranuraEquipo: tipoCod === 'R' ? 'distancia' : 'cuerpoACuerpo',
      tipoArma: x.weaponCategory === 'martial' ? 'marcial' : 'sencilla',
      ...(x.dmg1 ? { dado: String(x.dmg1) } : {}), ...(x.dmgType ? { tipoDano: DANO[String(x.dmgType)] } : {}),
      ...(x.dmg2 ? { dadoVersatil: String(x.dmg2) } : {}),
      ...(propiedades.length ? { propiedades } : {}), ...(otras.length ? { otrasPropiedades: otras } : {}),
      ...(x.range ? { rango: `${x.range} pies` } : {}),
    });
  } else if (tipoCod === 'S') {
    Object.assign(objeto, { ranuraEquipo: 'cuerpoACuerpo', bonoCa: Number(x.ac) || 2 });
  } else if (t.clase === 'armadura') {
    const tipo = ARMADURA[tipoCod];
    Object.assign(objeto, {
      ranuraEquipo: 'armadura',
      armadura: { tipo, caBase: Number(x.ac) || 10, ...(x.strength ? { fueMin: Number(x.strength) } : {}), ...(x.stealth ? { sigiloDesventaja: true } : {}) },
    });
  }

  return {
    id: `objeto:${slug(nombre)}${x.edicion === '2024' ? '-2024' : ''}`,
    version: x.edicion, categoria: 'objeto', clase: t.clase, grupo: t.grupo, nombre, descripcion,
    wiki: `https://5e.tools/items.html#${encodeURIComponent(nombre.toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: ctx.nombreFuente(x.source), automatizacion: t.clase === 'equipo' ? 'texto' : 'completa',
    ...(m ? { maestria: { nombre: m.name, descripcion: limpiar(aTexto(m.entries as never)) } } : {}),
    ...(ctx.icono?.iconoUrl ? { iconoUrl: ctx.icono.iconoUrl } : {}), ...(ctx.icono?.iconoArchivo ? { iconoArchivo: ctx.icono.iconoArchivo } : {}),
    objeto,
  };
}
