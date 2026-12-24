// La ventana de «Texto para una IA»: el personaje entero (o el grupo, con su poder delante) en texto plano, para copiarlo
// o bajarlo en un .txt. Se ve antes de llevárselo. Los textos del compendio se cargan aquí, solo al abrirla: completan
// los rasgos que la ficha guarda cortados. Sin conexión, vale lo que hay en la ficha y se dice.

import { useEffect, useMemo, useRef, useState } from 'react';
import { cargarTextosReglas } from '../data/compendio';
import { actorDe } from '../domain/actor';
import { exportarGrupo, exportarPersonaje, indiceTextos, nombreArchivoIA, type IndiceTextos } from '../domain/exportarIA';
import { primerNombre } from '../domain/reglas';
import { useCofre } from '../store/cofre';
import '../styles/exportarIA.css';
import { descargarTexto } from './Campana';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import type { QueExportar } from './exportarIACtx';
import { Esquinas } from './piezas';
import { Token } from './Token';

export function ExportarIA({ que, onCerrar, onAviso }: { que: QueExportar; onCerrar: () => void; onAviso: (texto: string, error?: boolean) => void }) {
  const { estado, actor, rol } = useCofre();
  const [textos, setTextos] = useState<IndiceTextos | 'sin' | null>(null);
  const [faltan, setFaltan] = useState<string[]>([]);
  const caja = useRef<HTMLTextAreaElement>(null);
  useEscape(onCerrar);
  useEffect(() => {
    let vivo = true;
    cargarTextosReglas().then((l) => vivo && setTextos(indiceTextos(l)), () => vivo && setTextos('sin'));
    return () => { vivo = false; };
  }, []);

  const esDm = rol?.tipo === 'dm';
  const grupo = que === 'grupo';
  const suyo = grupo ? undefined : estado.personajes.find((p) => p.id === que.personajeId);
  const texto = useMemo(() => {
    if (!textos) return '';
    const op = { actor, esDm, textos: textos === 'sin' ? undefined : textos };
    if (suyo) return exportarPersonaje(estado, suyo, op);
    const van = estado.personajes.filter((p) => !faltan.includes(p.id));
    return grupo && van.length ? exportarGrupo(estado, van, op) : '';
  }, [estado, actor, esDm, grupo, suyo, textos, faltan]);
  const palabras = useMemo(() => (texto ? texto.split(/\s+/).length : 0), [texto]);

  // Si lo borran mientras está abierta, no queda nada que enseñar
  const sobra = !grupo && !suyo;
  useEffect(() => { if (sobra) onCerrar(); }, [sobra, onCerrar]);
  if (sobra) return null;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      // Sin permiso para el portapapeles: se copia lo seleccionado, como siempre
      caja.current?.select();
      if (!document.execCommand('copy')) { onAviso('No se pudo copiar: descárgalo', true); return; }
    }
    onAviso('Copiado: pégalo en la IA');
  };
  const bajar = () => descargarTexto(nombreArchivoIA(suyo ? suyo.nombre : `grupo-${estado.party.nombre}`), texto, 'text/plain;charset=utf-8');

  return (
    <Capa>
      <div className="velo xia-velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="xia-t" className="panel dialogo xia">
        <Esquinas />
        <header>
          <h2 id="xia-t">{suyo ? suyo.nombre : 'El grupo entero'}, para una IA</h2>
          <p>{suyo
            ? 'Su ficha completa: rasgos, dotes, conjuros y objetos con lo que hacen.'
            : 'El poder del grupo y la ficha completa de cada uno, para pedirle encuentros equilibrados.'}</p>
        </header>
        {grupo && (
          <div className="xia-quien" role="group" aria-label="Quién va a jugar">
            {estado.personajes.map((p) => {
              const falta = faltan.includes(p.id);
              return (
                <button key={p.id} type="button" aria-pressed={!falta} className={falta ? 'falta' : ''} title={falta ? `${p.nombre} no viene: no sale en el texto` : `${p.nombre} sale en el texto`}
                  onClick={() => setFaltan((l) => (falta ? l.filter((x) => x !== p.id) : [...l, p.id]))}>
                  <Token nombre={p.nombre} token={actorDe(estado, p.id)?.tokenUrl} color={p.color} tam={44} pv={1} max={1} modoVida="oculta" bando="aliado" />
                  <small>{primerNombre(p.nombre)}</small>
                </button>
              );
            })}
          </div>
        )}
        <textarea ref={caja} className="xia-texto" readOnly spellCheck={false} aria-label="El texto que se exporta" value={texto}
          placeholder={textos ? 'Marca a alguien para sacar su ficha.' : 'Reuniendo los textos de las reglas…'} />
        <footer className="xia-pie">
          <span role="status">
            {texto && `${palabras.toLocaleString('es')} palabras. `}
            {textos === 'sin' ? 'No se han podido cargar los textos del compendio: van los que guarda la ficha.' : texto && 'Los conjuros oficiales van sin descripción, y solo se describen los objetos equipados.'}
          </span>
          <button type="button" className="btn sec" onClick={onCerrar}>Cerrar</button>
          <button type="button" className="btn sec" disabled={!texto} onClick={() => void copiar()}>Copiar</button>
          <button type="button" className="btn pri" disabled={!texto} onClick={bajar}>Descargar .txt</button>
        </footer>
      </section>
    </Capa>
  );
}
