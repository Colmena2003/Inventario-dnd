// Campaña de prueba para las mediciones: la misma para 1, 3 y 5 jugadoras (mismo mapa, recursos y guion).
// Cinco personajes con nombre de princesa, una escena ligera («Claro», solo cuadrícula) y una cargada («Mazmorra»:
// mapa grande, 60 muros, 8 luces, oscuridad con visión, niebla y 20 criaturas).

import { campanaPrincesas } from '../princesas';
import { exportarCampana } from '../../src/domain/copia';
import type { Estado } from '../../src/domain/tipos';

export const NOMBRES = ['Blancanieves', 'Cenicienta', 'Aurora', 'Ariel', 'Bella'];
export const MAPA_URL = 'http://mapas.test/mazmorra.png';
export const MAPA = { ancho: 2800, alto: 2100, px: 70 };

export function campanaMedir(nombre: string): Estado {
  const e = campanaPrincesas() as Estado & Record<string, unknown>;
  const base = e.personajes[0];
  const extra = NOMBRES.slice(e.personajes.length).map((n, i) => ({ ...base, id: `pj-extra-${i}`, nombre: n }));
  e.personajes = [...e.personajes, ...extra].slice(0, 5).map((p, i) => ({ ...p, nombre: NOMBRES[i] }));
  e.party = { ...e.party, nombre };
  e.documentos = [...(e.documentos ?? []), { id: 'mapa-mazmorra', titulo: 'Mazmorra', texto: '', compartido: 'todos', imagenUrl: MAPA_URL,
    recurso: { tipo: 'mapa', ancho: MAPA.ancho, alto: MAPA.alto, pxCasilla: MAPA.px }, creado: 1, actualizado: 1 }] as Estado['documentos'];
  const muros = Array.from({ length: 60 }, (_, i) => {
    const x = 4 + (i % 10) * 3.5, y = 3 + Math.floor(i / 10) * 4.5;
    return { id: `m${i}`, p: [x, y, x + (i % 2 ? 0 : 2), y + (i % 2 ? 2 : 0)] as [number, number, number, number] };
  });
  const luces = Array.from({ length: 8 }, (_, i) => ({ id: `l${i}`, x: 5 + i * 4.5, y: 6 + (i % 3) * 8, brillante: 20, tenue: 40 }));
  e.escenas = [
    { id: 'esc-claro', nombre: 'Claro', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 },
    { id: 'esc-mazmorra', nombre: 'Mazmorra', visible: true, mapaId: 'mapa-mazmorra', muros, luces,
      vision: { ambiente: 'oscuridad', compartida: true }, niebla: { trazos: [{ f: 'rect', x: 30, y: 20, ancho: 10, alto: 10 }] }, creada: 1, actualizada: 1 },
  ] as unknown as Estado['escenas'];
  (e as Record<string, unknown>).mesa = { activa: 'esc-claro' };
  const lobos = Array.from({ length: 20 }, (_, i) => ({ id: `lobo-m${i}`, criaturaId: 'c-lobo', nombre: `Lobo ${i + 3}`, numero: i + 3, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 }));
  e.instancias = [...(e.instancias ?? []), ...lobos] as Estado['instancias'];
  const f = (id: string, escenaId: string, actorId: string, x: number, y: number) => ({ id, escenaId, actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [
    ...e.personajes.map((p, i) => f(`f-claro-${i}`, 'esc-claro', p.id, 4 + i * 2, 6)),
    ...e.personajes.map((p, i) => f(`f-maz-${i}`, 'esc-mazmorra', p.id, 6 + i * 2, 8)),
    ...lobos.map((l, i) => f(`f-lobo-${i}`, 'esc-mazmorra', l.id, 10 + (i % 10) * 2.5, 18 + Math.floor(i / 10) * 3)),
  ] as unknown as Estado['fichas'];
  return e;
}

export const copiaMedir = (nombre: string) => exportarCampana(campanaMedir(nombre));

if (process.argv.includes('--medir')) process.stdout.write(copiaMedir(process.argv[process.argv.indexOf('--medir') + 1] ?? 'Prueba Mulán'));
