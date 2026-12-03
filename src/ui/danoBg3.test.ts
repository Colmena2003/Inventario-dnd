import { describe, expect, it } from 'vitest';

// danoBg3 trae el índice de los iconos de BG3 (más de mil archivos): la primera carga tarda
const cargar = () => import('./danoBg3');

describe('tipos de daño de BG3', () => {
  it('cada uno de los 13 tiene su icono y el color de bg3.wiki', async () => {
    const { estiloDano } = await cargar();
    for (const t of ['Acid', 'Bludgeoning', 'Slashing', 'Piercing', 'Fire', 'Cold', 'Lightning', 'Thunder', 'Poison', 'Necrotic', 'Radiant', 'Psychic', 'Force']) {
      expect(estiloDano(t)?.icono, t).toBeTruthy();
    }
    expect(estiloDano('fuego')?.color).toBe('#ee5500');
    expect(estiloDano('relámpago')?.color).toBe('#3366cc');
    expect(estiloDano('cortante')?.color).toBe('#8c8c8c');
    expect(estiloDano('mágico')).toBeNull();
  }, 30_000);

  it('encuentra el daño dentro de un texto, con su cantidad', async () => {
    const { trozosDanos } = await cargar();
    const marcados = (t: string) => trozosDanos(t).filter((x) => typeof x !== 'string').map((x) => (x as { texto: string; tipo: { clave: string } }));
    expect(marcados('Tus ataques sin armas infligen 1-4 de daño de frío adicional.').map((x) => [x.texto, x.tipo.clave])).toEqual([['1-4 de daño de frío', 'frio']]);
    expect(marcados('Deals 2d6 fire damage and 1d4 necrotic damage.').map((x) => x.texto)).toEqual(['2d6 fire damage', '1d4 necrotic damage']);
    expect(marcados('+1d6 de daño cortante si va con ventaja').map((x) => x.tipo.clave)).toEqual(['cortante']);
    // «Fuerza» suelta es la característica, no el daño
    expect(marcados('Salvación de Fuerza')).toEqual([]);
  }, 30_000);

  it('la frase de cada tipo se colorea entera', async () => {
    const { fraseDano, trozosDanos } = await cargar();
    expect(fraseDano('Piercing')).toBe('daño perforante');
    expect(fraseDano('fire')).toBe('daño de fuego');
    expect(fraseDano('Radiant')).toBe('daño radiante');
    expect(trozosDanos(`+1d4 de ${fraseDano('thunder')}`).some((x) => typeof x !== 'string')).toBe(true);
  }, 30_000);
});
