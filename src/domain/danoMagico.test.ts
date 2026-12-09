import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type Quien } from './acciones';
import { danoMagico, danoPlateado, previa } from './aplicar';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import type { Criatura, EntradaRegistro, Estado } from './tipos';

// [5e] El daño de un conjuro o de un arma mágica es mágico: atraviesa las resistencias «de ataques no mágicos» (2014).
// Al aplicarlo desde el registro, se mira de qué entrada sale la tirada.
const golem: Criatura = {
  id: 'c-gol', nombre: 'Gólem de hierro', actitud: 'agresiva', ca: 20, pv: 50, velocidad: '30 pies',
  resistencias: "contundente, perforante y cortante de ataques no mágicos que no sean plateados", habilidades: [], botin: [], creada: 1, actualizada: 1,
} as Criatura;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };

const base0 = migrar(estadoInicial());
const aldric = base0.personajes[0];
const armaDe = (nombre: string) => base0.objetos.find((o) => o.nombre === nombre && o.propietario.tipo === 'personaje' && o.propietario.id === aldric.id)!;
const magica = { ...armaDe('Hoja del Alba Cenicienta'), sintonizado: true };
const normal = armaDe('Jabalinas');
const plateada = { ...normal, id: 'test-plateada', propiedades: [...(normal.propiedades ?? []), 'plateada' as const] };

const tirada = (id: string, extra: Partial<Extract<EntradaRegistro, { tipo: 'tirada' }>> = {}): EntradaRegistro => ({
  id, fecha: 1, autor: 'Aldric', quien: aldric.id, tipo: 'tirada',
  tirada: { id: `t-${id}`, fecha: 1, quien: aldric.id, nombre: 'Aldric', estilo: {} as never, dados: [{ tipo: 'd6', valor: 6 }], modificador: 4 },
  ...extra,
} as EntradaRegistro);
const conjuro = { id: 'r-conjuro', fecha: 1, autor: 'Nerys', tipo: 'lanzamiento', lanzamiento: {} } as unknown as EntradaRegistro;

function campana(): Estado {
  const e: Estado = {
    ...base0,
    objetos: [...base0.objetos.map((o) => (o.id === magica.id ? magica : o)), plateada],
    bestiario: [golem],
    registro: [
      conjuro,
      tirada('r-dano-conjuro', { respondeA: 'r-conjuro' }),
      tirada('r-arma-magica', { objetoId: magica.id }),
      tirada('r-arma-normal', { objetoId: normal.id }),
      tirada('r-arma-plateada', { objetoId: plateada.id }),
      tirada('r-suelta'),
    ],
  };
  const r = prepararInstancias(e, golem.id, 1, { idBase: 'g', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(e, r.instancias);
}
const e0 = campana();
const golemId = e0.instancias![0].id;
const recibe = (respondeA: string) => {
  const e = aplicarAccion(e0, accion({ tipo: 'aplicar-dano', entradaId: `ap-${respondeA}`, peticion: { tiradaId: 't', respondeA, tipoDano: 'cortante', objetivos: [{ id: golemId, cantidad: 10 }] } }, dm));
  return 50 - e.instancias!.find((i) => i.id === golemId)!.pvActual;
};

describe('daño mágico desde el registro', () => {
  it('sabe de dónde viene: conjuro y arma mágica sí; arma normal o tirada suelta, no', () => {
    expect(danoMagico(e0, 'r-conjuro')).toBe(true);
    expect(danoMagico(e0, 'r-dano-conjuro')).toBe(true);
    expect(danoMagico(e0, 'r-arma-magica')).toBe(true);
    expect(danoMagico(e0, 'r-arma-normal')).toBe(false);
    expect(danoPlateado(e0, 'r-arma-plateada')).toBe(true);
    expect(danoPlateado(e0, 'r-arma-normal')).toBe(false);
    expect(danoMagico(e0, 'r-suelta')).toBe(false);
    expect(danoMagico(e0, undefined)).toBe(false);
  });

  it('un arma que pide sintonía y no la tiene no cuenta como mágica', () => {
    const sin = { ...e0, objetos: e0.objetos.map((o) => (o.id === magica.id ? { ...o, requiereSintonizacion: true, sintonizado: false } : o)) };
    expect(danoMagico(sin, 'r-arma-magica')).toBe(false);
  });

  it('el gólem solo resiste armas que no sean mágicas ni plateadas', () => {
    expect(recibe('r-dano-conjuro')).toBe(10);
    expect(recibe('r-arma-magica')).toBe(10);
    expect(recibe('r-arma-plateada')).toBe(10);
    expect(recibe('r-arma-normal')).toBe(5);
    expect(recibe('r-suelta')).toBe(5);
  });

  it('la vista previa dice lo mismo que lo que se aplica', () => {
    expect(previa(e0, golemId, 10, { tipoDano: 'cortante', respondeA: 'r-dano-conjuro' })?.hecho).toBe(10);
    expect(previa(e0, golemId, 10, { tipoDano: 'cortante', respondeA: 'r-arma-normal' })?.hecho).toBe(5);
  });
});
