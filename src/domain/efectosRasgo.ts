// Lo que un rasgo hace en la mesa además de gastar su acción y su uso: el estado en el que entra quien lo usa (Canto de la
// hoja, Hechicería innata…), la marca que deja en un enemigo (Maldición del filo, Voto de enemistad…), lo que le pasa a
// quien falla su salvación, los aliados que alcanza y lo que recupera (espacios, puntos). La receta sale del texto
// (recetaTexto.ts); esto le añade lo que un texto no dice con números. Cada regla está leída del compendio de su edición.
// Lo que la app no puede hacer cumplir (que acabe al ponerse una armadura) va como nota en el efecto.

import { DUENO } from './usoTexto';
import { reglaCompanero } from './companeros';
import { pacto } from './conjuros';
import { guardaDe } from './guardas';
import type { Edicion } from './ediciones';
import type { Hoja } from './hoja';
import { REGLAS_ELEGIDAS } from './efectosElegidos';
import { REGLAS_MEJORA } from './mejorasDeRasgo';
import { REGLAS_NIVEL } from './efectosNivel';
import { REGLAS_ORIGEN } from './efectosOrigen';
import { REGLAS_SUBCLASE } from './efectosSubclase';
import { REGLAS_SUELTAS } from './efectosSueltos';
import { REGLAS_OPCION } from './opcionesSubclase';
import { alMenos1, CANTO, conSuma, dado, desventaja, efecto, ESTE_TURNO, estado, hastaTurno, marca, marcaUsado, nota, primero, salvaciones, tiempo, ventaja } from './piezasRasgo';
import type { OpcionRasgo, RecetaRasgo } from './rasgosAuto';
import { norm } from './texto';
import type { Caracteristica, Estado, Modificador, Personaje } from './tipos';
import { HORA, MINUTO } from './uso';

export interface ContextoRasgo {
  e: Estado;
  p: Personaje;
  ed: Edicion;
  /** Nivel en la clase del rasgo. */
  nivel: number;
  pb: number;
  /** «d6»: su dado de artes marciales, de Inspiración bárdica y psiónico. */
  marcial: string;
  inspiracion: string;
  psi: string;
  /** Su dado de superioridad. */
  sup: string;
  /** El texto del rasgo, por si dice qué se eligió. */
  texto: string;
  hj: () => Hoja;
  /** La característica que subió la dote, si la guarda. */
  subida?: Caracteristica;
  /** Los tipos de daño que eligió resistir con este rasgo. */
  resistencias?: string[];
  /** De qué clase o subclase es: dos rasgos distintos pueden llamarse igual (Cloak of Shadows). */
  compendioId?: string;
}

export type Parche = Partial<OpcionRasgo> & { lema: string };
export interface Regla {
  nombre: RegExp;
  ed?: Edicion;
  pon: (x: ContextoRasgo) => Parche | Parche[];
  /** Los usos, si su texto no los dice de forma que se puedan leer («Once per day when you finish a short rest»); null: no los cuenta (una vez por turno). */
  usos?: (x: ContextoRasgo) => { max: number; recarga: string } | null;
}

// ── Piezas ───────────────────────────────────────────────────────────

const EXPULSADO = (p: Personaje) => efecto('Expulsado', tiempo(MINUTO), [nota('Huye de quien lo expulsó y no puede usar reacciones; acaba si recibe daño')], { lanzadorId: p.id });

// ── Recuperar espacios ───────────────────────────────────────────────

/** Las combinaciones de espacios gastados que caben en `total` niveles, las que más aprovechan primero. */
export function combinacionesEspacios(usados: readonly number[], total: number, nivelMax = 5): number[][] {
  const todas: number[][] = [];
  const probar = (desde: number, queda: number, lleva: number[], libres: number[]) => {
    let cabe = false;
    for (let n = Math.min(desde, queda); n >= 1; n--) {
      if (!libres[n - 1]) continue;
      cabe = true;
      probar(n, queda - n, [...lleva, n], libres.map((x, i) => (i === n - 1 ? x - 1 : x)));
    }
    // Solo cuentan las que ya no admiten otro espacio de su nivel o menor, ni de uno mayor que aún cabría
    if (!cabe && lleva.length && !libres.some((x, i) => x > 0 && i + 1 <= queda && i + 1 <= nivelMax)) todas.push(lleva);
  };
  probar(nivelMax, total, [], usados.slice(0, nivelMax).map((n) => n ?? 0));
  const suma = (l: number[]) => l.reduce((s, n) => s + n, 0);
  return todas.sort((a, b) => suma(b) - suma(a) || b[0] - a[0] || a.length - b.length);
}

const textoEspacios = (l: number[]) => {
  const cuantos = new Map<number, number>();
  for (const n of l) cuantos.set(n, (cuantos.get(n) ?? 0) + 1);
  return [...cuantos].map(([n, c]) => `${c} de nivel ${n}`).join(' + ');
};

function recuperar(x: ContextoRasgo, total: number, nivelMax: number, cuando: string, unoSolo = 0): Parche | Parche[] {
  const usados = x.p.espaciosUsados ?? [];
  const l = unoSolo ? usados.map((n, i) => (n > 0 && i < nivelMax ? [i + 1] : [])).filter((y) => y.length).reverse() : combinacionesEspacios(usados, total, nivelMax);
  const lema = unoSolo ? `Recupera un espacio gastado de nivel ${nivelMax} o menos (${unoSolo} por descanso largo)` : `Recupera espacios gastados que sumen hasta ${total} ${total === 1 ? 'nivel' : 'niveles'}${cuando}`;
  if (!l.length) return { lema, objetivos: 'yo', bloqueo: 'No ha gastado ningún espacio que pueda recuperar' };
  return l.slice(0, 12).map((niveles) => ({ id: `espacios-${niveles.join('-')}`, texto: textoEspacios(niveles), lema, objetivos: 'yo' as const, repone: { espacios: niveles } }));
}

/** El rasgo que lleva los puntos (ki, hechicería) y lo que le falta. */
function puntosGastados(p: Personaje, re: RegExp): { habilidadId: string; gastados: number } | null {
  const h = p.habilidades?.find((y) => !y.conjuro && re.test(norm(y.nombre)));
  return h?.usosMax != null ? { habilidadId: h.id, gastados: Math.max(0, h.usosMax - (h.usos ?? h.usosMax)) } : null;
}

const FOCO = DUENO.ki;
const HECHICERIA = /^(?:puntos? de hechiceria|sorcery points?|fuente de magia|font of magic)/;

// ── Las reglas ───────────────────────────────────────────────────────

const REGLAS: Regla[] = [
  // Estados propios
  {
    nombre: /^bladesong$/,
    pon: ({ e, p, ed, hj }) => {
      const n = alMenos1(hj().mod.int);
      const estorba = e.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === p.id && o.equipadoEn
        && (o.tipo === 'escudo' || (o.armadura && o.armadura.tipo !== 'ropa' && (ed === '2024' || o.armadura.tipo !== 'ligera'))));
      return estado(CANTO, `+${n} a la CA, +10 pies de velocidad y ventaja en Acrobacias`, tiempo(MINUTO), [
        { objetivo: 'ca', valor: n, sinEscudo: true, ...(ed === '2024' ? { sinArmadura: true } : {}) },
        { objetivo: 'vel:caminar', valor: 10 }, ventaja('Acrobacias', 'hab:acrobacias'),
        // 2014, «minimum of +1»; 2024, «you can add your Intelligence modifier», sin mínimo. Atacar con INT (2024) lo pone hoja.ts
        { objetivo: 'salv:concentracion', valor: ed === '2024' ? Math.max(0, hj().mod.int) : n },
        nota(`Acaba si te pones ${ed === '2024' ? 'una armadura' : 'armadura media o pesada'} o un escudo, si atacas con un arma a dos manos o si quedas incapacitado`),
      ], estorba ? { bloqueo: `No puedes con ${estorba.nombre} puesto` } : {});
    },
  },
  {
    nombre: /^innate sorcery$/,
    pon: () => estado('Hechicería innata', '+1 a la CD de tus conjuros y ventaja en sus ataques', tiempo(MINUTO), [
      { objetivo: 'cdConjuros', valor: 1 }, ventaja('ataques de conjuro', 'ataque:conjuro'), nota('Solo con conjuros de hechicero'),
    ]),
  },
  {
    nombre: /^sacred weapon$/,
    pon: ({ ed, hj }) => {
      const n = alMenos1(hj().mod.car);
      const mods: Modificador[] = [
        // 2014: «one weapon that you are holding»; 2024: solo cuerpo a cuerpo. Un conjuro no es un arma
        { objetivo: 'ataque:cac', valor: n }, ...(ed === '2014' ? [{ objetivo: 'ataque:dist' as const, valor: n }] : []),
        nota('Solo con el arma elegida; da luz brillante a 20 pies y tenue 20 más'),
        ...(ed === '2024' ? [nota('Al impactar, su daño puede ser radiante')] : [nota('Cuenta como mágica')]),
      ];
      return estado('Arma sagrada', `+${n} al ataque con el arma`, tiempo(ed === '2024' ? 10 * MINUTO : MINUTO), mods);
    },
  },
  {
    nombre: /^peerless athlete$/,
    pon: ({ ed }) => estado('Atleta sin par', 'Ventaja en Atletismo y Acrobacias, y 10 pies más de salto', tiempo(ed === '2024' ? HORA : 10 * MINUTO), [
      ventaja('Atletismo y Acrobacias', 'hab:atletismo', 'hab:acrobacias'), nota('Saltas 10 pies más, a lo largo y a lo alto'),
      ...(ed === '2014' ? [nota('Cargas, empujas y levantas el doble')] : []),
    ]),
  },
  { nombre: /^emissary of peace$/, pon: () => estado('Emisario de paz', '+5 a Persuasión durante 10 minutos', tiempo(10 * MINUTO), [{ objetivo: 'hab:persuasion', valor: 5 }]) },
  {
    nombre: /^giant's might$/,
    pon: ({ nivel }) => {
      // [2014] Great Stature (10) sube el dado a 1d8 y Runic Juggernaut (18), a 1d10
      const dado = nivel >= 18 ? '1d10' : nivel >= 10 ? '1d8' : '1d6';
      return estado('Poder del gigante', `Te haces Grande, ventaja en Fuerza y +${dado} de daño una vez por turno`, tiempo(MINUTO), [
        ventaja('pruebas y salvaciones de Fuerza', 'prueba:fue', 'salv:fue', 'hab:atletismo'), { objetivo: 'danoExtra', texto: dado, condicion: 'una vez por turno' }, nota('Tamaño Grande, si cabes'),
      ]);
    },
  },
  {
    nombre: /^form of dread$/,
    pon: ({ nivel, hj }) => estado('Forma de pavor', `1d10+${nivel} PV temporales, inmune a Asustado y asustas al golpear`, tiempo(MINUTO), [
      { objetivo: 'inmuneCondicion', texto: 'asustado' },
      nota(`Una vez en cada uno de tus turnos, al impactar: salvación de SAB (CD ${hj().conjuros?.cd.total ?? '?'}) o asustado hasta el final de tu próximo turno`),
    ], { dados: `1d10+${nivel}`, tipoDados: 'otra', etiqueta: 'PV temporales', temporales: true }),
  },
  {
    nombre: /^wrath of the wild$/,
    pon: ({ nivel, hj }) => estado('Ira de lo salvaje', `+${nivel >= 11 ? 2 : 1} a la CA y aura que asusta a 10 pies`, tiempo(MINUTO), [
      { objetivo: 'ca', valor: nivel >= 11 ? 2 : 1 },
      nota(`Al transformarte y al empezar tus turnos, a 10 pies: salvación de SAB (CD ${hj().conjuros?.cd.total ?? '?'}) o asustado hasta tu próximo turno`),
      nota('Contra quien haga daño a 5 pies de ti, ataque de oportunidad'),
    ]),
  },
  { nombre: /^dreadnaught$/, pon: () => estado('Estatura de gigante', '+5 pies de alcance y te haces Grande', tiempo(MINUTO), [nota('+5 pies de alcance y tamaño Grande, si cabes')]) },
  {
    nombre: /^elemental attunement$/, ed: '2024',
    pon: () => estado('Sintonía elemental', '+10 pies de alcance desarmado y daño elemental', tiempo(10 * MINUTO), [
      nota('Tus golpes desarmados llegan 10 pies más lejos'), nota('Su daño puede ser ácido, frío, fuego, relámpago o trueno; entonces, salvación de FUE o lo mueves 10 pies'),
    ]),
  },
  {
    nombre: /^visage of the astral self$/,
    pon: () => estado('Rostro astral', 'Ves en la oscuridad a 120 pies y ventaja en Perspicacia e Intimidación', tiempo(10 * MINUTO), [
      { objetivo: 'sentido:oscuridad', valor: 120, fijar: true }, ventaja('Perspicacia e Intimidación', 'hab:perspicacia', 'hab:intimidacion'), nota('También ves en la oscuridad mágica'),
    ]),
  },
  {
    nombre: /^steps of night$/,
    pon: ({ hj }) => { const v = hj().velocidad.caminar.total; return estado('Pasos de la noche', `Vuelas a ${v} pies durante 1 minuto`, tiempo(MINUTO), [{ objetivo: 'vel:volar', valor: v, fijar: true }]); },
  },
  { nombre: /^elemental gift$/, pon: () => estado('Don elemental', 'Vuelas a 30 pies durante 10 minutos', tiempo(10 * MINUTO), [{ objetivo: 'vel:volar', valor: 30, fijar: true }, nota('Puedes quedarte quieto en el aire')]) },
  {
    nombre: /^steady aim$/,
    // [2024] Infiltration Expertise (asesino 9): «Your Speed isn't reduced to 0 by using Steady Aim»
    pon: ({ p, ed }) => {
      const anda = ed === '2024' && !!p.habilidades?.some((h) => !h.conjuro && norm(h.nombre) === 'infiltration expertise');
      return estado('Puntería firme', `Ventaja en tu próximo ataque de este turno${anda ? '' : '; velocidad 0'}`, ESTE_TURNO, [
        ventaja('tu próximo ataque de este turno', 'ataque'), nota(anda ? 'Solo si no te has movido; después puedes moverte' : 'Velocidad 0 hasta el final del turno; solo si no te has movido'),
      ], { acabaAl: 'atacar' });
    },
  },
  {
    // 2014: del patrón; el de 2024 lanza Paso brumoso y va con sus Steps of the Fey
    nombre: /^misty escape$/, ed: '2014',
    pon: () => estado('Escape brumoso', 'Te teleportas hasta 60 pies y eres invisible hasta tu próximo turno', hastaTurno('inicio'), [nota('Muévete hasta 60 pies en el mapa')], { condicionYo: 'Invisible', acabaAl: 'atacar-o-lanzar' }),
  },
  {
    nombre: /^cloak of shadows$/, ed: '2014',
    // La del dominio del Engaño dura hasta el final de su próximo turno; la del monje (nivel 11), hasta que ataque, lance o salga a la luz
    pon: ({ compendioId }) => estado('Manto de sombras', 'Invisible hasta que ataques o lances un conjuro', /cleric/.test(compendioId ?? '') ? hastaTurno('fin') : { tipo: 'indefinida' }, [], { condicionYo: 'Invisible', acabaAl: 'atacar-o-lanzar' }),
  },
  {
    nombre: /^tides of chaos$/,
    pon: ({ ed }) => estado('Mareas del caos', 'Ventaja en una tirada de ataque, prueba o salvación', { tipo: 'indefinida' }, [
      ventaja('una tirada: ataque, prueba o salvación', 'ataque', 'pruebas:todas', 'salv:todas'), nota('Quítalo tras una prueba o una salvación (al atacar se va solo)'),
      nota(ed === '2024' ? 'Vuelve al lanzar un conjuro con espacio, con una Oleada de magia salvaje' : 'El Máster puede pedirte una Oleada de magia salvaje, y entonces vuelve'),
    ], { acabaAl: 'atacar' }),
  },

  // Aliados
  {
    nombre: /^blessing of the trickster$/,
    pon: ({ ed }) => ({
      lema: 'Ventaja en Sigilo', objetivos: ed === '2024' ? 'aliado' : 'otro', unico: true, cambio: 'Ventaja en Sigilo',
      efecto: efecto('Bendición del embaucador', ed === '2024' ? { tipo: 'descanso', descanso: 'largo' } : tiempo(HORA), [ventaja('Sigilo', 'hab:sigilo')]),
    }),
  },
  {
    nombre: /^vigilant blessing$/,
    pon: () => ({ lema: 'Ventaja en su próxima iniciativa', objetivos: 'aliado', unico: true, cambio: 'Ventaja en su próxima iniciativa', efecto: efecto('Bendición vigilante', { tipo: 'indefinida' }, [ventaja('su próxima iniciativa', 'iniciativa'), nota('Acaba al tirar iniciativa')]) }),
  },
  {
    nombre: /^eyes of night$/,
    pon: ({ hj }) => ({ lema: 'Visión en la oscuridad de 300 pies durante 1 hora', objetivos: 'otro', varios: alMenos1(hj().mod.sab), cambio: 'Visión en la oscuridad de 300 pies', efecto: efecto('Ojos de la noche', tiempo(HORA), [{ objetivo: 'sentido:oscuridad', valor: 300, fijar: true }]) }),
  },
  {
    nombre: /^watcher's will$/,
    pon: ({ hj }) => ({ lema: 'Ventaja en salvaciones de INT, SAB y CAR para ti y los elegidos', objetivos: 'otro', varios: alMenos1(hj().mod.car), tambienYo: true, cambio: 'Ventaja en salvaciones de INT, SAB y CAR', efecto: efecto('Voluntad del vigilante', tiempo(MINUTO), [ventaja('salvaciones de INT, SAB y CAR', ...salvaciones('int', 'sab', 'car'))]) }),
  },
  {
    nombre: /^countercharm$/, ed: '2014',
    pon: () => ({ lema: 'Ventaja en salvaciones contra Asustado y Hechizado, a 30 pies', objetivos: 'aliado', varios: 99, cambio: 'Ventaja contra Asustado y Hechizado', efecto: efecto('Contrahechizo musical', hastaTurno('fin'), [{ objetivo: 'ventaja', texto: 'salvaciones contra Asustado y Hechizado' }]) }),
  },
  {
    // «Each creature can add the d4 no more than once per turn»: se tira cuando se quiere usar, no en todas las tiradas
    nombre: /^emboldening bond$/,
    pon: ({ pb }) => ({ lema: `Une a hasta ${pb} criaturas: +1d4 a un ataque, prueba o salvación por turno`, objetivos: 'aliado', varios: pb, unico: true, cambio: '+1d4 a una tirada por turno', efecto: efecto('Vínculo alentador', tiempo(10 * MINUTO), [nota('Una vez por turno, con otro vinculado a 30 pies: +1d4 a un ataque, una prueba o una salvación')]) }),
  },
  {
    nombre: /^mantle of inspiration$/,
    pon: ({ ed, nivel, hj, inspiracion }) => {
      const n = nivel >= 15 ? 14 : nivel >= 10 ? 11 : nivel >= 5 ? 8 : 5;
      const varios = alMenos1(hj().mod.car);
      return ed === '2024'
        ? { lema: `El doble de 1${inspiracion} PV temporales a hasta ${varios}`, objetivos: 'otro', varios, dados: `1${inspiracion}`, doble: true, tipoDados: 'otra', etiqueta: 'PV temporales', temporales: true }
        : { lema: `${n} PV temporales a hasta ${varios}`, objetivos: 'aliado', varios, dados: String(n), tipoDados: 'otra', etiqueta: 'PV temporales', temporales: true };
    },
  },
  { nombre: /^balm of peace$/, pon: ({ hj }) => { const f = conSuma('2d6', hj().mod.sab); return { lema: `Cura ${f} a cada uno al que te acerques a 5 pies`, objetivos: 'otro', varios: 99, dados: f, tipoDados: 'curacion' }; } },

  // Curarse
  { nombre: /^quickened healing$/, pon: ({ marcial, pb }) => ({ lema: `Recupera 1${marcial}+${pb} PV`, objetivos: 'yo', dados: `1${marcial}+${pb}`, tipoDados: 'curacion' }) },
  { nombre: /^wholeness of body$/, ed: '2024', pon: ({ marcial, hj }) => { const f = conSuma(`1${marcial}`, hj().mod.sab); return { lema: `Recupera ${f} PV`, objetivos: 'yo', dados: f, tipoDados: 'curacion' }; } },
  {
    nombre: /^uncanny metabolism$/,
    pon: ({ p, marcial, nivel }) => {
      const ki = puntosGastados(p, FOCO);
      return { lema: `Al tirar iniciativa: todos tus puntos de concentración y 1${marcial}+${nivel} PV`, objetivos: 'yo', dados: `1${marcial}+${nivel}`, tipoDados: 'curacion', ...(ki?.gastados ? { repone: { puntos: { habilidadId: ki.habilidadId, n: ki.gastados } } } : {}) };
    },
  },

  // Recuperar
  { nombre: /^arcane recovery$/, usos: () => ({ max: 1, recarga: 'Descanso largo' }), pon: (x) => recuperar(x, Math.ceil(x.nivel / 2), 5, ', al acabar un descanso corto') },
  { nombre: /^natural recovery$/, usos: () => ({ max: 1, recarga: 'Descanso largo' }), pon: (x) => recuperar(x, Math.ceil(x.nivel / 2), 5, ', al acabar un descanso corto') },
  { nombre: /^harness divine power$/, pon: (x) => recuperar(x, 0, Math.ceil(x.pb / 2), '', x.nivel >= 18 ? 3 : x.nivel >= 6 ? 2 : 1) },
  {
    nombre: /^magical cunning$/,
    pon: ({ p }) => {
      const pc = pacto(p), gastados = p.pactoUsados ?? 0;
      // [2024] Eldritch Master (20): «you regain all your expended Pact Magic spell slots»
      const todos = p.habilidades?.some((h) => norm(h.nombre) === 'eldritch master');
      const cuantos = todos ? pc?.espacios ?? 1 : Math.ceil((pc?.espacios ?? 1) / 2);
      const n = Math.min(gastados, cuantos);
      const lema = `Tras 1 minuto de rito, recupera ${cuantos} ${cuantos > 1 ? 'espacios' : 'espacio'} de pacto`;
      return n ? { lema, objetivos: 'yo', repone: { pacto: n } } : { lema, objetivos: 'yo', bloqueo: 'No ha gastado espacios de pacto' };
    },
  },
  {
    nombre: /^sorcerous restoration$/, ed: '2024',
    pon: ({ p, nivel }) => {
      const pts = puntosGastados(p, HECHICERIA), max = Math.floor(nivel / 2);
      const lema = `Al acabar un descanso corto, recupera hasta ${max} puntos de hechicería`;
      return pts?.gastados ? { lema, objetivos: 'yo', repone: { puntos: { habilidadId: pts.habilidadId, n: Math.min(max, pts.gastados) } } } : { lema, objetivos: 'yo', bloqueo: 'No ha gastado puntos de hechicería' };
    },
  },

  // Marcas en un enemigo
  {
    nombre: /^hexblade's curse$/,
    pon: ({ p, pb, nivel, hj }) => marca(`+${pb} de daño y crítico con 19–20 contra él`, efecto('Maldición del filo', tiempo(MINUTO), [nota(`Si muere, ${primero(p)} recupera ${alMenos1(nivel + hj().mod.car)} PV`)], { lanzadorId: p.id, contra: { critico: 19, dano: String(pb) } })),
  },
  {
    nombre: /^vow of enmity$/,
    pon: ({ p }) => marca('Ventaja en tus ataques contra él durante 1 minuto', efecto('Voto de enemistad', tiempo(MINUTO), [], { lanzadorId: p.id, contra: { ventaja: true } })),
  },
  {
    nombre: /^path to the grave$/,
    pon: ({ p, ed, nivel }) => (ed === '2024'
      ? marca('Desventaja en sus ataques y salvaciones hasta tu próximo turno', efecto('Camino a la tumba', hastaTurno('inicio', p.id), [
        desventaja('ataques', 'ataque'), desventaja('salvaciones', 'salv:todas'), nota(`Al impactarle, se puede acabar la maldición: +${nivel} de daño necrótico o radiante`),
      ], { lanzadorId: p.id }))
      : marca('Vulnerable a todo el daño del próximo ataque que le impacte', efecto('Camino a la tumba', hastaTurno('fin', p.id), [nota('El próximo ataque que le impacte hace el doble de daño, y la maldición acaba')], { lanzadorId: p.id }))),
  },
  {
    nombre: /^unwavering mark$/,
    // Marcar no gasta usos: los usos son del ataque especial de después
    pon: ({ p, nivel }) => marca('Desventaja si ataca a otro estando a 5 pies de ti', efecto('Marca inquebrantable', hastaTurno('fin', p.id), [
      nota(`A 5 pies de ${primero(p)}, desventaja en los ataques que no vayan contra ${primero(p)}`), nota(`Si daña a otro: ataque especial como acción adicional, con ventaja y +${Math.floor(nivel / 2)} de daño`),
    ], { lanzadorId: p.id }), { coste: 0, sinAccion: true, unico: undefined }),
  },
  {
    nombre: /^unsettling words$/,
    pon: ({ p, inspiracion }) => marca(`Resta 1${inspiracion} a su próxima salvación`, efecto('Palabras inquietantes', hastaTurno('inicio', p.id), [nota('Solo su próxima salvación: quítalo después')], { lanzadorId: p.id }), { dados: `1${inspiracion}`, tipoDados: 'otra', etiqueta: 'Resta a su salvación', resta: 'salv:todas' }),
  },
  {
    nombre: /^favored foe$/,
    pon: ({ p, nivel }) => {
      const dado = nivel >= 14 ? '1d8' : nivel >= 6 ? '1d6' : '1d4';
      return marca(`+${dado} de daño una vez en cada uno de tus turnos`, efecto('Enemigo predilecto', tiempo(MINUTO), [], { lanzadorId: p.id, concentracion: true, contra: { dano: dado, condicion: 'una vez por turno' } }));
    },
  },

  // Lo que le pasa a quien falla
  { nombre: /^arcane abjuration$/, pon: ({ p }) => ({ lema: 'Un celestial, elemental, feérico o infernal salva SAB o huye', efectoFallo: EXPULSADO(p), soloTipos: ['celestial', 'elemental', 'feerico', 'infernal'] }) },
  { nombre: /^turn the unholy$/, pon: ({ p }) => ({ lema: 'Infernales y muertos vivientes a 30 pies salvan SAB o huyen', efectoFallo: EXPULSADO(p), varias: true, soloTipos: ['infernal', 'muerto viviente'] }) },
  { nombre: /^turn the faithless$/, pon: ({ p }) => ({ lema: 'Feéricos e infernales a 30 pies salvan SAB o huyen', efectoFallo: EXPULSADO(p), varias: true, soloTipos: ['feerico', 'infernal'] }) },
  { nombre: /^abjure the extraplanar$/, pon: ({ p }) => ({ lema: 'Los seres de otros planos a 30 pies salvan SAB o huyen', efectoFallo: EXPULSADO(p), varias: true, soloTipos: ['aberracion', 'celestial', 'elemental', 'feerico', 'infernal'] }) },
  {
    nombre: /^fey presence$/,
    pon: ({ p }) => (['Hechizado', 'Asustado'] as const).map((c) => ({ id: norm(c), texto: c, lema: `En un cubo de 10 pies, salvan SAB o quedan ${c.toLowerCase()}s hasta el final de tu próximo turno`, condicion: c, varias: true, duracionFallo: hastaTurno('fin', p.id) })),
  },
  {
    nombre: /^momentary stasis$/,
    pon: ({ p }) => ({ lema: 'Salva CON o queda incapacitado y con velocidad 0 hasta el final de tu próximo turno', condicion: 'Incapacitado', duracionFallo: hastaTurno('fin', p.id), efectoFallo: efecto('Estasis momentánea', hastaTurno('fin', p.id), [nota('Velocidad 0; acaba si recibe daño')], { lanzadorId: p.id }) }),
  },
  { nombre: /^champion challenge$/, pon: ({ p }) => ({ lema: 'Salvan SAB o no pueden alejarse más de 30 pies de ti', varias: true, efectoFallo: efecto('Desafiado', { tipo: 'indefinida' }, [nota(`No puede alejarse más de 30 pies de ${primero(p)}`)], { lanzadorId: p.id }) }) },
  { nombre: /^control undead$/, pon: ({ p }) => ({ lema: 'Un muerto viviente salva SAB o te obedece 24 horas', soloTipos: ['muerto viviente'], efectoFallo: efecto('Controlado', tiempo(24 * HORA), [nota(`Obedece a ${primero(p)}; inmune si su VD es igual o mayor que el nivel de paladín`)], { lanzadorId: p.id }) }) },
  {
    nombre: /^nature's wrath$/,
    pon: ({ ed, hj }) => {
      const cd = hj().conjuros?.cd.total ?? 8 + hj().competencia.total + hj().mod.car;
      const una = (car: 'fue' | 'des'): Parche => ({
        id: car, texto: car === 'fue' ? 'Salva con Fuerza' : 'Salva con Destreza', objetivos: 'enemigo', condicion: 'Apresado', salvacion: { car, cd, exito: 'no le afecta' }, repiteSalvacion: true,
        ...(ed === '2024' ? { varias: true, duracionFallo: tiempo(MINUTO) } : {}),
        lema: `${ed === '2024' ? 'Las que elijas a 15 pies salvan' : 'Una criatura a 10 pies salva'} ${ABREV[car]} o ${ed === '2024' ? 'quedan apresadas' : 'queda apresada'}; repite al final de sus turnos`,
      });
      return ed === '2024' ? una('fue') : [una('fue'), una('des')];
    },
  },
  {
    nombre: /^clairvoyant combatant$/,
    pon: ({ p }) => ({ lema: 'Salva SAB o tienes ventaja contra él y él desventaja contra ti', efectoFallo: efecto('Combatiente clarividente', tiempo(HORA), [nota('Mientras dure el vínculo telepático')], { lanzadorId: p.id, contra: { ventaja: true, desventajaSuya: true } }) }),
  },
  ...(['breath of the dragon', 'elemental burst'] as const).map((n): Regla => ({
    nombre: new RegExp(`^${n}$`),
    pon: ({ marcial, nivel }) => {
      const dados = `${n === 'elemental burst' || nivel >= 11 ? 3 : 2}${marcial}`;
      return [['acido', 'Ácido', 'ácido'], ['frio', 'Frío', 'frío'], ['fuego', 'Fuego', 'fuego'], ['relampago', 'Relámpago', 'relámpago'], n === 'elemental burst' ? ['trueno', 'Trueno', 'trueno'] : ['veneno', 'Veneno', 'veneno']]
        .map(([id, texto, etiqueta]) => ({ id, texto, etiqueta, dados, tipoDados: 'dano' as const, varias: true, lema: `${dados} de ${etiqueta}; salvación de DES, mitad` }));
    },
  })),

  // Un dado o un número para cambiar una tirada: se tira y la mesa lo suma
  { nombre: /^cutting words$/, pon: ({ inspiracion }) => dado(`1${inspiracion}`, 'Resta a su tirada') },
  { nombre: /^bend luck$/, pon: () => dado('1d4', 'Suma o resta a la tirada') },
  { nombre: /^cosmic omen$/, pon: () => [{ ...dado('1d6', 'Suma a la tirada'), id: 'ventura', texto: 'Ventura (par)' }, { ...dado('1d6', 'Resta a la tirada'), id: 'infortunio', texto: 'Infortunio (impar)' }] },
  { nombre: /^dark one's own luck$/, pon: () => dado('1d10', 'Suma a la prueba o salvación') },
  { nombre: /^favored by the gods$/, pon: () => dado('2d4', 'Suma al ataque o salvación') },
  { nombre: /^tactical mind$/, pon: () => dado('1d10', 'Suma a la prueba') },
  { nombre: /^tandem footwork$/, pon: ({ inspiracion }) => dado(`1${inspiracion}`, 'Suma a la iniciativa') },
  {
    nombre: /^arcane ward$/, ed: '2024',
    pon: ({ p }) => ({ lema: 'Gasta un espacio: tu escudo recupera el doble de su nivel en PV', objetivos: 'yo', conEspacio: true, coste: 0, guarda: 'repone', ...(guardaDe(p) ? {} : { bloqueo: 'El escudo sale al lanzar una abjuración con un espacio' }) }),
  },
  {
    nombre: /^bastion of law$/,
    pon: ({ p }) => ({
      lema: 'De 1 a 5 puntos: un escudo de tantos d8, que quien lo lleva gasta para restar daño', objetivos: 'aliado', libre: true, tope: 5, guarda: 'dados', unico: true,
      efecto: efecto('Bastion of Law', { tipo: 'descanso', descanso: 'largo' }, [], { lanzadorId: p.id }), cambio: 'Le protege un escudo de d8',
    }),
  },
  // [2024] Storm's Thunder: 1d8 de trueno a quien le ha dañado (contraataque.ts la ofrece en su momento)
  {
    nombre: /^(?:goliath \(storm giant ancestry\)|storm's thunder)$/, ed: '2024', usos: ({ pb }) => ({ max: pb, recarga: 'Descanso largo' }),
    pon: () => ({ lema: 'Reacción al recibir daño a 60 pies: 1d8 de trueno a quien te lo ha hecho', objetivos: 'enemigo', dados: '1d8', tipoDados: 'dano', etiqueta: 'trueno' }),
  },
  { nombre: /^sun shield$/, pon: ({ hj }) => ({ lema: `Reacción si te golpean cuerpo a cuerpo con tu luz encendida: ${Math.max(0, 5 + hj().mod.sab)} de daño radiante`, objetivos: 'enemigo', dados: String(Math.max(0, 5 + hj().mod.sab)), tipoDados: 'dano', etiqueta: 'radiante' }) },
  { nombre: /^protective field$/, pon: ({ psi, hj }) => dado(conSuma(`1${psi}`, hj().mod.int), 'Reduce el daño') },
  { nombre: /^wails from the grave$/, pon: ({ nivel }) => { const n = Math.ceil(Math.ceil(nivel / 2) / 2); return { lema: `${n}d6 necrótico a otra criatura a 30 pies`, objetivos: 'yo', dados: `${n}d6`, tipoDados: 'dano', etiqueta: 'necrótico' }; } },
  { nombre: /^inspiring smite$/, pon: ({ nivel }) => ({ lema: `2d8+${nivel} PV temporales a repartir a 30 pies`, objetivos: 'yo', dados: `2d8+${nivel}`, tipoDados: 'otra', etiqueta: 'PV temporales a repartir', pendiente: 'reparte los PV temporales entre quien quieras a 30 pies.' }) },
  { nombre: /^slow fall$/, pon: ({ nivel }) => ({ lema: `Resta ${5 * nivel} al daño de la caída`, objetivos: 'yo', pendiente: `resta ${5 * nivel} al daño de la caída. Con tu ficha en alto, sale en «Altura» y lo hace entero.` }) },
  { nombre: /^war god's blessing$/, ed: '2014', pon: () => ({ lema: '+10 al ataque de quien elijas a 30 pies', objetivos: 'yo', pendiente: 'suma 10 a ese ataque.' }) },
];

const ABREV = { fue: 'FUE', des: 'DES' } as const;

const limpio = (nombre: string) => norm(nombre).replace(/^(?:channel divinity|canalizar divinidad): /, '');
export const reglaEfecto = (nombre: string, ed: Edicion) => {
  const n = limpio(nombre), vale = (r: Regla) => r.nombre.test(n) && (!r.ed || r.ed === ed);
  return reglaCompanero(nombre, ed) ?? REGLAS.find(vale) ?? REGLAS_NIVEL.find(vale) ?? REGLAS_OPCION.find(vale) ?? REGLAS_SUELTAS.find(vale) ?? REGLAS_SUBCLASE.find(vale) ?? REGLAS_ELEGIDAS.find(vale) ?? REGLAS_MEJORA.find(vale) ?? REGLAS_ORIGEN.find(vale);
};

/** La receta leída del texto con lo que hace de verdad. Sin regla para ese rasgo, la misma. */
export function conEfectoDeRasgo(receta: RecetaRasgo, nombre: string, x: ContextoRasgo, gasto = ''): RecetaRasgo {
  const regla = reglaEfecto(nombre, x.ed);
  const base = receta.opciones?.[0];
  if (!regla || !base) return receta;
  const puesto = regla.pon(x);
  const lista = Array.isArray(puesto) ? puesto : [puesto];
  const opciones = lista.map((o): OpcionRasgo => {
    const r: OpcionRasgo = { ...base, ...o, lema: `${o.lema}${gasto && o.coste !== 0 ? `; ${o.coste ? gasto.replace('los que elijas de tus', `${o.coste} de tus`) : gasto}` : ''}` };
    // Una salvación que solo valía para lo que decía el texto no se queda en lo que ahora va sobre sí o sobre un aliado
    if (r.objetivos !== 'enemigo' || r.marca) { delete r.salvacion; if (!o.condicion) delete r.condicion; }
    // Una vez por turno o por descanso: la marca que dejó al usarlo
    const usado = r.unaVez && marcaUsado(nombre, r.unaVez === 'turno' ? nombre : r.mismaVez ?? r.texto);
    if (usado && !r.bloqueo && x.p.efectos?.some((ef) => ef.nombre === usado)) r.bloqueo = r.unaVez === 'turno' ? 'Ya lo has usado este turno' : `Ya lo has usado: vuelve con un descanso ${r.unaVez === 'largo' ? 'largo' : 'corto o largo'}`;
    return r;
  });
  // El estado que ya tiene se puede terminar desde la misma ventana
  const suyo = opciones.find((o) => o.objetivos === 'yo' && o.efecto)?.efecto?.nombre;
  const activo = suyo && x.p.efectos?.find((ef) => ef.nombre === suyo);
  const bloqueo = opciones.every((o) => o.bloqueo) ? opciones[0].bloqueo : undefined;
  const { soloTexto: _s, ...resto } = receta;
  return { ...resto, objetivos: opciones[0].objetivos ?? receta.objetivos, lema: opciones[0].lema, opciones, ...(activo ? { activo: { id: activo.id, nombre: activo.nombre } } : {}), ...(bloqueo ? { bloqueo } : {}) };
}
