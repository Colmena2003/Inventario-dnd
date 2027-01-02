// Las reacciones que ofrece una tarjeta del registro (reacciones.ts, A2.9): al ser atacado, al recibir daño o cuando
// alguien lanza un conjuro (Contrahechizo), a quien tiene una reacción del catálogo disponible le sale su botón. Solo lo
// ven su jugador y el DM. Al DM, además, las reacciones del bloque de las criaturas en combate.

import { espacioPara, pagoDeConjuro, reaccionesCriatura, reaccionesDe, sirveReaccionCriatura, sirveTrasImpactar, lemaReaccion, type Disparo } from '../domain/reacciones';
import { espaciosDeObjetos } from '../domain/conjurosObjeto';
import { edicionPj } from '../domain/ediciones';
import { primerNombre } from '../domain/reglas';
import type { EntradaRegistro } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { IconoAccion } from './IconoAccion';

export function Reacciones({ ids, disparo, ataque }: { ids: string[]; disparo: Exclude<Disparo, 'lanzan-conjuro'>; /** El ataque al que se responde. */ ataque?: EntradaRegistro }) {
  const { estado, rol, usarReaccion } = useCofre();
  const avisar = useAvisar();
  const puede = (id: string) => rol?.tipo === 'dm' || (rol?.tipo === 'jugador' && rol.personajeId === id);
  const filas = ids.filter(puede).flatMap((id) => reaccionesDe(estado, id, disparo).map((r) => ({ id, r })));
  return (
    <>
      {filas.length > 0 && (
        <div className="tj-reacciones">
          {filas.map(({ id, r }) => {
            const p = estado.personajes.find((x) => x.id === id)!;
            return (
              <button key={`${id}:${r.habilidad.id}`} type="button" className="apl-btn tj-reaccion" title={r.def.texto}
                onClick={() => { if (!usarReaccion(id, r.habilidad.id)) avisar(`${primerNombre(p.nombre)} usa ${r.habilidad.nombre}`); }}>
                <IconoAccion tipo="reaccion" tam={15} />{ids.length > 1 || rol?.tipo === 'dm' ? `${primerNombre(p.nombre)}: ` : ''}{r.habilidad.nombre}
              </button>
            );
          })}
        </div>
      )}
      <ReaccionesCriaturas ids={ids} disparo={disparo} ataque={ataque} />
    </>
  );
}

/** Al DM: las reacciones del bloque de las criaturas en combate de esa lista (o de todas) que ese disparo despierta. */
export function ReaccionesCriaturas({ ids, disparo, ataque, impactado }: { ids?: string[]; disparo: string; ataque?: EntradaRegistro; /** El ataque ya está confirmado o es crítico. */ impactado?: boolean }) {
  const { estado, rol, reaccionCriatura } = useCofre();
  if (rol?.tipo !== 'dm') return null;
  const quienes = (estado.instancias ?? []).filter((i) => !ids || ids.includes(i.id));
  const filas = quienes.flatMap((i) => reaccionesCriatura(estado, i.id, disparo)
    .filter((r) => (impactado && ataque ? sirveTrasImpactar : sirveReaccionCriatura)(estado, i.id, r.habilidad, ataque!)).map((r) => ({ i, r, lema: ataque ? lemaReaccion(r.habilidad) : '' })));
  if (!filas.length) return null;
  return (
    <div className="tj-reacciones">
      {filas.map(({ i, r, lema }) => (
        <button key={`${i.id}:${r.habilidad.id}`} type="button" className="apl-btn tj-reaccion criatura" title={r.texto}
          onClick={() => reaccionCriatura(i.id, r.habilidad.id, ataque?.id)}>
          <IconoAccion tipo="reaccion" tam={15} />{i.nombre}: {r.habilidad.nombre}{lema}
        </button>
      ))}
    </div>
  );
}

/**
 * En la tarjeta de un conjuro: quién puede contrarrestarlo (Contrahechizo, con el espacio más bajo que le quede; en 2014,
 * también con uno más alto que anule el conjuro sin prueba) y, si ya se hizo, el sello. Y las de las criaturas.
 */
export function Contrahechizos({ l }: { l: Extract<EntradaRegistro, { tipo: 'lanzamiento' }> }) {
  const { estado, rol, contrahechizo } = useCofre();
  const avisar = useAvisar();
  const z = l.lanzamiento;
  if (z.contrarrestado) {
    return <p className={`tj-contra ${z.contrarrestado.exito ? 'falla' : 'sigue'}`}>{z.contrarrestado.por} lo contrarresta: {z.contrarrestado.exito ? 'el conjuro falla' : 'el conjuro sigue'}</p>;
  }
  if (z.rasgo || z.equipo || !rol || rol.tipo === 'espectador') return null;
  const puede = (id: string) => rol.tipo === 'dm' || (rol.tipo === 'jugador' && rol.personajeId === id);
  const filas = estado.personajes.filter((p) => p.id !== l.quien && puede(p.id))
    .flatMap((p) => reaccionesDe(estado, p.id, 'lanzan-conjuro').map((r) => ({ p, r })));
  return (
    <>
      {filas.length > 0 && (
        <div className="tj-reacciones">
          {filas.map(({ p, r }) => {
            const ed = edicionPj(estado, p);
            const extra = espaciosDeObjetos(estado, p);
            const minimo = pagoDeConjuro(p, r.habilidad, extra, ed);
            // 2014: con un espacio igual o mayor que el nivel del conjuro, lo anula sin prueba
            const anula = !r.habilidad.conjuro?.innato && ed === '2014' && minimo && minimo.nivel < z.nivel ? espacioPara(p, z.nivel, extra, ed) : null;
            const usar = (nivel?: number) => { if (!contrahechizo(p.id, r.habilidad.id, l.id, nivel)) avisar(`${primerNombre(p.nombre)} usa Contrahechizo`); };
            return (
              <span key={`${p.id}:${r.habilidad.id}`} className="tj-contra-btns">
                <button type="button" className="apl-btn tj-reaccion" title={r.def.texto} onClick={() => usar()}>
                  <IconoAccion tipo="reaccion" tam={15} />{filas.length > 1 || rol.tipo === 'dm' ? `${primerNombre(p.nombre)}: ` : ''}Contrahechizo{r.habilidad.fuente?.tipo === 'objeto' ? ` (${r.habilidad.fuente.nombre})` : ''}
                </button>
                {anula && <button type="button" className="apl-btn" title={`Con un espacio de nivel ${anula.nivel}: lo anula sin prueba`} onClick={() => usar(anula.nivel)}>nivel {anula.nivel}</button>}
              </span>
            );
          })}
        </div>
      )}
      {!z.criatura && <ReaccionesCriaturas disparo="lanzan-conjuro" />}
    </>
  );
}
