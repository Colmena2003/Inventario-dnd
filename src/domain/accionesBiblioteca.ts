// Las acciones con las que el Máster ordena la biblioteca (bibliotecaMaster.ts), enchufadas en acciones.ts como las
// de las tiendas. Solo el Máster: los jugadores siguen viendo la biblioteca y recuperando objetos como hasta ahora.
//   · bib-crear: fichas nuevas sin objeto (fila nueva de la tabla, copias, variantes +1/+2/+3). Nacen secretas (soloDm):
//     la party no las ve hasta que alguien recibe el objeto a la vista o el Máster las enseña;
//   · bib-editar: el mismo cambio a varias fichas (rareza, categoría, valor, peso, carpeta, etiquetas…). Solo cambia la
//     ficha: los objetos que ya tiene la party no se tocan (decisión D4 de BIBLIOTECA-Y-BOTIN.md);
//   · bib-olvidar: quitar varias fichas; las que alguien lleva encima se quedan.

import { ErrorAccion } from './acciones';
import { objetosDeFicha } from './biblioteca';
import { conCategoria, ETIQUETAS_MAX, normCarpeta, normEtiqueta, type OrganizacionFicha } from './bibliotecaMaster';
import { CATEGORIAS, RAREZAS } from './reglas';
import type { Rol } from './roles';
import { DESHACIBLES_BIBLIOTECA, TIPOS_BIBLIOTECA, type NombreAccionBiblioteca } from './tiposBiblioteca';
import type { Categoria, DatosFicha, Estado, FichaObjeto, Rareza } from './tipos';

/** Cuántas fichas se tocan como mucho en una acción. */
export const FICHAS_POR_ACCION = 500;
export const NOMBRE_MAX = 120;

export interface CambiosFichas {
  nombre?: string;
  rareza?: Rareza;
  categoria?: Categoria;
  valorPo?: number;
  pesoKg?: number;
  requiereSintonizacion?: boolean;
  /** Secreta para la party (solo si nadie lleva el objeto: si no, manda lo que se ve de sus objetos). */
  soloDm?: boolean;
  /** null: sacarla de su carpeta. */
  carpeta?: string | null;
  ponerEtiquetas?: string[];
  quitarEtiquetas?: string[];
}

export type CuerpoAccionBiblioteca =
  /** Nacen secretas (solo el Máster), salvo con `aLaVista` (las que pone a la venta en una tienda, 2026-12-12). */
  | { tipo: 'bib-crear'; fichas: { id: string; datos: DatosFicha & OrganizacionFicha; aLaVista?: boolean }[] }
  | { tipo: 'bib-editar'; fichaIds: string[]; cambios: CambiosFichas }
  | { tipo: 'bib-olvidar'; fichaIds: string[] };

export type TipoAccionBiblioteca = CuerpoAccionBiblioteca['tipo'];
const mismosTipos: [TipoAccionBiblioteca] extends [NombreAccionBiblioteca] ? ([NombreAccionBiblioteca] extends [TipoAccionBiblioteca] ? true : never) : never = true;
void mismosTipos;
export { DESHACIBLES_BIBLIOTECA, TIPOS_BIBLIOTECA };

export function esAccionBiblioteca<A extends { tipo: string }>(a: A): a is Extract<A, CuerpoAccionBiblioteca> {
  return TIPOS_BIBLIOTECA.has(a.tipo);
}

/** Por qué este rol no puede hacer la acción (null si puede). */
export function motivoAccionBiblioteca(_e: Estado, _a: CuerpoAccionBiblioteca, rol: Rol): string | null {
  return rol.tipo === 'dm' ? null : 'La biblioteca la ordena el Máster';
}

const numeroValido = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;

function motivoDatos(d: Partial<DatosFicha>): string | null {
  if (d.nombre !== undefined && (!d.nombre.trim() || d.nombre.length > NOMBRE_MAX)) return 'Ponle un nombre (hasta 120 letras)';
  if (d.rareza !== undefined && !RAREZAS.includes(d.rareza)) return 'Esa rareza no existe';
  if (d.categoria !== undefined && !CATEGORIAS.includes(d.categoria)) return 'Esa categoría no existe';
  if (d.valorPo !== undefined && !numeroValido(d.valorPo)) return 'El valor tiene que ser 0 o más';
  if (d.pesoKg !== undefined && !numeroValido(d.pesoKg)) return 'El peso tiene que ser 0 o más';
  return null;
}

/** Etiquetas limpias, sin repetir y como mucho ETIQUETAS_MAX. */
function etiquetasLimpias(l: string[]): string[] | undefined {
  const r = [...new Set(l.map(normEtiqueta).filter((x): x is string => !!x))].slice(0, ETIQUETAS_MAX);
  return r.length ? r : undefined;
}

/** Pone o quita un campo opcional (sin dejar `undefined` dentro). */
function poner<T extends object, K extends string>(o: T, k: K, v: unknown): T {
  const r = { ...o } as Record<string, unknown>;
  if (v === undefined) delete r[k]; else r[k] = v;
  return r as T;
}

export function reducirBiblioteca(e: Estado, a: CuerpoAccionBiblioteca & { id: string; fecha: number; quien: { actor: string; rol: Rol | null } }): Estado {
  const lista = e.biblioteca ?? [];
  switch (a.tipo) {
    case 'bib-crear': {
      if (!a.fichas.length) return e;
      if (a.fichas.length > FICHAS_POR_ACCION) throw new ErrorAccion(`Como mucho ${FICHAS_POR_ACCION} a la vez`);
      const ids = new Set(lista.map((f) => f.id));
      const nuevas: FichaObjeto[] = a.fichas.map(({ id, datos, aLaVista }) => {
        if (!id || ids.has(id)) throw new ErrorAccion('Esa ficha ya existe');
        ids.add(id);
        const motivo = motivoDatos({ ...datos, nombre: datos.nombre ?? '' });
        if (motivo) throw new ErrorAccion(motivo);
        let f: FichaObjeto = { ...structuredClone(datos), nombre: datos.nombre.trim(), id, creada: a.fecha, actualizada: a.fecha, creadaPor: a.quien.actor, ...(aLaVista ? {} : { soloDm: true as const }) };
        f = poner(f, 'carpeta', normCarpeta(datos.carpeta));
        f = poner(f, 'etiquetas', etiquetasLimpias(datos.etiquetas ?? []));
        return f;
      });
      return { ...e, biblioteca: [...lista, ...nuevas] };
    }
    case 'bib-editar': {
      const c = a.cambios;
      if (a.fichaIds.length > FICHAS_POR_ACCION) throw new ErrorAccion(`Como mucho ${FICHAS_POR_ACCION} a la vez`);
      if (c.nombre !== undefined && a.fichaIds.length !== 1) throw new ErrorAccion('El nombre se cambia de uno en uno');
      const motivo = motivoDatos(c);
      if (motivo) throw new ErrorAccion(motivo);
      const cuales = new Set(a.fichaIds);
      let cambia = false;
      const biblioteca = lista.map((f) => {
        if (!cuales.has(f.id)) return f;
        let x: FichaObjeto = { ...f };
        if (c.nombre !== undefined) x.nombre = c.nombre.trim();
        if (c.rareza !== undefined) x.rareza = c.rareza;
        if (c.categoria !== undefined) x = conCategoria(x, c.categoria);
        if (c.valorPo !== undefined) x.valorPo = c.valorPo;
        if (c.pesoKg !== undefined) x.pesoKg = c.pesoKg;
        if (c.requiereSintonizacion !== undefined) x = poner(x, 'requiereSintonizacion', c.requiereSintonizacion || undefined);
        if (c.carpeta !== undefined) x = poner(x, 'carpeta', normCarpeta(c.carpeta));
        if (c.soloDm !== undefined && !objetosDeFicha(e, f.id).length) x = poner(x, 'soloDm', c.soloDm || undefined);
        if (c.ponerEtiquetas?.length || c.quitarEtiquetas?.length) {
          const quitar = new Set((c.quitarEtiquetas ?? []).map(normEtiqueta));
          x = poner(x, 'etiquetas', etiquetasLimpias([...(x.etiquetas ?? []).filter((t) => !quitar.has(t)), ...(c.ponerEtiquetas ?? [])]));
        }
        if (JSON.stringify(x) === JSON.stringify(f)) return f;
        cambia = true;
        return { ...x, actualizada: a.fecha };
      });
      return cambia ? { ...e, biblioteca } : e;
    }
    case 'bib-olvidar': {
      const cuales = new Set(a.fichaIds.filter((id) => !objetosDeFicha(e, id).length));
      if (!cuales.size) {
        if (a.fichaIds.length) throw new ErrorAccion(a.fichaIds.length === 1 ? 'Alguien de la party todavía lo tiene' : 'Alguien de la party todavía los tiene');
        return e;
      }
      return { ...e, biblioteca: lista.filter((f) => !cuales.has(f.id)) };
    }
  }
}
