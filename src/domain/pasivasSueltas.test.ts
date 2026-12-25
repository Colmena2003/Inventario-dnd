// Rasgos que están siempre puestos, o van con otra cosa, y que la app no aplicaba. El texto, el del compendio de su edición
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { atajosDano } from './atajosDano';
import { rasgosDeInvocador } from './companeros';
import type { EntradaConjuro } from './compendio';
import { cancionDescanso, prepararDescanso } from './descanso';
import { PERSPICAZ } from './efectosSueltos';
import { extrasOfrecidos } from './furtivo';
import { clases, heroe } from './heroePrueba';
import { hoja } from './hoja';
import { aplicarLanzamiento, evasionDe, prepararDanoConjuro, prepararLanzamiento } from './lanzamiento';
import { temporalesAlLanzar } from './mecanicasRasgo';
import { aplicarMejora, mejorasTrasPifia } from './mejorasAtaque';
import { atacadoPorMobile, resistenciasIgnoradas } from './pasivasDote';
import { recetaDe } from './rasgosAuto';
import type { Tirada } from './dados';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { aplicarEfecto } from './uso';

const yo = (e: Estado) => e.personajes[0];
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: [{ ...yo(e), ...cambios }, ...e.personajes.slice(1)] });
const claseDe = (sub: string) => clases.find((c) => c.subclases?.some((s) => s.id === sub))!.id;
const de = (sub: string, nivel: number, cambios: Partial<Personaje> = {}) => heroe(claseDe(sub), nivel, sub, cambios);
const enCombate = (e: Estado, turno = yo(e).id): Estado => ({ ...e, encuentro: { activo: true, ronda: 1, turno, turnoDesde: 1, orden: e.personajes.slice(0, 2).map((p, i) => ({ id: p.id, iniciativa: 20 - i })) } as unknown as Estado['encuentro'] });
const rasgo = (e: Estado, nombre: RegExp) => yo(e).habilidades!.find((h) => nombre.test(h.nombre))!;
const receta = (e: Estado, nombre: RegExp) => recetaDe(e, yo(e), rasgo(e, nombre))!;
const conjuro = (nombre: string, version: string): HabilidadPj => {
  const c = (hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === version)!;
  return { id: `c-${nombre}`, nombre, tipo: 'clase', mecanica: c.mecanica, conjuro: { ...c.conjuro, preparado: true }, tiradas: c.tiradas, salvacion: c.salvacion } as HabilidadPj;
};
const tirada = (caras: number, valores: number[], motivo: string, quien: string): Tirada =>
  ({ quien, nombre: 'Yo', dados: valores.map((valor) => ({ tipo: `d${caras}`, valor })), modificador: 0, motivo }) as unknown as Tirada;

describe('Tiradas con mínimo', () => {
  it('[2014] Silver Tongue: Persuasión y Engaño, un 9 o menos cuenta como 10; Ear for Deceit: Perspicacia, un 7 o menos como 8', () => {
    const b = de('subclase:bard-eloquence-tce', 3), h = hoja(b, yo(b)).habilidades;
    expect([h.persuasion.ajusteD20?.minimo, h.engano.ajusteD20?.minimo, h.intimidacion.ajusteD20?.minimo]).toEqual([10, 10, undefined]);
    const p = de('subclase:rogue-inquisitive-xge', 3), k = hoja(p, yo(p)).habilidades;
    expect([k.perspicacia.ajusteD20?.minimo, k.investigacion.ajusteD20?.minimo]).toEqual([8, undefined]);
  });
});

describe('Lo que ignora la resistencia', () => {
  it('Inescapable Destruction y Grave Power, sus conjuros; Grave Touched de 2024, todo su daño', () => {
    const cl = de('subclase:cleric-death-dmg', 6), ni = de('subclase:wizard-necromancer-2024-au', 6), br = de('subclase:warlock-undead-2024-rhw', 6);
    for (const e of [cl, ni]) {
      expect(resistenciasIgnoradas(yo(e), 'Blight')).toContain('necrotico');
      expect(resistenciasIgnoradas(yo(e))).toEqual([]);
    }
    expect(resistenciasIgnoradas(yo(br))).toContain('necrotico');
  });
});

describe('Al descansar y al lanzar', () => {
  it('[2014] Song of Rest: 1d6, y 1d8, 1d10 y 1d12 en los niveles 9, 13 y 17, a cada uno que gaste dados', () => {
    expect([2, 9, 13, 17].map((n) => cancionDescanso([yo(heroe('clase:bard', n))]))).toEqual([6, 8, 10, 12]);
    expect(cancionDescanso([yo(heroe('clase:bard-2024', 9))])).toBeNull();
    const e0 = heroe('clase:bard', 2, undefined, { pvActual: 5 }), otro = { ...e0.personajes[1], pvActual: 1 };
    const e = { ...e0, personajes: [yo(e0), otro, ...e0.personajes.slice(2)] };
    const sin = prepararDescanso(e, [yo(e).id], 'corto', {}, Math.random, () => 1);
    expect(sin.curas).toEqual([]);
    const plan = prepararDescanso(e, [yo(e).id], 'corto', { [yo(e).id]: { 8: 1 } }, Math.random, () => 4);
    expect(plan.curas[0]).toMatchObject({ cancion: 4, cura: 4 + 2 + 4 });
    expect(plan.textos.join()).toContain('Canción de descanso');
  });
  it("Hunter's Rime (2024) y Grasping Tentacles (2014): PV temporales al lanzar su conjuro, y solo ese", () => {
    const r = yo(de('subclase:ranger-winter-walker-2024-frhof', 5)), b = yo(de('subclase:warlock-fathomless-tce', 10));
    expect(temporalesAlLanzar(r, "Hunter's Mark")?.formula).toBe('1d10+5');
    expect(temporalesAlLanzar(r, 'Fog Cloud')).toBeNull();
    expect(temporalesAlLanzar(b, "Evard's Black Tentacles")?.formula).toBe('10');
    // Lanzándolo de verdad: uno tira un dado y el otro es un número a secas
    for (const [e0, nombre, sale] of [[de('subclase:ranger-winter-walker-2024-frhof', 5), "Hunter's Mark", 9], [de('subclase:warlock-fathomless-tce', 10), "Evard's Black Tentacles", 10]] as const) {
      const h = conjuro(nombre, yo(e0).edicion!), e = con(e0, { habilidades: [...yo(e0).habilidades!, h] });
      const r = prepararLanzamiento(e, { lanzadorId: yo(e).id, hechizo: h, nivel: nombre === "Hunter's Mark" ? 1 : 5, pacto: nombre !== "Hunter's Mark", objetivos: [] }, () => 4);
      if (!r.ok) throw new Error(r.motivo);
      expect(r.plan.temporales).toEqual([{ personajeId: yo(e).id, n: sale }]);
    }
  });
  it('[2014] Mighty Summoner: 2 PV más por dado de golpe a las bestias y los feéricos', () => {
    const e = de('subclase:druid-shepherd-xge', 6);
    const pv = (tipo: string) => rasgosDeInvocador(yo(e), '2014', 'Conjure Animals', hoja(e, yo(e))).ajusta({ clave: 'x', cuantas: 1, ficha: { tipo, pv: 11, pvDados: '2d8+2' } } as never).ficha.pv;
    expect([pv('Bestia mediana'), pv('Feérico'), pv('Elemental')]).toEqual([15, 15, 11]);
  });
});

describe('En combate', () => {
  it('[2014] Fancy Footwork: a quien atacó cuerpo a cuerpo este turno no le provoca, aunque fallara', () => {
    const e0 = enCombate(de('subclase:rogue-swashbuckler-xge', 3));
    const e = { ...e0, registro: [{ id: 't', tipo: 'tirada', fecha: 5, tirada: tirada(20, [2], 'x', yo(e0).id), ataque: { ranura: 'cuerpoACuerpo' }, objetivos: ['lobo'] }] } as unknown as Estado;
    expect(atacadoPorMobile(e, yo(e).id, 'lobo')).toBe(true);
    expect(atacadoPorMobile(e, yo(e).id, 'otro')).toBe(false);
    expect(atacadoPorMobile(con(e, { habilidades: [] }), yo(e).id, 'lobo')).toBe(false);
  });
  it('[2014] Unerring Accuracy: una vez por turno suyo, y no en el de otro', () => {
    const e0 = enCombate(de('subclase:monk-kensei-xge', 17));
    const e = { ...e0, registro: [{ id: 'at', tipo: 'tirada', fecha: 5, quien: yo(e0).id, tirada: tirada(20, [1], 'x', yo(e0).id), ataque: {} }] } as unknown as Estado;
    const ids = (x: Estado) => mejorasTrasPifia(x, yo(x).id).map((m) => m.id);
    expect(ids(e)).toContain('certera');
    expect(ids(enCombate(e, 'otro'))).not.toContain('certera');
    const r = aplicarMejora(e, 'at', yo(e).id, 'certera', tirada(20, [15], 'Unerring Accuracy', yo(e).id));
    expect(ids(r)).not.toContain('certera');
  });
  it('Leading Evasion (2024): evasión para quien baila', () => {
    const [si, no] = [14, 6].map((n) => { const e = de('subclase:bard-dance-2024', n); return evasionDe(e, yo(e).id); });
    expect([!!si, !!no]).toEqual([true, false]);
  });
  it('[2014] Eye for Weakness: 3d6 más solo si suma el furtivo', () => {
    const e0 = de('subclase:rogue-inquisitive-xge', 17), otro = e0.personajes[1].id;
    // Con armas sutiles: sin eso no hay Ataque furtivo
    const e: Estado = { ...e0, objetos: e0.objetos.map((o) => (o.tipo === 'arma' ? { ...o, propiedades: ['sutil'] } : o)) };
    const arma = hoja(e, yo(e)).ataques.find((x) => x.extras.some((y) => /furtivo|sneak/i.test(y.origen)))!;
    const sale = (x: Estado) => extrasOfrecidos(x, arma, { atacanteId: yo(e).id, objetivoId: otro }).filter((y) => y.origen === 'Eye for Weakness').map((y) => y.texto);
    expect(sale(e)).toEqual([]);
    const leido = (de_: string) => aplicarEfecto(e, [otro], { id: 'x', nombre: PERSPICAZ, lanzadorId: de_, modificadores: [], duracion: { tipo: 'indefinida' } });
    expect(sale(leido(yo(e).id))).toEqual(['3d6']);
    expect(sale(leido('otra'))).toEqual([]);
  });
  it.each(['subclase:wizard-evocation', 'subclase:wizard-evoker-2024'])('Overchannel (%s): al máximo con un espacio de 1 a 5; la segunda vez avisa de los 2d12 por nivel', (sub) => {
    const base = de(sub, 14), ed = yo(base).edicion!, f = conjuro('Fireball', ed);
    const e0 = con(base, { habilidades: [...yo(base).habilidades!, f] });
    const lanza = (e: Estado, id: string, nivel: number): Estado => ({ ...e, registro: [{ id, tipo: 'lanzamiento', fecha: 1, quien: yo(e).id, lanzamiento: { nombre: 'Fireball', nivel } }] as unknown as Estado['registro'] });
    const boton = (e: Estado) => atajosDano(e, yo(e), { de: yo(e).id, t: tirada(6, [1, 2, 6], 'Fireball · daño fuego', yo(e).id) } as never).find((x) => x.nombre === 'Overchannel');
    const una = lanza(e0, 'l1', 3), b = boton(una)!;
    expect(b.titulo).toContain('+9');
    expect(b.etiqueta).not.toContain('d12');
    expect(boton(lanza(e0, 'l1', 6))).toBeUndefined();
    const deja = (b.uso as { deja: { efecto: Parameters<typeof aplicarEfecto>[2] } }).deja.efecto;
    const usada = aplicarEfecto(una, [yo(una).id], deja);
    expect(boton(lanza(usada, 'l2', 3))!.etiqueta).toContain('6d12');
  });
});

describe('Overchannel preparado en la barra', () => {
  it.each(['subclase:wizard-evocation', 'subclase:wizard-evoker-2024'])('%s: el área sale al máximo, lo gasta el conjuro, y desde la segunda vez cobra su daño', (sub) => {
    const base = de(sub, 14, { espaciosUsados: undefined }), f = conjuro('Fireball', yo(base).edicion!);
    const e0 = con(base, { habilidades: [...yo(base).habilidades!, f] });
    const prepara = (e: Estado) => aplicarEfecto(e, [yo(e).id], { ...receta(e, /^Overchannel$/).opciones![0].efecto!, id: 'listo' } as never);
    const lanza = (e: Estado, nivel = 3) => {
      const r = prepararLanzamiento(e, { lanzadorId: yo(e).id, hechizo: f, nivel, objetivos: [], criaturas: [] }, () => 1);
      if (!r.ok) throw new Error(r.motivo);
      const d = r.plan.tarjeta!.danoPendiente!;
      return { e: aplicarLanzamiento(e, r.plan), sale: prepararDanoConjuro(e, { quien: yo(e).id, nombre: 'x', estilo: {} as never }, d, () => 1).tiradas[0].tirada.dados.map((x) => x.valor) };
    };
    expect(lanza(e0).sale).toEqual(Array(8).fill(1));
    const una = lanza(prepara(e0));
    expect(una.sale).toEqual(Array(8).fill(6));
    expect(yo(una.e).pvActual).toBe(50);
    expect(yo(una.e).efectos!.map((x) => x.nombre)).toEqual(['Sobrecanalización 1']);
    // Sin prepararlo otra vez, normal
    expect(lanza(una.e).sale[0]).toBe(1);
    // La segunda, 2d12 por nivel (3): 6 dados, aquí de 1; la tercera, 3d12 por nivel
    const dos = lanza(prepara(una.e));
    expect(yo(dos.e).pvActual).toBe(44);
    expect(yo(lanza(prepara(dos.e)).e).pvActual).toBe(35);
    // Un espacio de nivel 6 no vale, ni lo gasta
    const seis = lanza(prepara(e0), 6);
    expect(seis.sale[0]).toBe(1);
    expect(yo(seis.e).efectos!.map((x) => x.nombre)).toEqual(['Overchannel']);
  });
});

describe('Botones que no gastan nada', () => {
  it('Tactical Shift, Instinctive Pounce y Relentless Avenger mueven la mitad de su velocidad', () => {
    const casos: [Estado, RegExp][] = [
      [heroe('clase:fighter-2024', 5), /^Tactical Shift$/], [heroe('clase:barbarian', 7), /^Instinctive Pounce$/], [heroe('clase:barbarian-2024', 7), /^Instinctive Pounce$/],
      [de('subclase:paladin-vengeance', 7), /^Relentless Avenger$/], [de('subclase:paladin-vengeance-2024', 7), /^Relentless Avenger$/],
    ];
    for (const [e, n] of casos) {
      const r = receta(e, n);
      expect(r.opciones![0], n.source).toMatchObject({ mueve: Math.floor(hoja(e, yo(e)).velocidad.caminar.total / 2) });
    }
  });
  it('[2014] Rallying Cry cura el nivel de guerrero a tres aliados; Drunken Technique da 10 pies y no provoca', () => {
    expect(receta(de('subclase:fighter-purple-dragon-knight-banneret-scag', 5), /^Rallying Cry$/).opciones![0]).toMatchObject({ varios: 3, dados: '5', tipoDados: 'curacion', objetivos: 'otro' });
    const m = receta(de('subclase:monk-drunken-master-xge', 3), /^Drunken Technique$/).opciones![0];
    expect(m!.efecto!.modificadores).toEqual([{ objetivo: 'noProvoca', valor: 1 }, { objetivo: 'vel:caminar', valor: 10 }]);
  });
});
