// Fichas privadas de enemigos del Máster. En una campaña compartida viven en su propia tabla de Supabase
// (supabase/12-enemigos.sql): fuera del estado compartido y de Realtime, y las políticas solo dejan leerlas y
// guardarlas al Máster, así que no llegan nunca al navegador de un jugador. En una campaña de este navegador se
// guardan en localStorage con las mismas reglas (versión incluida), para poder usarlas y probarlas sin nube.
import type { FichaEnemigo } from '../domain/enemigos';
import type { CampanaActiva } from './sesion';
import { sbDe } from './sincro';

export interface FilaEnemigo { id: string; version: number; ficha: FichaEnemigo }
export interface NombreEnemigo { id: string; nombre: string }

const CONFLICTO = 'No se pudo guardar. Vuelve a abrir la ficha para comprobar la versión y tus permisos.';

// ——— En este navegador ———
const clave = (id: string) => `cofre-enemigos:${id}`;
function leerLocal(campana: string): Record<string, FilaEnemigo> {
  try { return JSON.parse(localStorage.getItem(clave(campana)) ?? '{}') as Record<string, FilaEnemigo>; } catch { return {}; }
}
function escribirLocal(campana: string, filas: Record<string, FilaEnemigo>) {
  try { localStorage.setItem(clave(campana), JSON.stringify(filas)); }
  catch { throw new Error('No cabe en el almacenamiento del navegador. Prueba con un retrato más pequeño.'); }
}
const porNombre = (a: NombreEnemigo, b: NombreEnemigo) => a.nombre.localeCompare(b.nombre, 'es') || a.id.localeCompare(b.id);

export async function listarEnemigos(c: CampanaActiva): Promise<NombreEnemigo[]> {
  if (c.local) return Object.values(leerLocal(c.id)).map((f) => ({ id: f.id, nombre: f.ficha.nombre })).sort(porNombre);
  const lista: NombreEnemigo[] = [];
  const porPagina = 100;
  for (let inicio = 0; ; inicio += porPagina) {
    const { data, error } = await sbDe(c.id).from('enemigos').select('id,nombre').eq('party_id', c.id)
      .order('nombre').order('id').range(inicio, inicio + porPagina - 1);
    if (error) throw error;
    lista.push(...data);
    if (data.length < porPagina) return lista;
  }
}

export async function leerEnemigo(c: CampanaActiva, id: string): Promise<FilaEnemigo> {
  if (c.local) {
    const f = leerLocal(c.id)[id];
    if (!f) throw new Error('Ficha no disponible.');
    return f;
  }
  const { data, error } = await sbDe(c.id).from('enemigos').select('id,version,ficha').eq('party_id', c.id).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Ficha no disponible.');
  return data;
}

/** Sin `version`, la crea; con ella, la actualiza solo si nadie la ha cambiado desde que se leyó. */
export async function guardarEnemigo(c: CampanaActiva, id: string, ficha: FichaEnemigo, version?: number) {
  if (c.local) {
    const filas = leerLocal(c.id);
    const antes = filas[id];
    if (version === undefined ? antes : antes?.version !== version) throw new Error(CONFLICTO);
    escribirLocal(c.id, { ...filas, [id]: { id, version: (version ?? 0) + 1, ficha } });
    return;
  }
  const tabla = sbDe(c.id).from('enemigos');
  const consulta = version === undefined
    ? tabla.insert({ party_id: c.id, id, ficha })
    : tabla.update({ ficha, version: version + 1 }).eq('party_id', c.id).eq('id', id).eq('version', version);
  const { data, error } = await consulta.select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error(CONFLICTO);
}
