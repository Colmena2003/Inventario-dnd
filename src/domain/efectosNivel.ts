// Lo que hacen al usarlos los rasgos de clase y subclase de nivel 7 a 20: las formas finales, las alas, las invisibilidades,
// las curaciones y los dados. Mismas piezas que efectosRasgo.ts, y cada regla leída del compendio de su edición. Los que
// están siempre puestos van en pasivasNivel.ts. Lo que la app no puede hacer cumplir se queda como nota en el efecto.

import { pacto } from './conjuros';
import type { ContextoRasgo, Parche, Regla } from './efectosRasgo';
import { FISICO } from './pasivasNivel';
import { alMenos1, conSuma, dado, efecto, ESTE_TURNO, estado, hastaTurno, marca, nota, primero, tiempo, ventaja } from './piezasRasgo';
import { enTurnoDeCombate } from './economia';
import { FURIA } from './reglas';
import { norm } from './texto';
import type { EfectoTemporal, Modificador, Personaje } from './tipos';
import { HORA, MINUTO } from './uso';

const TIPOS = [...FISICO, 'ácido', 'frío', 'fuego', 'fuerza', 'necrótico', 'psíquico', 'radiante', 'relámpago', 'trueno', 'veneno'];
const resiste = (...tipos: string[]): Modificador[] => tipos.map((texto) => ({ objetivo: 'resistencia', texto }));
const menos = (...tipos: string[]) => resiste(...TIPOS.filter((t) => !tipos.includes(t)));
const vuela = (valor: number): Modificador => ({ objetivo: 'vel:volar', valor, fijar: true });
const TODO = ventaja('ataques, pruebas y salvaciones', 'ataque', 'pruebas:todas', 'salv:todas');
const ATRAVIESA = (dano: string) => nota(`Atraviesas criaturas y objetos como terreno difícil; ${dano} de fuerza si acabas el turno dentro`);
const INCAPAZ = nota('Acaba si quedas incapacitado');
const enFuria = (p: Personaje) => !!p.efectos?.some((x) => x.nombre === FURIA);
const cdConjuros = ({ hj }: ContextoRasgo) => hj().conjuros?.cd.total ?? 8 + hj().competencia.total + Math.max(hj().mod.car, hj().mod.sab);

/** Una cura fija: el número ya hecho, sin tirar. */
const cura = (n: number, lema: string, mas: Partial<Parche> = {}): Parche => ({ lema, objetivos: 'yo', dados: String(n), tipoDados: 'curacion', ...mas });

/** Los conjuros que hay sobre la party, para acabar con uno: cada efecto que dejó un lanzamiento. */
function conjurosPuestos({ e }: ContextoRasgo): Parche[] {
  const deRasgo = (ef: EfectoTemporal) => !!e.personajes.find((q) => q.id === ef.lanzadorId)?.habilidades?.some((h) => !h.conjuro && norm(h.nombre) === norm(ef.nombre));
  return e.personajes.flatMap((q) => (q.efectos ?? []).filter((ef) => ef.lanzamientoId && !deRasgo(ef)).map((ef): Parche => ({
    id: `acaba-${q.id}-${ef.id}`, texto: `${ef.nombre} (${primero(q)})`, lema: `Acaba con ${ef.nombre}, que lleva ${primero(q)}`, objetivos: 'yo', acaba: { de: q.id, efectoId: ef.id }, pendiente: `se acaba ${ef.nombre} en ${primero(q)}.`,
  })));
}

export const REGLAS_NIVEL: Regla[] = [
  // ── Lo que se hace con un golpe, un floreo o un paso ──
  {
    nombre: /^curving shot$/,
    pon: ({ ed }) => ({ lema: `Tras fallar${ed === '2014' ? ' con una flecha mágica' : ' con un arma con munición'}: repites el ataque contra otro objetivo a 60 pies del primero`, objetivos: 'yo', ataques: 1 }),
  },
  {
    nombre: /^masterful shots$/, ed: '2024',
    pon: () => ({ lema: 'Cuando alguien te falla: te mueves la mitad de tu velocidad sin ataques de oportunidad y le disparas', objetivos: 'yo', ataques: 1, pendiente: 'muévete hasta la mitad de tu velocidad lejos de él, sin ataques de oportunidad.' }),
  },
  {
    // Van dentro de la Ráfaga de golpes: la cura ocupa uno de sus golpes y el daño se añade a uno que ha dado
    nombre: /^flurry of healing and harm$/, usos: ({ ed, hj }) => (ed === '2024' ? { max: alMenos1(hj().mod.sab), recarga: 'Descanso largo' } : null),
    pon: ({ e, p, marcial, hj }) => {
      const f = conSuma(`1${marcial}`, hj().mod.sab), quedan = p.economia?.sueltos ?? 0;
      const sinRafaga = enTurnoDeCombate(e, p.id) && !quedan ? { bloqueo: 'Usa antes la Ráfaga de golpes: ocupa uno de sus golpes' } : {};
      return [
        { id: 'curar', texto: 'Curar en vez de un golpe', lema: `${f} de curación a quien tocas, sin gastar puntos`, objetivos: 'aliado', dados: f, tipoDados: 'curacion', sinAccion: true, gastaSuelto: true, ...sinRafaga },
        { id: 'danar', texto: 'Dañar con un golpe', lema: `${f} necrótico a quien acabas de golpear, sin gastar puntos; una vez por turno`, objetivos: 'enemigo', marca: true, dados: f, tipoDados: 'dano', etiqueta: 'necrótico', sinAccion: true },
      ];
    },
  },
  { nombre: /^master's flourish$/, usos: () => null, pon: () => ({ ...dado('1d6', 'Floreo sin gastar inspiración'), sinAccion: true }) },
  {
    nombre: /^shadow step$/,
    pon: ({ ed }) => estado('Paso sombrío', 'Te teleportas 60 pies entre sombras: ventaja en tu siguiente ataque cuerpo a cuerpo de este turno', ESTE_TURNO, [ventaja('tu siguiente ataque cuerpo a cuerpo', 'ataque:cac')], {
      acabaAl: 'atacar', pendiente: `sales y llegas a ${ed === '2014' ? 'luz tenue u oscuridad' : 'sitios del todo en luz tenue u oscuridad'}.`,
    }),
  },
  {
    nombre: /^improved shadow step$/, ed: '2024',
    pon: () => estado('Paso sombrío', 'Te teleportas 60 pies aunque haya luz, con un golpe sin armas al llegar', ESTE_TURNO, [ventaja('tu siguiente ataque cuerpo a cuerpo', 'ataque:cac')], { acabaAl: 'atacar', ataques: 1 }),
  },
  {
    nombre: /^infectious inspiration$/,
    pon: ({ inspiracion }) => {
      const d = `1${inspiracion}`;
      return {
        lema: `Cuando alguien acierta con tu inspiración: das ${d} a otra criatura, sin gastar la tuya`, objetivos: 'otro', cambio: `Gana ${d} de inspiración`,
        efecto: efecto('Inspiración bárdica', tiempo(10 * MINUTO), [nota(`Suma ${d} a una prueba, ataque o salvación`)]),
      };
    },
  },
  {
    nombre: /^strength before death$/, ed: '2014',
    pon: ({ p }) => ({
      lema: 'Al caer a 0 PV: un turno entero ya, antes de caer inconsciente', objetivos: 'yo', turnoDeMas: true, ...(p.pvActual > 0 ? { bloqueo: 'Solo al caer a 0 PV' } : {}),
      pendiente: 'haz ahora tu turno de más; si al acabar sigues a 0 PV, caes inconsciente.',
    }),
  },
  {
    nombre: /^cleansing touch$/, ed: '2014',
    pon: (x) => { const l = conjurosPuestos(x); return l.length ? l : { lema: 'Acaba con un conjuro sobre ti o sobre quien tocas', objetivos: 'yo', bloqueo: 'No hay ningún conjuro sobre la party' }; },
  },
  {
    nombre: /^echo avatar$/,
    pon: () => estado('Ojos del eco', 'Ves y oyes por tu eco hasta 10 minutos; tú quedas ciego y sordo', tiempo(10 * MINUTO), [
      nota('Ves y oyes por tu eco, que puede alejarse hasta 1000 pies'), nota('Tu cuerpo está ciego y sordo; acabas cuando quieras, sin acción'),
    ], { condicionYo: 'Cegado' }),
  },
  // ── Aliados ──
  {
    nombre: /^zealous presence$/,
    pon: ({ p }) => ({
      lema: 'Hasta diez criaturas a 60 pies: ventaja en ataques y salvaciones hasta tu próximo turno', objetivos: 'otro', varios: 10, cambio: 'Ventaja en ataques y salvaciones',
      efecto: efecto('Presencia fervorosa', hastaTurno('inicio', p.id), [ventaja('ataques y salvaciones', 'ataque', 'salv:todas')]),
    }),
  },
  {
    // «Protected by half cover»: +2 a la CA y a las salvaciones de Destreza
    nombre: /^bulwark of force$/,
    pon: ({ hj }) => ({
      lema: `Media cobertura (+2 a CA y salvaciones de DES) a hasta ${alMenos1(hj().mod.int)}, 1 minuto`, objetivos: 'aliado', varios: alMenos1(hj().mod.int), cambio: '+2 a la CA y a las salvaciones de DES',
      efecto: efecto('Baluarte de fuerza', tiempo(MINUTO), [{ objetivo: 'ca', valor: 2 }, { objetivo: 'salv:des', valor: 2 }, nota('Es media cobertura: no se suma a otra')]),
    }),
  },
  {
    nombre: /^(?:divine reaper|keeper of souls)$/, usos: ({ ed }) => (ed === '2024' ? { max: 1, recarga: 'Descanso corto' } : null),
    pon: ({ ed, nivel }) => (ed === '2024'
      ? cura(2 * nivel, `Al morir un enemigo a 60 pies: ${2 * nivel} PV a ti o a otro`, { objetivos: 'aliado', sinAccion: true })
      : { lema: 'Al morir un enemigo a 60 pies: tantos PV como Dados de Golpe tuviera él', objetivos: 'yo', pendiente: 'cura a quien elijas tantos PV como Dados de Golpe tuviera el muerto.', sinAccion: true }),
  },

  // ── Formas y estados propios ──
  {
    nombre: /^corona of light$/,
    pon: ({ ed }) => estado('Corona de luz', 'Luz a 60 pies: tus enemigos salvan peor contra fuego y radiante', tiempo(MINUTO), [
      nota(`Los enemigos a 60 pies tienen desventaja al salvar contra ${ed === '2024' ? 'tu Resplandor del alba y ' : ''}los conjuros de fuego o radiante`), nota('Luz brillante a 60 pies y tenue 30 más'),
    ]),
  },
  {
    nombre: /^awakened astral self$/,
    pon: () => estado('Yo astral despierto', '+2 a la CA durante 10 minutos', tiempo(10 * MINUTO), [
      { objetivo: 'ca', valor: 2 }, nota('Al atacar dos veces con Ataque adicional, puedes atacar tres si todos son con los brazos astrales'), nota('Brazos y rostro astrales incluidos'), INCAPAZ,
    ]),
  },
  {
    nombre: /^empty body$/, ed: '2014',
    pon: () => estado('Cuerpo vacío', 'Invisible y resistente a todo menos a la fuerza, 1 minuto', tiempo(MINUTO), menos('fuerza'), { condicionYo: 'Invisible' }),
  },
  {
    nombre: /^superior defense$/, ed: '2024',
    pon: () => estado('Defensa superior', 'Resistencia a todo el daño menos el de fuerza, 1 minuto', tiempo(MINUTO), [...menos('fuerza'), INCAPAZ]),
  },
  {
    nombre: /^elder champion$/,
    pon: ({ ed }) => estado('Campeón ancestral', 'Recuperas 10 PV al empezar cada turno, 1 minuto', tiempo(MINUTO), [
      nota(ed === '2024' ? 'Tus conjuros de una acción se pueden lanzar como acción adicional' : 'Tus conjuros de paladín de 1 acción se pueden lanzar como acción adicional'),
      nota(ed === '2024' ? 'Los enemigos en tu Aura de protección tienen desventaja al salvar contra tus conjuros y tu Canalizar divinidad' : 'Los enemigos a 10 pies tienen desventaja al salvar contra tus conjuros de paladín y tu Canalizar divinidad'),
    ], { efecto: efecto('Campeón ancestral', tiempo(MINUTO), [
      nota(ed === '2024' ? 'Tus conjuros de una acción se pueden lanzar como acción adicional' : 'Tus conjuros de paladín de 1 acción se pueden lanzar como acción adicional'),
      nota(ed === '2024' ? 'Los enemigos en tu Aura de protección tienen desventaja al salvar contra tus conjuros y tu Canalizar divinidad' : 'Los enemigos a 10 pies tienen desventaja al salvar contra tus conjuros de paladín y tu Canalizar divinidad'),
    ], { porTurno: { momento: 'inicio', formula: '10', cura: true } }) }),
  },
  {
    nombre: /^invincible conqueror$/,
    pon: () => estado('Conquistador invencible', 'Resistencia a todo el daño, crítico con 19–20 y un ataque más, 1 minuto', tiempo(MINUTO), [
      ...resiste('todo el daño'), { objetivo: 'critico', valor: 1 }, nota('Un ataque más al usar la acción de Atacar'), nota('El crítico con 19 es solo cuerpo a cuerpo'),
    ]),
  },
  {
    nombre: /^exalted champion$/,
    pon: () => estado('Campeón exaltado', 'Resistencia al daño físico no mágico y ventaja en salvaciones de SAB, 1 hora', tiempo(HORA), [
      ...resiste(...FISICO.map((t) => `${t} (no mágico)`)), ventaja('salvaciones de Sabiduría', 'salv:sab'),
      nota('Tus aliados a 30 pies tienen ventaja en salvaciones de muerte y de Sabiduría'),
    ]),
  },
  {
    nombre: /^holy nimbus$/,
    pon: ({ ed, hj }) => {
      const n = ed === '2024' ? alMenos1(hj().mod.car + hj().competencia.total) : 10;
      return estado('Nimbo sagrado', `Los enemigos que empiecen su turno en tu luz reciben ${n} de daño radiante`, tiempo(ed === '2024' ? 10 * MINUTO : MINUTO), [
        nota(`Un enemigo que empieza su turno en tu ${ed === '2024' ? 'Aura de protección' : 'luz (30 pies)'} recibe ${n} radiante`),
        ventaja(ed === '2024' ? 'salvaciones que provoque un infernal o un muerto viviente' : 'salvaciones contra conjuros de infernales y muertos vivientes'),
      ]);
    },
  },
  {
    nombre: /^living legend$/,
    pon: () => estado('Leyenda viva', 'Ventaja en pruebas de Carisma, un fallo se vuelve acierto cada turno y repites salvaciones', tiempo(MINUTO), [
      ventaja('pruebas de Carisma', 'prueba:car', 'hab:persuasion', 'hab:engano', 'hab:intimidacion', 'hab:interpretacion'),
      nota('Una vez en cada uno de tus turnos, un ataque con arma que falla impacta'), nota('Si fallas una salvación, tu reacción la repite'),
    ]),
  },
  {
    nombre: /^noble scion$/,
    pon: () => estado('Vástago noble', 'Vuelas a 60 pies y ayudas a tus aliados con tu reacción, 10 minutos', tiempo(10 * MINUTO), [
      vuela(60), nota('Reacción: cuando tú o un aliado de tu Aura de protección falláis una tirada de d20, conviértela en un éxito'),
    ]),
  },
  {
    nombre: /^avenging angel$/,
    pon: (x) => estado('Ángel vengador', `Vuelas a 60 pies y asustas a los enemigos cercanos, ${x.ed === '2024' ? '10 minutos' : '1 hora'}`, tiempo(x.ed === '2024' ? 10 * MINUTO : HORA), [
      vuela(60), nota(`Un enemigo que empiece su turno en tu ${x.ed === '2024' ? 'Aura de protección' : 'aura (30 pies)'} salva SAB (CD ${cdConjuros(x)}) o queda asustado 1 minuto o hasta que reciba daño; se le ataca con ventaja`),
    ]),
  },
  { nombre: /^writhing tide$/, pon: () => estado('Marea retorcida', 'Vuelas a 10 pies durante 1 minuto', tiempo(MINUTO), [vuela(10), nota('Puedes quedarte quieto en el aire'), INCAPAZ]) },
  {
    nombre: /^nature's veil$/,
    pon: ({ p, ed }) => estado('Velo de la naturaleza', `Invisible hasta el ${ed === '2024' ? 'final' : 'inicio'} de tu próximo turno`, hastaTurno(ed === '2024' ? 'fin' : 'inicio', p.id), [], { condicionYo: 'Invisible' }),
  },
  {
    nombre: /^ghost walk$/,
    pon: () => estado('Paso fantasmal', 'Vuelas a 10 pies y te atacan con desventaja, 10 minutos', tiempo(10 * MINUTO), [vuela(10), nota('Te atacan con desventaja'), ATRAVIESA('1d10')]),
  },
  {
    nombre: /^psychic veil$/,
    pon: () => estado('Velo psíquico', 'Invisible 1 hora, o hasta que hagas daño u obligues a salvar', tiempo(HORA), [nota('Acaba al hacer daño u obligar a alguien a salvar')], { condicionYo: 'Invisible', acabaAl: 'atacar-o-lanzar' }),
  },
  {
    nombre: /^trance of order$/,
    pon: () => estado('Trance del orden', 'Tu d20 no baja de 10 y nadie te ataca con ventaja, 1 minuto', tiempo(MINUTO), [{ objetivo: 'minimoD20', valor: 10 }, { objetivo: 'sinVentajaContra' }]),
  },
  { nombre: /^otherworldly wings$/, pon: () => estado('Alas de otro mundo', 'Vuelas a 30 pies hasta que las guardes', { tipo: 'indefinida' }, [vuela(30), INCAPAZ]) },
  {
    nombre: /^dragon wings$/,
    pon: ({ ed, hj }) => (ed === '2024'
      ? estado('Alas de dragón', 'Vuelas a 60 pies durante 1 hora', tiempo(HORA), [vuela(60)])
      : estado('Alas de dragón', `Vuelas a ${hj().velocidad.caminar.total} pies hasta que las guardes`, { tipo: 'indefinida' }, [{ objetivo: 'vel:volar', texto: 'caminar' }, nota('No con armadura que no esté hecha para ellas')])),
  },
  {
    nombre: /^umbral form$/,
    pon: ({ ed }) => estado('Forma umbría', 'Resistencia a todo el daño menos fuerza y radiante, 1 minuto', tiempo(MINUTO), [
      ...menos('fuerza', 'radiante'), ed === '2024' ? ATRAVIESA('1d10') : nota('Atraviesas criaturas y objetos como terreno difícil; 5 de fuerza si acabas el turno dentro de un objeto'),
      ...(ed === '2024' ? [nota('Dura lo que tu Hechicería innata')] : [INCAPAZ]),
    ]),
  },
  {
    nombre: /^crown of spellfire$/,
    pon: ({ hj }) => estado('Corona de fuego mágico', 'Vuelas a 60 pies y esquivas los conjuros de mitad de daño', tiempo(MINUTO), [
      vuela(60), nota(`Una vez por turno, al impactarte: gasta hasta ${alMenos1(hj().mod.car)} Dados de Golpe y resta lo que salga al daño`),
      nota('Al salvar para mitad de daño contra un conjuro: nada si superas, la mitad si fallas'), nota('Dura lo que tu Hechicería innata'),
    ]),
  },
  {
    nombre: /^divine foreknowledge$/,
    pon: () => estado('Presciencia divina', 'Ventaja en ataques, pruebas y salvaciones durante 1 hora', tiempo(HORA), [TODO]),
  },
  {
    nombre: /^psi-powered leap$/,
    pon: ({ hj }) => { const v = 2 * hj().velocidad.caminar.total; return estado('Salto psiónico', `Vuelas a ${v} pies este turno`, ESTE_TURNO, [vuela(v)]); },
  },
  {
    nombre: /^frozen haunt$/,
    pon: () => estado('Espectro helado', 'Inmune al frío, y a quedar agarrado, derribado o apresado', tiempo(HORA), [
      { objetivo: 'inmunidad', texto: 'frío' }, ...['agarrado', 'derribado', 'apresado'].map((texto): Modificador => ({ objetivo: 'inmuneCondicion', texto })),
      nota('Al adoptarla y al empezar tus turnos, quien elijas a 15 pies recibe 2d4 de frío'), ATRAVIESA('1d10'), nota('Dura lo que tu Marca del cazador'),
    ]),
  },
  {
    nombre: /^spirit projection$/,
    pon: ({ p }) => estado('Proyección espiritual', 'Fuera de tu cuerpo: vuelas y resistes el daño físico, 1 hora', tiempo(HORA), [
      ...resiste(...FISICO), { objetivo: 'vel:volar', texto: 'caminar' }, ATRAVIESA('1d10'), nota('Tu cuerpo queda inconsciente; lo que le pasa a uno le pasa al otro'),
    ], { efecto: efecto('Proyección espiritual', tiempo(HORA), [
      ...resiste(...FISICO), { objetivo: 'vel:volar', texto: 'caminar' }, ATRAVIESA('1d10'), nota('Tu cuerpo queda inconsciente; lo que le pasa a uno le pasa al otro'),
    ], { concentracion: true, lanzadorId: p.id }) }),
  },
  {
    nombre: /^elegant maneuver$/,
    pon: () => estado('Maniobra elegante', 'Ventaja en tu próxima prueba de Acrobacias o Atletismo de este turno', ESTE_TURNO, [ventaja('tu próxima prueba de Acrobacias o Atletismo', 'hab:acrobacias', 'hab:atletismo'), nota('Solo la próxima: quítalo después')]),
  },
  {
    nombre: /^moonlight step$/,
    pon: () => estado('Paso lunar', 'Te teleportas hasta 30 pies y tienes ventaja en tu próximo ataque', ESTE_TURNO, [ventaja('tu próximo ataque de este turno', 'ataque'), nota('Muévete hasta 30 pies en el mapa')], { acabaAl: 'atacar' }),
  },
  {
    nombre: /^battlerager charge$/,
    pon: ({ p }) => ({ lema: 'Correr como acción adicional, en Furia', objetivos: 'yo', comunes: ['correr'], ...(enFuria(p) ? {} : { bloqueo: 'Solo en Furia' }) }),
  },

  // ── Contra un enemigo ──
  {
    nombre: /^versatile trickster$/, ed: '2014',
    pon: ({ p }) => marca('La mano mágica lo distrae: ventaja en tus ataques contra él este turno', efecto('Distraído por la mano', ESTE_TURNO, [], { lanzadorId: p.id, contra: { ventaja: true } })),
  },
  {
    // El reto (Persuasión contra Perspicacia) se tira aparte: esto es lo que pasa si lo gana
    nombre: /^panache$/,
    pon: ({ p }) => [
      { id: 'hostil', texto: 'Si es hostil', ...marca('Si ganas Persuasión contra su Perspicacia: ataca con desventaja a todos menos a ti', efecto('Provocado', tiempo(MINUTO), [nota(`Sin ataques de oportunidad contra otros que no sean ${primero(p)}; acaba si un aliado tuyo le ataca o a más de 60 pies`)], { lanzadorId: p.id, contra: { desventajaOtros: true } })) },
      { id: 'no-hostil', texto: 'Si no lo es', ...marca('Si ganas Persuasión contra su Perspicacia: hechizado 1 minuto', efecto('Encandilado', tiempo(MINUTO), [nota('Te ve como un conocido; acaba si le hacéis daño')], { lanzadorId: p.id }), { condicion: 'Hechizado', duracionFallo: tiempo(MINUTO) }) },
    ],
  },
  {
    nombre: /^hurl through hell$/, ed: '2014',
    pon: ({ p }) => marca('Al impactarle: desaparece hasta el final de tu próximo turno y vuelve con 10d10 de daño psíquico', efecto('En los infiernos', hastaTurno('fin', p.id), [nota('Fuera del mapa hasta entonces; un infernal no recibe el daño')], { lanzadorId: p.id, fuera: true }), { dados: '10d10', tipoDados: 'dano', etiqueta: 'psíquico' }),
  },
  {
    nombre: /^hurl through hell$/, ed: '2024',
    pon: ({ p }) => marca('Al impactarle: salva CAR o desaparece hasta el final de tu próximo turno, con 8d10 de daño psíquico', efecto('En los infiernos', hastaTurno('fin', p.id), [nota('Fuera del mapa hasta entonces; un infernal no recibe el daño')], { lanzadorId: p.id, fuera: true }), { condicion: 'Incapacitado', duracionFallo: hastaTurno('fin', p.id) }),
  },
  {
    nombre: /^create thrall$/, ed: '2014',
    pon: ({ p }) => marca('Un humanoide incapacitado al que tocas queda hechizado por ti', efecto('Siervo', { tipo: 'indefinida' }, [nota(`Telepatía con ${primero(p)}; acaba con Remove Curse`)], { lanzadorId: p.id }), { condicion: 'Hechizado', soloTipos: ['humanoide'] }),
  },
  {
    nombre: /^quivering palm$/,
    pon: ({ p, ed, nivel, hj }) => {
      const cd = 8 + hj().competencia.total + hj().mod.sab;
      const poner: Parche = { id: 'poner', texto: 'Dejar las vibraciones', ...marca(`Al impactar desarmado: vibraciones durante ${nivel} días`, efecto('Palma temblorosa', tiempo(nivel * 24 * HORA), [nota(`${primero(p)} puede acabarlas con su acción`)], { lanzadorId: p.id }), { coste: ed === '2024' ? 4 : 3, sinAccion: true }) };
      const dados = ed === '2024' ? '10d12' : '10d10', etiqueta = ed === '2024' ? 'fuerza' : 'necrótico';
      return [poner, {
        id: 'acabar', texto: 'Acabarlas', objetivos: 'enemigo', coste: 0, salvacion: { car: 'con', cd, exito: ed === '2024' ? 'mitad de daño' : `recibe ${dados} de daño ${etiqueta}` },
        ...(ed === '2024' ? { dados, tipoDados: 'dano' as const, etiqueta } : { dados, tipoDados: 'dano' as const, etiqueta, exitoConDano: true as const, destruye: 99 }),
        lema: ed === '2024' ? `Salva CON o ${dados} de fuerza; mitad si la supera` : `Salva CON: si falla, cae a 0 PV; si no, ${dados} necrótico`,
      }];
    },
  },
  {
    nombre: /^beguiling twist$/,
    pon: ({ hj, ed }) => (['Hechizado', 'Asustado'] as const).map((c) => {
      const cd = hj().conjuros?.cd.total ?? 8 + hj().competencia.total + hj().mod.sab;
      return { id: norm(c), texto: c, objetivos: 'enemigo' as const, condicion: c, duracionFallo: tiempo(MINUTO), repiteSalvacion: true as const, salvacion: { car: 'sab' as const, cd, exito: 'no le afecta' }, lema: `Reacción si alguien supera una salvación contra Hechizado o Asustado${ed === '2024' ? ', o acaba esa condición' : ''}: otro a 120 pies salva SAB o queda ${c.toLowerCase()}` };
    }),
  },

  // ── Curarse y recuperar ──
  {
    nombre: /^unearthly recovery$/,
    pon: ({ p, hj }) => {
      const max = hj().pvMax.total, n = Math.floor(max / 2);
      return cura(n, `Recupera ${n} PV, con menos de la mitad`, p.pvActual * 2 < max ? {} : { bloqueo: 'Solo con menos de la mitad de tus PV' });
    },
  },
  {
    nombre: /^hand of ultimate mercy$/,
    pon: ({ hj }) => {
      const f = conSuma('4d10', hj().mod.sab);
      return { lema: `Un muerto de hace menos de 24 horas vuelve a la vida con ${f} PV`, objetivos: 'otro', dados: f, tipoDados: 'curacion', resucita: true, quita: ['Cegado', 'Ensordecido', 'Paralizado', 'Envenenado', 'Aturdido'] };
    },
  },
  {
    nombre: /^stillness of mind$/, ed: '2014',
    pon: () => ({ lema: 'Acaba un efecto que te tenga hechizado o asustado', objetivos: 'yo', quita: ['Hechizado', 'Asustado'] }),
  },
  {
    nombre: /^eldritch master$/, ed: '2014', usos: () => ({ max: 1, recarga: 'Descanso largo' }),
    pon: ({ p }) => {
      const n = Math.min(p.pactoUsados ?? 0, pacto(p)?.espacios ?? 0), lema = 'Tras 1 minuto de ruegos, recuperas todos tus espacios de pacto';
      return n ? { lema, objetivos: 'yo', repone: { pacto: n } } : { lema, objetivos: 'yo', bloqueo: 'No ha gastado espacios de pacto' };
    },
  },
  {
    // Las dos partes son del mismo uso: estallar lo gasta, y volver a levantarse va con él
    nombre: /^necrotic husk$/,
    pon: (x) => {
      const { ed, p, nivel, hj } = x;
      const cae = p.pvActual > 0 ? { bloqueo: 'Solo al caer a 0 PV' } : {};
      const pv = ed === '2024' ? 2 * nivel : 1;
      const dados = conSuma('2d10', ed === '2024' ? hj().mod.car : nivel);
      return [
        ed === '2024'
          ? { id: 'estallar', texto: 'Estallar', objetivos: 'enemigo', varias: true, dados, tipoDados: 'dano', etiqueta: 'necrótico', salvacion: { car: 'con', cd: cdConjuros(x), exito: 'mitad de daño' }, lema: `Quien elijas a 30 pies salva CON o recibe ${dados} necrótico; mitad si la supera`, ...cae }
          : { id: 'estallar', texto: 'Estallar', objetivos: 'yo', dados, tipoDados: 'dano', etiqueta: 'necrótico', lema: `Quien elijas a 30 pies recibe ${dados} necrótico, sin salvación`, ...cae },
        { id: 'levantarse', texto: 'Seguir en pie', coste: 0, sinAccion: true, ...cura(pv, `Te quedas con ${pv} PV y ganas 1 nivel de agotamiento`, { pendiente: 'suma 1 nivel de agotamiento.', ...cae }) },
      ];
    },
  },
  {
    // La salvación es suya, así que se tira aquí; si la supera, el segundo botón le deja en pie
    nombre: /^relentless rage$/, usos: () => null,
    pon: ({ p, ed, nivel, hj }) => {
      const pv = ed === '2024' ? 2 * nivel : 1;
      const cae = p.pvActual > 0 ? { bloqueo: 'Solo al caer a 0 PV en Furia' } : {};
      return [
        { ...dado(conSuma('1d20', hj().salvaciones.con.total), 'Salvación de CON'), id: 'salvar', texto: 'Tirar la salvación', lema: 'Salvación de CON: CD 10, y 5 más por cada vez desde el último descanso', ...cae },
        { id: 'levantarse', texto: 'La supera', sinAccion: true, ...cura(pv, `Te quedas con ${pv} PV`, cae) },
      ];
    },
  },
  {
    nombre: /^blazing revival$/,
    pon: ({ p, hj }) => { const n = Math.floor(hj().pvMax.total / 2); return cura(n, `Tu espíritu de fuego cae a 0 PV y tú recuperas ${n}`, { sinAccion: true, pendiente: 'el espíritu de fuego salvaje cae a 0 PV.', ...(p.pvActual > 0 ? { bloqueo: 'Solo al caer a 0 PV' } : {}) }); },
  },
  {
    nombre: /^cauterizing flames$/,
    pon: ({ hj }) => {
      const f = conSuma('2d10', hj().mod.sab);
      return [
        { id: 'curar', texto: 'Curar', objetivos: 'aliado', dados: f, tipoDados: 'curacion', lema: `Quien entra en la llama recupera ${f} PV` },
        { id: 'quemar', texto: 'Quemar', objetivos: 'enemigo', marca: true, dados: f, tipoDados: 'dano', etiqueta: 'fuego', lema: `Quien entra en la llama recibe ${f} de fuego` },
      ];
    },
  },

  // ── Dados y avisos ──
  {
    nombre: /^divine intervention$/, ed: '2014', usos: () => ({ max: 1, recarga: 'Descanso largo' }),
    pon: ({ nivel }) => (nivel >= 20
      ? { lema: 'Tu deidad interviene, sin tirar', objetivos: 'yo', pendiente: 'el Máster elige la intervención; no podrás pedirla otra vez en 7 días.' }
      : { ...dado('1d100', `Interviene con ${nivel} o menos`), pendiente: `con ${nivel} o menos interviene, y no podrás pedirla otra vez en 7 días.` }),
  },
  { nombre: /^armor of hexes$/, pon: () => dado('1d6', 'Con 4 o más, el ataque de tu maldito falla') },
  { nombre: /^psychic teleportation$/, pon: ({ psi }) => ({ ...dado(`1${psi}`, 'Por 10 pies: hasta dónde te teleportas'), pendiente: 'te teleportas hasta 10 pies por cada punto del dado.' }) },
];
