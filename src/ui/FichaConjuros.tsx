// Pestaña de conjuros de la ficha: arriba lo que se usa (trucos, acciones de clase y preparados: clic para
// lanzar) y abajo el libro con lo aprendido por nivel (clic para preparar o quitar) y los espacios de cada nivel
// a su derecha. Al pasar por un icono sale una ventana con lo esencial; el clic derecho, el resto de opciones.
// Quien no prepara (preparadosMax) tiene todo lo aprendido listo: el clic en el libro lanza.

import { lanzamientosPagados } from '../domain/conjurosPagados';
import { mantieneForma } from '../domain/polimorfar';
import { textoEnPies } from '../domain/distancias';
import { Suspense, useMemo, useState, type CSSProperties, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { lanzaCon, modDeClase } from '../domain/carDeClase';
import { esConjuro, espaciosDe, formulaLanzada, nivelDeLanzar, nivelDeConjuro, opcionesDe, preparadosMax } from '../domain/conjuros';
import { conjurosDeObjetos, deIdConjuroObjeto, espaciosDeObjetos } from '../domain/conjurosObjeto';
import { deIdHabilidadObjeto, habilidadesDeObjetos } from '../domain/habilidadesObjeto';
import { CasillaEspacios, ROMANO } from './EspaciosConjuro';
import { cdDe, nombreCar, tiradasDe, type BonosConjuro } from '../domain/habilidades';
import type { Hoja } from '../domain/hoja';
import { usa } from '../domain/herramientas';
import { bonosDeHoja } from '../domain/lanzamiento';
import { conSigno, nivelTotal } from '../domain/reglas';
import { motivoSinPermiso } from '../domain/roles';
import type { HabilidadPj, Personaje, TiradaHab } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { EmblemasClases } from './clases';
import { EditorConjuro } from './EditorConjuroDiferido';
import { DialogoLeerConjuro } from './LeerConjuro';
import { estiloTipo, textoBoton, textoOpcion, useAccionesRasgo, useTirarRasgo } from './Habilidades';
import { ICONOS, UI } from './iconos';
import { CosteConIcono } from './IconoAccion';
import { DADOS } from './iconosJuego';
import { IconoLinea, LINEA } from './iconosFicha';
import { ALTO, useLienzo } from './lienzo';
import { useMenuContextual, type OpcionMenu } from './Menu';
import { Icono } from './piezas';
import { IconoRasgo } from './glifos';
import { ventanaDiferida } from './pantallaDiferida';
import { norm, sinAcentos } from '../domain/texto';

// El selector de conjuros del creador, filtrado con el personaje de ahora: va en el paquete del creador y se carga al abrirlo
// Se carga al lanzar (A5.2, peso de la web)
const DialogoLanzar = ventanaDiferida('el lanzamiento', () => import('./LanzarConjuro').then((m) => m.DialogoLanzar));
const ElegirConjurosFicha = ventanaDiferida('la lista de conjuros', () => import('./creador/ElegirConjurosFicha').then((m) => m.ElegirConjurosFicha));

/** Quién da un conjuro siempre preparado, para su borde de color y su ventana. */
export function textoFuente(h: HabilidadPj): string | null {
  if (h.fuente?.tipo === 'objeto') return `Por ${h.fuente.nombre}`;
  if (h.fuente) return `Siempre preparado · ${h.fuente.nombre}`;
  return h.origen && esConjuro(h) ? 'Siempre preparado · lo da un rasgo' : null;
}
/** Los que no se preparan ni ocupan cupo: los de un rasgo de clase, subclase, raza, dote u objeto. */
const siempre = (h: HabilidadPj) => !!h.origen;
const ANCHO_AYUDA = 400;
/** Lo que se lee de la descripción en la ventana: el resto está en la tarjeta del registro y al editarlo. */
const TEXTO_AYUDA = 260;
const PISTA_LANZAR = 'Clic: lanzar · Clic derecho: leer completo y más opciones';

type Ayuda = { h: HabilidadPj; pista: string; left: number; top: number; arriba: boolean };

/** La ventana breve de un icono: una sola para toda la pestaña, pintada en el lienzo para que no la recorte el panel. */
function useAyuda() {
  const { escala, ancho } = useLienzo();
  const [ayuda, setAyuda] = useState<Ayuda | null>(null);
  const mostrar = (el: HTMLElement, h: HabilidadPj, pista: string) => {
    const lienzo = document.querySelector('.lienzo');
    if (!lienzo) return;
    const base = lienzo.getBoundingClientRect(), r = el.getBoundingClientRect();
    const x = (r.left - base.left) / escala, y = (r.top - base.top) / escala, alto = r.height / escala;
    // Lo más abajo de la pantalla abre hacia arriba, para que quepa el texto entero
    const arriba = y > ALTO * 0.55;
    setAyuda({ h, pista, left: Math.max(8, Math.min(x - 8, ancho - ANCHO_AYUDA - 8)), top: arriba ? y - 8 : y + alto + 8, arriba });
  };
  return { ayuda, mostrar, ocultar: () => setAyuda(null) };
}

function VentanaAyuda({ a, bonos, nivelPj }: { a: Ayuda; bonos: BonosConjuro; nivelPj: number }) {
  const lienzo = document.querySelector('.lienzo');
  if (!lienzo) return null;
  const { h } = a;
  const est = estiloTipo(h.tipo);
  const conjuro = esConjuro(h);
  const nivel = nivelDeConjuro(h);
  const tiradas = tiradasDe(h).map((t) => (h.conjuro ? { ...t, formula: formulaLanzada(h, t, nivelDeLanzar(h), nivelPj) } : t));
  const cd = cdDe(h, bonos);
  const texto = h.descripcion ?? '';
  return createPortal(
    <div className={`panel cj-pop ${a.arriba ? 'arriba' : ''}`} role="tooltip" style={{ left: a.left, top: a.top, width: ANCHO_AYUDA, '--t': est.c } as CSSProperties}>
      <header>
        <span className="cj-pop-ic"><IconoRasgo h={h} tam={h.iconoUrl ? undefined : 26} /></span>
        <div>
          <b>{h.nombre}</b>
          {textoFuente(h) && <small className={`cj-pop-fuente ${h.fuente?.tipo ?? 'rasgo'}`}>{textoFuente(h)}</small>}
          <small>{conjuro ? `${nivel ? `Nivel ${nivel}` : 'Truco'}${h.conjuro?.escuela ? ` · ${h.conjuro.escuela}` : ''}` : h.recarga ? `Vuelve con un ${h.recarga.toLowerCase()}` : 'Rasgo de clase'}</small>
        </div>
      </header>
      <div className="cj-pop-datos">
        {h.coste && <span><CosteConIcono coste={h.coste} tam={15} /></span>}
        {h.conjuro?.concentracion && !/concentraci/i.test(h.coste ?? '') && <span>Concentración</span>}
        {h.conjuro?.alcance && <span>{textoEnPies(h.conjuro.alcance)}</span>}
        {h.conjuro?.ritual && <span>Ritual</span>}
        {h.conjuro?.innato && <span>Innato</span>}
        {h.salvacion && <span className="salv">Salvación de {nombreCar(h.salvacion.car)}{cd != null ? ` · CD ${cd}` : ''}</span>}
        {tiradas.map((t, i) => <span key={i} className="dados">{textoBoton(t, bonos)}</span>)}
      </div>
      {texto && <p>{texto.length > TEXTO_AYUDA ? `${texto.slice(0, TEXTO_AYUDA).trimEnd()}…` : texto}</p>}
      <em>{a.pista}</em>
    </div>,
    lienzo,
  );
}

export function PestanaConjuros({ p, h: hoja, onCompendio }: { p: Personaje; h: Hoja; onCompendio: () => void }) {
  const { estado, rol, gastarEspacio, prepararConjuro } = useCofre();
  // Los de otro se leen: elegirlos y crearlos es de su jugador (y del DM)
  const ajena = !!motivoSinPermiso(estado, rol, { personajeId: p.id });
  const bonos = useMemo(() => bonosDeHoja(hoja), [hoja]);
  const acciones = useAccionesRasgo(p, bonos);
  const tirar = useTirarRasgo();
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const { ayuda, mostrar, ocultar } = useAyuda();
  const [lanzando, setLanzando] = useState<HabilidadPj | null>(null);
  const [editando, setEditando] = useState<HabilidadPj | 'nuevo' | null>(null);
  const [leyendo, setLeyendo] = useState<HabilidadPj | null>(null);
  const [q, setQ] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [eligiendo, setEligiendo] = useState(false);

  const extra = useMemo(() => espaciosDeObjetos(estado, p), [estado, p]);
  // Los que enseñan sus objetos y los que lanzan ellos con sus cargas (una varita, un bastón)
  const deObjetos = useMemo(() => [...conjurosDeObjetos(estado, p), ...habilidadesDeObjetos(estado, p).filter((x) => x.conjuro)], [estado, p]);
  const lista = [...(p.habilidades ?? []), ...deObjetos];
  const nivelPj = nivelTotal(p);
  const conjuros = lista.filter(esConjuro);
  const trucos = conjuros.filter((x) => nivelDeConjuro(x) === 0);
  const deNivel = conjuros.filter((x) => nivelDeConjuro(x) > 0);
  // Con varias clases que lanzan, cada una con lo suyo: «INT/SAB», «15/13»
  const lanza = lanzaCon(hoja), varias = lanza.length > 1;
  const deClases = (v: (x: (typeof lanza)[number]) => string | number) => lanza.map((x) => (varias ? `${v(x)} (${x.clases.join(' y ')})` : v(x))).join(' · ');
  const limite = preparadosMax(p, hoja.edicion, modDeClase(hoja));
  // En el estante, primero los que da algo (siempre preparados, sin ocupar cupo) y luego los que prepara él
  const preparados = deNivel.filter((x) => x.preparado && !siempre(x)).sort((a, b) => nivelDeConjuro(a) - nivelDeConjuro(b));
  const fijos = deNivel.filter((x) => x.preparado && siempre(x)).sort((a, b) => nivelDeConjuro(a) - nivelDeConjuro(b));
  const { niveles: espacios, pacto } = espaciosDe(p, extra, hoja.edicion);
  const filas = [...new Set([...espacios.map((e) => e.nivel), ...(pacto ? [pacto.nivel] : []), ...deNivel.map(nivelDeConjuro)])].sort((a, b) => b - a);
  const texto = norm(q);
  const coincide = (x: HabilidadPj) => !texto || sinAcentos(`${x.nombre} ${x.descripcion ?? ''} ${x.conjuro?.escuela ?? ''}`).includes(texto);

  const lanzarDesde = (e: { clientX: number; clientY: number }, x: HabilidadPj) => {
    if (!x.conjuro) { acciones.enviar(x); avisar(`${x.nombre} no tiene nivel guardado: edítalo para que gaste espacios`); return; }
    // Cambio de forma, ya lanzado: se abre para cambiar de forma aunque no queden espacios
    if (acciones.automatico && mantieneForma(estado, p.id, x)) { setLanzando(x); return; }
    const opciones = opcionesDe(p, x, extra, hoja.edicion);
    if (!opciones.length) { avisar(x.conjuro.innato ? `${x.nombre}: sin usos` : `${x.nombre}: no quedan espacios de nivel ${x.conjuro.nivel} o superior`, true); return; }
    if (acciones.automatico) { setLanzando(x); return; }
    if (opciones.length === 1) { acciones.lanzar(x, opciones[0]); return; }
    menu(e, [{ titulo: 'Lanzar con' }, ...opciones.map((o) => ({ texto: textoOpcion(o), icono: UI.rayo, onClick: () => acciones.lanzar(x, o) }))]);
  };

  const menuDe = (e: MouseEvent, x: HabilidadPj): OpcionMenu[] => {
    const nivel = nivelDeConjuro(x);
    const tiradas: TiradaHab[] = tiradasDe(x).map((t) => (x.conjuro ? { ...t, formula: formulaLanzada(x, t, nivelDeLanzar(x), nivelPj) } : t));
    const leer: OpcionMenu[] = [{ titulo: x.nombre }, { texto: 'Leer completo', icono: ICONOS.book, onClick: () => setLeyendo(x) }];
    if (ajena) return leer;
    return [
      ...leer,
      { texto: 'Lanzar', icono: UI.rayo, onClick: () => lanzarDesde(e, x) },
      ...(limite != null && nivel > 0 && !siempre(x) ? [{ texto: x.preparado ? 'Quitar de preparados' : 'Preparar', icono: ICONOS.book, onClick: () => prepararConjuro(p.id, x.id, !x.preparado) }] : []),
      ...tiradas.map((t) => ({ texto: `Tirar ${textoBoton(t, bonosDeHoja(hoja, x))}`, icono: DADOS.d20, onClick: () => tirar(p, x, t) })),
      ...(x.conjuro?.efecto && !acciones.automatico ? [{ texto: 'Ponerme el efecto', icono: UI.estrella, onClick: () => acciones.ponerEfecto(x) }] : []),
      'separador',
      { texto: 'Enseñar en el registro', icono: UI.ojo, onClick: () => acciones.enviar(x) },
      ...(deIdConjuroObjeto(x.id) || deIdHabilidadObjeto(x.id) ? [] : [{ texto: x.origen ? 'Editar' : 'Editar o borrar', icono: UI.lapiz, onClick: () => setEditando(x) }]),
    ];
  };

  /** Un icono de conjuro o rasgo: su clic depende de la fila y todos comparten ventana y menú. */
  const icono = (x: HabilidadPj, o: { clase?: string; numeral?: string; cuenta?: string; pista: string; accion: string; onClick: (e: MouseEvent) => void; conMenu?: boolean }) => {
    const est = estiloTipo(x.tipo), pista = ajena ? 'Clic: leer completo' : o.pista;
    const fuente = x.fuente?.tipo ?? (siempre(x) ? 'rasgo' : '');
    return (
      <button
        key={x.id} type="button" className={`cj-ic ${o.clase ?? ''} ${fuente ? `fuente ${fuente}` : ''} ${coincide(x) ? '' : 'apagado'}`} style={{ '--t': est.c } as CSSProperties} aria-label={`${x.nombre}: ${ajena ? 'leer' : o.accion}`}
        onClick={(e) => { ocultar(); if (ajena) setLeyendo(x); else o.onClick(e); }}
        onContextMenu={(e) => { if (o.conMenu === false) return; e.preventDefault(); ocultar(); menu(e, menuDe(e, x)); }}
        onMouseEnter={(e) => mostrar(e.currentTarget, x, pista)} onMouseLeave={ocultar} onFocus={(e) => mostrar(e.currentTarget, x, pista)} onBlur={ocultar}
      >
        <IconoRasgo h={x} tam={x.iconoUrl ? undefined : 26} />
        {o.numeral && <i>{o.numeral}</i>}
        {o.cuenta && <b>{o.cuenta}</b>}
      </button>
    );
  };

  const sinEspacio = (x: HabilidadPj) => !!x.conjuro && !opcionesDe(p, x, extra, hoja.edicion).length;
  /** Los lanzamientos gratis que le quedan (Hunter's Mark, el conjuro de un objeto…), para el número del icono. */
  const gratis = (x: HabilidadPj) => ((x.usosGratis || x.conjuro?.innato) && x.usosMax != null ? String(x.usos ?? x.usosMax) : lanzamientosPagados(p, x)?.toString());
  const gastar = (nivelGasto: number, lleno: boolean) => { const m = gastarEspacio(p.id, nivelGasto, lleno ? 1 : -1); if (m) avisar(m, true); };

  /** Los espacios de un nivel, a la derecha de su fila del libro: clic en un cuadradito para gastarlo o recuperarlo. */
  const casillas = (nivel: number) => {
    const e = espacios.find((x) => x.nivel === nivel);
    const pc = pacto?.nivel === nivel ? pacto : null;
    if (!e && !pc) return <span className="cj-sin-espacios" title={`Sin espacios de nivel ${nivel}`}>—</span>;
    return (
      <>
        {e && <CasillaEspacios nivel={nivel} max={e.max} usados={e.usados} extra={e.extra} creados={e.creados} nombre={`Nivel ${nivel}`} onPip={ajena ? undefined : (lleno) => gastar(nivel, lleno)} />}
        {pc && <CasillaEspacios nivel={nivel} max={pc.max} usados={pc.usados} tono="pacto" nombre={`Magia del pacto, nivel ${nivel}`} onPip={ajena ? undefined : (lleno) => gastar(0, lleno)} />}
      </>
    );
  };
  const pistaDe = (x: HabilidadPj) => `${textoFuente(x) ? `${textoFuente(x)} · ` : ''}${PISTA_LANZAR}`;

  return (
    <div className="cj">
      <header className="cj-barra">
        <div className="cj-emblema">
          <EmblemasClases p={p} />
          <span>Nv {nivelPj}</span>
        </div>
        <div className="cj-datos">
          <span className="cj-dato ancho" title="Clases de este personaje">{p.clases.map((c) => c.clase).join(' · ') || 'Sin clase'}</span>
          {limite != null && (
            <span className={`cj-dato ${preparados.length > limite ? 'pasado' : ''}`} title={preparados.length > limite ? `Tiene más preparados de los que permiten las reglas de ${hoja.edicion}` : `Conjuros preparados según las reglas de ${hoja.edicion}`}>
              <Icono d={ICONOS.book} size={15} />{preparados.length}<small>/{limite}</small>
            </span>
          )}
          <span className="cj-dato" title={lanza.length ? `Característica de lanzamiento: ${deClases((x) => nombreCar(x.car))}` : 'No lanza conjuros'}><IconoLinea d={LINEA.estrella} size={14} />{lanza.map((x) => x.car.toUpperCase()).join('/') || '—'}</span>
          <span className="cj-dato" title={`CD de salvación de conjuros${varias ? `: ${deClases((x) => x.cd.total)}` : ''}`}><IconoLinea d={LINEA.escudo} size={15} />{lanza.map((x) => x.cd.total).join('/') || '—'}</span>
          <span className="cj-dato" title={`Bonificador de ataque de conjuros${varias ? `: ${deClases((x) => conSigno(x.ataque.total))}` : ''}`}><Icono d={DADOS.d20} size={15} />{lanza.map((x) => conSigno(x.ataque.total)).join('/') || '—'}</span>
          <button type="button" className={`cj-lupa ${buscando ? 'on' : ''}`} aria-pressed={buscando} aria-label="Buscar conjuro" title="Buscar conjuro" onClick={() => { setBuscando((x) => !x); setQ(''); }}>
            <Icono d={UI.lupa} size={15} />
          </button>
        </div>
      </header>
      {buscando && (
        <label className="cj-buscar">
          <Icono d={UI.lupa} size={14} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, escuela o texto: apaga lo que no coincide" aria-label="Buscar conjuro" />
        </label>
      )}

      {/* Solo los trucos: las acciones de clase viven en la pestaña de rasgos */}
      <section className="cj-uso" aria-label="Trucos">
        <div>
          <h4>Trucos</h4>
          <div className="cj-iconos">
            {trucos.map((x) => icono(x, { cuenta: gratis(x), pista: pistaDe(x), accion: 'lanzar', onClick: (e) => lanzarDesde(e, x) }))}
            {!trucos.length && <span className="cj-nada">Sin trucos</span>}
          </div>
        </div>
      </section>

      {limite != null && (
        <section className="cj-preparados" aria-label="Conjuros preparados">
          <h4>Preparados{fijos.length > 0 && <small className="cj-leyenda">Borde de color: siempre preparados por tu clase o subclase (oro) o por un objeto (ámbar); no ocupan sitio</small>}</h4>
          <div className="cj-estante">
            <Icono d={ICONOS.book} size={22} className="cj-estante-ic" />
            {[...fijos, ...preparados].map((x) => icono(x, { clase: sinEspacio(x) ? 'sin' : '', numeral: ROMANO[nivelDeConjuro(x)], cuenta: gratis(x), pista: pistaDe(x), accion: 'lanzar', onClick: (e) => lanzarDesde(e, x) }))}
            {Array.from({ length: Math.max(0, limite - preparados.length) }, (_, i) => <span key={i} className="cj-hueco" aria-hidden="true" />)}
          </div>
        </section>
      )}

      <section className="cj-libro" aria-label="Conjuros aprendidos y espacios de conjuro">
        <header>
          <h4>{limite != null ? 'Aprendidos' : 'Conocidos'}<small>{deNivel.length}</small></h4>
          <span>{ajena ? 'Clic para leerlos' : limite != null ? 'Clic para preparar o quitar' : 'Clic para lanzar'}</span>
          {!ajena && <div>
            <button type="button" className="hab-mini cj-elegir" title="El catálogo del creador, filtrado por sus clases, subclase y nivel de ahora" onClick={() => setEligiendo(true)}><Icono d={ICONOS.book} size={13} />Elegir conjuros disponibles</button>
            {usa(estado, 'compendio') && <button type="button" className="hab-mini" onClick={onCompendio}><Icono d={UI.lupa} size={12} />Del compendio</button>}
            <button type="button" className="hab-mini on" onClick={() => setEditando('nuevo')}><Icono d={UI.mas} size={12} />Crear conjuro</button>
          </div>}
        </header>
        {filas.length > 0 ? (
          <div className="cj-filas">
            {filas.map((n) => (
              <div className="cj-fila" key={n}>
                <span className="cj-nivel" aria-label={`Nivel ${n}`}>{ROMANO[n]}</span>
                <div className="cj-iconos">
                  {deNivel.filter((x) => nivelDeConjuro(x) === n).map((x) => (limite != null && !siempre(x)
                    ? icono(x, {
                      clase: x.preparado ? 'prep' : '', pista: `${x.preparado ? 'Clic: quitar de preparados' : 'Clic: preparar'} · Clic derecho: leer completo y más opciones`,
                      accion: x.preparado ? 'quitar de preparados' : 'preparar', onClick: () => prepararConjuro(p.id, x.id, !x.preparado),
                    })
                    : icono(x, { clase: sinEspacio(x) ? 'sin' : 'prep', cuenta: gratis(x), pista: pistaDe(x), accion: 'lanzar', onClick: (e) => lanzarDesde(e, x) })))}
                </div>
                <div className="cj-espacios" aria-label={`Espacios de nivel ${n}`}>{casillas(n)}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="cj-vacio">Aún no hay conjuros.{!ajena && ' Búscalos en el compendio o crea uno a mano; los espacios de conjuro salen de la clase y se ajustan en la ficha del personaje.'}</p>
        )}
      </section>

      {ayuda && <VentanaAyuda a={ayuda} bonos={bonosDeHoja(hoja, ayuda.h)} nivelPj={nivelPj} />}
      <Suspense fallback={null}>{lanzando && <DialogoLanzar p={p} h={lanzando} onCerrar={() => setLanzando(null)} />}</Suspense>
      {eligiendo && <Capa><Suspense fallback={null}><ElegirConjurosFicha p={p} h={hoja} onCerrar={() => setEligiendo(false)} onAviso={avisar} /></Suspense></Capa>}
      {leyendo && <DialogoLeerConjuro h={leyendo} bonos={bonosDeHoja(hoja, leyendo)} nivelPj={nivelPj} onCerrar={() => setLeyendo(null)} />}
      {editando && <EditorConjuro p={p} h={editando === 'nuevo' ? undefined : editando} onHecho={() => setEditando(null)} />}
    </div>
  );
}
