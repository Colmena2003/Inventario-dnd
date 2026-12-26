// Un cofre tal como se ve: la imagen que le ha puesto el Máster (a él o a su categoría) o, sin ella, el dibujo de siempre.
// Sin imagen de abierto, la misma con la luz del botín por encima.
import type { CSSProperties } from 'react';
import type { vistaCofre } from '../domain/cofres';
import { DibujoCofre } from './DibujoCofre';
import { Imagen } from './Imagen';

export function ImagenCofre({ v, abierto, luz, size = 96, className = '', titulo }: {
  v: Pick<ReturnType<typeof vistaCofre>, 'tier' | 'romano' | 'color' | 'imagen' | 'imagenAbierta'>;
  abierto?: boolean; luz?: string; size?: number; className?: string; titulo?: string;
}) {
  const dibujo = <DibujoCofre tier={v.tier} color={v.color} sinNumeral={!v.romano} abierto={abierto} luz={luz} size={size} className={className} titulo={titulo} />;
  const src = abierto ? v.imagenAbierta ?? v.imagen : v.imagen;
  if (!src) return dibujo;
  return (
    <span className={`dibujo-cofre imagen-cofre ${abierto ? 'abierto' : ''} ${className}`} style={{ width: size, height: size, '--luz': luz ?? '#ffd98a' } as CSSProperties}>
      <Imagen src={src} alt={titulo ?? ''} draggable={false} siFalla={dibujo} />
    </span>
  );
}
