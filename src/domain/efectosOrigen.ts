// Lo que hacen en la mesa los rasgos de raza, las dotes y las opciones de clase (runas, invocaciones, maniobras), además de
// gastar su acción y su uso: la mitad que falta de efectosRasgo.ts, que tiene los de clase y subclase. Cada regla está leída
// del compendio de su edición. Lo que cambia una tirada ya hecha (+1d4 a una salvación fallada) está en respuestasRasgo.ts;
// lo que se ofrece al recibir un golpe, en proteger.ts y contraataque.ts.

import type { ContextoRasgo, Parche, Regla } from './efectosRasgo';
import { alMenos1, conSuma, dado, desventaja, efecto, ESTE_TURNO, estado, hastaTurno, marca, nota, primero, tiempo, ventaja } from './piezasRasgo';
import { efectoHeroica } from './inspiracionHeroica';
import { PROTECTORES } from './pasivasNivel';
import { total } from './dados';
import { nivelTotal } from './reglas';
import { norm } from './texto';
import { dragonDe, tieneMejora } from './elegirRaza';
import { AGILIDAD_GASTADA, FORMA_BESTIAL } from './pasivasRaza';
import type { Area } from './alcances';
import type { Duracion, Modificador, Personaje, PlantillaEfecto } from './tipos';
import { HORA, MINUTO } from './uso';

/** Daño de más a quien se acaba de herir: va directo a la criatura, con sus resistencias. */
/** Los efectos de Prestidigitation (2024) entre los que elige un aparato del gnomo de las rocas. */
const APARATOS_2024: [string, string, string][] = [
  ['sensorial', 'Sensory Effect', 'hace chispas, una brisa, música suave o un olor'],
  ['fuego', 'Fire Play', 'enciende o apaga una vela, una antorcha o una hoguera pequeña (elige cuál al hacerlo)'],
  ['limpiar', 'Clean or Soil', 'limpia o ensucia un objeto pequeño (elige cuál al hacerlo)'],
  ['sensacion', 'Minor Sensation', 'enfría, calienta o da sabor a algo durante 1 hora'],
  ['marca', 'Magic Mark', 'pone un color, una marca o un símbolo durante 1 hora'],
  ['creacion', 'Minor Creation', 'crea una baratija o una ilusión que cabe en la mano'],
];
const golpe = (lema: string, dados: string, tipo?: string, ef?: PlantillaEfecto, mas: Partial<Parche> = {}): Parche =>
  ({ lema, objetivos: 'enemigo', marca: true, dados, tipoDados: 'dano', ...(tipo ? { etiqueta: tipo } : {}), ...(ef ? { efecto: ef } : {}), ...mas });
const temporales = (dados: string): Partial<Parche> => ({ dados, tipoDados: 'otra', etiqueta: 'PV temporales', temporales: true });
const invisible = (nombre: string, lema: string, duracion: Duracion, ...notas: Modificador[]): Parche =>
  estado(nombre, lema, duracion, notas, { condicionYo: 'Invisible', acabaAl: 'atacar-o-lanzar' });
const vuelo = (nombre: string, duracion: Duracion, cuanto: string) => ({ hj }: ContextoRasgo): Parche => {
  const v = hj().velocidad.caminar.total;
  return estado(nombre, `Vuelas a ${v} pies durante ${cuanto}`, duracion, [{ objetivo: 'vel:volar', texto: 'caminar' }]);
};
const SIN_USOS = () => null;
/** La mejor de las mentales: las dotes que dicen «the ability increased by this feat» no guardan cuál fue. */
const mejorMental = ({ hj }: ContextoRasgo) => Math.max(hj().mod.int, hj().mod.sab, hj().mod.car);

/** De qué color es el dracónido: el tipo de su linaje, por el nombre de su raza o por el que eligió (elegirRaza.ts). */
const tipoDragon = (p: Personaje) => dragonDe(p)?.tipo;

/** El tipo de su aliento: el que ya tira su rasgo, el de su linaje o el de su gema (Fizban). */
const TIPO_GEMA: [RegExp, string][] = [[/amethyst/, 'fuerza'], [/crystal/, 'radiante'], [/emerald/, 'psíquico'], [/sapphire/, 'trueno'], [/topaz/, 'necrótico']];
const tipoAliento = (p: Personaje) =>
  p.habilidades?.find((h) => h.tipo === 'raza' && h.tiradas?.some((t) => t.tipo === 'dano'))?.tiradas?.[0].etiqueta ?? tipoDragon(p)
  ?? TIPO_GEMA.find(([re]) => re.test(norm([p.raza, ...(p.habilidades ?? []).filter((h) => h.tipo === 'raza').map((h) => h.nombre)].join(' '))))?.[1];

/** El icono de su aliento, por el nombre que tiene en BG3. */
const ICONO_ALIENTO: Record<string, string> = {
  'ácido': 'acid breath', 'relámpago': 'lightning breath', fuego: 'fire breath line', veneno: 'poison breath', 'frío': 'frost breath', radiante: 'dazzling breath', 'necrótico': 'generic necrotic',
};

/** Da Inspiración heroica (inspiracionHeroica.ts) a quien no la tenga. */
const inspira = (lema: string, mas: Partial<Parche> = {}): Parche => ({ lema, objetivos: 'otro', sinAccion: true, cambio: 'Gana Inspiración heroica', efecto: efectoHeroica(), ...mas });
/** [2024, FRHoF] Dragon's Terror: lo tienen el iniciado (acción) y, como adicional, Dragonscarred. */
const terrorDragon = ({ p, pb, hj }: ContextoRasgo): Parche => ({
  id: 'terror', texto: 'Terror de dragón', lema: 'Una criatura a 30 pies salva SAB o queda asustada hasta el final de tu próximo turno', objetivos: 'enemigo',
  salvacion: { car: 'sab', cd: 8 + pb + hj().mod.sab, exito: 'no le afecta' }, condicion: 'Asustado', duracionFallo: hastaTurno('fin', p.id),
});
const CONO_15: Area = { forma: 'cono', pies: 15 };
const cambiaForma = (lema: string, ...notas: string[]) => estado('Otra apariencia', lema, { tipo: 'indefinida' }, notas.map(nota));
/** El perforante de su último mordisco, que es lo que se cura o suma: sale de la tirada del registro. */
const ultimoMordisco = ({ e, p }: ContextoRasgo): number => {
  const x = (e.registro ?? []).find((l) => l.tipo === 'tirada' && l.quien === p.id && /^mordisco · dano/.test(norm(l.tirada.motivo ?? '')));
  return x?.tipo === 'tirada' ? Math.max(0, total(x.tirada)) : 0;
};

const RAZAS: Regla[] = [
  { nombre: /^dexterous feet$/, pon: () => ({ lema: 'Con los pies mueves un objeto, abres o cierras una puerta o un cofre, o coges o dejas algo Diminuto', objetivos: 'yo', pendiente: 'hazlo con los pies: tus manos siguen ocupadas.' }) },
  { nombre: /^charge$/, usos: SIN_USOS, pon: () => ({ lema: 'Tras avanzar 30 pies en línea recta y golpear con un arma, un ataque con tus pezuñas a la misma criatura', objetivos: 'yo', ataques: 1 }) },
  { nombre: /^goring rush$/, pon: () => ({ lema: 'Tras correr y moverte al menos 20 pies, un ataque con tus cuernos', objetivos: 'yo', ataques: 1 }) },
  {
    // «You can double your speed until the end of the turn… can't use it again until you move 0 feet on one of your turns» (turnos.ts lo devuelve)
    nombre: /^feline agility$/, usos: SIN_USOS,
    pon: ({ p, hj }) => {
      const v = hj().velocidad.caminar.total;
      return { ...estado('Agilidad felina', `Doblas tu velocidad este turno (+${v} pies)`, ESTE_TURNO, [{ objetivo: 'velocidad', valor: v }], { sinAccion: true }), ...(p.efectos?.some((x) => x.nombre === AGILIDAD_GASTADA) ? { bloqueo: 'Vuelve cuando pases un turno entero sin moverte' } : {}) };
    },
  },
  {
    // [AAG] «If the mending spell is cast on you, you can spend a Hit Die…»
    nombre: /^healing machine$/, usos: SIN_USOS,
    pon: ({ hj }) => ({ lema: 'Si te lanzan Mending: gastas un dado de golpe y recuperas lo que salga más tu CON', objetivos: 'yo', tipoDados: 'curacion', dadoGolpe: { de: 'yo', mas: hj().mod.con }, sinAccion: true }),
  },
  {
    // [PHB 2014] Un aparato por hora de trabajo y 10 po, hasta tres a la vez; cada uno funciona 24 horas
    nombre: /^tinker$/, ed: '2014', usos: SIN_USOS,
    pon: ({ p }) => {
      const hechos = (p.efectos ?? []).filter((x) => x.nombre.startsWith('Tinker: '));
      const uno = (id: string, texto: string, que: string): Parche => {
        const n = hechos.filter((x) => x.nombre.startsWith(`Tinker: ${texto}`)).length;
        return { ...estado(`Tinker: ${texto}${n ? ` (${n + 1})` : ''}`, `1 hora y 10 po: ${que}. Funciona 24 horas`, tiempo(24 * HORA), [nota(`${texto}: ${que}`)]), id, texto, sinAccion: true, ...(hechos.length >= 3 ? { bloqueo: 'Ya tienes tres aparatos funcionando' } : {}) };
      };
      return [
        uno('juguete', 'Clockwork Toy', 'un juguete que anda 5 pies en cada turno tuyo, hacia donde quiera'),
        uno('encendedor', 'Fire Starter', 'una llamita que enciende una vela, una antorcha o una hoguera con tu acción'),
        uno('musica', 'Music Box', 'una caja que toca una canción'),
      ];
    },
  },
  {
    // [PHB 2024] 10 minutos lanzando Prestidigitation; hasta tres, 8 horas cada uno, y hacen el efecto elegido al tocarlos
    nombre: /^gnomish lineage \(rock gnome\)$/, ed: '2024', usos: SIN_USOS,
    pon: ({ p }) => {
      const hechos = (p.efectos ?? []).filter((x) => x.nombre.startsWith('Aparato: '));
      return APARATOS_2024.map(([id, texto, que]): Parche => {
        const n = hechos.filter((x) => x.nombre.startsWith(`Aparato: ${texto}`)).length;
        return { ...estado(`Aparato: ${texto}${n ? ` (${n + 1})` : ''}`, `10 minutos: ${que}. Dura 8 horas`, tiempo(8 * HORA), [nota(`Aparato (CA 5, 1 PV): quien lo toca con su acción adicional ${que}`)]), id, texto, sinAccion: true, ...(hechos.length >= 3 ? { bloqueo: 'Ya tienes tres aparatos funcionando' } : {}) };
      });
    },
  },
  {
    // [GGR] Lo elegido (elegirRaza.ts): solo Acid Spit y Grappling Appendage se usan
    nombre: /^animal enhancement$/, ed: '2014',
    pon: ({ p, pb, hj }) => {
      const n = nivelTotal(p);
      const suTexto = (que: string) => (p.habilidades ?? []).find((h) => h.tipo === 'raza' && norm(h.nombre) === 'animal enhancement')?.descripcion?.split('\n').find((x) => x.includes(`${que}. `))?.replace(/^\s*•\s*/, '');
      const acido = tieneMejora(p, 'Acid Spit'), agarra = tieneMejora(p, 'Grappling Appendage');
      return [
        ...(acido ? [{ id: 'acido', texto: 'Acid Spit', recurso: 'accion' as const, descripcion: suTexto('Acid Spit'), lema: 'Escupes ácido a una criatura a 30 pies: salva DES o lo recibe', objetivos: 'enemigo' as const, dados: `${n >= 17 ? 4 : n >= 11 ? 3 : 2}d10`, tipoDados: 'dano' as const, etiqueta: 'ácido', salvacion: { car: 'des' as const, cd: 8 + hj().mod.con + pb, exito: 'no le afecta' }, icono: 'acid breath' }] : []),
        ...(agarra ? [{ id: 'agarrar', texto: 'Agarrar con los apéndices', descripcion: suTexto('Grappling Appendage'), lema: 'Tras golpear con un apéndice, intentas agarrarlo como acción adicional', objetivos: 'yo' as const, dados: undefined, coste: 0, recurso: 'adicional' as const, ataques: 1, pendiente: 'usa Agarrar: ya está pagado.' }] : []),
        ...(!acido && !agarra ? [{ lema: 'Tus mejoras están siempre puestas: no se usan', descripcion: undefined, objetivos: 'yo' as const, dados: undefined, bloqueo: p.habilidades?.some((h) => h.tipo === 'raza' && norm(h.nombre) === 'animal enhancement' && h.opcionElegida) ? 'Tus mejoras están siempre puestas' : 'Elige antes tu mejora' }] : []),
      ];
    },
  },
  {
    // PHB 2014: 2d6 (3d6 al 6, 4d6 al 11, 5d6 al 16), DES o CON según el linaje. 2024 y Fizban: 1d10 (5, 11, 17), siempre DES
    nombre: /^breath weapon$/,
    pon: ({ p, pb, hj, texto }) => {
      const n = nivelTotal(p), t = tipoAliento(p);
      const nuevo = /replace one of your attacks/i.test(texto);
      const dados = nuevo ? `${n >= 17 ? 4 : n >= 11 ? 3 : n >= 5 ? 2 : 1}d10` : `${n >= 16 ? 5 : n >= 11 ? 4 : n >= 6 ? 3 : 2}d6`;
      const dragon = dragonDe(p);
      const car = !nuevo && dragon ? dragon.car : 'des' as const;
      const uno = (area: Area | undefined, mas: Partial<Parche> = {}): Parche => ({
        lema: `${dados}${t ? ` de ${t}` : ''}${area ? ` en ${area.forma === 'cono' ? `un cono de ${area.pies} pies` : `una línea de ${area.pies} pies`}` : ''}; salvación de ${car === 'con' ? 'CON' : 'DES'}, mitad`,
        objetivos: 'enemigo', varias: true, dados, tipoDados: 'dano', ...(t ? { etiqueta: t, icono: ICONO_ALIENTO[t] } : {}), salvacion: { car, cd: 8 + pb + hj().mod.con, exito: 'mitad de daño' }, ...(area ? { area } : {}), ...mas,
      });
      if (!nuevo) return uno(dragon?.area, t ? {} : { bloqueo: 'Elige antes tu dragón' });
      const cono = /(\d+)-foot cone/i.exec(texto)?.[1], linea = /(\d+)-foot line that is (\d+) feet wide/i.exec(texto);
      return [
        ...(cono ? [uno({ forma: 'cono', pies: Number(cono) }, { id: 'cono', texto: 'Cono' })] : []),
        ...(linea ? [uno({ forma: 'linea', pies: Number(linea[1]), ancho: Number(linea[2]) }, { id: 'linea', texto: 'Línea' })] : []),
        ...(!cono && !linea ? [uno(undefined)] : []),
      ];
    },
  },
  {
    nombre: /^eerie token$/,
    pon: ({ p, ed }) => {
      const hay = p.efectos?.some((x) => x.nombre === 'Prenda inquietante');
      const sin = hay ? {} : { bloqueo: 'Crea antes la prenda' };
      return [
        { ...estado('Prenda inquietante', 'Creas la prenda: dura hasta tu próximo descanso largo', { tipo: 'descanso', descanso: 'largo' }, [nota('Alcance: 10 millas')]), id: 'crear', texto: 'Crear la prenda' },
        { id: 'mensaje', texto: 'Mensaje telepático', lema: 'Acción: hasta 25 palabras a quien lleve la prenda, a 10 millas', objetivos: 'yo', coste: 0, recurso: 'accion', pendiente: 'dile a quien la lleva tu mensaje de 25 palabras.', ...sin },
        {
          ...estado('Visión remota', `1 minuto viendo y oyendo desde la prenda, que al acabar se destruye${ed === '2014' ? '; mientras, cegado y ensordecido donde estás' : ''}`, tiempo(MINUTO), [nota('Ves y oyes desde la prenda. Al acabar, se destruye'), ...(ed === '2014' ? [nota('Ensordecido en tu sitio')] : [])], { ...(ed === '2014' ? { condicionYo: 'Cegado' } : {}) }),
          id: 'vision', texto: 'Visión remota', coste: 0, recurso: 'accion', sustituye: ['Prenda inquietante'], ...sin,
        },
      ];
    },
  },
  // La telepatía de siempre no se usa: lo que cuesta la acción es dejar que el otro conteste. En las dos ediciones, a uno solo
  { nombre: /^mind link$/, pon: ({ p }) => ({ lema: `Una criatura a ${10 * nivelTotal(p)} pies puede hablarte por telepatía durante 1 hora`, objetivos: 'otro', cambio: 'Te habla por telepatía durante 1 hora', unico: true, efecto: efecto('Vínculo mental', tiempo(HORA), [nota('Habla por telepatía con quien abrió el vínculo')], { lanzadorId: p.id }) }) },
  { nombre: /^partially amphibious$/, pon: () => estado('Respira bajo el agua', 'Respiras bajo el agua durante 1 hora', tiempo(HORA), [nota('Respira bajo el agua')]) },
  {
    nombre: /^(?:shapechanger|shape-shifter)$/,
    pon: ({ texto }) => {
      const x = cambiaForma('Cambias de aspecto y de voz hasta que lo dejes', 'Aspecto y voz de otra persona, Mediano o Pequeño; tus números no cambian');
      // [2024, EFA] «While shape-shifted with this trait, you have Advantage on Charisma checks»
      if (!/advantage on charisma checks/i.test(texto)) return x;
      return { ...x, lema: `${x.lema}; mientras, ventaja en pruebas de Carisma`, efecto: { ...x.efecto!, modificadores: [ventaja('pruebas de Carisma', 'prueba:car', 'hab:engano', 'hab:intimidacion', 'hab:interpretacion', 'hab:persuasion'), ...x.efecto!.modificadores] } };
    },
  },
  {
    nombre: /^shape self$/,
    pon: ({ ed }) => (ed === '2014'
      ? [
        { ...cambiaForma('Acción: te das cabeza, brazos y piernas hasta que vuelvas a ser una masa', 'Con forma humana puede llevar ropa y armadura de su tamaño'), id: 'forma', texto: 'Tomar forma', recurso: 'accion' },
        { id: 'pseudopodo', texto: 'Pseudópodo', lema: 'Acción adicional: sacas o recoges un brazo de 10 pies que mueve un objeto, abre una puerta o coge algo Diminuto (hasta 10 libras)', objetivos: 'yo', recurso: 'adicional' },
      ]
      : cambiaForma('Pasas a forma humanoide de dos patas hasta que vuelvas a la de bestia', 'En forma humanoide puede llevar ropa y armadura de su tamaño')),
  },
  {
    nombre: /^vampiric bite$/,
    pon: (x) => {
      const n = ultimoMordisco(x);
      const sin = n ? {} : { bloqueo: 'Muerde antes a una criatura que no sea constructo ni muerto viviente' };
      return [
        { id: 'drenar', texto: 'Drenar', lema: n ? `Recuperas ${n} PV: el daño de tu último mordisco` : 'Recuperas PV iguales al daño del mordisco', objetivos: 'yo', dados: String(n || 1), tipoDados: 'curacion', ...sin },
        { ...estado('Fortalecido por la sangre', `+${n || '…'} a tu próximo ataque o prueba`, x.ed === '2024' ? tiempo(MINUTO) : { tipo: 'indefinida' }, [{ objetivo: 'ataque', valor: n }, { objetivo: 'pruebas:todas', valor: n }, nota('Solo en la próxima tirada: si es una prueba, quítalo después')], { acabaAl: 'atacar' }), dados: undefined, id: 'fortalecer', texto: 'Fortalecerte', ...sin },
      ];
    },
  },
  { nombre: /^aggressive$/, pon: () => ({ lema: 'Te mueves hasta tu velocidad hacia un enemigo que veas', objetivos: 'yo', comunes: ['correr'], pendiente: 'acaba más cerca del enemigo de lo que empezó.' }) },
  { nombre: /^adrenaline rush$/, pon: ({ pb }) => ({ lema: `Corres como acción adicional y ganas ${pb} PV temporales`, objetivos: 'yo', comunes: ['correr'], ...temporales(String(pb)) }) },
  { nombre: /^astral spark$/, pon: ({ pb }) => golpe(`+${pb} de fuerza a quien acabas de golpear con un arma`, String(pb), 'fuerza') },
  { nombre: /^fury of the small$/, pon: ({ pb }) => golpe(`+${pb} de daño a una criatura más grande que tú a la que acabas de herir`, String(pb)) },
  {
    // [MPMM] «Starting at 3rd level, you also gain resistance to all damage when you teleport using this trait»
    nombre: /^blessing of the raven queen$/,
    pon: ({ p }) => (nivelTotal(p) >= 3
      ? estado('Bendición de la Reina Cuervo', 'Te teletransportas 30 pies y tienes resistencia a todo el daño hasta tu próximo turno', hastaTurno('inicio'), [{ objetivo: 'resistencia', texto: 'todo el daño' }])
      : { lema: 'Te teletransportas hasta 30 pies', objetivos: 'yo' }),
  },
  {
    nombre: /^chromatic warding$/,
    pon: ({ p }) => { const t = tipoDragon(p); return estado('Guarda cromática', `Inmune ${t ? `al ${t}` : 'al tipo de tu linaje'} durante 1 minuto`, tiempo(MINUTO), t ? [{ objetivo: 'inmunidad', texto: t }] : [nota('Inmune al daño del tipo de tu linaje')]); },
  },
  {
    nombre: /^draconic cry$/,
    pon: ({ p }) => marca('Hasta tu próximo turno, tú y tus aliados tenéis ventaja contra los enemigos a 10 pies que te oigan', efecto('Grito dracónico', hastaTurno('inicio', p.id), [], { lanzadorId: p.id, contra: { ventaja: true, deTodos: true } }), { unico: false, coste: 1, varias: true, radio: 10, soloContrarios: true }),
  },
  { nombre: /^draconic flight$/, pon: vuelo('Vuelo dracónico', tiempo(10 * MINUTO), '10 minutos') },
  { nombre: /^gem flight$/, pon: vuelo('Vuelo de gema', tiempo(MINUTO), '1 minuto') },
  {
    nombre: /^daunting roar$/,
    pon: ({ p }) => ({ lema: 'Los que elijas a 10 pies salvan SAB o quedan asustados hasta el final de tu próximo turno', condicion: 'Asustado', varias: true, radio: 10, soloContrarios: true, duracionFallo: hastaTurno('fin', p.id) }),
  },
  {
    nombre: /^(?:metallic breath weapon|enervating breath)$/,
    pon: ({ p, hj, pb }) => {
      const cd = 8 + hj().mod.con + pb;
      return [
        { id: 'enervante', texto: 'Aliento enervante', lema: 'Cono de 15 pies: salvan CON o quedan incapacitados hasta tu próximo turno', objetivos: 'enemigo', varias: true, area: CONO_15, salvacion: { car: 'con', cd, exito: 'no le afecta' }, condicion: 'Incapacitado', duracionFallo: hastaTurno('inicio', p.id) },
        { id: 'repulsion', texto: 'Aliento de repulsión', lema: 'Cono de 15 pies: salvan FUE o los empujas 20 pies y caen', objetivos: 'enemigo', varias: true, area: CONO_15, salvacion: { car: 'fue', cd, exito: 'no le afecta' }, condicion: 'Derribado', pendiente: 'empuja 20 pies a quien falle.' },
      ];
    },
  },
  {
    nombre: /^fey gift$/, ed: '2014',
    pon: ({ p, pb }) => {
      const ayuda = 'Ayudas a alguien como acción adicional';
      if (nivelTotal(p) < 3) return { lema: ayuda, objetivos: 'yo' };
      return [
        { id: 'hospitalidad', texto: 'Hospitalidad', lema: `${ayuda}; los dos ganáis 1d6+${pb} PV temporales`, objetivos: 'aliado', varios: 2, ...temporales(`1d6+${pb}`) },
        { id: 'paso', texto: 'Paso', lema: `${ayuda}; los dos tenéis +10 pies hasta tu próximo turno`, objetivos: 'aliado', varios: 2, cambio: '+10 pies de velocidad', efecto: efecto('Regalo feérico: Paso', hastaTurno('inicio', p.id), [{ objetivo: 'vel:caminar', valor: 10 }]) },
        { id: 'rencor', texto: 'Rencor', lema: `${ayuda}; al primero que golpee, desventaja en su siguiente ataque`, objetivos: 'aliado', cambio: 'Al primero que golpee, desventaja en su siguiente ataque', efecto: efecto('Regalo feérico: Rencor', hastaTurno('inicio', p.id), [nota('El primer objetivo al que golpees tiene desventaja en su siguiente ataque')]) },
      ];
    },
  },
  {
    nombre: /^fey step$/, ed: '2014',
    pon: (x) => {
      const { p, pb } = x;
      const salta = 'Te teletransportas 30 pies';
      if (nivelTotal(p) < 3) return { lema: salta, objetivos: 'yo' };
      const salvacion = { car: 'sab' as const, cd: 8 + pb + mejorMental(x), exito: 'no le afecta' };
      return [
        { id: 'otono', texto: 'Otoño', lema: `${salta}; hasta dos criaturas a 10 pies salvan SAB o quedan hechizadas 1 minuto`, objetivos: 'enemigo', varias: true, maxCriaturas: 2, salvacion, condicion: 'Hechizado', duracionFallo: tiempo(MINUTO) },
        { id: 'invierno', texto: 'Invierno', lema: `${salta}; antes, una criatura a 5 pies salva SAB o queda asustada`, objetivos: 'enemigo', radio: 5, soloContrarios: true, salvacion, condicion: 'Asustado', duracionFallo: hastaTurno('fin', p.id) },
        { id: 'primavera', texto: 'Primavera', lema: 'Se teletransporta 30 pies un aliado a 5 pies en tu lugar', objetivos: 'yo', pendiente: 'mueve a tu aliado hasta 30 pies.' },
        golpe(`${salta}; cada criatura que elijas a 5 pies recibe ${pb} de fuego`, String(pb), 'fuego', undefined, { id: 'verano', texto: 'Verano', varias: true }),
      ];
    },
  },
  {
    // El don del gigante: va en el nombre del linaje («Giant Ancestry (Fire)»)
    nombre: /^(?:giant ancestry \(fire\)|goliath \(fire giant ancestry\)|fire's burn)$/, ed: '2024',
    pon: () => golpe('+1d10 de fuego a quien acabas de golpear', '1d10', 'fuego'),
  },
  {
    nombre: /^(?:giant ancestry \(frost\)|goliath \(frost giant ancestry\)|frost's chill)$/, ed: '2024',
    pon: ({ p }) => golpe('+1d6 de frío a quien acabas de golpear, y −10 pies de velocidad', '1d6', 'frío', efecto('Frío del gigante', hastaTurno('inicio', p.id), [{ objetivo: 'velocidad', valor: -10 }])),
  },
  {
    nombre: /^(?:giant ancestry \(hill\)|goliath \(hill giant ancestry\)|hill's tumble)$/, ed: '2024',
    pon: () => ({ lema: 'Derribas a una criatura Grande o menor a la que acabas de golpear', objetivos: 'enemigo', marca: true, condicion: 'Derribado' }),
  },
  { nombre: /^(?:giant ancestry \(cloud\)|goliath \(cloud giant ancestry\)|cloud's jaunt)$/, ed: '2024', pon: () => ({ lema: 'Te teletransportas hasta 30 pies', objetivos: 'yo' }) },
  { nombre: /^(?:giant ancestry \(stone\)|goliath \(stone giant ancestry\)|stone's endurance)$/, pon: ({ hj }) => dado(conSuma('1d12', hj().mod.con), 'Reduce el daño') },
  { nombre: /^hidden step$/, pon: () => invisible('Paso oculto', 'Invisible hasta tu próximo turno o hasta que ataques', hastaTurno('inicio')) },
  {
    nombre: /^howl$/, ed: '2024',
    pon: ({ p }) => ({ lema: 'Los que elijas a 15 pies salvan SAB o tienen desventaja en ataques y salvaciones hasta tu próximo turno', varias: true, radio: 15, soloContrarios: true, efectoFallo: efecto('Aullido', hastaTurno('inicio', p.id), [desventaja('ataques y salvaciones', 'ataque', 'salv:todas')], { lanzadorId: p.id }) }),
  },
  { nombre: /^hungry jaws$/, pon: ({ pb }) => ({ lema: `Un mordisco como acción adicional; si impacta, ganas ${pb} PV temporales`, objetivos: 'yo', ataques: 1, ...temporales(String(pb)) }) },
  {
    nombre: /^large form$/, ed: '2024',
    pon: () => estado('Forma grande', 'Te haces Grande: ventaja en pruebas de Fuerza y +10 pies', tiempo(10 * MINUTO), [ventaja('pruebas de Fuerza', 'prueba:fue', 'hab:atletismo'), { objetivo: 'velocidad', valor: 10 }, nota('Tamaño Grande, si cabes')]),
  },
  { nombre: /^rabbit hop$/, pon: ({ pb }) => ({ lema: `Saltas ${5 * pb} pies sin provocar ataques de oportunidad`, objetivos: 'yo', pendiente: `mueve la ficha hasta ${5 * pb} pies; no provoca.` }) },
  {
    nombre: /^shifting(?: \((?:beasthide|longtooth|swiftstride|wildhunt)\))?$/,
    pon: ({ p, pb }) => {
      const forma = norm((p.habilidades ?? []).find((h) => /^shifting/i.test(h.nombre))?.nombre ?? '').match(/\((\w+)\)/)?.[1];
      const mods: Record<string, [string, Modificador[]]> = {
        beasthide: ['+1 a la CA', [{ objetivo: 'ca', valor: 1 }]],
        longtooth: ['colmillos de 1d6 como acción adicional', [nota('Acción adicional: un golpe con los colmillos')]],
        swiftstride: ['+10 pies', [{ objetivo: 'velocidad', valor: 10 }]],
        wildhunt: ['ventaja en pruebas de Sabiduría', [ventaja('pruebas de Sabiduría', 'prueba:sab', 'hab:medicina', 'hab:percepcion', 'hab:perspicacia', 'hab:supervivencia', 'hab:tratoConAnimales'), nota('Nadie a 30 pies tiene ventaja contra ti')]],
      };
      const [que, l] = mods[forma ?? ''] ?? ['tu forma bestial', []];
      const activa = p.efectos?.find((x) => x.nombre === FORMA_BESTIAL);
      if (activa) {
        const lema = 'Vuelves a tu aspecto como acción adicional';
        return [
          ...(forma === 'longtooth' ? [{ id: 'colmillos', texto: 'Golpe de colmillos', lema: 'Un ataque con tus colmillos como acción adicional', objetivos: 'yo' as const, coste: 0, ataques: 1 }] : []),
          ...(forma === 'swiftstride' ? [{ id: 'zancada', texto: 'Zancada', lema: 'Reacción, cuando alguien acaba su turno a 5 pies de ti: te mueves hasta 10 pies sin provocar', objetivos: 'yo' as const, coste: 0, recurso: 'reaccion' as const, pendiente: 'mueve la ficha hasta 10 pies; no provoca.' }] : []),
          { id: 'terminar', texto: 'Volver a tu aspecto', lema, objetivos: 'yo', coste: 0, acaba: { de: p.id, efectoId: activa.id } },
        ];
      }
      const t = `${2 * pb}`;
      return estado(FORMA_BESTIAL, `${forma === 'beasthide' ? `1d6+${t}` : t} PV temporales y ${que} durante 1 minuto`, tiempo(MINUTO), l, { ...temporales(forma === 'beasthide' ? `1d6+${t}` : t), ...(forma === 'longtooth' ? { ataques: 1 } : {}) });
    },
  },
  { nombre: /^stonecunning$/, ed: '2024', pon: () => estado('Sentido de la piedra', 'Sentido del temblor a 60 pies durante 10 minutos, sobre piedra', tiempo(10 * MINUTO), [{ objetivo: 'sentido:temblor', valor: 60, fijar: true }, nota('Solo mientras toques piedra')]) },
  {
    nombre: /^taunt$/,
    pon: (x) => ({ lema: 'Una criatura a 60 pies salva SAB o tiene desventaja contra todos menos contra ti hasta tu próximo turno', objetivos: 'enemigo', salvacion: { car: 'sab', cd: 8 + x.pb + mejorMental(x), exito: 'no le afecta' }, efectoFallo: efecto('Provocado', hastaTurno('inicio', x.p.id), [], { lanzadorId: x.p.id, contra: { desventajaOtros: true } }) }),
  },
  { nombre: /^glide$/, pon: () => ({ lema: 'Planeas en horizontal hasta tu velocidad y no recibes daño por la caída', objetivos: 'yo', pendiente: 'no recibe daño de la caída. Con su ficha en alto, sale en «Altura» y lo hace entero.' }) },
  {
    nombre: /^chameleon carapace$/,
    pon: () => estado('Caparazón camaleónico', 'Ventaja en Sigilo para esconderte donde estás', { tipo: 'indefinida' }, [ventaja('Sigilo donde has cambiado de color', 'hab:sigilo')]),
  },
  {
    nombre: /^hammering horns$/,
    pon: ({ hj, pb }) => ({ lema: 'Tras golpear, salva FUE o lo empujas 10 pies', objetivos: 'enemigo', salvacion: { car: 'fue', cd: 8 + pb + hj().mod.fue, exito: 'no le afecta' }, pendiente: 'si falla, empújalo 10 pies.' }),
  },
];

const DOTES: Regla[] = [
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
  { nombre: /^tavern brawler$/, ed: '2014', pon: () => ({ lema: 'Tras golpear sin armas o con un arma improvisada, intentas agarrarlo como acción adicional', objetivos: 'yo', ataques: 1, pendiente: 'usa Agarrar: ya está pagado.' }) },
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
  {
    nombre: /^boon of exquisite radiance$/,
    pon: () => ({ lema: 'Al tirar daño radiante, cada dado cuenta su máximo (una vez por descanso largo)', objetivos: 'yo', sinAccion: true, pendiente: 'cuenta el máximo en cada dado de daño radiante.' }),
  },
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
  { nombre: /^boon of looming shadows$/, pon: () => ({ lema: 'Esquivas como acción adicional', objetivos: 'yo', comunes: ['esquivar'] }) },
  { nombre: /^boon of speed$/, pon: () => ({ lema: 'Te retiras como acción adicional y dejas de estar agarrado', objetivos: 'yo', comunes: ['retirarse'], quita: ['Agarrado'] }) },
  {
    nombre: /^vampire's plaything$/,
    pon: () => [{ id: 'correr', texto: 'Correr', lema: 'Corres como acción adicional', objetivos: 'yo', comunes: ['correr'] }, { id: 'retirarse', texto: 'Retirarse', lema: 'Te retiras como acción adicional', objetivos: 'yo', comunes: ['retirarse'] }],
  },
  { nombre: /^spell subterfuge$/, pon: () => ({ lema: 'Tras lanzar con un espacio, corres y te escondes como acción adicional', objetivos: 'yo', comunes: ['correr'], pendiente: 'tira Sigilo para esconderte.' }) },
  { nombre: /^baleful scion$/, pon: ({ pb }) => ({ ...golpe(`+1d6+${pb} necrótico a quien acabas de herir, y te curas lo mismo`, `1d6+${pb}`, 'necrótico'), drena: true }) },
  { nombre: /^bloodlust$/, pon: ({ hj }) => ({ lema: 'Tras golpear a una criatura ensangrentada, gastas un dado de golpe y te curas', objetivos: 'yo', tipoDados: 'curacion', dadoGolpe: { de: 'yo', mas: hj().mod.con } }) },
  { nombre: /^durable$/, ed: '2024', pon: () => ({ lema: 'Gastas un dado de golpe y te curas lo que salga', objetivos: 'yo', tipoDados: 'curacion', dadoGolpe: { de: 'yo' } }) },
  { nombre: /^light bringer$/, pon: () => ({ lema: 'A la luz del sol, gastas un dado de golpe y te curas lo que salga', objetivos: 'yo', tipoDados: 'curacion', dadoGolpe: { de: 'yo' } }) },
  {
    nombre: /^healer$/,
    pon: ({ ed, pb, e }) => (ed === '2024'
      ? { lema: `Con un kit de sanador: el herido a 5 pies gasta un dado de golpe y recupera lo que salga +${pb}`, objetivos: 'aliado', tipoDados: 'curacion', dadoGolpe: { de: 'objetivo', mas: pb } }
      // [2014] 1d6 + 4 + sus dados de golpe: tantos como su nivel, y cada uno con el suyo
      : e.personajes.length ? { lema: 'Con un kit de sanador: 1d6+4 PV más el nivel de quien curas (una vez por descanso cada uno)', objetivos: 'aliado', tipoDados: 'curacion', dados: '1d6+4', masNivelObjetivo: true } : { lema: '', objetivos: 'aliado' }),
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
  { nombre: /^boon of the night spirit$/, pon: () => ({ ...invisible('Fundido con las sombras', 'En penumbra u oscuridad, invisible hasta que hagas algo', { tipo: 'indefinida' }, nota('Acaba al usar una acción, una adicional o la reacción')) }) },
  { nombre: /^delicious pain$/, pon: () => estado('Piel curtida', 'Resistencia a contundente, perforante y cortante hasta tu próximo turno', hastaTurno('inicio'), ['contundente', 'perforante', 'cortante'].map((t) => ({ objetivo: 'resistencia' as const, texto: t }))) },
  { nombre: /^fade away$/, pon: () => invisible('Desvanecerse', 'Invisible hasta el final de tu próximo turno o hasta que ataques', hastaTurno('fin')) },
  {
    nombre: /^fairy trickster$/,
    pon: ({ p }) => ({ lema: 'Tras golpear, salva SAB o tiene desventaja en las salvaciones hasta el final de tu próximo turno', objetivos: 'enemigo', efectoFallo: efecto('Aturullado', hastaTurno('fin', p.id), [desventaja('salvaciones', 'salv:todas')], { lanzadorId: p.id }) }),
  },
  {
    nombre: /^knight of the crown$/,
    pon: () => ({ lema: 'Un aliado a 30 pies ataca con su reacción: +1d8 al daño si impacta', objetivos: 'otro', cambio: '+1d8 al daño del ataque que hace ahora', efecto: efecto('Orden de atacar', ESTE_TURNO, [{ objetivo: 'danoExtra', texto: '1d8', condicion: 'el ataque de la orden' }]) }),
  },
  { nombre: /^knight of the rose$/, pon: (x) => { const f = conSuma('1d8', x.pb + Math.max(x.hj().mod.con, x.hj().mod.car)); return { lema: `Alguien a 30 pies (o tú) gana ${f} PV temporales`, objetivos: 'aliado', ...temporales(f) }; } },
  { nombre: /^purple dragon commandant$/, pon: (x) => { const f = conSuma('2d6', Math.max(x.hj().mod.fue, mejorMental(x))); return { lema: `Un aliado a 30 pies gana ${f} PV temporales`, objetivos: 'otro', ...temporales(f) }; } },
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
    pon: ({ hj, pb }) => estado('Aura de vorágine', 'Hasta tu próximo turno: resistencia a relámpago y trueno, y te atacan con desventaja', hastaTurno('inicio'), [
      { objetivo: 'resistencia', texto: 'relámpago' }, { objetivo: 'resistencia', texto: 'trueno' }, nota('Los ataques contra ti tienen desventaja'),
      nota(`Quien empiece su turno a 10 pies: salvación de FUE (CD ${8 + pb + Math.max(hj().mod.fue, hj().mod.sab, hj().mod.car)}) o su velocidad a la mitad`),
    ]),
  },
  { nombre: /^tyro of the gauntlet$/, pon: () => ({ lema: 'Reacción: evitas que empujen o arrastren a un aliado a 5 pies', objetivos: 'yo', pendiente: 'el aliado no se mueve.' }) },
  {
    nombre: /^portal jumper$/,
    pon: () => ({ lema: 'Gastas 15 pies de movimiento y te teletransportas hasta 15', objetivos: 'yo', gastaPies: 15 }),
  },
  { nombre: /^living shadow$/, pon: () => estado('Golpe alargado', '+10 pies de alcance en este ataque cuerpo a cuerpo', ESTE_TURNO, [nota('+10 pies de alcance en un ataque cuerpo a cuerpo de este turno')], { acabaAl: 'atacar' }) },
  {
    nombre: /^greater aberrant mark$/,
    pon: ({ hj }) => ({ lema: 'Al lanzar un truco, gastas un dado de golpe: PV temporales y el mismo daño de fuerza a otro a 30 pies', objetivos: 'yo', temporales: true, tipoDados: 'otra', etiqueta: 'PV temporales', dadoGolpe: { de: 'yo', mas: hj().mod.con }, pendiente: 'otra criatura a 30 pies recibe de fuerza lo que ha salido en el dado (sin CON).' }),
  },
  {
    nombre: /^inspiring leader$/, usos: SIN_USOS,
    pon: (x) => {
      const n = nivelTotal(x.p) + (x.ed === '2024' ? Math.max(x.hj().mod.sab, x.hj().mod.car) : x.hj().mod.car);
      return { lema: `Hasta seis a 30 pies ganan ${n} PV temporales (${x.ed === '2024' ? 'al acabar un descanso' : '10 minutos de discurso, una vez por descanso cada uno'})`, objetivos: 'aliado', varios: 6, sinAccion: true, ...temporales(String(alMenos1(n))) };
    },
  },
  {
    nombre: /^chef$/, usos: ({ pb }) => ({ max: pb, recarga: 'Descanso largo' }),
    pon: ({ pb }) => ({ lema: `Alguien se come un bocado tuyo (acción adicional suya) y gana ${pb} PV temporales`, objetivos: 'aliado', sinAccion: true, ...temporales(String(pb)) }),
  },
  { nombre: /^orcish fury$/, pon: () => ({ lema: 'Al impactar con un arma, tiras uno de sus dados otra vez y lo sumas al daño', objetivos: 'yo', pendiente: 'tira otra vez uno de los dados del arma y súmalo.' }) },
  {
    nombre: /^charger$/, ed: '2024', usos: SIN_USOS,
    pon: () => [
      { ...golpe('Tras cargar 10 pies en línea recta: +1d8 al daño del golpe', '1d8'), id: 'dano', texto: 'Más daño' },
      { id: 'empuje', texto: 'Empujar', lema: 'Tras cargar 10 pies: empujas al objetivo 10 pies, si no es más de una talla mayor', objetivos: 'yo', pendiente: 'mueve al objetivo 10 pies.' },
    ],
  },
  {
    nombre: /^shield master$/, ed: '2024',
    pon: ({ pb, hj }) => {
      const salvacion = { car: 'fue' as const, cd: 8 + pb + hj().mod.fue, exito: 'no le afecta' };
      return [
        { id: 'derribar', texto: 'Golpe de escudo: derribar', lema: 'Una vez por turno, al acertar cuerpo a cuerpo: salva FUE o cae', objetivos: 'enemigo', salvacion, condicion: 'Derribado', sinAccion: true },
        { id: 'empujar', texto: 'Golpe de escudo: empujar', lema: 'Una vez por turno, al acertar cuerpo a cuerpo: salva FUE o lo empujas 5 pies', objetivos: 'enemigo', salvacion, pendiente: 'si falla, muévelo 5 pies.', sinAccion: true },
        { id: 'interponer', texto: 'Interponer el escudo', lema: 'Reacción: si superas la salvación de DES, no recibes daño', objetivos: 'yo', pendiente: 'si ha superado la salvación, no recibe daño.' },
      ];
    },
  },
  // Empujar va dentro de la acción de Atacar: con un ataque suelto, sale con la adicional
  { nombre: /^shield master$/, ed: '2014', pon: () => ({ lema: 'Tras atacar, empujas con el escudo a alguien a 5 pies como acción adicional', objetivos: 'yo', ataques: 1, pendiente: 'usa Empujar: ya está pagado.' }) },
  {
    nombre: /^slasher$/, usos: SIN_USOS,
    pon: ({ p }) => [
      { id: 'tendon', texto: 'Cortar el tendón', ...marca('−10 pies de velocidad a quien has cortado, hasta tu próximo turno', efecto('Tendón cortado', hastaTurno('inicio', p.id), [{ objetivo: 'velocidad', valor: -10 }], { lanzadorId: p.id })) },
      { id: 'critico', texto: 'Crítico', ...marca('Tras un crítico cortante: desventaja en sus ataques hasta tu próximo turno', efecto('Herida grave', hastaTurno('inicio', p.id), [desventaja('ataques', 'ataque')], { lanzadorId: p.id })) },
    ],
  },
  {
    nombre: /^crusher$/, usos: SIN_USOS,
    pon: ({ p }) => [
      { id: 'empuje', texto: 'Empujar', lema: 'Una vez por turno, al golpear con daño contundente: lo mueves 5 pies', objetivos: 'yo', pendiente: 'mueve al objetivo 5 pies.' },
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
        una('cloud', 'Golpe de nube', '1d4', 'trueno', { que: 'salva SAB o eres invisible para él hasta tu próximo turno', salvacion: salva('sab'), pendiente: 'si falla, no te ve hasta tu próximo turno o hasta que ataques.' }),
        una('fire', 'Golpe de fuego', '1d10', 'fuego'),
        una('frost', 'Golpe de escarcha', '1d6', 'frío', { que: 'salva CON o su velocidad es 0', salvacion: salva('con'), efectoFallo: efecto('Golpe de escarcha', hastaTurno('inicio', p.id), [{ objetivo: 'velocidadCero' }]) }),
        una('hill', 'Golpe de colina', '1d6', undefined, { que: 'salva FUE o cae', salvacion: salva('fue'), condicion: 'Derribado' }),
        una('stone', 'Golpe de piedra', '1d6', 'fuerza', { que: 'salva FUE o lo empujas 10 pies', salvacion: salva('fue'), pendiente: 'si falla, empújalo 10 pies.' }),
        una('storm', 'Golpe de tormenta', '1d6', 'relámpago', { que: 'salva CON o ataca con desventaja', salvacion: salva('con'), efectoFallo: efecto('Golpe de tormenta', hastaTurno('inicio', p.id), [desventaja('ataques', 'ataque')]) }),
      ];
      const suyo = lista.filter((o) => new RegExp(`\\b${o.id} strike\\b`, 'i').test(texto.split('\n')[0]) || new RegExp(`\\(${o.id}`, 'i').test(texto.split('\n')[0]));
      return suyo.length === 1 ? suyo : lista;
    },
  },
];

const OPCIONES: Regla[] = [
  // El Libro de las sombras y el pacto de la hoja
  {
    nombre: /^gift of the protectors$/, usos: SIN_USOS,
    pon: ({ p, ed, pb, hj }) => {
      const n = ed === '2024' ? alMenos1(hj().mod.car) : pb;
      return {
        lema: `Hasta ${n} ${n === 1 ? 'nombre' : 'nombres'} en tu libro: el primero que caiga a 0 PV se queda con 1 (una vez por tu descanso largo)`, objetivos: 'aliado', varios: n, sinAccion: true, unico: true,
        cambio: 'Su nombre está en el libro', efecto: efecto(PROTECTORES, { tipo: 'indefinida' }, [{ objetivo: 'noCae', valor: 1 }], { lanzadorId: p.id }),
      };
    },
  },
  {
    nombre: /^pact of the blade$/,
    pon: ({ ed }) => estado('Arma del pacto', ed === '2024' ? 'Te vinculas al arma principal: ataca y daña con CAR, si es mejor' : 'El arma que llevas en la mano principal es la de tu pacto: eres competente y cuenta como mágica', { tipo: 'indefinida' }, [{ objetivo: 'armaPacto' }]),
  },
  {
    nombre: /^gaze of two minds$/,
    pon: ({ ed }) => estado('Mirada de dos mentes', `Percibes por los sentidos de quien has tocado hasta el final de tu próximo turno${ed === '2014' ? '; tú, cegado y ensordecido' : ''}`, hastaTurno('fin'), [
      nota('Ves y oyes por la otra criatura; para mantenerlo, úsalo otra vez en tu turno'), ed === '2014' ? nota('Ensordecido a lo que le rodea') : nota('A 60 pies o menos de ella, puedes lanzar conjuros desde su espacio'),
    ], { sustituye: ['Mirada de dos mentes'], ...(ed === '2014' ? { condicionYo: 'Cegado' } : {}) }),
  },
  {
    nombre: /^commander's strike$/,
    pon: ({ sup, ed }) => ({ lema: `En lugar de uno de tus ataques${ed === '2014' ? ' y con tu adicional' : ''}: un aliado ataca con su reacción y suma 1${sup} al daño`, objetivos: 'otro', dados: undefined, cambio: `Ataca ahora con su reacción: +1${sup} al daño`, efecto: efecto('Orden de atacar', ESTE_TURNO, [{ objetivo: 'danoExtra', texto: `1${sup}`, condicion: 'el ataque de la orden' }]) }),
  },
  {
    nombre: /^grappling strike$/,
    pon: ({ sup }) => ({ ...estado('Golpe con presa', `Intentas agarrar a quien acabas de golpear, con +1${sup} a Atletismo`, ESTE_TURNO, [{ objetivo: 'hab:atletismo', dado: `1${sup}` }]), dados: undefined, ataques: 1, pendiente: 'usa Agarrar: ya está pagado.' }),
  },
  {
    nombre: /^lunging attack$/, ed: '2014',
    pon: ({ sup }) => ({ ...estado('Estocada', `+5 pies de alcance en este ataque; si impacta, +1${sup} al daño`, ESTE_TURNO, [nota('+5 pies de alcance en un ataque cuerpo a cuerpo de este turno'), { objetivo: 'danoExtra', texto: `1${sup}`, condicion: 'el ataque de la estocada' }]), dados: undefined }),
  },
  // Runas del Caballero rúnico (2014)
  { nombre: /^frost rune$/, pon: () => estado('Runa de escarcha', '+2 a pruebas y salvaciones de Fuerza y Constitución durante 10 minutos', tiempo(10 * MINUTO), (['prueba:fue', 'prueba:con', 'salv:fue', 'salv:con'] as const).map((objetivo) => ({ objetivo, valor: 2 }))) },
  { nombre: /^hill rune$/, pon: () => estado('Runa de la colina', 'Resistencia a contundente, perforante y cortante durante 1 minuto', tiempo(MINUTO), ['contundente', 'perforante', 'cortante'].map((t) => ({ objetivo: 'resistencia' as const, texto: t }))) },
  { nombre: /^storm rune$/, pon: () => estado('Runa de tormenta', 'Durante 1 minuto, tu reacción da ventaja o desventaja a una tirada a 60 pies', tiempo(MINUTO), [nota('Reacción: ventaja o desventaja a un ataque, una prueba o una salvación a 60 pies')]) },
  // Invocaciones
  {
    nombre: /^cloak of flies$/,
    pon: ({ hj }) => estado('Manto de moscas', `Aura de 5 pies: ${Math.max(0, hj().mod.car)} de veneno a quien empiece su turno en ella`, { tipo: 'indefinida' }, [
      ventaja('Intimidación', 'hab:intimidacion'), desventaja('las demás pruebas de Carisma', 'hab:engano', 'hab:interpretacion', 'hab:persuasion'), nota(`Quien empiece su turno a 5 pies recibe ${Math.max(0, hj().mod.car)} de veneno`),
    ]),
  },
  { nombre: /^maddening hex$/, pon: ({ hj }) => { const n = alMenos1(hj().mod.car); return golpe(`${n} psíquico a quien tienes maldito, a 30 pies, y a los que elijas a 5 pies de él`, String(n), 'psíquico'); } },
  { nombre: /^one with shadows$/, ed: '2014', pon: () => invisible('Uno con las sombras', 'En penumbra u oscuridad, invisible hasta que te muevas o hagas algo', { tipo: 'indefinida' }, nota('Acaba si te mueves, actúas o usas una reacción')) },
  { nombre: /^ghostly gaze$/, pon: () => estado('Mirada fantasmal', 'Ves a través de lo sólido a 30 pies durante 1 minuto (concentración)', tiempo(MINUTO), [{ objetivo: 'sentido:oscuridad', valor: 30, fijar: true }, nota('Ves a través de objetos sólidos a 30 pies')]) },
  {
    nombre: /^rebuke of the talisman$/,
    pon: ({ pb }) => golpe(`Reacción: ${pb} psíquico a quien ha golpeado a quien lleva tu talismán, y lo empujas 10 pies`, String(pb), 'psíquico', undefined, { pendiente: 'empújalo hasta 10 pies del talismán.' }),
  },
  {
    nombre: /^lifedrinker$/, ed: '2024', usos: SIN_USOS,
    pon: ({ hj }) => [
      ...(['necrótico', 'psíquico', 'radiante'] as const).map((t) => ({ ...golpe(`+1d6 ${t} a quien acabas de golpear con tu arma del pacto`, '1d6', t), id: norm(t), texto: t.charAt(0).toUpperCase() + t.slice(1) })),
      { id: 'curar', texto: 'Curarte', lema: 'Al golpear con tu arma del pacto, gastas un dado de golpe y te curas', objetivos: 'yo' as const, tipoDados: 'curacion' as const, dadoGolpe: { de: 'yo' as const, mas: hj().mod.con } },
    ],
  },
  // Maniobras (las que solo suman el dado al ataque o a la prueba ya van con su dado: maniobras.ts)
  { nombre: /^rally$/, pon: ({ sup, hj, ed, nivel }) => { const f = conSuma(`1${sup}`, ed === '2024' ? Math.floor(nivel / 2) : hj().mod.car); return { lema: `Un aliado gana ${f} PV temporales`, objetivos: 'otro', ...temporales(f) }; } },
  {
    nombre: /^evasive footwork$/,
    pon: ({ sup, ed }) => ({
      lema: ed === '2024' ? `Te retiras y sumas 1${sup} a la CA hasta tu próximo turno` : `Suma 1${sup} a tu CA mientras te mueves`, objetivos: 'yo', dados: `1${sup}`, tipoDados: 'otra', etiqueta: 'Suma a la CA', suma: 'ca', cambio: 'Suma el dado a su CA',
      efecto: efecto('Juego de pies', ed === '2024' ? hastaTurno('inicio') : ESTE_TURNO, []), ...(ed === '2024' ? { comunes: ['retirarse' as const] } : {}),
    }),
  },
  {
    nombre: /^bait and switch$/,
    pon: ({ p, sup }) => ({ lema: `Cambias el sitio con alguien a 5 pies; él o tú suma 1${sup} a la CA hasta tu próximo turno`, objetivos: 'aliado', dados: `1${sup}`, tipoDados: 'otra', etiqueta: 'Suma a la CA', suma: 'ca', cambio: 'Suma el dado a su CA', efecto: efecto('Cebo y cambio', hastaTurno('inicio', p.id), []), pendiente: 'intercambia las dos fichas: no provoca.' }),
  },
  {
    nombre: /^feinting attack$/,
    pon: ({ p, sup }) => ({ ...marca(`Ventaja en tu próximo ataque contra él este turno; si impacta, +1${sup} al daño`, efecto('Finta', ESTE_TURNO, [], { lanzadorId: p.id, contra: { ventaja: true, dano: `1${sup}`, condicion: 'el ataque de la finta' } })), dados: undefined }),
  },
  {
    nombre: /^distracting strike$/,
    pon: ({ p, sup }) => golpe(`+1${sup} al daño, y el próximo ataque de otro contra él tiene ventaja`, `1${sup}`, undefined, efecto('Distraído', hastaTurno('inicio', p.id), [nota(`La ventaja es para otro que no sea ${primero(p)}`)], { lanzadorId: p.id, contra: { ventaja: true, deTodos: true, unaVez: true } })),
  },
  {
    nombre: /^goading attack$/,
    pon: ({ p, sup }) => ({ ...CON_DADO(sup), lema: `+1${sup} al daño; salva SAB o tiene desventaja contra todos menos contra ti`, efectoFallo: efecto('Provocado', hastaTurno('fin', p.id), [], { lanzadorId: p.id, contra: { desventajaOtros: true } }) }),
  },
  { nombre: /^menacing attack$/, pon: ({ p, sup }) => ({ ...CON_DADO(sup), lema: `+1${sup} al daño; salva SAB o queda asustado hasta el final de tu próximo turno`, condicion: 'Asustado', duracionFallo: hastaTurno('fin', p.id) }) },
  { nombre: /^trip attack$/, pon: ({ sup }) => ({ ...CON_DADO(sup), lema: `+1${sup} al daño; si es Grande o menor, salva FUE o cae`, condicion: 'Derribado' }) },
  { nombre: /^pushing attack$/, pon: ({ sup }) => ({ ...CON_DADO(sup), lema: `+1${sup} al daño; si es Grande o menor, salva FUE o lo empujas 15 pies`, pendiente: 'si falla, empújalo hasta 15 pies.' }) },
  { nombre: /^disarming attack$/, pon: ({ sup }) => ({ ...CON_DADO(sup), lema: `+1${sup} al daño; salva FUE o suelta lo que elijas`, pendiente: 'si falla, suelta el objeto a sus pies.' }) },
  { nombre: /^sweeping attack$/, pon: ({ sup }) => golpe(`1${sup} de daño a otra criatura a 5 pies de la primera, si tu tirada también le da`, `1${sup}`) },
  { nombre: /^lunging attack$/, ed: '2024', pon: ({ sup }) => ({ lema: `Corres como acción adicional; si avanzas 5 pies en línea recta antes de golpear, +1${sup} al daño`, objetivos: 'yo', comunes: ['correr'], ...estadoLanza(sup) }) },
];

/** Las maniobras que suman el dado al daño y además hacen salvar: el daño lo recibe supere o falle. */
function CON_DADO(sup: string): Partial<Parche> { return { objetivos: 'enemigo', dados: `1${sup}`, tipoDados: 'dano', exitoConDano: true }; }
function estadoLanza(sup: string): Partial<Parche> {
  return { dados: undefined, cambio: 'Corre, y su carga suma el dado', efecto: efecto('Embestida', ESTE_TURNO, [{ objetivo: 'danoExtra', texto: `1${sup}`, condicion: 'tras avanzar 5 pies en línea recta' }]) };
}

export const REGLAS_ORIGEN: Regla[] = [...RAZAS, ...DOTES, ...OPCIONES];
