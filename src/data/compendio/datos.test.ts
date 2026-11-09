// Comprueba los JSON generados por scripts/scraper-bg3.ts, no el código: si la wiki cambia o el scraper falla,
// se nota aquí antes de que llegue a la mesa.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../semilla';
import { datosClase, DEF_OBJETIVO } from '../../domain/catalogo';
import { anadirEntrada, eleccionDe, esObjeto, habilidadesAElegir, tieneEntrada, type EntradaCompendio, type EntradaObjeto } from '../../domain/compendio';
import { CASEROS, parsearFormula } from '../../domain/dados';
import { hoja } from '../../domain/hoja';
import { validarHabilidad } from '../../domain/habilidades';
import { validarObjeto } from '../../domain/objetos';
import armas from './armas.json';
import armaduras from './armaduras.json';
import clases from './clases.json';
import dotes from './dotes.json';
import hechizos from './hechizos.json';
import opciones from './opciones.json';
import razas from './razas.json';
import trasfondos from './trasfondos.json';

const todas = [...hechizos, ...dotes, ...razas, ...clases, ...armas, ...armaduras, ...opciones, ...trasfondos] as unknown as EntradaCompendio[];
const objetos = [...armas, ...armaduras] as unknown as EntradaObjeto[];

/** Lo que pide cada ficha al añadirla: se elige lo primero que valga. */
function eleccionPara(x: EntradaCompendio) {
  const el = eleccionDe(x);
  // Con tope por característica (+2/+1 de los trasfondos), un punto en cada una hasta sumar lo que pide
  const reparto = el ? { reparto: el.maxPorCar ? Object.fromEntries(el.opciones.slice(0, el.puntos).map((c) => [c, 1])) : { [el.opciones[0]]: el.puntos } } : {};
  const n = habilidadesAElegir(x);
  const habilidades = n ? { habilidades: (['sigilo', 'arcanos', 'historia', 'medicina', 'religion', 'naturaleza'] as const).slice(0, n) as never } : {};
  return { ...reparto, ...habilidades };
}

describe('datos del compendio', () => {
  it('tiene lo que se espera', () => {
    expect(armas.length).toBe(31);
    expect(armaduras.length).toBe(14);
    expect(clases.length).toBe(26);
    expect(dotes.length).toBeGreaterThanOrEqual(300);
    expect(razas.length).toBeGreaterThanOrEqual(180);
    expect(hechizos.length).toBeGreaterThan(900);
  });

  it('cada ficha lleva su edición e id único; los conjuros, de las dos ediciones y con su libro', () => {
    expect(todas.filter((x) => x.version !== '2014' && x.version !== '2024')).toEqual([]);
    expect(new Set(todas.map((x) => x.id)).size).toBe(todas.length);
    const conjuros = hechizos as unknown as Extract<EntradaCompendio, { categoria: 'conjuro' }>[];
    expect(conjuros.filter((x) => x.version === '2014').length).toBeGreaterThan(450);
    expect(conjuros.filter((x) => x.version === '2024').length).toBeGreaterThan(400);
    for (const x of conjuros) {
      expect(x.fuente, x.nombre).toBeTruthy();
      expect(x.wiki, x.nombre).toMatch(/^https:\/\/5e\.tools\/spells\.html#/);
      expect(x.descripcion.length, x.nombre).toBeLessThanOrEqual(4000);
    }
    // No hay dos conjuros con el mismo nombre en la misma edición
    const claves = conjuros.map((x) => `${x.version} ${x.nombre}`);
    expect(new Set(claves).size).toBe(claves.length);
  });

  it('las dotes son de las dos ediciones; las de 2024 del manual dicen su categoría', () => {
    const ds = dotes as unknown as Extract<EntradaCompendio, { categoria: 'dote' }>[];
    expect(ds.filter((x) => x.version === '2014').length).toBeGreaterThan(100);
    expect(ds.filter((x) => x.version === '2024').length).toBeGreaterThan(190);
    for (const x of ds.filter((y) => y.fuente === 'XPHB')) expect(x.tipoDote, x.nombre).toBeTruthy();
    const tough = ds.find((x) => x.nombre === 'Tough' && x.version === '2024')!;
    expect(tough.modificadores).toContainEqual({ objetivo: 'pvNivel', valor: 2 });
    const epica = ds.find((x) => x.nombre === 'Boon of Speed')!;
    expect(epica.eleccion?.hasta).toBe(30);
    expect(ds.some((x) => x.id === 'dote:ability-improvement')).toBe(true);
  });

  it('las razas son de las dos ediciones, con los colores del dracónido y la visión en pies', () => {
    const rs = razas as unknown as Extract<EntradaCompendio, { categoria: 'raza' }>[];
    expect(rs.filter((x) => x.version === '2014').length).toBeGreaterThan(120);
    expect(rs.filter((x) => x.version === '2024').length).toBeGreaterThan(45);
    const rojo = rs.find((x) => x.nombre === 'Dragonborn (Red)' && x.version === '2014')!;
    expect(rojo.id).toBe('raza:red-dragonborn');
    expect(rojo.modificadores.filter((m) => m.objetivo === 'resistencia')).toEqual([{ objetivo: 'resistencia', texto: 'fuego' }]);
    expect(rojo.tiradas?.[0].formula).toBe('2d6');
    const elfo = rs.find((x) => x.nombre === 'Elf (High)')!;
    expect(elfo.modificadores).toContainEqual({ objetivo: 'sentido:oscuridad', valor: 60, fijar: true });
    expect(rs.find((x) => x.nombre === 'Half-Elf')?.eleccion?.puntos).toBe(2);
    expect(rs.find((x) => x.nombre === 'Dwarf' && x.version === '2024')?.modificadores).toContainEqual({ objetivo: 'pvNivel', valor: 1 });
  });

  it('cada clase trae sus rasgos por nivel, su tabla y sus subclases dentro', () => {
    const cs = clases as unknown as Extract<EntradaCompendio, { categoria: 'clase' }>[];
    expect(cs.filter((x) => x.version === '2014')).toHaveLength(13);
    expect(cs.filter((x) => x.version === '2024')).toHaveLength(13);
    for (const x of cs) {
      expect(x.tabla, x.nombre).toHaveLength(20);
      expect(x.rasgos?.length, x.nombre).toBeGreaterThan(10);
      expect(x.rasgos?.every((r) => r.descripcion), x.nombre).toBe(true);
      expect(x.subclases?.length, x.nombre).toBeGreaterThanOrEqual(4);
      expect(x.nivelSubclase, x.nombre).toBeTruthy();
      expect(x.subclases?.every((s) => s.version === x.version && s.rasgos.length > 0), x.nombre).toBe(true);
      expect(x.rasgos?.filter((r) => r.mejora).length, x.nombre).toBeGreaterThanOrEqual(5);
    }
    // En 2024 todas eligen subclase a nivel 3; en 2014 el clérigo, el brujo y el hechicero, a nivel 1
    expect(cs.filter((x) => x.version === '2024').every((x) => x.nivelSubclase === 3)).toBe(true);
    expect(cs.find((x) => x.ingles === 'Cleric' && x.version === '2014')?.nivelSubclase).toBe(1);
    expect(cs.find((x) => x.ingles === 'Wizard' && x.version === '2014')?.nivelSubclase).toBe(2);
    expect(cs.find((x) => x.ingles === 'Rogue' && x.version === '2014')?.competencias?.habilidades.elige).toBe(4);
    expect(cs.find((x) => x.ingles === 'Fighter' && x.version === '2024')?.elecciones?.[0].nombre).toBe('Fighting Style');
    expect(cs.find((x) => x.ingles === 'Barbarian' && x.version === '2014')?.id).toBe('clase:barbarian');
  });

  it('las opciones de clase: invocaciones de las dos ediciones, estilos de combate de 2014 y maniobras', () => {
    const os = opciones as unknown as Extract<EntradaCompendio, { categoria: 'opcion' }>[];
    const de = (tipo: string, ed: string) => os.filter((x) => x.tipoOpcion === tipo && x.version === ed).length;
    expect(de('Invocación sobrenatural', '2014')).toBeGreaterThan(40);
    expect(de('Invocación sobrenatural', '2024')).toBeGreaterThan(20);
    expect(de('Estilo de combate', '2014')).toBeGreaterThan(10);
    expect(de('Maniobra', '2024')).toBeGreaterThan(15);
    expect(os.every((x) => x.clases.length && x.tipos.length && x.wiki.startsWith('https://5e.tools/optionalfeatures.html#')), 'clase, tipo y enlace').toBe(true);
    expect(os.find((x) => x.nombre === 'Archery')?.modificadores).toContainEqual({ objetivo: 'ataque:dist', valor: 2 });
    // Las clases buscan sus opciones por el código de 5etools
    const cs = clases as unknown as Extract<EntradaCompendio, { categoria: 'clase' }>[];
    for (const ed of ['2014', '2024']) {
      const brujo = cs.find((x) => x.ingles === 'Warlock' && x.version === ed)!;
      const tipo = brujo.elecciones?.find((e) => e.nombre === 'Eldritch Invocations')?.tipo[0] ?? '';
      expect(os.filter((x) => x.version === ed && x.tipos.includes(tipo)).length, ed).toBeGreaterThan(20);
    }
  });

  it('los trasfondos: los de 2024 reparten +2/+1 y enlazan su dote de origen', () => {
    const ts = trasfondos as unknown as Extract<EntradaCompendio, { categoria: 'trasfondo' }>[];
    expect(ts.filter((x) => x.version === '2014').length).toBeGreaterThan(80);
    expect(ts.filter((x) => x.version === '2024').length).toBeGreaterThan(50);
    const ids = new Set(dotes.map((x) => x.id));
    for (const x of ts.filter((y) => y.fuente === 'XPHB')) {
      expect(x.eleccion, x.nombre).toEqual(expect.objectContaining({ puntos: 3, maxPorCar: 2 }));
      expect(x.habilidades, x.nombre).toHaveLength(2);
      expect(ids.has(x.doteId ?? ''), x.nombre).toBe(true);
    }
    expect(ts.find((x) => x.nombre === 'Acolyte' && x.version === '2014')?.rasgo).toBe('Shelter of the Faithful');
  });

  it('los conjuros de bg3.wiki que siguen existiendo conservan su id', () => {
    const ids = new Set(hechizos.map((x) => x.id));
    for (const id of ['conjuro:fireball', 'conjuro:shield-spell', 'conjuro:bless', 'conjuro:cure-wounds']) expect(ids, id).toContain(id);
  });

  it('no entra nada mágico: los objetos son comunes, sin bonos ni efectos', () => {
    for (const x of objetos) {
      expect(x.objeto.rareza, x.nombre).toBe('común');
      expect(x.objeto.bonoMagico, x.nombre).toBeUndefined();
      expect(x.objeto.modificadores, x.nombre).toBeUndefined();
      expect(x.objeto.danosExtra, x.nombre).toBeUndefined();
    }
  });

  it('los objetos tienen datos utilizables', () => {
    for (const x of objetos) {
      expect(validarObjeto(estadoInicial(), { ...x.objeto, id: '', cantidad: 1, propietario: { tipo: 'alijo' }, equipadoEn: null } as never), x.nombre).toBeNull();
      expect(x.objeto.pesoKg, x.nombre).toBeGreaterThan(0);
      expect(x.objeto.valorPo, x.nombre).toBeGreaterThan(0);
      if (x.categoria === 'arma') {
        expect(parsearFormula(x.objeto.dado ?? '', CASEROS), x.nombre).not.toBeNull();
        expect(x.iconoArchivo, x.nombre).toMatch(/^armas\/.+\.png$/);
      }
    }
  });

  it('todos los modificadores apuntan a algo que la hoja conoce', () => {
    const mods = todas.flatMap((x) => (esObjeto(x) || x.categoria === 'clase' ? [] : x.categoria === 'conjuro' ? x.conjuro.efecto?.modificadores ?? [] : x.modificadores));
    expect(mods.length).toBeGreaterThan(50);
    for (const m of mods) expect(DEF_OBJETIVO[m.objetivo], m.objetivo).toBeTruthy();
  });

  it('las tiradas de conjuros se pueden tirar y sus niveles son válidos', () => {
    for (const x of todas) {
      if (x.categoria !== 'conjuro') continue;
      expect(x.conjuro.nivel, x.nombre).toBeGreaterThanOrEqual(0);
      expect(x.conjuro.nivel, x.nombre).toBeLessThanOrEqual(9);
      for (const t of x.tiradas ?? []) expect(parsearFormula(t.formula, CASEROS), `${x.nombre} ${t.formula}`).not.toBeNull();
      if (x.mecanica === 'tirada') expect(x.tiradas?.length, x.nombre).toBeGreaterThan(0);
    }
  });

  it('no se cuelan páginas que no son conjuros y todos los conjuros tienen coste', () => {
    const nombres = hechizos.map((x) => x.nombre);
    for (const no of ['Concentration', 'Spells', 'Ritual spell', 'Non-Player Characters']) expect(nombres).not.toContain(no);
    for (const x of hechizos) expect(x.coste, x.nombre).toBeTruthy();
  });

  it('cada clase trae su dado de golpe de 5e, su característica principal y dos salvaciones', () => {
    for (const x of clases as unknown as Extract<EntradaCompendio, { categoria: 'clase' }>[]) {
      expect(x.categoria, x.nombre).toBe('clase');
      expect(x.dadoGolpe, x.nombre).toBe(datosClase(x.nombre)?.dadoGolpe);
      expect(x.principal, x.nombre).toBeTruthy();
      expect(x.salvaciones, x.nombre).toHaveLength(2);
      expect(x.descripcion, x.nombre).toBeTruthy();
    }
  });

  it('cada ficha se puede añadir a un personaje, pasa la validación y la hoja se calcula', () => {
    const e0 = estadoInicial();
    const pj = e0.personajes[0];
    for (const x of todas) {
      // Lo que ya trae el personaje de ejemplo no se puede añadir dos veces
      if (tieneEntrada(e0, pj.id, x)) continue;
      const e = anadirEntrada(e0, pj.id, x, { id: 'h-prueba', actor: 'DM', ...eleccionPara(x) });
      const p = e.personajes.find((q) => q.id === pj.id)!;
      const rasgo = p.habilidades?.find((h) => h.id === 'h-prueba');
      if (rasgo) expect(validarHabilidad(rasgo), x.nombre).toBeNull();
      const h = hoja(e, p);
      expect(Number.isFinite(h.ca.total) && Number.isFinite(h.pvMax.total) && Number.isFinite(h.velocidad.caminar.total), x.nombre).toBe(true);
    }
  });
});
