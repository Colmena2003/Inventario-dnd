// Comprueba los JSON generados por scripts/scraper-bg3.ts, no el código: si la wiki cambia o el scraper falla,
// se nota aquí antes de que llegue a la mesa.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../semilla';
import { datosClase, DEF_OBJETIVO } from '../../domain/catalogo';
import { anadirEntrada, esObjeto, soloConsulta, tieneEntrada, type EntradaCompendio, type EntradaObjeto, type EntradaOpcion, type EntradaDote } from '../../domain/compendio';
import { CASEROS, parsearFormula } from '../../domain/dados';
import { hoja } from '../../domain/hoja';
import { validarHabilidad } from '../../domain/habilidades';
import { validarObjeto } from '../../domain/objetos';
import { conBase } from '../../domain/objetosMagicos';
import clases from './clases.json';
import dotes from './dotes.json';
import hechizos from './hechizos.json';
import objetosJson from './objetos.json';
import magicosJson from './magicos.json';
import condiciones from './condiciones.json';
import trasfondos from './trasfondos.json';
import razas from './razas.json';
import opciones from './opciones.json';

const objetos = objetosJson as unknown as EntradaObjeto[];
// Los que van sobre otro objeto («+1 Weapon») se prueban hechos sobre su primera base; todas, en objetosMagicos.test.ts
const porId = new Map(objetos.map((x) => [x.id, x]));
const magicos = (magicosJson as unknown as EntradaObjeto[]).map((x) => (x.bases ? conBase(x, porId.get(x.bases[0])!) : x));
const todas = [...hechizos, ...dotes, ...razas, ...clases, ...objetos, ...magicos, ...trasfondos, ...condiciones, ...opciones] as unknown as EntradaCompendio[];

/** Lo que pide cada ficha al añadirla: se elige lo primero que valga. */
function eleccionPara(x: EntradaCompendio) {
  const el = x.categoria === 'dote' || x.categoria === 'raza' || x.categoria === 'trasfondo' ? x.eleccion : undefined;
  // Con tope por característica (trasfondo de 2024: +2 como mucho), el resto va a la siguiente
  const reparto = el ? { reparto: el.maxCada ? { [el.opciones[0]]: el.maxCada, [el.opciones[1]]: el.puntos - el.maxCada } : { [el.opciones[0]]: el.puntos } } : {};
  const habilidades = (x.categoria === 'dote' || x.categoria === 'raza' || x.categoria === 'trasfondo') && x.eligeHabilidades
    ? { habilidades: (['sigilo', 'arcanos', 'historia', 'medicina', 'religion', 'naturaleza'] as const).slice(0, x.eligeHabilidades) as never }
    : {};
  // Resistencia a elegir (A2.12): las primeras de su lista o, si la fija la lista de conjuros, la primera lista
  const r = (x.categoria === 'dote' || x.categoria === 'raza') ? x.eligeResistencia : undefined;
  const resistencias = r ? (r.segunLista ? { conjuros: { lista: 0 } } : { resistencias: r.de.slice(0, r.cuantas) }) : {};
  // La opción que se elige al coger la dote (Strike of the Giants): la primera
  // (las primeras si pide varias; las de clase, con las opciones del compendio)
  const o = x.categoria === 'dote' || x.categoria === 'opcion' ? x.eligeOpcion : undefined;
  const opcion = !o ? {} : {
    ...((o.cuantas ?? 1) > 1 ? { opcionesDote: o.opciones.slice(0, o.cuantas) } : { opcion: o.opciones[0] }),
    ...(o.deClase ? { opcionesClase: opciones as unknown as EntradaOpcion[] } : {}),
    ...(o.car ? { carOpcion: o.car[0] } : {}),
    ...(o.deDote ? { dotes: dotes as unknown as EntradaDote[] } : {}),
  };
  return { ...reparto, ...habilidades, ...resistencias, ...opcion };
}

describe('datos del compendio', () => {
  it('tiene lo que se espera', () => {
    expect(objetos.length).toBeGreaterThan(450);
    expect(trasfondos.filter((x) => x.version === '2024').length).toBeGreaterThan(60);
    expect(condiciones.filter((x) => x.version === '2014').length).toBe(17);
    expect(objetos.filter((x) => x.clase === 'pocion').length).toBeGreaterThan(80);
    expect(objetos.filter((x) => x.clase === 'oficio').length).toBe(34);
    expect(objetos.filter((x) => x.clase === 'arma' && x.version === '2024').length).toBe(38);
    expect(objetos.filter((x) => x.clase === 'armadura' && x.version === '2014').length).toBe(13);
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
    expect(cs.find((x) => x.ingles === 'Fighter' && x.version === '2024')?.elecciones?.map((e) => e.nombre)).toEqual(['Weapon Mastery', 'Fighting Style', 'Epic Boon']);
    // Maestría con armas de 2024 (PHB 2024, Weapon Mastery): cuántas por nivel y qué armas admite cada clase
    const maestria = (ingles: string) => cs.find((x) => x.ingles === ingles && x.version === '2024')?.elecciones?.find((e) => e.nombre === 'Weapon Mastery');
    expect(maestria('Fighter')?.porNivel).toEqual({ 1: 3, 4: 4, 10: 5, 16: 6 });
    expect(maestria('Barbarian')?.porNivel).toEqual({ 1: 2, 4: 3, 10: 4 });
    expect(maestria('Rogue')?.porNivel).toEqual({ 1: 2 });
    expect(maestria('Barbarian')?.opciones?.some((o) => o.arma === 'Longbow')).toBe(false);
    expect(maestria('Rogue')?.opciones?.map((o) => o.arma)).toEqual(expect.arrayContaining(['Rapier', 'Hand Crossbow', 'Shortbow']));
    expect(maestria('Rogue')?.opciones?.some((o) => o.arma === 'Longsword')).toBe(false);
    expect(maestria('Fighter')?.opciones).toHaveLength(38);
    expect(cs.find((x) => x.ingles === 'Fighter' && x.version === '2014')?.elecciones?.some((e) => e.nombre === 'Weapon Mastery')).toBe(false);
    expect(cs.find((x) => x.ingles === 'Barbarian' && x.version === '2014')?.id).toBe('clase:barbarian');
  });

  it('los conjuros de bg3.wiki que siguen existiendo conservan su id', () => {
    const ids = new Set(hechizos.map((x) => x.id));
    for (const id of ['conjuro:fireball', 'conjuro:shield-spell', 'conjuro:bless', 'conjuro:cure-wounds']) expect(ids, id).toContain(id);
  });

  it('lo mágico son solo pociones: el resto es común, sin bonos ni efectos', () => {
    for (const x of objetos) {
      if (x.clase === 'pocion') continue;
      expect(x.objeto.rareza, x.nombre).toBe('común');
      expect(x.objeto.bonoMagico, x.nombre).toBeUndefined();
      expect(x.objeto.modificadores, x.nombre).toBeUndefined();
      expect(x.objeto.danosExtra, x.nombre).toBeUndefined();
    }
  });

  it('los objetos tienen datos utilizables', () => {
    for (const x of objetos) {
      expect(validarObjeto(estadoInicial(), { ...x.objeto, id: '', cantidad: 1, propietario: { tipo: 'alijo' }, equipadoEn: null } as never), x.nombre).toBeNull();
      expect(x.objeto.pesoKg, x.nombre).toBeGreaterThanOrEqual(0);
      expect(x.objeto.valorPo, x.nombre).toBeGreaterThanOrEqual(0);
      if (x.clase === 'arma' && x.objeto.dado && !/^\d+$/.test(x.objeto.dado)) expect(parsearFormula(x.objeto.dado, CASEROS), x.nombre).not.toBeNull();
      if (x.clase === 'arma' || x.clase === 'armadura') expect(x.objeto.valorPo, x.nombre).toBeGreaterThan(0);
    }
  });

  it('todos los modificadores apuntan a algo que la hoja conoce', () => {
    const mods = todas.flatMap((x) => (esObjeto(x) || x.categoria === 'clase' || x.categoria === 'condicion' ? [] : x.categoria === 'conjuro' ? x.conjuro.efecto?.modificadores ?? [] : x.modificadores));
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

  it('un paquete llega como bolsa con su contenido dentro', () => {
    const e0 = estadoInicial();
    const pj = e0.personajes[0];
    const pack = objetos.find((x) => x.nombre === "Explorer's Pack" && x.version === '2024')!;
    const e = anadirEntrada(e0, pj.id, pack, { id: 'x', actor: 'DM' });
    const bolsa = e.objetos.find((o) => o.nombre === "Explorer's Pack")!;
    expect(bolsa.contenedor).toBeTruthy();
    const dentro = e.objetos.filter((o) => o.dentroDe === bolsa.id);
    expect(dentro.map((o) => o.nombre)).toContain('Rope');
    expect(dentro.find((o) => o.nombre === 'Torch')?.cantidad).toBe(10);
  });

  it('cada ficha se puede añadir a un personaje, pasa la validación y la hoja se calcula', () => {
    const e0 = estadoInicial();
    const pj = e0.personajes[0];
    for (const x of todas) {
      // Lo que ya trae el personaje de ejemplo no se puede añadir dos veces
      if (tieneEntrada(e0, pj.id, x) || soloConsulta(x)) continue;
      // Un carro o un barco no caben en la mochila: la app avisa del sobrepeso, y es lo correcto
      if (esObjeto(x) && x.objeto.pesoKg > 60) continue;
      // Los mágicos, puestos y sintonizados, en domain/objetosMagicos.test.ts
      if (x.categoria === 'magico') continue;
      const e = anadirEntrada(e0, pj.id, x, { id: 'h-prueba', actor: 'DM', ...eleccionPara(x) });
      const p = e.personajes.find((q) => q.id === pj.id)!;
      const rasgo = p.habilidades?.find((h) => h.id === 'h-prueba');
      if (rasgo) expect(validarHabilidad(rasgo), x.nombre).toBeNull();
      const h = hoja(e, p);
      expect(Number.isFinite(h.ca.total) && Number.isFinite(h.pvMax.total) && Number.isFinite(h.velocidad.caminar.total), x.nombre).toBe(true);
    }
  });
});

describe('los textos llegan enteros', () => {
  // Las siglas de los libros salían en lugar del nombre: «choose one of the following armor models: EFA, EFA, or EFA»
  it('ninguna sigla de libro ocupa el sitio de un nombre', () => {
    const siglas = [...new Set(todas.map((x) => (x as { fuente?: string }).fuente ?? '').filter((f) => /^[A-Za-z]{3,}$/.test(f)))];
    expect(siglas).toEqual(expect.arrayContaining(['EFA', 'RHW', 'FRHoF', 'XPHB', 'BMT']));
    // Se quitan las citas de página del propio libro («DMG p143»)
    const mala = new RegExp(`(?<![/%\\w])(?:${siglas.join('|')})\\b(?![/%]| p\\d)`);
    const textos = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(textos)
      : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => (k === 'descripcion' && typeof x === 'string' ? [x] : textos(x))) : []);
    expect(todas.flatMap((x) => textos(x).filter((t) => mala.test(t)).map((t) => `${x.nombre}: ${mala.exec(t)![0]}`))).toEqual([]);
  });

  it('los modelos de armadura del artífice de 2024 y las cartas de la baraja llevan su nombre', () => {
    const texto = JSON.stringify(clases);
    expect(texto).toContain('armor models: Dreadnaught, Guardian, or Infiltrator');
    expect(texto).toContain('you can expend one use of your Channel Divinity and invoke one of the following effects');
    expect(magicos.find((x) => x.nombre === 'Deck of Wonder')!.descripcion).toContain('14 | Beginning');
  });
});
