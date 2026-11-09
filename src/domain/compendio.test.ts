import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { anadirEntrada, filtrarCompendio, mejoraDeDote, opcionesColumna, ordenarCompendio, SIN_DATO, modsDeEleccion, tieneEntrada, variantesDe, type EntradaConjuro, type EntradaDote, type EntradaObjeto, type EntradaOpcion, type EntradaRaza, type EntradaTrasfondo } from './compendio';
import { borrarHabilidad, tipoAccion } from './habilidades';
import { espaciosDe, formulaLanzada, lanzarConjuro, opcionesLanzamiento } from './conjuros';
import { hoja } from './hoja';
import type { Personaje } from './tipos';

const base = { version: '2014' as const, descripcion: 'texto', wiki: 'https://bg3.wiki/wiki/x', automatizacion: 'completa' as const };
const dura: EntradaDote = { ...base, id: 'dote:tough', categoria: 'dote', nombre: 'Tough', modificadores: [{ objetivo: 'pvNivel', valor: 2 }] };
const atleta: EntradaDote = { ...base, id: 'dote:athlete', categoria: 'dote', nombre: 'Athlete', modificadores: [], eleccion: { opciones: ['fue', 'des'], puntos: 1 } };
const enana: EntradaRaza = {
  ...base, id: 'raza:gold', categoria: 'raza', nombre: 'Gold Dwarf', velocidad: 25, tamano: 'mediano',
  modificadores: [{ objetivo: 'resistencia', texto: 'veneno' }, { objetivo: 'pvNivel', valor: 1 }, { objetivo: 'ventaja', texto: 'Sigilo', aplicaA: ['hab:sigilo'] }],
};
const bola: EntradaConjuro = {
  ...base, id: 'conjuro:fireball', categoria: 'conjuro', nombre: 'Fireball', coste: 'Acción · Nivel 3', clases: ['Mago', 'Hechicero'], mecanica: 'salvacion',
  conjuro: { nivel: 3, escuela: 'Evocación', porNivel: '1d6' }, tiradas: [{ tipo: 'dano', formula: '8d6', etiqueta: 'fuego' }], salvacion: { car: 'des', cdConjuros: true, exito: 'mitad de daño' },
};
const truco: EntradaConjuro = { ...bola, id: 'conjuro:bolt', nombre: 'Fire Bolt', coste: 'Acción', conjuro: { nivel: 0, escalaTruco: true }, mecanica: 'tirada', salvacion: undefined, tiradas: [{ tipo: 'dano', formula: '1d10' }] };
const espada: EntradaObjeto = {
  ...base, id: 'arma:long', categoria: 'arma', nombre: 'Longsword', iconoUrl: 'https://x/compendio/long.webp',
  objeto: { nombre: 'Longsword', icono: 'sword', categoria: 'Armas', rareza: 'común', pesoKg: 1.35, valorPo: 40, tipo: 'arma', ranuraEquipo: 'cuerpoACuerpo', dado: '1d8', dadoVersatil: '1d10', tipoDano: 'cortante', propiedades: ['versatil'] },
};

const e0 = estadoInicial();
const pj = e0.personajes[0];
const op = { id: 'h1', actor: 'DM' };
const con = (p: Partial<Personaje>) => ({ ...e0, personajes: e0.personajes.map((x) => (x.id === pj.id ? { ...x, ...p } : x)) });
const de = (e: typeof e0) => e.personajes.find((x) => x.id === pj.id)!;

describe('añadir del compendio cambia la hoja', () => {
  it('una dote suma sus modificadores y al borrarla dejan de contar', () => {
    const antes = hoja(e0, pj).pvMax.total;
    const e1 = anadirEntrada(e0, pj.id, dura, op);
    const nivel = hoja(e1, de(e1)).nivel;
    expect(hoja(e1, de(e1)).pvMax.total).toBe(antes + 2 * nivel);
    const e2 = borrarHabilidad(e1, pj.id, 'h1');
    expect(hoja(e2, de(e2)).pvMax.total).toBe(antes);
  });

  it('una dote con elección pide el reparto y lo aplica', () => {
    expect(() => anadirEntrada(e0, pj.id, atleta, op)).toThrow(/repartir/);
    expect(() => modsDeEleccion(atleta.eleccion!, { fue: 2 })).toThrow(/Reparte 1/);
    expect(() => modsDeEleccion(atleta.eleccion!, { int: 1 })).toThrow(/no se puede/);
    const e1 = anadirEntrada(e0, pj.id, atleta, { ...op, reparto: { des: 1 } });
    expect(hoja(e1, de(e1)).car.des.total).toBe(hoja(e0, pj).car.des.total + 1);
  });

  it('una raza pone velocidad, tamaño y efectos, marca la ventaja en la tirada y sustituye a la anterior', () => {
    const e1 = anadirEntrada(e0, pj.id, enana, op);
    const h = hoja(e1, de(e1));
    expect(de(e1).raza).toBe('Gold Dwarf');
    expect(h.velocidad.caminar.base).toBe(25);
    expect(h.resistencias.map((r) => r.texto)).toContain('veneno');
    expect(h.habilidades.sigilo.vent).toContain('Gold Dwarf');
    const e2 = anadirEntrada(e1, pj.id, { ...enana, id: 'raza:shield', nombre: 'Shield Dwarf', modificadores: [] }, { ...op, id: 'h2' });
    expect(de(e2).habilidades!.filter((x) => x.tipo === 'raza' && x.compendioId)).toHaveLength(1);
    expect(hoja(e2, de(e2)).resistencias.map((r) => r.texto)).not.toContain('veneno');
  });

  it('borrar la raza del compendio devuelve velocidad y tamaño, y cambiarle el tipo no acumula dos razas', () => {
    const e1 = anadirEntrada(e0, pj.id, enana, op);
    const e2 = borrarHabilidad(e1, pj.id, 'h1');
    expect(de(e2)).toMatchObject({ raza: '' });
    expect(de(e2).velocidad).toBeUndefined();
    expect(de(e2).tamano).toBeUndefined();
    const retipada = { ...e1, personajes: e1.personajes.map((x) => (x.id === pj.id ? { ...x, habilidades: x.habilidades!.map((h) => (h.id === 'h1' ? { ...h, tipo: 'otro' as const } : h)) } : x)) };
    const e3 = anadirEntrada(retipada, pj.id, { ...enana, id: 'raza:shield', nombre: 'Shield Dwarf', modificadores: [] }, { ...op, id: 'h2' });
    expect(de(e3).habilidades!.filter((x) => x.compendioId?.startsWith('raza:')).map((x) => x.id)).toEqual(['h2']);
  });

  it('una raza del compendio no suma la visión deducida del nombre', () => {
    const elfa: EntradaRaza = { ...enana, id: 'raza:high-elf', nombre: 'High Elf', modificadores: [{ objetivo: 'sentido:oscuridad', valor: 40, fijar: true }] };
    const e1 = anadirEntrada(e0, pj.id, elfa, op);
    expect(hoja(e1, de(e1)).sentidos[0].pies).toBe(40);
  });

  it('Resilient da además competencia en la salvación elegida', () => {
    const resistente: EntradaDote = { ...dura, id: 'dote:resilient', nombre: 'Resilient', modificadores: [], eleccion: { opciones: ['con', 'sab'], puntos: 1, competenciaSalv: true } };
    const sinComp = con({ clases: [{ clase: 'Guerrero', nivel: 1 }] });
    const antes = hoja(sinComp, de(sinComp)).salvaciones.sab;
    const e1 = anadirEntrada(sinComp, pj.id, resistente, { ...op, reparto: { sab: 1 } });
    const s = hoja(e1, de(e1)).salvaciones.sab;
    expect(antes.competente).toBe(false);
    expect(s.competente).toBe(true);
  });

  it('elegir habilidades: pide las justas, sin repetir, y da competencia', () => {
    const habil: EntradaDote = { ...dura, id: 'dote:skilled', nombre: 'Skilled', modificadores: [], eligeHabilidades: 2 };
    expect(() => anadirEntrada(e0, pj.id, habil, op)).toThrow(/Elige 2/);
    expect(() => anadirEntrada(e0, pj.id, habil, { ...op, habilidades: ['sigilo', 'sigilo'] })).toThrow(/Elige 2/);
    const e1 = anadirEntrada(e0, pj.id, habil, { ...op, habilidades: ['sigilo', 'arcanos'] });
    expect(hoja(e1, de(e1)).habilidades.arcanos.competente).toBe(true);
  });

  it('un trasfondo de 2024 reparte +2/+1 o +1/+1/+1, da sus habilidades, deja su nombre y sustituye al anterior', () => {
    const acolito: EntradaTrasfondo = {
      ...base, version: '2024', id: 'trasfondo:acolyte-2024', categoria: 'trasfondo', nombre: 'Acolyte', habilidades: ['religion'],
      modificadores: [{ objetivo: 'compHab', texto: 'religion' }], eleccion: { opciones: ['int', 'sab', 'car'], puntos: 3, maxPorCar: 2 },
    };
    expect(() => anadirEntrada(e0, pj.id, acolito, { ...op, reparto: { sab: 3 } })).toThrow(/Como mucho \+2/);
    const e1 = anadirEntrada(e0, pj.id, acolito, { ...op, reparto: { sab: 2, car: 1 } });
    expect(de(e1).trasfondo).toBe('Acolyte');
    expect(de(e1).habilidades?.find((h) => h.id === 'h1')).toMatchObject({ tipo: 'origen', compendioId: 'trasfondo:acolyte-2024' });
    expect(hoja(e1, de(e1)).car.sab.total).toBe(hoja(e0, de(e0)).car.sab.total + 2);
    const sabio: EntradaTrasfondo = { ...acolito, id: 'trasfondo:sage-2024', nombre: 'Sage', eleccion: undefined };
    const e2 = anadirEntrada(e1, pj.id, sabio, { ...op, id: 'h2' });
    expect(de(e2).trasfondo).toBe('Sage');
    expect(de(e2).habilidades?.filter((h) => h.compendioId?.startsWith('trasfondo:')).map((h) => h.id)).toEqual(['h2']);
    expect(mejoraDeDote(acolito)).toBe('INT/SAB/CAR +2/+1');
  });

  it('una opción de clase entra como rasgo de clase con sus modificadores', () => {
    const arqueria: EntradaOpcion = {
      ...base, id: 'opcion:archery', categoria: 'opcion', nombre: 'Archery', tipoOpcion: 'Estilo de combate', tipos: ['FS:F'], clases: ['Guerrero'],
      modificadores: [{ objetivo: 'ataque:dist', valor: 2 }],
    };
    const e1 = anadirEntrada(e0, pj.id, arqueria, op);
    expect(de(e1).habilidades?.find((h) => h.id === 'h1')).toMatchObject({ tipo: 'clase', modificadores: [{ objetivo: 'ataque:dist', valor: 2 }] });
    expect(tieneEntrada(e1, pj.id, arqueria)).toBe(true);
  });

  it('una dote con usos los lleva a la ficha', () => {
    const suerte: EntradaDote = { ...dura, id: 'dote:lucky', nombre: 'Lucky', modificadores: [], usosMax: 3, recarga: 'Descanso largo' };
    const e1 = anadirEntrada(e0, pj.id, suerte, op);
    expect(de(e1).habilidades!.find((h) => h.id === 'h1')).toMatchObject({ usos: 3, usosMax: 3, recarga: 'Descanso largo' });
  });

  it('el tope de una dote no deja pasar de 20', () => {
    const conVeinte = con({ car: 20 });
    const actor: EntradaDote = { ...dura, id: 'dote:actor', nombre: 'Actor', modificadores: [{ objetivo: 'car:car', valor: 1, hasta: 20 }] };
    const e1 = anadirEntrada(conVeinte, pj.id, actor, op);
    expect(hoja(e1, de(e1)).car.car.total).toBe(20);
  });

  it('un arma se crea como objeto normal con su icono, y funciona al equiparla', () => {
    const e1 = anadirEntrada(e0, pj.id, espada, op);
    const o = e1.objetos[e1.objetos.length - 1];
    expect(o).toMatchObject({ nombre: 'Longsword', imagenUrl: espada.iconoUrl, dado: '1d8', edicion: '2014', cantidad: 1 });
    expect(o.propietario).toEqual({ tipo: 'personaje', id: pj.id });
    expect(o.fichaId).toBeTruthy();
  });

  it('no repite un rasgo, pero sí un objeto', () => {
    const e1 = anadirEntrada(e0, pj.id, dura, op);
    expect(() => anadirEntrada(e1, pj.id, dura, op)).toThrow(/ya tiene/);
    const e2 = anadirEntrada(anadirEntrada(e0, pj.id, espada, op), pj.id, espada, op);
    expect(e2.objetos.filter((o) => o.nombre === 'Longsword')).toHaveLength(2);
  });

  it('es pura: no toca el estado de entrada', () => {
    const copia = JSON.stringify(e0);
    anadirEntrada(e0, pj.id, enana, op);
    expect(JSON.stringify(e0)).toBe(copia);
  });
});

describe('lanzar conjuros respeta espacios y pacto', () => {
  const mago = (nivel: number) => anadirEntrada(con({ clases: [{ clase: 'Mago', nivel }], espaciosUsados: [], pactoUsados: 0, espaciosMax: undefined }), pj.id, bola, op);
  const brujo = (nivel: number) => anadirEntrada(con({ clases: [{ clase: 'Brujo', nivel }], espaciosUsados: [], pactoUsados: 0, espaciosMax: undefined }), pj.id, bola, op);

  it('ofrece los espacios libres de su nivel o superior', () => {
    const e = mago(7);
    const op3 = opcionesLanzamiento(de(e), 3);
    expect(op3.map((o) => o.nivel)).toEqual([3, 4]);
    expect(op3.every((o) => !o.pacto)).toBe(true);
    expect(opcionesLanzamiento(de(mago(3)), 3)).toEqual([]);
  });

  it('gasta el espacio elegido y, sin espacios, no se puede', () => {
    const e = mago(5);
    const e1 = lanzarConjuro(e, pj.id, 'h1', { nivel: 3 });
    expect(espaciosDe(de(e1)).niveles.find((n) => n.nivel === 3)!.usados).toBe(1);
    const e2 = lanzarConjuro(e1, pj.id, 'h1', { nivel: 3 });
    expect(() => lanzarConjuro(e2, pj.id, 'h1', { nivel: 3 })).toThrow(/No quedan/);
    expect(() => lanzarConjuro(e, pj.id, 'h1', { nivel: 2 })).toThrow(/nivel 3/);
  });

  it('el brujo gasta magia del pacto, a su nivel de pacto', () => {
    const e = brujo(5);
    const [o] = opcionesLanzamiento(de(e), 3);
    expect(o).toMatchObject({ pacto: true, nivel: 3, libres: 2 });
    const e1 = lanzarConjuro(e, pj.id, 'h1', { nivel: 3, pacto: true });
    expect(de(e1).pactoUsados).toBe(1);
    expect(de(e1).espaciosUsados ?? []).toEqual([]);
    expect(opcionesLanzamiento(de(brujo(3)), 3)).toEqual([]);
  });

  it('un truco no gasta nada', () => {
    const e = anadirEntrada(con({ clases: [{ clase: 'Mago', nivel: 1 }] }), pj.id, truco, op);
    expect(opcionesLanzamiento(de(e), 0)).toEqual([{ nivel: 0, pacto: false, libres: Infinity }]);
    expect(lanzarConjuro(e, pj.id, 'h1', { nivel: 0 })).toBe(e);
  });

  it('los dados crecen al subir de nivel el espacio y con el nivel en los trucos', () => {
    const r = de(mago(9)).habilidades!.find((h) => h.id === 'h1')!;
    expect(formulaLanzada(r, r.tiradas![0], 3, 9)).toBe('8d6');
    expect(formulaLanzada(r, r.tiradas![0], 5, 9)).toBe('10d6');
    const t = { conjuro: truco.conjuro } as Parameters<typeof formulaLanzada>[0];
    expect(formulaLanzada(t, { tipo: 'dano', formula: '1d10' }, 0, 4)).toBe('1d10');
    expect(formulaLanzada(t, { tipo: 'dano', formula: '1d10' }, 0, 5)).toBe('2d10');
    expect(formulaLanzada(t, { tipo: 'dano', formula: '1d10' }, 0, 17)).toBe('4d10');
  });

  it('el número fijo también sube (Proyectil mágico) y un dado distinto se suma aparte', () => {
    const misil = { conjuro: { nivel: 1, porNivel: '1d4+1' } };
    expect(formulaLanzada(misil, { tipo: 'dano', formula: '1d4+1' }, 1, 5)).toBe('1d4+1');
    expect(formulaLanzada(misil, { tipo: 'dano', formula: '1d4+1' }, 3, 5)).toBe('3d4+3');
    const cuchillo = { conjuro: { nivel: 1, porNivel: '1d6' } };
    expect(formulaLanzada(cuchillo, { tipo: 'dano', formula: '1d10' }, 2, 5)).toBe('1d10+1d6');
    expect(formulaLanzada({ conjuro: { nivel: 1 } }, { tipo: 'dano', formula: '2d6' }, 4, 5)).toBe('2d6');
  });

  it('un objeto que sube la característica no le gasta el tope a la dote', () => {
    const conDote = anadirEntrada(con({ fue: 19 }), pj.id, { ...dura, id: 'dote:h', nombre: 'Heavily Armoured', modificadores: [{ objetivo: 'car:fue', valor: 1, hasta: 20 }] }, op);
    const conEfecto = { ...conDote, personajes: conDote.personajes.map((x) => (x.id === pj.id ? { ...x, efectos: [{ id: 'e', nombre: 'Anillo', modificadores: [{ objetivo: 'car:fue' as const, valor: 2 }], duracion: { tipo: 'indefinida' as const } }] } : x)) };
    expect(hoja(conEfecto, de(conEfecto)).car.fue.total).toBe(22);
  });
});

describe('búsqueda', () => {
  const lista = [dura, enana, bola, espada];
  it('filtra por edición, categoría, clase y nivel, sin tildes ni mayúsculas', () => {
    expect(filtrarCompendio(lista, { categoria: 'dote' }).map((x) => x.nombre)).toEqual(['Tough']);
    expect(filtrarCompendio(lista, { columnas: { clases: ['Mago'] } }).map((x) => x.nombre)).toEqual(['Fireball']);
    expect(filtrarCompendio(lista, { columnas: { clases: ['Bardo'] } })).toEqual([]);
    expect(filtrarCompendio(lista, { texto: 'FIREB' })).toEqual([bola]);
    // El buscador es por nombre: lo que diga el texto de la ficha no cuenta
    expect(filtrarCompendio(lista, { texto: 'texto' })).toEqual([]);
  });

  it('cada columna filtra por lo que enseña: cualquiera de lo marcado, y todas las columnas a la vez', () => {
    const lento: EntradaConjuro = { ...bola, id: 'conjuro:lento', nombre: 'Lento', coste: 'Reacción', alcance: '9 m', conjuro: { nivel: 1, concentracion: true } };
    const lista = [bola, truco, lento];
    const nombres = (columnas: Record<string, string[]>) => filtrarCompendio(lista, { columnas }).map((x) => x.nombre);
    expect(nombres({ nivel: ['Truco', '3'] })).toEqual(['Fireball', 'Fire Bolt']);
    expect(nombres({ tiempo: ['Reacción'] })).toEqual(['Lento']);
    expect(nombres({ conc: ['Sí'] })).toEqual(['Lento']);
    expect(nombres({ tiempo: ['Acción'], nivel: ['3'] })).toEqual(['Fireball']);
    expect(nombres({ tiempo: ['Reacción'], nivel: ['3'] })).toEqual([]);
    expect(nombres({ alcance: [SIN_DATO] })).toEqual(['Fireball', 'Fire Bolt']);
    expect(nombres({ nivel: [] })).toHaveLength(3);
    expect(nombres({ ed: ['2024'] })).toEqual([]);
    expect(nombres({ ed: ['2014'] })).toHaveLength(3);
  });

  it('una columna con varios valores sale por cualquiera de ellos', () => {
    expect(filtrarCompendio([espada], { columnas: { dano: ['cortante'] } })).toEqual([espada]);
    expect(filtrarCompendio([espada], { columnas: { dano: ['1d8'] } })).toEqual([espada]);
    expect(filtrarCompendio([espada], { columnas: { dano: ['perforante'] } })).toEqual([]);
    expect(filtrarCompendio([atleta], { columnas: { mejora: ['DES'] } })).toEqual([atleta]);
    expect(filtrarCompendio([atleta, dura], { columnas: { mejora: [SIN_DATO] } })).toEqual([dura]);
  });

  it('las opciones no ofrecen «Sin dato» ni los dados de daño', () => {
    expect(opcionesColumna([bola, truco], 'alcance')).not.toContain(SIN_DATO);
    expect(opcionesColumna([espada], 'dano')).toEqual(['cortante']);
  });

  it('las opciones de una columna van ordenadas y la edición siempre deja elegir las dos', () => {
    const uno: EntradaConjuro = { ...bola, id: 'conjuro:a', alcance: '18 m', conjuro: { nivel: 10 } };
    const dos: EntradaConjuro = { ...bola, id: 'conjuro:b', alcance: '1,5 m', conjuro: { nivel: 2 } };
    const corto: EntradaConjuro = { ...bola, id: 'conjuro:c', alcance: '1 m', conjuro: { nivel: 2 } };
    expect(opcionesColumna([uno, truco, dos], 'nivel')).toEqual(['Truco', '2', '10']);
    expect(opcionesColumna([uno, dos, corto], 'alcance')).toEqual(['1 m', '1,5 m', '18 m']);
    expect(opcionesColumna([dura], 'ed')).toEqual(['2014', '2024']);
  });

  it('ordena por una columna hacia los dos lados, con los números como números', () => {
    const uno: EntradaConjuro = { ...bola, id: 'conjuro:a', nombre: 'Uno', alcance: '18 m', conjuro: { nivel: 10 } };
    const dos: EntradaConjuro = { ...bola, id: 'conjuro:b', nombre: 'Dos', alcance: '1.5 m', conjuro: { nivel: 2 } };
    const nombres = (columna: string, sentido: 'asc' | 'desc') => ordenarCompendio([uno, truco, dos], { columna, sentido }).map((x) => x.nombre);
    expect(nombres('nivel', 'asc')).toEqual([truco.nombre, 'Dos', 'Uno']);
    expect(nombres('nivel', 'desc')).toEqual(['Uno', 'Dos', truco.nombre]);
    expect(nombres('nombre', 'asc')).toEqual(['Dos', truco.nombre, 'Uno']);
  });

  it('lo que no tiene dato va al final en los dos sentidos, y los empates van por nombre', () => {
    const uno: EntradaConjuro = { ...bola, id: 'conjuro:a', nombre: 'Uno', alcance: '18 m', conjuro: { nivel: 1 } };
    const dos: EntradaConjuro = { ...bola, id: 'conjuro:b', nombre: 'Dos', alcance: '1.5 m', conjuro: { nivel: 1 } };
    const sinAlcance: EntradaConjuro = { ...bola, id: 'conjuro:c', nombre: 'Ana', alcance: undefined, conjuro: { nivel: 1 } };
    const lista = [sinAlcance, uno, dos];
    expect(ordenarCompendio(lista, { columna: 'alcance', sentido: 'asc' }).map((x) => x.nombre)).toEqual(['Dos', 'Uno', 'Ana']);
    expect(ordenarCompendio(lista, { columna: 'alcance', sentido: 'desc' }).map((x) => x.nombre)).toEqual(['Uno', 'Dos', 'Ana']);
    expect(ordenarCompendio(lista, { columna: 'nivel', sentido: 'desc' }).map((x) => x.nombre)).toEqual(['Ana', 'Dos', 'Uno']);
  });

  it('una dote resume su mejora de característica', () => {
    const dote = (d: Partial<EntradaDote>): EntradaDote => ({ ...base, id: 'dote:x', categoria: 'dote', nombre: 'X', modificadores: [], ...d });
    expect(mejoraDeDote(dote({}))).toBeNull();
    expect(mejoraDeDote(dote({ modificadores: [{ objetivo: 'car:con', valor: 1, hasta: 20 }] }))).toBe('CON +1');
    expect(mejoraDeDote(dote({ eleccion: { opciones: ['fue', 'des'], puntos: 1 } }))).toBe('FUE/DES +1');
    expect(mejoraDeDote(dote({ eleccion: { opciones: ['fue', 'des', 'con', 'int', 'sab', 'car'], puntos: 2 } }))).toBe('+2 a repartir');
  });

  it('el coste dice si gasta acción, adicional o reacción', () => {
    expect(tipoAccion('Acción · Nivel 3')).toBe('accion');
    expect(tipoAccion('Acción adicional · Nivel 2')).toBe('adicional');
    expect(tipoAccion('Reacción')).toBe('reaccion');
    expect(tipoAccion('Bonus Action')).toBe('adicional');
    for (const c of ['Pasivo', 'Nivel 3', 'Acción legendaria', 'Interacción', '', undefined]) expect(tipoAccion(c)).toBeNull();
  });

  it('una clase se suma a nivel 1 y no se repite, aunque esté escrita de otra forma', () => {
    const mago = { ...base, id: 'clase:wizard', categoria: 'clase', nombre: 'Mago', ingles: 'Wizard', dadoGolpe: 6, principal: 'int', salvaciones: ['int', 'sab'] } as const;
    const e0 = estadoInicial();
    const pj = e0.personajes[0];
    const limpio = { ...e0, personajes: e0.personajes.map((q) => (q.id === pj.id ? { ...q, clases: [{ clase: 'Guerrera', nivel: 3 }] } : q)) };
    const e = anadirEntrada(limpio, pj.id, mago as never, { id: 'x', actor: 'DM' });
    expect(e.personajes.find((q) => q.id === pj.id)!.clases).toEqual([{ clase: 'Guerrera', nivel: 3 }, { clase: 'Mago', nivel: 1 }]);
    expect(() => anadirEntrada(e, pj.id, mago as never, { id: 'y', actor: 'DM' })).toThrow();
    const maga = { ...limpio, personajes: limpio.personajes.map((q) => (q.id === pj.id ? { ...q, clases: [{ clase: 'Maga', nivel: 2 }] } : q)) };
    expect(tieneEntrada(maga, pj.id, mago as never)).toBe(true);
  });

  it('los iconos secundarios salen del principal y se buscan', () => {
    const iconos = { sword: [{ nombre: 'Longsword', url: 'a' }, { nombre: 'Rapier', url: 'b' }] };
    expect(variantesDe(iconos, 'sword')).toHaveLength(2);
    expect(variantesDe(iconos, 'sword', 'rap').map((v) => v.url)).toEqual(['b']);
    expect(variantesDe(iconos, 'helm')).toEqual([]);
  });
});
