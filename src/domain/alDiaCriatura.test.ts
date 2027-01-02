// Poner al día con el compendio una criatura que ya está en el bestiario.
import { expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import manual from '../data/criaturas/manual.json';
import { estadoInicial } from '../data/semilla';
import { crearCriatura } from './bestiario';
import { atrasoDe, fichaParaBestiario, puestaAlDia, type EntradaCriatura } from './compendioCriaturas';
import type { Criatura } from './tipos';

const todas = [...manual, ...bestias, ...conjuradas] as unknown as EntradaCriatura[];
const guardada = (x: EntradaCriatura): Criatura => {
  const r = crearCriatura({ ...estadoInicial(), bestiario: [] }, fichaParaBestiario(x), 'DM', 1);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado.bestiario![0];
};
const comandante = todas.find((x) => x.ficha.nombre === 'Warrior Commander')!;

it('recién traída, ninguna del compendio está atrasada', () => {
  expect(todas.filter((x) => atrasoDe(guardada(x), x.ficha)).map((x) => x.clave)).toEqual([]);
});

it('trae lo que falta y lo que ha cambiado, y deja lo del Máster', () => {
  const c = guardada(comandante), sap = c.habilidades.find((h) => h.nombre === 'Greatsword: Sap')!;
  const vieja: Criatura = {
    ...c, nombre: 'La Comandante', pv: 300, notasDm: 'secreto', ataquesPorAccion: undefined,
    habilidades: [{ id: 'mia', tipo: 'accion', nombre: 'Cabezazo', descripcion: 'Mío.' }, ...c.habilidades.filter((h) => h.nombre !== 'Longbow').map((h) => (h === sap ? { ...h, ataque: undefined, descripcion: 'Sin ataque.', iconoUrl: 'x.png' } : h))],
  };
  expect(atrasoDe(vieja, comandante.ficha)).toEqual({ nuevas: ['Longbow'], cambian: ['Greatsword: Sap'] });
  const r = puestaAlDia(vieja, comandante.ficha);
  expect(atrasoDe(r, comandante.ficha)).toBeNull();
  expect(r).toMatchObject({ id: c.id, nombre: 'La Comandante', pv: 300, notasDm: 'secreto', ataquesPorAccion: 3 });
  expect(r.habilidades.find((h) => h.nombre === 'Greatsword: Sap')).toMatchObject({ id: sap.id, iconoUrl: 'x.png', ataque: sap.ataque });
  expect(r.habilidades.map((h) => h.nombre)).toEqual(['Cabezazo', ...comandante.ficha.habilidades.map((h) => h.nombre)]);
  expect(new Set(r.habilidades.map((h) => h.id)).size).toBe(r.habilidades.length);
});
