// Lo de dentro de la hoja de un personaje sobre el tablero (HojasMesa.tsx), en tres pestañas: la Hoja (lo calculado, con de
// dónde sale cada número), el Inventario (el equipo y la rejilla del Cofre, los mismos componentes) y las Tiradas (iniciativa,
// pruebas, salvaciones y habilidades a un clic). Las tiradas y sus números salen de domain/tiradasHoja.ts.

import { memo, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { actorDe } from '../../domain/actor';
import { ABREV_CAR, CARACTERISTICAS } from '../../domain/catalogo';
import { esperandoDe } from '../../domain/combateMesa';
import type { Valor } from '../../domain/efectos';
import { usa } from '../../domain/herramientas';
import { hoja, type Hoja } from '../../domain/hoja';
import { insigniasDe } from '../../domain/insignias';
import { pendientesDe, textoQue, type Pedida } from '../../domain/pedidas';
import { pruebaHerramienta } from '../../domain/pruebasHerramienta';
import { conSigno, fmtKg } from '../../domain/reglas';
import { percepcionAlSol } from '../../domain/sol';
import {
  avisosComunes, conCaracteristica, ordenarHabilidades, ORDENES_HABILIDADES, prepararTiradaDeHoja, tiradasDeHoja, type EleccionModo, type FilaTirada, type OrdenHabilidades,
} from '../../domain/tiradasHoja';
import type { Caracteristica, Personaje } from '../../domain/tipos';
import type { PestanaHoja } from '../../domain/ventanasHoja';
import { useCofre } from '../../store/cofre';
import { ConLaVista } from '../ConLaVista';
import { iconoBg3Archivo } from '../iconosBg3';
import { iconoCar, iconoHabilidad } from '../iconosEleccion';
import { IconoLinea, LINEA } from '../iconosFicha';
import { UI } from '../iconos';
import { Imagen } from '../Imagen';
import { BarraCarga, Equipo, Inventario, type PestanaFicha } from '../Individual';
import { Icono } from '../piezas';
import { BarraVida } from '../Vida';
import { useInfoHud, type FichaInfo } from './InfoHud';
import { FilaInsignias } from './Insignias';

type VerFicha = (id: string, pestana?: PestanaFicha) => void;

/** Con memo: mover o estirar la ventana no vuelve a pintar lo de dentro. */
export const CuerpoHoja = memo(function CuerpoHoja({ personajeId, pestana, onFichaCompleta }: { personajeId: string; pestana: PestanaHoja; onFichaCompleta: VerFicha }) {
  const { estado } = useCofre();
  const p = estado.personajes.find((x) => x.id === personajeId);
  const h = useMemo(() => (p ? hoja(estado, p) : null), [estado, p]);
  if (!p || !h) return null;
  if (pestana === 'inventario') return <PestanaInventario p={p} h={h} />;
  if (pestana === 'tiradas') return <PestanaTiradas p={p} h={h} />;
  return <PestanaDatos p={p} h={h} onFichaCompleta={onFichaCompleta} />;
});

const signo = (n: number) => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
const claseBono = (v: Valor) => `${signo(v.total)} ${v.desv?.length && !v.vent?.length ? 'hm-desv' : v.vent?.length && !v.desv?.length ? 'hm-vent' : ''}`;

/** De dónde sale un número: cada parte con lo que pone, y lo que le da ventaja o desventaja. */
function fichaValor(nombre: string, v: Valor, o: { bono?: boolean; unidad?: string; ayuda?: string; descripcion?: string } = {}): FichaInfo {
  return {
    nombre: `${nombre} ${o.bono ? conSigno(v.total) : v.total}${o.unidad ? ` ${o.unidad}` : ''}`, tono: 'neutro',
    ...(o.descripcion ? { descripcion: o.descripcion } : {}),
    cuentas: [
      ...v.fuentes.map((f, i): [string, string] => [f.origen, f.fijado ? `fija ${f.valor}` : i === 0 && !o.bono ? String(f.valor) : conSigno(f.valor)]),
      ...(v.dados ?? []).map((d): [string, string] => [d.origen, `+${d.dado}`]),
    ],
    lineas: [
      ...(v.vent?.length ? [`Ventaja: ${[...new Set(v.vent)].join(', ')}`] : []),
      ...(v.ajusteD20 ? [`Cambia su d20: ${v.ajusteD20.origen}`] : []),
    ],
    ...(v.desv?.length ? { aviso: `Desventaja: ${[...new Set(v.desv)].join(', ')}` } : {}),
    ...(o.ayuda ? { ayuda: o.ayuda } : {}),
  };
}

// ── Tirar ──────────────────────────────────────────────────────────

/** Tira una fila de la hoja; la iniciativa, si el combate la está esperando, entra ya en el orden. */
function useTirar(p: Personaje) {
  const { estado, rol, tirarYAnotar, tirarIniciativa } = useCofre();
  // Un doble clic no tira dos veces lo mismo
  const rodando = useRef(new Set<string>());
  const esperaIniciativa = esperandoDe(estado, false).includes(p.id);
  const tirar = async (f: FilaTirada, modo: EleccionModo = 'normal') => {
    if (rodando.current.has(f.clave)) return;
    rodando.current.add(f.clave);
    try {
      if (f.clave === 'iniciativa' && esperaIniciativa) await tirarIniciativa([p.id], { siFalta: true, ...(modo !== 'normal' ? { opciones: { [p.id]: { modo } } } : {}) });
      else await tirarYAnotar(prepararTiradaDeHoja(estado, p, f, modo, rol));
    } finally { rodando.current.delete(f.clave); }
  };
  return { tirar, esperaIniciativa };
}

const AYUDA_TIRAR = 'Clic: tirar · Mayús: con ventaja · Alt: con desventaja';
const modoDe = (e: MouseEvent, elegido: EleccionModo): EleccionModo => (e.shiftKey ? 'ventaja' : e.altKey ? 'desventaja' : elegido);

// ── Hoja ───────────────────────────────────────────────────────────

function Titulo({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return <div className="hm-titulo"><h3>{children}</h3><i aria-hidden="true" />{extra}</div>;
}

function PestanaDatos({ p, h, onFichaCompleta }: { p: Personaje; h: Hoja; onFichaCompleta: VerFicha }) {
  const { estado } = useCofre();
  const info = useInfoHud();
  const { tirar } = useTirar(p);
  const filas = useMemo(() => tiradasDeHoja(estado, p, h), [estado, p, h]);
  const de = (clave: FilaTirada['clave']) => filas.find((f) => f.clave === clave)!;
  const a = actorDe(estado, p.id);
  const temp = p.pvTemporales ?? 0;
  const vel = h.velocidad.caminar;
  const ini = de('iniciativa');
  const otras = (Object.entries(h.velocidad) as [string, Valor][]).filter(([k, v]) => k !== 'caminar' && v.total > 0).map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1)}: ${v.total} pies`);
  return (
    <>
      <div className="hm-pv" {...info(() => fichaValor('Puntos de golpe máximos', h.pvMax), 'izquierda')}>
        <h3>Puntos de golpe</h3>
        <span><b>{h.pvActual}</b> / {h.pvMax.total}{temp > 0 && <em> +{temp} temporales</em>}</span>
        <BarraVida actual={h.pvActual} max={h.pvMax.total} temp={temp} alto={14} etiqueta={`PV de ${p.nombre}`} />
      </div>
      <div className="hm-cuatro">
        <div className="hm-dato" tabIndex={0} {...info(() => fichaValor('Clase de armadura', h.ca), 'izquierda')}><small>CA</small><b>{h.ca.total}</b></div>
        <button type="button" className="hm-dato" aria-label={`Tirar iniciativa ${conSigno(ini.valor.total)}`} onClick={(e) => void tirar(ini, modoDe(e, 'normal'))} {...info(() => fichaValor('Iniciativa', ini.valor, { bono: true, ayuda: AYUDA_TIRAR }))}>
          <small>Iniciativa</small><b className={claseBono(ini.valor)}>{conSigno(ini.valor.total)}</b>
        </button>
        <div className="hm-dato" tabIndex={0} {...info(() => { const f = fichaValor('Velocidad', vel, { unidad: 'pies' }); return { ...f, lineas: [...(f.lineas ?? []), ...otras] }; })}><small>Velocidad</small><b>{vel.total}<em>pies</em></b></div>
        <div className="hm-dato" tabIndex={0} {...info(() => fichaValor('Competencia', h.competencia, { bono: true }), 'derecha')}><small>Competencia</small><b>{conSigno(h.competencia.total)}</b></div>
      </div>
      <Titulo>Características</Titulo>
      <div className="hm-cars">
        {CARACTERISTICAS.map(([k, abr, n]) => {
          const f = de(`prueba:${k}`);
          return (
            <button key={k} type="button" className="hm-car" aria-label={`${n} ${h.car[k].total}, modificador ${conSigno(h.mod[k])}: tirar la prueba`} onClick={(e) => void tirar(f, modoDe(e, 'normal'))}
              {...info(() => fichaValor(n, h.car[k], { descripcion: `Modificador ${conSigno(h.mod[k])}. Su prueba: ${conSigno(f.valor.total)}.`, ayuda: AYUDA_TIRAR }))}>
              <small>{abr}</small><b>{h.car[k].total}</b><span className={signo(h.mod[k])}>{conSigno(h.mod[k])}</span>
            </button>
          );
        })}
      </div>
      {a && insigniasDe(estado, a).length > 0 && (
        <>
          <Titulo>Lo que le afecta</Titulo>
          <FilaInsignias actor={a} tam={32} lado="arriba" conNombre />
        </>
      )}
      {usa(estado, 'peso') && <><Titulo extra={<span className="hm-kg"><b>{fmtKg(h.carga)}</b> / {fmtKg(h.cargaMax)} kg</span>}>Carga</Titulo><BarraCarga h={h} /></>}
      <div className="hm-accesos">
        <button type="button" onClick={() => onFichaCompleta(p.id, 'conjuros')}><IconoLinea d={LINEA.chispas} />Conjuros</button>
        <button type="button" onClick={() => onFichaCompleta(p.id, 'rasgos')}><IconoLinea d={LINEA.estrella} />Rasgos y recursos</button>
        <button type="button" className="oro" onClick={() => onFichaCompleta(p.id, 'datos')}>Ficha completa</button>
      </div>
    </>
  );
}

// ── Inventario ─────────────────────────────────────────────────────

function PestanaInventario({ p, h }: { p: Personaje; h: Hoja }) {
  const [busqueda, setBusqueda] = useState('');
  return (
    <div className="hm-inv">
      <Equipo p={p} h={h} busqueda={busqueda} />
      <div className="hm-mochila">
        <label className="hm-buscar">
          <Icono d={UI.lupa} size={17} />
          <input type="search" value={busqueda} placeholder="Buscar en el equipo y la mochila" aria-label="Buscar un objeto" onChange={(e) => setBusqueda(e.target.value)} />
        </label>
        <Inventario p={p} h={h} busqueda={busqueda} />
      </div>
    </div>
  );
}

// ── Tiradas ────────────────────────────────────────────────────────

const CLAVE_ORDEN = 'cofre:hoja-mesa:orden';
const leerOrden = (): OrdenHabilidades => {
  try { return ORDENES_HABILIDADES.find((o) => o.id === localStorage.getItem(CLAVE_ORDEN))?.id ?? 'nombre'; } catch { return 'nombre'; }
};

const MODOS: { id: EleccionModo; texto: string }[] = [{ id: 'desventaja', texto: 'Desventaja' }, { id: 'normal', texto: 'Normal' }, { id: 'ventaja', texto: 'Ventaja' }];
const COMPETENCIA = ['Sin competencia', 'Competente', 'Pericia'] as const;

function PestanaTiradas({ p, h }: { p: Personaje; h: Hoja }) {
  const { estado } = useCofre();
  const info = useInfoHud();
  const { tirar, esperaIniciativa } = useTirar(p);
  const [modo, setModo] = useState<EleccionModo>('normal');
  const [orden, setOrden] = useState(leerOrden);
  const [conLaVista, setConLaVista] = useState(true);
  const filas = useMemo(() => tiradasDeHoja(estado, p, h, conLaVista), [estado, p, h, conLaVista]);
  const grupo = (g: FilaTirada['grupo']) => filas.filter((f) => f.grupo === g);
  const pruebas = grupo('prueba'), salvaciones = grupo('salvacion'), [ini] = grupo('iniciativa');
  const pedidas = pendientesDe(estado, p.id);
  const alSol = !!percepcionAlSol(estado, p.id);

  const lanzar = (f: FilaTirada) => (e: MouseEvent) => {
    void tirar(f, modoDe(e, modo));
    // La ventaja elegida es para una tirada, como en el registro
    setModo('normal');
  };
  const ficha = (f: FilaTirada) => info(() => fichaValor(f.motivo, f.valor, {
    bono: true, ayuda: AYUDA_TIRAR, ...(f.grupo === 'habilidad' || f.comp ? { descripcion: COMPETENCIA[f.comp] } : {}),
  }), 'derecha');
  const celda = (f: FilaTirada) => (
    <button key={f.clave} type="button" className={`hm-celda ${f.comp ? 'comp' : ''}`} aria-label={`${f.motivo} ${conSigno(f.valor.total)}${f.comp ? ', competente' : ''}`} onClick={lanzar(f)} {...ficha(f)}>
      {f.comp > 0 && <i className="hm-marca c1" />}<b className={claseBono(f.valor)}>{conSigno(f.valor.total)}</b>
    </button>
  );
  const elegirOrden = (o: OrdenHabilidades) => {
    setOrden(o);
    try { localStorage.setItem(CLAVE_ORDEN, o); } catch { /* solo esta vez */ }
  };
  // Herramientas: cada una con su característica de costumbre o, para la próxima, con la que pida el Máster
  const [carHerr, setCarHerr] = useState<Caracteristica | null>(null);
  const herramientas = grupo('herramienta').map((f) => (carHerr ? conCaracteristica(h, f, carHerr) : f));
  const avisos = useMemo(() => avisosComunes(filas), [filas]);

  return (
    <>
      {esperaIniciativa && (
        <div className="hm-pide">
          <Imagen src={iconoBg3Archivo('initiative')} alt="" siFalla={null} />
          <div><small>Empieza el combate</small><b>Iniciativa</b></div>
          <button type="button" className="btn-oro" onClick={lanzar(ini)}>Tirar {conSigno(ini.valor.total)}</button>
        </div>
      )}
      {pedidas.map((l) => <Pedido key={l.id} l={l} p={p} filas={filas} conLaVista={conLaVista} />)}
      <div className="hm-modo" role="radiogroup" aria-label="Cómo va la próxima tirada">
        {MODOS.map((m) => <button key={m.id} type="button" role="radio" aria-checked={modo === m.id} className={`${m.id} ${modo === m.id ? 'on' : ''}`} onClick={() => setModo(m.id)}>{m.texto}</button>)}
      </div>
      {avisos.map((x) => <p key={x.texto} className={`hm-nota ${x.tipo === 'vent' ? 'buena' : ''}`}>{x.texto}</p>)}
      {alSol && <ConLaVista si={conLaVista} onCambio={setConLaVista} />}
      <div className="hm-seis">
        <button type="button" className="hm-ini" aria-label={`Iniciativa ${conSigno(ini.valor.total)}`} onClick={lanzar(ini)} {...ficha(ini)}>
          <span>Iniciativa</span><b className={claseBono(ini.valor)}>{conSigno(ini.valor.total)}</b>
        </button>
        <div className="hm-tabla">
          <span />
          {pruebas.map((f) => <span key={f.car} className="hm-cab-car"><Imagen src={iconoCar(f.car)} alt="" siFalla={null} />{ABREV_CAR[f.car]}</span>)}
          <span className="hm-rotulo">Prueba</span>{pruebas.map(celda)}
          <span className="hm-rotulo">Salvación</span>{salvaciones.map(celda)}
        </div>
      </div>
      <Titulo extra={(
        <span className="hm-orden" role="radiogroup" aria-label="Orden de las habilidades">
          {ORDENES_HABILIDADES.map((o) => <button key={o.id} type="button" role="radio" aria-checked={orden === o.id} onClick={() => elegirOrden(o.id)}>{o.texto}</button>)}
        </span>
      )}>Habilidades</Titulo>
      <div className="hm-habs">
        {ordenarHabilidades(grupo('habilidad'), orden).map((f) => (
          <button key={f.clave} type="button" className="hm-hab" aria-label={`${f.motivo} ${conSigno(f.valor.total)}, ${COMPETENCIA[f.comp].toLowerCase()}`} onClick={lanzar(f)} {...ficha(f)}>
            <i className={`hm-marca c${f.comp}`} />
            <Imagen src={iconoHabilidad(f.habilidad!)} alt="" siFalla={<i className="hm-sin-icono" />} />
            <span>{f.motivo}</span><small>{ABREV_CAR[f.car]}</small>
            <b className={claseBono(f.valor)}>{conSigno(f.valor.total)}</b>
          </button>
        ))}
      </div>
      {herramientas.length > 0 && (
        <>
          <Titulo extra={(
            <span className="hm-orden" role="group" aria-label="Característica de la prueba con herramientas">
              {CARACTERISTICAS.map(([k, , n]) => <button key={k} type="button" aria-pressed={carHerr === k} title={`Tirar con ${n}`} onClick={() => setCarHerr(carHerr === k ? null : k)}>{ABREV_CAR[k]}</button>)}
            </span>
          )}>Herramientas</Titulo>
          <div className="hm-habs hm-herr">
            {herramientas.map((f) => (
              <button key={f.clave} type="button" className="hm-hab" aria-label={`${f.motivo} ${conSigno(f.valor.total)}, ${COMPETENCIA[f.comp].toLowerCase()}`} onClick={(e) => { lanzar(f)(e); setCarHerr(null); }} {...ficha(f)}>
                <i className={`hm-marca c${f.comp}`} />
                <Imagen src={iconoCar(f.car)} alt="" siFalla={<i className="hm-sin-icono" />} />
                <span>{f.motivo}</span><small>{ABREV_CAR[f.car]}</small>
                <b className={claseBono(f.valor)}>{conSigno(f.valor.total)}</b>
              </button>
            ))}
          </div>
        </>
      )}
      <p className="hm-leyenda">
        <span><i className="hm-marca c1" />Competencia</span><span><i className="hm-marca c2" />Pericia</span>
        <span><b className="hm-desv">+1</b>con desventaja</span><span><b className="hm-vent">+1</b>con ventaja</span>
      </p>
    </>
  );
}

/** Lo que ha pedido el Máster, a un botón; se contesta en su misma tarjeta del registro (Pedidas.tsx). */
function Pedido({ l, p, filas, conLaVista }: { l: Pedida; p: Personaje; filas: FilaTirada[]; conLaVista: boolean }) {
  const { estado, rol, responderTirada } = useCofre();
  const [tirando, setTirando] = useState(false);
  const q = l.que;
  const f = q.tipo === 'herramienta' ? { valor: pruebaHerramienta(hoja(estado, p), q.herramienta, q.car).valor } : filas.find((x) => x.clave === (q.tipo === 'habilidad' ? `habilidad:${q.habilidad}` : `${q.tipo}:${q.car}`));
  const icono = q.tipo === 'habilidad' ? iconoHabilidad(q.habilidad) : iconoCar(q.car);
  return (
    <div className="hm-pide">
      <Imagen src={icono} alt="" siFalla={null} />
      <div>
        <small>{rol?.tipo === 'dm' ? 'Pedida, sin tirar' : 'El Máster te pide'}{l.motivo ? ` · ${l.motivo}` : ''}</small>
        <b>{textoQue(l.que)}</b>
      </div>
      <button type="button" className="btn-oro" disabled={tirando} onClick={() => { setTirando(true); void responderTirada(l.id, p.id, conLaVista).finally(() => setTirando(false)); }}>
        {tirando ? 'Tirando…' : `Tirar ${f ? conSigno(f.valor.total) : ''}`}
      </button>
    </div>
  );
}
