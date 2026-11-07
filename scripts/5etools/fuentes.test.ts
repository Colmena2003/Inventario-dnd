import { describe, expect, it } from 'vitest';
import { fuenteReimpresion } from './cargar';
import { edicionFuente, fuenteAdmitida, grupoFuente, leerMetaFuentes } from './fuentes';

// Un trozo con la misma forma que js/parser.js de 5etools.
const PARSER = `
Parser.SRC_PHB = "PHB";
Parser.SRC_XPHB = "XPHB";
Parser.SRC_TCE = "TCE";
Parser.SRC_LLK = "LLK";
Parser.SRC_WoW = "WoW";
Parser.SRC_EGW = "EGW";
Parser.SRC_PSA = "PSA";
Parser.PS_PREFIX = "Plane Shift: ";
Parser.SOURCE_JSON_TO_FULL[Parser.SRC_PHB] = "Player's Handbook (2014)";
Parser.SOURCE_JSON_TO_FULL[Parser.SRC_PSA] = \`\${Parser.PS_PREFIX}Amonkhet\`;
Parser.SOURCE_JSON_TO_DATE[Parser.SRC_PHB] = "2014-08-19";
Parser.SOURCE_JSON_TO_DATE[Parser.SRC_XPHB] = "2024-09-17";
Parser.SOURCE_JSON_TO_DATE[Parser.SRC_TCE] = "2020-11-17";
Parser.SOURCE_JSON_TO_DATE[Parser.SRC_LLK] = "2018-11-29";
Parser.SOURCE_JSON_TO_DATE[Parser.SRC_WoW] = "2026-01-01";
Parser.SOURCE_JSON_TO_DATE[Parser.SRC_EGW] = "2020-03-17";
Parser.SOURCES_NON_STANDARD_WOTC = new Set([
	Parser.SRC_LLK,
]);
Parser.SOURCES_PARTNERED_WOTC = new Set([
	/*
	// Parser.SRC_EGW,
	 */
]);
Parser.SOURCES_UNIVERSES_BEYOND = new Set([
	Parser.SRC_WoW,
]);
`;

describe('fuentes de 5etools', () => {
  const meta = leerMetaFuentes(PARSER);

  it('lee nombres, fechas y conjuntos sin las líneas comentadas', () => {
    expect(meta.nombre.PHB).toBe("Player's Handbook (2014)");
    expect(meta.nombre.PSA).toBe('Plane Shift: Amonkhet');
    expect(meta.noEstandar).toEqual(new Set(['LLK']));
    expect(meta.asociadas.size).toBe(0);
  });

  it('agrupa como el filtro de 5etools', () => {
    expect(grupoFuente(meta, 'PHB')).toBe('oficial');
    expect(grupoFuente(meta, 'EGW')).toBe('oficial');
    expect(grupoFuente(meta, 'LLK')).toBe('other');
    expect(grupoFuente(meta, 'PSA')).toBe('other');
    expect(grupoFuente(meta, 'UATheMysticClass')).toBe('other');
    expect(grupoFuente(meta, 'WoW')).toBe('universes-beyond');
  });

  it('la edición sale de la fecha del libro', () => {
    expect(edicionFuente(meta, 'TCE')).toBe('2014');
    expect(edicionFuente(meta, 'XPHB')).toBe('2024');
    expect(() => edicionFuente(meta, 'ZZZ')).toThrow();
    expect(fuenteAdmitida(meta, 'ZZZ')).toBe(false);
  });

  it('la fuente de una reimpresión', () => {
    expect(fuenteReimpresion('Fireball|XPHB')).toBe('XPHB');
    expect(fuenteReimpresion({ uid: 'Battle Master|Fighter|XPHB|XPHB' })).toBe('XPHB');
    expect(fuenteReimpresion('Fireball')).toBe('PHB');
  });
});
