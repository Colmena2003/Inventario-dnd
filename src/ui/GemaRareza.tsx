// La gema de rareza: color y, además, una forma distinta para cada rareza, para que no dependa solo del color
// (docs/hoja-de-ruta/BIBLIOTECA-Y-BOTIN.md §6.4): común círculo, poco común triángulo, raro rombo, muy raro pentágono,
// legendario estrella, artefacto sol.

import { COLOR_RAREZA } from '../domain/reglas';
import type { Rareza } from '../domain/tipos';

const FORMA: Record<Rareza, string> = {
  'común': 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16Z',
  'poco común': 'M12 3.5L20.5 19H3.5Z',
  'raro': 'M12 2.5L21 12L12 21.5L3 12Z',
  'muy raro': 'M12 2.8L20.8 9.2L17.4 19.6H6.6L3.2 9.2Z',
  'legendario': 'M12 2.2L14.6 8.9L21.6 9.3L16.2 13.8L18 20.8L12 16.9L6 20.8L7.8 13.8L2.4 9.3L9.4 8.9Z',
  'artefacto': 'M12 1.5L13.9 6.4L18.7 4.2L16.9 9.2L22 10.6L17.6 13.5L20.6 17.8L15.4 17.4L14.9 22.5L12 18.2L9.1 22.5L8.6 17.4L3.4 17.8L6.4 13.5L2 10.6L7.1 9.2L5.3 4.2L10.1 6.4Z',
};

export function GemaRareza({ rareza, size = 16, texto }: { rareza: Rareza; size?: number; texto?: boolean }) {
  const color = COLOR_RAREZA[rareza];
  return (
    <span className="gema-rareza" title={texto ? undefined : rareza}>
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d={FORMA[rareza]} fill={color} fillOpacity={0.85} stroke="#0b0907" strokeWidth={1.4} strokeLinejoin="round" />
        <path d={FORMA[rareza]} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={0.8} strokeLinejoin="round" transform="translate(12 12) scale(.62) translate(-12 -12)" />
      </svg>
      {texto ? <span style={{ color }}>{rareza}</span> : <span className="sr-only">{rareza}</span>}
    </span>
  );
}
