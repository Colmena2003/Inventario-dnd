// El botón de un rasgo casero: convierte sus acciones (tiposCasero.ts) en la misma receta que usan los rasgos del manual
// (rasgosAuto.ts), así que hereda la barra, los objetivos en el mapa, las salvaciones, las áreas y las tarjetas. Puro.

import { ABREV_CAR } from './catalogo';
import { describirMod } from './describir';
import { numero, tirable, type ContextoFormula } from './formulaCasera';
import { hoja } from './hoja';
import { contextoCasero, efectoAPlantilla, pasivasAMods } from './rasgosCaseros';
import type { AlcanceRasgo, OpcionRasgo, RecetaRasgo } from './rasgosAuto';
import { reservaDe, NOMBRE_RESERVA, type Buscador } from './recetaTexto';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import type { AccionCasera, EfectoCasero } from './tiposCasero';
import { textoDuracion } from './uso';
import type { Reserva } from './usoTexto';

const OFICIAL = 'oficial:';
/** Los recursos del manual con los que se puede pagar un rasgo casero, por su clave. */
export const RECURSOS_OFICIALES: { id: string; nombre: string }[] = (Object.keys(NOMBRE_RESERVA) as Reserva[]).filter((r) => r !== 'forma').map((r) => ({ id: `${OFICIAL}${r}`, nombre: NOMBRE_RESERVA[r][1].charAt(0).toUpperCase() + NOMBRE_RESERVA[r][1].slice(1) }));

/** La reserva de un recurso en la ficha y lo que le queda, o null si no la tiene. */
function recursoEnFicha(e: Estado, p: Personaje, id: string, receta: Buscador) {
  if (id.startsWith(OFICIAL)) {
    const r = id.slice(OFICIAL.length) as Exclude<Reserva, 'forma'>;
    const x = NOMBRE_RESERVA[r] && reservaDe(e, p, r, receta);
    return x ? { ...x, unidad: NOMBRE_RESERVA[r][1] } : null;
  }
  const h = p.habilidades?.find((x) => x.casero?.esRecurso && x.casero.rasgo === id);
  return h?.usosMax != null ? { habilidadId: h.id, quedan: h.usos ?? h.usosMax, max: h.usosMax, recarga: h.recarga ?? 'Descanso largo', unidad: h.nombre } : null;
}

const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const VERBO: Record<NonNullable<AccionCasera['tipoDados']>, string> = { dano: '', curacion: ' de curación', temporales: ' PV temporales', otra: '' };

const lemaDeEfecto = (x: EfectoCasero, c: ContextoFormula) => {
  const mods = pasivasAMods(x.modificadores, c).map(describirMod);
  return `${mods.length ? mods.join(', ') : `pone ${x.nombre?.trim() || 'su efecto'}`} (${textoDuracion(x.duracion)})`;
};

/** Lo que hace la acción en una línea, con los números de ahora. */
export function lemaDeAccion(a: AccionCasera, c: ContextoFormula): string {
  const d = a.porPunto ? `1${a.porPunto.dado.replace(/^1/, '')}` : tirable(a.dados, c);
  const partes = [
    d ? `${d}${a.tipoDados === 'dano' || a.tipoDados === 'otra' || !a.tipoDados ? (a.etiqueta ? ` ${a.etiqueta}` : '') : ''}${VERBO[a.tipoDados ?? 'dano']}${a.porPunto ? ' por cada punto' : ''}` : '',
    a.salvacion ? `salvación de ${ABREV_CAR[a.salvacion.car]} CD ${numero(a.salvacion.cd, c)}${a.salvacion.mitad ? ' para la mitad' : ''}` : '',
    a.condicion ? `deja ${a.condicion.toLowerCase()}` : '',
    a.efecto ? lemaDeEfecto(a.efecto, c) : '',
    a.quita?.length ? `quita ${a.quita.join(', ').toLowerCase()}` : '',
    a.mueve ? `mueve hasta ${numero(a.mueve, c)} pies` : '',
    a.ataques ? `${numero(a.ataques, c)} ${numero(a.ataques, c) === 1 ? 'ataque' : 'ataques'} de más` : '',
    a.comunes?.length ? a.comunes.join(' y ') : '',
    a.turnoDeMas ? 'un turno entero ahora' : '', a.resucita ? 'devuelve la vida' : '', a.repone ? `recupera ${numero(a.repone.cantidad, c)} puntos` : '',
    a.drena ? 'y recuperas ese daño' : '',
  ].filter(Boolean);
  return mayus(partes.join('; ')) || 'Deja su texto en el registro';
}

function aOpcion(a: AccionCasera, h: HabilidadPj, c: ContextoFormula, costeBase: number, e: Estado, p: Personaje, receta: Buscador): OpcionRasgo {
  const objetivos: AlcanceRasgo = a.objetivo, enemigo = objetivos === 'enemigo';
  const cuantos = a.cuantos ? Math.max(1, numero(a.cuantos, c)) : undefined;
  const dados = a.porPunto ? undefined : tirable(a.dados, c);
  const tipo = a.tipoDados ?? (enemigo ? 'dano' : 'curacion');
  const plantilla = a.efecto && { ...efectoAPlantilla(a.efecto, a.nombre?.trim() || h.nombre, c), ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}) };
  const muchas = !!a.area || !!a.radio || (cuantos ?? 1) > 1;
  const repone = a.repone && recursoEnFicha(e, p, a.repone.recurso, receta);
  const lema = lemaDeAccion(a, c), texto = a.nombre?.trim() || h.nombre;
  return {
    id: a.id, texto, lema, objetivos, coste: a.coste ?? costeBase, ...((a.descripcion ?? h.descripcion) ? { descripcion: a.descripcion ?? h.descripcion } : {}),
    ...(a.porPunto ? { libre: true, dadoPorPunto: a.porPunto.dado.replace(/^1(?=d)/, ''), ...(a.porPunto.tope ? { tope: Math.max(1, numero(a.porPunto.tope, c)) } : {}) } : {}),
    ...(dados || a.porPunto ? { ...(dados ? { dados } : {}), tipoDados: tipo === 'temporales' ? 'otra' as const : tipo, ...(tipo === 'temporales' ? { temporales: true, etiqueta: 'PV temporales' } : a.etiqueta ? { etiqueta: a.etiqueta } : {}) } : {}),
    ...(enemigo && a.salvacion ? { salvacion: { car: a.salvacion.car, cd: numero(a.salvacion.cd, c), exito: a.salvacion.mitad ? 'mitad de daño' : 'no le afecta' } } : {}),
    // Sin salvación, va directo a quien se elija
    ...(enemigo && !a.salvacion && (dados || a.porPunto || a.condicion || plantilla) ? { marca: true as const } : {}),
    ...(enemigo && a.condicion ? { condicion: a.condicion, ...(a.duracionCondicion ? { duracionFallo: a.duracionCondicion } : {}), ...(a.repiteSalvacion ? { repiteSalvacion: true as const } : {}) } : {}),
    ...(plantilla ? (enemigo && a.salvacion ? { efectoFallo: plantilla } : { efecto: plantilla, cambio: `${plantilla.nombre}${plantilla.modificadores.length ? '' : ' en marcha'}`, unico: true, ...(a.condicionYo ? { condicionYo: a.condicionYo } : {}), ...(a.efecto!.acabaAl ? { acabaAl: a.efecto!.acabaAl } : {}) }) : {}),
    ...(enemigo ? { ...(muchas ? { varias: true } : {}), ...(cuantos ? { maxCriaturas: cuantos } : {}) } : cuantos && cuantos > 1 ? { varios: cuantos } : {}),
    ...(a.area ? { area: { forma: a.area.forma, pies: a.area.pies, ...(a.area.ancho ? { ancho: a.area.ancho } : {}) } } : {}),
    ...(a.radio ? { radio: a.radio, ...(a.soloContrarios ? { soloContrarios: true as const } : {}) } : {}),
    ...(a.quita?.length ? { quita: a.quita } : {}), ...(a.mueve ? { mueve: numero(a.mueve, c) } : {}), ...(a.ataques ? { ataques: Math.max(1, numero(a.ataques, c)) } : {}),
    ...(a.comunes?.length ? { comunes: a.comunes } : {}), ...(a.drena ? { drena: true as const } : {}), ...(a.turnoDeMas ? { turnoDeMas: true as const } : {}), ...(a.resucita ? { resucita: true as const } : {}),
    ...(a.espacio ? { conEspacio: true, espacioMin: a.espacio } : {}),
    ...(repone ? { repone: { puntos: { habilidadId: repone.habilidadId, n: Math.min(numero(a.repone!.cantidad, c), repone.max - repone.quedan) } }, ...(repone.quedan >= repone.max ? { bloqueo: `Ya tiene todos sus ${repone.unidad.toLowerCase()}` } : {}) } : {}),
    ...(a.gasta === 'nada' ? { sinAccion: true } : a.gasta ? { recurso: a.gasta } : {}),
  };
}

/** La receta de un rasgo casero, o null si no se usa (solo tiene pasivas) o no es casero. */
export function recetaCasera(e: Estado, p: Personaje, h: HabilidadPj, receta: Buscador): RecetaRasgo | null {
  const k = h.casero;
  if (!k || k.esRecurso) return null;
  const hj = hoja(e, p);
  const c = contextoCasero(p, k.dueno, hj.mod, hj.conjuros ? { mod: hj.mod[hj.conjuros.car], cd: hj.conjuros.cd.total } : undefined);
  const suyas = (k.acciones ?? []).filter((a) => (a.desde ?? 1) <= c.nivel && c.nivel <= (a.hasta ?? 20));
  if (!suyas.length && !k.usos && !k.recurso && !h.coste) return null;
  const reserva = k.recurso ? recursoEnFicha(e, p, k.recurso.id, receta) : null;
  const costeBase = k.recurso?.coste ?? 1;
  const acciones: AccionCasera[] = suyas.length ? suyas : [{ id: 'usar', objetivo: 'yo' }];
  const opciones = acciones.map((a) => aOpcion(a, h, c, costeBase, e, p, receta));
  const usos = k.usos ? { max: Math.max(1, numero(k.usos.max, c)), recarga: k.usos.recarga } : null;
  const activo = p.efectos?.find((x) => opciones.some((o) => o.efecto?.nombre === x.nombre && o.objetivos === 'yo'));
  return {
    id: 'texto', objetivos: opciones[0].objetivos ?? 'yo', opciones, usos,
    lema: opciones.length === 1 ? opciones[0].lema : opciones.map((o) => o.texto).join(', '),
    ...(k.recurso && !reserva ? { bloqueo: 'Le falta el recurso con el que se paga' } : {}),
    ...(reserva ? { paga: { habilidadId: reserva.habilidadId, coste: costeBase, quedan: reserva.quedan, max: reserva.max, recarga: reserva.recarga, unidad: reserva.unidad } } : usos ? { unidad: 'usos' } : { sinUso: true }),
    ...(activo ? { activo: { id: activo.id, nombre: activo.nombre } } : {}),
  };
}
