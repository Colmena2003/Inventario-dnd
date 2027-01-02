import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import {
  aplicarSalvacionMuerte, cdConcentracion, estadoMuerte, fijarSalvacionesMuerte, prepararSalvacionMuerte, reaccionarPv, recibirDano,
} from './automatizacion';
import { descansarEspacios, espaciosConExtra, gastarEspacio } from './conjuros';
import { total } from './dados';
import { cambiarEdicion, type Edicion } from './ediciones';
import { cambiarHerramientas } from './herramientas';
import { hoja } from './hoja';
import { cambiarPv } from './personajes';
import { agotado, ajustarUsosPorNivel, aplicarRasgo, cambiarEdicionYUsos, prepararRasgo, recetaDe, type EleccionRasgo } from './rasgosAuto';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { aplicarRecarga, concentracionDe, prepararRecarga } from './uso';

const base = estadoInicial();
const aldric = base.personajes.find((p) => p.id === 'aldric')!;
const otro = base.personajes.find((p) => p.id !== 'aldric')!;
const imposicion = aldric.habilidades!.find((h) => h.nombre === 'Imposición de manos')!;

const conPj = (e: Estado, id: string, f: (p: Personaje) => Personaje): Estado => ({ ...e, personajes: e.personajes.map((p) => (p.id === id ? f(p) : p)) });
const pj = (e: Estado, id: string) => e.personajes.find((p) => p.id === id)!;
const paladin = (e: Estado) => conPj(e, 'aldric', (p) => ({ ...p, clases: [{ clase: 'Paladín', nivel: 5 }] }));
const herido = (e: Estado, id: string, pv: number) => conPj(e, id, (p) => ({ ...p, pvActual: pv }));
const hab = (e: Estado, id: string, h: HabilidadPj) => conPj(e, id, (p) => ({ ...p, habilidades: [...(p.habilidades ?? []), h] }));

/** Un personaje de esa clase y nivel con ese rasgo, en una campaña de esa edición. */
function conRasgo(ed: Edicion, clase: string, nivel: number, nombre: string, extra: Partial<HabilidadPj> = {}, datos: Partial<Personaje> = {}): Estado {
  const e = conPj(cambiarEdicion(base, ed), otro.id, (p) => ({ ...p, clases: [{ clase, nivel }], efectos: [], ...datos }));
  return hab(e, otro.id, { id: 'r', nombre, ...extra });
}
const eleccion = (el: Partial<EleccionRasgo> = {}): EleccionRasgo => ({ personajeId: otro.id, habilidadId: 'r', ...el });
const rasgo = (e: Estado) => pj(e, otro.id).habilidades!.find((h) => h.id === 'r')!;
const receta = (e: Estado) => recetaDe(e, pj(e, otro.id), rasgo(e))!;
const formula = (e: Estado, el: Partial<EleccionRasgo> = {}) => {
  const r = prepararRasgo(e, eleccion(el), {}, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  return r.plan.formula;
};
const usar = (e: Estado, el: Partial<EleccionRasgo> = {}) => {
  const r = prepararRasgo(e, eleccion(el), {}, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, estado: aplicarRasgo(e, r.plan) };
};

describe('Imposición de manos', () => {
  const e0 = herido(paladin(base), otro.id, 3);

  it('se reconoce por su nombre, en español y en inglés, con 5 puntos por nivel de paladín', () => {
    const p = pj(e0, 'aldric');
    expect(recetaDe(e0, p, imposicion)).toMatchObject({ id: 'imposicion', reserva: true, usos: { max: 25 } });
    expect(recetaDe(e0, p, { id: 'x', nombre: 'Lay on Hands' })?.id).toBe('imposicion');
    expect(recetaDe(e0, p, { id: 'x', nombre: 'Sentido divino' })).toBeNull();
  });

  it('cura a quien se elige y gasta justo esos puntos', () => {
    const r = prepararRasgo(e0, { personajeId: 'aldric', habilidadId: imposicion.id, objetivoId: otro.id, puntos: 7 });
    if (!r.ok) throw new Error(r.motivo);
    const e1 = aplicarRasgo(e0, r.plan);
    expect(pj(e1, otro.id).pvActual).toBe(10);
    expect(pj(e1, 'aldric').habilidades!.find((h) => h.id === imposicion.id)!.usos).toBe(18);
    expect(r.plan.tarjeta.objetivos[0].cambios[0]).toContain('Recupera 7 PV');
  });

  it('no gasta más de lo que queda ni cura a quien está entero', () => {
    expect(prepararRasgo(e0, { personajeId: 'aldric', habilidadId: imposicion.id, objetivoId: otro.id, puntos: 30 })).toMatchObject({ ok: false, motivo: 'Solo quedan 25' });
    const lleno = herido(e0, otro.id, 9999);
    expect(prepararRasgo(lleno, { personajeId: 'aldric', habilidadId: imposicion.id, objetivoId: otro.id, puntos: 3 }).ok).toBe(false);
    expect(prepararRasgo(e0, { personajeId: 'aldric', habilidadId: imposicion.id, objetivoId: otro.id }).ok).toBe(false);
  });

  it('quita el veneno por 5 puntos', () => {
    const e1 = conPj(e0, otro.id, (p) => ({ ...p, condiciones: ['envenenado'] }));
    const r = prepararRasgo(e1, { personajeId: 'aldric', habilidadId: imposicion.id, objetivoId: otro.id, quitarVeneno: true });
    if (!r.ok) throw new Error(r.motivo);
    const e2 = aplicarRasgo(e1, r.plan);
    expect(pj(e2, otro.id).condiciones).toEqual([]);
    expect(pj(e2, 'aldric').habilidades!.find((h) => h.id === imposicion.id)!.usos).toBe(20);
  });

  it('si otro navegador gastó la reserva antes, el cambio se descarta', () => {
    const r = prepararRasgo(e0, { personajeId: 'aldric', habilidadId: imposicion.id, objetivoId: otro.id, puntos: 7 });
    if (!r.ok) throw new Error(r.motivo);
    const gastada = conPj(e0, 'aldric', (p) => ({ ...p, habilidades: p.habilidades!.map((h) => (h.id === imposicion.id ? { ...h, usos: 2 } : h)) }));
    expect(() => aplicarRasgo(gastada, r.plan)).toThrow(/no quedan/);
  });

  it('al subir de nivel, la reserva crece y se gana la diferencia', () => {
    const gastado = conPj(e0, 'aldric', (p) => ({ ...p, clases: [{ clase: 'Paladín', nivel: 6 }], habilidades: p.habilidades!.map((h) => (h.id === imposicion.id ? { ...h, usos: 10 } : h)) }));
    const h = pj(ajustarUsosPorNivel(gastado, 'aldric'), 'aldric').habilidades!.find((x) => x.id === imposicion.id)!;
    expect(h).toMatchObject({ usosMax: 30, usos: 15 });
  });

  it('el DM puede apagar la automatización', () => {
    const e1 = cambiarHerramientas(e0, { automatizacion: false });
    expect(recetaDe(e1, pj(e1, 'aldric'), imposicion)).toBeNull();
  });
});

describe('otros rasgos', () => {
  it('Segundo aliento tira y cura a quien lo usa, y gasta un uso', () => {
    const h: HabilidadPj = { id: 'sa', nombre: 'Segundo aliento', usosMax: 1, usos: 1, recarga: 'Descanso corto' };
    const e0 = hab(herido(conPj(base, otro.id, (p) => ({ ...p, clases: [{ clase: 'Guerrero', nivel: 3 }] })), otro.id, 1), otro.id, h);
    const r = prepararRasgo(e0, { personajeId: otro.id, habilidadId: 'sa' }, {}, () => 5);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.cura).toBe(8);
    const e1 = aplicarRasgo(e0, r.plan);
    expect(pj(e1, otro.id).pvActual).toBe(9);
    expect(pj(e1, otro.id).habilidades!.find((x) => x.id === 'sa')!.usos).toBe(0);
    expect(prepararRasgo(e1, { personajeId: otro.id, habilidadId: 'sa' }).ok).toBe(false);
  });

  it('Furia cambia la hoja, acaba con la concentración y no se repite', () => {
    const h: HabilidadPj = { id: 'fu', nombre: 'Furia', usosMax: 3, usos: 3 };
    let e0 = hab(conPj(base, otro.id, (p) => ({ ...p, clases: [{ clase: 'Bárbaro', nivel: 9 }] })), otro.id, h);
    e0 = conPj(e0, otro.id, (p) => ({ ...p, efectos: [{ id: 'c', nombre: 'Bendecir', concentracion: true, modificadores: [], duracion: { tipo: 'indefinida' } }] }));
    const r = prepararRasgo(e0, { personajeId: otro.id, habilidadId: 'fu' });
    if (!r.ok) throw new Error(r.motivo);
    const e1 = aplicarRasgo(e0, r.plan);
    const hj = hoja(e1, pj(e1, otro.id));
    expect(hj.resistencias.map((x) => x.texto)).toEqual(expect.arrayContaining(['contundente', 'perforante', 'cortante']));
    expect(concentracionDe(e1, otro.id)).toBeNull();
    expect(prepararRasgo(e1, { personajeId: otro.id, habilidadId: 'fu' }).ok).toBe(false);
  });

  it('cualquier rasgo con una tirada de curación se resuelve igual', () => {
    const h: HabilidadPj = { id: 'c', nombre: 'Toque sanador', mecanica: 'tirada', tiradas: [{ tipo: 'curacion', formula: '1d8+2' }], usosMax: 2, usos: 2 };
    const e0 = hab(herido(base, otro.id, 1), 'aldric', h);
    const r = prepararRasgo(e0, { personajeId: 'aldric', habilidadId: 'c', objetivoId: otro.id }, {}, () => 4);
    if (!r.ok) throw new Error(r.motivo);
    expect(pj(aplicarRasgo(e0, r.plan), otro.id).pvActual).toBe(7);
  });

  it('un conjuro con esos nombres sigue siendo un conjuro', () => {
    const e = conRasgo('2024', 'Paladín', 5, 'Castigo divino', { conjuro: { nivel: 1 } as HabilidadPj['conjuro'] });
    expect(receta(e)).toBeNull();
  });

  it('en 2024, Segundo aliento devuelve un uso con el descanso corto', () => {
    expect(receta(conRasgo('2024', 'Guerrero', 4, 'Segundo aliento')).usos).toEqual({ max: 3, recarga: 'Descanso corto (recupera 1)' });
    expect(receta(conRasgo('2014', 'Guerrero', 4, 'Segundo aliento')).usos).toEqual({ max: 1, recarga: 'Descanso corto' });
  });
});

describe('Castigo divino', () => {
  const nombre = 'Castigo divino';
  const e14 = conRasgo('2014', 'Paladín', 9, nombre);
  const e24 = conRasgo('2024', 'Paladín', 9, nombre);

  it('gasta el espacio elegido y sus dados suben con el nivel', () => {
    expect(formula(e14)).toBe('2d8 radiante');
    expect(formula(e14, { espacio: { nivel: 3 } })).toBe('4d8 radiante');
    const { estado, plan } = usar(e14, { espacio: { nivel: 2 } });
    expect(pj(estado, otro.id).espaciosUsados).toEqual([0, 1]);
    expect(plan.tirada!.dados).toHaveLength(3);
    expect(plan.tarjeta.gasto).toContain('espacio de nivel 2');
    expect(plan.tarjeta.objetivos).toEqual([]);
    expect(plan.tarjeta.tiradas[0].tipo).toBe('dano');
  });

  it('en 2014 tiene tope de 5d8, sin contar el extra; en 2024 no tiene tope', () => {
    const conEspacios = { espaciosMax: [4, 3, 3, 3, 2, 1, 1, 1, 1] };
    const a = conRasgo('2014', 'Paladín', 20, nombre, {}, conEspacios);
    const b = conRasgo('2024', 'Paladín', 20, nombre, {}, conEspacios);
    expect(formula(a, { espacio: { nivel: 4 } })).toBe('5d8 radiante');
    expect(formula(a, { espacio: { nivel: 5 } })).toBe('5d8 radiante');
    expect(formula(a, { espacio: { nivel: 9 } })).toBe('5d8 radiante');
    expect(formula(a, { espacio: { nivel: 9 }, extra: true })).toBe('6d8 radiante');
    expect(formula(b, { espacio: { nivel: 9 } })).toBe('10d8 radiante');
  });

  it('un crítico dobla los dados', () => {
    const { plan } = usar(e14, { espacio: { nivel: 1 }, critico: true });
    expect(plan.tirada!.dados).toHaveLength(4);
    expect(plan.formula).toContain('crítico');
  });

  it('sin espacios no se puede, aunque el rasgo no tenga contador', () => {
    const e = conPj(e14, otro.id, (p) => ({ ...p, espaciosUsados: [4, 3, 2] }));
    expect(prepararRasgo(e, eleccion())).toMatchObject({ ok: false, motivo: 'No quedan espacios de conjuro' });
    expect(prepararRasgo(e14, eleccion({ espacio: { nivel: 4 } }))).toMatchObject({ ok: false, motivo: 'No quedan espacios de nivel 4' });
    expect(agotado(rasgo(e), receta(e))).toBe(false);
  });

  it('puede pagarse con magia del pacto', () => {
    const e = conRasgo('2014', 'Paladín', 3, nombre);
    const mixto = conPj(e, otro.id, (p) => ({ ...p, clases: [{ clase: 'Paladín', nivel: 3 }, { clase: 'Brujo', nivel: 3 }] }));
    const { estado, plan } = usar(mixto, { espacio: { nivel: 2, pacto: true } });
    expect(pj(estado, otro.id).pactoUsados).toBe(1);
    expect(plan.tarjeta.pacto).toBe(true);
  });

  it('en 2024 se puede una vez por descanso largo sin gastar espacio', () => {
    expect(receta(e14).castigo!.gratis).toBe(false);
    const { estado } = usar(e24, { gratis: true });
    expect(pj(estado, otro.id).espaciosUsados ?? []).toEqual([]);
    expect(rasgo(estado)).toMatchObject({ usosMax: 1, usos: 0, recarga: 'Descanso largo' });
    expect(prepararRasgo(estado, eleccion({ gratis: true })).ok).toBe(false);
    // Con el gratuito gastado, gastar un espacio sigue valiendo
    const conEspacio = usar(estado, { espacio: { nivel: 1 } }).estado;
    expect(rasgo(conEspacio).usos).toBe(0);
    expect(pj(conEspacio, otro.id).espaciosUsados).toEqual([1]);
  });

  it('en 2014 no hay castigo gratis', () => {
    const { estado } = usar(e14, { gratis: true });
    expect(pj(estado, otro.id).espaciosUsados).toEqual([1]);
  });
});

describe.each(['2014', '2024'] as const)('Eldritch Smite (%s): «an extra 1d8 force damage… plus another 1d8 per level of the spell slot… Prone if it is Huge or smaller»', (ed) => {
  const bicho = (tamano: string) => ({ ...conRasgo(ed, 'Brujo', 9, 'Eldritch Smite'), bestiario: [{ id: 'c', nombre: 'Coloso', tamano, pv: 200, habilidades: [], botin: [], creada: 1, actualizada: 1 }],
    instancias: [{ id: 'i', criaturaId: 'c', nombre: 'Coloso', numero: 1, pvActual: 200, pvMax: 200, condiciones: [], creada: 1 }] }) as unknown as Estado;
  const el = { opcion: 'derribar', criaturas: ['i'] };
  it('gasta un espacio de pacto de nivel 5: 6d8, el doble si es crítico', () => {
    const { estado, plan } = usar(bicho('mediano'), el);
    expect(plan.formula).toBe('6d8 fuerza');
    expect(pj(estado, otro.id).pactoUsados).toBe(1);
    expect(estado.instancias![0].pvActual).toBeLessThan(200);
    expect(estado.instancias![0].condiciones).toContain('Derribado');
    expect(formula(bicho('mediano'), { ...el, critico: true })).toBe('6d8 fuerza (crítico: dados dobles)');
  });
  it('a un Gargantuesco no lo tira, y «Solo el daño» a nadie', () => {
    expect(usar(bicho('gargantuesco'), el).estado.instancias![0].condiciones).toEqual([]);
    expect(usar(bicho('mediano'), { ...el, opcion: 'dano' }).estado.instancias![0].condiciones).toEqual([]);
  });
  it('un espacio que no es de pacto no vale', () => {
    const e = conPj(bicho('mediano'), otro.id, (p) => ({ ...p, clases: [{ clase: 'Mago', nivel: 9 }] }));
    expect(prepararRasgo(e, eleccion(el)).ok).toBe(false);
  });
});

describe('Inspiración bárdica', () => {
  const nombre = 'Inspiración bárdica';
  const conCar = { car: 16 };
  const e = (ed: Edicion, nivel = 5) => conRasgo(ed, 'Bardo', nivel, nombre, {}, conCar);
  const a = 'aldric';

  it('el dado sube con el nivel y los usos salen del carisma', () => {
    expect(receta(e('2014', 1)).lema).toContain('1d6');
    expect(receta(e('2014', 5)).lema).toContain('1d8');
    expect(receta(e('2024', 10)).lema).toContain('1d10');
    expect(receta(e('2024', 15)).lema).toContain('1d12');
    expect(receta(e('2014')).usos!.max).toBe(hoja(e('2014'), pj(e('2014'), otro.id)).mod.car);
  });

  it('dura 10 minutos en 2014 y 1 hora en 2024, y solo en otra criatura', () => {
    const { estado } = usar(e('2014'), { objetivoId: a });
    expect(pj(estado, a).efectos!.find((x) => x.nombre === nombre)!.duracion).toEqual({ tipo: 'tiempo', segundos: 600 });
    expect(pj(usar(e('2024'), { objetivoId: a }).estado, a).efectos!.find((x) => x.nombre === nombre)!.duracion).toEqual({ tipo: 'tiempo', segundos: 3600 });
    expect(prepararRasgo(e('2014'), eleccion())).toMatchObject({ ok: false, motivo: 'Tiene que ser otra criatura' });
  });

  it('gasta un uso y no se acumula', () => {
    const { estado } = usar(e('2014'), { objetivoId: a });
    expect(rasgo(estado).usos).toBe(rasgo(estado).usosMax! - 1);
    expect(prepararRasgo(estado, eleccion({ objetivoId: a })).ok).toBe(false);
  });

  it('a nivel 5 pasa a volver con un descanso corto, también si ya lo tenía apuntado', () => {
    const e0 = conRasgo('2014', 'Bardo', 4, nombre, { usosMax: 3, usos: 1, recarga: 'Descanso largo' }, conCar);
    expect(receta(e0).usos!.recarga).toBe('Descanso largo');
    const subido = conPj(e0, otro.id, (p) => ({ ...p, clases: [{ clase: 'Bardo', nivel: 5 }] }));
    expect(rasgo(ajustarUsosPorNivel(subido, otro.id)).recarga).toBe('Descanso corto');
  });
});

describe('Canalizar divinidad', () => {
  const nombre = 'Canalizar divinidad';
  const ids = (e: Estado) => receta(e).opciones!.map((o) => o.id);

  it('sus usos dependen de la clase, el nivel y la edición', () => {
    const max = (ed: Edicion, clase: string, n: number) => receta(conRasgo(ed, clase, n, nombre)).usos?.max;
    expect([max('2014', 'Clérigo', 2), max('2014', 'Clérigo', 6), max('2014', 'Clérigo', 18)]).toEqual([1, 2, 3]);
    expect([max('2024', 'Clérigo', 2), max('2024', 'Clérigo', 6), max('2024', 'Clérigo', 18)]).toEqual([2, 3, 4]);
    expect([max('2014', 'Paladín', 3), max('2014', 'Paladín', 11)]).toEqual([1, 1]);
    expect([max('2024', 'Paladín', 3), max('2024', 'Paladín', 11)]).toEqual([2, 3]);
  });

  it('en 2024 un descanso corto devuelve un uso y uno largo, todos; en 2014, el corto los devuelve todos', () => {
    const dos = (ed: Edicion) => usar(usar(conRasgo(ed, 'Clérigo', 6, nombre), { opcion: 'subclase' }).estado, { opcion: 'subclase' }).estado;
    const descansar = (e: Estado, d: 'corto' | 'largo') => aplicarRecarga(e, prepararRecarga(e, [otro.id], d));
    expect(rasgo(dos('2024')).usos).toBe(1);
    expect(rasgo(descansar(dos('2024'), 'corto')).usos).toBe(2);
    expect(rasgo(descansar(dos('2024'), 'largo')).usos).toBe(3);
    expect(rasgo(dos('2014')).usos).toBe(0);
    expect(rasgo(descansar(dos('2014'), 'corto')).usos).toBe(2);
  });

  it('Chispa divina solo existe en 2024 y cura o daña', () => {
    expect(ids(conRasgo('2014', 'Clérigo', 5, nombre))).toEqual(['expulsar', 'subclase']);
    const e = herido(conRasgo('2024', 'Clérigo', 7, nombre, {}, { sab: 14 }), 'aldric', 1);
    expect(ids(e)).toEqual(['chispa-cura', 'chispa-dano', 'expulsar', 'subclase']);
    const cura = usar(e, { opcion: 'chispa-cura', objetivoId: 'aldric' });
    const mod = hoja(e, pj(e, otro.id)).mod.sab;
    expect(pj(cura.estado, 'aldric').pvActual).toBe(1 + 2 + mod);
    expect(rasgo(cura.estado).usos).toBe(rasgo(cura.estado).usosMax! - 1);
    const dano = usar(e, { opcion: 'chispa-dano' });
    expect(dano.plan.tarjeta.salvacion).toMatchObject({ car: 'con', exito: 'mitad de daño' });
    expect(dano.plan.tarjeta.objetivos).toEqual([]);
  });

  it('Expulsar deja la CD y lo que tiene que aplicar la mesa', () => {
    const e = conRasgo('2014', 'Clérigo', 8, nombre);
    const { plan } = usar(e, { opcion: 'expulsar' });
    expect(plan.tarjeta.salvacion).toMatchObject({ car: 'sab', cd: hoja(e, pj(e, otro.id)).conjuros!.cd.total });
    expect(plan.tarjeta.pendiente).toContain('VD 1');
    expect(plan.tirada).toBeUndefined();
    expect(usar(conRasgo('2024', 'Clérigo', 5, nombre, {}, { sab: 16 }), { opcion: 'expulsar' }).plan.tirada!.dados).toHaveLength(3);
  });

  it('el paladín tiene Sentido divino en 2024 y sin usos no se puede', () => {
    const e = conRasgo('2024', 'Paladín', 3, nombre);
    expect(ids(e)).toEqual(['sentido', 'subclase']);
    expect(ids(conRasgo('2014', 'Paladín', 3, nombre))).toEqual(['subclase']);
    const sin = conRasgo('2014', 'Paladín', 3, nombre, { usosMax: 1, usos: 0 });
    expect(agotado(rasgo(sin), receta(sin))).toBe(true);
    expect(prepararRasgo(sin, eleccion()).ok).toBe(false);
    expect(prepararRasgo(e, eleccion({ opcion: 'inventada' })).ok).toBe(false);
  });
});

describe('Ataque furtivo', () => {
  const nombre = 'Ataque furtivo';

  it('tira la mitad de su nivel en d6 y no gasta nada', () => {
    const e = conRasgo('2014', 'Pícaro', 5, nombre);
    expect(formula(e)).toBe('3d6');
    expect(formula(conRasgo('2014', 'Pícaro', 6, nombre))).toBe('3d6');
    expect(formula(conRasgo('2014', 'Rogue', 7, 'Sneak Attack'))).toBe('4d6');
    const { plan, estado } = usar(e);
    expect(plan.gasta).toBe(0);
    expect(rasgo(estado).usosMax).toBeUndefined();
    expect(plan.tarjeta.tiradas[0].tipo).toBe('dano');
  });

  it('no se gasta aunque la ficha le haya puesto un contador', () => {
    const e = conRasgo('2014', 'Pícaro', 5, nombre, { usosMax: 1, usos: 0 });
    expect(agotado(rasgo(e), receta(e))).toBe(false);
    expect(rasgo(usar(e).estado).usos).toBe(0);
  });

  it('un crítico dobla los dados', () => {
    const { plan } = usar(conRasgo('2014', 'Pícaro', 5, nombre), { critico: true });
    expect(plan.tirada!.dados).toHaveLength(6);
  });

  it('Golpe astuto solo existe en 2024 desde nivel 5 y quita dados', () => {
    const e = conRasgo('2024', 'Pícaro', 5, nombre);
    expect(receta(e).menosDados!.max).toBe(2);
    expect(formula(e, { menos: 1 })).toBe('2d6');
    expect(formula(e, { menos: 99 })).toBe('1d6');
    expect(receta(conRasgo('2024', 'Pícaro', 3, nombre)).menosDados).toBeUndefined();
    const antigua = conRasgo('2014', 'Pícaro', 5, nombre);
    expect(receta(antigua).menosDados).toBeUndefined();
    expect(formula(antigua, { menos: 1 })).toBe('3d6');
  });
});

describe('Puntos de ki', () => {
  it('se reconoce por varios nombres y da un punto por nivel de monje', () => {
    for (const nombre of ['Ki', 'Puntos de ki', 'Ki points', 'Focus Points', 'Puntos de concentración']) {
      expect(receta(conRasgo('2014', 'Monje', 6, nombre))).toMatchObject({ id: 'ki', usos: { max: 6, recarga: 'Descanso corto' } });
    }
    expect(receta(conRasgo('2014', 'Monje', 1, 'Ki')).usos).toBeNull();
    for (const nombre of ['Kit de sanador', 'Concentración', 'Foco arcano']) expect(recetaDe(base, pj(base, otro.id), { id: 'x', nombre })).toBeNull();
  });

  it('cada acción gasta un punto y la tarjeta lo cuenta', () => {
    const { estado, plan } = usar(conRasgo('2014', 'Monje', 6, 'Ki'), { opcion: 'rafaga' });
    expect(rasgo(estado)).toMatchObject({ usosMax: 6, usos: 5, recarga: 'Descanso corto' });
    expect(plan.tarjeta.gasto).toBe('Gasta 1 de 6 puntos');
    expect(plan.tarjeta.efecto).toContain('dos golpes');
  });

  it('Golpe aturdidor deja la CD de Sabiduría y llega a nivel 5', () => {
    const e = conRasgo('2014', 'Monje', 5, 'Ki');
    const hj = hoja(e, pj(e, otro.id));
    expect(usar(e, { opcion: 'aturdidor' }).plan.tarjeta.salvacion).toMatchObject({ car: 'con', cd: 8 + hj.competencia.total + hj.mod.sab });
    expect(prepararRasgo(conRasgo('2014', 'Monje', 4, 'Ki'), eleccion({ opcion: 'aturdidor' })).ok).toBe(false);
  });

  it('cambia el texto con la edición', () => {
    const lema = (ed: Edicion, n: number) => receta(conRasgo(ed, 'Monje', n, 'Ki')).opciones!.find((o) => o.id === 'rafaga')!.lema;
    expect(lema('2014', 10)).toContain('dos golpes');
    expect(lema('2024', 9)).toContain('Dos golpes');
    expect(lema('2024', 10)).toContain('Tres golpes');
  });

  it('otro gasto: los puntos que se elijan, sin pasarse', () => {
    const e = conRasgo('2014', 'Monje', 6, 'Ki');
    expect(rasgo(usar(e, { opcion: 'otro', puntos: 4 }).estado).usos).toBe(2);
    expect(prepararRasgo(e, eleccion({ opcion: 'otro', puntos: 7 }))).toMatchObject({ ok: false, motivo: 'Solo quedan 6' });
    expect(prepararRasgo(e, eleccion({ opcion: 'otro' })).ok).toBe(false);
  });
});

describe('Puntos de hechicería', () => {
  const nombre = 'Puntos de hechicería';
  const e0 = conRasgo('2014', 'Hechicero', 5, nombre);

  it('da un punto por nivel y vuelve con un descanso largo', () => {
    expect(receta(e0)).toMatchObject({ id: 'hechiceria', usos: { max: 5, recarga: 'Descanso largo' } });
    expect(receta(conRasgo('2024', 'Sorcerer', 2, 'Sorcery Points')).usos!.max).toBe(2);
    expect(receta(conRasgo('2014', 'Hechicero', 1, nombre)).usos).toBeNull();
  });

  it('crea un espacio gastado por lo que cuesta', () => {
    const e = conPj(e0, otro.id, (p) => ({ ...p, espaciosUsados: [2, 1] }));
    const { estado, plan } = usar(e, { opcion: 'crear-2' });
    expect(pj(estado, otro.id).espaciosUsados).toEqual([2, 0]);
    expect(rasgo(estado).usos).toBe(2);
    expect(plan.tarjeta.gasto).toContain('Recupera un espacio de nivel 2');
    expect(rasgo(usar(e, { opcion: 'crear-1' }).estado).usos).toBe(3);
  });

  it('sin ninguno gastado crea uno de más: se gasta el primero y se va con el descanso largo', () => {
    const { estado, plan } = usar(e0, { opcion: 'crear-1' });
    expect(plan.tarjeta.gasto).toContain('Crea un espacio de nivel 1 hasta el descanso largo');
    expect(pj(estado, otro.id).espaciosCreados).toEqual([1]);
    const antes = espaciosConExtra(pj(e0, otro.id))[0];
    expect(espaciosConExtra(pj(estado, otro.id))[0]).toBe(antes + 1);
    // Al gastar un espacio de nivel 1, se va el creado; los suyos siguen enteros
    const gastado = gastarEspacio(estado, otro.id, 1, 1);
    expect(pj(gastado, otro.id).espaciosCreados).toBeUndefined();
    expect(pj(gastado, otro.id).espaciosUsados ?? []).toEqual([]);
    // Si no lo gasta, el descanso largo se lo lleva
    expect(pj(descansarEspacios(estado, [otro.id], 'largo'), otro.id).espaciosCreados).toBeUndefined();
    expect(pj(descansarEspacios(estado, [otro.id], 'corto'), otro.id).espaciosCreados).toEqual([1]);
  });

  it('solo crea espacios del nivel que permite su nivel de hechicero (2, 3, 5, 7 y 9)', () => {
    const crear = (n: number) => receta(conRasgo('2014', 'Hechicero', n, nombre)).opciones!.filter((o) => o.accion === 'crear').map((o) => o.nivelEspacio);
    expect(crear(2)).toEqual([1]);
    expect(crear(4)).toEqual([1, 2]);
    expect(crear(7)).toEqual([1, 2, 3, 4]);
    expect(crear(9)).toEqual([1, 2, 3, 4, 5]);
  });

  it('no pasa de sus puntos', () => {
    const e = conPj(e0, otro.id, (p) => ({ ...p, espaciosUsados: [0, 0, 1], habilidades: p.habilidades!.map((h) => (h.id === 'r' ? { ...h, usosMax: 5, usos: 4 } : h)) }));
    expect(prepararRasgo(e, eleccion({ opcion: 'crear-3' }))).toMatchObject({ ok: false, motivo: 'Solo quedan 4' });
    expect(receta(e0).opciones!.map((o) => o.id)).toEqual(['metamagia', 'crear-1', 'crear-2', 'crear-3', 'convertir']);
  });

  it('convierte un espacio en tantos puntos como su nivel, sin pasarse del máximo', () => {
    const gastado = usar(e0, { opcion: 'metamagia', puntos: 4 }).estado;
    const { estado, plan } = usar(gastado, { opcion: 'convertir', espacio: { nivel: 2 } });
    expect(pj(estado, otro.id).espaciosUsados).toEqual([0, 1]);
    expect(rasgo(estado).usos).toBe(3);
    expect(plan.tarjeta.gasto).toContain('Gana 2 puntos');
    expect(prepararRasgo(e0, eleccion({ opcion: 'convertir', espacio: { nivel: 1 } }))).toMatchObject({ ok: false, motivo: 'Se pasaría de sus 5 puntos' });
  });

  it('con la reserva a 0 todavía se puede convertir un espacio', () => {
    const e = conRasgo('2014', 'Hechicero', 5, nombre, { usosMax: 5, usos: 0 });
    expect(agotado(rasgo(e), receta(e))).toBe(false);
    expect(rasgo(usar(e, { opcion: 'convertir', espacio: { nivel: 3 } }).estado).usos).toBe(3);
  });

  it('el coste de cada espacio es el mismo en las dos ediciones', () => {
    const costes = (ed: Edicion) => receta(conRasgo(ed, 'Hechicero', 9, nombre)).opciones!.filter((o) => o.accion === 'crear').map((o) => o.coste);
    expect(costes('2014')).toEqual([2, 3, 5, 6, 7]);
    expect(costes('2024')).toEqual([2, 3, 5, 6, 7]);
  });
});

describe('reacciones a los PV', () => {
  const concentrado = conPj(base, otro.id, (p) => ({ ...p, condiciones: [], efectos: [{ id: 'c', nombre: 'Bendecir', concentracion: true, modificadores: [], duracion: { tipo: 'indefinida' } }] }));
  const danar = (e: Estado, n: number) => reaccionarPv(e, cambiarPv(e, otro.id, -n).estado);

  it('caer a 0 deja inconsciente y sin concentración; curarse lo levanta', () => {
    const caido = danar(concentrado, 9999);
    expect(pj(caido, otro.id).condiciones).toContain('inconsciente');
    expect(concentracionDe(caido, otro.id)).toBeNull();
    const curado = reaccionarPv(caido, cambiarPv(caido, otro.id, 3).estado);
    // Sigue en el suelo: 2014 «falls prone»; 2024 «When this condition ends, you remain Prone»
    expect(pj(curado, otro.id).condiciones).toEqual(['Derribado']);
  });

  it('quitar a mano la condición a 0 PV no la vuelve a poner', () => {
    const caido = danar(concentrado, 9999);
    const sinCond = conPj(caido, otro.id, (p) => ({ ...p, condiciones: [] }));
    expect(pj(reaccionarPv(caido, sinCond), otro.id).condiciones).toEqual([]);
  });

  it('un golpe que no tumba no toca nada', () => {
    const e1 = danar(concentrado, 1);
    expect(pj(e1, otro.id).condiciones).toEqual([]);
    expect(concentracionDe(e1, otro.id)).toBe('Bendecir');
  });

  it('apagada la herramienta, no reacciona', () => {
    const e0 = cambiarHerramientas(concentrado, { automatizacion: false });
    expect(pj(danar(e0, 9999), otro.id).condiciones).toEqual([]);
  });

  it('la CD de concentración es 10 o la mitad del daño, con tope de 30 en 2024', () => {
    expect(cdConcentracion(7, '2014')).toBe(10);
    expect(cdConcentracion(33, '2014')).toBe(16);
    expect(cdConcentracion(100, '2014')).toBe(50);
    expect(cdConcentracion(100, '2024')).toBe(30);
  });
});

describe('salvaciones de muerte', () => {
  /** Tira con el dado que se le diga, como lo hace la app: con `reaccionarPv` envolviendo el cambio. */
  const tirar = (e: Estado, dado: number) => {
    const r = prepararSalvacionMuerte(e, otro.id, () => dado);
    if (!r.ok) throw new Error(r.motivo);
    return { plan: r.plan, estado: reaccionarPv(e, aplicarSalvacionMuerte(e, r.plan)) };
  };
  const caido = (ed: Edicion = '2014', datos: Partial<Personaje> = {}) => {
    const e = conPj(cambiarEdicion(base, ed), otro.id, (p) => ({ ...p, condiciones: [], efectos: [], pvActual: 5, pvTemporales: undefined, ...datos }));
    return reaccionarPv(e, cambiarPv(e, otro.id, -5).estado);
  };
  const muerte = (e: Estado) => pj(e, otro.id).muerte;

  it('solo se tira a 0 PV', () => {
    expect(prepararSalvacionMuerte(base, otro.id)).toMatchObject({ ok: false });
    expect(estadoMuerte(pj(caido(), otro.id))).toBe('cayendo');
  });

  it('10 o más es un éxito; menos, un fallo', () => {
    expect(muerte(tirar(caido(), 10).estado)).toEqual({ exitos: 1, fallos: 0 });
    expect(muerte(tirar(caido(), 9).estado)).toEqual({ exitos: 0, fallos: 1 });
    expect(tirar(caido(), 10).plan.nota).toContain('1/3');
  });

  it('un 1 natural son dos fallos', () => {
    const { estado, plan } = tirar(caido(), 1);
    expect(muerte(estado)).toEqual({ exitos: 0, fallos: 2 });
    expect(plan.nota).toContain('dos fallos');
  });

  it('Suerte del mediano: un 1 en la salvación de muerte se repite (2014 «saving throw», 2024 «D20 Test»)', () => {
    for (const [ed, nombre] of [['2014', 'Lucky'], ['2024', 'Suerte']] as const) {
      const dados = [1, 15];
      const e = caido(ed, { habilidades: [{ id: 'h-suerte', nombre, tipo: 'raza' }] });
      const r = prepararSalvacionMuerte(e, otro.id, () => dados.shift()!);
      if (!r.ok) throw new Error(r.motivo);
      expect(r.plan.resultado).toBe('exito');
    }
    // Sin el rasgo, el 1 sigue siendo dos fallos
    expect(tirar(caido(), 1).plan.resultado).toBe('dos-fallos');
  });

  it('un 20 natural levanta a 1 PV, consciente (aún derribado) y sin salvaciones', () => {
    const r = tirar(tirar(caido(), 5).estado, 20);
    expect(pj(r.estado, otro.id).pvActual).toBe(1);
    expect(pj(r.estado, otro.id).condiciones).toEqual(['Derribado']);
    expect(muerte(r.estado)).toBeUndefined();
    expect(r.plan.nota).toContain('1 PV');
  });

  it('tres éxitos dejan estable, ya no se tira y sigue inconsciente', () => {
    const e = tirar(tirar(tirar(caido(), 15).estado, 15).estado, 15).estado;
    expect(estadoMuerte(pj(e, otro.id))).toBe('estable');
    expect(pj(e, otro.id).condiciones).toContain('inconsciente');
    expect(prepararSalvacionMuerte(e, otro.id)).toMatchObject({ ok: false });
  });

  it('tres fallos matan', () => {
    const r = tirar(tirar(caido(), 5).estado, 1);
    expect(estadoMuerte(pj(r.estado, otro.id))).toBe('muerto');
    expect(r.plan.nota).toContain('ha muerto');
    expect(prepararSalvacionMuerte(r.estado, otro.id)).toMatchObject({ ok: false });
  });

  it('se reinician al curarse', () => {
    const e = tirar(tirar(caido(), 5).estado, 15).estado;
    const curado = reaccionarPv(e, cambiarPv(e, otro.id, 3).estado);
    expect(muerte(curado)).toBeUndefined();
    expect(pj(curado, otro.id).condiciones).toEqual(['Derribado']);
    const otraVez = reaccionarPv(curado, cambiarPv(curado, otro.id, -3).estado);
    expect(muerte(otraVez)).toBeUndefined();
  });

  it('si le curan mientras rueda el dado, la tirada ya no cuenta', () => {
    const e = caido();
    const r = prepararSalvacionMuerte(e, otro.id, () => 5);
    if (!r.ok) throw new Error(r.motivo);
    const curado = reaccionarPv(e, cambiarPv(e, otro.id, 3).estado);
    expect(muerte(aplicarSalvacionMuerte(curado, r.plan))).toBeUndefined();
  });

  it('recibir daño a 0 PV es un fallo; los temporales lo paran', () => {
    const e = caido();
    expect(muerte(recibirDano(e, otro.id, 1))).toEqual({ exitos: 0, fallos: 1 });
    const conTemp = conPj(e, otro.id, (p) => ({ ...p, pvTemporales: 4 }));
    expect(muerte(recibirDano(conTemp, otro.id, 3))).toBeUndefined();
    expect(muerte(recibirDano(conTemp, otro.id, 5))).toEqual({ exitos: 0, fallos: 1 });
  });

  it('recibir daño estando estable acaba con la estabilidad', () => {
    const e = fijarSalvacionesMuerte(caido(), otro.id, { exitos: 3 });
    expect(muerte(recibirDano(e, otro.id, 1))).toEqual({ exitos: 0, fallos: 1 });
  });

  it('caer no cuenta como fallo, y el daño masivo mata en el acto', () => {
    const e = conPj(cambiarEdicion(base, '2014'), otro.id, (p) => ({ ...p, pvActual: 5, condiciones: [], efectos: [], pvTemporales: undefined }));
    const max = hoja(e, pj(e, otro.id)).pvMax.total;
    expect(muerte(reaccionarPv(e, recibirDano(e, otro.id, 5)))).toBeUndefined();
    expect(muerte(reaccionarPv(e, recibirDano(e, otro.id, 4 + max)))).toBeUndefined();
    const masivo = reaccionarPv(e, recibirDano(e, otro.id, 5 + max));
    expect(estadoMuerte(pj(masivo, otro.id))).toBe('muerto');
    expect(pj(masivo, otro.id).condiciones).toContain('inconsciente');
  });

  it('el agotamiento afecta según la edición: desventaja en 2014 y −2 por nivel en 2024', () => {
    const r14 = prepararSalvacionMuerte(caido('2014', { agotamiento: 3 }), otro.id, () => 12);
    if (!r14.ok) throw new Error(r14.motivo);
    expect(r14.plan.tirada).toMatchObject({ modo: 'desventaja', modificador: 0 });
    expect(r14.plan.tirada.dados).toHaveLength(2);
    const r24 = prepararSalvacionMuerte(caido('2024', { agotamiento: 2 }), otro.id, () => 12);
    if (!r24.ok) throw new Error(r24.motivo);
    expect(r24.plan.tirada.modificador).toBe(-4);
    expect(total(r24.plan.tirada)).toBe(8);
    expect(r24.plan.resultado).toBe('fallo');
    // Un 20 natural levanta igual
    const r20 = prepararSalvacionMuerte(caido('2024', { agotamiento: 2 }), otro.id, () => 20);
    expect(r20).toMatchObject({ ok: true, plan: { resultado: 'levanta' } });
  });

  // La ventaja va marcada con `aplicaA` (como la de cualquier tirada), no se lee del texto (auditoría)
  it('Faro de esperanza da ventaja', () => {
    const faro = { id: 'f', nombre: 'Faro de esperanza', duracion: { tipo: 'indefinida' as const }, modificadores: [{ objetivo: 'ventaja' as const, texto: 'salvaciones de Sabiduría y de muerte', aplicaA: ['salv:sab' as const, 'salv:muerte' as const] }] };
    const e = conPj(caido(), otro.id, (p) => ({ ...p, efectos: [faro] }));
    const r = prepararSalvacionMuerte(e, otro.id, () => 12);
    expect(r).toMatchObject({ ok: true, plan: { tirada: { modo: 'ventaja' } } });
  });

  it('Durable (2024), una dote, también: antes ni se miraba (solo los efectos) ni encajaba su texto', () => {
    const durable = { id: 'd', nombre: 'Durable', tipo: 'dote' as const, modificadores: [{ objetivo: 'ventaja' as const, texto: 'salvaciones de muerte', aplicaA: ['salv:muerte' as const] }] };
    const e = conPj(caido(), otro.id, (p) => ({ ...p, habilidades: [...(p.habilidades ?? []), durable] }));
    expect(prepararSalvacionMuerte(e, otro.id, () => 12)).toMatchObject({ ok: true, plan: { tirada: { modo: 'ventaja' } } });
  });

  it('se pueden marcar a mano y acotan entre 0 y 3', () => {
    const e = fijarSalvacionesMuerte(caido(), otro.id, { fallos: 9 });
    expect(muerte(e)).toEqual({ exitos: 0, fallos: 3 });
    expect(muerte(fijarSalvacionesMuerte(e, otro.id, { fallos: 0 }))).toBeUndefined();
  });

  it('apagada la herramienta, el daño no cuenta', () => {
    const e = cambiarHerramientas(caido(), { automatizacion: false });
    expect(muerte(recibirDano(e, otro.id, 1))).toBeUndefined();
  });
});

describe('arreglos del núcleo de reglas (bloque 1)', () => {
  const concentrado = (e: Estado) => conPj(e, otro.id, (p) => ({ ...p, condiciones: [], efectos: [{ id: 'c', nombre: 'Bendecir', concentracion: true, modificadores: [], duracion: { tipo: 'indefinida' } }] }));
  const muerto = (e: Estado) => conPj(e, otro.id, (p) => ({ ...p, pvActual: 0, pvTemporales: undefined, condiciones: ['inconsciente'], muerte: { exitos: 0, fallos: 3 } }));

  it('2024: Imposición de manos quita Envenenado desde el nivel 1', () => {
    expect(receta(conRasgo('2024', 'Paladín', 3, 'Imposición de manos')).costeVeneno).toBe(5);
    expect(receta(conRasgo('2014', 'Paladín', 3, 'Imposición de manos')).costeVeneno).toBe(5);
  });

  it('2024: la Furia recupera un uso con el descanso corto; en 2014, solo con el largo', () => {
    expect(receta(conRasgo('2024', 'Bárbaro', 3, 'Furia')).usos?.recarga).toBe('Descanso corto (recupera 1)');
    expect(receta(conRasgo('2014', 'Bárbaro', 3, 'Furia')).usos?.recarga).toBe('Descanso largo');
  });

  it('cambiar la edición pone al día los usos guardados', () => {
    const e = conRasgo('2014', 'Guerrero', 5, 'Segundo aliento', { usosMax: 1, usos: 1, recarga: 'Descanso corto' });
    const e24 = cambiarEdicionYUsos(e, '2024');
    expect(rasgo(e24)).toMatchObject({ usosMax: 3, usos: 3, recarga: 'Descanso corto (recupera 1)' });
  });

  it('una curación normal no levanta a un muerto; Revivir (resucita) sí', () => {
    const e = muerto(base);
    expect(cambiarPv(e, otro.id, 8).estado).toBe(e);
    expect(cambiarPv(e, otro.id, 8).despues).toBe(0);
    const vivo = cambiarPv(e, otro.id, 8, { resucita: true });
    expect(vivo.despues).toBe(8);
    expect(estadoMuerte(pj(reaccionarPv(e, vivo.estado), otro.id))).toBe('consciente');
  });

  it('Imposición de manos no cura a un muerto', () => {
    const e = muerto(conRasgo('2014', 'Paladín', 5, 'Imposición de manos'));
    const r = prepararRasgo(e, { ...eleccion({ objetivoId: otro.id, puntos: 5 }) }, {}, () => 1);
    expect(r.ok).toBe(false);
  });

  it('quedar incapacitado rompe la concentración', () => {
    const e = concentrado(base);
    for (const cond of ['paralizado', 'aturdido', 'incapacitado']) {
      const despues = conPj(e, otro.id, (p) => ({ ...p, condiciones: [cond] }));
      expect(concentracionDe(reaccionarPv(e, despues), otro.id)).toBeNull();
    }
    // Una condición que no incapacita la deja
    const asustado = conPj(e, otro.id, (p) => ({ ...p, condiciones: ['asustado'] }));
    expect(concentracionDe(reaccionarPv(e, asustado), otro.id)).toBe('Bendecir');
  });

  it('la salvación de muerte suma los bonos a todas las salvaciones', () => {
    const bonus = (mods: NonNullable<Personaje['efectos']>[number]['modificadores']) => {
      const e0 = conPj(base, otro.id, (p) => ({ ...p, condiciones: [], efectos: [{ id: 'b', nombre: 'Bono', modificadores: mods, duracion: { tipo: 'indefinida' } }], pvActual: 5, pvTemporales: undefined }));
      const caido = reaccionarPv(e0, cambiarPv(e0, otro.id, -5).estado);
      const r = prepararSalvacionMuerte(caido, otro.id, () => 8);
      if (!r.ok) throw new Error(r.motivo);
      return r.plan;
    };
    // Sin bono, 8 es un fallo; con +2 llega a 10
    expect(bonus([]).resultado).toBe('fallo');
    expect(bonus([{ objetivo: 'salv:todas', valor: 2 }]).resultado).toBe('exito');
    // Bendecir: un d4 más
    const conDado = bonus([{ objetivo: 'salv:todas', dado: '1d4' }]);
    expect(conDado.tirada.dados.length).toBe(2);
    expect(total(conDado.tirada)).toBe(16);
  });
});
