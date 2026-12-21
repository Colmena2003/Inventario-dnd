// Las recetas de los rasgos de círculo que gastan Forma salvaje (circulosDruida.ts): qué se elige al usarlos, con su
// icono, su efecto, sus dados y su salvación. Cambian según lo que tenga activo: con la Forma estelar puesta, la misma
// ventana cura con el Cáliz o cambia de constelación (nivel 10); con la Ira del mar, vuelve a rociar.

import {
  activoDe, constelacionDe, dadoEstelar, EFECTO_COMPANERO, EFECTO_ESPORAS, EFECTO_ESTELAR, EFECTO_FUEGO, EFECTO_MAR, EFECTO_SANTUARIO, EFECTO_SIMBIOTICA,
  pagaUsoForma, rasgoCirculo, type Constelacion,
} from './circulosDruida';
import { edicionPj } from './ediciones';
import { horasForma, nivelDruida } from './formaSalvaje';
import { usosFormaDe } from './formasDruida';
import { hoja, type Hoja } from './hoja';
import type { OpcionRasgo, RecetaRasgo } from './rasgosAuto';
import type { Estado, HabilidadPj, Modificador, Personaje, PlantillaEfecto } from './tipos';
import { HORA, MINUTO } from './uso';

const conMod = (dados: string, mod: number) => (mod ? `${dados}${mod > 0 ? '+' : ''}${mod}` : dados);
const resistencia = (...tipos: string[]): Modificador[] => tipos.map((texto) => ({ objetivo: 'resistencia', texto }));
const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const efecto = (nombre: string, segundos: number, modificadores: Modificador[]): PlantillaEfecto => ({ nombre, duracion: { tipo: 'tiempo', segundos }, modificadores });

/** [5e] Su CD de conjuros de druida: 8 + competencia + SAB, con lo que le sumen sus objetos. */
const cdDruida = (hj: Hoja) => (hj.conjuros?.car === 'sab' ? hj.conjuros.cd.total : 8 + hj.competencia.total + hj.mod.sab);

function estelar(p: Personaje, hj: Hoja, nivel: number): Pick<RecetaRasgo, 'lema' | 'opciones'> {
  const dados = dadoEstelar(p);
  const activa = constelacionDe(p);
  const estrellas = nivel >= 14 ? resistencia('contundente', 'perforante', 'cortante') : [];
  const FORMAS: Record<Constelacion, { texto: string; icono: string; lema: string; mods: Modificador[] }> = {
    arquero: { texto: 'Arquero', icono: 'Starry Form: Archer', lema: `Flecha luminosa: ataque de conjuro a 60 pies, ${conMod(dados, hj.mod.sab)} radiante. Una al activarla y otra cada turno con la adicional`, mods: [nota('Puede lanzar la Flecha luminosa con su acción adicional')] },
    caliz: { texto: 'Cáliz', icono: 'Starry Form: Chalice', lema: `Al curar con un espacio de conjuro, tú u otra criatura a 30 pies recupera ${conMod(dados, hj.mod.sab)} PV`, mods: [nota(`Al curar con un espacio, ${conMod(dados, hj.mod.sab)} PV a alguien a 30 pies`)] },
    dragon: {
      texto: 'Dragón', icono: 'Starry Form: Dragon', lema: `En pruebas de INT o SAB y al mantener la concentración, un 9 o menos en el d20 cuenta como 10${nivel >= 10 ? '. Vuelas 20 pies y puedes flotar' : ''}`,
      mods: [nota('Pruebas de INT y SAB y concentración: el d20 no baja de 10'), ...(nivel >= 10 ? [{ objetivo: 'vel:volar' as const, valor: 20, fijar: true }] : [])],
    },
  };
  // [5e] Nivel 10: al empezar cada turno puede cambiar de constelación sin gastar nada; lo que le quede de forma sigue igual
  const cambia = !!activa && nivel >= 10;
  const formas = (Object.keys(FORMAS) as Constelacion[]).filter((id) => activa?.id !== id || !cambia).map((id): OpcionRasgo => {
    const f = FORMAS[id];
    const e = efecto(EFECTO_ESTELAR[id], 10 * MINUTO, [...f.mods, ...estrellas]);
    return {
      id, texto: f.texto, icono: f.icono, lema: f.lema, objetivos: 'yo', cambio: `Forma estelar: ${f.texto}`,
      efecto: cambia ? { ...e, duracion: activa.efecto.duracion } : e, sustituye: Object.values(EFECTO_ESTELAR),
      ...(cambia ? { coste: 0, sinAccion: true } : {}),
    };
  });
  const cura: OpcionRasgo[] = activa?.id === 'caliz' ? [{
    id: 'caliz-cura', texto: 'Curar con el Cáliz', icono: 'Starry Form: Chalice', lema: `Al curar con un espacio de conjuro, tú u otra criatura a 30 pies recupera ${conMod(dados, hj.mod.sab)} PV`,
    objetivos: 'aliado', dados: conMod(dados, hj.mod.sab), tipoDados: 'curacion', coste: 0, sinAccion: true,
  }] : [];
  return { lema: 'Toma una forma estelar durante 10 minutos: brillas y eliges una constelación', opciones: [...cura, ...formas] };
}

function mar(p: Personaje, hj: Hoja, nivel: number, cd: number): Pick<RecetaRasgo, 'lema' | 'opciones'> {
  const dados = `${Math.max(1, hj.mod.sab)}d6`;
  const pies = nivel >= 6 ? 10 : 5;
  const golpe = {
    objetivos: 'enemigo' as const, dados, tipoDados: 'dano' as const, etiqueta: 'frío', salvacion: { car: 'con' as const, cd, exito: 'no recibe nada' },
    pendiente: `Si falla y es Grande o menor, la alejas hasta 15 pies`,
  };
  const pie = `Una criatura a ${pies} pies: ${dados} de frío y la empuja hasta 15 pies`;
  if (activoDe(p, 'mar')) return { lema: pie, opciones: [{ id: 'rociar', texto: 'Rociar', icono: 'Wrath of the Sea', lema: pie, ...golpe, coste: 0 }] };
  // [2024] Stormborn (nivel 10): vuela con su velocidad y resiste frío, relámpago y trueno mientras dura
  const ef = efecto(EFECTO_MAR, 10 * MINUTO, [
    nota(`Emanación de ${pies} pies: con la adicional, ${dados} de frío (CON CD ${cd}) y empuja 15 pies`),
    ...(nivel >= 10 ? [{ objetivo: 'vel:volar' as const, valor: hj.velocidad.caminar.total, fijar: true }, ...resistencia('frío', 'relámpago', 'trueno')] : []),
  ]);
  const don = (id: string, texto: string, lema: string, extra: Partial<OpcionRasgo>): OpcionRasgo =>
    ({ id, texto, icono: 'Wrath of the Sea', lema, objetivos: 'otro', cambio: EFECTO_MAR, efecto: ef, ...extra });
  return {
    lema: `Te rodeas de espuma de mar durante 10 minutos: ${pie.charAt(0).toLowerCase()}${pie.slice(1)}`,
    opciones: [
      { id: 'mar', texto: 'A tu alrededor', icono: 'Wrath of the Sea', lema: pie, ...golpe, cambio: EFECTO_MAR, efecto: ef },
      // [2024] Oceanic Gift (nivel 14)
      ...(nivel >= 14 ? [
        don('mar-otro', 'Alrededor de otro', 'La emanación rodea a otra criatura a 60 pies, con tu CD y tu SAB', {}),
        don('mar-dos', 'A los dos', 'La emanación os rodea a los dos: gasta dos usos', { coste: 2, tambienYo: true }),
      ] : []),
    ],
  };
}

/** Lo que cuesta y lo que hace un rasgo de círculo con los números de este personaje; null si no es uno de ellos. */
export function recetaCirculo(e: Estado, p: Personaje, h: HabilidadPj): RecetaRasgo | null {
  const r = rasgoCirculo(h);
  const nivel = nivelDruida(p);
  if (!r || !nivel) return null;
  const hj = hoja(e, p);
  const ed = edicionPj(e, p);
  const cd = cdDruida(hj);
  // Con contador propio en la ficha, gasta el suyo (como hasta ahora)
  const paga = pagaUsoForma(r) && h.usosMax == null;
  const activo = activoDe(p, r);
  const base: Omit<RecetaRasgo, 'lema'> = {
    id: 'circulo', objetivos: 'yo', usos: null, ...(paga ? { pagaForma: usosFormaDe(e, p), unidad: 'usos de Forma salvaje' } : pagaUsoForma(r) ? {} : { sinUso: true }),
    ...(activo ? { activo: { id: activo.id, nombre: activo.nombre } } : {}),
  };
  const simbiosis = !!activoDe(p, 'simbiotica');
  // [5e] Halo de esporas: 1d4, 1d6 (nivel 6), 1d8 (10) y 1d10 (14); con la Entidad simbiótica, se tira dos veces
  const halo = `${simbiosis ? 2 : 1}d${nivel >= 14 ? 10 : nivel >= 10 ? 8 : nivel >= 6 ? 6 : 4}`;
  const contra = (dados: string, etiqueta: string, car: 'con' | 'des', exito: string) => ({ objetivos: 'enemigo' as const, dados, tipoDados: 'dano' as const, etiqueta, salvacion: { car, cd, exito } });
  switch (r) {
    case 'estelar': return { ...base, ...estelar(p, hj, nivel) };
    case 'mar': return { ...base, ...mar(p, hj, nivel, cd) };
    case 'simbiotica': {
      const temp = 4 * nivel;
      const lema = `${temp} PV temporales; mientras te quede alguno (10 minutos como mucho), tus armas cuerpo a cuerpo hacen 1d6 necrótico más y el Halo de esporas tira su dado dos veces`;
      return {
        ...base, lema, temporales: temp, cambio: `${temp} PV temporales y 1d6 necrótico en cuerpo a cuerpo`,
        efecto: efecto(EFECTO_SIMBIOTICA, 10 * MINUTO, [{ objetivo: 'danoExtra', texto: '1d6 necrótico', aplicaA: ['dano:cac'] }, nota('Acaba al perder sus PV temporales')]),
      };
    }
    case 'halo': {
      const lema = `Una criatura que entra o empieza su turno a 10 pies: ${halo} necrótico si falla${simbiosis ? ' (dado doble por la Entidad simbiótica)' : ''}`;
      return {
        ...base, lema, ...(activoDe(p, 'esporas') ? { bloqueo: 'Con las Esporas extendidas puestas no puedes usar el Halo' } : {}),
        opciones: [{ id: 'halo', texto: 'Halo de esporas', icono: 'Halo of Spores', lema, ...contra(halo, 'necrótico', 'con', 'no recibe nada') }],
      };
    }
    case 'esporas': {
      const lema = `Un cubo de 10 pies, a 30 pies, durante 1 minuto: ${halo} necrótico a quien entre o empiece su turno dentro`;
      const golpe = contra(halo, 'necrótico', 'con', 'no recibe nada');
      return {
        ...base, lema, ...(simbiosis ? {} : { bloqueo: 'Hace falta la Entidad simbiótica activa' }),
        opciones: activo
          ? [{ id: 'esporas-dano', texto: 'Daño del cubo', icono: 'Spreading Spores', lema, ...golpe, varias: true, sinAccion: true }]
          : [{ id: 'esporas', texto: 'Esparcir esporas', icono: 'Spreading Spores', lema, objetivos: 'yo', cambio: EFECTO_ESPORAS, efecto: efecto(EFECTO_ESPORAS, MINUTO, [nota(`Cubo de 10 pies: ${halo} necrótico (CON CD ${cd})`)]) }],
      };
    }
    case 'fuego': {
      const lema = 'Aparece a 30 pies y dura 1 hora: cada criatura a 10 pies de él, salvo tú, recibe 2d6 de fuego si falla';
      return {
        ...base, lema,
        opciones: [{
          id: 'fuego', texto: 'Invocar al espíritu', icono: 'Summon Wildfire Spirit', lema, ...contra('2d6', 'fuego', 'des', 'no recibe nada'), varias: true, cambio: EFECTO_FUEGO,
          efecto: efecto(EFECTO_FUEGO, HORA, [nota('Su espíritu actúa después de él: con la adicional, le manda')]), pendiente: 'El Máster pone la ficha del espíritu (Wildfire Spirit, en el compendio de criaturas)',
        }],
      };
    }
    case 'tierra': {
      const dados = `${nivel >= 14 ? 4 : nivel >= 10 ? 3 : 2}d6`;
      const lema = `En 10 pies alrededor de un punto a 60 pies: ${dados} necrótico a quien elijas (mitad si la supera) y una criatura recupera ${dados} PV`;
      return { ...base, lema, cura: dados, opciones: [{ id: 'tierra', texto: 'Flores y espinas', icono: "Land's Aid", lema, ...contra(dados, 'necrótico', 'con', 'mitad de daño'), varias: true }] };
    }
    case 'santuario': return {
      ...base, lema: 'Un cubo de 15 pies de árboles espectrales a 120 pies, durante 1 minuto: media cobertura para ti y los tuyos, y tus aliados ganan la resistencia de tu Protección de la naturaleza',
      cambio: EFECTO_SANTUARIO, efecto: efecto(EFECTO_SANTUARIO, MINUTO, [nota('Dentro del cubo: media cobertura (+2 a la CA y a las salvaciones de DES). Con la adicional, lo mueve 60 pies')]),
    };
    case 'companero': {
      const lema = ed === '2014' ? `Lanza Encontrar familiar sin componentes: un feérico que dura ${horasForma(nivel)} ${horasForma(nivel) === 1 ? 'hora' : 'horas'}` : 'Lanza Encontrar familiar sin componentes: un feérico que dura hasta tu descanso largo';
      const ef: PlantillaEfecto = { ...efecto(EFECTO_COMPANERO, horasForma(nivel) * HORA, [nota('Su familiar es feérico')]), ...(ed === '2024' ? { duracion: { tipo: 'descanso' as const, descanso: 'largo' as const } } : {}) };
      const comun = { icono: 'Wild Companion', lema, objetivos: 'yo' as const, cambio: EFECTO_COMPANERO, efecto: ef, sustituye: [EFECTO_COMPANERO], pendiente: 'El Máster pone la ficha del familiar' };
      return {
        ...base, lema,
        opciones: [{ id: 'companero', texto: 'Con Forma salvaje', ...comun }, ...(ed === '2024' ? [{ id: 'companero-espacio', texto: 'Con un espacio', ...comun, coste: 0, conEspacio: true }] : [])],
      };
    }
  }
}
