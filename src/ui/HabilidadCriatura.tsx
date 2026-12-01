// Las habilidades de una criatura del bestiario con el mismo formulario que los rasgos de la ficha (CamposHabilidad):
// tiradas de quien la usa, salvación del enemigo con su CD, efectos y usos. Así el DM las tira desde la ficha de la
// criatura y la Mesa podrá usarlas igual que las de un personaje.

import { useState } from 'react';
import { instancia, plantillaDe } from '../domain/actor';
import { useCofre } from '../store/cofre';
import { comoRasgo, habilidadOculta, TIPOS_HABILIDAD, tieneMecanica } from '../domain/bestiario';
import { cdDe, mecanicaDe, nombreCar, tiradasDe } from '../domain/habilidades';
import type { HabilidadCriatura, HabilidadPj, Instancia, TarjetaHabilidad, TipoHabilidad } from '../domain/tipos';
import { CamposHabilidad, textoBoton, useTirarRasgo } from './Habilidades';
import { UI } from './iconos';
import { Icono } from './piezas';

const unoDe = (t: TipoHabilidad) => TIPOS_HABILIDAD.find((x) => x.id === t)?.uno ?? 'Rasgo';

/** Lo que hace, en una línea, para la cabecera plegada: «Ataque 1d20+5 · Daño 2d6+3 perforante». */
function resumen(h: HabilidadCriatura): string {
  const r = comoRasgo(h);
  const partes = tiradasDe(r).map((t) => textoBoton(t, {}, true));
  if (mecanicaDe(r) === 'salvacion' && h.salvacion) partes.unshift(`Salvación de ${nombreCar(h.salvacion.car)} CD ${h.salvacion.cd ?? '?'}`);
  if (h.usosMax) partes.push(`${h.usosMax} ${h.usosMax === 1 ? 'uso' : 'usos'}`);
  return partes.join(' · ') || h.detalle || 'Solo texto';
}

/** La lista de habilidades del editor de criaturas: cada una plegada en una línea y, al abrirla, el formulario entero. */
export function EditorHabilidadesCriatura({ lista, onLista }: { lista: HabilidadCriatura[]; onLista: (l: HabilidadCriatura[]) => void }) {
  // Las que ya tienen algo empiezan plegadas; las vacías, abiertas
  const [abiertas, setAbiertas] = useState<Set<string>>(() => new Set(lista.filter((h) => habilidadOculta(h) && !tieneMecanica(h)).map((h) => h.id)));
  const alternar = (id: string) => setAbiertas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const fijar = (i: number, c: Partial<HabilidadCriatura>) => onLista(lista.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const anadir = (tipo: TipoHabilidad, abrir: boolean) => {
    const h: HabilidadCriatura = { id: `h-${crypto.randomUUID().slice(0, 8)}`, tipo };
    onLista([...lista, h]);
    if (abrir) setAbiertas((s) => new Set(s).add(h.id));
  };

  return (
    <div className="habs-crf" style={{ gridColumn: 'span 8' }}>
      {lista.map((h, i) => {
        const abierta = abiertas.has(h.id);
        return (
          <div key={h.id} className={`hab-crf-ficha ${abierta ? 'abierta' : ''}`}>
            <div className="hab-crf-cab">
              <button type="button" className="hab-crf-plegar" aria-expanded={abierta} onClick={() => alternar(h.id)}>
                <span className="hab-crf-flecha" aria-hidden="true">{abierta ? '▾' : '▸'}</span>
                <span className="hab-crf-tipo">{unoDe(h.tipo)}</span>
                <b>{h.nombre?.trim() || 'Sin descubrir'}</b>
                <small>{resumen(h)}</small>
              </button>
              <button type="button" className="ibtn" aria-label="Quitar habilidad" onClick={() => onLista(lista.filter((_, j) => j !== i))}><Icono d={UI.cruz} /></button>
            </div>
            {abierta && (
              <div className="hab-editor">
                <CamposHabilidad
                  criatura b={comoRasgo(h)}
                  cambiar={(c: Partial<HabilidadPj>) => { const { tipo: _t, modificadores: _m, ...resto } = c; fijar(i, resto as Partial<HabilidadCriatura>); }}
                  tipo={(
                    <div className="hab-chips">
                      {TIPOS_HABILIDAD.map((t) => (
                        <button key={t.id} type="button" className={`chip ${h.tipo === t.id ? 'on' : ''}`} aria-pressed={h.tipo === t.id} onClick={() => fijar(i, { tipo: t.id })}>{t.uno}</button>
                      ))}
                    </div>
                  )}
                />
                <label className="hab-campo" style={{ gridColumn: 'span 2' }}>
                  <span>Resumen en la carta (opcional)</span>
                  <input value={h.detalle ?? ''} placeholder="+5 al ataque, 2d6+3 perforante" onChange={(e) => fijar(i, { detalle: e.target.value })} />
                </label>
              </div>
            )}
          </div>
        );
      })}
      <div className="chips">
        <button type="button" className="chip on chip-i anadir-fila" onClick={() => anadir('accion', true)}><Icono d={UI.mas} />Añadir habilidad</button>
        <button type="button" className="chip chip-i" title="Para una habilidad que sabéis que tiene pero aún no ha usado" onClick={() => anadir('rasgo', false)}>? Habilidad sin descubrir</button>
      </div>
    </div>
  );
}

/** Los botones de sus tiradas y su salvación en la ficha de la criatura: tira el DM, con el nombre de la habilidad. */
export function TiradasCriatura({ h, origen }: { h: HabilidadCriatura; origen?: Pick<Instancia, 'id' | 'nombre'> }) {
  const tirar = useTirarRasgo();
  const r = comoRasgo(h);
  // El ataque primero, como se tira en la mesa
  const tiradas = [...tiradasDe(r)].sort((a, b) => Number(b.tipo === 'ataque') - Number(a.tipo === 'ataque'));
  const salv = mecanicaDe(r) === 'salvacion' ? h.salvacion : undefined;
  if (!tiradas.length && !salv) return null;
  return (
    <div className="cr-hab-tiradas">
      {salv && <span className="cr-hab-salv">Salvación de {nombreCar(salv.car)} CD {cdDe(r, {}) ?? '?'}{salv.exito ? ` · si la supera: ${salv.exito}` : ''}</span>}
      {tiradas.map((t, i) => (
        <button key={i} type="button" className="pbtn" onClick={() => tirar(undefined, r, t, origen)}>{textoBoton(t, {})}</button>
      ))}
    </div>
  );
}

/** Los dados de una tarjeta de la Mesa se leen de la plantilla privada del token que la publicó. */
export function TiradasCriaturaPublicada({ quien, habilidad }: { quien: string; habilidad: TarjetaHabilidad }) {
  const { estado, rol } = useCofre();
  if (rol?.tipo !== 'dm') return null;
  const origen = instancia(estado, quien);
  if (!origen) return null;
  const habilidades = plantillaDe(estado, origen)?.habilidades ?? [];
  // Las tarjetas antiguas guardaban solo texto. Si el nombre se repite, no se puede identificar con certeza.
  const candidatas = habilidades.filter((h) => habilidad.habilidadId ? h.id === habilidad.habilidadId : h.nombre?.trim() === habilidad.nombre);
  return candidatas.length === 1 ? <TiradasCriatura h={candidatas[0]} origen={origen} /> : null;
}
