import { describe, expect, it } from 'vitest';
import { leerTabla, textoDeTabla, tirarEnTabla } from './tablasAleatorias';

const quien = { quien: 'dm', nombre: 'DM', estilo: { color: '#000000', tinta: '#ffffff', acabado: 'mate' as const } };

describe('tablas aleatorias (A4.3)', () => {
  it('con rangos: «1-2 Goblins», y el dado sale del último', () => {
    const r = leerTabla('1-2 Goblins\n3: Un lobo\n4–6. Nada');
    expect(r).toEqual({ ok: true, tabla: { dado: '1d6', filas: [{ desde: 1, hasta: 2, texto: 'Goblins' }, { desde: 3, hasta: 3, texto: 'Un lobo' }, { desde: 4, hasta: 6, texto: 'Nada' }] } });
  });
  it('sin números se numeran solas', () => {
    const r = leerTabla('Aldo\nBerta\nCándido');
    expect(r.ok && r.tabla).toEqual({ dado: '1d3', filas: [{ desde: 1, hasta: 1, texto: 'Aldo' }, { desde: 2, hasta: 2, texto: 'Berta' }, { desde: 3, hasta: 3, texto: 'Cándido' }] });
  });
  it('con su propio dado (2d6) y avisa de filas que se pisan o dados raros', () => {
    expect(leerTabla('2-6 Poco\n7 Algo\n8-12 Mucho', '2d6').ok).toBe(true);
    expect(leerTabla('1-3 A\n3-4 B')).toEqual({ ok: false, motivo: 'Las filas 1 y 3 se pisan' });
    expect(leerTabla('A', 'tres dados').ok).toBe(false);
    expect(leerTabla(' \n ').ok).toBe(false);
  });
  it('tirar da la fila del resultado; un hueco lo dice', () => {
    const r = leerTabla('1-2 Goblins\n3 Un lobo\n5-6 Nada');
    if (!r.ok) throw new Error(r.motivo);
    const t = r.tabla;
    expect(tirarEnTabla(t, 'Encuentros', quien, () => 3)!.texto).toBe('Un lobo');
    expect(tirarEnTabla(t, 'Encuentros', quien, () => 4)!.texto).toBe('Nada en la tabla para un 4');
    expect(tirarEnTabla(t, 'Encuentros', quien, () => 1)!.tirada.motivo).toBe('Encuentros · tabla');
  });
  it('se vuelve a escribir igual', () => {
    const r = leerTabla('1-2 Goblins\n3 Un lobo');
    expect(r.ok && textoDeTabla(r.tabla)).toBe('1-2 Goblins\n3 Un lobo');
  });
});
