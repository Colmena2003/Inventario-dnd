// Iconos propios de las condiciones de D&D, del agotamiento y de los estados (Concentración…), hechos con IA y
// cortados por scripts/iconos/cortar.ts. Se cargan solos todos los de src/assets/condiciones: el archivo se llama
// como la condición, en minúsculas y sin tildes (concentracion.webp). Fondo transparente: el brillo se funde con
// la etiqueta.

import { condicionDe, type IdCondicion } from '../domain/condiciones';

const IMAGEN: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/condiciones/*.webp', { eager: true, import: 'default' }))
    .map(([ruta, url]) => [ruta.replace(/^.*\/|\.webp$/g, ''), url]),
);

/** «Concentración» → «concentracion», como se llaman los archivos. */
const clave = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** El icono de una condición o estado por su nombre («Cegado», «Agotamiento», «Concentración»…), o null si no tiene. */
export function imagenCondicion(nombre: string): string | null {
  const id = /^agotamiento/i.test(nombre.trim()) ? 'agotamiento' : condicionDe(nombre) ?? clave(nombre);
  return deId(id);
}

/** Los iconos de las condiciones son siempre los propios (no los de BG3: lo pidió la usuaria). */
const deId = (id: string): string | null => IMAGEN[id] ?? null;

export function IconoCondicion({ id, tam = 20, className = '' }: { id: IdCondicion | 'agotamiento'; tam?: number; className?: string }) {
  return <img src={deId(id) ?? ''} alt="" width={tam} height={tam} className={`ic-cond ${className}`} draggable={false} />;
}
