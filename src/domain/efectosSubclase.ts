// Rasgos que dan nombre a su subclase y cuyo botón solo gastaba el uso: el doble ilusorio del Engaño, el santuario del
// Crepúsculo, el castigo de los genios… Mismas piezas que efectosSueltos.ts, y cada regla leída del compendio de su edición.
// Lo que la app no puede hacer cumplir va como nota o como pendiente. Puro.

import { HABILIDADES } from './catalogo';
import type { ContextoRasgo, Parche, Regla } from './efectosRasgo';
import { CASTIGO_PROTECTOR, SANTUARIO_CREPUSCULAR } from './mediaCobertura';
import { alMenos1, conSuma, efecto, ESTE_TURNO, estado, golpe, hastaTurno, marca, nota, temporales, tiempo } from './piezasRasgo';
import { FURIA } from './reglas';
import { norm } from './texto';
import type { Modificador } from './tipos';
import { HORA, MINUTO } from './uso';

const tiene = ({ p }: ContextoRasgo, nombre: RegExp) => !!p.habilidades?.some((h) => !h.conjuro && nombre.test(norm(h.nombre)));
const activo = ({ p }: ContextoRasgo, nombre: string) => !!p.efectos?.some((x) => x.nombre === nombre);
/** Ya encendido, lo que toca es lo que permite, no volver a encenderlo: la primera opción pasa al final. */
const ordena = (ya: boolean, [crear, ...resto]: Parche[]) => (ya ? [...resto, crear] : [crear, ...resto]);
const cdConjuros = (x: ContextoRasgo) => x.hj().conjuros?.cd.total ?? 8 + x.pb + x.hj().mod.car;
const resiste = (...tipos: string[]): Modificador[] => tipos.map((texto) => ({ objetivo: 'resistencia', texto }));
const inmuneA = (...cs: string[]): Modificador[] => cs.map((texto) => ({ objetivo: 'inmuneCondicion', texto }));

const DANOS_DRACONICOS = ['ácido', 'frío', 'fuego', 'relámpago', 'veneno'];
export const DUPLICADO = 'Duplicado ilusorio';

/** Mientras dura, lo que permite cada turno sale al lado, sin volver a gastar Canalizar divinidad. */
function duplicidad(x: ContextoRasgo): Parche[] {
  const { p, ed, nivel } = x, nuevo = ed === '2024', mejor = tiene(x, /^improved duplicity$/), ya = activo(x, DUPLICADO);
  const cuantos = !nuevo && mejor ? 'hasta cuatro duplicados' : 'un duplicado', sin = ya ? {} : { bloqueo: 'Crea antes el duplicado' };
  return ordena(ya, [
    {
      id: 'crear', texto: 'Crear el duplicado', recurso: nuevo ? 'adicional' : 'accion', objetivos: 'yo', lema: `Creas ${cuantos} a 30 pies durante 1 minuto`, cambio: `Crea ${cuantos} de sí mismo`,
      efecto: efecto(DUPLICADO, tiempo(MINUTO), [nota('Lanzas conjuros como si estuvieras en su sitio, con tus propios sentidos')], nuevo ? {} : { concentracion: true }),
    },
    {
      // «when both you and your illusion are within 5 feet of a creature that can see the illusion, you have advantage on attack rolls against that creature»
      ...marca(`El duplicado${nuevo && mejor ? '' : ' y tú estáis'} a 5 pies de él: ventaja en tus ataques este turno`, efecto('Distraído por el duplicado', ESTE_TURNO, nuevo && mejor ? [nota('Tus aliados también tienen ventaja contra él')] : [], { lanzadorId: p.id, contra: { ventaja: true } })),
      id: 'distraer', texto: 'Distraer', coste: 0, sinAccion: true, ...sin,
    },
    { id: 'mover', texto: 'Mover el duplicado', coste: 0, recurso: 'adicional', objetivos: 'yo', lema: 'Lo mueves 30 pies, sin alejarlo más de 120 de ti', ...sin },
    ...(nuevo && tiene(x, /^trickster's transposition$/) ? [{ id: 'cambiar', texto: 'Cambiarte por él', coste: 0, sinAccion: true, objetivos: 'yo' as const, mueve: 120, lema: 'Al crearlo o moverlo, os cambiáis de sitio: elige su casilla', ...sin }] : []),
    // «When the illusion ends, you or a creature of your choice within 5 feet of it regains a number of Hit Points equal to your Cleric level»
    ...(nuevo && mejor ? [{ id: 'curar', texto: 'Al acabar: curar', coste: 0, sinAccion: true, objetivos: 'aliado' as const, dados: String(nivel), tipoDados: 'curacion' as const, lema: `Quien elijas a 5 pies del duplicado recupera ${nivel} PV`, ...sin }] : []),
  ]);
}

function santuario(x: ContextoRasgo): Parche[] {
  const ya = activo(x, SANTUARIO_CREPUSCULAR);
  const dentro = { coste: 0, sinAccion: true, objetivos: 'aliado' as const, ...(ya ? {} : { bloqueo: 'Crea antes el santuario' }) }, pvt = conSuma('1d6', x.nivel);
  const cubre = tiene(x, /^twilight shroud$/);
  return ordena(ya, [
    {
      ...estado(SANTUARIO_CREPUSCULAR, `Una esfera de 30 pies que va contigo durante 1 minuto${cubre ? ', con media cobertura para los tuyos' : ''}`, tiempo(MINUTO),
        [nota('Luz tenue a 30 pies. Quien acabe dentro su turno gana PV temporales o se libra de estar hechizado o asustado')]), id: 'crear', texto: 'Crear el santuario', dados: undefined, temporales: undefined,
    },
    { ...temporales(pvt), ...dentro, id: 'aliviar', texto: 'PV temporales', lema: `Quien acaba su turno dentro gana ${pvt} PV temporales` },
    { ...dentro, id: 'calmar', texto: 'Calmar', dados: undefined, temporales: undefined, lema: 'Quien acaba su turno dentro deja de estar hechizado o asustado', quita: ['Hechizado', 'Asustado'] },
  ]);
}

/** Uno de los cuatro genios justo después de Divine Smite, con un uso de Canalizar divinidad. */
function castigoElemental(x: ContextoRasgo): Parche[] {
  const cd = cdConjuros(x), una = { sinAccion: true };
  return [
    {
      ...marca('El objetivo del castigo queda agarrado por la tierra y apresado', efecto('Aplastado por la tierra', { tipo: 'indefinida' }, [nota(`Agarrado y apresado: se suelta con una prueba CD ${cd}`)], { lanzadorId: x.p.id }), { condicion: 'Apresado' }),
      id: 'dao', texto: 'Dao', ...una,
    },
    {
      ...estado('Forma del djinni', 'Te teletransportas 30 pies y resistes golpes, cortes y pinchazos hasta el final de tu próximo turno', hastaTurno('fin', x.p.id),
        [...resiste('contundente', 'cortante', 'perforante'), ...inmuneA('agarrado', 'derribado', 'apresado')], { mueve: 30 }), id: 'djinni', texto: 'Djinni', ...una,
    },
    { ...golpe('El objetivo del castigo y otro a 30 pies de ti: 2d4 de fuego a cada uno', '2d4', 'fuego', undefined, { varias: true, maxCriaturas: 2 }), id: 'efreeti', texto: 'Efreeti', ...una },
    {
      id: 'marid', texto: 'Marid', ...una, objetivos: 'enemigo', varias: true, lema: 'El objetivo del castigo y quien quieras a 10 pies: salvan FUE o salen despedidos 15 pies y caen',
      salvacion: { car: 'fue', cd, exito: 'no le afecta' }, condicion: 'Derribado', empuje: { pies: 15 },
    },
  ];
}

/** Un vínculo telepático con una criatura: el anterior acaba. */
const telepatia = (x: ContextoRasgo): Parche => {
  const millas = alMenos1(x.hj().mod.car);
  return marca(`Habláis con la mente ${x.nivel} minutos, a ${millas === 1 ? 'una milla' : `${millas} millas`} como mucho`, efecto('Vínculo telepático', tiempo(x.nivel * MINUTO), [nota(`Se entiende con ${x.p.nombre.trim().split(/\s+/)[0]} si comparten idioma`)], { lanzadorId: x.p.id }), { objetivos: 'enemigo' });
};

const SOMBRA = 'Sombra capturada';

export const REGLAS_SUBCLASE: Regla[] = [
  {
    // [2014] «capture its shadow using your reaction. You retain this shadow until you use it or you finish a long rest. You can use the shadow as an action… lasts for 1 hour»
    nombre: /^mantle of whispers$/,
    pon: (x) => {
      const ya = activo(x, SOMBRA);
      return ordena(ya, [
        { ...estado(SOMBRA, 'Muere un humanoide a 30 pies: te guardas su sombra hasta usarla o hasta un descanso largo', { tipo: 'descanso', descanso: 'largo' }, [nota('Con una acción te da el aspecto de quien murió')]), id: 'capturar', texto: 'Capturar la sombra', recurso: 'reaccion' },
        {
          ...estado('Mantle of Whispers', 'Gastas la sombra: 1 hora con el aspecto de quien murió y lo que contaría a un conocido', tiempo(HORA),
            [nota('+5 a Engaño contra la Perspicacia de quien sospeche'), nota('Se acaba antes con una acción adicional')]),
          id: 'usar', texto: 'Ponerte su aspecto', coste: 0, recurso: 'accion', sustituye: [SOMBRA], ...(ya ? {} : { bloqueo: 'Captura antes una sombra' }),
        },
      ]);
    },
  },
  { nombre: /^invoke duplicity$/, pon: duplicidad },
  { nombre: /^twilight sanctuary$/, pon: santuario },
  { nombre: /^elemental smite$/, ed: '2024', pon: castigoElemental },
  {
    // [2024] «When you spend at least 1 Sorcery Point… only once per turn». Honed Spellfire (14): el nivel a los PV temporales y 1d8 de daño
    nombre: /^spellfire burst$/, ed: '2024', usos: () => null,
    pon: ({ p, nivel, hj }) => {
      const mejor = !!p.habilidades?.some((h) => !h.conjuro && norm(h.nombre) === 'honed spellfire');
      const d = mejor ? '1d8' : '1d4', pv = conSuma('1d4', hj().mod.car + (mejor ? nivel : 0)), una = { sinAccion: true, unaVez: 'turno' as const };
      return [
        { ...golpe(`Al gastar puntos de hechicería: ${d} radiante a una criatura a 30 pies`, d, 'radiante'), id: 'radiante', texto: 'Fuego radiante', ...una },
        { ...golpe(`Al gastar puntos de hechicería: ${d} de fuego a una criatura a 30 pies`, d, 'fuego'), id: 'fuego', texto: 'Fuego ardiente', ...una },
        { ...temporales(pv), id: 'vigor', texto: 'Llamas que fortalecen', objetivos: 'aliado', lema: `Al gastar puntos de hechicería: tú o alguien a 30 pies gana ${pv} PV temporales`, ...una },
      ];
    },
  },
  {
    // [2024] «When you activate your Rage and as a Bonus Action while your Rage is active, you can teleport up to 60 feet… once per Rage… 150 feet… up to six willing creatures»
    nombre: /^travel along the tree$/, ed: '2024', usos: () => null,
    pon: ({ p }) => {
      const solo = p.efectos?.some((x) => x.nombre === FURIA) ? {} : { bloqueo: 'Solo en Furia' };
      return [
        { id: 'corto', texto: '60 pies', lema: 'Te teletransportas hasta 60 pies', objetivos: 'yo', recurso: 'adicional', mueve: 60, ...solo },
        { id: 'largo', texto: '150 pies', lema: 'Una vez por Furia: hasta 150 pies, con quien lleves', objetivos: 'yo', recurso: 'adicional', mueve: 150, ...solo },
        { id: 'llevar', texto: 'Llevar a otros', lema: 'Con el viaje de 150 pies: hasta seis que tenías a 10 pies llegan a 10 pies de tu destino', objetivos: 'aliado', varios: 6, sinAccion: true, teleporta: 170, ...solo },
      ];
    },
  },
  {
    // [2024] «When you use your Flash of Genius, you or a willing creature… can teleport up to 30 feet… as part of that same Reaction»
    nombre: /^ingenious movement$/, ed: '2024', usos: () => null,
    pon: () => [
      { id: 'yo', texto: 'Tú', lema: 'Al usar Flash of Genius: te teletransportas hasta 30 pies', objetivos: 'yo', sinAccion: true, mueve: 30 },
      { id: 'otro', texto: 'Otro', lema: 'Al usar Flash of Genius: alguien a 30 pies se teletransporta hasta 30', objetivos: 'aliado', sinAccion: true, teleporta: 30 },
    ],
  },
  {
    // [2024] «When you use Bloodthirst and teleport… takes damage equal to your Intelligence modifier; the same as the damage Resistance granted by your choice in Dread Allegiance»
    nombre: /^aura of malevolence$/, ed: '2024', usos: () => null,
    pon: ({ p, hj }) => {
      const tipo = p.habilidades?.find((h) => norm(h.nombre) === 'dread allegiance')?.resistenciaElegida, n = Math.max(0, hj().mod.int);
      return { ...golpe(`Al teletransportarte con Bloodthirst: ${n} de daño a quien quieras a 10 pies de donde sales o de donde llegas`, String(n), tipo, undefined, { varias: true }), sinAccion: true,
        ...(tipo ? {} : { bloqueo: 'Elige antes tu dios en Dread Allegiance' }), pendiente: 'este daño no hace caso de la resistencia.' };
    },
  },
  { nombre: /^telepathic speech$/, usos: () => null, pon: telepatia },
  { nombre: /^awakened mind$/, ed: '2024', usos: () => null, pon: telepatia },
  {
    // «The chosen creatures can magically understand you, regardless of the language you speak, for 1 hour»
    nombre: /^universal speech$/,
    pon: ({ hj }) => { const n = alMenos1(hj().mod.car); return { lema: `Hasta ${n} a 60 pies te entienden hables lo que hables, 1 hora`, objetivos: 'aliado', varios: n, cambio: 'Entiende todo lo que dice, en cualquier idioma', efecto: efecto('Habla universal', tiempo(HORA), [nota('Entiende a quien le habló, en cualquier idioma')]) }; },
  },
  {
    // «choose one skill or tool. For 10 minutes, you have proficiency with the chosen skill or tool»
    nombre: /^knowledge of the ages$/, ed: '2014',
    pon: ({ hj }) => HABILIDADES.filter(([id]) => !hj().habilidades[id].competente).map(([id, nombre]) => (
      { ...estado(`Saber de las eras: ${nombre}`, `Competencia en ${nombre} durante 10 minutos`, tiempo(10 * MINUTO), [{ objetivo: 'compHab', texto: id }]), id, texto: nombre })),
  },
  {
    // «if you start your turn charmed or frightened, you can expend a Psionic Energy die and end every effect»
    nombre: /^guarded mind$/, pon: () => ({ lema: 'Al empezar tu turno: dejas de estar hechizado o asustado', objetivos: 'yo', sinAccion: true, quita: ['Hechizado', 'Asustado'], dados: undefined }),
  },
  {
    // «you can spend 1 sorcery point to gain resistance to that damage type for 1 hour»
    nombre: /^elemental affinity\b/, ed: '2014',
    pon: ({ p, texto }) => {
      const nombres = [texto.split('\n')[0], ...(p.habilidades ?? []).map((h) => h.nombre).filter((n) => /^dragon ancestor\b/i.test(n))];
      const suyo = nombres.map((n) => n.match(/\(([^()]+)\)$/)?.[1]).find((t) => t && DANOS_DRACONICOS.includes(t));
      return (suyo ? [suyo] : DANOS_DRACONICOS).map((t) => ({ ...estado(`Afinidad elemental: ${t}`, `Al lanzar un conjuro de ${t}: lo resistes durante 1 hora`, tiempo(HORA), resiste(t), { sinAccion: true }), id: norm(t), texto: `Resistir ${t}` }));
    },
  },
  {
    // «reduce your flying speed to 30 feet for 1 hour and choose a number of creatures within 30 feet equal to 3 + your Charisma modifier»
    nombre: /^wind soul$/,
    pon: ({ hj }) => { const n = alMenos1(3 + hj().mod.car); return { lema: `Hasta ${n} a 30 pies vuelan 30 pies durante 1 hora; tú, también 30`, objetivos: 'otro', varios: n, tambienYo: true, cambio: 'Vuela 30 pies', efecto: efecto('Alma del viento', tiempo(HORA), [{ objetivo: 'vel:volar', valor: 30, fijar: true }]) }; },
  },
  {
    // «shroud yourself with shadows for 1 minute… You have the Invisible condition… You can use your Flurry of Blows without expending any Focus Points»
    nombre: /^cloak of shadows$/, ed: '2024',
    pon: () => estado('Manto de sombras', 'Invisible durante 1 minuto, aunque ataques', tiempo(MINUTO), [nota('Atraviesas a otros como terreno difícil y la Ráfaga de golpes no gasta concentración. Acaba si terminas tu turno en luz brillante')], { condicionYo: 'Invisible' }),
  },
  {
    nombre: /^inspiring movement$/, usos: () => null,
    pon: ({ hj }) => { const n = Math.floor(hj().velocidad.caminar.total / 2); return { lema: `Un enemigo acaba su turno a 5 pies: te mueves ${n} pies sin ataques de oportunidad`, objetivos: 'yo', mueve: n, pendiente: 'un aliado a 30 pies puede usar su reacción para moverse la mitad de su velocidad, también sin provocar.' }; },
  },
  {
    // «if you hit a creature with an opportunity attack, the target's speed is reduced to 0 until the end of the current turn»
    nombre: /^hold the line$/, usos: () => null,
    pon: () => ({ ...marca('Le has dado con un ataque de oportunidad: su velocidad es 0 hasta el final del turno', efecto('Clavado en el sitio', ESTE_TURNO, [{ objetivo: 'velocidad', valor: 0, fijar: true }])), sinAccion: true }),
  },
  {
    // «that creature takes psychic damage equal to half your paladin level if it starts its turn there»
    nombre: /^aura of conquest$/, usos: () => null,
    pon: ({ nivel }) => ({ ...golpe(`Empieza su turno asustado de ti a ${nivel >= 18 ? 30 : 10} pies: ${Math.floor(nivel / 2)} de daño psíquico, y no se mueve`, String(Math.floor(nivel / 2)), 'psíquico', efecto('Aura de conquista', ESTE_TURNO, [{ objetivo: 'velocidad', valor: 0, fijar: true }])), sinAccion: true }),
  },
  {
    // «Whenever you cast Divine Smite, you and your allies have Half Cover while in your Aura of Protection… until the start of your next turn»
    nombre: /^smite of protection$/, usos: () => null,
    pon: ({ p }) => ({ ...estado(CASTIGO_PROTECTOR, 'Tras Divine Smite: media cobertura para ti y los tuyos dentro de tu aura, hasta tu próximo turno', hastaTurno('inicio', p.id), []), sinAccion: true }),
  },
  {
    // «Up to three creatures of your choice that you can see within 60 feet of you each take force damage equal to half your wizard level»
    nombre: /^deflecting shroud$/, usos: () => null,
    pon: ({ nivel }) => ({ ...golpe(`Al usar Arcane Deflection: ${Math.floor(nivel / 2)} de fuerza a hasta tres a 60 pies`, String(Math.floor(nivel / 2)), 'de fuerza', undefined, { varias: true, maxCriaturas: 3 }), sinAccion: true }),
  },
  {
    // «Once per turn when you deal damage to a creature or object with a wizard spell, you can spend one power surge to deal extra force damage»
    nombre: /^power surge$/, usos: ({ hj }) => ({ max: alMenos1(hj().mod.int), recarga: 'Descanso largo' }),
    pon: ({ nivel }) => ({ ...golpe(`A quien acabas de dañar con un conjuro: ${Math.floor(nivel / 2)} de fuerza más`, String(Math.floor(nivel / 2)), 'de fuerza'), sinAccion: true, unaVez: 'turno', pendiente: 'tras un descanso largo empiezas con una oleada; ganas otra al deshacer un conjuro con Dispel Magic o Counterspell.' }),
  },
  {
    // «One target of the spell gains a number of Temporary Hit Points equal to 2d8 plus your Cleric level»
    nombre: /^modify magic$/, ed: '2024',
    pon: ({ nivel }) => [
      { ...temporales(conSuma('2d8', nivel)), id: 'fortificar', texto: 'Fortificar', objetivos: 'aliado', sinAccion: true, lema: `Un objetivo del conjuro gana ${conSuma('2d8', nivel)} PV temporales` },
      { id: 'tenaz', texto: 'Tenaz', objetivos: 'yo', sinAccion: true, dados: '1d6', tipoDados: 'otra', etiqueta: 'menos a su salvación', temporales: undefined, lema: 'Alguien supera la salvación de tu conjuro: réstale 1d6 a esa tirada' },
    ],
  },
];
