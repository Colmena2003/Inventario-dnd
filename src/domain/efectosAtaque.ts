// Efectos ligados a un ataque: lo que acompaña a un arma, un conjuro o un rasgo y se tira desde la tarjeta del
// ataque en el registro (el veneno de una daga, el derribo de una maniobra, el fuego extra al impactar). Cada efecto
// tiene un disparo: al atacar, al impactar, en un crítico, al fallar, al hacer daño o al usarlo.
//
// Atacar no es impactar: el d20 sale primero y quien ataca (o el DM) confirma después si da. Un crítico impacta
// solo, una pifia falla sola y tirar el daño también cuenta como impacto. La confirmación es una entrada más del
// registro (`tipo: 'impacto'`), así que viaja con la sincronización como todo lo demás, y las tiradas de un efecto
// llevan `respondeA` (el ataque) y `efectoId` (el efecto): repetir el cambio en otro navegador no las duplica.

import type { ReglaCritico } from './reglasMesa';
import { CASEROS, crearTirada, critLimpio, dadosCriticos, parsearFormula, total, type Seleccion, type Tirada } from './dados';
import { anotar } from './registro';
import type { DisparoEfecto, EfectoAtaque, EntradaRegistro, Estado, TipoEfectoAtaque } from './tipos';
import { ABREV_CAR as ABREV } from './catalogo';

export const DISPAROS: { id: DisparoEfecto; texto: string; ayuda: string }[] = [
  { id: 'impacto', texto: 'Al impactar', ayuda: 'Cuando se confirma que el ataque da (o si es crítico)' },
  { id: 'critico', texto: 'En un crítico', ayuda: 'Solo si el d20 sale en el rango de crítico' },
  { id: 'ataque', texto: 'Al atacar', ayuda: 'Con cada tirada de ataque, dé o no' },
  { id: 'fallo', texto: 'Al fallar', ayuda: 'Cuando se confirma que el ataque no da (o es una pifia)' },
  { id: 'dano', texto: 'Al hacer daño', ayuda: 'Después de tirar el daño' },
  { id: 'uso', texto: 'Al usarlo', ayuda: 'Siempre que se usa, sin esperar a nada' },
];
export const textoDisparo = (d: DisparoEfecto) => DISPAROS.find((x) => x.id === d)?.texto ?? d;

export const TIPOS_EFECTO: { id: TipoEfectoAtaque; texto: string }[] = [
  { id: 'dano', texto: 'Daño adicional' }, { id: 'salvacion', texto: 'Salvación' }, { id: 'condicion', texto: 'Condición' },
  { id: 'curacion', texto: 'Curación' }, { id: 'otro', texto: 'Otro' },
];
export const textoTipoEfecto = (t: TipoEfectoAtaque) => TIPOS_EFECTO.find((x) => x.id === t)?.texto ?? t;

export const EFECTOS_MAX = 12;
const NOMBRE_MAX = 60;
const TEXTO_MAX = 600;

export const nuevoEfecto = (): EfectoAtaque => ({ id: `ef-${crypto.randomUUID().slice(0, 8)}`, nombre: '', disparo: 'impacto', tipo: 'dano', formula: '1d6' });

/** Por qué no se puede guardar un efecto (o null). */
export function validarEfecto(ef: EfectoAtaque): string | null {
  const quien = ef.nombre.trim() || 'Un efecto';
  if (!ef.nombre.trim()) return 'Ponle nombre a cada efecto';
  if (ef.nombre.length > NOMBRE_MAX) return `${quien}: el nombre es demasiado largo`;
  if (ef.formula?.trim() && ef.tipo !== 'condicion' && !/^\d{1,2}$/.test(ef.formula.trim()) && !parsearFormula(ef.formula, CASEROS)) return `${quien}: «${ef.formula}» no se entiende como dados`;
  if ((ef.tipo === 'dano' || ef.tipo === 'curacion') && !ef.formula?.trim()) return `${quien}: escribe sus dados`;
  if (ef.tipo === 'dano' && ef.critDano?.modo === 'extra' && !parsearFormula(ef.critDano.formula ?? '', CASEROS)) return `${quien}: escribe los dados de su crítico`;
  const s = ef.salvacion;
  if (ef.tipo === 'salvacion' && !s) return `${quien}: elige la salvación`;
  if (s && (ef.tipo === 'salvacion' || ef.tipo === 'condicion') && !s.cdConjuros && !(Number.isInteger(s.cd) && s.cd! >= 1 && s.cd! <= 40)) return `${quien}: pon la CD (o usa la de conjuros)`;
  if (ef.tipo === 'condicion' && !ef.condicion?.trim()) return `${quien}: elige la condición`;
  return null;
}

export function validarEfectos(l: EfectoAtaque[] | undefined): string | null {
  if ((l?.length ?? 0) > EFECTOS_MAX) return `Como mucho ${EFECTOS_MAX} efectos`;
  for (const ef of l ?? []) { const m = validarEfecto(ef); if (m) return m; }
  return null;
}

/** Quita lo que no aplica a su tipo, para no guardar restos del formulario. Undefined si no queda ninguno. */
export function limpiarEfectos(l: EfectoAtaque[] | undefined): EfectoAtaque[] | undefined {
  const r = (l ?? []).map((ef): EfectoAtaque => {
    const x: EfectoAtaque = { id: ef.id || `ef-${crypto.randomUUID().slice(0, 8)}`, nombre: ef.nombre.trim().slice(0, NOMBRE_MAX), disparo: ef.disparo, tipo: ef.tipo };
    const desc = ef.descripcion?.trim();
    if (desc) x.descripcion = desc.slice(0, TEXTO_MAX);
    const formula = ef.formula?.replace(/\s+/g, '');
    if (formula && ef.tipo !== 'condicion') x.formula = formula;
    if (ef.etiqueta?.trim() && x.formula) x.etiqueta = ef.etiqueta.trim().slice(0, 30);
    const crit = ef.tipo === 'dano' ? critLimpio(ef.critDano) : undefined;
    if (crit) x.critDano = crit;
    if (ef.salvacion && (ef.tipo === 'salvacion' || ef.tipo === 'condicion')) {
      const s = ef.salvacion;
      x.salvacion = {
        car: s.car, ...(s.cdConjuros ? { cdConjuros: true } : { cd: s.cd }), ...(s.mitad && x.formula ? { mitad: true } : {}),
        ...(s.exito?.trim() ? { exito: s.exito.trim().slice(0, 160) } : {}), ...(s.alFallar?.trim() ? { alFallar: s.alFallar.trim().slice(0, 160) } : {}),
      };
    }
    if (ef.tipo === 'condicion' && ef.condicion?.trim()) {
      x.condicion = ef.condicion.trim().slice(0, 40);
      if (ef.dura) x.dura = ef.dura;
      if (ef.repite) x.repite = true;
      if (ef.porTurno) x.porTurno = ef.porTurno;
    }
    return x;
  });
  return r.length ? r : undefined;
}

/** La copia que va a la tarjeta del registro: la CD de conjuros ya calculada, para que todos vean la misma. */
export function efectosParaTarjeta(l: EfectoAtaque[] | undefined, bonos: { cd?: number }): EfectoAtaque[] | undefined {
  if (!l?.length) return undefined;
  return l.map((ef) => {
    if (!ef.salvacion?.cdConjuros) return ef;
    const { cdConjuros: _c, ...s } = ef.salvacion;
    return { ...ef, salvacion: { ...s, ...(bonos.cd != null ? { cd: bonos.cd } : {}) } };
  });
}

/** Con tirada de ataque, los efectos van en el mensaje del ataque; sin ella, en la tarjeta del rasgo o conjuro. */
export const efectosDeTarjeta = (l: EfectoAtaque[] | undefined, conAtaque: boolean) => (conAtaque || !l?.length ? undefined : l);

// ── Impacto ────────────────────────────────────────────────────────

export type Resolucion = { impacta: boolean; como: 'critico' | 'pifia' | 'confirmado' | 'dano' } | null;

type EntradaTirada = Extract<EntradaRegistro, { tipo: 'tirada' }>;
type EntradaImpacto = Extract<EntradaRegistro, { tipo: 'impacto' }>;

/**
 * Una tirada que es un ataque: el de un arma lleva `ataque`; el de un conjuro o un rasgo, un d20 con su daño detrás (`siguiente`)
 * o, si no hace daño (Ray of Enfeeblement, Contagion, Plane Shift), solo lo que deja al impactar.
 */
export const ataqueTirado = (x: EntradaTirada): boolean =>
  !x.respondeA && !!(x.ataque || ((x.siguiente || x.alImpactar?.length) && x.tirada.dados.some((d) => d.tipo === 'd20')));

/** Si el ataque ha dado: lo dice su d20 (crítico o pifia), su confirmación o haber tirado ya el daño. */
export function resolucionDe(lista: EntradaRegistro[], ataqueId: string, crit: 'exito' | 'pifia' | null): Resolucion {
  if (crit === 'exito') return { impacta: true, como: 'critico' };
  if (crit === 'pifia') return { impacta: false, como: 'pifia' };
  const conf = lista.find((x): x is EntradaImpacto => x.tipo === 'impacto' && x.respondeA === ataqueId);
  if (conf) return { impacta: conf.impacta, como: 'confirmado' };
  if (lista.some((x) => x.tipo === 'tirada' && x.respondeA === ataqueId && !x.efectoId)) return { impacta: true, como: 'dano' };
  return null;
}

/** Anota la confirmación del impacto. Puro y repetible: si ya estaba resuelto (otro jugador lo hizo antes), no hace nada. */
export function confirmarImpacto(e: Estado, entrada: EntradaRegistro): Estado {
  if (entrada.tipo !== 'impacto') return e;
  const lista = e.registro ?? [];
  const ataque = lista.find((x) => x.id === entrada.respondeA);
  if (!ataque || ataque.tipo !== 'tirada') return e;
  if (lista.some((x) => x.tipo === 'impacto' && x.respondeA === entrada.respondeA)) return e;
  return anotar(e, entrada);
}

// ── Cuándo se puede usar ───────────────────────────────────────────

export interface EstadoEfecto {
  /** Se puede tirar o aplicar ya. */
  listo: boolean;
  /** Ya no va a pasar: el ataque falló, no fue crítico… */
  descartado?: boolean;
  motivo: string;
}

export interface ContextoEfecto {
  /** Va en el mensaje de un ataque (con d20); si no, en una tarjeta de rasgo o conjuro. */
  esAtaque: boolean;
  crit: 'exito' | 'pifia' | null;
  resolucion: Resolucion;
  /** Ya se ha tirado el daño del ataque o de la tarjeta. */
  danoHecho: boolean;
  /** Hay un daño que tirar (si no, «al hacer daño» no espera). */
  conDano: boolean;
}

/** Si un efecto se puede usar ya, todavía no o ya no. */
export function estadoEfecto(ef: Pick<EfectoAtaque, 'disparo'>, c: ContextoEfecto): EstadoEfecto {
  const listo = (motivo: string): EstadoEfecto => ({ listo: true, motivo });
  const espera = (motivo: string): EstadoEfecto => ({ listo: false, motivo });
  const fuera = (motivo: string): EstadoEfecto => ({ listo: false, descartado: true, motivo });
  const r = c.resolucion;
  switch (ef.disparo) {
    case 'ataque': case 'uso': return listo(textoDisparo(ef.disparo));
    case 'impacto':
      if (!c.esAtaque) return listo('Al impactar');
      if (!r) return espera('Espera a que se confirme el impacto');
      return r.impacta ? listo(r.como === 'critico' ? 'Impacto crítico' : 'Ha impactado') : fuera('El ataque ha fallado');
    case 'critico':
      if (!c.esAtaque) return listo('En un crítico');
      return c.crit === 'exito' ? listo('¡Crítico!') : fuera('No ha sido crítico');
    case 'fallo':
      if (!c.esAtaque) return listo('Al fallar');
      if (!r) return espera('Espera a que se confirme el fallo');
      return r.impacta ? fuera('El ataque ha impactado') : listo(r.como === 'pifia' ? 'Pifia' : 'Ha fallado');
    case 'dano':
      if (c.esAtaque && r && !r.impacta) return fuera('El ataque ha fallado');
      if (c.danoHecho || !c.conDano) return listo('Al hacer daño');
      return espera('Tira antes el daño');
  }
}

// ── Tiradas de un efecto ───────────────────────────────────────────

export const claveSalvacion = (efectoId: string) => `${efectoId}:salv`;

/** Las tiradas ya hechas de un efecto (o de su salvación) en el mensaje `entradaId`. */
export const tiradasDeEfecto = (lista: EntradaRegistro[], entradaId: string, efectoId: string) =>
  lista.filter((x): x is EntradaTirada => x.tipo === 'tirada' && x.respondeA === entradaId && x.efectoId === efectoId);

/** Lo que se tira de un efecto: sus dados, doblados (o como diga su crítico) si es daño y el ataque fue crítico [5e]. */
export function tiradaDeEfecto(ef: EfectoAtaque, opciones: { critico?: boolean; mesa?: ReglaCritico } = {}): { seleccion: Seleccion; modificador: number; motivo: string; danoCritico?: boolean } | null {
  // Un número sin dados (el daño de Graze: el modificador) vale igual, como el golpe desarmado (ataques.ts)
  const f = !ef.formula ? null : /^\d+$/.test(ef.formula.trim()) ? { seleccion: {}, modificador: Number(ef.formula.trim()) } : parsearFormula(ef.formula, CASEROS);
  if (!f) return null;
  const critico = !!opciones.critico && ef.tipo === 'dano';
  const r = critico ? dadosCriticos(f, ef.critDano, opciones.mesa) : { seleccion: f.seleccion, modificador: f.modificador };
  const clase = ef.tipo === 'curacion' ? 'curación' : ef.tipo === 'dano' || ef.tipo === 'salvacion' ? 'daño' : 'tirada';
  return {
    ...r,
    motivo: `${ef.nombre} · ${ef.mitad ? 'mitad del ' : ''}${clase}${ef.etiqueta ? ` ${ef.etiqueta}` : ''}${critico ? ' (crítico)' : ''}`.slice(0, 120),
    ...(critico ? { danoCritico: true } : {}),
  };
}


/** La tirada de un efecto que solo hace la mitad (`mitad`): lo que sobra se resta en su modificador, a la vista. */
export const aLaMitad = <T extends Parameters<typeof total>[0]>(t: T): T => ({ ...t, modificador: t.modificador - Math.ceil(Math.max(0, total(t)) / 2) });

/** Tira un efecto con los dados de quien ataca (el registro y la tarjeta de la Mesa usan esta misma). null si no se tira. */
export function tirarEfecto(quien: Pick<Tirada, 'quien' | 'nombre' | 'estilo'>, ef: EfectoAtaque, opciones: Parameters<typeof tiradaDeEfecto>[1] = {}): Tirada | null {
  const prep = tiradaDeEfecto(ef, opciones);
  if (!prep) return null;
  const t = crearTirada({ ...quien, ...prep });
  return ef.mitad ? aLaMitad(t) : t;
}

/** La salvación del objetivo contra un efecto: 1d20 + su bono, sin críticos [5e]. */
export function salvacionDeEfecto(ef: EfectoAtaque, bono: number): { seleccion: Seleccion; modificador: number; motivo: string; sinCritico: true } | null {
  if (!ef.salvacion) return null;
  return { seleccion: { d20: 1 }, modificador: Math.max(-20, Math.min(20, Math.trunc(bono) || 0)), motivo: `${ef.nombre} · salvación de ${ABREV[ef.salvacion.car]}`.slice(0, 120), sinCritico: true };
}

/** Si el objetivo supera la CD (null sin CD). */
export const supera = (t: Tirada, cd: number | undefined) => (cd == null ? null : total(t) >= cd);

/**
 * Anota la tirada de un efecto colgada de su ataque. Puro y repetible: si ese efecto ya se tiró en ese mensaje (dos
 * jugadores pulsando a la vez), no hace nada.
 */
export function anotarEfecto(e: Estado, entrada: EntradaRegistro): Estado {
  if (entrada.tipo !== 'tirada' || !entrada.respondeA || !entrada.efectoId) return anotar(e, entrada);
  if (tiradasDeEfecto(e.registro ?? [], entrada.respondeA, entrada.efectoId).length) return e;
  return anotar(e, entrada);
}
