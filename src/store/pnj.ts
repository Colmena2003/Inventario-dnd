// PNJ del Máster (domain/pnj.ts). En una campaña compartida viven en su propia tabla de Supabase
// (supabase/13-pnj.sql): fuera del estado compartido y de Realtime, y las políticas solo dejan leerlas y
// guardarlas al Máster, así que no llegan nunca al navegador de un jugador. En una campaña de este navegador se
// guardan en localStorage con las mismas reglas (versión incluida), para poder usarlas y probarlas sin nube.
import { retratoDe, tokenDe, type FichaPnj } from '../domain/pnj';
import type { Personaje } from '../domain/tipos';
import type { CampanaActiva } from './sesion';
import { sbDe } from './sincro';

export interface FilaPnj { id: string; version: number; ficha: FichaPnj }
/** Lo que sale en la lista: sin la ficha entera (la del creador pesa, con su retrato y su equipo). */
export interface NombrePnj {
  id: string; nombre: string; raza?: string; clases?: Personaje['clases']; imagenUrl?: string;
  /** Para la carta de quien no tiene retrato. */
  tokenUrl?: string;
  /** Lo del registro (C-5), para la carta y los filtros. */
  cargo?: string; region?: string; faccion?: string;
}

const CONFLICTO = 'No se pudo guardar. Vuelve a abrir la ficha para comprobar la versión y tus permisos.';

// ——— En este navegador ———
const clave = (id: string) => `cofre-pnj:${id}`;
function leerLocal(campana: string): Record<string, FilaPnj> {
  try { return JSON.parse(localStorage.getItem(clave(campana)) ?? '{}') as Record<string, FilaPnj>; } catch { return {}; }
}
function escribirLocal(campana: string, filas: Record<string, FilaPnj>) {
  try { localStorage.setItem(clave(campana), JSON.stringify(filas)); }
  catch { throw new Error('No cabe en el almacenamiento del navegador. Prueba con un retrato más pequeño.'); }
}
/** Lo que sale en la lista de una ficha, sin campos vacíos. */
function nombreDe(id: string, f: FichaPnj): NombrePnj {
  const p = f.via === 'simple' ? undefined : f.personaje;
  const r: NombrePnj = { id, nombre: f.nombre, raza: p?.raza, clases: p?.clases, imagenUrl: retratoDe(f), tokenUrl: retratoDe(f) ? undefined : tokenDe(f), cargo: f.datos?.cargo, region: f.datos?.region, faccion: f.datos?.faccion };
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined && v !== null)) as unknown as NombrePnj;
}
const porNombre = (a: NombrePnj, b: NombrePnj) => a.nombre.localeCompare(b.nombre, 'es') || a.id.localeCompare(b.id);

export async function listarPnj(c: CampanaActiva): Promise<NombrePnj[]> {
  if (c.local) {
    return Object.values(leerLocal(c.id)).map(({ id, ficha }) => nombreDe(id, ficha)).sort(porNombre);
  }
  const lista: NombrePnj[] = [];
  const porPagina = 100;
  for (let inicio = 0; ; inicio += porPagina) {
    const { data, error } = await sbDe(c.id).from('pnj')
      .select('id,nombre,raza:ficha->personaje->>raza,clases:ficha->personaje->clases,imagenUrl:ficha->personaje->>imagenUrl,retrato:ficha->>imagenUrl,tokenUrl:ficha->personaje->>tokenUrl,cargo:ficha->datos->>cargo,region:ficha->datos->>region,faccion:ficha->datos->>faccion').eq('party_id', c.id)
      .order('nombre').order('id').range(inicio, inicio + porPagina - 1);
    if (error) throw error;
    for (const { retrato, ...x } of data as (NombrePnj & { retrato?: string | null })[]) {
      lista.push(Object.fromEntries(Object.entries({ ...x, imagenUrl: x.imagenUrl ?? retrato }).filter(([, v]) => v !== undefined && v !== null)) as unknown as NombrePnj);
    }
    if (data.length < porPagina) return lista;
  }
}

export async function leerPnj(c: CampanaActiva, id: string): Promise<FilaPnj> {
  if (c.local) {
    const f = leerLocal(c.id)[id];
    if (!f) throw new Error('Ficha no disponible.');
    return f;
  }
  const { data, error } = await sbDe(c.id).from('pnj').select('id,version,ficha').eq('party_id', c.id).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Ficha no disponible.');
  return data;
}

/** Sin `version`, la crea; con ella, la actualiza solo si nadie la ha cambiado desde que se leyó. */
export async function guardarPnj(c: CampanaActiva, id: string, ficha: FichaPnj, version?: number) {
  if (c.local) {
    const filas = leerLocal(c.id);
    const antes = filas[id];
    if (version === undefined ? antes : antes?.version !== version) throw new Error(CONFLICTO);
    escribirLocal(c.id, { ...filas, [id]: { id, version: (version ?? 0) + 1, ficha } });
    return;
  }
  const tabla = sbDe(c.id).from('pnj');
  const consulta = version === undefined
    ? tabla.insert({ party_id: c.id, id, ficha })
    : tabla.update({ ficha, version: version + 1 }).eq('party_id', c.id).eq('id', id).eq('version', version);
  const { data, error } = await consulta.select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error(CONFLICTO);
}

export async function borrarPnj(c: CampanaActiva, id: string) {
  if (c.local) {
    const { [id]: _fuera, ...resto } = leerLocal(c.id);
    escribirLocal(c.id, resto);
    return;
  }
  const { error } = await sbDe(c.id).from('pnj').delete().eq('party_id', c.id).eq('id', id);
  if (error) throw error;
}
