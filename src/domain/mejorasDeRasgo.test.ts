// Los rasgos que mejoran a otro o van con él y los que tiran en una tabla (mejorasDeRasgo.ts), con el texto del compendio de su
// edición y personajes con los rasgos reales.

import { describe, expect, it } from 'vitest';
import { atajosDano } from './atajosDano';
import { cambiarAutomatismo } from './automatismos';
import { clases, heroe } from './heroePrueba';
import { hoja } from './hoja';
import { filaDeTabla, objetivosDeRasgo, REGLAS_MEJORA } from './mejorasDeRasgo';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import { FURIA } from './reglas';
import { respuestaDeRasgo } from './respuestasRasgo';
import { conSubclasesAlDia } from './subclases';
import { teletransporteDe } from './teletransporte';
import type { Estado, HabilidadPj, Instancia, Personaje } from './tipos';

const yo = (e: Estado) => e.personajes[0];
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...cambios })) });
function de(sub: string, nivel: number, cambios: Partial<Personaje> = {}): Estado {
  const c = clases.find((x) => x.subclases?.some((s) => s.id === `subclase:${sub}`))!;
  const e = con({ ...heroe(c.id, nivel, `subclase:${sub}`), objetos: [] }, cambios);
  const bicho = { id: 'c1', nombre: 'c1', tipo: 'Humanoide', fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 90, habilidades: [] };
  const x = {
    ...e, bestiario: [bicho] as unknown as Estado['bestiario'],
    instancias: ['a', 'b'].map((id) => ({ id, criaturaId: 'c1', nombre: id, pvActual: 90, pvMax: 90, condiciones: [], ca: 12 })) as unknown as Instancia[],
  } as Estado;
  return cambiarAutomatismo(ajustarUsosPorNivel(x, yo(x).id), 'cadaUnoSuSalvacion', false);
}
const rasgo = (e: Estado, nombre: string) => yo(e).habilidades!.find((h) => h.nombre.replace(/^Channel Divinity: /, '').startsWith(nombre))!;
const receta = (e: Estado, nombre: string) => recetaDe(e, yo(e), rasgo(e, nombre))!;
const furioso = { efectos: [{ id: 'f', nombre: FURIA, modificadores: [], duracion: { tipo: 'indefinida' } }] } as Partial<Personaje>;
/** Lo usa: los d20 sacan 1 (quien salva, falla) y los demás dados, 3. */
const usa = (e: Estado, nombre: string, opcion: string, mas: object = {}) => {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, nombre).id, opcion, ...mas }, {}, (c) => (c === 20 ? 1 : Math.min(3, c)));
  if (!r.ok) throw new Error(r.motivo);
  return aplicarRasgo(e, r.plan);
};
const bicho = (e: Estado, id = 'a') => e.instancias!.find((i) => i.id === id)!;

const op = (e: Estado, nombre: string, id?: string) => receta(e, nombre).opciones!.find((o) => !id || o.id === id)!;

it('cada regla es de un rasgo que existe en su edición', () => {
  const nombres = clases.flatMap((c) => [...(c.rasgos ?? []), ...(c.subclases ?? []).flatMap((s) => s.rasgos)].map((r) => ({ v: c.version, n: r.nombre.toLowerCase() })));
  for (const r of REGLAS_MEJORA) expect(nombres.some((x) => r.nombre.test(x.n) && (!r.ed || r.ed === x.v)), String(r.nombre)).toBe(true);
});

describe('tablas', () => {
  it('lee la fila: rangos, guiones largos, un solo número y el 00', () => {
    const t = 'd100 | Effect\n01-02 | Uno.\n03–04 | Dos.\n99-00 | Cien.\n5 | Cinco.';
    expect([1, 4, 5, 100, 50].map((n) => filaDeTabla(t, n))).toEqual(['Uno.', 'Dos.', 'Cinco.', 'Cien.', undefined]);
  });
  it.each([['sorcerer-wild', 'Wild Magic Surge'], ['sorcerer-wild-magic-2024', 'Wild Magic Surge']])('%s: del 1 al 100, todos tienen fila', (sub, nombre) => {
    const h = rasgo(de(sub, 5), nombre);
    for (let n = 1; n <= 100; n++) expect(filaDeTabla(h.descripcion, n), String(n)).toBeTruthy();
  });
  it.each([['bard-spirits-vrgr', 'Tales from Beyond', 12], ['bard-spirits-2024-rhw', 'Spirits from Beyond', 12], ['barbarian-wild-magic-tce', 'Wild Surge', 8]] as const)('%s: cada número, su fila', (sub, nombre, caras) => {
    const h = rasgo(de(sub, 5), nombre);
    for (let n = 1; n <= caras; n++) expect(filaDeTabla(h.descripcion, n), String(n)).toBeTruthy();
    expect(filaDeTabla(h.descripcion, caras + 1)).toBeUndefined();
  });
  it('una ficha guardada con el texto cortado a 4000 letras recupera la tabla entera', () => {
    const e = de('sorcerer-wild', 5), h = rasgo(e, 'Wild Magic Surge');
    const p = { ...yo(e), habilidades: yo(e).habilidades!.map((x) => (x.id === h.id ? { ...x, descripcion: x.descripcion!.slice(0, 4000) } : x)) };
    p.clases = [{ ...p.clases[0], subclaseId: 'subclase:sorcerer-wild' }];
    const r = conSubclasesAlDia(clases, '2014', p, () => 'n');
    expect(r.habilidades!.find((x) => x.id === h.id)!.descripcion).toBe(h.descripcion);
  });
  it('Wild Magic Surge: no gasta acción ni usos, y la tarjeta dice la fila que sale', () => {
    const e = de('sorcerer-wild', 5);
    expect(op(e, 'Wild Magic Surge', 'tabla')).toMatchObject({ dados: '1d100', sinAccion: true });
    expect(op(e, 'Wild Magic Surge', 'd20').lema).toContain('con un 1,');
    expect(op(de('sorcerer-wild-magic-2024', 5), 'Wild Magic Surge', 'd20').lema).toContain('con un 20,');
    const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, 'Wild Magic Surge').id, opcion: 'tabla' }, {}, () => 7);
    expect(r.ok && r.plan.tarjeta.descripcion).toContain('fireball');
    expect(r.ok && r.plan.gasta).toBe(0);
  });
  it('Controlled Chaos, Controlled Surge y Mystical Connection: «roll twice and use either number»', () => {
    const e = de('sorcerer-wild', 14);
    expect(op(e, 'Wild Magic Surge', 'tabla').dados).toBe('2d100');
    let n = 0;
    const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, 'Wild Magic Surge').id, opcion: 'tabla' }, {}, () => (n++ ? 99 : 7));
    expect(r.ok && r.plan.tarjeta.descripcion?.split('\n')).toHaveLength(2);
    // Cada una es su tirada: no se suman
    expect(r.ok && r.plan.tarjeta.tiradas.map((x) => x.tirada.dados.length)).toEqual([1, 1]);
    expect(r.ok && new Set([r.plan.tirada!.id, ...r.plan.dados!.map((x) => x.id)]).size).toBe(2);
    expect(op(de('barbarian-wild-magic-tce', 14, furioso), 'Wild Surge', 'tirar').dados).toBe('2d8');
    expect(op(de('barbarian-wild-magic-tce', 13, furioso), 'Wild Surge', 'tirar').dados).toBe('1d8');
    expect(op(de('bard-spirits-vrgr', 14), 'Tales from Beyond').dados).toBe('2d10');
    expect(op(de('bard-spirits-2024-rhw', 14), 'Spirits from Beyond', 'azar').dados).toBe('2d10');
  });
  it('los cuentos gastan Inspiración bárdica; en 2024, solo al elegir el espíritu', () => {
    expect(prepara(de('bard-spirits-vrgr', 3), 'Tales from Beyond').gasta).toBe(1);
    expect(prepara(de('bard-spirits-2024-rhw', 3), 'Spirits from Beyond', 'azar').gasta).toBe(0);
    expect(prepara(de('bard-spirits-2024-rhw', 3), 'Spirits from Beyond', 'elegido').gasta).toBe(1);
  });
});

function prepara(e: Estado, nombre: string, opcion?: string, mas: object = {}) {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, nombre).id, opcion: opcion ?? op(e, nombre).id, ...mas }, {}, (c) => (c === 20 ? 1 : Math.min(3, c)));
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
}

describe('guerrero', () => {
  it.each([['fighter-psi-warrior-tce', 'Telekinetic Adept'], ['fighter-psi-warrior-2024', 'Telekinetic Thrust']])('%s: el golpe psiónico derriba o mueve 10 pies', (sub, nombre) => {
    const e = de(sub, 7), cd = 8 + hoja(e, yo(e)).competencia.total + hoja(e, yo(e)).mod.int;
    expect(op(e, nombre, 'mover')).toMatchObject({ salvacion: { car: 'fue', cd }, empuje: { pies: 10 }, sinAccion: true });
    expect(bicho(usa(e, nombre, 'derribar', { criaturas: ['a'] })).condiciones).toContain('Derribado');
  });
  it('[2014] Psi-Powered Leap: el doble de tu velocidad, volando, con la acción adicional', () => {
    const e = de('fighter-psi-warrior-tce', 7), v = hoja(e, yo(e)).velocidad.caminar.total;
    expect(op(e, 'Telekinetic Adept', 'salto')).toMatchObject({ recurso: 'adicional', efecto: { modificadores: [{ objetivo: 'vel:volar', valor: 2 * v }] } });
  });
  it('[2024] Psionic Strike hace el daño a quien se elige y gasta un dado', () => {
    const e = de('fighter-psi-warrior-2024', 5), r = usa(e, 'Psionic Strike', 'usar', { criaturas: ['a'] });
    expect(bicho(r).pvActual).toBe(90 - 3 - hoja(e, yo(e)).mod.int);
    const psi = (x: Estado) => rasgo(x, 'Psionic Power');
    expect(psi(r).usos).toBe(psi(e).usosMax! - 1);
  });
  it('[2024] Team Tactics da ventaja en las tres tiradas; Indomitable Teleport se lee como teletransporte de 60 pies', () => {
    const e = de('fighter-banneret-2024-frhof', 20);
    expect(op(e, 'Team Tactics').efecto!.modificadores.flatMap((m) => m.aplicaA ?? [])).toEqual(['ataque', 'salv:todas', 'pruebas:todas']);
    const a = de('fighter-arcane-archer-2024-au', 20), plan = prepara(a, 'Indomitable Teleport');
    expect(teletransporteDe(plan.tarjeta.nombre, plan.tarjeta.descripcion)).toMatchObject({ pies: 60 });
  });
  it('[2014] Ferocious Charger, Rapid Strike e Inspiring Surge', () => {
    expect(op(de('fighter-cavalier-xge', 15), 'Ferocious Charger')).toMatchObject({ condicion: 'Derribado', unaVez: 'turno', salvacion: { car: 'fue' } });
    expect(prepara(de('fighter-samurai-xge', 15), 'Rapid Strike').ataques).toBe(1);
    expect(op(de('fighter-purple-dragon-knight-banneret-scag', 10), 'Inspiring Surge').varios).toBe(1);
    expect(op(de('fighter-purple-dragon-knight-banneret-scag', 18), 'Inspiring Surge').varios).toBe(2);
  });
});

describe('Death Strike', () => {
  const dano = (e: Estado, partes = false) => ({
    t: { id: 't', fecha: 1, quien: yo(e).id, nombre: 'x', dados: [{ tipo: 'd8', valor: 5 }, ...(partes ? [{ tipo: 'd6', valor: 4 }] : [])], modificador: 3, motivo: 'Estoque · daño perforante',
      ...(partes ? { partes: [{ tipo: 'perforante', seleccion: { d8: 1 }, modificador: 3 }, { tipo: 'veneno', seleccion: { d6: 1 }, modificador: 0 }] } : {}) }, de: yo(e).id,
  }) as unknown as Parameters<typeof atajosDano>[2];
  const armado = (sub: string) => {
    const e = de(sub, 17), id = yo(e).id;
    return { ...e, objetos: [{ id: 'es', nombre: 'Estoque', tipo: 'arma', categoria: 'arma', dado: '1d8', dano: 'perforante', cantidad: 1, peso: 1, propietario: { tipo: 'personaje', id }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } }] } as unknown as Estado;
  };
  it.each(['rogue-assassin', 'rogue-assassin-2024'])('%s: salva CON, y el daño del ataque se dobla con su botón', (sub) => {
    const e = armado(sub), cd = 8 + hoja(e, yo(e)).competencia.total + hoja(e, yo(e)).mod.des;
    expect(op(e, 'Death Strike')).toMatchObject({ salvacion: { car: 'con', cd } });
    const [a] = atajosDano(e, yo(e), dano(e));
    expect(a.etiqueta).toBe('Death Strike ×2');
    expect(a.ajuste(0)).toMatchObject({ tipo: 'sumar', n: 8 });
  });
  it('con dos tipos de daño, un botón para cada uno; tras la primera ronda, ninguno', () => {
    const e = armado('rogue-assassin-2024');
    expect(atajosDano(e, yo(e), dano(e, true)).map((a) => [a.etiqueta, (a.ajuste(0) as { n: number }).n])).toEqual([['Death Strike ×2 (perforante)', 8], ['Death Strike ×2 (veneno)', 4]]);
    expect(atajosDano({ ...e, encuentro: { activo: true, ronda: 2, orden: [] } as unknown as Estado['encuentro'] }, yo(e), dano(e))).toEqual([]);
  });
});

describe('clérigo, brujo, bárbaro, monje', () => {
  it('[2024] Improved Warding Flare: 2d6 + SAB PV temporales', () => {
    const e = de('cleric-light-2024', 6);
    expect(op(e, 'Improved Warding Flare')).toMatchObject({ dados: `2d6+${hoja(e, yo(e)).mod.sab}`, temporales: true, sinAccion: true });
  });
  it('[2014] Order\'s Wrath marca y después hace 2d8; Thunderbolt Strike empuja 10 pies sin salvación', () => {
    const e = de('cleric-order-tce', 17), r = usa(e, "Order's Wrath", 'maldecir', { criaturas: ['a'] });
    expect(bicho(r).efectos?.map((x) => x.nombre)).toContain('Ira del orden');
    expect(bicho(usa(e, "Order's Wrath", 'danar', { criaturas: ['a'] })).pvActual).toBe(84);
    expect(prepara(de('cleric-tempest', 6), 'Thunderbolt Strike', undefined, { criaturas: ['a'] }).tarjeta.empuje).toMatchObject({ pies: 10 });
  });
  it('[2014] Master of Hexes pasa la maldición del filo entera, y la anterior acaba', () => {
    const e = de('warlock-hexblade-xge', 14), r = usa(e, "Hexblade's Curse", 'usar', { criaturas: ['a'] }), s = usa(r, 'Master of Hexes', 'usar', { criaturas: ['b'] });
    const marca = (x: Estado, id: string) => bicho(x, id).efectos?.find((f) => f.nombre === 'Maldición del filo');
    expect(marca(s, 'a')).toBeUndefined();
    expect(marca(s, 'b')).toMatchObject({ lanzadorId: yo(e).id, contra: marca(r, 'a')!.contra });
  });
  it('[2024] Eldritch Hex pide Hex y da desventaja en la salvación elegida', () => {
    const e = de('warlock-great-old-one-2024', 10);
    expect(receta(e, 'Eldritch Hex').bloqueo).toBeTruthy();
    const con2 = de('warlock-great-old-one-2024', 10, { efectos: [{ id: 'h', nombre: 'Hex', modificadores: [], duracion: { tipo: 'indefinida' } }] });
    expect(bicho(usa(con2, 'Eldritch Hex', 'sab', { criaturas: ['a'] })).efectos![0].modificadores[0]).toMatchObject({ objetivo: 'desventaja', aplicaA: ['salv:sab'] });
  });
  it('[2014] Ancestral Protectors, solo en Furia; [2014] Tranquility, con la CD de SAB', () => {
    expect(receta(de('barbarian-ancestral-guardian-xge', 3), 'Ancestral Protectors').bloqueo).toBe('Solo en Furia');
    expect(receta(de('barbarian-ancestral-guardian-xge', 3, furioso), 'Ancestral Protectors').bloqueo).toBeUndefined();
    const e = de('monk-open-hand', 11), cd = 8 + hoja(e, yo(e)).competencia.total + hoja(e, yo(e)).mod.sab;
    expect(op(e, 'Tranquility').efecto!.modificadores[0].texto).toContain(`CD ${cd}`);
  });
});

describe('Benign Transposition', () => {
  it.each(['wizard-conjuration', 'wizard-conjurer-2024-au'])('%s: teletransportarse o cambiarse por otro', (sub) => {
    const e = de(sub, sub.endsWith('au') ? 3 : 6);
    expect(op(e, 'Benign Transposition', 'cambiar').cambiaSitio).toEqual({ hasta: 30 });
    const t = prepara(e, 'Benign Transposition', 'saltar').tarjeta;
    expect(teletransporteDe(t.nombre, t.descripcion)).toMatchObject({ pies: 30 });
  });
  it('[2024] Distant Transposition: «increases to 60 feet»', () => {
    const e = de('wizard-conjurer-2024-au', 10), t = prepara(e, 'Benign Transposition', 'saltar').tarjeta;
    expect(teletransporteDe(t.nombre, t.descripcion)).toMatchObject({ pies: 60 });
    expect(op(e, 'Benign Transposition', 'cambiar').cambiaSitio).toEqual({ hasta: 60 });
  });
});

describe('un objetivo más', () => {
  const conjuro = (nombre: string, escuela: string, nivel: number) => ({ nombre, conjuro: { nivel, escuela, objetivos: { tipo: 'enemigo', base: 1 } } }) as unknown as HabilidadPj;
  it('[2014] Reaper los trucos, Improved Reaper hasta el nivel 5, Split Enchantment los encantamientos y Moon Fire solo Sacred Flame', () => {
    const muerte = yo(de('cleric-death-dmg', 17)), joven = yo(de('cleric-death-dmg', 5)), encanta = yo(de('wizard-enchantment', 10)), luna = yo(de('sorcerer-lunar-dsotdq', 1));
    expect(objetivosDeRasgo(joven, '2014', conjuro('Toll the Dead', 'Nigromancia', 0), 1)).toBe(1);
    expect(objetivosDeRasgo(joven, '2014', conjuro('Inflict Wounds', 'Nigromancia', 1), 1)).toBe(0);
    expect(objetivosDeRasgo(muerte, '2014', conjuro('Inflict Wounds', 'Nigromancia', 1), 1)).toBe(1);
    expect(objetivosDeRasgo(muerte, '2014', conjuro('Harm', 'Nigromancia', 6), 1)).toBe(0);
    expect(objetivosDeRasgo(encanta, '2014', conjuro('Hold Person', 'Encantamiento', 2), 1)).toBe(1);
    expect(objetivosDeRasgo(encanta, '2014', conjuro('Hold Person', 'Encantamiento', 3), 2)).toBe(0);
    expect(objetivosDeRasgo(luna, '2014', conjuro('Sacred Flame', 'Evocación', 0), 1)).toBe(1);
    expect(objetivosDeRasgo(luna, '2014', conjuro('Fire Bolt', 'Evocación', 0), 1)).toBe(0);
  });
  it('[2024] Split Enchantment es otra cosa: no da un objetivo', () => {
    expect(objetivosDeRasgo(yo(de('wizard-enchanter-2024-au', 14)), '2024', conjuro('Hold Person', 'Encantamiento', 2), 1)).toBe(0);
  });
});

it('Psi-Bolstered Knack en las dos ediciones: su dado psiónico a una prueba', () => {
  for (const [sub, nombre] of [['rogue-soulknife-tce', 'Psionic Power'], ['rogue-soulknife-2024', 'Psi-Bolstered Knack']]) {
    const e = de(sub, 5), c = { t: { id: 't', dados: [{ tipo: 'd20', valor: 4 }], modificador: 2, motivo: 'Prueba de Sigilo' }, de: yo(e).id } as unknown as Parameters<typeof respuestaDeRasgo>[3];
    expect(respuestaDeRasgo(e, yo(e), rasgo(e, nombre), c), sub).toMatchObject({ m: { tirada: 'prueba', cantidad: '1d8' }, deQue: 'un dado psiónico' });
  }
  const g = de('fighter-psi-warrior-tce', 5), c = { t: { id: 't', dados: [{ tipo: 'd20', valor: 4 }], modificador: 2, motivo: 'Prueba de Sigilo' }, de: yo(g).id } as unknown as Parameters<typeof respuestaDeRasgo>[3];
  expect(respuestaDeRasgo(g, yo(g), rasgo(g, 'Psionic Power'), c)).toBeNull();
});
