// Animación de crítico o pifia en medio de la pantalla: la ve toda la mesa cuando los dados de una tirada de d20 se
// paran con un 20 natural (o lo que diga el arma) o con un 1. Un sello de d20 que cae girando y suelta chispas de oro,
// o que se parte en dos y se desmorona. No recibe clics y se va sola; se apaga en Ajustes (preferencias.ts).

import { useEffect, useMemo, type CSSProperties } from 'react';

export interface Celebracion {
  id: string;
  tipo: 'exito' | 'pifia';
  /** Quién tira y con qué: «Nerys · Arcoiris». */
  nombre: string;
  motivo?: string;
  /** El número natural del d20 que cuenta. */
  natural: number;
}

const DURACION = { exito: 2900, pifia: 2700 };

/** Un d20 visto de frente: el hexágono, su cara central y las aristas que van a las caras de alrededor. */
function SelloD20() {
  return (
    <svg viewBox="0 0 200 200" className="critico-d20" aria-hidden="true">
      <polygon className="cara" points="100,14 174,57 174,143 100,186 26,143 26,57" />
      <polygon className="centro" points="100,50 148,134 52,134" />
      <path className="arista" d="M100 14 100 50 M26 57 100 50 174 57 M26 57 52 134 26 143 M174 57 148 134 174 143 M52 134 100 186 148 134" />
    </svg>
  );
}

export function AnimacionCritico({ c, onFin }: { c: Celebracion; onFin: () => void }) {
  useEffect(() => {
    const x = setTimeout(onFin, DURACION[c.tipo]);
    return () => clearTimeout(x);
  }, [c.id, c.tipo, onFin]);
  // Las chispas (o las esquirlas de la pifia) salen en abanico, cada una con su ángulo, su distancia y su retraso
  const chispas = useMemo(() => Array.from({ length: 22 }, (_, i) => ({
    '--a': `${(i * 360) / 22 + Math.random() * 12}deg`,
    '--d': `${18 + Math.random() * 22}vmin`,
    '--r': `${Math.random() * 0.25}s`,
    '--s': `${0.6 + Math.random() * 0.8}`,
  }) as CSSProperties), [c.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const exito = c.tipo === 'exito';
  const mitad = (lado: 'izq' | 'der') => (
    <div className={`critico-mitad ${lado}`}>
      <SelloD20 />
      <b>{c.natural}</b>
    </div>
  );
  return (
    <div className={`critico-capa ${c.tipo}`} role="status" aria-live="assertive">
      <div className="critico-destello" />
      <div className="critico-centro">
        <div className="critico-rayos" />
        <div className="critico-chispas" aria-hidden="true">{chispas.map((s, i) => <i key={i} style={s} />)}</div>
        <div className="critico-sello">
          {mitad('izq')}
          {mitad('der')}
        </div>
        <h2 className="critico-titulo">{exito ? '¡Crítico!' : '¡Pifia!'}</h2>
        <p className="critico-quien">{c.nombre}{c.motivo ? <span> · {c.motivo}</span> : null}</p>
      </div>
    </div>
  );
}
