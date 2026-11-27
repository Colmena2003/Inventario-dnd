// Diálogo para lanzar un conjuro: el espacio (con los que quedan de cada nivel), lo que hace a ese nivel y a quién.
// Todo lo calcula el dominio (lanzamiento.ts); aquí solo se elige. Si el rasgo es de antes de la automatización,
// sus datos se toman de su ficha del compendio al abrir el diálogo.

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { cargarCompendio } from '../data/compendio';
import { espaciosDe, opcionesDe, type OpcionLanzamiento } from '../domain/conjuros';
import { espaciosDeObjetos } from '../domain/conjurosObjeto';
import { CasillaEspacios } from './EspaciosConjuro';
import type { EntradaConjuro } from '../domain/compendio';
import { hoja } from '../domain/hoja';
import { hechizoResuelto, motivoNoLanzar, vistaLanzamiento } from '../domain/lanzamiento';
import { primerNombre } from '../domain/reglas';
import type { HabilidadPj, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useChat } from './chatCtx';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { CosteConIcono, PreguntaGasto } from './IconoAccion';
import { leerAlcance, textoArea } from '../domain/alcances';
import { textoEnPies } from '../domain/distancias';
import { gastoAPreguntar } from '../domain/economia';
import { Esquinas, Icono, iniciales } from './piezas';
import { edicionPj } from '../domain/ediciones';

const clave = (o: OpcionLanzamiento) => `${o.pacto ? 'p' : o.ritual ? 'r' : o.gratis ? 'g' : o.innato ? 'i' : 'e'}${o.nivel}`;
/** Con tantos, es que vale para toda la party. */
const SIN_LIMITE = 20;

export function DialogoLanzar({ p, h, onCerrar }: { p: Personaje; h: HabilidadPj; onCerrar: () => void }) {
  const { estado, lanzarHechizo } = useCofre();
  const avisar = useAvisar();
  const chat = useChat();
  useEscape(onCerrar);

  const [entrada, setEntrada] = useState<EntradaConjuro | undefined>();
  useEffect(() => {
    if (h.conjuro?.tipo || !h.compendioId) return;
    let vivo = true;
    void cargarCompendio().then((l) => { if (vivo) setEntrada(l.find((x) => x.id === h.compendioId) as EntradaConjuro | undefined); }).catch(() => { /* se lanza con lo que hay en la ficha */ });
    return () => { vivo = false; };
  }, [h.conjuro?.tipo, h.compendioId]);
  const hechizo = useMemo(() => hechizoResuelto(h, entrada), [h, entrada]);
  const c = hechizo.conjuro!;

  const extra = useMemo(() => espaciosDeObjetos(estado, p), [estado, p]);
  const opciones = opcionesDe(p, hechizo, extra, edicionPj(estado, p));
  const { niveles: casillas, pacto } = espaciosDe(p, extra, edicionPj(estado, p));
  const [espacio, setEspacio] = useState(() => (opciones[0] ? clave(opciones[0]) : ''));
  const opcion = opciones.find((o) => clave(o) === espacio) ?? opciones[0];
  const nivel = opcion?.nivel ?? c.nivel;

  const [elegido, setElegido] = useState<string | undefined>();
  const vista = vistaLanzamiento(estado, p, hechizo, nivel, elegido);
  const { tipo: tipoObjetivo, excluyeLanzador } = vista.objetivos;
  const [marcados, setMarcados] = useState<string[]>([]);
  const [gastaSi, setGastaSi] = useState(true);
  // El área, si el alcance no la dice ya entre paréntesis («Personal (cono de 15 pies)»)
  const area = hechizo.conjuro?.alcance?.includes('(') ? undefined : leerAlcance(hechizo.conjuro?.alcance, hechizo.descripcion).area;
  // Lo normal es lanzarlo sobre uno mismo: sale marcado si se puede
  useEffect(() => { if (tipoObjetivo === 'aliado' && !excluyeLanzador) setMarcados((m) => (m.length ? m : [p.id])); }, [tipoObjetivo, excluyeLanzador, p.id]);

  const enZona = tipoObjetivo === 'punto';
  const elegibles = tipoObjetivo === 'aliado' || (enZona && !!hechizo.tiradas?.some((t) => t.tipo === 'dano'));
  const limite = enZona ? Infinity : vista.maximo;
  const alternar = (id: string) => setMarcados((m) => {
    if (m.includes(id)) return m.filter((x) => x !== id);
    if (m.length < limite) return [...m, id];
    // Con un solo objetivo, tocar otro retrato lo cambia
    return limite === 1 ? [id] : m;
  });

  const eleccion = { lanzadorId: p.id, hechizo, nivel, pacto: opcion?.pacto, ritual: opcion?.ritual, ...(opcion?.gratis ? { gratis: true } : {}), objetivos: elegibles ? marcados : [], elegido };
  const motivo = motivoNoLanzar(estado, eleccion);

  const gasto = gastoAPreguntar(estado, p.id, hechizo.id);
  const lanzar = () => {
    const r = lanzarHechizo(eleccion, gasto && !gastaSi ? { sinGasto: true } : {});
    if (!r.ok) { avisar(r.motivo, true); return; }
    if (!chat.abierto) chat.abrir('registro');
    avisar(r.texto);
    onCerrar();
  };

  const estadoPv = (q: Personaje) => { const hq = hoja(estado, q); return `${hq.pvActual}/${hq.pvMax.total} PV · CA ${hq.ca.total}`; };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="lz-t" className="panel lz">
        <Esquinas />
        <header className="lz-cab">
          <span className="lz-ic" aria-hidden="true">{hechizo.iconoUrl ? <img src={hechizo.iconoUrl} alt="" /> : <Icono d={UI.rayo} size={26} />}</span>
          <div>
            <h2 id="lz-t">{hechizo.nombre}</h2>
            <small>
              {!c.nivel && 'Truco · '}{hechizo.coste ? <CosteConIcono coste={hechizo.coste} /> : c.nivel ? `Nivel ${c.nivel}` : null}
              {c.alcance && ` · ${textoEnPies(c.alcance)}`}{area && ` · ${textoArea(area)}`}
            </small>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        {(c.nivel > 0 || c.innato) && opcion && (
          <div className="lz-bloque">
            <h3>{c.innato ? 'Innato' : 'Espacio'}</h3>
            <div className="lz-espacios" role="radiogroup" aria-label="Espacio de conjuro">
              {opciones.filter((o) => o.ritual || o.innato || o.gratis).map((o) => (
                <button key={clave(o)} type="button" role="radio" aria-checked={clave(o) === clave(opcion)} className={`lz-sin ${o.gratis ? 'gratis' : ''} ${clave(o) === clave(opcion) ? 'on' : ''}`} onClick={() => setEspacio(clave(o))}>
                  <b>{o.ritual ? 'Ritual' : o.gratis ? 'Gratis' : '✦'}</b>
                  <small>{o.ritual ? 'Sin espacio · +10 min' : Number.isFinite(o.libres) ? `${o.libres} ${o.libres === 1 ? 'uso' : 'usos'}${o.gratis ? ' sin espacio' : ''}` : 'A voluntad'}</small>
                </button>
              ))}
              {/* Los espacios, como en la ficha: cada nivel que alcanza es una casilla; las agotadas no se eligen */}
              {casillas.filter((n) => n.nivel >= c.nivel && !c.innato).map((n) => {
                const o = opciones.find((x) => !x.pacto && !x.ritual && !x.gratis && !x.innato && x.nivel === n.nivel);
                return (
                  <CasillaEspacios
                    key={`e${n.nivel}`} nivel={n.nivel} max={n.max} usados={n.usados} extra={n.extra} nombre={`Nivel ${n.nivel}`}
                    elegida={!!o && clave(o) === clave(opcion)} onElegir={() => { if (o) setEspacio(clave(o)); }}
                  />
                );
              })}
              {pacto && pacto.nivel >= c.nivel && !c.innato && (() => {
                const o = opciones.find((x) => x.pacto);
                return <CasillaEspacios nivel={pacto.nivel} max={pacto.max} usados={pacto.usados} tono="pacto" nombre={`Magia del pacto, nivel ${pacto.nivel}`} elegida={!!o && clave(o) === clave(opcion)} onElegir={() => { if (o) setEspacio(clave(o)); }} />;
              })()}
            </div>
          </div>
        )}

        {c.elige && (
          <div className="lz-bloque">
            <h3>{c.elige.titulo}</h3>
            <div className="chips">
              {c.elige.opciones.map((o) => <button key={o} type="button" className={`chip ${elegido === o ? 'on' : ''}`} aria-pressed={elegido === o} onClick={() => setElegido(o)}>{o}</button>)}
            </div>
          </div>
        )}

        {(vista.lineas.length > 0 || vista.efecto) && (
          <ul className="lz-hace" aria-label="Lo que hace a este nivel">
            {vista.lineas.map((l) => <li key={l}>{l}</li>)}
            {vista.efecto && <li className="efecto">{vista.efecto}</li>}
            {vista.pasivas?.map((x) => <li key={x} className="pasiva">{x}</li>)}
          </ul>
        )}

        <div className="lz-bloque">
          <h3>
            {tipoObjetivo === 'aliado' ? `Objetivos${vista.maximo >= SIN_LIMITE ? '' : ` (${marcados.length}/${vista.maximo})`}`
              : enZona ? 'Zona' : tipoObjetivo === 'yo' ? 'Objetivo' : 'Objetivos'}
          </h3>
          {tipoObjetivo === 'yo' && <p>{primerNombre(p.nombre)}: solo sobre sí.</p>}
          {tipoObjetivo === 'enemigo' && <p>Hasta {vista.maximo} {vista.maximo === 1 ? 'criatura' : 'criaturas'}. La tarjeta deja el resultado y la CD, y lo aplica la mesa.</p>}
          {enZona && <p>{elegibles ? 'Marca a los aliados atrapados: tirarán su salvación y recibirán el daño. A los demás los aplica la mesa.' : 'Afecta a quien esté dentro: lo aplica la mesa.'}</p>}
          {elegibles && (
            <div className="lz-pjs" role="group" aria-label="Personajes">
              {estado.personajes.map((q) => {
                const on = marcados.includes(q.id);
                const prohibido = tipoObjetivo === 'aliado' && !!excluyeLanzador && q.id === p.id;
                return (
                  <button
                    key={q.id} type="button" role="checkbox" aria-checked={on} disabled={prohibido || (!on && marcados.length >= limite && limite !== 1)}
                    className={on ? 'on' : ''} style={{ '--c': q.color } as CSSProperties} onClick={() => alternar(q.id)} title={estadoPv(q)}
                  >
                    <span className="lz-retrato">{q.imagenUrl ? <img src={q.imagenUrl} alt="" /> : iniciales(q.nombre)}</span>
                    <b>{primerNombre(q.nombre)}</b>
                    <small>{estadoPv(q)}</small>
                  </button>
                );
              })}
              {tipoObjetivo === 'aliado' && vista.maximo >= SIN_LIMITE && (
                <button type="button" className="lz-todos" onClick={() => setMarcados(estado.personajes.map((q) => q.id))}>Toda la party</button>
              )}
            </div>
          )}
        </div>

        {vista.termina && <p className="lz-aviso">Dejará de concentrarse en {vista.termina}.</p>}
        {c.pendiente && <p className="lz-pendiente"><b>Para la mesa:</b> {c.pendiente}</p>}

        <footer className="ed-pie">
          {motivo && <span className="lz-falta" role="status">{motivo}</span>}
          <span style={{ flex: 1 }} />
          {gasto && <PreguntaGasto recurso={gasto} si={gastaSi} onCambiar={setGastaSi} />}
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!!motivo} onClick={lanzar}><Icono d={UI.rayo} size={15} />Lanzar</button>
        </footer>
      </section>
    </Capa>
  );
}
