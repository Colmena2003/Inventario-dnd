// Pestaña de rasgos de la ficha (sin los conjuros, que tienen la suya): a la izquierda la lista agrupada por
// origen para encontrarlos de un vistazo y, a la derecha, el elegido con su texto y todo lo que se puede hacer con él.

import { useMemo, useState, type CSSProperties } from 'react';
import { esConjuro } from '../domain/conjuros';
import { describirMod } from '../domain/describir';
import { cdDe, mecanicaDe, nombreCar, nombreTipo, tiradasDe, TIPOS_HABILIDAD } from '../domain/habilidades';
import type { Hoja } from '../domain/hoja';
import { bonosDeHoja } from '../domain/lanzamiento';
import { quedanDe, recetaDe } from '../domain/rasgosAuto';
import type { HabilidadPj, Personaje, TipoHabilidadPj } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { DialogoRasgo } from './UsarRasgo';
import { EditorHabilidad, ESTILO_TIPO, estiloTipo, textoBoton, useAccionesRasgo, useTirarRasgo } from './Habilidades';
import { UI } from './iconos';
import { CosteConIcono } from './IconoAccion';
import { DADOS } from './iconosJuego';
import { Icono } from './piezas';

export function PestanaRasgos({ p, h: hoja }: { p: Personaje; h: Hoja }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [tipo, setTipo] = useState<TipoHabilidadPj | null>(null);

  const todas = p.habilidades ?? [];
  const lista = todas.filter((x) => !esConjuro(x));
  const texto = q.trim().toLocaleLowerCase('es');
  const visibles = lista
    .filter((x) => !tipo || (x.tipo ?? 'otro') === tipo)
    .filter((x) => !texto || `${x.nombre} ${x.descripcion ?? ''} ${x.coste ?? ''}`.toLocaleLowerCase('es').includes(texto));
  const tipos = TIPOS_HABILIDAD.filter((t) => lista.some((x) => (x.tipo ?? 'otro') === t.id));
  const grupos = tipos.map((t) => ({ ...t, rasgos: visibles.filter((x) => (x.tipo ?? 'otro') === t.id) })).filter((g) => g.rasgos.length);
  const actual = visibles.find((x) => x.id === elegido) ?? visibles[0];
  const enEdicion = todas.find((x) => x.id === editando);

  return (
    <div className="rg">
      <div className="rg-lista">
        <div className="rg-herr">
          <label className="hab-buscar">
            <Icono d={UI.lupa} size={13} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar rasgo" aria-label="Buscar rasgo" />
          </label>
          <button type="button" className="hab-mini on" onClick={() => setEditando('nuevo')}><Icono d={UI.mas} size={12} />Añadir</button>
        </div>
        {tipos.length > 1 && (
          <div className="rg-tipos" role="group" aria-label="Filtrar por origen">
            <button type="button" className={!tipo ? 'on' : ''} aria-pressed={!tipo} onClick={() => setTipo(null)}>Todos<small>{lista.length}</small></button>
            {tipos.map((t) => (
              <button
                key={t.id} type="button" className={tipo === t.id ? 'on' : ''} aria-pressed={tipo === t.id} style={{ '--t': ESTILO_TIPO[t.id].c } as CSSProperties}
                onClick={() => setTipo(tipo === t.id ? null : t.id)}
              >
                <Icono d={ESTILO_TIPO[t.id].d} size={12} />{t.texto}<small>{lista.filter((x) => (x.tipo ?? 'otro') === t.id).length}</small>
              </button>
            ))}
          </div>
        )}
        <div className="rg-grupos">
          {grupos.map((g) => (
            <section key={g.id} aria-label={g.texto}>
              <h4 style={{ '--t': ESTILO_TIPO[g.id].c } as CSSProperties}>{g.texto}</h4>
              <ul>
                {g.rasgos.map((x) => {
                  const quedan = x.usos ?? x.usosMax;
                  const est = estiloTipo(x.tipo);
                  return (
                    <li key={x.id}>
                      <button
                        type="button" className={`rg-fila ${actual?.id === x.id ? 'on' : ''}`} aria-current={actual?.id === x.id} style={{ '--t': est.c } as CSSProperties}
                        onClick={() => { setElegido(x.id); setEditando(null); }}
                      >
                        <span className="rg-tile">{x.iconoUrl ? <img src={x.iconoUrl} alt="" loading="lazy" /> : <Icono d={est.d} size={18} />}</span>
                        <span className="rg-fila-txt">
                          <b>{x.nombre}</b>
                          <small>{x.coste ? <CosteConIcono coste={x.coste} tam={13} /> : x.usosMax != null ? 'Con usos' : 'Pasivo'}</small>
                        </span>
                        {x.usosMax != null && <span className={`rg-cuenta ${quedan === 0 ? 'cero' : ''}`} aria-label={`${quedan} de ${x.usosMax} usos`}>{quedan}<small>/{x.usosMax}</small></span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {!lista.length && <p className="rg-vacio">Aún no hay rasgos. Añade los de raza, clase o dotes con su texto completo.</p>}
          {lista.length > 0 && !visibles.length && <p className="rg-vacio">Nada coincide con la búsqueda.</p>}
        </div>
      </div>

      <div className="rg-detalle">
        {editando === 'nuevo' ? (
          <EditorHabilidad p={p} onHecho={(id) => { setEditando(null); if (id) setElegido(id); }} />
        ) : enEdicion ? (
          <EditorHabilidad p={p} h={enEdicion} onHecho={() => setEditando(null)} primera={todas[0]?.id === enEdicion.id} ultima={todas[todas.length - 1]?.id === enEdicion.id} />
        ) : actual ? (
          <Detalle key={actual.id} p={p} x={actual} hoja={hoja} onEditar={() => setEditando(actual.id)} />
        ) : (
          <div className="rg-sin">
            <Icono d={UI.estrella} size={40} />
            <p>Elige un rasgo para ver qué hace y usarlo.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Hasta aquí se pinta un rombo por uso; una reserva como Imposición de manos (hasta 100) va con botones. */
const MAX_ROMBOS = 12;

function Detalle({ p, x, hoja, onEditar }: { p: Personaje; x: HabilidadPj; hoja: Hoja; onEditar: () => void }) {
  const { estado } = useCofre();
  const [usando, setUsando] = useState(false);
  const receta = recetaDe(estado, p, x);
  const bonos = useMemo(() => bonosDeHoja(hoja), [hoja]);
  const acciones = useAccionesRasgo(p, bonos);
  const tirar = useTirarRasgo();
  const est = estiloTipo(x.tipo);
  const quedan = x.usos ?? x.usosMax ?? 0;
  const tiradas = tiradasDe(x);
  const cd = cdDe(x, bonos);

  return (
    <article className="rg-ficha" style={{ '--t': est.c } as CSSProperties}>
      <header>
        <span className="rg-tile grande">{x.iconoUrl ? <img src={x.iconoUrl} alt="" /> : <Icono d={est.d} size={34} />}</span>
        <div>
          <h3>{x.nombre}</h3>
          <p><span className="rg-tipo">{nombreTipo(x.tipo)}</span>{x.coste && <span className="rg-coste"><CosteConIcono coste={x.coste} tam={16} /></span>}</p>
        </div>
      </header>

      {x.usosMax != null && (
        <div className="rg-usos">
          <div>
            <b>{quedan}<small>/{x.usosMax}</small></b>
            <span>{x.recarga ? `Vuelve con un ${x.recarga.toLowerCase()}` : 'No vuelve solo'}</span>
          </div>
          <span className="rg-rombos" role="group" aria-label={`Usos de ${x.nombre}: quedan ${quedan} de ${x.usosMax}`}>
            {x.usosMax > MAX_ROMBOS ? (
              <span className="rg-ajuste">
                <button type="button" className="ibtn" aria-label="Quitar un punto" title="Ajustar a mano: quitar un punto" disabled={quedan <= 0} onClick={() => acciones.gastar(x, -1)}><Icono d={UI.menos} /></button>
                <button type="button" className="ibtn" aria-label="Devolver un punto" title="Ajustar a mano: devolver un punto" disabled={quedan >= x.usosMax} onClick={() => acciones.gastar(x, 1)}><Icono d={UI.mas} /></button>
              </span>
            ) : Array.from({ length: x.usosMax }, (_, i) => {
              const lleno = i < quedan;
              return (
                <button
                  key={i} type="button" className={lleno ? 'lleno' : ''} title={lleno ? 'Gastar un uso' : 'Recuperar un uso'} aria-label={lleno ? 'Gastar un uso' : 'Recuperar un uso'}
                  onClick={() => acciones.gastar(x, lleno ? -1 : 1)}
                />
              );
            })}
          </span>
        </div>
      )}

      {mecanicaDe(x) === 'salvacion' && x.salvacion && (
        <p className="rg-salv"><b>Salvación de {nombreCar(x.salvacion.car)} · CD {cd ?? '?'}</b>{x.salvacion.exito ? ` · si la supera: ${x.salvacion.exito}` : ''}</p>
      )}

      <div className="rg-texto">
        {x.descripcion ? <p>{x.descripcion}</p> : <p className="vacio">Sin descripción. Pulsa Editar para escribir qué hace.</p>}
      </div>

      {!!x.modificadores?.length && (
        <div className="rg-mods">
          <h4>Lo que cambia en la hoja</h4>
          <div>{x.modificadores.map((m, i) => <span key={i} className="cond buena">{describirMod(m)}</span>)}</div>
        </div>
      )}

      {receta && <p className="rg-auto"><Icono d={UI.rayo} size={13} />La app lo resuelve sola: {receta.lema.charAt(0).toLowerCase()}{receta.lema.slice(1)}</p>}

      {usando && receta && <DialogoRasgo p={p} h={x} receta={receta} onCerrar={() => setUsando(false)} />}

      <footer>
        {receta ? (
          <button type="button" className="rg-btn pri" disabled={quedanDe(x, receta) === 0} onClick={() => setUsando(true)}>
            <Icono d={UI.rayo} size={15} />Usar
          </button>
        ) : x.usosMax != null && (
          <button type="button" className="rg-btn pri" disabled={quedan === 0} onClick={() => { if (acciones.gastar(x, -1)) acciones.enviar(x); }}>
            <Icono d={UI.rayo} size={15} />Usar
          </button>
        )}
        {tiradas.map((t, i) => (
          <button key={i} type="button" className="rg-btn" onClick={() => tirar(p, x, t)}><Icono d={DADOS.d20} size={15} />{textoBoton(t, bonos)}</button>
        ))}
        <span />
        <button type="button" className="rg-btn" title="Enseñarlo en el registro de partida" onClick={() => acciones.enviar(x)}><Icono d={UI.ojo} size={15} />Registro</button>
        <button type="button" className="rg-btn" onClick={onEditar}><Icono d={UI.lapiz} size={14} />Editar</button>
      </footer>
    </article>
  );
}
