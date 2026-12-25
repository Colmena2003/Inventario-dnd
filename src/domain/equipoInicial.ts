// Equipo inicial y compras de un personaje nuevo. El equipo de cada clase y trasfondo (con sus elecciones «(a) o (b)»,
// los paquetes A/B/C de 2024 y el oro en lugar de equipo) sale de equipoInicial.json, generado de 5etools con
// scripts/5etools/equipoInicial.cjs. Todo el dinero va en piezas de cobre (1 PO = 100 PC) para no perder fracciones:
// una daga de 2 PO y una cuerda de 1 PO + 5 PP suman exacto. Los objetos son los mismos EntradaObjeto del compendio que
// usa el inventario; nada aquí crea un objeto aparte. Puro.

import datos from '../data/compendio/equipoInicial.json';
import type { EntradaObjeto } from './compendio';
import type { Catalogo } from './progresion';
import { monedasDe } from './monedas';

export type ItemEq =
  | { tipo: 'obj'; id: string; nombre: string; n: number }
  | { tipo: 'cat'; categoria: string; n: number }
  | { tipo: 'txt'; texto: string; n: number }
  | { tipo: 'oro'; pc: number };

export interface OpcionEq { clave: string; items: ItemEq[] }
export interface DatosEquipo {
  fijo: ItemEq[];
  grupos: { opciones: OpcionEq[] }[];
  /** 2014: en lugar del equipo de clase y trasfondo, tirar estos dados × el multiplicador (5d4 × 10 PO). */
  oroAlternativo?: { dados: string; multiplicador: number };
}

export const equipoDe = (id?: string): DatosEquipo | undefined => (id ? (datos as unknown as Record<string, DatosEquipo>)[id] : undefined);

/** Lo que el jugador ha decidido del equipo inicial. */
export interface EleccionEquipo {
  /** Opción elegida de cada grupo («fighter:0» → «A»). La clave lleva el id de la clase o del trasfondo. */
  opciones: Record<string, string>;
  /** Objetos concretos para los «cualquier arma marcial» («fighter:1:A:0» → ids, tantos como cantidad). */
  categorias: Record<string, string[]>;
  /** Oro en lugar del equipo (2014): el resultado de los dados, ya tirados. */
  oroAlternativo?: number;
  /** Ha elegido el oro en lugar del equipo; hasta que tire los dados no hay resultado. Con él, no recibe el equipo de la clase ni del trasfondo. */
  modoOro?: boolean;
}

export const SIN_ELECCION: EleccionEquipo = { opciones: {}, categorias: {} };

export const NOMBRE_CATEGORIA: Record<string, string> = {
  weaponSimple: 'un arma sencilla', weaponMartial: 'un arma marcial', weaponSimpleMelee: 'un arma sencilla cuerpo a cuerpo', weaponMartialMelee: 'un arma marcial cuerpo a cuerpo',
  setGaming: 'un juego', instrumentMusical: 'un instrumento musical', toolArtisan: 'unas herramientas de artesano', artesanoOInstrumento: 'unas herramientas de artesano o un instrumento musical',
  focusSpellcastingArcane: 'un canalizador arcano', focusSpellcastingDruidic: 'un canalizador druídico', focusSpellcastingHoly: 'un símbolo sagrado',
};

/** «un arma sencilla», «2 armas sencillas». */
export function textoCategoria(categoria: string, n = 1): string {
  const uno = NOMBRE_CATEGORIA[categoria] ?? 'un objeto a tu elección';
  if (n < 2) return uno;
  return /^un arma/.test(uno) ? uno.replace(/^un arma (sencilla|marcial)/, (_, t: string) => `${n} armas ${t}${t === 'marcial' ? 'es' : 's'}`) : `${n} × ${uno}`;
}

const FOCOS = {
  focusSpellcastingArcane: /^(crystal|orb|rod|staff|wand)$/i,
  focusSpellcastingDruidic: /^(sprig of mistletoe|totem|wooden staff|yew wand)$/i,
  focusSpellcastingHoly: /^(amulet|emblem|reliquary)$/i,
} as const;

/** Los objetos del compendio que valen para «cualquier X». */
export function objetosDeCategoria(cat: Catalogo, categoria: string): EntradaObjeto[] {
  const arma = (tipo: string, cuerpo?: boolean) => (o: EntradaObjeto) => o.clase === 'arma' && o.objeto.tipoArma === tipo && (cuerpo === undefined || (o.objeto.subtipo === 'Arma cuerpo a cuerpo') === cuerpo);
  const filtro: Record<string, (o: EntradaObjeto) => boolean> = {
    weaponSimple: arma('sencilla'), weaponMartial: arma('marcial'), weaponSimpleMelee: arma('sencilla', true), weaponMartialMelee: arma('marcial', true),
    setGaming: (o) => o.grupo === 'Juegos', instrumentMusical: (o) => o.grupo === 'Instrumentos musicales', toolArtisan: (o) => o.grupo === 'Kit de oficio', artesanoOInstrumento: (o) => o.grupo === 'Kit de oficio' || o.grupo === 'Instrumentos musicales',
    ...Object.fromEntries(Object.entries(FOCOS).map(([k, re]) => [k, (o: EntradaObjeto) => o.grupo === 'Canalizadores mágicos' && re.test(o.nombre)])),
  };
  const f = filtro[categoria];
  return f ? cat.objetos.filter(f).sort((a, b) => a.nombre.localeCompare(b.nombre, 'en')) : [];
}

export interface EquipoResuelto {
  /** Los objetos del compendio que se llevan, con su cantidad. */
  objetos: { id: string; cantidad: number }[];
  /** Cosas sin ficha en el compendio («insignia de rango»): se anotan en la descripción. */
  textos: string[];
  /** Oro que da el equipo elegido (paquetes de 2024, bolsa del trasfondo o el oro en lugar de equipo), en PC. */
  oroPc: number;
  /** Lo que falta por elegir, en frases. */
  falta: string[];
}

/** De qué clase es el equipo inicial: el de una homebrew, el de la clase del manual que haya dicho. */
export function claseDelEquipo(cat: Pick<Catalogo, 'clases'>, claseId: string | undefined): string | undefined {
  const c = cat.clases.find((x) => x.id === claseId);
  return c?.casera ? c.equipoDe : claseId;
}

/** El equipo inicial que sale de las elecciones hechas con la clase y el trasfondo. */
export function resolverEquipo(cat: Catalogo, clase: string | undefined, trasfondoId: string | undefined, sel: EleccionEquipo = SIN_ELECCION): EquipoResuelto {
  const claseId = claseDelEquipo(cat, clase);
  const r: EquipoResuelto = { objetos: [], textos: [], oroPc: 0, falta: [] };
  const sumar = (id: string, n: number) => { const x = r.objetos.find((o) => o.id === id); if (x) x.cantidad += n; else r.objetos.push({ id, cantidad: n }); };
  const fuentes = [['clase', claseId], ['trasfondo', trasfondoId]] as const;
  const alt = equipoDe(claseId)?.oroAlternativo;

  // [5e] El oro en lugar del equipo sustituye al de la clase y al del trasfondo
  if (alt && sel.modoOro && sel.oroAlternativo === undefined) { r.falta.push(`Tira los dados (${alt.dados}) para conocer tu oro inicial`); return r; }
  if (alt && sel.oroAlternativo !== undefined) { r.oroPc = Math.round(sel.oroAlternativo * alt.multiplicador * 100); return r; }

  for (const [origen, id] of fuentes) {
    const d = equipoDe(id);
    if (!d) continue;
    const poner = (items: ItemEq[], clave: string) => {
      items.forEach((it, idx) => {
        if (it.tipo === 'obj') sumar(it.id, it.n);
        else if (it.tipo === 'txt') r.textos.push(it.n > 1 ? `${it.texto} ×${it.n}` : it.texto);
        else if (it.tipo === 'oro') r.oroPc += it.pc;
        else {
          const elegidos = sel.categorias[`${clave}:${idx}`] ?? [];
          if (elegidos.length !== it.n || elegidos.some((x) => !cat.objetos.some((o) => o.id === x))) r.falta.push(`Elige ${textoCategoria(it.categoria, it.n)} (${origen})`);
          else elegidos.forEach((x) => sumar(x, 1));
        }
      });
    };
    poner(d.fijo, `${id}:fijo`);
    d.grupos.forEach((g, i) => {
      const k = `${id}:${i}`;
      const op = g.opciones.find((o) => o.clave === sel.opciones[k]);
      if (!op) { r.falta.push(`Elige una opción del equipo ${origen === 'clase' ? 'de la clase' : 'del trasfondo'} (${i + 1} de ${d.grupos.length})`); return; }
      poner(op.items, `${k}:${op.clave}`);
    });
  }
  return r;
}

// ── Dinero ─────────────────────────────────────────────────────────

/** El valor de un objeto en PC (los precios del compendio van en PO, con decimales). */
export const precioPc = (o: EntradaObjeto) => Math.round((o.objeto.valorPo ?? 0) * 100);

export interface Compra { compendioId: string; cantidad: number }

export const gastoEnPc = (cat: Catalogo, compras: Compra[]) => compras.reduce((s, c) => { const o = cat.objetos.find((x) => x.id === c.compendioId); return s + (o ? precioPc(o) * c.cantidad : 0); }, 0);

/** Lo que pesa un objeto del compendio, con lo que lleva dentro si es un paquete (Explorer's Pack). */
export const pesoEntradaKg = (o: EntradaObjeto) => (o.objeto.pesoKg ?? 0) + (o.contenido ?? []).reduce((s, c) => s + (c.objeto.pesoKg ?? 0) * c.cantidad, 0);

export const pesoEnKg = (cat: Catalogo, lineas: { id: string; cantidad: number }[]) => lineas.reduce((s, c) => { const o = cat.objetos.find((x) => x.id === c.id); return s + (o ? pesoEntradaKg(o) : 0) * c.cantidad; }, 0);

/** Lo que queda tras las compras (en PC): el oro del equipo, más el que se añada a mano, menos lo gastado. */
export const saldoEnPc = (oroEquipoPc: number, oroExtraPo: number | undefined, gastoPc: number) => oroEquipoPc + Math.round(Math.max(0, oroExtraPo ?? 0) * 100) - gastoPc;

// monedasDe vive en monedas.ts: así los precios de la app no arrastran los datos del equipo inicial al arrancar
export { monedasDe } from './monedas';

/** «12 PO 5 PP» */
export function textoDinero(pc: number): string {
  const m = monedasDe(pc);
  return [m.po && `${m.po} PO`, m.pp && `${m.pp} PP`, m.pc && `${m.pc} PC`].filter(Boolean).join(' ') || '0 PO';
}
