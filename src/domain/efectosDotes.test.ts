// Lo que hacen las dotes al usarlas (efectosDotes.ts), sobre una tirada ya hecha (atajosDano.ts, respuestasRasgo.ts) y al elegir tras
// un descanso (elegirDote.ts). Cada caso cita su texto y su edición.
import { describe, expect, it } from 'vitest';
import { ajustarTirada } from './ajustesTirada';
import { atajosPara, gastarAtajo, type ContextoTirada } from './atajosTirada';
import { crearTirada, total, type Seleccion, type Tirada } from './dados';
import { con, DOTES, dote, enFicha, entradaDote, opcion, pasaTurno, receta, trasgo, usar, yo } from './dotePrueba';
import { apuntarCambio, elegirDeRaza, eleccionesDeRaza, esDelDescanso } from './elegirRaza';
import { hoja } from './hoja';
import { maestriaDeArma, MAESTRIA_DE } from './maestrias';
import { proteccionesDe } from './proteger';
import { prepararRasgo } from './rasgosAuto';
import { pctPara } from './tiendas';
import type { Estado, HabilidadPj, Objeto } from './tipos';

const efectos = (e: Estado) => (yo(e).efectos ?? []).map((x) => x.nombre);
const golpeUsados = (e: Estado) => Object.values(yo(e).dadosGolpeUsados ?? {}).reduce<number>((s, n) => s + (n ?? 0), 0);
/** Apunta que ha lanzado un conjuro de esa escuela con un espacio de ese nivel. */
const lanzado = (e: Estado, nombre: string, escuela: string, nivel: number, tipo = 'fuego'): Estado => {
  const h = { id: 'cj', nombre, tipo: 'conjuro', mecanica: 'tirada', tiradas: [{ tipo: 'dano', formula: '2d6', etiqueta: tipo }], conjuro: { nivel, escuela, tipo: 'dano' } } as unknown as HabilidadPj;
  return { ...e, personajes: [{ ...yo(e), habilidades: [...yo(e).habilidades!, h] }, ...e.personajes.slice(1)], registro: [{ id: 'l', creada: 1, quien: yo(e).id, tipo: 'lanzamiento', lanzamiento: { habilidadId: 'cj', nivelEspacio: nivel, tiradas: [] } }] } as unknown as Estado;
};

describe('Ninguna dote falla al usarse', () => {
  it.each(['2014', '2024'] as const)('%s: todas sus opciones se preparan o dicen por qué no', (v) => {
    const mal: string[] = [];
    for (const x of DOTES.filter((y) => y.version === v)) for (const nivel of [4, 20]) {
      const e = con(x.nombre, v, { nivel });
      for (const o of receta(e)?.opciones ?? []) {
        try {
          const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: 'dote', opcion: o.id, ...(o.objetivos === 'enemigo' ? { criaturas: ['i1'] } : { objetivoId: o.objetivos === 'otro' ? e.personajes[1].id : yo(e).id }) }, {}, () => 2);
          if (!r.ok && !o.bloqueo && !/espacios de conjuro|Elige cuántos|maniobra|compañero/.test(r.motivo)) mal.push(`${x.nombre} · ${o.texto}: ${r.motivo}`);
          if (!o.lema?.trim()) mal.push(`${x.nombre} · ${o.texto}: sin decir qué hace`);
        } catch (err) { mal.push(`${x.nombre} · ${o.texto}: ${(err as Error).message}`); }
      }
    }
    expect([...new Set(mal)]).toEqual([]);
  });
});

describe('Usos: los de cada beneficio, no los de otro', () => {
  it.each([
    // [2014, FTD] Reactive Resistance: «a number of times equal to your proficiency bonus»; la infusión es aparte
    ['Gift of the Chromatic Dragon', '2014', 3, 'Descanso largo'],
    // [2024] Sun's Healing: «until you finish a Short or Long Rest»
    ['Light Bringer', '2024', 1, 'Descanso corto'],
    // [2024] Spell Subterfuge: «a number of times equal to your spellcasting ability modifier»
    ['Spell Subterfuge', '2024', 3, 'Descanso largo'],
    ['Portal Jumper', '2024', 3, 'Descanso largo'],
    // [2014] «you can't use it again until you finish a short or long rest»
    ['Orcish Fury', '2014', 1, 'Descanso corto'],
    ['Martial Adept', '2014', 1, 'Descanso corto'],
    ['Adept of the Red Robes', '2014', 3, 'Descanso largo'],
  ] as const)('%s (%s)', (n, v, max, recarga) => {
    const e = con(n, v, { mas: { usosMax: undefined, usos: undefined, recarga: undefined } });
    expect([dote(e).usosMax, dote(e).recarga]).toEqual([max, recarga]);
  });
  it('un Gift of the Chromatic Dragon ya creado con un solo uso pasa a los suyos', () => {
    expect(dote(con('Gift of the Chromatic Dragon', '2014', { mas: { usosMax: 1, usos: 1, recarga: 'Descanso largo' } })).usosMax).toBe(3);
  });
  it('la infusión del dragón cromático es una por descanso largo y no gasta la reacción', () => {
    const e = usar(con('Gift of the Chromatic Dragon', '2014'), 'fuego');
    expect(dote(e).usos).toBe(3);
    expect(opcion(e, 'frio').bloqueo ?? opcion(e, 'fuego').bloqueo).toMatch(/descanso largo/);
  });
});

describe('Dados de golpe', () => {
  it('[2014] Dwarven Fortitude: uno al Esquivar, más CON', () => {
    const e = usar(con('Dwarven Fortitude', '2014'), undefined, {}, 6);
    expect(yo(e).pvActual).toBe(50 + 6 + hoja(e, yo(e)).mod.con);
    expect(golpeUsados(e)).toBe(1);
  });
  it('[2014] Adept of the Black Robes: tantos como el nivel del conjuro', () => {
    const sin = con('Adept of the Black Robes', '2014');
    expect(opcion(sin).bloqueo).toMatch(/Lanza antes/);
    const e = usar(lanzado(sin, 'Fireball', 'Evocación', 3), undefined, {}, 4);
    expect([golpeUsados(e), trasgo(e).pvActual]).toEqual([3, 60 - 12]);
  });
  it('[2024] Necromancy Adept: uno o dos, más el nivel del espacio', () => {
    const e = usar(lanzado(con('Necromancy Adept', '2024'), 'Vampiric Touch', 'Nigromancia', 3), 'golpe-2', {}, 5);
    expect([golpeUsados(e), yo(e).pvActual]).toEqual([2, 50 + 10 + 3]);
  });
  it('sin dados bastantes, lo dice', () => {
    const e = con('Spellfire Adept', '2024', { nivel: 1 });
    expect(() => usar(e, 'golpe-2')).toThrow(/2 dados de golpe/);
  });
  it('[2014] Aberrant Dragonmark: par, PV temporales; impar, daño', () => {
    const tira = (n: number) => usar(con('Aberrant Dragonmark', '2014'), 'dado', {}, n);
    const e = con('Aberrant Dragonmark', '2014');
    expect([opcion(e, 'par').bloqueo, opcion(e, 'impar').bloqueo].every(Boolean)).toBe(true);
    expect(golpeUsados(tira(4))).toBe(1);
  });
});

describe('Al lanzar un conjuro (2024)', () => {
  it('Abjuration Adept: PV temporales, el doble del nivel del espacio', () => {
    const e = usar(lanzado(con('Abjuration Adept', '2024'), 'Counterspell', 'Abjuración', 3));
    expect(yo(e).pvTemporales).toBe(6);
  });
  it('no vale un conjuro de otra escuela', () => {
    expect(opcion(lanzado(con('Abjuration Adept', '2024'), 'Fireball', 'Evocación', 3)).bloqueo).toMatch(/abjuración/);
  });
  it('Transmutation Adept: +5 pies por nivel hasta el final del turno', () => {
    const e0 = lanzado(con('Transmutation Adept', '2024'), 'Haste', 'Transmutación', 3), antes = hoja(e0, yo(e0)).velocidad.caminar.total;
    const e = usar(e0);
    expect(hoja(e, yo(e)).velocidad.caminar.total).toBe(antes + 15);
    const luego = pasaTurno(e);
    expect(hoja(luego, yo(luego)).velocidad.caminar.total).toBe(antes);
  });
  it('Potent Dragonmark: su espacio paga el conjuro; a nivel 5, hasta nivel 3', () => {
    const o = opcion(lanzado(con('Potent Dragonmark', '2024'), 'Fly', 'Transmutación', 3));
    expect(o.repone).toEqual({ espacios: [3] });
    expect(opcion(lanzado(con('Potent Dragonmark', '2024'), 'Banishment', 'Abjuración', 4)).bloqueo).toMatch(/nivel 3/);
  });
});

describe('Contra quien acaba de golpear', () => {
  it('[2014] Agent of Order: el daño entra aunque supere; apresado si falla; una vez por turno', () => {
    const e = con('Agent of Order', '2014');
    const falla = usar(e, undefined, {}, 1), supera = usar(e, undefined, {}, 8);
    expect([trasgo(falla).pvActual, trasgo(falla).condiciones]).toEqual([59, ['Apresado']]);
    expect(trasgo(supera).pvActual).toBeLessThan(60);
    expect(opcion(falla).bloqueo).toBe('Ya lo has usado este turno');
    expect(opcion(pasaTurno(falla)).bloqueo).toBeUndefined();
  });
  it('Poisoner: CD 14 fija en 2014 y 8 + mod + competencia en 2024', () => {
    expect(opcion(con('Poisoner', '2014'), 'veneno').salvacion?.cd).toBe(14);
    const e = con('Poisoner', '2024', { mas: { modificadores: [{ objetivo: 'car:des', valor: 1 }] }, pj: { des: 9 } });
    expect(opcion(e, 'veneno').salvacion?.cd).toBe(8 + 3 + 0);
    const u = usar(usar(e, 'untar'), 'veneno');
    expect(trasgo(u).condiciones).toContain('Envenenado');
    expect(efectos(u)).not.toContain('Arma envenenada');
  });
  it('[2014] Knight of the Sword: asusta, y si la supera, desventaja en su próximo ataque', () => {
    const e = con('Knight of the Sword', '2014');
    expect(trasgo(usar(e, 'golpe')).condiciones).toContain('Asustado');
    expect(trasgo(usar(e, 'supera')).efectos?.map((x) => x.nombre)).toContain('Desmoralizado');
  });
  it('[2014] Strike of the Giants: la colina hace el daño del arma, no trueno', () => {
    expect(opcion(con('Strike of the Giants', '2014'), 'hill').etiqueta).not.toBe('trueno');
  });
  it('[2014] Dragon Fear gasta el aliento y asusta 1 minuto con Carisma', () => {
    const aliento = { id: 'al', nombre: 'Breath Weapon', tipo: 'raza', mecanica: 'texto', usosMax: 1, usos: 1 } as HabilidadPj;
    const e = usar(con('Dragon Fear', '2014', { otras: [aliento] }));
    expect(trasgo(e).condiciones).toContain('Asustado');
    expect(yo(e).habilidades!.find((h) => h.id === 'al')!.usos).toBe(0);
    expect(opcion(e).bloqueo).toMatch(/aliento/);
  });
});

describe('Estados propios', () => {
  it('[2024] Living Shadow: +10 pies de alcance', () => {
    const e = armado(con('Living Shadow', '2024')), pies = (x: Estado) => hoja(x, yo(x)).ataques[0].alcancePies!.cuerpo!;
    expect([pies(e), pies(usar(e, 'golpe'))]).toEqual([5, 15]);
  });
  it('[2024] Boon of the Night Spirit: resistencia a todo menos a psíquico y radiante', () => {
    const e = usar(con('Boon of the Night Spirit', '2024', { nivel: 19 }), 'forma'), r = JSON.stringify(hoja(e, yo(e)).resistencias);
    expect(r).toMatch(/fuego/); expect(r).toMatch(/fuerza/);
    expect(r).not.toMatch(/ps[ií]quico|radiante/);
  });
  it.each([['Aberrant Anatomy', 'Aturdido'], ['Echoing Soul', 'Incapacitado'], ['Gathered Whispers', 'Ensordecido'], ['Living Shadow', 'Incapacitado'], ['Symbiotic Being', 'Hechizado']] as const)('[2024, RHW] %s: al fallar tras un 1, %s', (n, c) => {
    const e = con(n, '2024');
    expect(opcion(e, 'uno').lema).toContain('CD 16');
    const u = usar(e, 'falla');
    expect(yo(u).condiciones).toContain(c);
    // No gasta los usos del otro beneficio
    expect(dote(u).usos).toBe(dote(e).usos);
  });
});

// ── Sobre una tirada ya hecha ──

const tirada = (e: Estado, motivo: string, seleccion: Seleccion, valores: number[], mas: Partial<Tirada> = {}): Tirada => {
  let i = 0;
  return { ...crearTirada({ quien: yo(e).id, nombre: 'Yo', estilo: { color: '#111111', tinta: '#ffffff', acabado: 'metal' }, seleccion, modificador: 0, motivo }, () => valores[i++]), ...mas };
};
const espada: Objeto = { id: 'esp', nombre: 'Lanza', tipo: 'arma', categoria: 'arma', rareza: 'común', dado: '2d6', tipoDano: 'perforante', cantidad: 1, propietario: { tipo: 'personaje', id: '' }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } } as unknown as Objeto;
const armado = (e: Estado, nombre = 'Lanza'): Estado => ({ ...e, objetos: [...e.objetos, { ...espada, nombre, propietario: { tipo: 'personaje', id: yo(e).id } }] } as Estado);
const atajos = (e: Estado, t: Tirada, mas: Partial<ContextoTirada> = {}) => atajosPara(e, yo(e).id, { t, de: yo(e).id, ...mas }).filter((a) => a.nombre === dote(e).nombre);

describe('Piercer, Savage Attacker, Orcish Fury…', () => {
  it.each(['2014', '2024'] as const)('Piercer (%s): repite el peor dado y cuenta el nuevo, una vez por turno', (v) => {
    const e = armado(con('Piercer', v)), t = tirada(e, 'Lanza · daño perforante', { d6: 2 }, [1, 5]);
    const [a] = atajos(e, t);
    expect(a.seleccion).toEqual({ d6: 1 });
    expect(total(ajustarTirada(t, a.ajuste(4)))).toBe(9);
    const u = gastarAtajo(e, a.uso);
    expect(atajos(u, t)).toEqual([]);
    expect(atajos(pasaTurno(u), t)).toHaveLength(1);
  });
  it('Piercer no sale con otro tipo de daño ni si no se gana nada', () => {
    const e = armado(con('Piercer', '2024'));
    expect(atajos(e, tirada(e, 'Lanza · daño cortante', { d6: 1 }, [1]))).toEqual([]);
    expect(atajos(e, tirada(e, 'Lanza · daño perforante', { d6: 1 }, [6]))).toEqual([]);
  });
  it('Savage Attacker: se queda la mejor, aunque la nueva sea peor', () => {
    const e = armado(con('Savage Attacker', '2024')), t = tirada(e, 'Lanza · daño perforante', { d6: 2 }, [3, 3]);
    const [a] = atajos(e, t);
    expect([total(ajustarTirada(t, a.ajuste(10))), total(ajustarTirada(t, a.ajuste(2)))]).toEqual([10, 6]);
  });
  it('[2014] Orcish Fury: un dado más, y gasta su uso', () => {
    const e = armado(con('Orcish Fury', '2014')), t = tirada(e, 'Lanza · daño perforante', { d6: 2 }, [3, 3]);
    const [a] = atajos(e, t);
    expect(total(ajustarTirada(t, a.ajuste(4)))).toBe(10);
    expect(atajos(gastarAtajo(e, a.uso), t)).toEqual([]);
  });
  it('[2024] Boon of Exquisite Radiance: los dados radiantes al máximo, en su parte', () => {
    const e = armado(con('Boon of Exquisite Radiance', '2024', { nivel: 19 }));
    const t = tirada(e, 'Lanza · daño', { d6: 1, d8: 2 }, [2, 1, 3], { partes: [{ tipo: 'perforante', seleccion: { d6: 1 }, modificador: 0 }, { tipo: 'radiante', seleccion: { d8: 2 }, modificador: 0 }] });
    const suyos = t.dados.filter((d) => d.tipo === 'd8').reduce((s, d) => s + d.valor, 0);
    const [a] = atajos(e, t), r = ajustarTirada(t, a.ajuste(0));
    expect(total(r) - total(t)).toBe(16 - suyos);
    expect(r.partes![0].modificador).toBe(0);
  });
  it('[2024] Zhentarim Ruffian: solo fuera de su turno', () => {
    const e = armado(con('Zhentarim Ruffian', '2024')), t = tirada(e, 'Lanza · daño perforante', { d6: 1 }, [2]);
    expect(atajos(e, t)).toEqual([]);
    expect(atajos(pasaTurno(e), t)).toHaveLength(1);
  });
});

describe('D20', () => {
  it('[2014] Adept of the Red Robes: un 9 o menos cuenta como 10, no en salvaciones', () => {
    const e = con('Adept of the Red Robes', '2014'), t = tirada(e, 'Atletismo', { d20: 1 }, [4]);
    const [a] = atajos(e, t);
    expect(total(ajustarTirada(t, a.ajuste(0)))).toBe(10);
    expect(dote(gastarAtajo(e, a.uso)).usos).toBe(2);
    expect(atajos(e, tirada(e, 'Atletismo', { d20: 1 }, [10]))).toEqual([]);
    expect(atajos(e, t, { salvacion: { cd: 15, car: 'des' } })).toEqual([]);
  });
  it("[2024] Boon of Fortune's Favor: repite la salvación fallada, una vez hasta su próximo turno", () => {
    const e = con("Boon of Fortune's Favor", '2024', { nivel: 19 }), t = tirada(e, 'Salvación de Destreza', { d20: 1 }, [4]), c = { salvacion: { cd: 15, car: 'des' as const } };
    const [a] = atajos(e, t, c);
    expect(total(ajustarTirada(t, a.ajuste(3)))).toBe(3);
    const u = gastarAtajo(e, a.uso);
    expect(atajos(u, t, c)).toEqual([]);
    expect(atajos(pasaTurno(u), t, c)).toEqual([]);
    expect(atajos(pasaTurno(pasaTurno(u), 12), t, c)).toHaveLength(1);
  });
  it('[2024] Boon of Combat Prowess: un ataque fallado impacta, también con un 1', () => {
    const e = con('Boon of Combat Prowess', '2024', { nivel: 19 });
    for (const n of [1, 5]) {
      const t = tirada(e, 'Lanza · ataque', { d20: 1 }, [n]);
      const [a] = atajos(e, t, { objetivos: ['i1'] }), r = ajustarTirada(t, a.ajuste(0));
      expect(total(r)).toBeGreaterThanOrEqual(12);
      expect(r.dados[0].valor).toBeGreaterThan(1);
    }
    expect(atajos(e, tirada(e, 'Lanza · ataque', { d20: 1 }, [15]), { objetivos: ['i1'] })).toEqual([]);
  });
  it('[2024] Survivor: repite la iniciativa con 9 o menos sin gastar la reacción', () => {
    const e = con('Survivor', '2024');
    const [a] = atajos(e, tirada(e, 'Iniciativa', { d20: 1 }, [4]));
    expect([a.uso.gastos, a.uso.reaccion]).toEqual([[], undefined]);
    expect(atajos(e, tirada(e, 'Iniciativa', { d20: 1 }, [12]))).toEqual([]);
  });
  it('[2024] Arcane Eloquence: +1d4 a Persuasión, no a Atletismo', () => {
    const e = con('Arcane Eloquence', '2024');
    expect(atajos(e, tirada(e, 'Persuasión', { d20: 1 }, [4]))).toHaveLength(1);
    expect(atajos(e, tirada(e, 'Atletismo', { d20: 1 }, [4]))).toEqual([]);
  });
});

describe('Al recibir daño', () => {
  it('[2024] Spellfire Spark: −1d4 a un daño mágico, sin reacción y una vez por turno', () => {
    const e = con('Spellfire Spark', '2024');
    const d = { actorId: yo(e).id, impacta: true, impacto: [{ n: 9, base: 9, tipo: 'fuego', magico: true }], otro: [] } as never;
    const [pr] = proteccionesDe(e, yo(e).id, d);
    expect([pr.dados, pr.uso.reaccion, pr.uso.gastos]).toEqual(['1d4', undefined, []]);
    expect(proteccionesDe(gastarAtajo(e, pr.uso), yo(e).id, d)).toEqual([]);
  });
});

describe('Lo que cambia tras cada descanso largo (2024)', () => {
  const elegir = (e: Estado, ...n: string[]): Estado => n.reduce((x, y) => ({ ...x, personajes: [{ ...yo(x), habilidades: yo(x).habilidades!.map((h) => (h.id === 'dote' ? apuntarCambio(x, elegirDeRaza(yo(x), h, y), false) : h)) }, ...x.personajes.slice(1)] }), e);
  it('Echoing Soul: la pericia del creador vale hasta que elige otra', () => {
    const e = con('Echoing Soul', '2024', { mas: { modificadores: [{ objetivo: 'compHab', texto: 'sigilo' }, { objetivo: 'compHab', texto: 'historia' }, { objetivo: 'pericia', texto: 'sigilo' }] } });
    const per = (x: Estado) => [hoja(x, yo(x)).habilidades.sigilo.pericia, hoja(x, yo(x)).habilidades.historia.pericia];
    expect(eleccionesDeRaza(yo(e), dote(e))[0].elegidas).toEqual(['Sigilo']);
    expect(per(e)).toEqual([true, false]);
    expect(per(elegir(e, 'Historia'))).toEqual([false, true]);
    expect(esDelDescanso(dote(e))).toBe(true);
  });
  it('Weapon Master: usa la maestría del arma elegida; en 2014 no elige ninguna', () => {
    const e = elegir(con('Weapon Master', '2024', { pj: {} }), 'Rapier');
    const p = { habilidades: [dote(e)] };
    expect(maestriaDeArma(p, { nombre: 'Estoque +1' })).toBe('Vex');
    expect(maestriaDeArma({ habilidades: [dote(elegir(e, 'Longsword'))] }, { nombre: 'Rapier' })).toBeNull();
    expect(eleccionesDeRaza(yo(e), enFicha('Weapon Master', '2014'))).toEqual([]);
  });
  it('las 38 armas con maestría salen en la elección', () => {
    expect(eleccionesDeRaza(yo(con('Weapon Master', '2024')), enFicha('Weapon Master', '2024'))[0].opciones.map((o) => o.nombre).sort()).toEqual(Object.keys(MAESTRIA_DE).sort());
    expect(Object.keys(MAESTRIA_DE)).toHaveLength(38);
  });
  it('Boon of Energy Resistance: dos, y la reacción devuelve esos tipos', () => {
    const e = con('Boon of Energy Resistance', '2024', { nivel: 19, mas: { modificadores: [{ objetivo: 'resistencia', texto: 'fuego' }, { objetivo: 'resistencia', texto: 'frío' }] } });
    expect(receta(e)!.opciones!.map((o) => o.etiqueta)).toEqual(['fuego', 'frío']);
    const u = elegir(e, 'Ácido');
    expect(eleccionesDeRaza(yo(u), dote(u))[0].elegidas).toEqual(['Fuego', 'Ácido']);
    expect(receta(u)!.opciones!.map((o) => o.etiqueta)).toEqual(['fuego', 'ácido']);
    expect(eleccionesDeRaza(yo(e), dote(e))[0].opciones.map((o) => o.nombre.toLowerCase()).sort()).toEqual([...entradaDote('Boon of Energy Resistance', '2024').eligeResistencia!.de].sort());
  });
});

it('[2024] Crafter: 20 % menos en lo que no es mágico', () => {
  const e = con('Crafter', '2024'), t = { id: 't', nombre: 'T', articulos: [], rebajas: [] } as never;
  const pct = (rareza: string, id = yo(e).id) => pctPara(e, t, id)({ datos: { rareza } } as never);
  expect([pct('común'), pct('raro'), pct('común', e.personajes[1].id)]).toEqual([-20, 0, 0]);
});
