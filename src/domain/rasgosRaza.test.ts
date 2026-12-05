// Rasgos de raza resueltos solos (rasgosRaza.ts) con los datos reales del compendio: el Arma de aliento de los
// dracónidos de las tres familias, las Manos sanadoras del aasimar, los usos del goliat y el Aguante incansable.
import { describe, expect, it } from 'vitest';
import razas from '../data/compendio/razas.json';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { recibirDano } from './automatizacion';
import { rasgoDeEntrada, type EntradaCompendio } from './compendio';
import { cambiarEdicion, type Edicion } from './ediciones';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { hoja } from './hoja';
import { migrar } from './objetos';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import { AGUANTE_GASTADO, dadosAliento, esAguanteIncansable, esAguantePiedra, razaResuelta, tiradasRazaPorNivel, tipoAliento } from './rasgosRaza';
import { MOTIVO_PIEDRA, nombreReaccion, reaccionesDe } from './reacciones';
import { ESTILO_DM, type Tirada } from './dados';
import type { Criatura, Estado, HabilidadPj, Personaje } from './tipos';

const RAZAS = razas as unknown as EntradaCompendio[];
const raza = (id: string) => RAZAS.find((r) => r.id === id)!;
const goblin: Criatura = {
  id: 'c-gob', nombre: 'Goblin', actitud: 'agresiva', ca: 15, pv: 30, pvDados: '6d6', velocidad: '30 pies',
  caracteristicas: { fue: 8, des: 14, con: 10, int: 10, sab: 8, car: 8 }, habilidades: [], botin: [], creada: 1, actualizada: 1,
};
const base: Estado = { ...migrar(estadoInicial()), bestiario: [goblin] };
const pjId = base.personajes[0].id;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const pj = (e: Estado) => e.personajes.find((p) => p.id === pjId)!;

/** El primer personaje, de esa raza (el rasgo «r» sale del compendio tal cual) y ese nivel de guerrero. */
function de(idRaza: string, nivel: number, ed: Edicion = '2024', datos: Partial<Personaje> = {}): Estado {
  const h: HabilidadPj = { ...rasgoDeEntrada(raza(idRaza) as never, 'r'), id: 'r' };
  const e = cambiarEdicion(base, ed);
  return { ...e, personajes: e.personajes.map((p) => (p.id === pjId ? { ...p, clases: [{ clase: 'Guerrero', nivel }], habilidades: [h], efectos: [], ...datos } : p)) };
}
const rasgo = (e: Estado) => pj(e).habilidades!.find((h) => h.id === 'r')!;
const receta = (e: Estado) => recetaDe(e, pj(e), rasgo(e));
function conGoblins(e: Estado, n: number): Estado {
  const r = prepararInstancias(e, goblin.id, n, { idBase: 'g', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(e, r.instancias);
}

describe('Arma de aliento', () => {
  const draconidos = RAZAS.filter((r) => r.categoria === 'raza' && /dragonborn/.test(r.id) && (r as { tiradas?: unknown[] }).tiradas?.length);

  it('reconoce a los 35 dracónidos con tipo de daño, y no a los de Wildemount (eligen color en el texto)', () => {
    expect(draconidos).toHaveLength(35);
    for (const r of draconidos) expect(tipoAliento({ compendioId: r.id, nombre: r.nombre }, '2024'), r.id).not.toBeNull();
    expect(receta(de('raza:dragonborn-draconblood-egw', 5, '2014'))).toBeNull();
  });

  it('los dados suben con el nivel en las dos familias', () => {
    expect([1, 5, 6, 11, 16].map((n) => dadosAliento('2014', n))).toEqual(['2d6', '2d6', '3d6', '4d6', '5d6']);
    expect([1, 4, 5, 11, 17].map((n) => dadosAliento('2024', n))).toEqual(['1d10', '1d10', '2d10', '3d10', '4d10']);
  });

  it('dracónido rojo de 2014 a nivel 6: 3d6 de fuego, salvación de DES, 1 uso por descanso corto', () => {
    const e = de('raza:red-dragonborn', 6, '2014', { con: 14 });
    const r = receta(e)!;
    const hj = hoja(e, pj(e));
    expect(r.id).toBe('aliento');
    expect(r.usos).toEqual({ max: 1, recarga: 'Descanso corto' });
    expect(r.opciones![0]).toMatchObject({ dados: '3d6', etiqueta: 'fuego', area: true, salvacion: { car: 'des', cd: 8 + hj.mod.con + hj.competencia.total, exito: 'mitad de daño' } });
  });

  it('el verde, el plateado y el blanco de 2014 salvan con CON', () => {
    for (const id of ['raza:green-dragonborn', 'raza:silver-dragonborn', 'raza:white-dragonborn']) {
      expect(receta(de(id, 1, '2014'))!.opciones![0].salvacion!.car, id).toBe('con');
    }
  });

  it('2024 y Fizban: usos igual a la competencia por descanso largo, y se ponen al día al subir de nivel', () => {
    for (const id of ['raza:dragonborn-gold-2024', 'raza:dragonborn-gem-amethyst-ftd']) {
      const e = de(id, 9);
      expect(receta(e)!.usos, id).toEqual({ max: 4, recarga: 'Descanso largo' });
      expect(receta(e)!.opciones![0].dados, id).toBe('2d10');
      const al = ajustarUsosPorNivel(e, pjId);
      expect(rasgo(al).usosMax, id).toBe(4);
      expect(rasgo(al).usos, id).toBe(4);
    }
  });

  it('cada criatura elegida salva: quien falla recibe todo y quien supera, la mitad', () => {
    const e = conGoblins(de('raza:dragonborn-red-2024', 5, '2024', { con: 16 }), 2);
    const ids = e.instancias!.map((i) => i.id);
    // Con un 1 en todos los dados, los goblins fallan (1 + 2 < CD) y el aliento hace 2 de 2d10
    const r = prepararRasgo(e, { personajeId: pjId, habilidadId: 'r', opcion: 'aliento', criaturas: ids }, {}, () => 1);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.formula).toMatch(/^2d10 fuego/);
    expect(r.plan.criaturas!.map((c) => c.dano)).toEqual([2, 2]);
    const despues = aplicarRasgo(e, r.plan);
    expect(despues.instancias!.map((i) => i.pvActual)).toEqual([28, 28]);
    expect(rasgo(despues).usos).toBe(rasgo(e).usosMax! - 1);
  });

  it('la ficha enseña los dados de su nivel, no los del nivel 1 del compendio', () => {
    expect(tiradasRazaPorNivel(rasgo(de('raza:dragonborn-red-2024', 11)), 11)![0].formula).toBe('3d10');
    expect(tiradasRazaPorNivel(rasgo(de('raza:red-dragonborn', 16, '2014')), 16)![0].formula).toBe('5d6');
  });

  it('una ficha hecha a mano: «Arma de aliento» con su daño, según la edición del personaje', () => {
    const e = de('raza:red-dragonborn', 11, '2014');
    const a = { ...pj(e), habilidades: [{ id: 'r', nombre: 'Arma de aliento', tipo: 'raza', tiradas: [{ tipo: 'dano', formula: '2d6', etiqueta: 'frío' }] } as HabilidadPj] };
    const r = recetaDe(e, a, a.habilidades[0])!;
    expect(r.opciones![0]).toMatchObject({ dados: '4d6', salvacion: { car: 'con' } });
  });
});

describe('Manos sanadoras', () => {
  it('aasimar de 2024 y los tres del Multiverso: tantos d4 como su competencia, una vez por descanso largo', () => {
    const ids = ['raza:aasimar-2024', 'raza:aasimar-necrotic-shroud-mpmm', 'raza:aasimar-radiant-consumption-mpmm', 'raza:aasimar-radiant-soul-mpmm'];
    for (const id of ids) {
      const r = receta(de(id, 9, id.endsWith('2024') ? '2024' : '2014'))!;
      expect(r, id).toMatchObject({ id: 'manos-sanadoras', dados: '4d4', objetivos: 'aliado', usos: { max: 1, recarga: 'Descanso largo' } });
    }
    expect(tiradasRazaPorNivel(rasgo(de('raza:aasimar-2024', 5)), 5)![0].formula).toBe('3d4');
  });

  it('cura a un aliado y gasta su uso', () => {
    const e0 = de('raza:aasimar-2024', 5);
    const otro = e0.personajes[1];
    const e = { ...e0, personajes: e0.personajes.map((p) => (p.id === otro.id ? { ...p, pvActual: 1 } : p)) };
    const r = prepararRasgo(e, { personajeId: pjId, habilidadId: 'r', objetivoId: otro.id }, {}, () => 2);
    if (!r.ok) throw new Error(r.motivo);
    const despues = aplicarRasgo(e, r.plan);
    expect(despues.personajes.find((p) => p.id === otro.id)!.pvActual).toBe(7);
    expect(rasgo(despues).usos).toBe(0);
  });
});

describe('usos que valen la competencia (goliat y enano de 2024)', () => {
  it('las seis ascendencias del goliat y el Sentido de la piedra suben sus usos al subir de nivel', () => {
    const ids = [...RAZAS.filter((r) => /^raza:goliath-[a-z]+-giant-ancestry-2024$/.test(r.id)).map((r) => r.id), 'raza:dwarf-2024'];
    expect(ids).toHaveLength(7);
    for (const id of ids) expect(rasgo(ajustarUsosPorNivel(de(id, 13), pjId)), id).toMatchObject({ usosMax: 5, recarga: 'Descanso largo' });
  });

  it('toda raza cuyas notas dicen «usos: … bonificador por competencia» o suben de dados con el nivel está resuelta', () => {
    const escala = /usos: (?:tu|su) bonificador por competencia|\d+d\d+ a nivel \d+/i;
    const sin = RAZAS.filter((r) => r.categoria === 'raza' && (r.modificadores ?? []).some((m) => m.objetivo === 'nota' && escala.test(m.texto ?? '')))
      .filter((r) => !razaResuelta({ compendioId: r.id, nombre: r.nombre, descripcion: r.descripcion, tiradas: (r as { tiradas?: HabilidadPj['tiradas'] }).tiradas }));
    expect(sin.map((r) => r.id)).toEqual([]);
  });
});

describe('Arranque de adrenalina', () => {
  it('orco de 2024 (descanso corto) y del Multiverso (largo): usos y PV temporales iguales a su competencia', () => {
    expect(receta(de('raza:orc-2024', 5))).toMatchObject({ id: 'adrenalina', pvTemporales: 3, usos: { max: 3, recarga: 'Descanso corto' } });
    expect(receta(de('raza:orc-mpmm', 1, '2014'))).toMatchObject({ id: 'adrenalina', pvTemporales: 2, usos: { max: 2, recarga: 'Descanso largo' } });
  });

  it('da los PV temporales sin sumarlos a los que ya tenga, y gasta su uso', () => {
    const e = ajustarUsosPorNivel(de('raza:orc-2024', 5), pjId);
    const r = prepararRasgo(e, { personajeId: pjId, habilidadId: 'r' });
    if (!r.ok) throw new Error(r.motivo);
    const d = aplicarRasgo(e, r.plan);
    expect(pj(d).pvTemporales).toBe(3);
    expect(rasgo(d).usos).toBe(2);
    const conMas = { ...e, personajes: e.personajes.map((p) => (p.id === pjId ? { ...p, pvTemporales: 8 } : p)) };
    const r2 = prepararRasgo(conMas, { personajeId: pjId, habilidadId: 'r' });
    if (!r2.ok) throw new Error(r2.motivo);
    expect(pj(aplicarRasgo(conMas, r2.plan)).pvTemporales).toBe(8);
  });
});

describe('Aguante incansable', () => {
  const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));

  it('lo tienen el semiorco, el orco de 2024 y el del Multiverso', () => {
    const con = RAZAS.filter((r) => r.categoria === 'raza' && esAguanteIncansable({ compendioId: r.id, nombre: r.nombre, descripcion: r.descripcion }));
    expect(con.map((r) => r.id).sort()).toEqual(['raza:half-orc', 'raza:orc-2024', 'raza:orc-mpmm']);
  });

  it('cae a 0, se queda a 1 PV, gasta su uso y lo dice el registro; la segunda vez cae', () => {
    for (const id of ['raza:half-orc', 'raza:orc-2024', 'raza:orc-mpmm']) {
      const e = de(id, 5, id === 'raza:orc-2024' ? '2024' : '2014');
      const golpe = hacer(e, { tipo: 'cambiar-pv', personajeId: pjId, delta: -pj(e).pvActual });
      expect(pj(golpe).pvActual, id).toBe(1);
      expect(pj(golpe).condiciones, id).not.toContain('inconsciente');
      // El semiorco lo cuenta en el contador de la raza; el orco, que lo usa para la adrenalina, con un efecto
      if (id === 'raza:half-orc') expect(rasgo(golpe).usos, id).toBe(0);
      else expect(pj(golpe).efectos?.map((ef) => ef.nombre), id).toContain(AGUANTE_GASTADO);
      expect(golpe.registro![0], id).toMatchObject({ tipo: 'mensaje', quien: pjId });
      const otra = hacer(golpe, { tipo: 'cambiar-pv', personajeId: pjId, delta: -1 });
      expect(pj(otra).pvActual, id).toBe(0);
      expect(pj(otra).condiciones, id).toContain('inconsciente');
    }
  });

  it('no salva del daño masivo, ni si la campaña lo lleva a mano', () => {
    const e = de('raza:half-orc', 5, '2014');
    const max = hoja(e, pj(e)).pvMax.total;
    expect(pj(recibirDano(e, pjId, pj(e).pvActual + max)).pvActual).toBe(0);
    const aMano = hacer(e, { tipo: 'automatismo', cual: 'aguante', si: false });
    expect(pj(hacer(aMano, { tipo: 'cambiar-pv', personajeId: pjId, delta: -pj(e).pvActual })).pvActual).toBe(0);
  });
});

describe('Aguante de piedra', () => {
  const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));
  /** El personaje ya ha recibido `dano` de una aplicación del registro (de `pv` a `pv - dano`). */
  function golpeado(e: Estado, pv: number, dano: number): Estado {
    const ap = { id: 'ap1', fecha: 1, autor: 'DM', tipo: 'aplicacion', estado: 'hecha', objetivos: [{ id: pjId, nombre: 'X', cantidad: dano, hecho: dano, pv: [pv, pv - dano] }] };
    return { ...e, registro: [ap as never], personajes: e.personajes.map((p) => (p.id === pjId ? { ...p, pvActual: pv - dano } : p)) };
  }
  const tirada = (d12: number, con: number): Tirada => ({ id: 't1', fecha: 1, quien: pjId, nombre: 'X', estilo: ESTILO_DM, dados: [{ tipo: 'd12', valor: d12 }], modificador: con, motivo: MOTIVO_PIEDRA, minimo: 0 });
  const usar = (e: Estado, t: Tirada) => hacer(e, {
    tipo: 'usar-reaccion', personajeId: pjId, habilidadId: 'r', efectoId: 'ef1', tirada: t, aplicacionId: 'ap1',
    entrada: { id: 'en1', fecha: 1, autor: 'X', quien: pjId, tipo: 'mensaje', emote: true, texto: 'usa Aguante de piedra' } as never,
  });

  it('lo tienen el goliat del Multiverso y el de ascendencia de gigante de piedra; los dos con tantos usos como su competencia', () => {
    const con = RAZAS.filter((r) => r.categoria === 'raza' && esAguantePiedra({ compendioId: r.id, nombre: r.nombre, descripcion: r.descripcion }));
    expect(con.map((r) => r.id).sort()).toEqual(['raza:goliath-mpmm', 'raza:goliath-stone-giant-ancestry-2024']);
    for (const id of ['raza:goliath-mpmm', 'raza:goliath-stone-giant-ancestry-2024']) {
      expect(rasgo(ajustarUsosPorNivel(de(id, 5), pjId)), id).toMatchObject({ usosMax: 3, recarga: 'Descanso largo' });
    }
  });

  it('sale como reacción al recibir daño, con su nombre y no el de la raza', () => {
    const e = ajustarUsosPorNivel(de('raza:goliath-mpmm', 5), pjId);
    const rs = reaccionesDe(e, pjId, 'te-danan');
    expect(rs).toHaveLength(1);
    expect(nombreReaccion(rs[0])).toBe('Aguante de piedra');
    expect(reaccionesDe(e, pjId, 'te-atacan')).toHaveLength(0);
  });

  it('devuelve 1d12 + CON del golpe, sin pasar de lo que le quitó, gasta un uso y no se repite contra el mismo golpe', () => {
    const e = golpeado(ajustarUsosPorNivel(de('raza:goliath-stone-giant-ancestry-2024', 5, '2024', { pvMax: 40 }), pjId), 40, 15);
    const d = usar(e, tirada(6, 2));
    expect(pj(d).pvActual).toBe(33);
    expect(rasgo(d).usos).toBe(2);
    expect(d.registro![0]).toMatchObject({ tipo: 'tirada', efectoId: 'piedra:ap1', quien: pjId });
    expect(() => usar(d, tirada(6, 2))).toThrow(/ya ha (usado|gastado)/);
    // Un golpe pequeño: solo vuelve lo que entró
    const poco = usar(golpeado(ajustarUsosPorNivel(de('raza:goliath-mpmm', 5, '2024', { pvMax: 40 }), pjId), 40, 4), tirada(12, 2));
    expect(pj(poco).pvActual).toBe(40);
  });

  it('sin usos no sale', () => {
    const e = ajustarUsosPorNivel(de('raza:goliath-mpmm', 5), pjId);
    const sin = { ...e, personajes: e.personajes.map((p) => (p.id === pjId ? { ...p, habilidades: p.habilidades!.map((h) => ({ ...h, usos: 0 })) } : p)) };
    expect(reaccionesDe(sin, pjId, 'te-danan')).toHaveLength(0);
  });
});
