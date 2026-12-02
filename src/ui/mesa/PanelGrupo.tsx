// La pestaña GRUPO del borde izquierdo (rediseño del HUD, a lo BG3): el espejo del Registro, que vive en el borde
// derecho. Cerrada, solo asoma la pestaña; abierta, un resumen de combate de la party: cada miembro con su token (el
// mismo componente que en el mapa, con la vida y la CA dentro), su nombre, sus condiciones y sus efectos en cuadritos
// (rojo lo que perjudica, verde lo que ayuda), la concentración y, si está caído, sus salvaciones de muerte. Pulsar un
// cuadrito enseña su detalle debajo; pulsar el token abre la ficha. No es una ficha: solo lo que importa en combate.

import { useEffect, useState } from 'react';
import { actorDe, type Actor } from '../../domain/actor';
import { estadoMuerte, SALVACIONES_MUERTE } from '../../domain/automatizacion';
import { condicionDe, reglaDe, textoAgotamiento } from '../../domain/condiciones';
import { edicionDe } from '../../domain/ediciones';
import { escena } from '../../domain/escenas';
import { tonoEfecto, type TonoEfecto } from '../../domain/hudMesa';
import { reglasMesaDe } from '../../domain/reglasMesa';
import type { Estado, Personaje } from '../../domain/tipos';
import { textoDuracion } from '../../domain/uso';
import { modoVida } from '../../domain/vidaToken';
import { useCofre } from '../../store/cofre';
import { imagenCondicion } from '../IconoCondicion';
import { useLienzo } from '../lienzo';
import { Token } from '../Token';
import { propsArrastrar } from './CapaFichas';

const CLAVE = 'cofre:mesa:grupo-abierto';

/** Abierta o cerrada; se recuerda en este navegador y empieza cerrada. */
export function useGrupoAbierto() {
  const [abierto, setAbierto] = useState(() => { try { return localStorage.getItem(CLAVE) === 'si'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem(CLAVE, abierto ? 'si' : 'no'); } catch { /* solo esta sesión */ } }, [abierto]);
  return [abierto, () => setAbierto((v) => !v)] as const;
}

interface Marca { clave: string; nombre: string; tono: TonoEfecto; img: string | null; lineas: string[]; conc?: boolean }

/** Lo que afecta a un actor, en cuadritos: condiciones y agotamiento (perjudican) y efectos temporales (según su tono). */
function marcasDe(e: Estado, a: Actor): Marca[] {
  const ed = edicionDe(e);
  const nombreDe = (id: string) => e.personajes.find((p) => p.id === id)?.nombre;
  const reglas = (nombre: string) => { const id = condicionDe(nombre); return id ? reglaDe(id, ed).texto : []; };
  return [
    ...a.condiciones.map((c): Marca => ({ clave: `c:${c}`, nombre: c, tono: 'malo', img: imagenCondicion(c), lineas: reglas(c) })),
    ...(a.agotamiento > 0 ? [{ clave: 'agot', nombre: `Agotamiento ${a.agotamiento}`, tono: 'malo' as const, img: imagenCondicion('Agotamiento'), lineas: textoAgotamiento(a.agotamiento, ed) }] : []),
    ...a.efectos.map((x): Marca => ({
      clave: `e:${x.id}`, nombre: x.nombre, tono: tonoEfecto(x), img: imagenCondicion(x.nombre), conc: x.concentracion,
      lineas: [textoDuracion(x.duracion, nombreDe), x.origen ? `De ${x.origen}` : '', x.concentracion ? 'Concentración' : ''].filter(Boolean) as string[],
    })),
  ];
}

export function PanelGrupo({ esDm, onVerFicha, arrastrable, abierto, onAlternar }: {
  esDm: boolean; onVerFicha: (id: string) => void; arrastrable?: boolean; abierto: boolean; onAlternar: () => void;
}) {
  const { estado } = useCofre();
  const { compacto } = useLienzo();
  const [detalle, setDetalle] = useState<string | null>(null);
  if (estado.personajes.length === 0) return null;
  const enc = estado.encuentro;
  const turno = enc?.activo ? enc.turno : null;
  const caidos = estado.personajes.filter((p) => !!actorDe(estado, p.id)?.caido).length;
  return (
    <>
      <button type="button" className={`hud-pestana izq ${abierto ? 'on' : ''}`} aria-expanded={abierto} aria-controls="mesa-grupo"
        title={abierto ? 'Cerrar el grupo' : 'Grupo: vida, CA, estados y efectos de la party'} onClick={onAlternar}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        <span>Grupo</span>
        {caidos > 0 && <i className="hud-pestana-aviso" title={`${caidos} caído${caidos > 1 ? 's' : ''}`}>{caidos}</i>}
      </button>
      {abierto && (
        <aside id="mesa-grupo" className="grupo-panel" aria-label="El grupo">
          <header className="grupo-cab">
            <span className="mesa-eyebrow">Grupo</span>
            <small>{estado.personajes.length} {estado.personajes.length === 1 ? 'miembro' : 'miembros'}</small>
          </header>
          <ul className="grupo-lista">
            {estado.personajes.map((p) => {
              const a = actorDe(estado, p.id);
              if (!a) return null;
              const marcas = marcasDe(estado, a);
              const abierta = marcas.find((m) => `${p.id}|${m.clave}` === detalle);
              const otra = escena(estado, estado.mesa?.jugadores?.[p.id]);
              return (
                <li key={p.id} className={`gm ${turno === p.id ? 'turno' : ''} ${a.caido ? 'caido' : ''}`}>
                  <button type="button" className="gm-token" onClick={() => onVerFicha(p.id)}
                    title={`${p.nombre} · abrir su ficha${arrastrable ? '; arrástralo al mapa para ponerlo' : ''}`}
                    {...(arrastrable ? propsArrastrar({ personaje: p.id }) : {})}>
                    <Token nombre={p.nombre} token={p.tokenUrl} actorId={p.id} color={p.color} tam={compacto ? 56 : 66} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                      modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje: true })} ca={a.ca} bando="party" turno={turno === p.id} caido={a.caido} />
                  </button>
                  <div className="gm-datos">
                    <div className="gm-nombre">
                      <b>{p.nombre}</b>
                      {otra && <span className="gm-otra" title={`${p.nombre} está en «${otra.nombre}»`}>{otra.nombre}</span>}
                    </div>
                    {a.caido && <Muerte p={p} />}
                    {marcas.length > 0 ? (
                      <ul className="gm-marcas" aria-label={`Lo que afecta a ${p.nombre}`}>
                        {marcas.map((m) => {
                          const k = `${p.id}|${m.clave}`;
                          return (
                            <li key={m.clave}>
                              <button type="button" className={`gm-marca ${m.tono} ${detalle === k ? 'on' : ''}`} aria-expanded={detalle === k}
                                title={m.nombre} onClick={() => setDetalle((d) => (d === k ? null : k))}>
                                {m.img ? <img src={m.img} alt="" draggable={false} /> : <span aria-hidden="true">{m.nombre.slice(0, 2)}</span>}
                                {m.conc && <i className="gm-conc" aria-hidden="true">C</i>}
                                <span className="sr-only">{m.nombre}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : !a.caido && <span className="gm-nada">Sin estados ni efectos</span>}
                  </div>
                  {abierta && (
                    <div className={`gm-detalle ${abierta.tono}`} role="note">
                      <b>{abierta.nombre}</b>
                      {abierta.lineas.length ? abierta.lineas.map((l, i) => <span key={i}>{l}</span>) : <span>Sin más detalle.</span>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </aside>
      )}
    </>
  );
}

/** Junto al nombre de un caído (como en BG3): sus salvaciones de muerte, o si ya está estable o ha muerto. */
function Muerte({ p }: { p: Personaje }) {
  const est = estadoMuerte(p);
  if (est === 'consciente') return null;
  const ex = p.muerte?.exitos ?? 0, fa = p.muerte?.fallos ?? 0;
  const texto = est === 'muerto' ? 'Muerto' : est === 'estable' ? 'Estable' : 'Cayendo';
  return (
    <span className={`mesa-tv-muerte ${est}`} role="status" aria-label={`${texto}: ${ex} éxitos y ${fa} fallos en las salvaciones de muerte`}>
      <b>{texto}</b>
      {est === 'cayendo' && (
        <span className="mesa-tv-muerte-pips" aria-hidden="true">
          {Array.from({ length: SALVACIONES_MUERTE }, (_, i) => <i key={`e${i}`} className={i < ex ? 'exito on' : 'exito'} />)}
          {Array.from({ length: SALVACIONES_MUERTE }, (_, i) => <i key={`f${i}`} className={i < fa ? 'fallo on' : 'fallo'} />)}
        </span>
      )}
    </span>
  );
}
