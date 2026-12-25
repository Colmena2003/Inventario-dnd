// motivoAccion de `monedas`: un jugador no saca monedas de la bolsa de otro, aunque la acción quite también de la suya.
import { expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, motivoAccion, type Quien } from './acciones';
import { migrar } from './objetos';

const e = migrar(estadoInicial());
const [a, b] = e.personajes;
const yo: Quien = { rol: { tipo: 'jugador', personajeId: a.id }, actor: 'A' };
const menos = { ppt: 0, po: -1, pe: 0, pp: 0, pc: 0 };
const mas = { ppt: 0, po: 1, pe: 0, pp: 0, pc: 0 };

it('todas las bolsas que pierden monedas se comprueban, no solo la primera', () => {
  const mia = { personajeId: a.id }, otra = { personajeId: b.id };
  expect(motivoAccion(e, accion({ tipo: 'monedas', descripcion: 'Prueba', cambios: [{ bolsa: mia, delta: menos }, { bolsa: otra, delta: mas }] }, yo, 1))).toBeNull();
  expect(motivoAccion(e, accion({ tipo: 'monedas', descripcion: 'Prueba', cambios: [{ bolsa: otra, delta: menos }] }, yo, 2))).not.toBeNull();
  expect(motivoAccion(e, accion({ tipo: 'monedas', descripcion: 'Prueba', cambios: [{ bolsa: mia, delta: menos }, { bolsa: otra, delta: menos }] }, yo, 3))).not.toBeNull();
  expect(motivoAccion(e, accion({ tipo: 'monedas', descripcion: 'Prueba', cambios: [{ bolsa: 'tesoro', delta: menos }, { bolsa: mia, delta: mas }] }, yo, 4))).toBeNull();
});
