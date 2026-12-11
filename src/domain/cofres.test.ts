import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import type { DatosCofre } from './accionesCofres';
import { registrarEnBiblioteca } from './biblioteca';
import { datosFichaNueva } from './bibliotecaMaster';
import {
  estadoCofre, fichasDeFuente, formulaValida, juntar, mejorRareza, ordenApertura, rangoFormula, sortearCofre, sortearLinea, textoSalida,
  valorFormula, valorPoSacado, type LineaCofre,
} from './cofres';
import { DESHACIBLES, huella, restaurar } from './deshacer';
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
    expect(sinNombre.cofres![0].nombre).toBe('Arca rúnica');
  });

  it('el jugador no ve lo de dentro ni los cofres escondidos', () => {
    let e = hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true, notaDm: 'secreto', preparado: sortearCofre({ tier: 3, lineas: LINEAS }, bib, serie(0.5)) }) });
    e = hacer(e, { tipo: 'guardar-cofre', cofreId: 'c2', datos: datos({ nombre: 'Escondido' }) });
    const v = vistaPara(e, { esDm: false, personajes: [aldric.id] });
    expect(v.cofres!.map((c) => c.id)).toEqual(['c1']);
    expect(v.cofres![0]).not.toHaveProperty('lineas');
    expect(v.cofres![0]).not.toHaveProperty('preparado');
    expect(v.cofres![0]).not.toHaveProperty('notaDm');
    expect(estadoCofre(v.cofres![0])).toBe('listo');
  });

  it('pedir y abrir: los objetos al alijo, las monedas al tesoro, la Crónica, y no se abre dos veces', () => {
    const preparado = sortearCofre({ tier: 3, lineas: LINEAS }, bib, serie(0.5));
    let e = hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true, preparado }) });
    e = hacer(e, { tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id }, ald);
    expect(estadoCofre(e.cofres![0])).toBe('abriendo');
    const oro = e.party.tesoro.po;
    const antes = e;
    e = hacer(e, { tipo: 'abrir-cofre', cofreId: 'c1' });
    const c = e.cofres![0];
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
    expect((e.registro![0] as { texto?: string }).texto).toMatch(/^abre Arcón de la cripta: .*→ al alijo de la party$/);
    expect(e.registro![0].autor).toBe('Aldric');
    // Lo que salió ya es público: el jugador lo ve (para su apertura) y las fichas que eran secretas ya no lo son
    const v = vistaPara(e, { esDm: false, personajes: [aldric.id] });
    expect(v.cofres![0].abierto!.salio.objetos.length).toBeGreaterThan(0);
    for (const o of c.abierto!.salio.objetos) expect(v.biblioteca!.some((f) => f.id === o.fichaId)).toBe(true);
    expect(() => hacer(e, { tipo: 'abrir-cofre', cofreId: 'c1' })).toThrow(/ya está abierto/);
    // Se deshace: el botín vuelve al cofre
    expect(DESHACIBLES.has('abrir-cofre')).toBe(true);
    const r = restaurar(e, huella(antes, e));
    expect(r.cofres![0].abierto).toBeUndefined();
    expect(r.objetos).toHaveLength(antes.objetos.length);
  });

  it('el cofre sorpresa se sortea al abrirlo y reiniciar lo vuelve a llenar', () => {
    let e = hacer(conFichas, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true, sorpresa: true }) });
    const ahora = sortearCofre(e.cofres![0], e.biblioteca!, serie(0.2));
    e = hacer(e, { tipo: 'abrir-cofre', cofreId: 'c1', preparado: ahora });
    expect(e.cofres![0].abierto!.salio.objetos.length).toBeGreaterThan(0);
    e = hacer(e, { tipo: 'guardar-cofre', cofreId: 'c1', datos: datos({ visible: true, sorpresa: true }), reiniciar: true });
    expect(e.cofres![0].abierto).toBeUndefined();
    expect(estadoCofre(e.cofres![0])).toBe('listo');
  });
});
