// La barra de mano de la Mesa (A5.9), con la composición de la de Baldur's Gate 3: a la izquierda el token (vida y CA
// dentro) y las armas que lleva equipadas; en medio la rejilla de acciones, conjuros y objetos, por grupos, con una
// cresta encima con la acción, la adicional, la reacción y los espacios de conjuro por nivel; a la derecha el candado
// de edición, más y menos filas (1 a 5), Pasar turno y el cofre; y, flotando encima, la franja de los efectos que le
// afectan. Todo sale de la ficha (domain/barraMano.ts); cómo la ha colocado cada uno se guarda en su navegador.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent, type ReactNode } from 'react';
import { actorDe, type Actor } from '../../domain/actor';
import {
  cambiarFilas, columnasGrupo, contenidoBarra, devolverEntrada, FILAS_MAX, FILAS_MIN, GRUPOS_BARRA, idHab, idObj, leerDisposicion,
  moverEntrada, ordenarGrupo, quitarEntrada, type DisposicionBarra, type GrupoBarra,
} from '../../domain/barraMano';
import { espaciosDe, nivelDeConjuro, opcionesDe } from '../../domain/conjuros';
import { conjurosDeObjetos, espaciosDeObjetos } from '../../domain/conjurosObjeto';
import { tiradasDe } from '../../domain/habilidades';
import { hoja as hojaDe, type AtaqueArma } from '../../domain/hoja';
import { bonosDeHoja } from '../../domain/lanzamiento';
import type { HabilidadPj, Objeto, Personaje } from '../../domain/tipos';
import { textoDuracion } from '../../domain/uso';
import { modoVidaPorDefecto } from '../../domain/vidaToken';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { CasillaEspacios, ROMANO } from '../EspaciosConjuro';
import { estiloTipo, textoBoton, textoOpcion, useAccionesRasgo, useTirarRasgo } from '../Habilidades';
import { IconoAccion } from '../IconoAccion';
import { imagenCondicion } from '../IconoCondicion';
import { UI } from '../iconos';
import { DADOS, JUEGO } from '../iconosJuego';
import { DialogoLanzar } from '../LanzarConjuro';
import { useMenuContextual } from '../Menu';
import { Icono, IconoObjeto } from '../piezas';
import { TiroAtaque } from '../TirarArma';
import { Token } from '../Token';

const clave = (pjId: string) => `cofre:barra-mano:${pjId}`;

/** A quién enseña la barra: un jugador, a su personaje; el Máster, a quien le toca. */
export function useQuienBarra(esDm: boolean) {
  const { estado, rol } = useCofre();
  const enc = estado.encuentro;
  const turno = enc?.activo ? enc.turno : null;
  const propio = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  const id = propio?.id ?? (esDm ? turno : null);
  return {
    id, turno, propio, enc,
    a: id ? actorDe(estado, id) : undefined,
    pj: id ? estado.personajes.find((p) => p.id === id) : undefined,
    teToca: !!propio && turno === propio.id,
  };
}

/** Cómo ha colocado la barra este navegador para ese personaje (filas, orden y lo quitado). */
export function useDisposicionBarra(pjId: string | null | undefined) {
  const leer = () => { try { return leerDisposicion(pjId ? localStorage.getItem(clave(pjId)) : null); } catch { return leerDisposicion(null); } };
  const [d, setD] = useState<DisposicionBarra>(leer);
  // Otro personaje (el Máster sigue los turnos): su colocación
  useEffect(() => { setD(leer()); }, [pjId]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambiar = (f: (d: DisposicionBarra) => DisposicionBarra) => setD((x) => {
    const n = f(x);
    if (pjId) { try { localStorage.setItem(clave(pjId), JSON.stringify(n)); } catch { /* solo esta sesión */ } }
    return n;
  });
  return [d, cambiar] as const;
}

interface Props {
  esDm: boolean;
  abierta: boolean;
  compacto: boolean;
  onAlternar: () => void;
  onCofre: () => void;
  disposicion: DisposicionBarra;
  onDisposicion: (f: (d: DisposicionBarra) => DisposicionBarra) => void;
}

export function BarraMano({ esDm, abierta, compacto, onAlternar, onCofre, disposicion, onDisposicion }: Props) {
  const { pasarTurno, terminarTurno } = useCofre();
  const avisar = useAvisar();
  const { a, pj, propio, teToca, turno, enc, id } = useQuienBarra(esDm);
  const [editando, setEditando] = useState(false);
  const puedePasar = esDm ? !!enc?.activo : teToca;
  const pasar = () => {
    const error = esDm ? pasarTurno(1) : propio ? terminarTurno(propio.id) : null;
    if (error) avisar(error, true);
  };
  const tituloPasar = !enc?.activo ? 'Pasar turno (sin combate)' : puedePasar ? (esDm ? 'Pasar al siguiente turno' : 'Terminar mi turno') : 'Pasar turno (aún no es tu turno)';

  const mando = (
    <div className="bm-mando">
      <button type="button" className={`bm-pasar ${teToca ? 'brilla' : ''}`} disabled={!puedePasar} onClick={pasar} title={tituloPasar} aria-label={esDm ? 'Pasar turno' : 'Terminar mi turno'}>
        <span className="bm-pasar-esfera">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" /></svg>
        </span>
      </button>
      <button type="button" className="bm-cofre" onClick={onCofre} title="Ir al cofre" aria-label="Ir al cofre">
        <Icono d={JUEGO.cofre} size={20} />
      </button>
    </div>
  );

  return (
    <div className={`mesa-tv-barra bm ${abierta ? 'abierta' : 'plegada'} ${editando ? 'editando' : ''}`} role="region" aria-label="Barra de mano">
      <button type="button" className="bm-asa" aria-expanded={abierta} title={abierta ? 'Plegar la barra de mano' : 'Abrir la barra de mano'} onClick={onAlternar}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="mesa-flecha"><path d="M6 15l6-6 6 6" /></svg>
      </button>
      {!abierta ? <div className="bm-cuerpo plegada">{mando}</div> : (
        <div className="bm-cuerpo" style={{ '--filas': disposicion.filas } as CSSProperties}>
          {a && <Efectos a={a} />}
          <div className="bm-izq">
            {a ? (
              <div className="bm-quien" title={`${a.nombre}${teToca ? ' · ¡te toca!' : esDm && !propio ? ' · le toca' : ''}`}>
                <Token nombre={a.nombre} imagen={a.imagenUrl} color={pj?.color} tam={compacto ? 66 : 104} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                  modoVida={modoVidaPorDefecto({ esDm, esPersonaje: !!pj })} ca={a.ca} bando={pj ? 'aliado' : 'enemigo'} turno={teToca || (esDm && !!turno && turno === id)} caido={a.caido} />
                {a.velocidad.caminar !== undefined && <span className="bm-vel" title="Velocidad"><b>{a.velocidad.caminar}</b> pies</span>}
              </div>
            ) : (
              <p className="mesa-vacio bm-sin">{esDm ? 'Cuando empiece el combate, aquí verás a quien le toque.' : 'Elige tu personaje para tener su barra de mano.'}</p>
            )}
            {pj && <Armas p={pj} />}
          </div>
          {pj ? <Centro p={pj} d={disposicion} onD={onDisposicion} editando={editando} /> : <CentroVacio filas={disposicion.filas} />}
          <div className="bm-controles" role="group" aria-label="Colocar la barra">
            <button type="button" className={`bm-ctl ${editando ? 'on' : ''}`} aria-pressed={editando} onClick={() => setEditando((v) => !v)} disabled={!pj}
              title={editando ? 'Bloquear la barra' : 'Desbloquear la barra: mover y quitar iconos'}>
              <Candado abierto={editando} />
            </button>
            <button type="button" className="bm-ctl" onClick={() => onDisposicion((d) => cambiarFilas(d, 1))} disabled={disposicion.filas >= FILAS_MAX} title="Una fila más">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg>
            </button>
            <button type="button" className="bm-ctl" onClick={() => onDisposicion((d) => cambiarFilas(d, -1))} disabled={disposicion.filas <= FILAS_MIN} title="Una fila menos">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
            </button>
          </div>
          {mando}
        </div>
      )}
    </div>
  );
}

function Candado({ abierto }: { abierto: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={abierto ? 'M8 10V7a4 4 0 0 1 7.6-1.7' : 'M8 10V7a4 4 0 0 1 8 0v3'} />
      <rect x="5.5" y="10" width="13" height="10" rx="1.5" />
      <path d="M12 14v2.5" />
    </svg>
  );
}

/** Las armas que lleva equipadas, junto al token: cuerpo a cuerpo arriba, a distancia y desarmado abajo. */
function Armas({ p }: { p: Personaje }) {
  const { estado } = useCofre();
  const h = useMemo(() => hojaDe(estado, p), [estado, p]);
  const de = (r: AtaqueArma['ranura'], i: number) => h.ataques.find((x) => x.ranura === r && x.indice === i);
  const casillas: { a?: AtaqueArma; vacia: string }[] = [
    { a: de('cuerpoACuerpo', 0), vacia: 'Mano principal: sin arma' },
    { a: de('cuerpoACuerpo', 1), vacia: 'Mano secundaria: sin arma' },
    { a: de('distancia', 0), vacia: 'A distancia: sin arma' },
    { a: h.desarmado, vacia: '' },
  ];
  return (
    <div className="bm-armas" role="group" aria-label="Armas equipadas">
      {casillas.map(({ a, vacia }, i) => {
        if (!a) return <span key={i} className="bm-casilla vacia" title={vacia} />;
        const o = estado.objetos.find((x) => x.id === a.objeto.id);
        return (
          <TiroAtaque key={i} p={p} a={a} className="bm-casilla bm-ic arma">
            {o?.imagenUrl ? <img src={o.imagenUrl} alt="" /> : o ? <IconoObjeto icono={o.icono} size={28} /> : <Icono d={UI.mano} size={26} />}
          </TiroAtaque>
        );
      })}
    </div>
  );
}

/** La franja de lo que le afecta ahora (condiciones, agotamiento y efectos temporales), flotando encima de la barra. */
function Efectos({ a }: { a: Actor }) {
  const { estado } = useCofre();
  const nombreDe = (id: string) => estado.personajes.find((p) => p.id === id)?.nombre;
  const lista: { clave: string; nombre: string; detalle?: string; conc?: boolean }[] = [
    ...a.condiciones.map((c) => ({ clave: `c:${c}`, nombre: c })),
    ...(a.agotamiento > 0 ? [{ clave: 'agot', nombre: `Agotamiento ${a.agotamiento}` }] : []),
    ...a.efectos.map((e) => ({ clave: `e:${e.id}`, nombre: e.nombre, detalle: [textoDuracion(e.duracion, nombreDe), e.origen].filter(Boolean).join(' · '), conc: e.concentracion })),
  ];
  if (!lista.length) return null;
  return (
    <ul className="bm-efectos" aria-label="Lo que le afecta">
      {lista.map((x) => {
        const img = imagenCondicion(x.nombre);
        return (
          <li key={x.clave} title={[x.nombre, x.detalle, x.conc ? 'concentración' : ''].filter(Boolean).join(' · ')}>
            {img ? <img src={img} alt="" draggable={false} /> : <span className="bm-runa">{x.nombre.slice(0, 2)}</span>}
            {x.conc && <i className="bm-conc" aria-hidden="true">C</i>}
            <span className="sr-only">{x.nombre}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Sin personaje (una criatura en su turno, o nadie): la misma bandeja, vacía. */
function CentroVacio({ filas }: { filas: number }) {
  return (
    <div className="bm-centro">
      <div className="bm-cresta"><Economia /></div>
      <div className="bm-bandeja">
        {GRUPOS_BARRA.map((g) => (
          <Grupo key={g.id} cols={1} filas={filas} titulo={g.nombre}>{null}</Grupo>
        ))}
      </div>
    </div>
  );
}

/** Acción, acción adicional y reacción: los iconos de siempre. */
const Economia = () => (
  <span className="bm-eco" aria-label="Acción, acción adicional y reacción">
    <IconoAccion tipo="accion" tam={22} /><IconoAccion tipo="adicional" tam={22} /><IconoAccion tipo="reaccion" tam={22} />
  </span>
);

function Grupo({ cols, filas, titulo, children, relleno = 0 }: { cols: number; filas: number; titulo: string; children: ReactNode; relleno?: number }) {
  const vacias = Math.max(0, cols * filas - relleno);
  return (
    <div className="bm-grupo" role="group" aria-label={titulo} style={{ '--cols': cols } as CSSProperties}>
      {children}
      {Array.from({ length: vacias }, (_, i) => <span key={`v${i}`} className="bm-casilla vacia" aria-hidden="true" />)}
    </div>
  );
}

/** La bandeja de la rejilla con la cresta encima, para un personaje. */
function Centro({ p, d, onD, editando }: { p: Personaje; d: DisposicionBarra; onD: (f: (d: DisposicionBarra) => DisposicionBarra) => void; editando: boolean }) {
  const { estado, usar } = useCofre();
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const tirar = useTirarRasgo();
  const h = useMemo(() => hojaDe(estado, p), [estado, p]);
  const bonos = useMemo(() => bonosDeHoja(h), [h]);
  const acciones = useAccionesRasgo(p, bonos);
  const extra = useMemo(() => espaciosDeObjetos(estado, p), [estado, p]);
  const deObjetos = useMemo(() => conjurosDeObjetos(estado, p), [estado, p]);
  const c = useMemo(() => contenidoBarra(p.habilidades ?? [], deObjetos, estado.objetos, p.id), [p.habilidades, deObjetos, estado.objetos, p.id]);
  const { niveles, pacto } = espaciosDe(p, extra, h.edicion);
  const [lanzando, setLanzando] = useState<HabilidadPj | null>(null);
  const arrastrado = useRef<{ id: string; grupo: GrupoBarra } | null>(null);

  const lanzar = (e: MouseEvent, x: HabilidadPj) => {
    if (!x.conjuro) { acciones.enviar(x); return; }
    const opciones = opcionesDe(p, x, extra, h.edicion);
    if (!opciones.length) { avisar(x.conjuro.innato ? `${x.nombre}: sin usos` : `${x.nombre}: no quedan espacios de nivel ${x.conjuro.nivel} o superior`, true); return; }
    if (acciones.automatico) { setLanzando(x); return; }
    if (opciones.length === 1) { acciones.lanzar(x, opciones[0]); return; }
    menu(e, [{ titulo: 'Lanzar con' }, ...opciones.map((o) => ({ texto: textoOpcion(o), icono: UI.rayo, onClick: () => acciones.lanzar(x, o) }))]);
  };
  const usarRasgo = (e: MouseEvent, x: HabilidadPj) => {
    menu(e, [
      { titulo: x.nombre },
      ...tiradasDe(x).map((t) => ({ texto: `Tirar ${textoBoton(t, bonos)}`, icono: DADOS.d20, onClick: () => tirar(p, x, t) })),
      ...(x.usosMax != null ? [{ texto: `Gastar un uso (quedan ${x.usos ?? x.usosMax})`, icono: UI.menos, onClick: () => { if (acciones.gastar(x, 1)) acciones.enviar(x); } }] : []),
      { texto: 'Enseñar en el registro', icono: UI.ojo, onClick: () => acciones.enviar(x) },
    ]);
  };
  const usarObjeto = (o: Objeto) => {
    const r = usar(o.id, p.id);
    if (r.ok) avisar(r.texto); else avisar(r.motivo, true);
  };

  type Celda = { id: string; nombre: string; icono: ReactNode; pista: string; agotado: boolean; numeral?: string; cuenta?: string; tinte?: string; accion: (e: MouseEvent) => void };
  const celdaHab = (x: HabilidadPj, conjuro: boolean): Celda => {
    const est = estiloTipo(x.tipo);
    const nivel = conjuro ? nivelDeConjuro(x) : 0;
    const usos = x.usosMax != null ? x.usos ?? x.usosMax : undefined;
    const agotado = conjuro ? !!x.conjuro && !opcionesDe(p, x, extra, h.edicion).length : usos === 0;
    return {
      id: idHab(x), nombre: x.nombre, tinte: est.c, agotado,
      icono: x.iconoUrl ? <img src={x.iconoUrl} alt="" loading="lazy" draggable={false} /> : <Icono d={est.d} size={24} />,
      pista: [x.nombre, x.coste, conjuro ? (nivel ? `nivel ${nivel}` : 'truco') : '', usos !== undefined ? `${usos}/${x.usosMax} usos` : '', agotado ? (conjuro ? 'sin espacios' : 'sin usos') : ''].filter(Boolean).join(' · '),
      numeral: conjuro && nivel ? ROMANO[nivel] : undefined,
      cuenta: usos !== undefined && (!conjuro || x.usosGratis) ? String(usos) : undefined,
      accion: (e) => (conjuro ? lanzar(e, x) : usarRasgo(e, x)),
    };
  };
  const celdaObj = (o: Objeto): Celda => ({
    id: idObj(o), nombre: o.nombre, agotado: o.cargasMax != null && (o.cargas ?? o.cargasMax) <= 0,
    icono: o.imagenUrl ? <img src={o.imagenUrl} alt="" draggable={false} /> : <IconoObjeto icono={o.icono} size={28} />,
    pista: [o.nombre, o.cargasMax != null ? `${o.cargas ?? o.cargasMax}/${o.cargasMax} cargas` : '', o.cantidad > 1 ? `×${o.cantidad}` : ''].filter(Boolean).join(' · '),
    cuenta: o.cargasMax != null ? String(o.cargas ?? o.cargasMax) : o.cantidad > 1 ? String(o.cantidad) : undefined,
    accion: () => usarObjeto(o),
  });
  const celdas: Record<GrupoBarra, Celda[]> = {
    acciones: c.acciones.map((x) => celdaHab(x, false)),
    conjuros: c.conjuros.map((x) => celdaHab(x, true)),
    objetos: c.objetos.map(celdaObj),
  };

  const soltar = (e: DragEvent, grupo: GrupoBarra, visibles: string[], sobre: string) => {
    e.preventDefault();
    const a = arrastrado.current;
    arrastrado.current = null;
    if (a && a.grupo === grupo) onD((x) => moverEntrada(x, grupo, visibles, a.id, sobre));
  };

  return (
    <div className="bm-centro">
      <div className="bm-cresta">
        <Economia />
        {(niveles.length > 0 || pacto) && (
          <span className="bm-espacios" role="group" aria-label="Espacios de conjuro">
            {niveles.map((e) => <CasillaEspacios key={e.nivel} nivel={e.nivel} max={e.max} usados={e.usados} extra={e.extra} nombre={`Nivel ${e.nivel}`} />)}
            {pacto && <CasillaEspacios nivel={pacto.nivel} max={pacto.max} usados={pacto.usados} tono="pacto" nombre={`Magia del pacto, nivel ${pacto.nivel}`} />}
          </span>
        )}
      </div>
      <div className="bm-bandeja">
        {GRUPOS_BARRA.map((g) => {
          const porId = new Map(celdas[g.id].map((x) => [x.id, x]));
          const { visibles, quitados } = ordenarGrupo(celdas[g.id].map((x) => x.id), d, g.id);
          const enRejilla = editando ? [...visibles, ...quitados] : visibles;
          const cols = columnasGrupo(enRejilla.length, d.filas);
          return (
            <Grupo key={g.id} cols={cols} filas={d.filas} titulo={g.nombre} relleno={enRejilla.length}>
              {enRejilla.map((idE) => {
                const x = porId.get(idE)!;
                const fuera = quitados.includes(idE);
                return (
                  <span key={idE} className={`bm-casilla bm-ic ${x.agotado ? 'agotado' : ''} ${fuera ? 'fuera' : ''}`} style={x.tinte ? { '--t': x.tinte } as CSSProperties : undefined}
                    draggable={editando && !fuera}
                    onDragStart={() => { arrastrado.current = { id: idE, grupo: g.id }; }}
                    onDragOver={(e) => { if (arrastrado.current?.grupo === g.id && !fuera) e.preventDefault(); }}
                    onDrop={(e) => soltar(e, g.id, visibles, idE)}>
                    <button type="button" className="bm-ic-btn" title={x.pista} aria-label={x.pista} disabled={editando}
                      onClick={(e) => x.accion(e)} onContextMenu={(e) => { e.preventDefault(); x.accion(e); }}>
                      {x.icono}
                      {x.numeral && <i className="bm-numeral">{x.numeral}</i>}
                      {x.cuenta && <b className="bm-cuenta">{x.cuenta}</b>}
                    </button>
                    {editando && (fuera
                      ? <button type="button" className="bm-quitar devolver" title={`Devolver ${x.nombre} a la barra`} aria-label={`Devolver ${x.nombre} a la barra`} onClick={() => onD((dd) => devolverEntrada(dd, idE))}>+</button>
                      : <button type="button" className="bm-quitar" title={`Quitar ${x.nombre} de la barra`} aria-label={`Quitar ${x.nombre} de la barra`} onClick={() => onD((dd) => quitarEntrada(dd, idE))}>×</button>)}
                  </span>
                );
              })}
            </Grupo>
          );
        })}
      </div>
      {lanzando && <DialogoLanzar p={p} h={lanzando} onCerrar={() => setLanzando(null)} />}
    </div>
  );
}
