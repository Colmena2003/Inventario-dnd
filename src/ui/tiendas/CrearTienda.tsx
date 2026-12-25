// «Crear tienda» (escaparate, fase 1; hoja diseno/Tiendas.dc.html, tablero 4). Un solo menú para crear y para editar:
// la tienda (nombre, ciudad con su reputación, vendedor con imagen y frase, plantilla y diseño) y el género. El género
// sale de un buscador: primero la Biblioteca del Máster y debajo el compendio 2014/2024; lo que se coge del compendio
// se guarda también en la Biblioteca (a la vista). Se puede crear un objeto nuevo (a la vista o secreto) y volcar una
// carpeta o etiqueta entera. Lo secreto solo va a la trastienda, que se guarda en su propia fila (tiendas.ts).
import { useEffect, useMemo, useState } from 'react';
import { cuantos } from '../../domain/texto';
import { datosFicha } from '../../domain/biblioteca';
import { conCategoria, datosFichaNueva } from '../../domain/bibliotecaMaster';
import { HABILIDADES, NOMBRE_HAB } from '../../domain/catalogo';
import { esObjeto, type EntradaObjeto } from '../../domain/compendio';
import { edicionDe, type Edicion } from '../../domain/ediciones';
import { entradaHallada, hallarObjetos, porElegir } from '../../domain/objetosMagicos';
import { datosDeCompendio, entradasPlantilla, PLANTILLAS_TIENDA } from '../../domain/plantillasTienda';
import { RAREZAS } from '../../domain/reglas';
import {
  categoriaTienda, CD_TRASTIENDA, claveCiudad, DISENOS, NIVELES_REPUTACION, NOMBRE_CATEGORIA, NOMBRE_DISENO, NOMBRE_REPUTACION, precioSugeridoPo,
  reglasTiendas, reputacionEn, requisitoCompleto, tiendasDeLista, trastiendaDe, vendedorDe, VENTA_PCT,
  type Articulo, type CategoriaTienda, type DisenoTienda, type NivelReputacion, type RequisitoTrastienda, type Tienda,
  NOMBRE_TIPO_SERVICIO, SERVICIOS_MAX, TIPOS_SERVICIO, type Servicio, type TipoServicio, CATEGORIAS_TIENDA, REBAJAS_MAX, type Rebaja,
} from '../../domain/tiendas';
import { leerReloj, segundosDe } from '../../domain/reloj';
import type { DatosFicha, Rareza } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { VentanaBase } from '../ElegirBase';
import { UI } from '../iconos';
import { CANDADO, Esquinas, Icono, ImagenObjeto } from '../piezas';
import { preguntar, useCerrarSinPerder } from '../preguntar';
import { Imagen } from '../Imagen';
import { useCompendio } from '../useCompendio';

/** Una línea del género mientras se edita: el artículo, si es secreto (solo trastienda) y dónde va. */
interface Linea extends Articulo { secreto?: boolean; dentro?: boolean }
/** Fichas que se crearán en la biblioteca al guardar (lo cogido del compendio y lo creado aquí). */
type Pendiente = { datos: DatosFicha; aLaVista: boolean };

/** Los datos mínimos de un objeto nuevo según su zona del escaparate. */
function datosNuevo(nombre: string, zona: CategoriaTienda, rareza: Rareza, precio: number): DatosFicha {
  const categoria = zona === 'marciales' || zona === 'sencillas' ? 'Armas' : zona === 'armaduras' ? 'Armaduras' : zona === 'pociones' ? 'Pociones' : 'Varios';
  let d: DatosFicha = conCategoria(datosFichaNueva(nombre, { rareza }), categoria) as DatosFicha;
  if (categoria === 'Armas') d = { ...d, tipoArma: zona === 'marciales' ? 'marcial' : 'sencilla' };
  return { ...d, valorPo: Math.max(0, precio) };
}

export function CrearTienda({ t, onCerrar }: { t?: Tienda; onCerrar: () => void }) {
  const { estado, hacerTiendas, hacerBiblioteca, prepararImagen } = useCofre();
  const avisar = useAvisar();
  const tiendas = estado.tiendas ?? [];
  const trasAntes = t ? trastiendaDe(tiendas, t) : undefined;
  const v0 = t ? vendedorDe(estado, t) : undefined;
  const reglas = reglasTiendas(estado);

  const [nombre, setNombre] = useState(t?.nombre ?? '');
  const [ciudad, setCiudad] = useState(t?.ciudad ?? '');
  const [nivel, setNivel] = useState<NivelReputacion>(reputacionEn(estado, t?.ciudad));
  const [vNombre, setVNombre] = useState(v0?.nombre ?? '');
  const [vOficio, setVOficio] = useState(v0?.oficio ?? '');
  const [vImagen, setVImagen] = useState(v0?.imagenUrl);
  const [subiendo, setSubiendo] = useState(false);
  const [frase, setFrase] = useState(t?.frase ?? '');
  const [diseno, setDiseno] = useState<DisenoTienda>(t?.diseno ?? 'taller');
  const [ventaPct, setVentaPct] = useState(t?.ventaPct ?? VENTA_PCT);
  // Con la CD: va en la trastienda (la tienda lleva el requisito sin ella)
  const [req, setReq] = useState<RequisitoTrastienda | null>((t ? requisitoCompleto(tiendas, t) : undefined) ?? null);
  const [pct, setPct] = useState(reglas.pct);
  const [verPct, setVerPct] = useState(false);
  const secretas = useMemo(() => new Set((estado.biblioteca ?? []).filter((f) => f.soloDm).map((f) => f.id)), [estado.biblioteca]);
  const [lineas, setLineas] = useState<Linea[]>(() => [
    ...(t?.articulos ?? []).map((a) => ({ ...a, ...(a.fichaId && secretas.has(a.fichaId) ? { secreto: true } : {}) })),
    ...(trasAntes?.articulos ?? []).map((a) => ({ ...a, dentro: true, ...(a.fichaId && secretas.has(a.fichaId) ? { secreto: true } : {}) })),
  ]);
  const [pendientes, setPendientes] = useState<Record<string, Pendiente>>({});
  /** Lo que se contrata aquí (curación, identificar…). */
  const [servicios, setServicios] = useState<Servicio[]>(t?.servicios ?? []);
  const cambiarServicio = (id: string, c: Partial<Servicio>) => setServicios((l) => l.map((s) => (s.id === id ? { ...s, ...c } : s)));
  const nuevoServicio = (tipo: TipoServicio) => setServicios((l) => [...l, {
    id: crypto.randomUUID(), tipo, nombre: tipo === 'curacion' ? 'Curación completa' : tipo === 'identificar' ? 'Identificar un objeto' : 'Servicio',
    precioPo: tipo === 'curacion' ? 10 : tipo === 'identificar' ? 20 : 1,
  }]);

  const [rebajas, setRebajas] = useState<Rebaja[]>(t?.rebajas ?? []);
  const cerrar = useCerrarSinPerder({ nombre, ciudad, nivel, vNombre, vOficio, vImagen, frase, diseno, ventaPct, req, pct, lineas, servicios, rebajas }, onCerrar);
  useEscape(cerrar);
  const cambiarRebaja = (id: string, c: Partial<Rebaja>) => setRebajas((l) => l.map((r) => (r.id === id ? { ...r, ...c } : r)));
  const sinVacios = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as T;

  // Buscador
  const { lista, fallo, reintentar } = useCompendio();
  const compendio = useMemo(() => lista?.filter((x): x is EntradaObjeto => esObjeto(x)), [lista]);
  const [ed, setEd] = useState<Edicion>(edicionDe(estado));
  const [buscar, setBuscar] = useState('');
  const [nuevo, setNuevo] = useState<{ zona: CategoriaTienda; rareza: Rareza; precio: number; secreto: boolean } | null>(null);
  const q = buscar.trim().toLocaleLowerCase('es');
  const deBiblioteca = useMemo(() => (q.length < 2 ? [] : (estado.biblioteca ?? []).filter((f) => f.nombre.toLocaleLowerCase('es').includes(q)).slice(0, 12)), [q, estado.biblioteca]);
  const deCompendio = useMemo(() => hallarObjetos(compendio ?? [], q, ed), [q, compendio, ed]);
  // Un «+1 Weapon» suelto: hay que decir sobre qué arma
  const [sinBase, setSinBase] = useState<EntradaObjeto | null>(null);
  const carpetas = useMemo(() => [...new Set((estado.biblioteca ?? []).flatMap((f) => (f.carpeta ? [f.carpeta] : [])))].sort((a, b) => a.localeCompare(b, 'es')), [estado.biblioteca]);
  const etiquetas = useMemo(() => [...new Set((estado.biblioteca ?? []).flatMap((f) => f.etiquetas ?? []))].sort((a, b) => a.localeCompare(b, 'es')), [estado.biblioteca]);
  const ciudades = useMemo(() => [...new Set(tiendasDeLista(tiendas).flatMap((x) => (x.ciudad ? [x.ciudad] : [])))], [tiendas]);
  const enCiudad = ciudad.trim() ? tiendasDeLista(tiendas).filter((x) => x.id !== t?.id && x.ciudad && claveCiudad(x.ciudad) === claveCiudad(ciudad)).length : 0;
  // Al cambiar de ciudad se ve la reputación que ya tiene la party allí
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setNivel(reputacionEn(estado, ciudad)); }, [ciudad]);

  const yaEsta = (fichaId: string) => lineas.some((l) => l.fichaId === fichaId);
  const linea = (datos: DatosFicha, fichaId: string, secreto: boolean, quedan?: number): Linea => ({ id: crypto.randomUUID(), datos, fichaId, precioPo: precioSugeridoPo(datos), ...(quedan != null ? { quedan } : {}), ...(secreto ? { secreto: true, dentro: true } : {}) });
  const ponerLineas = (l: Linea[]) => setLineas((x) => [...x, ...l]);

  const desdeBiblioteca = (ids: string[]) => {
    const nuevas = (estado.biblioteca ?? []).filter((f) => ids.includes(f.id) && !yaEsta(f.id)).map((f) => linea(datosFicha(f) as DatosFicha, f.id, !!f.soloDm));
    ponerLineas(nuevas);
    return nuevas.length;
  };
  /** Del compendio: la ficha de la biblioteca si ya existe a la vista (mismo nombre y edición), o una nueva al guardar. */
  const desdeCompendio = (items: { entrada: EntradaObjeto; quedan?: number }[]) => {
    const nuevas: Linea[] = [];
    const nuevasPend: Record<string, Pendiente> = {};
    for (const { entrada, quedan } of items) {
      const datos = datosDeCompendio(entrada);
      const existe = (estado.biblioteca ?? []).find((f) => !f.soloDm && f.nombre === datos.nombre && (f.edicion ?? entrada.version) === entrada.version);
      const pend = Object.entries({ ...pendientes, ...nuevasPend }).find(([, p]) => p.datos.nombre === datos.nombre && p.datos.edicion === datos.edicion && p.aLaVista);
      const fichaId = existe?.id ?? pend?.[0] ?? crypto.randomUUID();
      if (yaEsta(fichaId) || nuevas.some((l) => l.fichaId === fichaId)) continue;
      if (!existe && !pend) nuevasPend[fichaId] = { datos, aLaVista: true };
      nuevas.push(linea(datos, fichaId, false, quedan));
    }
    setPendientes((p) => ({ ...p, ...nuevasPend }));
    ponerLineas(nuevas);
    return nuevas.length;
  };
  const crearNuevo = () => {
    if (!nuevo || !buscar.trim()) return;
    const datos = datosNuevo(buscar, nuevo.zona, nuevo.rareza, nuevo.precio);
    const fichaId = crypto.randomUUID();
    setPendientes((p) => ({ ...p, [fichaId]: { datos, aLaVista: !nuevo.secreto } }));
    ponerLineas([linea(datos, fichaId, nuevo.secreto)]);
    setNuevo(null); setBuscar('');
  };
  const volcar = (v: string) => {
    if (!v) return;
    const [tipo, valor] = [v.slice(0, 2), v.slice(2)];
    const ids = (estado.biblioteca ?? []).filter((f) => (tipo === 'c:' ? f.carpeta === valor || f.carpeta?.startsWith(`${valor}/`) : f.etiquetas?.includes(valor))).map((f) => f.id);
    const n = desdeBiblioteca(ids);
    avisar(n ? cuantos(n, 'objeto añadido', 'objetos añadidos') : 'Ya estaban todos');
  };
  const plantilla = (id: string) => {
    const p = PLANTILLAS_TIENDA.find((x) => x.id === id);
    if (!p || !compendio) return;
    const n = desdeCompendio(entradasPlantilla(p, compendio, edicionDe(estado)));
    avisar(n ? `${p.nombre}: ${cuantos(n, 'objeto añadido', 'objetos añadidos')}` : `${p.nombre}: ya estaban todos`);
  };
  const cambiar = (id: string, c: Partial<Linea>) => setLineas((l) => l.map((a) => (a.id === id ? { ...a, ...c } : a)));
  const subir = async (f: File) => {
    setSubiendo(true);
    try { setVImagen(await prepararImagen(f)); } catch { avisar('No se ha podido abrir la imagen', true); } finally { setSubiendo(false); }
  };

  const guardar = () => {
    const id = t?.id ?? crypto.randomUUID();
    const usados = new Set(lineas.map((l) => l.fichaId));
    const fichas = Object.entries(pendientes).filter(([k]) => usados.has(k)).map(([k, p]) => ({ id: k, datos: p.datos, ...(p.aLaVista ? { aLaVista: true } : {}) }));
    if (fichas.length && hacerBiblioteca({ tipo: 'bib-crear', fichas })) return;
    const limpia = ({ secreto: _s, dentro: _d, ...a }: Linea): Articulo => a;
    const fuera = lineas.filter((l) => !l.dentro && !l.secreto).map(limpia);
    const dentro = lineas.filter((l) => l.dentro || l.secreto).map(limpia);
    const datos = {
      nombre, articulos: fuera, ...(servicios.some((s) => s.nombre.trim()) ? { servicios: servicios.filter((s) => s.nombre.trim()) } : {}), ventaPct, ...(t?.vendedorId ? { vendedorId: t.vendedorId } : {}),
      vendedor: { nombre: vNombre, ...(vOficio.trim() ? { oficio: vOficio } : {}), ...(vImagen ? { imagenUrl: vImagen } : {}) },
      ...(t?.abierta ? { abierta: true } : {}), ...(t?.notas ? { notas: t.notas } : {}), ...(ciudad.trim() ? { ciudad } : {}), diseno,
      ...(frase.trim() ? { frase } : {}), ...(req && dentro.length ? { requisito: req } : {}),
      ...(rebajas.length ? { rebajas: rebajas.map(sinVacios) } : {}),
      // La reposición empieza mañana: hoy quedan las existencias que se pongan aquí
      ...(lineas.some((l) => l.repone != null) ? { repuestaDia: t?.repuestaDia ?? leerReloj(segundosDe(estado)).dia } : {}),
    };
    const trastienda = dentro.length ? { nombre: `${nombre.trim()} · trastienda`, articulos: dentro, ...(trasAntes?.abierta ? { abierta: true } : {}) } : trasAntes ? null : undefined;
    const cambiaRep = ciudad.trim() && nivel !== reputacionEn(estado, ciudad);
    const cambiaPct = NIVELES_REPUTACION.some((k) => pct[k] !== reglas.pct[k]);
    if (hacerTiendas({ tipo: 'guardar-tienda', tiendaId: id, datos, ...(trastienda !== undefined ? { trastienda } : {}), ...(cambiaRep ? { reputacion: nivel } : {}), ...(cambiaPct ? { pct } : {}) })) return;
    avisar(`${nombre.trim()}: ${t ? 'guardada' : 'creada'}`);
    onCerrar();
  };
  const borrar = async () => {
    if (!t || !(await preguntar({ titulo: `¿Quitar ${t.nombre}?`, texto: 'La tienda desaparece y sus tratos abiertos se cancelan.', confirmar: 'Quitar la tienda', peligro: true }))) return;
    if (!hacerTiendas({ tipo: 'borrar-tienda', tiendaId: t.id })) onCerrar();
  };

  const nFuera = lineas.filter((l) => !l.dentro && !l.secreto).length;
  const nDentro = lineas.length - nFuera;
  const listo = !!nombre.trim() && !!vNombre.trim() && !subiendo;

  return (
    <Capa>
      {sinBase && <VentanaBase x={sinBase} compendio={compendio ?? []} onCerrar={() => setSinBase(null)} onElegir={(entrada) => { desdeCompendio([{ entrada }]); setSinBase(null); }} />}
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="tn-t" className="panel dialogo tn">
        <Esquinas />
        <button type="button" className="ibtn vo-cerrar" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
        <h2 id="tn-t" className="tn-titulo">{t ? `Editar ${t.nombre}` : 'Crear tienda'}</h2>
        <div className="tn-cuerpo">
          {/* ── La tienda ── */}
          <div className="tn-col tn-izq">
            <label className="tn-campo"><span>Nombre de la tienda</span><input value={nombre} maxLength={80} placeholder="La Forja de Brunilda" onChange={(e) => setNombre(e.target.value)} /></label>
            <div className="tn-dos">
              <label className="tn-campo"><span>Ciudad</span>
                <input value={ciudad} maxLength={80} list="tn-ciudades" placeholder="Puerto Ámbar" onChange={(e) => setCiudad(e.target.value)} />
                <datalist id="tn-ciudades">{ciudades.map((c) => <option key={c} value={c} />)}</datalist>
              </label>
              <label className="tn-campo"><span>Reputación allí</span>
                <select value={nivel} disabled={!ciudad.trim()} onChange={(e) => setNivel(e.target.value as NivelReputacion)}>
                  {NIVELES_REPUTACION.map((k) => <option key={k} value={k}>{NOMBRE_REPUTACION[k]} ({pct[k] > 0 ? '+' : ''}{pct[k]} %)</option>)}
                </select>
              </label>
            </div>
            {enCiudad > 0 && <small className="tn-nota">Hay {enCiudad} {enCiudad === 1 ? 'tienda más' : 'tiendas más'} en esta ciudad: comparten la reputación.</small>}
            <div className="tn-vendedor">
              <button type="button" className={`tn-retrato ${vImagen ? 'con' : ''}`} aria-label={vImagen ? 'Cambiar la imagen del vendedor' : 'Subir imagen del vendedor'} disabled={subiendo} onClick={() => document.getElementById('tn-img')?.click()}>
                <Imagen src={vImagen} alt="" siFalla={<span>{subiendo ? 'Preparando…' : 'Imagen\n(opcional)'}</span>} />
              </button>
              <input id="tn-img" type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void subir(f); }} />
              <div className="tn-col">
                <label className="tn-campo"><span>Nombre del vendedor</span><input value={vNombre} maxLength={80} placeholder="Brunilda Martillo-Ancho" onChange={(e) => setVNombre(e.target.value)} /></label>
                <label className="tn-campo"><span>Oficio</span><input value={vOficio} maxLength={60} placeholder="herrera" onChange={(e) => setVOficio(e.target.value)} /></label>
                {vImagen && <button type="button" className="enlace" onClick={() => setVImagen(undefined)}>Quitar imagen</button>}
              </div>
            </div>
            <label className="tn-campo"><span>Frase de presentación</span><textarea value={frase} maxLength={400} rows={2} placeholder="«Pasa, pasa, que el fuego no espera…»" onChange={(e) => setFrase(e.target.value)} /></label>
            <div className="tn-campo"><span>Plantilla · llena la tienda con un clic</span>
              <div className="tn-chips">{PLANTILLAS_TIENDA.map((p) => <button key={p.id} type="button" className="tn-chip" disabled={!compendio} onClick={() => plantilla(p.id)}>{p.nombre}</button>)}</div>
            </div>
            <div className="tn-campo"><span>Diseño</span>
              <div className="tn-disenos" role="radiogroup" aria-label="Diseño">
                {DISENOS.map((d) => <button key={d} type="button" role="radio" aria-checked={diseno === d} className={`tn-diseno d-${d} ${diseno === d ? 'on' : ''}`} onClick={() => setDiseno(d)}><span className="tn-mini" />{NOMBRE_DISENO[d]}</button>)}
              </div>
            </div>
            <label className="tn-campo tn-corto"><span>Compra lo que le venden a</span><span className="tn-pct"><input type="number" min={0} max={200} value={ventaPct} onChange={(e) => setVentaPct(Number(e.target.value) || 0)} /> % de su valor</span></label>
          </div>

          {/* ── El género ── */}
          <div className="tn-col tn-der">
            <h3 className="tn-sec">Género</h3>
            <div className="tn-busca">
              <input type="search" value={buscar} placeholder="Busca en tu Biblioteca o en el compendio…" aria-label="Buscar objeto para añadir" onChange={(e) => setBuscar(e.target.value)} />
              <select value="" aria-label="Volcar una carpeta o etiqueta de la Biblioteca" onChange={(e) => volcar(e.target.value)}>
                <option value="">Volcar carpeta o etiqueta…</option>
                {carpetas.length > 0 && <optgroup label="Carpetas">{carpetas.map((c) => <option key={c} value={`c:${c}`}>{c}</option>)}</optgroup>}
                {etiquetas.length > 0 && <optgroup label="Etiquetas">{etiquetas.map((c) => <option key={c} value={`e:${c}`}>#{c}</option>)}</optgroup>}
              </select>
            </div>
            {q.length >= 2 && (
              <div className="tn-resultados">
                <div className="tn-grupo"><span>De tu Biblioteca</span><small>primero lo tuyo</small></div>
                {deBiblioteca.length === 0 && <p className="tn-vacio">Nada con ese nombre.</p>}
                {deBiblioteca.map((f) => (
                  <div key={f.id} className="tn-fila">
                    <span className="tn-ic"><ImagenObjeto o={f} /></span>
                    <span className="tn-n">{f.nombre}</span>
                    <small>{f.carpeta ? `Carpeta «${f.carpeta}»` : f.etiquetas?.length ? `#${f.etiquetas.join(' #')}` : 'Sin carpeta'}</small>
                    {f.soloDm ? <span className="tn-secreto" title="Secreto: solo puede ir a la trastienda">Secreto · trastienda</span> : <span />}
                    <button type="button" className="btn sec" disabled={yaEsta(f.id)} onClick={() => desdeBiblioteca([f.id])}>{yaEsta(f.id) ? 'Ya está' : '＋ Añadir'}</button>
                  </div>
                ))}
                <div className="tn-grupo"><span>Del compendio</span>
                  <span className="tn-eds" role="radiogroup" aria-label="Edición del compendio">{(['2014', '2024'] as const).map((x) => <button key={x} type="button" role="radio" aria-checked={ed === x} className={`tn-chip ${ed === x ? 'on' : ''}`} onClick={() => setEd(x)}>{x}</button>)}</span>
                </div>
                {!compendio && (fallo ? <p className="tn-vacio" role="alert">No se pudo abrir el compendio. <button type="button" className="pbtn" onClick={reintentar}>Reintentar</button></p> : <p className="tn-vacio">Cargando el compendio…</p>)}
                {compendio && deCompendio.length === 0 && <p className="tn-vacio">Nada con ese nombre en {ed}.</p>}
                {deCompendio.map(({ x, base, nombre: n }) => (
                  <div key={x.id + (base?.id ?? '')} className="tn-fila">
                    <span className="tn-ic"><ImagenObjeto o={{ imagenUrl: x.iconoUrl, icono: x.objeto.icono }} /></span>
                    <span className="tn-n">{n}</span>
                    <small>{x.libro ?? `Compendio ${x.version}`}</small>
                    <span />
                    <button type="button" className="btn sec" onClick={() => { const entrada = entradaHallada({ x, base }); if (porElegir(entrada)) setSinBase(entrada); else desdeCompendio([{ entrada }]); }}>＋ Añadir</button>
                  </div>
                ))}
                {!nuevo ? (
                  <button type="button" className="tn-fila tn-crear" onClick={() => setNuevo({ zona: 'equipo', rareza: 'común', precio: 0, secreto: false })}><b>＋</b><span>Crear objeto nuevo «{buscar.trim()}»</span></button>
                ) : (
                  <div className="tn-fila tn-crear tn-nuevo">
                    <b>＋</b><span className="tn-n">«{buscar.trim()}»</span>
                    <select aria-label="Zona del escaparate" value={nuevo.zona} onChange={(e) => setNuevo({ ...nuevo, zona: e.target.value as CategoriaTienda })}>{(Object.keys(NOMBRE_CATEGORIA) as CategoriaTienda[]).map((k) => <option key={k} value={k}>{NOMBRE_CATEGORIA[k]}</option>)}</select>
                    <select aria-label="Rareza" value={nuevo.rareza} onChange={(e) => setNuevo({ ...nuevo, rareza: e.target.value as Rareza })}>{RAREZAS.map((r) => <option key={r} value={r}>{r}</option>)}</select>
                    <label className="tn-pct"><input type="number" min={0} aria-label="Precio en po" value={nuevo.precio} onChange={(e) => setNuevo({ ...nuevo, precio: Number(e.target.value) || 0 })} /> po</label>
                    <span className="tn-eds" role="radiogroup" aria-label="¿Secreto?">
                      <button type="button" role="radio" aria-checked={!nuevo.secreto} className={`tn-chip ${!nuevo.secreto ? 'on' : ''}`} onClick={() => setNuevo({ ...nuevo, secreto: false })}>A la vista</button>
                      <button type="button" role="radio" aria-checked={nuevo.secreto} className={`tn-chip ${nuevo.secreto ? 'on' : ''}`} onClick={() => setNuevo({ ...nuevo, secreto: true })}>Secreto</button>
                    </span>
                    <button type="button" className="btn pri" onClick={crearNuevo}>Crear</button>
                  </div>
                )}
              </div>
            )}
            <small className="tn-nota">Lo que añades del compendio se guarda también en tu Biblioteca. Los objetos secretos solo pueden ir a la trastienda.</small>

            <h3 className="tn-sec">En la tienda · {nFuera} en los estantes{nDentro ? ` · ${nDentro} en la trastienda` : ''}</h3>
            <div className="tn-lista" role="table" aria-label="Lo que vende la tienda">
              <div className="tn-fila tn-cab" role="row"><span /><span>Objeto</span><span>Precio (po)</span><span>Existencias</span><span title="Cada día nuevo del reloj vuelve a haber al menos tantos">Repone</span><span>Dónde</span><span /></div>
              {lineas.length === 0 && <p className="tn-vacio">Aún no vende nada: usa el buscador, una plantilla o vuelca una carpeta.</p>}
              {lineas.map((a) => (
                <div key={a.id} className="tn-fila" role="row">
                  <span className="tn-ic"><ImagenObjeto o={a.datos} /></span>
                  <span className="tn-n">{a.datos.nombre} <small>{NOMBRE_CATEGORIA[categoriaTienda(a.datos)].toLocaleLowerCase('es')}</small></span>
                  <input type="number" min={0} step="0.1" aria-label={`Precio de ${a.datos.nombre}`} value={a.precioPo} onChange={(e) => cambiar(a.id, { precioPo: Math.max(0, Number(e.target.value) || 0) })} />
                  <input type="number" min={0} placeholder="sin límite" aria-label={`Existencias de ${a.datos.nombre}`} value={a.quedan ?? ''} onChange={(e) => cambiar(a.id, { quedan: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0) })} />
                  <input type="number" min={0} placeholder="—" title="Cada día nuevo del reloj vuelve a haber al menos tantos" aria-label={`Reposición diaria de ${a.datos.nombre}`} value={a.repone ?? ''} onChange={(e) => cambiar(a.id, { repone: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0) })} />
                  {a.secreto ? <span className="tn-secreto"><Icono d={CANDADO} size={13} /> Trastienda</span> : (
                    <select aria-label={`Dónde va ${a.datos.nombre}`} value={a.dentro ? 'dentro' : 'fuera'} onChange={(e) => cambiar(a.id, { dentro: e.target.value === 'dentro' })}>
                      <option value="fuera">Estantería</option><option value="dentro">Trastienda</option>
                    </select>
                  )}
                  <button type="button" className="ibtn" aria-label={`Quitar ${a.datos.nombre}`} onClick={() => setLineas((l) => l.filter((x) => x.id !== a.id))}><Icono d={UI.cruz} size={14} /></button>
                </div>
              ))}
            </div>

            <h3 className="tn-sec">Servicios · {servicios.length}</h3>
            <div className="tn-lista tn-servicios" role="table" aria-label="Servicios de la tienda">
              <div className="tn-fila tn-cab" role="row"><span>Servicio</span><span>Tipo</span><span>Precio (po)</span><span /></div>
              {servicios.length === 0 && <p className="tn-vacio">Sin servicios. Curación e identificar se hacen solos cuando aceptas el trato; los demás los resuelves tú.</p>}
              {servicios.map((s) => (
                <div key={s.id} className="tn-fila" role="row">
                  <input type="text" maxLength={80} aria-label="Nombre del servicio" value={s.nombre} onChange={(e) => cambiarServicio(s.id, { nombre: e.target.value })} />
                  <select aria-label={`Tipo de ${s.nombre}`} value={s.tipo} onChange={(e) => cambiarServicio(s.id, { tipo: e.target.value as TipoServicio })}>
                    {TIPOS_SERVICIO.map((k) => <option key={k} value={k}>{NOMBRE_TIPO_SERVICIO[k]}</option>)}
                  </select>
                  <input type="number" min={0} step="0.1" aria-label={`Precio de ${s.nombre}`} value={s.precioPo} onChange={(e) => cambiarServicio(s.id, { precioPo: Math.max(0, Number(e.target.value) || 0) })} />
                  <button type="button" className="ibtn" aria-label={`Quitar ${s.nombre}`} onClick={() => setServicios((l) => l.filter((x) => x.id !== s.id))}><Icono d={UI.cruz} size={14} /></button>
                </div>
              ))}
            </div>
            {servicios.length < SERVICIOS_MAX && (
              <span className="tn-eds" role="group" aria-label="Añadir un servicio">
                {TIPOS_SERVICIO.map((k) => <button key={k} type="button" className="tn-chip" onClick={() => nuevoServicio(k)}>+ {NOMBRE_TIPO_SERVICIO[k]}</button>)}
              </span>
            )}
            <small className="tn-nota">Curación deja al personaje con todos sus PV; identificar destapa un objeto sin identificar que el jugador elige.</small>

            <h3 className="tn-sec">Rebajas · {rebajas.length}</h3>
            <div className="tn-lista tn-rebajas" role="table" aria-label="Rebajas de la tienda">
              <div className="tn-fila tn-cab" role="row"><span>Descuento (%)</span><span>En qué</span><span>Para quién</span><span /></div>
              {rebajas.length === 0 && <p className="tn-vacio">Sin rebajas. Se suman al descuento o recargo de la reputación de la ciudad.</p>}
              {rebajas.map((r) => (
                <div key={r.id} className="tn-fila" role="row">
                  <input type="number" min={1} max={90} aria-label="Descuento en %" value={r.pct} onChange={(e) => cambiarRebaja(r.id, { pct: Math.max(1, Math.min(90, Number(e.target.value) || 1)) })} />
                  <select aria-label="En qué se aplica" value={r.categoria ?? ''} onChange={(e) => cambiarRebaja(r.id, { categoria: (e.target.value || undefined) as CategoriaTienda | undefined })}>
                    <option value="">Todo (y los servicios)</option>
                    {CATEGORIAS_TIENDA.map((c) => <option key={c} value={c}>{NOMBRE_CATEGORIA[c]}</option>)}
                  </select>
                  <select aria-label="Para quién" value={r.personajeId ?? ''} onChange={(e) => cambiarRebaja(r.id, { personajeId: e.target.value || undefined })}>
                    <option value="">Toda la party</option>
                    {estado.personajes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                  <button type="button" className="ibtn" aria-label="Quitar la rebaja" onClick={() => setRebajas((l) => l.filter((x) => x.id !== r.id))}><Icono d={UI.cruz} size={14} /></button>
                </div>
              ))}
            </div>
            {rebajas.length < REBAJAS_MAX && <span className="tn-eds"><button type="button" className="tn-chip" onClick={() => setRebajas((l) => [...l, { id: crypto.randomUUID(), pct: 10 }])}>+ Rebaja</button></span>}

            <div className="tn-dos tn-pie-reglas">
              <div className="tn-caja">
                <span className="tn-k">Trastienda · requisito</span>
                <span className="tn-eds" role="radiogroup" aria-label="Requisito de la trastienda">
                  <button type="button" role="radio" aria-checked={!req} className={`tn-chip ${!req ? 'on' : ''}`} onClick={() => setReq(null)}>Lo decide el Máster</button>
                  <button type="button" role="radio" aria-checked={req?.tipo === 'reputacion'} className={`tn-chip ${req?.tipo === 'reputacion' ? 'on' : ''}`} onClick={() => setReq({ tipo: 'reputacion', nivel: 'amistosa' })}>Reputación</button>
                  <button type="button" role="radio" aria-checked={req?.tipo === 'tirada'} className={`tn-chip ${req?.tipo === 'tirada' ? 'on' : ''}`} onClick={() => setReq({ tipo: 'tirada', habilidad: 'persuasion', cd: 15 })}>Tirada</button>
                </span>
                {req?.tipo === 'reputacion' && (
                  <label className="tn-pct">Desde <select value={req.nivel} onChange={(e) => setReq({ tipo: 'reputacion', nivel: e.target.value as NivelReputacion })}>{NIVELES_REPUTACION.map((k) => <option key={k} value={k}>{NOMBRE_REPUTACION[k]}</option>)}</select></label>
                )}
                {req?.tipo === 'tirada' && (
                  <span className="tn-pct">
                    <select aria-label="Habilidad" value={req.habilidad} onChange={(e) => setReq({ ...req, habilidad: e.target.value })}>{HABILIDADES.map(([k]) => <option key={k} value={k}>{NOMBRE_HAB[k]}</option>)}</select>
                    CD <input type="number" min={1} max={40} aria-label="CD" value={req.cd ?? CD_TRASTIENDA} onChange={(e) => setReq({ ...req, cd: Number(e.target.value) || 10 })} />
                  </span>
                )}
                {!nDentro && <small className="tn-nota">Sin nada en la trastienda, no hay puerta.</small>}
              </div>
              <div className="tn-caja">
                <span className="tn-k">Reputación · regla de mesa <button type="button" className="enlace" onClick={() => setVerPct((x) => !x)}>{verPct ? 'Listo' : 'Cambiar'}</button></span>
                <div className="tn-rep">
                  {NIVELES_REPUTACION.map((k) => (
                    <span key={k} className={`r-${k} ${k === nivel && ciudad.trim() ? 'on' : ''}`}>{NOMBRE_REPUTACION[k]}
                      {verPct ? <input type="number" min={-100} max={500} aria-label={`Porcentaje ${NOMBRE_REPUTACION[k]}`} value={pct[k]} onChange={(e) => setPct({ ...pct, [k]: Number(e.target.value) || 0 })} />
                        : <b>{pct[k] > 0 ? '+' : ''}{pct[k]} %</b>}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <footer className="tn-pie">
          {t && <button type="button" className="btn sec" onClick={borrar}><Icono d={UI.papelera} size={16} /> Quitar la tienda</button>}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!listo} title={listo ? undefined : 'Pon el nombre de la tienda y el del vendedor'} onClick={guardar}>{t ? 'Guardar' : 'Crear tienda'}</button>
        </footer>
      </section>
    </Capa>
  );
}
