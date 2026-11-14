// Creador de personajes guiado, por pestañas como la ficha de 2024: Clase, Origen, Características, Conjuros, Equipo y
// Resumen. Todo sale del compendio de la edición de la party (domain/creador.ts y progresion.ts); a la derecha se ve
// cómo queda la hoja mientras se elige. El borrador se guarda en la sesión del navegador para no perderlo al cerrar.

import { useEffect, useMemo, useState } from 'react';
import { CARACTERISTICAS, NOMBRE_CAR, NOMBRE_HAB } from '../../domain/catalogo';
import type { EntradaRaza } from '../../domain/compendio';
import {
  baseDeMetodo, borradorVacio, costePuntos, cuantosPendientes, elegidoDe, ESTANDAR, habilidadesDeClase, habilidadesDeOrigen, PASOS, pendientes, PUNTOS_COMPRA,
  puntosGastados, vistaPrevia, type Borrador, type MetodoCaracteristicas, type Paso,
} from '../../domain/creador';
import { nombreEdicion } from '../../domain/ediciones';
import { hoja } from '../../domain/hoja';
import type { Catalogo } from '../../domain/progresion';
import { conSigno, modificador } from '../../domain/reglas';
import type { Caracteristica, Estado, Habilidad } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { Emblema } from '../CompendioClases';
import { useEscape } from '../Dialogos';
import { Numero } from '../EditorObjeto';
import { UI } from '../iconos';
import { Esquinas, Icono } from '../piezas';
import { Bloque, DecisionesDeNivel, EleccionDeEntrada, ElegirConjuros, ElegirHabilidades, Lista, useCatalogo } from './piezasCreador';

const GUARDADO = 'cofre:creador';

function leer(e: Estado): Borrador {
  try {
    const b = JSON.parse(sessionStorage.getItem(GUARDADO) ?? 'null') as Borrador | null;
    if (b && b.base && b.nivel1 && Array.isArray(b.equipo)) return b;
  } catch { /* sin almacenamiento: se empieza de cero */ }
  return borradorVacio(e);
}

function guardar(b: Borrador | null) {
  try { if (b) sessionStorage.setItem(GUARDADO, JSON.stringify(b)); else sessionStorage.removeItem(GUARDADO); } catch { /* nada */ }
}

type Props = { b: Borrador; cat: Catalogo; cambiar: (c: Partial<Borrador>) => void };

export function Creador({ onCerrar, onAMano, onAviso }: { onCerrar: () => void; onAMano: () => void; onAviso: (t: string, error?: boolean) => void }) {
  const { estado, crearPersonajeGuiado } = useCofre();
  const cat = useCatalogo();
  const [b, setB] = useState<Borrador>(() => leer(estado));
  const [paso, setPaso] = useState<Paso>('clase');
  const [error, setError] = useState<string | null>(null);
  useEscape(onCerrar);
  useEffect(() => { guardar(b); }, [b]);
  const cambiar = (c: Partial<Borrador>) => { setError(null); setB((x) => ({ ...x, ...c })); };
  const falta = useMemo(() => (cat ? pendientes(estado, b, cat) : null), [estado, b, cat]);
  const i = PASOS.findIndex((p) => p.id === paso);

  const crear = () => {
    if (!cat) return;
    const r = crearPersonajeGuiado(b, cat);
    if (!r.ok) { setError(r.motivo); return; }
    guardar(null);
    onAviso(`${b.nombre.trim()} se une a la party`);
    onCerrar();
  };

  return (
    <>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="cr-t" className="panel editor creador">
        <Esquinas />
        <header className="ed-cab">
          <h2 id="cr-t">Nuevo personaje</h2>
          <span className="ed-paso">{b.nombre || 'Sin nombre'}{cat && ` · ${nombreEdicion(cat.edicion)}`}</span>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        {!cat || !falta ? <p className="cr-cargando">Abriendo el compendio…</p> : (
          <div className="cr-cuerpo">
            <nav className="cr-pestanas" aria-label="Pasos">
              {PASOS.map((p, n) => {
                const f = falta[p.id].length;
                return (
                  <button key={p.id} type="button" aria-current={p.id === paso ? 'step' : undefined} className={`cr-pestana ${p.id === paso ? 'on' : ''} ${f ? '' : 'ok'}`} onClick={() => setPaso(p.id)}>
                    <span className="cr-num-paso">{f ? n + 1 : '✓'}</span>
                    <span>{p.nombre}</span>
                    {f > 0 && <span className="cr-faltan" title={falta[p.id].join('\n')}>{f}</span>}
                  </button>
                );
              })}
            </nav>
            <div className="cr-paso">
              {paso === 'clase' && <PasoClase b={b} cat={cat} cambiar={cambiar} />}
              {paso === 'origen' && <PasoOrigen b={b} cat={cat} cambiar={cambiar} />}
              {paso === 'caracteristicas' && <PasoCaracteristicas b={b} cat={cat} cambiar={cambiar} />}
              {paso === 'conjuros' && <PasoConjuros b={b} cat={cat} cambiar={cambiar} />}
              {paso === 'equipo' && <PasoEquipo b={b} cat={cat} cambiar={cambiar} />}
              {paso === 'resumen' && <PasoResumen b={b} cat={cat} cambiar={cambiar} falta={falta} irA={setPaso} />}
            </div>
            <Hoja b={b} cat={cat} />
          </div>
        )}

        <footer className="ed-pie">
          <button type="button" className="btn sec" onClick={onAMano} title="El formulario de siempre, sin compendio">Crear a mano</button>
          <button type="button" className="btn sec" onClick={() => { if (confirm('¿Borrar todo lo elegido y empezar de cero?')) { setB(borradorVacio(estado)); setPaso('clase'); } }}>Empezar de cero</button>
          {error && <span className="ed-error" role="alert">{error}</span>}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn sec" disabled={i === 0} onClick={() => setPaso(PASOS[i - 1].id)}>Anterior</button>
          {i < PASOS.length - 1 && <button type="button" className="btn sec" onClick={() => setPaso(PASOS[i + 1].id)}>Siguiente</button>}
          <button
            type="button" className="btn pri" disabled={!falta || cuantosPendientes(falta) > 0} onClick={crear}
            title={falta && cuantosPendientes(falta) ? PASOS.map((p) => falta[p.id][0]).find(Boolean) : undefined}
          >
            Crear personaje
          </button>
        </footer>
      </section>
    </>
  );
}

// ── Clase ──────────────────────────────────────────────────────────

function PasoClase({ b, cat, cambiar }: Props) {
  const el = elegidoDe(b, cat);
  const clase = el.clase;
  const g = el.ganancia;
  const habs = clase && habilidadesDeClase(clase);
  return (
    <>
      <Bloque titulo="Clase" ok={!!clase}>
        <div className="cr-clases">
          {cat.clases.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === b.claseId} className={`cr-clase ${c.id === b.claseId ? 'on' : ''}`} onClick={() => c.id !== b.claseId && cambiar({ claseId: c.id, nivel1: {} })}>
              <Emblema x={c} tam={44} />
              <b>{c.nombre}</b>
              <small>d{c.dadoGolpe} · {NOMBRE_CAR[c.principal]}</small>
            </button>
          ))}
        </div>
      </Bloque>
      {clase && g && habs && (
        <>
          <section className="cr-bloque cr-ficha-clase">
            <p><b>Dado de golpe:</b> d{clase.dadoGolpe} (empieza con {clase.dadoGolpe} + CON) · <b>Salvaciones:</b> {clase.salvaciones.map((c) => NOMBRE_CAR[c]).join(' y ')}</p>
            {clase.competencias && <p><b>Armaduras:</b> {clase.competencias.armaduras.join(', ') || 'ninguna'} · <b>Armas:</b> {clase.competencias.armas.join(', ') || 'ninguna'}{clase.competencias.herramientas.length ? <> · <b>Herramientas:</b> {clase.competencias.herramientas.join(', ')}</> : null}</p>}
            <p><b>Nivel 1:</b> {g.rasgos.map((r) => r.nombre).join(', ') || '—'}</p>
          </section>
          <Bloque titulo="Habilidades de clase" ok={(b.nivel1.habilidades?.length ?? 0) === habs.elige}>
            <ElegirHabilidades cuantas={habs.elige} de={habs.de} valor={b.nivel1.habilidades} yaTiene={habilidadesDeOrigen(b, el)} onCambio={(habilidades) => cambiar({ nivel1: { ...b.nivel1, habilidades } })} />
          </Bloque>
          <DecisionesDeNivel cat={cat} g={g} d={b.nivel1} onCambio={(nivel1) => cambiar({ nivel1 })} />
        </>
      )}
    </>
  );
}

// ── Origen ─────────────────────────────────────────────────────────

/** La raza en la lista: las subrazas de 2014 se agrupan bajo su raza. */
const itemRaza = (r: EntradaRaza) => ({
  id: r.id, nombre: r.nombre, icono: r.iconoUrl, grupo: r.padre ?? r.nombre.replace(/ \(.*\)$/, ''), texto: r.descripcion,
  sub: [`${r.velocidad} pies`, r.tamano, r.fuente].filter(Boolean).join(' · '),
});

function PasoOrigen({ b, cat, cambiar }: Props) {
  const el = elegidoDe(b, cat);
  const razas = useMemo(() => [...cat.razas].sort((a, c) => itemRaza(a).grupo.localeCompare(itemRaza(c).grupo, 'en') || a.nombre.localeCompare(c.nombre, 'en')).map(itemRaza), [cat]);
  const trasfondos = useMemo(() => [...cat.trasfondos].sort((a, c) => a.nombre.localeCompare(c.nombre, 'en')).map((t) => ({
    id: t.id, nombre: t.nombre, texto: t.descripcion, sub: [t.dote?.nombre, t.fuente].filter(Boolean).join(' · '),
  })), [cat]);
  const especie = cat.edicion === '2024' ? 'Especie' : 'Raza';
  return (
    <>
      <Bloque titulo="Trasfondo" ok={!!el.trasfondo} nota={cat.edicion === '2024' ? 'En 2024 el trasfondo da la mejora de características (+2 y +1, o +1 a tres) y una dote de origen.' : undefined}>
        <Lista max={1} items={trasfondos} elegidos={b.trasfondoId ? [b.trasfondoId] : []} onCambio={([id]) => cambiar({ trasfondoId: id, trasfondo: undefined, doteOrigen: undefined })} />
        {el.trasfondo && <EleccionDeEntrada x={el.trasfondo} valor={b.trasfondo} onCambio={(trasfondo) => cambiar({ trasfondo })} />}
        {el.dote && <EleccionDeEntrada x={el.dote} valor={b.doteOrigen} onCambio={(doteOrigen) => cambiar({ doteOrigen })} />}
        {el.dote && <p className="cr-nota">Dote de origen: <b>{el.dote.nombre}</b>. Se añade a la ficha con el personaje.</p>}
      </Bloque>
      <Bloque titulo={especie} ok={!!el.raza}>
        <Lista max={1} items={razas} elegidos={b.razaId ? [b.razaId] : []} onCambio={([id]) => cambiar({ razaId: id, raza: undefined })} />
        {el.raza && <EleccionDeEntrada x={el.raza} valor={b.raza} onCambio={(raza) => cambiar({ raza })} />}
      </Bloque>
    </>
  );
}

// ── Características ────────────────────────────────────────────────

const METODOS: { id: MetodoCaracteristicas; nombre: string; lema: string }[] = [
  { id: 'estandar', nombre: 'Matriz estándar', lema: `${ESTANDAR.join(', ')}: cada valor a una característica` },
  { id: 'puntos', nombre: 'Compra por puntos', lema: `${PUNTOS_COMPRA} puntos, de 8 a 15` },
  { id: 'manual', nombre: 'A mano', lema: 'Tiradas de dados u otro método de la mesa' },
];

function PasoCaracteristicas({ b, cat, cambiar }: Props) {
  const { estado } = useCofre();
  const h = useMemo(() => { const p = vistaPrevia(estado, b, cat); return hoja({ ...estado, personajes: [...estado.personajes, p] }, p); }, [estado, b, cat]);
  const poner = (k: Caracteristica, v: number) => {
    if (b.metodo !== 'estandar') { cambiar({ base: { ...b.base, [k]: v } }); return; }
    // En la matriz, dar un valor ya usado lo intercambia con quien lo tenía
    const otro = CARACTERISTICAS.find(([c]) => c !== k && b.base[c] === v)?.[0];
    cambiar({ base: { ...b.base, [k]: v, ...(otro ? { [otro]: b.base[k] } : {}) } });
  };
  const gastados = puntosGastados(b.base);
  return (
    <>
      <Bloque titulo="Método">
        <div className="cr-metodos">
          {METODOS.map((m) => (
            <button key={m.id} type="button" aria-pressed={b.metodo === m.id} className={`cr-metodo ${b.metodo === m.id ? 'on' : ''}`} onClick={() => b.metodo !== m.id && cambiar({ metodo: m.id, base: baseDeMetodo(m.id) })}>
              <b>{m.nombre}</b><small>{m.lema}</small>
            </button>
          ))}
        </div>
        {b.metodo === 'puntos' && <p className={`cr-cuenta ${gastados <= PUNTOS_COMPRA ? 'ok' : 'mal'}`}>Puntos: {gastados} / {PUNTOS_COMPRA}</p>}
      </Bloque>
      <Bloque titulo="Puntuaciones" nota="Base más los bonos de raza, trasfondo y dotes.">
        <div className="cr-cars">
          {CARACTERISTICAS.map(([k, a, n]) => {
            const total = h.car[k].total;
            return (
              <div key={k} className="cr-car" title={n}>
                <span className="cr-car-k">{a}</span>
                {b.metodo === 'estandar' ? (
                  <select aria-label={n} value={b.base[k]} onChange={(e) => poner(k, Number(e.target.value))}>
                    {ESTANDAR.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                ) : b.metodo === 'puntos' ? (
                  <span className="cr-pasos">
                    <button type="button" className="ibtn" aria-label={`Bajar ${n}`} disabled={b.base[k] <= 8} onClick={() => poner(k, b.base[k] - 1)}>−</button>
                    <span className="cr-num">{b.base[k]}</span>
                    <button type="button" className="ibtn" aria-label={`Subir ${n}`} disabled={b.base[k] >= 15} onClick={() => poner(k, b.base[k] + 1)}>+</button>
                    <small>{costePuntos(b.base[k])} pt</small>
                  </span>
                ) : (
                  <Numero valor={b.base[k]} min={3} max={20} onCambio={(v) => poner(k, v ?? 10)} />
                )}
                <span className="cr-bono">{total !== b.base[k] ? conSigno(total - b.base[k]) : ''}</span>
                <span className="cr-total">{total}</span>
                <span className="cr-mod">{conSigno(modificador(total))}</span>
              </div>
            );
          })}
        </div>
      </Bloque>
    </>
  );
}

// ── Conjuros ───────────────────────────────────────────────────────

function PasoConjuros({ b, cat, cambiar }: Props) {
  const el = elegidoDe(b, cat);
  if (!el.clase) return <p className="cr-nota">Elige primero una clase.</p>;
  const gc = el.ganancia?.conjuros;
  if (!gc) return <p className="cr-nota">{el.clase.nombre} no lanza conjuros a nivel 1. Los conjuros de la raza o de una dote se añaden después desde el compendio.</p>;
  return <ElegirConjuros cat={cat} clase={el.clase.nombre} gc={gc} valor={b.nivel1.conjuros} onCambio={(conjuros) => cambiar({ nivel1: { ...b.nivel1, conjuros } })} />;
}

// ── Equipo ─────────────────────────────────────────────────────────

function PasoEquipo({ b, cat, cambiar }: Props) {
  const el = elegidoDe(b, cat);
  const objetos = useMemo(() => [...cat.objetos].sort((a, c) => a.grupo.localeCompare(c.grupo, 'es') || a.nombre.localeCompare(c.nombre, 'en')).map((o) => ({
    id: o.id, nombre: o.nombre, icono: o.iconoUrl, grupo: o.grupo, texto: o.descripcion,
    sub: [o.objeto.dado && `${o.objeto.dado} ${o.objeto.tipoDano ?? ''}`, o.objeto.armadura && `CA ${o.objeto.armadura.caBase}`, o.objeto.valorPo ? `${o.objeto.valorPo} PO` : ''].filter(Boolean).join(' · '),
  })), [cat]);
  const delTrasfondo = el.trasfondo?.descripcion.split('\n').find((l) => /Equipment:/i.test(l));
  const anadir = (id: string) => {
    const ya = b.equipo.find((x) => x.compendioId === id);
    cambiar({ equipo: ya ? b.equipo.map((x) => (x === ya ? { ...x, cantidad: x.cantidad + 1 } : x)) : [...b.equipo, { compendioId: id, cantidad: 1 }] });
  };
  return (
    <>
      <Bloque titulo="Equipo inicial del manual" nota="Elige lo que diga el manual (o lo que pacte la mesa) y añádelo abajo desde el compendio.">
        {el.clase?.equipo?.length ? <ul className="cr-equipo-manual">{el.clase.equipo.map((l) => <li key={l}>{l}</li>)}</ul> : <p className="cr-nota">{el.clase ? `El compendio no trae el equipo de ${el.clase.nombre} en esta edición.` : 'Elige primero una clase.'}</p>}
        {delTrasfondo && <p className="cr-nota">{el.trasfondo!.nombre}: {delTrasfondo.replace(/^•\s*/, '')}</p>}
      </Bloque>
      <Bloque titulo="Lo que lleva">
        {b.equipo.length ? (
          <ul className="cr-llevado">
            {b.equipo.map((x) => {
              const o = cat.objetos.find((y) => y.id === x.compendioId);
              return (
                <li key={x.compendioId}>
                  <span>{o?.nombre ?? 'Objeto que ya no está'}</span>
                  <Numero valor={x.cantidad} min={1} max={99} onCambio={(n) => cambiar({ equipo: b.equipo.map((y) => (y === x ? { ...y, cantidad: n ?? 1 } : y)) })} />
                  <button type="button" className="ibtn" aria-label="Quitar" onClick={() => cambiar({ equipo: b.equipo.filter((y) => y !== x) })}><Icono d={UI.cruz} /></button>
                </li>
              );
            })}
          </ul>
        ) : <p className="cr-nota">Todavía nada.</p>}
        <label className="cr-oro">Monedas de oro <Numero valor={b.po} min={0} vacio="0" onCambio={(po) => cambiar({ po })} /></label>
      </Bloque>
      <Bloque titulo="Añadir del compendio" nota="Pulsa un objeto para añadir uno más.">
        <Lista max={1} items={objetos} elegidos={[]} onCambio={([id]) => id && anadir(id)} />
      </Bloque>
    </>
  );
}

// ── Resumen ────────────────────────────────────────────────────────

function PasoResumen({ b, cat, cambiar, falta, irA }: Props & { falta: Record<Paso, string[]>; irA: (p: Paso) => void }) {
  const el = elegidoDe(b, cat);
  return (
    <>
      <Bloque titulo="Quién es" ok={!falta.resumen.length}>
        <div className="cr-quien">
          <label>Nombre <input value={b.nombre} placeholder="Tamsin Brezo" maxLength={60} onChange={(e) => cambiar({ nombre: e.target.value })} /></label>
          <label>Color <input type="color" value={b.color} onChange={(e) => cambiar({ color: e.target.value })} /></label>
        </div>
      </Bloque>
      <Bloque titulo="Lo elegido">
        <ul className="cr-elegido">
          <li><span>Clase</span><b>{el.clase?.nombre ?? '—'}{el.ganancia?.subclase ? ` (${el.ganancia.subclase.nombre})` : ''}</b></li>
          <li><span>{cat.edicion === '2024' ? 'Especie' : 'Raza'}</span><b>{el.raza?.nombre ?? '—'}</b></li>
          <li><span>Trasfondo</span><b>{el.trasfondo?.nombre ?? '—'}{el.dote ? ` · ${el.dote.nombre}` : ''}</b></li>
          <li><span>Conjuros</span><b>{b.nivel1.conjuros?.length ?? 0}</b></li>
          <li><span>Equipo</span><b>{b.equipo.reduce((s, x) => s + x.cantidad, 0)} objetos · {b.po ?? 0} PO</b></li>
        </ul>
      </Bloque>
      <Bloque titulo="Antes de crear" ok={!cuantosPendientes(falta)}>
        {cuantosPendientes(falta) ? (
          <ul className="cr-pendientes">
            {PASOS.flatMap((p) => falta[p.id].map((t) => (
              <li key={`${p.id}${t}`}><button type="button" className="enlace" onClick={() => irA(p.id)}>{p.nombre}</button> {t}</li>
            )))}
          </ul>
        ) : <p className="cr-nota">Todo listo: pulsa «Crear personaje».</p>}
      </Bloque>
    </>
  );
}

// ── La hoja en vivo ────────────────────────────────────────────────

function Hoja({ b, cat }: { b: Borrador; cat: Catalogo }) {
  const { estado } = useCofre();
  const p = useMemo(() => vistaPrevia(estado, b, cat), [estado, b, cat]);
  const h = hoja({ ...estado, personajes: [...estado.personajes, p] }, p);
  const filas: [string, string][] = [
    ['CA', String(h.ca.total)], ['PV', String(h.pvMax.total)], ['Iniciativa', conSigno(h.iniciativa.total)], ['Velocidad', `${h.velocidad.caminar.total} pies`],
    ['Competencia', conSigno(h.competencia.total)], ['Percepción pasiva', String(h.pasivas.percepcion.total)],
  ];
  return (
    <aside className="ed-previa cr-hoja" aria-label="Así queda la hoja">
      <span className="k">Así queda la hoja</span>
      <div className="cr-hoja-cab" style={{ '--rc': b.color } as React.CSSProperties}>
        <b>{b.nombre || 'Sin nombre'}</b>
        <span>{[p.raza, p.clases[0]?.clase && `${p.clases[0].clase} 1`, p.trasfondo].filter(Boolean).join(' · ') || 'Elige clase, origen…'}</span>
      </div>
      <div className="cr-hoja-cars">
        {CARACTERISTICAS.map(([k, a]) => (
          <span key={k}><small>{a}</small><b>{h.car[k].total}</b><i>{conSigno(h.mod[k])}</i></span>
        ))}
      </div>
      <ul className="previa-cambios">{filas.map(([k, v]) => <li key={k}><span>{k}</span><b>{v}</b></li>)}</ul>
      <span className="k">Competencias</span>
      <p className="cr-nota">{(Object.keys(h.habilidades) as Habilidad[]).filter((k) => h.habilidades[k].competente).map((k) => NOMBRE_HAB[k]).join(', ') || 'Ninguna todavía'}</p>
    </aside>
  );
}
