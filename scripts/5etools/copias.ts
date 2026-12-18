// 5etools define muchas entradas como copia de otra con cambios (`_copy` + `_mod`): el Goblin de Eberron es el
// de Volo con otro texto, y una subclase de 2014 aparece copiada bajo la clase de 2024. Aquí se resuelven las
// copias con los modos que usan las categorías que importamos; un modo desconocido es un error, no un silencio.

export type Crudo = Record<string, unknown> & { name: string; source: string };

export type Mod = { mode: string; [k: string]: unknown };

const nombreDe = (x: unknown) => (typeof x === 'string' ? x : (x as { name?: string } | null)?.name);

/** El índice que pide un `replace`/`insert`: por nombre de la entrada, por índice o por texto exacto. */
function indiceDe(arr: unknown[], ref: unknown): number {
  if (typeof ref === 'number') return ref;
  if (typeof ref === 'string') return arr.findIndex((x) => nombreDe(x) === ref || x === ref);
  if (ref && typeof ref === 'object' && 'index' in ref) return (ref as { index: number }).index;
  if (ref && typeof ref === 'object' && 'regex' in ref) {
    const re = new RegExp((ref as { regex: string }).regex, (ref as { flags?: string }).flags);
    return arr.findIndex((x) => re.test(typeof x === 'string' ? x : nombreDe(x) ?? ''));
  }
  return -1;
}

function reemplazarTexto(x: unknown, re: RegExp, con: string): unknown {
  if (typeof x === 'string') return x.replace(re, con);
  if (Array.isArray(x)) return x.map((y) => reemplazarTexto(y, re, con));
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'type' ? v : reemplazarTexto(v, re, con)]));
  return x;
}

export function aplicarMod(valor: unknown, mod: Mod, campo: string, quien: string): unknown {
  const items = mod.items == null ? [] : ([] as unknown[]).concat(mod.items);
  const arr = Array.isArray(valor) ? [...valor] : valor == null ? [] : [valor];
  switch (mod.mode) {
    case 'appendArr': return [...arr, ...items];
    case 'appendIfNotExistsArr': return [...arr, ...items.filter((y) => !arr.some((z) => JSON.stringify(z) === JSON.stringify(y)))];
    case 'prependArr': return [...items, ...arr];
    case 'insertArr': {
      const i = typeof mod.index === 'number' ? mod.index : arr.length;
      arr.splice(i, 0, ...items);
      return arr;
    }
    case 'replaceArr': {
      const i = indiceDe(arr, mod.replace);
      if (i < 0) throw new Error(`${quien}: replaceArr no encuentra «${JSON.stringify(mod.replace)}» en ${campo}`);
      arr.splice(i, 1, ...items);
      return arr;
    }
    case 'removeArr': {
      const quitar = ([] as unknown[]).concat(mod.names ?? mod.items ?? []);
      return arr.filter((x) => !quitar.includes(nombreDe(x)) && !quitar.includes(x));
    }
    case 'renameArr': {
      // Las versiones de 5etools quitan el «(Air Only)» del nombre: { rename: 'Flyby (Air Only)', with: 'Flyby' }
      const renombres = ([] as { rename: string; with: string }[]).concat((mod.renames as { rename: string; with: string }[] | undefined) ?? []);
      return arr.map((x) => {
        const r = renombres.find((y) => y.rename === nombreDe(x));
        return r && x && typeof x === 'object' ? { ...(x as object), name: r.with } : x;
      });
    }
    case 'replaceTxt': {
      const re = new RegExp(String(mod.replace), (mod.flags as string | undefined) ?? 'g');
      return reemplazarTexto(valor, re, String(mod.with ?? ''));
    }
    case 'setProp': return mod.value;
    case 'remove': return undefined;
    default: throw new Error(`${quien}: modo de copia sin soportar «${mod.mode}» en ${campo}`);
  }
}

/** Los campos que no se heredan del original, salvo que `_preserve` diga lo contrario. */
const NO_HEREDA = ['page', 'otherSources', 'referenceSources', 'srd', 'srd52', 'basicRules', 'basicRules2024', 'reprintedAs', 'additionalSources'];

/**
 * Resuelve las copias de una lista. `clave` dice cómo se identifica el original (nombre y fuente, y para una
 * subclase también su clase). Un original que también es copia se resuelve antes.
 */
export function resolverCopias<T extends Crudo>(lista: T[], clave: (x: Record<string, unknown>) => string): T[] {
  const porClave = new Map(lista.map((x) => [clave(x), x] as const));
  const hechas = new Map<string, T>();
  const resolver = (x: T, camino: string[]): T => {
    const k = clave(x);
    const ya = hechas.get(k);
    if (ya) return ya;
    const copia = x._copy as (Record<string, unknown> & { _mod?: Record<string, Mod | Mod[]>; _preserve?: Record<string, boolean> }) | undefined;
    if (!copia) return x;
    const kOrig = clave({ ...x, ...copia });
    if (camino.includes(kOrig)) throw new Error(`Copia circular: ${[...camino, kOrig].join(' → ')}`);
    const crudo = porClave.get(kOrig);
    if (!crudo) throw new Error(`${k}: no encuentro el original ${kOrig}`);
    const orig = resolver(crudo, [...camino, k]);
    const base: Record<string, unknown> = { ...orig };
    for (const c of NO_HEREDA) if (!copia._preserve?.[c]) delete base[c];
    const { _copy: _omit, ...propio } = x;
    const out: Record<string, unknown> = { ...base, ...propio };
    for (const [campo, mods] of Object.entries(copia._mod ?? {})) {
      for (const m of ([] as Mod[]).concat(mods)) {
        if (campo === '*') {
          for (const c of Object.keys(out)) if (!['name', 'source', 'type'].includes(c)) out[c] = aplicarMod(out[c], m, c, k);
        } else out[campo] = aplicarMod(out[campo], typeof m === 'string' ? { mode: m } : m, campo, k);
      }
    }
    hechas.set(k, out as T);
    return out as T;
  };
  return lista.map((x) => resolver(x, []));
}
