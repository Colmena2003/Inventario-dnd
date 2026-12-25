// «Encuentros», en el cajón de criaturas de la tira (solo el Máster): los combates montados antes de la sesión, para
// sacarlos al mapa de una vez. Se guardan los que ya hay puestos en la escena (con su sitio) o se hacen a mano, y dicen
// lo difíciles que son para quien va a jugar, en 2014 o en 2024. La lógica: domain/encuentrosPreparados.ts.
import { useMemo, useState } from 'react';
import { actorDe, normalizar } from '../../domain/actor';
import { fichaParaBestiario, yaEnBestiario, type EntradaCriatura } from '../../domain/compendioCriaturas';
import type { ResultadoEncuentro } from '../../domain/dificultad';
import { edicionDe, type Edicion } from '../../domain/ediciones';
import {
  conCuantas, conEscondidas, criaturasDelMapa, dificultadPreparado, enElMapa, gruposDe, NOTAS_MAX, PREPARADAS_MAX, preparadosDe,
  type DatosEncuentro, type EscenaEncuentro,
} from '../../domain/encuentrosPreparados';
import { escena, NOMBRE_ESCENA_MAX } from '../../domain/escenas';
import { nuevoId } from '../../domain/reglas';
import type { Criatura } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { SelectorEdicion } from '../Edicion';
import { useExportarIA } from '../exportarIACtx';
import { Token } from '../Token';
import { useBuscarCompendio } from './buscarCriaturas';

const bandoDe = (c?: Pick<Criatura, 'actitud'>) => (c?.actitud === 'no agresiva' ? 'aliado' as const : c?.actitud === 'desconocida' ? 'neutral' as const : 'enemigo' as const);
/** Criaturas del bestiario que se enseñan al buscar. */
const DEL_BESTIARIO = 8;

interface Props {
  escenaId: string | undefined;
  /** Saca sus criaturas al mapa; dice si han salido. */
  onSacar: (x: EscenaEncuentro, alCombate: boolean) => boolean;
  /** Abre esa escena (la del encuentro). */
  onVerEscena: (id: string) => void;
}

export function CajonEncuentros({ escenaId, onSacar, onVerEscena }: Props) {
  const { estado, hacerMesa } = useCofre();
  const avisar = useAvisar();
  const paraIA = useExportarIA();
  const [abierto, setAbierto] = useState<string | null>(null);
  const [alCombate, setAlCombate] = useState(false);
  const [edicion, setEdicion] = useState<Edicion>(edicionDe(estado));
  const lista = preparadosDe(estado);
  const enMapa = criaturasDelMapa(estado, escenaId);
  const crear = (datos: DatosEncuentro, base: string) => {
    const usados = new Set(lista.map((x) => x.nombre));
    let nombre = base;
    for (let k = 2; usados.has(nombre); k++) nombre = `${base} ${k}`;
    const id = nuevoId('enc');
    const m = hacerMesa({ tipo: 'guardar-preparado', preparadoId: id, nombre, datos });
    if (m) avisar(m, true);
    else setAbierto(id);
  };
  const x = lista.find((y) => y.id === abierto);
  if (x) return <EditarEncuentro key={x.id} x={x} escenaId={escenaId} edicion={edicion} onEdicion={setEdicion} onVolver={() => setAbierto(null)} />;
  return (
    <>
      <div className="cep-crear">
        <button type="button" className="btn sec peq" disabled={!enMapa.length} title={enMapa.length ? 'Guarda las criaturas de esta escena, cada una en su sitio' : 'No hay criaturas en esta escena'}
          onClick={() => crear({ criaturas: enMapa, escenaId }, escena(estado, escenaId)?.nombre ?? 'Encuentro')}>Copiar del mapa{enMapa.length ? ` (${enMapa.length})` : ''}</button>
        <button type="button" className="btn sec peq" onClick={() => crear({ criaturas: [] }, 'Encuentro')}>Nuevo</button>
      </div>
      {paraIA.puede('grupo') && (
        <div className="cep-crear">
          <button type="button" className="btn sec peq" title="La ficha completa de cada uno y el poder del grupo, para pedirle encuentros a una IA" onClick={() => paraIA.abrir('grupo')}>Exportar el grupo para una IA</button>
        </div>
      )}
      {lista.length > 0 && (
        <div className="cb-opciones"><label><input type="checkbox" checked={alCombate} onChange={(e) => setAlCombate(e.target.checked)} /> Al sacarlas, entran en el combate</label></div>
      )}
      {!lista.length && <p className="mesa-vacio">Prepara aquí los combates de la próxima sesión: monta las criaturas en el mapa y guárdalas, o haz uno nuevo a mano. Solo los ves tú.</p>}
      <ul className="mesa-cri-lista cep-lista">
        {lista.map((y) => {
          const d = y.encuentro, grupos = gruposDe(estado, d);
          const suya = escena(estado, d.escenaId);
          const puestas = enElMapa(estado, y.id, escenaId);
          return (
            <li key={y.id}>
              <button type="button" className="cep-abrir" onClick={() => setAbierto(y.id)} aria-label={`Editar ${y.nombre}`}>
                <b>{y.nombre}</b>
                <Sello r={dificultadPreparado(estado, d, edicion)} vacio={!d.criaturas.length} />
                <span className="cep-tokens">
                  {grupos.slice(0, 5).map((g) => (
                    <span key={g.criaturaId} title={`${g.cuantas} × ${g.criatura?.nombre ?? 'ya no está en el bestiario'}`}>
                      <Token nombre={g.criatura?.nombre ?? '?'} token={g.criatura?.tokenUrl} tam={30} pv={1} max={1} modoVida="oculta" bando={bandoDe(g.criatura)} />
                      <small>×{g.cuantas}</small>
                    </span>
                  ))}
                  {grupos.length > 5 && <small>+{grupos.length - 5}</small>}
                  {!grupos.length && <small>Sin criaturas todavía</small>}
                </span>
              </button>
              <div className="cep-pie">
                {puestas > 0 ? <span className="ya">{puestas} en el mapa</span>
                  : suya && suya.id !== escenaId ? <button type="button" className="cep-escena" onClick={() => onVerEscena(suya.id)} title={`Sus sitios son de ${suya.nombre}: ábrela para que salgan en ellos`}>Ir a {suya.nombre}</button>
                  : <span />}
                <button type="button" className={`btn peq ${puestas ? 'sec' : 'pri'}`} disabled={!escenaId || !grupos.length}
                  title={!escenaId ? 'Abre una escena para sacarlo al mapa' : !grupos.length ? 'Añade antes alguna criatura al encuentro' : undefined} aria-label={`Sacar ${y.nombre} al mapa${puestas ? ' otra vez' : ''}`} onClick={() => onSacar(y, alCombate)}>{puestas ? 'Otra vez' : 'Al mapa'}</button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Sello({ r, vacio }: { r: ResultadoEncuentro | null; vacio?: boolean }) {
  if (!r || vacio) return null;
  return <span className={`cep-sello d-${r.dificultad}`} title={`Dificultad con las reglas de ${r.edicion}`}>{r.nombre}</span>;
}

function EditarEncuentro({ x, escenaId, edicion, onEdicion, onVolver }: { x: EscenaEncuentro; escenaId: string | undefined; edicion: Edicion; onEdicion: (e: Edicion) => void; onVolver: () => void }) {
  const { estado, hacerMesa, guardarCriatura } = useCofre();
  const avisar = useAvisar();
  const d = x.encuentro;
  const [nombre, setNombre] = useState(x.nombre);
  const [notas, setNotas] = useState(d.notas ?? '');
  const [buscar, setBuscar] = useState('');
  const [borrar, setBorrar] = useState(false);
  const guardar = (datos: DatosEncuentro, n = x.nombre) => {
    const m = hacerMesa({ tipo: 'guardar-preparado', preparadoId: x.id, nombre: n, datos });
    if (m) avisar(m, true);
    return !m;
  };
  const grupos = gruposDe(estado, d);
  const r = dificultadPreparado(estado, d, edicion);
  const suya = escena(estado, d.escenaId);
  const delMapa = criaturasDelMapa(estado, escenaId);
  const { buscando, cargado, delCompendio, yaSale } = useBuscarCompendio(estado, buscar, edicion);
  const delBestiario = useMemo(() => {
    const q = normalizar(buscar.trim());
    return q ? (estado.bestiario ?? []).filter((c) => !yaSale(c) && normalizar(c.nombre).includes(q)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).slice(0, DEL_BESTIARIO) : [];
  }, [estado.bestiario, buscar, yaSale]);
  const cuantas = (id: string, n: number) => {
    const nuevo = conCuantas(d, id, n);
    if (n > 0 && nuevo.criaturas.length === d.criaturas.length) { avisar(`Como mucho ${PREPARADAS_MAX} criaturas en un encuentro`, true); return; }
    guardar(nuevo);
  };
  const sumar = (id: string) => cuantas(id, d.criaturas.filter((c) => c.criaturaId === id).length + 1);
  const traer = (e: EntradaCriatura) => {
    const ya = yaEnBestiario(estado.bestiario, e);
    if (ya) { sumar(ya.id); return; }
    const g = guardarCriatura(fichaParaBestiario(e));
    if (g.ok) sumar(g.id); else avisar(g.motivo, true);
  };
  /** Cuántas lleva ya, en su fila del buscador. */
  const van = (id: string | undefined) => { const n = d.criaturas.filter((c) => c.criaturaId === id).length; return n > 0 && <> · <b className="cep-ya">{n} en él</b></>; };
  const acabarNombre = () => {
    const n = nombre.trim();
    if (n === x.nombre) return;
    if (!n || !guardar(d, n)) setNombre(x.nombre);
  };
  const datosDe = (c: { tamano?: string; desafio?: string; ca?: number }) => [c.tamano, c.desafio ? `VD ${c.desafio}` : '', c.ca ? `CA ${c.ca}` : ''].filter(Boolean).join(' · ');
  return (
    <div className="cep-editar">
      <div className="cep-nombre">
        <button type="button" className="btn sec peq" onClick={onVolver}>‹ Todos</button>
        <input aria-label="Nombre del encuentro" value={nombre} maxLength={NOMBRE_ESCENA_MAX} onChange={(e) => setNombre(e.target.value)} onBlur={acabarNombre}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      </div>

      <section className="cep-dificultad" aria-label="Dificultad">
        <div className="cep-dif-cab"><Sello r={r} /><SelectorEdicion valor={edicion} onCambio={onEdicion} etiqueta="Reglas" /></div>
        {r ? <Barra r={r} /> : <p className="mesa-pista">Marca quién va a jugar para medir la dificultad.</p>}
        <div className="cep-quien" role="group" aria-label="Quién va a jugar">
          {estado.personajes.map((p) => {
            const falta = !!d.faltan?.includes(p.id);
            const primero = p.nombre.split(' ')[0];
            return (
              <button key={p.id} type="button" aria-pressed={!falta} className={falta ? 'falta' : ''} title={falta ? `${primero} no viene: no cuenta` : `${primero} cuenta para la dificultad`}
                onClick={() => guardar({ ...d, faltan: falta ? d.faltan!.filter((id) => id !== p.id) : [...(d.faltan ?? []), p.id] })}>
                <Token nombre={p.nombre} token={actorDe(estado, p.id)?.tokenUrl} color={p.color} tam={30} pv={1} max={1} modoVida="oculta" bando="aliado" />
                <small>{primero}</small>
              </button>
            );
          })}
        </div>
      </section>

      {/* El buscador, encima de las que ya lleva: debajo, cada una que se añade lo bajaba una fila y el siguiente clic caía en otra */}
      <label className="mesa-cri-buscar">
        <span className="sr-only">Añadir una criatura del bestiario o del compendio</span>
        <input type="search" placeholder="Añadir criatura (bestiario y compendio)…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </label>
      {buscando && !delBestiario.length && !delCompendio.length && <p className="mesa-vacio">{cargado ? 'Ninguna se llama así.' : 'Buscando en el compendio…'}</p>}
      {(delBestiario.length > 0 || delCompendio.length > 0) && (
        <ul className="mesa-cri-lista comp cep-busca">
          {delBestiario.map((c) => (
            <li key={c.id}>
              <Token nombre={c.nombre} token={c.tokenUrl} tam={32} pv={1} max={1} modoVida="oculta" bando={bandoDe(c)} />
              <span className="tx"><b>{c.nombre}</b><span>{datosDe(c)}{van(c.id)}</span></span>
              <button type="button" className="btn sec peq" aria-label={`Añadir ${c.nombre}`} onClick={() => sumar(c.id)}>Añadir</button>
            </li>
          ))}
          {delCompendio.map((e) => (
            <li key={e.clave} title={e.libro}>
              <Token nombre={e.ficha.nombre} token={e.ficha.tokenUrl} tam={32} pv={1} max={1} modoVida="oculta" bando="enemigo" />
              <span className="tx"><b>{e.ficha.nombre}</b><span>{datosDe(e.ficha)} · {edicion}{van(yaEnBestiario(estado.bestiario, e)?.id)}</span></span>
              <button type="button" className="btn sec peq" aria-label={`Añadir ${e.ficha.nombre} del compendio`} onClick={() => traer(e)}>Añadir</button>
            </li>
          ))}
        </ul>
      )}

      <ul className="mesa-cri-lista comp cep-grupos">
        {grupos.map((g) => {
          const n = g.criatura?.nombre ?? 'Ya no está en el bestiario';
          const todas = g.ocultas === g.cuantas;
          return (
            <li key={g.criaturaId}>
              <Token nombre={n} token={g.criatura?.tokenUrl} tam={36} pv={1} max={1} modoVida="oculta" bando={bandoDe(g.criatura)} />
              <span className="tx"><b title={n}>{n}</b><span>{g.criatura ? datosDe(g.criatura) : 'No saldrá al mapa'}</span></span>
              <button type="button" className={`cep-ojo ${todas ? 'on' : ''}`} aria-pressed={todas} aria-label={`${n}: entran escondidas`}
                title={todas ? 'Entran escondidas: pulsa para que se vean' : g.ocultas ? `${g.ocultas} entran escondidas: pulsa para esconderlas todas` : 'Se ven al salir: pulsa para que entren escondidas'}
                onClick={() => guardar(conEscondidas(d, g.criaturaId, !todas))}><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="2.8" />{todas && <path d="M4 20 20 4" />}</svg></button>
              <span className="cep-cuantas">
                <button type="button" aria-label={`${n}: una menos`} onClick={() => cuantas(g.criaturaId, g.cuantas - 1)}>−</button>
                <b aria-live="polite">{g.cuantas}</b>
                <button type="button" aria-label={`${n}: una más`} disabled={!g.criatura} title={g.criatura ? undefined : 'Ya no está en el bestiario: no se pueden añadir más'} onClick={() => sumar(g.criaturaId)}>+</button>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="cep-sitio">
        <span>{suya ? <>Sitios de <b>{suya.nombre}</b></> : 'Sin sitio: salen juntas en el centro de la vista'}</span>
        <button type="button" className="btn sec peq" disabled={!delMapa.length} title="Cambia sus criaturas por las que hay ahora en esta escena, cada una donde está"
          onClick={() => { if (guardar({ ...d, criaturas: delMapa, escenaId })) avisar('Guardado como está en el mapa'); }}>Copiar del mapa</button>
      </div>

      <label className="cep-notas"><span>Notas (solo tú)</span>
        <textarea rows={3} maxLength={NOTAS_MAX} value={notas} onChange={(e) => setNotas(e.target.value)} onBlur={() => { if (notas !== (d.notas ?? '')) guardar({ ...d, notas }); }} />
      </label>
      <button type="button" className={`btn peq ${borrar ? 'peligro' : 'sec'}`} onBlur={() => setBorrar(false)}
        onClick={() => { if (!borrar) { setBorrar(true); return; } const m = hacerMesa({ tipo: 'borrar-preparado', preparadoId: x.id }); if (m) avisar(m, true); else onVolver(); }}>
        {borrar ? '¿Seguro? Borrar' : 'Borrar encuentro'}
      </button>
    </div>
  );
}

/** Los PX del encuentro sobre los umbrales de la party. */
function Barra({ r }: { r: ResultadoEncuentro }) {
  const tope = Math.max(r.umbrales[r.umbrales.length - 1].px * 1.25, r.pxDificultad, 1);
  return (
    <>
      <div className="cep-barra" aria-hidden="true">
        <i className={`d-${r.dificultad}`} style={{ width: `${Math.min(100, (r.pxDificultad / tope) * 100)}%` }} />
        {r.umbrales.map((u) => <s key={u.id} style={{ left: `${(u.px / tope) * 100}%` }} />)}
      </div>
      <div className="cep-umbrales">{r.umbrales.map((u) => <span key={u.id} className={u.id === r.dificultad ? 'on' : ''}>{u.nombre} <b>{u.px}</b></span>)}</div>
      <p className="mesa-pista">
        <b>{r.px} PX</b>{r.multiplicador !== 1 ? <> × {String(r.multiplicador).replace('.', ',')} por el número de criaturas: <b>{r.pxDificultad}</b></> : ''}
        {r.sinDesafio ? ` · ${r.sinDesafio} sin desafío apuntado no ${r.sinDesafio === 1 ? 'cuenta' : 'cuentan'}` : ''}
      </p>
    </>
  );
}
