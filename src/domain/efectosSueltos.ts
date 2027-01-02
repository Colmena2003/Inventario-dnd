// Rasgos de clase cuyo botón solo gastaba su acción y dejaba el texto: los elixires del alquimista, el Tercer ojo, el tótem
// espiritual del pastor, no caer de la magia de las sombras… Mismas piezas que efectosRasgo.ts, de cualquier nivel, y cada
// regla leída del compendio de su edición. Lo que la app no puede hacer cumplir va como nota o como pendiente.

import type { ContextoRasgo, Parche, Regla } from './efectosRasgo';
import { alMenos1, conSuma, dado, efecto, ESTE_TURNO, estado, golpe, hastaTurno, marca, nota, tiempo, ventaja, desventaja } from './piezasRasgo';
import { ATAQUE_TEMERARIO, FURIA } from './reglas';
import { SOBRECANAL_LISTO } from './sobrecanalizar';
import { infundidosDe } from './infusiones';
import { listaCon, norm } from './texto';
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
  // [2014] Restorative Reagents: «Whenever a creature drinks an experimental elixir you created, temporary hit points equal to 2d6 + your Intelligence modifier (minimum of 1)»
  const reactivos = !nuevo && !!suyo(p, /^restorative reagents$/), pvt = conSuma('2d6', hj().mod.int);
  const toma = (id: string, texto: string, lema: string, segundos: number, mods: Modificador[]): Parche => ({
    ...bebe, id, texto, lema: `${lema}${reactivos ? `, y ${pvt} PV temporales` : ''}`, cambio: lema, efecto: efecto(`Elixir: ${texto.toLowerCase()}`, tiempo(segundos), mods),
    ...(reactivos ? { dados: pvt, tipoDados: 'otra' as const, etiqueta: 'PV temporales', temporales: true } : {}),
  });
  const sana = conSuma(nuevo ? `${2 + k}d8` : '2d4', hj().mod.int), pies = [10, 15, 20][k], vuelo = [10, 20, 30][k];
  const frasco = suyo(p, /^experimental elixir$/), max = nuevo ? (nivel >= 15 ? 5 : nivel >= 9 ? 4 : nivel >= 5 ? 3 : 2) : nivel >= 15 ? 3 : nivel >= 6 ? 2 : 1;
  const gastados = frasco ? max - (frasco.usos ?? max) : 0;
  return [
    { ...bebe, id: 'curacion', texto: 'Curación', lema: `Quien lo bebe recupera ${sana} PV`, dados: sana, tipoDados: 'curacion', ...(reactivos ? { pendiente: `gana además ${pvt} PV temporales (Restorative Reagents).` } : {}) },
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

// ── Los objetos del artífice ─────────────────────────────────────────

/** Los que ha hecho o infundido y tiene a mano: lo que lleva otro es de su ficha, y lo tiene que devolver antes. */
const aMano = ({ e, p }: ContextoRasgo) => infundidosDe(e, p.id).filter((o) => o.propietario.tipo === 'alijo' || (o.propietario.tipo === 'personaje' && o.propietario.id === p.id));

/** [2024] Magic Item Tinker: cargar uno con un espacio, sacarle un espacio o cambiarlo por otro de sus planos. */
function retoques(x: ContextoRasgo): Parche[] {
  const mios = aMano(x).filter((o) => o.infusion!.creado), propio = { descripcion: undefined, objetivos: 'yo' as const, coste: 0 };
  const nada = (id: string, texto: string, lema: string, bloqueo: string): Parche => ({ ...propio, id, texto, lema, bloqueo });
  const conCargas = mios.filter((o) => o.cargasMax);
  return [
    ...(conCargas.length ? conCargas.map((o): Parche => ({
      ...propio, id: `cargar-${o.id}`, texto: `Cargar ${o.nombre}`, lema: 'Acción adicional y un espacio: recupera tantas cargas como su nivel', recurso: 'adicional', conEspacio: true, objetos: { ids: [o.id], hace: 'cargar' },
      ...((o.cargas ?? o.cargasMax!) >= o.cargasMax! ? { bloqueo: 'Tiene todas sus cargas' } : {}),
    })) : [nada('cargar', 'Cargar un objeto', 'Un espacio le devuelve tantas cargas como su nivel', 'No tiene a mano ningún objeto creado que use cargas')]),
    // «The slot is level 1 if the item is Common or level 2 if the item is Uncommon or Rare»
    ...(mios.length ? mios.flatMap((o): Parche[] => {
      const nivel = o.rareza === 'común' ? 1 : 2, objetos = { ids: [o.id], hace: 'acabar' as const };
      return [
        { ...propio, id: `vaciar-${o.id}`, texto: `Vaciar ${o.nombre}`, lema: `Acción adicional: desaparece y te da un espacio de nivel ${nivel}, hasta el descanso largo`, recurso: 'adicional', accion: 'crear', nivelEspacio: nivel, unaVez: 'largo', mismaVez: 'Vaciar', objetos },
        { ...propio, id: `cambiar-${o.id}`, texto: `Cambiar ${o.nombre}`, lema: 'Acción de Magia: se convierte en otro objeto de un plano que sepas', recurso: 'accion', unaVez: 'largo', mismaVez: 'Cambiar', objetos, pendiente: 'haz ahora el objeto nuevo desde su plano, en la ficha.' },
      ];
    }) : [nada('vaciar', 'Vaciar o cambiar un objeto', 'Lo conviertes en un espacio, o en otro objeto de tus planos', 'No tiene a mano ningún objeto creado con Replicate Magic Item')]),
  ];
}

/** [2024] Cheat Death: 20 PV por cada objeto infrecuente o raro que deshace. Uno, el que elija; varios, los más antiguos. */
function burlarMuerte(x: ContextoRasgo): Parche[] {
  const mios = aMano(x).filter((o) => o.infusion!.creado && o.rareza !== 'común');
  const con = (id: string, texto: string, l: typeof mios): Parche => ({
    ...cura(20 * l.length, `${listaCon(l.map((o) => o.nombre))} ${l.length > 1 ? 'desaparecen' : 'desaparece'} y te quedas con ${20 * l.length} PV`, enPie(x.p)), id, texto, sinAccion: true, objetos: { ids: l.map((o) => o.id), hace: 'acabar' },
  });
  // Los que se apuntaron a mano, sin pasar por su plano, no se sabe cuáles son: los quita quien juega
  if (!mios.length) return [1, 2, 3, 4, 5].map((n) => ({
    ...cura(20 * n, `Deshaces ${n} ${n > 1 ? 'objetos creados' : 'objeto creado'} con Replicate Magic Item y te quedas con ${20 * n} PV`, enPie(x.p)), id: `deshacer-${n}`, texto: `Deshacer ${n}`, sinAccion: true,
    pendiente: `se ${n > 1 ? `deshacen ${n} objetos infrecuentes o raros creados` : 'deshace un objeto infrecuente o raro creado'} con Replicate Magic Item: ${n > 1 ? 'quítalos' : 'quítalo'} de la ficha.`,
  }));
  return [...mios.map((o) => con(`deshacer-${o.id}`, `Deshacer ${o.nombre}`, [o])), ...mios.slice(1).map((_, i) => con(`deshacer-${i + 2}`, `Deshacer ${i + 2}`, mios.slice(0, i + 2)))];
}

// ── Lo que solo cobraba ──────────────────────────────────────────────

/** Revelation in Flesh: un punto por cada cambio, a la vez, durante 10 minutos. Las 15 maneras de juntarlos, de uno a los cuatro. */
function carneRevelada({ hj }: ContextoRasgo): Parche[] {
  const pies = hj().velocidad.caminar.total;
  const cambios: [string, string, string, Modificador[]][] = [
    ['ver', 'Ver lo invisible', 've lo invisible a 60 pies', [nota('Ve a las criaturas invisibles a 60 pies, si no tienen cobertura total')]],
    ['volar', 'Volar', `vuela ${pies} pies y flota`, [{ objetivo: 'vel:volar', texto: 'caminar' }, nota('Flota')]],
    ['nadar', 'Nadar', `nada ${2 * pies} pies y respira bajo el agua`, [{ objetivo: 'vel:nadar', texto: 'caminar ×2' }, nota('Respira bajo el agua')]],
    ['fluir', 'Escurrirse', 'pasa por huecos de 1 pulgada', [nota('Pasa por huecos de 1 pulgada sin apretarse, y con 5 pies de movimiento se libra de un agarre o de ataduras no mágicas')]],
  ];
  return Array.from({ length: 15 }, (_, i) => cambios.filter((_c, k) => (i + 1) & (1 << k))).sort((a, b) => a.length - b.length).map((l) => {
    const que = listaCon(l.map((c) => c[2]));
    return {
      ...estado('Revelación en la carne', `${que[0].toUpperCase()}${que.slice(1)} durante 10 minutos`, tiempo(10 * MINUTO), l.flatMap((c) => c[3])),
      id: l.map((c) => c[0]).join('-'), texto: l.length === 4 ? 'Los cuatro' : listaCon(l.map((c, k) => (k ? c[1].toLowerCase() : c[1]))), coste: l.length, libre: undefined,
    };
  });
}

const REGLAS_COBRADAS: Regla[] = [
  { nombre: /^revelation in flesh$/, pon: carneRevelada },
  // [XGE] «grant one kensei weapon you touch a bonus to attack and damage rolls… no effect on a magic weapon that already has a bonus»
  {
    nombre: /^sharpen the blade$/, pon: () => [1, 2, 3].map((n) => ({
      ...estado('Hoja afilada', `+${n} al ataque y al daño con un arma de kensei durante 1 minuto`, tiempo(MINUTO), [
        ...(['ataque:cac', 'ataque:dist', 'dano:cac', 'dano:dist'] as const).map((objetivo): Modificador => ({ objetivo, valor: n })), nota('Solo con el arma de kensei que has tocado, y nada si ya tiene bonificador mágico'),
      ]), id: `mas-${n}`, texto: `+${n}`, coste: n, libre: undefined,
    })),
  },
  // [2014, dominio de la Muerte] «extra necrotic damage… equals 5 + twice his or her cleric level»
  { nombre: /^touch of death$/, ed: '2014', pon: ({ nivel }) => golpe(`Al golpear cuerpo a cuerpo: +${5 + 2 * nivel} necrótico`, String(5 + 2 * nivel), 'necrótico', undefined, { sinAccion: true }) },
  // [2024] «Once per turn, when you use a maneuver, you can roll 1d8 and use the number rolled instead of expending a Superiority Die»
  { nombre: /^relentless$/, ed: '2024', usos: () => null, pon: () => ({ ...dado('1d8', 'En lugar del dado de superioridad'), lema: 'Al usar una maniobra, una vez por turno: tira 1d8 y usa ese número sin gastar un dado de superioridad', coste: 0, sinAccion: true, unaVez: 'turno' }) },
  { nombre: /^waxing and waning$/, pon: () => ({ lema: 'Acción adicional: cambias tu fase lunar', objetivos: 'yo', pendiente: 'elige la fase nueva en los conjuros de tu ficha (Fase lunar).' }) },
  { nombre: /^empowered healing$/, pon: () => ({ lema: 'Al curar tú o un aliado a 5 pies, una vez por turno: repites los dados que quieras de esa cura', objetivos: 'yo', sinAccion: true, unaVez: 'turno', pendiente: 'repite los dados de la cura que quieras y corrige los PV con lo que salga.' }) },
  { nombre: /^artisan's blessing$/, pon: () => ({ lema: 'Un rito de 1 hora: creas un objeto no mágico con algo de metal, de 100 po como mucho', objetivos: 'yo', sinAccion: true, pendiente: 'pon el objeto en tu inventario y quita metal o monedas por su valor.' }) },
];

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
  ...REGLAS_COBRADAS,
  { nombre: /^magic item tinker$/, ed: '2024', usos: () => null, pon: retoques },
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
    pon: (x) => {
      if (x.ed === '2024') return burlarMuerte(x);
      const puestas = aMano(x), con = (o?: (typeof puestas)[number]): Parche => ({ ...cura(1, `Acabas ${o ? `la infusión de ${o.nombre}` : 'una de tus infusiones'} y te quedas con 1 PV`, { recurso: 'reaccion', ...enPie(x.p), ...(o ? {} : { pendiente: 'se acaba una de tus infusiones: quítala de la ficha.' }) }) });
      return puestas.length ? puestas.map((o) => ({ ...con(o), id: `acabar-${o.id}`, texto: `Acabar la de ${o.nombre}`, objetos: { ids: [o.id], hace: 'acabar' as const } })) : con();
    },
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
  // Los que van con otra cosa y solo mueven: no gastan acción ni movimiento
  ...([
    [/^tactical shift$/, 'Al usar Second Wind con tu acción adicional'], [/^instinctive pounce$/, 'Con la acción adicional de entrar en Furia'],
    [/^relentless avenger$/, 'Al impactar con un ataque de oportunidad'],
  ] as const).map(([nombre, cuando]): Regla => ({
    nombre, usos: () => null,
    pon: ({ hj, ed }) => {
      const n = Math.floor(hj().velocidad.caminar.total / 2), venga = /relentless/.test(nombre.source), provoca = /pounce/.test(nombre.source);
      return { lema: `${cuando}: te mueves ${n} pies${provoca ? '' : ' sin ataques de oportunidad'}`, objetivos: 'yo', mueve: n, sinAccion: true, ...(venga && ed === '2024' ? { pendiente: 'la velocidad del objetivo es 0 hasta el final del turno.' } : {}) };
    },
  })),
  {
    // Lo gasta el conjuro que lance (sobrecanalizar.ts)
    nombre: /^overchannel$/, usos: () => null,
    pon: () => estado(SOBRECANAL_LISTO, 'Tu próximo conjuro de nivel 1 a 5 este turno hace el máximo de daño. La primera vez entre descansos largos es gratis; después recibes 2d12 necrótico por nivel del conjuro, y 1d12 más cada vez', ESTE_TURNO,
      [nota('Tu próximo conjuro de nivel 1 a 5 hace el máximo de daño')], { sinAccion: true, cambio: 'Tu próximo conjuro de nivel 1 a 5 hace el máximo de daño' }),
  },
  {
    // «When you use your Second Wind feature, you can choose up to three creatures within 60 feet… Each one regains hit points equal to your fighter level»
    nombre: /^rallying cry$/, ed: '2014', usos: () => null,
    pon: ({ nivel }) => ({ lema: `Al usar Second Wind: hasta tres aliados a 60 pies recuperan ${nivel} PV`, objetivos: 'otro', varios: 3, dados: String(nivel), tipoDados: 'curacion', sinAccion: true }),
  },
  {
    // «Whenever you use Flurry of Blows, you gain the benefit of the Disengage action, and your walking speed increases by 10 feet until the end of the current turn»
    nombre: /^drunken technique$/, ed: '2014', usos: () => null,
    pon: () => estado('Técnica del borracho', 'Al usar Flurry of Blows: no provocas ataques de oportunidad y +10 pies hasta el final del turno', ESTE_TURNO, [{ objetivo: 'noProvoca', valor: 1 }, { objetivo: 'vel:caminar', valor: 10 }], { sinAccion: true }),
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
    // «As a bonus action, you can spend 1 ki point… or take force damage equal to two rolls of your Martial Arts die. For 10 minutes, these spectral arms»
    nombre: /^arms of the astral self$/,
    pon: ({ marcial, hj }) => [
      { ...estado('Brazos astrales', 'Durante 10 minutos puedes golpear con ellos: de fuerza, con SAB y 5 pies más de alcance en tu turno', tiempo(10 * MINUTO), [nota('SAB en vez de FUE en pruebas y salvaciones de Fuerza')]), id: 'invocar', texto: 'Invocar los brazos', dados: undefined, salvacion: undefined },
      { ...golpe(`Al invocarlos, quien elijas a 10 pies salva DES o recibe 2${marcial} de fuerza`, `2${marcial}`, 'fuerza'), id: 'sacudir', texto: 'Dañar al invocarlos', coste: 0, sinAccion: true, marca: undefined, varias: true, salvacion: { car: 'des', cd: 8 + hj().competencia.total + hj().mod.sab, exito: 'sin daño' } },
    ],
  },
  {
    // «The target takes an extra 2d6 force damage» o «restoring 2d6 hit points»; 4d6 con Improved Defender
    nombre: /^arcane jolt$/, usos: ({ hj }) => ({ max: alMenos1(hj().mod.int), recarga: 'Descanso largo' }),
    pon: ({ p }) => {
      const dados = suyo(p, /^improved defender$/) ? '4d6' : '2d6';
      return [
        { ...golpe(`+${dados} de fuerza a quien acabas de golpear con un arma mágica, tú o tu defensor`, dados, 'fuerza'), id: 'danar', texto: 'Dañar', sinAccion: true, unaVez: 'turno' },
        { lema: `Alguien a 30 pies del objetivo recupera ${dados} PV`, objetivos: 'aliado', dados, tipoDados: 'curacion', id: 'curar', texto: 'Curar', sinAccion: true, unaVez: 'turno' },
      ];
    },
  },
  {
    // «If you use Reckless Attack, you can forgo any Advantage on one Strength-based attack roll… an extra 1d10»; 2d10 y dos efectos desde el 17
    nombre: /^brutal strike$/, ed: '2024', usos: () => null,
    pon: ({ p, nivel }) => {
      const dados = nivel >= 17 ? '2d10' : '1d10', cuantos = nivel >= 17 ? 'dos de estos efectos: el segundo, sin daño' : undefined;
      const lanzado = p.efectos?.some((x) => x.nombre === ATAQUE_TEMERARIO) ? {} : { bloqueo: 'Solo tras un Ataque temerario, renunciando a la ventaja' };
      const da = (id: string, texto: string, lema: string, ef?: Parche['efecto'], mas: Partial<Parche> = {}): Parche => ({
        ...golpe(`+${dados} del tipo del arma. ${lema}`, dados, undefined, ef), id, texto, sinAccion: true, unaVez: nivel >= 17 ? undefined : 'turno', ...(cuantos ? { pendiente: `puedes usar ${cuantos}.` } : {}), ...lanzado, ...mas,
      });
      const hasta = hastaTurno('inicio', p.id), mia = { lanzadorId: p.id };
      return [
        da('empujar', 'Golpe contundente', 'Lo empujas 15 pies y puedes seguirle la mitad de tu velocidad, sin ataques de oportunidad', undefined, { empuje: { pies: 15 } }),
        da('desjarretar', 'Golpe desjarretador', 'Su velocidad baja 15 pies hasta tu próximo turno', efecto('Desjarretado', hasta, [{ objetivo: 'velocidad', valor: -15 }], mia)),
        ...(nivel < 13 ? [] : [
          da('aturullar', 'Golpe tambaleante', 'Desventaja en su próxima salvación y sin ataques de oportunidad hasta tu próximo turno', efecto('Tambaleante', hasta, [{ objetivo: 'sinOportunidad' }, desventaja('su próxima salvación', 'salv:todas'), nota('La desventaja es solo para su próxima salvación')], mia)),
          da('hender', 'Golpe demoledor', 'El próximo ataque de otro contra él suma +5', efecto('Demolido', hasta, [nota(`El próximo ataque de otro contra él, +5 (no los de ${p.nombre.trim().split(/\s+/)[0]})`)], mia)),
        ]),
      ];
    },
  },
  {
    // «Once on each of your turns… The attack's target takes 1d6 piercing damage from the swarm» (1d8, derribar y cobertura con Mighty Swarm)
    nombre: /^gathered swarm$/, usos: () => null,
    pon: ({ p, hj }) => {
      const grande = !!suyo(p, /^mighty swarm$/), dados = grande ? '1d8' : '1d6', una = { sinAccion: true, unaVez: 'turno' as const };
      return [
        { ...golpe(`${dados} perforante a quien acabas de golpear`, dados, 'perforante'), id: 'picar', texto: 'Picaduras', ...una },
        { lema: `A quien acabas de golpear: salva FUE o lo mueves 15 pies${grande ? ' y lo derribas' : ''}`, objetivos: 'enemigo', id: 'arrastrar', texto: 'Arrastrarlo', dados: undefined, salvacion: { car: 'fue', cd: hj().conjuros?.cd.total ?? 8 + hj().competencia.total + hj().mod.sab, exito: 'no le afecta' }, empuje: { pies: 15 }, ...(grande ? { condicion: 'Derribado' } : {}), ...una },
        { ...(grande ? estado('Cubierto por el enjambre', 'El enjambre te mueve 5 pies y te da media cobertura hasta tu próximo turno', hastaTurno('inicio'), [{ objetivo: 'ca', valor: 2 }, { objetivo: 'salv:des', valor: 2 }]) : { lema: 'El enjambre te mueve 5 pies', objetivos: 'yo' as const }), id: 'moverte', texto: 'Moverte', dados: undefined, pendiente: 'muévete 5 pies en el mapa: no gasta tu movimiento.', ...una },
      ];
    },
  },
  {
    // «When you enter your rage, you can choose one weapon… it deals an extra 1d6 damage of the chosen type»; 2d6 con Demiurgic Colossus
    nombre: /^elemental cleaver$/, usos: () => null,
    pon: ({ p }) => {
      const dados = suyo(p, /^demiurgic colossus$/) ? '2d6' : '1d6', furioso = p.efectos?.some((x) => x.nombre === FURIA) ? {} : { bloqueo: 'Solo en Furia' };
      const tipos = ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'], nombre = (t: string) => `Arma elemental: ${t}`;
      return tipos.map((t) => ({
        id: t, texto: t.charAt(0).toUpperCase() + t.slice(1), lema: `Tu arma hace daño de ${t}, y +${dados}`, cambio: `Su arma hace daño de ${t}, y +${dados}`, objetivos: 'yo' as const, sinAccion: true, sustituye: tipos.filter((x) => x !== t).map(nombre),
        efecto: efecto(nombre(t), tiempo(600), [{ objetivo: 'danoExtra', texto: `${dados} ${t}` }, nota(`Solo el arma imbuida: todo su daño es de ${t}, se puede lanzar (20/60 pies) y vuelve a tu mano`)], { mientras: FURIA }), ...furioso,
      }));
    },
  },
  {
    // «The first time each turn that you hit that target with a weapon attack, it takes an extra 1d6 damage… until you finish a short or long rest»
    nombre: /^slayer's prey$/, usos: () => null,
    pon: ({ p }) => marca('+1d6 de daño la primera vez que le des en cada turno', efecto('Presa del cazador de monstruos', DESCANSO, [], { lanzadorId: p.id, contra: { dano: '1d6', condicion: 'una vez por turno' } })),
  },
  {
    // «The next time you hit that creature on this turn with a weapon attack, all damage becomes force damage, and an extra 1d8 (2d8 at 11th level)»
    nombre: /^planar warrior$/, usos: () => null,
    pon: ({ p, nivel }) => {
      const dados = nivel >= 11 ? '2d8' : '1d8';
      return { ...marca(`Tu próximo golpe con arma de este turno contra él hace ${dados} más, y todo es de fuerza`, efecto('Guerrero planar', ESTE_TURNO, [], { lanzadorId: p.id, contra: { dano: dados, tipoDano: 'fuerza', condicion: 'tu próximo golpe de este turno, una vez por turno' } })), dados: undefined, pendiente: 'el daño del arma también es de fuerza: cuéntalo así al aplicarlo.' };
    },
  },
  {
    nombre: /^frenzy$/, ed: '2014', usos: () => null,
    pon: ({ p }) => ({ lema: 'En Furia: un ataque cuerpo a cuerpo con la adicional, desde el turno siguiente', objetivos: 'yo', ataques: 1, ...(p.efectos?.some((x) => x.nombre === FURIA) ? {} : { bloqueo: 'Solo en Furia' }), pendiente: 'cuando acabe la Furia, suma un nivel de agotamiento.' }),
  },
];
