import { crearPersonajeGuiado, type Borrador } from './creador';
import { CASEROS, parsearFormula } from './dados';
import type { Catalogo } from './progresion';
import type { Caracteristica, Estado, Habilidad, Objeto, Personaje } from './tipos';

export interface AtaqueEnemigo {
  id: string; nombre: string; alcance: string; bono: number; dano: string;
}

export interface EnemigoRapido {
  via: 'rapida';
  nombre: string;
  tipo: string;
  pg: number;
  ca: number;
  velocidad: string;
  atributos: Record<Caracteristica, number>;
  salvaciones: Partial<Record<Caracteristica, number>>;
  habilidades: Partial<Record<Habilidad, number>>;
  rasgos: string;
  ataques: AtaqueEnemigo[];
}

export interface EnemigoGuiado {
  via: 'creador';
  nombre: string;
  personaje: Personaje;
  equipo: Objeto[];
  borrador: Borrador;
}

export type FichaEnemigo = EnemigoRapido | EnemigoGuiado;

export function fichaRapidaVacia(): EnemigoRapido {
  return {
    via: 'rapida', nombre: '', tipo: '', pg: 1, ca: 10, velocidad: '30 pies',
    atributos: { fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 },
    salvaciones: {}, habilidades: {}, rasgos: '', ataques: [],
  };
}

export function validarRapida(f: EnemigoRapido) {
  if (!f.nombre.trim() || !f.tipo.trim() || !f.velocidad.trim()) return 'Completa el nombre, el tipo y la velocidad.';
  if (!Number.isInteger(f.pg) || f.pg < 0 || !Number.isInteger(f.ca) || f.ca < 0) return 'Revisa los puntos de golpe y la clase de armadura.';
  if (Object.values(f.atributos).some(n => !Number.isInteger(n) || n < 1 || n > 30)) return 'Los atributos deben estar entre 1 y 30.';
  for (const a of f.ataques) {
    if (!a.nombre.trim() || !a.alcance.trim() || !Number.isInteger(a.bono)) return 'Completa el nombre, el alcance y el bono de cada ataque.';
    if (!parsearFormula(a.dano, CASEROS) && !/^\d+$/.test(a.dano.trim())) return `Revisa la fórmula de daño de ${a.nombre}.`;
  }
  return null;
}

export function enemigoDelCreador(estado: Estado, borrador: Borrador, cat: Catalogo, id: string): EnemigoGuiado {
  const resultado = crearPersonajeGuiado(estado, borrador, cat, { id, ids: () => crypto.randomUUID(), actor: 'DM' });
  const personaje = resultado.personajes.find(p => p.id === id)!;
  const equipo = resultado.objetos.filter(o => o.propietario.tipo === 'personaje' && o.propietario.id === id);
  // El retrato se guarda una vez, dentro de la ficha privada.
  const { imagenUrl: _retrato, ...decisiones } = borrador;
  return { via: 'creador', nombre: personaje.nombre, personaje, equipo, borrador: decisiones };
}
