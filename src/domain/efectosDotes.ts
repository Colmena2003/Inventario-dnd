// Lo que hacen en la mesa las dotes, además de gastar su acción y su uso: la parte de REGLAS_ORIGEN (efectosOrigen.ts) que
// es de ellas. Cada regla está leída del compendio de su edición. Lo que está siempre puesto va en pasivasDote.ts; lo que
// cambia una tirada ya hecha, en respuestasRasgo.ts y atajosDano.ts; lo que se ofrece al recibir un golpe, en proteger.ts
// y contraataque.ts.

import { resistenciasDeFamiliar } from './elegirDote';
import { nivelDeMarca } from './pagosDote';
import type { ContextoRasgo, Parche, Regla } from './efectosRasgo';
import { alMenos1, conSuma, desventaja, efecto, ESTE_TURNO, estado, golpe, hastaTurno, inspira, invisible, marca, nota, temporales, tiempo, ventaja } from './piezasRasgo';
import { total } from './dados';
import type { Edicion } from './ediciones';
import { nivelTotal } from './reglas';
import { tallaMayor } from './empuje';
import { NOMBRE_CAR } from './catalogo';
import { norm } from './texto';
import type { Caracteristica, HabilidadPj, Modificador } from './tipos';
import { MINUTO } from './uso';

const SIN_USOS = () => null;
const PB_LARGO = ({ pb }: ContextoRasgo) => ({ max: pb, recarga: 'Descanso largo' });
const UNA_LARGO = () => ({ max: 1, recarga: 'Descanso largo' });
const MENTALES: Caracteristica[] = ['int', 'sab', 'car'];
/** «The ability increased by this feat»: la que subió. Las fichas de antes no la guardan: la mejor de las que pudo subir. */
const mod = ({ hj, subida }: ContextoRasgo, ...cars: Caracteristica[]) => (subida ? hj().mod[subida] : Math.max(...cars.map((c) => hj().mod[c])));
const mejorMental = (x: ContextoRasgo) => mod(x, ...MENTALES);
/** Los dados que se leen del texto son de otra de sus opciones. */
const SIN_DADOS = { dados: undefined, tipoDados: undefined, etiqueta: undefined } as const;
/** Va con lo que ya ha hecho: ni gasta otra acción ni otro uso. */
const DESPUES = { coste: 0, sinAccion: true } as const;

/** [2024, FRHoF] Dragon's Terror: lo tienen el iniciado (acción) y, como adicional, Dragonscarred. */
const terrorDragon = ({ p, pb, hj }: ContextoRasgo): Parche => ({
  id: 'terror', texto: 'Terror de dragón', lema: 'Una criatura a 30 pies salva SAB o queda asustada hasta el final de tu próximo turno', objetivos: 'enemigo',
  salvacion: { car: 'sab', cd: 8 + pb + hj().mod.sab, exito: 'no le afecta' }, condicion: 'Asustado', duracionFallo: hastaTurno('fin', p.id),
});

/** El último conjuro que ha lanzado, con el nivel del espacio: de él dependen muchas dotes de escuela. */
function ultimoConjuro({ e, p }: ContextoRasgo, escuela?: RegExp): { h: HabilidadPj; nivel: number } | null {
  for (const x of e.registro ?? []) {
    if (x.quien !== p.id) continue;
    if (x.tipo === 'lanzamiento' && !x.lanzamiento.rasgo) {
      const h = p.habilidades?.find((y) => y.id === x.lanzamiento.habilidadId);
      return h?.conjuro && (!escuela || escuela.test(norm(h.conjuro.escuela ?? ''))) ? { h, nivel: x.lanzamiento.nivelEspacio } : null;
    }
    // Los de ataque no dejan tarjeta, solo su tirada: cuentan con el nivel del conjuro
    if (x.tipo === 'tirada' && / · ataque/.test(norm(x.tirada.motivo ?? ''))) {
      const h = p.habilidades?.find((y) => y.conjuro && norm(x.tirada.motivo ?? '').startsWith(`${norm(y.nombre)} · ataque`));
      if (h?.conjuro) return !escuela || escuela.test(norm(h.conjuro.escuela ?? '')) ? { h, nivel: h.conjuro.nivel } : null;
    }
  }
  return null;
}
/** Lo que salió la última vez que tiró eso: su total, si es su última tirada con ese motivo. */
const ultimaTirada = ({ e, p }: ContextoRasgo, motivo: RegExp): number | null => {
  const x = (e.registro ?? []).flatMap((l) => (l.quien !== p.id ? [] : l.tipo === 'tirada' ? [l.tirada] : l.tipo === 'lanzamiento' ? l.lanzamiento.tiradas.map((t) => t.tirada) : [])).find((t) => motivo.test(norm(t.motivo ?? '')));
  return x ? total(x) : null;
};
/** Interponer el escudo (Shield Master): devuelve lo que acaba de quitarle un efecto del que se salvó con Destreza. */
function interponer({ e, p }: ContextoRasgo): Parche {
  const lista = e.registro ?? [], mio = (l?: { personajeId: string }[]) => l?.find((o) => o.personajeId === p.id);
  let n = 0;
  for (const x of lista) {
    if (x.tipo !== 'lanzamiento' && x.tipo !== 'tirada') continue;
    if (x.quien === p.id && x.tipo === 'lanzamiento' && /^shield master/.test(norm(x.lanzamiento.nombre))) break;
    const g = (x.tipo === 'lanzamiento' ? x.lanzamiento.golpes : x.golpes)?.find((y) => y.personajeId === p.id);
    if (!g) continue;
    // El daño puede ir en su propia tirada, que responde a la tarjeta con las salvaciones
    const de = x.tipo === 'lanzamiento' ? x : lista.find((y) => y.id === x.respondeA);
    const s = de?.tipo === 'lanzamiento' ? (mio(de.lanzamiento.objetivos) as { salvacion?: { car: string; supera: boolean } } | undefined)?.salvacion : undefined;
    if (s?.car === 'des' && s.supera) n = Math.max(0, (g.pvAntes ?? 0) - (g.pvDespues ?? 0));
    break;
  }
  return {
    id: 'interponer', texto: 'Interponer el escudo', lema: `Reacción: has superado la salvación de DES y no recibes daño${n ? ` (recuperas esos ${n} PV)` : ''}`, objetivos: 'yo', recurso: 'reaccion',
    ...(n ? { dados: String(n), tipoDados: 'curacion' as const } : { bloqueo: 'Hace falta que lo último que te ha dañado sea una salvación de DES superada' }),
  };
}
const tipoDe = (h: HabilidadPj | undefined) => h?.tiradas?.find((t) => t.tipo === 'dano')?.etiqueta;

/** Uno o dos dados de golpe, a elegir. */
const conDadosGolpe = (texto: string, mas: (n: number) => Omit<Parche, 'id' | 'texto' | 'dadoGolpe'>, suma = 0): Parche[] =>
  [1, 2].map((n) => ({ id: `golpe-${n}`, texto: n === 1 ? 'Un dado de golpe' : 'Dos dados de golpe', dadoGolpe: { de: 'yo' as const, n, mas: suma }, ...mas(n), lema: `${texto}: ${n === 1 ? 'uno' : 'dos'}` }));

/** Un ataque con la acción adicional o la reacción, dicho con lo que tiene que haber pasado antes. */
const ataqueDeMas = (lema: string, mas: Partial<Parche> = {}): Parche => ({ lema, objetivos: 'yo', ataques: 1, ...mas });
/** Lanza un conjuro de 1 acción pagándolo con la adicional: la dote da otra acción, solo para él (como War Caster). */
const conjuroConAdicional = (nombre: string, lema: string, ...notas: string[]): Parche =>
  estado(nombre, lema, ESTE_TURNO, [{ objetivo: 'acciones', valor: 1 }, ...notas.map(nota)], { recurso: 'adicional' });

/**
 * [2024, RHW] Las dotes oscuras: «Immediately after you make a D20 Test and roll a 1 on the d20… (DC 13 plus your
 * Proficiency Bonus)». La salvación es de quien la lleva: la tira y, si la falla, se lo pone.
 */
const maldicion = (car: Caracteristica, que: string, si: Omit<Parche, 'lema'> & { lema?: string }) => (x: ContextoRasgo): Parche[] => {
  const cd = 13 + x.pb, s = x.hj().salvaciones[car].total;
  return [
    { id: 'uno', texto: 'He sacado un 1', lema: `Tras un 1 natural en un d20: salvación de ${NOMBRE_CAR[car]} CD ${cd} o ${que}`, objetivos: 'yo', dados: conSuma('1d20', s), tipoDados: 'otra', etiqueta: `Salvación de ${NOMBRE_CAR[car]} (CD ${cd})`, ...DESPUES },
    { id: 'falla', texto: 'La he fallado', lema: que.charAt(0).toUpperCase() + que.slice(1), objetivos: 'yo', ...si, ...DESPUES },
  ];
};
const quedas = (nombre: string, condicion: string, momento: 'inicio' | 'fin', ...mods: Modificador[]): Omit<Parche, 'lema'> =>
  ({ condicionYo: condicion, efecto: efecto(nombre, hastaTurno(momento), mods) });

/** Su efecto no está en el botón, sino donde hace falta: en la tirada, al recibir un golpe, en el conjuro. El botón lo recuerda. */
const SALEN_SOLAS: [RegExp, string, Edicion?][] = [
  [/^adept of the white robes$/, 'Reacción: cuando alguien a 30 pies recibe daño, sale al recibir el golpe. Gasta un espacio y resta sus d6'],
  [/^arcane omens$/, 'Reacción: sale en la salvación fallada, tuya o de un aliado. Suma 1d4'],
  [/^bountiful luck$/, 'Reacción: sale en la tirada del aliado que saca un 1. La repite'],
  [/^defensive duelist$/, 'Reacción: sale al recibir un golpe cuerpo a cuerpo. Suma tu competencia a la CA'],
  [/^divination adept$/, 'Reacción: sale en la tirada de quien veas. Le da ventaja o desventaja'],
  [/^familiar friend$/, 'Sale en tu prueba de una habilidad en la que seas competente, con el familiar a 5 pies. Le da ventaja'],
  [/^gift of the metallic dragon$/, 'Reacción: sale al recibir un golpe tú o un aliado a 5 pies. Suma tu competencia a la CA'],
  [/^greater mark of warding$/, 'Reacción: sale cuando atacan a un aliado. Da desventaja a ese ataque'],
  [/^guile of the cloud giant$/, 'Reacción: sale al recibir un golpe. Resistencia a su daño y te teletransportas hasta 30 pies'],
  [/^mage slayer$/, 'Reacción: sale cuando alguien a 5 pies lanza un conjuro. Le atacas', '2014'],
  [/^mage slayer$/, 'Sale en la salvación fallada de Inteligencia, Sabiduría o Carisma: la superas', '2024'],
  [/^mark of sentinel$/, 'Reacción: sale cuando golpean a un aliado a 5 pies. Cambias de sitio y recibes tú el golpe'],
  [/^protection$/, 'Reacción: sale cuando atacan a un aliado a 5 pies y llevas escudo. Da desventaja a ese ataque'],
  [/^second chance$/, 'Reacción: sale al recibir un golpe. Quien ataca repite el d20'],
  [/^sentinel$/, 'Reacción: sale cuando alguien a 5 pies ataca a otro. Le atacas', '2014'],
  [/^sharp eye$/, 'Sale en tu prueba de Buscar o Estudiar. Le da ventaja'],
  [/^spell resistant$/, 'Sale en la salvación fallada contra un conjuro o un efecto mágico. Suma 1d6'],
  [/^survivor$/, 'Reacción: sale en la salvación fallada contra Hechizado o Asustado. Suma tu competencia. En la iniciativa, repite un 9 o menos'],
  [/^transmuted anatomy$/, 'Reacción: sale en la salvación fallada de Constitución. Suma 1d4'],
  [/^vampire hunter$/, 'Reacción: sale al recibir daño necrótico. Lo reduce'],
  [/^warlike familiar$/, 'Reacción de tu familiar: sale cuando atacan a alguien a 5 pies de él. Suma tu competencia a la CA'],
  [/^boon of misty escape$/, 'Sale al caer a 0 PV'],
  [/^keen mind$/, 'Estudias como acción adicional', '2024'],
  [/^observant$/, 'Buscas como acción adicional', '2024'],
];

export const REGLAS_DOTES: Regla[] = [
  // ── Inspiración heroica (2024) ──
  { nombre: /^arcane artist$/, pon: () => inspira('Al lanzar un conjuro de ilusión, un aliado a 30 pies gana Inspiración heroica') },
  { nombre: /^arcane undertaker$/, pon: () => inspira('Al estabilizar a alguien con la acción de Ayudar, ganas Inspiración heroica', { objetivos: 'yo' }) },
  { nombre: /^lords' alliance agent$/, usos: SIN_USOS, pon: () => inspira('Una vez por turno, tras un crítico: un aliado a 30 pies gana Inspiración heroica') },
  { nombre: /^musician$/, usos: SIN_USOS, pon: ({ pb }) => inspira(`Al acabar un descanso, tocas y hasta ${pb} aliados ganan Inspiración heroica`, { varios: pb }) },
  { nombre: /^purple dragon rook$/, pon: ({ pb }) => inspira(`Al tirar la iniciativa, hasta ${pb} criaturas a 30 pies ganan Inspiración heroica`, { objetivos: 'aliado', varios: pb }) },
  { nombre: /^tireless reveler$/, pon: () => inspira('Cuando un aliado a 60 pies gasta su Inspiración heroica, tú ganas una', { objetivos: 'yo' }) },
  {
    nombre: /^cult of the dragon initiate$/, usos: () => ({ max: 1, recarga: 'Descanso corto' }),
    pon: (x) => [{ ...terrorDragon(x), coste: 0 }, { ...inspira('Al asustar a una criatura, ganas Inspiración heroica (una vez por descanso)', { objetivos: 'yo' }), id: 'inspirado', texto: 'Inspirado por el miedo' }],
  },
  { nombre: /^dragonscarred$/, pon: (x) => ({ ...terrorDragon(x), lema: 'Tras hacer daño en tu turno: una criatura a 30 pies salva SAB o queda asustada hasta el final de tu próximo turno' }) },
  // ── Un ataque o un agarre con la adicional ──
  { nombre: /^crossbow expert$/, ed: '2014', pon: () => ({ lema: 'Tras atacar con un arma de una mano, un ataque con la ballesta de mano como acción adicional', objetivos: 'yo', ataques: 1 }) },
  { nombre: /^tavern brawler$/, ed: '2014', pon: () => ({ lema: 'Tras golpear sin armas o con un arma improvisada, intentas agarrarlo como acción adicional', objetivos: 'yo', ataques: 1, pide: { comun: 'agarrar' } }) },
  {
    nombre: /^grappler$/, ed: '2014',
    pon: ({ p, hj }) => ({
      lema: 'Inmovilizas a quien tienes agarrado: tras ganar otra prueba de agarre, los dos quedáis apresados', objetivos: 'enemigo', marca: true, condicion: 'Apresado', condicionYo: 'Apresado',
      dados: conSuma('1d20', hj().habilidades.atletismo.total), tipoDados: 'otra', etiqueta: 'Atletismo', pendiente: 'si su Atletismo o Acrobacias lo iguala o lo supera, quita Apresado a los dos.',
      efecto: efecto('Inmovilizado', { tipo: 'indefinida' }, [nota('Los dos apresados hasta que acabe el agarre')], { lanzadorId: p.id }),
    }),
  },
  {
    // «You can take a Reaction to cast a spell at the creature rather than making an Opportunity Attack»: la reacción paga su acción
    nombre: /^war caster$/,
    pon: () => estado('Conjuro de oportunidad', 'En vez de un ataque de oportunidad, lanzas un conjuro de 1 acción solo contra quien se va', ESTE_TURNO, [{ objetivo: 'acciones', valor: 1 }, nota('Solo para un conjuro de 1 acción contra quien ha provocado el ataque')]),
  },
  // Sobre un ataque ya tirado sale en su daño (atajosDano.ts); aquí se enciende antes de un conjuro con salvación, que tira el daño de una vez
  { nombre: /^boon of exquisite radiance$/, usos: UNA_LARGO, pon: () => estado('Radiancia poderosa', 'Antes de lanzar: los dados radiantes de tus conjuros de este turno cuentan su máximo', ESTE_TURNO, [nota('Vale para una tirada de daño: apágalo después')], { sinAccion: true }) },
  { nombre: /^boon of poison mastery$/, usos: SIN_USOS, pon: () => estado('Envenenador perfecto', 'Antes de lanzar: los dados de veneno de tus conjuros de este turno cuentan su máximo', ESTE_TURNO, [nota('Una vez por turno: vale para una tirada de daño')], { sinAccion: true, unaVez: 'turno' }) },
  {
    nombre: /^mythal touched$/,
    pon: (x) => {
      const cd = 8 + x.pb + mejorMental(x);
      const tras = { coste: 0, sinAccion: true };
      return [
        { id: 'tabla', texto: 'Tirar en la tabla', lema: 'Cuando te da un ataque de conjuro o fallas una salvación contra uno: 1d20 en la tabla del Mythal', objetivos: 'yo', dados: '1d20', tipoDados: 'otra', etiqueta: 'Tabla del Mythal' },
        { id: 'estallido', texto: '1–2: estallido', lema: 'Todos a 15 pies, tú también: 1d8 de fuerza por nivel del conjuro; DES, mitad', objetivos: 'enemigo', varias: true, salvacion: { car: 'des', cd, exito: 'mitad de daño' }, pendiente: 'cada uno recibe 1d8 de fuerza por nivel del conjuro; mitad si salva.', ...tras },
        { id: 'aturde', texto: '11–13: aturde', lema: `Quien lanzó el conjuro salva CON o queda aturdido hasta el final de su próximo turno; tú también (CD ${cd})`, objetivos: 'enemigo', salvacion: { car: 'con', cd, exito: 'no le afecta' }, condicion: 'Aturdido', duracionFallo: hastaTurno('fin'), pendiente: 'tira tú también CON.', ...tras },
        { ...estado('Guarda del Mythal', '+2 a la CA durante 1 minuto, también contra el conjuro que la despertó', tiempo(MINUTO), [{ objetivo: 'ca', valor: 2 }]), id: 'ca', texto: '14–17: +2 a la CA', ...tras },
      ];
    },
  },
  { nombre: /^arcane infiltrator$/, pon: () => ({ lema: 'Esquivas como acción adicional', objetivos: 'yo', comunes: ['esquivar'] }) },
  {
    nombre: /^boon of looming shadows$/,
    pon: () => [
      { id: 'silueta', texto: 'Silueta danzante', lema: 'Esquivas como acción adicional', objetivos: 'yo', comunes: ['esquivar'] },
      { ...estado('Estirón sombrío', 'Al Atacar: +10 pies de alcance cuerpo a cuerpo hasta el final del turno', ESTE_TURNO, [nota('+10 pies de alcance cuerpo a cuerpo')]), id: 'estiron', texto: 'Estirón sombrío', sinAccion: true },
    ],
  },
  { nombre: /^boon of speed$/, pon: () => ({ lema: 'Te retiras como acción adicional y dejas de estar agarrado', objetivos: 'yo', comunes: ['retirarse'], quita: ['Agarrado'] }) },
  {
    nombre: /^vampire's plaything$/,
    pon: () => [{ id: 'correr', texto: 'Correr', lema: 'Corres como acción adicional', objetivos: 'yo', comunes: ['correr'] }, { id: 'retirarse', texto: 'Retirarse', lema: 'Te retiras como acción adicional', objetivos: 'yo', comunes: ['retirarse'] }],
  },
  { nombre: /^spell subterfuge$/, usos: (x) => ({ max: alMenos1(mejorMental(x)), recarga: 'Descanso largo' }), pon: () => ({ lema: 'Tras lanzar con un espacio, corres y te escondes como acción adicional', objetivos: 'yo', comunes: ['correr'], pide: { comun: 'esconderse' } }) },
  { nombre: /^baleful scion$/, pon: ({ pb }) => ({ ...golpe(`+1d6+${pb} necrótico a quien acabas de herir, y te curas lo mismo`, `1d6+${pb}`, 'necrótico'), drena: true }) },
  { nombre: /^bloodlust$/, pon: ({ hj }) => ({ lema: 'Tras golpear a una criatura ensangrentada, gastas un dado de golpe y te curas', objetivos: 'yo', tipoDados: 'curacion', dadoGolpe: { de: 'yo', mas: hj().mod.con } }) },
  { nombre: /^durable$/, ed: '2024', pon: () => ({ lema: 'Gastas un dado de golpe y te curas lo que salga', objetivos: 'yo', tipoDados: 'curacion', dadoGolpe: { de: 'yo' } }) },
  {
    nombre: /^light bringer$/, usos: () => ({ max: 1, recarga: 'Descanso corto' }),
    pon: () => [
      { id: 'sol', texto: 'Curarte al sol', lema: 'A la luz del sol, gastas un dado de golpe y te curas lo que salga', objetivos: 'yo', recurso: 'adicional', tipoDados: 'curacion', dadoGolpe: { de: 'yo' } },
      { id: 'luz', texto: 'Luz solar', lema: 'Al lanzar Light: su luz es luz solar (una vez por descanso largo)', objetivos: 'yo', ...DESPUES, unaVez: 'largo', pendiente: 'la luz de Light es luz solar.' },
    ],
  },
  {
    nombre: /^healer$/,
    pon: ({ ed, pb, e }) => (ed === '2024'
      ? { lema: `Con un kit de sanador: el herido a 5 pies gasta un dado de golpe y recupera lo que salga +${pb}`, objetivos: 'aliado', tipoDados: 'curacion', dadoGolpe: { de: 'objetivo', mas: pb } }
      // [2014] 1d6 + 4 + sus dados de golpe: tantos como su nivel, y cada uno con el suyo
      : e.personajes.length ? [
        { id: 'curar', texto: 'Curar', lema: 'Con un kit de sanador: 1d6+4 PV más el nivel de quien curas (una vez por descanso cada uno)', objetivos: 'aliado', tipoDados: 'curacion', dados: '1d6+4', masNivelObjetivo: true },
        { id: 'estabilizar', texto: 'Estabilizar', lema: 'Con un kit de sanador, a quien está a 0 PV: queda estable y recupera 1 PV', objetivos: 'aliado', tipoDados: 'curacion', dados: '1', soloCaidos: true },
      ] : { lema: '', objetivos: 'aliado' }),
  },
  {
    nombre: /^boon of recovery$/, usos: () => ({ max: 10, recarga: 'Descanso largo' }),
    pon: ({ hj, p }) => [
      { id: 'vitalidad', texto: 'Recuperar vitalidad', lema: 'Gastas de tus diez d10 los que quieras y te curas lo que salga', objetivos: 'yo', libre: true, dadoPorPunto: 'd10', tipoDados: 'curacion' },
      {
        id: 'aguante', texto: 'Último aguante', lema: `Al caer a 0: te quedas con 1 PV y recuperas ${Math.floor(hj().pvMax.total / 2)} (una vez por descanso largo)`, objetivos: 'yo', coste: 0, sinAccion: true,
        dados: String(Math.floor(hj().pvMax.total / 2) + (p.pvActual <= 0 ? 1 : 0)), tipoDados: 'curacion', cambio: 'Último aguante usado hasta el próximo descanso largo', efecto: efecto('Último aguante usado', { tipo: 'descanso', descanso: 'largo' }, []),
      },
    ],
  },
  {
    nombre: /^boon of the bright sun$/,
    pon: ({ p }) => [
      { id: 'luz', texto: 'Presencia de luz', ...estado('Presencia de luz diurna', 'Luz solar a 30 pies hasta que la apagues', { tipo: 'indefinida' }, [nota('Luz solar a 30 pies: disipa la oscuridad mágica que toque'), nota('Al empezar tus turnos: 10 PV temporales a ti y a los aliados que veas dentro')]), sustituye: ['Presencia de luz diurna'] },
      { id: 'fortalecer', texto: 'Luz fortificante', lema: 'Al empezar tu turno, con la luz encendida: 10 PV temporales a los tuyos', objetivos: 'aliado', varios: 99, sinAccion: true, ...temporales('10'), ...(p.efectos?.some((x) => x.nombre === 'Presencia de luz diurna') ? {} : { bloqueo: 'Enciende antes la Presencia de luz' }) },
    ],
  },
  {
    nombre: /^boon of the night spirit$/,
    pon: () => [
      { ...invisible('Fundido con las sombras', 'En penumbra u oscuridad, invisible hasta que hagas algo', { tipo: 'indefinida' }, nota('Acaba al usar una acción, una adicional o la reacción')), id: 'fundirse', texto: 'Fundirse con las sombras' },
      { ...estado('Forma sombría', 'Mientras estés en penumbra u oscuridad: resistencia a todo menos a psíquico y radiante', { tipo: 'indefinida' }, [...['ácido', 'contundente', 'cortante', 'frío', 'fuego', 'fuerza', 'necrótico', 'perforante', 'relámpago', 'trueno', 'veneno'].map((t): Modificador => ({ objetivo: 'resistencia', texto: t })), nota('Apágalo al salir a la luz')]), id: 'forma', texto: 'Forma sombría', sinAccion: true },
    ],
  },
  { nombre: /^delicious pain$/, pon: () => estado('Piel curtida', 'Resistencia a contundente, perforante y cortante hasta tu próximo turno', hastaTurno('inicio'), ['contundente', 'perforante', 'cortante'].map((t) => ({ objetivo: 'resistencia' as const, texto: t }))) },
  { nombre: /^fade away$/, pon: () => invisible('Desvanecerse', 'Invisible hasta el final de tu próximo turno o hasta que ataques', hastaTurno('fin')) },
  {
    nombre: /^fairy trickster$/,
    pon: ({ p }) => ({ lema: 'Tras golpear, salva SAB o tiene desventaja en las salvaciones hasta el final de tu próximo turno', objetivos: 'enemigo', sinAccion: true, efectoFallo: efecto('Aturullado', hastaTurno('fin', p.id), [desventaja('salvaciones', 'salv:todas')], { lanzadorId: p.id }) }),
  },
  {
    nombre: /^knight of the crown$/,
    pon: () => ({ lema: 'Un aliado a 30 pies ataca con su reacción: +1d8 al daño si impacta', objetivos: 'otro', cambio: '+1d8 al daño del ataque que hace ahora', efecto: efecto('Orden de atacar', ESTE_TURNO, [{ objetivo: 'danoExtra', texto: '1d8', condicion: 'el ataque de la orden' }]) }),
  },
  { nombre: /^knight of the rose$/, pon: (x) => { const f = conSuma('1d8', x.pb + mod(x, 'con', 'car')); return { lema: `Alguien a 30 pies (o tú) gana ${f} PV temporales`, objetivos: 'aliado', ...temporales(f) }; } },
  { nombre: /^purple dragon commandant$/, pon: (x) => { const f = conSuma('2d6', mod(x, 'fue', 'sab', 'car')); return { lema: `Un aliado a 30 pies gana ${f} PV temporales`, objetivos: 'otro', ...temporales(f) }; } },
  {
    nombre: /^lordly resolve$/,
    pon: () => ({
      lema: 'Hasta tres a 60 pies se levantan y no pueden ser hechizados ni asustados durante 1 minuto', objetivos: 'aliado', varios: 3, quita: ['Derribado'], cambio: 'En pie, e inmune a Hechizado y Asustado',
      efecto: efecto('Resolución señorial', tiempo(MINUTO), [{ objetivo: 'inmuneCondicion', texto: 'hechizado' }, { objetivo: 'inmuneCondicion', texto: 'asustado' }]),
    }),
  },
  { nombre: /^love bites$/, pon: ({ p }) => ({ lema: 'A quien acabas de herir cuerpo a cuerpo: hechizado hasta tu próximo turno o hasta que le hagáis daño', objetivos: 'enemigo', marca: true, condicion: 'Hechizado', duracionFallo: hastaTurno('inicio', p.id) }) },
  { nombre: /^putrefy$/, pon: ({ p }) => ({ lema: 'A quien acabas de hacer daño necrótico: envenenado hasta tu próximo turno', objetivos: 'enemigo', marca: true, condicion: 'Envenenado', duracionFallo: hastaTurno('inicio', p.id) }) },
  { nombre: /^rebuke$/, pon: () => ({ lema: 'A quien acabas de hacer daño radiante, si es Enorme o menor: derribado', objetivos: 'enemigo', marca: true, condicion: 'Derribado' }) },
  {
    nombre: /^squire of solamnia$/,
    pon: () => estado('Golpe preciso', 'Ventaja en tu próximo ataque; si impacta, +1d8 al daño', ESTE_TURNO, [ventaja('tu próximo ataque', 'ataque:cac', 'ataque:dist'), { objetivo: 'danoExtra', texto: '1d8', condicion: 'el ataque con ventaja' }, nota('Si fallas, el uso no se gasta: devuélvelo')]),
  },
  {
    nombre: /^soul of the storm giant$/,
    pon: (x) => estado('Aura de vorágine', 'Hasta tu próximo turno: resistencia a relámpago y trueno, y te atacan con desventaja', hastaTurno('inicio'), [
      { objetivo: 'resistencia', texto: 'relámpago' }, { objetivo: 'resistencia', texto: 'trueno' }, nota('Los ataques contra ti tienen desventaja'),
      nota(`Quien empiece su turno a 10 pies: salvación de FUE (CD ${8 + x.pb + mod(x, 'fue', 'sab', 'car')}) o su velocidad a la mitad`),
    ]),
  },
  { nombre: /^tyro of the gauntlet$/, pon: () => ({ lema: 'Reacción: evitas que empujen o arrastren a un aliado a 5 pies', objetivos: 'otro', cambio: 'No le empujan ni le arrastran', efecto: efecto('Firme', ESTE_TURNO, [nota('No le pueden empujar ni arrastrar')]) }) },
  {
    nombre: /^portal jumper$/, usos: PB_LARGO,
    pon: ({ texto }) => ({ lema: 'Gastas 15 pies de movimiento y te teletransportas hasta 15 (una vez por turno)', objetivos: 'yo', sinAccion: true, gastaPies: 15, unaVez: 'turno', descripcion: texto }),
  },
  {
    nombre: /^greater aberrant mark$/,
    pon: ({ hj }) => [1, 2].map((n): Parche => ({
      id: n > 1 ? 'dos' : 'uno', texto: n > 1 ? 'Dos dados' : 'Un dado', lema: `Al lanzar un truco, gastas ${n > 1 ? 'dos dados' : 'un dado'} de golpe: PV temporales para ti y lo que salga, sin CON, de fuerza a una criatura a 30 pies`,
      objetivos: 'enemigo', marca: true, temporales: true, tipoDados: 'otra', etiqueta: 'PV temporales', dadoGolpe: { de: 'yo', mas: hj().mod.con, ...(n > 1 ? { n } : {}) }, tambienDana: 'fuerza',
    })),
  },
  {
    nombre: /^inspiring leader$/, usos: SIN_USOS,
    pon: (x) => {
      const n = nivelTotal(x.p) + (x.ed === '2024' ? mod(x, 'sab', 'car') : x.hj().mod.car);
      return { lema: `Hasta seis a 30 pies ganan ${n} PV temporales (${x.ed === '2024' ? 'al acabar un descanso' : '10 minutos de discurso, una vez por descanso cada uno'})`, objetivos: 'aliado', varios: 6, sinAccion: true, ...temporales(String(alMenos1(n))) };
    },
  },
  {
    nombre: /^chef$/, usos: ({ pb }) => ({ max: pb, recarga: 'Descanso largo' }),
    pon: ({ pb }) => ({ lema: `Alguien se come un bocado tuyo (acción adicional suya) y gana ${pb} PV temporales`, objetivos: 'aliado', sinAccion: true, ...temporales(String(pb)) }),
  },
  // El dado de más sale como botón en la tirada de daño (atajosDano.ts) y gasta el uso; aquí, el ataque tras la Resistencia incansable
  { nombre: /^orcish fury$/, usos: () => ({ max: 1, recarga: 'Descanso corto' }), pon: () => ataqueDeMas('Tras usar Relentless Endurance: un ataque con arma como reacción', { coste: 0, recurso: 'reaccion' }) },
  {
    nombre: /^charger$/, ed: '2024', usos: SIN_USOS,
    pon: ({ hj }) => [
      { ...golpe('Tras cargar 10 pies en línea recta: +1d8 al daño del golpe', '1d8'), id: 'dano', texto: 'Más daño' },
      { id: 'empuje', texto: 'Empujar', lema: 'Tras cargar 10 pies: empujas al objetivo 10 pies, si no es más de una talla mayor', objetivos: 'enemigo', marca: true, empuje: { pies: 10, tamanoMax: tallaMayor(hj().tamano) } },
    ],
  },
  {
    nombre: /^shield master$/, ed: '2024',
    pon: (x) => {
      const salvacion = { car: 'fue' as const, cd: 8 + x.pb + x.hj().mod.fue, exito: 'no le afecta' };
      return [
        { id: 'derribar', texto: 'Golpe de escudo: derribar', lema: 'Una vez por turno, al acertar cuerpo a cuerpo: salva FUE o cae', objetivos: 'enemigo', salvacion, condicion: 'Derribado', sinAccion: true },
        { id: 'empujar', texto: 'Golpe de escudo: empujar', lema: 'Una vez por turno, al acertar cuerpo a cuerpo: salva FUE o lo empujas 5 pies', objetivos: 'enemigo', salvacion, empuje: { pies: 5 }, sinAccion: true },
        interponer(x),
      ];
    },
  },
  // Empujar va dentro de la acción de Atacar: con un ataque suelto, sale con la adicional
  { nombre: /^shield master$/, ed: '2014', pon: (x) => [
    { id: 'empujar', texto: 'Empujar', lema: 'Tras atacar, empujas con el escudo a alguien a 5 pies como acción adicional', objetivos: 'yo', ataques: 1, pide: { comun: 'empujar' } },
    { id: 'derribar', texto: 'Derribar', lema: 'Tras atacar, derribas con el escudo a alguien a 5 pies como acción adicional', objetivos: 'yo', ataques: 1, pide: { comun: 'derribar' } },
    interponer(x),
  ] },
  {
    nombre: /^slasher$/, usos: SIN_USOS,
    pon: ({ p }) => [
      { id: 'tendon', texto: 'Cortar el tendón', ...marca('−10 pies de velocidad a quien has cortado, hasta tu próximo turno', efecto('Tendón cortado', hastaTurno('inicio', p.id), [{ objetivo: 'velocidad', valor: -10 }], { lanzadorId: p.id })) },
      { id: 'critico', texto: 'Crítico', ...marca('Tras un crítico cortante: desventaja en sus ataques hasta tu próximo turno', efecto('Herida grave', hastaTurno('inicio', p.id), [desventaja('ataques', 'ataque')], { lanzadorId: p.id })) },
    ],
  },
  {
    nombre: /^crusher$/, usos: SIN_USOS,
    pon: ({ p, hj }) => [
      { id: 'empuje', texto: 'Empujar', lema: 'Una vez por turno, al golpear con daño contundente: lo mueves 5 pies adonde quieras, si no es más de una talla mayor', objetivos: 'enemigo', marca: true, unaVez: 'turno', empuje: { pies: 5, libre: true, tamanoMax: tallaMayor(hj().tamano) } },
      { id: 'critico', texto: 'Crítico', ...marca('Tras un crítico contundente: todos con ventaja contra él hasta tu próximo turno', efecto('Aplastado', hastaTurno('inicio', p.id), [], { lanzadorId: p.id, contra: { ventaja: true, deTodos: true } })) },
    ],
  },
  { nombre: /^boon of irresistible offense$/, usos: SIN_USOS, pon: ({ hj }) => { const n = Math.max(hj().car.fue.total, hj().car.des.total); return golpe(`Con un 20 en el d20: +${n} de daño`, String(n)); } },
  {
    nombre: /^strike of the giants/,
    pon: ({ p, hj, pb, texto }) => {
      const cd = 8 + pb + Math.max(hj().mod.fue, hj().mod.con);
      const una = (id: string, nombre: string, dados: string, tipo: string | undefined, mas: Partial<Parche> & { que?: string } = {}): Parche => {
        const { que, ...resto } = mas;
        return resto.salvacion
          ? { id, texto: nombre, lema: `+${dados}${tipo ? ` de ${tipo}` : ''}; ${que}`, objetivos: 'enemigo', dados, tipoDados: 'dano', ...(tipo ? { etiqueta: tipo } : {}), ...resto }
          : { ...golpe(`+${dados}${tipo ? ` de ${tipo}` : ''} a quien acabas de golpear`, dados, tipo), id, texto: nombre };
      };
      const salva = (car: 'fue' | 'con' | 'sab') => ({ car, cd, exito: 'recibe el daño igual' });
      const lista = [
        una('cloud', 'Golpe de nube', '1d4', 'trueno', { que: 'salva SAB o eres invisible para él hasta tu próximo turno', salvacion: salva('sab'), efectoFallo: efecto('No te ve', hastaTurno('inicio', p.id), [nota('Acaba también si lanzas un conjuro')], { lanzadorId: p.id, contra: { ventaja: true, desventajaSuya: true, unaVez: true } }) }),
        una('fire', 'Golpe de fuego', '1d10', 'fuego'),
        una('frost', 'Golpe de escarcha', '1d6', 'frío', { que: 'salva CON o su velocidad es 0', salvacion: salva('con'), efectoFallo: efecto('Golpe de escarcha', hastaTurno('inicio', p.id), [{ objetivo: 'velocidadCero' }]) }),
        una('hill', 'Golpe de colina', '1d6', hj().ataques[0]?.tipo ?? 'contundente', { que: 'salva FUE o cae', salvacion: salva('fue'), condicion: 'Derribado' }),
        una('stone', 'Golpe de piedra', '1d6', 'fuerza', { que: 'salva FUE o lo empujas 10 pies', salvacion: salva('fue'), empuje: { pies: 10 } }),
        una('storm', 'Golpe de tormenta', '1d6', 'relámpago', { que: 'salva CON o ataca con desventaja', salvacion: salva('con'), efectoFallo: efecto('Golpe de tormenta', hastaTurno('inicio', p.id), [desventaja('ataques', 'ataque')]) }),
      ];
      const suyo = lista.filter((o) => new RegExp(`\\b${o.id} strike\\b`, 'i').test(texto.split('\n')[0]) || new RegExp(`\\(${o.id}`, 'i').test(texto.split('\n')[0]));
      return suyo.length === 1 ? suyo : lista;
    },
  },
  // ── Marcas del dragón y mejoras de otra dote ──
  {
    nombre: /^aberrant dragonmark$/, ed: '2014', usos: SIN_USOS,
    pon: (x) => {
      const n = ultimaTirada(x, /^aberrant dragonmark/), dado: Partial<Parche> = { objetivos: 'yo', tipoDados: 'otra' };
      return [
        { id: 'dado', texto: 'Tirar el dado', lema: 'Al lanzar con la marca su conjuro de nivel 1, gastas un dado de golpe: si sale par, PV temporales; si sale impar, daño a otro', ...dado, etiqueta: 'Par o impar', dadoGolpe: { de: 'yo' } },
        { id: 'par', texto: 'Par: PV temporales', lema: `Ganas ${n ?? 'esos'} PV temporales`, objetivos: 'yo', ...temporales(String(n ?? 0)), sinAccion: true, ...(n && n % 2 === 0 ? {} : { bloqueo: 'Tira antes el dado: solo si sale par' }) },
        { ...golpe(`${n ?? 'Ese'} de daño de fuerza a una criatura al azar a 30 pies; si no hay ninguna, a ti`, String(n ?? 0), 'fuerza'), id: 'impar', texto: 'Impar: daño', sinAccion: true, ...(n && n % 2 ? {} : { bloqueo: 'Tira antes el dado: solo si sale impar' }) },
      ];
    },
  },
  {
    // La reacción a la salvación de CON sale en la tirada (respuestasRasgo.ts); aquí, la oleada
    nombre: /^aberrant dragonmark$/, ed: '2024', usos: UNA_LARGO,
    pon: (x) => {
      const n = ultimaTirada(x, /^aberrant dragonmark/);
      return [
        { id: 'dado', texto: 'Oleada: tirar el dado', lema: 'Al lanzar el conjuro de nivel 1 de esta dote, gastas un dado de golpe: si sale par, PV temporales; si sale impar, daño a otro', objetivos: 'yo', tipoDados: 'otra', etiqueta: 'Par o impar', dadoGolpe: { de: 'yo' }, ...DESPUES },
        { id: 'par', texto: 'Par: PV temporales', lema: `Ganas ${n ?? 'esos'} PV temporales`, objetivos: 'yo', ...temporales(String(n ?? 0)), ...DESPUES, ...(n && n % 2 === 0 ? {} : { bloqueo: 'Tira antes el dado: solo si sale par' }) },
        { ...golpe(`${n ?? 'Ese'} de daño de fuerza a otra criatura a 30 pies; si no hay ninguna, a ti`, String(n ?? 0), 'fuerza'), id: 'impar', texto: 'Impar: daño', ...DESPUES, ...(n && n % 2 ? {} : { bloqueo: 'Tira antes el dado: solo si sale impar' }) },
      ];
    },
  },
  {
    nombre: /^greater mark of handling$/,
    pon: ({ p, pb, hj }) => [
      { id: 'domar', texto: 'Someter animal', lema: `Una bestia o monstruosidad a 30 pies salva SAB (CD ${8 + pb + hj().mod.sab}) o queda asustada hasta tu próximo turno`, objetivos: 'enemigo', soloTipos: ['bestia', 'monstruosidad'], salvacion: { car: 'sab', cd: 8 + pb + hj().mod.sab, exito: 'no le afecta' }, condicion: 'Asustado', duracionFallo: hastaTurno('inicio', p.id) },
      { id: 'montura', texto: 'Ordenar a la montura', lema: 'Tras golpear montado a alguien a 5 pies de ella: tu montura usa su reacción para moverse o atacar una vez', objetivos: 'yo', pendiente: 'mueve la montura hasta su velocidad o haz un ataque con ella: es su reacción.', ...DESPUES },
    ],
  },
  {
    nombre: /^greater mark of hospitality$/, usos: UNA_LARGO,
    pon: (x) => {
      const n = alMenos1(x.pb + Math.max(...MENTALES.map((c) => x.hj().mod[c])));
      return { lema: `Al lanzar Purify Food and Drink: los que elijas a 30 pies pierden un nivel de agotamiento y ganan ${n} PV temporales`, objetivos: 'aliado', varios: 99, sinAccion: true, ...temporales(String(n)), quitaAgotamiento: true };
    },
  },
  { nombre: /^greater mark of storm$/, usos: SIN_USOS, pon: () => estado('Ráfaga que te lleva', 'Al lanzar Gust of Wind sin espacio: vuelas a 60 pies mientras dure (1 minuto, con concentración)', tiempo(MINUTO), [{ objetivo: 'vel:volar', valor: 60, fijar: true }, nota('Acaba si acaba Gust of Wind')], { sinAccion: true }) },
  { nombre: /^greater mark of sentinel$/, usos: SIN_USOS, pon: () => ataqueDeMas('Al ponerte en el lugar de otro con Vigilant Guardian: un ataque con arma o sin armas en esa misma reacción', { sinAccion: true }) },
  {
    nombre: /^greater mark of passage$/, usos: SIN_USOS,
    pon: () => ({ lema: 'Al lanzar Misty Step sin espacio: hasta dos criaturas a 30 pies se teletransportan hasta 30 pies con su reacción', objetivos: 'otro', varios: 2, sinAccion: true, teleporta: 30 }),
  },
  // ── Al lanzar un conjuro de cierta escuela o de cierto daño (2024) ──
  {
    nombre: /^abjuration adept$/, usos: SIN_USOS,
    pon: (x) => {
      const c = ultimoConjuro(x, /abjur/), n = c && c.nivel > 0 ? 2 * c.nivel : 0;
      return { lema: n ? `Por ${c!.h.nombre}: alguien a 30 pies (o tú) gana ${n} PV temporales` : 'Al lanzar un conjuro de abjuración con un espacio: PV temporales por el doble de su nivel', objetivos: 'aliado', sinAccion: true, ...temporales(String(n)), ...(n ? {} : { bloqueo: 'Lanza antes un conjuro de abjuración con un espacio' }) };
    },
  },
  {
    nombre: /^necromancy adept$/, usos: SIN_USOS,
    pon: (x) => {
      const c = ultimoConjuro(x, /nigrom|necrom/), n = c?.nivel ?? 0;
      return conDadosGolpe(n ? `Por ${c!.h.nombre}: gastas dados de golpe y te curas lo que salga +${n}` : 'Al lanzar nigromancia con un espacio: gastas dados de golpe y te curas lo que salga más el nivel del espacio',
        () => ({ lema: '', objetivos: 'yo', sinAccion: true, tipoDados: 'curacion', ...(n ? {} : { bloqueo: 'Lanza antes un conjuro de nigromancia con un espacio' }) }), n);
    },
  },
  {
    nombre: /^transmutation adept$/, usos: SIN_USOS,
    pon: (x) => {
      const c = ultimoConjuro(x, /transmut/), n = 5 * (c?.nivel ?? 0);
      return estado('Aumento mágico', n ? `Por ${c!.h.nombre}: +${n} pies de velocidad este turno` : 'Al lanzar transmutación con un espacio en tu turno: +5 pies de velocidad por nivel', ESTE_TURNO, [{ objetivo: 'velocidad', valor: n }],
        { sinAccion: true, ...(n ? {} : { bloqueo: 'Lanza antes un conjuro de transmutación con un espacio' }) });
    },
  },
  {
    nombre: /^evocation adept$/, usos: SIN_USOS,
    pon: (x) => {
      const c = ultimoConjuro(x, /evoc/);
      return conDadosGolpe('Una vez por turno, a quien ha dañado tu evocación: gastas dados de golpe y los sumas al daño', () => ({ ...golpe('', '', tipoDe(c?.h)), sinAccion: true, unaVez: 'turno', ...(c ? {} : { bloqueo: 'Haz daño antes con un conjuro de evocación' }) }));
    },
  },
  { nombre: /^spellfire adept$/, usos: SIN_USOS, pon: () => conDadosGolpe('Una vez por turno, a quien dañas con un conjuro radiante: gastas dados de golpe y los sumas al daño', () => ({ ...golpe('', '', 'radiante'), sinAccion: true, unaVez: 'turno' })) },
  {
    // [2014, DSotDQ] «expend a number of Hit Dice equal to the level of the spell»
    nombre: /^adept of the black robes$/, usos: SIN_USOS,
    pon: (x) => {
      const c = ultimoConjuro(x), n = c?.nivel ?? 0;
      return { ...golpe(n ? `Cuando alguien a 60 pies falla la salvación contra ${c!.h.nombre}: gastas ${n} ${n === 1 ? 'dado' : 'dados'} de golpe y lo sumas a su daño` : 'Cuando alguien a 60 pies falla la salvación contra tu conjuro de daño: gastas tantos dados de golpe como su nivel', '', tipoDe(c?.h)), sinAccion: true, dadoGolpe: { de: 'yo', n: Math.max(1, n) }, ...(n ? {} : { bloqueo: 'Lanza antes un conjuro de nivel 1 o más' }) };
    },
  },
  { nombre: /^arcane overload$/, usos: UNA_LARGO, pon: (x) => ({ ...golpe(`+${x.pb} a una tirada de daño de tu evocación`, String(x.pb), tipoDe(ultimoConjuro(x, /evoc/)?.h)), sinAccion: true }) },
  {
    nombre: /^boon of spell recall$/, usos: SIN_USOS,
    pon: (x) => {
      const c = ultimoConjuro(x), nivel = c?.nivel ?? 0, vale = nivel >= 1 && nivel <= 4, salio = ultimaTirada(x, /^boon of spell recall/);
      return [
        { id: 'tirar', texto: 'Tirar 1d4', lema: vale ? `Si sale ${nivel}, no gastas el espacio de ${c!.h.nombre}` : 'Al lanzar con un espacio de nivel 1 a 4: si el d4 saca su nivel, no se gasta', objetivos: 'yo', sinAccion: true, dados: '1d4', tipoDados: 'otra', etiqueta: 'Boon of Spell Recall', ...(vale ? {} : { bloqueo: 'Lanza antes un conjuro con un espacio de nivel 1 a 4' }) },
        { id: 'recuperar', texto: 'Ha salido', lema: 'Recuperas el espacio', objetivos: 'yo', sinAccion: true, ...(vale && salio === nivel ? { repone: { espacios: [nivel] } } : { bloqueo: 'Solo si el d4 ha sacado el nivel del espacio' }) },
      ];
    },
  },
  {
    nombre: /^boon of erupting spellpower$/, usos: () => ({ max: 1, recarga: 'Descanso corto' }),
    pon: () => [
      { ...estado('Sobrecarga de conjuro', 'Antes de lanzar con un espacio un conjuro de daño: sus 1 y 2 cuentan como 3. Vuelve también al tirar iniciativa', ESTE_TURNO, [nota('Vale para un conjuro: apágalo después')]), id: 'sobrecarga', texto: 'Sobrecargar el conjuro', sinAccion: true },
      { id: 'derribar', texto: 'Derribar a los dañados', lema: 'Quien ha recibido daño de ese conjuro cae', objetivos: 'enemigo', marca: true, varias: true, condicion: 'Derribado', ...DESPUES },
    ],
  },
  // ── Conjuros con la adicional ──
  {
    nombre: /^arcane safeguard$/, usos: PB_LARGO,
    pon: ({ pb }) => [
      { ...conjuroConAdicional('Salvaguarda arcana', 'Lanzas Resistance como acción adicional', 'La acción de más solo vale para lanzar Resistance'), id: 'resistencia', texto: 'Resistance' },
      { id: 'amparo', texto: 'Ayuda que ampara', lema: `Al Ayudar a un aliado en una prueba: gana ${pb} PV temporales`, objetivos: 'otro', ...temporales(String(pb)), ...DESPUES },
    ],
  },
  { nombre: /^spellfire spark$/, usos: PB_LARGO, pon: () => conjuroConAdicional('Llama de fuego mágico', 'Lanzas Sacred Flame como acción adicional', 'La acción de más solo vale para lanzar Sacred Flame') },
  {
    nombre: /^genie magic$/, usos: UNA_LARGO,
    pon: (x) => {
      const { p, pb } = x;
      const n = nivelTotal(p) >= 17 ? 3 : nivelTotal(p) >= 11 ? 2 : 1, m = mejorMental(x);
      return { lema: `Lanzas sin espacio un conjuro de hechicero de nivel 1 que cueste una acción${n > 1 ? `, como si fuera de nivel ${n}` : ''} (CD ${8 + pb + m}, ataque +${pb + m})`, objetivos: 'yo', recurso: 'accion', pendiente: `elige el conjuro en el compendio (hechicero, nivel 1) y resuélvelo a nivel ${n} con CD ${8 + pb + m} y ataque +${pb + m}.` };
    },
  },
  {
    nombre: /^cartomancer$/, usos: UNA_LARGO,
    pon: () => [
      { id: 'cargar', texto: 'Cargar la carta', lema: 'Al acabar un descanso largo: guardas en una carta un conjuro de tu clase de 1 acción, de un nivel para el que tengas espacios (8 horas)', objetivos: 'yo', sinAccion: true, cambio: 'Lleva un conjuro en una carta', efecto: efecto('As en la manga', tiempo(8 * 60 * MINUTO), [nota('Un conjuro de tu clase de 1 acción guardado en una carta: apunta cuál. Se lanza con la acción adicional y la carta se vacía')]) },
      { ...conjuroConAdicional('Carta lanzada', 'Lanzas el conjuro de la carta como acción adicional', 'La acción de más solo vale para el conjuro de la carta', 'El texto no dice si gasta espacio: lo decide el Máster'), id: 'lanzar', texto: 'Lanzar la carta', coste: 0, sustituye: ['As en la manga'] },
    ],
  },
  // ── Tras golpear ──
  {
    nombre: /^agent of order$/, usos: PB_LARGO,
    pon: (x) => {
      const cd = 8 + x.pb + Math.max(...MENTALES.map((c) => x.hj().mod[c]));
      return { lema: `Una vez por turno, a quien acabas de herir a 60 pies: +1d8 de fuerza, y salva SAB o queda apresado hasta tu próximo turno`, objetivos: 'enemigo', dados: '1d8', tipoDados: 'dano', etiqueta: 'fuerza', salvacion: { car: 'sab', cd, exito: 'recibe el daño igual' }, exitoConDano: true, condicion: 'Apresado', duracionFallo: hastaTurno('inicio', x.p.id), sinAccion: true, unaVez: 'turno' };
    },
  },
  {
    nombre: /^cohort of chaos$/, usos: SIN_USOS,
    pon: ({ p }) => {
      const uno = (id: string, texto: string, o: Parche): Parche => ({ ...o, id, texto, sinAccion: true });
      const fin = hastaTurno('fin', p.id);
      return [
        uno('tabla', 'Tirar 1d4', { lema: 'Al sacar un 1 o un 20 en un ataque o una salvación, si no tienes otra llamarada: tira en la tabla', objetivos: 'yo', dados: '1d4', tipoDados: 'otra', etiqueta: 'Llamarada caótica' }),
        uno('furia', '1: furia de batalla', { lema: 'Una criatura que veas: ventaja en los ataques y desventaja en las pruebas hasta el final de tu próximo turno', objetivos: 'aliado', efecto: efecto('Furia de batalla', fin, [ventaja('ataques', 'ataque'), desventaja('pruebas de característica', 'pruebas:todas')], { lanzadorId: p.id }) }),
        uno('campo', '2: campo disruptor', { ...golpe('Quien empiece su turno a 5 pies de ti o entre por primera vez: 1d8 de fuerza', '1d8', 'fuerza') }),
        uno('suelto', '3: sin ataduras', estado('Sin ataduras', 'Una vez, al moverte, te teletransportas tantos pies como movimiento gastes, hasta el final de tu próximo turno', hastaTurno('fin'), [nota('Una vez, usas parte o toda tu velocidad de caminar para teletransportarte esa distancia')])),
        uno('viento', '4: vientos aullantes', estado('Vientos aullantes', 'Tú y quien esté a 15 pies de ti: desventaja en salvaciones de SAB hasta el final de tu próximo turno', hastaTurno('fin'), [desventaja('salvaciones de Sabiduría', 'salv:sab'), nota('Las demás criaturas a 15 pies también la tienen')])),
      ];
    },
  },
  {
    nombre: /^knight of the sword$/, usos: PB_LARGO,
    pon: (x) => {
      const cd = 8 + x.pb + mod(x, 'fue', 'con', 'car');
      return [
        { id: 'golpe', texto: 'Golpe desmoralizador', lema: 'Una vez por turno, al golpear con un arma: salva SAB o queda asustado hasta el final de tu próximo turno', objetivos: 'enemigo', salvacion: { car: 'sab', cd, exito: 'desventaja en su próximo ataque' }, condicion: 'Asustado', duracionFallo: hastaTurno('fin', x.p.id), sinAccion: true, unaVez: 'turno' },
        { ...marca('Si la supera: desventaja en el próximo ataque que haga antes de acabar su siguiente turno', efecto('Desmoralizado', hastaTurno('fin'), [desventaja('su próximo ataque', 'ataque')], { lanzadorId: x.p.id }), { acabaAl: 'atacar' }), id: 'supera', texto: 'Si la supera', ...DESPUES },
      ];
    },
  },
  {
    nombre: /^cold caster$/, usos: SIN_USOS,
    pon: ({ p }) => ({ ...marca('Una vez por turno, al herir con frío en un ataque: −1d4 a su próxima salvación hasta el final de tu próximo turno', efecto('Congelación', hastaTurno('fin', p.id), [nota('Solo la próxima salvación: quítaselo después')], { lanzadorId: p.id })), dados: '1d4', tipoDados: 'otra', etiqueta: 'Menos en su próxima salvación', resta: 'salv:todas', sinAccion: true, unaVez: 'turno' }),
  },
  { nombre: /^shadowmoor hexer$/, usos: SIN_USOS, pon: ({ pb }) => ({ ...golpe(`Cuando te golpea quien has maldecido con Hex: ${pb} de daño psíquico (una vez por turno)`, String(pb), 'psíquico'), sinAccion: true, unaVez: 'turno' }) },
  {
    nombre: /^poisoner$/,
    usos: ({ pb }) => ({ max: pb, recarga: 'Manual' }),
    pon: (x) => {
      const cd = x.ed === '2024' ? 8 + x.pb + mod(x, 'des', 'int') : 14;
      return [
        { ...estado('Arma envenenada', 'Untas una dosis en un arma o una munición: dura 1 minuto o hasta que hiera', tiempo(MINUTO), [nota(`Al herir con ella: salvación de CON (CD ${cd}) o 2d8 de veneno y envenenado`)]), ...SIN_DADOS, id: 'untar', texto: 'Untar una dosis', recurso: 'adicional' },
        { id: 'veneno', texto: 'Ha herido', lema: `Salva CON (CD ${cd}) o recibe 2d8 de veneno y queda envenenado hasta el final de tu próximo turno`, objetivos: 'enemigo', dados: '2d8', tipoDados: 'dano', etiqueta: 'veneno', salvacion: { car: 'con', cd, exito: 'no le afecta' }, condicion: 'Envenenado', duracionFallo: hastaTurno('fin', x.p.id), sustituye: ['Arma envenenada'], ...DESPUES },
      ];
    },
  },
  {
    nombre: /^charger$/, ed: '2014',
    pon: () => [
      { ...ataqueDeMas('Tras Correr: un ataque cuerpo a cuerpo; si antes te has movido 10 pies en línea recta, +5 al daño'), id: 'atacar', texto: 'Atacar', cambio: '+5 al daño de este ataque', efecto: efecto('Carga', ESTE_TURNO, [{ objetivo: 'danoExtra', texto: '5', condicion: 'el ataque de la carga, tras 10 pies en línea recta' }]) },
      { ...ataqueDeMas('Tras Correr: empujas 5 pies'), id: 'empujar', texto: 'Empujar', pide: { comun: 'empujar' } },
      { ...ataqueDeMas('Tras Correr y moverte 10 pies en línea recta: empujas hasta 10 pies'), id: 'empujar-10', texto: 'Empujar con carrerilla', pide: { comun: 'empujar', pies: 10 } },
      { ...ataqueDeMas('Tras Correr: derribas'), id: 'derribar', texto: 'Derribar', pide: { comun: 'derribar' } },
    ],
  },
  { nombre: /^great weapon master$/, pon: ({ ed }) => ataqueDeMas(ed === '2024' ? 'Tras un crítico cuerpo a cuerpo o dejar a alguien a 0 PV: otro ataque con la misma arma' : 'En tu turno, tras un crítico cuerpo a cuerpo o dejar a alguien a 0 PV: otro ataque cuerpo a cuerpo') },
  { nombre: /^polearm master$/, pon: () => ataqueDeMas('Tras Atacar con el arma de asta: un ataque con el otro extremo (1d4 contundente, está entre tus ataques)') },
  { nombre: /^dual wielder$/, ed: '2024', pon: () => ataqueDeMas('Tras Atacar con un arma ligera: un ataque con otra arma cuerpo a cuerpo que no sea a dos manos, sin sumar tu modificador al daño') },
  { nombre: /^grappler$/, ed: '2024', usos: SIN_USOS, pon: () => ataqueDeMas('Una vez por turno, al acertar un golpe sin armas al Atacar: además del daño, agarras', { sinAccion: true, unaVez: 'turno', pide: { comun: 'agarrar' } }) },
  { nombre: /^tavern brawler$/, ed: '2024', usos: SIN_USOS, pon: () => ({ lema: 'Una vez por turno, al acertar un golpe sin armas al Atacar: además del daño, lo empujas 5 pies', objetivos: 'enemigo', marca: true, sinAccion: true, unaVez: 'turno', empuje: { pies: 5 } }) },
  { nombre: /^unarmed fighting$/, ed: '2024', usos: SIN_USOS, pon: () => ({ ...golpe('Al empezar tu turno: 1d4 contundente a una criatura que tengas agarrada', '1d4', 'contundente'), sinAccion: true, unaVez: 'turno' }) },
  {
    nombre: /^keenness of the stone giant$/, usos: PB_LARGO,
    pon: (x) => {
      const m = mod(x, 'fue', 'con', 'sab'), cd = 8 + x.pb + m;
      return [
        { id: 'lanzar', texto: 'Lanzar la roca', lema: `Ataque de conjuro a 60 pies con +${x.pb + m}`, objetivos: 'yo', recurso: 'adicional', dados: conSuma('1d20', x.pb + m), tipoDados: 'otra', etiqueta: 'Ataque de conjuro', pendiente: 'si iguala o supera su CA, pulsa «Le ha dado».' },
        { id: 'impacta', texto: 'Le ha dado', lema: `1d10 de fuerza, y salva FUE (CD ${cd}) o cae`, objetivos: 'enemigo', dados: '1d10', tipoDados: 'dano', etiqueta: 'fuerza', salvacion: { car: 'fue', cd, exito: 'recibe el daño igual' }, exitoConDano: true, condicion: 'Derribado', ...DESPUES },
      ];
    },
  },
  {
    nombre: /^ember of the fire giant$/, usos: PB_LARGO,
    pon: (x) => ({
      lema: 'En lugar de uno de tus ataques: los que elijas a 15 pies salvan DES o quedan cegados hasta tu próximo turno; la mitad de daño si la superan', objetivos: 'enemigo', varias: true, radio: 15, soloContrarios: true, gastaSuelto: true, sinAccion: true, unaVez: 'turno',
      dados: conSuma('1d8', x.pb), tipoDados: 'dano', etiqueta: 'fuego', salvacion: { car: 'des', cd: 8 + x.pb + mod(x, 'fue', 'con', 'sab'), exito: 'mitad de daño' }, condicion: 'Cegado', duracionFallo: hastaTurno('inicio', x.p.id),
    }),
  },
  {
    // «Instead of exhaling destructive energy, you can expend a use of your Breath Weapon trait to roar»
    nombre: /^dragon fear$/, usos: SIN_USOS,
    pon: ({ p, pb, hj }) => {
      const aliento = p.habilidades?.find((h) => h.tipo === 'raza' && /breath weapon|aliento/.test(norm(h.nombre)));
      return { lema: 'Gastas un uso del aliento: los que elijas a 30 pies que te vean y oigan salvan SAB o quedan asustados 1 minuto', objetivos: 'enemigo', varias: true, radio: 30, soloContrarios: true, recurso: 'accion', salvacion: { car: 'sab', cd: 8 + pb + hj().mod.car, exito: 'no le afecta' }, condicion: 'Asustado', duracionFallo: tiempo(MINUTO), alDano: 'salva', ...(aliento && (aliento.usos ?? 1) <= 0 ? { bloqueo: 'No te quedan usos del aliento' } : aliento?.usosMax ? { repone: { puntos: { habilidadId: aliento.id, n: -1 } } } : {}) };
    },
  },
  {
    nombre: /^flames of phlegethos$/, usos: SIN_USOS,
    pon: () => [
      { ...estado('Llamas de Phlegethos', 'Al lanzar un conjuro de fuego: te envuelven llamas hasta el final de tu próximo turno', hastaTurno('fin'), [nota('Quien te golpee cuerpo a cuerpo a 5 pies recibe 1d4 de fuego'), nota('Luz brillante a 30 pies y tenue a 60')]), id: 'llamas', texto: 'Envolverte en llamas', sinAccion: true },
      { ...golpe('A quien te golpea cuerpo a cuerpo con las llamas encendidas: 1d4 de fuego', '1d4', 'fuego'), id: 'quema', texto: 'Quemar a quien te golpea', sinAccion: true },
    ],
  },
  { nombre: /^elemental familiar$/, pon: (x) => ({ lema: 'Tu familiar, a 120 pies o menos, estalla con su reacción: los que estén a 5 pies de él salvan DES o reciben 2d4 de su energía y, si son Medianos o menores, caen', objetivos: 'enemigo', varias: true, dados: '2d4', tipoDados: 'dano', etiqueta: resistenciasDeFamiliar((x.p.habilidades ?? []).filter((h) => norm(h.nombre) === 'elemental familiar'))[0] ?? 'del familiar', salvacion: { car: 'des', cd: x.hj().conjuros?.cd.total ?? 8 + x.pb + mejorMental(x), exito: 'no le afecta' }, condicion: 'Derribado', recurso: 'adicional' }) },
  { nombre: /^telekinetic$/, pon: (x) => ({ lema: 'Una criatura a 30 pies salva FUE o la mueves 5 pies, hacia ti o al revés', objetivos: 'enemigo', salvacion: { car: 'fue', cd: 8 + x.pb + mejorMental(x), exito: 'no se mueve' }, empuje: { pies: 5, ambos: true } }) },
  // ── Turnos y equipo ──
  { nombre: /^dwarven fortitude$/, usos: SIN_USOS, pon: ({ hj }) => ({ lema: 'Al Esquivar: gastas un dado de golpe y te curas lo que salga más tu CON', objetivos: 'yo', sinAccion: true, tipoDados: 'curacion', dadoGolpe: { de: 'yo', mas: hj().mod.con } }) },
  {
    nombre: /^vigor of the hill giant$/, usos: SIN_USOS,
    pon: ({ pb, hj }) => {
      const n = alMenos1(hj().mod.con + pb);
      return [
        { id: 'baluarte', texto: 'Baluarte', lema: 'Reacción: algo te mueve 5 pies o te derriba, y no lo consigue', objetivos: 'yo', recurso: 'reaccion', ...SIN_DADOS, quita: ['Derribado'] },
        { id: 'estomago', texto: 'Estómago de hierro', lema: `Al comer en un descanso corto y gastar dados de golpe: ${n} PV más`, objetivos: 'yo', sinAccion: true, dados: String(n), tipoDados: 'curacion' },
      ];
    },
  },
  {
    nombre: /^gift of the chromatic dragon$/, usos: PB_LARGO,
    pon: () => ['ácido', 'frío', 'fuego', 'relámpago', 'veneno'].map((t): Parche => ({
      ...estado('Infusión cromática', `Un arma que tocas hace 1d4 de ${t} más durante 1 minuto (una vez por descanso largo)`, tiempo(MINUTO), [{ objetivo: 'danoExtra', texto: `1d4 ${t}`, condicion: 'el arma infundida' }]),
      ...SIN_DADOS, id: norm(t), texto: `Arma de ${t}`, coste: 0, recurso: 'adicional', unaVez: 'largo',
    })),
  },
  {
    // La resistencia de cada descanso se elige en la ficha (resistenciaVariable.ts)
    nombre: /^planar wanderer$/, usos: SIN_USOS,
    pon: ({ hj }) => [
      { id: 'portal', texto: 'Forzar un portal', lema: 'Una prueba de Arcanos CD 20 con un portal a 5 pies: lo abres o lo cierras 1 hora. Con menos de 20, usa «Falla» y no lo repites con ese portal hasta un descanso largo', objetivos: 'yo', recurso: 'accion', dados: conSuma('1d20', hj().habilidades.arcanos.total), tipoDados: 'otra', etiqueta: 'Arcanos (CD 20)' },
      { id: 'retroceso', texto: 'Falla: 3d8 psíquico', lema: 'El portal te devuelve el golpe', objetivos: 'yo', sinAccion: true, dados: '3d8', tipoDados: 'dano', etiqueta: 'psíquico' },
      { id: 'sentir', texto: 'Sentir portales', lema: 'Notas dónde están los portales a 30 pies que no tengan cobertura total', objetivos: 'yo', recurso: 'accion' },
    ],
  },
  {
    nombre: /^strixhaven mascot$/, usos: UNA_LARGO,
    pon: () => [
      { id: 'cambio', texto: 'Cambiarte por la mascota', lema: 'Cambias de sitio con tu mascota si está a 60 pies', objetivos: 'yo', recurso: 'accion', cambiaSitio: { hasta: 60, con: 'familiar' } },
      { id: 'cambio-espacio', texto: 'Cambiarte con un espacio', lema: 'Otra vez sin descansar: gastas un espacio de nivel 2 o más', objetivos: 'yo', recurso: 'accion', coste: 0, conEspacio: true, espacioMin: 2, cambiaSitio: { hasta: 60, con: 'familiar' } },
      { id: 'ataque', texto: 'Ataca la mascota', lema: 'En lugar de uno de tus ataques, tu mascota ataca una vez con su reacción', objetivos: 'yo', gastaSuelto: true, pendiente: 'haz el ataque desde la ficha de la mascota.', ...DESPUES },
    ],
  },
  {
    nombre: /^boon of energy resistance$/, usos: SIN_USOS,
    pon: (x) => {
      const suyas = x.resistencias ?? [], m = x.hj().mod.con, cd = 8 + x.pb + m;
      const una = (t?: string): Parche => ({ id: t ? norm(t) : 'usar', texto: t ? `Devolver ${t}` : 'Devolver la energía', lema: `Al recibir daño ${t ? `de ${t}` : 'de un tipo que resistes'}: alguien a 60 pies salva DES o recibe 2d12${m ? `${m > 0 ? '+' : ''}${m}` : ''}`, objetivos: 'enemigo', recurso: 'reaccion', dados: conSuma('2d12', m), tipoDados: 'dano', etiqueta: t ?? '', salvacion: { car: 'des', cd, exito: 'no le afecta' } });
      return suyas.length ? suyas.map(una) : una();
    },
  },
  { nombre: /^boon of terror$/, usos: () => ({ max: 1, recarga: 'Descanso corto' }), pon: ({ pb, hj }) => ({ lema: 'Un asustado empieza su turno a 60 pies: salva SAB o pasa el turno huyendo de ti', objetivos: 'enemigo', recurso: 'reaccion', salvacion: { car: 'sab', cd: 8 + pb + hj().mod.car, exito: 'no le afecta' }, efectoFallo: efecto('Huye', ESTE_TURNO, [nota('Gasta este turno en alejarse por el camino más rápido')]) }) },
  { nombre: /^boon of the soul drinker$/, usos: () => ({ max: 1, recarga: 'Descanso corto' }), pon: () => ({ lema: 'Un enemigo a 120 pies cae a 0 PV: recuperas 50 PV', objetivos: 'yo', recurso: 'reaccion', dados: '50', tipoDados: 'curacion' }) },
  { nombre: /^boon of dimensional travel$/, usos: SIN_USOS, pon: ({ texto }) => ({ lema: 'Justo después de Atacar o de la acción de Magia: te teletransportas hasta 30 pies', objetivos: 'yo', sinAccion: true, descripcion: texto }) },
  { nombre: /^boon of blazing dawn$/, usos: SIN_USOS, pon: () => estado('Estallido de sol', 'Una vez por turno, al herir con daño radiante en un ataque: luz solar a 30 pies hasta tu próximo turno', hastaTurno('inicio'), [nota('Luz solar brillante a 30 pies y tenue otros 30')], { sinAccion: true, unaVez: 'turno' }) },
  { nombre: /^boon of bloodshed$/, usos: SIN_USOS, pon: () => estado('Fortuna del asesino', 'Un enemigo que ves cae a 0 PV: ventaja en tu próximo ataque hasta el final de tu próximo turno', hastaTurno('fin'), [ventaja('tu próximo ataque', 'ataque:cac', 'ataque:dist')], { sinAccion: true, acabaAl: 'atacar' }) },
  {
    nombre: /^harper teamwork$/, usos: SIN_USOS,
    pon: ({ p }) => [
      { ...marca('Al Ayudar a un aliado a atacarle: desventaja en su primera salvación antes de tu próximo turno', efecto('Juego de palabras hiriente', hastaTurno('inicio', p.id), [desventaja('su primera salvación', 'salv:todas'), nota('Solo la primera: quítaselo después')], { lanzadorId: p.id })), id: 'palabras', texto: 'Palabras hirientes', sinAccion: true },
      { id: 'voluntad', texto: 'Voluntad: Asustado', lema: 'Al librarte de Asustado con una salvación: un aliado a 30 pies se libra también', objetivos: 'otro', sinAccion: true, quita: ['Asustado'] },
      { id: 'voluntad-paralizado', texto: 'Voluntad: Paralizado', lema: 'Al librarte de Paralizado con una salvación: un aliado a 30 pies se libra también', objetivos: 'otro', sinAccion: true, quita: ['Paralizado'] },
    ],
  },
  { nombre: /^emerald enclave fledgling$/, usos: SIN_USOS, pon: () => ({ lema: 'Al Ayudar: cambias de sitio con un aliado a 5 pies que quiera, sin provocar ataques de oportunidad', objetivos: 'otro', sinAccion: true, cambiaSitio: { hasta: 5 } }) },
  // ── Dotes oscuras (2024): al sacar un 1 ──
  { nombre: /^aberrant anatomy$/, usos: SIN_USOS, pon: maldicion('con', 'quedas aturdido hasta el final de tu próximo turno', quedas('Carne deformada', 'Aturdido', 'fin')) },
  { nombre: /^echoing soul$/, usos: SIN_USOS, pon: maldicion('con', 'quedas incapacitado y con la mitad de velocidad hasta el final de tu próximo turno', { ...quedas('Ecos intrusos', 'Incapacitado', 'fin', nota('Velocidad a la mitad')) }) },
  { nombre: /^gathered whispers$/, usos: PB_LARGO, pon: maldicion('sab', 'quedas ensordecido hasta el final de tu próximo turno', quedas('Voces del más allá', 'Ensordecido', 'fin')) },
  {
    nombre: /^living shadow$/, usos: PB_LARGO,
    pon: (x) => [
      { ...estado('Golpe alargado', '+10 pies de alcance en un ataque cuerpo a cuerpo de este turno', ESTE_TURNO, [nota('+10 pies de alcance cuerpo a cuerpo')], { acabaAl: 'atacar' }), id: 'golpe', texto: 'Golpe alargado', sinAccion: true },
      ...maldicion('sab', 'quedas incapacitado hasta tu próximo turno y entonces manda tu sombra', { ...quedas('Voluntad de la sombra', 'Incapacitado', 'inicio', nota('Al empezar tu próximo turno, tira 1d8 en la tabla Shadow\'s Will')) })(x),
      { id: 'voluntad', texto: 'Voluntad de la sombra', lema: 'Al empezar el turno en que manda la sombra: 1d8 en su tabla', objetivos: 'yo', dados: '1d8', tipoDados: 'otra', etiqueta: 'Voluntad de la sombra', descripcion: x.texto.slice(x.texto.indexOf('Ominous Will')), ...DESPUES },
    ],
  },
  {
    nombre: /^symbiotic being$/, usos: PB_LARGO,
    pon: maldicion('car', 'quedas hechizado 1d12 horas y sigues lo que quiere tu simbionte', { condicionYo: 'Hechizado', efecto: efecto('Voluntad del simbionte', { tipo: 'indefinida' }, [nota('1d12 horas: sigues los planes de tu simbionte')]), dados: '1d12', tipoDados: 'otra', etiqueta: 'Horas hechizado', pendiente: 'quítaselo cuando pasen esas horas.' }),
  },
  { nombre: /^watchers$/, usos: SIN_USOS, pon: maldicion('sab', 'tienes desventaja en todas tus tiradas de d20 durante 1 minuto', { efecto: efecto('Vigilado', tiempo(MINUTO), [desventaja('ataques', 'ataque'), desventaja('pruebas de característica', 'pruebas:todas'), desventaja('salvaciones', 'salv:todas'), nota('Al final de cada turno tuyo repite la salvación de SAB: si la superas, acaba')]) }) },
  {
    nombre: /^second skin$/, usos: SIN_USOS,
    pon: (x) => {
      const [tira, falla] = maldicion('car', 'cambias de forma', { efecto: efecto('Cambio involuntario', hastaTurno('inicio'), [nota('Usas Alter Self sin espacio; si ya lo habías gastado, aturdido hasta tu próximo turno')]), pendiente: 'lanza Alter Self de esta dote; si ya no te queda, pulsa «Sin usos».' })(x);
      return [
        { ...tira, texto: 'Se da el detonante', lema: tira.lema.replace('Tras un 1 natural en un d20', 'Al empezar tu turno, tras tu detonante') }, falla,
        { id: 'aturdido', texto: 'Sin usos: aturdido', lema: 'Fallas y ya habías gastado Alter Self: aturdido hasta tu próximo turno', objetivos: 'yo', ...quedas('Cambio ahogado', 'Aturdido', 'inicio'), ...DESPUES },
      ];
    },
  },
  {
    nombre: /^mist walker$/, usos: PB_LARGO,
    pon: (x) => [
      { id: 'niebla', texto: 'Paso de niebla', lema: 'Reacción, al recibir daño o fallar contra Agarrado o Apresado: te teletransportas hasta 15 pies', objetivos: 'yo', recurso: 'reaccion', descripcion: x.texto },
      { id: 'raices', texto: 'Raíces envenenadas', lema: `Al acabar un descanso corto en la zona de tu último descanso largo: salvación de CON CD ${13 + x.pb} o no sacas nada de él`, objetivos: 'yo', dados: conSuma('1d20', x.hj().salvaciones.con.total), tipoDados: 'otra', etiqueta: `Salvación de Constitución (CD ${13 + x.pb})`, ...DESPUES },
    ],
  },
  {
    // [2024] «You have one extra spell slot to cast the spells granted by your Dragonmark feat… half your level (round up), to a maximum of level 5»
    nombre: /^potent dragonmark$/, usos: () => ({ max: 1, recarga: 'Descanso corto' }),
    pon: ({ p }) => ({ lema: `Un espacio de nivel ${nivelDeMarca(p)} para los conjuros de tu marca: sale al lanzarlos`, objetivos: 'yo', sinAccion: true, bloqueo: 'Lanza un conjuro de tu marca y elige «Marca»' }),
  },
  {
    // [2024] Quick Ritual: «cast a Ritual spell that you have prepared using its regular casting time… doesn't require a spell slot»
    nombre: /^ritual caster$/, ed: '2024', usos: UNA_LARGO,
    pon: () => ({ lema: 'Un ritual preparado con su tiempo normal y sin espacio: sale al lanzarlo', objetivos: 'yo', sinAccion: true, bloqueo: 'Lanza un ritual que tengas preparado y elige «Ritual rápido»' }),
  },
  {
    nombre: /^greater mark of scribing$/, usos: UNA_LARGO,
    pon: () => ({ lema: 'Al lanzar Comprehend Languages: hasta tres a 30 pies también entienden y habláis por telepatía a 1 milla mientras dure', objetivos: 'aliado', varios: 3, sinAccion: true, cambio: 'Entiende todos los idiomas', efecto: efecto('Comprehend Languages compartido', tiempo(60 * MINUTO), [nota('Entiende lo que oye y lo que lee; telepatía a 1 milla con el resto del grupo')]) }),
  },
  { nombre: /^greater mark of detection$/, usos: SIN_USOS, pon: () => ({ lema: 'Al lanzar See Invisibility sin espacio: una criatura a 30 pies también lo gana', objetivos: 'otro', sinAccion: true, cambio: 'Ve lo invisible', efecto: efecto('See Invisibility compartido', tiempo(60 * MINUTO), [nota('Ve lo invisible y el plano etéreo')]) }) },
  // ── Lo que se ofrece solo cuando toca: el rasgo dice dónde sale ──
  ...SALEN_SOLAS.map(([nombre, lema, ed]): Regla => ({ nombre, ...(ed ? { ed } : {}), pon: () => ({ lema }) })),
];
