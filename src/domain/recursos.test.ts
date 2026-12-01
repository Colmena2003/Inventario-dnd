import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import { puedeVerDocumento } from './diario';
import { migrar } from './objetos';
import {
  esRecurso, etiquetasDe, filtrarRecursos, leerEtiquetas, medidas, nombreDeArchivo, nuevoRecurso, pxCasillaDe, tamanoGuardado,
  textoMedidas, tipoSugerido, validarRecurso, type DocRecurso,
} from './recursos';
import { repartir, juntar } from './tablas';
import type { Estado } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };

describe('importar recursos (A4.2)', () => {
  it('el nombre sale del archivo', () => {
    expect(nombreDeArchivo('mapa_cueva-goblins.final.webp')).toBe('Mapa cueva goblins final');
    expect(nombreDeArchivo('.png')).toBe('Imagen');
    expect(nombreDeArchivo('Ñu salvaje.JPEG')).toBe('Ñu salvaje');
  });

  it('el tipo, de su tamaño', () => {
    expect(tipoSugerido(3000, 2000)).toBe('mapa');
    expect(tipoSugerido(400, 400)).toBe('ficha');
    expect(tipoSugerido(600, 900)).toBe('retrato');
  });

  it('se guarda reducido como reducirImagen y recuerda el ancho original', () => {
    expect(tamanoGuardado(8192, 4096, 4096)).toEqual({ ancho: 4096, alto: 2048 });
    expect(tamanoGuardado(300, 200, 900)).toEqual({ ancho: 300, alto: 200 });
    const r = nuevoRecurso('r1', 'cripta.jpg', 'https://x/a.webp', { ancho: 8192, alto: 4096 }, { ancho: 4096, alto: 2048 }, { carpeta: ' Mazmorras ', etiquetas: ['interior'] });
    expect(r).toMatchObject({ titulo: 'Cripta', compartido: 'todos', carpeta: 'Mazmorras', recurso: { tipo: 'mapa', ancho: 4096, alto: 2048, anchoOriginal: 8192, etiquetas: ['interior'] } });
    expect(nuevoRecurso('r2', 'a.png', 'u', { ancho: 50, alto: 50 }, { ancho: 50, alto: 50 }).recurso.anchoOriginal).toBeUndefined();
  });

  it('las etiquetas, separadas por comas, sin repetir', () => {
    expect(leerEtiquetas(' bosque,  Noche , bosque,, cueva  oscura ')).toEqual(['bosque', 'Noche', 'cueva oscura']);
  });
});

describe('la cuadrícula de un mapa (A4.2)', () => {
  const r = { tipo: 'mapa' as const, ancho: 4096, alto: 2048, anchoOriginal: 8192 };

  it('del DPI del original o de las casillas de ancho, en píxeles de la imagen guardada', () => {
    expect(pxCasillaDe(r, { dpi: 140 })).toBe(70);
    expect(pxCasillaDe(r, { casillasAncho: 40 })).toBe(102.4);
    expect(pxCasillaDe(r, { dpi: 0 })).toBeNull();
  });

  it('lo que mide, en casillas y en pies', () => {
    expect(medidas({ ...r, pxCasilla: 102.4 })).toEqual({ casillas: [40, 20], pies: [200, 100] });
    expect(textoMedidas({ ...r, pxCasilla: 102.4 })).toBe('40 × 20 casillas (200 × 100 pies)');
    expect(medidas(r)).toBeNull();
  });
});

describe('validar, filtrar y compartir (A4.2)', () => {
  const base = nuevoRecurso('r1', 'cripta.jpg', 'u', { ancho: 2000, alto: 1000 }, { ancho: 2000, alto: 1000 });

  it('valida la imagen, el tipo, la cuadrícula y las etiquetas', () => {
    expect(validarRecurso(base)).toBeNull();
    expect(validarRecurso({ ...base, imagenUrl: undefined } as never)).toMatch('imagen');
    expect(validarRecurso({ ...base, recurso: { ...base.recurso, tipo: 'nave' as never } })).toMatch('tipo');
    expect(validarRecurso({ ...base, recurso: { ...base.recurso, pxCasilla: 1 } })).toMatch('entre 4 y 2000');
    expect(validarRecurso({ ...base, recurso: { ...base.recurso, etiquetas: Array(21).fill('x') } })).toMatch('Hasta 20');
  });

  it('filtra por tipo, etiqueta y texto, y cuenta las etiquetas', () => {
    const docs: DocRecurso[] = [
      { ...base, recurso: { ...base.recurso, etiquetas: ['Cueva', 'noche'] } },
      { ...base, id: 'r2', titulo: 'Goblin', recurso: { ...base.recurso, tipo: 'ficha', etiquetas: ['cueva'] } },
      { ...base, id: 'r3', titulo: 'Posadera', carpeta: 'PNJ', recurso: { ...base.recurso, tipo: 'retrato' } },
    ];
    expect(filtrarRecursos(docs, { tipo: 'ficha' }).map((d) => d.id)).toEqual(['r2']);
    expect(filtrarRecursos(docs, { etiqueta: 'CUEVA' }).map((d) => d.id)).toEqual(['r1', 'r2']);
    expect(filtrarRecursos(docs, { texto: 'pnj' }).map((d) => d.id)).toEqual(['r3']);
    expect(etiquetasDe(docs)).toEqual([{ etiqueta: 'Cueva', n: 2 }, { etiqueta: 'noche', n: 1 }]);
  });

  it('se guarda con la acción del diario (solo el DM), se comparte igual y viaja en la tabla documentos', () => {
    let e: Estado = migrar(estadoInicial());
    const pj = e.personajes[0].id;
    // Un retrato (un mapa lo ve siempre toda la party: mapasYEspectador.test.ts)
    const cara = { ...base, recurso: { ...base.recurso, tipo: 'retrato' as const } };
    e = aplicarAccion(e, accion({ tipo: 'guardar-documento', documento: { ...cara, compartido: [pj] } }, dm));
    const d = e.documentos![0];
    expect(esRecurso(d)).toBe(true);
    expect(puedeVerDocumento(d, false, [pj])).toBe(true);
    expect(puedeVerDocumento(d, false, ['otro'])).toBe(false);
    expect(motivoAccion(e, { tipo: 'guardar-documento', documento: base, quien: { rol: { tipo: 'jugador', personajeId: pj }, actor: 'x' } })).not.toBeNull();
    expect(() => aplicarAccion(e, accion({ tipo: 'guardar-documento', documento: { ...base, recurso: { ...base.recurso, ancho: -1 } } }, dm))).toThrow('tamaño');
    expect(juntar(repartir(e)).documentos).toEqual(e.documentos);
  });
});
