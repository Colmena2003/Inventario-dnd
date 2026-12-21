// Los conjuros que convierten a alguien en otra criatura: Polimorfar, Polimorfar en masa, Formas animales, Cambio de
// forma y Polimorfar verdadero, en sus dos ediciones. Aquí, sus reglas (a quién, en qué, qué conserva) y cómo se lanzan;
// quién se transforma y cuándo vuelve lo lleva polimorfar.ts.
//
// Los datos salen del nombre del conjuro y no del compendio: así valen también los que ya estaban copiados en una ficha.

import { norm } from './texto';
import type { Edicion } from './ediciones';
import type { DatosConjuro, FormaSalvaje, HabilidadPj, IdTransformacion, ModoConjuro } from './tipos';

export interface ReglaTransformacion {
  /** En qué puede convertir: solo bestias o cualquier criatura (`sin`: los tipos que no valen). */
  bestias: boolean;
  sin?: string[];
  /** El desafío máximo: fijo, el del objetivo (o su nivel; `mitad`, la mitad de su nivel) o el de quien lo lanza. */
  desafio: number | 'objetivo';
  mitad?: true;
  /** Grande o más pequeña. */
  hastaGrande?: true;
  /** También cambia INT, SAB y CAR por las de la nueva forma. */
  mente?: true;
  /** Pierde sus rasgos y competencias mientras dura («game statistics are replaced»). */
  sinRasgos?: true;
  /** Puede seguir lanzando conjuros transformado. */
  lanza?: true;
  /** Con PV temporales (2024): acaba al quedarse sin ellos. */
  acabaSinTemporales?: true;
}

const FALLA: Pick<HabilidadPj, 'salvacion'> = { salvacion: { car: 'sab', cdConjuros: true, exito: 'no le afecta', alFallar: 'se transforma' } };

const REGLAS: Record<Exclude<IdTransformacion, 'objeto'>, (ed: Edicion) => ReglaTransformacion> = {
  polimorfar: () => ({ bestias: true, desafio: 'objetivo', mente: true, sinRasgos: true, acabaSinTemporales: true }),
  masa: () => ({ bestias: true, desafio: 'objetivo', mitad: true, mente: true, sinRasgos: true, acabaSinTemporales: true }),
  animales: () => ({ bestias: true, desafio: 4, hastaGrande: true, sinRasgos: true }),
  cambio: () => ({ bestias: false, sin: ['constructo', 'muerto viviente'], desafio: 'objetivo', lanza: true }),
  verdadero: () => ({ bestias: false, desafio: 'objetivo', mente: true, sinRasgos: true }),
};

export const reglaDeForma = (t: { id: IdTransformacion; edicion: Edicion }): ReglaTransformacion => REGLAS[t.id === 'objeto' ? 'verdadero' : t.id](t.edicion);

const NOMBRES: [RegExp, Exclude<IdTransformacion, 'objeto'>][] = [
  [/^(mass polymorph|polimorfar en masa|polimorfismo en masa)$/, 'masa'],
  [/^(true polymorph|polimorfar verdadero|polimorfismo verdadero|verdadero polimorfismo)$/, 'verdadero'],
  [/^(polymorph|polimorfar|polimorfismo)$/, 'polimorfar'],
  [/^(animal shapes|formas animales)$/, 'animales'],
  [/^(shapechange|cambio de forma|cambiar de forma)$/, 'cambio'],
];

const idDe = (nombre: string) => NOMBRES.find(([re]) => re.test(norm(nombre).replace(/\s*\(.*\)$/, '')))?.[1];

/** Qué transformación hace ese conjuro, si es una de ellas (ya resuelto por `conTransformacion`). */
export const transformacionDe = (h: Pick<HabilidadPj, 'conjuro'>) => (h.conjuro?.transforma && h.conjuro.transforma.id !== 'objeto' ? h.conjuro.transforma : undefined);

const edicionDe = (h: HabilidadPj): Edicion => (/-2024$/.test(h.compendioId ?? '') ? '2024' : '2014');

const HORA = 3600;

/**
 * El conjuro con lo que la app hace por él: a quién va, su salvación y su duración, sin la nota de «para la mesa».
 * Los demás conjuros vuelven tal cual. Repetirlo no cambia nada.
 */
export function conTransformacion(h: HabilidadPj): HabilidadPj {
  const c = h.conjuro;
  const id = c && !c.transforma && !c.modos ? idDe(h.nombre) : undefined;
  if (!c || !id) return h;
  // [2014] Polimorfar en masa ya funciona como los de 2024: conserva sus PV y gana PV temporales
  const edicion = id === 'masa' ? '2024' : edicionDe(h);
  const { pendiente: _p, efecto: _e, ...resto } = c;
  const transforma = { id, edicion };
  const de = (x: Partial<DatosConjuro>): DatosConjuro => ({ ...resto, transforma, duracion: c.duracion ?? { tipo: 'tiempo', segundos: HORA }, ...x });
  const conSalvacion = (conjuro: DatosConjuro): HabilidadPj => ({ ...h, conjuro, mecanica: 'salvacion', ...FALLA });
  switch (id) {
    case 'polimorfar': return conSalvacion(de({ tipo: 'control', objetivos: { tipo: 'enemigo', base: 1 } }));
    case 'masa': return conSalvacion(de({ tipo: 'control', objetivos: { tipo: 'enemigo', base: 10 } }));
    case 'animales': return { ...h, conjuro: de({ tipo: 'utilidad', objetivos: { tipo: 'aliado', base: 99 }, duracion: { tipo: 'tiempo', segundos: 24 * HORA } }) };
    case 'cambio': return { ...h, conjuro: de({ tipo: 'utilidad', objetivos: { tipo: 'yo', base: 1 } }) };
    case 'verdadero': {
      const objeto = { id: 'objeto' as const, edicion };
      const modos: ModoConjuro[] = [
        { nombre: 'Criatura en criatura', texto: 'Elige en qué se convierte: hasta su desafío o su nivel', conjuro: { transforma, tipo: 'control', objetivos: { tipo: 'enemigo', base: 1 } }, ...FALLA },
        { nombre: 'Criatura en objeto', texto: 'Un objeto no mágico, no más grande que ella', conjuro: { transforma: objeto, tipo: 'control', objetivos: { tipo: 'enemigo', base: 1 }, pendiente: 'Se convierte en un objeto con todo lo que lleva: la mesa pone el objeto' }, salvacion: { ...FALLA.salvacion! } },
        { nombre: 'Objeto en criatura', texto: 'Hasta desafío 9 y no más grande que el objeto', conjuro: { transforma: objeto, objetivos: { tipo: 'punto', base: 1 }, pendiente: 'El objeto se convierte en una criatura de desafío 9 o menos, amistosa: el Máster la pone en el mapa' } },
      ];
      const { transforma: _t, ...base } = de({});
      return { ...h, conjuro: { ...base, modos } };
    }
  }
}

/** Lo que una forma deja a quien la lleva (Forma salvaje: conserva la mente, los rasgos y las competencias). */
export const reglaForma = (f: Pick<FormaSalvaje, 'conjuro' | 'edicion'> | undefined): ReglaTransformacion | undefined =>
  (f?.conjuro ? reglaDeForma({ id: f.conjuro.id, edicion: f.edicion }) : undefined);

/** Si su cuerpo de ahora es el de un conjuro que le quita sus rasgos y sus competencias (Polimorfar). */
export const sinRasgosPropios = (p: { forma?: FormaSalvaje }) => !!reglaForma(p.forma)?.sinRasgos;
