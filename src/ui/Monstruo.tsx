// El monstruo en combate (docs/vtt/ANALISIS.md, A3.7): el bloque de estadísticas de una criatura del combate para el
// DM, con lo que se puede tirar de un clic. Sus acciones atacan (el daño se tira luego desde el registro, y desde ahí se
// aplica, A3.5) o tiran su daño; las salvaciones y pruebas, con sus bonos; y las acciones legendarias, con su contador
// (se recuperan al empezar su turno). Lo que se tira sale al registro con el nombre de la criatura (en privado, si está
// escondida). Todo se lee del bestiario (monstruo.ts): lo que no lleve números se queda como texto.

import { useState } from 'react';
import { actorDe, plantillaDe, salvacionesCriatura } from '../domain/actor';
import { TIPOS_HABILIDAD } from '../domain/bestiario';
import { ABREV_CAR } from '../domain/catalogo';
import { leerAccion, legendariasMax, prepararAtaque, prepararDano, prepararTiradaCriatura } from '../domain/monstruo';
import type { Caracteristica, HabilidadCriatura, Instancia } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { CosteConIcono } from './IconoAccion';
import { IconoCondicion } from './IconoCondicion';
import { condicionDe, type IdCondicion } from '../domain/condiciones';
import { DADOS } from './iconosJuego';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';

const CARS = Object.keys(ABREV_CAR) as Caracteristica[];
const signo = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export function PanelMonstruo({ instancia, onCerrar }: { instancia: Instancia; onCerrar: () => void }) {
  const { estado, tirarYAnotar, usarLegendaria } = useCofre();
  useEscape(onCerrar);
  const i = (estado.instancias ?? []).find((x) => x.id === instancia.id) ?? instancia;
  const a = actorDe(estado, i.id);
  const c = plantillaDe(estado, i);
  const [prueba, setPrueba] = useState(false);
  if (!a) return null;
  const salv = salvacionesCriatura(c);
  const max = legendariasMax(estado, i);
  const usadas = i.legendarias?.usadas ?? 0;
  const ids = [...new Set(a.condiciones.map(condicionDe).filter((x): x is IdCondicion => !!x))];
  const pct = Math.max(0, Math.min(100, Math.round((a.pvActual / Math.max(1, a.pvMax)) * 100)));

  const tirarCar = (car: Caracteristica) => {
    const t = prepararTiradaCriatura(estado, i.id, prueba ? 'prueba' : 'salvacion', car);
    if (t) void tirarYAnotar(t);
  };
  const atacar = (h: HabilidadCriatura) => {
    const r = prepararAtaque(estado, i.id, h);
    if (r) void tirarYAnotar(r.tirada, { ...(r.siguiente ? { siguiente: r.siguiente } : {}), rasgo: h.nombre });
  };
  const danar = (h: HabilidadCriatura) => { for (const t of prepararDano(estado, i.id, h)) void tirarYAnotar(t, { rasgo: h.nombre }); };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="mo-t" className="panel dialogo mo">
        <Esquinas />
        <button type="button" className="ibtn vo-cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        <header className="mo-cab">
          <span className="en-retrato" aria-hidden="true">{a.imagenUrl ? <img src={a.imagenUrl} alt="" /> : <Icono d={UI.calavera} />}</span>
          <div>
            <h2 id="mo-t">{a.nombre}</h2>
            <span>{[c?.tamano, c?.tipo, c?.desafio && `VD ${c.desafio}`].filter(Boolean).join(' · ') || 'Criatura'}{i.oculta ? ' · escondida: tira en privado' : ''}</span>
          </div>
        </header>

        <div className="mo-datos">
          <div><span>CA</span><b>{a.ca ?? '?'}</b></div>
          <div className="mo-pv">
            <span>PV</span><b>{a.pvActual}<small>/{a.pvMax}{a.pvTemporales ? ` +${a.pvTemporales}` : ''}</small></b>
            <i className="en-barra" aria-hidden="true"><span style={{ width: `${pct}%` }} /></i>
          </div>
          <div className="mo-vel"><span>Velocidad</span><b className="texto">{c?.velocidad ?? '?'}</b></div>
        </div>
        {(ids.length > 0 || a.condiciones.length > 0) && (
          <div className="mo-conds">
            {ids.map((id) => <span key={id} title={id}><IconoCondicion id={id} tam={22} /></span>)}
            {a.condiciones.filter((x) => !condicionDe(x)).map((x) => <span key={x} className="chip">{x}</span>)}
          </div>
        )}

        <section className="mo-sec">
          <h3 className="est-sec">
            <span className="chips mo-modo" role="radiogroup" aria-label="Qué tirar">
              <button type="button" role="radio" aria-checked={!prueba} className={`chip ${!prueba ? 'on' : ''}`} onClick={() => setPrueba(false)}>Salvaciones</button>
              <button type="button" role="radio" aria-checked={prueba} className={`chip ${prueba ? 'on' : ''}`} onClick={() => setPrueba(true)}>Pruebas</button>
            </span>
          </h3>
          <div className="mo-cars">
            {CARS.map((k) => {
              const v = c?.caracteristicas?.[k];
              const bono = prueba ? (v !== undefined ? Math.floor((v - 10) / 2) : 0) : salv[k] ?? 0;
              return (
                <button key={k} type="button" className="mo-car" title={`${prueba ? 'Prueba' : 'Salvación'} de ${ABREV_CAR[k]}`} onClick={() => tirarCar(k)}>
                  <span>{ABREV_CAR[k]}</span><b>{signo(bono)}</b><small>{v ?? '—'}</small>
                </button>
              );
            })}
          </div>
        </section>

        {max > 0 && (
          <section className="mo-sec mo-leg">
            <h3 className="est-sec">Acciones legendarias</h3>
            <div className="mo-leg-fila">
              {Array.from({ length: max }, (_, k) => <span key={k} className={`mo-gema ${k < max - usadas ? 'on' : ''}`} aria-hidden="true" />)}
              <span className="mo-leg-n">{max - usadas} de {max}</span>
              <button type="button" className="ibtn" aria-label="Gastar una" disabled={usadas >= max} onClick={() => usarLegendaria(i.id, 1)}><Icono d={UI.menos} /></button>
              <button type="button" className="ibtn" aria-label="Devolver una" disabled={usadas <= 0} onClick={() => usarLegendaria(i.id, -1)}><Icono d={UI.mas} /></button>
            </div>
          </section>
        )}

        <div className="mo-habs">
          {TIPOS_HABILIDAD.map((t) => {
            const habs = (c?.habilidades ?? []).filter((h) => h.tipo === t.id);
            if (!habs.length) return null;
            return (
              <section key={t.id} className="mo-sec">
                <h3 className="est-sec"><CosteConIcono coste={t.uno} texto={t.texto} /></h3>
                {habs.map((h) => {
                  const d = leerAccion(h);
                  return (
                    <div key={h.id} className="mo-hab">
                      <p>
                        <b>{h.nombre || t.uno}.</b>
                        {h.detalle && <span className="mo-det"> {h.detalle}</span>}
                        {h.descripcion && <span className="mo-desc"> {h.descripcion}</span>}
                      </p>
                      {(d.ataque !== undefined || d.danos.length > 0 || d.salvacion) && (
                        <div className="mo-botones">
                          {d.ataque !== undefined && (
                            <button type="button" className="apl-btn mo-btn" onClick={() => atacar(h)}><Icono d={DADOS.d20} size={13} />Atacar {signo(d.ataque)}</button>
                          )}
                          {d.ataque === undefined && d.danos.length > 0 && (
                            <button type="button" className="apl-btn mo-btn" onClick={() => danar(h)}><Icono d={DADOS.d6} size={13} />Daño {d.danos.map((x) => x.formula).join(' + ')}</button>
                          )}
                          {d.salvacion && <span className="mo-cd">Salvación de {ABREV_CAR[d.salvacion.car]} CD {d.salvacion.cd}</span>}
                          {d.alcance && (
                            <span className="mo-cd">
                              {[d.alcance.cuerpo && `Alcance ${d.alcance.cuerpo} pies`, d.alcance.distancia && `Distancia ${d.alcance.distancia}${d.alcance.largo ? `/${d.alcance.largo}` : ''} pies`].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            );
          })}
          {!c?.habilidades.length && <p className="en-vacio">Su ficha del bestiario no tiene acciones apuntadas.</p>}
        </div>
      </section>
    </Capa>
  );
}
