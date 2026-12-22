// Los rasgos en los que se elige una opción cada vez que se usan (opcionesUso.ts): Golpe astuto, la Furia salvaje, el
// aliento del monje dracónico… En la ficha salen como cartas dentro del rasgo; en la barra de la mesa, al pulsar el rasgo
// se abre esta misma elección en una ventana. Una carta por opción, con sus dados y su primera frase; pulsarla la manda al
// registro con su texto, sus dados y su salvación y, si el rasgo tiene usos y así se quiere, gasta uno.

import { useState } from 'react';
import { tipoDano } from '../domain/actor';
import { costeDeRasgo } from '../domain/circulosDruida';
import { cdOpcion, conOpcion, resumenDeUso, reglaUsoDe, textoDeUso, type OpcionUso } from '../domain/opcionesUso';

const sinTildes = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
import { textoRecarga } from '../domain/habilidades';
import { hoja } from '../domain/hoja';
import type { HabilidadPj, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { Capa } from './Capa';
import { CartasEleccion } from './CartasEleccion';
import { useEscape } from './Dialogos';
import type { AccionesRasgo } from './Habilidades';
import { CosteConIcono } from './IconoAccion';
import { IconoRasgo } from './glifos';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';

/** Las opciones de uso del rasgo con su CD ya calculada (la de las que la piden), o null si no tiene. */
function useOpciones(p: Personaje, h: HabilidadPj) {
  const { estado } = useCofre();
  const regla = reglaUsoDe(h);
  if (!regla) return null;
  const hj = regla.opciones.some((o) => o.cdDe) ? hoja(estado, p) : undefined;
  const cd = (op: OpcionUso) => (hj ? cdOpcion(op, hj.competencia.total, hj.mod) : undefined);
  const de = (nombre: string) => regla.opciones.find((o) => o.nombre === nombre)!;
  // Un tipo de daño por opción (el aliento, el castigo elemental…): el texto es el mismo con otro tipo, así que va una
  // vez debajo y las cartas quedan pequeñas
  const soloTipos = regla.opciones.every((o) => tipoDano(o.nombre) === sinTildes(o.nombre));
  const primera = regla.opciones[0];
  const comun = soloTipos ? textoDeUso(h, primera).replace(new RegExp(primera.nombre, 'gi'), 'ese tipo') : undefined;
  return {
    soloTipos, comun,
    cartas: regla.opciones.map((op) => ({ valor: op.nombre, ...(soloTipos ? {} : { texto: resumenDeUso(h, op) }) })),
    usar: (nombre: string) => conOpcion(h, de(nombre), cd(de(nombre))),
  };
}

/** Se puede usar con una opción (para que la barra sepa si abrir la ventana). */
export const tieneOpcionesDeUso = (h: HabilidadPj) => !!reglaUsoDe(h);

/** Dentro de la tarjeta del rasgo, en la ficha: una carta por opción; pulsarla la manda al registro. */
export function OpcionesAlUsar({ p, h, acciones }: { p: Personaje; h: HabilidadPj; acciones: AccionesRasgo }) {
  const o = useOpciones(p, h);
  if (!o) return null;
  return (
    <div className="rs-mods rs-opciones-uso" data-sin-arrastre>
      <CartasEleccion titulo={o.soloTipos ? 'Al usarlo, elige el tipo de daño' : 'Al usarlo, elige'} conTexto={!o.soloTipos} opciones={o.cartas} onPulsar={(v) => acciones.enviar(o.usar(v))} />
      <p className="ayuda">{o.comun ? `${o.comun} ` : ''}Pulsa una opción: va al registro con su texto y sus dados.</p>
    </div>
  );
}

/** En la mesa: la misma elección en una ventana, con la opción de gastar un uso del rasgo. */
export function DialogoOpcionRasgo({ p, h, acciones, onCerrar }: { p: Personaje; h: HabilidadPj; acciones: AccionesRasgo; onCerrar: () => void }) {
  useEscape(onCerrar);
  const o = useOpciones(p, h);
  const conUsos = h.usosMax != null;
  const quedan = h.usos ?? h.usosMax ?? 0;
  const [gastar, setGastar] = useState(conUsos && quedan > 0);
  if (!o) return null;
  const usar = (v: string) => {
    if (gastar && !acciones.gastar(h, -1)) return;
    acciones.enviar(o.usar(v));
    onCerrar();
  };
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="or-t" className="panel lz or">
        <Esquinas />
        <header className="lz-cab">
          <span className="lz-ic" aria-hidden="true"><IconoRasgo h={h} tam={30} /></span>
          <div>
            <h2 id="or-t">{h.nombre}</h2>
            <small>
              {costeDeRasgo(h) ? <CosteConIcono coste={costeDeRasgo(h)!} /> : 'Al usarlo'}
              {conUsos && ` · quedan ${quedan} de ${h.usosMax}${h.recarga ? ` (${textoRecarga(h.recarga).toLowerCase()})` : ''}`}
            </small>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>
        <CartasEleccion titulo={o.soloTipos ? 'Elige el tipo de daño' : 'Elige qué haces'} conTexto={!o.soloTipos} opciones={o.cartas} onPulsar={usar} />
        {o.comun && <p className="or-comun">{o.comun}</p>}
        <footer className="ed-pie">
          {conUsos && (
            <label className="or-gasta">
              <input type="checkbox" checked={gastar} disabled={!quedan} onChange={(e) => setGastar(e.target.checked)} />
              {quedan ? 'Gasta un uso' : 'Sin usos: solo lo enseña'}
            </label>
          )}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn sec" onClick={() => { acciones.enviar(h); onCerrar(); }}>Enseñar sin elegir</button>
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
        </footer>
      </section>
    </Capa>
  );
}
