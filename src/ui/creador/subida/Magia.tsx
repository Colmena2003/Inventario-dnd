// El paso «Conjuros» de la subida: el mismo compendio del creador (niveles, filtros, tarjetas y ficha completa) con lo
// propio de subir. En el centro, lo que se puede aprender en este nivel y lo que ya se tenía; a la derecha, «Tu magia»: los
// espacios, los huecos que quedan por llenar, lo que se olvida a cambio y lo que ya hay en la ficha. Qué cabe en cada hueco
// y qué se puede olvidar lo decide domain/magiaNivel.ts.

import { useState } from 'react';
import type { FotoPersonaje } from '../../../domain/avanceNivel';
import type { EntradaConjuro } from '../../../domain/compendio';
import { espaciosDe } from '../../../domain/conjuros';
import { edicionPj } from '../../../domain/ediciones';
import { espaciosDeObjetos } from '../../../domain/conjurosObjeto';
import { aprender, motivoAprender, olvidar, pideDe, soltar, type ConjuroPropio, type HuecoMagia, type MagiaNivel } from '../../../domain/magiaNivel';
import { entradaDeClase, type Catalogo, type DecisionesNivel, type Ganancia } from '../../../domain/progresion';
import type { Estado, Personaje } from '../../../domain/tipos';
import { CasillaEspacios } from '../../EspaciosConjuro';
import { IconoRasgo } from '../../glifos';
import { UI } from '../../iconos';
import { Icono } from '../../piezas';
import { escuelasDe, FichaConjuro, FiltrosConjuros, nivelTexto, Tarjeta, textoModo, useFiltroConjuros } from '../piezasConjuros';
import { Numeros } from './Vista';

interface Props { cat: Catalogo; g: Ganancia; antes: Personaje; m: MagiaNivel; d: DecisionesNivel; onCambio: (d: DecisionesNivel) => void }

const elegidosDe = (m: MagiaNivel) => [...m.huecos.flatMap((h) => (h.puesto ? [h.puesto] : [])), ...m.anadidos];
/** Los que este nivel deja olvidar y siguen en su sitio. */
const olvidables = (m: MagiaNivel) => m.tiene.filter((y) => y.cambio && !y.motivo && !y.olvidado);
const lista = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] ?? '');
const n = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;

/** Lo que se hace en este paso, en una frase. */
export function lemaMagia(m: MagiaNivel, g: Ganancia): string {
  const nuevos = m.huecos.filter((h) => h.tipo !== 'cambio'), trucos = nuevos.filter((h) => h.truco).length, resto = nuevos.length - trucos;
  const aprende = [trucos ? n(trucos, 'truco', 'trucos') : '', resto ? n(resto, 'conjuro', 'conjuros') : ''].filter(Boolean);
  const cambia = m.tiene.some((y) => y.cambio && !y.motivo);
  return [
    aprende.length ? `Aprendes ${lista(aprende)}.` : m.libre ? '' : `${g.clase.nombre} ${g.nivel} no trae conjuros nuevos.`,
    m.libre && m.nivelMax ? 'Preparas de toda tu lista: añade los que quieras tener a mano.' : '',
    cambia ? 'Si quieres, olvida uno de los tuyos y aprende otro en su lugar.' : '',
  ].filter(Boolean).join(' ');
}

const propioDe = (m: MagiaNivel, x: EntradaConjuro) => m.tiene.find((y) => y.x?.id === x.id);

/** Cómo sale un conjuro en este paso: si es suyo, si se aprende o por qué no, y qué hace su botón. */
function trato({ cat, g, antes, m, d, onCambio }: Props, x: EntradaConjuro) {
  const propio = propioDe(m, x);
  if (propio) {
    const puede = !!propio.cambio && !propio.motivo;
    return {
      on: propio.olvidado, bloqueo: propio.olvidado || puede ? null : propio.motivo ?? 'Ya lo tienes: no se cambia en este nivel', clase: propio.olvidado ? 'ecf-quitar' : 'ecf-tiene',
      accion: propio.olvidado ? 'Lo olvidas · Recuperar' : puede ? '✓ Lo tienes · Olvidar' : '✓ Ya lo tienes', pulsar: () => onCambio(olvidar(cat, g, antes, d, propio)),
    };
  }
  const on = elegidosDe(m).includes(x), motivo = motivoAprender(m, x);
  return { on, bloqueo: motivo, clase: on ? 'ecf-nuevo' : '', accion: on ? `✓ Lo ${m.anadidos.includes(x) ? 'preparas' : 'aprendes'} · Quitar` : m.libre && x.conjuro.nivel > 0 ? '+ Preparar' : motivo ?? '+ Aprender', pulsar: () => onCambio(on ? soltar(m, d, x) : aprender(m, d, x)) };
}

export function PasoMagia({ nivel, onNivel, mirando, onMirar, ...p }: Props & { nivel: number | null; onNivel: (n: number) => void; mirando: string | null; onMirar: (id: string | null) => void }) {
  const { cat, g, m } = p;
  const filtro = useFiltroConjuros();
  const [ambito, setAmbito] = useState<'todos' | 'nuevos' | 'mios'>('todos');
  const mios = m.tiene.flatMap((y) => (y.x ? [y.x] : []));
  const todos = [...new Set([...m.lista, ...mios])];
  const niveles = [...new Set(todos.map((x) => x.conjuro.nivel))].sort((a, b) => a - b);
  // Se abre por lo primero que falta; sin nada pendiente, por el nivel más alto que alcanza
  const sel = nivel != null && niveles.includes(nivel) ? nivel : niveles.includes(0) && pideDe(m, 0) ? 0 : niveles.filter((k) => pideDe(m, k)).at(-1) ?? niveles.filter((k) => k <= m.nivelMax).at(-1) ?? 0;
  const van = elegidosDe(m);
  const propio = (x: EntradaConjuro) => mios.includes(x);
  // Primero lo que cabe en lo que se aprende; detrás, lo que solo entra olvidando otro y, al final, lo que ya se tiene
  const nuevos = m.huecos.filter((h) => h.tipo !== 'cambio');
  const orden = (x: EntradaConjuro) => (propio(x) ? 2 : nuevos.length && !nuevos.some((h) => h.acepta(x)) ? 1 : 0);
  const visto = todos.find((x) => x.id === mirando) ?? m.llegan.find((x) => x.id === mirando);
  const ve = todos.filter((x) => filtro.pasa(x, sel) && (ambito === 'todos' || (ambito === 'mios' ? propio(x) || van.includes(x) : !propio(x))))
    .sort((a, b) => orden(a) - orden(b) || (filtro.buscando ? a.conjuro.nivel - b.conjuro.nivel : 0) || a.nombre.localeCompare(b.nombre, 'es'));
  const bandas = [...new Set(ve.flatMap((x) => (!propio(x) && m.extra.get(x.id)) || []))];
  const deBanda = (t?: string) => ve.filter((x) => (propio(x) ? undefined : m.extra.get(x.id)) === t);
  const tarjeta = (x: EntradaConjuro) => { const t = trato(p, x); return <Tarjeta key={x.id} x={x} on={t.on} bloqueo={t.bloqueo} abierta={false} onAbrir={() => onMirar(x.id)} onAlternar={t.pulsar} accion={t.accion} clase={t.clase} />; };
  const banda = (t: string) => <section key={t} className="cw-conj2-ampliada"><header><h5>{t}</h5><small>Se suman a la lista de {g.clase.nombre} y se eligen como los demás.</small></header><div className="cw-conj2-rejilla">{deBanda(t).map(tarjeta)}</div></section>;
  if (visto) {
    const t = trato(p, visto);
    return <div className="sn-magia-una"><FichaConjuro x={visto} conjuros={cat.conjuros} on={t.on} bloqueo={t.bloqueo} accion={t.accion} onVolver={() => onMirar(null)} onAlternar={t.pulsar} /></div>;
  }
  return (
    <div className="sn-magia">
      <nav className="cw-conj2-niveles" aria-label="Niveles de conjuro">
        {niveles.map((k) => {
          const pide = pideDe(m, k), hay = van.filter((x) => x.conjuro.nivel === k).length, tengo = mios.filter((x) => x.conjuro.nivel === k).length;
          return (
            <button key={k} type="button" aria-pressed={!filtro.buscando && sel === k} className={`${pide ? 'pendiente' : hay ? 'completo' : ''} ${!filtro.buscando && sel === k ? 'on' : ''}`} onClick={() => { filtro.setTexto(''); onNivel(k); }}>
              <b>{k ? `Nivel ${k}` : 'Trucos'}</b>
              {hay > 0 && <span className="cw-nv-estado">+{hay}</span>}
              <small>{m.estrena === k ? <em>Lo alcanzas ahora</em> : tengo ? `Tienes ${tengo}` : 'Ninguno todavía'}</small>
            </button>
          );
        })}
      </nav>
      <section className="sn-magia-lista" aria-label="Conjuros">
        <FiltrosConjuros f={filtro} escuelas={escuelasDe(todos)}>
          {([['todos', 'Todos'], ['nuevos', 'Por aprender'], ['mios', 'Los míos']] as const).map(([id, t]) => <button key={id} type="button" className={`chip ${ambito === id ? 'on' : ''}`} aria-pressed={ambito === id} onClick={() => setAmbito(id)}>{t}</button>)}
        </FiltrosConjuros>
        <div className="sn-magia-rejilla" key={filtro.buscando ? 'busca' : sel}>
          {bandas.filter((t) => deBanda(t).length <= 12).map(banda)}
          <div className="cw-conj2-rejilla">{deBanda().map(tarjeta)}</div>
          {bandas.filter((t) => deBanda(t).length > 12).map(banda)}
          {!ve.length && <p className="cr-vacio">Ningún conjuro coincide con estos filtros.</p>}
        </div>
      </section>
    </div>
  );
}

const icono = (x?: EntradaConjuro, nombre = x?.nombre ?? '') => <span className="se-ic">{x?.iconoUrl ? <img src={x.iconoUrl} alt="" /> : <IconoRasgo h={{ nombre, tipo: 'conjuro' }} />}</span>;

export function TuMagia({ cat, g, antes, m, d, onCambio, estado, previa, a, b, onNivel, onMirar }: Props & { estado: Estado; previa: Personaje; a: FotoPersonaje; b: FotoPersonaje; onNivel: (n: number) => void; onMirar: (id: string | null) => void }) {
  // La subclase recién elegida cuenta ya para los espacios, aunque quede algo por decidir
  const clases = [...previa.clases.filter((c) => c.clase !== g.clase.nombre), { ...previa.clases.find((c) => c.clase === g.clase.nombre), ...entradaDeClase(g.clase, g.nivel), ...(g.subclase ? { subclase: g.subclase.nombre, subclaseId: g.subclase.id } : {}) }];
  const sp = espaciosDe({ ...previa, clases }, espaciosDeObjetos(estado, previa), edicionPj(estado, previa));
  const nuevos = m.huecos.filter((h) => h.tipo !== 'cambio'), cambios = m.huecos.filter((h) => h.tipo === 'cambio');
  const ir = (h: HuecoMagia) => { onMirar(null); onNivel(m.lista.filter((x) => h.acepta(x)).reduce((k, x) => Math.max(k, x.conjuro.nivel), 0)); };
  const elegido = (x: EntradaConjuro, sub?: string) => (
    <li key={x.id} className="lleno">{icono(x)}<button type="button" onClick={() => onMirar(x.id)}>{x.nombre}<small>{sub ?? nivelTexto(x.conjuro.nivel)}</small></button>
      <button type="button" className="ibtn" aria-label={`Quitar ${x.nombre}`} title="Quitar" onClick={() => onCambio(soltar(m, d, x))}><Icono d={UI.cruz} size={13} /></button></li>
  );
  const vacio = (h: HuecoMagia, texto: string) => <li key={h.id} className="hueco"><button type="button" onClick={() => ir(h)}><span className="se-ic"><Icono d={UI.mas} size={15} /></span>{texto}</button></li>;
  const alternar = (y: ConjuroPropio) => onCambio(olvidar(cat, g, antes, d, y));
  const quedan = olvidables(m), reglas = [...new Set(quedan.map((y) => y.cambio!.titulo.replace(/^Cambiar /, '')))].filter((t) => !cambios.some((h) => h.titulo === `Cambiar ${t}`));
  const niveles = [...new Set(m.tiene.map((y) => y.nivel))];
  return (
    <aside className="sn-vista sn-tu-magia" aria-label="Tu magia">
      <h3>Tu magia</h3>
      <div className="sn-magia-sube">
        {(sp.niveles.length > 0 || sp.pacto) && (
          <div className="esc-fila">
            {sp.niveles.map((x) => <CasillaEspacios key={x.nivel} nivel={x.nivel} max={x.max} usados={0} nombre={`Nivel ${x.nivel}`} />)}
            {sp.pacto && <CasillaEspacios nivel={sp.pacto.nivel} max={sp.pacto.max} usados={0} tono="pacto" nombre={`Magia del pacto, nivel ${sp.pacto.nivel}`} />}
          </div>
        )}
        <Numeros a={a} b={b} solo={['cd', 'ataque', 'esp:', 'pacto']} />
        {(nuevos.length > 0 || m.anadidos.length > 0) && (
          <>
            <h4>{m.libre && !nuevos.length ? 'Preparas' : 'Aprendes en este nivel'}{nuevos.length > 0 && <span className={`cr-cuenta ${nuevos.every((h) => h.puesto) ? 'ok' : ''}`}>{nuevos.filter((h) => h.puesto).length} / {nuevos.length}</span>}</h4>
            <ul className="sn-huecos">
              {nuevos.map((h) => (h.puesto ? elegido(h.puesto) : vacio(h, h.titulo)))}
              {m.anadidos.map((x) => elegido(x))}
            </ul>
          </>
        )}
        {cambios.length > 0 && (
          <>
            <h4>Olvidas uno por otro</h4>
            <ul className="sn-huecos">
              {cambios.map((h) => {
                const sale = m.tiene.find((y) => y.h.id === h.sale!.id)!;
                return (
                  <li key={h.id} className="cambio">
                    <div className="sale">{icono(sale.x, sale.h.nombre)}<s>{sale.h.nombre}</s><button type="button" className="enlace" onClick={() => alternar(sale)}>No olvidarlo</button></div>
                    <ul>{h.puesto ? elegido(h.puesto) : vacio(h, 'Elige cuál entra')}</ul>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {m.llegan.length > 0 && <><h4>Te llegan solos</h4><ul className="sn-huecos">{m.llegan.map((x) => <li key={x.id} className="lleno">{icono(x)}<button type="button" onClick={() => onMirar(x.id)}>{x.nombre}<small>{g.subclase?.nombre}, siempre preparado</small></button></li>)}</ul></>}
      </div>
      <div className={`sn-vista-cuerpo ${m.tiene.length ? 'con' : ''}`}>
        {m.tiene.length > 0 && (
          <>
            <h4>Los que ya tienes</h4>
            {reglas.length > 0 && <p className="sn-magia-nota">Este nivel te deja cambiar {lista(reglas)}.</p>}
            {niveles.map((k) => (
              <div key={k} className="sn-mios">
                <h5>{k ? `Nivel ${k}` : 'Trucos'}</h5>
                <ul>
                  {m.tiene.filter((y) => y.nivel === k).map((y) => (
                    <li key={y.h.id} className={y.olvidado ? 'fuera' : ''}>
                      <button type="button" className="nombre" disabled={!y.x} onClick={() => onMirar(y.x!.id)}>{icono(y.x, y.h.nombre)}{y.h.nombre}</button>
                      {y.cambio && <button type="button" className="olvidar" disabled={!!y.motivo} title={y.motivo} aria-label={`${y.olvidado ? 'Recuperar' : 'Olvidar'} ${y.h.nombre}`} onClick={() => alternar(y)}>{y.olvidado ? 'Recuperar' : 'Olvidar'}</button>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </>
        )}
        {g.conjuros && <p className="sn-magia-nota">{textoModo(g.conjuros.modo, g.clase.id)}</p>}
      </div>
    </aside>
  );
}
