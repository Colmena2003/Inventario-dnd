// El equipo oficial que se tira o se le pone a otro: el ácido, el fuego de alquimista, el agua bendita, el aceite, la red, la
// bomba y los venenos. Se lanza como un conjuro (se apunta en el mapa, con su ataque o su salvación) y gasta una unidad. Va por su
// nombre en inglés y su edición, así que vale para lo que ya está en las mochilas; si alguien le ha puesto a mano lo que hace,
// manda lo suyo. Lo que se bebe o se aplica uno mismo está en pociones.ts. Puro.

import type { Edicion } from './ediciones';
import type { Deja, ReglaConjuro } from './efectosConjuro';
import { hoja } from './hoja';
import type { DatosConjuro, Estado, HabilidadPj, Objeto, Personaje, SalvacionHab, TiradaHab } from './tipos';
import { conSigno } from './reglas';

interface Consumible {
  coste: string;
  texto: string;
  /** Se tira un ataque con arma improvisada: Destreza, sin competencia (2014). */
  ataque?: true;
  dano?: [formula: string, tipo: string];
  /** La CD fija; con «des», 8 + Destreza + competencia de quien lo tira (2024). */
  salva?: { car: 'des' | 'con'; cd: number | 'des'; mitad?: true };
  conjuro: Partial<DatosConjuro>;
  regla?: ReglaConjuro;
  /** Cuántas veces sirve cada unidad (el Healer's Kit: 10). */
  usos?: number;
}

const UNO: DatosConjuro['objetivos'] = { tipo: 'enemigo', base: 1 };
const a = (pies: number): Partial<DatosConjuro> => ({ objetivos: UNO, alcancePies: { tipo: 'distancia', pies } });
const HORA = 3600;

/** Se tira a 20 pies: en 2014, un ataque con su acción; en 2024, en lugar de uno de sus ataques, y el objetivo salva Destreza. */
const lanzado = (texto: string, dado: Partial<Record<Edicion, Consumible['dano']>>, falla: Partial<Record<Edicion, Deja>> = {}, pies = 20): Partial<Record<Edicion, Consumible>> => ({
  2014: { coste: 'Acción', texto, ataque: true, conjuro: a(pies), ...(dado[2014] ? { dano: dado[2014] } : {}), ...(falla[2014] ? { regla: { impacta: [falla[2014]], queda: null } } : {}) },
  2024: { coste: 'Un ataque', texto, salva: { car: 'des', cd: 'des' }, conjuro: a(pies), ...(dado[2024] ? { dano: dado[2024] } : {}), ...(falla[2024] ? { regla: { falla: falla[2024], queda: null } } : {}) },
});

/** Un veneno: quien queda expuesto salva Constitución. No gasta acción: el arma ya iba untada, o ya se lo ha tragado. */
const veneno = (cd: number, dano: string | null, falla: Deja | null, como: string, mitad?: true): Consumible => ({
  coste: '', texto: `${como}. Úsalo cuando la criatura quede expuesta`, salva: { car: 'con', cd, ...(mitad ? { mitad } : {}) }, ...(dano ? { dano: [dano, 'veneno'] } : {}), conjuro: { objetivos: UNO }, regla: { ...(falla ? { falla } : {}), queda: null },
});
const HERIDA = 'De herida: unta un arma o munición', INGERIDO = 'De ingestión', INHALADO = 'Inhalado', CONTACTO = 'De contacto: unta un objeto o un arma';
const DESPIERTA = 'Deja de estar inconsciente si recibe daño o alguien gasta su acción en despertarle';
const dormido = (horas: number): Deja => ({ condiciones: ['Envenenado', 'Inconsciente'], dura: horas * HORA, nota: DESPIERTA });
const PALIDA = veneno(16, '1d6', { condiciones: ['Envenenado'], dura: 'siempre', nota: 'Repite cada 24 horas: 1d6 si falla. Ese daño no se cura hasta superar siete' }, INGERIDO);
const DROW = veneno(13, null, { condiciones: ['Envenenado'], dura: HORA, nota: `Si falla por 5 o más, además queda inconsciente. ${DESPIERTA}` }, HERIDA);

/** Se deja en el suelo y le pasa a quien entre: salva Destreza. Se queda hasta que alguien lo recoja. */
const enSuelo = (texto: string, lado: number, cd: number, falla: Deja, alcance: { tipo: 'distancia'; pies: number }, dano?: string): Consumible => ({
  coste: 'Acción', texto, salva: { car: 'des', cd }, ...(dano ? { dano: [dano, 'perforante'] } : {}),
  conjuro: { objetivos: { tipo: 'punto', base: 1 }, duracion: { tipo: 'indefinida' }, alcancePies: { ...alcance, area: { forma: 'cuadrado', pies: lado } } },
  regla: { falla, soloAlEntrar: true, queda: null },
});
const abrojos = (falla: Deja, mas = '') => enSuelo(`Cubren 5 pies de lado: quien entra se los clava${mas}`, 5, 15, falla, { tipo: 'distancia', pies: 5 }, '1');
const bolas = (mas: string, alcance: { tipo: 'distancia'; pies: number }) => enSuelo(`Cubren 10 pies de lado: quien entra puede caer derribado${mas}`, 10, 10, { condiciones: ['Derribado'], suelta: true }, alcance);

const CUBIERTO: Deja = { dura: 60, nota: 'Cubierto de aceite: el próximo daño de fuego le hace 5 más' };
type Entrada = Consumible | Partial<Record<Edicion, Consumible>>;

const TABLA: Record<string, Entrada> = {
  acid: lanzado('Ácido a una criatura u objeto', { 2014: ['2d6', 'ácido'], 2024: ['2d6', 'ácido'] }),
  "alchemist's fire": lanzado('Arde: 1d4 de fuego al empezar cada uno de sus turnos', { 2024: ['1d4', 'fuego'] }, {
    2014: { dura: 'siempre', porTurno: { momento: 'inicio', formula: '1d4', tipoDano: 'fuego' }, descubre: ['des'], zafarCd: 10, nota: 'Arde: se apaga con su acción y una prueba de Destreza CD 10' },
    2024: { dura: 'siempre', porTurno: { momento: 'inicio', formula: '1d4', tipoDano: 'fuego' }, nota: 'Arde: se apaga si gasta su acción en tirarse al suelo y rodar' },
  }),
  'holy water': lanzado('Solo daña a infernales y muertos vivientes', { 2014: ['2d6', 'radiante'], 2024: ['2d8', 'radiante'] }),
  oil: lanzado('Lo cubre de aceite durante 1 minuto', {}, { 2014: CUBIERTO, 2024: CUBIERTO }),
  // En 2014 la red es un arma y se ataca con ella
  net: { 2024: { ...lanzado('Atrapa a una criatura Grande o más pequeña', {}, { 2024: { condiciones: ['Apresado'], dura: 'siempre', zafar: ['atletismo'], zafarCd: 10, nota: 'La red se rompe con 5 de daño (CA 10)' } }, 15)[2024]! } },
  bomb: { 2024: { coste: 'Acción', texto: 'Explota a 5 pies del punto que elijas', dano: ['3d6', 'fuego'], salva: { car: 'des', cd: 12, mitad: true }, conjuro: { objetivos: { tipo: 'punto', base: 1 }, alcancePies: { tipo: 'distancia', pies: 60, area: { forma: 'radio', pies: 5 } } } } },
  "healer's kit": { coste: 'Acción', texto: 'Estabiliza a quien esté a 0 PV, sin tirada. Sirve diez veces', conjuro: { tipo: 'curacion', estabiliza: true, objetivos: { tipo: 'aliado', base: 1 }, alcancePies: { tipo: 'toque' } }, usos: 10 },
  // Lo que se deja en el suelo: el área se queda en el mapa y su menú tira por quien entra
  caltrops: abrojos({ mods: [{ objetivo: 'velocidadCero', valor: 1 }], dura: 'inicio-suyo' }),
  'caltrops (bag of 20)': abrojos({ mods: [{ objetivo: 'velocidad', valor: -10 }], dura: 'siempre', nota: 'Deja de moverse. La velocidad vuelve al recuperar 1 PV o más' }, '. A mitad de velocidad no hace falta salvar'),
  'ball bearings': bolas('', { tipo: 'distancia', pies: 10 }),
  'ball bearings (bag of 1,000)': bolas('. A mitad de velocidad no hace falta salvar', { tipo: 'distancia', pies: 10 }),
  'hunting trap': enSuelo('La trampa se cierra sobre quien la pise', 5, 13, { mods: [{ objetivo: 'velocidadCero', valor: 1 }], dura: 'siempre', descubre: ['atletismo'], zafarCd: 13, nota: 'En la trampa: la cadena le deja moverse unos 3 pies. Se suelta con su acción; si falla, 1 de daño perforante' }, { tipo: 'distancia', pies: 5 }, '1d4'),
  // Venenos
  "assassin's blood": veneno(10, '1d12', { condiciones: ['Envenenado'], dura: 24 * HORA }, INGERIDO, true),
  'burnt othur fumes': veneno(13, '3d6', { dura: 'siempre', nota: 'Repite al empezar cada turno: 1d6 de veneno si falla; con tres éxitos se acaba' }, INHALADO),
  'carrion crawler mucus': veneno(13, null, { condiciones: ['Envenenado', 'Paralizado'], dura: 60, repite: { cuando: 'fin' } }, CONTACTO),
  'drow poison': DROW,
  "lolth's sting": DROW,
  'essence of ether': veneno(15, null, dormido(8), INHALADO),
  malice: veneno(15, null, { condiciones: ['Envenenado', 'Cegado'], dura: HORA }, INHALADO),
  'midnight tears': veneno(17, '9d6', null, 'De ingestión: hace efecto a medianoche', true),
  'oil of taggit': veneno(13, null, dormido(24), CONTACTO),
  'pale tincture': PALIDA,
  'purple worm poison': { 2014: veneno(19, '12d6', null, HERIDA, true), 2024: veneno(21, '10d6', null, HERIDA, true) },
  'serpent venom': veneno(11, '3d6', null, HERIDA, true),
  torpor: {
    2014: veneno(15, null, { condiciones: ['Envenenado', 'Incapacitado'], dura: 'siempre', nota: 'Dura 4d6 horas' }, INGERIDO),
    2024: veneno(15, null, { condiciones: ['Envenenado'], mods: [{ objetivo: 'velocidadMitad', valor: 1 }], dura: 'siempre', nota: 'Dura 4d6 horas' }, INGERIDO),
  },
  'truth serum': veneno(11, null, { condiciones: ['Envenenado'], dura: HORA, nota: 'No puede mentir a sabiendas' }, INGERIDO),
  'wyvern poison': { 2014: veneno(15, '7d6', null, HERIDA, true), 2024: veneno(14, '7d6', null, HERIDA, true) },
};

/** «Acid (vial)» y «Holy Water (flask)» son los mismos que en 2024. */
const clave = (s: string) => s.replace(/\s*\((?:vial|flask)\)$/i, '').trim().toLowerCase().replace(/[’`]/g, "'");
const de = (nombre: string, ed: Edicion): Consumible | null => {
  const n = clave(nombre), x = Object.hasOwn(TABLA, n) ? TABLA[n] : null;
  return !x ? null : '2014' in x || '2024' in x ? (x as Partial<Record<Edicion, Consumible>>)[ed] ?? null : (x as Consumible);
};

/** Lo que deja en quien falla o recibe el golpe, como un conjuro (efectosConjuro.ts). */
export const reglaConsumible = (nombre: string, ed: Edicion): ReglaConjuro | null => de(nombre, ed)?.regla ?? null;

/** Se usa contra otro desde la barra. */
export const seLanza = (o: Pick<Objeto, 'nombre' | 'edicion' | 'habilidades' | 'alUsar' | 'tiradaUso'>, ed: Edicion): boolean => !o.habilidades?.length && !o.alUsar && !o.tiradaUso && !!de(o.nombre, o.edicion ?? ed);

/** Lo que hace, en una línea para su ficha; vacío si no es de estos. */
export function lineasConsumible(o: Partial<Pick<Objeto, 'nombre' | 'edicion' | 'habilidades' | 'alUsar' | 'tiradaUso'>>, ed: Edicion = '2014'): string[] {
  const x = o.nombre && seLanza({ ...o, nombre: o.nombre }, ed) ? de(o.nombre, o.edicion ?? ed) : null;
  if (!x) return [];
  const cd = x.salva && `salvación de ${x.salva.car === 'des' ? 'Destreza' : 'Constitución'} CD ${x.salva.cd === 'des' ? '8 + tu Destreza + tu competencia' : x.salva.cd}`;
  return [[x.texto, x.ataque ? 'ataque a distancia (arma improvisada)' : cd, x.dano && `${x.dano[0]} de ${x.dano[1]}${x.salva?.mitad ? ' (mitad si la supera)' : ''}`].filter(Boolean).join(' · ')];
}

/** Cuántas veces sirve cada unidad de ese objeto (1 si se gasta entera). */
export const usosPorUnidad = (o: Pick<Objeto, 'nombre' | 'edicion'>): number => de(o.nombre, o.edicion ?? '2014')?.usos ?? 1;

/** Las veces que se puede usar todavía, contando todas las unidades y lo gastado de la que está abierta. */
export const usosQueQuedan = (o: Pick<Objeto, 'nombre' | 'edicion' | 'cantidad' | 'cargas'>): number => {
  const n = usosPorUnidad(o);
  return n === 1 ? o.cantidad : (o.cantidad - 1) * n + Math.min(n, o.cargas ?? n);
};

const ID = /^objh:(.+):lanzar$/;
export const idConsumible = (objetoId: string) => `objh:${objetoId}:lanzar`;
/** De qué objeto es ese botón, o null. */
export const deIdConsumible = (id: string): string | null => ID.exec(id)?.[1] ?? null;

/** El objeto como algo que se lanza, con la CD y el ataque de quien lo lleva. */
export function consumible(e: Pick<Estado, 'objetos'>, p: Personaje, id: string, edicion: Edicion): HabilidadPj | undefined {
  const oid = deIdConsumible(id), o = oid ? e.objetos.find((x) => x.id === oid) : undefined;
  if (!o || o.propietario.tipo !== 'personaje' || o.propietario.id !== p.id || !seLanza(o, edicion)) return undefined;
  const x = de(o.nombre, o.edicion ?? edicion)!, h = hoja(e as Estado, p);
  const bruto = p.habilidades?.some((y) => /^(tavern brawler|pendenciero de taberna)$/i.test(y.nombre)) ? h.competencia.total : 0;
  const tiradas: TiradaHab[] = [
    ...(x.ataque ? [{ tipo: 'ataque' as const, formula: `1d20${conSigno(h.mod.des + bruto).replace('−', '-')}` }] : []),
    ...(x.dano ? [{ tipo: 'dano' as const, formula: x.dano[0], etiqueta: x.dano[1] }] : []),
  ];
  const salvacion: SalvacionHab | undefined = x.salva && { car: x.salva.car, cd: x.salva.cd === 'des' ? 8 + h.mod.des + h.competencia.total : x.salva.cd, exito: x.salva.mitad ? 'mitad de daño' : 'no le afecta' };
  return {
    id, nombre: o.nombre.replace(/\s*\((?:vial|flask)\)$/i, ''), tipo: 'conjuro', coste: x.coste, descripcion: x.texto, mecanica: x.ataque ? 'tirada' : 'salvacion', origen: `objeto:${o.id}`, fuente: { tipo: 'objeto', nombre: o.nombre },
    ...(o.imagenUrl ? { iconoUrl: o.imagenUrl } : {}), ...(tiradas.length ? { tiradas } : {}), ...(salvacion ? { salvacion } : {}), usos: usosQueQuedan(o), usosMax: o.cantidad * (x.usos ?? 1),
    conjuro: { nivel: 0, escuela: '', tipo: x.dano ? 'dano' : 'control', innato: true, equipo: true, ...x.conjuro } as DatosConjuro,
  };
}
