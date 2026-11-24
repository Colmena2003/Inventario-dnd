import type { FichaEnemigo } from '../domain/enemigos';
import { sbDe } from './sincro';

export interface FilaEnemigo { id: string; version: number; ficha: FichaEnemigo }
export interface NombreEnemigo { id: string; nombre: string }

export async function listarEnemigos(codigo: string): Promise<NombreEnemigo[]> {
  const lista: NombreEnemigo[] = [];
  const porPagina = 100;
  for (let inicio = 0; ; inicio += porPagina) {
    const { data, error } = await sbDe(codigo).from('enemigos').select('id,nombre').eq('party_id', codigo)
      .order('nombre').order('id').range(inicio, inicio + porPagina - 1);
    if (error) throw error;
    lista.push(...data);
    if (data.length < porPagina) return lista;
  }
}

export async function leerEnemigo(codigo: string, id: string): Promise<FilaEnemigo> {
  const { data, error } = await sbDe(codigo).from('enemigos').select('id,version,ficha').eq('party_id', codigo).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Ficha no disponible.');
  return data;
}

export async function guardarEnemigo(codigo: string, id: string, ficha: FichaEnemigo, version?: number) {
  const tabla = sbDe(codigo).from('enemigos');
  const consulta = version === undefined
    ? tabla.insert({ party_id: codigo, id, ficha })
    : tabla.update({ ficha, version: version + 1 }).eq('party_id', codigo).eq('id', id).eq('version', version);
  const { data, error } = await consulta.select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('No se pudo guardar. Vuelve a abrir la ficha para comprobar la versión y tus permisos.');
}
