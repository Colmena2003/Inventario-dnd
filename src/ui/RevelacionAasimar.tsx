// Revelación celestial: la ventana en la que un aasimar elige su forma. Tres cartas grandes con lo que hace cada una y, en las
// que alcanzan a los de alrededor, a quién tiene ahora a 10 pies. Pulsar una carta transforma, sin más pasos. Ya transformado,
// la ventana sirve para sumar el daño de la forma a quien acaba de dañar y para volver a su aspecto. Las reglas, en
// domain/formasAasimar.ts.

import { useMemo, useState, type CSSProperties } from 'react';
import { actorDe } from '../domain/actor';
import { costeDeRasgo } from '../domain/circulosDruida';
import { edicionPj } from '../domain/ediciones';
import { criaturasCerca, FORMAS_AASIMAR, RADIO_REVELACION, revelacionActiva } from '../domain/formasAasimar';
import { candidatosObjetivo, type Candidato } from '../domain/hudMesa';
import { prepararRasgo, quedanDe, type OpcionRasgo, type RecetaRasgo } from '../domain/rasgosAuto';
import { reglasMesaDe } from '../domain/reglasMesa';
import type { HabilidadPj, Personaje } from '../domain/tipos';
import { textoDuracion } from '../domain/uso';
import { modoVida } from '../domain/vidaToken';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useChat } from './chatCtx';
import { useEscape } from './Dialogos';
import { IconoRasgo } from './glifos';
import { CosteConIcono } from './IconoAccion';
import { UI } from './iconos';
import { iconoBg3DeNombre } from './iconosBg3';
import { Esquinas, Icono } from './piezas';
import { Token } from './Token';
import '../styles/revelacion.css';

export function DialogoRevelacion({ p, h, receta, onCerrar }: { p: Personaje; h: HabilidadPj; receta: RecetaRasgo; onCerrar: () => void }) {
  const { estado, usarRasgo, rol } = useCofre();
  const avisar = useAvisar();
  const chat = useChat();
  useEscape(onCerrar);
  const esDm = rol?.tipo === 'dm';
  const ed = edicionPj(estado, p);
  const activa = revelacionActiva(p);
  const candidatos = useMemo(() => candidatosObjetivo(estado, p.id, esDm).filter((c) => c.id !== p.id), [estado, p.id, esDm]);
  const visibles = useMemo(() => new Set(candidatos.map((c) => c.id)), [candidatos]);
  // A quién alcanza cada forma ahora mismo. Una criatura que el jugador no ve no se le cuenta
  const cerca = useMemo(() => criaturasCerca(estado, p.id, RADIO_REVELACION).filter((id) => visibles.has(id)), [estado, p.id, visibles]);
  const contrarios = useMemo(() => criaturasCerca(estado, p.id, RADIO_REVELACION, true).filter((id) => visibles.has(id)), [estado, p.id, visibles]);
  const [asusta, setAsusta] = useState<string[]>(contrarios);
  const quedan = quedanDe(h, receta);

  const usar = (o: OpcionRasgo, criaturas?: string[]) => {
    const r = usarRasgo({ personajeId: p.id, habilidadId: h.id, opcion: o.id, ...(criaturas?.length ? { criaturas } : {}) });
    if (!r.ok) { avisar(r.motivo, true); return; }
    if (!chat.abierto) chat.abrir('registro');
    avisar(r.texto);
    onCerrar();
  };

  const token = (c: Candidato, on: boolean, pulsar?: () => void) => {
    const a = actorDe(estado, c.id);
    if (!a) return null;
    return (
      <button key={c.id} type="button" className={`rv-token ${on ? 'on' : ''}`} aria-pressed={on} disabled={!pulsar} title={a.nombre} aria-label={a.nombre} onClick={pulsar}>
        <Token nombre={a.nombre} token={a.tokenUrl} tam={44} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales} bando={c.afiliacion} caido={a.caido} seleccionado={on}
          modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm: esDm || c.esPersonaje, esPersonaje: c.esPersonaje })} />
        <small>{a.nombre.split(' ')[0]}</small>
      </button>
    );
  };
  const enemigos = candidatos.filter((c) => c.afiliacion !== 'party' && c.afiliacion !== 'aliado').reverse();
  const dano = receta.opciones?.find((o) => o.id === 'danar'), fin = receta.opciones?.find((o) => o.id === 'terminar');
  const forma = activa && FORMAS_AASIMAR.find((f) => activa.nombre.includes(f.texto));

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="rv-t" className={`panel lz rv ${activa ? 'rv-activa' : ''}`}>
        <Esquinas />
        <header className="lz-cab">
          <span className="lz-ic rv-ic" aria-hidden="true"><IconoRasgo h={h} tam={h.iconoUrl ? undefined : 30} /></span>
          <div>
            <h2 id="rv-t">{activa ? forma?.texto ?? h.nombre : 'Revelación celestial'}</h2>
            <small>
              {activa ? `Transformado · ${textoDuracion(activa.duracion)}` : <><CosteConIcono coste={costeDeRasgo(h) ?? 'Acción adicional'} /> · 1 minuto{quedan != null ? ` · ${quedan ? 'una vez por descanso largo' : 'gastada hasta el próximo descanso largo'}` : ''}</>}
            </small>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        {activa ? (
          <>
            {dano && (
              <div className="lz-bloque">
                <h3>+{dano.dados} {dano.etiqueta} a quien acabas de dañar</h3>
                <p>Una vez en cada turno tuyo. Con un arma también puedes sumarlo al tirar su daño.</p>
                {enemigos.length ? <div className="rv-tokens">{enemigos.map((c) => token(c, false, () => usar(dano, [c.id])))}</div> : <p>No hay ninguna criatura en juego.</p>}
              </div>
            )}
            <footer className="ed-pie">
              <span style={{ flex: 1 }} />
              {fin && <button type="button" className="btn sec" title={fin.lema} onClick={() => usar(fin)}>Volver a tu aspecto{fin.recurso ? ' (acción adicional)' : ''}</button>}
            </footer>
          </>
        ) : (
          <>
            <p className="rv-comun">{receta.lema.split('. ')[0]}.</p>
            <div className={`rv-formas n${receta.opciones?.length ?? 0}`}>
              {receta.opciones?.map((o) => {
                const f = FORMAS_AASIMAR.find((x) => x.id === o.id)!;
                const elegidas = o.id === 'sudario' ? asusta : [];
                const prueba = prepararRasgo(estado, { personajeId: p.id, habilidadId: h.id, opcion: o.id, ...(elegidas.length ? { criaturas: elegidas } : {}) }, {}, () => 1);
                const alcanza = o.id === 'sudario' ? enemigos.filter((c) => contrarios.includes(c.id) || asusta.includes(c.id) || !contrarios.length) : o.id === 'resplandor' ? candidatos.filter((c) => cerca.includes(c.id)) : [];
                return (
                  <article key={o.id} className={`rv-forma rv-${o.id}`} style={{ '--i': FORMAS_AASIMAR.indexOf(f) } as CSSProperties}>
                    <button type="button" className="rv-elegir" disabled={!prueba.ok} title={prueba.ok ? undefined : prueba.motivo} onClick={() => usar(o, elegidas)}>
                      <span className="rv-halo" aria-hidden="true"><img src={iconoBg3DeNombre(f.icono) ?? undefined} alt="" /></span>
                      <b>{f.texto}</b>
                      <i>{f.libro[ed]}</i>
                      <span className="rv-dano">+{receta.lema.match(/\+(\d+)/)?.[1]} {f.tipo} por turno</span>
                      <span className="rv-que">{o.lema}</span>
                    </button>
                    {o.id !== 'alas' && (
                      <div className="rv-alcanza">
                        <small>{alcanza.length ? (o.id === 'sudario' ? (contrarios.length ? 'A 10 pies: tiran su salvación' : 'Marca a quien esté a 10 pies') : 'Ahora mismo a 10 pies') : 'Nadie a 10 pies'}</small>
                        {alcanza.length > 0 && <div className="rv-tokens">{alcanza.map((c) => token(c, o.id === 'sudario' && asusta.includes(c.id), o.id === 'sudario' ? () => setAsusta((xs) => (xs.includes(c.id) ? xs.filter((x) => x !== c.id) : [...xs, c.id])) : undefined))}</div>}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            {receta.bloqueo && <p className="lz-aviso" role="status">{receta.bloqueo}</p>}
          </>
        )}
      </section>
    </Capa>
  );
}
