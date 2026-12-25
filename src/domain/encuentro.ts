// Plantilla e instancia (docs/vtt/ANALISIS.md, A2.2). La criatura del bestiario es la plantilla; al meterla en un
// encuentro se crean instancias, cada una con sus PV («Goblin 1», «Goblin 2»), tirados con los dados de golpe de la
// plantilla o fijos (la media). Así herir a un goblin no hiere al bestiario ni a los demás goblins.
// Preparar las instancias tira los dados; la acción lleva las instancias ya hechas, así que repetirla da lo mismo.

import { siempreInvisible } from './invisibles';
import { claveCondicion } from './actor';
import { azar } from './dados';
import { espacioDeTexto } from './distancias';
import type { Criatura, Estado, Instancia } from './tipos';

export const INSTANCIAS_MAX = 20;

export type ModoPv = 'media' | 'tirada';

/** Dados de golpe: «2d6+2», o «7 (2d6)» con la media delante. Sin el tope de dados de la mesa (un dragón tira 21d20). */
export function dadosGolpe(texto?: string): { n: number; caras: number; mod: number } | null {
  const m = texto?.replace(/−/g, '-').match(/(\d+)\s*d\s*(\d+)(?:\s*([+-])\s*(\d+))?/i);
  if (!m) return null;
  const n = Number(m[1]), caras = Number(m[2]);
  if (!(n >= 1 && n <= 100 && caras >= 2 && caras <= 100)) return null;
  return { n, caras, mod: m[3] ? (m[3] === '-' ? -1 : 1) * Number(m[4]) : 0 };
}

/** [5e] PV medios de unos dados de golpe: «2d6+2» → 9 (la media de cada dado, hacia abajo al final). */
export function mediaPv(texto: string): number | null {
  const d = dadosGolpe(texto);
  return d ? Math.max(1, Math.floor((d.n * (d.caras + 1)) / 2 + d.mod)) : null;
}

/** PV de una instancia nueva: fijos (los de la plantilla, o la media de sus dados) o tirados. */
export function pvDePlantilla(c: Criatura, modo: ModoPv, generar: (caras: number) => number = azar): number {
  const d = dadosGolpe(c.pvDados);
  if (modo === 'tirada' && d) {
    let suma = d.mod;
    for (let k = 0; k < d.n; k++) suma += generar(d.caras);
    return Math.max(1, suma);
  }
  return c.pv ?? (c.pvDados ? mediaPv(c.pvDados) : null) ?? 1;
}

/** Las instancias que hay de una plantilla. */
export const instanciasDe = (e: Estado, criaturaId: string) => (e.instancias ?? []).filter((i) => i.criaturaId === criaturaId);

/**
 * Prepara `cantidad` instancias de una criatura, numeradas tras las que ya haya («Goblin 3» si ya hay dos). Los ids
 * salen de `idBase` (el id de la acción), así que prepararlas dos veces con el mismo da las mismas. Con `desconocida`,
 * salen con el nombre escondido («Criatura desconocida N», más abajo): así las pone el Máster en el mapa, y las revela él.
 */
export function prepararInstancias(
  e: Estado, criaturaId: string, cantidad: number, o: { modo?: ModoPv; idBase: string; ahora?: number; oculta?: boolean; desconocida?: boolean; generar?: (caras: number) => number },
): { ok: true; instancias: Instancia[] } | { ok: false; motivo: string } {
  const c = (e.bestiario ?? []).find((x) => x.id === criaturaId);
  if (!c) return { ok: false, motivo: 'Esa criatura ya no está en el bestiario' };
  const n = Math.floor(cantidad);
  if (!(n >= 1)) return { ok: false, motivo: 'Mete al menos una' };
  if ((e.instancias?.length ?? 0) + n > INSTANCIAS_MAX * 3) return { ok: false, motivo: 'Demasiadas criaturas en combate: quita alguna antes' };
  if (n > INSTANCIAS_MAX) return { ok: false, motivo: `Como mucho ${INSTANCIAS_MAX} de golpe` };
  const ultimo = Math.max(0, ...instanciasDe(e, criaturaId).map((i) => i.numero ?? 0));
  const ahora = o.ahora ?? Date.now();
  const libres = o.desconocida ? numerosLibres(e, n) : [];
  const instancias = Array.from({ length: n }, (_, k): Instancia => {
    const pv = pvDePlantilla(c, o.modo ?? 'media', o.generar);
    return {
      id: `${o.idBase}:${k}`, criaturaId, nombre: `${c.nombre} ${ultimo + k + 1}`, numero: ultimo + k + 1,
      pvActual: pv, pvMax: pv, condiciones: siempreInvisible(c) ? ['Invisible'] : [], creada: ahora, ...(o.oculta ? { oculta: true } : {}),
      ...(o.desconocida ? { nombre: `${NOMBRE_DESCONOCIDA} ${libres[k]}`, desconocida: libres[k] } : {}),
    };
  });
  return { ok: true, instancias };
}

/** Mete instancias ya preparadas (las que ya estén, por id, no se repiten). */
export function anadirInstancias(e: Estado, nuevas: Instancia[]): Estado {
  const ya = new Set((e.instancias ?? []).map((i) => i.id));
  const faltan = nuevas.filter((i) => !ya.has(i.id));
  return faltan.length ? { ...e, instancias: [...(e.instancias ?? []), ...faltan] } : e;
}

export const quitarInstancias = (e: Estado, ids: string[]): Estado =>
  ({ ...e, instancias: (e.instancias ?? []).filter((i) => !ids.includes(i.id)) });

/** Lo que el DM puede cambiar de una instancia a mano. `null` quita el campo. */
export type CamposInstancia = Partial<Record<'nombre' | 'pvMax' | 'ca' | 'oculta' | 'notasDm' | 'espacio' | 'desconocida', string | number | boolean | null>>;

export function validarCamposInstancia(c: CamposInstancia): string | null {
  if (c.nombre !== undefined && !String(c.nombre ?? '').trim()) return 'Ponle un nombre';
  if (typeof c.espacio === 'string' && c.espacio.trim() && !espacioDeTexto(c.espacio)) return 'El espacio va en pies: «30» o «20 × 40»';
  if (c.desconocida !== undefined && c.desconocida !== null && (!Number.isInteger(c.desconocida) || (c.desconocida as number) < 1)) return 'El número de la criatura desconocida tiene que ser un entero';
  for (const k of ['pvMax', 'ca'] as const) {
    const v = c[k];
    if (v !== undefined && v !== null && (!Number.isInteger(v) || (v as number) < (k === 'pvMax' ? 1 : 0))) return `${k === 'pvMax' ? 'Los PV máximos' : 'La CA'} tiene que ser un número entero`;
  }
  return null;
}

/** Cambia a mano una instancia. Bajar los PV máximos recorta los actuales. */
export function editarInstancia(e: Estado, id: string, campos: CamposInstancia): Estado {
  return {
    ...e,
    instancias: (e.instancias ?? []).map((i) => {
      if (i.id !== id) return i;
      const r: Record<string, unknown> = { ...i };
      for (const [k, v] of Object.entries(campos)) {
        if (v === null || v === undefined || v === false || v === '') delete r[k];
        else r[k] = typeof v === 'string' ? v.trim() : v;
      }
      const sig = r as unknown as Instancia;
      return { ...sig, pvActual: Math.min(sig.pvActual, sig.pvMax) };
    }),
  };
}

// ── Criatura desconocida ─────────────────────────────────────────────────────────────────────────────────────────────
// Como en Roll20, donde el Máster le cambia el nombre al token, pero con un clic: la criatura pasa a llamarse
// «Criatura desconocida 1» (2, 3… entre las que haya), y ese es su nombre en el mapa, la iniciativa, el chat y la barra.
// No se guarda el nombre de verdad: al revelarla vuelve el de su plantilla con su número («Goblin 2»), que se conserva.
// Así no hace falta esconderle a nadie un campo nuevo en el servidor.

export const NOMBRE_DESCONOCIDA = 'Criatura desconocida';

/** El nombre que tendría la instancia sin esconder: el de su plantilla y su número. */
export function nombreRevelado(e: Estado, i: Instancia): string | null {
  const c = i.criaturaId ? (e.bestiario ?? []).find((x) => x.id === i.criaturaId) : undefined;
  if (!c) return null;
  return i.numero ? `${c.nombre} ${i.numero}` : c.nombre;
}

/**
 * Los campos que esconden (`ocultar`) o revelan el nombre de una instancia, para `editarInstancia`. null si no hay nada
 * que hacer: ya está así, o no viene del bestiario y no se sabría devolverle el nombre.
 */
export function camposNombreOculto(e: Estado, id: string, ocultar: boolean): CamposInstancia | null {
  const i = (e.instancias ?? []).find((x) => x.id === id);
  if (!i || !!i.desconocida === ocultar) return null;
  if (!ocultar) {
    const nombre = nombreRevelado(e, i);
    return nombre ? { nombre, desconocida: null } : null;
  }
  if (!nombreRevelado(e, i)) return null;
  const [n] = numerosLibres(e, 1);
  return { nombre: `${NOMBRE_DESCONOCIDA} ${n}`, desconocida: n };
}

/**
 * El estado con las criaturas que el Máster tiene escondidas (la instancia o su ficha) llamadas «Criatura desconocida»:
 * se prepara con él lo que escribe en el registro un conjuro de área que les da (la dueña, 2026-12-25). El registro lo
 * leen todos: así el jugador sabe que ha dado a algo, pero no a qué. Solo cambia los nombres; lo demás, tal cual.
 */
export function sinNombresOcultos(e: Estado): Estado {
  const ocultas = new Set((e.instancias ?? []).filter((i) => i.oculta).map((i) => i.id));
  for (const f of e.fichas ?? []) if (f.oculta) ocultas.add(f.actorId);
  const cambia = (e.instancias ?? []).some((i) => ocultas.has(i.id) && !i.desconocida);
  if (!cambia) return e;
  return { ...e, instancias: e.instancias!.map((i) => (ocultas.has(i.id) && !i.desconocida ? { ...i, nombre: NOMBRE_DESCONOCIDA } : i)) };
}

/** Los `cuantos` primeros números de «Criatura desconocida N» que no lleva ya ninguna. */
function numerosLibres(e: Estado, cuantos: number): number[] {
  const usados = new Set((e.instancias ?? []).map((x) => x.desconocida).filter(Boolean));
  const r: number[] = [];
  for (let n = 1; r.length < cuantos; n++) if (!usados.has(n)) r.push(n);
  return r;
}

/** Las derrotadas (a 0 PV) salen del combate; cuentan como abatidas en el bestiario. */
export function retirarDerrotadas(e: Estado, ahora = Date.now()): Estado {
  const fuera = (e.instancias ?? []).filter((i) => i.pvActual <= 0);
  if (!fuera.length) return e;
  const porCriatura = new Map<string, number>();
  for (const i of fuera) if (i.criaturaId) porCriatura.set(i.criaturaId, (porCriatura.get(i.criaturaId) ?? 0) + 1);
  return {
    ...e,
    instancias: (e.instancias ?? []).filter((i) => i.pvActual > 0),
    bestiario: (e.bestiario ?? []).map((c) => (porCriatura.has(c.id)
      ? { ...c, derrotadas: (c.derrotadas ?? 0) + porCriatura.get(c.id)!, actualizada: ahora }
      : c)),
  };
}

/** ¿Tiene esa condición? (por su clave: «Envenenado» y «envenenado» son la misma). */
export const tieneCondicion = (i: Pick<Instancia, 'condiciones'>, c: string) => i.condiciones.some((x) => claveCondicion(x) === claveCondicion(c));
