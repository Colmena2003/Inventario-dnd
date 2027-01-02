// El compendio de criaturas (herramienta del Máster en la Mesa; compendioCriaturas.ts): las criaturas oficiales de
// 5etools, de 2014 y de 2024 por separado, con su ficha estructurada lista para jugar. El Máster busca, mira la ficha
// y la añade a su bestiario; desde ahí la arrastra al tablero (pestaña Criaturas) y la juega con su barra.
// Los datos se cargan al abrir la herramienta (no pesan en la web hasta entonces) y las imágenes se enlazan a 5etools.

import { useEffect, useMemo, useState } from 'react';
import { valorDesafio } from '../../domain/bestiario';
import {
  atrasoDe, cargarCompendioCriaturas, fichaInvocada, filtrarCompendio, fichaParaBestiario, limiteForma, nivelesInvocacion, puestaAlDia, yaEnBestiario,
  type DatosLanzamiento, type EntradaCriatura, type FichaCompendio, type FiltroCompendio,
} from '../../domain/compendioCriaturas';
import { CLAVE_COMPANERO_REANIMADO, modificacionesDe } from '../../domain/companeroReanimado';
import { hoja } from '../../domain/hoja';
import { clasesDeRegla, primerNombre } from '../../domain/reglas';
import { norm } from '../../domain/texto';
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
import { Imagen } from '../Imagen';
import { EntradaNumero } from '../EntradaNumero';

/** Etiquetas que no son un conjuro o un rasgo de donde sale (se filtran de otra forma). */
const OCULTAS = new Set(['conjurada', 'enjambre', 'forma elemental']);
const NOMBRE_ORIGEN: Record<string, string> = {
  'Find Familiar': 'Find Familiar (familiares)', 'invocación': 'Cualquier invocación de conjuro', 'compañero': 'Cualquier compañero',
};

const DESAFIOS = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))];
/** Cuántas se pintan de una vez (las demás, al pedir más): la lista es larga y cada una lleva su token. */
const TANDA = 80;

const comoCriatura = (f: EntradaCriatura['ficha'], id: string): Criatura => ({ ...f, id, creada: 0, actualizada: 0 });

export function CompendioCriaturas({ busqueda }: { busqueda: string }) {
  const { estado, guardarCriatura } = useCofre();
  const avisar = useAvisar();
  const [lista, setLista] = useState<EntradaCriatura[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ed, setEd] = useState<FiltroEdicion>(() => edicionDe(estado));
  const [tipo, setTipo] = useState('');
  const [crMax, setCrMax] = useState('');
  const [etiqueta, setEtiqueta] = useState('');
  const [forma, setForma] = useState<{ nivel: number; luna: boolean } | null>(null);
  const [ver, setVer] = useState<string | null>(null);
  const [cuantas, setCuantas] = useState(TANDA);

  const pedir = () => {
    setError(null);
    cargarCompendioCriaturas().then(setLista, () => setError('No se ha podido cargar el compendio de criaturas'));
  };
  useEffect(pedir, []);

  // La Forma salvaje mira una edición concreta: con «Las dos», la de la campaña
  const edForma: Edicion = ed === 'todas' ? edicionDe(estado) : ed;
  const filtro: FiltroCompendio = {
    texto: busqueda, edicion: ed, ...(tipo ? { tipo } : {}), ...(crMax ? { crMax: valorDesafio(crMax) } : {}),
    ...(etiqueta ? { etiqueta } : {}), ...(forma ? { forma: { edicion: edForma, nivel: forma.nivel, luna: forma.luna } } : {}),
  };
  const clave = JSON.stringify(filtro);
  // Las del bestiario que se guardaron antes de un arreglo del compendio
  const atrasadas = useMemo(() => (lista ?? []).filter((e) => { const c = e.invocacion ? undefined : yaEnBestiario(estado.bestiario, e); return !!c && !!atrasoDe(c, e.ficha); }), [lista, estado.bestiario]);
  const [soloAtrasadas, setSoloAtrasadas] = useState(false);
  const verAtrasadas = soloAtrasadas && atrasadas.length > 0;
  const filtradas = useMemo(() => (lista ? filtrarCompendio(lista, filtro) : []), [lista, clave]); // `clave` resume el filtro entero
  const visibles = verAtrasadas ? atrasadas : filtradas;
  useEffect(() => setCuantas(TANDA), [clave]);
  const origenes = useMemo(() => [...new Set((lista ?? []).flatMap((e) => e.etiquetas ?? []).filter((t) => !OCULTAS.has(t)))]
    .sort((a, b) => (NOMBRE_ORIGEN[a] ?? a).localeCompare(NOMBRE_ORIGEN[b] ?? b, 'en')), [lista]);
  const tipos = useMemo(() => [...new Set((lista ?? []).map((e) => e.ficha.tipo).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'es')), [lista]);
  const viendo = (lista ?? []).find((e) => e.clave === ver) ?? null;
  const limite = forma ? limiteForma({ edicion: edForma, nivel: forma.nivel, luna: forma.luna }) : null;

  const anadir = (e: EntradaCriatura, l?: DatosLanzamiento) => {
    const f = fichaParaBestiario(e, l);
    if (yaEnBestiario(estado.bestiario, e, e.invocacion ? l : undefined)) { avisar(`${f.nombre} ya está en tu bestiario`); return; }
    const r = guardarCriatura(f);
    if (!r.ok) { avisar(r.motivo, true); return; }
    avisar(`${f.nombre} (${e.edicion}) añadida a tu bestiario: arrástrala al tablero desde la pestaña Criaturas`);
  };

  const ponerAlDia = (c: Criatura, f: FichaCompendio) => {
    const r = guardarCriatura(puestaAlDia(c, f), c.id);
    avisar(r.ok ? `${c.nombre} está al día con el compendio` : r.motivo, !r.ok);
  };

  return (
    <main className="bestiario comp-cr">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={ICONOS.book} />
          <div>
            <h1>Compendio de criaturas</h1>
            <span>{lista ? `${visibles.length} de ${lista.length} criaturas` : 'Cargando…'} · listas para jugar con la barra · busca arriba por su nombre en inglés</span>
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
          <label className="orden" title="Las que trae un conjuro o un rasgo: Summon Beast, Conjure Fey, Find Familiar…">
            Sale de
            <select value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)}>
              <option value="">Cualquiera</option>
              {origenes.map((o) => <option key={o} value={o}>{NOMBRE_ORIGEN[o] ?? o}</option>)}
            </select>
          </label>
          <button type="button" className={`chip ${forma ? 'on' : ''}`} aria-pressed={!!forma} title="Solo las formas que puede tomar un druida con Forma salvaje" onClick={() => setForma(forma ? null : { nivel: 2, luna: false })}>Formas del druida</button>
          {forma && (
            <span className="comp-cr-forma">
              <label>Nivel <EntradaNumero min={2} max={20} value={forma.nivel} onChange={(e) => setForma({ ...forma, nivel: Math.max(2, Math.min(20, Number(e.target.value) || 2)) })} /></label>
              <label><input type="checkbox" checked={forma.luna} onChange={(e) => setForma({ ...forma, luna: e.target.checked })} /> Círculo de la Luna</label>
              {limite && <small>{edForma}: desafío {limite.cr < 1 ? (limite.cr === 0.25 ? '1/4' : '1/2') : limite.cr} como mucho{limite.sinVolar ? ', sin volar' : ''}{limite.sinNadar ? ', sin nadar' : ''}</small>}
            </span>
          )}
        </div>
      </header>

      {atrasadas.length > 0 && (
        <div className="comp-cr-atraso" role="status">
          <p>{atrasadas.length === 1 ? <><b>{atrasadas[0].ficha.nombre}</b>, de tu bestiario, no coincide</> : <><b>{atrasadas.length}</b> criaturas de tu bestiario no coinciden</>} con el compendio: se {atrasadas.length === 1 ? 'guardó' : 'guardaron'} antes de un arreglo o {atrasadas.length === 1 ? 'la' : 'las'} cambiaste tú.</p>
          <button type="button" className="btn sec peq" aria-pressed={verAtrasadas} onClick={() => { setSoloAtrasadas(!verAtrasadas); if (!verAtrasadas) setVer(atrasadas[0].clave); }}>{verAtrasadas ? 'Ver todas' : atrasadas.length === 1 ? 'Verla' : 'Ver cuáles'}</button>
        </div>
      )}
      <div className="comp-cr-cuerpo">
        {error ? <div className="bib-vacia"><h2>{error}</h2><p>Comprueba la conexión.</p><button type="button" className="btn sec" onClick={pedir}>Reintentar</button></div>
          : !lista ? <div className="bib-vacia"><h2>Abriendo el compendio…</h2></div>
            : visibles.length === 0 ? <div className="bib-vacia"><h2>Ninguna coincide</h2><p>Prueba con otro nombre (en inglés, como en el libro) o quita algún filtro.</p></div>
              : (
                <ul className="comp-cr-lista" aria-label="Criaturas del compendio">
                  {visibles.slice(0, cuantas).map((e) => (
                    <li key={e.clave}>
                      <Fila e={e} activa={e.clave === ver} enBestiario={!e.invocacion && !!yaEnBestiario(estado.bestiario, e)} onVer={() => setVer(e.clave)} onAnadir={() => (e.invocacion ? setVer(e.clave) : anadir(e))} />
                    </li>
                  ))}
                  {visibles.length > cuantas && (
                    <li><button type="button" className="btn sec comp-cr-mas" onClick={() => setCuantas(cuantas + TANDA)}>Ver {Math.min(TANDA, visibles.length - cuantas)} más ({visibles.length - cuantas} quedan)</button></li>
                  )}
                </ul>
              )}
        <aside className="comp-cr-ficha" aria-label="Ficha">
          {viendo ? <PanelFicha key={viendo.clave} e={viendo} onAnadir={anadir} onPonerAlDia={ponerAlDia} />
            : <div className="bib-vacia"><h2>Elige una criatura</h2><p>Verás su ficha con todo lo que hará sola en la mesa: ataques, salvaciones, defensas y pasivas.</p></div>}
        </aside>
      </div>
    </main>
  );
}

/**
 * La ficha a la derecha, con «Añadir». Una invocación pide antes quién la trae (sus números salen de su hoja: ataque y
 * CD de conjuros, competencia, el modificador que suma y su nivel de clase) y, si es de un conjuro, a qué nivel.
 */
function PanelFicha({ e, onAnadir, onPonerAlDia }: { e: EntradaCriatura; onAnadir: (e: EntradaCriatura, l?: DatosLanzamiento) => void; onPonerAlDia: (c: Criatura, f: FichaCompendio) => void }) {
  const { estado } = useCofre();
  const inv = e.invocacion;
  // Quien puede traerla: los personajes con magia (las de conjuro) o con esa clase (las de clase), con sus números
  const candidatos = useMemo(() => estado.personajes.flatMap((p) => {
    const h = hoja(estado, p);
    const nivelClase = inv?.clase ? clasesDeRegla(p).find((c) => norm(c.clase) === norm(inv.clase!))?.nivel : undefined;
    if (inv?.clase ? !nivelClase : !h.conjuros) return [];
    return [{
      id: p.id, nombre: primerNombre(p.nombre), ataque: h.conjuros?.ataque.total ?? h.competencia.total, cd: h.conjuros?.cd.total ?? 8 + h.competencia.total,
      competencia: h.competencia.total, ...(nivelClase ? { nivelClase } : {}), ...(inv?.car ? { mod: h.mod[inv.car] } : {}),
      // El compañero reanimado sale con las modificaciones que eligió el artífice
      ...(e.clave === CLAVE_COMPANERO_REANIMADO ? { opciones: modificacionesDe(p) } : {}),
    }];
  }), [estado, inv, e.clave]);
  const [nivel, setNivel] = useState(inv?.nivelBase || 1);
  const [quien, setQuien] = useState(candidatos[0]?.id ?? '');
  const [mano, setMano] = useState({ ataque: 5, cd: 13, competencia: 2, nivelClase: 3, mod: 2 });
  const elegido = candidatos.find((x) => x.id === quien);
  const lanz: DatosLanzamiento | undefined = inv
    ? { nivel, ...(elegido ? { ataque: elegido.ataque, cd: elegido.cd, competencia: elegido.competencia, lanzador: elegido.nombre, ...(elegido.nivelClase ? { nivelClase: elegido.nivelClase } : {}), ...(elegido.mod !== undefined ? { mod: elegido.mod } : {}), ...(elegido.opciones?.length ? { opciones: elegido.opciones } : {}) } : mano) }
    : undefined;
  const ficha = inv && lanz ? fichaInvocada(e, lanz) : e.ficha;
  const ya = yaEnBestiario(estado.bestiario, e, lanz);
  const atraso = ya ? atrasoDe(ya, ficha) : null;
  const numero = (k: keyof typeof mano, etiqueta: string, min: number, max: number) => (
    <label>{etiqueta}<EntradaNumero min={min} max={max} value={mano[k]} onChange={(ev) => setMano({ ...mano, [k]: Math.max(min, Math.min(max, Number(ev.target.value) || min)) })} /></label>
  );
  const quienTrae = inv?.clase ? `${inv.clase} que la trae` : 'Lo lanza';
  return (
    <>
      <div className="comp-cr-acc">
        <span className="comp-cr-libro">{e.libro} · {e.edicion}</span>
        {ya
          ? <span className="comp-cr-ya"><Icono d={UI.check} size={16} />Ya está en tu bestiario</span>
          : <button type="button" className="btn pri" onClick={() => onAnadir(e, lanz)}><Icono d={UI.mas} size={18} />Añadir a mi bestiario</button>}
      </div>
      {ya && atraso && (
        <div className="comp-cr-atraso" role="status">
          <p>La tuya no coincide con el compendio: se guardó antes de un arreglo o la cambiaste tú.{atraso.nuevas.length > 0 && <> Le falta: <b>{atraso.nuevas.join(', ')}</b>.</>}{atraso.cambian.length > 0 && <> Ha cambiado: <b>{atraso.cambian.join(', ')}</b>.</>}</p>
          <button type="button" className="btn sec peq" title="Trae esas acciones del compendio. No toca sus PV, su CA, su nombre, su imagen, tus notas ni lo que le hayas añadido" onClick={() => onPonerAlDia(ya, ficha)}>Poner al día</button>
        </div>
      )}
      {inv && (
        <div className="comp-cr-invoca" aria-label="Quién la trae">
          <span className="comp-cr-invoca-t">{inv.conjuro ? `${inv.conjuro}: sus números dependen del conjuro y de quien lo lanza` : `Compañero de ${inv.clase}: sus números dependen de su nivel y de su ficha`}</span>
          {inv.conjuro && (
            <label className="orden">Nivel del conjuro
              <select value={nivel} onChange={(ev) => setNivel(Number(ev.target.value))}>
                {nivelesInvocacion(e).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          )}
          <label className="orden">{quienTrae}
            <select value={quien} onChange={(ev) => setQuien(ev.target.value)}>
              {candidatos.map((x) => <option key={x.id} value={x.id}>{x.nombre}{x.nivelClase ? ` (nivel ${x.nivelClase})` : ''} · ataque +{x.ataque}, CD {x.cd}</option>)}
              <option value="">Otro (números a mano)</option>
            </select>
          </label>
          {!elegido && (
            <span className="comp-cr-mano">
              {numero('ataque', 'Ataque de conjuros +', 0, 20)}{numero('cd', 'CD', 8, 30)}{numero('competencia', 'Competencia +', 2, 9)}
              {inv.clase && numero('nivelClase', `Nivel de ${inv.clase.toLowerCase()}`, 1, 20)}
              {inv.car && numero('mod', `Modificador de ${NOMBRE_CAR[inv.car]} +`, -5, 10)}
            </span>
          )}
        </div>
      )}
      <FichaVisual c={comoCriatura(ficha, e.clave)} />
    </>
  );
}

const NOMBRE_CAR: Record<string, string> = { fue: 'Fuerza', des: 'Destreza', con: 'Constitución', int: 'Inteligencia', sab: 'Sabiduría', car: 'Carisma' };

function Fila({ e, activa, enBestiario, onVer, onAnadir }: { e: EntradaCriatura; activa: boolean; enBestiario: boolean; onVer: () => void; onAnadir: () => void }) {
  const f = e.ficha;
  const auto = f.habilidades.filter((h) => h.ataque).length;
  return (
    <div className={`comp-cr-fila ${activa ? 'on' : ''}`}>
      <button type="button" className="comp-cr-ver" onClick={onVer} aria-pressed={activa}>
        <span className="comp-cr-token"><Imagen src={f.tokenUrl} alt="" loading="lazy" decoding="async" siFalla={<Icono d={UI.calavera} size={22} />} /></span>
        <span className="comp-cr-nombre">
          <b>{f.nombre}</b>
          <small>{[f.tamano, f.tipo, f.subtipo].filter(Boolean).join(' · ')}</small>
        </span>
        <EtiquetaEdicion edicion={e.edicion} />
        <span className="comp-cr-num" title="Desafío">VD <b>{f.desafio ?? '—'}</b></span>
        <span className="comp-cr-num" title="Clase de armadura">CA <b>{f.ca ?? '?'}</b></span>
        <span className="comp-cr-num" title="Puntos de golpe">PV <b>{f.pv ?? '?'}</b></span>
        <span className="comp-cr-auto" title={e.invocacion ? `Sale de ${e.invocacion.conjuro ?? e.invocacion.clase}: elige quién la trae` : 'Acciones que la mesa resuelve sola'}>{e.invocacion ? (e.invocacion.conjuro ? `${e.invocacion.conjuro} (${e.invocacion.nivelBase}+)` : `Compañero de ${e.invocacion.clase}`) : auto ? `${auto} automática${auto === 1 ? '' : 's'}` : 'solo texto'}</span>
      </button>
      {enBestiario
        ? <span className="comp-cr-ya" title="Ya está en tu bestiario"><Icono d={UI.check} size={16} /></span>
        : <button type="button" className="ibtn" aria-label={`Añadir ${f.nombre} a mi bestiario`} title={e.invocacion ? 'Elegir nivel y lanzador para añadirla' : 'Añadir a mi bestiario'} onClick={onAnadir}><Icono d={UI.mas} /></button>}
    </div>
  );
}
