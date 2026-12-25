// El editor de un rasgo casero: su cara (icono, nombre, texto), cuándo se gana, lo que gasta y las piezas que lo componen, que
// se eligen de un menú visual y se pueden juntar. Al lado, cómo saldrá en la mesa a cada nivel. Lo usan el taller de clases y
// el rasgo homebrew suelto de la ficha.

import { useContext, useMemo, useState, type ReactNode } from 'react';
import { contextoDePrueba, tirable } from '../../domain/formulaCasera';
import { DEF_OBJETIVO } from '../../domain/catalogo';
import { conPieza, GRUPOS_CASEROS, PIEZAS_CASERAS } from '../../domain/piezasCaseras';
import { lemaDeAccion, RECURSOS_OFICIALES } from '../../domain/recetaCasera';
import { modoDeRasgo } from '../../domain/rasgosCaseros';
import { cuantos, sinAcentos } from '../../domain/texto';
import type { Catalogo } from '../../domain/progresion';
import type { ObjetivoMod } from '../../domain/tipos';
import type { AccionCasera, AtaqueCasero, ConjuroCasero, GolpeCasero, PasivaCasera, RasgoCasero, RecursoCasero, RespuestaCasera } from '../../domain/tiposCasero';
import { SelectorDano } from '../danoBg3';
import { IconoRasgo } from '../glifos';
import { ACCIONES } from '../IconoAccion';
import { UI } from '../iconos';
import { claveIconoBg3, galeriaBg3, iconoBg3Archivo } from '../iconosBg3';
import { Icono } from '../piezas';
import { SelectorImagen } from '../SelectorImagen';
import { abrev, Caja, CampoFormula, Casillas, CasillasCar, deEscalas, DesdeNivel, Duracion, Escalas, FilaPasiva, mayus, SelectorCar, SelectorCondicion } from './camposCaseros';
import { Imagen } from '../Imagen';

export const nuevoIdCasero = () => crypto.randomUUID().slice(0, 8);
const LADO_ICONO = 256;

export function ImagenCasera({ x, onCambio, titulo, onPreparando }: { x: { iconoUrl?: string; icono?: string }; onCambio: (c: { iconoUrl?: string; icono?: string }) => void; titulo: string; onPreparando?: (si: boolean) => void }) {
  return (
    <div className="hb-imagen">
      <SelectorImagen etiqueta={titulo} url={x.iconoUrl} icono={x.icono} lado={LADO_ICONO} onPreparando={onPreparando}
        onImagen={(iconoUrl) => onCambio({ iconoUrl })} onQuitarIcono={() => onCambio({ icono: undefined })}
        onIcono={() => {}} galeria={<Galeria icono={x.iconoUrl ? undefined : x.icono} onElegir={(icono) => onCambio({ icono, iconoUrl: undefined })} />} />
    </div>
  );
}

/** Los iconos del juego, para quien no traiga el suyo. */
function Galeria({ icono, onElegir }: { icono?: string; onElegir: (icono: string) => void }) {
  const [q, setQ] = useState('');
  const n = sinAcentos(q).trim();
  const van = useMemo(() => galeriaBg3().filter((x) => n.split(' ').every((w) => x.busca.includes(w))), [n]);
  return (
    <div className="hb-galeria">
      <input value={q} aria-label="Buscar icono" placeholder="Buscar icono en inglés: blood, fire, shield…" onChange={(e) => setQ(e.target.value)} />
      <div role="radiogroup" aria-label="Icono">
        {van.map((x) => { const k = claveIconoBg3(x.archivo); return <button key={k} type="button" role="radio" aria-checked={icono === k} className={icono === k ? 'on' : ''} title={x.archivo.replace(/-/g, ' ')} aria-label={x.archivo.replace(/-/g, ' ')} onClick={() => onElegir(k)}><img src={x.url} alt="" loading="lazy" /></button>; })}
        {!van.length && <p className="hb-vacio">Ninguno se llama así.</p>}
      </div>
    </div>
  );
}

const cambia = <T,>(l: T[] | undefined, i: number, x: T | null): T[] | undefined => { const r = (l ?? []).flatMap((y, j) => (j === i ? (x ? [x] : []) : [y])); return r.length ? r : undefined; };

/** El marco de una pieza: su nombre, lo que hace en una línea y sus campos. */
function Pieza({ titulo, lema, icono, onQuitar, children }: { titulo: string; lema?: string; icono: string; onQuitar: () => void; children: ReactNode }) {
  return (
    <section className="hb-pieza" aria-label={titulo}>
      <header><img src={iconoBg3Archivo(icono) ?? ''} alt="" /><span><b>{titulo}</b>{lema && <small>{lema}</small>}</span>
        <button type="button" className="ibtn" aria-label={`Quitar ${titulo}`} title="Quitar" onClick={onQuitar}><Icono d={UI.papelera} size={15} /></button></header>
      <div className="hb-rejilla">{children}</div>
    </section>
  );
}

const OBJETIVOS_ACCION: { id: AccionCasera['objetivo']; nombre: string }[] = [{ id: 'yo', nombre: 'Yo' }, { id: 'aliado', nombre: 'Un aliado o yo' }, { id: 'otro', nombre: 'Otra criatura' }, { id: 'enemigo', nombre: 'Un enemigo' }];
const TIPOS: { id: NonNullable<AccionCasera['tipoDados']>; nombre: string }[] = [{ id: 'dano', nombre: 'Daño' }, { id: 'curacion', nombre: 'Curación' }, { id: 'temporales', nombre: 'PV temporales' }, { id: 'otra', nombre: 'Otra cosa' }];
const FORMAS: { id: NonNullable<AccionCasera['area']>['forma'] | 'no'; nombre: string }[] = [{ id: 'no', nombre: 'Sin área' }, { id: 'esfera', nombre: 'Esfera' }, { id: 'cono', nombre: 'Cono' }, { id: 'cubo', nombre: 'Cubo' }, { id: 'linea', nombre: 'Línea' }, { id: 'cilindro', nombre: 'Cilindro' }];
const COMUNES: { id: 'correr' | 'retirarse' | 'esquivar'; nombre: string }[] = [{ id: 'correr', nombre: 'Correr' }, { id: 'retirarse', nombre: 'Retirarse' }, { id: 'esquivar', nombre: 'Esquivar' }];
const MINUTO = { tipo: 'tiempo', segundos: 60 } as const;

/** Lo que se puede sumar a una acción, para no enseñarlo todo de golpe. */
type Extra = 'dados' | 'salvacion' | 'condicion' | 'efecto' | 'area' | 'cuantos' | 'radio' | 'mueve' | 'ataques' | 'comunes' | 'quita' | 'porPunto' | 'repone' | 'espacio' | 'coste' | 'drena' | 'turnoDeMas' | 'resucita' | 'gasta' | 'texto';
const EXTRAS: { id: Extra; nombre: string; pone: Partial<AccionCasera>; solo?: (a: AccionCasera) => boolean }[] = [
  { id: 'dados', nombre: 'Dados', pone: { dados: '1d6', tipoDados: 'dano' } },
  { id: 'porPunto', nombre: 'Un dado por punto', pone: { porPunto: { dado: 'd6' }, tipoDados: 'dano' } },
  { id: 'salvacion', nombre: 'Salvación', pone: { salvacion: { car: 'des', cd: '8+pb+con' } }, solo: (a) => a.objetivo === 'enemigo' },
  { id: 'condicion', nombre: 'Condición', pone: { condicion: 'derribado' }, solo: (a) => a.objetivo === 'enemigo' },
  { id: 'efecto', nombre: 'Efecto que dura', pone: { efecto: { modificadores: [{ objetivo: 'ca', valor: '1' }], duracion: MINUTO } } },
  { id: 'area', nombre: 'Área', pone: { area: { forma: 'esfera', pies: 20 } } },
  { id: 'radio', nombre: 'A todos los que tenga cerca', pone: { radio: 10 } },
  { id: 'cuantos', nombre: 'Varios objetivos', pone: { cuantos: '2' }, solo: (a) => a.objetivo !== 'yo' },
  { id: 'mueve', nombre: 'Moverse', pone: { mueve: '30' } },
  { id: 'ataques', nombre: 'Ataques de más', pone: { ataques: '1' } },
  { id: 'comunes', nombre: 'Correr, retirarse, esquivar', pone: { comunes: ['retirarse'] } },
  { id: 'quita', nombre: 'Quitar condiciones', pone: { quita: ['envenenado'] }, solo: (a) => a.objetivo !== 'enemigo' },
  { id: 'repone', nombre: 'Recuperar un recurso', pone: {} },
  { id: 'espacio', nombre: 'Gasta un espacio de conjuro', pone: { espacio: 1 } },
  { id: 'coste', nombre: 'Cuesta más usos o puntos', pone: { coste: 2 } },
  { id: 'gasta', nombre: 'Otro coste de acción', pone: { gasta: 'adicional' } },
  { id: 'drena', nombre: 'Recupero el daño que hago', pone: { drena: true }, solo: (a) => a.objetivo === 'enemigo' },
  { id: 'turnoDeMas', nombre: 'Un turno entero de más', pone: { turnoDeMas: true }, solo: (a) => a.objetivo === 'yo' },
  { id: 'resucita', nombre: 'Devuelve la vida', pone: { resucita: true }, solo: (a) => a.objetivo !== 'enemigo' && a.objetivo !== 'yo' },
  { id: 'texto', nombre: 'Su propio texto', pone: { descripcion: '' } },
];
const tiene = (a: AccionCasera, x: Extra) => (x === 'texto' ? a.descripcion != null : a[x] != null);

function CamposAccion({ a, onCambio, recursos, varias }: { a: AccionCasera; onCambio: (a: AccionCasera) => void; recursos: RecursoCasero[]; varias: boolean }) {
  const poner = (c: Partial<AccionCasera>) => onCambio({ ...a, ...c });
  const quitar = (x: Extra) => { const s = { ...a }; delete s[x === 'texto' ? 'descripcion' : x]; if (x === 'dados') { delete s.tipoDados; delete s.etiqueta; } if (x === 'condicion') { delete s.duracionCondicion; delete s.repiteSalvacion; } if (x === 'efecto') delete s.condicionYo; onCambio(s); };
  const equis = (x: Extra) => <button type="button" className="hb-equis" title="Quitar" aria-label="Quitar" onClick={() => quitar(x)}>×</button>;
  const todos = [...recursos.map((r) => ({ id: r.id, nombre: r.nombre || 'Sin nombre' })), ...RECURSOS_OFICIALES];
  const cantidad = a.dados != null || a.porPunto != null;
  return (
    <>
      {varias && <Caja titulo="Nombre de esta opción" ancho={3}><input value={a.nombre ?? ''} maxLength={60} placeholder="El del rasgo" onChange={(e) => poner({ nombre: e.target.value || undefined })} /></Caja>}
      <Caja titulo="A quién" ancho={varias ? 3 : 6} grupo><Casillas una titulo="A quién" valor={[a.objetivo]} opciones={OBJETIVOS_ACCION} onCambio={([objetivo]) => { const s = { ...a, objetivo }; if (objetivo !== 'enemigo') { delete s.salvacion; delete s.condicion; delete s.duracionCondicion; delete s.repiteSalvacion; delete s.drena; } if (objetivo === 'yo') delete s.cuantos; onCambio(s); }} /></Caja>
      {cantidad && (
        <>
          {a.dados != null && <Caja titulo="Cantidad" ancho={3} grupo>{equis('dados')}<CampoFormula titulo="Cantidad" valor={a.dados} onCambio={(dados) => poner({ dados })} /></Caja>}
          {a.porPunto && <Caja titulo="Por cada punto" ancho={3} grupo ayuda="Con un máximo o sin él">{equis('porPunto')}<div className="hb-par"><select aria-label="Dado por punto" value={a.porPunto.dado} onChange={(e) => poner({ porPunto: { ...a.porPunto!, dado: e.target.value } })}>{['d4', 'd6', 'd8', 'd10', 'd12', 'd20'].map((d) => <option key={d} value={d}>1{d}</option>)}</select><input aria-label="Máximo de puntos" value={a.porPunto.tope ?? ''} placeholder="Máximo: pb" onChange={(e) => poner({ porPunto: { ...a.porPunto!, tope: e.target.value || undefined } })} /></div></Caja>}
          <Caja titulo="Qué es" ancho={3} grupo>
            <Casillas una titulo="Qué es" valor={[a.tipoDados ?? 'dano']} opciones={TIPOS} onCambio={([tipoDados]) => poner({ tipoDados, etiqueta: tipoDados === 'dano' ? 'fuego' : undefined })} />
            {(a.tipoDados ?? 'dano') === 'dano' && <SelectorDano valor={a.etiqueta} onCambio={(etiqueta) => poner({ etiqueta })} />}
            {a.tipoDados === 'otra' && <input aria-label="Para qué es el dado" value={a.etiqueta ?? ''} placeholder="Para qué es: a la prueba, turnos…" onChange={(e) => poner({ etiqueta: e.target.value || undefined })} />}
          </Caja>
        </>
      )}
      {a.salvacion && (
        <>
          <Caja titulo="Salvación de" ancho={2} grupo>{equis('salvacion')}<SelectorCar titulo="Salvación de" valor={a.salvacion.car} onCambio={(car) => poner({ salvacion: { ...a.salvacion!, car } })} />
            {cantidad && <label className="hb-si"><input type="checkbox" checked={!!a.salvacion.mitad} onChange={(e) => poner({ salvacion: { ...a.salvacion!, mitad: e.target.checked || undefined } })} />Mitad si la supera</label>}</Caja>
          <Caja titulo="CD" ancho={4} grupo><CampoFormula numero titulo="CD" valor={a.salvacion.cd} onCambio={(cd) => poner({ salvacion: { ...a.salvacion!, cd } })} /></Caja>
        </>
      )}
      {a.condicion != null && (
        <>
          <Caja titulo="Condición que deja" ancho={2} grupo>{equis('condicion')}<SelectorCondicion valor={a.condicion} vacio="Elige una" onCambio={(condicion) => poner({ condicion: condicion ?? '' })} />
            {a.salvacion && <label className="hb-si"><input type="checkbox" checked={!!a.repiteSalvacion} onChange={(e) => poner({ repiteSalvacion: e.target.checked || undefined })} />Repite la salvación cada turno</label>}</Caja>
          <Caja titulo="Cuánto dura" ancho={4} grupo><Duracion valor={a.duracionCondicion ?? MINUTO} onCambio={(duracionCondicion) => poner({ duracionCondicion })} /></Caja>
        </>
      )}
      {a.area && <Caja titulo="Área en el mapa" ancho={6} grupo>{equis('area')}<div className="hb-par"><Casillas una titulo="Forma" valor={[a.area.forma]} opciones={FORMAS.filter((f) => f.id !== 'no') as { id: NonNullable<AccionCasera['area']>['forma']; nombre: string }[]} onCambio={([forma]) => poner({ area: { ...a.area!, forma } })} /><input type="number" aria-label="Pies" min={5} max={500} step={5} value={a.area.pies} onChange={(e) => poner({ area: { ...a.area!, pies: Number(e.target.value) || 5 } })} /><span>pies</span>{a.area.forma === 'linea' && <><input type="number" aria-label="Ancho en pies" min={5} max={60} step={5} value={a.area.ancho ?? 5} onChange={(e) => poner({ area: { ...a.area!, ancho: Number(e.target.value) || 5 } })} /><span>de ancho</span></>}</div></Caja>}
      {a.radio != null && <Caja titulo="A quienes tenga cerca" ancho={3} grupo>{equis('radio')}<div className="hb-par"><input type="number" aria-label="Pies alrededor" min={5} max={300} step={5} value={a.radio} onChange={(e) => poner({ radio: Number(e.target.value) || 5 })} /><span>pies</span><label className="hb-si"><input type="checkbox" checked={!!a.soloContrarios} onChange={(e) => poner({ soloContrarios: e.target.checked || undefined })} />Solo contrarios</label></div></Caja>}
      {a.cuantos != null && <Caja titulo="A cuántos como mucho" ancho={3} grupo>{equis('cuantos')}<CampoFormula numero titulo="A cuántos" valor={a.cuantos} onCambio={(cuantos) => poner({ cuantos })} /></Caja>}
      {a.mueve != null && <Caja titulo="Pies que se mueve" ancho={3} grupo>{equis('mueve')}<CampoFormula numero titulo="Pies" valor={a.mueve} onCambio={(mueve) => poner({ mueve })} /></Caja>}
      {a.ataques != null && <Caja titulo="Ataques de más" ancho={3} grupo>{equis('ataques')}<CampoFormula numero titulo="Ataques" valor={a.ataques} onCambio={(ataques) => poner({ ataques })} /></Caja>}
      {a.comunes && <Caja titulo="Acciones comunes" ancho={3} grupo>{equis('comunes')}<Casillas titulo="Acciones comunes" valor={a.comunes} opciones={COMUNES} onCambio={(comunes) => poner({ comunes })} /></Caja>}
      {a.quita && <Caja titulo="Quita" ancho={3} grupo>{equis('quita')}<div className="hb-fichas">{a.quita.map((q) => <button key={q} type="button" title="Quitar" onClick={() => poner({ quita: a.quita!.filter((y) => y !== q) })}>{mayus(q)} ×</button>)}</div><SelectorCondicion vacio="Añadir…" onCambio={(q) => q && poner({ quita: [...new Set([...a.quita!, q])] })} /></Caja>}
      {a.repone && <Caja titulo="Recupera" ancho={6} grupo>{equis('repone')}<div className="hb-par"><select aria-label="Recurso" value={a.repone.recurso} onChange={(e) => poner({ repone: { ...a.repone!, recurso: e.target.value } })}>{todos.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select><CampoFormula numero titulo="Cuántos" valor={a.repone.cantidad} onCambio={(cantidad) => poner({ repone: { ...a.repone!, cantidad } })} /></div></Caja>}
      {a.espacio != null && <Caja titulo="Espacio de nivel" ancho={2} grupo>{equis('espacio')}<input type="number" aria-label="Nivel del espacio" min={1} max={9} value={a.espacio} onChange={(e) => poner({ espacio: Math.min(9, Math.max(1, Number(e.target.value) || 1)) })} /></Caja>}
      {a.coste != null && <Caja titulo="Usos o puntos que gasta" ancho={2} grupo>{equis('coste')}<input type="number" aria-label="Usos o puntos" min={0} max={20} value={a.coste} onChange={(e) => poner({ coste: Math.max(0, Number(e.target.value) || 0) })} /></Caja>}
      {a.gasta && <Caja titulo="Esta opción cuesta" ancho={3} grupo>{equis('gasta')}<select aria-label="Qué cuesta" value={a.gasta} onChange={(e) => poner({ gasta: e.target.value as AccionCasera['gasta'] })}><option value="accion">Acción</option><option value="adicional">Acción adicional</option><option value="reaccion">Reacción</option><option value="nada">Nada</option></select></Caja>}
      {(['drena', 'turnoDeMas', 'resucita'] as const).filter((k) => a[k]).map((k) => <Caja key={k} titulo={EXTRAS.find((x) => x.id === k)!.nombre} ancho={3} grupo>{equis(k)}<span className="hb-nota">Activado</span></Caja>)}
      {a.efecto && <CamposEfecto a={a} poner={poner} equis={equis('efecto')} />}
      {a.descripcion != null && <Caja titulo="Texto de esta opción" ancho={6} grupo>{equis('texto')}<textarea aria-label="Texto de esta opción" rows={3} value={a.descripcion} onChange={(e) => poner({ descripcion: e.target.value })} /></Caja>}
      <div className="hb-mas" style={{ gridColumn: 'span 6' }}>
        <span>Añadir</span>
        {EXTRAS.filter((x) => !tiene(a, x.id) && (x.solo?.(a) ?? true) && !(x.id === 'dados' && a.porPunto) && !(x.id === 'porPunto' && a.dados != null) && !(x.id === 'repone' && !todos.length)).map((x) => <button key={x.id} type="button" onClick={() => poner(x.id === 'repone' ? { repone: { recurso: todos[0].id, cantidad: '1' } } : x.pone)}>{x.nombre}</button>)}
        <DesdeNivel valor={a.desde} onCambio={(desde) => poner({ desde })} />
      </div>
    </>
  );
}

function CamposEfecto({ a, poner, equis }: { a: AccionCasera; poner: (c: Partial<AccionCasera>) => void; equis: ReactNode }) {
  const e = a.efecto!, fijar = (c: Partial<typeof e>) => poner({ efecto: { ...e, ...c } });
  const t = e.porTurno;
  return (
    <div className="hb-efecto" style={{ gridColumn: 'span 6' }}>
      {equis}
      <div className="hb-rejilla">
        <Caja titulo="Nombre del efecto" ancho={2}><input value={e.nombre ?? ''} maxLength={60} placeholder="El del rasgo" onChange={(x) => fijar({ nombre: x.target.value || undefined })} /></Caja>
        <Caja titulo="Cuánto dura" ancho={4} grupo><Duracion valor={e.duracion} onCambio={(duracion) => fijar({ duracion })} /></Caja>
      </div>
      <span className="hb-k">Mientras dura</span>
      {e.modificadores.map((m, i) => <FilaPasiva key={i} m={m} onCambio={(x) => fijar({ modificadores: cambia(e.modificadores, i, x) ?? [] })} onQuitar={() => fijar({ modificadores: cambia(e.modificadores, i, null) ?? [] })} />)}
      <div className="hb-mas">
        <button type="button" onClick={() => fijar({ modificadores: [...e.modificadores, { objetivo: 'resistencia', texto: 'cortante' }] })}>Otro cambio en la hoja</button>
        {!t && <button type="button" onClick={() => fijar({ porTurno: { momento: 'inicio', formula: '1d6', que: a.objetivo === 'enemigo' ? 'dano' : 'curacion', ...(a.objetivo === 'enemigo' ? { tipoDano: 'fuego' } : {}) } })}>Algo cada turno</button>}
        <label className="hb-si"><input type="checkbox" checked={!!e.concentracion} onChange={(x) => fijar({ concentracion: x.target.checked || undefined })} />Pide concentración</label>
        <label className="hb-si"><input type="checkbox" checked={!!e.acabaAl} onChange={(x) => fijar({ acabaAl: x.target.checked ? 'atacar-o-lanzar' : undefined })} />Acaba al atacar o lanzar</label>
        {a.objetivo !== 'enemigo' && <label className="hb-si">También queda <SelectorCondicion valor={a.condicionYo} vacio="sin condición" titulo="Condición que gana" onCambio={(condicionYo) => poner({ condicionYo })} /></label>}
      </div>
      {t && (
        <div className="hb-rejilla">
          <Caja titulo="Cada turno" ancho={2} grupo><button type="button" className="hb-equis" aria-label="Quitar" title="Quitar" onClick={() => fijar({ porTurno: undefined })}>×</button>
            <select aria-label="Cuándo" value={t.momento} onChange={(x) => fijar({ porTurno: { ...t, momento: x.target.value as 'inicio' | 'fin' } })}><option value="inicio">Al empezar</option><option value="fin">Al terminar</option></select>
            <select aria-label="Qué hace" value={t.que} onChange={(x) => fijar({ porTurno: { ...t, que: x.target.value as typeof t.que } })}><option value="dano">Recibe daño</option><option value="curacion">Se cura</option><option value="temporales">Gana PV temporales</option></select>
            {t.que === 'dano' && <SelectorDano valor={t.tipoDano} onCambio={(tipoDano) => fijar({ porTurno: { ...t, tipoDano } })} />}</Caja>
          <Caja titulo="Cuánto" ancho={4} grupo><CampoFormula titulo="Cuánto cada turno" valor={t.formula} onCambio={(formula) => fijar({ porTurno: { ...t, formula } })} /></Caja>
        </div>
      )}
    </div>
  );
}

function CamposAtaque({ a, onCambio }: { a: AtaqueCasero; onCambio: (a: AtaqueCasero) => void }) {
  const poner = (c: Partial<AtaqueCasero>) => onCambio({ ...a, ...c });
  return (
    <>
      <Caja titulo="Nombre" ancho={2}><input value={a.nombre} maxLength={60} placeholder="El del rasgo" onChange={(e) => poner({ nombre: e.target.value })} /></Caja>
      <Caja titulo="Dado" ancho={2} grupo><CampoFormula titulo="Dado" valor={a.dado} onCambio={(dado) => poner({ dado })} /></Caja>
      <Caja titulo="Tipo" ancho={2} grupo><SelectorDano valor={a.tipoDano} onCambio={(tipoDano) => poner({ tipoDano: tipoDano ?? 'contundente' })} /></Caja>
      <Caja titulo="Ataca y daña con (la mejor)" ancho={3} grupo><CasillasCar titulo="Característica" valor={a.cars} onCambio={(cars) => cars.length && poner({ cars })} /></Caja>
      <Caja titulo="Distancia" ancho={3} grupo>
        <Casillas una titulo="Distancia" valor={[a.rango != null ? 'lejos' : 'cerca']} opciones={[{ id: 'cerca', nombre: 'Cuerpo a cuerpo' }, { id: 'lejos', nombre: 'A distancia' }]} onCambio={([v]) => poner(v === 'lejos' ? { rango: '60/120 pies', alcance: undefined } : { rango: undefined })} />
        {a.rango != null ? <input aria-label="Alcance" value={a.rango} placeholder="60/120 pies" onChange={(e) => poner({ rango: e.target.value })} /> : <div className="hb-par"><input type="number" aria-label="Alcance en pies" min={5} max={60} step={5} value={a.alcance ?? 5} onChange={(e) => poner({ alcance: Number(e.target.value) > 5 ? Number(e.target.value) : undefined })} /><span>pies</span></div>}
      </Caja>
      <DesdeNivel valor={a.desde} onCambio={(desde) => poner({ desde })} />
    </>
  );
}

function CamposGolpe({ g, onCambio }: { g: GolpeCasero; onCambio: (g: GolpeCasero) => void }) {
  const poner = (c: Partial<GolpeCasero>) => onCambio({ ...g, ...c });
  return (
    <>
      <Caja titulo="Cuándo" ancho={2} grupo>
        <select aria-label="Cuándo" value={g.cuando} onChange={(e) => poner({ cuando: e.target.value as GolpeCasero['cuando'] })}><option value="impacto">Al impactar</option><option value="critico">Con un crítico</option></select>
        <select aria-label="Con qué ataques" value={g.con ?? ''} onChange={(e) => poner({ con: (e.target.value || undefined) as GolpeCasero['con'] })}><option value="">Con cualquier ataque</option><option value="cac">Cuerpo a cuerpo</option><option value="dist">A distancia</option></select>
      </Caja>
      <Caja titulo="Daño" ancho={2} grupo><CampoFormula titulo="Daño" valor={g.dados} ejemplo="Sin daño" onCambio={(dados) => poner({ dados: dados || undefined })} />{g.dados && <SelectorDano valor={g.tipoDano} onCambio={(tipoDano) => poner({ tipoDano })} />}</Caja>
      <Caja titulo="Condición y empujón" ancho={2} grupo><SelectorCondicion valor={g.condicion} onCambio={(condicion) => poner({ condicion })} /><div className="hb-par"><input type="number" aria-label="Pies que empuja" min={0} max={60} step={5} value={g.empuje ?? 0} onChange={(e) => poner({ empuje: Number(e.target.value) || undefined })} /><span>pies que empuja</span></div></Caja>
      <Caja titulo="Salvación" ancho={2} grupo>
        <select aria-label="Salvación" value={g.salvacion?.car ?? ''} onChange={(e) => poner({ salvacion: e.target.value ? { cd: '8+pb+con', ...g.salvacion, car: e.target.value as 'fue' } : undefined })}><option value="">Sin salvación</option>{(['fue', 'des', 'con', 'int', 'sab', 'car'] as const).map((k) => <option key={k} value={k}>{abrev([k])}</option>)}</select>
        {g.salvacion && g.dados && <label className="hb-si"><input type="checkbox" checked={!!g.salvacion.mitad} onChange={(e) => poner({ salvacion: { ...g.salvacion!, mitad: e.target.checked || undefined } })} />Mitad si la supera</label>}
      </Caja>
      {g.salvacion && <Caja titulo="CD" ancho={4} grupo><CampoFormula numero titulo="CD" valor={g.salvacion.cd} onCambio={(cd) => poner({ salvacion: { ...g.salvacion!, cd } })} /></Caja>}
      <DesdeNivel valor={g.desde} onCambio={(desde) => poner({ desde })} />
    </>
  );
}

const PIEZAS_RESPUESTA: { id: RespuestaCasera['pieza']; nombre: string }[] = [{ id: 'sumar', nombre: 'Le suma' }, { id: 'restar', nombre: 'Le resta' }, { id: 'repetir', nombre: 'La repite' }, { id: 'repetir-mejor', nombre: 'La repite y se queda la mejor' }, { id: 'repetir-peor', nombre: 'La repite y se queda la peor' }, { id: 'ventaja', nombre: 'Le da ventaja' }, { id: 'desventaja', nombre: 'Le da desventaja' }, { id: 'valor', nombre: 'La deja en' }];
function CamposRespuesta({ x, onCambio }: { x: RespuestaCasera; onCambio: (x: RespuestaCasera) => void }) {
  const poner = (c: Partial<RespuestaCasera>) => onCambio({ ...x, ...c });
  return (
    <>
      <Caja titulo="Qué tirada" ancho={2}><select value={x.tirada} onChange={(e) => poner({ tirada: e.target.value as RespuestaCasera['tirada'] })}><option value="d20">Cualquier d20</option><option value="ataque">Un ataque</option><option value="salvacion">Una salvación</option><option value="prueba">Una prueba</option></select></Caja>
      <Caja titulo="De quién" ancho={2}><select value={x.de} onChange={(e) => poner({ de: e.target.value as RespuestaCasera['de'] })}><option value="mia">Mía</option><option value="aliado">De un aliado</option><option value="enemigo">De un enemigo</option><option value="cualquiera">De cualquiera</option></select></Caja>
      <Caja titulo="Contra quién" ancho={2}><select value={x.contra ?? ''} onChange={(e) => poner({ contra: (e.target.value || undefined) as RespuestaCasera['contra'] })}><option value="">Da igual</option><option value="mi">Contra mí</option><option value="aliado">Contra un aliado</option></select></Caja>
      <Caja titulo="Qué le hace" ancho={2}><select value={x.pieza} onChange={(e) => poner({ pieza: e.target.value as RespuestaCasera['pieza'] })}>{PIEZAS_RESPUESTA.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></Caja>
      {['sumar', 'restar', 'valor'].includes(x.pieza) && <Caja titulo="Cuánto" ancho={4} grupo><CampoFormula titulo="Cuánto" valor={x.cantidad} onCambio={(cantidad) => poner({ cantidad })} /></Caja>}
      <div className="hb-mas" style={{ gridColumn: 'span 6' }}>
        <label className="hb-si"><input type="checkbox" checked={!!x.reaccion} onChange={(e) => poner({ reaccion: e.target.checked || undefined })} />Gasta la reacción</label>
        <label className="hb-si"><input type="checkbox" checked={!!x.soloSiCambia} onChange={(e) => poner({ soloSiCambia: e.target.checked || undefined })} />Preguntar solo si puede cambiar el resultado</label>
      </div>
    </>
  );
}

function CamposConjuros({ l, onCambio, cat }: { l: ConjuroCasero[]; onCambio: (l: ConjuroCasero[]) => void; cat: Catalogo | null }) {
  const [q, setQ] = useState('');
  const n = sinAcentos(q.trim());
  const van = useMemo(() => (cat && n ? cat.conjuros.filter((x) => sinAcentos(x.nombre).includes(n) && !l.some((y) => y.id === x.id)).slice(0, 8) : []), [cat, n, l]);
  return (
    <div style={{ gridColumn: 'span 6' }} className="hb-conjuros">
      {l.map((c, i) => {
        const x = cat?.conjuros.find((y) => y.id === c.id), poner = (d: Partial<ConjuroCasero>) => onCambio(l.map((y, j) => (j === i ? { ...y, ...d } : y)));
        return (
          <div key={c.id} className="hb-conjuro">
            <Imagen src={x?.iconoUrl} alt="" siFalla={<span />} /><b>{c.nombre}</b>
            <select aria-label="Cómo lo tiene" value={c.modo} onChange={(e) => poner({ modo: e.target.value as ConjuroCasero['modo'], ...(e.target.value === 'usos' ? { usos: c.usos ?? '1', recarga: c.recarga ?? 'Descanso largo' } : {}) })}><option value="preparado">Siempre preparado</option><option value="voluntad">A voluntad, sin gastar</option><option value="usos">Sin gastar, unas veces</option></select>
            {c.modo === 'usos' && <><CampoFormula numero titulo="Veces" valor={c.usos} onCambio={(usos) => poner({ usos })} /><Recarga valor={c.recarga} onCambio={(recarga) => poner({ recarga })} /></>}
            <DesdeNivel valor={c.desde} onCambio={(desde) => poner({ desde })} />
            <button type="button" className="ibtn" aria-label={`Quitar ${c.nombre}`} onClick={() => onCambio(l.filter((_, j) => j !== i))}><Icono d={UI.cruz} size={12} /></button>
          </div>
        );
      })}
      <input value={q} placeholder={cat ? 'Busca un conjuro por su nombre en inglés: Shield, Misty Step…' : 'Abriendo el compendio…'} disabled={!cat} aria-label="Buscar un conjuro" onChange={(e) => setQ(e.target.value)} />
      {van.length > 0 && <div className="hb-fichas">{van.map((x) => <button key={x.id} type="button" onClick={() => { onCambio([...l, { id: x.id, nombre: x.nombre, modo: x.conjuro.nivel ? 'preparado' : 'voluntad' }]); setQ(''); }}>{x.iconoUrl && <img src={x.iconoUrl} alt="" />}{x.nombre} <i>{x.conjuro.nivel ? `nivel ${x.conjuro.nivel}` : 'truco'}</i></button>)}</div>}
      {!!n && cat && !van.length && <small>Ninguno se llama así.</small>}
    </div>
  );
}

export function Recarga({ valor = 'Descanso largo', onCambio, vacio }: { /** Solo se llena jugando. */ vacio?: boolean; valor?: string; onCambio: (v: string) => void }) {
  return <select aria-label="Cuándo vuelven" disabled={vacio} value={vacio ? '' : valor} onChange={(e) => onCambio(e.target.value)}><option>Descanso corto</option><option>Descanso largo</option><option value="">No vuelven solos</option></select>;
}

const COSTES_RASGO = [{ id: '', nombre: 'Nada' }, ...ACCIONES.map((a) => ({ id: a.texto, nombre: a.texto, icono: <img src={a.src} alt="" /> }))];

/** El menú de piezas: qué sabe hacer un rasgo. */
function MenuPiezas({ onElegir }: { onElegir: (id: string) => void }) {
  return (
    <div className="hb-menu">
      {GRUPOS_CASEROS.map((g) => (
        <section key={g.id}>
          <h5>{g.nombre}<small>{g.ayuda}</small></h5>
          <div>{PIEZAS_CASERAS.filter((x) => x.grupo === g.id).map((x) => <button key={x.id} type="button" onClick={() => onElegir(x.id)}><img src={iconoBg3Archivo(x.icono) ?? ''} alt="" /><span><b>{x.nombre}</b><small>{x.ayuda}</small></span></button>)}</div>
        </section>
      ))}
    </div>
  );
}

/** Cómo saldrá en la mesa a ese nivel. */
function EnLaMesa({ r, recursos, desde }: { r: RasgoCasero; recursos: RecursoCasero[]; desde?: number }) {
  const tabla = useContext(Escalas);
  const [nivel, setNivel] = useState(Math.max(1, desde ?? r.nivel));
  const c = contextoDePrueba(nivel, deEscalas(tabla)), modos = modoDeRasgo(r);
  const vale = (x: { desde?: number; hasta?: number }) => (x.desde ?? 1) <= nivel && nivel <= (x.hasta ?? 20);
  const recurso = r.recurso && (recursos.find((x) => x.id === r.recurso!.id)?.nombre ?? RECURSOS_OFICIALES.find((x) => x.id === r.recurso!.id)?.nombre);
  const pas = (m: PasivaCasera) => { const d = DEF_OBJETIVO[m.objetivo as ObjetivoMod], n = tirable(m.dado ?? m.valor, c) ?? ''; return `${d?.nombre ?? m.objetivo}${n ? ` ${m.fijar ? '' : /^-/.test(n) ? '' : '+'}${n}` : ''}${m.texto ? ` ${m.texto}` : ''}`; };
  return (
    <aside className="hb-mesa" aria-label="Cómo queda">
      <header>
        <span className="hb-mesa-ic"><IconoRasgo h={{ nombre: r.nombre, tipo: 'homebrew', iconoUrl: r.iconoUrl, icono: r.icono }} tam={64} /></span>
        <div><b>{r.nombre || 'Sin nombre'}</b><small>{[r.coste, r.usos ? `${cuantos(tirable(r.usos.max, c) ?? 0, 'uso', 'usos')}${r.usos.recarga ? ` por ${r.usos.recarga.toLowerCase()}` : ''}` : '', recurso ? `${r.recurso!.coste} de ${recurso}` : ''].filter(Boolean).join(' · ') || 'Sin coste'}</small></div>
      </header>
      <label className="hb-mesa-nivel">A nivel <b>{nivel}</b><input type="range" min={1} max={20} value={nivel} aria-label="Nivel de la muestra" onChange={(e) => setNivel(Number(e.target.value))} /></label>
      <ul>
        {(r.acciones ?? []).filter(vale).map((a) => <li key={a.id}>{(r.acciones!.length > 1 || a.nombre) && <b>{a.nombre || r.nombre}: </b>}{lemaDeAccion(a, c)}</li>)}
        {(r.ataques ?? []).filter(vale).map((a) => <li key={a.id}><b>{a.nombre || r.nombre || 'Ataque'}:</b> {tirable(a.dado, c) ?? '0'} {a.tipoDano}, con {abrev(a.cars)}</li>)}
        {(r.golpes ?? []).filter(vale).map((g) => <li key={g.id}><b>{g.cuando === 'critico' ? 'Con un crítico' : 'Al impactar'}:</b> {[g.dados && `${tirable(g.dados, c)} ${g.tipoDano ?? ''}`, g.condicion && `deja ${g.condicion}`, g.empuje && `empuja ${g.empuje} pies`, g.salvacion && `salvación de ${abrev([g.salvacion.car])}`].filter(Boolean).join(', ') || 'nada todavía'}</li>)}
        {(r.pasivas ?? []).filter(vale).map((m, i) => <li key={i}>{pas(m)}{m.condicion ? ` (${m.condicion.toLowerCase()})` : ''}</li>)}
        {(r.respuestas ?? []).map((x, i) => <li key={i}><b>Salta con una tirada:</b> {PIEZAS_RESPUESTA.find((p) => p.id === x.pieza)!.nombre.toLowerCase()} {tirable(x.cantidad, c)}</li>)}
        {(r.conjuros ?? []).filter(vale).map((x) => <li key={x.id}><b>Conjuro:</b> {x.nombre}</li>)}
      </ul>
      <p className={`hb-modo ${modos.includes('nota') ? 'nota' : ''}`}>{modos.includes('nota') ? 'De momento es solo texto: añádele una pieza para que haga algo solo.' : [modos.includes('boton') && 'Sale en la barra con su botón.', modos.includes('solo') && 'Lo pasivo se aplica solo.'].filter(Boolean).join(' ')}</p>
      <small>Las cuentas usan un +3 en cada característica; en la ficha van con las del personaje.</small>
    </aside>
  );
}

export function EditorRasgo({ r, onCambio, recursos = [], cat, minimo = 1, sinNivel, nivelPj, pie, onPreparando }: {
  r: RasgoCasero; onCambio: (r: RasgoCasero) => void; recursos?: RecursoCasero[]; cat: Catalogo | null;
  minimo?: number;
  /** Un rasgo suelto no se gana a un nivel. */
  sinNivel?: boolean;
  /** El nivel de quien lo lleva: «Así queda» empieza por él. */
  nivelPj?: number;
  /** Botones de debajo de la muestra (borrar, duplicar). */
  pie?: ReactNode;
  onPreparando?: (si: boolean) => void;
}) {
  const poner = (c: Partial<RasgoCasero>) => onCambio({ ...r, ...c });
  const [menu, setMenu] = useState(false);
  const modo = r.recurso ? 'recurso' : r.usos ? 'usos' : 'libre';
  const hay = !!(r.acciones?.length || r.pasivas?.length || r.ataques?.length || r.golpes?.length || r.respuestas?.length || r.conjuros);
  const elegir = (id: string) => { const x = PIEZAS_CASERAS.find((y) => y.id === id)!;
    // Sin icono elegido se queda el de su primera pieza, que dice más que el genérico
    onCambio({ ...conPieza(r, x, nuevoIdCasero()), ...(!r.icono && !r.iconoUrl ? { icono: claveIconoBg3(x.icono) } : {}) }); setMenu(false); };
  return (
    <div className="hb-rasgo">
      <div className="hb-rasgo-cuerpo">
        <section className="hb-rejilla">
          <Caja titulo="Nombre" ancho={sinNivel ? 6 : 5}><input value={r.nombre} maxLength={80} autoFocus={!r.nombre} placeholder="Explosión carmesí" onChange={(e) => poner({ nombre: e.target.value })} /></Caja>
          {!sinNivel && <Caja titulo="Nivel"><input type="number" min={minimo} max={20} value={r.nivel} onChange={(e) => poner({ nivel: Math.min(20, Math.max(minimo, Math.floor(Number(e.target.value)) || minimo)) })} /></Caja>}
          <Caja titulo="Su icono" ancho={6} grupo><ImagenCasera titulo="Icono del rasgo" x={r} onCambio={poner} onPreparando={onPreparando} /></Caja>
          <Caja titulo="Cómo se siente" ancho={6}><input value={r.sabor ?? ''} maxLength={300} placeholder="Una línea de ambientación: el aire sabe a hierro y tus venas brillan" onChange={(e) => poner({ sabor: e.target.value || undefined })} /></Caja>
          <Caja titulo="Qué hace" ancho={6} ayuda={r.delManual ? (r.nombre.trim() === r.delManual.nombre ? `Es de ${r.delManual.de}: funciona igual que allí mientras conserve su nombre.` : `Con otro nombre ya no hace solo lo de «${r.delManual.nombre}»: añádele piezas o devuélveselo.`) : undefined}><textarea rows={4} maxLength={6000} value={r.descripcion ?? ''} placeholder="El texto del rasgo, como lo leería el resto de la mesa" onChange={(e) => poner({ descripcion: e.target.value || undefined })} /></Caja>
        </section>
        {(r.acciones ?? []).map((a, i) => <Pieza key={a.id} icono={a.objetivo === 'enemigo' ? 'burning-hands' : 'aid'} titulo={a.nombre || (r.acciones!.length > 1 ? `Opción ${i + 1}` : 'Al usarlo')} lema={r.acciones!.length > 1 && !i ? 'Al usarlo se elige una de sus opciones' : undefined} onQuitar={() => poner({ acciones: cambia(r.acciones, i, null) })}><CamposAccion a={a} varias={r.acciones!.length > 1} recursos={recursos} onCambio={(x) => poner({ acciones: cambia(r.acciones, i, x) })} /></Pieza>)}
        {(r.ataques ?? []).map((a, i) => <Pieza key={a.id} icono="claws-bear" titulo="Ataque propio" onQuitar={() => poner({ ataques: cambia(r.ataques, i, null) })}><CamposAtaque a={a} onCambio={(x) => poner({ ataques: cambia(r.ataques, i, x) })} /></Pieza>)}
        {(r.golpes ?? []).map((g, i) => <Pieza key={g.id} icono="crippling-strike" titulo="Con sus armas" onQuitar={() => poner({ golpes: cambia(r.golpes, i, null) })}><CamposGolpe g={g} onCambio={(x) => poner({ golpes: cambia(r.golpes, i, x) })} /></Pieza>)}
        {(r.respuestas ?? []).map((x, i) => <Pieza key={i} icono="cutting-words" titulo="Cambia una tirada" onQuitar={() => poner({ respuestas: cambia(r.respuestas, i, null) })}><CamposRespuesta x={x} onCambio={(y) => poner({ respuestas: cambia(r.respuestas, i, y) })} /></Pieza>)}
        {!!r.pasivas?.length && <section className="hb-pieza"><header><img src={iconoBg3Archivo('armour-class') ?? ''} alt="" /><span><b>Siempre puesto</b><small>Cambia la hoja mientras tenga el rasgo</small></span></header>{r.pasivas.map((m, i) => <FilaPasiva key={i} m={m} conNivel onCambio={(x) => poner({ pasivas: cambia(r.pasivas, i, x) })} onQuitar={() => poner({ pasivas: cambia(r.pasivas, i, null) })} />)}</section>}
        {r.conjuros && <Pieza icono="book-of-ancient-secrets" titulo="Conjuros que da" onQuitar={() => poner({ conjuros: undefined })}><CamposConjuros l={r.conjuros} cat={cat} onCambio={(conjuros) => poner({ conjuros })} /></Pieza>}

        {hay && !menu ? <button type="button" className="btn sec hb-anadir" onClick={() => setMenu(true)}><Icono d={UI.mas} size={14} />Que haga algo más</button> : (
          <section className="hb-que"><h4>Añádele una pieza{hay && <button type="button" className="enlace" onClick={() => setMenu(false)}>Cerrar</button>}</h4><MenuPiezas onElegir={elegir} /></section>
        )}
        {hay && (
          <section className="hb-rejilla hb-gasto">
            <Caja titulo="Usarlo cuesta" ancho={6} grupo><Casillas una titulo="Usarlo cuesta" valor={[COSTES_RASGO.some((c) => c.id === (r.coste ?? '')) ? r.coste ?? '' : '']} opciones={COSTES_RASGO} onCambio={([c]) => poner({ coste: c || undefined })} /></Caja>
            <Caja titulo="Cuántas veces" ancho={6} grupo>
              <Casillas una titulo="Cuántas veces" valor={[modo]} opciones={[{ id: 'libre', nombre: 'Sin límite' }, { id: 'usos', nombre: 'Unas veces por descanso' }, { id: 'recurso', nombre: 'Gasta un recurso' }]}
                onCambio={([m]) => poner(m === 'libre' ? { usos: undefined, recurso: undefined } : m === 'usos' ? { usos: r.usos ?? { max: 'pb', recarga: 'Descanso largo' }, recurso: undefined } : { usos: undefined, recurso: r.recurso ?? { id: recursos[0]?.id ?? RECURSOS_OFICIALES[0].id, coste: 1 } })} />
              {r.usos && <div className="hb-par"><CampoFormula numero titulo="Veces" valor={r.usos.max} onCambio={(max) => poner({ usos: { ...r.usos!, max } })} /><Recarga valor={r.usos.recarga} onCambio={(recarga) => poner({ usos: { ...r.usos!, recarga } })} /></div>}
              {r.recurso && <div className="hb-par"><input type="number" aria-label="Cuánto gasta" min={0} max={30} value={r.recurso.coste} onChange={(e) => poner({ recurso: { ...r.recurso!, coste: Math.max(0, Number(e.target.value) || 0) } })} /><span>de</span>
                <select aria-label="De qué recurso" value={r.recurso.id} onChange={(e) => poner({ recurso: { ...r.recurso!, id: e.target.value } })}>{!!recursos.length && <optgroup label="De tu clase">{recursos.map((x) => <option key={x.id} value={x.id}>{x.nombre || 'Sin nombre'}</option>)}</optgroup>}<optgroup label="Del manual">{RECURSOS_OFICIALES.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</optgroup></select></div>}
            </Caja>
          </section>
        )}
      </div>
      <div className="hb-rasgo-lado"><EnLaMesa r={r} recursos={recursos} desde={nivelPj} />{pie}</div>
    </div>
  );
}
