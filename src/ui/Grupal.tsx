// Pantalla 1 y 2 del diseño: vista grupal, con arrastre entre personajes, equipo y alijo.

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { hoja, type AtaqueArma } from '../domain/hoja';
import {
  cargaMaxDe, CLASE_RAREZA, conSigno, equipadoEn, fmtKg, inventarioDe, objetosDe, pesoAlijoKg, pesoPersonajeKg, primerNombre, totalEnPo,
} from '../domain/reglas';
import { nombreDe, ordenesDe } from '../domain/reglas';
import type { Personaje, TipoRanura } from '../domain/tipos';
import { usa } from '../domain/herramientas';
import { motivoSinPermiso, soloMirar } from '../domain/roles';
import { useCofre } from '../store/cofre';
import { useArrastre } from './arrastre';
import { BotonBolsaMonedas } from './BolsaMonedas';
import { useDobleClic } from './Dialogos';
import { UI, type ClaveIcono } from './iconos';
import { ClasesConIcono } from './clases';
import { useEditorPersonaje } from './editorPersonajeCtx';
import { useExportarIA } from './exportarIACtx';
import { BotonMenu, type OpcionMenu } from './Menu';
import { Esquinas, fmt1, fmtNum, Icono, IconoObjeto, Moneda, Orla } from './piezas';
import { DCHA, IZQ, RanuraEquipo, RejillaObjetos, Silueta, SILUETA_ARMA, useInteraccion } from './interaccion';
import { desglose } from './desglose';
import { useChat } from './chatCtx';
import { useEditor } from './editorCtx';
import { useLienzo } from './lienzo';
import { TiroAtaque, TiroDano } from './TirarArma';
import { DanoCorto } from './danoBg3';
import { VidaColumna } from './Vida';
import { MasAlLado } from './MasAlLado';
import { SinPersonajes } from './SinPersonajes';

// ── Pantalla ───────────────────────────────────────────────────────

/** Casillas por fila del alijo como mínimo: pocas, para dejar sitio a las columnas de los personajes. */
const POR_FILA_ALIJO = 4;
const FILAS_ALIJO = 12;
/** Casillas por fila de un personaje: 7 como mínimo; si sobra ancho, hasta 10. */
const POR_FILA_MIN = 7;
const POR_FILA_MAX = 10;
/** Hueco que se reserva siempre para la barra de desplazamiento de las rejillas: así no tapa la última casilla. */
const BARRA = 12;
/** Lo que ocupa una rejilla de `cols` casillas de `s` px con su barra, más el relleno del panel (8 + 8) y de la rejilla (4). */
const anchoPara = (cols: number, s: number) => cols * (s + 4) - 4 + 20 + BARRA;
/** Casillas que caben en un panel de ese ancho. */
const casillasEn = (ancho: number, s: number) => Math.floor((ancho - 20 - BARRA + 4) / (s + 4));

export function Grupal({ busqueda, onVerFicha, onInvitar }: { busqueda: string; onVerFicha: (personajeId: string) => void; onInvitar?: () => void }) {
  const { estado } = useCofre();
  const n = estado.personajes.length;
  const util = useLienzo().ancho - 148;
  /** Si caben `m` columnas (7 casillas) y el alijo (4) con ranuras de `s` px. */
  const caben = (m: number, s: number) => m * (anchoPara(POR_FILA_MIN, s) + 16) + anchoPara(POR_FILA_ALIJO, s) <= util;
  // Las columnas que se ven a la vez: todas si caben con las ranuras más pequeñas (36 px); si no, las que quepan, y
  // las demás se ven desplazando la fila de personajes en horizontal, por detrás del alijo, que nunca se tapa.
  let visibles = n;
  while (visibles > 1 && !caben(visibles, 36)) visibles--;
  const desplaza = visibles < n;
  // La ranura más grande con la que caben esas columnas y el alijo. Más de 52 px las ranuras de equipo ya no caben
  // junto a la figura.
  let slot = 52;
  while (slot > 36 && !caben(visibles, slot)) slot--;
  // Todo el ancho que sobra se usa: primero ensancha las columnas (más casillas por fila, hasta 10) y lo que
  // quede, el alijo. Así no quedan franjas vacías a los lados.
  const sobra = util - visibles * (anchoPara(POR_FILA_MIN, slot) + 16) - anchoPara(POR_FILA_ALIJO, slot);
  const anchoCol = visibles ? Math.min(anchoPara(POR_FILA_MAX, slot), anchoPara(POR_FILA_MIN, slot) + Math.max(0, Math.floor(sobra / visibles))) : 0;
  const anchoAlijo = util - visibles * (anchoCol + 16);
  const porFilaCol = casillasEn(anchoCol, slot);

  if (!n) {
    const alijo = anchoPara(POR_FILA_MIN, slot);
    return (
      <main className="grupal" style={{ '--slot': `${slot}px`, width: util } as CSSProperties}>
        <section className="panel grupal-vacio"><Esquinas /><SinPersonajes onInvitar={onInvitar} /></section>
        <Alijo busqueda={busqueda} ancho={alijo} porFila={POR_FILA_MIN} />
      </main>
    );
  }

  const columnas = estado.personajes.map((p, i) => (
    <Columna key={p.id} p={p} indice={i} ancho={anchoCol} porFila={porFilaCol} busqueda={busqueda} onVerFicha={onVerFicha} />
  ));
  return (
    <main className="grupal" style={{ '--slot': `${slot}px`, width: util } as CSSProperties}>
      {desplaza ? <FilaPjs ancho={visibles * (anchoCol + 16) - 16}>{columnas}</FilaPjs> : columnas}
      <Alijo busqueda={busqueda} ancho={anchoAlijo} porFila={Math.max(POR_FILA_ALIJO, casillasEn(anchoAlijo, slot))} />
    </main>
  );
}

/** Alto de la franja de abajo de la fila (la barra y un poco por encima) donde la rueda del ratón la mueve de lado. */
const FRANJA_RUEDA = 24;

/**
 * La fila de personajes cuando no caben todos: se desplaza de lado. Con el ratón sobre su barra de abajo, la rueda la
 * mueve a izquierda y derecha; en el resto, la rueda sigue moviendo lo de siempre (las rejillas de cada personaje).
 */
function FilaPjs({ ancho, children }: { ancho: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rueda = (e: WheelEvent) => {
      const r = el.getBoundingClientRect();
      // La franja se mide en píxeles de pantalla: el lienzo puede ir escalado
      const escala = r.height / el.offsetHeight || 1;
      if (e.clientY < r.bottom - FRANJA_RUEDA * escala || !e.deltaY || e.shiftKey) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 40 : 1);
    };
    // No pasiva: si no, no se puede evitar que la rueda mueva también otra cosa
    el.addEventListener('wheel', rueda, { passive: false });
    return () => el.removeEventListener('wheel', rueda);
  }, []);
  return (
    <div className="grupal-fila">
      <div ref={ref} className="grupal-pjs" style={{ width: ancho }}>{children}</div>
      <MasAlLado fila={ref} quienes="personajes a la derecha" />
    </div>
  );
}

// ── Columna de personaje ──────────────────────────────────────────

function Columna({ p, indice, ancho, porFila, busqueda, onVerFicha }: { p: Personaje; indice: number; ancho: number; porFila: number; busqueda: string; onVerFicha: (id: string) => void }) {
  const onDoble = useDobleClic();
  const { estado, rol, validar, ordenar } = useCofre();
  const { arrastre } = useInteraccion(busqueda, onDoble);
  const editor = useEditor();
  const editorPj = useEditorPersonaje();
  const chat = useChat();

  // Lo de dentro de las bolsas va en la ventana de cada bolsa
  const inventario = inventarioDe(estado, { tipo: 'personaje', id: p.id });
  const h = hoja(estado, p);
  const conPeso = usa(estado, 'peso');
  const peso = h.carga, max = h.cargaMax, tramo = h.tramo;
  const eq = (r: TipoRanura, i = 0) => equipadoEn(estado, p.id, r, i);
  const armaCaC = eq('cuerpoACuerpo', 0), armaDist = eq('distancia', 0);
  const atqM = h.ataques.find((a) => a.ranura === 'cuerpoACuerpo' && a.indice === 0);
  const atqR = h.ataques.find((a) => a.ranura === 'distancia' && a.indice === 0);
  // Bono y daño se tiran con un clic en la mesa de dados
  const tiros = (a: AtaqueArma | undefined) => (a ? (
    <>
      <TiroAtaque p={p} a={a}><b className={a.bono.desv?.length ? 'desv' : ''}>{conSigno(a.bono.total)}</b></TiroAtaque>
      <TiroDano p={p} a={a}><i><DanoCorto a={a} /></i></TiroDano>
    </>
  ) : <><b>—</b><i>—</i></>);
  const silueta = SILUETA_ARMA[(armaCaC ?? armaDist)?.icono as ClaveIcono];

  // Estado de arrastre de esta columna
  const clave = `pj:${p.id}`;
  const sobre = arrastre?.objetivo?.clave.startsWith(clave) ?? false;
  const v = arrastre ? validar(arrastre.objeto.id, { propietario: { tipo: 'personaje', id: p.id } }) : null;
  const esOrigen = arrastre?.objeto.propietario.tipo === 'personaje' && arrastre.objeto.propietario.id === p.id;
  const dueno = { tipo: 'personaje' as const, id: p.id };

  const paraIA = useExportarIA();
  const ajena = !!motivoSinPermiso(estado, rol, { personajeId: p.id }), mira = soloMirar(rol);
  const opciones: OpcionMenu[] = [
    { texto: 'Ver ficha completa', icono: UI.persona, onClick: () => onVerFicha(p.id) },
    ...(ajena ? [] : [{ texto: 'Editar personaje', icono: UI.lapiz, onClick: () => editorPj.editar(p) }]),
    // A un compañero se le puede dar algo nuevo; un espectador solo mira
    ...(mira ? [] : [
      { texto: 'Añadir objeto', icono: UI.mas, onClick: () => editor.nuevo({ propietario: dueno }) },
      { texto: 'Añadir bolsa', icono: UI.cofre, onClick: () => editor.nuevo({ propietario: dueno, contenedor: true }) },
    ]),
    { texto: 'Habilidades', icono: UI.estrella, onClick: () => chat.abrir('habilidades', p.id) },
    ...(paraIA.puede({ personajeId: p.id }) ? [{ texto: 'Exportar en texto (IA)', icono: UI.biblioteca, onClick: () => paraIA.abrir({ personajeId: p.id }) }] : []),
    ...(ajena ? [] : [
      { titulo: 'Ordenar inventario por' },
      ...ordenesDe(estado).map((o) => ({ texto: o.texto, icono: UI.ordenar, onClick: () => ordenar(dueno, o.id) })),
    ]),
  ];

  return (
    <article className={`panel columna ${p.imagenUrl ? 'con-fondo' : ''}`} aria-label={p.nombre} style={{ width: ancho, '--por-fila': porFila } as CSSProperties} data-drop={clave}>
      {p.imagenUrl && <img className="fondo-pj" src={p.imagenUrl} alt="" />}
      <Esquinas />
      {arrastre && !esOrigen && v && (
        <>
          <div className={`marco-drop ${v.ok ? 'ok' : 'mal'} ${sobre ? 'fuerte' : ''}`} />
          <div className={`insignia ${v.ok ? 'ok' : 'mal'}`}>
            <Icono d={v.ok ? UI.check : UI.cruz} />
            {v.ok
              ? `${sobre ? `Soltar en ${primerNombre(p.nombre)}` : 'Puede recibirlo'}${conPeso ? ` · ${fmt1(v.pesoNuevo ?? peso)} / ${max} kg` : ''}`
              : v.motivo}
          </div>
        </>
      )}

      <header className="col-cab">
        <BotonMenu className="ibtn" etiqueta={`Opciones de ${p.nombre}`} opciones={opciones}><Icono d={UI.menu} /></BotonMenu>
        <h2 title={p.nombre}>{p.nombre}</h2>
        <BotonBolsaMonedas bolsa={{ personajeId: p.id }} className="oro"><span>{fmtNum(p.monedas.po)}<Moneda k="po" tam={20} titulo={false} /></span></BotonBolsaMonedas>
      </header>
      <div className="col-sub">
        <span className="col-sub-linea">{p.raza} · <ClasesConIcono p={p} /></span>
      </div>
      <Orla />

      <div className="figura">
        {!p.imagenUrl && <Silueta tinte={p.color} id={`col${indice}`} arma={silueta} />}
        <div className="eq-izq">{IZQ.map(([r, ic]) => <RanuraEquipo key={r} p={p} ranura={r} indice={0} fantasma={ic} busqueda={busqueda} onDoble={onDoble} />)}</div>
        <div className="eq-dcha">{DCHA.map(([r, i, ic]) => <RanuraEquipo key={r + i} p={p} ranura={r} indice={i} fantasma={ic} busqueda={busqueda} onDoble={onDoble} />)}</div>
      </div>

      <div className="armas">
        <div>
          <span className="lbl">Cuerpo a cuerpo</span>
          <div className="par">
            <RanuraEquipo p={p} ranura="cuerpoACuerpo" indice={0} fantasma="sword" etiqueta="Mano principal" busqueda={busqueda} onDoble={onDoble} />
            <RanuraEquipo p={p} ranura="cuerpoACuerpo" indice={1} fantasma="shield" etiqueta="Mano secundaria" busqueda={busqueda} onDoble={onDoble} />
          </div>
        </div>
        <div className="ca" aria-label={`Clase de armadura ${h.ca.total}`} title={desglose(h.ca)}>
          <svg viewBox="0 0 76 84" width="76" height="84" aria-hidden="true">
            <path d="M38 3l32 10v26c0 20-14 34-32 42C20 73 6 59 6 39V13z" fill="#0f0c0a" stroke="#b89a55" strokeWidth="1.5" />
            <path d="M38 9l26 8v22c0 16-11 28-26 35C23 67 12 55 12 39V17z" fill="none" stroke="#4d3e25" strokeWidth="1" />
            <path d="M30 6l8-5 8 5" fill="none" stroke="#e2c27a" strokeWidth="1.2" />
          </svg>
          <span>CA</span>
          <span>{h.ca.total}</span>
        </div>
        <div>
          <span className="lbl">A distancia</span>
          <div className="par">
            <RanuraEquipo p={p} ranura="distancia" indice={0} fantasma="bow" etiqueta="A distancia" busqueda={busqueda} onDoble={onDoble} />
            <RanuraEquipo p={p} ranura="distancia" indice={1} fantasma="dagger" etiqueta="Mano secundaria" busqueda={busqueda} onDoble={onDoble} />
          </div>
        </div>
      </div>
      <div className="ataques">
        <div>{tiros(atqM)}</div>
        <div><span className="lbl">Bono de ataque</span><span className="lbl">Daño</span></div>
        <div>{tiros(atqR)}</div>
      </div>
      <div className="ataque-desarmado">
        <span className="lbl">Desarmado</span>
        <TiroAtaque p={p} a={h.desarmado}><b className={h.desarmado.bono.desv?.length ? 'desv' : ''}>{conSigno(h.desarmado.bono.total)}</b></TiroAtaque>
        <TiroDano p={p} a={h.desarmado}><i><DanoCorto a={h.desarmado} tam={14} /></i></TiroDano>
      </div>
      {h.naturales.map((a) => (
        <div key={a.objeto.id} className="ataque-desarmado" title={a.notas.join(' · ')}>
          <span className="lbl">{a.objeto.nombre}</span>
          <TiroAtaque p={p} a={a}><b className={a.bono.desv?.length ? 'desv' : ''}>{conSigno(a.bono.total)}</b></TiroAtaque>
          <TiroDano p={p} a={a}><i><DanoCorto a={a} tam={14} /></i></TiroDano>
        </div>
      ))}

      <RejillaObjetos
        className="rejilla inv" aria-label={`Inventario de ${p.nombre}`} objetos={inventario} dueno={dueno} minimo={porFila * 6} porFila={porFila}
        busqueda={busqueda} onDoble={onDoble} porCelda valido={!!v?.ok}
      />

      <footer className="pie-col">
        <VidaColumna p={p} actual={h.pvActual} max={h.pvMax.total} />
        {conPeso && (
          <div className="pie-carga" title={`${fmtKg(peso)} / ${max} kg`}>
            <Icono d={UI.peso} />
            <div>
              <div className="barra-carga" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Number(peso.toFixed(1))} aria-label="Carga">
                <div style={{ height: 8, width: `${Math.min(100, (peso / max) * 100).toFixed(1)}%`, background: `linear-gradient(90deg, ${tramo.color}99, ${tramo.color})`, boxShadow: `0 0 8px ${tramo.color}66` }} />
                <span className="tic" style={{ left: '33.3%' }} />
                <span className="tic" style={{ left: '66.6%' }} />
              </div>
              <div className="umbrales-carga" aria-label="Pesos en los que cambia la carga">
                <span style={{ left: '33.3%' }}>{fmtKg(max / 3)}</span>
                <span style={{ left: '66.6%' }}>{fmtKg((max * 2) / 3)}</span>
              </div>
            </div>
            <span className="estado-carga" style={{ color: tramo.color }}>{tramo.nombre}</span>
          </div>
        )}
      </footer>
    </article>
  );
}

// ── Alijo ──────────────────────────────────────────────────────────

function Alijo({ busqueda, ancho, porFila }: { busqueda: string; ancho: number; porFila: number }) {
  // Tantas ranuras por fila como quepan en el ancho que le queda
  const { estado, rol } = useCofre();
  const editor = useEditor();
  const { arrastre } = useInteraccion(busqueda);
  const onDoble = useDobleClic();
  const todos = inventarioDe(estado, { tipo: 'alijo' });
  const total = objetosDe(estado, { tipo: 'alijo' }).length;

  const conPeso = usa(estado, 'peso');
  const pesos = estado.personajes.map((p) => ({ p, peso: pesoPersonajeKg(estado, p) }));
  const pesoGrupo = pesos.reduce((s, x) => s + x.peso, 0);
  const maxGrupo = estado.personajes.reduce((s, p) => s + cargaMaxDe(estado, p), 0);

  const sobre = !!arrastre?.objetivo?.clave.startsWith('alijo');
  const desdeOtro = arrastre && arrastre.objeto.propietario.tipo !== 'alijo';

  return (
    <aside className="panel alijo" aria-label="Alijo de la party" data-drop="alijo" style={{ width: ancho, '--por-fila': porFila } as CSSProperties}>
      <Esquinas />
      {desdeOtro && (
        <>
          <div className={`marco-drop ok ${sobre ? 'fuerte' : ''}`} />
          <div className="insignia ok"><Icono d={UI.check} />{sobre ? 'Soltar en el alijo' : conPeso ? 'Al alijo · no cuenta para la carga' : 'Al alijo'}</div>
        </>
      )}
      <header>
        <div>
          <h2>Alijo de la party</h2>
        </div>
        <div className="alijo-sub">
          <span>Cofre común · cualquiera puede dejar o tomar</span>
          <BotonBolsaMonedas bolsa="tesoro" className="alijo-bolsa" titulo="Bolsa común: las monedas de la party">
            <span className="alijo-bolsa-t">Bolsa común</span>
            <span className="moneda-v">{fmtNum(totalEnPo(estado.party.tesoro))}<Moneda k="po" tam={18} titulo={false} /></span>
          </BotonBolsaMonedas>
          {rol?.tipo !== 'espectador' && (
            <button type="button" className="chip anadir-alijo" aria-label="Añadir objeto al alijo" title="Añadir objeto al alijo" onClick={() => editor.nuevo({ propietario: { tipo: 'alijo' } })}>
              <Icono d={UI.mas} size={13} />
            </button>
          )}
        </div>
      </header>
      <RejillaObjetos
        className="rejilla alj" aria-label="Objetos del alijo" objetos={todos} dueno={{ tipo: 'alijo' }} minimo={porFila * FILAS_ALIJO} porFila={porFila}
        busqueda={busqueda} onDoble={onDoble} porCelda valido
      />
      {/* Un dato por fila: qué es a la izquierda y cuánto a la derecha. El dado no va aquí: va en la esquina de la
          pantalla, como en las demás pestañas, y la barra del reparto le deja su hueco (app.css). */}
      <footer className={conPeso ? undefined : 'sin-peso'}>
        <dl className="alijo-pie-datos">
          <div><dt>En el alijo</dt><dd><b>{total}</b> {total === 1 ? 'objeto' : 'objetos'}</dd></div>
          {total > todos.length && <div><dt>Dentro de bolsas</dt><dd><b>{total - todos.length}</b> {total - todos.length === 1 ? 'objeto' : 'objetos'}</dd></div>}
          {conPeso && <div><dt>Peso del alijo</dt><dd><b>{fmtKg(pesoAlijoKg(estado))}</b> kg</dd></div>}
          {conPeso && <div className="carga"><dt>Carga grupal</dt><dd><b>{fmtKg(pesoGrupo)}</b> / {maxGrupo} kg</dd></div>}
        </dl>
        {conPeso && <div className="reparto" aria-label="Carga de cada personaje">
          {pesos.map(({ p, peso }) => (
            <div key={p.id} title={`${p.nombre}: ${fmtKg(peso)} kg`} style={{ width: `${(peso / maxGrupo) * 100}%`, background: p.color }} />
          ))}
          <div style={{ flex: 1, background: 'var(--t-1a1611)', border: '1px solid var(--t-3a2f1d)' }} />
        </div>}
      </footer>
    </aside>
  );
}

// ── Pie: ayuda de arrastre y avisos ───────────────────────────────

export type Aviso =
  | { id: number; tipo: 'error' | 'info'; texto: string }
  | { id: number; tipo: 'mov'; movId: string };

export function PieGrupal({ aviso }: { aviso: Aviso | null }) {
  const { arrastre } = useArrastre();
  return (
    <div className="pie">
      {arrastre ? (
        <div className="ayuda-arrastre">
          <span><span style={{ width: 12, height: 12, border: '2px solid var(--ok)' }} />Destino válido</span>
          <span><span style={{ width: 12, height: 12, border: '2px solid var(--no)' }} />Destino no válido</span>
          {arrastre.objeto.cantidad > 1 && <span style={{ color: 'var(--t-8a7f6c)' }}>Mayús + soltar para dividir</span>}
          <span style={{ color: 'var(--t-8a7f6c)' }}>Esc para cancelar</span>
        </div>
      ) : (
        <AvisoActual aviso={aviso} />
      )}
    </div>
  );
}

/** Último aviso: un movimiento («X ha movido Y a Z»), un error o un mensaje. */
export function AvisoActual({ aviso }: { aviso: Aviso | null }) {
  const { estado } = useCofre();
  if (!aviso) return null;
  if (aviso.tipo !== 'mov') {
    return <div key={aviso.id} className={`aviso ${aviso.tipo === 'error' ? 'error' : 'info'}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.texto}</div>;
  }
  const mov = estado.movimientos.find((m) => m.id === aviso.movId);
  if (!mov) return null;
  const actorPj = estado.personajes.find((p) => p.nombre === mov.actor || primerNombre(p.nombre) === mov.actor);
  const destino = nombreDe(estado, mov.destino);
  return (
    <div key={aviso.id} className="aviso" role="status">
      <span className={`slot has ${CLASE_RAREZA[mov.rareza]}`}><IconoObjeto icono={mov.icono} /></span>
      <span>
        <b style={{ color: actorPj?.color ?? 'var(--oro-claro)' }}>{mov.actor}</b> ha {mov.destino.tipo === 'suelo' ? 'dejado' : 'movido'}{' '}
        {mov.cantidad > 1 && `${mov.cantidad} × `}<b className={CLASE_RAREZA[mov.rareza]} style={{ color: 'var(--rc)' }}>{mov.objetoNombre}</b>{' '}
        {mov.destino.tipo === 'suelo' ? 'en el suelo' : <>a <b style={{ color: 'var(--oro-claro)' }}>{destino}</b></>}
      </span>
      <span style={{ color: 'var(--t-8a7f6c)' }}>· ahora</span>
    </div>
  );
}
