// Lo que cada personaje deja decidido de antemano, junto a sus armas en la barra de mano: los interruptores (Great Weapon
// Master y Sharpshooter, golpe no letal: domain/pasivas.ts) y, en un panel, qué hace la app con cada una de sus reacciones
// (preguntar, sola o nunca: domain/misReacciones.ts). Se guarda en el personaje: vale en cualquier navegador.

import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { misReacciones } from '../../domain/misReacciones';
import { alPulsar, pasivasDe, type IdPasiva } from '../../domain/pasivas';
import { modoReaccion, type ModoReaccion } from '../../domain/preferencias';
import { primerNombre } from '../../domain/reglas';
import type { Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { IconoAccion } from '../IconoAccion';
import { iconoBg3DeNombre } from '../iconosBg3';
import { IconoRasgo } from '../glifos';
import { useInfoHud } from './InfoHud';

const ICONO: Record<IdPasiva, string> = { 'gran-arma': 'Great Weapon Master', 'arma-pesada': 'Great Weapon Master', tirador: 'Sharpshooter All In', 'golpe-fuerza': 'Flurry of Blows', 'tactica-push': 'Pushing Attack', 'tactica-sap': 'Weakening Strike', 'tactica-slow': 'Hamstring Shot', 'no-letal': 'Topple' };
const MODOS: { id: ModoReaccion; texto: string; ayuda: string }[] = [
  { id: 'preguntar', texto: 'Preguntar', ayuda: 'Sale el aviso y tú decides' },
  { id: 'sola', texto: 'Sola', ayuda: 'Se usa en cuanto cambia el golpe, sin preguntar' },
  { id: 'nunca', texto: 'Nunca', ayuda: 'No se ofrece ni hace esperar a la mesa' },
];

export function Interruptores({ p }: { p: Personaje }) {
  const { estado, preferencias } = useCofre();
  const avisar = useAvisar();
  const info = useInfoHud();
  const boton = useRef<HTMLButtonElement>(null);
  const [panel, setPanel] = useState(false);
  const pasivas = useMemo(() => pasivasDe(estado, p), [estado, p]);
  const fijadas = Object.keys(p.reacciones ?? {}).length;
  const guardar = (c: Parameters<typeof preferencias>[1]) => { const m = preferencias(p.id, c); if (m) avisar(m, true); };
  return (
    <div className="bm-gusto" role="group" aria-label="Interruptores y reacciones">
      {pasivas.map((x) => (
        <button key={x.id} type="button" role="switch" aria-checked={x.encendida} aria-label={x.nombre} className={`bm-casilla bm-ic bm-inter ${x.encendida ? 'on' : ''}`}
          onClick={() => guardar({ pasivas: alPulsar(x) })}
          {...info(() => ({ nombre: x.nombre, categoria: x.encendida ? 'Encendido' : 'Apagado', tono: x.encendida ? 'bueno' : 'neutro', descripcion: x.texto, ayuda: `Clic: ${x.encendida ? 'apagar' : 'encender'}` }), 'arriba')}>
          <img src={iconoBg3DeNombre(ICONO[x.id]) ?? undefined} alt="" draggable={false} />
        </button>
      ))}
      <button ref={boton} type="button" className={`bm-casilla bm-ic bm-inter ${panel ? 'on' : ''}`} aria-label="Mis reacciones" aria-haspopup="dialog" aria-expanded={panel} onClick={() => setPanel(!panel)}
        {...info(() => ({ nombre: 'Mis reacciones', descripcion: 'Qué hace la app con cada una: preguntar, usarla sola o nunca.', tono: 'neutro', ...(fijadas ? { titular: `${fijadas} a tu gusto` } : {}) }), 'arriba')}>
        <IconoAccion tipo="reaccion" tam={26} />
        {fijadas > 0 && <span className="bm-cuenta">{fijadas}</span>}
      </button>
      {panel && <PanelReacciones p={p} onCerrar={() => setPanel(false)} onModo={(id, modo) => guardar({ reacciones: { [id]: modo } })} />}
    </div>
  );
}

function PanelReacciones({ p, onCerrar, onModo }: { p: Personaje; onCerrar: () => void; onModo: (id: string, modo: ModoReaccion) => void }) {
  const { estado } = useCofre();
  useEscape(onCerrar);
  const lista = useMemo(() => misReacciones(estado, p), [estado, p]);
  return (
    <Capa>
      <div className="mr-fondo" onPointerDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
        <section className="mr-panel" role="dialog" aria-label={`Reacciones de ${primerNombre(p.nombre)}`}>
          <header>
            <IconoAccion tipo="reaccion" tam={24} />
            <h2>Reacciones de {primerNombre(p.nombre)}</h2>
            <button type="button" className="mr-cerrar" aria-label="Cerrar" onClick={onCerrar}>✕</button>
          </header>
          <p className="mr-lema">Las que atacan o lanzan un conjuro siempre preguntan: se elige con qué.</p>
          <ul>
            {lista.map((x) => (
              <li key={x.id}>
                <span className="mr-icono">{x.habilidad ? <IconoRasgo h={x.habilidad} tam={30} /> : <IconoAccion tipo="reaccion" tam={26} />}</span>
                <span className="mr-que"><b>{x.nombre}</b>{x.texto && <small>{x.texto}</small>}</span>
                <span className="mr-modos" role="radiogroup" aria-label={x.nombre} style={{ '--n': x.sola ? 3 : 2 } as CSSProperties}>
                  {MODOS.filter((m) => x.sola || m.id !== 'sola').map((m) => (
                    <button key={m.id} type="button" role="radio" aria-checked={modoReaccion(p, x.id) === m.id} className={modoReaccion(p, x.id) === m.id ? 'on' : ''} title={m.ayuda} onClick={() => onModo(x.id, m.id)}>{m.texto}</button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Capa>
  );
}
