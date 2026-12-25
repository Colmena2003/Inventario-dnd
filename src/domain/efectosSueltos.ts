// Rasgos de clase cuyo botón solo gastaba su acción y dejaba el texto: los elixires del alquimista, el Tercer ojo, el tótem
// espiritual del pastor, no caer de la magia de las sombras… Mismas piezas que efectosRasgo.ts, de cualquier nivel, y cada
// regla leída del compendio de su edición. Lo que la app no puede hacer cumplir va como nota o como pendiente.

import type { ContextoRasgo, Parche, Regla } from './efectosRasgo';
import { alMenos1, conSuma, dado, efecto, ESTE_TURNO, estado, marca, nota, tiempo, ventaja, desventaja } from './piezasRasgo';
import { FURIA } from './reglas';
import { norm } from './texto';
import type { Duracion, HabilidadPj, Modificador, Personaje } from './tipos';
import { HORA, MINUTO } from './uso';

/** La marca que deja Insightful Fighting: contra él, el Ataque furtivo no pide ventaja (furtivo.ts). */
export const PERSPICAZ = 'Combate perspicaz';

const DESCANSO: Duracion = { tipo: 'descanso', descanso: 'corto' };
const suyo = (p: Personaje, nombre: RegExp): HabilidadPj | undefined => p.habilidades?.find((h) => !h.conjuro && nombre.test(norm(h.nombre)));
const cura = (n: number, lema: string, mas: Partial<Parche> = {}): Parche => ({ lema, objetivos: 'yo', dados: String(n), tipoDados: 'curacion', ...mas });
const enPie = (p: Personaje) => (p.pvActual > 0 ? { bloqueo: 'Solo al caer a 0 PV' } : {});

// ── Elixir experimental ──────────────────────────────────────────────

/** El escalón de los niveles 9 y 15 de 2024: 0, 1 o 2. */
const escalon = (nivel: number) => (nivel >= 15 ? 2 : nivel >= 9 ? 1 : 0);

function elixires({ ed, nivel, p, hj }: ContextoRasgo): Parche[] {
  const nuevo = ed === '2024', k = nuevo ? escalon(nivel) : 0, bebe = { descripcion: undefined, objetivos: 'aliado' as const, recurso: nuevo ? 'adicional' as const : 'accion' as const };
  const toma = (id: string, texto: string, lema: string, segundos: number, mods: Modificador[]): Parche => ({ ...bebe, id, texto, lema, cambio: lema, efecto: efecto(`Elixir: ${texto.toLowerCase()}`, tiempo(segundos), mods) });
  const sana = conSuma(nuevo ? `${2 + k}d8` : '2d4', hj().mod.int), pies = [10, 15, 20][k], vuelo = [10, 20, 30][k];
  const frasco = suyo(p, /^experimental elixir$/), max = nuevo ? (nivel >= 15 ? 5 : nivel >= 9 ? 4 : nivel >= 5 ? 3 : 2) : nivel >= 15 ? 3 : nivel >= 6 ? 2 : 1;
  const gastados = frasco ? max - (frasco.usos ?? max) : 0;
  return [
    { ...bebe, id: 'curacion', texto: 'Curación', lema: `Quien lo bebe recupera ${sana} PV`, dados: sana, tipoDados: 'curacion' },
    toma('rapidez', 'Rapidez', `+${pies} pies de velocidad durante 1 hora`, HORA, [{ objetivo: nuevo ? 'velocidad' : 'vel:caminar', valor: pies }]),
    toma('resistencia', 'Resistencia', `+1 a la CA durante ${['10 minutos', '1 hora', '8 horas'][k]}`, [10 * MINUTO, HORA, 8 * HORA][k], [{ objetivo: 'ca', valor: 1 }]),
    toma('audacia', 'Audacia', `+1d4 a ataques y salvaciones durante ${['1 minuto', '10 minutos', '1 hora'][k]}`, [MINUTO, 10 * MINUTO, HORA][k], [{ objetivo: 'ataque', dado: '1d4' }, { objetivo: 'salv:todas', dado: '1d4' }]),
    toma('vuelo', 'Vuelo', `Vuela ${vuelo} pies durante 10 minutos`, 10 * MINUTO, [{ objetivo: 'vel:volar', valor: vuelo, fijar: true }]),
    ...(nuevo ? [] : [toma('transformacion', 'Transformación', 'Cambia de cuerpo como con Alter Self durante 10 minutos', 10 * MINUTO, [nota('Como Alter Self: elige aspecto, adaptación acuática o armas naturales')])]),
    { ...dado('1d6', 'Tabla del elixir'), id: 'tabla', texto: 'Tirar en la tabla', coste: 0, sinAccion: true, lema: `Qué elixir sale al hacerlo: 1 curación, 2 rapidez, 3 resistencia, 4 audacia, 5 vuelo, 6 ${nuevo ? 'el que elijas' : 'transformación'}` },
    {
      id: 'crear', texto: 'Hacer otro con un espacio', coste: 0, conEspacio: true, recurso: 'accion', objetivos: 'yo', lema: 'Gasta un espacio y tienes otro elixir, del efecto que quieras',
      ...(frasco && gastados > 0 ? { repone: { puntos: { habilidadId: frasco.id, n: 1 } } } : { bloqueo: 'Aún no has gastado ningún elixir' }),
    },
  ];
}

// ── El tótem espiritual ──────────────────────────────────────────────

const totem = (nivel: number): Parche[] => {
  const animal = (id: string, texto: string, lema: string, mods: Modificador[], mas: Partial<Parche> = {}): Parche => ({
    id, texto, lema, cambio: lema, objetivos: 'aliado', varios: 20, unico: true, efecto: efecto(`Tótem espiritual: ${texto.toLowerCase()}`, tiempo(MINUTO), [...mods, nota('Solo dentro de su aura, a 30 pies del espíritu')]), ...mas,
  });
  return [
    animal('oso', 'Oso', `${5 + nivel} PV temporales y ventaja en pruebas y salvaciones de Fuerza`, [ventaja('pruebas y salvaciones de Fuerza', 'prueba:fue', 'salv:fue')], { dados: String(5 + nivel), tipoDados: 'otra', etiqueta: 'PV temporales', temporales: true }),
    animal('halcon', 'Halcón', 'Ventaja en Percepción', [ventaja('Percepción', 'hab:percepcion')], { pendiente: 'cuando alguien ataque a un objetivo dentro del aura, tu reacción le da ventaja.' }),
    animal('unicornio', 'Unicornio', 'Ventaja para detectar criaturas en el aura', [nota('Ventaja en las pruebas para detectar a quien esté en el aura')], { pendiente: `al curar con un espacio de conjuro, cada uno que elijas en el aura recupera además ${nivel} PV.` }),
  ];
};

// ── Volver de 0 PV con una salvación ─────────────────────────────────

/** La salvación es suya: se tira aquí y, si la supera, el segundo botón le deja en pie y gasta el uso. */
const tumba = ({ p, ed, nivel, hj }: ContextoRasgo): Parche[] => {
  const pv = ed === '2024' ? alMenos1(hj().mod.car + nivel) : 1;
  return [
    { ...dado(conSuma('1d20', hj().salvaciones.car.total), 'Salvación de CAR'), id: 'salvar', texto: 'Tirar la salvación', coste: 0, sinAccion: true, lema: `Salvación de CAR: CD 5 más el daño recibido${ed === '2024' ? '' : '; no vale contra daño radiante ni un crítico'}`, ...enPie(p) },
    { ...cura(pv, `Te quedas con ${pv} PV`, enPie(p)), id: 'levantarse', texto: 'La supera', sinAccion: true },
  ];
};
const UNA_LARGO = () => ({ max: 1, recarga: 'Descanso largo' });

export const REGLAS_SUELTAS: Regla[] = [
  {
    nombre: /^experimental elixir$/, pon: elixires,
    usos: ({ ed, nivel }) => ({ max: ed === '2024' ? (nivel >= 15 ? 5 : nivel >= 9 ? 4 : nivel >= 5 ? 3 : 2) : nivel >= 15 ? 3 : nivel >= 6 ? 2 : 1, recarga: 'Descanso largo' }),
  },
  { nombre: /^spirit totem$/, pon: ({ nivel }) => totem(nivel) },
  { nombre: /^strength of the grave$/, ed: '2014', usos: UNA_LARGO, pon: tumba },
  { nombre: /^power of shadow$/, ed: '2024', usos: UNA_LARGO, pon: tumba },
  {
    // [2014] acaba una infusión, con la reacción; [2024, Cheat Death] deshace los objetos que quiera, 20 PV por cada uno
    nombre: /^soul of artifice$/, usos: () => null,
    pon: ({ p, ed }) => (ed === '2024'
      ? [1, 2, 3, 4, 5].map((n) => ({ ...cura(20 * n, `Deshaces ${n} ${n > 1 ? 'objetos creados' : 'objeto creado'} con Replicate Magic Item y te quedas con ${20 * n} PV`, enPie(p)), id: `deshacer-${n}`, texto: `Deshacer ${n}`, sinAccion: true, pendiente: `se ${n > 1 ? `deshacen ${n} objetos infrecuentes o raros creados` : 'deshace un objeto infrecuente o raro creado'} con Replicate Magic Item: quítalo${n > 1 ? 's' : ''} de la ficha.` }))
      : cura(1, 'Acabas una de tus infusiones y te quedas con 1 PV', { recurso: 'reaccion', pendiente: 'se acaba una de tus infusiones: quítala de la ficha.', ...enPie(p) })),
  },
  {
    // [2014] «You can't use the feature again until you finish a rest»
    nombre: /^the third eye$/, usos: () => ({ max: 1, recarga: 'Descanso corto' }),
    pon: ({ ed }) => {
      const pies = ed === '2024' ? 120 : 60, uno = (id: string, texto: string, lema: string, dura: Duracion, ...mods: Modificador[]): Parche => ({ ...estado(`Tercer ojo: ${texto.toLowerCase()}`, lema, dura, mods), id, texto });
      return [
        uno('oscuridad', 'Visión en la oscuridad', `Ves en la oscuridad hasta ${pies} pies`, DESCANSO, { objetivo: 'sentido:oscuridad', valor: pies, fijar: true }),
        ...(ed === '2024' ? [] : [uno('etereo', 'Vista etérea', 'Ves el plano etéreo a 60 pies', DESCANSO, nota('Ve el plano etéreo a 60 pies'))]),
        uno('lenguas', 'Comprensión mayor', 'Lees cualquier idioma', DESCANSO, nota('Lee cualquier idioma')),
        ed === '2024' ? uno('invisible', 'Ver invisibilidad', 'Lanzas See Invisibility sin gastar espacio: 1 hora', tiempo(HORA), nota('Ve lo invisible y el plano etéreo'))
          : uno('invisible', 'Ver invisibilidad', 'Ves lo invisible a 10 pies', DESCANSO, nota('Ve lo invisible a 10 pies, si está en su línea de visión')),
      ];
    },
  },
  {
    // Prueba enfrentada: la suya se tira aquí y la de Engaño la hace el Máster; si gana, se marca al enemigo
    nombre: /^insightful fighting$/, usos: () => null,
    pon: ({ hj }) => [
      { ...dado(conSuma('1d20', hj().habilidades.perspicacia.total), 'Perspicacia'), id: 'probar', texto: 'Tirar Perspicacia', lema: 'Perspicacia contra el Engaño de un enemigo que veas', pendiente: 'el objetivo tira Engaño (CAR); si ganas, márcalo con el mismo botón.' },
      { ...marca('Has ganado: 1 minuto de Ataque furtivo contra él sin necesitar ventaja', efecto(PERSPICAZ, tiempo(MINUTO), [nota('El Ataque furtivo de quien lo marcó no necesita ventaja, pero no vale con desventaja')])), id: 'marcar', texto: 'Has ganado', sinAccion: true },
    ],
  },
  {
    nombre: /^eye for detail$/, usos: () => null,
    pon: ({ hj }) => [
      { ...dado(conSuma('1d20', hj().habilidades.percepcion.total), 'Percepción'), id: 'percepcion', texto: 'Percepción', lema: 'Buscas a alguien o algo escondido' },
      { ...dado(conSuma('1d20', hj().habilidades.investigacion.total), 'Investigación'), id: 'investigacion', texto: 'Investigación', lema: 'Descubres o descifras una pista' },
    ],
  },
  {
    nombre: /^fast hands$/, usos: () => null,
    pon: ({ ed, hj }) => [
      { ...dado(conSuma('1d20', hj().habilidades.juegoDeManos.total), 'Juego de manos'), id: 'manos', texto: 'Juego de manos', lema: ed === '2024' ? 'Abres una cerradura, desarmas una trampa o robas un bolsillo' : 'Juego de manos, o tus herramientas de ladrón con una trampa o una cerradura' },
      { id: 'objeto', texto: ed === '2024' ? 'Utilizar un objeto' : 'Usar un objeto', lema: ed === '2024' ? 'Utilizas un objeto, o uno mágico que pida la acción de Magia' : 'Usas un objeto que pida la acción de Usar un objeto', objetivos: 'yo' },
    ],
  },
  { nombre: /^tempestuous magic$/, usos: () => null, pon: () => ({ lema: 'Antes o después de lanzar un conjuro de nivel 1 o más: vuelas 10 pies sin ataques de oportunidad', objetivos: 'yo', mueve: 10 }) },
  {
    nombre: /^skirmisher$/, usos: () => null,
    pon: ({ hj }) => { const n = Math.floor(hj().velocidad.caminar.total / 2); return { lema: `Un enemigo acaba su turno a 5 pies: te mueves ${n} pies sin ataques de oportunidad`, objetivos: 'yo', mueve: n }; },
  },
  {
    nombre: /^wings unfurled$/,
    pon: ({ hj }) => { const n = hj().velocidad.caminar.total; return estado('Alas desplegadas', `Vuelas ${n} pies hasta el final del turno`, ESTE_TURNO, [{ objetivo: 'vel:volar', valor: n, fijar: true }], { pendiente: 'va con el Paso del viento.' }); },
  },
  {
    nombre: /^adjust density$/, usos: () => null,
    pon: ({ p, nivel }) => {
      const mitad = efecto('Densidad: mitad de peso', tiempo(MINUTO), [{ objetivo: 'velocidad', valor: 10 }, desventaja('pruebas y salvaciones de Fuerza', 'prueba:fue', 'salv:fue'), nota('Salta el doble')], { concentracion: true, lanzadorId: p.id });
      const doble = efecto('Densidad: doble de peso', tiempo(MINUTO), [{ objetivo: 'velocidad', valor: -10 }, ventaja('pruebas y salvaciones de Fuerza', 'prueba:fue', 'salv:fue')], { concentracion: true, lanzadorId: p.id });
      const hasta = `a 30 pies, ${nivel >= 10 ? 'Enorme' : 'Grande'} o menor`, ligero = `+10 pies y desventaja en Fuerza (${hasta})`, pesado = `−10 pies y ventaja en Fuerza (${hasta})`;
      return [
        { id: 'aligerar', texto: 'Aligerar a un aliado', lema: ligero, cambio: ligero, objetivos: 'aliado', efecto: mitad },
        { id: 'cargar', texto: 'Hacer pesado a un aliado', lema: pesado, cambio: pesado, objetivos: 'aliado', efecto: doble },
        { ...marca(ligero, mitad), id: 'aligerar-enemigo', texto: 'Aligerar a un enemigo' },
        { ...marca(pesado, doble), id: 'cargar-enemigo', texto: 'Hacer pesado a un enemigo' },
      ];
    },
  },
  {
    nombre: /^blessing of the forge$/,
    pon: () => [
      { id: 'arma', texto: 'Un arma', lema: '+1 al ataque y al daño con el arma tocada', cambio: '+1 al ataque y al daño con un arma', objetivos: 'aliado', efecto: efecto('Bendición de la forja: arma', { tipo: 'descanso', descanso: 'largo' }, [{ objetivo: 'ataque:cac', valor: 1 }, { objetivo: 'ataque:dist', valor: 1 }, { objetivo: 'dano', valor: 1 }, nota('Solo con el arma bendecida, que cuenta como mágica')]) },
      { id: 'armadura', texto: 'Una armadura', lema: '+1 a la CA con la armadura tocada', cambio: '+1 a la CA', objetivos: 'aliado', efecto: efecto('Bendición de la forja: armadura', { tipo: 'descanso', descanso: 'largo' }, [{ objetivo: 'ca', valor: 1 }, nota('Solo con la armadura bendecida puesta')]) },
    ],
  },
  {
    // «Restore up to 100 hit points, divided as you choose»: a partes iguales entre los que elija
    nombre: /^clockwork cavalcade$/,
    pon: () => [1, 2, 3, 4, 5, 6].map((n): Parche => {
      const pv = Math.floor(100 / n);
      return { id: `entre-${n}`, texto: n > 1 ? `Entre ${n}` : 'A uno solo', lema: `${pv} PV ${n > 1 ? `a cada uno de ${n}` : 'a uno'}, en un cubo de 30 pies`, objetivos: 'aliado', dados: String(pv), tipoDados: 'curacion', ...(n > 1 ? { varios: n } : {}), pendiente: 'se reparan los objetos rotos del cubo y acaban los conjuros de nivel 6 o menos sobre quien elijas.' };
    }),
  },
  // Va con la Oleada de acción: no gasta nada más
  { nombre: /^arcane charge$/, usos: () => null, pon: () => ({ lema: 'Al usar Oleada de acción: te teletransportas hasta 30 pies', objetivos: 'yo', sinAccion: true }) },
  { nombre: /^telekinetic movement$/, pon: () => ({ lema: 'Mueves hasta 30 pies a un aliado que quiera, a 30 pies de ti', objetivos: 'otro', teleporta: 30 }) },
  {
    nombre: /^master transmuter$/, usos: UNA_LARGO,
    pon: ({ ed }) => {
      const nuevo = ed === '2024', piedra = nuevo ? 'tu piedra se deshace, salvo que gastes un espacio de nivel 7 o más.' : 'tu piedra se destruye hasta el descanso largo.';
      return [
        { id: 'panacea', texto: 'Panacea', lema: `Recupera ${nuevo ? 'la mitad de sus' : 'todos sus'} PV y se libra de maldiciones, enfermedades y venenos`, objetivos: 'aliado', curaParte: nuevo ? 0.5 : 1, tipoDados: 'curacion', quita: nuevo ? ['Envenenado', 'Petrificado'] : ['Envenenado'], pendiente: `quita a mano las maldiciones; ${piedra}` },
        { id: 'revivir', texto: 'Devolver la vida', lema: 'Raise Dead sin gastar espacio: vuelve con 1 PV', objetivos: 'otro', dados: '1', tipoDados: 'curacion', resucita: true, pendiente: `−4 a ataques, salvaciones y pruebas, que baja 1 con cada descanso largo; ${piedra}` },
        { id: 'transformar', texto: 'Gran transformación', lema: 'Cambias un objeto no mágico en otro de tamaño, masa y valor parecidos, en 10 minutos', objetivos: 'yo', pendiente: piedra },
        { id: 'juventud', texto: 'Devolver la juventud', lema: `Rejuvenece 3d10 años${nuevo ? ' y pierde todo el agotamiento' : ''}`, objetivos: 'aliado', dados: '3d10', tipoDados: 'otra', etiqueta: 'Años', pendiente: nuevo ? `quítale el agotamiento en su ficha; ${piedra}` : piedra },
      ];
    },
  },
  {
    nombre: /^frenzy$/, ed: '2014', usos: () => null,
    pon: ({ p }) => ({ lema: 'En Furia: un ataque cuerpo a cuerpo con la adicional, desde el turno siguiente', objetivos: 'yo', ataques: 1, ...(p.efectos?.some((x) => x.nombre === FURIA) ? {} : { bloqueo: 'Solo en Furia' }), pendiente: 'cuando acabe la Furia, suma un nivel de agotamiento.' }),
  },
];
