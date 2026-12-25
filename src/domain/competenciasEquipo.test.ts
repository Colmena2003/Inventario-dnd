import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaClase, EntradaCompendio } from './compendio';
import { CLASES_EQUIPO, competenciasEquipo, competenteConArma, competenteConArmadura, leerCompetencias } from './competenciasEquipo';
import { baseDeMetodo, borradorVacio, construirPersonaje, pendientes, vistaPrevia, type Borrador } from './creador';
import { HERRAMIENTAS_LADRON } from './decisiones';
import { equipoDe, objetosDeCategoria, type EleccionEquipo, type ItemEq } from './equipoInicial';
import { cambiarEdicion, type Edicion } from './ediciones';
import { hoja } from './hoja';
import { idiomasDe } from './idiomas';
import { catalogoDe } from './progresion';
import type { Estado, HabilidadPj, Objeto, Personaje } from './tipos';

// [5e] C-3.2: con qué armas, armaduras y herramientas es competente cada personaje, sacado de sus rasgos, y lo que
// pasa en la hoja si usa algo sin competencia.
const todo = [clases, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c14 = catalogoDe(todo, '2014');
const c24 = catalogoDe(todo, '2024');
const e0 = estadoInicial();
let n = 0;
const ids = () => `c${n++}`;
const clase = (id: string) => (clases as unknown as EntradaClase[]).find((c) => c.id === id)!;
const rasgoSub = (claseId: string, sub: RegExp, rasgo: string): HabilidadPj => {
  const r = clase(claseId).subclases!.find((s) => sub.test(s.nombre))!.rasgos!.find((x) => x.nombre === rasgo)!;
  // Con sus modificadores del compendio, como llegan a la ficha (la nota «Competencia con …» en español)
  return { id: ids(), nombre: r.nombre, tipo: 'subclase', descripcion: r.descripcion, modificadores: (r as { modificadores?: HabilidadPj['modificadores'] }).modificadores };
};
const rasgoClase = (c: EntradaClase): HabilidadPj => {
  const k = c.competencias!;
  const descripcion = ([['Armaduras', k.armaduras], ['Armas', k.armas], ['Herramientas', k.herramientas]] as const).filter(([, l]) => l.length).map(([t, l]) => `${t}: ${l.join(', ')}`).join('\n');
  return { id: ids(), nombre: `Competencias de ${c.nombre}`, tipo: 'clase', descripcion, compendioId: `${c.id}:competencias` };
};
const pj = (claseNombre: string, habilidades: HabilidadPj[], extra: Partial<Personaje> = {}): Personaje =>
  ({ ...e0.personajes[0], id: 'pj-c', clases: [{ clase: claseNombre, nivel: 3 }], habilidades, ...extra });
function eleccionAuto(...idsClase: string[]): EleccionEquipo {
  const e: EleccionEquipo = { opciones: {}, categorias: {} };
  const pon = (items: ItemEq[], k: string) => items.forEach((it, i) => {
    if (it.tipo === 'cat') e.categorias[`${k}:${i}`] = Array.from({ length: it.n }, () => objetosDeCategoria(idsClase[0].endsWith('-2024') ? c24 : c14, it.categoria)[0].id);
  });
  for (const id of idsClase) {
    const d = equipoDe(id);
    if (!d) continue;
    pon(d.fijo, `${id}:fijo`);
    d.grupos.forEach((g, i) => { const op = g.opciones[0]; e.opciones[`${id}:${i}`] = op.clave; pon(op.items, `${id}:${i}:${op.clave}`); });
  }
  return e;
}
const arma = (nombre: string, extra: Partial<Objeto> = {}) => ({ nombre, ...extra });

const creado = (cat: typeof c14, b: Borrador) => competenciasEquipo(construirPersonaje(e0, b, cat, ids));

describe('leer competencias', () => {
  it('en español (multiclase, razas) y en inglés (rasgos), sin lo que es a elegir', () => {
    expect(leerCompetencias('Armadura ligera y media, escudos, armas sencillas y marciales')).toEqual({ armas: ['sencillas', 'marciales'], armaduras: ['ligera', 'media', 'escudos'], herramientas: [] });
    expect(leerCompetencias('Armadura ligera, herramientas de ladrón y de manitas').herramientas).toEqual(['herramientas de ladrón', 'herramientas de manitas']);
    expect(leerCompetencias('hacha de batalla, hacha de mano, martillo ligero, martillo de guerra, 1 herramienta a elegir')).toEqual({ armas: ['battleaxe', 'handaxe', 'light-hammer', 'warhammer'], armaduras: [], herramientas: [] });
    expect(leerCompetencias('light and medium armor').armaduras).toEqual(['ligera', 'media']);
    expect(leerCompetencias("Choose one type of Artisan's Tools or Musical Instrument").herramientas).toEqual([]);
    expect(leerCompetencias('armas marciales cuerpo a cuerpo que no sean a dos manos ni pesadas').armas).toEqual(['marciales:cac-una-mano']);
    expect(leerCompetencias('armas marciales a distancia').armas).toEqual(['marciales:distancia']);
    expect(leerCompetencias("heavy armor and smith's tools")).toEqual({ armas: [], armaduras: ['pesada'], herramientas: ['herramientas de herrero'] });
  });
});

describe('competencias de cada personaje', () => {
  it('mago 2014: solo sus cinco armas y sin armadura', () => {
    const c = competenciasEquipo(pj('Mago', [rasgoClase(clase('clase:wizard'))]), '2014');
    expect(c.armas).toEqual(['dagger', 'dart', 'sling', 'quarterstaff', 'light-crossbow']);
    expect(c.armaduras).toEqual([]);
    expect(competenteConArma(c, arma('Daga'))).toBe(true);
    expect(competenteConArma(c, arma('Longsword +1'))).toBe(false);
    expect(competenteConArmadura(c, 'ligera')).toBe(false);
  });

  it('clérigo de la Vida 2014: armadura pesada por su dominio; Hojacantante 2024: marciales de una mano', () => {
    const vida = competenciasEquipo(pj('Clérigo', [rasgoClase(clase('clase:cleric')), rasgoSub('clase:cleric', /^Life Domain/, 'Bonus Proficiency')]), '2014');
    expect(vida.armaduras).toEqual(['ligera', 'media', 'escudos', 'pesada']);
    const hoja24 = competenciasEquipo(pj('Mago', [rasgoClase(clase('clase:wizard-2024')), rasgoSub('clase:wizard-2024', /^Bladesinger/, 'Training in War and Song')]));
    expect(competenteConArma(hoja24, arma('Rapier'))).toBe(true);
    expect(competenteConArma(hoja24, arma('Greatsword'))).toBe(false);
    expect(competenteConArma(hoja24, arma('Longbow'))).toBe(false);
  });

  it('pícaro 2024: marciales sutiles o ligeras, no las demás', () => {
    const c = competenciasEquipo(pj('Pícaro', [rasgoClase(clase('clase:rogue-2024'))]));
    expect(competenteConArma(c, arma('Rapier'))).toBe(true);
    expect(competenteConArma(c, arma('Scimitar'))).toBe(true);
    expect(competenteConArma(c, arma('Longsword'))).toBe(false);
  });

  it('Pícaro 10 / Guerrero 4 creado con el creador: lo del pícaro más lo de multiclase del guerrero', () => {
    const rogue = c14.clases.find((x) => x.id === 'clase:rogue')!;
    const b: Borrador = {
      ...borradorVacio(e0), edicion: '2014', metodo: 'estandar', base: baseDeMetodo('estandar'), equipoListo: true, nombre: 'Doble filo',
      claseId: 'clase:rogue', razaId: 'raza:human', trasfondoId: 'trasfondo:soldier', nivel: 1, inicial: eleccionAuto('clase:rogue', 'trasfondo:soldier'),
      niveles: [{ habilidades: ['sigilo', 'juegoDeManos', 'percepcion', 'engano'], experto: ['sigilo', HERRAMIENTAS_LADRON] }],
      extras: [{ claseId: 'clase:fighter', nivel: 1, niveles: [{ elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }] }],
    };
    expect(rogue).toBeTruthy();
    const c = competenciasEquipo(construirPersonaje(e0, b, c14, ids));
    expect(c.armaduras?.sort()).toEqual(['escudos', 'ligera', 'media']);
    expect(c.armas).toEqual(expect.arrayContaining(['sencillas', 'marciales', 'rapier']));
    expect(c.herramientas).toContain('herramientas de ladrón');
  });

  it('monje kensei 2014 de nivel 6 creado con el creador: pide sus armas y su útil, y los tiene', () => {
    const monk = c14.clases.find((x) => x.id === 'clase:monk')!;
    const kensei = monk.subclases!.find((s) => s.id === 'subclase:monk-kensei-xge')!;
    const b: Borrador = {
      ...borradorVacio(e0), edicion: '2014', metodo: 'estandar', base: baseDeMetodo('estandar'), equipoListo: true, nombre: 'Kensei',
      claseId: 'clase:monk', razaId: 'raza:human', trasfondoId: 'trasfondo:soldier', nivel: 6, inicial: eleccionAuto('clase:monk', 'trasfondo:soldier'),
      niveles: [{ habilidades: ['acrobacias', 'sigilo'] }, {}, { subclaseId: kensei.id }, { mejora: { doteId: 'dote:ability-improvement', reparto: { des: 2 } } }, {}, {}],
    };
    const falta = Object.values(pendientes(e0, b, c14)).flat().join(' · ');
    for (const t of ['Arma kensei cuerpo a cuerpo', 'Arma kensei a distancia', 'Camino del pincel', 'Otra arma kensei (nivel 6)']) expect(falta).toContain(t);
    b.niveles[2] = { subclaseId: kensei.id, elecciones: { 'Arma kensei cuerpo a cuerpo': [{ nombre: 'Espada larga' }], 'Arma kensei a distancia': [{ nombre: 'Arco largo' }], 'Camino del pincel': [{ nombre: 'Útiles de calígrafo' }] } };
    b.niveles[5] = { elecciones: { 'Otra arma kensei (nivel 6)': [{ nombre: 'Cimitarra' }] } };
    expect(Object.values(pendientes(e0, b, c14)).flat()).toEqual([]);
    const c = competenciasEquipo(construirPersonaje(e0, b, c14, ids));
    for (const a of ['Longsword', 'Longbow', 'Scimitar']) expect(competenteConArma(c, arma(a))).toBe(true);
    expect(competenteConArma(c, arma('Rapier'))).toBe(false);
    expect(c.herramientas).toContain('útiles de calígrafo');
  });

  it('monje con trasfondo Soldado, 2014 y 2024: el juego y el instrumento elegidos llegan a la ficha, y sin elegir se crea igual', () => {
    for (const [cat, v, raza] of [[c14, '', 'raza:human'], [c24, '-2024', 'raza:orc-2024']] as const) {
      const claseId = `clase:monk${v}`, trasfondoId = `trasfondo:soldier${v}`;
      const b: Borrador = {
        ...borradorVacio(e0), edicion: cat.edicion, metodo: 'estandar', base: baseDeMetodo('estandar'), equipoListo: true, nombre: 'Laúd',
        claseId, trasfondoId, razaId: raza, nivel: 1, inicial: eleccionAuto(claseId, trasfondoId), niveles: [{ habilidades: ['acrobacias', 'sigilo'] }],
        ...(v ? { trasfondo: { reparto: { fue: 2, con: 1 } } } : {}),
        herramientas: { [claseId]: ['instrumento musical (laúd)', 'herramientas de herrero'], [trasfondoId]: ['juego de dados'], 'clase:bard': ['instrumento musical (lira)'] },
      };
      const p = creado(cat, b);
      expect(p.herramientas).toEqual(expect.arrayContaining(['instrumento musical (laúd)', 'juego de dados']));
      expect(p.herramientas).not.toContain('herramientas de herrero');
      expect(p.herramientas).not.toContain('instrumento musical (lira)');
      expect(creado(cat, { ...b, herramientas: undefined }).herramientas).not.toContain('juego de dados');
    }
  });

  it('enano de las colinas (nota de la raza) y dote Heavily Armored', () => {
    const raza = (razas as unknown as { nombre: string; modificadores: HabilidadPj['modificadores'] }[]).find((r) => r.nombre === 'Dwarf (Hill)')!;
    const dote = (dotes as unknown as { nombre: string; modificadores: HabilidadPj['modificadores'] }[]).find((d) => d.nombre === 'Heavily Armored')!;
    const c = competenciasEquipo(pj('Mago', [rasgoClase(clase('clase:wizard')), { id: 'r', nombre: raza.nombre, tipo: 'raza', modificadores: raza.modificadores }, { id: 'd', nombre: dote.nombre, tipo: 'dote', modificadores: dote.modificadores }]));
    expect(c.armas).toEqual(expect.arrayContaining(['battleaxe', 'warhammer']));
    expect(c.armaduras).toEqual(['pesada']);
  });

  it('una ficha sin el rasgo de competencias (hecha antes o a mano) las saca de su clase; la multiclase, reducidas', () => {
    expect(competenciasEquipo(pj('Mago', []), '2014').armas).toEqual(['dagger', 'dart', 'sling', 'quarterstaff', 'light-crossbow']);
    const m = competenciasEquipo(pj('Mago', [], { clases: [{ clase: 'Mago', nivel: 3 }, { clase: 'Guerrero', nivel: 1 }] }), '2024');
    expect(m.armas).toEqual(['sencillas', 'marciales']);
    expect(m.armaduras).toEqual(['ligera', 'media', 'escudos']);
  });

  it('fichas a mano: la raza (2014) y la subclase escritas cuentan, solo en su clase', () => {
    const brom = competenciasEquipo(pj('Clérigo', [], { raza: 'Enano de las montañas', edicion: '2014', clases: [{ clase: 'Clérigo', nivel: 5, subclase: 'Dominio de la Vida' }] }));
    expect(brom.armaduras).toEqual(['ligera', 'media', 'escudos', 'pesada']);
    expect(brom.armas).toEqual(expect.arrayContaining(['warhammer']));
    const mago = competenciasEquipo(pj('Mago', [], { edicion: '2014', clases: [{ clase: 'Mago', nivel: 5, subclase: 'Magia de guerra' }] }));
    expect(mago.armaduras).toEqual([]);
  });

  it('la tabla de clases dice lo mismo que el compendio (armaduras, armas y herramientas fijas, las dos ediciones)', () => {
    for (const c of clases as unknown as EntradaClase[]) {
      const t = CLASES_EQUIPO.find((x) => x.re.test(c.nombre))!;
      const ed = c.version === '2024' ? '2024' : '2014';
      const deTabla = leerCompetencias(t[ed]);
      const delCompendio = { armaduras: leerCompetencias(c.competencias!.armaduras.join(', '), 'armadura').armaduras, armas: leerCompetencias(c.competencias!.armas.join(', '), 'armas').armas.filter((x) => x !== 'armas-de-fuego'), herramientas: leerCompetencias(c.competencias!.herramientas.join(', '), 'herramientas').herramientas };
      expect([c.nombre, ed, deTabla.armaduras.sort(), deTabla.armas.sort(), deTabla.herramientas.sort()]).toEqual([c.nombre, ed, delCompendio.armaduras.sort(), delCompendio.armas.sort(), delCompendio.herramientas.sort()]);
    }
  });

  it('sin ninguna clase conocida no se sabe: competente con todo, como antes', () => {
    const c = competenciasEquipo(pj('Mago', [], { clases: [{ clase: 'Cazador de dragones', nivel: 3 }] }));
    expect(c.armas).toBeNull();
    expect(competenteConArma(c, arma('Greatsword'))).toBe(true);
    expect(competenteConArmadura(c, 'pesada')).toBe(true);
  });

  it('lo añadido a mano en la ficha cuenta', () => {
    const c = competenciasEquipo(pj('Mago', [rasgoClase(clase('clase:wizard'))], { edicion: '2014', competencias: { armas: ['longsword'], armaduras: ['ligera'], herramientas: ["Thieves' Tools"] } }));
    expect(competenteConArma(c, arma('Espada larga'))).toBe(true);
    expect(competenteConArmadura(c, 'ligera')).toBe(true);
    expect(c.herramientas).toEqual(['herramientas de ladrón']);
  });
});

describe('en la hoja', () => {
  const ESPADA: Objeto = {
    id: 'o-espada', nombre: 'Longsword', rareza: 'común', cantidad: 1, icono: 'sword', categoria: 'Armas', tipo: 'arma', pesoKg: 1.5, valorPo: 15,
    propietario: { tipo: 'personaje', id: 'pj-c' }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 }, ranuraEquipo: 'cuerpoACuerpo',
    tipoArma: 'marcial', dado: '1d8', tipoDano: 'cortante', propiedades: ['versatil'], dadoVersatil: '1d10',
  } as Objeto;
  const CUERO: Objeto = {
    id: 'o-cuero', nombre: 'Leather', rareza: 'común', cantidad: 1, icono: 'armor', categoria: 'Armaduras', tipo: 'armadura', pesoKg: 5, valorPo: 10,
    propietario: { tipo: 'personaje', id: 'pj-c' }, equipadoEn: { ranura: 'armadura', indice: 0 }, ranuraEquipo: 'armadura', armadura: { tipo: 'ligera', caBase: 11 },
  } as Objeto;
  const ESCUDO: Objeto = {
    id: 'o-escudo', nombre: 'Shield', rareza: 'común', cantidad: 1, icono: 'shield', categoria: 'Armaduras', tipo: 'escudo', pesoKg: 3, valorPo: 10,
    propietario: { tipo: 'personaje', id: 'pj-c' }, equipadoEn: { ranura: 'distancia', indice: 1 }, ranuraEquipo: 'cuerpoACuerpo', bonoCa: 2,
  } as Objeto;
  const campana = (ed: Edicion, p: Personaje, objs: Objeto[]): Estado => cambiarEdicion({ ...e0, personajes: [p], objetos: objs }, ed);

  it('mago con espada larga: no suma la competencia y lo dice', () => {
    const e = campana('2014', pj('Mago', [rasgoClase(clase('clase:wizard'))], { edicion: '2014' }), [ESPADA]);
    const h = hoja(e, e.personajes[0]);
    const a = h.ataques[0];
    expect(a.bono.fuentes.some((f) => f.origen === 'Competencia')).toBe(false);
    expect(a.notas).toContain('Sin competencia: no suma tu bonificador por competencia');
    // Un guerrero sí
    const g = campana('2014', pj('Guerrero', [rasgoClase(clase('clase:fighter'))], { edicion: '2014' }), [ESPADA]);
    expect(hoja(g, g.personajes[0]).ataques[0].bono.fuentes.some((f) => f.origen === 'Competencia')).toBe(true);
  });

  it('mago con armadura de cuero: desventaja en FUE y DES y aviso de que no puede lanzar conjuros', () => {
    const e = campana('2014', pj('Mago', [rasgoClase(clase('clase:wizard'))], { edicion: '2014' }), [CUERO]);
    const h = hoja(e, e.personajes[0]);
    expect(h.armaduraSinComp).toBe('Leather');
    expect(h.salvaciones.des.desv).toContain('Leather sin competencia');
    expect(h.habilidades.sigilo.desv).toContain('Leather sin competencia');
    expect(h.salvaciones.sab.desv ?? []).not.toContain('Leather sin competencia');
    expect(h.avisos.some((x) => /no puede lanzar conjuros/.test(x))).toBe(true);
  });

  it('escudo sin competencia: 2024 no suma a la CA; 2014 cuenta como armadura sin competencia', () => {
    const mago24 = pj('Mago', [rasgoClase(clase('clase:wizard-2024'))], { edicion: '2024' });
    const sin = campana('2024', mago24, []);
    const con = campana('2024', mago24, [ESCUDO]);
    expect(hoja(con, con.personajes[0]).ca.total).toBe(hoja(sin, sin.personajes[0]).ca.total);
    expect(hoja(con, con.personajes[0]).armaduraSinComp).toBeNull();
    const e14 = campana('2014', pj('Mago', [rasgoClase(clase('clase:wizard'))], { edicion: '2014' }), [ESCUDO]);
    const h14 = hoja(e14, e14.personajes[0]);
    expect(h14.armaduraSinComp).toBe('Shield');
    expect(h14.ca.total).toBe(hoja(campana('2014', e14.personajes[0], []), e14.personajes[0]).ca.total + 2);
  });
});

describe('C-6: elecciones de subclase que antes no tenían menú', () => {
  const base14 = (claseId: string, nivel: number, niveles: Borrador['niveles']): Borrador => ({
    ...borradorVacio(e0), edicion: '2014', metodo: 'estandar', base: baseDeMetodo('estandar'), equipoListo: true, nombre: 'Prueba',
    claseId, razaId: 'raza:human', trasfondoId: 'trasfondo:soldier', nivel, inicial: eleccionAuto(claseId, 'trasfondo:soldier'), niveles,
  });
  const faltaDe = (b: Borrador) => Object.values(pendientes(e0, b, c14)).flat().join(' · ');

  it('bardo del Colegio del Saber 2014: pide sus tres competencias extra y las tiene', () => {
    const lore = clase('clase:bard').subclases!.find((s) => s.id === 'subclase:bard-lore')!;
    const bardo = (nivel: number, desde: number, hasta: number) => c14.conjuros.filter((x) => x.clases.includes('Bardo') && x.conjuro.nivel === nivel).slice(desde, hasta).map((x) => x.id);
    const b = base14('clase:bard', 3, [
      { habilidades: ['acrobacias', 'arcanos', 'engano'], conjuros: [...bardo(0, 0, 2), ...bardo(1, 0, 4)] }, { conjuros: bardo(1, 4, 5) }, { subclaseId: lore.id, conjuros: bardo(2, 0, 1), experto: ['acrobacias', 'arcanos'] },
    ]);
    for (const n of [1, 2, 3]) expect(faltaDe(b)).toContain(`Competencia extra ${n} de 3`);
    b.niveles[2] = { ...b.niveles[2], elecciones: { 'Competencia extra 1 de 3': [{ nombre: 'Medicina' }], 'Competencia extra 2 de 3': [{ nombre: 'Religión' }], 'Competencia extra 3 de 3': [{ nombre: 'Sigilo' }] } };
    expect(faltaDe(b)).toBe('');
    const p = vistaPrevia(e0, b, c14);
    const h = hoja({ ...e0, personajes: [p], objetos: [] }, p);
    for (const k of ['medicina', 'religion', 'sigilo'] as const) expect(h.habilidades[k].competente).toBe(true);
  });

  it('cerebro 2014: elige su juego y suma dos idiomas a elegir', () => {
    const mm = clase('clase:rogue').subclases!.find((s) => s.id === 'subclase:rogue-mastermind-xge')!;
    const b = base14('clase:rogue', 3, [{ habilidades: ['acrobacias', 'sigilo', 'engano', 'investigacion'], experto: ['acrobacias', 'sigilo'] }, {}, { subclaseId: mm.id }]);
    expect(faltaDe(b)).toContain('Juego del cerebro');
    b.niveles[2] = { ...b.niveles[2], elecciones: { 'Juego del cerebro': [{ nombre: 'Naipes' }] } };
    expect(faltaDe(b)).toBe('');
    const p = vistaPrevia(e0, b, c14);
    expect(competenciasEquipo(p).herramientas.join()).toMatch(/naipes/i);
    // Humano: Común y uno a elegir; soldado: ninguno; cerebro: dos más
    expect(idiomasDe(p, '2014').aElegir).toBe(3);
  });
});

describe('Competencia repetida por la raza y el trasfondo (2014)', () => {
  // [PHB 2014, cap. 4, Backgrounds] «If a character would gain the same proficiency from two different sources, he or she can
  // choose a different proficiency of the same kind (skill or tool) instead.»
  const semiorco = (mas: Partial<Borrador> = {}): Borrador => ({
    ...borradorVacio(e0), edicion: '2014', metodo: 'estandar', base: baseDeMetodo('estandar'), equipoListo: true, nombre: 'Gruñido',
    claseId: 'clase:fighter', razaId: 'raza:half-orc', trasfondoId: 'trasfondo:soldier', nivel: 1, inicial: eleccionAuto('clase:fighter', 'trasfondo:soldier'),
    niveles: [{ habilidades: ['percepcion', 'supervivencia'], elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }], ...mas,
  });
  const falta = (b: Borrador) => Object.values(pendientes(e0, b, c14)).flat().join(' · ');
  it('semiorco soldado: Intimidación por los dos lados; avisa y deja elegir otra', () => {
    expect(falta(semiorco())).toContain('Soldier: Intimidación ya te la da la raza: elige otra habilidad en su lugar');
    expect(falta(semiorco({ sustitutas: ['atletismo'] }))).toContain('Intimidación ya te la da la raza');
    const b = semiorco({ sustitutas: ['historia'] });
    expect(falta(b)).not.toContain('ya te la da la raza');
    const p = construirPersonaje(e0, b, c14, ids), h = hoja({ ...e0, personajes: [p] }, p);
    for (const k of ['historia', 'intimidacion', 'atletismo'] as const) expect(h.habilidades[k].competente, k).toBe(true);
  });
  it('sin repetir (humano soldado) no pide nada', () => {
    expect(falta(semiorco({ razaId: 'raza:human' }))).not.toContain('ya te la da la raza');
  });
});
