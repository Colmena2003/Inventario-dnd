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
import { escalarDadosRaza, separarUsosRaza } from './usosRaza';
import { tieneAtajo } from './atajosTirada';
import { esMejoraAtaque } from './mejorasAtaque';
import { evitaCaer } from './pasivasNivel';

interface Entrada { id: string; nombre: string; version: Edicion; fuente: string; descripcion: string; tipo?: string; tiradas?: HabilidadPj['tiradas'] }
const HACE: (keyof OpcionRasgo)[] = ['dados', 'salvacion', 'efecto', 'efectoFallo', 'condicion', 'condicionYo', 'comunes', 'dadoGolpe', 'quita', 'pendiente', 'repone', 'temporales', 'gastaPies', 'ataques', 'mueve', 'empuje', 'teleporta', 'cambiaSitio', 'pide'];

/** Los que hacen lo suyo dentro de otra cosa: la orden del familiar sale en su conjuro (companeros.ts). */
const EN_OTRO_SITIO = { 'Investment of the Chain Master': 'companeros.ts', 'Animal Enhancement': 'elegirRaza.ts: aquí aún no ha elegido mejora (rasgosRaza.test.ts)', 'Potent Dragonmark': 'pagosDote.ts: sale al lanzar', 'Ritual Caster': 'pagosDote.ts: sale al lanzar' };

function vacios(cat: 'raza' | 'dote' | 'opcion'): { total: number; vacios: string[] } {
  const e: Estado = estadoInicial();
  const base: Personaje = { ...e.personajes[0], clases: [{ clase: 'Guerrero', nivel: 5 }] };
  const lista = (cat === 'raza' ? razas : cat === 'dote' ? dotes : opciones) as unknown as Entrada[];
  const out: string[] = [];
  let total = 0;
  for (const x of lista) {
    const p = { ...base, edicion: x.version };
    // Los de raza, como quedan en la ficha: cada uno aparte, con los dados que le tocan (usosRaza.ts)
    const habs: HabilidadPj[] = cat === 'raza'
      ? escalarDadosRaza(separarUsosRaza({ ...p, raza: x.nombre, habilidades: [{ id: 'r', nombre: x.nombre, tipo: 'raza', descripcion: x.descripcion, compendioId: x.id, ...(x.tiradas ? { tiradas: x.tiradas, mecanica: 'tirada' as const } : {}) }] })).habilidades!.filter((h) => h.id !== 'r')
      : [{ id: 'x', nombre: x.nombre, tipo: cat === 'dote' ? 'dote' : 'clase', descripcion: x.descripcion, compendioId: x.id }];
    for (const h of habs) {
      const r = recetaDe(e, { ...p, habilidades: [h] }, h);
      if (!r) continue;
      total++;
      const ed = edicionPj(e, p);
      const algo = (r.opciones ?? []).some((o) => HACE.some((k) => o[k] != null)) || !!r.efecto || !!r.dados;
      const otra = cambiaTirada(p, h, ed) || !!proteccionDeRasgo(h, ed) || !!definicionReaccion(h.nombre) || !!contraataqueDeRasgo(h, ed) || daAdicional(h) || esMetamagia(h) || !!teletransporteDe(h.nombre, h.descripcion)
        || tieneAtajo(h) || evitaCaer(h) || esMejoraAtaque(h) || h.nombre in EN_OTRO_SITIO;
      if (!algo && !otra) out.push(`${x.version} ${cat === 'raza' ? h.nombre : x.nombre}`);
    }
  }
  return { total, vacios: [...new Set(out)].sort() };
}

describe('Lo que aún solo gasta su acción o su uso', () => {
  it('razas', () => {
    const v = vacios('raza');
    expect(v.total).toBeGreaterThan(100);
    expect(v.vacios).toMatchInlineSnapshot(`[]`);
  });
  it('dotes', () => {
    const v = vacios('dote');
    expect(v.total).toBeGreaterThan(80);
    expect(v.vacios).toMatchInlineSnapshot(`
      [
        "2024 Boon of Fluid Forms",
      ]
    `);
  });
  it('opciones de clase', () => {
    const v = vacios('opcion');
    // Las 20 metamagias ya no tienen receta propia: se eligen al lanzar (metamagia.ts)
    expect(v.total).toBeGreaterThan(70);
    expect(v.vacios).toMatchInlineSnapshot(`
      [
        "2014 Elemental Attunement",
        "2014 Far Scribe",
        "2014 Shape the Flowing River",
      ]
    `);
  });
});
