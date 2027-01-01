// Estadísticas de la party, en cuatro vistas que no repiten lo que ya enseñan otras pantallas:
//  · Resumen: una tarjeta por personaje, el hexágono de características y el combate comparado.
//  · ¿Quién tira?: quién tiene el mejor bono en cada habilidad, salvación y pasiva (para decidir en la mesa).
//  · Equipo y riqueza: valor del equipo, objetos mágicos, sintonización y lo que se os puede estar olvidando.
//  · Desglose: de dónde sale cada número de un personaje y qué objeto aporta cada cosa.

import { cuantos } from '../domain/texto';
import { lanzaCon } from '../domain/carDeClase';
import { visiblePara } from '../domain/contenedores';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ABREV_CAR, CARACTERISTICAS, HABILIDADES, MOVIMIENTOS } from '../domain/catalogo';
import { describirMod } from '../domain/describir';
import { textosCompetencias } from '../domain/competenciasEquipo';
import { edicionPj } from '../domain/ediciones';
import { idiomasDe } from '../domain/idiomas';
import { objetoActivo } from '../domain/efectos';
import { compararAtaques, tiradaDeValor } from '../domain/ataques';
import { crearTirada, estiloDe, formula } from '../domain/dados';
import { hoja, type Hoja, type Valor } from '../domain/hoja';
import { usa } from '../domain/herramientas';
import {
  capital, CLASE_RAREZA, primerNombre, COLOR_RAREZA, conSigno, fmtKg, objetosDe, RAREZAS, SACIEDAD_MAX,
  sintonizadosDe,
} from '../domain/reglas';
import { maxSintonizados } from '../domain/pasivasNivel';
import { conSol, percepcionAlSol } from '../domain/sol';
import type { Caracteristica, Objeto, Personaje } from '../domain/tipos';
import { useAvisar } from './avisos';
import { useCofre } from '../store/cofre';
import { ClasesConIcono } from './clases';
import { useDetalle } from './detalleCtx';
import { Records } from './Records';
import { claseCambio, desglose, tituloAtaque } from './desglose';
import { useEditor } from './editorCtx';
import { UI } from './iconos';
import { Dinero } from './Dinero';
import { Esquinas, fmt1, iniciales, Icono, ImagenObjeto } from './piezas';
import { Imagen } from './Imagen';
import { SinPersonajes } from './SinPersonajes';

/** «+2 CA». */
const conSignoCa = (n: number) => `${n >= 0 ? '+' : ''}${n} CA`;

type Vista = 'resumen' | 'records' | 'quien' | 'equipo' | 'desglose';

const VISTAS: { id: Vista; texto: string; icono: string; ayuda: string }[] = [
  { id: 'resumen', texto: 'Resumen', icono: UI.radar, ayuda: 'Tarjetas, características y combate comparado' },
  { id: 'records', texto: 'Récords', icono: UI.estrella, ayuda: 'Críticos, medias de cada dado, mayor golpe y lo más usado' },
  { id: 'quien', texto: '¿Quién tira?', icono: UI.dado, ayuda: 'El mejor bono de la party en cada prueba' },
  { id: 'equipo', texto: 'Equipo y riqueza', icono: UI.cofre, ayuda: 'Valor del equipo, objetos mágicos y sintonización' },
  { id: 'desglose', texto: 'Desglose', icono: UI.lupa, ayuda: 'De dónde sale cada número de un personaje' },
];

const m = (n: number) => fmtKg(n).replace(',0', '');

export function Estadisticas({ onInvitar }: { onInvitar?: () => void }) {
  const { estado } = useCofre();
  const hojas = estado.personajes.map((p) => hoja(estado, p));
  const [elegido, setElegido] = useState(hojas[0]?.p.id);
  const [vista, setVista] = useState<Vista>('resumen');
  const h = hojas.find((x) => x.p.id === elegido) ?? hojas[0];
  if (!h) {
    return (
      <main className="estadisticas">
        <SinPersonajes onInvitar={onInvitar} />
      </main>
    );
  }
  const verDesglose = (id: string) => { setElegido(id); setVista('desglose'); };
  return (
    <main className={`estadisticas ${hojas.length > 6 ? 'multitud' : ''}`}>
      <nav className="est-vistas" aria-label="Vistas de estadísticas">
        {VISTAS.map((v) => (
          <button key={v.id} type="button" className={`est-vista ${vista === v.id ? 'on' : ''}`} aria-pressed={vista === v.id} title={v.ayuda} onClick={() => setVista(v.id)}>
            <Icono d={v.icono} />{v.texto}
          </button>
        ))}
        {vista === 'desglose' && (
          <div className="est-quien" role="group" aria-label="Personaje">
            {hojas.map((x) => (
              <button key={x.p.id} type="button" className={`chip ${x.p.id === h.p.id ? 'on' : ''}`} style={{ borderColor: x.p.id === h.p.id ? x.p.color : undefined }} aria-pressed={x.p.id === h.p.id} title={x.p.nombre} onClick={() => setElegido(x.p.id)}>
                <span className="punto" style={{ background: x.p.color }} />{primerNombre(x.p.nombre)}
              </button>
            ))}
            <ColorPersonaje key={h.p.id} p={h.p} />
          </div>
        )}
        {vista === 'resumen' && (
          <div className="est-quien est-colores" role="group" aria-label="Color de cada personaje">
            <span className="k">Colores</span>
            {hojas.map((x) => <ColorPersonaje key={x.p.id} p={x.p} conNombre />)}
          </div>
        )}
      </nav>
      {vista === 'resumen' && <Resumen hojas={hojas} onElegir={verDesglose} />}
      {vista === 'records' && <Records />}
      {vista === 'quien' && <QuienTira hojas={hojas} />}
      {vista === 'equipo' && <EquipoRiqueza hojas={hojas} />}
      {vista === 'desglose' && <Detalle h={h} />}
    </main>
  );
}

/**
 * El color con el que se ve un personaje en toda la página: retrato, estadísticas, registro y, si no les ha
 * dado un estilo propio, sus dados. Se guarda al soltar el selector (no con cada tono por el que pasa).
 */
function ColorPersonaje({ p, conNombre }: { p: Personaje; conNombre?: boolean }) {
  const { guardarPersonaje } = useCofre();
  const avisar = useAvisar();
  const [color, setColor] = useState(p.color);
  const ultimo = useRef(p);
  ultimo.current = p;
  useEffect(() => setColor(p.color), [p.color]);
  // Las funciones van en una ref: cambian con cada cambio del estado y, si no, cualquier tirada de otro
  // jugador reiniciaría la espera y el color no se guardaría nunca
  const acciones = useRef({ guardarPersonaje, avisar });
  acciones.current = { guardarPersonaje, avisar };
  useEffect(() => {
    if (color === ultimo.current.color) return;
    const t = setTimeout(() => {
      const error = acciones.current.guardarPersonaje({ ...ultimo.current, color }, false);
      if (error) { acciones.current.avisar(error, true); setColor(ultimo.current.color); }
    }, 400);
    return () => clearTimeout(t);
  }, [color]);
  // Si el selector se cierra (otro personaje, otra vista) con un color a medio guardar, se guarda ya
  const actual = useRef(color);
  actual.current = color;
  useEffect(() => () => {
    if (actual.current !== ultimo.current.color) acciones.current.guardarPersonaje({ ...ultimo.current, color: actual.current }, false);
  }, []);
  return (
    <label className="chip est-color" title={`Color de ${p.nombre} en toda la página`}>
      <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label={`Color de ${p.nombre}`} />
      <span className="punto" style={{ background: color }} />
      {conNombre ? primerNombre(p.nombre) : 'Color'}
    </label>
  );
}

function Num({ v, signo, titulo }: { v: Valor; signo?: boolean; titulo?: string }) {
  return (
    <b className={`${claseCambio(v)} ${v.desv?.length ? 'desv' : ''}`} title={titulo ?? desglose(v)}>
      {signo ? conSigno(v.total) : v.total}
    </b>
  );
}

function Panel({ titulo, ayuda, className = '', children }: { titulo: string; ayuda?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`panel est-panel ${className}`}>
      <Esquinas />
      <header className="est-panel-cab"><h2>{titulo}</h2>{ayuda && <span>{ayuda}</span>}</header>
      {children}
    </section>
  );
}

// ── Resumen ────────────────────────────────────────────────────────

function Resumen({ hojas, onElegir }: { hojas: Hoja[]; onElegir: (id: string) => void }) {
  return (
    <div className="est-resumen">
      <div className={`est-tarjetas ${hojas.length > 5 ? 'muchos' : ''}`} style={{ gridTemplateColumns: `repeat(${Math.max(hojas.length, 2)}, minmax(0, 1fr))` }}>
        {hojas.map((x) => <Tarjeta key={x.p.id} h={x} onElegir={() => onElegir(x.p.id)} />)}
      </div>
      <div className="est-graficos">
        <Panel titulo="Características" ayuda="Pulsa un nombre para ocultarlo">
          <Hexagono hojas={hojas} />
        </Panel>
        <Panel titulo="Combate comparado" ayuda="La barra más larga es la mejor de la party">
          <Comparativa hojas={hojas} />
        </Panel>
      </div>
    </div>
  );
}

function Tarjeta({ h, onElegir }: { h: Hoja; onElegir: () => void }) {
  const p = h.p;
  const { estado } = useCofre();
  const atq = (r: 'cuerpoACuerpo' | 'distancia') => h.ataques.find((a) => a.ranura === r && a.indice === 0);
  const fila = (t: string, r: 'cuerpoACuerpo' | 'distancia') => {
    const a = atq(r);
    return (
      <div className="est-fila" title={a ? tituloAtaque(a) : undefined}>
        <span>{t}</span>
        <span>{a ? <><b className={a.bono.desv?.length ? 'desv' : ''}>{conSigno(a.bono.total)}</b> · {a.dano}{a.extras.length ? ` +${a.extras.map((x) => x.dado).join('+')}` : ''}</> : '—'}</span>
      </div>
    );
  };
  return (
    <button type="button" className="panel est-tarjeta" style={{ '--pj': p.color } as CSSProperties} onClick={onElegir} title="Ver el desglose completo">
      <Esquinas />
      <header>
        <span className="est-ini"><Imagen src={p.imagenUrl} alt="" siFalla={iniciales(p.nombre)} /></span>
        <span className="est-nombre"><b title={p.nombre}>{p.nombre}</b><span>{p.raza} · <ClasesConIcono p={p} tam={14} /></span></span>
        <span className="est-ca" title={desglose(h.ca)}><span>CA</span><Num v={h.ca} titulo={`${desglose(h.ca)}${h.caDistancia ? ` · ${conSignoCa(h.caDistancia.valor)} contra ataques a distancia (${h.caDistancia.origen})` : ''}`} /></span>
      </header>
      <div className="est-pv" title={desglose(h.pvMax)}>
        <span className="k">PV</span>
        <span><b>{h.pvActual}</b> / <Num v={h.pvMax} /></span>
        <div><div style={{ width: `${Math.min(100, (h.pvActual / h.pvMax.total) * 100)}%` }} /></div>
      </div>
      <div className="est-cars">
        {CARACTERISTICAS.map(([k, a]) => (
          <div key={k} title={desglose(h.car[k])}>
            <span>{a}</span>
            <b className={claseCambio(h.car[k])}>{h.car[k].total}</b>
            <span>{conSigno(h.mod[k])}</span>
          </div>
        ))}
      </div>
      {fila('Cuerpo a cuerpo', 'cuerpoACuerpo')}
      {fila('A distancia', 'distancia')}
      <div className="est-fila" title={tituloAtaque(h.desarmado)}>
        <span>Desarmado</span>
        <span><b className={h.desarmado.bono.desv?.length ? 'desv' : ''}>{conSigno(h.desarmado.bono.total)}</b> · {h.desarmado.dano} {h.desarmado.tipo}</span>
      </div>
      {h.naturales.map((a) => (
        <div key={a.objeto.id} className="est-fila" title={tituloAtaque(a)}>
          <span>{a.objeto.nombre}</span>
          <span><b className={a.bono.desv?.length ? 'desv' : ''}>{conSigno(a.bono.total)}</b> · {a.dano} {a.tipo}</span>
        </div>
      ))}
      <div className="est-fila"><span>Iniciativa · Velocidad</span><span><Num v={h.iniciativa} signo /> · <b title={desglose(h.velocidad.caminar)} className={claseCambio(h.velocidad.caminar)}>{m(h.velocidad.caminar.total)} pies</b></span></div>
      {lanzaCon(h).map((x, _, l) => <div key={x.car} className="est-fila"><span>{l.length > 1 ? `Conjuros de ${x.clases.join(' y ')}` : 'Conjuros'} · CD / ataque</span><span><Num v={x.cd} /> / <Num v={x.ataque} signo /></span></div>)}
      <div className="est-fila">
        <span>Estado</span>
        <span className="txt" style={{ color: h.saciedad.efectos.length || h.tramo.id !== 'normal' ? '#f0b07a' : undefined }}>
          {[usa(estado, 'hambre') ? `${h.saciedad.texto} ${p.saciedad}/${SACIEDAD_MAX}` : '', h.tramo.id !== 'normal' ? h.tramo.texto.split(' ·')[0] : '', p.efectos?.length ? `${p.efectos.length} efecto${p.efectos.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')}
        </span>
      </div>
    </button>
  );
}

/** Hexágono de las seis características: un polígono por personaje. */
function Hexagono({ hojas }: { hojas: Hoja[] }) {
  const [ocultos, setOcultos] = useState<string[]>([]);
  const visibles = hojas.filter((h) => !ocultos.includes(h.p.id));
  const tope = Math.max(20, ...hojas.flatMap((h) => CARACTERISTICAS.map(([k]) => h.car[k].total)));
  const C = 210, R = 160;
  const punto = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    const r = (Math.max(0, v) / tope) * R;
    return [C + r * Math.cos(a), C + r * Math.sin(a)];
  };
  const anillo = (v: number) => CARACTERISTICAS.map((_, i) => punto(i, v).join(',')).join(' ');
  return (
    <div className="est-hex">
      <svg viewBox="0 0 420 420" role="img" aria-label="Hexágono de características de la party">
        {[5, 10, 15, 20, 25, 30].filter((v) => v <= tope).map((v) => (
          <polygon key={v} points={anillo(v)} fill="none" stroke={v === 10 ? '#5e4c2c' : '#2c2419'} strokeDasharray={v === 10 ? '4 4' : undefined} />
        ))}
        {CARACTERISTICAS.map((_, i) => { const [x, y] = punto(i, tope); return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="#2c2419" />; })}
        {visibles.map((h) => (
          <g key={h.p.id}>
            <polygon points={CARACTERISTICAS.map(([k], i) => punto(i, h.car[k].total).join(',')).join(' ')} fill={h.p.color} fillOpacity=".16" stroke={h.p.color} strokeWidth="2.2" strokeLinejoin="round" />
            {CARACTERISTICAS.map(([k, a], i) => {
              const [x, y] = punto(i, h.car[k].total);
              return <circle key={k} cx={x} cy={y} r="4.5" fill={h.p.color} stroke="#0d0b09" strokeWidth="1.5"><title>{`${h.p.nombre} · ${a} ${h.car[k].total} (${conSigno(h.mod[k])})`}</title></circle>;
            })}
          </g>
        ))}
        {CARACTERISTICAS.map(([k, a], i) => {
          const [x, y] = punto(i, tope * 1.17);
          const mejor = visibles.length ? Math.max(...visibles.map((h) => h.car[k].total)) : 0;
          return (
            <g key={k}>
              <text x={x} y={y - 4} textAnchor="middle" className="hex-eje">{a}</text>
              {visibles.length > 0 && <text x={x} y={y + 14} textAnchor="middle" className="hex-max">máx. {mejor}</text>}
            </g>
          );
        })}
        <text x={C + 4} y={C - (10 / tope) * R - 4} className="hex-ref">10</text>
      </svg>
      <ul className="est-leyenda-hex">
        {hojas.map((h) => {
          const off = ocultos.includes(h.p.id);
          const fuerte = CARACTERISTICAS.reduce((a, [k]) => (h.car[k].total > h.car[a].total ? k : a), 'fue' as Caracteristica);
          return (
            <li key={h.p.id}>
              <button type="button" className={`leg ${off ? 'off' : ''}`} aria-pressed={!off} onClick={() => setOcultos((o) => (off ? o.filter((x) => x !== h.p.id) : [...o, h.p.id]))}>
                <span className="punto" style={{ background: h.p.color }} />
                <span><b title={h.p.nombre}>{h.p.nombre}</b><small>Mejor: {ABREV_CAR[fuerte]} {h.car[fuerte].total}</small></span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Barras por estadística de combate, una por personaje; la mejor, resaltada. */
function Comparativa({ hojas }: { hojas: Hoja[] }) {
  const personajes = hojas.map((h) => ({ h, ...compararAtaques(h) }));
  type PersonajeComparado = (typeof personajes)[number];
  const filas: { t: string; v: (p: PersonajeComparado) => number | null; fmt?: (n: number) => string; titulo: (p: PersonajeComparado) => string }[] = [
    { t: 'Clase de armadura', v: ({ h }) => h.ca.total, titulo: ({ h }) => desglose(h.ca) },
    { t: 'PV máximos', v: ({ h }) => h.pvMax.total, titulo: ({ h }) => desglose(h.pvMax) },
    { t: 'Mejor ataque (bono)', v: ({ mejorBono }) => mejorBono.bono.total, fmt: conSigno, titulo: ({ mejorBono }) => tituloAtaque(mejorBono) },
    {
      t: 'Daño medio por golpe', v: ({ mejorDano }) => mejorDano?.media ?? null, fmt: fmt1,
      titulo: ({ mejorDano }) => mejorDano
        ? `${mejorDano.ataque.objeto.nombre}: ${formula(mejorDano.tirada.seleccion, mejorDano.tirada.modificador) || '0'}`
        : 'Sin daño calculable',
    },
    { t: 'Iniciativa', v: ({ h }) => h.iniciativa.total, fmt: conSigno, titulo: ({ h }) => desglose(h.iniciativa) },
    { t: 'Percepción pasiva', v: ({ h }) => h.pasivas.percepcion.total, titulo: ({ h }) => desglose(h.pasivas.percepcion) },
    { t: 'Velocidad', v: ({ h }) => h.velocidad.caminar.total, fmt: (n) => `${m(n)} pies`, titulo: ({ h }) => desglose(h.velocidad.caminar) },
    { t: 'CD de conjuros', v: ({ h }) => h.conjuros?.cd.total ?? null, titulo: ({ h }) => (h.conjuros ? desglose(h.conjuros.cd) : 'No lanza conjuros') },
  ];
  return (
    <div className="est-comparativa">
      {filas.map((f) => {
        const valores = personajes.map(f.v);
        const numeros = valores.filter((x): x is number => x !== null);
        if (!numeros.length) return null;
        const max = Math.max(...numeros), min = Math.min(0, ...numeros);
        return (
          <div key={f.t} className="cmp-fila">
            <span className="cmp-t">{f.t}</span>
            <div className="cmp-barras">
              {personajes.map((personaje, i) => {
                const { h } = personaje;
                const v = valores[i];
                const ancho = v === null ? 0 : max === min ? 100 : ((v - min) / (max - min)) * 88 + 12;
                return (
                  <div key={h.p.id} className={`cmp-barra ${v !== null && v === max ? 'mejor' : ''}`} title={`${h.p.nombre}: ${f.titulo(personaje)}`}>
                    <span className="cmp-quien">{primerNombre(h.p.nombre)}</span>
                    <span className="cmp-pista"><span style={{ width: `${ancho}%`, background: h.p.color }} /></span>
                    <b>{v === null ? '—' : f.fmt ? f.fmt(v) : v}</b>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── ¿Quién tira? ───────────────────────────────────────────────────

function TablaBonos({ hojas, filas }: { hojas: Hoja[]; filas: { k: string; t: ReactNode; v: (h: Hoja) => Valor; comp?: (h: Hoja) => 0 | 1 | 2; motivo?: string; salvacion?: boolean }[] }) {
  const { tirarYAnotar } = useCofre();
  // Lo que se tira de verdad lleva sus dados (Bless, Guidance) y su ventaja
  const tirar = (h: Hoja, v: Valor, motivo: string, salvacion?: boolean) => void tirarYAnotar(crearTirada({ quien: h.p.id, nombre: primerNombre(h.p.nombre), estilo: estiloDe(h.p), ...tiradaDeValor(v, motivo, { salvacion: !!salvacion }) }));
  return (
    <table className="est-tabla">
      <thead>
        <tr><th />{hojas.map((h) => <th key={h.p.id} style={{ color: h.p.color }} title={h.p.nombre}>{primerNombre(h.p.nombre)}</th>)}</tr>
      </thead>
      <tbody>
        {filas.map((f) => {
          const vs = hojas.map((h) => f.v(h));
          const mejor = Math.max(...vs.map((v) => v.total));
          return (
            <tr key={f.k}>
              <th scope="row">{f.t}</th>
              {hojas.map((h, i) => {
                const v = vs[i], c = f.comp?.(h) ?? 0;
                return (
                  <td key={h.p.id} className={v.total === mejor ? 'mejor' : ''} title={desglose(v)}>
                    {c > 0 && <i className={`est-comp ${c === 2 ? 'doble' : 'on'}`} />}
                    {f.motivo ? (
                      <button type="button" className={`est-tirar ${claseCambio(v)} ${v.desv?.length ? 'desv' : ''}`} aria-label={`Tirar ${f.motivo} de ${primerNombre(h.p.nombre)}`} onClick={() => tirar(h, v, f.motivo!, f.salvacion)}>{conSigno(v.total)}</button>
                    ) : <b className={`${claseCambio(v)} ${v.desv?.length ? 'desv' : ''}`}>{conSigno(v.total)}</b>}
                    {v.dados?.length ? <small className="dado-extra">+{v.dados.map((x) => x.dado).join('+')}</small> : null}
                    {v.vent?.length ? <small className="vent" title={v.vent.join(', ')}>V</small> : null}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function QuienTira({ hojas }: { hojas: Hoja[] }) {
  const { estado } = useCofre();
  const habilidades = HABILIDADES.map(([k, n, c]) => ({
    k, t: <>{n} <small>{ABREV_CAR[c]}</small></>, v: (h: Hoja) => (k === 'percepcion' ? conSol(h.habilidades[k], percepcionAlSol(estado, h.p.id)) : h.habilidades[k]), motivo: n,
    comp: (h: Hoja) => (h.habilidades[k].pericia ? 2 : h.habilidades[k].competente ? 1 : 0) as 0 | 1 | 2,
  }));
  const salvaciones = CARACTERISTICAS.map(([k, , n]) => ({ k, t: n, v: (h: Hoja) => h.salvaciones[k], comp: (h: Hoja) => (h.salvaciones[k].competente ? 1 : 0) as 0 | 1, motivo: `Salvación de ${n}`, salvacion: true }));
  const pasivas = (['percepcion', 'investigacion', 'perspicacia'] as const).map((k) => ({ k, t: `${capital(k === 'percepcion' ? 'percepción' : k === 'investigacion' ? 'investigación' : k)} pasiva`, v: (h: Hoja) => h.pasivas[k] }));
  return (
    <div className="est-quien-tira">
      <Panel titulo="Habilidades" ayuda="En dorado, el mejor bono de la party · ● competente · ●● pericia · V ventaja · ondulado: desventaja" className="ancho">
        <div className="est-tabla-scroll"><TablaBonos hojas={hojas} filas={habilidades} /></div>
      </Panel>
      <div className="est-col">
        <Panel titulo="Salvaciones" ayuda="Quién aguanta mejor cada salvación">
          <TablaBonos hojas={hojas} filas={salvaciones} />
        </Panel>
        <Panel titulo="Pasivas e iniciativa" ayuda="Lo que el DM mira sin preguntar">
          <TablaBonos hojas={hojas} filas={[...pasivas, { k: 'ini', t: 'Iniciativa', v: (h) => h.iniciativa, motivo: 'Iniciativa' }]} />
        </Panel>
      </div>
    </div>
  );
}

// ── Equipo y riqueza ──────────────────────────────────────────────

const esMagico = (o: Objeto) => o.rareza !== 'común' || !!o.bonoMagico || !!o.modificadores?.length || !!o.requiereSintonizacion;

/** Motivo por el que un objeto mágico de alguien no le está haciendo efecto, o null si funciona. */
function olvido(o: Objeto): string | null {
  if (o.propietario.tipo !== 'personaje' || objetoActivo(o) || !(o.modificadores?.length || o.bonoMagico)) return null;
  if (o.requiereSintonizacion && !o.sintonizado) return 'sin sintonizar';
  if (o.ranuraEquipo && !o.equipadoEn) return 'sin equipar';
  return null;
}

function EquipoRiqueza({ hojas }: { hojas: Hoja[] }) {
  const { estado, actor } = useCofre();
  const detalle = useDetalle();
  const duenos = [...hojas.map((h) => ({ id: h.p.id, nombre: h.p.nombre, color: h.p.color, objetos: objetosDe(estado, { tipo: 'personaje', id: h.p.id }), sint: sintonizadosDe(estado, h.p.id) })),
    { id: 'alijo', nombre: 'Alijo', color: '#b89a55', objetos: objetosDe(estado, { tipo: 'alijo' }), sint: [] as Objeto[] }];
  const valor = (l: Objeto[]) => l.reduce((s, o) => s + o.valorPo * o.cantidad, 0);
  const maxValor = Math.max(1, ...duenos.map((d) => valor(d.objetos)));
  // Las listas con nombres no enseñan lo de las bolsas privadas ajenas (los totales sí lo cuentan)
  const todos = estado.objetos.filter((o) => visiblePara(estado, actor, o));
  const valiosos = todos.filter((o) => o.propietario.tipo !== 'suelo').sort((a, b) => b.valorPo - a.valorPo).slice(0, 8);
  const olvidos = todos.map((o) => ({ o, motivo: olvido(o) })).filter((x) => x.motivo);
  const cargas = todos.filter((o) => o.cargasMax && (o.cargas ?? 0) < o.cargasMax);
  const ver = (o: Objeto) => detalle.verObjeto(o);
  const linea = (o: Objeto, extra: ReactNode) => (
    <li key={o.id}>
      <button type="button" className={`enlace-obj ${CLASE_RAREZA[o.rareza]}`} onClick={() => ver(o)}>
        <span className="mini-ic"><ImagenObjeto o={o} /></span>
        <b>{o.nombre}</b>
      </button>
      <span>{extra}</span>
    </li>
  );

  return (
    <div className="est-equipo">
      <Panel titulo="Valor del equipo" ayuda="En piezas de oro, lo equipado incluido · no cuenta las monedas" className="ancho">
        <div className="eq-filas">
          {duenos.map((d) => {
            const v = valor(d.objetos);
            const rarezas = RAREZAS.map((r) => ({ r, n: d.objetos.filter((o) => o.rareza === r).reduce((s, o) => s + o.cantidad, 0) })).filter((x) => x.n);
            const total = rarezas.reduce((s, x) => s + x.n, 0);
            return (
              <div key={d.id} className="eq-fila">
                <span className="eq-quien" title={d.nombre}><span className="punto" style={{ background: d.color }} /><span>{d.nombre}</span></span>
                <span className="cmp-pista grande"><span style={{ width: `${(v / maxValor) * 100}%`, background: d.color }} /></span>
                <b className="eq-valor"><Dinero k="po" cantidad={Math.round(v)} /></b>
                <span className="eq-rarezas" title={rarezas.map((x) => `${x.n} ${x.r}`).join(' · ')}>
                  {rarezas.map((x) => <span key={x.r} style={{ flex: x.n / total, background: COLOR_RAREZA[x.r] }} />)}
                </span>
                <span className="eq-datos">
                  {cuantos(d.objetos.length, 'objeto', 'objetos')} · {cuantos(d.objetos.filter(esMagico).length, 'mágico', 'mágicos')}
                  {d.id !== 'alijo' && <> · sintonía <b>{d.sint.length}/{maxSintonizados(estado, d.id)}</b></>}
                </span>
              </div>
            );
          })}
        </div>
        <div className="eq-leyenda" aria-label="Colores de rareza">
          <span>Barra fina: objetos por rareza</span>
          {RAREZAS.map((r) => <span key={r}><i style={{ background: COLOR_RAREZA[r] }} />{capital(r)}</span>)}
        </div>
      </Panel>
      <div className="est-col">
        <Panel titulo="Lo más valioso" ayuda="Pulsa uno para ver su ficha">
          <ul className="influyen">
            {valiosos.map((o) => linea(o, <><Dinero k="po" cantidad={o.valorPo} /> · {o.propietario.tipo === 'alijo' ? 'Alijo' : primerNombre(estado.personajes.find((p) => p.id === (o.propietario as { id: string }).id)?.nombre ?? '')}</>))}
            {!valiosos.length && <li className="vacio">No hay objetos.</li>}
          </ul>
        </Panel>
        <Panel titulo="¿Se os olvida algo?" ayuda="Magia que no está haciendo efecto y cargas gastadas">
          <ul className="influyen">
            {olvidos.map(({ o, motivo }) => linea(o, <span className="aviso-olvido">{primerNombre(estado.personajes.find((p) => p.id === (o.propietario as { id: string }).id)?.nombre ?? '')} lo tiene {motivo}</span>))}
            {cargas.map((o) => linea(o, <>{o.cargas ?? 0}/{o.cargasMax} cargas{o.recarga ? ` · ${o.recarga.toLowerCase()}` : ''}</>))}
            {!olvidos.length && !cargas.length && <li className="vacio">Todo en orden: la magia hace efecto y las cargas están llenas.</li>}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

// ── Desglose del personaje elegido ────────────────────────────────

/** [5e] Con qué armaduras, armas y herramientas es competente (C-3.2), y sus idiomas (C-6). */
function CompEquipo({ h }: { h: Hoja }) {
  const { estado } = useCofre();
  const t = textosCompetencias(h.compEquipo);
  const todas = 'Todas (sin clase conocida)';
  const idiomas = idiomasDe(h.p, edicionPj(estado, h.p));
  return (
    <>
      <h3 className="sec">Competencias e idiomas</h3>
      <div className="est-fila"><span>Armaduras</span><span className="txt larga">{t.armaduras ?? todas}</span></div>
      <div className="est-fila"><span>Armas</span><span className="txt larga">{t.armas ?? todas}</span></div>
      <div className="est-fila"><span>Herramientas</span><span className="txt larga">{t.herramientas}</span></div>
      <div className="est-fila"><span>Idiomas</span><span className="txt larga">{idiomas.conocidos.join(', ') || '—'}</span></div>
      {idiomas.faltan > 0 && (
        <p className="est-aviso-idiomas">
          Le {idiomas.faltan === 1 ? 'falta 1 idioma' : `faltan ${idiomas.faltan} idiomas`} por elegir: se eligen al editar la ficha.
        </p>
      )}
    </>
  );
}

function Detalle({ h }: { h: Hoja }) {
  const { estado } = useCofre();
  const editor = useEditor();
  const conMods = objetosDe(estado, { tipo: 'personaje', id: h.p.id }).filter((o) => o.modificadores?.length || o.armadura || o.bonoCa || (o.dado && o.equipadoEn));
  const activos = conMods.filter(objetoActivo);
  const inactivos = conMods.filter((o) => !objetoActivo(o));
  const efectos = [
    ...h.inmunidades.map((x) => ({ ...x, t: 'Inmune' })), ...h.vulnerabilidades.map((x) => ({ ...x, t: 'Vulnerable' })),
    ...h.inmuneCondiciones.map((x) => ({ ...x, t: 'Inmune a' })), ...h.ventajas.map((x) => ({ ...x, t: 'Ventaja' })),
    ...h.desventajas.map((x) => ({ ...x, t: 'Desventaja' })), ...h.notas.map((x) => ({ ...x, t: 'Efecto' })),
  ];

  return (
    <section className="panel est-detalle" aria-label={`Desglose de ${h.p.nombre}`}>
      <Esquinas />
      <div className="col">
        <h3 className="sec">Salvaciones</h3>
        {CARACTERISTICAS.map(([k, , n]) => (
          <div key={k} className="est-fila">
            <span><i className={h.salvaciones[k].competente ? 'est-comp on' : 'est-comp'} />{n}</span><Num v={h.salvaciones[k]} signo />
          </div>
        ))}
        <h3 className="sec">Pasivas y más</h3>
        <div className="est-fila"><span>Percepción pasiva</span><Num v={h.pasivas.percepcion} /></div>
        <div className="est-fila"><span>Investigación pasiva</span><Num v={h.pasivas.investigacion} /></div>
        <div className="est-fila"><span>Perspicacia pasiva</span><Num v={h.pasivas.perspicacia} /></div>
        <div className="est-fila"><span>Competencia</span><Num v={h.competencia} signo /></div>
        {usa(estado, 'peso') && <div className="est-fila"><span>Carga máxima</span><b>{h.cargaMax} kg</b></div>}
        <CompEquipo h={h} />
      </div>

      <div className="col ancha">
        <h3 className="sec">Habilidades</h3>
        <div className="habs">
          {HABILIDADES.map(([k, n, c]) => {
            const v = h.habilidades[k];
            return (
              <div key={k} className="est-fila">
                <span><i className={v.pericia ? 'est-comp doble' : v.competente ? 'est-comp on' : 'est-comp'} />{n} <small>{ABREV_CAR[c]}</small></span>
                <span>{v.vent?.length ? <small className="vent" title={v.vent.join(', ')}>V</small> : null}<Num v={v} signo /></span>
              </div>
            );
          })}
        </div>
        <span className="leyenda-comp"><i className="est-comp on" />Competente <i className="est-comp doble" />Pericia · <span className="sube">verde</span>: lo suben los objetos · <span className="desv">ondulado</span>: con desventaja</span>
      </div>

      <div className="col">
        <h3 className="sec">Defensa y movimiento</h3>
        <div className="est-fila"><span>CA</span><Num v={h.ca} /></div>
        <p className="desglose">{desglose(h.ca)}</p>
        {h.caDistancia && <p className="desglose">{conSignoCa(h.caDistancia.valor)} contra ataques a distancia ({h.caDistancia.origen})</p>}
        <div className="est-fila"><span>PV máximos</span><Num v={h.pvMax} /></div>
        {MOVIMIENTOS.filter(([k]) => h.velocidad[k].total > 0).map(([k, n]) => (
          <div key={k} className="est-fila"><span>Velocidad · {n.toLowerCase()}</span><b className={claseCambio(h.velocidad[k])} title={desglose(h.velocidad[k])}>{m(h.velocidad[k].total)} pies</b></div>
        ))}
        {h.sentidos.map((s) => <div key={s.nombre} className="est-fila" title={s.origen}><span>{s.nombre}</span><b>{m(s.pies)} pies</b></div>)}
        <div className="est-fila"><span>Resistencias</span><span className="txt">{h.resistencias.map((r) => r.texto).join(', ') || '—'}</span></div>
        {efectos.length > 0 && (
          <ul className="efectos">
            {efectos.map((x, i) => <li key={i} title={x.origen}><b>{x.t}:</b> {x.texto} <small>· {x.origen}</small></li>)}
          </ul>
        )}
        {h.avisos.map((a) => <p key={a} className="aviso-hoja">{a}</p>)}
      </div>

      <div className="col">
        <h3 className="sec">Objetos que influyen</h3>
        <ul className="influyen">
          {activos.map((o) => <ObjetoInfluye key={o.id} o={o} onEditar={() => editor.editar(o)} />)}
          {inactivos.map((o) => <ObjetoInfluye key={o.id} o={o} inactivo onEditar={() => editor.editar(o)} />)}
          {!conMods.length && <li className="vacio">Ningún objeto cambia sus estadísticas.</li>}
        </ul>
      </div>
    </section>
  );
}

function ObjetoInfluye({ o, inactivo, onEditar }: { o: Objeto; inactivo?: boolean; onEditar: () => void }) {
  const lineas = [
    o.armadura && o.armadura.tipo !== 'ropa' ? `Armadura ${o.armadura.tipo} · CA ${o.armadura.caBase}` : '',
    o.bonoCa ? `+${o.bonoCa} CA (escudo)` : '',
    o.bonoMagico ? `+${o.bonoMagico} mágico` : '',
    ...(o.modificadores ?? []).map(describirMod),
  ].filter(Boolean);
  const motivo = o.requiereSintonizacion && !o.sintonizado ? 'sin sintonizar' : o.ranuraEquipo && !o.equipadoEn ? 'sin equipar' : 'no hace efecto así';
  return (
    <li className={`${CLASE_RAREZA[o.rareza]} ${inactivo ? 'inactivo' : ''}`}>
      <button type="button" className="enlace-obj" onClick={onEditar} title="Editar objeto">
        <span className="mini-ic"><ImagenObjeto o={o} /></span>
        <b>{o.nombre}</b>{inactivo && <small> · {motivo}</small>}
      </button>
      {lineas.length > 0 && <span>{lineas.map(capital).join(' · ')}</span>}
    </li>
  );
}
