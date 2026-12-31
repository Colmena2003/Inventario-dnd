// La pestaña GRUPO del borde izquierdo (rediseño del HUD, a lo BG3): el espejo del Registro, que vive en el borde
// derecho. Cerrada, solo asoma la pestaña; abierta, un resumen de combate de la party: cada miembro con su token (el
// mismo componente que en el mapa, con la vida y la CA dentro), su nombre, lo que le afecta en insignias con su icono
// (la concentración, los efectos de sus conjuros, sus condiciones: Insignias.tsx, lo mismo que sobre su token) y, si
// está caído, sus salvaciones de muerte. Al pasar por una insignia, su ficha; pulsar el token abre la hoja del personaje (HojasMesa.tsx).
// No es una ficha: solo lo que importa en combate.

import { useEffect, useState } from 'react';
import { cuantos } from '../../domain/texto';
import { actorDe } from '../../domain/actor';
import { estadoMuerte, SALVACIONES_MUERTE } from '../../domain/automatizacion';
import { escena } from '../../domain/escenas';
import { insigniasDe } from '../../domain/insignias';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { motivoAbrirHoja } from '../../domain/tiradasHoja';
import type { Personaje } from '../../domain/tipos';
import { modoVida } from '../../domain/vidaToken';
import { muerteDeActor } from '../../domain/fichasVista';
import { useCofre } from '../../store/cofre';
import { propsSenalar } from '../../store/senalado';
import { DOCUMENTO, useExportarIA } from '../exportarIACtx';
import { IconoLinea } from '../iconosFicha';
import { useLienzo } from '../lienzo';
import { Token } from '../Token';
import { propsArrastrar } from './CapaFichas';
import { FilaInsignias } from './Insignias';

const CLAVE = 'cofre:mesa:grupo-abierto';

/** Abierta o cerrada; se recuerda en este navegador y empieza cerrada. */
export function useGrupoAbierto() {
  const [abierto, setAbierto] = useState(() => { try { return localStorage.getItem(CLAVE) === 'si'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem(CLAVE, abierto ? 'si' : 'no'); } catch { /* solo esta sesión */ } }, [abierto]);
  return [abierto, () => setAbierto((v) => !v)] as const;
}

export function PanelGrupo({ esDm, onVerFicha, onCentrar, arrastrable, abierto, onAlternar }: {
  esDm: boolean; onVerFicha: (id: string) => void; onCentrar: (id: string) => void; arrastrable?: boolean; abierto: boolean; onAlternar: () => void;
}) {
  const { estado, rol } = useCofre();
  const { compacto } = useLienzo();
  const paraIA = useExportarIA();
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
            {paraIA.puede('grupo') && (
              <button type="button" className="grupo-ia" aria-label="Exportar el grupo en texto" title="Exportar el grupo entero y su poder en texto, para una IA" onClick={() => paraIA.abrir('grupo')}>
                <IconoLinea d={DOCUMENTO} size={18} />
              </button>
            )}
          </header>
          <ul className="grupo-lista">
            {estado.personajes.map((p) => {
              const a = actorDe(estado, p.id);
              if (!a) return null;
              const hay = insigniasDe(estado, a).length > 0;
              const otra = escena(estado, estado.mesa?.jugadores?.[p.id]);
              return (
                <li key={p.id} data-actor={p.id} {...propsSenalar(p.id)} className={`gm ${turno === p.id ? 'turno' : ''} ${a.caido ? 'caido' : ''}`}>
                  <button type="button" className="gm-token" onClick={() => onVerFicha(p.id)}
                    title={`${p.nombre}${motivoAbrirHoja(estado, rol, p.id) ? '' : ' · abrir su hoja'}${arrastrable ? '; arrástralo al mapa para ponerlo' : ''}`}
                    {...(arrastrable ? propsArrastrar({ personaje: p.id }) : {})}>
                    <Token nombre={p.nombre} token={a.tokenUrl} actorId={p.id} color={p.color} tam={compacto ? 56 : 66} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                      modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje: true })} ca={a.ca} bando="party" turno={turno === p.id} caido={a.caido} muerte={muerteDeActor(estado, a.id)} />
                  </button>
                  <div className="gm-datos">
                    <div className="gm-nombre">
                      <button type="button" className="gm-ir" title={`Ver a ${p.nombre} en el mapa`} onClick={() => onCentrar(p.id)}>{p.nombre}</button>
                      {otra && <span className="gm-otra" title={`${p.nombre} está en «${otra.nombre}»`}>{otra.nombre}</span>}
                    </div>
                    {a.caido && <Muerte p={p} />}
                    {hay ? <FilaInsignias actor={a} tam={28} lado="derecha" className="gm-ins" />
                      : !a.caido && <span className="gm-nada">Sin estados ni efectos</span>}
                  </div>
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
    <span className={`mesa-tv-muerte ${est}`} role="status" aria-label={`${texto}: ${cuantos(ex, 'éxito', 'éxitos')} y ${cuantos(fa, 'fallo', 'fallos')} en las salvaciones de muerte`}>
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
