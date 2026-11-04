// Compendio: fichas ya hechas (conjuros, dotes, razas y armas y armaduras base) que se buscan, se filtran por
// edición, categoría, clase y nivel, y se añaden a un personaje con un clic. Lo que hace cada ficha lo calcula el
// dominio (domain/compendio.ts); aquí solo se elige.

import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { cargarCompendio } from '../data/compendio';
import {
  CATEGORIAS_COMPENDIO, esObjeto, filtrarCompendio, tieneEntrada, type CategoriaCompendio, type EntradaCompendio,
} from '../domain/compendio';
import { CLASE_INGLES, type Automatizacion } from '../domain/compendioEfectos';
import { opcionesLanzamiento } from '../domain/conjuros';
import { describirMod } from '../domain/describir';
import type { FiltroEdicion } from '../domain/ediciones';
import { CLASE_RAREZA, primerNombre } from '../domain/reglas';
import { HABILIDADES } from '../domain/catalogo';
import type { Caracteristica, Habilidad, Modificador } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { EtiquetaEdicion, SelectorEdicion } from './Edicion';
import { UI } from './iconos';
import { Esquinas, Icono, IconoObjeto } from './piezas';

const POR_PAGINA = 60;
const CLASES = Object.values(CLASE_INGLES).sort((a, b) => a.localeCompare(b, 'es'));
const NIVELES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const NOMBRE_CAR_CORTO: Record<Caracteristica, string> = { fue: 'FUE', des: 'DES', con: 'CON', int: 'INT', sab: 'SAB', car: 'CAR' };

const TEXTO_AUTOMATIZACION: Record<Automatizacion, { corto: string; largo: string }> = {
  completa: { corto: 'Automático', largo: 'La app aplica lo que se ha podido traducir de esta ficha.' },
  parcial: { corto: 'Parcial', largo: 'La app aplica una parte; el resto hay que leerlo y resolverlo en la mesa.' },
  texto: { corto: 'Solo texto', largo: 'La app no puede aplicarlo: se añade para tener a mano qué hace.' },
};

/** Un conjuro «solo texto» también gasta su espacio al lanzarlo: lo que no se aplica es su efecto. */
const explicacion = (x: EntradaCompendio) => (x.categoria === 'conjuro' && x.automatizacion === 'texto'
  ? 'Al lanzarlo gasta su espacio y deja su tarjeta en el registro; lo que hace lo resuelve la mesa.'
  : TEXTO_AUTOMATIZACION[x.automatizacion].largo);

const modsDe = (x: EntradaCompendio): Modificador[] => (esObjeto(x) ? x.objeto.modificadores ?? [] : x.categoria === 'conjuro' ? x.conjuro.efecto?.modificadores ?? [] : x.modificadores);

/** «Nivel 3 · Evocación», «1d8 · cortante · marcial»… */
function subtitulo(x: EntradaCompendio): string {
  switch (x.categoria) {
    case 'conjuro': return [x.conjuro.nivel ? `Nivel ${x.conjuro.nivel}` : 'Truco', x.conjuro.escuela, x.conjuro.concentracion ? 'concentración' : ''].filter(Boolean).join(' · ');
    case 'arma': return [x.objeto.dado, x.objeto.tipoDano, x.objeto.tipoArma].filter(Boolean).join(' · ');
    case 'armadura': return x.objeto.armadura ? `CA ${x.objeto.armadura.caBase} · ${x.objeto.armadura.tipo}` : `Escudo · CA +${x.objeto.bonoCa ?? 0}`;
    case 'dote': return 'Dote';
    case 'raza': return [x.padre, `${x.velocidad} pies`].filter(Boolean).join(' · ');
  }
}

/** El dibujo de la entrada: su icono o, si aún no está, el de la app. */
function Dibujo({ x }: { x: EntradaCompendio }) {
  if (x.iconoUrl) return <img src={x.iconoUrl} alt="" loading="lazy" />;
  return <IconoObjeto icono={esObjeto(x) ? x.objeto.icono : x.categoria === 'conjuro' ? 'scroll' : x.categoria === 'dote' ? 'book' : 'gem'} />;
}

export function Compendio({ busqueda }: { busqueda: string }) {
  const { estado, rol } = useCofre();
  const [lista, setLista] = useState<EntradaCompendio[] | null>(null);
  const [error, setError] = useState(false);
  // Empieza con las dos: con la edición de la campaña, una mesa de 2024 lo abriría vacío (de momento todo es 2014)
  const [edicion, setEdicion] = useState<FiltroEdicion>('todas');
  const [categoria, setCategoria] = useState<CategoriaCompendio | null>(null);
  const [clase, setClase] = useState<string | null>(null);
  const [nivel, setNivel] = useState<number | null>(null);
  const [n, setN] = useState(POR_PAGINA);
  const [elegida, setElegida] = useState<EntradaCompendio | null>(null);
  const texto = useDeferredValue(busqueda);

  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((x) => { if (vivo) setLista(x); }).catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; };
  }, []);

  // Clase y nivel solo existen en los conjuros
  const verConjuros = categoria === null || categoria === 'conjuro';
  const visibles = useMemo(
    () => filtrarCompendio(lista ?? [], { texto, edicion, categoria, clase: verConjuros ? clase : null, nivel: verConjuros ? nivel : null }),
    [lista, texto, edicion, categoria, clase, nivel, verConjuros],
  );
  useEffect(() => { setN(POR_PAGINA); }, [texto, edicion, categoria, clase, nivel]);

  const miPj = rol?.tipo === 'jugador' ? rol.personajeId : estado.personajes[0]?.id ?? null;

  return (
    <main className="biblioteca compendio">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={UI.biblioteca} />
          <div>
            <h1>Compendio</h1>
            <span>{lista ? `${visibles.length} de ${lista.length} fichas` : 'Cargando…'} · añádelas a una ficha y cambian sus estadísticas solas</span>
          </div>
        </div>
        <div className="bib-filtros"><SelectorEdicion valor={edicion} onCambio={setEdicion} todas /></div>
        <div className="bib-cats" role="group" aria-label="Categoría">
          <button type="button" className={`chip ${!categoria ? 'on' : ''}`} aria-pressed={!categoria} onClick={() => setCategoria(null)}>Todo</button>
          {CATEGORIAS_COMPENDIO.map((c) => <button key={c.id} type="button" className={`chip ${categoria === c.id ? 'on' : ''}`} aria-pressed={categoria === c.id} onClick={() => setCategoria(c.id)}>{c.texto}</button>)}
          {verConjuros && (
            <>
              <label className="orden">Clase
                <select value={clase ?? ''} onChange={(e) => setClase(e.target.value || null)}>
                  <option value="">Todas</option>
                  {CLASES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="orden">Nivel
                <select value={nivel ?? ''} onChange={(e) => setNivel(e.target.value === '' ? null : Number(e.target.value))}>
                  <option value="">Todos</option>
                  {NIVELES.map((v) => <option key={v} value={v}>{v === 0 ? 'Trucos' : `Nivel ${v}`}</option>)}
                </select>
              </label>
            </>
          )}
        </div>
      </header>

      <div className="comp-cuerpo">
        {error ? (
          <div className="bib-vacia"><h2>No se pudo cargar</h2><p>Comprueba la conexión y vuelve a abrir esta pestaña.</p></div>
        ) : lista && !visibles.length ? (
          <div className="bib-vacia"><h2>Nada coincide</h2><p>Prueba con otros filtros o busca otro nombre en la barra de arriba.</p></div>
        ) : (
          <div className="comp-lista">
            <ul aria-label="Fichas del compendio">
              {visibles.slice(0, n).map((x) => (
                <li key={x.id}>
                  <button type="button" className={`comp-fila ${elegida?.id === x.id ? 'on' : ''} ${esObjeto(x) ? CLASE_RAREZA[x.objeto.rareza] : ''}`} aria-pressed={elegida?.id === x.id} onClick={() => setElegida(x)}>
                    <span className="comp-ic"><Dibujo x={x} /></span>
                    <span className="comp-txt">
                      <b>{x.nombre}</b>
                      <small>{subtitulo(x)} <EtiquetaEdicion edicion={x.version} /></small>
                    </span>
                    {x.automatizacion !== 'completa' && <span className={`comp-auto ${x.automatizacion}`} title={explicacion(x)}>{TEXTO_AUTOMATIZACION[x.automatizacion].corto}</span>}
                  </button>
                </li>
              ))}
            </ul>
            {visibles.length > n && <button type="button" className="btn sec comp-mas" onClick={() => setN((v) => v + POR_PAGINA)}>Ver {Math.min(POR_PAGINA, visibles.length - n)} más</button>}
          </div>
        )}
        <aside className="panel comp-detalle" aria-label="Ficha elegida">
          <Esquinas />
          {elegida ? <Detalle key={elegida.id} x={elegida} miPj={miPj} /> : <p className="comp-nada">Elige una ficha para ver qué hace y añadirla a un personaje.</p>}
        </aside>
      </div>
      <p className="comp-credito">
        Textos de <a href="https://bg3.wiki/" target="_blank" rel="noreferrer noopener">bg3.wiki</a> (CC BY-NC-SA 4.0 / CC BY-SA 4.0). Iconos © Larian Studios. Son reglas de Baldur's Gate 3, que pueden diferir de las de la mesa.
      </p>
    </main>
  );
}

function Detalle({ x, miPj }: { x: EntradaCompendio; miPj: string | null }) {
  const { estado, anadirCompendio } = useCofre();
  const avisar = useAvisar();
  const [pjId, setPjId] = useState(miPj ?? '');
  const [reparto, setReparto] = useState<Partial<Record<Caracteristica, number>>>({});
  const p = estado.personajes.find((q) => q.id === pjId);
  const mods = modsDe(x);
  const ya = !esObjeto(x) && !!p && tieneEntrada(estado, p.id, x.id);
  const eleccion = x.categoria === 'dote' ? x.eleccion : undefined;
  const puntos = Object.values(reparto).reduce<number>((s, v) => s + (v ?? 0), 0);
  const cuantasHab = x.categoria === 'dote' || x.categoria === 'raza' ? x.eligeHabilidades ?? 0 : 0;
  const [habilidades, setHabilidades] = useState<Habilidad[]>([]);
  const faltaElegir = (!!eleccion && puntos !== eleccion.puntos) || habilidades.length !== cuantasHab;
  // Avisa (sin impedirlo) si aún no podría lanzarlo: los espacios los decide la clase y pueden llegar más tarde
  const sinEspacios = x.categoria === 'conjuro' && !!p && x.conjuro.nivel > 0 && !opcionesLanzamiento({ ...p, espaciosUsados: [], pactoUsados: 0 }, x.conjuro.nivel).length;

  const anadir = () => {
    if (!p) return;
    const m = anadirCompendio(p.id, x, { ...(eleccion ? { reparto } : {}), ...(cuantasHab ? { habilidades } : {}) });
    if (m) { avisar(m, true); return; }
    avisar(`${x.nombre} añadido a ${primerNombre(p.nombre)}`);
    setReparto({});
    setHabilidades([]);
  };

  return (
    <div className="comp-ficha">
      <header>
        <span className={`comp-grande ${esObjeto(x) ? CLASE_RAREZA[x.objeto.rareza] : ''}`}><Dibujo x={x} /></span>
        <div>
          <h2>{x.nombre}</h2>
          <span className="comp-sub">{subtitulo(x)} <EtiquetaEdicion edicion={x.version} /></span>
        </div>
      </header>
      <p className={`comp-nivel ${x.automatizacion}`}><b>{TEXTO_AUTOMATIZACION[x.automatizacion].corto}.</b> {explicacion(x)}</p>

      {x.categoria === 'conjuro' && (
        <dl className="comp-datos">
          <div><dt>Coste</dt><dd>{x.coste}</dd></div>
          {x.alcance && <div><dt>Alcance</dt><dd>{x.alcance}</dd></div>}
          {x.tiradas?.map((t, i) => <div key={i}><dt>{t.tipo === 'curacion' ? 'Curación' : t.tipo === 'ataque' ? 'Ataque' : 'Daño'}</dt><dd>{t.tipo === 'ataque' ? 'De conjuro' : `${t.formula}${t.modConjuros ? ' + mod.' : ''} ${t.etiqueta ?? ''}`}</dd></div>)}
          {x.salvacion && <div><dt>Salvación</dt><dd>{NOMBRE_CAR_CORTO[x.salvacion.car]}{x.salvacion.exito ? ` · ${x.salvacion.exito}` : ''}</dd></div>}
          {x.conjuro.porNivel && <div><dt>Por nivel extra</dt><dd>+{x.conjuro.porNivel}</dd></div>}
          {x.clases.length > 0 && <div className="ancho"><dt>Clases</dt><dd>{x.clases.join(', ')}</dd></div>}
        </dl>
      )}
      {x.categoria === 'arma' && (
        <dl className="comp-datos">
          <div><dt>Daño</dt><dd>{x.objeto.dado} {x.objeto.tipoDano}</dd></div>
          {x.objeto.dadoVersatil && <div><dt>A dos manos</dt><dd>{x.objeto.dadoVersatil}</dd></div>}
          <div><dt>Peso</dt><dd>{x.objeto.pesoKg} kg</dd></div>
          <div><dt>Valor</dt><dd>{x.objeto.valorPo} PO</dd></div>
        </dl>
      )}
      {x.categoria === 'armadura' && (
        <dl className="comp-datos">
          <div><dt>{x.objeto.armadura ? 'CA base' : 'CA'}</dt><dd>{x.objeto.armadura ? x.objeto.armadura.caBase : `+${x.objeto.bonoCa ?? 0}`}</dd></div>
          <div><dt>Tipo</dt><dd>{x.objeto.armadura?.tipo ?? 'escudo'}</dd></div>
          <div><dt>Peso</dt><dd>{x.objeto.pesoKg} kg</dd></div>
          <div><dt>Valor</dt><dd>{x.objeto.valorPo} PO</dd></div>
        </dl>
      )}
      {x.categoria === 'raza' && (
        <dl className="comp-datos">
          <div><dt>Velocidad</dt><dd>{x.velocidad} pies</dd></div>
          <div><dt>Tamaño</dt><dd>{x.tamano}</dd></div>
        </dl>
      )}

      {mods.length > 0 && (
        <section>
          <h3 className="k">{x.categoria === 'conjuro' ? 'Efecto que puede ponerse' : 'Lo que cambia en la hoja'}</h3>
          <div className="comp-mods">{mods.map((m, i) => <span key={i} className="cond buena">{describirMod(m)}</span>)}</div>
        </section>
      )}

      <section className="comp-texto">
        <h3 className="k">Texto de la wiki (inglés)</h3>
        {x.descripcion ? x.descripcion.split('\n\n').map((t, i) => <p key={i}>{t}</p>) : <p className="vacio">Sin descripción.</p>}
        <a href={x.wiki} target="_blank" rel="noreferrer noopener">Ver en bg3.wiki</a>
      </section>

      <footer className="comp-anadir">
        {eleccion && (
          <div className="comp-reparto" role="group" aria-label="Reparto de la dote">
            <span className="k">Reparte {eleccion.puntos} {eleccion.puntos === 1 ? 'punto' : 'puntos'} ({puntos}/{eleccion.puntos})</span>
            <div>
              {eleccion.opciones.map((c) => {
                const v = reparto[c] ?? 0;
                return (
                  <span key={c} className="comp-car">
                    <button type="button" className="ibtn" aria-label={`Quitar un punto de ${NOMBRE_CAR_CORTO[c]}`} disabled={!v} onClick={() => setReparto({ ...reparto, [c]: v - 1 })}><Icono d={UI.menos} /></button>
                    <b>{NOMBRE_CAR_CORTO[c]} {v ? `+${v}` : ''}</b>
                    <button type="button" className="ibtn" aria-label={`Sumar un punto a ${NOMBRE_CAR_CORTO[c]}`} disabled={puntos >= eleccion.puntos} onClick={() => setReparto({ ...reparto, [c]: v + 1 })}><Icono d={UI.mas} /></button>
                  </span>
                );
              })}
            </div>
          </div>
        )}
        {cuantasHab > 0 && (
          <div className="comp-reparto" role="group" aria-label="Habilidades a elegir">
            <span className="k">Elige {cuantasHab} {cuantasHab === 1 ? 'habilidad' : 'habilidades'} ({habilidades.length}/{cuantasHab})</span>
            <div>
              {HABILIDADES.map(([k, nombre]) => {
                const on = habilidades.includes(k);
                return (
                  <button
                    key={k} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} disabled={!on && habilidades.length >= cuantasHab}
                    onClick={() => setHabilidades(on ? habilidades.filter((h) => h !== k) : [...habilidades, k])}
                  >
                    {nombre}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {x.categoria === 'raza' && <p className="ayuda">Sustituye a la raza del compendio que tuviera y cambia su velocidad y tamaño.</p>}
        {sinEspacios && p && <p className="aviso-comp">{primerNombre(p.nombre)} aún no tiene espacios de ese nivel: se añade, pero no podrá lanzarlo hasta tenerlos.</p>}
        <div className="comp-accion">
          <label className="orden">Para
            <select value={pjId} onChange={(e) => setPjId(e.target.value)}>
              {estado.personajes.map((q) => <option key={q.id} value={q.id}>{primerNombre(q.nombre)}</option>)}
            </select>
          </label>
          <button type="button" className="btn" disabled={!p || ya || faltaElegir} onClick={anadir}>
            {ya ? 'Ya lo tiene' : esObjeto(x) ? 'Añadir a su inventario' : 'Añadir a su ficha'}
          </button>
        </div>
      </footer>
    </div>
  );
}
