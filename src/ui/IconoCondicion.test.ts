import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { IDS_CONDICION } from '../domain/condiciones';

// IconoCondicion carga los iconos por nombre de archivo: si falta uno, la etiqueta sale sin imagen.
describe('iconos de condiciones', () => {
  it('cada condición de D&D y el agotamiento tienen su archivo', () => {
    for (const id of [...IDS_CONDICION, 'agotamiento']) expect(existsSync(join(__dirname, '..', 'assets', 'condiciones', `${id}.webp`)), id).toBe(true);
  });
});

describe('imagenCondicion', () => {
  it('encuentra los estados por su nombre con tildes', async () => {
    const { imagenCondicion } = await import('./IconoCondicion');
    for (const n of ['Concentración', 'Ensangrentado', 'Sorprendido', 'Agotamiento', 'Cegado']) expect(imagenCondicion(n), n).toBeTruthy();
    expect(imagenCondicion('Furia')).toBeNull();
  }, 30_000); // la primera carga trae el índice de los iconos de BG3 (iconosBg3.ts): más de mil archivos
});
