// Lo que un personaje puede tirar con un d20 sin gastar nada: la iniciativa, las seis pruebas, las seis salvaciones y las
// dieciocho habilidades, y las herramientas en las que es competente (pruebasHerramienta.ts), con los números de su hoja (hoja.ts: competencias, objetos, efectos y condiciones ya sumados). Lo
// usan la hoja del tablero (ui/mesa/HojaPersonaje.tsx) y el buscador rápido (Ctrl + K). Igual en 2014 y en 2024. Puro.

import { tiradaDeValor } from './ataques';
import { ABREV_CAR, CARACTERISTICAS, HABILIDADES } from './catalogo';
import { azar, crearTirada, estiloDe, type Modo, type Tirada } from './dados';
import type { Valor } from './efectos';
import { hoja, type Hoja } from './hoja';
import { pruebaHerramienta, pruebasHerramienta, type PruebaHerramienta } from './pruebasHerramienta';
import { primerNombre } from './reglas';
import { reglasMesaDe } from './reglasMesa';
import type { Rol } from './roles';
import { conSol, percepcionAlSol } from './sol';
import type { Caracteristica, Estado, Habilidad, Personaje } from './tipos';

export type GrupoTirada = 'iniciativa' | 'prueba' | 'salvacion' | 'habilidad' | 'herramienta';
export type ClaveTirada = 'iniciativa' | `prueba:${Caracteristica}` | `salvacion:${Caracteristica}` | `habilidad:${Habilidad}` | `herramienta:${string}`;

export interface FilaTirada {
  clave: ClaveTirada;
  grupo: GrupoTirada;
  /** Lo que se tira, como sale en el registro: «Salvación de Destreza», «Sigilo». */
  motivo: string;
  car: Caracteristica;
  habilidad?: Habilidad;
  herramienta?: string;
  valor: Valor;
  /** 0, sin competencia; 1, competente; 2, pericia. */
  comp: 0 | 1 | 2;
}

/** «Herramientas de ladrón»; de un instrumento basta su nombre: «Laúd». */
const rotulo = (n: string) => { const x = n.match(/^instrumento musical \((.+)\)$/)?.[1] ?? n; return x[0].toUpperCase() + x.slice(1); };
const filaHerramienta = ({ nombre, car, valor, comp }: PruebaHerramienta): FilaTirada => ({
  clave: `herramienta:${nombre}`, grupo: 'herramienta', motivo: rotulo(nombre), car, herramienta: nombre, valor, comp,
});
/** La misma herramienta con otra característica: la que pida el Máster para lo que está haciendo. */
export const conCaracteristica = (h: Hoja, f: FilaTirada, car: Caracteristica): FilaTirada => (f.herramienta ? filaHerramienta(pruebaHerramienta(h, f.herramienta, car)) : f);

/** Todo lo que puede tirar, en orden. `conLaVista`: a pleno sol, la Percepción de quien es sensible va con desventaja. */
export function tiradasDeHoja(e: Estado, p: Personaje, h: Hoja = hoja(e, p), conLaVista = true): FilaTirada[] {
  const sol = conLaVista ? percepcionAlSol(e, p.id) : null;
  return [
    { clave: 'iniciativa', grupo: 'iniciativa', motivo: 'Iniciativa', car: 'des', valor: h.iniciativa, comp: 0 },
    ...CARACTERISTICAS.map(([k, , n]): FilaTirada => ({ clave: `prueba:${k}`, grupo: 'prueba', motivo: `Prueba de ${n}`, car: k, valor: h.pruebas[k], comp: 0 })),
    ...CARACTERISTICAS.map(([k, , n]): FilaTirada => ({ clave: `salvacion:${k}`, grupo: 'salvacion', motivo: `Salvación de ${n}`, car: k, valor: h.salvaciones[k], comp: h.salvaciones[k].competente ? 1 : 0 })),
    ...HABILIDADES.map(([k, n, c]): FilaTirada => ({
      clave: `habilidad:${k}`, grupo: 'habilidad', motivo: n, car: c, habilidad: k,
      valor: k === 'percepcion' ? conSol(h.habilidades[k], sol) : h.habilidades[k],
      comp: h.habilidades[k].pericia ? 2 : h.habilidades[k].competente ? 1 : 0,
    })),
    ...pruebasHerramienta(h).map(filaHerramienta),
  ];
}

export type OrdenHabilidades = 'nombre' | 'caracteristica' | 'mejores';
export const ORDENES_HABILIDADES: { id: OrdenHabilidades; texto: string }[] = [
  { id: 'nombre', texto: 'A–Z' }, { id: 'caracteristica', texto: 'Característica' }, { id: 'mejores', texto: 'Mejores' },
];

export function ordenarHabilidades(l: FilaTirada[], orden: OrdenHabilidades): FilaTirada[] {
  const nombre = (a: FilaTirada, b: FilaTirada) => a.motivo.localeCompare(b.motivo, 'es');
  const pos = (c: Caracteristica) => CARACTERISTICAS.findIndex(([k]) => k === c);
  return [...l].sort((a, b) => (orden === 'caracteristica' ? pos(a.car) - pos(b.car) : orden === 'mejores' ? b.valor.total - a.valor.total : 0) || nombre(a, b));
}

/** Lo que elige quien tira, además de lo que ya traiga la hoja. */
export type EleccionModo = Modo | 'normal';
const ELEGIDA = 'elegida al tirar';

/**
 * El bono con la ventaja o la desventaja elegida, junto a las que ya tiene: si hay de las dos, se anulan [2014 y 2024], y
 * por muchas que haya de un lado, sigue siendo un solo dado de más. «Normal» deja lo que diga la hoja.
 */
export function conEleccion(v: Valor, modo: EleccionModo): Valor {
  if (modo === 'ventaja') return { ...v, vent: [...(v.vent ?? []), ELEGIDA] };
  if (modo === 'desventaja') return { ...v, desv: [...(v.desv ?? []), ELEGIDA] };
  return v;
}

export interface AvisoComun { tipo: 'vent' | 'desv'; texto: string }

/**
 * Lo que da ventaja o desventaja a todas las pruebas o a todas las salvaciones (Agotamiento, una condición, la armadura…):
 * se avisa una vez arriba, con las causas que hacen lo mismo en la misma frase.
 */
export function avisosComunes(filas: FilaTirada[]): AvisoComun[] {
  const comunes = (g: FilaTirada['grupo'], k: 'vent' | 'desv') => {
    const [una, ...resto] = filas.filter((f) => f.grupo === g);
    return [...new Set(una?.valor[k] ?? [])].filter((x) => resto.every((f) => f.valor[k]?.includes(x)));
  };
  return (['desv', 'vent'] as const).flatMap((tipo) => {
    const pruebas = comunes('prueba', tipo), salvaciones = comunes('salvacion', tipo);
    const con = tipo === 'desv' ? 'desventaja' : 'ventaja';
    return ([
      ['las pruebas y las salvaciones', pruebas.filter((x) => salvaciones.includes(x))],
      ['las pruebas', pruebas.filter((x) => !salvaciones.includes(x))],
      ['las salvaciones', salvaciones.filter((x) => !pruebas.includes(x))],
    ] as const).filter(([, causas]) => causas.length)
      .map(([que, causas]) => ({ tipo, texto: `${causas.join(', ')}: ${que} ya van con ${con}.` }));
  });
}

/** La tirada lista para lanzar. `rol`: quien pulsa; si es el Máster, consta en la tarjeta y sigue su regla de mesa. */
export function prepararTiradaDeHoja(e: Estado, p: Personaje, fila: FilaTirada, modo: EleccionModo = 'normal', rol?: Rol | null, generar: (caras: number) => number = azar): Tirada {
  const porMaster = rol?.tipo === 'dm';
  return crearTirada({
    quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p),
    ...tiradaDeValor(conEleccion(fila.valor, modo), fila.herramienta ? `${fila.motivo} (${ABREV_CAR[fila.car]})` : fila.motivo, { salvacion: fila.grupo === 'salvacion' }),
    // Un 20 o un 1 natural solo son especiales al atacar y en las salvaciones de muerte [2014 y 2024]
    sinCritico: true,
    ...(porMaster ? { por: 'dm' as const } : {}),
    ...(porMaster && reglasMesaDe(e).tiradasMaster === 'ocultas' ? { privada: true } : {}),
  }, generar);
}

/** Por qué no puede abrir la hoja de ese personaje en el tablero (null si puede): cada uno la suya; el Máster, todas. */
export function motivoAbrirHoja(e: Estado, rol: Rol | null, personajeId: string): string | null {
  if (!e.personajes.some((p) => p.id === personajeId)) return 'Ese personaje ya no está';
  if (!rol) return 'Elige quién eres para abrir tu hoja';
  if (rol.tipo === 'dm' || (rol.tipo === 'jugador' && rol.personajeId === personajeId)) return null;
  return rol.tipo === 'espectador' ? 'Modo espectador: las hojas no se abren' : 'En el tablero solo puedes abrir tu hoja';
}
