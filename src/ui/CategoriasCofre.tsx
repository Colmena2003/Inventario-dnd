// Las categorías de cofre del Máster (domain/cofres.ts, TipoCofre), dentro de «Cofres de botín» (Cofres.tsx): las cinco de serie,
// que se pueden retocar y devolver a como venían, y las que él cree, con su imagen, sus porcentajes y lo que llevan siempre.
// Se guarda solo, como los cofres, y lo que cambia aquí llega a los cofres sin abrir de esa categoría.
import { useMemo } from 'react';
import type { DatosTipoCofre } from '../domain/accionesCofres';
import { categoriasCofre, cofresDe, contextoSorteo, estadisticasCofre, idCategoria, sorteosDeTipo, TIERS, TINTES, tierDe, tiposCofreDe, type CategoriaCofre, type LineaCofre } from '../domain/cofres';
import { fmtNum } from '../domain/reglas';
import type { FichaObjeto } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { AnadirLinea, BarraPesos, Campo, ImagenesCofre, LineaEditor, nuevoIdLinea, PesosRareza } from './cofresLineas';
import { DibujoCofre } from './DibujoCofre';
import { UI } from './iconos';
import { ImagenCofre } from './ImagenCofre';
import { Esquinas, Icono } from './piezas';
import { norm, sinAcentos } from '../domain/texto';

export const vistaCategoria = (c: CategoriaCofre) => ({ tier: c.tier, romano: c.romano, color: c.color, imagen: c.imagenUrl, imagenAbierta: c.imagenAbiertaUrl });

export const nuevoIdTipo = () => `tc${crypto.randomUUID().slice(0, 10)}`;
/** Una categoría recién creada: reparte como el cofre herrado hasta que se cambie. */
export const datosTipoNuevo = (): DatosTipoCofre => ({ nombre: 'Categoría nueva', tier: 2, pesos: { ...tierDe(2).pesos } });

export function CategoriasCofre({ sel, onSel, busqueda, onCrearCofre }: { sel: string | null; onSel: (id: string) => void; busqueda: string; onCrearCofre: (c: CategoriaCofre) => void }) {
  const { estado } = useCofre();
  const cats = categoriasCofre(tiposCofreDe(estado));
  const q = norm(busqueda);
  const lista = q ? cats.filter((c) => sinAcentos(c.nombre).includes(q)) : cats;
  const actual = cats.find((c) => c.id === sel) ?? cats[0];
  const usos = (id: string) => cofresDe(estado).filter((c) => idCategoria(c) === id).length;
  return (
    <div className="co-cuerpo">
      <nav className="panel cof-lista" aria-label="Categorías de cofre">
        {lista.map((c, i) => (
          <div key={c.id} className="co-grupo">
            {!c.romano && (i === 0 || lista[i - 1].romano) && <h2 className="cof-lista-titulo">Tus categorías</h2>}
            <button type="button" className={`co-item ${c.id === actual.id ? 'on' : ''}`} aria-current={c.id === actual.id} onClick={() => onSel(c.id)}>
              <ImagenCofre v={vistaCategoria(c)} size={64} />
              <span className="co-item-txt">
                <b>{c.nombre}</b>
                <BarraPesos pesos={c.pesos} />
                <span>{c.lineas.length ? `Lleva siempre ${c.lineas.length} ${c.lineas.length === 1 ? 'cosa' : 'cosas'} · ` : ''}{usos(c.id)} {usos(c.id) === 1 ? 'cofre' : 'cofres'}</span>
              </span>
              {c.retocada && <span className="co-sello">Retocada</span>}
            </button>
          </div>
        ))}
        {!lista.length && <p className="co-nada">Ninguna categoría se llama así.</p>}
      </nav>
      <EditorCategoria key={actual.id} c={actual} usos={usos(actual.id)} onSel={onSel} onCrearCofre={onCrearCofre} />
    </div>
  );
}

function EditorCategoria({ c, usos, onSel, onCrearCofre }: { c: CategoriaCofre; usos: number; onSel: (id: string) => void; onCrearCofre: (c: CategoriaCofre) => void }) {
  const { estado, hacerCofres } = useCofre();
  const bib = estado.biblioteca ?? [];
  const deSerie = !!c.romano;
  const guardada = tiposCofreDe(estado).find((x) => x.id === c.id);
  const datos: DatosTipoCofre = {
    nombre: c.nombre, tier: c.tier, color: guardada?.color, imagenUrl: c.imagenUrl, imagenAbiertaUrl: c.imagenAbiertaUrl, pesos: c.pesos, lineas: c.lineas,
  };
  /** `surtida`: la línea para la que acaban de llegar fichas a la biblioteca. */
  const guardar = (cambios: Partial<DatosTipoCofre>, con: FichaObjeto[] = bib, surtida?: string) => {
    const d = { ...datos, ...cambios };
    hacerCofres({ tipo: 'guardar-tipo-cofre', tipoId: c.id, datos: d, sorteos: sorteosDeTipo({ ...estado, biblioteca: con }, c.id, d, Math.random, surtida) });
  };
  const conLineas = (lineas: LineaCofre[], con?: FichaObjeto[], surtida?: string) => guardar({ lineas }, con, surtida);
  const duplicar = () => {
    const id = nuevoIdTipo();
    if (!hacerCofres({ tipo: 'guardar-tipo-cofre', tipoId: id, datos: { ...datos, nombre: `${c.nombre} (copia)`, lineas: c.lineas.map((l) => ({ ...l, id: nuevoIdLinea() })) } })) onSel(id);
  };
  const stats = useMemo(() => (c.lineas.length ? estadisticasCofre({ tier: c.tier, ...(deSerie ? {} : { tipoId: c.id }) }, estado.biblioteca ?? [], contextoSorteo({ objetos: estado.objetos, cofres: estado.cofres }), 300) : null),
    [estado.biblioteca, estado.objetos, estado.cofres, c.id, c.tier, c.lineas.length, deSerie]);
  const color = c.color;
  return (
    <section className="panel co-editor" aria-label={`Categoría ${c.nombre}`}>
      <Esquinas />
      <div className="co-scroll">
        <header className="co-cab">
          <div className="co-dibujo"><ImagenCofre v={vistaCategoria(c)} size={150} titulo={c.nombre} /></div>
          <div className="co-cab-datos">
            <Campo className="co-nombre" valor={c.nombre} etiqueta="Nombre de la categoría" onGuardar={(nombre) => guardar({ nombre })} />
            {!c.imagenUrl && !deSerie && (
              <div className="co-tiers" role="radiogroup" aria-label="Dibujo">
                {TIERS.map((x) => (
                  <button key={x.n} type="button" role="radio" aria-checked={x.n === c.tier} aria-label={x.forma} title={x.forma} className={`co-tier ${x.n === c.tier ? 'on' : ''}`} onClick={() => guardar({ tier: x.n })}>
                    <DibujoCofre tier={x.n} color={guardada?.color} sinNumeral size={46} />
                  </button>
                ))}
              </div>
            )}
            {!c.imagenUrl && (
              <div className="co-tintes" role="radiogroup" aria-label="Tinte">
                <span className="co-rot">Tinte</span>
                {TINTES.map((x) => (
                  <button key={x.color} type="button" role="radio" aria-checked={color === x.color} title={x.nombre} aria-label={x.nombre} className={`co-tinte ${color === x.color ? 'on' : ''}`}
                    style={{ background: x.color }} onClick={() => guardar({ color: x.color === tierDe(c.tier).color ? undefined : x.color })} />
                ))}
              </div>
            )}
          </div>
          <ImagenesCofre imagenUrl={c.imagenUrl} imagenAbiertaUrl={c.imagenAbiertaUrl} onCambiar={guardar} />
        </header>

        <div className="co-acciones">
          <button type="button" className="btn pri" onClick={() => onCrearCofre(c)} title="Un cofre nuevo, ya sorteado y escondido"><Icono d={UI.mas} size={15} />Crear un cofre</button>
          <span className="co-ayuda">{usos ? `${usos === 1 ? 'La usa 1 cofre' : `La usan ${usos} cofres`}: lo que cambies llega a los que estén sin abrir.` : 'Aún no la usa ningún cofre.'} La party solo ve el nombre y la imagen.</span>
          <span className="co-hueco" />
          <button type="button" className="btn sec" onClick={duplicar}>Duplicar</button>
          {deSerie
            ? c.retocada && <button type="button" className="btn sec" onClick={() => hacerCofres({ tipo: 'borrar-tipo-cofre', tipoId: c.id })} title="Quita tus cambios: nombre, imagen, porcentajes y lo que lleva siempre">Volver a la de serie</button>
            : <button type="button" className="btn peligro-sec" onClick={() => { if (!hacerCofres({ tipo: 'borrar-tipo-cofre', tipoId: c.id })) onSel(''); }} title="Sus cofres se quedan con su imagen y con lo que llevaban"><Icono d={UI.papelera} size={14} />Quitar</button>}
        </div>

        <section className="co-seccion">
          <h3>Porcentaje de cada rareza</h3>
          <BarraPesos pesos={c.pesos} />
          <PesosRareza pesos={c.pesos} onCambiar={(pesos) => guardar({ pesos })} />
          <p className="co-ayuda">Es lo que sale en sus líneas al azar. Un cofre ya sorteado conserva lo que le tocó hasta que lo relances.</p>
        </section>

        <section className="co-seccion">
          <h3>Lo que lleva siempre</h3>
          <p className="co-ayuda">Cada cofre de esta categoría lo trae, además de lo que le pongas a él.</p>
          <ul className="co-lineas">
            {c.lineas.map((l) => (
              <li key={l.id} className={`co-linea co-t-${l.tipo}`}>
                <LineaEditor l={l} bib={bib} cat={c} onCambiar={(n, con) => conLineas(c.lineas.map((x) => (x.id === n.id ? n : x)), con, con && n.id)} />
                <button type="button" className="ibtn" aria-label="Quitar esta línea" title="Quitar" onClick={() => conLineas(c.lineas.filter((x) => x.id !== l.id))}><Icono d={UI.cruz} size={14} /></button>
              </li>
            ))}
            {!c.lineas.length && <li className="co-nada">Nada fijo: añade un objeto, un tipo de objeto o monedas.</li>}
          </ul>
          <AnadirLinea bib={bib} onLinea={(l, con) => conLineas([...c.lineas, l], con)} />
          {stats && <span className="co-stats">Solo con esto, de media <b>{fmtNum(stats.valorMedio)}</b> po · algo raro o mejor: <b>{Math.round(stats.probRaro * 100)} %</b></span>}
        </section>
      </div>
    </section>
  );
}
