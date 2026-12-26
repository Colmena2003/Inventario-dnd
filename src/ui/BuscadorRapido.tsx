// El buscador rápido (Ctrl + K), en el cofre y en la Mesa: se escribe y, con Intro, se tira una habilidad, una salvación
// o unos dados («2d6+3»), se centra el mapa en una ficha, se abre un personaje, un objeto, una sección o una escena, o
// se lee un conjuro, una dote o una condición del compendio sin salir de donde se está. Mayús + Intro tira con ventaja
// y Alt + Intro, con desventaja. Solo ofrece lo que quien mira ya puede ver en su sitio.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as KE, type MouseEvent as ME, type ReactNode } from 'react';
import { cargarCompendio } from '../data/compendio';
import { tiradaDeValor } from '../domain/ataques';
import { buscar, type Buscable } from '../domain/buscador';
import { CARACTERISTICAS, HABILIDADES } from '../domain/catalogo';
import { CATEGORIAS_COMPENDIO, type EntradaCompendio } from '../domain/compendio';
import { CASEROS, crearTirada, estiloDe, parsearFormula, QUIEN_DM } from '../domain/dados';
import { edicionDe } from '../domain/ediciones';
import { escenasDe } from '../domain/escenas';
import { herramientasDe } from '../domain/herramientas';
import { hoja, type Valor } from '../domain/hoja';
import { conSigno, nombreDe, primerNombre } from '../domain/reglas';
import { soloMirar } from '../domain/roles';
import { conSol, percepcionAlSol } from '../domain/sol';
import { useCofre } from '../store/cofre';
import { elegirModoSiguiente } from '../store/modoSiguiente';
import { BloqueConjuro } from './BloqueConjuro';
import { Capa } from './Capa';
import { useDetalle } from './detalleCtx';
import { useEscape } from './Dialogos';
import { ICONOS, UI } from './iconos';
import { DADOS } from './iconosJuego';
import { PESTANAS, pestanaDisponible, type Pestana } from './Marco';
import { mandoMesa } from './mesa/mandoMesa';
import { Esquinas, Icono } from './piezas';
import { Imagen } from './Imagen';

interface Hallazgo extends Buscable {
  grupo: string;
  detalle?: string;
  icono: ReactNode;
  /** Es una tirada de d20: admite ventaja y desventaja. */
  d20?: boolean;
  hacer: () => void;
}

interface Props {
  enMesa: boolean;
  irAPestana: (p: Pestana) => void;
  /** Abre un personaje: su ficha encima del tablero en la Mesa; su pantalla, en el cofre. */
  onPersonaje: (id: string) => void;
}

/** Cuántas cosas salen de cada grupo. */
const POR_GRUPO = 6;
/** Lo último que se ha usado en esta sesión: sale al abrir, antes de escribir. */
let recientes: string[] = [];

export function BuscadorRapido(p: Props) {
  const [abierto, setAbierto] = useState(false);
  const [leer, setLeer] = useState<EntradaCompendio | null>(null);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'k') return;
      // El navegador la usa para su barra de direcciones: aquí, nunca
      e.preventDefault();
      if (e.repeat) return;
      // Encima de otro diálogo no se abre (se perdería lo que se está rellenando)
      setAbierto((x) => (x ? false : !document.querySelector('[aria-modal="true"]')));
    };
    const pedido = () => setAbierto(true);
    window.addEventListener('keydown', tecla);
    window.addEventListener('cofre:buscar', pedido);
    return () => { window.removeEventListener('keydown', tecla); window.removeEventListener('cofre:buscar', pedido); };
  }, []);
  return (
    <>
      {abierto && <Ventana {...p} onCerrar={() => setAbierto(false)} onLeer={setLeer} />}
      {leer && <LeerEntrada x={leer} onCerrar={() => setLeer(null)} />}
    </>
  );
}

/** Abre el buscador desde un botón (en el móvil no hay Ctrl + K). */
export const abrirBuscador = () => window.dispatchEvent(new Event('cofre:buscar'));

function Ventana({ enMesa, irAPestana, onPersonaje, onCerrar, onLeer }: Props & { onCerrar: () => void; onLeer: (x: EntradaCompendio) => void }) {
  useEscape(onCerrar);
  const { estado, rol, actor, tirarYAnotar } = useCofre();
  const detalle = useDetalle();
  const [texto, setTexto] = useState('');
  const [elegido, setElegido] = useState(0);
  const [compendio, setCompendio] = useState<EntradaCompendio[]>([]);
  const lista = useRef<HTMLUListElement>(null);
  const sel = herramientasDe(estado);
  const esDm = rol?.tipo === 'dm';
  const mirando = soloMirar(rol);
  const pj = rol?.tipo === 'jugador' ? estado.personajes.find((x) => x.id === rol.personajeId) : undefined;

  // El compendio pesa: se trae al empezar a escribir, no al abrir
  const conCompendio = sel.compendio && texto.trim().length >= 2;
  useEffect(() => {
    if (!conCompendio) return;
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setCompendio(l); }).catch(() => { /* sin compendio, lo demás se encuentra igual */ });
    return () => { vivo = false; };
  }, [conCompendio]);

  const fijos = useMemo<Hallazgo[]>(() => {
    const res: Hallazgo[] = [];
    if (pj && !mirando) {
      const h = hoja(estado, pj);
      const tirada = (id: string, nombre: string, v: Valor, claves: string, sinCritico: boolean): Hallazgo => ({
        id, grupo: 'Tirar', texto: nombre, detalle: conSigno(v.total), claves, d20: true, icono: <Icono d={DADOS.d20} size={20} />,
        hacer: () => void tirarYAnotar(crearTirada({ quien: pj.id, nombre: primerNombre(pj.nombre), estilo: estiloDe(pj), ...tiradaDeValor(v, nombre), ...(sinCritico ? { sinCritico: true } : {}) })),
      });
      for (const [k, n] of HABILIDADES) res.push(tirada(`hab-${k}`, n, k === 'percepcion' ? conSol(h.habilidades[k], percepcionAlSol(estado, pj.id)) : h.habilidades[k], 'habilidad tirar', true));
      for (const [k, , n] of CARACTERISTICAS) {
        res.push(tirada(`salv-${k}`, `Salvación de ${n}`, h.salvaciones[k], 'tirar ts', false));
        res.push(tirada(`car-${k}`, `Prueba de ${n}`, h.pruebas[k], 'tirar caracteristica', true));
      }
    }
    const mando = enMesa ? mandoMesa() : null;
    if (mando) {
      for (const v of mando.fichas()) {
        res.push({ id: `ficha-${v.ficha.actorId}`, grupo: 'En el mapa', texto: v.nombre, detalle: 'Centrar el mapa', icono: <Icono d={UI.radar} size={20} />, hacer: () => mando.centrar(v.ficha.actorId) });
      }
      if (esDm) {
        for (const x of escenasDe(estado)) {
          res.push({ id: `escena-${x.id}`, grupo: 'Escenas', texto: x.nombre, detalle: x.carpeta || 'Abrirla solo para ti', claves: 'escena mapa', icono: <Icono d={UI.mapa} size={20} />, hacer: () => mando.verEscena(x.id) });
        }
      }
    }
    for (const x of estado.personajes) {
      res.push({ id: `pj-${x.id}`, grupo: 'Personajes', texto: x.nombre, detalle: 'Abrir su ficha', claves: 'ficha personaje', icono: <Icono d={UI.persona} size={20} />, hacer: () => onPersonaje(x.id) });
    }
    // Un jugador, lo suyo y lo del alijo; el Máster, todo
    for (const o of estado.objetos) {
      const mio = esDm || o.propietario.tipo === 'alijo' || (!!pj && o.propietario.tipo === 'personaje' && o.propietario.id === pj.id);
      if (mio) res.push({ id: `obj-${o.id}`, grupo: 'Objetos', texto: o.nombre, detalle: `${o.cantidad > 1 ? `×${o.cantidad} · ` : ''}${nombreDe(estado, o.propietario)}`, icono: <Icono d={UI.cofre} size={20} />, hacer: () => detalle.verObjeto(o) });
    }
    if (!enMesa) {
      for (const s of PESTANAS) {
        if (pestanaDisponible(sel, s.id)) res.push({ id: `sec-${s.id}`, grupo: 'Ir a', texto: s.label, detalle: s.titulo !== s.label ? s.titulo : undefined, claves: 'ir seccion', icono: <Icono d={s.d} size={20} />, hacer: () => irAPestana(s.id) });
      }
    }
    return res;
  }, [estado, pj, mirando, esDm, enMesa, sel, tirarYAnotar, detalle, irAPestana, onPersonaje]);

  const edicion = edicionDe(estado);
  const delCompendio = useMemo<Hallazgo[]>(() => {
    const q = texto.trim();
    if (q.length < 2) return [];
    // De la edición de la campaña; lo que solo existe en la otra, también, detrás
    const l = compendio.filter((x) => x.categoria !== 'opcion' && x.descripcion).map((x) => ({
      x, id: `comp-${x.id}`, texto: x.nombre, claves: x.categoria === 'condicion' ? x.ingles : '',
    }));
    const hallados = buscar(l, q, 40).sort((a, b) => Number(b.x.version === edicion) - Number(a.x.version === edicion));
    const vistos = new Set<string>();
    return hallados.filter(({ x }) => { const k = `${x.categoria}:${x.nombre}`; return !vistos.has(k) && !!vistos.add(k); }).slice(0, POR_GRUPO).map(({ x, id }) => ({
      id, grupo: 'Compendio', texto: x.nombre, detalle: `${CATEGORIAS_COMPENDIO.find((c) => c.id === x.categoria)?.texto ?? ''}${x.version === edicion ? '' : ` · ${x.version}`}`,
      icono: <Imagen src={x.iconoUrl} alt="" width={24} height={24} siFalla={<Icono d={ICONOS.book} size={20} />} />, hacer: () => onLeer(x),
    }));
  }, [compendio, texto, edicion, onLeer]);

  const hallazgos = useMemo<Hallazgo[]>(() => {
    const q = texto.trim();
    if (!q) return recientes.map((id) => fijos.find((x) => x.id === id)).filter((x): x is Hallazgo => !!x).map((x) => ({ ...x, grupo: 'Lo último' }));
    const res: Hallazgo[] = [];
    const f = mirando ? null : parsearFormula(q, CASEROS);
    if (f && Object.keys(f.seleccion).length) {
      res.push({
        id: 'dados', grupo: 'Tirar', texto: `Tirar ${q}`, detalle: 'Intro', d20: !!f.seleccion.d20, icono: <Icono d={DADOS.d20} size={20} />,
        hacer: () => void tirarYAnotar(crearTirada({
          quien: pj?.id ?? QUIEN_DM, nombre: pj ? primerNombre(pj.nombre) : actor || 'DM', estilo: estiloDe(pj), seleccion: f.seleccion, modificador: f.modificador, ...(f.modo ? { modo: f.modo } : {}),
        })),
      });
    }
    // Cada grupo junto, y los grupos en el orden de su mejor resultado
    const cuenta = new Map<string, Hallazgo[]>();
    for (const x of buscar(fijos, q, 200)) {
      const g = cuenta.get(x.grupo) ?? [];
      if (g.length < POR_GRUPO) g.push(x);
      cuenta.set(x.grupo, g);
    }
    return [...res, ...[...cuenta.values()].flat(), ...delCompendio];
  }, [texto, fijos, delCompendio, mirando, pj, actor, tirarYAnotar]);
  useEffect(() => setElegido(0), [texto]);
  const actual = Math.min(elegido, Math.max(0, hallazgos.length - 1));
  useEffect(() => { lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [actual, texto]);

  const usar = (x: Hallazgo | undefined, e: Pick<KeyboardEvent, 'shiftKey' | 'altKey'>) => {
    if (!x) return;
    if (x.id !== 'dados' && !x.id.startsWith('comp-')) recientes = [x.id, ...recientes.filter((y) => y !== x.id)].slice(0, 6);
    onCerrar();
    if (x.d20 && (e.shiftKey || e.altKey)) elegirModoSiguiente(e.shiftKey ? 'ventaja' : 'desventaja');
    x.hacer();
  };
  const tecla = (e: KE) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = hallazgos.length;
      if (n) setElegido((actual + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (e.key === 'Enter') { e.preventDefault(); usar(hallazgos[actual], e); }
  };

  return (
    <Capa>
      <div className="velo buscador-velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-label="Buscador rápido" className="panel buscador-rapido">
        <Esquinas />
        <label className="br-campo">
          <Icono d={UI.lupa} size={20} />
          <input autoFocus type="text" value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={tecla} spellCheck={false} autoComplete="off"
            role="combobox" aria-expanded={hallazgos.length > 0} aria-controls="br-lista" aria-activedescendant={hallazgos[actual] ? `br-${hallazgos[actual].id}` : undefined}
            aria-label="Buscar o tirar" placeholder={pj ? 'Sigilo, 2d6+3, un conjuro, un objeto…' : 'Una ficha, 2d6+3, un conjuro, una escena…'} />
        </label>
        {hallazgos.length > 0 ? (
          <ul id="br-lista" ref={lista} role="listbox" aria-label="Resultados">
            {hallazgos.map((x, i) => (
              <li key={x.id} id={`br-${x.id}`} role="option" aria-selected={i === actual} onPointerMove={() => { if (i !== actual) setElegido(i); }} onClick={(e: ME) => usar(x, e)}>
                {x.grupo !== hallazgos[i - 1]?.grupo && <span className="br-grupo">{x.grupo}</span>}
                <span className="br-fila"><i aria-hidden="true">{x.icono}</i><b>{x.texto}</b>{x.detalle && <small>{x.detalle}</small>}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="br-nada">{texto.trim()
            // Sin personaje propio (el DM, un espectador) no salen las tiradas: «sigilo» no daba nada y no se sabía por qué
            ? (pj && !mirando ? 'No hay nada con ese nombre.' : 'No hay nada con ese nombre. Las tiradas de habilidad y salvación salen cuando juegas con un personaje.')
            : 'Escribe para tirar, buscar o ir a cualquier sitio.'}</p>
        )}
        <p className="br-pie"><kbd>↑</kbd> <kbd>↓</kbd> elegir · <kbd>Intro</kbd> usar{!mirando && <> · <kbd>Mayús</kbd> con ventaja · <kbd>Alt</kbd> con desventaja</>}</p>
      </section>
    </Capa>
  );
}

/** Una entrada del compendio, para leerla sin ir al compendio. */
function LeerEntrada({ x, onCerrar }: { x: EntradaCompendio; onCerrar: () => void }) {
  useEscape(onCerrar);
  const parrafos = x.descripcion.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  const nivel = x.categoria === 'conjuro' ? x.conjuro.nivel : null;
  const subtitulo = x.categoria === 'conjuro'
    ? [nivel ? `Conjuro de nivel ${nivel}` : 'Truco', x.conjuro.escuela].filter(Boolean).join(' · ')
    : CATEGORIAS_COMPENDIO.find((c) => c.id === x.categoria)?.texto;
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="br-leer-t" className="panel dialogo leer-cj">
        <Esquinas />
        <header className="leer-cj-cab">
          {x.iconoUrl && <span className="leer-cj-ic" aria-hidden="true"><img src={x.iconoUrl} alt="" width={56} height={56} /></span>}
          <div><h2 id="br-leer-t">{x.nombre}</h2><small>{subtitulo} · {x.version}</small></div>
        </header>
        {x.categoria === 'conjuro' && <BloqueConjuro x={x} />}
        <section className="leer-cj-texto">{parrafos.map((t, i) => <p key={i}>{t}</p>)}</section>
        <footer className="acciones"><button type="button" className="btn pri" autoFocus onClick={onCerrar}>Cerrar</button></footer>
      </section>
    </Capa>
  );
}

