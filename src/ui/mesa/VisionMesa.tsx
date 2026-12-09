// La visión y la luz de una escena en la Mesa (M-7, diseno/Vision.dc.html §3 y §4; el dominio, domain/vision.ts y
// domain/visionMesa.ts): el panel «Visión y luz» de los ajustes del mapa (solo el Máster) y lo explorado que recuerda
// cada navegador (lo ya visto se queda velado, no negro, hasta que el Máster lo borra).

import { useEffect, useMemo, useState } from 'react';
import type { CambiosEscena, Escena } from '../../domain/escenas';
import { leerReloj, segundosDe } from '../../domain/reloj';
import { AMBIENTES, nivelAmbiente, type Ambiente, type Campo } from '../../domain/vision';
import { casillasVistas, EXPLORADAS_MAX, juntarExploradas, visionDe } from '../../domain/visionMesa';
import type { Caja } from '../../domain/muros';
import { useCofre } from '../../store/cofre';

const CLAVE = 'mesa-explorado:';
function leer(clave: string): Set<string> {
  try {
    const t = localStorage.getItem(clave);
    if (!t) return new Set();
    const lista = t.split(';').slice(0, EXPLORADAS_MAX).filter((k) => /^-?\d+,-?\d+$/.test(k));
    return new Set(lista);
  } catch { return new Set(); }
}
function guardar(clave: string, s: ReadonlySet<string>) {
  try { localStorage.setItem(clave, [...s].join(';')); } catch { /* lleno o sin localStorage: solo esta sesión */ }
}

/**
 * Lo explorado de esta escena para quien mira (un jugador, o el Máster mirando como jugador): las casillas que han visto
 * sus fichas. Se guarda en este navegador, por campaña, escena y vuelta (el Máster lo borra subiendo `reinicio`).
 */
export function useExploradas(escena: Escena | undefined, campo: Campo | null, caja: Caja, quien: string, activo: boolean): ReadonlySet<string> | null {
  const { sync } = useCofre();
  const campana = sync.activa?.id ?? 'local';
  const clave = escena?.vision ? `${CLAVE}${campana}:${escena.id}:${escena.vision.reinicio ?? 0}:${quien}` : null;
  const [vistas, setVistas] = useState<{ clave: string | null; s: Set<string> }>(() => ({ clave, s: clave ? leer(clave) : new Set() }));
  // Otra escena (u otra vuelta): se lee lo suyo
  useEffect(() => { setVistas({ clave, s: clave && activo ? leer(clave) : new Set() }); }, [clave, activo]);
  const ev = useMemo(() => visionDe(escena), [escena]);
  useEffect(() => {
    if (!activo || !clave || !campo || !ev || vistas.clave !== clave) return;
    const nuevas = juntarExploradas(vistas.s, casillasVistas(campo, ev, caja));
    if (!nuevas) return;
    setVistas({ clave, s: nuevas });
    guardar(clave, nuevas);
  }, [activo, clave, campo, ev, caja, vistas]);
  return activo && clave ? vistas.s : null;
}

/** El panel «Visión y luz» de los ajustes del mapa (§3): encenderla, la luz de la escena y la visión compartida. */
export function PanelVision({ escena }: { escena: Escena }) {
  const { estado, hacerMesa } = useCofre();
  const v = escena.vision;
  const ambiente: Ambiente = v?.ambiente ?? 'dia';
  const cambiar = (c: CambiosEscena) => hacerMesa({ tipo: 'editar-escena', escenaId: escena.id, cambios: c });
  const segundos = segundosDe(estado);
  const ahora = nivelAmbiente('reloj', segundos);
  const textoAhora = ahora === 'brillante' ? 'de día' : ahora === 'tenue' ? 'amanece o anochece: penumbra' : 'de noche, a oscuras';
  return (
    <div className="mv-panel" role="group" aria-label="Visión y luz">
      <span className="mesa-eyebrow">Visión y luz</span>
      <button type="button" role="switch" aria-checked={!!v} className="mv-fila mv-interruptor" onClick={() => cambiar({ vision: v ? null : {} })}>
        <span>Cada jugador ve lo que ven sus fichas</span><i className={`mv-llave ${v ? 'on' : ''}`} aria-hidden="true" />
      </button>
      {v && (
        <>
          <div className="mv-ambientes" role="radiogroup" aria-label="Luz de la escena">
            {AMBIENTES.map((a) => (
              <button key={a.id} type="button" role="radio" aria-checked={ambiente === a.id} className={`mv-ambiente ${ambiente === a.id ? 'on' : ''}`}
                onClick={() => cambiar({ vision: { ambiente: a.id } })}>
                <b>{a.texto}</b><small>{a.ayuda}</small>
              </button>
            ))}
          </div>
          {ambiente === 'reloj' && <p className="mv-ahora">Ahora en la campaña: <b>{leerReloj(segundos).texto}</b> → {textoAhora}</p>}
          <button type="button" role="switch" aria-checked={!!v.compartida} className="mv-fila mv-interruptor"
            onClick={() => cambiar({ vision: { compartida: !v.compartida } })}>
            <span>Visión compartida del grupo</span><i className={`mv-llave ${v.compartida ? 'on' : ''}`} aria-hidden="true" />
          </button>
          <p className="mv-ayuda">Compartida: cada uno ve también lo que ven las fichas de los demás personajes.</p>
          <button type="button" className="mv-borrar" onClick={() => {
            if (window.confirm('¿Borrar lo que los jugadores ya han explorado en esta escena? Volverá a estar a oscuras hasta que lo vean otra vez.')) {
              cambiar({ vision: { reinicio: (v.reinicio ?? 0) + 1 } });
            }
          }}>Borrar lo explorado</button>
        </>
      )}
    </div>
  );
}
