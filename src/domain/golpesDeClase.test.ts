// Lo que un ataque deja solo y lo que hacen los rasgos de nivel 7 a 20 que solo dejaban su texto, con los rasgos reales del
// compendio de cada edición.

import { describe, expect, it } from 'vitest';
import { aplicarAccion, type Accion } from './acciones';
import { aplicarMejora, mejorasTrasPifia, prepararMejora } from './mejorasAtaque';
import { ajustarTirada } from './ajustesTirada';
import { atajosPara, gastarAtajo } from './atajosTirada';
import { rasgosDeInvocador } from './companeros';
import { crearTirada, criticoDe, total, type Tirada } from './dados';
import { aplicarDescanso, prepararDescanso } from './descanso';
import { economiaDe } from './economia';
import { desventajaContraConjurosDe, gastarSalvaPeor } from './golpesDeClase';
import { heroe } from './heroePrueba';
import { tirarEfecto } from './efectosAtaque';
import { hoja } from './hoja';
import { costeMetamagias, cuantasMetamagias, metamagiaGratis } from './metamagia';
import { reglaUsoDe } from './opcionesUso';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe, type EleccionRasgo } from './rasgosAuto';
import type { EfectoAtaque, EntradaRegistro, Estado, HabilidadPj, Instancia, InvocaDe, Objeto, Personaje } from './tipos';
import { pendientesPara } from './salvacionesPendientes';
import { responderVentana } from './ventanaRespuesta';

const yo = (e: Estado) => e.personajes[0];
const orco = (e: Estado) => e.instancias!.find((i) => i.id === 'orco')!;
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...cambios })) });
/** En combate, en su turno, con una espada y un orco de CA 15 delante. */
function mesa(clase: string, nivel: number, sub?: string, cambios: Partial<Personaje> = {}): Estado {
  const e0 = heroe(`clase:${clase}`, nivel, sub && `subclase:${sub}`, cambios);
  const e = ajustarUsosPorNivel(e0, yo(e0).id), id = yo(e).id;
  return {
    ...e, registro: [],
    objetos: [{ id: 'arma', nombre: 'Longsword', tipo: 'arma', dado: '1d8', tipoDano: 'cortante', cantidad: 1, propietario: { tipo: 'personaje', id }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } } as unknown as Objeto],
    bestiario: [{ id: 'c', nombre: 'Orco', tipo: 'Humanoide', ca: 15, pv: 90, fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, habilidades: [] }] as unknown as Estado['bestiario'],
    instancias: [{ id: 'orco', nombre: 'Orco', criaturaId: 'c', pvActual: 90, pvMax: 90, condiciones: [] } as unknown as Instancia],
    encuentro: { activo: true, ronda: 1, turno: id, turnoDesde: 100, orden: [{ id, iniciativa: 20 }, { id: 'orco', iniciativa: 10 }] } as unknown as Estado['encuentro'],
  };
}
const maestria = (cual: string): HabilidadPj => ({ id: 'm', compendioId: 'maestria:longsword', nombre: `Weapon Mastery: Longsword (${cual})`, tipo: 'clase', mecanica: 'texto', descripcion: '' }) as unknown as HabilidadPj;
let n = 0;
const accion = (e: Estado, a: object): Estado => aplicarAccion(e, { id: `a${++n}`, fecha: 200, quien: { rol: { tipo: 'dm' }, actor: 'x' }, ...a } as unknown as Accion);
const d20 = (e: Estado, ...sale: number[]): Tirada => {
  let i = 0;
  return crearTirada({ quien: yo(e).id, nombre: 'P', estilo: {} as never, seleccion: { d20: sale.length }, modificador: 5, motivo: 'Longsword · ataque', ...(sale.length > 1 ? { modo: 'desventaja' as const } : {}) }, () => sale[i++]);
};
const ataca = (e: Estado, sale: number): { e: Estado; id: string } => {
  const id = `t${++n}`, tirada = d20(e, sale);
  return { id, e: accion(e, { tipo: 'anotar-tirada', tirada, entrada: { id, fecha: 200, autor: 'P', quien: yo(e).id, tipo: 'tirada', tirada, objetivos: ['orco'], ataque: { personajeId: yo(e).id, objetoId: 'arma', ranura: 'cuerpoACuerpo', indice: 0 } } }) };
};
const confirma = (x: { e: Estado; id: string }, impacta: boolean) => accion(x.e, { tipo: 'confirmar-impacto', entrada: { id: `i${++n}`, fecha: 201, autor: 'P', tipo: 'impacto', respondeA: x.id, impacta } });
const lleva = (e: Estado) => (orco(e).efectos ?? []).map((x) => x.nombre);
const rasgo = (e: Estado, nombre: string) => yo(e).habilidades!.find((h) => h.nombre === nombre)!;
const usar = (e: Estado, nombre: string, el: Partial<EleccionRasgo> = {}, dado = 3) => {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, nombre).id, ...el }, {}, () => dado);
  if (!r.ok) throw new Error(`${nombre}: ${r.motivo}`);
  return aplicarRasgo(e, r.plan);
};

describe('al impactar', () => {
  for (const [c, s] of [['fighter', 'fighter-eldritch-knight'], ['fighter-2024', 'fighter-eldritch-knight-2024']]) {
    it(`Eldritch Strike (${c}): desventaja en su siguiente salvación contra un conjuro tuyo, y solo en esa`, () => {
      const x = ataca(mesa(c, 10, s), 12);
      expect(desventajaContraConjurosDe(x.e, yo(x.e).id, 'orco')).toBeUndefined();
      const e = confirma(x, true);
      expect(desventajaContraConjurosDe(e, yo(e).id, 'orco')).toBe('Eldritch Strike');
      // Es contra los suyos, y otro ataque no la gasta
      expect(desventajaContraConjurosDe(e, e.personajes[1].id, 'orco')).toBeUndefined();
      const otra = confirma(ataca(e, 3), false);
      expect(desventajaContraConjurosDe(otra, yo(e).id, 'orco')).toBe('Eldritch Strike');
      expect(desventajaContraConjurosDe(gastarSalvaPeor(e, yo(e).id, ['orco']), yo(e).id, 'orco')).toBeUndefined();
      expect(lleva(confirma(x, false))).toEqual([]);
    });
  }
  it('Vex, Sap y Slow se ponen solas al impactar, y no si falla', () => {
    for (const m of ['Vex', 'Sap', 'Slow']) {
      const e = mesa('fighter-2024', 5);
      const x = ataca(con(e, { habilidades: [...yo(e).habilidades!, maestria(m)] }), 12);
      expect(lleva(confirma(x, true)), m).toEqual([m]);
      expect(lleva(confirma(x, false)), m).toEqual([]);
    }
  });
  it('Vex se gasta con tu siguiente ataque', () => {
    const e = mesa('fighter-2024', 5);
    const v = confirma(ataca(con(e, { habilidades: [...yo(e).habilidades!, maestria('Vex')] }), 12), true);
    expect(lleva(ataca(v, 2).e)).toEqual([]);
  });
});

describe('al fallar', () => {
  it('Studied Attacks (2024, nivel 13): ventaja en tu siguiente ataque; en 2014 no existe', () => {
    expect(lleva(confirma(ataca(mesa('fighter-2024', 13), 3), false))).toEqual(['Studied Attacks']);
    expect(lleva(ataca(mesa('fighter-2024', 13), 1).e)).toEqual(['Studied Attacks']);
    expect(lleva(confirma(ataca(mesa('fighter-2024', 12), 3), false))).toEqual([]);
    expect(lleva(confirma(ataca(mesa('fighter', 13), 3), false))).toEqual([]);
  });
  it('Master Duelist repite con ventaja, también un 1 natural, una vez', () => {
    const x = ataca(mesa('rogue', 17, 'rogue-swashbuckler-xge'), 1);
    expect(mejorasTrasPifia(x.e, yo(x.e).id).map((m) => m.id)).toEqual(['duelista']);
    const sale = [4, 17], t = prepararMejora(x.e, yo(x.e).id, 'duelista', () => sale.shift()!);
    if (!t.ok) throw new Error(t.motivo);
    const e = aplicarMejora(x.e, x.id, yo(x.e).id, 'duelista', t.tirada);
    const y = e.registro!.find((z) => z.id === x.id) as Extract<EntradaRegistro, { tipo: 'tirada' }>;
    expect(total(y.tirada)).toBe(22);
    expect(criticoDe(y.tirada)).toBeNull();
    expect(mejorasTrasPifia(e, yo(e).id)).toEqual([]);
  });
  it('un 1 natural no lo salva lo que solo suma', () => {
    const x = ataca(mesa('fighter', 5, 'fighter-battle-master'), 1);
    expect(mejorasTrasPifia(x.e, yo(x.e).id)).toEqual([]);
  });
});

describe('tiradas ya hechas', () => {
  const atajo = (e: Estado, nombre: string, c: Partial<Parameters<typeof atajosPara>[2]> & { t: Tirada }) => atajosPara(e, yo(e).id, { de: yo(e).id, ...c }).find((a) => a.nombre === nombre);
  it("Drunkard's Luck: anula la desventaja, cuenta el primer d20 y gasta 2 de ki", () => {
    const e = mesa('monk', 11, 'monk-drunken-master-xge'), t = d20(e, 16, 4);
    const a = atajo(e, "Drunkard's Luck", { t })!;
    expect(a.seleccion).toBeUndefined();
    expect([total(t), total(ajustarTirada(t, a.ajuste(0)))]).toEqual([9, 21]);
    const ki = (x: Estado) => yo(x).habilidades!.find((h) => h.nombre === 'Ki')!.usos ?? 11;
    expect(ki(gastarAtajo(e, a.uso))).toBe(ki(e) - 2);
    expect(atajo(e, "Drunkard's Luck", { t: d20(e, 4) })).toBeUndefined();
  });
  it('Convergent Future: un aliado la supera por los pelos y un enemigo se queda a uno; cuesta agotamiento', () => {
    const e = mesa('wizard', 14, 'wizard-chronurgy-egw');
    const mia = atajo(e, 'Convergent Future', { t: d20(e, 3), salvacion: { cd: 17 } })!;
    expect(total(ajustarTirada(d20(e, 3), mia.ajuste(0)))).toBe(17);
    expect(yo(gastarAtajo(e, mia.uso)).agotamiento).toBe((yo(e).agotamiento ?? 0) + 1);
    const suya = atajo(e, 'Convergent Future', { t: d20(e, 18), de: 'dm', salvacion: { cd: 17 } })!;
    expect(total(ajustarTirada(d20(e, 18), suya.ajuste(0)))).toBe(16);
    // Sin saber el número, o si no llega ni con un 20, no se ofrece
    expect(atajo(e, 'Convergent Future', { t: d20(e, 3) })).toBeUndefined();
    expect(atajo(e, 'Convergent Future', { t: d20(e, 3), salvacion: { cd: 30 } })).toBeUndefined();
  });
  it('Supreme Sneak de 2014: ventaja en Sigilo y solo en Sigilo', () => {
    const e = mesa('rogue', 9, 'rogue-thief');
    expect(atajo(e, 'Supreme Sneak', { t: { ...d20(e, 5), motivo: 'Sigilo' } })).toBeTruthy();
    expect(atajo(e, 'Supreme Sneak', { t: { ...d20(e, 5), motivo: 'Atletismo' } })).toBeUndefined();
  });
  it('Magical Ambush: escondido, su salvación va con desventaja', () => {
    for (const [c, s] of [['rogue', 'rogue-arcane-trickster'], ['rogue-2024', 'rogue-arcane-trickster-2024']]) {
      const e = mesa(c, 9, s);
      expect(desventajaContraConjurosDe(e, yo(e).id, 'orco')).toBeUndefined();
      expect(desventajaContraConjurosDe(con(e, { economia: { escondido: { total: 20, desde: 1 } } }), yo(e).id, 'orco')).toBe('Magical Ambush');
    }
  });
});

describe('botones', () => {
  for (const [c, s, usos] of [['monk', 'monk-mercy-tce', undefined], ['monk-2024', 'monk-mercy-2024', 3]] as const) {
    it(`Flurry of Healing and Harm (${c}): cura en vez de un golpe de la Ráfaga, sin gastar puntos`, () => {
      const e = mesa(c, 11, s, { sab: 16 }), n0 = 'Flurry of Healing and Harm';
      expect(rasgo(e, n0).usosMax).toBe(usos);
      expect(() => usar(e, n0, { opcion: 'curar' })).toThrow('Ráfaga');
      const r = usar(con(e, { economia: { sueltos: 2 } }), n0, { opcion: 'curar' }, 5);
      expect([yo(r).pvActual, economiaDe(r, yo(r).id).sueltos]).toEqual([yo(e).pvActual + 5 + 3, 1]);
      expect(orco(usar(e, n0, { opcion: 'danar', criaturas: ['orco'] }, 5)).pvActual).toBe(90 - 5 - 3);
    });
  }
  it('Strength before Death: solo a 0 PV, y da un turno entero sin devolver la reacción', () => {
    const e = mesa('fighter', 18, 'fighter-samurai-xge');
    expect(() => usar(e, 'Strength before Death')).toThrow('0 PV');
    const r = usar(con(e, { pvActual: 0, economia: { accion: 1, adicional: 1, reaccion: 1, pies: 30 } }), 'Strength before Death');
    expect(yo(r).economia).toEqual({ reaccion: 1 });
  });
  it('Cleansing Touch: una opción por conjuro puesto, y lo quita con su condición', () => {
    const e = mesa('paladin', 14);
    expect(recetaDe(e, yo(e), rasgo(e, 'Cleansing Touch'))!.bloqueo).toBeTruthy();
    const ef = { id: 'ef1', nombre: 'Hold Person', lanzadorId: 'orco', lanzamientoId: 'lz1', duracion: { tipo: 'tiempo', segundos: 60 }, modificadores: [] } as never;
    const m = con(e, { efectos: [ef], condiciones: ['Paralizado'], detalleCondiciones: { paralizado: { desde: 0, lanzamientoId: 'lz1' } } });
    const [op] = recetaDe(m, yo(m), rasgo(m, 'Cleansing Touch'))!.opciones!;
    const r = usar(m, 'Cleansing Touch', { opcion: op.id });
    expect([yo(r).efectos, yo(r).condiciones, rasgo(r, 'Cleansing Touch').usos]).toEqual([[], [], rasgo(e, 'Cleansing Touch').usosMax! - 1]);
  });
  it('Restoring Touch (2024): 5 puntos de Imposición de manos por condición', () => {
    const e = con(mesa('paladin-2024', 14), { condiciones: ['Cegado', 'Asustado'] });
    const r = usar(e, 'Restoring Touch', { opcion: 'cegado', objetivoId: yo(e).id });
    expect([yo(r).condiciones, rasgo(r, 'Lay on Hands').usos]).toEqual([['Asustado'], 65]);
  });
  it('Patient Defense desde el nivel 10 (2024) da PV temporales; en 2014 y antes, no', () => {
    const pv = (c: string, nivel: number) => { const e = mesa(c, nivel); const ki = yo(e).habilidades!.find((h) => /^(Ki|Monk's Focus)$/.test(h.nombre))!; return yo(usar(e, ki.nombre, { opcion: 'paciente' }, 4)).pvTemporales; };
    expect([pv('monk-2024', 10), pv('monk-2024', 9), pv('monk', 10)]).toEqual([8, 0, 0]);
  });
  it('Shadow Step: ventaja en el siguiente ataque cuerpo a cuerpo; el mejorado gasta un punto y da el golpe', () => {
    for (const [c, s] of [['monk', 'monk-shadow'], ['monk-2024', 'monk-shadow-2024']]) {
      const r = usar(mesa(c, 6, s), 'Shadow Step');
      expect(yo(r).efectos).toMatchObject([{ nombre: 'Paso sombrío', acabaAl: 'atacar' }]);
      expect(yo(ataca(r, 10).e).efectos).toEqual([]);
    }
    const r = usar(mesa('monk-2024', 11, 'monk-shadow-2024'), 'Improved Shadow Step');
    expect([rasgo(r, "Monk's Focus").usos, economiaDe(r, yo(r).id).sueltos]).toEqual([10, 1]);
  });
  it('Infectious Inspiration da tu dado sin gastar la tuya', () => {
    const e = mesa('bard', 14, 'bard-eloquence-tce'), otro = e.personajes[1].id;
    const r = usar(e, 'Infectious Inspiration', { objetivoId: otro });
    expect(r.personajes[1].efectos?.at(-1)?.modificadores).toMatchObject([{ texto: expect.stringContaining('1d10') }]);
    expect(rasgo(r, 'Bardic Inspiration').usos).toBe(rasgo(e, 'Bardic Inspiration').usos);
  });
  it('Unstable Backlash saca la misma tabla que Wild Surge', () => {
    const e = mesa('barbarian', 10, 'barbarian-wild-magic-tce');
    expect(reglaUsoDe(rasgo(e, 'Unstable Backlash'))).toEqual(reglaUsoDe(rasgo(e, 'Wild Surge')));
    expect(reglaUsoDe(rasgo(e, 'Unstable Backlash'))).toBeTruthy();
  });
});

describe('descansos, metamagia e invocaciones', () => {
  for (const [c, s] of [['warlock', 'warlock-celestial-xge'], ['warlock-2024', 'warlock-celestial-2024']]) {
    it(`Celestial Resilience (${c}): nivel + CAR para él, medio nivel + CAR para los demás`, () => {
      const e = mesa(c, 11, s, { car: 16 }), e1 = { ...e, encuentro: undefined };
      const ids = e.personajes.slice(0, 2).map((p) => p.id);
      for (const tipo of ['corto', 'largo'] as const) {
        const r = aplicarDescanso(e1, prepararDescanso(e1, ids, tipo));
        expect(r.personajes.slice(0, 2).map((p) => p.pvTemporales)).toEqual([14, 8]);
      }
    });
  }
  it('Sorcery Incarnate y Arcane Apotheosis: dos opciones y la más cara gratis, una vez por turno', () => {
    const e = mesa('sorcerer-2024', 20), on = usar(e, 'Innate Sorcery');
    expect([cuantasMetamagias(e, yo(e)), metamagiaGratis(e, yo(e))]).toEqual([1, false]);
    expect([cuantasMetamagias(on, yo(on)), metamagiaGratis(on, yo(on))]).toEqual([2, true]);
    expect([costeMetamagias([1, 2], true), costeMetamagias([1, 2], false), costeMetamagias([], true)]).toEqual([1, 3, 0]);
    const usada = con(on, { economia: { metaGratis: true } });
    expect(metamagiaGratis(usada, yo(usada))).toBe(false);
    const ajeno = { ...on, encuentro: { ...on.encuentro!, turno: 'orco' } };
    expect(metamagiaGratis(ajeno, yo(ajeno))).toBe(false);
  });
  it('Durable Summons: 30 PV temporales en 2014; en 2024, el doble del nivel y solo con espacio', () => {
    const da = (c: string, s: string, ed: '2014' | '2024', escuela: string, espacio = true) => {
      const e = mesa(c, 14, s);
      return rasgosDeInvocador(yo(e), ed, 'Summon Beast', hoja(e, yo(e)), escuela, espacio).ajusta({ clave: 'x', ficha: {}, cuantas: 1 } as unknown as InvocaDe).temporales;
    };
    expect(da('wizard', 'wizard-conjuration', '2014', 'Conjuración')).toBe(30);
    expect(da('wizard', 'wizard-conjuration', '2014', 'Nigromancia')).toBeUndefined();
    expect(da('wizard-2024', 'wizard-conjurer-2024-au', '2024', 'Conjuración')).toBe(28);
    expect(da('wizard-2024', 'wizard-conjurer-2024-au', '2024', 'Conjuración', false)).toBeUndefined();
  });
  it('Vengeful Ancestors: el atacante recibe lo que Spirit Shield para', () => {
    const hecho = (nivel: number) => {
      let e = mesa('barbarian', nivel, 'barbarian-ancestral-guardian-xge');
      e = usar(e, 'Rage');
      const sobre = e.personajes[1].id;
      const detalle = [{ actorId: sobre, ataque: { total: 18, nat: 12, ca: 15, distancia: false }, impacta: true, impacto: [{ base: 12, n: 12, tipo: 'cortante' }], otro: [] }];
      const espera = { hasta: 9e15, quienes: [{ actorId: yo(e).id, reacciones: [], protege: [{ id: 'espiritus', sobre }] }], respuestas: {}, atacanteId: 'orco', detalle, estados: [], curas: [] };
      e = { ...e, registro: [{ id: 'l1', fecha: 1, autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: { nombre: 'Hacha', nivel: 0, criatura: 'orco', tiradas: [], objetivos: [{ personajeId: sobre, nombre: 'x', cambios: [] }], espera } } as unknown as EntradaRegistro] };
      return orco(responderVentana(e, { entradaId: 'l1', actorId: yo(e).id, reaccion: 'protege', protege: { id: 'espiritus', sobre }, valor: 9 })).pvActual;
    };
    expect([hecho(14), hecho(13)]).toEqual([81, 90]);
  });
});

describe('Topple (2024): «you can force the creature to make a Constitution saving throw»', () => {
  const efecto = { id: 'maestria-topple', nombre: 'Maestría: Topple', disparo: 'impacto', tipo: 'salvacion', condicion: 'Derribado', salvacion: { car: 'con', cd: 15 } } as EfectoAtaque;
  const pega = (impacta: boolean) => {
    const x = ataca(mesa('fighter-2024', 5), 12);
    return { id: x.id, e: confirma({ ...x, e: { ...x.e, registro: x.e.registro!.map((y) => (y.id === x.id ? { ...y, efectos: [efecto] } as EntradaRegistro : y)) } }, impacta) };
  };
  const pide = (x: { e: Estado; id: string }) => accion(x.e, { tipo: 'salvar-efecto', ataqueId: x.id, efectoId: efecto.id });
  const salva = (e: Estado, entradaId: string, supera: boolean) =>
    accion(e, { tipo: 'salvar-pendiente', entradaId, actorId: 'orco', salvacion: { car: 'con', cd: 15, total: supera ? 15 : 3, supera, dados: [3], mod: 0 } });

  it('no va sola: al pedirla, el objetivo queda pendiente, y solo cae si falla', () => {
    const x = pega(true);
    expect(pendientesPara(x.e, { esDm: true, personajes: [] })).toEqual([]);
    const e = pide(x), [p] = pendientesPara(e, { esDm: true, personajes: [] });
    expect(p).toMatchObject({ actorId: 'orco', fuente: 'Maestría: Topple', pendiente: { car: 'con', cd: 15 } });
    expect(orco(salva(e, p.entradaId, false)).condiciones).toEqual(['Derribado']);
    expect(orco(salva(e, p.entradaId, true)).condiciones).toEqual([]);
  });
  it('con daño según salga (el veneno de la araña gigante en Forma salvaje): entero si falla, la mitad si la supera', () => {
    const veneno = { id: 'forma-mordisco-salv', nombre: 'Mordisco: salvación', disparo: 'impacto', tipo: 'salvacion', formula: '2d8', etiqueta: 'veneno', salvacion: { car: 'con', cd: 15, mitad: true } } as EfectoAtaque;
    const x = ataca(mesa('druid', 5), 12);
    const e0 = confirma({ ...x, e: { ...x.e, registro: x.e.registro!.map((y) => (y.id === x.id ? { ...y, efectos: [veneno] } as EntradaRegistro : y)) } }, true);
    const dano = tirarEfecto({ quien: yo(e0).id, nombre: 'P', estilo: {} as never }, veneno)!, n = total(dano);
    const tras = (e1: Estado, supera: boolean) => {
      const e = accion(e1, { tipo: 'salvar-efecto', ataqueId: x.id, efectoId: veneno.id, dano });
      return 90 - orco(salva(e, pendientesPara(e, { esDm: true, personajes: [] })[0].entradaId, supera)).pvActual;
    };
    expect([tras(e0, false), tras(e0, true)]).toEqual([n, Math.floor(n / 2)]);
    const inmune = { ...e0, bestiario: e0.bestiario!.map((c) => ({ ...c, inmunidades: 'veneno' })) };
    expect(tras(inmune, false)).toBe(0);
  });
  it('lo que dura y lo que hace cada turno (Ruinous Flail; Staff of the Rooted Hills, «until the start of your next turn»)', () => {
    const poner = (mas: Partial<EfectoAtaque>) => {
      const x = ataca(mesa('fighter-2024', 5), 12), ef = { id: 'ef1', nombre: 'Ruina', disparo: 'impacto', tipo: 'condicion', condicion: 'Envenenado', salvacion: { car: 'con', cd: 15 }, ...mas } as EfectoAtaque;
      const e0 = confirma({ ...x, e: { ...x.e, registro: x.e.registro!.map((y) => (y.id === x.id ? { ...y, efectos: [ef] } as EntradaRegistro : y)) } }, true);
      const e1 = accion(e0, { tipo: 'salvar-efecto', ataqueId: x.id, efectoId: 'ef1' });
      const e = salva(e1, pendientesPara(e1, { esDm: true, personajes: [] })[0].entradaId, false);
      return { d: Object.values(orco(e).detalleCondiciones ?? {})[0], yo: yo(e0).id };
    };
    const porTurno = { momento: 'inicio', formula: '2d4', tipoDano: 'necrótico' } as const;
    expect(poner({ dura: 60, repite: true, porTurno }).d).toMatchObject({ duracion: { tipo: 'tiempo', segundos: 60 }, salvacion: { car: 'con', cd: 15, cuando: 'fin' }, porTurno });
    const r = poner({ dura: 'inicioTuyo' });
    expect(r.d?.duracion).toMatchObject({ tipo: 'turno', momento: 'inicio', de: r.yo });
  });
  it('solo una vez por golpe, solo si impacta y solo quien ataca', () => {
    const x = pega(true);
    expect(() => pide({ ...x, e: pide(x) })).toThrow('Ya se le ha pedido');
    expect(() => pide(pega(false))).toThrow('Solo si el ataque impacta');
    const quien = (personajeId: string) => ({ quien: { rol: { tipo: 'jugador', personajeId }, actor: 'x' } });
    const con = (pj: string) => () => accion(x.e, { tipo: 'salvar-efecto', ataqueId: x.id, efectoId: efecto.id, ...quien(pj) });
    expect(con(x.e.personajes[1].id)).toThrow();
    expect(con(yo(x.e).id)).not.toThrow();
  });
});
