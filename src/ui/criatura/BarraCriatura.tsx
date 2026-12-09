// La barra de una criatura en el tablero (la del Máster, en su turno o al seleccionarla): sus ataques, acciones,
// adicionales, reacciones y legendarias como iconos de BG3 con su ficha informativa; sus conjuros con sus espacios
// (lanzados con el diálogo de siempre, LanzarConjuro.tsx, sobre su «sombra»: lanzadorCriatura.ts); y sus pasivas, que
// se leen y, si son manuales, se encienden. Pulsar una acción la resuelve entera (ataqueCriatura.ts): ataque, daño con
// resistencias, salvaciones, estados, PV y recursos.

import { useMemo, useState } from 'react';
import type { Actor } from '../../domain/actor';
import { accionResoluble, datosAccionCriatura, motivoNoPuede } from '../../domain/ataqueCriatura';
import { automatizacionDe, costeLegendario, espaciosLibres, pasivaEncendida } from '../../domain/fichaCriatura';
import { candidatosObjetivo } from '../../domain/hudMesa';
import { conSombra, conjurosCriatura } from '../../domain/lanzadorCriatura';
import { legendariasMax } from '../../domain/monstruo';
import type { Criatura, HabilidadCriatura, HabilidadPj, Instancia } from '../../domain/tipos';
import { actorDe } from '../../domain/actor';
import { useCofre } from '../../store/cofre';
import { useObjetivo } from '../../store/objetivo';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { CasillaEspacios } from '../EspaciosConjuro';
import { IconoRasgo } from '../glifos';
import { UI } from '../iconos';
import { DialogoLanzar } from '../LanzarConjuro';
import { Esquinas, Icono } from '../piezas';
import { fichaHabilidad, useInfoHud } from '../mesa/InfoHud';
import { bonosDeHoja } from '../../domain/lanzamiento';
import { hoja as hojaDe } from '../../domain/hoja';
import { useAccionesCriatura } from '../mesa/accionesCriatura';
import { casillasDe, fichaDeActor } from '../../domain/fichas';
import { distanciaEntre } from '../../domain/movimiento';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { fichaAccionCriatura, IconoCriatura, SECCIONES, seccionDe } from './piezasCriatura';
import { TallerCriatura } from './TallerCriatura';
import { AnunciarConjuro } from '../mesa/CombateMesa';
import { useMenuContextual } from '../Menu';
import { costesCriatura, costesHabilidad, sinPagar } from '../../domain/costesBarra';
import { CostesIcono } from '../mesa/CostesIcono';
import { IconoComun, useAccionesComunes } from '../mesa/MovimientoBarra';
import '../../styles/criatura.css';

export function BarraCriatura({ a }: { a: Actor }) {
  const { estado, usarLegendaria, anunciarConjuro } = useCofre();
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const info = useInfoHud();
  const acc = useAccionesCriatura();
  const objetivo = useObjetivo();
  const [eligiendo, setEligiendo] = useState<HabilidadCriatura | null>(null);
  const [lanzando, setLanzando] = useState<HabilidadPj | null>(null);
  const [taller, setTaller] = useState(false);
  const i = (estado.instancias ?? []).find((x) => x.id === a.id);
  const c = a.plantilla;
  const comunes = useAccionesComunes(a);
  const sombra = useMemo(() => (i && c?.lanzador ? conSombra(estado, i.id) : null), [estado, i, c?.lanzador]);
  if (!i || !c) return <p className="mesa-vacio bm-sin">Esta criatura no tiene ficha en el bestiario.</p>;

  const resultado = (r: { ok: true; texto: string; tras?: Promise<void> } | { ok: false; motivo: string }) => {
    if (!r.ok) { avisar(r.motivo, true); return; }
    avisar(r.texto);
    r.tras?.catch((e: unknown) => avisar((e as Error).message, true));
  };
  const usar = (h: HabilidadCriatura, objetivos: string[], modo?: 'ventaja' | 'desventaja' | null) =>
    resultado(acc.usar({ instanciaId: i.id, habilidadId: h.id, objetivos, objetivosA5: objetivosA5EnTablero(estado, i.id, objetivos), ...(modo ? { modo } : {}) }));
  const pulsar = (h: HabilidadCriatura) => {
    const motivo = motivoNoPuede(estado, i, h);
    if (motivo) { avisar(motivo, true); return; }
    const d = datosAccionCriatura(c, h);
    if (!accionResoluble(d)) { usar(h, []); return; }
    // Con un objetivo marcado en el tablero y una acción de un solo objetivo, va directa
    if (d.objetivos === 1 && objetivo && objetivo !== i.id && actorDe(estado, objetivo)) { usar(h, [objetivo]); return; }
    setEligiendo(h);
  };

  const legMax = legendariasMax(estado, i);
  const legUsadas = i.legendarias?.usadas ?? 0;
  const grupos = SECCIONES.filter((s) => s.id !== 'pasiva').map((s) => ({ s, habs: c.habilidades.filter((h) => h.tipo !== 'rasgo' && h.nombre && seccionDe(h) === s.id) })).filter((g) => g.habs.length);
  const pasivas = c.habilidades.filter((h) => h.tipo === 'rasgo' && h.nombre);
  const conjuros = conjurosCriatura(c);
  const slots = espaciosLibres(c, i);
  const bonos = sombra ? bonosDeHoja(hojaDe(sombra.e, sombra.sombra)) : null;

  return (
    <div className="bcr" role="group" aria-label={`La ficha de ${a.nombre}`}>
      {grupos.map(({ s, habs }) => (
        <div key={s.id} className="bcr-sec">
          <span>
            {s.titulo}
            {s.id === 'legendaria' && legMax > 0 && (
              <span className="bcr-leg" role="group" aria-label={`Acciones legendarias: ${legMax - legUsadas} de ${legMax}`}>
                {Array.from({ length: legMax }, (_, n) => {
                  const libre = n < legMax - legUsadas;
                  return <button key={n} type="button" className={libre ? 'libre' : ''} aria-label={libre ? 'Gastar una acción legendaria' : 'Devolver una acción legendaria'}
                    onClick={() => { const e = usarLegendaria(i.id, libre ? 1 : -1); if (e) avisar(e, true); }} />;
                })}
              </span>
            )}
          </span>
          <div className="bcr-iconos">
            {habs.map((h) => {
              const motivo = motivoNoPuede(estado, i, h);
              const usos = h.usosMax ? h.usosMax - (i.usosGastados?.[h.id] ?? 0) : null;
              return (
                <button key={h.id} type="button" className={`bcr-boton ${s.id} ${motivo ? 'agotado' : ''}`} aria-label={h.nombre} onClick={() => pulsar(h)}
                  {...info(() => fichaAccionCriatura(c, h, { i, aviso: motivo, ayuda: 'Clic: usar' }))}>
                  <IconoCriatura c={c} h={h} tam={46} />
                  <CostesIcono costes={costesCriatura(estado, i.id, h)} />
                  {s.id === 'legendaria' && costeLegendario(h) > 1 && <span className="bcr-coste">{costeLegendario(h)}</span>}
                  {usos !== null && <span className="bcr-cuenta">{usos}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {conjuros.length > 0 && sombra && bonos && (
        <div className="bcr-sec">
          <span>Conjuros</span>
          {slots.length > 0 && (
            <div className="bcr-iconos">
              {slots.map((x) => (
                <CasillaEspacios key={x.nivel} nivel={x.nivel} max={x.max} usados={x.max - x.quedan} nombre={`Nivel ${x.nivel}`}
                  onPip={(lleno) => { const e = acc.espacios(i.id, x.nivel, Math.max(0, Math.min(x.max, x.max - x.quedan + (lleno ? 1 : -1)))); if (e) avisar(e, true); }} />
              ))}
            </div>
          )}
          <div className="bcr-iconos">
            {conjuros.map((h) => {
              const sinEspacio = !!h.conjuro?.nivel && !slots.some((x) => x.nivel >= (h.conjuro?.nivel ?? 0) && x.quedan > 0);
              const costes = costesHabilidad(estado, i.id, h);
              return (
                <button key={h.id} type="button" className={`bcr-boton conjuro ${sinEspacio || sinPagar(costes) ? 'agotado' : ''}`} aria-label={h.nombre} onClick={() => setLanzando(h)}
                  {...info(() => fichaHabilidad(h, bonosDeHoja(hojaDe(sombra.e, sombra.sombra), h), { agotado: sinEspacio, ayuda: 'Clic: lanzar' }))}>
                  <IconoRasgo h={h} tam={46} />
                  <CostesIcono costes={costes} />
                </button>
              );
            })}
          </div>
        </div>
      )}
      {pasivas.length > 0 && (
        <div className="bcr-sec">
          <span>Pasivas</span>
          <div className="bcr-iconos">
            {pasivas.map((h) => {
              const manual = automatizacionDe(h) === 'manual';
              const on = manual && pasivaEncendida(i, h);
              return (
                <button key={h.id} type="button" className={`bcr-boton pasiva ${manual ? 'manual' : ''} ${on ? 'on' : ''}`} aria-label={h.nombre} aria-pressed={manual ? on : undefined}
                  onClick={manual ? () => { const e = acc.pasiva(i.id, h.id, !on); if (e) avisar(e, true); } : undefined}
                  {...info(() => fichaAccionCriatura(c, h, { i, ayuda: manual ? (on ? 'Clic: apagar' : 'Clic: encender') : undefined }))}>
                  <IconoCriatura c={c} h={h} tam={46} />
                </button>
              );
            })}
          </div>
        </div>
      )}
      {comunes.length > 0 && (
        <div className="bcr-sec">
          <span>Comunes</span>
          <div className="bcr-iconos">
            {comunes.map((x) => (
              <button key={x.c.id} type="button" className={`bcr-boton comun ${x.on ? 'on' : ''} ${sinPagar(x.costes) ? 'agotado' : ''}`} aria-label={x.c.nombre}
                onClick={() => x.hacer(false)} onContextMenu={x.conAdicional ? (e) => { e.preventDefault(); x.hacer(true); } : undefined}
                {...info(x.ficha)}>
                <IconoComun c={x.c} tam={40} />
                <CostesIcono costes={x.costes} />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="bcr-lado">
        <button type="button" className="btn sec peq" onClick={() => setTaller(true)}><Icono d={UI.lapiz} size={14} />Ficha</button>
        {!c.lanzador && (
          <button type="button" className="btn sec peq" title="Un conjuro que no está en su ficha: sale su tarjeta en el registro y, a quien pueda, el Contrahechizo"
            onClick={(ev) => menu(ev, [{ titulo: `${a.nombre} lanza un conjuro` }, { nodo: <AnunciarConjuro onAnunciar={(nombre, nivel) => { const e = anunciarConjuro(a.id, nombre, nivel); if (e) avisar(e, true); }} /> }])}>
            ✦ Anunciar conjuro
          </button>
        )}
        {(i.espaciosGastados?.some(Boolean) || i.usosGastados || i.recargando?.length) && (
          <button type="button" className="btn sec peq" title="Repone sus espacios, usos y recargas (tras un descanso)" onClick={() => { const e = acc.reponer(i.id); if (e) avisar(e, true); }}>Reponer</button>
        )}
      </div>
      {eligiendo && <DialogoObjetivos c={c} i={i} h={eligiendo} onCerrar={() => setEligiendo(null)} onUsar={(ids, modo) => { setEligiendo(null); usar(eligiendo, ids, modo); }} />}
      {lanzando && sombra && (
        <DialogoLanzar p={sombra.sombra} h={lanzando} onCerrar={() => setLanzando(null)} criatura={{ estado: sombra.e, lanzar: (el) => { const r = acc.lanzar(el); if (r.ok) r.tras.catch((e: unknown) => avisar((e as Error).message, true)); return r; } }} />
      )}
      {taller && i.criaturaId && <TallerCriatura criaturaId={i.criaturaId} instanciaId={i.id} onCerrar={() => setTaller(false)} />}
    </div>
  );
}

/** Los críticos automáticos de parálisis e inconsciencia solo cuentan si las fichas están a 5 pies. */
function objetivosA5EnTablero(estado: ReturnType<typeof useCofre>['estado'], atacanteId: string, objetivos: string[]): string[] {
  const escenaId = estado.mesa?.activa;
  if (!escenaId) return [];
  const origen = fichaDeActor(estado, escenaId, atacanteId);
  if (!origen) return [];
  const huella = (f: NonNullable<typeof origen>) => ({ ...f, ...casillasDe(estado, f) });
  const a = huella(origen);
  const diagonal = reglasMesaDe(estado).diagonales;
  return objetivos.filter((id) => {
    const destino = fichaDeActor(estado, escenaId, id);
    if (!destino) return false;
    const horizontal = distanciaEntre(a, huella(destino), diagonal);
    const vertical = Math.abs((origen.altura ?? 0) - (destino.altura ?? 0));
    return Math.hypot(horizontal, vertical) <= 5;
  });
}

/** Elegir a quién va la acción (los del tablero), y ventaja o desventaja a mano. */
function DialogoObjetivos({ c, i, h, onCerrar, onUsar }: {
  c: Criatura; i: Instancia; h: HabilidadCriatura; onCerrar: () => void; onUsar: (ids: string[], modo: 'ventaja' | 'desventaja' | null) => void;
}) {
  const { estado } = useCofre();
  const marcado = useObjetivo();
  useEscape(onCerrar);
  const d = datosAccionCriatura(c, h);
  const max = d.objetivos;
  const candidatos = candidatosObjetivo(estado, i.id, true).filter((x) => x.id !== i.id || max === 0);
  const [elegidos, setElegidos] = useState<string[]>(() => (marcado && candidatos.some((x) => x.id === marcado) ? [marcado] : []));
  const [modo, setModo] = useState<'ventaja' | 'desventaja' | null>(null);
  const alternar = (id: string) => setElegidos((l) => (l.includes(id) ? l.filter((x) => x !== id) : max === 1 ? [id] : max > 0 && l.length >= max ? l : [...l, id]));
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="bcr-ob-t" className="panel dialogo bcr-objetivos" style={{ position: 'absolute', left: 'calc(50% - 200px)', top: 260, width: 400, padding: '20px 24px', zIndex: 40 }}>
        <Esquinas />
        <h2 id="bcr-ob-t" style={{ margin: 0, font: '600 22px var(--f-titulo)' }}>{h.nombre}</h2>
        <span className="ed-nota">{max === 0 ? 'Todos los que estén en el área' : max === 1 ? 'Un objetivo' : `Hasta ${max} objetivos`}</span>
        {candidatos.map((x) => {
          const act = actorDe(estado, x.id);
          return (
            <label key={x.id}>
              <input type={max === 1 ? 'radio' : 'checkbox'} name="bcr-ob" checked={elegidos.includes(x.id)} onChange={() => alternar(x.id)} />
              {act?.nombre ?? x.id}
            </label>
          );
        })}
        {d.ataque !== undefined && (
          <div className="chips" role="radiogroup" aria-label="Ventaja">
            {([[null, 'Normal'], ['ventaja', 'Ventaja'], ['desventaja', 'Desventaja']] as const).map(([v, t]) => (
              <button key={t} type="button" role="radio" aria-checked={modo === v} className={`chip ${modo === v ? 'on' : ''}`} onClick={() => setModo(v)}>{t}</button>
            ))}
          </div>
        )}
        <div className="chips">
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!elegidos.length} onClick={() => onUsar(elegidos, modo)}>Usar</button>
        </div>
      </section>
    </Capa>
  );
}
