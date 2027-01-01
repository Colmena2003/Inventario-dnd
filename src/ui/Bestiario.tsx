// Los dos bestiarios (bestiario.ts, «Los dos bestiarios»), con la misma pantalla:
//   · el de la party, en el cofre: las criaturas con las que se ha cruzado, apuntadas por los jugadores;
//   · el del Máster, en la Mesa: sus criaturas con todos los datos, que la party no ve. Desde ahí las pasa al de la
//     party con lo que ya se sabe de ellas (ExportarCriatura).
// Cartas con lo esencial, ficha completa al pulsar y un formulario donde solo el nombre es obligatorio: lo que no se sabe
// sale como «sin descubrir».

import { Suspense, useRef, useState, type ReactNode } from 'react';
import {
  ACTITUDES, conocido, copiaEnParty, criaturaVacia, datosParaParty, deLibro, fichaDeBotin, habilidadOculta, libroDe,
  PARTES_CRIATURA, pxPorDesafio, TIPOS_HABILIDAD, valorDesafio, type Libro, type ParteCriatura,
} from '../domain/bestiario';
import { CARACTERISTICAS } from '../domain/catalogo';
import { espacioDe, tamanoDe, textoEspacio } from '../domain/distancias';
import { criaturaPara } from '../domain/acceso';
import { puedeVerOculto } from '../domain/contenedores';
import { cumpleEdicion, edicionDe, type FiltroEdicion } from '../domain/ediciones';
import { CLASE_RAREZA, conSigno, modificador } from '../domain/reglas';
import type { Actitud, BotinCriatura, Caracteristica, Criatura } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useDetalle } from './detalleCtx';
import { useEscape } from './Dialogos';
import { useCerrarSinPerder } from './preguntar';
import { CampoEdicion, SelectorEdicion } from './Edicion';
import { Campo, Numero, Seccion } from './camposEditor';
import { UI } from './iconos';
import { JUEGO } from './iconosJuego';
import { CosteConIcono } from './IconoAccion';
import { Esquinas, Icono, IconoObjeto, ImagenObjeto, PantallaVacia } from './piezas';
import { criaturaDePersonaje, personajeDelCreador } from '../domain/pnj';
import type { DestinoCreador } from './creador/Creador';
import { EditorHabilidadesCriatura, TiradasCriatura } from './HabilidadCriatura';
import { CampoLista } from './CampoLista';
import { TallerCriatura } from './criatura/TallerCriatura';
import { Imagen, ImagenRetrato, RetratoFicha } from './Imagen';
import { ventanaDiferida } from './pantallaDiferida';
import { norm, sinAcentos } from '../domain/texto';
import { sobreLoDeAhora } from '../domain/loCambiado';
import { useAbrirImagen } from './archivoImagen';

// El creador de personajes solo se carga al pulsar «Con el asistente»
const Creador = ventanaDiferida('el creador', () => import('./creador/Creador').then((m) => m.Creador));

type Datos = Omit<Criatura, 'id' | 'creada' | 'actualizada'>;
type Orden = 'recientes' | 'nombre' | 'desafio' | 'encuentros';

const claseActitud = (a: Actitud) => a.replace(' ', '-');
const ICONO_ACTITUD: Record<Actitud, string> = { agresiva: UI.garra, 'no agresiva': JUEGO.mano, desconocida: JUEGO.desconocida };
const textoActitud = (a: Actitud) => ACTITUDES.find((x) => x.id === a)!.texto;
const subtitulo = (c: Datos) => [c.espacio?.trim() ? `${c.tamano ?? 'Espacio'} (${c.espacio.trim()}${/\d$/.test(c.espacio.trim()) ? ' pies' : ''})` : c.tamano, c.tipo, c.alineamiento].filter(Boolean).join(' · ') || 'Tipo y tamaño sin descubrir';

/** Lo que dice cada libro arriba y cuando está vacío. */
const TEXTO_LIBRO: Record<Libro, { titulo: string; lema: string; vacio: string; nueva: string }> = {
  party: {
    titulo: 'Bestiario de la party', lema: 'lo que no se sabe queda sin descubrir',
    vacio: 'Apuntad la primera criatura con la que os habéis cruzado: basta con el nombre.', nueva: 'Apuntar criatura',
  },
  dm: {
    titulo: 'Bestiario del Máster', lema: 'la party no las ve: pásale lo que vaya descubriendo',
    vacio: 'Apunta aquí tus criaturas con todos sus datos. La party no las ve hasta que se las pases a su bestiario.', nueva: 'Nueva criatura',
  },
};

/** `abrir`: la criatura que se abre al entrar (desde el tablero de investigación). */
export function Bestiario({ busqueda, libro, abrir }: { busqueda: string; libro: Libro; abrir?: string }) {
  const { estado, rol, guardarCriatura, publicarImagen } = useCofre();
  const avisar = useAvisar();
  const [asistente, setAsistente] = useState(false);
  // Un espectador no ve los botones que se le iban a negar (como en Marco.tsx)
  const mira = rol?.tipo === 'espectador';
  // Enemigo hecho con el creador de personajes (domain/pnj.ts): la misma ficha que un PNJ, pero como criatura
  const enemigo: DestinoCreador = {
    titulo: 'Nuevo enemigo', accion: 'Añadir a mi bestiario',
    guardar: async (b, cat) => {
      const { personaje, equipo } = personajeDelCreador(estado, b, cat, crypto.randomUUID());
      const c = criaturaDePersonaje(estado, personaje, equipo);
      const imagenUrl = c.imagenUrl ? await publicarImagen(c.imagenUrl) : undefined;
      const tokenUrl = c.tokenUrl ? await publicarImagen(c.tokenUrl) : undefined;
      const r = guardarCriatura({ ...c, imagenUrl, tokenUrl });
      if (!r.ok) throw new Error(r.motivo);
      avisar(`${c.nombre} añadido al bestiario del Máster`);
      setVer(r.id);
    },
  };
  const esDm = rol?.tipo === 'dm';
  const [filtro, setFiltro] = useState<Actitud | null>(null);
  const [orden, setOrden] = useState<Orden>('recientes');
  const [ver, setVer] = useState<string | null>(abrir ?? null);
  const [editar, setEditar] = useState<{ id?: string } | null>(null);
  // La que se acaba de crear en el taller (que sigue abierto, guardando solo): al cerrarlo, se ve su ficha
  const creada = useRef<string | undefined>(undefined);
  // Propone la edición de la partida; las criaturas sin edición salen siempre
  const [ed, setEd] = useState<FiltroEdicion>(() => edicionDe(estado));

  // Cada uno ve lo que el DM deja ver de cada criatura (acceso.ts): con tablas ya lo filtra el servidor; sin él, aquí
  const todas = (estado.bestiario ?? []).filter((c) => libroDe(c) === libro).map((c) => criaturaPara(c, esDm)).filter((c): c is Criatura => !!c);
  const txt = TEXTO_LIBRO[libro];
  const q = norm(busqueda);
  const visibles = todas
    .filter((c) => !filtro || c.actitud === filtro)
    .filter((c) => cumpleEdicion(c.edicion, ed))
    .filter((c) => !q || sinAcentos(c.nombre).includes(q))
    .sort(orden === 'nombre' ? (a, b) => a.nombre.localeCompare(b.nombre, 'es')
      : orden === 'desafio' ? (a, b) => valorDesafio(b.desafio) - valorDesafio(a.desafio)
      : orden === 'encuentros' ? (a, b) => (b.encuentros ?? 0) - (a.encuentros ?? 0)
      : (a, b) => b.actualizada - a.actualizada);
  const cuenta = (a: Actitud) => todas.filter((c) => c.actitud === a).length;
  const viendo = todas.find((c) => c.id === ver);

  return (
    <main className="bestiario">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={UI.calavera} />
          <div>
            <h1>{txt.titulo}</h1>
            <span>{todas.length > 0 && `${todas.length === 1 ? '1 criatura' : `${todas.length} criaturas`} · ${cuenta('agresiva') === 1 ? '1 agresiva' : `${cuenta('agresiva')} agresivas`} · ${cuenta('no agresiva') === 1 ? '1 no agresiva' : `${cuenta('no agresiva')} no agresivas`} · `}{txt.lema}</span>
          </div>
        </div>
        <div className="bib-filtros">
          <div className="filtros" role="group" aria-label="Actitud">
            <button type="button" className={`chip ${!filtro ? 'on' : ''}`} aria-pressed={!filtro} onClick={() => setFiltro(null)}>Todas</button>
            {ACTITUDES.map((a) => <button key={a.id} type="button" className={`chip ${filtro === a.id ? 'on' : ''}`} aria-pressed={filtro === a.id} onClick={() => setFiltro(a.id)}>{a.texto}</button>)}
          </div>
          <label className="orden">
            Ordenar
            <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
              <option value="recientes">Más recientes</option>
              <option value="nombre">Nombre</option>
              <option value="desafio">Desafío</option>
              <option value="encuentros">Encuentros</option>
            </select>
          </label>
          <SelectorEdicion valor={ed} onCambio={setEd} todas />
          {libro === 'dm' && (
            <button type="button" className="btn sec cr-nueva" title="Un enemigo que es una persona y no una bestia: hazlo como un personaje y se apunta aquí con su ficha calculada" onClick={() => setAsistente(true)}>
              <Icono d={UI.persona} />Con el asistente
            </button>
          )}
          {!mira && <button type="button" className="btn pri cr-nueva" onClick={() => setEditar({})}><Icono d={UI.mas} />{txt.nueva}</button>}
        </div>
      </header>

      {todas.length === 0 ? (
        <PantallaVacia icono={UI.calavera} titulo="Aún no hay criaturas" accion={!mira && { texto: libro === 'dm' ? 'Crear la primera' : 'Apuntar la primera', hacer: () => setEditar({}) }}>{txt.vacio}</PantallaVacia>
      ) : visibles.length === 0 ? (
        <div className="bib-vacia">
          <h2>Ninguna coincide</h2>
          <p>Prueba con otro filtro o busca otro nombre.</p>
        </div>
      ) : (
        <ul className="cr-rejilla" aria-label="Criaturas">
          {visibles.map((c) => <li key={c.id}><Carta c={c} onAbrir={() => setVer(c.id)} /></li>)}
        </ul>
      )}

      {viendo && !editar && <FichaCriatura c={viendo} libro={libro} onCerrar={() => setVer(null)} onEditar={() => setEditar({ id: viendo.id })} />}
      {editar && libro === 'dm' && (
        <TallerCriatura
          key={editar.id ?? 'nueva'} criaturaId={editar.id}
          onCreada={(id) => { creada.current = id; }}
          onCerrar={() => { const id = editar.id ?? creada.current; creada.current = undefined; setEditar(null); if (id) setVer(id); }}
          onEliminada={() => { setEditar(null); setVer(null); }}
        />
      )}
      {editar && libro !== 'dm' && (
        <EditorCriatura
          key={editar.id ?? 'nueva'} inicial={todas.find((c) => c.id === editar.id)} libro={libro}
          onCerrar={() => setEditar(null)}
          onGuardada={(id) => { setEditar(null); setVer(id); }}
          onEliminada={() => { setEditar(null); setVer(null); }}
        />
      )}
      {asistente && (
        <Capa><Suspense fallback={null}>
          <Creador destino={enemigo} onCerrar={() => setAsistente(false)} onAviso={avisar} />
        </Suspense></Capa>
      )}
    </main>
  );
}

function Carta({ c, onAbrir }: { c: Criatura; onAbrir: () => void }) {
  const { estado } = useCofre();
  const sabido = Math.round(conocido(c) * 100);
  return (
    <button type="button" className={`cr-carta ${claseActitud(c.actitud)}`} onClick={onAbrir}>
      <span className="cr-arte">
        <ImagenRetrato de={c} siFalla={<Icono d={UI.calavera} />} />
        <span className="cr-actitud"><Icono d={ICONO_ACTITUD[c.actitud]} size={13} />{textoActitud(c.actitud)}</span>
        {c.desafio && <span className="cr-vd">VD {c.desafio}</span>}
      </span>
      <span className="cr-nombre" title={c.nombre}>{c.nombre}</span>
      <span className="cr-sub">{subtitulo(c)}</span>
      <span className="cr-mini">
        <span><Icono d={UI.escudoCa} size={14} />CA <b>{c.ca ?? '?'}</b></span>
        <span><Icono d={UI.corazon} size={14} />PV <b>{c.pv ?? '?'}</b></span>
        <span>{c.encuentros ?? 0} enc. · {c.derrotadas ?? 0} abat.</span>
      </span>
      <span className="cr-botin-mini">
        {c.botin.map((b, i) => {
          const f = fichaDeBotin(estado, b);
          return f
            ? <span key={i} className={`slot has ${CLASE_RAREZA[f.rareza]}`} title={f.nombre}><ImagenObjeto o={f} /></span>
            : <span key={i} className="slot has r-c" title={b.nombre}><IconoObjeto icono="bag" /></span>;
        })}
      </span>
      <span className="cr-sabido"><span><span style={{ width: `${sabido}%` }} /></span>{sabido} % conocido</span>
    </button>
  );
}

// ── Ficha ──────────────────────────────────────────────────────────

const DETALLES: [keyof Criatura, string][] = [
  ['salvaciones', 'Tiradas de salvación'], ['pericias', 'Pericias'], ['resistencias', 'Resistencias'], ['inmunidades', 'Inmunidades'],
  ['vulnerabilidades', 'Vulnerabilidades'], ['sentidos', 'Sentidos'], ['idiomas', 'Idiomas'],
];

function FichaCriatura({ c, libro, onCerrar, onEditar }: { c: Criatura; libro: Libro; onCerrar: () => void; onEditar: () => void }) {
  const { estado, rol, registrarEncuentro, guardarCriatura } = useCofre();
  const abrirImagen = useAbrirImagen();
  const [exportar, setExportar] = useState(false);
  const esDm = rol?.tipo === 'dm';
  const mira = rol?.tipo === 'espectador';
  const detalle = useDetalle();
  const avisar = useAvisar();
  const fichero = useRef<HTMLInputElement>(null);
  useEscape(onCerrar);

  // Lo que cambie de la criatura mientras sube la imagen no se pisa
  const viva = useRef(c);
  viva.current = c;
  const imagen = async (f: File | undefined) => {
    if (!f) return;
    const url = await abrirImagen(f);
    if (!url) return;
    const r = guardarCriatura({ ...viva.current, imagenUrl: url }, c.id);
    if (!r.ok) avisar(r.motivo, true);
  };
  const px = c.px ?? pxPorDesafio(c.desafio);
  const sabidos = DETALLES.filter(([k]) => c[k]);
  const ocultos = DETALLES.filter(([k]) => !c[k]).map(([, t]) => t.toLowerCase());
  const dato = (titulo: string, icono: string | null, valor: ReactNode, extra?: string, texto = false) => (
    <div className={`cr-dato ${valor === undefined || valor === '' ? 'oculto' : ''} ${texto ? 'texto' : ''}`}>
      <span>{icono && <Icono d={icono} size={13} />}{titulo}</span>
      <b>{valor === undefined || valor === '' ? '?' : valor}</b>
      {extra && <small>{extra}</small>}
    </div>
  );

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="cr-t" className={`panel dialogo cr ${claseActitud(c.actitud)}`}>
        <Esquinas />
        <button type="button" className="ibtn vo-cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        <div className="cr-izq">
          <RetratoFicha de={c} alt={c.nombre} siFalla={
            <button type="button" className="cr-imagen-subir" onClick={() => fichero.current?.click()}>
              <Icono d={UI.calavera} />
              <span>Sube una imagen de la criatura</span>
            </button>
          } />
          {!mira && <div className="vo-imagen-acc">
            <button type="button" className="pbtn" onClick={() => fichero.current?.click()}><Icono d={UI.camara} />{c.imagenUrl ? 'Cambiar imagen' : 'Subir imagen'}</button>
            {c.imagenUrl && <button type="button" className="pbtn" onClick={() => guardarCriatura({ ...c, imagenUrl: undefined }, c.id)}><Icono d={UI.papelera} />Quitar</button>}
            <input ref={fichero} type="file" accept="image/*" hidden onChange={(e) => { void imagen(e.target.files?.[0]); e.target.value = ''; }} />
          </div>}
          <div className="cr-encuentros">
            <div><b>{c.encuentros ?? 0}</b>encuentros</div>
            <div><b>{c.derrotadas ?? 0}</b>abatidas</div>
            {!mira && <button type="button" className="pbtn" title="Os la habéis vuelto a encontrar" onClick={() => { registrarEncuentro(c.id, false); avisar(`${c.nombre}: un encuentro más`); }}><Icono d={UI.mas} />Encuentro</button>}
            {!mira && <button type="button" className="pbtn" title="Encuentro en el que la habéis abatido" onClick={() => { registrarEncuentro(c.id, true); avisar(`${c.nombre}: abatida`); }}><Icono d={UI.calavera} />Abatida</button>}
          </div>
        </div>

        <div className="cr-dcha">
          <header className="cr-ficha-cab">
            <h2 id="cr-t">{c.nombre}</h2>
            <span className="cr-ficha-sub">
              <span className="cr-actitud grande"><Icono d={ICONO_ACTITUD[c.actitud]} size={15} />{textoActitud(c.actitud)}</span>
              {subtitulo(c)}
            </span>
          </header>
          <div className="cr-cuerpo">
            <div className="cr-combate">
              {dato('Clase de armadura', UI.escudoCa, c.ca, c.caNota)}
              {dato('Puntos de golpe', UI.corazon, c.pv, c.pvDados)}
              {dato('Velocidad', null, c.velocidad, undefined, true)}
              {dato('Desafío', null, c.desafio, px !== undefined ? `${px} PX` : undefined)}
            </div>
            <div className="cr-cars">
              {CARACTERISTICAS.map(([k, a]) => {
                const v = c.caracteristicas?.[k];
                return (
                  <div key={k} className={v === undefined ? 'oculto' : ''}>
                    <span>{a}</span><b>{v ?? '?'}</b><span>{v === undefined ? '—' : conSigno(modificador(v))}</span>
                  </div>
                );
              })}
            </div>
            {sabidos.length > 0 && <dl className="cr-detalles">{sabidos.map(([k, t]) => <div key={k}><dt>{t}</dt><dd>{c[k] as string}</dd></div>)}</dl>}
            {ocultos.length > 0 && <p className="cr-ocultos">Sin descubrir: {ocultos.join(', ')}.</p>}
            {TIPOS_HABILIDAD.map((t) => {
              const habs = c.habilidades.filter((h) => h.tipo === t.id);
              if (!habs.length) return null;
              return (
                <section key={t.id} className="cr-secciones">
                  <h3 className="est-sec"><CosteConIcono coste={t.uno} texto={t.texto} /></h3>
                  {habs.map((h) => (habilidadOculta(h) ? (
                    <div key={h.id} className="cr-hab hueco">
                      <span className="cr-interrogante">?</span>
                      <div><b>{t.uno} sin descubrir</b><p>Sabéis que tiene algo más, pero aún no lo ha usado.</p></div>
                    </div>
                  ) : (
                    <div key={h.id} className="cr-hab">
                      <div>
                        <b>{h.nombre || `${t.uno} sin nombre`}.</b>{h.detalle && <span className="cr-hab-det"> <CosteConIcono coste={h.detalle} /></span>}
                        {h.descripcion && <p>{h.descripcion}</p>}
                        {esDm && <TiradasCriatura h={h} />}
                      </div>
                    </div>
                  )))}
                </section>
              );
            })}
            <section className="cr-botin">
              <h3 className="est-sec">Botín</h3>
              {c.botin.length === 0 ? <p className="cr-ocultos">Aún no se sabe qué deja.</p> : (
                <ul>
                  {c.botin.map((b, i) => {
                    const f = fichaDeBotin(estado, b);
                    const contenido = (
                      <>
                        <span className={`slot has ${f ? CLASE_RAREZA[f.rareza] : 'r-c'}`}>
                          <ImagenObjeto o={f} />
                          {b.cantidad && <span className="qty">{b.cantidad}</span>}
                        </span>
                        <span className="cr-botin-txt">
                          <b className={f ? CLASE_RAREZA[f.rareza] : ''}>{f?.nombre ?? b.nombre}</b>
                          <span>{[f ? f.rareza : 'No está en la biblioteca', b.nota].filter(Boolean).join(' · ')}</span>
                        </span>
                      </>
                    );
                    return (
                      <li key={i}>
                        {f ? <button type="button" className="cr-botin-item" onClick={() => detalle.verFicha(f)}>{contenido}</button> : <div className="cr-botin-item">{contenido}</div>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            {(c.lugar || c.notas) && (
              <section className="cr-notas">
                <h3 className="est-sec">{libro === 'dm' ? 'Notas' : 'Notas de la party'}</h3>
                {c.lugar && <p><b>Dónde:</b> {c.lugar}</p>}
                {c.notas && <p>{c.notas}</p>}
              </section>
            )}
            {esDm && libro === 'dm' && c.notasDm && (
              <section className="cr-notas">
                <h3 className="est-sec">Notas del DM</h3>
                <p>{c.notasDm}</p>
              </section>
            )}
          </div>
          <footer className="vo-pie">
            <span className="vo-dueno">
              {c.creadaPor ? <>Apuntada por <b>{c.creadaPor}</b></> : null}
              {libro === 'party' && c.origen && <>{c.creadaPor ? ' · ' : ''}Pasada por el Máster</>}
              {libro === 'dm' && copiaEnParty(estado.bestiario, c.id) && <>{c.creadaPor ? ' · ' : ''}Ya está en el bestiario de la party</>}
            </span>
            {esDm && libro === 'dm' && (
              <button type="button" className="btn sec" onClick={() => setExportar(true)} title="La party verá lo que elijas en su bestiario">
                <Icono d={UI.flecha} size={16} style={{ transform: 'rotate(-90deg)' }} />{copiaEnParty(estado.bestiario, c.id) ? 'Actualizar en la party' : 'Pasar a la party'}
              </button>
            )}
            {!mira && (esDm || (c.acceso ?? 'observador') === 'observador') && <button type="button" className="btn pri" onClick={onEditar}><Icono d={UI.lapiz} size={16} /> Editar</button>}
          </footer>
        </div>
      </section>
      {exportar && <ExportarCriatura c={c} onCerrar={() => setExportar(false)} />}
    </Capa>
  );
}

/** El Máster pasa una criatura suya al bestiario de la party, con las partes que la party ya conoce. */
function ExportarCriatura({ c, onCerrar }: { c: Criatura; onCerrar: () => void }) {
  const { estado, guardarCriatura } = useCofre();
  const avisar = useAvisar();
  const antes = copiaEnParty(estado.bestiario, c.id);
  const [partes, setPartes] = useState<ParteCriatura[]>([]);
  useEscape(onCerrar);
  const alternar = (p: ParteCriatura) => setPartes((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]));
  const pasar = () => {
    const r = guardarCriatura(datosParaParty(c, partes, antes), antes?.id);
    if (!r.ok) { avisar(r.motivo, true); return; }
    avisar(antes ? `${c.nombre}: actualizada en el bestiario de la party` : `${c.nombre} ya está en el bestiario de la party`);
    onCerrar();
  };
  return (
    <Capa>
      <div className="velo cr-exportar-velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="crx-t" className="panel dialogo cr-exportar">
        <Esquinas />
        <header>
          <h2 id="crx-t">{antes ? 'Actualizar' : 'Pasar'} {c.nombre} a la party</h2>
          <p>
            {antes
              ? 'Ya está en su bestiario: se ponen al día las partes que marques. Lo que haya apuntado la party (dónde la vio, sus notas, los encuentros) se queda.'
              : 'Aparecerá en el bestiario de la party con su nombre, imagen, tipo, tamaño y actitud. Marca lo que además ya sepan.'}
          </p>
        </header>
        <ul className="cr-partes">
          {PARTES_CRIATURA.map((p) => (
            <li key={p.id}>
              <label>
                <input type="checkbox" checked={partes.includes(p.id)} onChange={() => alternar(p.id)} />
                <span><b>{p.texto}</b><small>{p.detalle}</small></span>
              </label>
            </li>
          ))}
        </ul>
        <footer className="cr-exportar-pie">
          <span>Tus notas de DM no pasan nunca.</span>
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" onClick={pasar}>{antes ? 'Actualizar' : 'Pasar a la party'}</button>
        </footer>
      </section>
    </Capa>
  );
}

// ── Formulario ─────────────────────────────────────────────────────

function EditorCriatura({ inicial, libro, onCerrar, onGuardada, onEliminada }: {
  inicial?: Criatura; libro: Libro; onCerrar: () => void; onGuardada: (id: string) => void; onEliminada: () => void;
}) {
  const { estado, actor, rol, guardarCriatura, eliminarCriatura } = useCofre();
  const abrirImagen = useAbrirImagen();
  const avisar = useAvisar();
  const [alAbrir] = useState<Datos>(() => (inicial ? structuredClone(inicial) : criaturaVacia()));
  const [c, setC] = useState<Datos>(alAbrir);
  const [error, setError] = useState<string | null>(null);
  const [borrar, setBorrar] = useState(false);
  const fichero = useRef<HTMLInputElement>(null);
  // Escape, la cruz y el velo no pierden lo escrito sin preguntar (.claude/rules/interfaz.md); Cancelar sí descarta
  const cerrar = useCerrarSinPerder(c, onCerrar);
  useEscape(cerrar);
  const cambiar = (x: Partial<Datos>) => { setError(null); setC((v) => ({ ...v, ...x })); };
  const texto = (k: keyof Datos, label: string, ancho: number, placeholder = 'Sin descubrir') => (
    <Campo label={label} ancho={ancho}><input value={(c[k] as string | undefined) ?? ''} placeholder={placeholder} onChange={(e) => cambiar({ [k]: e.target.value } as Partial<Datos>)} /></Campo>
  );
  const numero = (k: 'ca' | 'pv' | 'px' | 'encuentros' | 'derrotadas', label: string, ancho = 1, placeholder = '?') => (
    <Campo label={label} ancho={ancho}><Numero valor={c[k]} min={0} vacio={placeholder} onCambio={(n) => cambiar({ [k]: n } as Partial<Datos>)} /></Campo>
  );
  const fijarBotin = (i: number, b: Partial<BotinCriatura>) => cambiar({ botin: c.botin.map((x, j) => (j === i ? { ...x, ...b } : x)) });
  const fichas = (estado.biblioteca ?? []).filter((f) => puedeVerOculto(estado, actor, f.ocultaPara ?? f.soloPara));

  const guardar = () => {
    // Cada libro guarda lo suyo: las del Máster, ocultas a la party; las de la party, a la vista
    const ahora = inicial && (estado.bestiario ?? []).find((x) => x.id === inicial.id);
    const r = guardarCriatura(deLibro(ahora ? sobreLoDeAhora<Datos>(alAbrir, ahora, c) : c, libro), inicial?.id);
    if (!r.ok) { setError(r.motivo); return; }
    avisar(inicial ? `${c.nombre.trim()}: cambios guardados` : `${c.nombre.trim()} añadida al ${libro === 'dm' ? 'bestiario del Máster' : 'bestiario de la party'}`);
    onGuardada(r.id);
  };

  return (
    <Capa>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="crf-t" className="panel editor editor-criatura">
        <Esquinas />
        <header className="ed-cab">
          <h2 id="crf-t">{inicial ? `Editar ${inicial.nombre}` : 'Nueva criatura'}</h2>
          <span className="ed-paso">Solo el nombre es obligatorio · lo que dejéis vacío saldrá como «sin descubrir»</span>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
        </header>
        <div className="ed-cuerpo">
          <form className="ed-form" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
            <Seccion titulo="Quién es">
              {texto('nombre', 'Nombre', 4, 'Huargo, Bicho del pantano…')}
              {texto('tipo', 'Tipo', 2, 'Bestia, No muerto…')}
              {texto('tamano', 'Tamaño', 2, 'Mediano, Grande…')}
              <Campo label="Espacio (pies)" ancho={2} ayuda="Solo si no es el de su tamaño: la Tarasca ocupa 30 (6×6 casillas); un barco, 20 × 60">
                <input value={c.espacio ?? ''} placeholder={`${textoEspacio(espacioDe(tamanoDe(c.tamano)))} (por su tamaño)`} onChange={(e) => cambiar({ espacio: e.target.value })} />
              </Campo>
              <CampoEdicion valor={c.edicion} onCambio={(v) => cambiar({ edicion: v })} />
              <div className="campo" style={{ gridColumn: 'span 8' }}>
                <span className="k">Actitud</span>
                <div className="chips" role="radiogroup">
                  {ACTITUDES.map((a) => <button key={a.id} type="button" role="radio" aria-checked={c.actitud === a.id} className={`chip ${c.actitud === a.id ? 'on' : ''}`} onClick={() => cambiar({ actitud: a.id })}>{a.texto}</button>)}
                </div>
              </div>
            </Seccion>
            <Seccion titulo="Combate">
              {numero('ca', 'CA')}
              {texto('caNota', 'De qué', 2, 'armadura natural')}
              {numero('pv', 'PV')}
              {texto('pvDados', 'Dados de golpe', 2, '4d10+4')}
              {texto('velocidad', 'Velocidad', 2, '30 pies, nadar 20 pies')}
              {texto('desafio', 'Valor de desafío', 2, '1/2, 3…')}
              {numero('px', 'PX', 2, pxPorDesafio(c.desafio) !== undefined ? `${pxPorDesafio(c.desafio)} (por el VD)` : '?')}
              {texto('alineamiento', 'Alineamiento', 4)}
            </Seccion>
            <Seccion titulo="Características">
              <div className="cars-pj" style={{ gridColumn: 'span 8' }}>
                {CARACTERISTICAS.map(([k, a]) => (
                  <label key={k} className="car-pj">
                    <span className="k">{a}</span>
                    <Numero valor={c.caracteristicas?.[k]} min={1} max={30} vacio="?" onCambio={(n) => cambiar({ caracteristicas: { ...c.caracteristicas, [k]: n } as Partial<Record<Caracteristica, number>> })} />
                    <span className="car-mod">{c.caracteristicas?.[k] !== undefined ? conSigno(modificador(c.caracteristicas[k]!)) : '—'}</span>
                  </label>
                ))}
              </div>
            </Seccion>
            <Seccion titulo="Defensas y sentidos">
              {texto('salvaciones', 'Tiradas de salvación', 4, 'DES +4, SAB +2')}
              {texto('pericias', 'Habilidades (pericias)', 4, 'Percepción +4, Sigilo +6')}
              {texto('resistencias', 'Resistencias', 4)}
              {texto('inmunidades', 'Inmunidades', 4)}
              {texto('vulnerabilidades', 'Vulnerabilidades', 4)}
              {texto('sentidos', 'Sentidos', 4, 'Visión en la oscuridad 60 pies')}
              {texto('idiomas', 'Idiomas', 8)}
            </Seccion>
            <Seccion titulo="Rasgos y acciones" nota="Una habilidad sin nombre ni descripción sale como «sin descubrir»: sabéis que la tiene pero aún no la ha usado.">
              <EditorHabilidadesCriatura lista={c.habilidades} onLista={(habilidades) => cambiar({ habilidades })} />
            </Seccion>
            <Seccion titulo="Botín que deja" nota="Escribe el nombre de un objeto de la biblioteca para enlazarlo (se ve su ficha al pulsarlo) o cualquier otra cosa como texto.">
              <div className="habs-crf" style={{ gridColumn: 'span 8' }}>
                {c.botin.map((b, i) => {
                  const f = fichaDeBotin(estado, b);
                  return (
                    <div key={i} className="botin-crf">
                      <span className={`slot has ${f ? CLASE_RAREZA[f.rareza] : 'r-c'}`}><ImagenObjeto o={f} /></span>
                      <CampoLista
                        opciones={fichas.map((f) => f.nombre)} aria-label="Objeto" placeholder="Busca en la biblioteca o escribe" value={f?.nombre ?? b.nombre ?? ''}
                        onChange={(e) => {
                          const n = e.target.value;
                          const ficha = fichas.find((x) => x.nombre.toLocaleLowerCase('es') === n.trim().toLocaleLowerCase('es'));
                          fijarBotin(i, { fichaId: ficha?.id, nombre: ficha ? undefined : n });
                        }}
                      />
                      <input aria-label="Cantidad" placeholder="1, 2d4…" value={b.cantidad ?? ''} onChange={(e) => fijarBotin(i, { cantidad: e.target.value })} />
                      <input aria-label="Nota" placeholder="Nota" value={b.nota ?? ''} onChange={(e) => fijarBotin(i, { nota: e.target.value })} />
                      <button type="button" className="ibtn" aria-label="Quitar del botín" onClick={() => cambiar({ botin: c.botin.filter((_, j) => j !== i) })}><Icono d={UI.cruz} /></button>
                      <span className="ayuda">{f ? `En la biblioteca · ${f.rareza}` : b.nombre?.trim() ? 'No está en la biblioteca: se guarda como texto' : ''}</span>
                    </div>
                  );
                })}
                <div className="chips"><button type="button" className="chip on chip-i anadir-fila" onClick={() => cambiar({ botin: [...c.botin, {}] })}><Icono d={UI.mas} />Añadir al botín</button></div>
              </div>
            </Seccion>
            <Seccion titulo="Encuentros">
              {texto('lugar', 'Dónde se la encontró', 4, 'Ciénaga de Muermo')}
              {numero('encuentros', 'Encuentros', 2, '0')}
              {numero('derrotadas', 'Abatidas', 2, '0')}
              <Campo label="Notas (tácticas, debilidades, rumores…)" ancho={8}>
                <textarea rows={3} value={c.notas ?? ''} onChange={(e) => cambiar({ notas: e.target.value })} />
              </Campo>
            </Seccion>
            {rol?.tipo === 'dm' && libro === 'dm' && (
              <Seccion titulo="Solo para el DM">
                <Campo label="Notas del DM (no pasan nunca a la party)" ancho={8}>
                  <textarea rows={3} value={c.notasDm ?? ''} onChange={(e) => cambiar({ notasDm: e.target.value || undefined })} />
                </Campo>
              </Seccion>
            )}
            <button type="submit" hidden />
          </form>
          <aside className="ed-previa" aria-label="Imagen">
            <span className="k">Imagen</span>
            <button type="button" className={`subir crf-imagen ${c.imagenUrl ? 'con' : ''}`} onClick={() => fichero.current?.click()}>
              <Imagen src={c.imagenUrl} alt="" siFalla={<><Icono d={UI.camara} size={28} />Subir imagen</>} />
            </button>
            {c.imagenUrl && <button type="button" className="enlace" onClick={() => cambiar({ imagenUrl: undefined })}>Quitar imagen</button>}
            <input ref={fichero} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; const url = f && await abrirImagen(f); if (url) cambiar({ imagenUrl: url }); }} />
            <span className="k">Así se verá</span>
            <Carta c={{ ...c, nombre: c.nombre || 'Sin nombre', id: inicial?.id ?? '', creada: 0, actualizada: 0 }} onAbrir={() => {}} />
          </aside>
        </div>
        <footer className="ed-pie">
          {inicial && (borrar ? (
            <span className="ed-borrar">
              ¿Borrar {inicial.nombre} {libro === 'dm' ? 'de tu bestiario' : 'del bestiario para toda la party'}?
              <button type="button" className="btn peligro" onClick={() => { eliminarCriatura(inicial.id); avisar(`${inicial.nombre} borrada del bestiario`); onEliminada(); }}>Sí, borrar</button>
              <button type="button" className="btn sec" onClick={() => setBorrar(false)}>No</button>
            </span>
          ) : (
            <button type="button" className="btn peligro-sec" onClick={() => setBorrar(true)}>Eliminar criatura</button>
          ))}
          {error && <span className="ed-error" role="alert">{error}</span>}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" onClick={guardar}>{inicial ? 'Guardar cambios' : libro === 'dm' ? 'Añadir a mi bestiario' : 'Añadir al bestiario'}</button>
        </footer>
      </section>
    </Capa>
  );
}
