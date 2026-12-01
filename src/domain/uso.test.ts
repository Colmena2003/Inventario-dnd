import { usarHabilidad as usarHabilidadDom } from './habilidades';
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { hoja } from './hoja';
import { cambiarPv, eliminarPersonaje, fijarPvTemporales, guardarPersonaje, personajeVacio, validarPersonaje } from './personajes';
import {
  aplicarEfecto, aplicarRecarga, aplicarUso, descansarEfectos, descansoDeRecarga, editarEfecto, EFECTOS_COMUNES, HORA, pasarTiempo, prepararRecarga, prepararUso,
  quitarEfecto, RONDA, textoDuracion, tirar,
} from './uso';
import type { Estado } from './tipos';

const e0 = estadoInicial();
const pj = (id: string, e = e0) => e.personajes.find((p) => p.id === id)!;
const objeto = (nombre: string, dueno: string | null, e = e0) =>
  e.objetos.find((o) => o.nombre === nombre && (dueno ? o.propietario.tipo === 'personaje' && o.propietario.id === dueno : o.propietario.tipo === 'alijo'))!;
/** Siempre saca el máximo del dado. */
const alto = () => 0.999;

describe('dados', () => {
  it('tira expresiones con modificador', () => {
    expect(tirar('Recuperas 2d4+2 PV', alto)).toMatchObject({ expr: '2d4+2', total: 10 });
    expect(tirar('1d6 − 1', () => 0)).toMatchObject({ total: 0 });
    expect(tirar('sin dados')).toBeNull();
  });
});

describe('usar objetos', () => {
  it('una poción de curación se gasta y cura sin pasar del máximo', () => {
    const e1: Estado = { ...e0, personajes: e0.personajes.map((p) => (p.id === 'aldric' ? { ...p, pvActual: 10 } : p)) };
    const pocion = objeto('Poción de curación', 'aldric', e1);
    const r = prepararUso(e1, pocion.id, undefined, alto);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plan.cura).toBe(10);
    expect(r.texto).toContain('recupera 10 PV');
    const e2 = aplicarUso(e1, r.plan);
    expect(pj('aldric', e2).pvActual).toBe(20);
    expect(objeto('Poción de curación', 'aldric', e2).cantidad).toBe(pocion.cantidad - 1);
  });
  it('un objeto con cargas gasta una y se niega sin cargas', () => {
    const anillo = objeto('Anillo de estrellas fugaces', 'nerys');
    const r = prepararUso(e0, anillo.id);
    if (!r.ok) throw new Error(r.motivo);
    const e1 = aplicarUso(e0, r.plan);
    expect(e1.objetos.find((o) => o.id === anillo.id)!.cargas).toBe(2);
    const vacio = { ...e0, objetos: e0.objetos.map((o) => (o.id === anillo.id ? { ...o, cargas: 0 } : o)) };
    expect(prepararUso(vacio, anillo.id)).toMatchObject({ ok: false });
  });
  it('un objeto del alijo necesita quién lo use', () => {
    const pocion = objeto('Poción de curación', null);
    expect(prepararUso(e0, pocion.id).ok).toBe(false);
    expect(prepararUso(e0, pocion.id, 'brom').ok).toBe(true);
  });
  it('una poción con efecto lo aplica a quien la bebe', () => {
    const pocion = objeto('Poción de resistencia', 'brom');
    const r = prepararUso(e0, pocion.id);
    if (!r.ok) throw new Error(r.motivo);
    const e1 = aplicarUso(e0, r.plan);
    expect(hoja(e1, pj('brom', e1)).resistencias.map((x) => x.texto)).toContain('fuego');
    expect(e1.objetos.some((o) => o.id === pocion.id)).toBe(false);
  });
});

// Los rasgos de la semilla ya son habilidades (rasgosAHabilidades): se buscan por nombre
const habId = (e: Estado, n: string) => pj('aldric', e).habilidades!.find((h) => h.nombre === n)!.id;
const usarRasgo = (e: Estado, _pj: string, n: string, delta: number) => usarHabilidadDom(e, 'aldric', habId(e, n), delta);

describe('recargas', () => {
  it('un descanso largo recupera cargas con dados y rasgos al máximo', () => {
    const varita = objeto('Varita de proyectil mágico', null);
    let e1: Estado = { ...e0, objetos: e0.objetos.map((o) => (o.id === varita.id ? { ...o, cargas: 0 } : o)) };
    e1 = usarRasgo(e1, 'aldric', 'Imposición de manos', -5);
    const plan = prepararRecarga(e1, e1.personajes.map((p) => p.id), 'largo', alto);
    const e2 = aplicarRecarga(e1, plan);
    expect(e2.objetos.find((o) => o.id === varita.id)!.cargas).toBe(7);
    expect(pj('aldric', e2).habilidades!.find((r) => r.nombre === 'Imposición de manos')!.usos).toBe(25);
  });
  it('un descanso corto solo recupera lo que dice «corto»', () => {
    let e1 = usarRasgo(e0, 'aldric', 'Juramento de devoción', -1);
    e1 = usarRasgo(e1, 'aldric', 'Imposición de manos', -1);
    const e2 = aplicarRecarga(e1, prepararRecarga(e1, ['aldric'], 'corto'));
    const r = (n: string) => pj('aldric', e2).habilidades!.find((x) => x.nombre === n)!.usos;
    expect(r('Juramento de devoción')).toBe(1);
    expect(r('Imposición de manos')).toBe(24);
  });
});

describe('efectos temporales', () => {
  const escudo = EFECTOS_COMUNES.find((x) => x.nombre === 'Escudo de la fe')!;
  it('cambian la hoja mientras duran y se acaban con el tiempo', () => {
    const ca = hoja(e0, pj('ysolde')).ca.total;
    const e1 = aplicarEfecto(e0, ['ysolde'], escudo);
    expect(hoja(e1, pj('ysolde', e1)).ca.total).toBe(ca + 2);
    const r = pasarTiempo(e1, ['ysolde'], 5 * 60);
    expect(textoDuracion(pj('ysolde', r.estado).efectos![0].duracion)).toBe('5 min');
    const fin = pasarTiempo(r.estado, ['ysolde'], 10 * RONDA * 10);
    expect(fin.terminados).toHaveLength(1);
    expect(hoja(fin.estado, pj('ysolde', fin.estado)).ca.total).toBe(ca);
  });
  it('el mismo efecto se renueva en lugar de sumarse, y se puede quitar', () => {
    const e1 = aplicarEfecto(aplicarEfecto(e0, ['brom'], escudo), ['brom'], escudo);
    expect(pj('brom', e1).efectos).toHaveLength(1);
    const e2 = quitarEfecto(e1, 'brom', pj('brom', e1).efectos![0].id);
    expect(pj('brom', e2).efectos).toHaveLength(0);
  });
  describe('editar un efecto ya puesto', () => {
    const ayuda = { nombre: 'Ayuda', duracion: { tipo: 'tiempo' as const, segundos: 8 * HORA }, modificadores: [{ objetivo: 'pvMax' as const, valor: 5 }] };
    it('lo cambia sin duplicarlo y conserva su id', () => {
      const e1 = aplicarEfecto(e0, ['brom'], escudo);
      const { id } = pj('brom', e1).efectos![0];
      const e2 = editarEfecto(e1, 'brom', id, { ...escudo, nombre: 'Escudo mayor', duracion: { tipo: 'tiempo', segundos: HORA } });
      expect(pj('brom', e2).efectos).toHaveLength(1);
      expect(pj('brom', e2).efectos![0]).toMatchObject({ id, nombre: 'Escudo mayor', duracion: { segundos: HORA } });
    });
    it('sus nuevos modificadores cambian la hoja', () => {
      const ca = hoja(e0, pj('brom')).ca.total;
      const e1 = aplicarEfecto(e0, ['brom'], escudo);
      const e2 = editarEfecto(e1, 'brom', pj('brom', e1).efectos![0].id, { ...escudo, modificadores: [] });
      expect(hoja(e2, pj('brom', e2)).ca.total).toBe(ca);
    });
    it('no toca el mismo efecto de otro personaje ni olvida de qué lanzamiento viene', () => {
      const e1 = aplicarEfecto(e0, ['brom', 'nerys'], { ...escudo, id: 'ef-x', lanzadorId: 'nerys', lanzamientoId: 'lz-1', concentracion: true });
      const e2 = editarEfecto(e1, 'brom', pj('brom', e1).efectos![0].id, { ...escudo, nombre: 'Otro' });
      expect(pj('nerys', e2).efectos![0].nombre).toBe(escudo.nombre);
      expect(pj('brom', e2).efectos![0]).toMatchObject({ nombre: 'Otro', lanzadorId: 'nerys', lanzamientoId: 'lz-1' });
    });
    it('renombrado como otro que ya tiene, lo sustituye en vez de sumarse', () => {
      const e1 = aplicarEfecto(aplicarEfecto(e0, ['brom'], escudo), ['brom'], ayuda);
      const e2 = editarEfecto(e1, 'brom', pj('brom', e1).efectos![1].id, { ...ayuda, nombre: escudo.nombre });
      expect(pj('brom', e2).efectos!.map((x) => x.nombre)).toEqual([escudo.nombre]);
    });
    it('si baja los PV máximos que daba, no se queda con los PV de más', () => {
      const e1 = aplicarEfecto(e0, ['brom'], ayuda);
      const max = hoja(e1, pj('brom', e1)).pvMax.total;
      const lleno = { ...e1, personajes: e1.personajes.map((x) => (x.id === 'brom' ? { ...x, pvActual: max } : x)) };
      const e2 = editarEfecto(lleno, 'brom', pj('brom', lleno).efectos![0].id, { ...ayuda, modificadores: [] });
      expect(pj('brom', e2).pvActual).toBe(max - 5);
    });
    it('si el efecto ya no está, no cambia nada', () => {
      expect(editarEfecto(e0, 'brom', 'no-existe', escudo)).toBe(e0);
    });
  });
  it('fijar FUE 21 sube la carga máxima', () => {
    const fuerza = EFECTOS_COMUNES.find((x) => x.nombre === 'Fuerza de gigante de colina')!;
    const e1 = aplicarEfecto(e0, ['nerys'], fuerza);
    expect(hoja(e1, pj('nerys', e1)).cargaMax).toBe(Math.round(21 * 6.8));
  });
  it('los descansos pasan horas y acaban los efectos «hasta un descanso»', () => {
    const e1 = aplicarEfecto(e0, ['nerys'], { nombre: 'Inspiración', duracion: { tipo: 'descanso', descanso: 'corto' }, modificadores: [] });
    const e2 = aplicarEfecto(e1, ['nerys'], { nombre: 'Ayuda', duracion: { tipo: 'tiempo', segundos: 8 * HORA }, modificadores: [{ objetivo: 'pvMax', valor: 5 }] });
    const r = descansarEfectos(e2, ['nerys'], 'corto');
    expect(pj('nerys', r.estado).efectos!.map((x) => x.nombre)).toEqual(['Ayuda']);
    expect(descansarEfectos(r.estado, ['nerys'], 'largo').terminados).toHaveLength(1);
  });
});

describe('personajes', () => {
  it('se crean, se validan y al borrarlos su equipo va al alijo', () => {
    const nuevo = { ...personajeVacio(e0), nombre: 'Tamsin' };
    expect(validarPersonaje(e0, { ...nuevo, nombre: 'aldric varn' })).not.toBeNull();
    const e1 = guardarPersonaje(e0, nuevo, true);
    expect(e1.personajes).toHaveLength(e0.personajes.length + 1);
    const deBrom = e0.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === 'brom').length;
    const e2 = eliminarPersonaje(e1, 'brom');
    expect(e2.objetos.filter((o) => o.propietario.tipo === 'alijo').length).toBe(e1.objetos.filter((o) => o.propietario.tipo === 'alijo').length + deBrom);
    expect(e2.party.tesoro.po).toBeGreaterThanOrEqual(e1.party.tesoro.po);
  });
});

describe('PV', () => {
  it('el daño no baja de 0 y la curación no pasa del máximo', () => {
    const max = hoja(e0, pj('aldric')).pvMax.total;
    expect(cambiarPv(e0, 'aldric', -500).despues).toBe(0);
    expect(cambiarPv(e0, 'aldric', 500).despues).toBe(max);
    expect(cambiarPv(e0, 'aldric', -4)).toMatchObject({ antes: pj('aldric').pvActual, despues: pj('aldric').pvActual - 4 });
  });

  it('el daño gasta antes los temporales, que no se suman entre sí', () => {
    const actual = pj('aldric').pvActual;
    const e1 = fijarPvTemporales(fijarPvTemporales(e0, 'aldric', 8), 'aldric', 5);
    expect(pj('aldric', e1).pvTemporales).toBe(5);
    expect(cambiarPv(e1, 'aldric', -3)).toMatchObject({ tempAntes: 5, temp: 2, despues: actual });
    const r = cambiarPv(e1, 'aldric', -7);
    expect(r).toMatchObject({ temp: 0, despues: actual - 2 });
    expect(pj('aldric', r.estado).pvTemporales).toBeUndefined();
    expect(cambiarPv(e1, 'aldric', 4).temp).toBe(5);
    expect(pj('aldric', fijarPvTemporales(e1, 'aldric', 0)).pvTemporales).toBeUndefined();
  });
});

describe('objetos con tirada al usar', () => {
  it('tira sus dados (para la mesa 3D), cura sin pasar del máximo y se gasta', () => {
    const e1: Estado = { ...e0, personajes: e0.personajes.map((p) => (p.id === 'aldric' ? { ...p, pvActual: 1 } : p)) };
    const base = objeto('Poción de curación', 'aldric', e1);
    const e2: Estado = { ...e1, objetos: e1.objetos.map((o) => (o.id === base.id ? { ...o, efectos: undefined, tiradaUso: { formula: '2d6+2', efecto: 'curacion' } } : o)) };
    const r = prepararUso(e2, base.id, undefined, alto);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.dados).toEqual({ dados: [{ tipo: 'd6', valor: 6 }, { tipo: 'd6', valor: 6 }], modificador: 2 });
    expect(r.plan.cura).toBe(14);
    const e3 = aplicarUso(e2, r.plan);
    expect(pj('aldric', e3).pvActual).toBe(Math.min(hoja(e3, pj('aldric', e3)).pvMax.total, 15));
  });
  it('una tirada de daño no cura', () => {
    const base = objeto('Poción de curación', 'aldric');
    const e1: Estado = { ...e0, objetos: e0.objetos.map((o) => (o.id === base.id ? { ...o, tiradaUso: { formula: '1d4', efecto: 'dano' } } : o)) };
    const r = prepararUso(e1, base.id, undefined, alto);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.cura).toBeUndefined();
    expect(r.texto).toContain('4 de daño');
  });
});

describe('arreglos del núcleo de reglas (bloque 1)', () => {
  it('una recarga «nunca» o «no se recarga» no vuelve con ningún descanso', () => {
    expect(descansoDeRecarga('Nunca')).toBeNull();
    expect(descansoDeRecarga('No se recarga')).toBeNull();
    expect(descansoDeRecarga('Descanso corto')).toBe('corto');
    expect(descansoDeRecarga('Al amanecer')).toBe('largo');
  });

  it('una poción no levanta a un muerto: avisa y no se gasta', () => {
    const e1: Estado = { ...e0, personajes: e0.personajes.map((p) => (p.id === 'aldric' ? { ...p, pvActual: 0, muerte: { exitos: 0, fallos: 3 } } : p)) };
    const r = prepararUso(e1, objeto('Poción de curación', 'aldric', e1).id, undefined, alto);
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.motivo).toContain('ha muerto');
  });

  it('una poción se le puede dar a un compañero caído: lo cura y lo levanta', () => {
    const e1: Estado = { ...e0, personajes: e0.personajes.map((p) => (p.id === 'brom' ? { ...p, pvActual: 0, muerte: { exitos: 1, fallos: 1 } } : p)) };
    const pocion = objeto('Poción de curación', 'aldric', e1);
    const r = prepararUso(e1, pocion.id, undefined, alto, 'brom');
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.objetivoId).toBe('brom');
    expect(r.texto).toMatch(/le da Poción de curación a Brom.*se levanta/);
    const e2 = aplicarUso(e1, r.plan);
    expect(pj('brom', e2).pvActual).toBe(10);
    expect(pj('aldric', e2).pvActual).toBe(pj('aldric', e1).pvActual);
    expect(objeto('Poción de curación', 'aldric', e2).cantidad).toBe(pocion.cantidad - 1);
  });
});
