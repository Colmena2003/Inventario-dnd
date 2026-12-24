// Abre el taller y «Traer una» para quien lo pida desde dentro (ctxHomebrew.ts), y le pasa a `onGuardar` lo que salga.

import { useMemo, useState, type ReactNode } from 'react';
import { caserasDeLaParty, claseCaseraVacia, copiaDeCasera, importarCasera, subclaseCaseraVacia } from '../../domain/clasesCaseras';
import type { Catalogo } from '../../domain/progresion';
import type { Personaje } from '../../domain/tipos';
import type { ClaseCasera, SubclaseCasera } from '../../domain/tiposCasero';
import { useCofre } from '../../store/cofre';
import { useEscape } from '../Dialogos';
import { IconoRasgo } from '../glifos';
import { UI } from '../iconos';
import { Esquinas, Icono } from '../piezas';
import { CtxHomebrew, type ApiHomebrew } from './ctxHomebrew';
import { nuevoIdCasero } from './EditorRasgo';
import { esClaseCasera, Taller } from './Taller';

type Def = ClaseCasera | SubclaseCasera;

export function ConHomebrew({ suyas, cat, onGuardar, directo, onCerrar, children }: {
  suyas: Partial<Pick<Personaje, 'clasesCaseras' | 'subclasesCaseras'>>; cat: Catalogo | null;
  /** Devuelve el motivo si no se puede. */
  onGuardar: (c: Def, nueva: boolean) => string | null | void;
  /** Se abre ya por este rasgo de esa clase o subclase, y al cerrar el taller se cierra todo. */
  directo?: { c: Def; rasgo: string };
  onCerrar?: () => void;
  children?: ReactNode;
}) {
  const [taller, setTaller] = useState<{ c: Def; nivel?: number; rasgo?: string; nueva: boolean } | null>(directo ? { ...directo, nueva: false } : null);
  const [traer, setTraer] = useState<{ deClase?: string } | null>(null);
  const cerrar = () => { setTaller(null); if (directo) onCerrar?.(); };
  const api = useMemo<ApiHomebrew>(() => ({
    clase: (id, nivel) => { const c = suyas.clasesCaseras?.find((x) => x.id === id); setTaller({ c: c ?? claseCaseraVacia(nuevoIdCasero), nivel, nueva: !c }); },
    subclase: (deClase, id) => { const c = suyas.subclasesCaseras?.find((x) => x.id === id); setTaller({ c: c ?? subclaseCaseraVacia(nuevoIdCasero, deClase), nueva: !c }); },
    traer: (deClase) => setTraer({ deClase }),
  }), [suyas.clasesCaseras, suyas.subclasesCaseras]);
  const otras = taller ? (esClaseCasera(taller.c)
    ? (cat?.clases ?? []).filter((x) => x.id !== taller.c.id).map((x) => x.nombre)
    : (cat?.clases.find((x) => x.ingles === (taller.c as SubclaseCasera).deClase)?.subclases ?? []).filter((x) => x.id !== taller.c.id).map((x) => x.nombre)) : [];
  return (
    <CtxHomebrew.Provider value={api}>
      {children}
      {taller && <Taller key={taller.c.id} inicial={taller.c} nivel={taller.nivel} rasgo={taller.rasgo} cat={cat} otras={otras} accion={taller.nueva ? 'Guardar y usarla' : 'Guardar'} onCerrar={cerrar} onGuardar={(c) => { const m = onGuardar(c, taller.nueva); if (m) return m; cerrar(); }} />}
      {traer && <Traer deClase={traer.deClase} suyas={suyas} onCerrar={() => setTraer(null)} onTraer={(c) => { setTraer(null); setTaller({ c, nueva: true }); }} />}
    </CtxHomebrew.Provider>
  );
}

/** Copiar una de otro personaje de la campaña, o pegar el texto de «Copiar para compartir». Se abre en el taller antes de guardarla. */
function Traer({ deClase, suyas, onTraer, onCerrar }: { deClase?: string; suyas: Partial<Pick<Personaje, 'clasesCaseras' | 'subclasesCaseras'>>; onTraer: (c: Def) => void; onCerrar: () => void }) {
  const { estado } = useCofre();
  const [t, setT] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEscape(onCerrar);
  const party = useMemo(() => {
    const todas = caserasDeLaParty(estado), l: { c: Def; de: string }[] = deClase ? todas.subclases.filter((x) => x.c.deClase === deClase) : todas.clases;
    const ya = new Set([...(suyas.clasesCaseras ?? []), ...(suyas.subclasesCaseras ?? [])].map((x) => x.id));
    return l.filter((x) => !ya.has(x.c.id));
  }, [estado, deClase, suyas]);
  const pegar = () => {
    try {
      const c = importarCasera(t, nuevoIdCasero);
      if (esClaseCasera(c) === !!deClase) { setError(deClase ? 'Eso es una clase entera, no una subclase' : 'Eso es una subclase: añádela al elegir la subclase'); return; }
      onTraer(deClase ? { ...c, deClase } as SubclaseCasera : c);
    } catch (err) { setError((err as Error).message); }
  };
  return (
    <>
      <div className="velo hb-velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="hb-traer" className="panel cw hb hb-traer">
        <Esquinas />
        <header className="cw-cab"><h2 id="hb-traer">Traer {deClase ? 'una subclase' : 'una clase'} homebrew</h2><button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button></header>
        <section>
          <h4>De la campaña</h4>
          {party.length ? <div className="hb-opciones"><div>{party.map(({ c, de }) => <button key={c.id} type="button" className="hb-chapa" onClick={() => onTraer(copiaDeCasera(c, nuevoIdCasero))}><IconoRasgo h={{ nombre: c.nombre, tipo: 'homebrew', iconoUrl: c.iconoUrl, icono: c.icono }} tam={34} /><span>{c.nombre}<small>De {de}</small></span></button>)}</div></div> : <p className="hb-vacio">Nadie más de la campaña lleva una.</p>}
        </section>
        <section>
          <h4>Pegar una</h4>
          <textarea rows={5} value={t} aria-label="El texto copiado" placeholder="El texto que sale con «Copiar para compartir»" onChange={(e) => { setT(e.target.value); setError(null); }} />
          <div className="hb-acciones"><button type="button" className="btn pri" disabled={!t.trim()} onClick={pegar}>Abrirla</button>{error && <span className="ed-error" role="alert">{error}</span>}</div>
        </section>
      </section>
    </>
  );
}
