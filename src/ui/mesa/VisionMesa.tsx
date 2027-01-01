// La visión y la luz de una escena en la Mesa (M-7, diseno/Vision.dc.html §3 y §4; el dominio, domain/vision.ts y
// domain/visionMesa.ts): el panel «Visión y luz» de los ajustes del mapa (solo el Máster) y lo explorado que recuerda
// cada navegador (lo ya visto se queda velado, no negro, hasta que el Máster lo borra).

import { useEffect, useMemo, useRef, useState } from 'react';
import { encenderVision, type CambiosEscena, type Escena } from '../../domain/escenas';
import { segundosDe } from '../../domain/reloj';
import { textoReloj } from '../../domain/calendario';
import { daElSol } from '../../domain/sol';
import { AMBIENTES, nivelAmbiente, type Ambiente, type Campo } from '../../domain/vision';
import { casillasVistas, EXPLORADAS_MAX, juntarExploradas, visionDe } from '../../domain/visionMesa';
import type { Caja } from '../../domain/muros';
import { codificar, decodificar } from '../../domain/explorado';
import { useCofre } from '../../store/cofre';
import { preguntar } from '../preguntar';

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

/** Lo explorado en vueltas anteriores ya no vale para nada (el Máster lo borró): fuera, o se acumularía para siempre. */
function olvidarVueltas(escena: string, reinicio: number, quien: string) {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(escena)) continue;
      const [vuelta, ...resto] = k.slice(escena.length).split(':');
      if (Number(vuelta) < reinicio && resto.join(':') === quien) localStorage.removeItem(k);
    }
  } catch { /* sin localStorage */ }
}

/** Lo que tarda en guardarse en la campaña lo explorado nuevo desde que la ficha se para (no a cada paso). */
const GUARDAR_TRAS_MS = 4000;

/**
 * Lo explorado de esta escena para quien mira (un jugador, o el Máster mirando como jugador): las casillas que han visto
 * sus fichas. Se recuerda en este navegador, por campaña, escena y vuelta (el Máster lo borra subiendo `reinicio`). Un
 * jugador lo guarda además en su personaje (explorado.ts), y lo de otros dispositivos se suma a lo de este.
 */
export function useExploradas(escena: Escena | undefined, campo: Campo | null, caja: Caja, quien: string, activo: boolean): ReadonlySet<string> | null {
  const { sync, estado, rol, hacerMesa } = useCofre();
  const campana = sync.activa?.id ?? 'local';
  const reinicio = escena?.vision?.reinicio ?? 0;
  const clave = escena?.vision ? `${CLAVE}${campana}:${escena.id}:${reinicio}:${quien}` : null;
  const [vistas, setVistas] = useState<{ clave: string | null; s: Set<string> }>(() => ({ clave, s: clave ? leer(clave) : new Set() }));
  // Otra escena (u otra vuelta): se lee lo suyo
  useEffect(() => { setVistas({ clave, s: clave && activo ? leer(clave) : new Set() }); }, [clave, activo]);
  const suya = `${CLAVE}${campana}:${escena?.id}:`;
  useEffect(() => { if (clave && reinicio) olvidarVueltas(suya, reinicio, quien); }, [clave, suya, reinicio, quien]);
  const ev = useMemo(() => visionDe(escena), [escena]);
  useEffect(() => {
    if (!activo || !clave || !campo || !ev || vistas.clave !== clave) return;
    const nuevas = juntarExploradas(vistas.s, casillasVistas(campo, ev, caja));
    if (!nuevas) return;
    setVistas({ clave, s: nuevas });
    guardar(clave, nuevas);
  }, [activo, clave, campo, ev, caja, vistas]);

  // Lo guardado en su personaje (solo un jugador, y solo el suyo)
  const pjId = rol?.tipo === 'jugador' && rol.personajeId === quien ? quien : null;
  const guardadoTexto = pjId && escena ? estado.personajes.find((p) => p.id === pjId)?.explorado?.[escena.id] : undefined;
  const enCampana = useMemo(
    () => (guardadoTexto && guardadoTexto.v === reinicio ? decodificar(guardadoTexto.c) : null),
    [guardadoTexto, reinicio],
  );
  // Lo que viene de otro dispositivo se suma a lo de aquí
  useEffect(() => {
    if (!activo || !clave || !enCampana || vistas.clave !== clave) return;
    const nuevas = juntarExploradas(vistas.s, [...enCampana]);
    if (!nuevas) return;
    setVistas({ clave, s: nuevas });
    guardar(clave, nuevas);
  }, [activo, clave, enCampana, vistas]);
  // Y lo de aquí que la campaña aún no tiene se guarda cuando la ficha lleva un rato quieta
  const hacer = useRef(hacerMesa);
  hacer.current = hacerMesa;
  useEffect(() => {
    if (!activo || !pjId || !escena?.vision || vistas.clave !== clave || !vistas.s.size) return;
    const falta = !enCampana || [...vistas.s].some((k) => !enCampana.has(k));
    if (!falta) return;
    const t = setTimeout(() => {
      hacer.current({ tipo: 'explorar', personajeId: pjId, escenaId: escena.id, reinicio, celdas: codificar(vistas.s) });
    }, GUARDAR_TRAS_MS);
    return () => clearTimeout(t);
  }, [activo, pjId, escena?.id, escena?.vision, clave, reinicio, vistas, enCampana]);
  return activo && clave ? vistas.s : null;
}

/** El panel «Visión y luz» de los ajustes del mapa (§3): encenderla, la luz de la escena y la visión compartida. */
export function PanelVision({ escena, onPintarSombra }: { escena: Escena; onPintarSombra?: () => void }) {
  const { estado, hacerMesa } = useCofre();
  const v = escena.vision;
  const ambiente: Ambiente = v?.ambiente ?? 'dia';
  const cambiar = (c: CambiosEscena) => hacerMesa({ tipo: 'editar-escena', escenaId: escena.id, cambios: c });
  const segundos = segundosDe(estado);
  const ahora = nivelAmbiente('reloj', segundos);
  const textoAhora = ahora === 'brillante' ? 'de día' : ahora === 'tenue' ? 'amanece o anochece: penumbra' : 'de noche, a oscuras';
  // D-1: apagada, el interruptor abre la elección de la luz; la visión se enciende al elegirla, ya con esa luz
  const [eligiendo, setEligiendo] = useState(false);
  useEffect(() => { if (v) setEligiendo(false); }, [v]);
  return (
    <div className="mv-panel" role="group" aria-label="Visión y luz">
      <span className="mesa-eyebrow">Visión y luz</span>
      <button type="button" role="switch" aria-checked={!!v} aria-expanded={v ? undefined : eligiendo} className="mv-fila mv-interruptor"
        onClick={() => (v ? cambiar({ vision: null }) : setEligiendo(!eligiendo))}>
        <span>Cada jugador ve lo que ven sus fichas</span><i className={`mv-llave ${v ? 'on' : ''}`} aria-hidden="true" />
      </button>
      {!v && eligiendo && (
        <>
          <p className="mv-ayuda">¿Con qué luz? Se enciende al elegirla.</p>
          <div className="mv-ambientes" role="group" aria-label="Encender con esta luz">
            {AMBIENTES.map((a) => (
              <button key={a.id} type="button" className="mv-ambiente" onClick={() => cambiar(encenderVision(a.id))}>
                <b>{a.texto}</b><small>{a.ayuda}</small>
              </button>
            ))}
          </div>
          <p className="mv-ahora">«Según la hora», ahora: <b>{textoReloj(estado.party.calendario, segundos)}</b> → {textoAhora}</p>
        </>
      )}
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
          {ambiente === 'reloj' && <p className="mv-ahora">Ahora en la campaña: <b>{textoReloj(estado.party.calendario, segundos)}</b> → {textoAhora}</p>}
          <button type="button" role="switch" aria-checked={!!v.compartida} className="mv-fila mv-interruptor"
            onClick={() => cambiar({ vision: { compartida: !v.compartida } })}>
            <span>Visión compartida del grupo</span><i className={`mv-llave ${v.compartida ? 'on' : ''}`} aria-hidden="true" />
          </button>
          <p className="mv-ayuda">Compartida: cada uno ve también lo que ven las fichas de los demás personajes.</p>
          <button type="button" className="mv-borrar" onClick={async () => {
            if (await preguntar({ titulo: '¿Borrar lo explorado?', texto: 'Lo que los jugadores ya han visto en esta escena vuelve a estar a oscuras hasta que lo vean otra vez.', confirmar: 'Borrar lo explorado', peligro: true })) {
              cambiar({ vision: { reinicio: (v.reinicio ?? 0) + 1 } });
            }
          }}>Borrar lo explorado</button>
        </>
      )}
      <button type="button" role="switch" aria-checked={!!escena.sol} className="mv-fila mv-interruptor" onClick={() => cambiar({ sol: !escena.sol })}>
        <span>Da el sol de lleno</span><i className={`mv-llave ${escena.sol ? 'on' : ''}`} aria-hidden="true" />
      </button>
      <p className="mv-ayuda">Quien es sensible al sol (drow de Lolth, kóbolds, vampiros…) ataca, y percibe con la vista, con desventaja{escena.sol && !daElSol(estado, escena) ? '. Ahora no es de día: no cuenta' : ''}.</p>
      {escena.sol && onPintarSombra && (
        <div className="mv-sombra">
          <button type="button" className="btn sec peq" onClick={onPintarSombra}>Pintar la sombra</button>
          {!!escena.sombra?.length && <button type="button" className="btn sec peq" onClick={() => cambiar({ sombra: null })}>Quitarla toda</button>}
        </div>
      )}
    </div>
  );
}
