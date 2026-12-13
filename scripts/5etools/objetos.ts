// Objetos de 5etools → entradas del compendio: armas, armaduras y escudos, la munición básica, el equipo de aventurero
// y las herramientas, los kits de oficio y las pociones (también las mágicas). Cada uno lleva ya su `objeto` listo para
// el inventario, con los números del manual (peso en kg, valor en PO) y, en 2024, la maestría del arma. Los paquetes
// de equipo (Explorer's Pack…) son una bolsa con su contenido.

import type { ClaseObjeto, ContenidoObjeto, EntradaObjeto } from '../../src/domain/compendio';
import type { ClaveIcono } from '../../src/ui/iconos';
import type { Categoria, PropiedadArma, Rareza, TipoArmadura, TipoObjeto } from '../../src/domain/tipos';
import type { Con } from './cargar';
import { slug } from './conjuros';
import { aTexto, limpiar } from './texto';
import { ranuraPorNombre } from '../../src/domain/reglas';

/** Solo los libros de reglas básicos: los de ambientación traen equipo de su mundo (naves, armas de fuego…). */
export const FUENTES_OBJETOS = new Set(['PHB', 'DMG', 'XGE', 'TCE', 'XPHB', 'XDMG']);

/** La munición que entra: los paquetes básicos. Las sueltas y las de armas de fuego, no. */
export const MUNICION_BASICA = new Set(['Arrows (20)', 'Crossbow Bolts (20)', 'Bolts (20)', 'Sling Bullets (20)', 'Blowgun Needles (50)', 'Needles (50)']);

/** Lo que se puede llenar de cosas: entra como bolsa del inventario. */
const CONTENEDORES = new Set(['Backpack', 'Sack', 'Pouch', 'Chest', 'Basket', 'Quiver', 'Crossbow Bolt Case', 'Map or Scroll Case']);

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
  AT: { clase: 'oficio', grupo: 'Kit de oficio', tipo: 'varios', categoria: 'Varios', icono: 'hammer' },
  GS: eq('Juegos', 'gem'),
  INS: eq('Instrumentos musicales', 'gem'),
  SCF: eq('Canalizadores mágicos', 'staff'),
  EXP: eq('Explosivos', 'flask'),
  P: { clase: 'pocion', grupo: 'Poción', tipo: 'pocion', categoria: 'Pociones', icono: 'potion' },
  OTH: eq('Otros', 'bag'),
};

/** Lo de dentro de un paquete que no entra como ficha (comida, por ejemplo) se crea igual, como equipo. */
const TIPO_SUELTO = eq('Equipo de aventurero', 'bag');

const RAREZA: Record<string, Rareza> = { common: 'común', uncommon: 'poco común', rare: 'raro', 'very rare': 'muy raro', legendary: 'legendario', artifact: 'artefacto' };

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
  /** Encuentra un objeto de 5etools por su referencia («backpack|phb»): lo que lleva dentro un paquete. */
  buscar?: (ref: string) => Con | undefined;
}

type PiezaCruda = string | { item?: string; quantity?: number; special?: string };

/** La tirada al beberla, si la poción cura: «You regain {@dice 2d4 + 2} hit points». */
function curacionDe(x: Con): string | undefined {
  const crudo = JSON.stringify(x.entries ?? '');
  if (!/regain/i.test(crudo)) return undefined;
  const m = crudo.match(/\{@dice ([^}|]+)/);
  return m ? m[1].replace(/\s+/g, '') : undefined;
}

export function objetoDe5e(x: Con, ctx: CtxObjeto): EntradaObjeto {
  const t = tipoDe(x) ?? TIPO_SUELTO;
  const nombre = String(x.name);
  const propsCrudas = ((x.property as (string | { uid: string })[] | undefined) ?? []).map((p) => sinFuente(typeof p === 'string' ? p : p.uid));
  const propiedades = [...new Set(propsCrudas.flatMap((p) => PROPIEDAD[p] ?? []))];
  const otras = propsCrudas.filter((p) => !PROPIEDAD[p]).map((p) => NOMBRE_PROPIEDAD[p] ?? p);
  const m0 = (x.mastery as (string | { uid: string })[] | undefined)?.[0];
  const maestriaCruda = typeof m0 === 'string' ? m0 : m0?.uid;
  const m = maestriaCruda ? ctx.maestrias.find((q) => `${q.name}|${q.source}`.toLowerCase() === maestriaCruda.toLowerCase() || q.name === sinFuente(maestriaCruda)) : undefined;
  const icono = t.clase === 'pocion' ? 'potion' : ICONO_NOMBRE.find(([re]) => re.test(nombre))?.[1] ?? t.icono;
  const tipoCod = sinFuente(String(x.type));

  const piezas = (x.packContents as PiezaCruda[] | undefined) ?? [];
  const texto = aTexto(x.entries as never);
  // El contenido de un paquete, solo si su texto no lo cuenta ya
  const descripcion = texto || (piezas.length ? `Contains: ${piezas.map((c) => (typeof c === 'string' ? sinFuente(c) : `${c.quantity && c.quantity > 1 ? `${c.quantity} × ` : ''}${sinFuente(c.item ?? c.special ?? '')}`)).join(', ')}.` : '');

  const objeto: EntradaObjeto['objeto'] = {
    nombre: nombre.slice(0, 80), icono, categoria: t.categoria, tipo: t.tipo, rareza: RAREZA[String(x.rarity)] ?? 'común', pesoKg: kg(x.weight), valorPo: (Number(x.value) || 0) / 100,
    subtipo: t.grupo,
  };
  if (t.clase === 'pocion') {
    const cura = curacionDe(x);
    if (cura) objeto.tiradaUso = { formula: cura, efecto: 'curacion' };
  }
  if (CONTENEDORES.has(nombre)) objeto.contenedor = {};

  // Un paquete es una bolsa: la mochila (o el cofre) que lo guarda pone el peso y lo demás va dentro con el suyo
  let contenido: ContenidoObjeto[] | undefined;
  if (piezas.length && ctx.buscar && /pack$/i.test(nombre)) {
    const dentro = piezas.flatMap((c) => {
      const ref = typeof c === 'string' ? c : c.item;
      const cantidad = (typeof c === 'string' ? 1 : c.quantity) || 1;
      // Lo que el manual nombra sin ser un objeto del equipo («alms box», «censer»): sin peso ni precio
      const especial = typeof c === 'string' ? undefined : c.special;
      if (especial) return [{ crudo: { name: especial.charAt(0).toUpperCase() + especial.slice(1), source: x.source, edicion: x.edicion, type: 'G' } as Con, cantidad }];
      const crudo = ref ? ctx.buscar!(ref) : undefined;
      if (!crudo) console.warn(`  ${nombre}: no encuentro ${ref ?? JSON.stringify(c)}`);
      return crudo ? [{ crudo, cantidad }] : [];
    });
    const caja = dentro.find((d) => CONTENEDORES.has(String(d.crudo.name)));
    contenido = dentro.filter((d) => d !== caja).map((d) => {
      // Una bolsa no cabe en otra: lo que sería contenedor (el portamapas) va dentro como objeto normal
      const { contenedor: _, ...suelto } = objetoDe5e(d.crudo, { ...ctx, buscar: undefined, icono: undefined }).objeto;
      return { objeto: suelto, cantidad: d.cantidad };
    });
    Object.assign(objeto, { icono: 'bag', pesoKg: caja ? kg(caja.crudo.weight) : 0, contenedor: {} });
  }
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
  } else if (t.clase === 'equipo') {
    // La ropa, el amuleto o el anillo de sello se equipan en su ranura (bug de Discord: la capa no se podía equipar)
    const ranura = ranuraPorNombre(nombre);
    if (ranura) Object.assign(objeto, { tipo: 'equipable', ranuraEquipo: ranura });
  }

  return {
    id: `objeto:${slug(nombre)}${x.edicion === '2024' ? '-2024' : ''}`,
    version: x.edicion, categoria: 'objeto', clase: t.clase, grupo: t.grupo, nombre, descripcion,
    wiki: `https://5e.tools/items.html#${encodeURIComponent(nombre.toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: ctx.nombreFuente(x.source), automatizacion: t.clase === 'equipo' || t.clase === 'oficio' ? 'texto' : t.clase === 'pocion' && !objeto.tiradaUso ? 'texto' : 'completa',
    ...(contenido?.length ? { contenido } : {}),
    ...(m ? { maestria: { nombre: m.name, descripcion: limpiar(aTexto(m.entries as never)) } } : {}),
    ...(ctx.icono?.iconoUrl ? { iconoUrl: ctx.icono.iconoUrl } : {}), ...(ctx.icono?.iconoArchivo ? { iconoArchivo: ctx.icono.iconoArchivo } : {}),
    objeto,
  };
}
