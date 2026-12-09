// La pestaña «Criaturas» del borde (solo el Máster, M-2; diseno/Fichas.dc.html §2): el bestiario de la campaña con un
// buscador, para arrastrar criaturas al mapa (o ponerlas en el centro de la vista con su botón, en tableta). Al soltar
// sale el cuadrito de cuántas y si entran escondidas (CapaFichas). Y el bloque de una criatura del mapa, que abre el
// doble clic en su ficha: lo justo para jugarla sin salir del tablero.

import { useMemo, useState } from 'react';
import { actorDe, normalizar } from '../../domain/actor';
import { tiradasDe } from '../../domain/habilidades';
import { herramientasDe } from '../../domain/herramientas';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { useChat } from '../chatCtx';
import { TiradasCriatura } from '../HabilidadCriatura';
import { BotonMostrarEnRegistro } from '../piezas';
import { Token } from '../Token';
import { propsArrastrar } from './CapaFichas';
import { DefensasBg3 } from '../danoBg3';
import { TallerCriatura } from '../criatura/TallerCriatura';

export function CajonCriaturas({ escenaId, onPoner }: { escenaId: string | undefined; onPoner: (criaturaId: string) => void }) {
  const { estado } = useCofre();
  const [buscar, setBuscar] = useState('');
  const criaturas = useMemo(() => {
    const q = normalizar(buscar);
    return (estado.bestiario ?? []).filter((c) => !q || normalizar(c.nombre).includes(q)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [estado.bestiario, buscar]);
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
    <div className="mesa-cri">
      <div className="mesa-cri-cab"><b>Criaturas</b></div>
      <label className="mesa-cri-buscar">
        <span className="sr-only">Buscar en el bestiario</span>
        <input type="search" placeholder="Buscar en el bestiario…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </label>
      {!escenaId && <p className="mesa-vacio">Abre una escena para poner criaturas en ella.</p>}
      {escenaId && criaturas.length === 0 && (
        <p className="mesa-vacio">{(estado.bestiario ?? []).length ? 'Ninguna se llama así.' : 'El bestiario está vacío: añade criaturas en Bestiario.'}</p>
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
    </div>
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
        <b>{a.nombre}</b>
        {i.criaturaId && <button type="button" className="btn sec peq" onClick={() => setTaller(true)}>Ficha completa</button>}
        <button type="button" className="btn sec peq" onClick={onCerrar}>Cerrar</button>
      </div>
      {c && <p className="mesa-pista">{[c.tamano, c.tipo, c.alineamiento].filter(Boolean).join(', ')}</p>}
      <DefensasBg3 resistencias={a.resistencias} inmunidades={a.inmunidades} vulnerabilidades={a.vulnerabilidades} tam={26} />
      {taller && i.criaturaId && <TallerCriatura criaturaId={i.criaturaId} instanciaId={i.id} onCerrar={() => setTaller(false)} />}
      <dl className="mesa-cri-datos">
        {fila('Clase de armadura', a.ca)}
        {fila('Puntos de vida', `${Math.max(0, a.pvActual)} de ${a.pvMax}${a.pvTemporales ? ` (+${a.pvTemporales})` : ''}`)}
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
