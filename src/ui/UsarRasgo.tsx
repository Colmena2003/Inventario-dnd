// Diálogo para usar un rasgo que la app sabe resolver (domain/rasgosAuto.ts): se elige qué hacer con él, a quién, con
// qué espacio y, si gasta de una reserva como Imposición de manos, cuántos puntos. Sale con lo más probable ya puesto:
// el más herido de la party y lo que le falta. Al confirmar, se gasta, se cura o se aplica el efecto y queda la
// tarjeta en el registro.

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';

const DialogoForma = ventanaDiferida('la Forma salvaje', () => import('./FormaSalvaje').then((m) => m.DialogoForma));
const DialogoInfundir = ventanaDiferida('la infusión', () => import('./Infundir').then((m) => m.DialogoInfundir));
const DialogoRevelacion = ventanaDiferida('la revelación', () => import('./RevelacionAasimar').then((m) => m.DialogoRevelacion));
import { actorDe, tipoDano } from '../domain/actor';
import { reglasMesaDe } from '../domain/reglasMesa';
import { modoVida } from '../domain/vidaToken';
import { Token } from './Token';
import { traeCompanero } from '../domain/companeros';
import { condicionDe } from '../domain/condiciones';
import { opcionesLanzamiento, type OpcionLanzamiento } from '../domain/conjuros';
import { nombreCar } from '../domain/habilidades';
import { hoja } from '../domain/hoja';
import { prepararRasgo, quedanDe, RECURSO_TEXTO, type RecetaRasgo } from '../domain/rasgosAuto';
import { primerNombre } from '../domain/reglas';
import type { Estado, HabilidadPj, InvocaDe, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { textoCritico } from '../domain/dados';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useChat } from './chatCtx';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { CosteConIcono, PreguntaGasto } from './IconoAccion';
import { gastoAPreguntar } from '../domain/economia';
import { Esquinas, Icono } from './piezas';
import { DANO, IconoRasgo } from './glifos';
import { ElegirDeRaza } from './ElegirDeRaza';
import { usePedirArea } from './mesa/AreaMesa';
import { criaturasCerca } from '../domain/formasAasimar';
import { fichaDeActor } from '../domain/fichas';
import { escenaDe } from '../domain/escenas';
import { CartasEleccion } from './CartasEleccion';
import { ElegirCompanero } from './ElegirInvocacion';
import { iconoBg3DeNombre } from './iconosBg3';
import { costeDeRasgo } from '../domain/circulosDruida';
import '../styles/formaSalvaje.css';
import { edicionPj } from '../domain/ediciones';
import { eleccionesDeRaza } from '../domain/elegirRaza';
import { candidatosObjetivo } from '../domain/hudMesa';
import { ventanaDiferida } from './pantallaDiferida';
import { EntradaNumero } from './EntradaNumero';

const faltaDe = (e: Estado, p: Personaje) => Math.max(0, hoja(e, p).pvMax.total - p.pvActual);

/** Quien más lo necesita: el de menos vida en proporción; si nadie está herido, quien lo usa. */
function masHerido(e: Estado, p: Personaje): string {
  const heridos = e.personajes.filter((q) => faltaDe(e, q) > 0);
  if (!heridos.length) return p.id;
  const parte = (q: Personaje) => q.pvActual / hoja(e, q).pvMax.total;
  return heridos.reduce((a, b) => (parte(b) < parte(a) ? b : a)).id;
}

const claveEspacio = (o: OpcionLanzamiento) => `${o.nivel}${o.pacto ? 'p' : ''}`;

/** `inicial`: lo que ya se sabe al abrirlo desde la tarjeta de un ataque (Castigo divino tras un crítico). */
type PropsRasgo = { p: Personaje; h: HabilidadPj; receta: RecetaRasgo; onCerrar: () => void; inicial?: { critico?: boolean; objetivoId?: string } };

/** Forma salvaje (FormaSalvaje.tsx), la Revelación del aasimar (RevelacionAasimar.tsx) y las infusiones del artífice (Infundir.tsx) tienen su propia ventana; los demás rasgos con receta, esta. */
export function DialogoRasgo(props: PropsRasgo) {
  if (props.receta.id === 'forma-salvaje') return <Suspense fallback={null}><DialogoForma p={props.p} h={props.h} onCerrar={props.onCerrar} /></Suspense>;
  if (props.receta.id === 'infundir') return <Suspense fallback={null}><DialogoInfundir p={props.p} h={props.h} onCerrar={props.onCerrar} /></Suspense>;
  if (props.receta.id === 'revelacion') return <Suspense fallback={null}><DialogoRevelacion p={props.p} h={props.h} receta={props.receta} onCerrar={props.onCerrar} /></Suspense>;
  // El rasgo de ahora, no el de cuando se abrió: lo que se elige dentro (su dragón, sus mejoras) cambia la ventana
  return <DialogoReceta {...props} h={props.p.habilidades?.find((x) => x.id === props.h.id) ?? props.h} />;
}

function DialogoReceta({ p, h, receta, onCerrar, inicial }: PropsRasgo) {
  const { estado, usarRasgo, quitarEfecto, rol } = useCofre();
  const avisar = useAvisar();
  const chat = useChat();
  useEscape(onCerrar);

  const [opcionId, setOpcionId] = useState(receta.opciones?.[0]?.id);
  const opcion = receta.opciones?.find((o) => o.id === opcionId) ?? receta.opciones?.[0];
  const alcance = opcion?.objetivos ?? receta.objetivos;
  const [objetivoId, setObjetivoId] = useState(() => (alcance === 'aliado' ? masHerido(estado, p) : p.id));
  const candidatos = alcance === 'otro' ? estado.personajes.filter((q) => q.id !== p.id) : estado.personajes;
  const objetivo = candidatos.find((q) => q.id === objetivoId) ?? candidatos[0] ?? p;
  const quedan = quedanDe(h, receta);
  const falta = faltaDe(estado, objetivo);
  const [puntos, setPuntos] = useState(0);
  const [veneno, setVeneno] = useState(false);
  const [gratis, setGratis] = useState(false);
  const [critico, setCritico] = useState(!!inicial?.critico);
  const [extra, setExtra] = useState(false);
  const [menos, setMenos] = useState(0);
  const [gastaSi, setGastaSi] = useState(true);
  // Ayuda de la tierra: además del daño, a quién cura (nadie, si no hay heridos)
  const [curadoId, setCuradoId] = useState(() => { const id = masHerido(estado, p); return faltaDe(estado, estado.personajes.find((q) => q.id === id) ?? p) > 0 ? id : ''; });
  const conCartas = !!receta.opciones?.every((o) => o.icono);
  const [claveEsp, setClaveEsp] = useState<string | null>(null);
  // Contra enemigos con salvación: a qué criaturas (tiran solas la suya). Expulsar, a todas las que quiera; lo demás, a una
  const cercaDe = (o: typeof opcion): string[] => {
    // Desde la tarjeta de un ataque, a quien ha golpeado
    const golpeado = inicial?.objetivoId;
    if (golpeado && o?.marca && candidatosObjetivo(estado, p.id, rol?.tipo === 'dm').some((c) => c.id === golpeado && !c.esPersonaje)) return [golpeado];
    if (!o?.radio) return [];
    const ids = criaturasCerca(estado, p.id, o.radio, o.soloContrarios).filter((id) => candidatosObjetivo(estado, p.id, rol?.tipo === 'dm').some((c) => c.id === id && !c.esPersonaje));
    // A una sola: sale marcada si no hay otra
    return o.varias || ids.length === 1 ? ids : [];
  };
  const [criaturas, setCriaturas] = useState<string[]>(() => cercaDe(opcion));
  // El aliento y lo que sale en cono o en línea: se apunta en el mapa, y el clic que lo fija ya lo usa
  const pedirArea = usePedirArea();
  const [apuntando, setApuntando] = useState(false);
  const escenaId = pedirArea ? escenaDe(estado, p.id)?.id : undefined;
  const enMapa = !!escenaId && !!fichaDeActor(estado, escenaId, p.id);
  // El compañero que trae (el defensor, la bestia, el draco…)
  const [traido, setTraido] = useState<InvocaDe | null>(null);
  // Los demás aliados a los que alcanza (Vínculo alentador, Manto de inspiración): salen marcados los que caben
  const [tambien, setTambien] = useState<string[]>([]);
  const envenenado = objetivo.condiciones.some((c) => condicionDe(c) === 'envenenado');
  const quitaVeneno = veneno && envenenado && receta.costeVeneno != null;
  const libres = Math.min(opcion?.tope ?? 999, Math.max(0, (quedan ?? 99) - (quitaVeneno ? receta.costeVeneno! : 0)));
  const eligePuntos = !!receta.reserva || !!opcion?.libre;

  // Al cambiar de objetivo, se propone justo lo que le falta (sin pasarse de la reserva)
  useEffect(() => {
    if (receta.reserva) setPuntos(Math.min(falta, libres));
    // Solo al elegir objetivo o el veneno: después manda lo que escriba el jugador
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objetivoId, quitaVeneno]);

  const varios = opcion?.varios;
  const alternarAliado = (id: string) => {
    if (id === objetivo.id) { if (tambien.length) { setObjetivoId(tambien[0]); setTambien((xs) => xs.slice(1)); } return; }
    setTambien((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : xs.length + 1 < (varios ?? 1) ? [...xs, id] : xs));
  };
  useEffect(() => {
    if (varios) setTambien(candidatos.filter((q) => q.id !== objetivo.id).slice(0, Math.max(0, varios - 1)).map((q) => q.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opcionId]);

  // Al cambiar de opción: una que cura sale con el más herido, y una de gasto libre, con un punto
  useEffect(() => {
    if (opcion?.objetivos === 'aliado') setObjetivoId(masHerido(estado, p));
    if (opcion?.libre) setPuntos(Math.min(1, libres));
    setCriaturas(cercaDe(opcion));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opcionId]);

  const gastaEspacio = (!!receta.castigo && !gratis) || !!opcion?.conEspacio || opcion?.accion === 'convertir';
  const espacios = gastaEspacio ? opcionesLanzamiento(p, opcion?.espacioMin ?? 1, [], edicionPj(estado, p)).filter((o) => o.pacto || !receta.castigo?.pacto) : [];
  const espacio = espacios.find((o) => claveEspacio(o) === claveEsp) ?? espacios[0];

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const trae = useMemo(() => (opcion?.trae && !opcion.bloqueo ? traeCompanero(opcion.trae, p, edicionPj(estado, p), hoja(estado, p)) : null), [opcion?.trae, opcion?.bloqueo, estado, p]);

  const eleccion = {
    personajeId: p.id, habilidadId: h.id, ...(receta.cura ? (curadoId ? { objetivoId: curadoId } : {}) : { objetivoId: objetivo.id }),
    ...(opcion ? { opcion: opcion.id } : {}),
    ...(eligePuntos ? { puntos } : {}),
    ...(quitaVeneno ? { quitarVeneno: true } : {}),
    ...(espacio ? { espacio: { nivel: espacio.nivel, pacto: espacio.pacto } } : {}),
    ...(gratis ? { gratis: true } : {}),
    ...(critico ? { critico: true } : {}),
    ...(extra ? { extra: true } : {}),
    ...(menos ? { menos } : {}),
    ...(trae && traido ? { invoca: traido } : {}),
    ...(criaturas.length ? { criaturas } : {}),
    ...(varios && tambien.length ? { tambien } : {}),
  };
  const prueba = prepararRasgo(estado, eleccion);
  const motivo = prueba.ok ? null : prueba.motivo;

  const gasto = opcion?.sinAccion ? null : gastoAPreguntar(estado, p.id, h.id);
  const terminar = () => { quitarEfecto(p.id, receta.activo!.id); avisar(`Termina ${receta.activo!.nombre}`); onCerrar(); };
  const apuntar = async (id = opcion?.id) => {
    const o = receta.opciones?.find((x) => x.id === id);
    if (!pedirArea || !o?.area) return;
    setApuntando(true);
    const color = DANO[tipoDano(o.etiqueta ?? '') ?? '']?.color ?? '#e9a64a';
    const puesta = await pedirArea({ nombre: `${h.nombre}${receta.opciones!.length > 1 ? ` (${o.texto.toLowerCase()})` : ''}`, area: o.area, personal: true, lanzadorId: p.id, color });
    setApuntando(false);
    if (!puesta) { if ((receta.opciones?.length ?? 0) < 2) onCerrar(); return; }
    usar({ ...eleccion, opcion: o.id, criaturas: puesta.ids.filter((x) => x !== p.id), estallido: { escenaId: puesta.escenaId, plantilla: puesta.plantilla, color } });
  };
  // Con una sola forma y nada más que elegir, se apunta nada más abrir
  const yaApuntado = useRef(false);
  const directo = enMapa && !!opcion?.area && receta.opciones?.length === 1 && !motivo && !gasto && !eleccionesDeRaza(p, h).length;
  useEffect(() => {
    if (!directo || yaApuntado.current) return;
    yaApuntado.current = true;
    void apuntar();
  }, [directo]); // eslint-disable-line react-hooks/exhaustive-deps
  const usar = (con: Parameters<typeof usarRasgo>[0] = eleccion) => {
    const r = usarRasgo(con, gasto && !gastaSi ? { sinGasto: true } : {});
    if (!r.ok) { avisar(r.motivo, true); return; }
    chat.ensenar();
    avisar(r.texto);
    onCerrar();
  };

  const estadoPv = (q: Personaje) => { const hq = hoja(estado, q); return `${hq.pvActual}/${hq.pvMax.total} PV`; };
  const paso = (d: number) => setPuntos((n) => Math.max(0, Math.min(libres, n + d)));
  const coste = opcion?.sinAccion ? undefined : opcion?.recurso ? RECURSO_TEXTO[opcion.recurso] : costeDeRasgo(h);
  const maximo = receta.paga?.max ?? h.usosMax ?? receta.usos?.max;
  const salvacion = opcion?.salvacion;
  const conCriaturas = alcance === 'enemigo' && (salvacion?.cd != null || !!opcion?.marca);
  const variasCriaturas = opcion?.id === 'expulsar' || !!opcion?.varias;
  const enemigos = conCriaturas ? candidatosObjetivo(estado, p.id, rol?.tipo === 'dm').filter((c) => c.id !== p.id && !c.esPersonaje).reverse() : [];
  // Todas sus formas se apuntan en el mapa: cada carta ya empieza a apuntar
  const cartasApuntan = enMapa && !motivo && !!receta.opciones?.every((o) => o.area);
  if (apuntando) return null;
  const alternarCriatura = (id: string) => setCriaturas((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : variasCriaturas ? (opcion?.maxCriaturas && xs.length >= opcion.maxCriaturas ? [...xs.slice(1), id] : [...xs, id]) : [id]));

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="rz-t" className="panel lz">
        <Esquinas />
        <header className="lz-cab">
          <span className="lz-ic" aria-hidden="true"><IconoRasgo h={h} tam={h.iconoUrl ? undefined : 30} /></span>
          <div>
            <h2 id="rz-t">{h.nombre}</h2>
            <small>{coste ? <CosteConIcono coste={coste} /> : 'Rasgo'}{quedan != null && !receta.sinUso && !receta.castigo && ` · quedan ${quedan}${receta.pagaForma != null ? ' usos de Forma salvaje' : receta.paga ? ` de ${maximo} ${receta.paga.unidad}` : maximo ? ` de ${maximo}` : ''}`}</small>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        {receta.activo && (
          <div className="fs-actual">
            <span className="fs-token"><IconoRasgo h={{ nombre: receta.activo.nombre }} tam={40} /></span>
            <div><b>{receta.activo.nombre}</b><small>Activa ahora</small></div>
            <button type="button" className="btn sec" onClick={terminar}>Terminar</button>
          </div>
        )}

        <ElegirDeRaza p={p} h={h} />

        {receta.opciones && !((receta.id === 'texto' || receta.id === 'reserva') && receta.opciones.length === 1) && ((receta.opciones.length > 1 || !conCartas)) && (
          <div className="lz-bloque">
            {conCartas ? (
              <CartasEleccion titulo={cartasApuntan ? 'Elige y apunta en el mapa' : 'Qué hace'} conTexto {...(cartasApuntan ? { onPulsar: (id: string) => { setOpcionId(id); void apuntar(id); } } : { valor: opcion?.id, onElegir: setOpcionId })}
                opciones={receta.opciones.map((o) => ({ valor: o.id, nombre: `${o.texto}${o.coste === 0 && !o.conEspacio && quedan != null ? ' (sin gastar uso)' : ''}`, texto: o.lema, imagen: iconoBg3DeNombre(o.icono) ?? undefined }))} />
            ) : <>
            <h3>Qué hace</h3>
            <div className="chips" role="radiogroup" aria-label="Opciones del rasgo">
              {receta.opciones.map((o) => (
                <button key={o.id} type="button" role="radio" aria-checked={o.id === opcionId} className={`chip ${o.id === opcionId ? 'on' : ''}`} onClick={() => setOpcionId(o.id)}>
                  {o.texto}{o.coste ? ` (${o.coste})` : ''}
                </button>
              ))}
            </div>
            </>}
          </div>
        )}

        <ul className="lz-hace">
          <li>{conCartas ? receta.lema : opcion?.lema ?? receta.lema}</li>
          {prueba.ok && prueba.plan.formula && <li className="efecto">Tira {prueba.plan.formula}</li>}
          {salvacion && <li className="efecto">Salvación de {nombreCar(salvacion.car)}, CD {salvacion.cd ?? '?'}{salvacion.exito ? `; si la supera: ${opcion?.exitoConDano ? 'solo el daño' : salvacion.exito}` : ''}</li>}
        </ul>

        {opcion?.descripcion && <p className="or-comun">{opcion.descripcion}</p>}

        {trae && <ElegirCompanero key={opcion!.trae} trae={trae} edicion={edicionPj(estado, p)} valor={traido} onValor={setTraido} />}

        {receta.castigo?.gratis && (
          <div className="lz-bloque">
            <label className="rz-veneno">
              <input type="checkbox" checked={gratis} disabled={quedan === 0} onChange={(e) => setGratis(e.target.checked)} />
              Sin gastar espacio ({quedan ? '1 vez por descanso largo' : 'ya usado: vuelve con un descanso largo'})
            </label>
          </div>
        )}

        {espacios.length > 0 && espacio && (
          <div className="lz-bloque">
            <h3>Espacio</h3>
            <div className="lz-espacios" role="radiogroup" aria-label="Espacio de conjuro">
              {espacios.map((o) => {
                const on = claveEspacio(o) === claveEspacio(espacio);
                return (
                  <button key={claveEspacio(o)} type="button" role="radio" aria-checked={on} className={`lz-sin ${on ? 'on' : ''}`} onClick={() => setClaveEsp(claveEspacio(o))}>
                    <b>{o.nivel}</b>
                    <small>{o.pacto ? 'Pacto · ' : ''}{o.libres} {o.libres === 1 ? 'libre' : 'libres'}</small>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {(receta.critico || receta.extra || receta.menosDados) && (
          <div className="lz-bloque rz-ataque">
            {receta.critico && (
              <label className="rz-veneno">
                <input type="checkbox" checked={critico} onChange={(e) => setCritico(e.target.checked)} />
                El ataque ha sido crítico ({textoCritico(undefined, reglasMesaDe(estado).critico)})
              </label>
            )}
            {receta.extra && (
              <label className="rz-veneno">
                <input type="checkbox" checked={extra} onChange={(e) => setExtra(e.target.checked)} />
                {receta.extra.texto}
              </label>
            )}
            {receta.menosDados && receta.menosDados.max > 0 && (
              <div className="rz-puntos rz-menos">
                <span>{receta.menosDados.texto}</span>
                <button type="button" className="ibtn" aria-label="Un dado menos" disabled={menos <= 0} onClick={() => setMenos((n) => n - 1)}><Icono d={UI.menos} /></button>
                <output aria-live="polite">{menos}</output>
                <button type="button" className="ibtn" aria-label="Un dado más" disabled={menos >= receta.menosDados.max} onClick={() => setMenos((n) => n + 1)}><Icono d={UI.mas} /></button>
              </div>
            )}
          </div>
        )}

        {alcance !== 'yo' || !receta.opciones ? (
          <div className="lz-bloque">
            <h3>{alcance === 'yo' || alcance === 'enemigo' ? 'Objetivo' : 'A quién'}</h3>
            {alcance === 'yo' && <p>{primerNombre(p.nombre)}: solo sobre sí.</p>}
            {alcance === 'enemigo' && !enemigos.length && <p>{opcion?.marca ? 'No hay ninguna criatura en juego a la que marcar.' : <>Un enemigo: la tarjeta deja {salvacion ? 'la CD' : 'los dados'} y lo aplica la mesa.</>}</p>}
            {enemigos.length > 0 && (
              <>
                <p>{variasCriaturas ? 'Marca a las criaturas que alcanza' : 'Marca a la criatura'}{opcion?.marca ? '.' : <>: tirará sola su salvación{criaturas.length ? '' : ' (sin marcar, lo aplica la mesa)'}.</>}</p>
                <div className="lz-fila" role="group" aria-label="Criaturas">
                  {enemigos.map((c) => {
                    const a = actorDe(estado, c.id);
                    if (!a) return null;
                    const on = criaturas.includes(c.id);
                    return (
                      <button key={c.id} type="button" role="checkbox" aria-checked={on} className={`lz-obj ${c.afiliacion} ${on ? 'on' : ''}`}
                        onClick={() => alternarCriatura(c.id)} aria-label={a.nombre}>
                        <span className="lz-obj-token">
                          <Token nombre={a.nombre} token={a.tokenUrl} tam={56} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                            modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm: rol?.tipo === 'dm', esPersonaje: false })} bando={c.afiliacion} caido={a.caido} seleccionado={on} />
                          <i className="lz-obj-sello" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>
                        </span>
                        <b>{a.nombre}</b>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {(alcance === 'aliado' || alcance === 'otro') && (
              candidatos.length ? (
                <>
                {varios && candidatos.length > 1 && <p>Marca a quién alcanza{varios < candidatos.length ? ` (hasta ${varios})` : ''}.</p>}
                <div className="lz-fila" role={varios ? 'group' : 'radiogroup'} aria-label="Personajes">
                  {candidatos.map((q) => {
                    const a = actorDe(estado, q.id);
                    const on = q.id === objetivo.id || (!!varios && tambien.includes(q.id));
                    return (
                      <button key={q.id} type="button" role={varios ? 'checkbox' : 'radio'} aria-checked={on} className={`lz-obj party ${on ? 'on' : ''}`}
                        onClick={() => (varios ? alternarAliado(q.id) : setObjetivoId(q.id))} aria-label={`${q.nombre} · ${estadoPv(q)}`}>
                        <span className="lz-obj-token">
                          <Token nombre={q.nombre} token={a?.tokenUrl ?? q.tokenUrl} color={q.color} tam={56} pv={a?.pvActual ?? q.pvActual} max={a?.pvMax ?? q.pvMax} temp={a?.pvTemporales}
                            modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm: true, esPersonaje: true })} bando="party" caido={a?.caido} seleccionado={on} />
                          <i className="lz-obj-sello" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>
                        </span>
                        <b>{q.id === p.id ? `${primerNombre(q.nombre)} (tú)` : primerNombre(q.nombre)}</b>
                        <small>{estadoPv(q)}</small>
                      </button>
                    );
                  })}
                </div>
                </>
              ) : <p>Hace falta otro personaje en la party.</p>
            )}
          </div>
        ) : null}

        {receta.cura && (
          <div className="lz-bloque">
            <h3>A quién cura ({receta.cura})</h3>
            <div className="chips" role="radiogroup" aria-label="A quién cura">
              {estado.personajes.map((q) => <button key={q.id} type="button" role="radio" aria-checked={curadoId === q.id} className={`chip ${curadoId === q.id ? 'on' : ''}`} onClick={() => setCuradoId(q.id)}>{primerNombre(q.nombre)} · {estadoPv(q)}</button>)}
              <button type="button" role="radio" aria-checked={!curadoId} className={`chip ${curadoId ? '' : 'on'}`} onClick={() => setCuradoId('')}>A nadie</button>
            </div>
          </div>
        )}

        {eligePuntos && (
          <div className="lz-bloque">
            <h3>{opcion?.dadoPorPunto ? 'Dados que gasta' : 'Puntos que gasta'}</h3>
            <div className="rz-puntos">
              <button type="button" className="ibtn" aria-label="Un punto menos" disabled={puntos <= 0} onClick={() => paso(-1)}><Icono d={UI.menos} /></button>
              <EntradaNumero
                min={0} max={libres} inputMode="numeric" aria-label="Puntos" value={puntos}
                onChange={(e) => setPuntos(Math.max(0, Math.min(libres, Math.floor(Number(e.target.value) || 0))))}
              />
              <button type="button" className="ibtn" aria-label="Un punto más" disabled={puntos >= libres} onClick={() => paso(1)}><Icono d={UI.mas} /></button>
              {receta.reserva && <button type="button" className="chip" disabled={!falta || !libres} onClick={() => setPuntos(Math.min(falta, libres))}>Lo que le falta ({falta})</button>}
            </div>
            {receta.costeVeneno != null && envenenado && (
              <label className="rz-veneno">
                <input type="checkbox" checked={veneno} onChange={(e) => setVeneno(e.target.checked)} />
                Quitarle Envenenado ({receta.costeVeneno} puntos)
              </label>
            )}
          </div>
        )}

        <footer className="ed-pie">
          {motivo && <span className="lz-falta" role="status">{motivo}</span>}
          <span style={{ flex: 1 }} />
          {gasto && <PreguntaGasto recurso={gasto} si={gastaSi} onCambiar={setGastaSi} />}
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          {enMapa && opcion?.area && !cartasApuntan && <button type="button" className="btn pri" disabled={!!motivo} onClick={() => void apuntar()}>Apuntar en el mapa</button>}
          <button type="button" className="btn pri" disabled={!!motivo} onClick={() => usar()}><Icono d={UI.rayo} size={15} />Usar</button>
        </footer>
      </section>
    </Capa>
  );
}
