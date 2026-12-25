// La pestaña «Criaturas» del borde (solo el Máster, M-2; diseno/Fichas.dc.html §2): el bestiario de la campaña con un
// buscador, para arrastrar criaturas al mapa (o ponerlas en el centro de la vista con su botón, en tableta). Al soltar
// sale el cuadrito de cuántas y si entran escondidas (CapaFichas). Y el bloque de una criatura del mapa, que abre el
// doble clic en su ficha: lo justo para jugarla sin salir del tablero.

import { useMemo, useState } from 'react';
import { fichaParaBestiario, yaEnBestiario, type EntradaCriatura } from '../../domain/compendioCriaturas';
import { edicionDe } from '../../domain/ediciones';
import { actorDe, normalizar } from '../../domain/actor';
import { tiradasDe } from '../../domain/habilidades';
import { herramientasDe } from '../../domain/herramientas';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { useChat } from '../chatCtx';
import { TiradasCriatura } from '../HabilidadCriatura';
import { BotonMostrarEnRegistro, Icono } from '../piezas';
import { UI } from '../iconos';
import { Token } from '../Token';
import { propsArrastrar } from './CapaFichas';
import { useBuscarCompendio } from './buscarCriaturas';
import { CajonEncuentros } from './CajonEncuentros';
import type { EscenaEncuentro } from '../../domain/encuentrosPreparados';
import { DefensasBg3 } from '../danoBg3';
import { TallerCriatura } from '../criatura/TallerCriatura';

interface PropsCajon {
  escenaId: string | undefined;
  onPoner: (criaturaId: string) => void;
  onSacar: (x: EscenaEncuentro, alCombate: boolean) => boolean;
  onVerEscena: (id: string) => void;
}

/** Las criaturas sueltas y los encuentros preparados, cada cosa en su pestaña. */
export function CajonCriaturas({ escenaId, onPoner, onSacar, onVerEscena }: PropsCajon) {
  const [que, setQue] = useState<'criaturas' | 'encuentros'>('criaturas');
  return (
    <div className="mesa-cri cb">
      <div className="cb-pestanas" role="tablist" aria-label="Criaturas y encuentros">
        <button type="button" role="tab" aria-selected={que === 'criaturas'} className={que === 'criaturas' ? 'on' : ''} onClick={() => setQue('criaturas')}>Criaturas</button>
        <button type="button" role="tab" aria-selected={que === 'encuentros'} className={que === 'encuentros' ? 'on' : ''} onClick={() => setQue('encuentros')}>Encuentros</button>
      </div>
      {que === 'criaturas' ? <ListaCriaturas escenaId={escenaId} onPoner={onPoner} /> : <CajonEncuentros escenaId={escenaId} onSacar={onSacar} onVerEscena={onVerEscena} />}
    </div>
  );
}

function ListaCriaturas({ escenaId, onPoner }: Pick<PropsCajon, 'escenaId' | 'onPoner'>) {
  const { estado, guardarCriatura } = useCofre();
  const avisarCompendio = useAvisar();
  const [buscar, setBuscar] = useState('');
  // Al buscar, también en el compendio oficial: la que no está en el bestiario se añade y se pone en el mapa con un clic,
  // sin ir a la pantalla del Compendio
  const { buscando, cargado: compendio, delCompendio, yaSale } = useBuscarCompendio(estado, buscar, edicionDe(estado));
  const traer = (e: EntradaCriatura) => {
    const ya = yaEnBestiario(estado.bestiario, e);
    if (ya) { onPoner(ya.id); return; }
    const r = guardarCriatura(fichaParaBestiario(e));
    if (!r.ok) { avisarCompendio(r.motivo, true); return; }
    // La criatura nueva entra en el estado en el siguiente pintado: entonces se pone en el mapa
    requestAnimationFrame(() => onPoner(r.id));
  };
  const criaturas = useMemo(() => {
    const q = normalizar(buscar);
    return (estado.bestiario ?? []).filter((c) => !yaSale(c) && (!q || normalizar(c.nombre).includes(q))).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [estado.bestiario, buscar, yaSale]);
  // Cuántas de cada una hay ya en esta escena
  const fichas = estado.fichas;
  const instancias = estado.instancias;
  const enMapa = useMemo(() => {
    const n = new Map<string, number>();
    const criaturasPorInstancia = new Map((instancias ?? []).map((i) => [i.id, i.criaturaId] as const));
    for (const f of fichas ?? []) {
      if (f.escenaId !== escenaId) continue;
      const criaturaId = criaturasPorInstancia.get(f.actorId);
      if (criaturaId) n.set(criaturaId, (n.get(criaturaId) ?? 0) + 1);
    }
    return n;
  }, [fichas, instancias, escenaId]);
  return (
    <>
      <label className="mesa-cri-buscar">
        <span className="sr-only">Buscar en el bestiario y en el compendio</span>
        <input type="search" placeholder="Buscar (bestiario y compendio)…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </label>
      {!escenaId && <p className="mesa-vacio">Abre una escena para poner criaturas en ella.</p>}
      {escenaId && criaturas.length === 0 && !delCompendio.length && (
        <p className="mesa-vacio">{buscando && !compendio ? 'Buscando en el compendio…' : (estado.bestiario ?? []).length || buscando ? 'Ninguna se llama así.' : 'El bestiario está vacío: escribe arriba el nombre de una criatura (en inglés) para traerla del compendio.'}</p>
      )}
      <ul className="mesa-cri-lista">
        {escenaId && criaturas.map((c) => {
          const n = enMapa.get(c.id) ?? 0;
          const datos = [c.tamano, c.desafio ? `VD ${c.desafio}` : '', c.ca ? `CA ${c.ca}` : ''].filter(Boolean).join(' · ');
          return (
            <li key={c.id} {...propsArrastrar({ criatura: c.id })} title={`Arrastra ${c.nombre} al mapa`}>
              <Token nombre={c.nombre} token={c.tokenUrl} tam={36} pv={1} max={1} modoVida="oculta" bando={c.actitud === 'agresiva' ? 'enemigo' : c.actitud === 'no agresiva' ? 'aliado' : 'neutral'} />
              <span className="tx"><b>{c.nombre}</b>{datos && <span>{datos}</span>}{n > 0 && <span className="ya">{n} en el mapa</span>}</span>
              <button type="button" className="btn sec peq" onClick={() => onPoner(c.id)} aria-label={`Poner ${c.nombre} en el centro del mapa`}>Al mapa</button>
            </li>
          );
        })}
      </ul>
      {escenaId && delCompendio.length > 0 && (
        <>
          <div className="mesa-cri-sub">Del compendio · {edicionDe(estado)}</div>
          <ul className="mesa-cri-lista comp">
            {delCompendio.map((e) => {
              const f = e.ficha;
              const n = enMapa.get(yaEnBestiario(estado.bestiario, e)?.id ?? '') ?? 0;
              const datos = [f.tamano, f.desafio ? `VD ${f.desafio}` : '', f.ca ? `CA ${f.ca}` : ''].filter(Boolean).join(' · ');
              return (
                <li key={e.clave} title={`${f.nombre} · ${e.libro}`}>
                  <Token nombre={f.nombre} token={f.tokenUrl} tam={36} pv={1} max={1} modoVida="oculta" bando="enemigo" />
                  <span className="tx"><b>{f.nombre}</b><span>{datos || e.libro}{n > 0 && <> · <b className="cep-ya">{n} en el mapa</b></>}</span></span>
                  <button type="button" className="btn sec peq" onClick={() => traer(e)} aria-label={`Traer ${f.nombre} del compendio y ponerla en el mapa`}>Al mapa</button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

/** El bloque de una criatura del mapa (doble clic en su ficha, el Máster). */
export function PanelCriatura({ instanciaId, onCerrar }: { instanciaId: string; onCerrar: () => void }) {
  const { estado, rol, escribir } = useCofre();
  const chat = useChat();
  const avisar = useAvisar();
  const [taller, setTaller] = useState(false);
  const publicar = rol?.tipo === 'dm' && herramientasDe(estado).registro;
  const a = actorDe(estado, instanciaId);
  const i = (estado.instancias ?? []).find((x) => x.id === instanciaId);
  if (!a || !i) return <div className="mesa-cri"><p className="mesa-vacio">Esa criatura ya no está.</p><button type="button" className="btn sec peq" onClick={onCerrar}>Cerrar</button></div>;
  const c = a.plantilla;
  const vel = Object.entries(a.velocidad).map(([k, v]) => (k === 'caminar' ? `${v} pies` : `${k} ${v} pies`)).join(', ');
  const fila = (t: string, v: string | number | undefined) => (v === undefined || v === '' ? null : <div className="fila"><dt>{t}</dt><dd>{v}</dd></div>);
  return (
    <div className="mesa-cri bloque">
      <div className="mesa-cri-cab">
        <b title={a.nombre}>{a.nombre}</b>
        {i.criaturaId && <button type="button" className="btn sec peq" onClick={() => setTaller(true)}>Ficha completa</button>}
        <button type="button" className="mesa-cri-x" aria-label="Cerrar" title="Cerrar (Esc)" onClick={onCerrar}><Icono d={UI.cruz} size={14} /></button>
      </div>
      {c && <p className="mesa-pista">{[c.tamano, c.tipo, c.alineamiento].filter(Boolean).join(', ')}</p>}
      <DefensasBg3 resistencias={a.resistencias} inmunidades={a.inmunidades} vulnerabilidades={a.vulnerabilidades} tam={26} />
      {taller && i.criaturaId && <TallerCriatura criaturaId={i.criaturaId} instanciaId={i.id} onCerrar={() => setTaller(false)} />}
      <dl className="mesa-cri-datos">
        {fila('Clase de armadura', a.ca)}
        {fila('Puntos de golpe', `${Math.max(0, a.pvActual)} de ${a.pvMax}${a.pvTemporales ? ` (+${a.pvTemporales})` : ''}`)}
        {fila('Velocidad', vel)}
        {fila('Condiciones', [...a.condiciones, ...(a.agotamiento ? [`Agotamiento ${a.agotamiento}`] : [])].join(', '))}
        {fila('Resistencias', a.resistencias.join(', '))}
        {fila('Inmunidades', a.inmunidades.join(', '))}
        {fila('Sentidos', c?.sentidos)}
        {fila('Desafío', c?.desafio)}
        {fila('Notas', i.notasDm)}
      </dl>
      {!!c?.habilidades?.length && (
        <ul className="mesa-cri-habs">
          {c.habilidades.map((h) => {
            const descripcion = h.descripcion?.trim() || h.detalle?.trim();
            const nombre = h.nombre?.trim() || (descripcion ? 'Habilidad sin nombre' : 'Sin descubrir');
            return (
              <li key={h.id}>
                <div className="mesa-cri-habilidad">
                  <b>{nombre}.</b> {descripcion}
                  {publicar && <TiradasCriatura h={h} origen={a} />}
                </div>
                {publicar && (h.nombre?.trim() || descripcion) && (
                  <BotonMostrarEnRegistro nombre={nombre} onMostrar={() => {
                    const habilidadId = tiradasDe(h).length ? h.id : undefined;
                    escribir({ tipo: 'habilidad', autor: a.nombre, quien: a.id, soloMostrar: true, habilidad: { nombre, descripcion, mecanica: 'texto', habilidadId } });
                    chat.abrir('registro');
                    avisar(`${nombre}: enviado al registro`);
                  }} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
