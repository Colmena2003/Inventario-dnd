import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { reaccionarPv, cdConcentracion } from './automatizacion';
import { cambiarHerramientas } from './herramientas';
import { hoja } from './hoja';
import { cambiarPv } from './personajes';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { concentracionDe } from './uso';

const base = estadoInicial();
const aldric = base.personajes.find((p) => p.id === 'aldric')!;
const otro = base.personajes.find((p) => p.id !== 'aldric')!;
const imposicion = aldric.habilidades!.find((h) => h.nombre === 'Imposición de manos')!;

const conPj = (e: Estado, id: string, f: (p: Personaje) => Personaje): Estado => ({ ...e, personajes: e.personajes.map((p) => (p.id === id ? f(p) : p)) });
const pj = (e: Estado, id: string) => e.personajes.find((p) => p.id === id)!;
const paladin = (e: Estado) => conPj(e, 'aldric', (p) => ({ ...p, clases: [{ clase: 'Paladín', nivel: 5 }] }));
const herido = (e: Estado, id: string, pv: number) => conPj(e, id, (p) => ({ ...p, pvActual: pv }));
const hab = (e: Estado, id: string, h: HabilidadPj) => conPj(e, id, (p) => ({ ...p, habilidades: [...(p.habilidades ?? []), h] }));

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
});

describe('reacciones a los PV', () => {
  const concentrado = conPj(base, otro.id, (p) => ({ ...p, condiciones: [], efectos: [{ id: 'c', nombre: 'Bendecir', concentracion: true, modificadores: [], duracion: { tipo: 'indefinida' } }] }));
  const danar = (e: Estado, n: number) => reaccionarPv(e, cambiarPv(e, otro.id, -n).estado);

  it('caer a 0 deja inconsciente y sin concentración; curarse lo levanta', () => {
    const caido = danar(concentrado, 9999);
    expect(pj(caido, otro.id).condiciones).toContain('inconsciente');
    expect(concentracionDe(caido, otro.id)).toBeNull();
    const curado = reaccionarPv(caido, cambiarPv(caido, otro.id, 3).estado);
    expect(pj(curado, otro.id).condiciones).toEqual([]);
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
