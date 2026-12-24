// Lo que se cuenta de una clase o subclase homebrew: su ilustración, su lema, qué es, su historia, cómo se juega y las
// preguntas para quien la lleve. Sale en su página, al elegirla en el creador y al subir de nivel.

import type { Ambientacion, ClaseCasera } from '../../domain/tiposCasero';
import { PAPELES } from '../../domain/ambientacionCasera';
import { iconoBg3Archivo } from '../iconosBg3';
import '../../styles/homebrew.css';

export const tieneAmbiente = (a?: Ambientacion) => !!a && [a.lema, a.descripcion, a.historia, a.comoSeJuega, a.imagenUrl, ...(a.preguntas ?? [])].some((x) => x?.trim());

const Parrafos = ({ t }: { t: string }) => <>{t.trim().split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</>;

/** `breve`: solo la frase y qué es, para donde hay poco sitio. */
export function Ambiente({ a, breve }: { a: Ambientacion; breve?: boolean }) {
  if (!tieneAmbiente(a)) return null;
  const preguntas = a.preguntas?.filter((x) => x.trim()) ?? [];
  return (
    <div className={`hb-ambiente ${breve ? 'breve' : ''}`}>
      {a.imagenUrl && !breve && <img src={a.imagenUrl} alt="" />}
      {a.lema?.trim() && <blockquote>{a.lema}</blockquote>}
      {a.descripcion?.trim() && <Parrafos t={a.descripcion} />}
      {!breve && a.historia?.trim() && <section><h4>Su historia</h4><Parrafos t={a.historia} /></section>}
      {!breve && a.comoSeJuega?.trim() && <section><h4>Cómo se juega</h4><Parrafos t={a.comoSeJuega} /></section>}
      {!breve && preguntas.length > 0 && <section><h4>Antes de empezar, piensa</h4><ul>{preguntas.map((x, i) => <li key={i}>{x}</li>)}</ul></section>}
    </div>
  );
}

const DIFICULTAD = ['', 'Fácil de llevar', 'Con algo de miga', 'Para quien ya sabe jugar'];

export function Papeles({ c }: { c: Pick<ClaseCasera, 'papeles' | 'dificultad'> }) {
  const van = PAPELES.filter((p) => c.papeles?.includes(p.id));
  if (!van.length && !c.dificultad) return null;
  return (
    <div className="hb-papeles">
      {van.map((p) => <span key={p.id} title={p.ayuda}><img src={iconoBg3Archivo(p.icono) ?? ''} alt="" />{p.nombre}</span>)}
      {c.dificultad && <small>{DIFICULTAD[c.dificultad]}</small>}
    </div>
  );
}
