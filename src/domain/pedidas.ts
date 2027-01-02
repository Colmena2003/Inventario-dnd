// Tiradas pedidas por el DM (docs/vtt/ANALISIS.md, A3.6). El DM pide a varios personajes una salvación, una prueba de
// característica o una habilidad («Salvación de DES CD 15»), con o sin CD. A cada jugador le sale en el registro para
// tirarla con su hoja (sus bonos, ventajas y desventajas) y el DM ve quién la supera y quién falla. Variantes:
//   · solo para el DM (`oculta`): la tira el DM por ellos, sin que la vean (Percepción para notar una emboscada);
//   · en grupo (`grupo`) [5e]: el grupo la supera si al menos la mitad la supera.
// Las tiradas van dentro de la propia entrada (`respuestas`), no sueltas en el registro.

import { tiradaDeValor } from './ataques';
import { ABREV_CAR, NOMBRE_HAB } from './catalogo';
import { crearTirada, estiloDe, total, azar, type Tirada } from './dados';
import { conSol, percepcionAlSol } from './sol';
import type { QuePrueba } from './cofres';
import { competentesEn } from './decisiones';
import { activosDe, marcar, sumar, type Valor } from './efectos';
import { hoja, salvacionConcentracion, type Hoja } from './hoja';
import { esGuantesLadron } from './pasivasObjeto';
import { concentracionDe } from './uso';
import { LADRON, pruebaHerramienta, rotuloHerramienta } from './pruebasHerramienta';
import { anotar } from './registro';
import { primerNombre } from './reglas';
import type { EntradaRegistro, Estado, Personaje, QueTirada } from './tipos';

export type Pedida = Extract<EntradaRegistro, { tipo: 'pedida' }>;

/** «Salvación de DES», «Prueba de FUE», «Atletismo», «Herramientas de ladrón (DES)». */
export function textoQue(q: QueTirada): string {
  if (q.tipo === 'salvacion') return `Salvación de ${ABREV_CAR[q.car]}`;
  if (q.tipo === 'prueba') return `Prueba de ${ABREV_CAR[q.car]}`;
  if (q.tipo === 'herramienta') return `${rotuloHerramienta(q.herramienta)} (${ABREV_CAR[q.car]})`;
  return NOMBRE_HAB[q.habilidad];
}

export interface DatosPedida {
  que: QueTirada;
  cd?: number;
  a: string[];
  oculta?: boolean;
  grupo?: boolean;
  motivo?: string;
  /** La salvación de concentración en ese conjuro (A5.7): si la falla, el conjuro acaba. */
  concentracion?: string;
}

export function validarPedida(e: Estado, d: DatosPedida): string | null {
  if (!d.a.length) return 'Elige a quién se la pides';
  if (d.a.some((id) => !e.personajes.some((p) => p.id === id))) return 'Ese personaje ya no está';
  if (d.que.tipo === 'herramienta' && (!d.que.herramienta.trim() || d.que.herramienta.length > 80)) return 'Elige la herramienta';
  if (d.cd !== undefined && (!Number.isInteger(d.cd) || d.cd < 1 || d.cd > 40)) return 'La CD tiene que ser un número entre 1 y 40';
  if (d.concentracion !== undefined && (d.que.tipo !== 'salvacion' || d.que.car !== 'con' || d.cd === undefined || !d.concentracion.trim() || d.concentracion.length > 120)) return 'La de concentración es una salvación de CON con su CD';
  return null;
}

/** Anota la petición en el registro (la crea el DM). */
export function pedir(e: Estado, base: Pick<Pedida, 'id' | 'fecha' | 'autor' | 'quien'>, d: DatosPedida): Estado {
  return anotar(e, {
    ...base, tipo: 'pedida', que: d.que, a: [...new Set(d.a)],
    ...(d.cd !== undefined ? { cd: d.cd } : {}), ...(d.oculta ? { oculta: true } : {}), ...(d.grupo ? { grupo: true } : {}),
    ...(d.motivo?.trim() ? { motivo: d.motivo.trim().slice(0, 80) } : {}),
    ...(d.concentracion ? { concentracion: d.concentracion.trim() } : {}),
  } as Pedida);
}

/** Tira lo que pide la petición con la hoja del personaje. `conLaVista`: la Percepción depende de la vista (a pleno sol, la desventaja de quien es sensible). La de una petición oculta es privada (la mesa no la enseña). */
export function prepararRespuesta(e: Estado, x: Pedida, personajeId: string, generar: (caras: number) => number = azar, conLaVista = true): Tirada | null {
  const p = e.personajes.find((y) => y.id === personajeId);
  if (!p) return null;
  const h = hoja(e, p);
  const q = x.que;
  const v = x.concentracion ? salvacionConcentracion(p, h, concentracionDe(e, p.id)) : q.tipo === 'salvacion' ? h.salvaciones[q.car] : q.tipo === 'prueba' ? h.pruebas[q.car] : q.tipo === 'herramienta' ? pruebaHerramienta(h, q.herramienta, q.car).valor : q.habilidad === 'percepcion' ? conSol(h.habilidades.percepcion, conLaVista ? percepcionAlSol(e, p.id) : null) : h.habilidades[q.habilidad];
  const prep = tiradaDeValor(v, `${textoQue(q)}${x.motivo ? ` · ${x.motivo}` : ''}`, { salvacion: q.tipo === 'salvacion' });
  return crearTirada({
    quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), seleccion: prep.seleccion, modificador: prep.modificador,
    motivo: prep.motivo, ...(prep.modo ? { modo: prep.modo } : {}), sinCritico: true, ...(x.oculta ? { privada: true } : {}), ...(prep.ajusteDados ? { ajusteDados: prep.ajusteDados } : {}),
  }, generar);
}

/**
 * Forzar una cerradura con herramientas de ladrón. 2014 (Lock): «a creature proficient with thieves' tools can pick this lock with a
 * successful DC 15 Dexterity check». 2024: «…DC 15 Dexterity (Sleight of Hand) check», así que también vale su Juego de manos, y con
 * la competencia en las dos cosas hay ventaja (Player's Handbook 2024, Tool Proficiencies). Gloves of Thievery suma 5 en las dos.
 */
function alForzar(e: Estado, p: Personaje, h: Hoja): Valor {
  const tool = pruebaHerramienta(h, LADRON);
  const guantes = activosDe(e, p.id).find(esGuantesLadron);
  const conHerr = guantes ? sumar(tool.valor, guantes.nombre, 5) : tool.valor;
  if (h.edicion !== '2024') return conHerr;
  const manos = h.habilidades.juegoDeManos;
  const mejor = manos.total > conHerr.total ? manos : conHerr;
  return tool.comp && competentesEn(p).includes('juegoDeManos') ? marcar(mejor, 'vent', 'Competente en la herramienta y en Juego de manos') : mejor;
}

/**
 * La tirada para forzar la cerradura de un cofre de botín (Cofres.tsx, CofresEnJuego.tsx): una habilidad, o con
 * herramientas de ladrón, prueba de DES más la competencia si la tiene [5e] (pruebasHerramienta.ts). El total lo juzga la app del Máster.
 */
export function prepararForzar(e: Estado, personajeId: string, prueba: QuePrueba, cofre: string, generar: (caras: number) => number = azar): Tirada | null {
  const p = e.personajes.find((y) => y.id === personajeId);
  if (!p) return null;
  const h = hoja(e, p);
  const conHerr = prueba === 'herramientas';
  const v = conHerr ? alForzar(e, p, h) : h.habilidades[prueba];
  const prep = tiradaDeValor(v, `${conHerr ? 'Herramientas de ladrón' : NOMBRE_HAB[prueba]} · forzar ${cofre}`);
  return crearTirada({
    quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), seleccion: prep.seleccion, modificador: prep.modificador,
    motivo: prep.motivo, ...(prep.modo ? { modo: prep.modo } : {}), sinCritico: true, ...(prep.ajusteDados ? { ajusteDados: prep.ajusteDados } : {}),
  }, generar);
}

const buscar = (e: Estado, id: string) => (e.registro ?? []).find((y): y is Pedida => y.id === id && y.tipo === 'pedida');

/** Apunta la tirada de un personaje en la petición. Cada uno responde una vez. */
export function responder(e: Estado, entradaId: string, personajeId: string, tirada: Tirada): Estado {
  const x = buscar(e, entradaId);
  if (!x) throw new Error('Esa petición ya no está en el registro');
  if (!x.a.includes(personajeId)) throw new Error('Esa tirada no se le pide a ese personaje');
  if (x.respuestas?.[personajeId]) {
    if (x.respuestas[personajeId].tirada.id === tirada.id) return e; // la misma, repetida
    throw new Error('Ya la ha tirado');
  }
  const nueva: Pedida = { ...x, respuestas: { ...x.respuestas, [personajeId]: { tirada, total: total(tirada) } } };
  return { ...e, registro: (e.registro ?? []).map((y) => (y.id === entradaId ? nueva : y)) };
}

/** Cómo va: quién la supera (si hay CD), cuántos faltan y, en grupo, si el grupo la supera (cuando han tirado todos). */
export function resultadoPedida(x: Pedida): { supera: Record<string, boolean | null>; faltan: string[]; grupo: boolean | null } {
  const supera: Record<string, boolean | null> = {};
  for (const id of x.a) {
    const r = x.respuestas?.[id];
    supera[id] = r && x.cd !== undefined ? r.total >= x.cd : null;
  }
  const faltan = x.a.filter((id) => !x.respuestas?.[id]);
  const exitos = Object.values(supera).filter((s) => s === true).length;
  const grupo = x.grupo && x.cd !== undefined && !faltan.length ? exitos * 2 >= x.a.length : null;
  return { supera, faltan, grupo };
}

/**
 * El daño de una salvación pedida (un aliento, una trampa): entero a quien la falla y la mitad (o nada) a quien la
 * supera. Solo a los que ya han tirado; sin CD no se sabe quién la supera.
 */
export function danoPorSalvacion(x: Pedida, dano: number, alSuperar: 'mitad' | 'nada'): { id: string; cantidad: number }[] {
  if (x.cd === undefined) return [];
  const r = resultadoPedida(x);
  return x.a.flatMap((id) => {
    const s = r.supera[id];
    if (s === null || s === undefined) return [];
    const cantidad = s ? (alSuperar === 'mitad' ? Math.floor(dano / 2) : 0) : dano;
    return cantidad > 0 ? [{ id, cantidad }] : [];
  });
}

/** ¿Esta respuesta le hace perder la concentración? (la de concentración, fallada) */
export function pierdeConcentracion(x: Pedida, personajeId: string): boolean {
  const r = x.respuestas?.[personajeId];
  return !!x.concentracion && x.cd !== undefined && !!r && r.total < x.cd;
}

/** Lo que le toca tirar a ese personaje y aún no ha tirado (para avisarle). */
export const pendientesDe = (e: Estado, personajeId: string) =>
  (e.registro ?? []).filter((y): y is Pedida => y.tipo === 'pedida' && !y.oculta && y.a.includes(personajeId) && !y.respuestas?.[personajeId]);
