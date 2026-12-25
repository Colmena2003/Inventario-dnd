import { describe, expect, it } from 'vitest';
import { abrirMenu, alternarMenu, cerrarMenu, menuAbierto, suscribirMenu } from './menuMesa';

// La tira de la Mesa: solo un menú, cajón o paleta abierto a la vez (revisión del tablero, 2026-12-24)
describe('menuMesa: uno solo abierto en la tira', () => {
  it('abrir uno cierra el que hubiera', () => {
    abrirMenu('criaturas');
    abrirMenu('ajustes');
    expect(menuAbierto()).toBe('ajustes');
    cerrarMenu('ajustes');
    expect(menuAbierto()).toBeNull();
  });

  it('cerrar uno que ya no es el abierto no cierra el otro', () => {
    abrirMenu('diario');
    abrirMenu('ajustes');
    cerrarMenu('diario');
    expect(menuAbierto()).toBe('ajustes');
    cerrarMenu('ajustes');
  });

  it('alternar abre y cierra el mismo, y cambia de uno a otro', () => {
    alternarMenu('escenas');
    expect(menuAbierto()).toBe('escenas');
    alternarMenu('paleta');
    expect(menuAbierto()).toBe('paleta');
    alternarMenu('paleta');
    expect(menuAbierto()).toBeNull();
  });

  it('avisa a quien escucha solo cuando cambia', () => {
    let veces = 0;
    const quitar = suscribirMenu(() => { veces++; });
    abrirMenu('bloque');
    abrirMenu('bloque');
    cerrarMenu('preparar');
    cerrarMenu('bloque');
    quitar();
    abrirMenu('botin');
    expect(veces).toBe(2);
    cerrarMenu('botin');
  });
});
