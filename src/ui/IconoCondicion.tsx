// Iconos propios de las condiciones de D&D y del agotamiento (hechos con IA y cortados por
// scripts/iconos/cortar-condiciones.ts). Fondo transparente: el brillo se funde con la etiqueta.

import type { IdCondicion } from '../domain/condiciones';
import agarrado from '../assets/condiciones/agarrado.webp';
import agotamiento from '../assets/condiciones/agotamiento.webp';
import apresado from '../assets/condiciones/apresado.webp';
import asustado from '../assets/condiciones/asustado.webp';
import aturdido from '../assets/condiciones/aturdido.webp';
import cegado from '../assets/condiciones/cegado.webp';
import derribado from '../assets/condiciones/derribado.webp';
import ensordecido from '../assets/condiciones/ensordecido.webp';
import envenenado from '../assets/condiciones/envenenado.webp';
import hechizado from '../assets/condiciones/hechizado.webp';
import incapacitado from '../assets/condiciones/incapacitado.webp';
import inconsciente from '../assets/condiciones/inconsciente.webp';
import invisible from '../assets/condiciones/invisible.webp';
import paralizado from '../assets/condiciones/paralizado.webp';
import petrificado from '../assets/condiciones/petrificado.webp';

const IMAGEN: Record<IdCondicion | 'agotamiento', string> = {
  agarrado, agotamiento, apresado, asustado, aturdido, cegado, derribado, ensordecido, envenenado,
  hechizado, incapacitado, inconsciente, invisible, paralizado, petrificado,
};

export function IconoCondicion({ id, tam = 20, className = '' }: { id: IdCondicion | 'agotamiento'; tam?: number; className?: string }) {
  return <img src={IMAGEN[id]} alt="" width={tam} height={tam} className={`ic-cond ${className}`} draggable={false} />;
}
