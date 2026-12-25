// El homebrew de un personaje, desde su ficha: sus clases, subclases y rasgos propios, para crearlos, cambiarlos cuando ya se
// juega con ellos, traerlos de otro y quitarlos. Lo guarda como cualquier cambio de ficha (ponerFichaCalculada).

import { useState } from 'react';
import { adoptarCasera, faltaEnCasera, guardarCasera, motivoQuitarCasera, motivoRasgoCasero, quitarCasera } from '../../domain/clasesCaseras';
import { claseDelCompendio } from '../../domain/subclases';
import { duenoCasero, mecanicaDeRasgo, rasgoEnFicha } from '../../domain/rasgosCaseros';
import { nivelTotal, nuevoId } from '../../domain/reglas';
import { validarHabilidad } from '../../domain/habilidades';
import { ajustarUsosPorNivel } from '../../domain/rasgosAuto';
import { conCaserasAlDia } from '../../domain/clasesCaseras';
import type { HabilidadPj, Personaje } from '../../domain/tipos';
import type { ClaseCasera, RasgoCasero, SubclaseCasera } from '../../domain/tiposCasero';
import { useCofre } from '../../store/cofre';
import { useCatalogo } from '../creador/piezasCreador';
import { useEscape } from '../Dialogos';
import { IconoRasgo } from '../glifos';
import { UI } from '../iconos';
import { iconoBg3Archivo } from '../iconosBg3';
import { Esquinas, Icono } from '../piezas';
import { ConHomebrew } from './ConHomebrew';
import { useHomebrew } from './ctxHomebrew';
import { EditorRasgo, nuevoIdCasero } from './EditorRasgo';
import { esClaseCasera } from './Taller';
import '../../styles/homebrew.css';

const ids = () => nuevoId('h');

/** `abre`: el id de uno de sus rasgos (el de una clase homebrew se abre en el taller de su clase), o «nuevo». */
export function VentanaHomebrew({ p: abierto, abre, onCerrar, onAviso }: { p: Personaje; abre?: string; onCerrar: () => void; onAviso: (t: string, error?: boolean) => void }) {
  const { estado, ponerFichaCalculada } = useCofre();
  const p = estado.personajes.find((x) => x.id === abierto.id) ?? abierto;
  const cat = useCatalogo(p);
  const [rasgo, setRasgo] = useState<string | null>(abre ?? null);
  /** La clase escrita a mano que pasará a ser la que se cree. */
  const [adopta, setAdopta] = useState<number | null>(null);
  const guardar = (c: ClaseCasera | SubclaseCasera, nueva: boolean): string | null => {
    if (!cat) return 'Espera a que se abra el compendio';
    const q = nueva && adopta != null && esClaseCasera(c) ? adoptarCasera(cat, p, adopta, c, ids) : guardarCasera(cat, p, c, ids);
    const m = ponerFichaCalculada(p.id, q), pv = q.pvMax - p.pvMax;
    if (!m) { setAdopta(null); onAviso(`${c.nombre} guardada${pv ? `: ${Math.abs(pv)} PV ${pv > 0 ? 'más' : 'menos'} por el dado de golpe` : ''}`); }
    return m;
  };
  const suelto = rasgo === 'nuevo' ? undefined : p.habilidades?.find((h) => h.id === rasgo);
  const dueno = duenoCasero(p, suelto?.casero?.dueno);
  if (dueno) return <ConHomebrew suyas={p} cat={cat} onGuardar={guardar} directo={{ c: dueno.clase ?? dueno.def, rasgo: suelto!.casero!.rasgo! }} onCerrar={onCerrar} />;
  if (rasgo) return <RasgoSuelto p={p} h={suelto} cat={cat} onCerrar={() => (abre ? onCerrar() : setRasgo(null))} onAviso={onAviso} />;
  return (
    <ConHomebrew suyas={p} cat={cat} onGuardar={guardar}>
      <Lista p={p} cat={cat} onCerrar={onCerrar} onRasgo={setRasgo} onAdoptar={setAdopta} onQuitar={(id) => { const m = ponerFichaCalculada(p.id, quitarCasera(p, id)); if (m) onAviso(m, true); }} />
    </ConHomebrew>
  );
}

function Lista({ p, cat, onCerrar, onRasgo, onAdoptar, onQuitar }: { p: Personaje; cat: ReturnType<typeof useCatalogo>; onCerrar: () => void; onRasgo: (id: string) => void; onAdoptar: (i: number | null) => void; onQuitar: (id: string) => void }) {
  const api = useHomebrew()!;
  const [borrar, setBorrar] = useState<string | null>(null);
  useEscape(onCerrar);
  const sueltos = (p.habilidades ?? []).filter((h) => h.casero && !h.casero.dueno && !h.conjuro);
  const aMano = cat ? p.clases.flatMap((c, i) => (!c.casera && !claseDelCompendio(cat.clases, c, cat.edicion) ? [{ c, i }] : [])) : [];
  const oficiales = cat ? p.clases.flatMap((c) => { const x = !c.casera && claseDelCompendio(cat.clases, c, cat.edicion); return x ? [x] : []; }) : [];
  const fila = (x: { id: string; nombre: string; iconoUrl?: string; icono?: string }, sub: string, abrir: () => void, falta?: string) => {
    const no = motivoQuitarCasera(p, x.id);
    return (
      <li key={x.id}>
        <button type="button" className="hb-chapa" onClick={abrir}><IconoRasgo h={{ nombre: x.nombre, tipo: 'homebrew', iconoUrl: x.iconoUrl, icono: x.icono }} tam={34} /><span>{x.nombre}<small>{falta ?? sub}</small></span></button>
        {borrar === x.id ? <span className="hb-acciones"><button type="button" className="btn sec hb-peligro" onClick={() => { onQuitar(x.id); setBorrar(null); }}>Quitar</button><button type="button" className="btn sec" onClick={() => setBorrar(null)}>No</button></span>
          : <button type="button" className="ibtn" disabled={!!no} aria-label={`Quitar ${x.nombre}`} title={no ?? 'Quitar'} onClick={() => setBorrar(x.id)}><Icono d={UI.papelera} size={14} /></button>}
      </li>
    );
  };
  return (
    <>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="hb-lista" className="panel cw hb hb-ventana">
        <Esquinas />
        <header className="cw-cab"><h2 id="hb-lista">Homebrew de {p.nombre}</h2><button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button></header>
        <div className="hb-tres">
          <section>
            <img src={iconoBg3Archivo('generic-feature') ?? ''} alt="" /><h4>Rasgos<small>Para cualquier personaje, sin tocar su clase: una bendición, una marca, un pacto.</small></h4>
            <ul className="hb-lista">{sueltos.map((h) => <li key={h.id}><button type="button" className="hb-chapa" onClick={() => onRasgo(h.id)}><IconoRasgo h={h} tam={34} /><span>{h.nombre}<small>{h.coste ?? 'Sin coste'}</small></span></button></li>)}</ul>
            <button type="button" className="btn pri" onClick={() => onRasgo('nuevo')}>Crear un rasgo</button>
          </section>
          <section>
            <img src={iconoBg3Archivo('level-up') ?? ''} alt="" /><h4>Clases<small>Con sus veinte niveles. Una vez creada sale al subir de nivel, también como multiclase.</small></h4>
            <ul className="hb-lista">{(p.clasesCaseras ?? []).map((c) => fila(c, p.clases.some((x) => x.casera === c.id) ? `La lleva a nivel ${p.clases.find((x) => x.casera === c.id)!.nivel}` : 'Lista para cogerla al subir', () => api.clase(c.id), faltaEnCasera(c)[0]))}</ul>
            {aMano.map(({ c, i }) => <button key={i} type="button" className="hb-chapa elige" disabled={!cat} onClick={() => { onAdoptar(i); api.clase(); }}><Icono d={UI.lapiz} size={22} /><span>Escribir «{c.clase}»<small>La lleva a nivel {c.nivel}, sin rasgos automáticos</small></span></button>)}
            <button type="button" className="btn pri" disabled={!cat} onClick={() => { onAdoptar(null); api.clase(); }}>Crear una clase</button>
            <button type="button" className="btn sec" disabled={!cat} onClick={() => { onAdoptar(null); api.traer(); }}>Traer una</button>
          </section>
          <section>
            <img src={iconoBg3Archivo('book-of-ancient-secrets') ?? ''} alt="" /><h4>Subclases<small>Para una clase del manual que ya lleve.</small></h4>
            <ul className="hb-lista">{(p.subclasesCaseras ?? []).map((s) => fila(s, cat?.clases.find((c) => c.ingles === s.deClase)?.nombre ?? '', () => api.subclase(s.deClase ?? '', s.id), faltaEnCasera(s)[0]))}</ul>
            {oficiales.map((c) => <span key={c.id} className="hb-acciones"><button type="button" className="btn pri" onClick={() => api.subclase(c.ingles)}>Crear una de {c.nombre}</button><button type="button" className="btn sec" onClick={() => api.traer(c.ingles)}>Traer</button></span>)}
            {cat && !oficiales.length && <p className="hb-vacio">No lleva ninguna clase del manual. Las de una clase homebrew van dentro de ella.</p>}
          </section>
        </div>
      </section>
    </>
  );
}

/** Un rasgo homebrew que no es de ninguna clase: usa el nivel del personaje. */
function RasgoSuelto({ p, h, cat, onCerrar, onAviso }: { p: Personaje; h?: HabilidadPj; cat: ReturnType<typeof useCatalogo>; onCerrar: () => void; onAviso: (t: string, error?: boolean) => void }) {
  const { estado, ponerFichaCalculada } = useCofre();
  const [inicial] = useState<RasgoCasero>(() => (h ? { ...h.casero, id: h.id, nivel: 1, nombre: h.nombre, descripcion: h.descripcion, iconoUrl: h.iconoUrl, icono: h.icono, coste: h.coste } : { id: nuevoIdCasero(), nivel: 1, nombre: '' }));
  const [r, setR] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [saliendo, setSaliendo] = useState(false);
  const [preparando, setPreparando] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const cerrar = () => { if (saliendo) setSaliendo(false); else if (r !== inicial) setSaliendo(true); else onCerrar(); };
  useEscape(cerrar);
  const poner = (habilidades: HabilidadPj[]) => {
    const con: Personaje = { ...p, habilidades }, s = { ...estado, personajes: estado.personajes.map((x) => (x.id === p.id ? con : x)) };
    return ponerFichaCalculada(p.id, conCaserasAlDia(cat ?? { conjuros: [] }, ajustarUsosPorNivel(s, p.id).personajes.find((x) => x.id === p.id)!, ids));
  };
  const guardar = () => {
    const falta = motivoRasgoCasero(r); if (falta) { setError(falta); return; }
    const nuevo = rasgoEnFicha(r, undefined, h?.tipo ?? 'homebrew', h?.id ?? ids());
    // Lo que ya llevaba gastado y dónde lo tenía colocado se quedan
    const x: HabilidadPj = { ...h, ...nuevo, casero: mecanicaDeRasgo(r) ?? {}, ...(h?.usos != null && r.usos ? { usos: h.usos } : {}) };
    for (const k of ['coste', 'descripcion', 'iconoUrl', 'icono'] as const) if (r[k] == null) delete x[k];
    if (!r.usos) { delete x.usos; delete x.usosMax; delete x.recarga; }
    delete x.mecanicas;
    const mal = validarHabilidad(x); if (mal) { setError(mal); return; }
    const l = p.habilidades ?? [], m = poner(h ? l.map((y) => (y.id === h.id ? x : y)) : [...l, x]);
    if (m) setError(m); else { onAviso(`${r.nombre} guardado`); onCerrar(); }
  };
  const quitar = () => { const m = poner((p.habilidades ?? []).filter((y) => y.id !== h!.id)); if (m) setError(m); else onCerrar(); };
  return (
    <>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="hb-suelto" className="panel cw hb">
        <Esquinas />
        <header className="cw-cab"><h2 id="hb-suelto">{h ? h.nombre : `Rasgo homebrew para ${p.nombre}`}</h2><button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button></header>
        <main className="hb-centro"><EditorRasgo r={r} cat={cat} sinNivel nivelPj={nivelTotal(p)} onPreparando={setPreparando} onCambio={(x) => { setError(null); setR(x); }} pie={h && (borrar ? <div className="hb-acciones"><span>¿Borrarlo de la ficha?</span><button type="button" className="btn sec hb-peligro" onClick={quitar}>Sí, borrar</button><button type="button" className="btn sec" onClick={() => setBorrar(false)}>No</button></div> : <div className="hb-acciones"><button type="button" className="btn sec hb-peligro" onClick={() => setBorrar(true)}>Borrar</button></div>)} /></main>
        <footer className="cw-pie">
          {saliendo ? <><span className="cw-pie-cuenta" role="alert">Si sales ahora se pierde lo que has escrito.</span><span style={{ flex: 1 }} /><button type="button" className="btn sec" onClick={onCerrar}>Salir sin guardar</button><button type="button" className="btn pri" autoFocus onClick={() => setSaliendo(false)}>Seguir</button></>
            : <><span style={{ flex: 1 }} />{error && <span className="ed-error" role="alert">{error}</span>}<button type="button" className="btn sec" onClick={cerrar}>Cancelar</button><button type="button" className="btn pri" disabled={preparando} onClick={guardar}>{h ? 'Guardar' : 'Añadir a la ficha'}</button></>}
        </footer>
      </section>
    </>
  );
}
