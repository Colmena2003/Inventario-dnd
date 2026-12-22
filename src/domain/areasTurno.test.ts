import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { areasAlEmpezarTurno, tocaAlAcabar, type Plantilla } from './areasMesa';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import { aplicarLanzamiento, prepararLanzamiento, prepararRepeticion } from './lanzamiento';
import type { Estado, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
function poner(n: string, ed: Edicion, nivel: number, plantilla: Plantilla = { forma: 'circulo', c: { x: 5, y: 5 }, r: 4 }): Estado {
  const e0 = estadoInicial();
  const mago = { ...e0.personajes[0], id: 'mago', edicion: ed, clases: [{ clase: 'Mago', nivel: 20 }], habilidades: [rasgoDeEntrada(fichas.find((x) => x.nombre === n && x.version === ed)!, 'h')], espaciosUsados: [], condiciones: [], efectos: [] } as unknown as Personaje;
  const e = {
    ...e0, personajes: [mago], instancias: [{ id: 'orco', nombre: 'Orco', pvActual: 50, pvMax: 50, pvTemporales: 0, condiciones: [], creada: 0 }],
    escenas: [{ id: 's', nombre: 'S', ancho: 20, alto: 20 }], mesa: { activa: 's' },
    fichas: [{ id: 'f', escenaId: 's', actorId: 'orco', x: 5, y: 5 }, { id: 'g', escenaId: 's', actorId: 'mago', x: 15, y: 15 }],
  } as unknown as Estado;
  const r = prepararLanzamiento(e, { lanzadorId: 'mago', hechizo: mago.habilidades![0], nivel, objetivos: [], area: { escenaId: 's', plantilla, color: '#ffffff' } });
  if (!r.ok) throw new Error(r.motivo);
  return aplicarLanzamiento(e, r.plan);
}
const toca = (e: Estado) => areasAlEmpezarTurno(e, 'orco', 'centro');

describe('áreas en el turno', () => {
  it('cuándo le toca lo dice el texto de cada edición', () => {
    const t = (n: string, v: string) => tocaAlAcabar(fichas.find((x) => x.nombre === n && x.version === v)!.descripcion);
    expect([t('Moonbeam', '2014'), t('Moonbeam', '2024'), t('Cloudkill', '2014'), t('Cloudkill', '2024'), t('Insect Plague', '2014'), t('Hunger of Hadar', '2014')]).toEqual([false, true, false, true, true, false]);
  });

  it.each(['2014', '2024'] as const)('Rayo de luna (%s)', (ed) => {
    expect(toca(poner('Moonbeam', ed, 2))[0]?.fin).toBe(ed === '2024' ? true : undefined);
  });

  it.each(['2014', '2024'] as const)('Hambre de Hadar (%s): frío al empezar, sin salvación, y ácido al acabar', (ed) => {
    const e = poner('Hunger of Hadar', ed, 3);
    const l = toca(e);
    expect(l.map((x) => [!!x.fin, x.salvacion?.car])).toEqual([[false, undefined], [true, 'des']]);
    const ef = e.personajes[0].efectos!.find((x) => x.area)!;
    expect(prepararRepeticion(e, ef, ['orco'])!.tarjeta.danoPendiente!.partes[0]).toMatchObject({ formula: '2d6', etiqueta: 'frío' });
    expect(prepararRepeticion(e, ef, ['orco'], undefined, true)!.tarjeta.danoPendiente!.partes[0]).toMatchObject({ formula: '2d6', etiqueta: 'ácido' });
    // Resuelto lo primero, sigue lo segundo
    const hecho = { ...e, instancias: e.instancias!.map((i) => ({ ...i, turnoHecho: { [l[0].clave]: 7 } })) };
    expect(areasAlEmpezarTurno(hecho, 'orco', 'centro', 7).map((x) => x.fin)).toEqual([true]);
  });

  it('Esfera de fuego: solo al acabar el turno cerca, y sube con el espacio', () => {
    const e = poner('Flaming Sphere', '2014', 4, { forma: 'circulo', c: { x: 5, y: 5 }, r: 1.5 });
    expect(toca(e).map((x) => x.fin)).toEqual([true]);
    expect(prepararRepeticion(e, e.personajes[0].efectos!.find((x) => x.area)!, ['orco'], undefined, true)!.tarjeta.danoPendiente!.partes[0].formula).toBe('4d6');
  });

  it('Muro de fuego: una línea; dentro, al acabar el turno, sin salvación', () => {
    const e = poner('Wall of Fire', '2024', 4, { forma: 'linea', o: { x: 2, y: 5.5 }, d: { x: 1, y: 0 }, largo: 12, ancho: 1 });
    expect(toca(e)).toMatchObject([{ fin: true }]);
    expect(toca(e)[0].salvacion).toBeUndefined();
  });
});
