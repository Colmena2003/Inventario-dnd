// Los compañeros que da un rasgo de clase: el defensor de acero, el cañón arcano, la bestia del explorador, el draco, el
// espíritu de fuego, el tentáculo, el eco… Aquí va qué ficha trae cada rasgo, cómo se paga, cuánto dura, lo que cuesta
// darle la orden y lo que cambian en ella los rasgos de más nivel. Lo demás es lo mismo que en una criatura de conjuro
// (invocaciones.ts): la ficha viaja en el efecto de quien la trae, la ventana del Máster la pone en el mapa y sus acciones
// salen en la barra de su dueño. Las fichas son de src/data/criaturas; las que ningún libro da (cañón, tentáculo y eco),
// abajo, con los números de su rasgo. Leído de clases.json, salvo la activación del cañón de 2024, que el compendio no
// trae (dnd2024.wikidot.com, «Eldritch Cannon», consultado el 2026-12-22).

import { clasesDeRegla } from './reglas';
import { resistenciasDeFamiliar } from './elegirDote';
import { valorDesafio } from './bestiario';
import { fichaInvocada, type DatosLanzamiento, type EntradaCriatura, type FichaCompendio } from './compendioCriaturas';
import { modificacionesDe } from './companeroReanimado';
import { IDS_CONDICION } from './condiciones';
import type { Edicion } from './ediciones';
import type { ContextoRasgo, Parche, Regla } from './efectosRasgo';
import type { Hoja } from './hoja';
import type { OpcionInvocacion } from './invocaciones';
import { alMenos1, conSuma, efecto, nota, tiempo } from './piezasRasgo';
import type { OpcionRasgo } from './rasgosAuto';
import { norm } from './texto';
import type { BotonCompanero, Caracteristica, Duracion, HabilidadCriatura, InvocaDe, Modificador, OrdenCompanero, Personaje } from './tipos';
import { HORA, MINUTO } from './uso';

// ── Las fichas que no están en ningún libro de criaturas ─────────────

const DIEZ = { fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 };
const casera = (clave: string, edicion: Edicion, fuente: string, ficha: Partial<FichaCompendio>, invocacion: Partial<NonNullable<EntradaCriatura['invocacion']>>): EntradaCriatura => ({
  clave, fuente, libro: fuente, edicion, etiquetas: ['compañero'],
  ficha: { actitud: 'no agresiva', edicion, botin: [], caracteristicas: DIEZ, tipo: 'Constructo', tamano: 'Pequeño', habilidades: [], ...ficha } as unknown as FichaCompendio,
  invocacion: { nivelBase: 0, acciones: [], ...invocacion },
});

const LLAMAS: HabilidadCriatura = {
  id: 'llamas', tipo: 'accion', nombre: 'Flamethrower', gasto: 'accion', descripcion: 'Un cono de fuego de 15 pies que sale del cañón. Prende lo inflamable que nadie lleve encima.',
  ataque: { area: 'cono de 15 pies', objetivos: 0, danos: [], salvacion: { car: 'des', alSuperar: 'mitad', danos: [{ cantidad: 2, caras: 8, tipo: 'fuego' }] } },
} as HabilidadCriatura;
const BALISTA: HabilidadCriatura = {
  id: 'balista', tipo: 'accion', nombre: 'Force Ballista', gasto: 'accion', descripcion: 'Ataque de conjuro a distancia desde el cañón, a 120 pies. Si da a una criatura, la aleja hasta 5 pies.',
  ataque: { tirada: { alcance: 'distancia', clase: 'conjuro', car: 'magia', competente: false }, rango: { normal: 120 }, objetivos: 1, danos: [{ cantidad: 2, caras: 8, tipo: 'fuerza' }] },
} as HabilidadCriatura;
const canon = (nombre: string, ed: Edicion, habilidades: HabilidadCriatura[]) => casera(`eldritch cannon${nombre ? ` (${norm(nombre)})` : ''}|${ed === '2014' ? 'tce' : 'efa'}`, ed, ed === '2014' ? 'TCE' : 'EFA', {
  nombre: nombre ? `Eldritch Cannon (${nombre})` : 'Eldritch Cannon', ca: 18, velocidad: '15 pies', inmunidades: 'veneno; psíquico', inmuneCondiciones: [...IDS_CONDICION], habilidades,
}, {
  clase: 'Artífice', car: 'int', ca: { base: 18 }, pv: { base: 0, porNivel: 0, porNivelClase: 5 },
  acciones: [{ id: 'llamas', salvacion: true }, { id: 'balista', ataque: true }],
});

/** Las que dice el propio rasgo. */
export const FICHAS_DE_RASGO: EntradaCriatura[] = [
  // [2014] El tipo de cañón se elige al crearlo; [2024] al activarlo, así que lleva los tres
  canon('Flamethrower', '2014', [LLAMAS]), canon('Force Ballista', '2014', [BALISTA]), canon('Protector', '2014', []), canon('', '2024', [LLAMAS, BALISTA]),
  casera('tentacle of the deeps|tce', '2014', 'TCE', {
    nombre: 'Tentacle of the Deeps', tipo: 'Tentáculo espectral', tamano: 'Mediano', ca: 10, pv: 1, velocidad: '30 pies', inmuneCondiciones: [...IDS_CONDICION],
    notas: 'No es una criatura: no se le puede atacar.',
    habilidades: [{
      id: 'golpe', tipo: 'accion', nombre: 'Tentáculo', gasto: 'accion', descripcion: 'Ataque de conjuro cuerpo a cuerpo a 10 pies del tentáculo. Si da, la velocidad del objetivo baja 10 pies hasta tu próximo turno.',
      ataque: { tirada: { alcance: 'cac', clase: 'conjuro', car: 'magia', competente: false }, alcancePies: 10, objetivos: 1, danos: [{ cantidad: 1, caras: 8, tipo: 'frío' }] },
    } as HabilidadCriatura],
  }, { clase: 'Brujo', acciones: [{ id: 'golpe', ataque: true }] }),
  casera('echo|egw', '2014', 'EGW', {
    nombre: 'Eco', tipo: 'Imagen mágica', tamano: 'Mediano', pv: 1, velocidad: '30 pies', inmuneCondiciones: [...IDS_CONDICION],
    notas: 'Usa las salvaciones de quien lo manifiesta. Se deshace si acaba el turno a más de 30 pies de él.',
  }, { clase: 'Guerrero', ca: { base: 14, pb: true }, pv: { base: 1, porNivel: 0 }, acciones: [] }),
];

// ── Qué trae cada rasgo ──────────────────────────────────────────────

const ADICIONAL: OrdenCompanero = { que: 'adicional' };
/** Con la adicional o, en la acción de Atacar, en vez de uno de sus ataques. */
const ADICIONAL_O_ATAQUE: OrdenCompanero = { que: 'adicional', oAtaque: true };

interface Contexto { p: Personaje; ed: Edicion; nivel: number; pb: number; hj: Hoja; mod: number; cd: number; elegido?: string }
interface Companero {
  vale: (e: EntradaCriatura, x: Contexto) => boolean;
  /** La clase de la que cuenta el nivel, y su característica. */
  clase: RegExp;
  car: Caracteristica;
  /** Lo que se elige al traerlo, además de la ficha (el tipo de daño del draco). */
  elige?: { titulo: string; opciones: string[] };
  /** Lo que cuesta mandarle; sin él, actúa solo en su turno. */
  orden?: (x: Contexto) => OrdenCompanero;
  /** Lo que cambian en su ficha los rasgos de su dueño. */
  ajusta?: (f: FichaCompendio, x: Contexto) => void;
  /** Lo que hace además de sus ataques. */
  botones?: (x: Contexto, e: EntradaCriatura) => BotonCompanero[];
  /** Lo que gana su dueño mientras lo tiene. */
  mods?: (x: Contexto, e: EntradaCriatura) => Modificador[];
  temporales?: (x: Contexto, f: FichaCompendio) => number;
  cuantas?: (x: Contexto) => number;
  /** El nivel del conjuro, si su ficha es la de uno. */
  nivelConjuro?: (x: Contexto) => number;
  /** Sus ataques dejan lo que diga esta regla (efectosConjuro.ts). */
  regla?: string;
  /** La primera orden va con la misma acción que lo trae. */
  primeraIncluida?: true;
  sinAtaques?: true;
  /** Una sola orden vale para todos los suyos de este rasgo. */
  juntos?: true;
}

const clave = (...claves: string[]) => (e: EntradaCriatura) => claves.includes(e.clave);
const deConjuro = (nombre: string) => (e: EntradaCriatura, x: Contexto) => e.invocacion?.conjuro === nombre && e.edicion === x.ed;
const accion = (f: FichaCompendio, id: string) => f.habilidades.find((h) => h.id === id);
/** Un daño más en todos los ataques de la ficha. */
const conDano = (f: FichaCompendio, d: { cantidad?: number; caras?: number; tipo: string; bono?: number }) => {
  for (const h of f.habilidades) if (h.ataque?.tirada) h.ataque = { ...h.ataque, danos: [...h.ataque.danos, d as never] };
};
const cura = (nombre: string, formula: string, descripcion: string, mas: Partial<BotonCompanero> = {}): BotonCompanero => ({
  nombre, descripcion, tiradas: [{ tipo: 'curacion', formula }], conjuro: { tipo: 'curacion', objetivos: { tipo: 'aliado', base: 1 }, alcancePies: { tipo: 'toque', pies: 5 } }, ...mas,
});
const ESENCIAS = ['ácido', 'frío', 'fuego', 'relámpago', 'veneno'];
const TIPO_VESTIGIO: Record<string, string> = { celestial: 'radiante', fiend: 'fuego', undead: 'necrótico' };
const vestigio = (e: EntradaCriatura) => e.clave.match(/^vestige companion \((\w+)\)/)?.[1] ?? '';
export const VESTIGIO = 'Vestige Companion';
/** Qué vestigio tiene en el mapa: la semblanza (nivel 14) depende de él. */
const vestigioDe = (p: Pick<Personaje, 'efectos'>) => p.efectos?.find((x) => x.nombre === VESTIGIO)?.invoca?.clave.match(/\((\w+)\)/)?.[1];

const FAMILIAR = (e: EntradaCriatura) => !!e.etiquetas?.includes('Find Familiar') && valorDesafio(e.ficha.desafio) === 0 && norm(e.ficha.tipo ?? '').startsWith('bestia');

const DEFLECTAR = (x: Contexto): BotonCompanero[] => (x.nivel >= 15 ? [{
  nombre: 'Deflect Attack', descripcion: 'Su reacción: el ataque que ha desviado tiene desventaja y quien lo hizo recibe este daño.', tiradas: [{ tipo: 'dano', formula: conSuma('1d4', x.mod), etiqueta: 'fuerza' }],
  conjuro: { tipo: 'dano', objetivos: { tipo: 'enemigo', base: 1 }, alcancePies: { tipo: 'toque', pies: 5 } }, sinOrden: true,
}] : []);

export const COMPANEROS = {
  canon: {
    vale: (e, x) => e.clave.startsWith('eldritch cannon') && e.edicion === x.ed, clase: /artifice|artificer/, car: 'int', orden: () => ADICIONAL, juntos: true,
    ajusta: (f, x) => {
      if (x.nivel < 9) return;
      for (const h of f.habilidades) for (const d of [...(h.ataque?.danos ?? []), ...(h.ataque?.salvacion?.danos ?? [])]) d.cantidad = 3;
    },
    // [2024] Firepower suma el d8 también a los PV temporales; [2014] «damage rolls», solo al daño
    botones: (x, e) => (/flame|ballista/.test(e.clave) ? [] : [{
      nombre: 'Protector', descripcion: 'El cañón y quienes elijas a 10 pies de él ganan PV temporales.',
      conjuro: { tipo: 'mejora', objetivos: { tipo: 'aliado', base: 20 }, alcancePies: { tipo: 'distancia', pies: 10 }, efecto: { nombre: 'Protector', duracion: { tipo: 'indefinida' }, modificadores: [], pvTemporales: { formula: conSuma(x.nivel >= 9 && x.ed === '2024' ? '2d8' : '1d8', alMenos1(x.mod)) } } },
    }]),
    mods: (x) => (x.nivel >= 15 ? [nota('Tú y tus aliados tenéis media cobertura a 10 pies del cañón')] : []),
  },
  defensor: {
    vale: (e, x) => e.clave === (x.ed === '2014' ? 'steel defender|tce' : 'steel defender|efa'), clase: /artifice|artificer/, car: 'int', orden: () => ADICIONAL,
    ajusta: (f, x) => { if (x.nivel >= 15 && x.ed === '2014') f.ca = (f.ca ?? 10) + 2; },
    botones: (x) => [cura('Repair', conSuma('2d8', x.ed === '2014' ? x.pb : x.mod), 'Se repara a sí mismo, o a un constructo a 5 pies de él.', { usosMax: 3, recarga: 'Descanso largo' }), ...DEFLECTAR(x)],
  },
  homunculo: { vale: clave('homunculus servant|tce'), clase: /artifice|artificer/, car: 'int', orden: () => ADICIONAL },
  reanimado: { vale: clave('reanimated companion|rhw'), clase: /artifice|artificer/, car: 'int', orden: () => ADICIONAL },
  objeto: { vale: clave('dancing item|tce'), clase: /bardo|bard\b/, car: 'car', orden: () => ADICIONAL },
  tentaculo: {
    vale: clave('tentacle of the deeps|tce'), clase: /brujo|warlock/, car: 'car', orden: () => ADICIONAL, primeraIncluida: true, regla: 'Tentacle of the Deeps',
    ajusta: (f, x) => { if (x.nivel >= 10) accion(f, 'golpe')!.ataque!.danos[0].cantidad = 2; },
  },
  vestigio: {
    vale: (e) => !!vestigio(e), clase: /brujo|warlock/, car: 'car', orden: () => ADICIONAL_O_ATAQUE,
    botones: (x, e) => poderDivino(x, vestigio(e)),
    mods: (x, e) => (x.nivel >= 6 ? [{ objetivo: 'resistencia', texto: TIPO_VESTIGIO[vestigio(e)] }, nota('La resistencia vale a 30 pies del vestigio')] : []),
  },
  semblanza: {
    vale: (e, x) => {
      const n = { celestial: 'Summon Celestial', fiend: 'Summon Fiend', undead: 'Summon Undead' }[vestigioDe(x.p) ?? ''];
      return !!n && deConjuro(n)(e, x);
    },
    clase: /brujo|warlock/, car: 'car', orden: () => ADICIONAL_O_ATAQUE, nivelConjuro: (x) => Math.floor(x.nivel / 2),
    // Conserva los PV del vestigio y gana como temporales los de la forma nueva
    temporales: (_x, f) => f.pv ?? 0, ajusta: (f, x) => { f.pv = 4 + 4 * x.nivel; }, botones: (x) => poderDivino(x, vestigioDe(x.p) ?? ''),
    mods: (x) => [{ objetivo: 'resistencia', texto: TIPO_VESTIGIO[vestigioDe(x.p) ?? ''] ?? '' }, nota('Vuelve a su forma si pierde los PV temporales. La resistencia vale a 30 pies del vestigio')],
  },
  // [5e] El familiar no puede atacar
  familiar: { vale: FAMILIAR, sinAtaques: true, clase: /druida|druid/, car: 'sab', ajusta: (f) => { f.tipo = 'Feérico'; } },
  zombi: { vale: clave('zombie|mm'), clase: /druida|druid/, car: 'sab', ajusta: (f) => { f.pv = 1; delete f.pvDados; } },
  fuego: {
    vale: clave('wildfire spirit|tce'), clase: /druida|druid/, car: 'sab', orden: () => ADICIONAL,
    mods: (x) => (x.nivel >= 6 ? [nota('Vínculo mejorado: +1d8 a una tirada de daño de fuego o de curación de tus conjuros, que pueden salir del espíritu')] : []),
  },
  bestia: {
    // [2014] «No larger than Medium and challenge rating of 1/4 or lower»
    vale: (e) => e.edicion === '2014' && !e.invocacion && norm(e.ficha.tipo ?? '').startsWith('bestia') && !e.etiquetas?.includes('enjambre')
      && /^(diminuto|pequeno|mediano)/.test(norm(e.ficha.tamano ?? '')) && !!e.ficha.desafio && valorDesafio(e.ficha.desafio) <= 0.25,
    clase: /explorador|ranger/, car: 'sab',
    // Cuesta la acción; con Ataque extra, además ataca una vez él mismo
    orden: (x) => ({ que: 'accion', ...(x.nivel >= 5 ? { masAtaque: true as const } : {}) }),
    ajusta: (f, x) => {
      f.pv = Math.max(f.pv ?? 1, 4 * x.nivel);
      delete f.pvDados;
      f.ca = (f.ca ?? 10) + x.pb;
      // Su competencia sube con la tuya: ataques, y las salvaciones y habilidades en las que es competente
      f.competencia = (f.competencia ?? 2) + x.pb;
      for (const h of f.habilidades) if (h.ataque?.tirada && h.ataque.danos[0]) h.ataque = { ...h.ataque, danos: h.ataque.danos.map((d, i) => (i ? d : { ...d, bono: (d.bono ?? 0) + x.pb })) };
      if (x.nivel >= 11) f.ataquesPorAccion = Math.max(2, f.ataquesPorAccion ?? 1); else delete f.ataquesPorAccion;
    },
  },
  primigenia: {
    vale: (e, x) => /^beast of the (land|sea|sky)\|/.test(e.clave) && e.clave.endsWith(x.ed === '2014' ? '|tce' : '|xphb'), clase: /explorador|ranger/, car: 'sab', orden: () => ADICIONAL_O_ATAQUE,
    ajusta: (f, x) => { if (x.nivel >= 11) f.ataquesPorAccion = 2; },
    mods: (x) => (x.ed === '2024' && x.nivel >= 7 ? [nota(`Tu bestia puede hacer daño de fuerza en vez del suyo${x.nivel >= 11 ? '; la primera vez que da en cada turno a tu Hunter\'s Mark, suma el daño de la marca' : ''}`)] : []),
  },
  draco: {
    vale: clave('drake companion|ftd'), clase: /explorador|ranger/, car: 'sab', orden: () => ADICIONAL, elige: { titulo: 'Esencia dracónica', opciones: ESENCIAS },
    ajusta: (f, x) => {
      const tipo = x.elegido ?? ESENCIAS[0];
      f.inmunidades = tipo;
      if (x.nivel < 7) return;
      // Vínculo de colmillo y escama (7): alas, Mediano y 1d6 más; Vínculo perfecto (15): Grande y 2d6
      f.velocidad = '40 pies, volar 40 pies';
      f.tamano = x.nivel >= 15 ? 'Grande' : 'Mediano';
      conDano(f, { cantidad: x.nivel >= 15 ? 2 : 1, caras: 6, tipo });
    },
    botones: (x) => [{
      nombre: 'Infused Strikes', descripcion: 'Su reacción cuando otra criatura a 30 pies acierta con un arma: ese golpe hace 1d6 más.', tiradas: [{ tipo: 'dano', formula: '1d6', etiqueta: x.elegido ?? ESENCIAS[0] }],
      conjuro: { tipo: 'dano', objetivos: { tipo: 'enemigo', base: 1 }, alcancePies: { tipo: 'distancia', pies: 30 } }, sinOrden: true,
    }],
    mods: (x) => (x.nivel >= 7 ? [{ objetivo: 'resistencia', texto: x.elegido ?? ESENCIAS[0] }] : []),
  },
  // [2014] «it gains temporary hit points equal to half your warlock level… has its own turns… a special bonus to its attack rolls equal to your Charisma modifier (minimum of +0)»
  espectro: {
    vale: clave('specter|mm'), clase: /brujo|warlock/, car: 'car', temporales: (x) => Math.floor(x.nivel / 2),
    ajusta: (f, x) => { for (const h of f.habilidades) if (h.ataque?.tirada) h.ataque = { ...h.ataque, tirada: { ...h.ataque.tirada, bono: (h.ataque.tirada.bono ?? 0) + Math.max(0, x.mod) } }; },
  },
  eco: {
    vale: clave('echo|egw'), clase: /guerrero|fighter/, car: 'con', cuantas: (x) => (x.nivel >= 18 ? 2 : 1),
    ajusta: (f, x) => { if (x.p.tokenUrl && x.p.tokenUrl.length < 1000) f.tokenUrl = x.p.tokenUrl; },
    botones: () => [{ nombre: 'Cambiar de sitio', descripcion: 'Te teletransportas al sitio de tu eco y él al tuyo. Gasta 15 pies de tu movimiento, estéis a la distancia que estéis.', coste: 'Acción adicional', cambia: { pies: 15 }, sinOrden: true }],
    mods: () => [nota('Tus ataques de la acción de Atacar pueden salir de tu eco: si desde ti no llegas, se miden desde él')],
  },
  sabueso: {
    vale: clave('hound of ill omen|xge'), clase: /hechicero|sorcerer/, car: 'car', temporales: (x) => Math.floor(x.nivel / 2),
    mods: () => [nota('Solo va a por su objetivo. A 5 pies de él, el objetivo tiene desventaja en las salvaciones contra tus conjuros')],
  },
  augurio: { vale: deConjuro('Summon Beast'), clase: /hechicero|sorcerer/, car: 'car', nivelConjuro: () => 2, mods: () => [nota('Los enemigos a 5 pies de la bestia tienen desventaja en las salvaciones contra tus conjuros')] },
  hada: { vale: deConjuro('Summon Fey'), clase: /explorador|ranger/, car: 'sab', nivelConjuro: () => 3 },
  dragon: { vale: deConjuro('Summon Dragon'), clase: /hechicero|sorcerer/, car: 'car', nivelConjuro: () => 5 },
} satisfies Record<string, Companero>;
export type IdCompanero = keyof typeof COMPANEROS;

/** El poder divino del vestigio, según su tipo: una vez, con su acción adicional. Desde el 6 vuelve también con un descanso corto. */
function poderDivino(x: Contexto, tipo: string): BotonCompanero[] {
  const uno = { usosMax: 1, recarga: x.nivel >= 6 ? 'Descanso corto' : 'Descanso largo', sinOrden: true as const };
  if (tipo === 'celestial') return [cura('Healing Touch', conSuma('2d8', x.mod), 'Cura a quien toca y le quita Cegado, Ensordecido o Envenenado (uno).', uno)];
  if (tipo === 'fiend') return [{ nombre: 'Fiendish Swap', descripcion: 'El vestigio y tú os teletransportáis, cada uno al sitio del otro, si estáis a 60 pies o menos.', cambia: { pies: 0, hasta: 60 }, ...uno }];
  return tipo === 'undead' ? [{
    nombre: 'Cursed Invocation', descripcion: 'Maldice a una criatura a 30 pies del vestigio durante 1 minuto: ataca con desventaja contra ti y contra el vestigio.', regla: 'Cursed Invocation',
    conjuro: { tipo: 'control', objetivos: { tipo: 'enemigo', base: 1 }, alcancePies: { tipo: 'distancia', pies: 30 } }, ...uno,
  }] : [];
}

const nivelDe = (p: Pick<Personaje, 'clases'>, re: RegExp) => clasesDeRegla(p).reduce((n, c) => (re.test(norm(c.clase)) ? n + c.nivel : n), 0);

export interface TraeCompanero {
  opciones: OpcionInvocacion[];
  elige?: { titulo: string; opciones: string[] };
  /** La elegida, con sus números y lo que le cambian los rasgos de su dueño. */
  montar: (e: EntradaCriatura, elegido?: string) => InvocaDe;
}

/** Lo que puede traer ese rasgo a este personaje. */
export function traeCompanero(id: IdCompanero, p: Personaje, ed: Edicion, hj: Hoja): TraeCompanero {
  const c: Companero = COMPANEROS[id];
  const mod = hj.mod[c.car], pb = hj.competencia.total;
  // Sus conjuros, si son de la clase que lo trae; si no (un guerrero, o varias clases), con la característica del rasgo
  const suyos = hj.conjuros?.car === c.car ? hj.conjuros : null;
  const cd = suyos?.cd.total ?? 8 + pb + mod, ataque = suyos?.ataque.total ?? pb + mod;
  const contexto = (elegido?: string): Contexto => ({ p, ed, nivel: Math.max(1, nivelDe(p, c.clase)), pb, hj, mod, cd, ...(elegido ? { elegido } : {}) });
  const x0 = contexto();
  const cuantas = c.cuantas?.(x0) ?? 1;
  return {
    opciones: [{ nombre: 'Tu compañero', cuantas, vale: (e) => c.vale(e, x0) }],
    ...(c.elige ? { elige: c.elige } : {}),
    montar: (e, elegido) => {
      const x = contexto(elegido);
      const l: DatosLanzamiento = { nivel: c.nivelConjuro?.(x) ?? 0, ataque, cd, competencia: pb, nivelClase: x.nivel, mod, ...(id === 'reanimado' ? { opciones: modificacionesDe(p) } : {}) };
      const ficha = e.invocacion ? fichaInvocada(e, l) : structuredClone(e.ficha);
      const temporales = c.temporales?.(x, ficha);
      c.ajusta?.(ficha, x);
      const orden = c.orden?.(x), botones = c.botones?.(x, e) ?? [], mods = c.mods?.(x, e) ?? [];
      return {
        clave: e.clave, cuantas, companero: true,
        ficha: { ...ficha, nombre: e.ficha.nombre, actitud: 'no agresiva' },
        ...(orden ? { orden: { ...orden, ...(c.juntos ? { juntos: id } : {}) } } : {}), ...(temporales ? { temporales } : {}),
        ...(c.sinAtaques ? { sinAtaques: true as const } : {}), ...(c.regla ? { regla: c.regla } : {}), ...(c.primeraIncluida ? { primeraIncluida: true as const } : {}), ...(botones.length ? { botones } : {}), ...(mods.length ? { mods } : {}),
      };
    },
  };
}

// ── Cómo se usa cada rasgo ───────────────────────────────────────────

/** Lo que el texto del rasgo dejó leído y aquí sobra: lo que hace es traer la ficha. */
const LIMPIO: Partial<OpcionRasgo> = { conEspacio: undefined, dados: undefined, tipoDados: undefined, etiqueta: undefined, temporales: undefined, condicion: undefined, varias: undefined, salvacion: undefined, ataques: undefined, descripcion: undefined };
const SIEMPRE: Duracion = { tipo: 'indefinida' };

function trae(trae: IdCompanero, nombre: string, duracion: Duracion, lema: string, mas: Partial<OpcionRasgo> = {}, ef: Parameters<typeof efecto>[3] = {}): Parche {
  return { ...LIMPIO, id: 'traer', texto: 'Traerlo', objetivos: 'yo', trae, lema, efecto: efecto(nombre, duracion, [], ef), sustituye: [nombre], ...mas };
}
const DIA = { max: 1, recarga: 'Descanso largo' };
/** Una vez por descanso largo o, las demás, con un espacio. */
const unaOEspacio = (id: IdCompanero, nombre: string, duracion: Duracion, lema: string, mas: Partial<OpcionRasgo> = {}, espacioMin = 1): Parche[] => [
  trae(id, nombre, duracion, `${lema}. Una vez por descanso largo`, { texto: 'Con su uso', ...mas }),
  trae(id, nombre, duracion, `${lema}. Gasta un espacio${espacioMin > 1 ? ` de nivel ${espacioMin} o más` : ''}`, { id: 'espacio', texto: 'Con un espacio', coste: 0, conEspacio: true, ...(espacioMin > 1 ? { espacioMin } : {}), ...mas }),
];
/** Siempre con él: se trae al acabar un descanso largo o, si ha muerto, se devuelve con un espacio. */
const fijo = (id: IdCompanero, nombre: string): Parche[] => [
  trae(id, nombre, SIEMPRE, 'Está contigo hasta que caiga. Se crea al acabar un descanso largo', { texto: 'Traerlo', sinAccion: true }),
  trae(id, nombre, SIEMPRE, 'Ha muerto hace menos de una hora: lo tocas, gastas un espacio y vuelve al cabo de 1 minuto con todos sus PV', { id: 'revivir', texto: 'Devolverle la vida', conEspacio: true }),
];

/** El primer nombre libre de varios efectos iguales: «Eldritch Cannon», «Eldritch Cannon 2». */
function libre(p: Personaje, nombre: string, max: number): string | null {
  for (let n = 1; n <= max; n++) { const x = n > 1 ? `${nombre} ${n}` : nombre; if (!p.efectos?.some((e) => e.nombre === x)) return x; }
  return null;
}

const vestigioFuera = ({ p }: ContextoRasgo) => (vestigioDe(p) ? {} : { bloqueo: 'Hace falta tener contigo al vestigio' });

export const REGLAS_COMPANERO: Regla[] = [
  {
    nombre: /^eldritch cannon$/, usos: () => DIA,
    pon: ({ p, nivel, e }) => {
      const nombre = libre(p, 'Eldritch Cannon', nivel >= 15 ? 2 : 1);
      // El segundo (nivel 15) va en la misma acción que el primero, si se crean seguidos
      const seguido = nombre?.endsWith('2') && !!e.encuentro?.activo && !!p.economia?.accion;
      return unaOEspacio('canon', nombre ?? 'Eldritch Cannon', tiempo(HORA), 'Un cañón a 5 pies, durante 1 hora', {
        ...(nombre ? {} : { bloqueo: nivel >= 15 ? 'Ya tienes dos cañones' : 'Ya tienes un cañón: termínalo antes' }), sustituye: undefined, ...(seguido ? { sinAccion: true } : {}),
      });
    },
  },
  {
    nombre: /^explosive cannon$/,
    pon: ({ p, ed }) => ({
      id: 'detonar', texto: 'Detonar', lema: `${ed === '2014' ? 'Tu acción' : 'Reacción cuando el cañón recibe daño'}, a 60 pies: el cañón estalla y daña a 20 pies`, objetivos: 'enemigo', varias: true, sustituye: ['Eldritch Cannon'],
      ...(p.efectos?.some((x) => x.nombre === 'Eldritch Cannon') ? {} : { bloqueo: 'No tienes ningún cañón puesto' }),
    }),
  },
  { nombre: /^steel defender$/, usos: () => null, pon: () => fijo('defensor', 'Steel Defender') },
  { nombre: /^homunculus servant$/, ed: '2014', usos: () => null, pon: () => trae('homunculo', 'Homunculus Servant', SIEMPRE, 'Está contigo mientras dure la infusión') },
  { nombre: /^reanimated companion$/, usos: () => DIA, pon: () => unaOEspacio('reanimado', 'Reanimated Companion', { tipo: 'descanso', descanso: 'largo' }, 'Un compañero a 5 pies, hasta tu descanso largo') },
  { nombre: /^animating performance$/, usos: () => DIA, pon: () => unaOEspacio('objeto', 'Animating Performance', tiempo(HORA), 'Un objeto Grande o menor a 30 pies cobra vida durante 1 hora', {}, 3) },
  { nombre: /^tentacle of the deeps$/, pon: () => trae('tentaculo', 'Tentacle of the Deeps', tiempo(MINUTO), 'Un tentáculo a 60 pies durante 1 minuto; su primer ataque va con esta misma acción') },
  {
    nombre: /^vestige companion$/, usos: () => null,
    pon: () => [
      trae('vestigio', VESTIGIO, SIEMPRE, 'Está contigo hasta que caiga. Traerlo de nuevo pide 1 minuto de ceremonia; cambiar de forma, un descanso largo', { sinAccion: true }),
      trae('vestigio', VESTIGIO, SIEMPRE, 'Lo llamas desde su dimensión: aparece a 30 pies', { id: 'llamar', texto: 'Llamarlo' }),
    ],
  },
  { nombre: /^semblance of life$/, pon: (x) => trae('semblanza', 'Semblance of Life', tiempo(HORA), 'Tu vestigio toma durante 1 hora la forma del espíritu, con sus PV como temporales. Después, vuelve a traerlo', { texto: 'Transformarlo', sustituye: [VESTIGIO, 'Semblance of Life'], ...vestigioFuera(x) }) },
  {
    nombre: /^fungal infestation$/,
    pon: ({ p }) => trae('zombi', libre(p, 'Fungal Infestation', 9) ?? 'Fungal Infestation', tiempo(HORA), 'Una bestia o humanoide Pequeño o Mediano que muere a 10 pies se levanta como zombi con 1 PV durante 1 hora', { texto: 'Levantarlo', sustituye: undefined }),
  },
  {
    nombre: /^ranger's companion$/, usos: () => null,
    pon: () => trae('bestia', "Ranger's Companion", SIEMPRE, 'Está contigo hasta que caiga. Uno nuevo pide 8 horas de vínculo', { sinAccion: true }),
  },
  { nombre: /^primal companion$/, usos: () => null, pon: () => fijo('primigenia', 'Primal Companion') },
  { nombre: /^drake companion$/, usos: () => DIA, pon: () => unaOEspacio('draco', 'Drake Companion', SIEMPRE, 'Tu draco aparece a 30 pies y se queda hasta que caiga') },
  { nombre: /^manifest echo$/, usos: () => null, pon: ({ nivel }) => trae('eco', 'Manifest Echo', SIEMPRE, nivel >= 18 ? 'Dos ecos tuyos a 15 pies' : 'Un eco tuyo a 15 pies', { texto: 'Manifestarlo' }) },
  { nombre: /^unleash incarnation$/, pon: ({ p }) => ({ lema: 'Con la acción de Atacar, un ataque cuerpo a cuerpo más desde tu eco', objetivos: 'yo', ataques: 1, ...(p.efectos?.some((x) => x.nombre === 'Manifest Echo') ? {} : { bloqueo: 'No tienes ningún eco' }) }) },
  { nombre: /^accursed specter$/, usos: () => DIA, pon: () => trae('espectro', 'Accursed Specter', { tipo: 'descanso', descanso: 'largo' }, 'El humanoide que acabas de matar se levanta como espectro y te sirve hasta tu descanso largo', { texto: 'Levantarlo', sinAccion: true }) },
  { nombre: /^hound of ill omen$/, pon: () => trae('sabueso', 'Hound of Ill Omen', tiempo(5 * MINUTO), 'Un sabueso a 30 pies de su objetivo durante 5 minutos', { texto: 'Llamarlo' }) },
  {
    nombre: /^beasts of ill omen$/,
    pon: ({ p }) => [
      trae('augurio', 'Beasts of Ill Omen', tiempo(MINUTO), 'Summon Beast sin espacio ni concentración, durante 1 minuto', { texto: 'Sin concentración' }),
      trae('augurio', 'Beasts of Ill Omen', tiempo(HORA), 'Summon Beast sin espacio, con concentración, hasta 1 hora', { id: 'concentrado', texto: 'Con concentración' }, { concentracion: true, lanzadorId: p.id }),
    ],
  },
  {
    nombre: /^fey reinforcements$/, usos: () => DIA,
    pon: ({ p }) => [
      trae('hada', 'Fey Reinforcements', tiempo(MINUTO), 'Summon Fey sin espacio ni concentración, durante 1 minuto', { texto: 'Sin concentración' }),
      trae('hada', 'Fey Reinforcements', tiempo(HORA), 'Summon Fey sin espacio, con concentración, hasta 1 hora', { id: 'concentrado', texto: 'Con concentración' }, { concentracion: true, lanzadorId: p.id }),
    ],
  },
  {
    nombre: /^dragon companion$/, ed: '2024', usos: () => DIA,
    pon: ({ p }) => [
      trae('dragon', 'Dragon Companion', tiempo(MINUTO), 'Summon Dragon sin espacio ni concentración, durante 1 minuto', { texto: 'Sin concentración' }),
      trae('dragon', 'Dragon Companion', tiempo(HORA), 'Summon Dragon sin espacio, con concentración, hasta 1 hora', { id: 'concentrado', texto: 'Con concentración' }, { concentracion: true, lanzadorId: p.id }),
    ],
  },
];

/** La regla de ese rasgo, si trae un compañero o va con él. */
export function reglaCompanero(nombre: string, ed: Edicion): Regla | undefined {
  const n = norm(nombre);
  return REGLAS_COMPANERO.find((r) => r.nombre.test(n) && (!r.ed || r.ed === ed));
}

// ── Los rasgos que cambian lo que trae un conjuro ────────────────────

const tiene = (p: Pick<Personaje, 'habilidades'>, nombre: string) => !!p.habilidades?.some((h) => !h.conjuro && norm(h.nombre).replace(/^(?:rasgo|invocacion|eldritch invocation): /, '') === nombre);
const CADENA: Record<Edicion, string[]> = {
  2014: ['Imp', 'Pseudodragon', 'Quasit', 'Sprite'], 2024: ['Imp', 'Pseudodragon', 'Quasit', 'Skeleton', 'Slaad Tadpole', 'Sphinx of Wonder', 'Sprite', 'Venomous Snake'],
};
const LEVANTA = new Set(['animate dead', 'create undead', 'danse macabre', 'summon undead']);

export interface RasgosDeInvocador { opciones: (ops: OpcionInvocacion[]) => OpcionInvocacion[]; ajusta: (x: InvocaDe) => InvocaDe }

/** Pacto de la cadena (y su inversión) en Encontrar familiar, y Undead Thralls en la nigromancia. */
export function rasgosDeInvocador(p: Personaje, ed: Edicion, conjuro: string, hj: Hoja, escuela = '', conEspacio = true): RasgosDeInvocador {
  const r = rasgosPorConjuro(p, ed, conjuro, hj);
  // [2024] Phantasmal Creatures: «casting it without a slot halves the creature's Hit Points»
  if (ed === '2024' && !conEspacio && /^summon (?:beast|fey)$/.test(norm(conjuro)) && tiene(p, 'phantasmal creatures')) {
    return { ...r, ajusta: (x) => { const y = r.ajusta(x); return y.ficha.pv ? { ...y, ficha: { ...y.ficha, pv: Math.floor(y.ficha.pv / 2), pvDados: undefined } } : y; } };
  }
  // [2014] Mighty Summoner: «Any beast or fey summoned or created by a spell that you cast… 2 extra hit points per Hit Die it has»
  if (ed === '2014' && tiene(p, 'mighty summoner')) {
    return { ...r, ajusta: (x) => {
      const y = r.ajusta(x), dados = Number(/^(\d+)d/.exec(y.ficha.pvDados ?? '')?.[1] ?? 0);
      return /^(?:bestia|feerico)/.test(norm(y.ficha.tipo ?? '')) && dados && y.ficha.pv ? { ...y, ficha: { ...y.ficha, pv: y.ficha.pv + 2 * dados, pvDados: undefined } } : y;
    } };
  }
  // Durable Summons: [2014] 30 PV temporales; [2024] con un espacio, el doble del nivel de mago
  if (!norm(escuela).startsWith('conjuracion') || !tiene(p, 'durable summons') || (ed === '2024' && !conEspacio)) return r;
  const temporales = ed === '2014' ? 30 : 2 * nivelDe(p, /mago|wizard/);
  return { ...r, ajusta: (x) => ({ ...r.ajusta(x), temporales }) };
}

function rasgosPorConjuro(p: Personaje, ed: Edicion, conjuro: string, hj: Hoja): RasgosDeInvocador {
  const k = norm(conjuro);
  const mago = nivelDe(p, /mago|wizard/);
  if (k === 'find familiar') {
    const cadena = tiene(p, 'pact of the chain'), maestro = tiene(p, 'investment of the chain master');
    const cd = hj.conjuros?.cd.total;
    return {
      opciones: (ops) => (cadena ? ops.map((o) => ({ ...o, vale: (e) => o.vale(e) || (e.edicion === ed && CADENA[ed].includes(e.ficha.nombre)) })) : ops),
      // [5e] «A familiar can't attack», salvo el de la cadena, en vez de uno de tus ataques o con tu adicional
      ajusta: (y) => {
        // [2024] Familiar Friend, Fortified Familiar: «increased by an amount equal to twice your character level»
        let x = tiene(p, 'familiar friend') && y.ficha.pv ? { ...y, ficha: { ...y.ficha, pv: y.ficha.pv + 2 * p.clases.reduce((n, k) => n + k.nivel, 0), pvDados: undefined } } : y;
        const resiste = resistenciasDeFamiliar(p.habilidades), fase = tiene(p, 'otherworldly familiar');
        if (resiste.length || fase) {
          x = { ...x, ficha: { ...x.ficha, ...(resiste.length ? { resistencias: [x.ficha.resistencias, ...resiste].filter(Boolean).join(', ') } : {}),
            ...(fase ? { habilidades: [...x.ficha.habilidades, { id: 'phase-walk', nombre: 'Phase Walk', tipo: 'rasgo' as const, descripcion: 'Atraviesa criaturas y objetos como terreno difícil. Si acaba su turno dentro de un objeto, vuelve al último espacio libre.' }] } : {}) } };
        }
        if (!cadena) return { ...x, sinAtaques: true };
        if (!maestro) return { ...x, orden: { que: 'ataque' } };
        const ficha = structuredClone(x.ficha);
        const mueve = norm(ficha.velocidad ?? '');
        if (!/volar|nadar/.test(mueve)) ficha.velocidad = [ficha.velocidad, 'volar 40 pies'].filter(Boolean).join(', ');
        for (const h of ficha.habilidades) if (h.ataque?.salvacion && cd) h.ataque = { ...h.ataque, salvacion: { ...h.ataque.salvacion, cd } };
        return { ...x, ficha, orden: ADICIONAL_O_ATAQUE };
      },
    };
  }
  const thralls = LEVANTA.has(k) && mago >= 6 && tiene(p, 'undead thralls');
  return {
    // [2014] Un cadáver o montón de huesos más
    opciones: (ops) => (thralls && ed === '2014' && k === 'animate dead' ? ops.map((o) => ({ ...o, nombre: `Hasta ${o.cuantas + 1}`, cuantas: o.cuantas + 1 })) : ops),
    ajusta: (x) => {
      if (!thralls) return x;
      const ficha = structuredClone(x.ficha), int = hj.mod.int;
      ficha.pv = (ficha.pv ?? 1) + (ed === '2014' ? mago : int + Math.floor(mago / 2));
      delete ficha.pvDados;
      if (ed === '2024') conDano(ficha, { bono: alMenos1(int), tipo: 'necrótico' });
      else for (const h of ficha.habilidades) if (h.ataque?.tirada && h.ataque.danos[0]) h.ataque = { ...h.ataque, danos: h.ataque.danos.map((d, i) => (i ? d : { ...d, bono: (d.bono ?? 0) + hj.competencia.total })) };
      return { ...x, ficha };
    },
  };
}

/** El familiar que tiene en la mesa: el efecto que dejó su conjuro (Find Familiar, Battle Familiar). */
export const familiarDe = (p: Pick<Personaje, 'efectos'>) => p.efectos?.find((x) => x.invoca && /familiar/.test(norm(x.nombre)));
