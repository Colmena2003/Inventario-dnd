import { describe, expect, it } from 'vitest';

// La primera carga trae el índice de los iconos de BG3 (más de mil archivos): se importa una vez, con margen.
const cargar = () => import('./iconosBg3');

describe('iconos de BG3', () => {
  it('encuentra rasgos, dotes y opciones por su nombre, con prefijos y en inglés americano', async () => {
    const { iconoBg3DeNombre } = await cargar();
    for (const n of ['Rage', 'Sneak Attack', 'Darkvision', 'Action Surge', 'Metamagic: Twinned Spell', 'Twinned Spell', 'Patient Defense',
      'Channel Divinity: Turn Undead', 'Fighting Style: Archery', 'Agonizing Blast', 'Fey Ancestry', 'Great Weapon Master', 'Cunning Action']) {
      expect(iconoBg3DeNombre(n), n).toBeTruthy();
    }
    expect(iconoBg3DeNombre('Rasgo que no existe en ningún juego')).toBeNull();
  }, 30_000);

  it('tiene los trece tipos de daño, los espacios de conjuro y los recursos de clase', async () => {
    const { iconoBg3, iconoDano, recursoDeRasgo } = await cargar();
    for (const t of ['acido', 'contundente', 'cortante', 'perforante', 'fuego', 'frio', 'relampago', 'trueno', 'veneno', 'necrotico', 'radiante', 'psiquico', 'fuerza']) {
      expect(iconoDano(t), t).toBeTruthy();
    }
    expect(iconoBg3('recurso:espacio')).toBeTruthy();
    expect(iconoBg3('recurso:pacto')).toBeTruthy();
    expect(recursoDeRasgo('Ki')?.clave).toBe('ki');
    expect(recursoDeRasgo('Sorcery Points')?.clave).toBe('hechiceria');
    expect(recursoDeRasgo('Channel Divinity')?.clave).toBe('canalizar');
    expect(recursoDeRasgo('Imposición de manos')?.clave).toBe('imposicion');
    expect(recursoDeRasgo('Bardic Inspiration')?.clave).toBe('inspiracion');
    expect(recursoDeRasgo('Darkvision')).toBeNull();
  }, 30_000);

  it('reconoce el arma base de un objeto, en castellano o en inglés', async () => {
    const { iconoArma, iconoBg3 } = await cargar();
    expect(iconoArma({ nombre: 'Espada larga +1', tipo: 'arma' })).toBe(iconoBg3('arma:longsword'));
    expect(iconoArma({ nombre: 'Hand Crossbow', tipo: 'arma' })).toBe(iconoBg3('arma:hand crossbow'));
    expect(iconoArma({ nombre: 'Gran clava', tipo: 'arma' })).toBe(iconoBg3('arma:greatclub'));
    expect(iconoArma({ nombre: 'Martillo de guerra', tipo: 'arma' })).toBe(iconoBg3('arma:warhammer'));
    expect(iconoArma({ nombre: 'Poción de curación', tipo: 'pocion' })).toBeNull();
  }, 30_000);
});
