import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import type { DatosCofre } from './accionesCofres';
import { registrarEnBiblioteca } from './biblioteca';
import { datosFichaNueva } from './bibliotecaMaster';
import {
  cofresDe, estadisticasCofre, estadoCofre, fichasDeFuente, fichasDeLaParty, formulaValida, juntar, mejorRareza, ordenApertura, PESOS_NIVEL, prepararCofre, rangoFormula,
  resolverPeticion, sortearCofre, sortearLinea, textoSalida, tieneLaLlave, tierEfectivo, tierVisto, tirarMejora, valorFormula, valorPoSacado, type LineaCofre,
} from './cofres';
import { DESHACIBLES, huella, restaurar } from './deshacer';
import { hoja } from './hoja';
import { prepararForzar } from './pedidas';
import { migrar } from './objetos';
import type { Estado } from './tipos';
import { vistaPara } from './visibilidad';

let reloj = 1000;
const e0: Estado = (() => { const e = migrar(estadoInicial()); return registrarEnBiblioteca(e, 's2', 0); })();
const [aldric] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const ald: Quien = { rol: { tipo: 'jugador', personajeId: aldric.id }, actor: 'Aldric' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));

/** Un azar que va dando los valores en orden (y vuelve a empezar). */
const serie = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };

// Una biblioteca pequeña: dos de cripta (común y raro), una poción y una suelta
const conFichas = hacer(e0, {
  tipo: 'bib-crear',
  fichas: [
    { id: 'k1', datos: datosFichaNueva('Daga de hueso', { categoria: 'Armas', carpeta: 'Cripta', rareza: 'común' }) },
    { id: 'k2', datos: { ...datosFichaNueva('Espada del eco', { categoria: 'Armas', carpeta: 'Cripta/Sala', rareza: 'raro', etiquetas: ['eco'] }), valorPo: 500 } },
    { id: 'k3', datos: { ...datosFichaNueva('Poción turbia', { categoria: 'Pociones', rareza: 'poco común' }), valorPo: 50 } },
  ],
});
const bib = conFichas.biblioteca!;

const LINEAS: LineaCofre[] = [
  { id: 'l1', tipo: 'fija', fichaId: 'k3', cantidad: 2 },
  { id: 'l2', tipo: 'azar', fuente: { carpeta: 'Cripta' }, cuantos: '2' },
  { id: 'l3', tipo: 'monedas', moneda: 'po', formula: '2d6 × 10' },
];
const datos = (extra: Partial<DatosCofre> = {}): DatosCofre => ({ nombre: 'Arcón de la cripta', tier: 3, lineas: LINEAS, ...extra });

describe('Cofres: el azar', () => {
  it('entiende números, dados y multiplicadores', () => {
    expect(formulaValida('2')).toBe(true);
    expect(formulaValida('1d4+1')).toBe(true);
    expect(formulaValida('4d6 × 10')).toBe(true);
    expect(formulaValida('muchos')).toBe(false);
    expect(rangoFormula('4d6 × 10')).toEqual([40, 240]);
    expect(rangoFormula('1d4+1')).toEqual([2, 5]);
    expect(valorFormula('35')).toBe(35);
  });

  it('las fuentes: carpeta (con subcarpetas), etiqueta sin acentos ni mayúsculas, categoría', () => {
    expect(fichasDeFuente(bib, { carpeta: 'Cripta' }).map((f) => f.id)).toEqual(['k1', 'k2']);
    expect(fichasDeFuente(bib, { etiqueta: 'ECO' }).map((f) => f.id)).toEqual(['k2']);
    expect(fichasDeFuente(bib, { categoria: 'Pociones' }).map((f) => f.id)).toContain('k3');
  });

  it('una línea al azar elige por los pesos de rareza del tier y no repite', () => {
    const l: LineaCofre = { id: 'x', tipo: 'azar', fuente: { carpeta: 'Cripta' }, cuantos: '1' };
    // Tier I: el raro pesa 5 frente al común 70; con 0,99 cae en lo último (el raro), con 0,1 en el común
    expect(sortearLinea(l, bib, 1, serie(0.1)).objetos).toEqual([{ fichaId: 'k1', cantidad: 1 }]);
    expect(sortearLinea(l, bib, 1, serie(0.99)).objetos).toEqual([{ fichaId: 'k2', cantidad: 1 }]);
    // Pidiendo más de lo que hay, sin repetir sale cada uno una vez
    expect(sortearLinea({ ...l, cuantos: '5' }, bib, 1, serie(0.5)).objetos).toHaveLength(2);
    // Con pesos propios que dejan fuera lo que hay, todas pesan lo mismo: no sale vacía
    const soloLegendario = { ...l, pesos: { común: 0, 'poco común': 0, raro: 0, 'muy raro': 0, legendario: 100, artefacto: 0 } };
    expect(sortearLinea(soloLegendario, bib, 1, serie(0.1)).objetos).toHaveLength(1);
  });

  it('relanzar todo respeta las líneas fijadas', () => {
    const c = { tier: 3 as const, lineas: LINEAS };
    const a = sortearCofre(c, bib, serie(0.5));
    const fijado = a.map((s) => (s.lineaId === 'l3' ? { ...s, fijada: true } : s));
    const b = sortearCofre(c, bib, serie(0.99), fijado);
    expect(b.find((s) => s.lineaId === 'l3')).toEqual(fijado.find((s) => s.lineaId === 'l3'));
    expect(juntar(b).objetos.find((o) => o.fichaId === 'k3')?.cantidad).toBe(2);
    expect(valorPoSacado([{ lineaId: 'l', objetos: [{ fichaId: 'k2', cantidad: 1 }], monedas: { po: 30, pp: 5 } }], bib)).toBe(530.5);
  });

  it('el mejor sale el último y se cuenta en una frase', () => {
    const objetos = [
      { objetoId: 'a', nombre: 'Espada', rareza: 'raro' as const, icono: 'sword', cantidad: 1 },
      { objetoId: 'b', nombre: 'Poción', rareza: 'común' as const, icono: 'potion', cantidad: 2 },
    ];
    expect(ordenApertura(objetos).map((o) => o.nombre)).toEqual(['Poción', 'Espada']);
    expect(mejorRareza({ objetos })).toBe('raro');
    expect(textoSalida({ objetos, monedas: { ppt: 0, po: 30, pe: 0, pp: 0, pc: 0 } })).toBe('Espada, 2 × Poción y 30 po');
  });
});

describe('Cofres: preparar, pedir y abrir', () => {
  it('solo el Máster los prepara; el jugador solo pide abrir uno a la vista y sin llave', () => {
    const e = hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos() });
    expect(motivoAccion(e, accion({ tipo: 'guardar-cofre', cofreId: 'c2', datos: datos() }, ald))).toMatch(/Máster/);
    expect(motivoAccion(e, accion({ tipo: 'abrir-cofre', cofreId: 'c1' }, ald))).toMatch(/Máster/);
    expect(motivoAccion(e, accion({ tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id }, ald))).toMatch(/vista/);
    const visible = hacer(e, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true, cerrado: true }) });
    expect(motivoAccion(visible, accion({ tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id }, ald))).toMatch(/llave/);
    const sinLlave = hacer(e, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true }) });
    expect(motivoAccion(sinLlave, accion({ tipo: 'pedir-cofre', cofreId: 'c1', personajeId: 'otro' }, ald))).toMatch(/personaje/);
    expect(motivoAccion(sinLlave, accion({ tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id }, ald))).toBeNull();
  });

  it('valida lo que se guarda', () => {
    expect(() => hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ lineas: [{ id: 'm', tipo: 'monedas', moneda: 'po', formula: 'mucho' }] }) })).toThrow(/no se entiende/);
    const sinNombre = hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ nombre: '  ', tier: 5 }) });
    expect(cofresDe(sinNombre)[0].nombre).toBe('Arca rúnica');
  });

  it('el jugador no ve lo de dentro ni los cofres escondidos', () => {
    let e = hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true, notaDm: 'secreto', preparado: sortearCofre({ tier: 3, lineas: LINEAS }, bib, serie(0.5)) }) });
    e = hacer(e, { tipo: 'guardar-cofre', cofreId: 'c2', datos: datos({ nombre: 'Escondido' }) });
    const v = vistaPara(e, { esDm: false, personajes: [aldric.id] });
    expect(cofresDe(v).map((c) => c.id)).toEqual(['c1']);
    expect(cofresDe(v)[0]).not.toHaveProperty('lineas');
    expect(cofresDe(v)[0]).not.toHaveProperty('preparado');
    expect(cofresDe(v)[0]).not.toHaveProperty('notaDm');
    expect(estadoCofre(cofresDe(v)[0])).toBe('listo');
  });

  it('pedir y abrir: los objetos al alijo, las monedas al tesoro, la Crónica, y no se abre dos veces', () => {
    const preparado = sortearCofre({ tier: 3, lineas: LINEAS }, bib, serie(0.5));
    let e = hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true, preparado }) });
    e = hacer(e, { tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id }, ald);
    expect(estadoCofre(cofresDe(e)[0])).toBe('abriendo');
    const oro = e.party.tesoro.po;
    const antes = e;
    e = hacer(e, { tipo: 'abrir-cofre', cofreId: 'c1' });
    const c = cofresDe(e)[0];
    expect(c.pide).toBeUndefined();
    expect(c.abierto!.actor).toBe('Aldric');
    expect(c.abierto!.personajeId).toBe(aldric.id);
    const j = juntar(preparado);
    expect(c.abierto!.salio.objetos.map((o) => o.cantidad).reduce((s, x) => s + x, 0)).toBe(j.objetos.reduce((s, x) => s + x.cantidad, 0));
    for (const o of c.abierto!.salio.objetos) {
      const creado = e.objetos.find((x) => x.id === o.objetoId)!;
      expect(creado.propietario).toEqual({ tipo: 'alijo' });
      expect(creado.fichaId).toBe(o.fichaId);
    }
    expect(e.party.tesoro.po).toBe(oro + j.monedas.po);
    // Los objetos van al alijo y las monedas a la bolsa común, y así lo dice la Crónica
    const destino = j.objetos.length && j.monedas.po ? '→ al alijo de la party \\(las monedas, a la bolsa común\\)' : j.objetos.length ? '→ al alijo de la party' : '→ a la bolsa común';
    expect((e.registro![0] as { texto?: string }).texto).toMatch(new RegExp(`^abre Arcón de la cripta: .*${destino}$`));
    expect(e.registro![0].autor).toBe('Aldric');
    // Lo que salió ya es público: el jugador lo ve (para su apertura) y las fichas que eran secretas ya no lo son
    const v = vistaPara(e, { esDm: false, personajes: [aldric.id] });
    expect(cofresDe(v)[0].abierto!.salio.objetos.length).toBeGreaterThan(0);
    for (const o of c.abierto!.salio.objetos) expect(v.biblioteca!.some((f) => f.id === o.fichaId)).toBe(true);
    expect(() => hacer(e, { tipo: 'abrir-cofre', cofreId: 'c1' })).toThrow(/ya está abierto/);
    // Se deshace: el botín vuelve al cofre
    expect(DESHACIBLES.has('abrir-cofre')).toBe(true);
    const r = restaurar(e, huella(antes, e));
    expect(cofresDe(r)[0].abierto).toBeUndefined();
    expect(r.objetos).toHaveLength(antes.objetos.length);
  });

  it('el cofre sorpresa se sortea al abrirlo y reiniciar lo vuelve a llenar', () => {
    let e = hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true, sorpresa: true }) });
    const ahora = sortearCofre(cofresDe(e)[0], e.biblioteca!, serie(0.2));
    e = hacer(e, { tipo: 'abrir-cofre', cofreId: 'c1', preparado: ahora });
    expect(cofresDe(e)[0].abierto!.salio.objetos.length).toBeGreaterThan(0);
    e = hacer(e, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true, sorpresa: true }), reiniciar: true });
    expect(cofresDe(e)[0].abierto).toBeUndefined();
    expect(estadoCofre(cofresDe(e)[0])).toBe('listo');
  });
});

describe('Cofres: fase 3', () => {
  it('la garantía: al menos uno de la rareza pedida, cambiando lo menos raro', () => {
    const l: LineaCofre = { id: 'g', tipo: 'azar', fuente: { carpeta: 'Cripta' }, cuantos: '1', pesos: { común: 100, 'poco común': 0, raro: 0, 'muy raro': 0, legendario: 0, artefacto: 0 }, garantia: 'raro' };
    for (const x of [0.1, 0.5, 0.9]) expect(sortearLinea(l, bib, 1, serie(x)).objetos).toEqual([{ fichaId: 'k2', cantidad: 1 }]);
    // Con 0 objetos al azar, la garantía pone uno
    expect(sortearLinea({ ...l, cuantos: '0' }, bib, 1, serie(0.5)).objetos).toHaveLength(1);
  });

  it('«nuevo»: no saca lo que la party ya tiene', () => {
    const l: LineaCofre = { id: 'n', tipo: 'azar', fuente: { carpeta: 'Cripta' }, cuantos: '2', nuevo: true };
    expect(sortearLinea(l, bib, 3, serie(0.1), { tiene: new Set(['k2']) }).objetos.map((o) => o.fichaId)).toEqual(['k1']);
    expect(fichasDeLaParty(e0).size).toBeGreaterThanOrEqual(0);
  });

  it('la mejora sorpresa sube un tier (nunca del V) y lo preparado se tira con sus pesos', () => {
    expect(tirarMejora({ tier: 2, mejora: 30 }, serie(0.1))).toBe(true);
    expect(tirarMejora({ tier: 2, mejora: 30 }, serie(0.5))).toBe(false);
    expect(tirarMejora({ tier: 5, mejora: 100 }, serie(0))).toBe(false);
    expect(tierEfectivo({ tier: 2, sube: true })).toBe(3);
    const r = prepararCofre({ tier: 2, mejora: 100, lineas: LINEAS }, bib, serie(0.2));
    expect(r.sube).toBe(true);
  });

  it('las estadísticas: valor medio y probabilidad de algo raro', () => {
    const s = estadisticasCofre({ tier: 3, lineas: LINEAS }, bib);
    // La fija vale 2 × 50; dos de la cripta (sin repetir) dan siempre la espada de 500; y 2d6 × 10 po (media 70)
    expect(s.probRaro).toBe(1);
    expect(s.valorMedio).toBeGreaterThan(600);
    expect(s.valorMedio).toBeLessThan(740);
    expect(PESOS_NIVEL).toHaveLength(4);
    for (const n of PESOS_NIVEL) expect(Object.values(n.pesos).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('llaves y pruebas: el jugador pide con la llave o forzando; el Máster decide; la CD no le llega', () => {
    let e = hacer(conFichas, { tipo: 'bib-crear', fichas: [{ id: 'llave', datos: datosFichaNueva('Llave de hierro', { categoria: 'Llaves/misión' }) }] });
    e = hacer(e, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true, cerrado: true, llave: 'llave', prueba: 'herramientas', cd: 18 }) });
    expect(motivoAccion(e, accion({ tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id }, ald))).toMatch(/llave/);
    expect(motivoAccion(e, accion({ tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id, metodo: 'forzar', total: 12 }, ald))).toBeNull();
    const v = vistaPara(e, { esDm: false, personajes: [aldric.id] });
    expect(cofresDe(v)[0]).not.toHaveProperty('cd');
    expect(cofresDe(v)[0].prueba).toBe('herramientas');
    // Forzar con 12 contra CD 18: no se abre y queda el intento
    let f = hacer(e, { tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id, metodo: 'forzar', total: 12 }, ald);
    expect(resolverPeticion(f, cofresDe(f)[0])).toEqual({ abre: false, motivo: 'la cerradura resiste' });
    f = hacer(f, { tipo: 'rechazar-cofre', cofreId: 'c1', motivo: 'la cerradura resiste' });
    expect(cofresDe(f)[0].pide).toBeUndefined();
    expect(cofresDe(f)[0].intentos).toEqual([expect.objectContaining({ total: 12, exito: false, actor: 'Aldric' })]);
    expect((f.registro![0] as { texto?: string }).texto).toMatch(/intenta forzar .*\(12\): la cerradura resiste/);
    // Con 19 sí
    f = hacer(f, { tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id, metodo: 'forzar', total: 19 }, ald);
    expect(resolverPeticion(f, cofresDe(f)[0])).toEqual({ abre: true });
    f = hacer(f, { tipo: 'abrir-cofre', cofreId: 'c1', preparado: sortearCofre(cofresDe(f)[0], f.biblioteca!, serie(0.5)) });
    expect(cofresDe(f)[0].abierto!.metodo).toBe('forzar');
    expect((f.registro![0] as { texto?: string }).texto).toMatch(/forzando la cerradura \(19\)/);
    // La llave: sin ella no; con ella en la mochila de Aldric, sí
    let k = hacer(e, { tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id, metodo: 'llave' }, ald);
    expect(tieneLaLlave(k, cofresDe(k)[0], aldric.id)).toBe(false);
    expect(resolverPeticion(k, cofresDe(k)[0])).toEqual({ abre: false, motivo: 'la party no lleva la llave' });
    const conLlave = { ...k, objetos: [...k.objetos, { ...k.objetos[0], id: 'mi-llave', fichaId: 'llave', propietario: { tipo: 'personaje' as const, id: aldric.id } }] };
    expect(tieneLaLlave(conLlave, cofresDe(k)[0], aldric.id)).toBe(true);
    expect(resolverPeticion(conLlave, cofresDe(k)[0])).toEqual({ abre: true });
  });

  it('plantillas: no se enseñan, no guardan lo sorteado y no se abren', () => {
    const e = hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'p1', datos: datos({ plantilla: true, visible: true, preparado: sortearCofre({ tier: 3, lineas: LINEAS }, bib) }) });
    const p = cofresDe(e)[0];
    expect(p.visible).toBeUndefined();
    expect(p.preparado).toBeUndefined();
    expect(estadoCofre(p)).toBe('plantilla');
    expect(vistaPara(e, { esDm: false, personajes: [aldric.id] }).cofres ?? []).toHaveLength(0);
    expect(() => hacer(e, { tipo: 'abrir-cofre', cofreId: 'p1' })).toThrow(/plantilla/);
  });

  it('abrir un cofre que sube: queda el tier nuevo y la Crónica lo cuenta', () => {
    let e = hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ tier: 2, mejora: 50, visible: true }) });
    e = hacer(e, { tipo: 'abrir-cofre', cofreId: 'c1', preparado: [], sube: true });
    expect(cofresDe(e)[0].abierto!.tier).toBe(3);
    expect(tierVisto(cofresDe(e)[0])).toBe(3);
    expect((e.registro![0] as { texto?: string }).texto).toMatch(/era un cofre de plata/);
  });
});

describe('Cofres: forzar con la hoja', () => {
  it('la tirada usa la habilidad, o DES + competencia con herramientas de ladrón', () => {
    const h = hoja(e0, aldric);
    const t = prepararForzar(e0, aldric.id, 'juegoDeManos', 'el arcón', () => 10)!;
    expect(t.modificador).toBe(h.habilidades.juegoDeManos.total);
    expect(t.motivo).toMatch(/forzar el arcón/);
    const conHerr = prepararForzar(e0, aldric.id, 'herramientas', 'el arcón', () => 10)!;
    const comp = h.compEquipo.herramientas.includes('herramientas de ladrón') ? h.competencia.total : 0;
    expect(conHerr.modificador).toBe(h.pruebas.des.total + comp);
    expect(prepararForzar(e0, 'nadie', 'herramientas', 'x')).toBeNull();
  });
});
