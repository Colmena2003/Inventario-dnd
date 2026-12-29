// Los atajos de teclado de la Mesa (revisión del tablero en PC, 2026-12-24): cuándo se callan, de quién es el Espacio
// y qué botón suelta el foco tras un clic. Sin navegador: los elementos y el documento son de mentira.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { callarAtajo, escribiendo, espacioEsDelMapa, soltarFocoTrasClic, tapado, type Pulsacion } from './teclasMesa';

/** Un elemento de mentira: su etiqueta, los selectores con los que casa `closest` y si se ve marcado por el teclado. */
function el(tagName: string, dentroDe: string[] = [], focusVisible = false) {
  const yo: { tagName: string; closest: (s: string) => unknown; matches: (s: string) => boolean } = {
    tagName,
    closest: (s: string) => {
      const partes = s.split(',').map((x) => x.trim());
      if (partes.some((p) => p.toUpperCase() === tagName)) return yo;
      return partes.some((p) => dentroDe.includes(p)) ? {} : null;
    },
    matches: (s: string) => s === ':focus-visible' && focusVisible,
  };
  return yo as unknown as EventTarget & typeof yo;
}
/** Un documento de mentira con lo que hay abierto encima del mapa. */
const doc = (...abierto: string[]) => ({ querySelector: (s: string) => (s.split(',').some((p) => abierto.includes(p.trim())) ? {} : null) });
const nada = doc();
const tecla = (key: string, mas: Partial<Pulsacion> = {}): Pulsacion => ({
  key, repeat: false, ctrlKey: false, metaKey: false, altKey: false, defaultPrevented: false, target: el('BODY'), ...mas,
});

describe('cuándo se calla un atajo de la Mesa', () => {
  it('con el mapa a la vista, la tecla vale', () => {
    expect(callarAtajo(tecla('Enter'), {}, nada)).toBe(false);
    expect(callarAtajo(tecla('t'), {}, nada)).toBe(false);
  });
  it('mantenida no repite (Intro pasaba varios turnos; H, T, M… se encendían y apagaban), salvo lo que lo pide', () => {
    expect(callarAtajo(tecla('Enter', { repeat: true }), {}, nada)).toBe(true);
    expect(callarAtajo(tecla('ArrowLeft', { repeat: true }), { repetir: true }, nada)).toBe(false);
  });
  it('con un cajón de la tira o una ventana encima se calla (Supr con las Criaturas abiertas borraba las fichas)', () => {
    expect(callarAtajo(tecla('Delete'), {}, doc('.mesa-tv-cajon'))).toBe(true);
    expect(callarAtajo(tecla('Enter'), {}, doc('[aria-modal="true"]'))).toBe(true);
    // Las herramientas del mapa (M, N…) sí valen con un cajón abierto: el mapa sigue a la vista
    expect(callarAtajo(tecla('n'), { cajones: false }, doc('.mesa-tv-cajon'))).toBe(false);
    expect(callarAtajo(tecla('n'), { cajones: false }, doc('[aria-modal="true"]'))).toBe(true);
  });
  it('con una pantalla del Máster encima (bestiario, mapas…), el tablero de debajo no oye las teclas', () => {
    expect(callarAtajo(tecla('Delete'), {}, doc('.mesa-pantalla'))).toBe(true);
    expect(callarAtajo(tecla('n'), { cajones: false }, doc('.mesa-pantalla'))).toBe(true);
    expect(tapado(doc('.mesa-pantalla'), false)).toBe(true);
  });
  it('al alinear la cuadrícula (dentro de su cajón), Intro no pasa el turno ni las flechas mueven la ficha elegida', () => {
    expect(tapado(doc('.mesa-tv-cajon'))).toBe(true);
    expect(callarAtajo(tecla('Enter'), {}, doc('.mesa-tv-cajon'))).toBe(true);
  });
  it('escribiendo, con Ctrl/Alt o si otro atajo ya la ha usado, tampoco', () => {
    expect(escribiendo(el('INPUT'))).toBe(true);
    expect(escribiendo(el('DIV', ['[contenteditable="true"]']))).toBe(true);
    expect(escribiendo(el('BUTTON'))).toBe(false);
    expect(callarAtajo(tecla('t', { target: el('TEXTAREA') }), {}, nada)).toBe(true);
    expect(callarAtajo(tecla('t', { ctrlKey: true }), {}, nada)).toBe(true);
    expect(callarAtajo(tecla('a', { ctrlKey: true }), { conCtrl: true }, nada)).toBe(false);
    expect(callarAtajo(tecla('Enter', { defaultPrevented: true }), {}, nada)).toBe(true);
  });
  it('con el foco en la hoja de un personaje, Intro no pasa el turno; con el foco en el mapa, sí', () => {
    expect(callarAtajo(tecla('Enter', { target: el('SECTION', ['.hm-ventana']) }), {}, nada)).toBe(true);
    expect(callarAtajo(tecla('Enter', { target: el('BODY') }), {}, nada)).toBe(false);
  });
});

describe('Espacio es del mapa', () => {
  it('no vuelve a pulsar el botón tocado con el ratón (quitaba la pausa) ni baja la página', () => {
    expect(espacioEsDelMapa(el('BUTTON'))).toBe(true);
    expect(espacioEsDelMapa(el('BODY'))).toBe(true);
    expect(espacioEsDelMapa(el('CANVAS'))).toBe(true);
  });
  it('pero sí pulsa un botón al que se ha llegado con Tab, y en un campo es un espacio', () => {
    expect(espacioEsDelMapa(el('BUTTON', [], true))).toBe(false);
    expect(espacioEsDelMapa(el('INPUT'))).toBe(false);
  });
});

describe('un botón pulsado con el ratón suelta el foco', () => {
  it('en la tira, la cinta o un cajón: así Intro pasa el turno y no lo repite', () => {
    const b = el('BUTTON', ['.mesa-tv-cajon']);
    expect(soltarFocoTrasClic({ detail: 1, target: b }, b)).toBe(b);
  });
  it('con el teclado (Intro, Espacio) el foco se queda', () => {
    const b = el('BUTTON');
    expect(soltarFocoTrasClic({ detail: 0, target: b }, b)).toBeNull();
  });
  it('dentro de una ventana o de una ventanita del mapa que escucha sus teclas, también se queda', () => {
    const enVentana = el('BUTTON', ['[aria-modal="true"]']);
    const enPop = el('BUTTON', ['.mf-flotante']);
    expect(soltarFocoTrasClic({ detail: 1, target: enVentana }, enVentana)).toBeNull();
    expect(soltarFocoTrasClic({ detail: 1, target: enPop }, enPop)).toBeNull();
    const enHoja = el('BUTTON', ['.hm-ventana']);
    expect(soltarFocoTrasClic({ detail: 1, target: enHoja }, enHoja)).toBeNull();
  });
  it('si el clic ha llevado el foco a otro sitio (un menú que se abre), no se toca', () => {
    expect(soltarFocoTrasClic({ detail: 1, target: el('BUTTON') }, el('INPUT'))).toBeNull();
  });
});

describe('los atajos de la Mesa usan estas comprobaciones', () => {
  const leer = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  it('fichas, objetivos, herramientas y turno miran si hay algo encima y si la tecla está mantenida', () => {
    const capa = leer('./CapaFichas.tsx');
    // El efecto de las herramientas depende de esDm y escenaId (N, W y G se quedaban con los de antes)
    expect(capa).toMatch(/\}, \[herramienta, esDm, escenaId\]\);/);
    expect(capa.match(/callarAtajo\(e/g)?.length).toBeGreaterThanOrEqual(2);
    expect(capa).toMatch(/tapado\(\) \|\| \(e\.repeat && !dir\[e\.key\]\)/);
    expect(leer('./CombateMesa.tsx')).toMatch(/callarAtajo\(ev\)/);
    expect(leer('../../tablero/Lienzo.ts')).toMatch(/espacioEsDelMapa\(t\)/);
    expect(leer('./Mesa.tsx')).toMatch(/useSoltarFocoTrasClic\(\)/);
  });
  it('la lista de atajos (tecla ?) trae los que faltaban, sin repetir tecla dentro de un grupo', () => {
    const lista = leer('../Atajos.tsx');
    // React pide que cada tecla sea única dentro de su grupo (la usa de clave)
    const grupos = lista.split(/\{\s*grupo: /).slice(1);
    expect(grupos.length).toBeGreaterThan(5);
    for (const grupo of grupos) {
      const teclas = [...grupo.matchAll(/\['([^']+)', '/g)].map((m) => m[1]);
      expect(teclas.length, grupo.slice(0, 40)).toBe(new Set(teclas).size);
    }
    for (const t of ["'Mayús + Z'", "'[ / ]'", 'Con la niebla en polígono: cerrarlo / quitar el último punto',
      'Al alinear la cuadrícula: mover', 'Al alinear la cuadrícula: añadir la referencia', 'Al poner criaturas']) expect(lista).toContain(t);
  });
});
