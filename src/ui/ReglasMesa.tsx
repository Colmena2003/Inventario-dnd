// Las reglas de la mesa (B1, M-1f; diseno/Tablero.dc.html §3): lo que depende del gusto del Máster, cada opción con
// un ejemplo animado que se repite solo. La misma pieza sale en el asistente de campaña (paso «Reglas de la mesa») y en
// Ajustes › Reglas de la partida. Las opciones y su efecto, en domain/reglasMesa.ts.

import type { ReactNode } from 'react';
import { iconoDefensa } from './danoBg3';
import { MONEDAS } from './piezas';
import { OPCIONES_REGLAS_MESA, REGLAS_MESA_DEFECTO, REGLAS_SIN_APLICAR, type ReglasMesa } from '../domain/reglasMesa';

const TITULOS: Record<keyof ReglasMesa, { titulo: string; pregunta: string }> = {
  diagonales: { titulo: 'Movimiento en diagonal', pregunta: '¿Cuánto cuesta moverse una casilla en diagonal?' },
  plantillas: { titulo: 'Plantillas de área', pregunta: '¿Qué casillas toca una bola de fuego?' },
  critico: { titulo: 'Golpes críticos', pregunta: '¿Cuánto daño hace un crítico?' },
  descansos: { titulo: 'Descansos', pregunta: '¿Cuánto duran los descansos?' },
  vidaMonstruos: { titulo: 'Vida de los monstruos', pregunta: '¿Qué ven los jugadores de la vida de los monstruos?' },
  defensasMonstruos: { titulo: 'Defensas de los monstruos', pregunta: '¿Ven los jugadores a qué resisten o son inmunes?' },
  empateIniciativa: { titulo: 'Empates de iniciativa', pregunta: 'Si dos sacan el mismo número, ¿quién va antes? (El reglamento lo deja al Máster)' },
  iniciativaJugadores: { titulo: 'Iniciativa de los jugadores', pregunta: '¿Hasta cuándo puede un jugador corregir o repetir su iniciativa?' },
  rehacerNiveles: { titulo: 'Rehacer niveles', pregunta: '¿Quién puede bajar de nivel a un personaje o cambiar lo que eligió?' },
  tiradasMaster: { titulo: 'Tiradas del Máster por un personaje', pregunta: '¿Quién ve lo que tira el Máster desde la hoja de un personaje?' },
  monedasPesan: { titulo: 'Las monedas pesan', pregunta: '¿Cuentan las monedas de la bolsa para la carga?' },
};

/** Una pila de monedas que cae en una balanza: con la regla, 50 monedas son 1 libra; sin ella, la balanza no se mueve. */
function EjemploPeso({ opcion }: { opcion: string }) {
  const pesan = opcion === 'si';
  const img = (k: string) => MONEDAS.find((x) => x.k === k)!.img;
  return (
    <svg className="rm-anim" viewBox="0 0 150 100" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => <image key={i} href={img(['po', 'pp', 'pc', 'po', 'pp'][i])} x={14} y={60 - i * 9} width="26" height="26" />)}
      <text className="rm-cuenta" x="27" y="98" textAnchor="middle">× 50</text>
      <text className="rm-dado" x="62" y="62" textAnchor="middle">=</text>
      <path className="rm-ruta" d={pesan ? 'M86 70h50M111 70V34M90 40h42' : 'M86 70h50M111 70V34M90 34h42'} />
      <text className="rm-cuenta rm-c2" x="111" y="26" textAnchor="middle">{pesan ? '1 libra' : '0 kg'}</text>
      <text className="rm-cuenta" x="111" y="90" textAnchor="middle">{pesan ? '0,45 kg' : 'no pesan'}</text>
    </svg>
  );
}

/** Un lobo que va recibiendo golpes: el velo rojo sube (a cuartos, exacto o nada) y, con cifras, bajan sus PV. */
function EjemploVida({ opcion }: { opcion: string }) {
  return (
    <svg className={`rm-anim rm-vida ${opcion}`} viewBox="0 0 150 100" aria-hidden="true">
      <defs><clipPath id={`rm-vida-${opcion}`}><circle cx="75" cy="48" r="32" /></clipPath></defs>
      <circle cx="75" cy="48" r="32" className="rm-lobo" />
      {opcion !== 'oculta' && <rect className="rm-velo" x="43" y="16" width="64" height="64" clipPath={`url(#rm-vida-${opcion})`} />}
      <circle cx="75" cy="48" r="32" className="rm-aro" />
      <text className="rm-ini" x="75" y="54" textAnchor="middle">LO</text>
      {opcion === 'cifras' && <>
        <text className="rm-cuenta rm-v1" x="75" y="74" textAnchor="middle">11/11</text>
        <text className="rm-cuenta rm-v2" x="75" y="74" textAnchor="middle">6/11</text>
        <text className="rm-cuenta rm-v3" x="75" y="74" textAnchor="middle">2/11</text>
      </>}
    </svg>
  );
}

const REJILLA = 'M0 0v100M25 0v100M50 0v100M75 0v100M100 0v100M125 0v100M150 0v100M0 0h150M0 25h150M0 50h150M0 75h150M0 100h150';

/** El ejemplo animado de cada opción. */
function Ejemplo({ regla, opcion }: { regla: keyof ReglasMesa; opcion: string }): ReactNode {
  if (regla === 'diagonales') {
    const cuentas = opcion === '5' ? ['5', '10', '15 pies'] : ['5', '15', '20 pies'];
    return (
      <svg className="rm-anim" viewBox="0 0 150 100" aria-hidden="true">
        <path className="rm-g" d={REJILLA} />
        <path className="rm-ruta" d="M12 12L87 87" />
        <text className="rm-cuenta rm-c1" x="40" y="22">{cuentas[0]}</text>
        <text className="rm-cuenta rm-c2" x="65" y="47">{cuentas[1]}</text>
        <text className="rm-cuenta rm-c3" x="95" y="72">{cuentas[2]}</text>
        <circle className="rm-ficha rm-mueve" cx="12" cy="12" r="9" />
      </svg>
    );
  }
  if (regla === 'plantillas') {
    const casillas = opcion === 'centro' ? [[50, 25, 50, 50]]
      : opcion === 'mitad' ? [[50, 25, 50, 50], [50, 0, 50, 25], [50, 75, 50, 25], [25, 25, 25, 50], [100, 25, 25, 50]]
        : [[25, 0, 100, 100]];
    return (
      <svg className="rm-anim" viewBox="0 0 150 100" aria-hidden="true">
        <path className="rm-g" d={REJILLA} />
        {casillas.map(([x, y, w, h]) => <rect key={`${x}-${y}`} className="rm-dentro" x={x} y={y} width={w} height={h} />)}
        <circle className="rm-area" cx="75" cy="50" r="34" />
      </svg>
    );
  }
  if (regla === 'vidaMonstruos') return <EjemploVida opcion={opcion} />;
  if (regla === 'tiradasMaster') {
    // La misma tirada, vista por el Máster y por un jugador
    return (
      <svg className="rm-anim" viewBox="0 0 150 100" aria-hidden="true">
        <text className="rm-cuenta" x="40" y="34" textAnchor="middle">Máster</text>
        <text className="rm-dado rm-c1" x="40" y="68" textAnchor="middle">17</text>
        <text className="rm-cuenta" x="110" y="34" textAnchor="middle">Jugadores</text>
        <text className="rm-dado rm-c1" x="110" y="68" textAnchor="middle">{opcion === 'visibles' ? '17' : '—'}</text>
      </svg>
    );
  }
  if (regla === 'monedasPesan') return <EjemploPeso opcion={opcion} />;
  if (regla === 'defensasMonstruos') {
    const iconos = [iconoDefensa('resistencia', 'fuego'), iconoDefensa('inmunidad', 'veneno')];
    return (
      <svg className="rm-anim rm-vida" viewBox="0 0 150 100" aria-hidden="true">
        <circle cx="75" cy="56" r="30" className="rm-lobo" />
        <circle cx="75" cy="56" r="30" className="rm-aro" />
        <text className="rm-ini" x="75" y="62" textAnchor="middle">EL</text>
        {opcion === 'visibles'
          ? iconos.map((src, k) => (src ? <image key={k} href={src} x={52 + k * 24} y="2" width="22" height="22" /> : null))
          : <text className="rm-cuenta" x="75" y="20" textAnchor="middle">?</text>}
      </svg>
    );
  }
  if (regla === 'empateIniciativa') {
    // Dos con 15: un personaje (azul) y un lobo; va primero el de más DES o el personaje
    const pjPrimero = opcion === 'personajes';
    return (
      <svg className="rm-anim rm-vida" viewBox="0 0 150 100" aria-hidden="true">
        <g transform={`translate(${pjPrimero ? 40 : 110} 46)`}><circle r="22" className="rm-ficha" /><text className="rm-ini" y="5" textAnchor="middle">PJ</text><text className="rm-cuenta" y="40" textAnchor="middle">15 · DES +1</text></g>
        <g transform={`translate(${pjPrimero ? 110 : 40} 46)`}><circle r="22" className="rm-lobo" /><circle r="22" className="rm-aro" /><text className="rm-ini" y="5" textAnchor="middle">LO</text><text className="rm-cuenta" y="40" textAnchor="middle">15 · DES +2</text></g>
        <text className="rm-dado" x="75" y="52" textAnchor="middle">›</text>
      </svg>
    );
  }
  if (regla === 'rehacerNiveles') {
    return (
      <svg className="rm-anim" viewBox="0 0 150 100" aria-hidden="true">
        <text className="rm-cuenta" x="40" y="34" textAnchor="middle">Máster</text>
        <text className="rm-dado rm-c1" x="40" y="68" textAnchor="middle">5 › 4</text>
        <text className="rm-cuenta" x="110" y="34" textAnchor="middle">Jugador</text>
        <text className="rm-dado rm-c2" x="110" y="68" textAnchor="middle">{opcion === 'jugador' ? '5 › 4' : '—'}</text>
      </svg>
    );
  }
  if (regla === 'iniciativaJugadores') {
    const fases = opcion === 'antes' ? ['✓', '—'] : opcion === 'siempre' ? ['✓', '✓'] : ['1.ª', '—'];
    return (
      <svg className="rm-anim" viewBox="0 0 150 100" aria-hidden="true">
        <text className="rm-cuenta" x="40" y="40" textAnchor="middle">Antes</text>
        <text className="rm-dado rm-c1" x="40" y="72" textAnchor="middle">{fases[0]}</text>
        <text className="rm-cuenta" x="110" y="40" textAnchor="middle">En combate</text>
        <text className="rm-dado rm-c2" x="110" y="72" textAnchor="middle">{fases[1]}</text>
      </svg>
    );
  }
  if (regla === 'critico') {
    return (
      <svg className="rm-anim" viewBox="0 0 150 100" aria-hidden="true">
        <text className="rm-dado" x="75" y="38" textAnchor="middle">2d6</text>
        <text className="rm-cuenta rm-c2" x="75" y="72" textAnchor="middle">{opcion === 'doblar' ? '2d6 + 2d6' : '12 + 2d6'}</text>
      </svg>
    );
  }
  const [corto, largo] = opcion === 'heroico' ? ['5 min', '1 h'] : opcion === 'realista' ? ['8 h', '7 días'] : ['1 h', '8 h'];
  return (
    <svg className="rm-anim" viewBox="0 0 150 100" aria-hidden="true">
      <text className="rm-cuenta" x="40" y="40" textAnchor="middle">Corto</text>
      <text className="rm-dado rm-c1" x="40" y="70" textAnchor="middle">{corto}</text>
      <text className="rm-cuenta" x="110" y="40" textAnchor="middle">Largo</text>
      <text className="rm-dado rm-c2" x="110" y="70" textAnchor="middle">{largo}</text>
    </svg>
  );
}

export function ElegirReglasMesa({ valor, onCambio, conTablero = true, conPeso = true }: {
  valor: ReglasMesa; onCambio: (r: ReglasMesa) => void;
  /** Sin el tablero, las del mapa no pintan nada: solo crítico y descansos. */
  conTablero?: boolean;
  /** Sin «Peso y carga», que las monedas pesen no cambia nada. */
  conPeso?: boolean;
}) {
  const reglas = (Object.keys(OPCIONES_REGLAS_MESA) as (keyof ReglasMesa)[])
    .filter((k) => conTablero || (k !== 'diagonales' && k !== 'plantillas' && k !== 'tiradasMaster'))
    .filter((k) => conPeso || k !== 'monedasPesan');
  return (
    <div className="rm">
      {reglas.map((k) => {
        const actual = valor[k] ?? REGLAS_MESA_DEFECTO[k];
        return (
          <fieldset key={k} className="rm-regla">
            <legend>{TITULOS[k].titulo}</legend>
            <p className="rm-q">{TITULOS[k].pregunta}</p>
            {REGLAS_SIN_APLICAR.has(k) && <p className="rm-aviso">La app aún no la aplica sola: de momento, se apunta para la mesa.</p>}
            <div className="rm-ops" role="radiogroup" aria-label={TITULOS[k].titulo}>
              {OPCIONES_REGLAS_MESA[k].map((o, i) => (
                <button key={o.id} type="button" role="radio" aria-checked={actual === o.id} className={`rm-op ${actual === o.id ? 'on' : ''}`}
                  onClick={() => onCambio({ ...valor, [k]: o.id })}>
                  <Ejemplo regla={k} opcion={o.id} />
                  <span className="rm-t">
                    <b>{o.nombre}</b>
                    <span>{o.texto}</span>
                    {i === 0 && <span className="rm-def">Por defecto</span>}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
