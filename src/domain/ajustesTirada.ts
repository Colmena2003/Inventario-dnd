// P2 de docs/hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md: ajustar una tirada ya hecha. Las piezas con las que se
// hace casi cualquier rasgo, oficial o casero, sin programarlo: sumar o restar un dado (Inspiración bárdica, Palabras
// cortantes, Guía), sumar un número, repetir el d20 quedándose el nuevo, el mayor o el menor (Suerte, Púas
// plateadas), darle ventaja o desventaja después de tirar, o cambiar el d20 por un valor (Presagio).
//
// Se cambia la tirada misma (sus dados y su modificador), así que todo lo que se calcula de ella se recalcula solo: el
// «impacta / falla» contra la CA, el crítico, el total. La entrada guarda una nota con quién, con qué y de cuánto a
// cuánto: «Palabras cortantes (Bram): −4 · 17 → 13». Los dados nuevos se tiran en el navegador (salen en la mesa) y la
// acción ya lleva su valor, como el resto de la Mesa.
//
// Vale en las tiradas del registro y en el ataque de una criatura que aún espera reacciones (P1, ventanaRespuesta.ts).

import { actorDe } from './actor';
import { criticoDe, descartados, total, type Tirada } from './dados';
import { contraCa } from './objetivos';
import type { EntradaRegistro, Estado, TarjetaLanzamiento } from './tipos';

export type AjusteTirada =
  /** Suma (o resta, con `n` negativo) lo que salió en `dados` («1d6») o un número suelto. */
  | { tipo: 'sumar'; n: number; dados?: string; /** A qué componente del daño va (sin él, al primero). */ parte?: number }
  /**
   * Vuelve a tirar el d20 que cuenta: `valor` es lo que ha salido; se queda el nuevo, el mayor o el menor. `mas`: lo que
   * se suma a la nueva (Indomable 2024, su nivel de guerrero).
   */
  | { tipo: 'repetir'; valor: number; quedar: 'nuevo' | 'mayor' | 'menor'; mas?: number }
  /** El d20 que cuenta pasa a valer `valor` (Presagio). */
  | { tipo: 'valor'; valor: number }
  /** Un ataque fallado que pasa a impactar (Boon of Combat Prowess): suma lo que le falta para la CA, y un 1 natural deja de serlo. */
  | { tipo: 'impacta'; falta: number }
  /** Ventaja o desventaja después de tirar: `valor` es el segundo d20. Con la contraria ya puesta, se anulan. */
  | { tipo: 'modo'; modo: 'ventaja' | 'desventaja'; valor: number };

/** El índice del d20 que cuenta (el que no se descarta por ventaja o desventaja), o -1 si no hay. */
export function indiceD20(t: Pick<Tirada, 'dados' | 'modo'>): number {
  const fuera = descartados(t);
  return t.dados.findIndex((d, i) => d.tipo === 'd20' && !fuera.has(i));
}

/** La tirada con el ajuste hecho. Puro. Falla si el ajuste no tiene sentido en ella (repetir sin d20…). */
export function ajustarTirada(t: Tirada, a: AjusteTirada): Tirada {
  if (a.tipo === 'sumar') {
    if (!Number.isFinite(a.n) || (a.n === 0 && !a.dados)) throw new Error('Eso no cambia nada');
    // Con varios tipos de daño, el total sale de sus partes: el número va a la primera
    const partes = t.partes?.map((p, i) => (i === (a.parte ?? 0) ? { ...p, modificador: p.modificador + a.n } : p));
    return { ...t, modificador: t.modificador + a.n, ...(partes ? { partes } : {}) };
  }
  const i = indiceD20(t);
  if (i < 0) throw new Error('Esa tirada no tiene d20');
  const conD20 = (valor: number) => ({ ...t, dados: t.dados.map((d, j) => (j === i ? { ...d, valor } : d)) });
  if (a.tipo === 'impacta') {
    // El 1 natural falla siempre: el dado pasa a 2 y lo demás va al modificador
    const uno = t.dados[i].valor === 1 ? 1 : 0, r = uno ? conD20(2) : t, n = Math.max(0, Math.round(a.falta) - uno);
    return n ? { ...r, modificador: r.modificador + n } : r;
  }
  const v = Math.max(1, Math.min(20, Math.round(a.valor)));
  if (a.tipo === 'valor') return conD20(v);
  if (a.tipo === 'repetir') {
    const viejo = t.dados[i].valor;
    const r = conD20(a.quedar === 'nuevo' ? v : a.quedar === 'mayor' ? Math.max(viejo, v) : Math.min(viejo, v));
    return a.mas ? ajustarTirada(r, { tipo: 'sumar', n: a.mas }) : r;
  }
  // Ventaja o desventaja
  if (t.modo === a.modo) throw new Error(`Ya tiene ${a.modo}`);
  if (t.modo) {
    // [5e] Ventaja y desventaja se anulan: la tirada es la de un solo d20, el primero que salió, y fuera el resto
    const { modo: _m, ...sin } = t;
    const primero = t.dados.findIndex((d) => d.tipo === 'd20');
    return { ...sin, dados: t.dados.filter((d, j) => d.tipo !== 'd20' || j === primero) };
  }
  return { ...t, modo: a.modo, dados: [...t.dados, { tipo: 'd20', valor: v }] };
}

/** «+4 (1d6)», «repite el d20 (sale 15)», «ventaja (17)»… lo que se ha hecho, para la nota. */
function queHizo(a: AjusteTirada, antes: Tirada): string {
  if (a.tipo === 'sumar') return `${a.n > 0 ? '+' : '−'}${Math.abs(a.n)}${a.dados ? ` (${a.dados})` : ''}`;
  if (a.tipo === 'impacta') return 'impacta';
  if (a.tipo === 'modo') return antes.modo ? `${a.modo}: se anula con la ${antes.modo} y cuenta el primer d20` : `${a.modo} (${a.valor})`;
  if (a.tipo === 'repetir') return `repite el d20 (sale ${a.valor}${a.quedar === 'nuevo' ? '' : `, se queda el ${a.quedar}`})${a.mas ? ` +${a.mas}` : ''}`;
  return `cambia el d20 a ${a.valor}`;
}

/** La línea de la nota: «Palabras cortantes (Bram): −4 (1d6) · 17 → 13». */
export function notaAjuste(a: AjusteTirada, antes: Tirada, despues: Tirada, origen: string, autor: string): string {
  const de = origen.trim() ? `${origen.trim()} (${autor})` : autor;
  return `${de}: ${queHizo(a, antes)} · ${total(antes)} → ${total(despues)}`;
}

export type AjusteEnRegistro = {
  entradaId: string;
  /** En una tarjeta de criatura (lanzamiento), cuál de sus tiradas. */
  tiradaId?: string;
  ajuste: AjusteTirada;
  /** De qué: «Inspiración bárdica», «Presagio»… (opcional; sin él, solo quién). */
  origen: string;
  /** Quién lo hace, para la nota (su nombre corto o «DM»). */
  autor: string;
};

const conNota = (nota: string | undefined, mas: string) => (nota ? `${nota} · ${mas}` : mas);

/** ¿Se puede ajustar todavía? null si sí; si no, el motivo (aplicada, resuelta…). */
export function motivoNoAjustar(e: Estado, entradaId: string): string | null {
  const lista = e.registro ?? [];
  const x = lista.find((y) => y.id === entradaId);
  if (!x) return 'Esa tirada ya no está en el registro';
  if (x.tipo === 'lanzamiento') return x.lanzamiento.espera ? null : 'Ese golpe ya se ha aplicado: corrígelo a mano';
  if (x.tipo === 'pedida' && x.concentracion && x.respuestas?.[x.a[0]]) return null;
  if (x.tipo !== 'tirada') return 'Eso no es una tirada';
  if (lista.some((y) => y.tipo === 'aplicacion' && (y.tiradaId === x.tirada.id || y.respondeA === x.id) && y.estado !== 'deshecha' && y.estado !== 'descartada')) {
    return 'Ese daño ya se ha aplicado: corrígelo a mano';
  }
  return null;
}

/** Cuántas entradas atrás del registro se ofrecen los atajos (las viejas ya están jugadas). */
const RECIENTES = 15;
/** ¿Es de lo último que ha pasado? El registro lleva lo más nuevo delante. */
export const esReciente = (e: Pick<Estado, 'registro'>, entradaId: string): boolean => {
  const i = (e.registro ?? []).findIndex((y) => y.id === entradaId);
  return i >= 0 && i < RECIENTES;
};

/** Ajusta una tirada del registro. Puro; falla con un motivo si ya no se puede. */
export function ajustarEnRegistro(e: Estado, a: AjusteEnRegistro): Estado {
  const motivo = motivoNoAjustar(e, a.entradaId);
  if (motivo) throw new Error(motivo);
  const lista = e.registro ?? [];
  const x = lista.find((y) => y.id === a.entradaId)!;
  if (x.tipo === 'lanzamiento') return ajustarEnTarjeta(e, x, a);
  // La de concentración que se pidió a su jugador, ya tirada y fallada (concentracionFallada.ts)
  if (x.tipo === 'pedida') {
    const id = x.a[0], r = x.respuestas![id], t = ajustarTirada(r.tirada, a.ajuste);
    const y: EntradaRegistro = { ...x, respuestas: { ...x.respuestas, [id]: { tirada: t, total: total(t) } }, motivo: conNota(x.motivo, notaAjuste(a.ajuste, r.tirada, t, a.origen, a.autor)) };
    return { ...e, registro: lista.map((z) => (z.id === x.id ? y : z)) };
  }
  if (x.tipo !== 'tirada') return e;
  const t = ajustarTirada(x.tirada, a.ajuste);
  const nota = notaAjuste(a.ajuste, x.tirada, t, a.origen, a.autor);
  let registro = lista.map((y) => (y.id === x.id ? { ...x, tirada: t, nota: conNota(x.nota, nota) } as EntradaRegistro : y));
  // Un ataque ya confirmado contra un solo objetivo: si el ajuste cambia el resultado, cambia la confirmación (sin
  // daño tirado todavía; con él, lo corrige el Máster)
  const conf = lista.find((y) => y.tipo === 'impacto' && y.respondeA === x.id);
  const conDano = lista.some((y) => y.tipo === 'tirada' && y.respondeA === x.id && !y.efectoId);
  if (conf?.tipo === 'impacto' && !conDano && x.objetivos?.length === 1 && !criticoDe(t)) {
    const r = contraCa(e, t, x.objetivos, x.cobertura, x.masCa)[0];
    if (r && r.impacta !== null && r.impacta !== conf.impacta) registro = registro.map((y) => (y.id === conf.id ? { ...conf, impacta: r.impacta! } : y));
  }
  return { ...e, registro };
}

/** El ataque de una criatura que aún espera reacciones (P1): se ajusta su tirada y se recalcula si impacta. */
function ajustarEnTarjeta(e: Estado, x: Extract<EntradaRegistro, { tipo: 'lanzamiento' }>, a: AjusteEnRegistro): Estado {
  const z = x.lanzamiento;
  const w = z.espera!;
  const k = z.tiradas.findIndex((y) => y.tirada.id === a.tiradaId);
  if (k < 0) throw new Error('Esa tirada ya no está en la tarjeta');
  // El daño del golpe ya va calculado en la ventana (por objetivo, con sus defensas): ahí solo se ajusta el ataque
  if (z.tiradas[k].tipo !== 'ataque') throw new Error('En el golpe de una criatura solo se ajusta la tirada de ataque');
  const antes = z.tiradas[k].tirada;
  const t = ajustarTirada(antes, a.ajuste);
  const nota = notaAjuste(a.ajuste, antes, t, a.origen, a.autor);
  const tiradas = z.tiradas.map((y, j) => (j === k ? { ...y, tirada: t } : y));
  let espera = w;
  let objetivos = z.objetivos;
  if (z.tiradas[k].tipo === 'ataque') {
    // La n-ésima tirada de ataque es la del n-ésimo objetivo atacado
    const n = z.tiradas.slice(0, k).filter((y) => y.tipo === 'ataque').length;
    const d = w.detalle.filter((y) => y.ataque)[n];
    if (d?.ataque) {
      const nuevo = total(t);
      const crit = criticoDe(t);
      const ca = d.ataque.ca;
      const impacta = !d.fallado && (crit === 'exito' || (crit !== 'pifia' && (ca === undefined || nuevo >= ca)));
      const nat = t.dados[indiceD20(t)]?.valor ?? d.ataque.nat;
      // Era crítico por el dado y ya no lo es: su daño, el de un golpe normal
      const baja = !!d.normal && !d.critSiempre && crit !== 'exito';
      const { normal, ...sinCritico } = d;
      espera = { ...w, detalle: w.detalle.map((y) => (y === d ? { ...(baja ? { ...sinCritico, impacto: normal! } : y), impacta, ataque: { ...d.ataque!, total: nuevo, nat } } : y)) };
      if (impacta !== d.impacta && actorDe(e, d.actorId)) {
        const contra = `${nuevo}${ca !== undefined ? ` contra CA ${ca}` : ''}`;
        const linea = impacta ? `Ahora impacta (${contra})` : `Ahora falla (${contra})`;
        objetivos = z.objetivos.map((o) => (o.personajeId === d.actorId ? { ...o, cambios: [...o.cambios, linea] } : o));
      } else if (baja && impacta) objetivos = z.objetivos.map((o) => (o.personajeId === d.actorId ? { ...o, cambios: [...o.cambios, 'Ya no es crítico'] } : o));
    }
  }
  const tarjeta: TarjetaLanzamiento = { ...z, objetivos, tiradas, espera, gasto: conNota(z.gasto, nota) };
  return { ...e, registro: (e.registro ?? []).map((y) => (y.id === x.id ? { ...x, lanzamiento: tarjeta } : y)) };
}
