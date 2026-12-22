import { beforeAll, describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import type { EntradaClase, EntradaCompendio, EntradaConjuro } from './compendio';
import { conjuroDeTabla, tablasDeConjuros } from './conjurosSubclase';
import { columnasDeConjuros, conjurosDeCelda, tablasDeTexto } from './tablasTexto';

let todo: EntradaCompendio[] = [];
let conjuros: EntradaConjuro[] = [];
beforeAll(async () => { todo = await cargarCompendio(); conjuros = todo.filter((x): x is EntradaConjuro => x.categoria === 'conjuro'); });
const existe = (n: string) => !!conjuroDeTabla(conjuros, n);

describe('tablas dentro de un texto', () => {
  it('separa la tabla con su título, sus columnas y las líneas que ocupa', () => {
    expect(tablasDeTexto('Texto.\nAffinity Spells\nAffinity | Spell\nGood | cure wounds\nEvil | inflict wounds\nOtro.')).toEqual([
      { titulo: 'Affinity Spells', columnas: ['Affinity', 'Spell'], filas: [['Good', 'cure wounds'], ['Evil', 'inflict wounds']], desde: 1, hasta: 4 },
    ]);
  });

  it('una línea suelta con barra no es una tabla, y un párrafo pegado a la cabecera se queda como párrafo', () => {
    expect(tablasDeTexto('Uno | dos\nTexto')).toEqual([]);
    const [t] = tablasDeTexto('You learn the spells of the runes that you know, as shown on the Rune Spells table. Rune | Spell\nCloud | fog cloud');
    expect(t).toMatchObject({ columnas: ['Rune', 'Spell'], antes: expect.stringMatching(/table\.$/) });
  });

  it('reconoce los conjuros de una celda, con «and» dentro del nombre, con «Choose two from» y con notas', () => {
    expect(conjurosDeCelda('bane, protection from evil and good', existe)?.nombres).toEqual(['bane', 'protection from evil and good']);
    expect(conjurosDeCelda('Choose two from hex, ray of sickness', existe)).toEqual({ antes: 'Choose two from', nombres: ['hex', 'ray of sickness'] });
    expect(conjurosDeCelda('Fireball (level 5 version)', existe)?.nombres).toHaveLength(1);
    expect(conjurosDeCelda('Lawful good', existe)).toBeNull();
  });

  // Encargo de la dueña (2026-12-22): que ninguna lista de conjuros se lea como texto con barras
  it('ninguna tabla de conjuros del compendio, de 2014 ni de 2024, se queda como texto', () => {
    const textos: [string, string][] = todo.flatMap((x) => [
      [x.id, x.descripcion ?? ''] as [string, string],
      ...(x.categoria === 'clase' ? [...(x as EntradaClase).rasgos ?? [], ...((x as EntradaClase).subclases ?? []).flatMap((s) => s.rasgos.map((r) => ({ ...r, nombre: `${s.id} ${r.nombre}` })))].map((r) => [`${x.id} ${r.nombre}`, r.descripcion] as [string, string]) : []),
    ]);
    const mal: string[] = [];
    let conConjuros = 0;
    for (const [id, texto] of textos) {
      const tablas = tablasDeTexto(texto), niveles = tablasDeConjuros(texto);
      texto.split('\n').forEach((l, i) => { if (/ \| /.test(l) && !tablas.some((t) => i >= t.desde && i <= t.hasta)) mal.push(`${id}: fila suelta «${l.slice(0, 60)}»`); });
      for (const t of tablas) {
        const deNivel = niveles.find((x) => x.hasta === t.hasta);
        const nombres = deNivel && !deNivel.columnas ? deNivel.filas.flatMap((f) => f.nombres) : null;
        if (nombres) { conConjuros++; mal.push(...nombres.filter((n) => !existe(n)).map((n) => `${id}: «${n}» no está en el compendio`)); continue; }
        const cols = columnasDeConjuros(t, existe);
        if (cols.length) conConjuros++;
        for (const c of cols) mal.push(...t.filas.filter((f) => f[c] && f[c] !== '—' && !conjurosDeCelda(f[c], existe)).map((f) => `${id}: ${f[c]}`));
      }
    }
    // El de los objetos mágicos que mezclan objeto y conjuro en la misma columna
    expect(mal.filter((x) => !/Horn of blasting/.test(x))).toEqual([]);
    expect(conConjuros).toBeGreaterThan(150);
  });
});
