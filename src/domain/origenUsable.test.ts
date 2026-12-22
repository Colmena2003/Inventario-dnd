// Trinquete: los rasgos de raza, las dotes y las opciones de clase que se usan (gastan una acción, una reacción o un uso)
// hacen algo más que gastarse. La instantánea es lo que aún se queda en su texto: solo puede encoger.
import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import { estadoInicial } from '../data/semilla';
import { contraataqueDeRasgo } from './contraataque';
import { daAdicional } from './accionesComunes';
import { esMetamagia } from './disparosArcanos';
import { edicionPj, type Edicion } from './ediciones';
import { proteccionDeRasgo } from './proteger';
import { definicionReaccion } from './reacciones';
import { recetaDe, type OpcionRasgo } from './rasgosAuto';
import { cambiaTirada } from './respuestasRasgo';
import { teletransporteDe } from './teletransporte';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { rasgosDeRaza } from './usosRaza';

interface Entrada { id: string; nombre: string; version: Edicion; fuente: string; descripcion: string; tipo?: string }
const HACE: (keyof OpcionRasgo)[] = ['dados', 'salvacion', 'efecto', 'efectoFallo', 'condicion', 'condicionYo', 'comunes', 'dadoGolpe', 'quita', 'pendiente', 'repone', 'temporales', 'gastaPies', 'ataques'];

function vacios(cat: 'raza' | 'dote' | 'opcion'): { total: number; vacios: string[] } {
  const e: Estado = estadoInicial();
  const base: Personaje = { ...e.personajes[0], clases: [{ clase: 'Guerrero', nivel: 5 }] };
  const lista = (cat === 'raza' ? razas : cat === 'dote' ? dotes : opciones) as unknown as Entrada[];
  const out: string[] = [];
  let total = 0;
  for (const x of lista) {
    const p = { ...base, edicion: x.version };
    const habs: HabilidadPj[] = cat === 'raza'
      ? rasgosDeRaza(x.descripcion).map((u) => ({ id: `r~${u.nombre}`, nombre: u.nombre, tipo: 'raza', descripcion: u.texto, ...(u.coste ? { coste: u.coste } : {}) }))
      : [{ id: 'x', nombre: x.nombre, tipo: cat === 'dote' ? 'dote' : 'clase', descripcion: x.descripcion, compendioId: x.id }];
    for (const h of habs) {
      const r = recetaDe(e, { ...p, habilidades: [h] }, h);
      if (!r) continue;
      total++;
      const ed = edicionPj(e, p);
      const algo = (r.opciones ?? []).some((o) => HACE.some((k) => o[k] != null)) || !!r.efecto || !!r.dados;
      const otra = cambiaTirada(p, h, ed) || !!proteccionDeRasgo(h, ed) || !!definicionReaccion(h.nombre) || !!contraataqueDeRasgo(h, ed) || daAdicional(h.nombre) || esMetamagia(h) || !!teletransporteDe(h.nombre, h.descripcion);
      if (!algo && !otra) out.push(`${x.version} ${cat === 'raza' ? h.nombre : x.nombre}`);
    }
  }
  return { total, vacios: [...new Set(out)].sort() };
}

describe('Lo que aún solo gasta su acción o su uso', () => {
  it('razas', () => {
    const v = vacios('raza');
    expect(v.total).toBeGreaterThan(100);
    expect(v.vacios).toMatchInlineSnapshot(`
      [
        "2014 Breath Weapon",
        "2014 Dexterous Feet",
        "2014 Eerie Token",
        "2014 Healing Hands",
        "2014 Lucky Footwork",
        "2014 Mind Link",
        "2014 Partially Amphibious",
        "2014 Relentless Endurance",
        "2014 Shape Self",
        "2014 Shapechanger",
        "2024 Breath Weapon",
        "2024 Healing Hands",
        "2024 Mind Link",
        "2024 Relentless Endurance",
        "2024 Shape Self",
        "2024 Shape-Shifter",
        "2024 Vampiric Bite",
      ]
    `);
  });
  it('dotes', () => {
    const v = vacios('dote');
    expect(v.total).toBeGreaterThan(80);
    expect(v.vacios).toMatchInlineSnapshot(`
      [
        "2014 Cartomancer",
        "2014 Crossbow Expert",
        "2014 Defensive Duelist",
        "2014 Gift of the Metallic Dragon",
        "2014 Grappler",
        "2014 Planar Wanderer",
        "2014 Second Chance",
        "2014 Strixhaven Mascot",
        "2014 Tavern Brawler",
        "2014 War Caster",
        "2024 Arcane Artist",
        "2024 Boon of Exquisite Radiance",
        "2024 Boon of Fluid Forms",
        "2024 Boon of Misty Escape",
        "2024 Defensive Duelist",
        "2024 Dragonscarred",
        "2024 Keen Mind",
        "2024 Mythal Touched",
        "2024 Observant",
        "2024 Protection",
        "2024 Purple Dragon Rook",
        "2024 Tireless Reveler",
        "2024 War Caster",
        "2024 Warlike Familiar",
      ]
    `);
  });
  it('opciones de clase', () => {
    const v = vacios('opcion');
    expect(v.total).toBeGreaterThan(80);
    expect(v.vacios).toMatchInlineSnapshot(`
      [
        "2014 Bond of the Talisman",
        "2014 Cloud Rune",
        "2014 Commander's Strike",
        "2014 Elemental Attunement",
        "2014 Far Scribe",
        "2014 Gaze of Two Minds",
        "2014 Gift of the Protectors",
        "2014 Grappling Strike",
        "2014 Investment of the Chain Master",
        "2014 Lunging Attack",
        "2014 Pact of the Blade",
        "2014 Precision Attack",
        "2014 Protection",
        "2014 Shape the Flowing River",
        "2024 Commander's Strike",
        "2024 Gaze of Two Minds",
        "2024 Gift of the Protectors",
        "2024 Investment of the Chain Master",
        "2024 Pact of the Blade",
        "2024 Precision Attack",
      ]
    `);
  });
});
