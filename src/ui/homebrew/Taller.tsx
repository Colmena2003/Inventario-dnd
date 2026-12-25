// El taller donde se escribe una clase o subclase homebrew: quién es, sus recursos y su tabla, sus conjuros, lo que gana en
// cada uno de los veinte niveles y sus subclases. No guarda nada: devuelve la definición a quien lo abre (el creador, la
// subida de nivel o la ventana de homebrew de la ficha). La regla es de clasesCaseras.ts.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HABILIDADES, NOMBRE_CAR } from '../../domain/catalogo';
import { aEntradaClase, exportarCasera, faltaEnCasera, rasgoCaseroVacio, subclaseCaseraVacia } from '../../domain/clasesCaseras';
import { contextoDePrueba, numero } from '../../domain/formulaCasera';
import type { Catalogo } from '../../domain/progresion';
import { sinAcentos } from '../../domain/texto';
import type { CarCasera, ClaseCasera, EleccionCasera, EscalaCasera, MagiaCasera, RasgoCasero, RecursoCasero, SubclaseCasera, CuandoGana } from '../../domain/tiposCasero';
import { useEscape } from '../Dialogos';
import { IconoRasgo } from '../glifos';
import { UI } from '../iconos';
import { iconoBg3Archivo, iconoElegido } from '../iconosBg3';
import { VistaClase } from '../CompendioClases';
import { Esquinas, Icono } from '../piezas';
import { tieneAmbiente } from './Ambiente';
import { Caja, CampoFormula, Casillas, CasillasCar, deEscalas, Escalas } from './camposCaseros';
import { CamposAmbiente } from './CamposAmbiente';
import { PartirDeClase, PartirDeSubclase, TraerRasgo } from './DelManual';
import { EditorRasgo, ImagenCasera, nuevoIdCasero, Recarga } from './EditorRasgo';
import '../../styles/homebrew.css';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

type Def = ClaseCasera | SubclaseCasera;
export const esClaseCasera = (c: Def): c is ClaseCasera => 'dadoGolpe' in c;
type Zona = 'quien' | 'historia' | 'recursos' | 'magia' | 'niveles' | 'subclases';
type Abierto = { tipo: 'rasgo'; id: string } | { tipo: 'eleccion'; id: string } | { tipo: 'opcion'; de: string; id: string } | null;

const COLORES = ['#c4553d', '#c98a4b', '#d9bd6a', '#7f9d58', '#5fa5a0', '#6c93c0', '#9a72c4', '#c06a94', '#93949c', '#d3b98a'];
const DADOS: ClaseCasera['dadoGolpe'][] = [4, 6, 8, 10, 12, 20];
const NIVELES = Array.from({ length: 20 }, (_, i) => i + 1);
const conId = <T extends { id: string }>(l: T[] | undefined, x: T): T[] => (l ?? []).map((y) => (y.id === x.id ? x : y));
const claveDe = (nombre: string, otras: string[]) => { const b = sinAcentos(nombre).replace(/[^a-z0-9]+/g, '_').replace(/^[^a-z]+|_+$/g, '').slice(0, 20) || 'columna'; let k = b, i = 2; while (otras.includes(k)) k = `${b}_${i++}`; return k; };

// ── Quién es ───────────────────────────────────────────────────────

const ARMADURAS = [{ id: 'ligera', nombre: 'Ligera' }, { id: 'media', nombre: 'Media' }, { id: 'pesada', nombre: 'Pesada' }, { id: 'escudos', nombre: 'Escudos' }];
const ARMAS = [{ id: 'sencillas', nombre: 'Sencillas' }, { id: 'marciales', nombre: 'Marciales' }];

function Quien({ c, poner, cat, onPreparando, onCopia }: { c: ClaseCasera; onCopia: (c: ClaseCasera) => void; poner: (x: Partial<ClaseCasera>) => void; cat: Catalogo | null; onPreparando: (si: boolean) => void }) {
  const comp = c.competencias, competencia = (x: Partial<ClaseCasera['competencias']>) => poner({ competencias: { ...comp, ...x } });
  const otras = comp.armas.filter((x) => !ARMAS.some((a) => a.id === x));
  return (
    <div className="hb-rejilla hb-hoja">
      <Caja titulo="Cómo la vas a escribir" ancho={6} grupo>
        <div className="hb-modos" role="radiogroup" aria-label="Cómo la vas a escribir">
          {([['entera', 'Entera desde el principio', 'Escribes los rasgos de todos los niveles que quieras y al subir los ganas solos.', 'book-of-ancient-secrets'], ['poco', 'Nivel a nivel', 'Empiezas con lo del primero. Cada vez que subas, la subida te pregunta qué ganas y lo escribes ahí.', 'level-up']] as const).map(([id, t, x, ic]) => (
            <button key={id} type="button" role="radio" aria-checked={c.modo === id} className={c.modo === id ? 'on' : ''} onClick={() => poner({ modo: id })}><img src={iconoBg3Archivo(ic) ?? ''} alt="" /><span><b>{t}</b><small>{x}</small></span></button>
          ))}
        </div>
      </Caja>
      <Caja titulo="Nombre" ancho={3}><input value={c.nombre} maxLength={60} placeholder="Mago de sangre" onChange={(e) => poner({ nombre: e.target.value })} /></Caja>
      <Caja titulo="Color" ancho={3} grupo><div className="hb-colores" role="radiogroup" aria-label="Color">{COLORES.map((x) => <button key={x} type="button" role="radio" aria-checked={c.color === x} aria-label={x} style={{ '--hb-c': x } as CSSProperties} className={c.color === x ? 'on' : ''} onClick={() => poner({ color: x })} />)}<input type="color" aria-label="Otro color" value={c.color ?? '#c8a24a'} onChange={(e) => poner({ color: e.target.value })} /></div></Caja>
      <Caja titulo="Su emblema" ancho={6} grupo><ImagenCasera titulo="Emblema de la clase" x={c} onCambio={poner} onPreparando={onPreparando} /></Caja>
      <Caja titulo="Dado de golpe" ancho={3} grupo><Casillas una titulo="Dado de golpe" valor={[c.dadoGolpe]} opciones={DADOS.map((d) => ({ id: d, nombre: `d${d}` }))} onCambio={([d]) => poner({ dadoGolpe: d as ClaseCasera['dadoGolpe'] })} /></Caja>
      <Caja titulo="Característica principal" ancho={3} grupo><CasillasCar una titulo="Característica principal" valor={[c.principal]} onCambio={([principal]) => poner({ principal })} /></Caja>
      <Caja titulo="Salvaciones" ancho={3} grupo ayuda="Las del manual llevan dos; tú decides."><CasillasCar titulo="Salvaciones" valor={c.salvaciones} onCambio={(salvaciones) => poner({ salvaciones })} /></Caja>
      <Caja titulo="Defensa sin armadura" ancho={3} grupo ayuda="CA 10 + DES + la que elijas."><Casillas una titulo="Defensa sin armadura" valor={[c.sinArmadura ?? 'no']} opciones={[{ id: 'no', nombre: 'No tiene' }, ...(['fue', 'con', 'int', 'sab', 'car'] as const).map((k) => ({ id: k, nombre: k.toUpperCase() }))]} onCambio={([k]) => poner({ sinArmadura: k === 'no' ? undefined : k as CarCasera })} /></Caja>
      <Caja titulo="Armaduras" ancho={3} grupo><Casillas titulo="Armaduras" valor={comp.armaduras} opciones={ARMADURAS} onCambio={(armaduras) => competencia({ armaduras })} /></Caja>
      <Caja titulo="Armas" ancho={3} grupo><Casillas titulo="Armas" valor={comp.armas.filter((x) => ARMAS.some((a) => a.id === x))} opciones={ARMAS} onCambio={(v) => competencia({ armas: [...v, ...otras] })} /><ListaTexto titulo="Armas sueltas" valor={otras} ejemplo="Y sueltas: longswords, nets" onCambio={(l) => competencia({ armas: [...comp.armas.filter((x) => ARMAS.some((a) => a.id === x)), ...l] })} /></Caja>
      <Caja titulo="Herramientas" ancho={3} grupo><ListaTexto titulo="Herramientas" valor={comp.herramientas} ejemplo="thieves' tools, alquimista" onCambio={(herramientas) => competencia({ herramientas })} /></Caja>
      <Caja titulo="Habilidades que elige" ancho={3} grupo ayuda={comp.habilidades.de.length ? `Entre ${comp.habilidades.de.length}` : 'Entre todas'}>
        <div className="hb-par"><input type="number" aria-label="Cuántas habilidades" min={0} max={18} value={comp.habilidades.elige} onChange={(e) => competencia({ habilidades: { ...comp.habilidades, elige: Math.min(18, Math.max(0, Number(e.target.value) || 0)) } })} /></div>
        <details className="hb-mashab"><summary>Solo de una lista</summary><Casillas titulo="Habilidades" valor={comp.habilidades.de} opciones={HABILIDADES.map(([k, n]) => ({ id: k as string, nombre: n }))} onCambio={(de) => competencia({ habilidades: { ...comp.habilidades, de } })} /></details>
      </Caja>
      <Caja titulo="Para entrar por multiclase" ancho={3} grupo ayuda="Sin marcar ninguna, basta con un 13 en su principal.">
        <CasillasCar titulo="Requisito de multiclase" valor={c.multiclase?.cars ?? []} onCambio={(cars) => poner({ multiclase: cars.length ? { minimo: 13, ...c.multiclase, cars } : undefined })} />
        {c.multiclase && <div className="hb-par"><span>Al menos</span><input type="number" aria-label="Mínimo" min={8} max={20} value={c.multiclase.minimo} onChange={(e) => poner({ multiclase: { ...c.multiclase!, minimo: Number(e.target.value) || 13 } })} />{c.multiclase.cars.length > 1 && <label className="hb-si"><input type="checkbox" checked={!!c.multiclase.cualquiera} onChange={(e) => poner({ multiclase: { ...c.multiclase!, cualquiera: e.target.checked || undefined } })} />Basta con una</label>}</div>}
      </Caja>
      <Caja titulo="Usa rasgos de una clase del manual" ancho={3} ayuda="Si le pones un rasgo oficial por su nombre en inglés (Action Surge, Sneak Attack…), funciona como en esa clase, a tu nivel.">
        <select value={c.cuentaComo ?? ''} onChange={(e) => poner({ cuentaComo: e.target.value || undefined })}><option value="">Ninguna: todo es suyo</option>{cat?.clases.filter((x) => !x.casera).map((x) => <option key={x.id} value={x.nombre}>{x.nombre}</option>)}</select>
      </Caja>
      <Caja titulo="Equipo inicial" ancho={3} ayuda="Lo que recibe al crear el personaje, con sus opciones.">
        <select value={c.equipoComo ?? ''} onChange={(e) => poner({ equipoComo: e.target.value || undefined })}><option value="">Ninguno: solo el del trasfondo</option>{cat?.clases.filter((x) => !x.casera && x.ingles !== 'Artificer').map((x) => <option key={x.id} value={x.ingles}>El de {x.nombre}</option>)}</select>
      </Caja>
      {!c.rasgos.length && !c.elecciones?.length && <PartirDeClase c={c} cat={cat} onCopia={onCopia} />}
    </div>
  );
}

/** Una lista escrita con comas. Se parte al salir del campo, para poder escribir la coma. */
function ListaTexto({ valor, onCambio, titulo, ejemplo }: { valor: string[]; onCambio: (l: string[]) => void; titulo: string; ejemplo: string }) {
  const [t, setT] = useState(valor.join(', '));
  return <input aria-label={titulo} value={t} placeholder={ejemplo} onChange={(e) => { setT(e.target.value); onCambio(e.target.value.split(',').map((x) => x.trim()).filter(Boolean)); }} />;
}

// ── Recursos y tabla ───────────────────────────────────────────────

const GANA: { id: CuandoGana; nombre: string }[] = [{ id: 'turno', nombre: 'Al empezar tu turno' }, { id: 'dano', nombre: 'Al recibir daño' }, { id: 'caida', nombre: 'Al caer un enemigo en tu turno' }, { id: 'combate', nombre: 'Al empezar el combate' }];

/** El recurso como en la barra de la mesa: su icono repetido, con alguno gastado. */
function EnLaBarra({ r, escalas }: { r: RecursoCasero; escalas: EscalaCasera[] }) {
  const max = numero(r.max, contextoDePrueba(5, deEscalas(escalas))), src = r.iconoUrl ?? iconoElegido(r.icono) ?? iconoBg3Archivo('channel-divinity-charges') ?? '', quedan = r.vacio ? 0 : Math.max(0, max - 1);
  return <div className="hb-enbarra">{max > 6 ? <><img src={src} alt="" /><b>{quedan}</b></> : Array.from({ length: max }, (_, i) => <img key={i} src={src} alt="" className={i >= quedan ? 'gastado' : ''} />)}<span>{r.nombre || 'Sin nombre'}</span></div>;
}

function Recursos({ c, poner, onPreparando }: { c: Def; poner: (x: Partial<Def>) => void; onPreparando: (si: boolean) => void }) {
  const recursos = c.recursos ?? [], escalas = c.escalas ?? [];
  const fijar = (r: RecursoCasero) => poner({ recursos: conId(recursos, r) });
  const fijarE = (x: EscalaCasera, i: number) => poner({ escalas: escalas.map((y, j) => (j === i ? x : y)) });
  return (
    <div className="hb-hoja">
      <section>
        <h4>Recursos<small>Puntos, dados o cargas que se gastan: ki, gotas de sangre, ecos… Salen con su contador en la ficha y en la barra.</small></h4>
        {recursos.map((r) => (
          <div key={r.id} className="hb-pieza">
            <div className="hb-rejilla">
              <Caja titulo="Nombre" ancho={3}><input value={r.nombre} maxLength={60} placeholder="Gotas de sangre" onChange={(e) => fijar({ ...r, nombre: e.target.value })} /></Caja>
              <Caja titulo="Vuelven con" ancho={2} grupo><Recarga vacio={r.vacio} valor={r.recarga} onCambio={(recarga) => fijar({ ...r, recarga })} /></Caja>
              <Caja titulo="Desde nivel"><input type="number" min={1} max={20} value={r.desde ?? 1} onChange={(e) => fijar({ ...r, desde: Number(e.target.value) > 1 ? Math.min(20, Number(e.target.value)) : undefined })} /></Caja>
              <Caja titulo="Cuántos tiene" ancho={6} grupo><CampoFormula numero titulo="Cuántos tiene" valor={r.max} ejemplo="nivel, pb, nivel+1…" onCambio={(max) => fijar({ ...r, max })} /></Caja>
              <Caja titulo="Se llena jugando" ancho={6} grupo ayuda="Se suma solo y queda en el registro.">
                {(r.gana ?? []).map((g, i) => <div key={i} className="hb-par"><select aria-label="Cuándo gana" value={g.cuando} onChange={(e) => fijar({ ...r, gana: r.gana!.map((y, j) => (j === i ? { ...y, cuando: e.target.value as CuandoGana } : y)) })}>{GANA.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select><span>gana</span><CampoFormula numero titulo="Cuánto gana" valor={g.cuanto} onCambio={(cuanto) => fijar({ ...r, gana: r.gana!.map((y, j) => (j === i ? { ...y, cuanto } : y)) })} /><button type="button" className="ibtn" aria-label="Quitar" onClick={() => { const l = r.gana!.filter((_, j) => j !== i); fijar({ ...r, gana: l.length ? l : undefined }); }}><Icono d={UI.cruz} size={12} /></button></div>)}
                <div className="hb-fichas">{GANA.filter((x) => !r.gana?.some((g) => g.cuando === x.id)).map((x) => <button key={x.id} type="button" onClick={() => fijar({ ...r, gana: [...(r.gana ?? []), { cuando: x.id, cuanto: '1' }] })}>+ {x.nombre}</button>)}</div>
                <label className="hb-si"><input type="checkbox" checked={!!r.vacio} onChange={(e) => fijar({ ...r, vacio: e.target.checked || undefined })} />Empieza vacío, y se vacía al acabar el combate y al descansar</label>
              </Caja>
              <Caja titulo="Su icono" ancho={6} grupo ayuda="Un PNG sin fondo queda tal cual, sin marco."><ImagenCasera titulo={`Icono de ${r.nombre || 'el recurso'}`} x={r} onCambio={(x) => fijar({ ...r, ...x })} onPreparando={onPreparando} /></Caja>
              <Caja titulo="Qué es" ancho={3}><input value={r.descripcion ?? ''} maxLength={600} placeholder="La sangre que has guardado para luego" onChange={(e) => fijar({ ...r, descripcion: e.target.value || undefined })} /></Caja>
              <Caja titulo="Así sale en la barra, a nivel 5" ancho={3} grupo><EnLaBarra r={r} escalas={escalas} /></Caja>
            </div>
            <button type="button" className="enlace" onClick={() => poner({ recursos: recursos.filter((x) => x.id !== r.id) })}>Quitar este recurso</button>
          </div>
        ))}
        <button type="button" className="btn sec hb-anadir" onClick={() => poner({ recursos: [...recursos, { id: nuevoIdCasero(), nombre: '', max: 'nivel', recarga: 'Descanso largo' }] })}><Icono d={UI.mas} size={14} />Añadir un recurso</button>
      </section>
      <section>
        <h4>Columnas de su tabla<small>Un valor que sube con el nivel y usan varios rasgos, como el dado del ataque furtivo. Se escribe una vez y las fórmulas lo nombran.</small></h4>
        {escalas.map((x, i) => (
          <div key={x.id} className="hb-pieza">
            <div className="hb-rejilla">
              <Caja titulo="Nombre" ancho={2}><input value={x.nombre} maxLength={40} placeholder="Dado de sangre" onChange={(e) => fijarE({ ...x, nombre: e.target.value }, i)} onBlur={() => { if (/^columna(_\d+)?$/.test(x.clave) && x.nombre.trim()) fijarE({ ...x, clave: claveDe(x.nombre, escalas.filter((y) => y !== x).map((y) => y.clave)) }, i); }} /></Caja>
              <Caja titulo="Cuánto vale" ancho={4} grupo ayuda={`En las fórmulas: @${x.clave}`}><CampoFormula titulo="Cuánto vale" valor={x.valor} onCambio={(valor) => fijarE({ ...x, valor }, i)} /></Caja>
            </div>
            <button type="button" className="enlace" onClick={() => poner({ escalas: escalas.filter((y) => y !== x) })}>Quitar esta columna</button>
          </div>
        ))}
        <button type="button" className="btn sec hb-anadir" onClick={() => poner({ escalas: [...escalas, { id: nuevoIdCasero(), nombre: '', clave: claveDe('', escalas.map((x) => x.clave)), valor: '1d6|5:1d8|11:1d10|17:1d12' }] })}><Icono d={UI.mas} size={14} />Añadir una columna</button>
      </section>
    </div>
  );
}

// ── Conjuros ───────────────────────────────────────────────────────

const PROGRESIONES: { id: MagiaCasera['progresion'] | 'no'; nombre: string; titulo: string }[] = [
  { id: 'no', nombre: 'No lanza', titulo: 'Sin conjuros de clase' }, { id: 'completo', nombre: 'Completo', titulo: 'Como el mago: hasta nivel 9' }, { id: 'medio', nombre: 'Medio', titulo: 'Como el paladín: hasta nivel 5' },
  { id: 'tercio', nombre: 'Un tercio', titulo: 'Como el Eldritch Knight: hasta nivel 4' }, { id: 'pacto', nombre: 'De pacto', titulo: 'Como el brujo: pocos, y vuelven con un descanso corto' }, { id: 'propia', nombre: 'A mi manera', titulo: 'Escribes tú los espacios de cada nivel' },
];
const MODOS: { id: MagiaCasera['modo']; nombre: string; titulo: string }[] = [{ id: 'conocidos', nombre: 'Los aprende', titulo: 'Como el bardo: conoce unos cuantos' }, { id: 'preparados', nombre: 'Los prepara', titulo: 'Como el clérigo de 2024' }, { id: 'lista', nombre: 'Toda la lista', titulo: 'Tiene todos los de su lista y prepara cada día' }, { id: 'libro', nombre: 'Con un libro', titulo: 'Como el mago: apunta seis al empezar y dos más por nivel, y prepara de los que tiene' }];

function Magia({ c, poner, cat }: { c: ClaseCasera; poner: (x: Partial<ClaseCasera>) => void; cat: Catalogo | null }) {
  const m = c.magia, fijar = (x: Partial<MagiaCasera>) => poner({ magia: { ...m!, ...x } });
  const [q, setQ] = useState('');
  const listas = useMemo(() => [...new Set(cat?.conjuros.flatMap((x) => x.clases) ?? [])].filter((n) => cat?.clases.some((k) => !k.casera && k.nombre === n)).sort((a, b) => a.localeCompare(b, 'es')), [cat]);
  const van = useMemo(() => { const n = sinAcentos(q.trim()); return n && cat ? cat.conjuros.filter((x) => sinAcentos(x.nombre).includes(n)).slice(0, 10) : []; }, [cat, q]);
  const nombre = (id: string) => cat?.conjuros.find((x) => x.id === id)?.nombre ?? id;
  const espacios = m?.espacios ?? NIVELES.map(() => [] as number[]);
  const cuantos = m && cat ? cat.conjuros.filter((x) => !m.menos?.includes(x.id) && (m.mas?.includes(x.id) || m.listas.some((l) => x.clases.includes(l)))).length : 0;
  return (
    <div className="hb-rejilla hb-hoja">
      <Caja titulo="Cómo lanza conjuros" ancho={6} grupo><Casillas una titulo="Cómo lanza conjuros" valor={[m?.progresion ?? 'no']} opciones={PROGRESIONES} onCambio={([p]) => poner({ magia: p === 'no' ? undefined : { car: c.principal, modo: 'conocidos', trucos: '2|4:3|10:4', conjuros: 'nivel+1', listas: [], ...m, progresion: p, ...(p === 'propia' && !m?.espacios ? { espacios: NIVELES.map(() => []) } : {}) } })} /></Caja>
      {m && (
        <>
          <Caja titulo="Con qué característica" ancho={3} grupo><CasillasCar una titulo="Con qué característica" valor={[m.car]} onCambio={([car]) => fijar({ car })} /></Caja>
          <Caja titulo="De dónde salen" ancho={3} grupo><Casillas una titulo="De dónde salen" valor={[m.modo]} opciones={MODOS} onCambio={([modo]) => fijar({ modo })} /></Caja>
          <Caja titulo="Trucos que conoce" ancho={3} grupo><CampoFormula numero titulo="Trucos que conoce" valor={m.trucos} ejemplo="Sin trucos" onCambio={(trucos) => fijar({ trucos: trucos || undefined })} /></Caja>
          <Caja titulo={m.modo === 'conocidos' ? 'Conjuros que conoce' : 'Conjuros que prepara'} ancho={3} grupo><CampoFormula numero titulo="Cuántos conjuros" valor={m.conjuros} ejemplo="nivel+conj" onCambio={(conjuros) => fijar({ conjuros: conjuros || undefined })} /></Caja>
          <Caja titulo="Su lista" ancho={6} grupo ayuda={`${cuantos} conjuros en total. Puedes juntar varias listas y afinar con sueltos.`}><Casillas titulo="Su lista" valor={m.listas} opciones={listas.map((x) => ({ id: x, nombre: x }))} onCambio={(l) => fijar({ listas: l })} /></Caja>
          <Caja titulo="Conjuros sueltos" ancho={6} grupo>
            <input value={q} placeholder="Busca uno para añadirlo o quitarlo de la lista" aria-label="Buscar un conjuro" onChange={(e) => setQ(e.target.value)} />
            <div className="hb-fichas">
              {van.map((x) => { const esta = !m.menos?.includes(x.id) && (m.mas?.includes(x.id) || m.listas.some((l) => x.clases.includes(l))); return <button key={x.id} type="button" onClick={() => { fijar(esta ? { mas: m.mas?.filter((y) => y !== x.id), menos: m.listas.some((l) => x.clases.includes(l)) ? [...(m.menos ?? []), x.id] : m.menos } : { menos: m.menos?.filter((y) => y !== x.id), mas: m.listas.some((l) => x.clases.includes(l)) ? m.mas : [...(m.mas ?? []), x.id] }); }}>{esta ? 'Quitar' : 'Añadir'} {x.nombre}</button>; })}
              {!van.length && (m.mas ?? []).map((x) => <button key={x} type="button" className="suya" title="Dejar de añadirlo" onClick={() => fijar({ mas: m.mas!.filter((y) => y !== x) })}>+ {nombre(x)} ×</button>)}
              {!van.length && (m.menos ?? []).map((x) => <button key={x} type="button" title="Volver a tenerlo" onClick={() => fijar({ menos: m.menos!.filter((y) => y !== x) })}>sin {nombre(x)} ×</button>)}
            </div>
          </Caja>
          {m.progresion === 'propia' && (
            <Caja titulo="Espacios de cada nivel" ancho={6} grupo ayuda="Filas: nivel de la clase. Columnas: nivel del conjuro. En multiclase no se suman a la tabla del manual.">
              <table className="hb-espacios"><thead><tr><th>Nivel</th>{NIVELES.slice(0, 9).map((n) => <th key={n}>{n}.º</th>)}</tr></thead><tbody>
                {NIVELES.map((n) => <tr key={n}><th>{n}</th>{NIVELES.slice(0, 9).map((k) => <td key={k}><input type="number" min={0} max={9} aria-label={`Nivel ${n}, espacios de nivel ${k}`} value={espacios[n - 1]?.[k - 1] || ''} onChange={(e) => {
                  // Lo escrito vale también para los niveles de después que tenían lo mismo: se rellena la tabla de una vez
                  const v = Math.min(9, Math.max(0, Number(e.target.value) || 0)), era = espacios[n - 1]?.[k - 1] ?? 0; let sigue = true;
                  fijar({ espacios: NIVELES.map((_, i) => { const f = Array.from({ length: 9 }, (_x, j) => espacios[i]?.[j] ?? 0); if (i >= n - 1 && sigue) { if (f[k - 1] === era) f[k - 1] = v; else sigue = false; } return f; }) });
                }} /></td>)}</tr>)}
              </tbody></table>
            </Caja>
          )}
        </>
      )}
      {!m && <p className="hb-vacio" style={{ gridColumn: 'span 6' }}>Si solo da algún conjuro suelto, no hace falta: ponlo en un rasgo con la pieza «Dar un conjuro».</p>}
    </div>
  );
}

// ── Niveles ────────────────────────────────────────────────────────

const ICONO_ELECCION = 'inspiration-point';
const caraRasgo = (r: { nombre: string; iconoUrl?: string; icono?: string }) => <IconoRasgo h={{ nombre: r.nombre, tipo: 'homebrew', ...(r.iconoUrl ? { iconoUrl: r.iconoUrl } : {}), ...(r.icono ? { icono: r.icono } : {}) }} tam={34} />;

function Niveles({ c, poner, onAbrir, resalta, minimo, cat }: { cat: Catalogo | null; c: Def; poner: (x: Partial<ClaseCasera>) => void; onAbrir: (a: Abierto) => void; resalta?: number; minimo: number }) {
  const clase = esClaseCasera(c) ? c : null, aqui = useRef<HTMLLIElement>(null);
  useEffect(() => { aqui.current?.scrollIntoView({ block: 'start' }); }, []);
  const nuevo = (nivel: number) => { const r = rasgoCaseroVacio(nuevoIdCasero, nivel); poner({ rasgos: [...c.rasgos, r] }); onAbrir({ tipo: 'rasgo', id: r.id }); };
  const eleccion = (nivel: number) => { const x: EleccionCasera = { id: nuevoIdCasero(), nombre: '', porNivel: { [nivel]: 1 }, opciones: [] }; poner({ elecciones: [...(c.elecciones ?? []), x] }); onAbrir({ tipo: 'eleccion', id: x.id }); };
  // Con el primero que se trae, la clase cuenta como aquella: si no, el rasgo no sabría a qué nivel va
  const traer = (r: RasgoCasero, de: string) => poner({ rasgos: [...c.rasgos, { ...r, nivel: Math.max(minimo, r.nivel) }], ...(clase && !clase.cuentaComo ? { cuentaComo: de } : {}) });
  return (
    <>
    <ol className="hb-niveles">
      {NIVELES.filter((n) => n >= minimo).map((n) => {
        const suyos = c.rasgos.filter((r) => r.nivel === n), elige = (c.elecciones ?? []).flatMap((x) => { const antes = Math.max(0, ...Object.entries(x.porNivel).filter(([k]) => Number(k) < n).map(([, v]) => v)), van = (x.porNivel[n] ?? 0) - antes; return van > 0 ? [{ x, van }] : []; });
        const mejora = clase?.mejoras.includes(n), conSubs = !!clase && !clase.sinSubclases && !!(clase.subclases?.length || clase.subclasesDe), sub = conSubs && (clase.nivelSubclase ?? 3) === n;
        return (
          <li key={n} ref={n === resalta ? aqui : undefined} className={`${suyos.length || elige.length || mejora || sub ? '' : 'nada'} ${n === resalta ? 'resalta' : ''}`}>
            <b className="hb-n">{n}</b>
            <div>
              {suyos.map((r) => <button key={r.id} type="button" className="hb-chapa" onClick={() => onAbrir({ tipo: 'rasgo', id: r.id })}>{caraRasgo(r)}<span>{r.nombre || 'Sin nombre'}<small>{r.coste ?? (r.pasivas || r.ataques || r.golpes ? 'Siempre puesto' : r.acciones ? 'Se usa' : r.delManual ? 'Del manual' : 'Texto')}</small></span></button>)}
              {elige.map(({ x, van }) => <button key={x.id} type="button" className="hb-chapa elige" onClick={() => onAbrir({ tipo: 'eleccion', id: x.id })}><img src={iconoBg3Archivo(ICONO_ELECCION) ?? iconoBg3Archivo('proficiency') ?? ''} alt="" /><span>{x.nombre || 'Elección'}<small>Elige {van}{x.porNivel[n] !== van ? ' más' : ''}</small></span></button>)}
              {mejora && <span className="hb-chapa fija">Mejora de característica o dote<button type="button" aria-label={`Quitar la mejora del nivel ${n}`} title="Quitar" onClick={() => poner({ mejoras: clase!.mejoras.filter((x) => x !== n) })}>×</button></span>}
              {sub && <span className="hb-chapa fija">Elige {clase!.tituloSubclase || 'subclase'}</span>}
              <span className="hb-mas">
                <button type="button" onClick={() => nuevo(n)}>+ Rasgo</button>
                <button type="button" onClick={() => eleccion(n)}>+ A elegir</button>
                {clase && !mejora && <button type="button" onClick={() => poner({ mejoras: [...clase.mejoras, n].sort((a, b) => a - b) })}>+ Mejora</button>}
                {conSubs && !sub && <button type="button" onClick={() => poner({ nivelSubclase: n })}>Subclase aquí</button>}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
    <TraerRasgo cat={cat} onTraer={traer} />
    </>
  );
}

function CamposEleccion({ x, onCambio, onOpcion, cat }: { x: EleccionCasera; onCambio: (x: EleccionCasera) => void; onOpcion: (id: string) => void; cat: Catalogo | null }) {
  const oficiales = useMemo(() => (cat?.clases ?? []).filter((c) => !c.casera).flatMap((c) => [...(c.elecciones ?? []), ...(c.subclases ?? []).filter((s) => !s.casera).flatMap((s) => s.elecciones ?? [])].filter((e, i, l) => (e.opciones?.length ?? 0) > 1 && l.findIndex((y) => y.nombre === e.nombre) === i).map((e) => ({ clase: c.ingles, nombre: c.nombre, eleccion: e.nombre, n: e.opciones!.length }))), [cat]);
  const filas = Object.entries(x.porNivel).map(([k, v]) => [Number(k), v] as const).sort((a, b) => a[0] - b[0]);
  const fijar = (l: (readonly [number, number])[]) => onCambio({ ...x, porNivel: Object.fromEntries(l) });
  const libre = NIVELES.find((n) => n > (filas.at(-1)?.[0] ?? 0));
  return (
    <div className="hb-rejilla hb-hoja">
      <Caja titulo="Cómo se llama" ancho={6}><input value={x.nombre} maxLength={60} autoFocus={!x.nombre} placeholder="Estigmas, Juramentos, Mutaciones…" onChange={(e) => onCambio({ ...x, nombre: e.target.value })} /></Caja>
      <Caja titulo="Cuántas tiene en total" ancho={3} grupo>
        {filas.map(([n, v], i) => <div key={i} className="hb-par"><span>A nivel</span><input type="number" aria-label="Nivel" min={1} max={20} value={n} onChange={(e) => { const k = Math.min(20, Math.max(1, Number(e.target.value) || 1)); if (!filas.some(([y], j) => j !== i && y === k)) fijar(filas.map((f, j) => (j === i ? [k, v] : f))); }} /><span>tiene</span><input type="number" aria-label="Cuántas" min={1} max={20} value={v} onChange={(e) => fijar(filas.map((f, j) => (j === i ? [n, Math.max(1, Number(e.target.value) || 1)] : f)))} />{filas.length > 1 && <button type="button" className="ibtn" aria-label="Quitar" onClick={() => fijar(filas.filter((_, j) => j !== i))}><Icono d={UI.cruz} size={12} /></button>}</div>)}
        {libre && <button type="button" className="enlace" onClick={() => fijar([...filas, [libre, (filas.at(-1)?.[1] ?? 0) + 1]])}>Tiene más a otro nivel</button>}
      </Caja>
      <Caja titulo="Usa una lista del manual" ancho={3} ayuda="Se suman a las tuyas.">
        <select value={x.oficial ? `${x.oficial.clase}|${x.oficial.eleccion}` : ''} onChange={(e) => { const [clase, eleccion] = e.target.value.split('|'); onCambio({ ...x, oficial: eleccion ? { clase, eleccion } : undefined, ...(!x.nombre.trim() && eleccion ? { nombre: eleccion } : {}) }); }}>
          <option value="">Ninguna: solo las mías</option>{oficiales.map((o) => <option key={`${o.clase}|${o.eleccion}`} value={`${o.clase}|${o.eleccion}`}>{o.eleccion} · {o.nombre} ({o.n})</option>)}
        </select>
      </Caja>
      <div className="hb-opciones" style={{ gridColumn: 'span 6' }}>
        <span className="hb-k">Sus opciones</span>
        <div>
          {x.opciones.map((o) => <button key={o.id} type="button" className="hb-chapa" onClick={() => onOpcion(o.id)}>{caraRasgo(o)}<span>{o.nombre || 'Sin nombre'}{o.nivel > 1 && <small>Desde nivel {o.nivel}</small>}</span></button>)}
          <button type="button" className="btn sec hb-anadir" onClick={() => { const o = rasgoCaseroVacio(nuevoIdCasero, 1); onCambio({ ...x, opciones: [...x.opciones, o] }); onOpcion(o.id); }}><Icono d={UI.mas} size={14} />Añadir una opción</button>
        </div>
      </div>
    </div>
  );
}

// ── Subclases ──────────────────────────────────────────────────────

function Subclases({ c, poner, cat, onAbrir }: { c: ClaseCasera; poner: (x: Partial<ClaseCasera>) => void; cat: Catalogo | null; onAbrir: (s: SubclaseCasera) => void }) {
  const subs = c.subclases ?? [], tiene = !c.sinSubclases;
  return (
    <div className="hb-hoja">
      <div className="hb-modos" role="radiogroup" aria-label="Si tiene subclases">
        {([[true, 'Con subclases', 'Al llegar a su nivel se elige una, con sus propios rasgos, recursos e icono.', 'generic-feature'], [false, 'Sin subclases', 'Todos los de esta clase ganan lo mismo. Las que hayas escrito se guardan.', 'level-up']] as const).map(([si, t, x, ic]) => (
          <button key={t} type="button" role="radio" aria-checked={tiene === si} className={tiene === si ? 'on' : ''} onClick={() => poner({ sinSubclases: si ? undefined : true })}><img src={iconoBg3Archivo(ic) ?? ''} alt="" /><span><b>{t}</b><small>{x}</small></span></button>
        ))}
      </div>
      {tiene && (
        <>
          <div className="hb-rejilla hb-sep">
            <Caja titulo="Se elige a nivel"><input type="number" min={1} max={20} value={c.nivelSubclase ?? ''} placeholder="3" onChange={(e) => poner({ nivelSubclase: e.target.value ? Math.min(20, Math.max(1, Number(e.target.value))) : undefined })} /></Caja>
            <Caja titulo="Cómo se llaman" ancho={2}><input value={c.tituloSubclase ?? ''} maxLength={60} placeholder="Linaje, Senda, Orden…" onChange={(e) => poner({ tituloSubclase: e.target.value || undefined })} /></Caja>
            <Caja titulo="Y también las del manual de" ancho={3} ayuda={c.subclasesDe && !c.cuentaComo ? 'Para que sus números suban, di en «Quién es» que usa los rasgos de esa clase.' : undefined}>
              <select value={c.subclasesDe ?? ''} onChange={(e) => poner({ subclasesDe: e.target.value || undefined })}><option value="">Ninguna: solo las mías</option>{cat?.clases.filter((x) => !x.casera).map((x) => <option key={x.id} value={x.ingles}>{x.nombre}</option>)}</select>
            </Caja>
          </div>
          <div className="hb-subs">
            {subs.map((s) => (
              <article key={s.id}>
                <button type="button" className="hb-sub" onClick={() => onAbrir(s)}>
                  {s.imagenUrl && <img className="fondo" src={s.imagenUrl} alt="" />}
                  <span className="hb-sub-ic"><IconoRasgo h={{ nombre: s.nombre, tipo: 'subclase', iconoUrl: s.iconoUrl, icono: s.icono }} tam={76} /></span>
                  <b>{s.nombre}</b><small>{plural(s.rasgos.length, 'rasgo', 'rasgos')}</small>
                  {(s.lema || s.descripcion) && <p>{s.lema || s.descripcion}</p>}
                </button>
                <button type="button" className="ibtn" aria-label={`Quitar ${s.nombre}`} title="Quitar" onClick={() => poner({ subclases: subs.filter((x) => x.id !== s.id) })}><Icono d={UI.papelera} size={13} /></button>
              </article>
            ))}
            <button type="button" className="hb-sub nueva" onClick={() => onAbrir(subclaseCaseraVacia(nuevoIdCasero))}><Icono d={UI.mas} size={30} /><b>Añadir una subclase</b></button>
          </div>
        </>
      )}
    </div>
  );
}

// ── El taller ──────────────────────────────────────────────────────

const ZONAS: Record<Zona, { nombre: string; icono: string }> = {
  quien: { nombre: 'Quién es', icono: 'abilities' }, recursos: { nombre: 'Recursos y tabla', icono: 'channel-divinity-charges' }, magia: { nombre: 'Conjuros', icono: 'book-of-ancient-secrets' },
  historia: { nombre: 'Ambientación', icono: 'book-tome-c-item' }, niveles: { nombre: 'Niveles y rasgos', icono: 'level-up' }, subclases: { nombre: 'Subclases', icono: 'generic-feature' },
};

export function Taller({ inicial, cat, otras = [], nivel, rasgo: abre, madre, accion = 'Guardar', onGuardar, onCerrar }: {
  inicial: Def; cat: Catalogo | null;
  /** Nombres que ya están cogidos. */
  otras?: string[];
  /** Se abre por este nivel (al subir). */
  nivel?: number;
  /** Se abre por este rasgo, opción o recurso, suyo o de una de sus subclases. */
  rasgo?: string;
  /** La clase casera a la que pertenece esta subclase: sus recursos y su tabla valen también aquí. */
  madre?: ClaseCasera;
  accion?: string;
  /** Devuelve el motivo si no se puede. */
  onGuardar: (c: Def) => string | null | void;
  onCerrar: () => void;
}) {
  const [c, setC] = useState<Def>(inicial);
  const [zona, setZona] = useState<Zona>(abre && inicial.recursos?.some((x) => x.id === abre) ? 'recursos' : nivel || abre ? 'niveles' : 'quien');
  const [abierto, setAbierto] = useState<Abierto>(() => {
    if (!abre) return null;
    if (inicial.rasgos.some((x) => x.id === abre)) return { tipo: 'rasgo', id: abre };
    const e = inicial.elecciones?.find((x) => x.opciones.some((o) => o.id === abre));
    return e ? { tipo: 'opcion', de: e.id, id: abre } : null;
  });
  const [pagina, setPagina] = useState(false);
  const [sub, setSub] = useState<SubclaseCasera | null>(() => (abre && esClaseCasera(inicial) && inicial.subclases?.find((s) => [...s.rasgos, ...(s.recursos ?? []), ...(s.elecciones ?? []).flatMap((x) => x.opciones)].some((x) => x.id === abre)) || null));
  const [saliendo, setSaliendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [preparando, setPreparando] = useState(false);
  const clase = esClaseCasera(c) ? c : null, tocado = c !== inicial;
  const poner = (x: Partial<ClaseCasera>) => { setError(null); setCopiado(false); setC((y) => ({ ...y, ...x }) as Def); };
  const cerrar = () => { if (sub) return; if (pagina) { setPagina(false); return; } if (saliendo) setSaliendo(false); else if (abierto) volver(); else if (tocado) setSaliendo(true); else onCerrar(); };
  useEscape(cerrar);
  const falta = useMemo(() => faltaEnCasera(c, otras, madre), [c, otras, madre]);
  const escalas = useMemo(() => [...(madre?.escalas ?? []), ...(c.escalas ?? [])], [madre, c.escalas]), recursos = useMemo(() => [...(madre?.recursos ?? []), ...(c.recursos ?? [])], [madre, c.recursos]);
  const eleccion = abierto?.tipo === 'eleccion' ? c.elecciones?.find((x) => x.id === abierto.id) : abierto?.tipo === 'opcion' ? c.elecciones?.find((x) => x.id === abierto.de) : undefined;
  const rasgo = abierto?.tipo === 'rasgo' ? c.rasgos.find((x) => x.id === abierto.id) : abierto?.tipo === 'opcion' ? eleccion?.opciones.find((x) => x.id === abierto.id) : undefined;
  const fijarRasgo = (r: RasgoCasero) => (abierto?.tipo === 'opcion' ? poner({ elecciones: conId(c.elecciones, { ...eleccion!, opciones: conId(eleccion!.opciones, r) }) }) : poner({ rasgos: conId(c.rasgos, r) }));
  const borrar = () => {
    if (abierto?.tipo === 'opcion') { poner({ elecciones: conId(c.elecciones, { ...eleccion!, opciones: eleccion!.opciones.filter((x) => x.id !== abierto.id) }) }); setAbierto({ tipo: 'eleccion', id: abierto.de }); return; }
    if (abierto?.tipo === 'rasgo') poner({ rasgos: c.rasgos.filter((x) => x.id !== abierto.id) }); else if (abierto) poner({ elecciones: c.elecciones?.filter((x) => x.id !== abierto.id) });
    setAbierto(null);
  };
  const duplicar = () => { const r = { ...structuredClone(rasgo!), id: nuevoIdCasero(), nombre: `${rasgo!.nombre} (copia)` }; if (abierto?.tipo === 'opcion') { poner({ elecciones: conId(c.elecciones, { ...eleccion!, opciones: [...eleccion!.opciones, r] }) }); setAbierto({ ...abierto, id: r.id }); } else { poner({ rasgos: [...c.rasgos, r] }); setAbierto({ tipo: 'rasgo', id: r.id }); } };
  // Lo que se abrió y se dejó en blanco no se queda
  const vacio = (r: RasgoCasero) => Object.entries(r).every(([k, v]) => ['id', 'nivel'].includes(k) || v == null || v === '');
  const volver = () => {
    if (rasgo && vacio(rasgo)) { borrar(); return; }
    if (abierto?.tipo === 'opcion') { setAbierto({ tipo: 'eleccion', id: abierto.de }); return; }
    if (eleccion && !eleccion.nombre.trim() && !eleccion.opciones.length && !eleccion.oficial) { borrar(); return; }
    setAbierto(null);
  };
  const guardar = () => { if (falta.length) { setError(falta[0]); return; } const m = onGuardar({ ...c, nombre: c.nombre.trim() } as Def); if (m) setError(m); };
  const copiar = async () => { try { await navigator.clipboard.writeText(exportarCasera(c)); setCopiado(true); } catch { setError('El navegador no deja copiar'); } };
  const zonas: Zona[] = clase ? ['quien', 'historia', 'niveles', 'recursos', 'magia', 'subclases'] : ['quien', 'historia', 'niveles', 'recursos'];
  const cuenta: Partial<Record<Zona, string>> = { niveles: `${c.rasgos.length} ${c.rasgos.length === 1 ? 'rasgo' : 'rasgos'}`, recursos: [c.recursos?.length && plural(c.recursos.length, 'recurso', 'recursos'), c.escalas?.length && plural(c.escalas.length, 'columna', 'columnas')].filter(Boolean).join(', ') || 'Ninguno', magia: clase?.magia ? PROGRESIONES.find((p) => p.id === clase.magia!.progresion)!.nombre : 'No lanza', subclases: !clase || clase.sinSubclases ? 'No tiene' : [...(clase.subclases ?? []).map((s) => s.nombre), ...(clase.subclasesDe ? ['las del manual'] : [])].join(', ').replace(/^l/, 'L') || 'Ninguna', historia: c.lema?.trim() || (tieneAmbiente(c) ? 'Escrita' : 'Sin escribir'), quien: clase ? `d${clase.dadoGolpe} · ${NOMBRE_CAR[clase.principal]}` : 'Nombre y emblema' };
  const minimo = 1;

  let centro: ReactNode;
  if (rasgo) centro = <EditorRasgo key={rasgo.id} r={rasgo} cat={cat} recursos={recursos} minimo={minimo} onPreparando={setPreparando} onCambio={fijarRasgo} pie={<div className="hb-acciones"><button type="button" className="btn sec" onClick={duplicar}>Duplicar</button><button type="button" className="btn sec hb-peligro" onClick={borrar}>Borrar</button></div>} />;
  else if (eleccion) centro = <><CamposEleccion key={eleccion.id} x={eleccion} cat={cat} onCambio={(x) => poner({ elecciones: conId(c.elecciones, x) })} onOpcion={(id) => setAbierto({ tipo: 'opcion', de: eleccion.id, id })} /><div className="hb-acciones"><button type="button" className="btn sec hb-peligro" onClick={borrar}>Borrar esta elección</button></div></>;
  else if (zona === 'quien') centro = clase ? <Quien c={clase} poner={poner} cat={cat} onPreparando={setPreparando} onCopia={(x) => setC(x)} /> : (
    <div className="hb-rejilla hb-hoja">
      <Caja titulo="Nombre" ancho={6}><input value={c.nombre} maxLength={60} autoFocus={!c.nombre} placeholder="Senda del cuervo" onChange={(e) => poner({ nombre: e.target.value })} /></Caja>
      <Caja titulo="Su icono" ancho={6} grupo><ImagenCasera titulo="Icono de la subclase" x={c} onCambio={poner} onPreparando={setPreparando} /></Caja>
      <Caja titulo="Qué es" ancho={6}><textarea rows={3} maxLength={4000} value={c.descripcion ?? ''} placeholder="Dos o tres líneas para quien la vea al elegir subclase" onChange={(e) => poner({ descripcion: e.target.value || undefined })} /></Caja>
      {!c.rasgos.length && !c.elecciones?.length && <PartirDeSubclase s={c as SubclaseCasera} cat={cat} onCopia={(s) => setC(s)} />}
    </div>
  );
  else if (zona === 'historia') centro = <CamposAmbiente c={c} poner={poner} onPreparando={setPreparando} />;
  else if (zona === 'recursos') centro = <Recursos c={c} poner={poner as (x: Partial<Def>) => void} onPreparando={setPreparando} />;
  else if (zona === 'magia' && clase) centro = <Magia c={clase} poner={poner} cat={cat} />;
  else if (zona === 'niveles') centro = <Niveles cat={cat} c={c} poner={poner} onAbrir={setAbierto} resalta={nivel} minimo={minimo} />;
  else if (clase) centro = <Subclases c={clase} poner={poner} cat={cat} onAbrir={setSub} />;
  const camino = rasgo ? (abierto?.tipo === 'opcion' ? [eleccion!.nombre || 'Elección', rasgo.nombre || 'Opción nueva'] : [rasgo.nombre || 'Rasgo nuevo']) : eleccion ? [eleccion.nombre || 'Elección nueva'] : [];

  return (
    <>
      <div className="velo hb-velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="hb-t" className="panel cw hb" style={{ '--hb-clase': (clase ?? madre)?.color ?? '#c8a24a' } as CSSProperties}>
        <Esquinas />
        <header className="cw-cab hb-cab">
          <span className="hb-emblema">{caraRasgo({ nombre: c.nombre, iconoUrl: c.iconoUrl, icono: c.icono })}</span>
          <h2 id="hb-t">{c.nombre || (clase ? 'Clase homebrew' : 'Subclase homebrew')}</h2>
          {madre && <span className="hb-de">de {madre.nombre || 'tu clase'}</span>}
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
        </header>
        <Escalas.Provider value={escalas}>
          <div className="hb-cuerpo">
            <nav className="hb-zonas" aria-label="Partes de la clase">
              {zonas.map((z) => <button key={z} type="button" aria-current={z === zona ? 'page' : undefined} className={z === zona ? 'on' : ''} onClick={() => { setAbierto(null); setZona(z); }}><img src={iconoBg3Archivo(ZONAS[z].icono) ?? ''} alt="" /><span><b>{ZONAS[z].nombre}</b><small>{cuenta[z]}</small></span></button>)}
              <div className="hb-falta" aria-live="polite">{falta.length ? <><b>Le falta</b><ul>{falta.slice(0, 5).map((x) => <li key={x}>{x}</li>)}</ul></> : <b className="ok">Lista para jugar</b>}</div>
            </nav>
            <main className="hb-centro" key={`${zona}|${abierto?.id ?? ''}`}>
              {camino.length > 0 && <div className="hb-camino"><button type="button" className="btn sec" onClick={volver}><Icono d={UI.flecha} size={13} />Volver</button><b>{camino.join(' › ')}</b></div>}
              {centro}
            </main>
          </div>
        </Escalas.Provider>
        <footer className="cw-pie">
          {saliendo ? (
            <><span className="cw-pie-cuenta" role="alert">Si sales ahora se pierde lo que has escrito.</span><span style={{ flex: 1 }} /><button type="button" className="btn sec" onClick={onCerrar}>Salir sin guardar</button><button type="button" className="btn pri" autoFocus onClick={() => setSaliendo(false)}>Seguir</button></>
          ) : (
            <>
              <button type="button" className="btn sec" disabled={!c.nombre.trim()} title="Un texto que se pega en «Traer una» de otra campaña" onClick={() => void copiar()}>{copiado ? 'Copiada' : 'Copiar para compartir'}</button>
              {clase && cat && <button type="button" className="btn sec" disabled={!c.nombre.trim()} onClick={() => setPagina(true)}>Ver su página</button>}
              <span style={{ flex: 1 }} />
              {error && <span className="ed-error" role="alert">{error}</span>}
              {camino.length > 0 && <button type="button" className="btn sec" onClick={volver}>Hecho</button>}
              <button type="button" className="btn pri" disabled={preparando} title={falta[0]} onClick={guardar}>{accion}</button>
            </>
          )}
        </footer>
      </section>
      {pagina && clase && cat && <div className="hb-pagina"><VistaClase x={aEntradaClase(clase, cat)} volver="Seguir escribiendo" onVolver={() => setPagina(false)} personajeActivo={null} /></div>}
      {sub && clase && <Taller inicial={sub} rasgo={abre} cat={cat} madre={clase} otras={(clase.subclases ?? []).filter((x) => x.id !== sub.id).map((x) => x.nombre)} accion="Guardar subclase" onCerrar={() => setSub(null)} onGuardar={(x) => { const l = clase.subclases ?? []; poner({ subclases: l.some((y) => y.id === x.id) ? conId(l, x as SubclaseCasera) : [...l, x as SubclaseCasera], ...(clase.nivelSubclase ? {} : { nivelSubclase: 3 }) }); setSub(null); }} />}
    </>
  );
}
