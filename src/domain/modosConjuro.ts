// Conjuros que se lanzan de una forma u otra a elección de quien lanza (Agrandar o Reducir, Ceguera o Sordera, las
// maldiciones de Imponer maldición…). Cada forma (ModoConjuro) trae sus propios datos, que sustituyen a los del
// conjuro: el diálogo de lanzar enseña una carta por forma y, al elegirla, todo lo demás (lo que hace, a quién va, la
// salvación, el efecto) ya es el de esa forma. Lo que no cambia se queda como en el conjuro.

import { HABILIDADES } from './catalogo';
import { conTransformacion } from './transformaciones';
import type { Caracteristica, HabilidadPj, ModificadorEscalado, ModoConjuro, EfectoConjuro } from './tipos';

const DIA = 86400;
const efecto = (nombre: string, segundos: number, modificadores: ModificadorEscalado[], mas: Partial<EfectoConjuro> = {}): EfectoConjuro => ({ nombre, duracion: { tipo: 'tiempo', segundos }, modificadores, ...mas });
const nota = (texto: string): ModificadorEscalado => ({ objetivo: 'nota', texto });
const enHabilidad = (nombre: string, objetivo: 'compHab' | 'pericia'): ModoConjuro[] => HABILIDADES.map(([id, hab]) => ({
  nombre: hab, conjuro: { efecto: { nombre: `${nombre}: ${hab}`, duracion: { tipo: 'tiempo', segundos: 3600 }, modificadores: [{ objetivo, texto: id }] } },
}));
const disfraz = (nombre: string, texto: string, inmune: string[], condicion: string): ModoConjuro => ({ nombre, texto, conjuro: { efecto: {
  nombre: "Tasha's Otherworldly Guise", duracion: { tipo: 'tiempo', segundos: 60 },
  modificadores: [
    { objetivo: 'ca', valor: 2 }, { objetivo: 'vel:volar', valor: 40, fijar: true },
    ...inmune.map((t) => ({ objetivo: 'inmunidad' as const, texto: t })), { objetivo: 'inmuneCondicion', texto: condicion },
  ],
} } });
const VIAJE: ModoConjuro[] = [
  { nombre: 'Viajar', texto: 'Tú y hasta ocho criaturas que quieran, cogidas de la mano, a otro plano', tiradas: [], conjuro: { tipo: 'utilidad', objetivos: { tipo: 'aliado', base: 9 }, pendiente: 'El Máster os lleva al otro plano' } },
  { nombre: 'Desterrar', texto: 'Ataque de conjuro a quien toques: si le das y falla CAR, acaba en otro plano', conjuro: { pendiente: undefined } },
];
/** Formas que no trae el compendio: valen también para los conjuros aprendidos antes. */
const FORMAS: Record<string, ModoConjuro[]> = {
  // Cada rito, una sola vez por criatura
  ceremony: [
    { nombre: 'Mayoría de edad', texto: '1d4 a sus pruebas de característica durante 24 horas', conjuro: { tipo: 'mejora', pendiente: undefined, efecto: efecto('Ceremony: mayoría de edad', DIA, [{ objetivo: 'pruebas:todas', dado: '1d4' }]) } },
    { nombre: 'Dedicación', texto: '1d4 a sus salvaciones durante 24 horas', conjuro: { tipo: 'mejora', pendiente: undefined, efecto: efecto('Ceremony: dedicación', DIA, [{ objetivo: 'salv:todas', dado: '1d4' }]) } },
    { nombre: 'Boda', texto: '+2 a la CA de los dos durante 7 días, a 30 pies uno del otro', conjuro: { tipo: 'mejora', objetivos: { tipo: 'aliado', base: 2 }, pendiente: undefined, efecto: efecto('Ceremony: boda', 7 * DIA, [{ objetivo: 'ca', valor: 2 }, nota('Solo mientras estén a 30 pies uno del otro')]) } },
    { nombre: 'Expiación', texto: 'Con Perspicacia CD 20, recupera su alineamiento', conjuro: { pendiente: 'Tira Sabiduría (Perspicacia) CD 20' } },
    { nombre: 'Agua bendita', texto: 'Un vial de agua pasa a ser agua bendita', conjuro: { objetivos: { tipo: 'yo', base: 1 }, pendiente: 'Añade el vial de agua bendita al inventario' } },
    { nombre: 'Rito fúnebre', texto: 'El cadáver no puede volver como muerto viviente en 7 días', conjuro: { objetivos: { tipo: 'punto', base: 1 }, pendiente: undefined } },
  ],
  'bones of the earth': [
    { nombre: 'Al aire libre', texto: 'Quien falle sube 30 pies' },
    { nombre: 'Contra un techo', texto: 'Quien falle recibe 6d6 y queda apresado', tiradas: [{ tipo: 'dano', formula: '6d6', etiqueta: 'contundente' }] },
  ],
  'arcane vigor': [
    { nombre: 'Un dado', texto: 'Gastas un dado de golpe', conjuro: { gastaDados: 1, pendiente: undefined } },
    { nombre: 'Todos los que puedas', texto: 'Dos dados de golpe, y uno más por nivel de espacio', conjuro: { gastaDados: 'todos', pendiente: undefined } },
  ],
  imprisonment: [
    { nombre: 'Entierro', texto: 'Bajo tierra, en una esfera de fuerza' }, { nombre: 'Cadenas', texto: 'Apresado donde está, sin moverse' }, { nombre: 'Prisión oculta', texto: 'En un semiplano: un laberinto, una jaula, una torre…' },
    { nombre: 'Gema', texto: 'Reducido a 1 pulgada, dentro de una gema' }, { nombre: 'Sueño', texto: 'Inconsciente, sin que nada lo despierte' },
  ],
  'antipathy/sympathy': [{ nombre: 'Antipatía', texto: 'Las criaturas elegidas huyen asustadas' }, { nombre: 'Simpatía', texto: 'Las criaturas elegidas se sienten atraídas' }],
  'borrowed knowledge': enHabilidad('Borrowed Knowledge', 'compHab'),
  'skill empowerment': enHabilidad('Skill Empowerment', 'pericia'),
  "tasha's otherworldly guise": [
    disfraz('Planos Inferiores', 'Inmune a fuego y veneno, y a estar envenenado', ['fuego', 'veneno'], 'envenenado'),
    disfraz('Planos Superiores', 'Inmune a radiante y necrótico, y a estar hechizado', ['radiante', 'necrótico'], 'hechizado'),
  ],
};
const MEJORAS: [Caracteristica, string, string?][] = [['fue', 'Fuerza', 'puede cargar el doble'], ['des', 'Destreza', 'no le hace daño caer 20 pies o menos'], ['con', 'Constitución', '2d6 PV temporales'], ['int', 'Inteligencia'], ['sab', 'Sabiduría'], ['car', 'Carisma']];
const ORDENES: ModoConjuro[] = [
  { nombre: 'Acércate', texto: 'Viene hacia ti por el camino más corto' }, { nombre: 'Suelta', texto: 'Suelta lo que lleve en las manos' }, { nombre: 'Huye', texto: 'Se aleja de ti todo lo que pueda' },
  { nombre: 'De rodillas', texto: 'Cae derribado y acaba su turno' }, { nombre: 'Quieto', texto: 'Ni se mueve ni hace nada' },
];
const GLIFOS: ModoConjuro[] = [
  { nombre: 'Muerte', texto: '10d10 necrótico; la mitad si supera CON' }, { nombre: 'Discordia', texto: 'Desventaja en ataques y pruebas, 1 minuto' }, { nombre: 'Miedo', texto: 'Asustado 1 minuto' },
  { nombre: 'Desesperanza', texto: 'No puede atacar a nadie, 1 minuto' }, { nombre: 'Locura', texto: 'Sin acciones, 1 minuto' }, { nombre: 'Dolor', texto: 'Incapacitado 1 minuto' },
  { nombre: 'Sueño', texto: 'Inconsciente 10 minutos' }, { nombre: 'Aturdimiento', texto: 'Aturdido 1 minuto' },
];
/** Las formas que cambian con la edición: se reconoce por su texto, que es lo que lleva el conjuro guardado en la ficha. */
const SEGUN_TEXTO: Record<string, (texto: string) => ModoConjuro[] | undefined> = {
  // «You can use this spell to banish an unwilling creature to another plane»: solo en 2014
  'plane shift': (t) => (/banish an unwilling creature/i.test(t) ? VIAJE : undefined),
  // En 2014 caben otras órdenes, a juicio del Máster; en 2024 solo las cinco
  command: (t) => [...ORDENES, ...(/might issue a command other/i.test(t) ? [{ nombre: 'Otra', texto: 'Otra palabra: el Máster decide qué hace' }] : [])],
  // En 2024 no están la desesperanza ni la locura
  symbol: (t) => (/hopelessness\./i.test(t) ? GLIFOS : GLIFOS.filter((x) => x.nombre !== 'Desesperanza' && x.nombre !== 'Locura')),
  // En 2014, tres de ellas dan algo más que la ventaja; en 2024 no hay Constitución
  'enhance ability': (t) => {
    const de2014 = /bear's endurance/i.test(t);
    return MEJORAS.filter(([k]) => de2014 || k !== 'con').map(([k, nombre, mas]) => ({
      nombre, texto: `Ventaja en pruebas de ${nombre}${de2014 && mas ? `; ${mas}` : ''}`,
      conjuro: { elige: undefined, pendiente: undefined, efecto: efecto(`Enhance Ability: ${nombre}`, 3600, [
        { objetivo: 'ventaja', texto: `pruebas de ${nombre}`, aplicaA: [`prueba:${k}`, ...HABILIDADES.filter(([, , car]) => car === k).map(([hab]) => `hab:${hab}` as const), ...(k === 'des' ? ['iniciativa' as const] : [])] },
        ...(de2014 && mas && k !== 'con' ? [nota(`${mas[0].toUpperCase()}${mas.slice(1)}`)] : []),
      ], de2014 && k === 'con' ? { pvTemporales: { formula: '2d6' } } : {}) },
    }));
  },
};
/** Alter Self: el compendio lo cuenta en notas; aquí, lo que la hoja puede sumar. Del dado del golpe desarmado se encarga desarmado.ts. */
const ALTERAR: Record<string, (de2014: boolean) => ModificadorEscalado[]> = {
  'Adaptación acuática': () => [{ objetivo: 'vel:nadar', texto: 'caminar' }, nota('Respira bajo el agua')],
  // [2014] «you have a +1 bonus to the attack and damage rolls you make using it»
  'Armas naturales': (de2014) => (de2014 ? [nota('Golpe desarmado mágico de 1d6 de {elegido}'), { objetivo: 'ataque:desarmado', valor: 1 }, { objetivo: 'dano:desarmado', valor: 1 }] : [nota('Golpe desarmado de 1d6 de {elegido} con tu característica de lanzamiento')]),
};
function alterado(h: HabilidadPj): HabilidadPj {
  const de2014 = /\+1 bonus to the attack/i.test(h.descripcion ?? '');
  return { ...h, conjuro: { ...h.conjuro!, modos: h.conjuro!.modos!.map((m) => {
    const mods = m.conjuro?.efecto && ALTERAR[m.nombre]?.(de2014);
    return mods ? { ...m, conjuro: { ...m.conjuro, efecto: { ...m.conjuro!.efecto!, modificadores: mods } } } : m;
  }) } };
}
/** Enlarge/Reduce: «the target's attacks with them deal 1d4 less damage»; el compendio lo cuenta en una nota. */
const reducido = (h: HabilidadPj): HabilidadPj => ({ ...h, conjuro: { ...h.conjuro!, modos: h.conjuro!.modos!.map((m) => {
  const ef = m.nombre === 'Reducir' ? m.conjuro?.efecto : undefined;
  return ef ? { ...m, conjuro: { ...m.conjuro, efecto: { ...ef, modificadores: [...ef.modificadores.filter((x) => x.objetivo !== 'nota' && !x.dado), { objetivo: 'dano:cac', dado: '-1d4' }, { objetivo: 'dano:dist', dado: '-1d4' }] } } } : m;
}) } });
const CAMBIADOS: Record<string, (h: HabilidadPj) => HabilidadPj> = { 'alter self': alterado, 'enlarge/reduce': reducido };
const conFormas = (h0: HabilidadPj): HabilidadPj => {
  const h = conTransformacion(h0), clave = h.nombre.trim().toLowerCase();
  const modos = h.conjuro && !h.conjuro.modos ? FORMAS[clave] ?? SEGUN_TEXTO[clave]?.(h.descripcion ?? '') : undefined;
  if (!modos) return h.conjuro?.modos && CAMBIADOS[clave] ? CAMBIADOS[clave](h) : h;
  const conjuro = { ...h.conjuro!, modos };
  // Si cada forma dice lo suyo (o nada), lo que quedaba a mano sobra ya antes de elegir
  if (modos.every((m) => m.conjuro && 'pendiente' in m.conjuro)) delete conjuro.pendiente;
  return { ...h, conjuro };
};

/** Las formas de lanzarlo, si tiene. */
export const modosDe = (h: HabilidadPj): ModoConjuro[] => conFormas(h).conjuro?.modos ?? [];

/**
 * El conjuro tal como se lanza con esa forma: sin `modos` (ya está elegido) y con lo suyo encima. Si la forma no es una
 * de las suyas, el conjuro tal cual (y `motivoNoLanzar` pedirá elegir).
 */
export function conModo(h0: HabilidadPj, nombre: string | undefined): HabilidadPj {
  // Polimorfar y los suyos: con lo que la app sabe hacer por ellos (transformaciones.ts)
  const h = conFormas(h0);
  const m = nombre ? modosDe(h).find((x) => x.nombre === nombre) : undefined;
  if (!m || !h.conjuro) return h;
  const { modos: _, ...base } = h.conjuro;
  const conjuro = { ...base, ...m.conjuro };
  // Lo que la forma quita a propósito (un efecto que solo tiene la otra)
  for (const k of Object.keys(m.conjuro ?? {}) as (keyof typeof conjuro)[]) if (conjuro[k] === undefined) delete conjuro[k];
  const r: HabilidadPj = { ...h, conjuro };
  if (m.tiradas) { if (m.tiradas.length) r.tiradas = m.tiradas; else delete r.tiradas; }
  if (m.salvacion === null) delete r.salvacion; else if (m.salvacion) r.salvacion = m.salvacion;
  if (m.tiradas || m.salvacion !== undefined) {
    // Una salvación no lleva tirada de ataque (validarHabilidad)
    if (r.salvacion && r.tiradas) { r.tiradas = r.tiradas.filter((t) => t.tipo !== 'ataque'); if (!r.tiradas.length) delete r.tiradas; }
    r.mecanica = r.salvacion ? 'salvacion' : r.tiradas?.length ? 'tirada' : 'texto';
  }
  // El efecto de la forma lleva su nombre para que se vea cuál es («Enlarge/Reduce: Reducir»)
  if (m.conjuro?.efecto) conjuro.efecto = { ...m.conjuro.efecto, nombre: m.conjuro.efecto.nombre || `${h.nombre}: ${m.nombre}` };
  return r;
}
