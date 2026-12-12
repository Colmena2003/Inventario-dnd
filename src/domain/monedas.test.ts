import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { aMonedaAlta, aplicarMonedas, cambiarMonedasCampana, cambio, CERO, monedasActivas, repartir, valorPc } from './monedas';

const m = (x: Partial<typeof CERO>) => ({ ...CERO, ...x });

describe('repartir botín', () => {
  it('moneda a moneda, con el resto al tesoro (ejemplo del diseño)', () => {
    const r = repartir(m({ po: 450, pp: 120, pc: 300 }), 4);
    expect(r.cada).toEqual(m({ po: 112, pp: 30, pc: 75 }));
    expect(r.resto).toEqual(m({ po: 2 }));
  });
  it('convirtiendo a la moneda más alta no pierde valor', () => {
    const botin = m({ po: 450, pp: 120, pc: 301 });
    const r = repartir(botin, 4, true);
    expect(valorPc(r.cada) * 4 + valorPc(r.resto)).toBe(valorPc(botin));
    expect(r.cada).toEqual(aMonedaAlta(11625));
    expect(r.resto).toEqual(m({ pc: 1 }));
  });
});

describe('cambio', () => {
  it('solo si sale exacto', () => {
    expect(cambio(3, 'ppt', 'po')).toBe(30);
    expect(cambio(25, 'pp', 'po')).toBeNull();
    expect(cambio(20, 'pp', 'po')).toBe(2);
  });
});

describe('aplicar monedas', () => {
  const e0 = estadoInicial();
  it('mueve del tesoro a un personaje y lo registra', () => {
    const r = aplicarMonedas(e0, [
      { bolsa: 'tesoro', delta: m({ po: -100 }) },
      { bolsa: { personajeId: 'nerys' }, delta: m({ po: 100 }) },
    ], 'Test', 'Prueba');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.estado.party.tesoro.po).toBe(e0.party.tesoro.po - 100);
    expect(r.estado.personajes.find((p) => p.id === 'nerys')!.monedas.po).toBe(248);
    expect(r.estado.registroMonedas?.[0]).toMatchObject({ actor: 'Test', texto: 'Prueba' });
  });
  it('rechaza dejar una bolsa en negativo', () => {
    expect(aplicarMonedas(e0, [{ bolsa: 'tesoro', delta: m({ ppt: -13 }) }], 'Test', 'x').ok).toBe(false);
  });
  it('rechaza el sobrepeso por monedas (con la regla «Las monedas pesan»)', () => {
    // Ysolde va por 47 kg de 68: 3.000 monedas son 27 kg
    const e1 = { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, mesa: { monedasPesan: 'si' as const } } } };
    expect(aplicarMonedas(e0, [{ bolsa: { personajeId: 'ysolde' }, delta: m({ pc: 3000 }) }], 'Test', 'x').ok).toBe(true);
    const r = aplicarMonedas(e1, [{ bolsa: { personajeId: 'ysolde' }, delta: m({ pc: 3000 }) }], 'Test', 'x');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch(/^Sobrepeso: Ysolde Mirra/);
  });
});

describe('monedas de la campaña', () => {
  const e0 = estadoInicial();
  it('sin decir nada, hay las cinco', () => {
    expect(monedasActivas(e0)).toEqual(['ppt', 'po', 'pe', 'pp', 'pc']);
  });

  it('quitar el electro lo cambia por las que quedan sin perder valor', () => {
    const e1 = { ...e0, party: { ...e0.party, tesoro: m({ po: 3, pe: 3 }) }, personajes: e0.personajes.map((p, i) => (i === 0 ? { ...p, monedas: m({ pe: 1, pc: 2 }) } : p)) };
    const r = cambiarMonedasCampana(e1, ['ppt', 'po', 'pp', 'pc'], 'DM');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(monedasActivas(r.estado)).toEqual(['ppt', 'po', 'pp', 'pc']);
    expect(r.estado.party.tesoro).toEqual(m({ po: 4, pp: 5 }));
    expect(r.estado.personajes[0].monedas).toEqual(m({ pp: 5, pc: 2 }));
    expect(valorPc(r.estado.party.tesoro)).toBe(valorPc(e1.party.tesoro));
    expect(r.perdidoPc).toBe(0);
    expect(r.estado.registroMonedas?.[0].texto).toMatch(/PE/);
  });

  it('solo se pierde lo que no llega a la moneda más pequeña', () => {
    const e1 = { ...e0, party: { ...e0.party, tesoro: m({ po: 1, pp: 7 }) }, personajes: [] };
    const r = cambiarMonedasCampana(e1, ['po'], 'DM');
    expect(r.ok && r.estado.party.tesoro).toEqual(m({ po: 1 }));
    expect(r.ok && r.perdidoPc).toBe(70);
  });

  it('tiene que quedar al menos una, y con las cinco no queda regla guardada', () => {
    expect(cambiarMonedasCampana(e0, [], 'DM').ok).toBe(false);
    const r = cambiarMonedasCampana(e0, ['ppt', 'po', 'pe', 'pp', 'pc'], 'DM');
    expect(r.ok && r.estado.party.reglas?.monedas).toBeUndefined();
  });

  it('el reparto convertido usa solo las monedas de la campaña', () => {
    expect(repartir(m({ po: 3 }), 2, true, ['po', 'pe']).cada).toEqual(m({ po: 1, pe: 1 }));
    expect(aMonedaAlta(150, ['po', 'pc'])).toEqual(m({ po: 1, pc: 50 }));
  });
});
