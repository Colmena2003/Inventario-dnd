import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type Quien } from './acciones';
import { cambiarEdicion, type Edicion } from './ediciones';
import { hoja } from './hoja';
import { prepararRasgo, recetaDe } from './rasgosAuto';
import { FURIA } from './reglas';
import type { Estado, HabilidadPj, Objeto } from './tipos';
import { aplicarEfecto } from './uso';

// [5e] Furia y armadura pesada. 2014: se puede entrar, pero sin sus beneficios mientras la lleve. 2024: no se puede
// entrar con ella y, si se la pone en Furia, la Furia acaba.
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const base = estadoInicial();
const aldric = base.personajes[0];
const armadura = base.objetos.find((o) => o.equipadoEn?.ranura === 'armadura' && o.propietario.tipo === 'personaje' && o.propietario.id === aldric.id)!;
const PLACAS: Objeto = {
  id: 'o-placas', nombre: 'Armadura de placas', rareza: 'común', cantidad: 1, icono: 'armor', categoria: 'Armaduras', tipo: 'armadura',
  pesoKg: 0, valorPo: 1500, propietario: { tipo: 'personaje', id: aldric.id }, equipadoEn: null, ranuraEquipo: 'armadura',
  armadura: { tipo: 'pesada', caBase: 18 },
} as Objeto;
const h = { id: 'h-furia', nombre: 'Furia' } as HabilidadPj;

/** Aldric bárbaro de nivel 3 de esa edición; con `pesada`, lleva puestas unas placas en lugar de su armadura media. */
function campana(ed: Edicion, pesada: boolean): Estado {
  const p = { ...aldric, edicion: ed, clases: [{ clase: 'Bárbaro', nivel: 3 }], habilidades: [h] };
  const objetos = pesada
    ? [...base.objetos.map((o) => (o.id === armadura.id ? { ...o, equipadoEn: null } : o)), { ...PLACAS, equipadoEn: { ranura: 'armadura' as const, indice: 0 } }]
    : [...base.objetos, PLACAS];
  return cambiarEdicion({ ...base, personajes: [p, ...base.personajes.slice(1)], objetos }, ed);
}
const enFuria = (e: Estado) => aplicarEfecto(e, [aldric.id], recetaDe(e, e.personajes[0], h)!.efecto!);
const espada = (e: Estado) => hoja(e, e.personajes[0]).ataques.find((a) => a.ranura === 'cuerpoACuerpo')!.danoMod.total;
const resiste = (e: Estado, tipo: string) => hoja(e, e.personajes[0]).resistencias.some((r) => r.texto === tipo && r.origen === FURIA);
const tieneFuria = (e: Estado) => !!e.personajes[0].efectos?.some((ef) => ef.nombre === FURIA);
const ponerPlacas = (e: Estado) => aplicarAccion(e, accion({ tipo: 'mover-objeto', objetoId: PLACAS.id, destino: { propietario: { tipo: 'personaje', id: aldric.id }, equipar: { ranura: 'armadura', indice: 0 } } }, dm));

describe('Furia con armadura pesada', () => {
  it('sin armadura pesada, igual que siempre en las dos ediciones', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = campana(ed, false);
      expect(prepararRasgo(e, { personajeId: aldric.id, habilidadId: h.id }).ok).toBe(true);
      expect(espada(enFuria(e)) - espada(e)).toBe(2);
      expect(resiste(enFuria(e), 'cortante')).toBe(true);
    }
  });

  it('2014: deja entrar en Furia, pero con armadura pesada no da daño ni resistencias, y lo avisa', () => {
    const e = campana('2014', true);
    expect(prepararRasgo(e, { personajeId: aldric.id, habilidadId: h.id }).ok).toBe(true);
    const f = enFuria(e);
    expect(espada(f) - espada(e)).toBe(0);
    expect(resiste(f, 'cortante')).toBe(false);
    expect(hoja(f, f.personajes[0]).avisos).toContain('Furia sin efecto: armadura pesada');
  });

  it('2024: con armadura pesada no deja entrar en Furia', () => {
    const r = prepararRasgo(campana('2024', true), { personajeId: aldric.id, habilidadId: h.id });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.motivo).toBe('No puedes entrar en Furia con armadura pesada');
  });

  it('2024: ponerse la armadura pesada en Furia la termina', () => {
    const f = enFuria(campana('2024', false));
    expect(tieneFuria(f)).toBe(true);
    expect(tieneFuria(ponerPlacas(f))).toBe(false);
  });

  it('2014: ponerse la armadura pesada no la termina, pero la deja sin efecto', () => {
    const f = ponerPlacas(enFuria(campana('2014', false)));
    expect(tieneFuria(f)).toBe(true);
    expect(resiste(f, 'cortante')).toBe(false);
  });
});
