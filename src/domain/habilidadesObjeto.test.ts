import { describe, expect, it } from 'vitest';
import {
  habilidadDeTexto, habilidadesDeObjetos, idHabilidadObjeto, limpiarHabilidadObjeto, rasgoHabilidadObjeto, usarHabilidadObjeto, usosHabilidad,
  validarHabilidadObjeto, validarHabilidadesObjeto,
} from './habilidadesObjeto';
import { limpiar, validarObjeto } from './objetos';
import { resumenObjeto } from './resumenObjeto';
import type { Estado, HabilidadObjeto, Objeto, Personaje } from './tipos';
import { aplicarRecarga, prepararRecarga } from './uso';

const pj = { id: 'p', nombre: 'Elmo', clases: [{ clase: 'Guerrero', nivel: 3 }], habilidades: [] } as unknown as Personaje;
const aliento: HabilidadObjeto = { id: 'ho-1', nombre: 'Aliento de fuego', tipo: 'otro', mecanica: 'salvacion', coste: 'Acción', salvacion: { car: 'des', cd: 15 }, tiradas: [{ tipo: 'dano', formula: '3d6', etiqueta: 'fuego' }], area: 'Cono de 15 pies', cargas: 2 };
const grito: HabilidadObjeto = { id: 'ho-2', nombre: 'Grito', tipo: 'otro', mecanica: 'texto', coste: 'Acción adicional', usosMax: 1, usos: 1, recarga: 'Descanso corto' };
const yelmo = (o: Partial<Objeto> = {}) => ({
  id: 'o1', nombre: 'Yelmo del dragón', propietario: { tipo: 'personaje', id: 'p' }, funcionaSinEquipar: true, equipadoEn: null,
  cargas: 5, cargasMax: 5, recarga: 'Al amanecer', habilidades: [aliento, grito], ...o,
} as unknown as Objeto);
const estado = (o: Objeto): Estado => ({ personajes: [pj, { ...pj, id: 'q' }], objetos: [o] } as unknown as Estado);

describe('habilidades de objeto', () => {
  it('salen como rasgos del portador, con su id propio, sus usos y sus datos en el texto', () => {
    const [a, g] = habilidadesDeObjetos(estado(yelmo()), pj);
    expect(a).toMatchObject({ id: idHabilidadObjeto('o1', 'ho-1'), nombre: 'Aliento de fuego', usosMax: 2, usos: 2, fuente: { tipo: 'objeto' } });
    expect(a.descripcion).toContain('Área: Cono de 15 pies');
    expect(g).toMatchObject({ usosMax: 1, usos: 1, recarga: 'Descanso corto' });
    expect(rasgoHabilidadObjeto(estado(yelmo()), 'p', g.id)?.nombre).toBe('Grito');
  });

  it('sin hacer efecto (sin sintonizar u otro dueño) no da nada', () => {
    expect(habilidadesDeObjetos(estado(yelmo({ requiereSintonizacion: true })), pj)).toEqual([]);
    expect(habilidadesDeObjetos(estado(yelmo({ propietario: { tipo: 'alijo' } as Objeto['propietario'] })), pj)).toEqual([]);
  });

  it('gastar una que usa cargas quita las cargas del objeto; una con usos propios, su uso', () => {
    const e1 = usarHabilidadObjeto(estado(yelmo()), 'p', idHabilidadObjeto('o1', 'ho-1'), -1);
    expect(e1.objetos[0].cargas).toBe(3);
    expect(usosHabilidad(e1.objetos[0], aliento)).toEqual({ usos: 1, usosMax: 2 });
    const e2 = usarHabilidadObjeto(e1, 'p', idHabilidadObjeto('o1', 'ho-2'), -1);
    expect(e2.objetos[0].habilidades![1].usos).toBe(0);
    expect(() => usarHabilidadObjeto(e2, 'p', idHabilidadObjeto('o1', 'ho-2'), -1)).toThrow();
  });

  it('solo la usa quien lleva el objeto', () => {
    expect(() => usarHabilidadObjeto(estado(yelmo()), 'q', idHabilidadObjeto('o1', 'ho-2'), -1)).toThrow();
  });

  it('sus usos propios vuelven con el descanso que dice', () => {
    const e = usarHabilidadObjeto(estado(yelmo()), 'p', idHabilidadObjeto('o1', 'ho-2'), -1);
    expect(aplicarRecarga(e, prepararRecarga(e, ['p'], 'corto')).objetos[0].habilidades![1].usos).toBe(1);
  });

  it('se valida y se limpia como cualquier rasgo, más sus cargas', () => {
    expect(validarHabilidadObjeto({ ...grito, nombre: ' ' })).toBeTruthy();
    expect(validarHabilidadObjeto({ ...aliento, cargas: 0 })).toMatch(/cargas/);
    expect(validarHabilidadesObjeto(Array.from({ length: 13 }, (_, i) => ({ ...grito, id: `h${i}` })))).toMatch(/12/);
    const l = limpiarHabilidadObjeto({ ...aliento, usosMax: 3, alcance: '  ', modificadores: [] } as HabilidadObjeto);
    expect(l.usosMax).toBeUndefined();
    expect('alcance' in l).toBe(false);
    expect('modificadores' in l).toBe(false);
  });

  it('el objeto entero las guarda limpias y rechaza una mal hecha', () => {
    expect(validarObjeto(estado(yelmo()), yelmo({ cantidad: 1, pesoKg: 1, valorPo: 0, habilidades: [{ ...aliento, cargas: 99 }] }))).toMatch(/cargas/);
    const o = limpiar(yelmo({ habilidades: [], efectos: '  ' }));
    expect(o.habilidades).toBeUndefined();
    expect(o.efectos).toBeUndefined();
  });

  it('el texto libre de antes pasa a una habilidad con nombre, coste y texto', () => {
    const h = habilidadDeTexto('Rugido. Como acción adicional, las criaturas a 30 pies quedan asustadas.', 'Yelmo');
    expect(h).toMatchObject({ nombre: 'Rugido', coste: 'Acción adicional' });
    expect(h.descripcion).toMatch(/^Como acción adicional/);
    expect(habilidadDeTexto('Brilla en la oscuridad sin parar durante toda la noche de luna llena.', 'Yelmo').nombre).toBe('Yelmo');
  });
});

describe('resumen de un objeto', () => {
  it('un arma: daño con su tipo, ataque, alcance, crítico y extras condicionales aparte', () => {
    const espada = { nombre: 'Arcoiris', tipo: 'arma', dado: '1d8', tipoDano: 'cortante', bonoMagico: 2, propiedades: ['versatil'], versatil: '1d10',
      danosExtra: [{ dado: '1d6', tipo: 'fuego' }, { dado: '2d6', tipo: 'radiante', condicion: 'contra no muertos' }] } as unknown as Objeto;
    const r = resumenObjeto(espada);
    expect(r.dano?.partes.map((p) => p.tipo)).toEqual(['cortante', 'fuego']);
    expect(r.dano).toMatchObject({ min: 4, max: 16 });
    expect(r.condicionales).toEqual([expect.objectContaining({ formula: '2d6', tipo: 'radiante', condicion: 'contra no muertos' })]);
    expect(r.habilidades).toEqual([]);
  });

  it('una armadura: CA, fuerza mínima y desventaja en sigilo', () => {
    const r = resumenObjeto({ nombre: 'Placas', tipo: 'armadura', armadura: { tipo: 'pesada', caBase: 18, fueMin: 15, sigiloDesventaja: true } } as unknown as Objeto, null, { fue: 10 });
    expect(r.datos.find((d) => d.clave === 'ca')?.valor).toBe('18');
    expect(r.datos.find((d) => d.clave === 'fue')?.mal).toBe(true);
    expect(r.datos.find((d) => d.clave === 'sigilo')).toMatchObject({ valor: 'Desventaja', mal: true });
  });
});
