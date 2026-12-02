import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES_ATLAS, esAccionAtlas, TIPOS_ATLAS } from './accionesAtlas';
import {
  COLOR_DE_ICONO, ICONOS_MARCA, limpiarDatos, mapaInicial, mapasAtlas, marcasAtlas, marcasDeMapa, motivoDatosMarca, motivoSitio,
  puedeTocarMarca, type DatosMarca,
} from './atlas';
import { DESHACIBLES, esSecreto, huella, motivoCambiado, motivoDeshacer, restaurar } from './deshacer';
import { usa } from './herramientas';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import type { Documento, Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const uno: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
const dos: Quien = { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: 'Dos' };
const miron: Quien = { rol: { tipo: 'espectador' }, actor: 'Espectador' };
let reloj = 1000;
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
// Como sale en el chat: un «/me» firmado («Uno marcó…»)
const texto = (e: Estado) => { const r = e.registro?.[0]; return r?.tipo === 'mensaje' && r.emote ? `${r.autor} ${r.texto}` : undefined; };

const imagen: Documento = {
  id: 'img', titulo: 'Costa de la Espada', texto: '', compartido: 'todos', imagenUrl: 'https://x/costa.webp', creado: 0, actualizado: 0,
  recurso: { tipo: 'mapa', ancho: 4000, alto: 3000 },
};
const datos: DatosMarca = { nombre: 'Cueva de los lobos', icono: 'enemigos', color: 'peligro', estado: 'rumor' };
const base: Estado = hacer({ ...e0, documentos: [imagen] }, { tipo: 'crear-mapa-atlas', mapaId: 'm1', nombre: '  Región  ', recursoId: 'img' });

describe('Atlas: herramienta y acciones', () => {
  it('es una herramienta opcional, encendida por defecto y que el DM puede apagar', () => {
    expect(usa(e0, 'atlas')).toBe(true);
    const sin = { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, herramientas: { ...e0.party.reglas?.herramientas, atlas: false } } } } as Estado;
    expect(usa(sin, 'atlas')).toBe(false);
  });

  it('todas sus acciones se reconocen y se pueden deshacer', () => {
    for (const t of DESHACIBLES_ATLAS) {
      expect(TIPOS_ATLAS.has(t), t).toBe(true);
      expect(DESHACIBLES.has(t), t).toBe(true);
    }
    for (const tipo of ['mover-objeto', 'crear-escena', 'cambiar-pv']) expect(esAccionAtlas({ tipo })).toBe(false);
  });

  it('el DM sube los mapas (con una imagen de Recursos); los jugadores, no', () => {
    expect(mapasAtlas(base)).toEqual([{ clase: 'mapa', id: 'm1', nombre: 'Región', recursoId: 'img', creada: expect.any(Number), actualizada: expect.any(Number) }]);
    const c: CuerpoAccion = { tipo: 'crear-mapa-atlas', mapaId: 'm2', nombre: 'Ciudad', recursoId: 'img' };
    expect(motivoAccion(base, { ...c, quien: uno })).toMatch(/Solo el DM/);
    expect(motivoAccion(base, { ...c, quien: miron })).toMatch(/espectador/);
    expect(() => hacer(base, { ...c, recursoId: 'no-hay' } as CuerpoAccion)).toThrow('Recursos');
    expect(() => hacer(base, { ...c, nombre: '  ' } as CuerpoAccion)).toThrow('nombre');
    // Repetir la misma acción (al reintentar) no duplica el mapa
    expect(mapasAtlas(hacer(base, { tipo: 'crear-mapa-atlas', mapaId: 'm1', nombre: 'Otra', recursoId: 'img' }))).toHaveLength(1);
  });

  it('cualquiera que juegue marca el mapa, firmado con su personaje; el espectador solo mira', () => {
    const e = hacer(base, { tipo: 'poner-marca', marcaId: 'k1', mapaId: 'm1', x: 100, y: 200, datos }, uno);
    const [k] = marcasAtlas(e);
    expect(k).toMatchObject({ clase: 'marca', mapaId: 'm1', x: 100, y: 200, nombre: 'Cueva de los lobos', autor: pj1.id, estado: 'rumor' });
    expect(k.secreta).toBeUndefined();
    expect(motivoAccion(base, { tipo: 'poner-marca', marcaId: 'k2', mapaId: 'm1', x: 1, y: 1, datos, quien: miron })).toMatch(/espectador/);
    // Queda en el registro de partida: quién puso qué
    expect(e.registro?.[0]).toMatchObject({ tipo: 'mensaje', emote: true, autor: 'Uno', quien: pj1.id });
    expect(texto(e)).toBe('Uno marcó «Cueva de los lobos» en Región (rumor)');
  });

  it('la marca cae dentro del mapa y con datos válidos', () => {
    const poner = (x: number, y: number, d: Partial<DatosMarca> = {}) =>
      hacer(base, { tipo: 'poner-marca', marcaId: `k${x}-${y}`, mapaId: 'm1', x, y, datos: { ...datos, ...d } });
    expect(() => poner(-1, 5)).toThrow('fuera del mapa');
    expect(() => poner(4001, 5)).toThrow('fuera del mapa');
    expect(() => poner(5, 5, { nombre: '' })).toThrow('nombre');
    expect(() => poner(5, 5, { icono: 'dragon' as never })).toThrow('icono');
    expect(() => hacer(base, { tipo: 'poner-marca', marcaId: 'k', mapaId: 'no', x: 1, y: 1, datos })).toThrow('ya no está en el atlas');
  });

  it('cada uno cambia y borra lo suyo; sobre lo de otro, se lo propone', () => {
    let e = hacer(base, { tipo: 'poner-marca', marcaId: 'k1', mapaId: 'm1', x: 10, y: 10, datos }, uno);
    const cambio: CuerpoAccion = { tipo: 'editar-marca', marcaId: 'k1', cambios: { estado: 'confirmado' } };
    expect(motivoAccion(e, { ...cambio, quien: dos })).toMatch(/quien la puso/);
    expect(motivoAccion(e, { tipo: 'borrar-marca', marcaId: 'k1', quien: dos })).toMatch(/quien la puso/);
    expect(motivoAccion(e, { tipo: 'mover-marca', marcaId: 'k1', x: 5, y: 5, quien: dos })).toMatch(/quien la puso/);
    expect(motivoAccion(e, { ...cambio, quien: uno })).toBeNull();
    expect(motivoAccion(e, { ...cambio, quien: dm })).toBeNull();
    e = hacer(e, cambio, uno);
    expect(marcasAtlas(e)[0].estado).toBe('confirmado');
    expect(texto(e)).toBe('Uno confirmó «Cueva de los lobos»');
    // Las del DM, de nadie más
    e = hacer(e, { tipo: 'poner-marca', marcaId: 'k2', mapaId: 'm1', x: 20, y: 20, datos: { ...datos, nombre: 'Torre' } });
    expect(motivoAccion(e, { tipo: 'borrar-marca', marcaId: 'k2', quien: uno })).toMatch(/del DM/);
    e = hacer(e, { tipo: 'borrar-marca', marcaId: 'k1' }, uno);
    expect(marcasAtlas(e).map((m) => m.id)).toEqual(['k2']);
    expect(texto(e)).toBe('Uno borró la marca «Cueva de los lobos»');
  });

  it('mover una marca la deja en su sitio nuevo, dentro del mapa', () => {
    let e = hacer(base, { tipo: 'poner-marca', marcaId: 'k1', mapaId: 'm1', x: 10, y: 10, datos }, uno);
    e = hacer(e, { tipo: 'mover-marca', marcaId: 'k1', x: 300, y: 400 }, uno);
    expect(marcasAtlas(e)[0]).toMatchObject({ x: 300, y: 400 });
    expect(() => hacer(e, { tipo: 'mover-marca', marcaId: 'k1', x: 9000, y: 1 }, uno)).toThrow('fuera del mapa');
  });

  it('las secretas son del DM: solo él las ve hasta que las enseña, y no salen en el registro antes', () => {
    expect(motivoAccion(base, { tipo: 'poner-marca', marcaId: 's', mapaId: 'm1', x: 1, y: 1, datos, secreta: true, quien: uno })).toMatch(/Solo el DM/);
    let e = hacer(base, { tipo: 'poner-marca', marcaId: 's', mapaId: 'm1', x: 1, y: 1, datos: { ...datos, nombre: 'Guarida' }, secreta: true });
    expect(JSON.stringify(e.registro ?? [])).not.toContain('Guarida');
    expect(marcasDeMapa(e, 'm1', { esDm: true }).map((m) => m.id)).toEqual(['s']);
    expect(marcasDeMapa(e, 'm1', { esDm: false })).toEqual([]);
    expect(motivoAccion(e, { tipo: 'revelar-marca', marcaId: 's', quien: uno })).toMatch(/Solo el DM/);
    e = hacer(e, { tipo: 'revelar-marca', marcaId: 's' });
    expect(marcasDeMapa(e, 'm1', { esDm: false }).map((m) => m.id)).toEqual(['s']);
    expect(texto(e)).toBe('DM enseñó «Guarida» en el atlas');
  });

  it('quitar un mapa se lleva sus marcas (la imagen sigue en Recursos)', () => {
    let e = hacer(base, { tipo: 'poner-marca', marcaId: 'k1', mapaId: 'm1', x: 10, y: 10, datos }, uno);
    e = hacer(e, { tipo: 'borrar-mapa-atlas', mapaId: 'm1' });
    expect(e.atlas).toBeUndefined();
    expect(e.documentos).toEqual([imagen]);
  });

  it('se deshace: el jugador, lo de sus marcas; los mapas y lo secreto, el DM', () => {
    const conMarca = hacer(base, { tipo: 'poner-marca', marcaId: 'k1', mapaId: 'm1', x: 10, y: 10, datos }, uno);
    const h = huella(base, conMarca).filter((c) => c.t === 'atlas');
    expect(h.map((c) => c.fila)).toEqual(['k1']);
    expect(motivoDeshacer(conMarca, uno.rol, h)).toBeNull();
    expect(motivoDeshacer(conMarca, dos.rol, h)).toMatch(/quien la puso/);
    expect(motivoCambiado(conMarca, h)).toBeNull();
    expect(marcasAtlas(restaurar(conMarca, h))).toEqual([]);
    // Moverla y deshacerlo la devuelve a su sitio
    const movida = hacer(conMarca, { tipo: 'mover-marca', marcaId: 'k1', x: 50, y: 60 }, uno);
    expect(marcasAtlas(restaurar(movida, huella(conMarca, movida)))[0]).toMatchObject({ x: 10, y: 10 });
    // Un mapa no lo deshace un jugador; una marca secreta, ni la nota del deshacer la cuenta
    expect(motivoDeshacer(base, uno.rol, huella({ ...e0, documentos: [imagen] }, base).filter((c) => c.t === 'atlas'))).toMatch(/DM/);
    const secreta = hacer(base, { tipo: 'poner-marca', marcaId: 's', mapaId: 'm1', x: 1, y: 1, datos, secreta: true });
    expect(esSecreto(secreta, huella(base, secreta))).toBe(true);
  });

  it('va y vuelve de las tablas sin perder nada (una fila por mapa y por marca)', () => {
    let e = hacer(base, { tipo: 'poner-marca', marcaId: 'k1', mapaId: 'm1', x: 10, y: 10, datos }, uno);
    e = hacer(e, { tipo: 'poner-marca', marcaId: 'k2', mapaId: 'm1', x: 30, y: 10, datos, secreta: true });
    expect(repartir(e).filter((f) => f.t === 'atlas').map((f) => f.id)).toEqual(['m1', 'k1', 'k2']);
    expect(juntar(repartir(e)).atlas).toEqual(e.atlas);
  });
});

describe('Atlas: piezas puras', () => {
  it('datos limpios y comprobados', () => {
    expect(limpiarDatos({ nombre: '  Fuerte  ', resumen: '   ' })).toEqual({ nombre: 'Fuerte' });
    expect(motivoDatosMarca({ resumen: 'x'.repeat(301) })).toMatch(/resumen/);
    expect(motivoDatosMarca(datos)).toBeNull();
    expect(motivoSitio(Number.NaN, 0)).toMatch(/mapa/);
    expect(motivoSitio(10, 10, { ancho: 20, alto: 20 })).toBeNull();
  });

  it('cada icono propone un color con significado', () => {
    for (const i of ICONOS_MARCA) expect(COLOR_DE_ICONO[i.id], i.id).toBeTruthy();
    expect(COLOR_DE_ICONO.enemigos).toBe('peligro');
    expect(COLOR_DE_ICONO.cofre).toBe('clave');
  });

  it('quién toca una marca y qué mapa se abre', () => {
    expect(puedeTocarMarca({ autor: 'p1' }, { tipo: 'jugador', personajeId: 'p1' })).toBe(true);
    expect(puedeTocarMarca({ autor: 'p1' }, { tipo: 'jugador', personajeId: 'p2' })).toBe(false);
    expect(puedeTocarMarca({ autor: 'p1' }, { tipo: 'dm' })).toBe(true);
    expect(puedeTocarMarca({ autor: 'p1' }, { tipo: 'espectador' })).toBe(false);
    expect(mapaInicial(base, 'no')?.id).toBe('m1');
    expect(mapaInicial(e0)).toBeUndefined();
  });
});
