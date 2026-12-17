// El compendio de criaturas (herramienta del Máster en la Mesa; compendioCriaturas.ts): las criaturas oficiales de
// 5etools, de 2014 y de 2024 por separado, con su ficha estructurada lista para jugar. El Máster busca, mira la ficha
// y la añade a su bestiario; desde ahí la arrastra al tablero (pestaña Criaturas) y la juega con su barra.
// Los datos se cargan al abrir la herramienta (no pesan en la web hasta entonces) y las imágenes se enlazan a 5etools.

import { useEffect, useMemo, useState } from 'react';
import { valorDesafio } from '../../domain/bestiario';
import {
  cargarCompendioCriaturas, filtrarCompendio, fichaParaBestiario, limiteForma, yaEnBestiario, type EntradaCriatura, type FiltroCompendio,
} from '../../domain/compendioCriaturas';
import { edicionDe, type Edicion, type FiltroEdicion } from '../../domain/ediciones';
import type { Criatura } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { FichaVisual } from '../criatura/TallerCriatura';
import { EtiquetaEdicion, SelectorEdicion } from '../Edicion';
import { UI } from '../iconos';
import { ICONOS } from '../iconosJuego';
import { Esquinas, Icono } from '../piezas';
import '../../styles/criatura.css';
import '../../styles/compendioCriaturas.css';

const DESAFIOS = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))];
/** Cuántas se pintan de una vez (las demás, al pedir más): la lista es larga y cada una lleva su token. */
const TANDA = 80;

const comoCriatura = (e: EntradaCriatura): Criatura => ({ ...e.ficha, id: e.clave, creada: 0, actualizada: 0 });

export function CompendioCriaturas({ busqueda }: { busqueda: string }) {
  const { estado, guardarCriatura } = useCofre();
  const avisar = useAvisar();
  const [lista, setLista] = useState<EntradaCriatura[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ed, setEd] = useState<FiltroEdicion>(() => edicionDe(estado));
  const [tipo, setTipo] = useState('');
  const [crMax, setCrMax] = useState('');
  const [familiar, setFamiliar] = useState(false);
  const [forma, setForma] = useState<{ nivel: number; luna: boolean } | null>(null);
  const [ver, setVer] = useState<string | null>(null);
  const [cuantas, setCuantas] = useState(TANDA);

  useEffect(() => {
    let vivo = true;
    cargarCompendioCriaturas().then((l) => { if (vivo) setLista(l); }).catch(() => { if (vivo) setError('No se ha podido cargar el compendio de criaturas'); });
    return () => { vivo = false; };
  }, []);

  // La Forma salvaje mira una edición concreta: con «Las dos», la de la campaña
  const edForma: Edicion = ed === 'todas' ? edicionDe(estado) : ed;
  const filtro: FiltroCompendio = {
    texto: busqueda, edicion: ed, ...(tipo ? { tipo } : {}), ...(crMax ? { crMax: valorDesafio(crMax) } : {}),
    ...(familiar ? { etiqueta: 'familiar' } : {}), ...(forma ? { forma: { edicion: edForma, nivel: forma.nivel, luna: forma.luna } } : {}),
  };
  const clave = JSON.stringify(filtro);
  const visibles = useMemo(() => (lista ? filtrarCompendio(lista, filtro) : []), [lista, clave]); // `clave` resume el filtro entero
  useEffect(() => setCuantas(TANDA), [clave]);
  const tipos = useMemo(() => [...new Set((lista ?? []).map((e) => e.ficha.tipo).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'es')), [lista]);
  const viendo = (lista ?? []).find((e) => e.clave === ver) ?? null;
  const limite = forma ? limiteForma({ edicion: edForma, nivel: forma.nivel, luna: forma.luna }) : null;

  const anadir = (e: EntradaCriatura) => {
    const ya = yaEnBestiario(estado.bestiario, e);
    if (ya) { avisar(`${e.ficha.nombre} ya está en tu bestiario`); return; }
    const r = guardarCriatura(fichaParaBestiario(e));
    if (!r.ok) { avisar(r.motivo, true); return; }
    avisar(`${e.ficha.nombre} (${e.edicion}) añadida a tu bestiario: arrástrala al tablero desde la pestaña Criaturas`);
  };

  return (
    <main className="bestiario comp-cr">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={ICONOS.book} />
          <div>
            <h1>Compendio de criaturas</h1>
            <span>{lista ? `${visibles.length} de ${lista.length} criaturas` : 'Cargando…'} · fichas oficiales listas para jugar con la barra · busca arriba por nombre</span>
          </div>
        </div>
        <div className="bib-filtros comp-cr-filtros">
          <SelectorEdicion valor={ed} onCambio={setEd} todas />
          <label className="orden">
            Tipo
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Todos</option>
              {tipos.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="orden">
            Desafío hasta
            <select value={crMax} onChange={(e) => setCrMax(e.target.value)}>
              <option value="">Cualquiera</option>
              {DESAFIOS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <button type="button" className={`chip ${familiar ? 'on' : ''}`} aria-pressed={familiar} title="Las que valen como familiar (Find Familiar y el Pacto de la cadena)" onClick={() => setFamiliar(!familiar)}>Familiares</button>
          <button type="button" className={`chip ${forma ? 'on' : ''}`} aria-pressed={!!forma} title="Solo las formas que puede tomar un druida con Forma salvaje" onClick={() => setForma(forma ? null : { nivel: 2, luna: false })}>Formas del druida</button>
          {forma && (
            <span className="comp-cr-forma">
              <label>Nivel <input type="number" min={2} max={20} value={forma.nivel} onChange={(e) => setForma({ ...forma, nivel: Math.max(2, Math.min(20, Number(e.target.value) || 2)) })} /></label>
              <label><input type="checkbox" checked={forma.luna} onChange={(e) => setForma({ ...forma, luna: e.target.checked })} /> Círculo de la Luna</label>
              {limite && <small>{edForma}: desafío {limite.cr < 1 ? (limite.cr === 0.25 ? '1/4' : '1/2') : limite.cr} como mucho{limite.sinVolar ? ', sin volar' : ''}{limite.sinNadar ? ', sin nadar' : ''}</small>}
            </span>
          )}
        </div>
      </header>

      <div className="comp-cr-cuerpo">
        {error ? <div className="bib-vacia"><h2>{error}</h2><p>Prueba a recargar la página.</p></div>
          : !lista ? <div className="bib-vacia"><h2>Abriendo el compendio…</h2></div>
            : visibles.length === 0 ? <div className="bib-vacia"><h2>Ninguna coincide</h2><p>Prueba con otro nombre (en inglés, como en el libro) o quita algún filtro.</p></div>
              : (
                <ul className="comp-cr-lista" aria-label="Criaturas del compendio">
                  {visibles.slice(0, cuantas).map((e) => (
                    <li key={e.clave}>
                      <Fila e={e} activa={e.clave === ver} enBestiario={!!yaEnBestiario(estado.bestiario, e)} onVer={() => setVer(e.clave)} onAnadir={() => anadir(e)} />
                    </li>
                  ))}
                  {visibles.length > cuantas && (
                    <li><button type="button" className="btn sec comp-cr-mas" onClick={() => setCuantas(cuantas + TANDA)}>Ver {Math.min(TANDA, visibles.length - cuantas)} más ({visibles.length - cuantas} quedan)</button></li>
                  )}
                </ul>
              )}
        <aside className="comp-cr-ficha" aria-label="Ficha">
          {viendo ? (
            <>
              <div className="comp-cr-acc">
                <span className="comp-cr-libro">{viendo.libro} · {viendo.edicion}</span>
                {yaEnBestiario(estado.bestiario, viendo)
                  ? <span className="comp-cr-ya"><Icono d={UI.check} size={16} />Ya está en tu bestiario</span>
                  : <button type="button" className="btn pri" onClick={() => anadir(viendo)}><Icono d={UI.mas} size={18} />Añadir a mi bestiario</button>}
              </div>
              <FichaVisual c={comoCriatura(viendo)} />
            </>
          ) : (
            <div className="bib-vacia"><h2>Elige una criatura</h2><p>Verás su ficha con todo lo que hará sola en la mesa: ataques, salvaciones, defensas y pasivas.</p></div>
          )}
        </aside>
      </div>
    </main>
  );
}

function Fila({ e, activa, enBestiario, onVer, onAnadir }: { e: EntradaCriatura; activa: boolean; enBestiario: boolean; onVer: () => void; onAnadir: () => void }) {
  const f = e.ficha;
  const auto = f.habilidades.filter((h) => h.ataque).length;
  return (
    <div className={`comp-cr-fila ${activa ? 'on' : ''}`}>
      <button type="button" className="comp-cr-ver" onClick={onVer} aria-pressed={activa}>
        <span className="comp-cr-token">{f.tokenUrl ? <img src={f.tokenUrl} alt="" loading="lazy" decoding="async" /> : <Icono d={UI.calavera} size={22} />}</span>
        <span className="comp-cr-nombre">
          <b>{f.nombre}</b>
          <small>{[f.tamano, f.tipo, f.subtipo].filter(Boolean).join(' · ')}</small>
        </span>
        <EtiquetaEdicion edicion={e.edicion} />
        <span className="comp-cr-num" title="Desafío">VD <b>{f.desafio ?? '—'}</b></span>
        <span className="comp-cr-num" title="Clase de armadura">CA <b>{f.ca ?? '?'}</b></span>
        <span className="comp-cr-num" title="Puntos de vida">PV <b>{f.pv ?? '?'}</b></span>
        <span className="comp-cr-auto" title="Acciones que la mesa resuelve sola">{auto ? `${auto} automática${auto === 1 ? '' : 's'}` : 'solo texto'}</span>
      </button>
      {enBestiario
        ? <span className="comp-cr-ya" title="Ya está en tu bestiario"><Icono d={UI.check} size={16} /></span>
        : <button type="button" className="ibtn" aria-label={`Añadir ${f.nombre} a mi bestiario`} title="Añadir a mi bestiario" onClick={onAnadir}><Icono d={UI.mas} /></button>}
    </div>
  );
}
