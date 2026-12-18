// Plantillas de tienda (escaparate, encargo de la dueña del 2026-12-11): un surtido corto y lógico del compendio para
// llenar una tienda con un clic. Después el Máster añade o quita lo que quiera. Cada línea lleva los nombres con que
// sale el objeto en el compendio (en 2014 y en 2024 a veces se llama distinto) y cuántos hay; se coge la edición de la
// campaña y, si allí no está, la otra. Puro.

import { datosFicha } from './biblioteca';
import type { EntradaObjeto } from './compendio';
import type { Edicion } from './ediciones';
import { DESCRIPCION_MAX } from './registro';
import type { DatosFicha } from './tipos';

/** Un objeto del compendio como ficha de la biblioteca, con su edición, su imagen y su arma base (como anadirEntrada). */
export function datosDeCompendio(x: EntradaObjeto): DatosFicha {
  const d = datosFicha({ ...x.objeto, edicion: x.version, ...((x.iconoUrl ?? x.objeto.imagenUrl) ? { imagenUrl: x.iconoUrl ?? x.objeto.imagenUrl } : {}), ...(x.maestria && x.objeto.tipoArma ? { armaBase: x.objeto.armaBase ?? x.nombre } : {}) }) as DatosFicha;
  return d.descripcion || !x.descripcion ? d : { ...d, descripcion: x.descripcion.slice(0, DESCRIPCION_MAX) };
}

export interface LineaPlantilla { nombres: string[]; quedan?: number }
export interface PlantillaTienda { id: string; nombre: string; lineas: LineaPlantilla[] }

const l = (quedan: number | undefined, ...nombres: string[]): LineaPlantilla => ({ nombres, ...(quedan != null ? { quedan } : {}) });

export const PLANTILLAS_TIENDA: PlantillaTienda[] = [
  { id: 'forja', nombre: 'Forja', lineas: [l(3, 'Longsword'), l(2, 'Battleaxe'), l(2, 'Warhammer'), l(1, 'Greatsword'), l(4, 'Dagger'), l(3, 'Handaxe'), l(2, 'Mace'), l(1, 'Chain Mail'), l(2, 'Chain Shirt'), l(4, 'Shield'), l(3, 'Iron Spikes (10)', 'Iron Spikes'), l(2, "Smith's Tools")] },
  { id: 'armeria', nombre: 'Armería', lineas: [l(2, 'Longsword'), l(2, 'Shortsword'), l(1, 'Rapier'), l(1, 'Halberd'), l(1, 'Glaive'), l(2, 'Morningstar'), l(4, 'Spear'), l(1, 'Breastplate'), l(1, 'Splint Armor'), l(1, 'Half Plate Armor'), l(2, 'Scale Mail'), l(3, 'Shield')] },
  { id: 'arquero', nombre: 'Arquero', lineas: [l(2, 'Longbow'), l(3, 'Shortbow'), l(2, 'Light Crossbow'), l(1, 'Heavy Crossbow'), l(1, 'Hand Crossbow'), l(10, 'Arrows (20)'), l(6, 'Crossbow Bolts (20)', 'Bolts (20)'), l(3, 'Quiver'), l(2, 'Crossbow Bolt Case'), l(3, 'Sling'), l(4, 'Sling Bullets (20)')] },
  { id: 'peleteria', nombre: 'Peletería', lineas: [l(3, 'Leather Armor'), l(2, 'Studded Leather Armor'), l(2, 'Hide Armor'), l(2, 'Padded Armor'), l(4, 'Waterskin'), l(3, 'Backpack'), l(4, 'Pouch'), l(3, 'Bedroll'), l(2, 'Blanket'), l(2, "Leatherworker's Tools"), l(2, 'Whip')] },
  { id: 'boticario', nombre: 'Boticario', lineas: [l(6, 'Potion of Healing'), l(3, 'Antitoxin (vial)', 'Antitoxin'), l(4, "Healer's Kit"), l(2, 'Herbalism Kit'), l(6, 'Vial'), l(3, 'Soap'), l(2, 'Perfume (vial)', 'Perfume'), l(1, 'Potion of Climbing')] },
  { id: 'alquimista', nombre: 'Alquimista', lineas: [l(4, 'Potion of Healing'), l(2, 'Potion of Greater Healing'), l(3, "Alchemist's Fire (flask)", "Alchemist's Fire"), l(3, 'Acid (vial)', 'Acid'), l(2, 'Antitoxin (vial)', 'Antitoxin'), l(1, 'Potion of Fire Resistance'), l(1, 'Potion of Water Breathing'), l(1, "Alchemist's Supplies"), l(6, 'Flask'), l(6, 'Glass Bottle')] },
  { id: 'taberna', nombre: 'Taberna', lineas: [l(20, 'Rations (1 day)', 'Rations'), l(6, 'Tankard', 'Jug'), l(4, 'Waterskin'), l(6, 'Candle'), l(4, 'Torch'), l(2, 'Dice Set'), l(2, 'Playing Card Set', 'Playing Cards'), l(1, "Brewer's Supplies"), l(1, "Cook's Utensils")] },
  { id: 'almacen', nombre: 'Almacén general', lineas: [l(5, 'Hempen Rope (50 feet)', 'Rope'), l(10, 'Torch'), l(10, 'Rations (1 day)', 'Rations'), l(4, 'Backpack'), l(4, 'Bedroll'), l(4, 'Tinderbox'), l(4, 'Waterskin'), l(2, 'Crowbar'), l(2, 'Hooded Lantern'), l(6, 'Oil (flask)', 'Oil'), l(3, 'Shovel'), l(4, 'Sack'), l(3, 'Chalk (1 piece)'), l(2, 'Grappling Hook')] },
  { id: 'aventurero', nombre: 'Aventurero', lineas: [l(3, "Explorer's Pack"), l(2, "Dungeoneer's Pack"), l(1, "Burglar's Pack"), l(3, "Healer's Kit"), l(2, "Climber's Kit"), l(3, 'Potion of Healing'), l(2, 'Two-Person Tent', 'Tent'), l(2, 'Grappling Hook'), l(2, 'Bullseye Lantern'), l(1, 'Spyglass'), l(4, 'Caltrops (bag of 20)', 'Caltrops'), l(2, 'Hunting Trap')] },
  { id: 'templo', nombre: 'Templo', lineas: [l(6, 'Holy Water (flask)', 'Holy Water'), l(3, 'Amulet'), l(3, 'Emblem'), l(2, 'Reliquary'), l(3, 'Potion of Healing'), l(3, "Healer's Kit"), l(10, 'Candle'), l(2, "Priest's Pack"), l(3, 'Robes', 'Robe')] },
  { id: 'arcana', nombre: 'Tienda arcana', lineas: [l(2, 'Component Pouch'), l(2, 'Spellbook', 'Book'), l(2, 'Crystal'), l(2, 'Orb'), l(2, 'Wand'), l(2, 'Rod'), l(2, 'Staff'), l(1, 'Yew Wand'), l(2, "Scholar's Pack"), l(4, 'Ink (1-ounce bottle)', 'Ink'), l(10, 'Parchment (one sheet)', 'Parchment'), l(1, 'Magnifying Glass')] },
  { id: 'escribania', nombre: 'Escribanía', lineas: [l(10, 'Paper (one sheet)', 'Paper'), l(10, 'Parchment (one sheet)', 'Parchment'), l(6, 'Ink (1-ounce bottle)', 'Ink'), l(6, 'Ink Pen'), l(4, 'Sealing Wax'), l(3, 'Map or Scroll Case'), l(2, 'Book'), l(1, "Calligrapher's Supplies"), l(1, "Cartographer's Tools"), l(1, 'Forgery Kit')] },
  { id: 'puerto', nombre: 'Puerto', lineas: [l(6, 'Hempen Rope (50 feet)', 'Rope'), l(2, 'Silk Rope (50 feet)'), l(3, 'Fishing Tackle'), l(2, "Navigator's Tools"), l(2, 'Block and Tackle'), l(4, 'Barrel'), l(3, 'Chest'), l(1, 'Spyglass'), l(2, 'Net'), l(3, 'Trident'), l(1, 'Potion of Water Breathing')] },
  { id: 'negro', nombre: 'Mercado negro', lineas: [l(2, "Thieves' Tools"), l(1, 'Disguise Kit'), l(1, 'Forgery Kit'), l(1, "Poisoner's Kit"), l(3, 'Basic Poison (vial)', 'Basic Poison'), l(1, 'Drow Poison'), l(1, 'Serpent Venom'), l(2, 'Hand Crossbow'), l(4, 'Dagger'), l(2, 'Manacles'), l(2, 'Lock'), l(1, 'Potion of Poison')] },
];

/** Las entradas del compendio de una plantilla, en la edición de la campaña (o la otra si allí no está). Lo que no se
 *  encuentra se salta. */
export function entradasPlantilla(p: PlantillaTienda, compendio: EntradaObjeto[], edicion: Edicion): { entrada: EntradaObjeto; quedan?: number }[] {
  const otra: Edicion = edicion === '2014' ? '2024' : '2014';
  const r: { entrada: EntradaObjeto; quedan?: number }[] = [];
  for (const ln of p.lineas) {
    const buscar = (ed: Edicion) => ln.nombres.map((n) => compendio.find((x) => x.version === ed && x.nombre === n)).find(Boolean);
    const entrada = buscar(edicion) ?? buscar(otra);
    if (entrada) r.push({ entrada, ...(ln.quedan != null ? { quedan: ln.quedan } : {}) });
  }
  return r;
}
