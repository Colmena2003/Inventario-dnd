import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { tiroSinEstorbos } from './pasivas';
import type { Personaje } from './tipos';

// Sharpshooter. [2014] «Attacking at long range doesn't impose disadvantage on your ranged weapon attack rolls»: un arma
// cuerpo a cuerpo lanzada hace un ataque a distancia con arma, así que también vale. [2024] «doesn't impose Disadvantage on
// your attack rolls with Ranged weapons» (Long Shots, Firing in Melee): solo las armas a distancia. «Your ranged attacks with
// weapons ignore Half Cover and Three-Quarters Cover» sigue valiendo lanzando en las dos.
const p: Personaje = { ...estadoInicial().personajes[0], habilidades: [{ id: 'd', nombre: 'Sharpshooter', tipo: 'dote' }] };

describe('Sharpshooter con armas lanzadas', () => {
  it('[2024] la jabalina lanzada no se libra de la desventaja (lejos ni a 5 pies), pero ignora la cobertura', () => {
    expect(tiroSinEstorbos(p, '2024', { arma: 'Jabalina', lanzada: true, armaCac: true })).toEqual({ lejos: false, cobertura: true, pegado: false });
  });
  it('[2024] el arco y el dardo, sí', () => {
    expect(tiroSinEstorbos(p, '2024', { arma: 'Arco largo' })).toEqual({ lejos: true, cobertura: true, pegado: true });
    expect(tiroSinEstorbos(p, '2024', { arma: 'Dardo', lanzada: true })).toEqual({ lejos: true, cobertura: true, pegado: true });
  });
  it('[2014] la jabalina lanzada también (es un ataque a distancia con arma)', () => {
    expect(tiroSinEstorbos(p, '2014', { arma: 'Jabalina', lanzada: true, armaCac: true })).toEqual({ lejos: true, cobertura: true, pegado: false });
  });
});
