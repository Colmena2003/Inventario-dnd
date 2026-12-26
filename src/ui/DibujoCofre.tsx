// El dibujo de un cofre de botín (domain/cofres.ts): una silueta por tier, que es lo que dice cuánto promete (decisión
// D3), y el tinte libre del Máster en la madera, la piedra o el metal. El numeral romano grabado en la placa lo repite
// para quien no distingue bien las formas. Abierto, la tapa se levanta y por dentro sale la luz de la mejor rareza.
// Para pintar un cofre de la partida, ImagenCofre.tsx: el Máster puede haberle puesto su propia imagen.
import type { CSSProperties } from 'react';
import { tierDe, type TierCofre } from '../domain/cofres';

const HIERRO = '#2f2c29';
const PLATA = '#d9dfe4';
const ORO = '#e6c37a';

/** Un color más oscuro o más claro (−1 a 1). */
function tono(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/** La tapa (cerrada), por tier: desde la bisagra (y = 50) hacia arriba. */
function Tapa({ tier, c }: { tier: TierCofre; c: string }) {
  const claro = tono(c, 0.18);
  const oscuro = tono(c, -0.35);
  switch (tier) {
    case 1:
      return (
        <g>
          <path d="M12 50 L16 32 H104 L108 50 Z" fill={claro} stroke={oscuro} strokeWidth="1.5" />
          {[34, 56, 78].map((x) => <path key={x} d={`M${x} 32 L${x - 1} 50`} stroke={oscuro} strokeWidth="1.2" opacity=".7" />)}
          <path d="M14 41 H106" stroke={oscuro} strokeWidth=".8" opacity=".4" />
        </g>
      );
    case 2:
      return (
        <g>
          <path d="M12 50 V36 Q12 22 60 20 Q108 22 108 36 V50 Z" fill={claro} stroke={oscuro} strokeWidth="1.5" />
          {[28, 92].map((x) => <path key={x} d={`M${x - 4} 50 V26 Q${x} 22 ${x + 4} 26 V50 Z`} fill={HIERRO} />)}
          {[28, 92].map((x) => <circle key={x} cx={x} cy={44} r="1.6" fill="#77716a" />)}
        </g>
      );
    case 3:
      return (
        <g>
          <path d="M12 50 V36 Q12 22 60 20 Q108 22 108 36 V50 Z" fill={claro} stroke={oscuro} strokeWidth="1.5" />
          <path d="M12 46 H108" stroke={PLATA} strokeWidth="3" />
          <path d="M12 50 V38 Q12 31 20 28 L24 36 Q18 38 18 44 V50 Z" fill={PLATA} />
          <path d="M108 50 V38 Q108 31 100 28 L96 36 Q102 38 102 44 V50 Z" fill={PLATA} />
          <path d="M40 24 Q60 18 80 24" stroke={PLATA} strokeWidth="1.4" fill="none" opacity=".8" />
        </g>
      );
    case 4:
      return (
        <g>
          <path d="M12 50 V38 Q12 10 60 8 Q108 10 108 38 V50 Z" fill={claro} stroke={oscuro} strokeWidth="1.5" />
          <path d="M12 46 H108 M20 30 Q60 4 100 30" stroke={ORO} strokeWidth="2.4" fill="none" />
          <circle cx="60" cy="20" r="4" fill="#b8324a" stroke={ORO} strokeWidth="1.4" />
          <circle cx="36" cy="30" r="2.6" fill="#3a6fb8" stroke={ORO} strokeWidth="1" />
          <circle cx="84" cy="30" r="2.6" fill="#3a6fb8" stroke={ORO} strokeWidth="1" />
        </g>
      );
    case 5:
      return (
        <g>
          <path d="M10 50 L16 30 L40 20 H80 L104 30 L110 50 Z" fill={claro} stroke={oscuro} strokeWidth="1.5" />
          <path d="M16 30 L40 20 L44 50 M104 30 L80 20 L76 50" stroke={oscuro} strokeWidth="1" fill="none" opacity=".6" />
          <path d="M52 30 l4 -5 l4 5 l4 -5 l4 5 M50 38 h20" stroke="#9fd0ff" strokeWidth="1.4" fill="none" className="dc-runa" />
        </g>
      );
  }
}

/** El cuerpo, por tier: de la bisagra (y = 50) al suelo (y = 92). */
function Cuerpo({ tier, c, romano }: { tier: TierCofre; c: string; romano?: string }) {
  const oscuro = tono(c, -0.35);
  const sombra = tono(c, -0.12);
  const placa = tier === 4 ? ORO : tier === 3 ? PLATA : tier === 5 ? '#2a2433' : tier === 2 ? '#4a4540' : tono(c, -0.5);
  const tinta = tier === 3 || tier === 4 ? '#2a2117' : '#e8dcc0';
  return (
    <g>
      {tier === 4 && [18, 94].map((x) => <path key={x} d={`M${x} 89 q4 8 8 0`} fill={ORO} />)}
      <rect x={tier === 5 ? 10 : 12} y="50" width={tier === 5 ? 100 : 96} height="40" rx={tier === 1 ? 1 : 3} fill={sombra} stroke={oscuro} strokeWidth="1.5" />
      {tier === 1 && (
        <>
          {[30, 48, 66, 84].map((x) => <path key={x} d={`M${x} 51 V89`} stroke={oscuro} strokeWidth="1.2" opacity=".6" />)}
          <path d="M12 66 Q60 72 108 66" stroke="#b08a52" strokeWidth="2.4" fill="none" />
          <path d="M12 68 Q60 74 108 68" stroke="#7a5a2e" strokeWidth=".8" fill="none" />
        </>
      )}
      {tier === 2 && [28, 92].map((x) => <rect key={x} x={x - 4} y="50" width="8" height="40" fill={HIERRO} />)}
      {tier === 3 && (
        <>
          <path d="M12 56 H108" stroke={PLATA} strokeWidth="2" />
          <path d="M12 90 V80 L22 90 Z M108 90 V80 L98 90 Z" fill={PLATA} />
        </>
      )}
      {tier === 4 && <path d="M12 56 H108 M12 86 H108" stroke={ORO} strokeWidth="2.2" />}
      {tier === 5 && (
        <>
          <path d="M10 70 H110 M40 50 V90 M80 50 V90" stroke={oscuro} strokeWidth="1" opacity=".6" />
          <path d="M14 54 L106 86 M106 54 L14 86" stroke="#4a4550" strokeWidth="3" strokeDasharray="5 3" opacity=".9" />
          <path d="M22 80 l3 -6 l3 6 M92 60 h6 l-3 6" stroke="#9fd0ff" strokeWidth="1.2" fill="none" className="dc-runa" />
        </>
      )}
      {/* La cerradura (o el lazo, en el arcón) */}
      {tier === 1
        ? <circle cx="60" cy="56" r="3" fill="none" stroke="#b08a52" strokeWidth="2" />
        : tier === 3
          ? <path d="M52 50 H68 V60 Q68 68 60 71 Q52 68 52 60 Z" fill={PLATA} stroke="#8d969c" strokeWidth=".8" />
          : <rect x="54" y="50" width="12" height="12" rx="2" fill={tier === 4 ? ORO : tier === 5 ? '#4a4550' : '#77716a'} />}
      {tier !== 1 && <path d="M60 54 v4" stroke="#1a1612" strokeWidth="1.8" strokeLinecap="round" />}
      {/* La placa con el numeral grabado */}
      {romano && <rect x="49" y="77" width="22" height="10" rx="1.5" fill={placa} opacity=".95" />}
      {romano && <text x="60" y="85" textAnchor="middle" fontSize="8" fontFamily="Cinzel, serif" fill={tinta}>{romano}</text>}
    </g>
  );
}

export function DibujoCofre({ tier, color, abierto, luz, size = 96, className = '', titulo, sinNumeral }: {
  tier: TierCofre;
  color?: string;
  abierto?: boolean;
  /** El color de la luz que sale de dentro (la mejor rareza); sin él, luz cálida. */
  luz?: string;
  size?: number;
  className?: string;
  /** Texto para lectores de pantalla; sin él, el dibujo es decorativo. */
  titulo?: string;
  /** Una categoría del Máster usa el dibujo, pero no es de ese tier. */
  sinNumeral?: boolean;
}) {
  const t = tierDe(tier);
  const c = color ?? t.color;
  return (
    <svg viewBox="0 0 120 100" width={size} height={Math.round(size * (100 / 120))} className={`dibujo-cofre t${t.n} ${abierto ? 'abierto' : ''} ${className}`}
      style={{ '--luz': luz ?? '#ffd98a' } as CSSProperties} role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true}>
      <ellipse cx="60" cy="93" rx="52" ry="5" fill="#000" opacity=".35" />
      {/* Por dentro: oscuro, con la luz del botín */}
      <g className="dc-dentro">
        <path d="M14 50 L20 40 H100 L106 50 Z" fill="#120d08" />
        <ellipse cx="60" cy="47" rx="36" ry="5" fill="var(--luz)" className="dc-brillo" />
      </g>
      <Cuerpo tier={t.n} c={c} romano={sinNumeral ? undefined : t.romano} />
      <g className="dc-tapa">
        <Tapa tier={t.n} c={c} />
      </g>
      {/* La rendija por la que se escapa la luz antes de abrirse */}
      <path d="M14 50 H106" stroke="var(--luz)" strokeWidth="2" className="dc-rendija" />
    </svg>
  );
}
