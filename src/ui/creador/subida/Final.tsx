// Al terminar: la ficha que ha quedado guardada comparada con la de antes. No repite lo que se eligió, lo lee de la ficha, así
// que si algo no hubiera llegado se vería aquí.

import { compararFotos, fotoDe, rasgosNuevos } from '../../../domain/avanceNivel';
import { esConjuro } from '../../../domain/conjuros';
import { eleccionDeOrigen } from '../../../domain/elegirRaza';
import type { EntradaClase } from '../../../domain/compendio';
import { nivelTotal } from '../../../domain/reglas';
import type { Estado, HabilidadPj, Personaje } from '../../../domain/tipos';
import { Emblema } from '../../CompendioClases';
import { IconoRasgo } from '../../glifos';
import { temaDe } from './temas';
import { Numeros, Retrato } from './Vista';

export function Grupo({ titulo, l, fuera }: { titulo: string; l: HabilidadPj[]; fuera?: boolean }) {
  if (!l.length) return null;
  return (
    <section className={fuera ? 'fuera' : ''}>
      <h4>{titulo}</h4>
      <ul className="sn-botin">{l.map((h, i) => <li key={h.id} title={h.descripcion?.slice(0, 400)} style={{ animationDelay: `${Math.min(i, 12) * 45 + 350}ms` }}><span className="se-ic"><IconoRasgo h={h} /></span><b>{h.nombre}</b></li>)}</ul>
    </section>
  );
}

export function Final({ antes, estado, p, clase, titulo, onCerrar, onOtro }: { antes: { estado: Estado; p: Personaje }; estado: Estado; p: Personaje; clase?: EntradaClase; titulo: string; onCerrar: () => void; onOtro?: () => void }) {
  const a = fotoDe(antes.estado, antes.p), b = fotoDe(estado, p);
  const { nuevos, fuera } = rasgosNuevos(antes.p, p);
  // Lo elegido de su raza va dentro de un rasgo que ya tenía (la segunda mejora del Simic Hybrid)
  const tenia = eleccionDeOrigen(antes.p)?.x.elegidas ?? [];
  const deRaza: HabilidadPj[] = (eleccionDeOrigen(p)?.x.elegidas ?? []).filter((x) => !tenia.includes(x)).map((nombre) => ({ id: `elige:${nombre}`, nombre, tipo: 'raza' }));
  const nada = !nuevos.length && !fuera.length && !deRaza.length && !compararFotos(a, b).length;
  return (
    <div className="sn-final">
      <div className="sn-final-cima">
        <div className="sn-rayos" aria-hidden />
        <Retrato p={p} />
        <div className="sn-placa">{nivelTotal(p)}</div>
        <h3>{titulo}</h3>
        {clase && <p><Emblema x={clase} tam={30} />{p.clases.map((c) => `${c.clase} ${c.nivel}`).join(' · ')}<em>{temaDe(clase).lema}</em></p>}
      </div>
      <div className="sn-final-dos">
        <section><h4>En la ficha ha cambiado</h4><Numeros a={a} b={b} />{nada && <p className="cr-nota">Nada: ha quedado igual que estaba.</p>}</section>
        <div>
          <Grupo titulo="Rasgos y dotes" l={nuevos.filter((h) => !esConjuro(h))} />
          <Grupo titulo="De tu raza" l={deRaza} />
          <Grupo titulo="Conjuros" l={nuevos.filter(esConjuro)} />
          <Grupo titulo="Ya no los tiene" l={fuera} fuera />
          {!nuevos.length && !fuera.length && !deRaza.length && <p className="cr-nota">Ningún rasgo nuevo.</p>}
        </div>
      </div>
      <footer className="cw-pie">
        <span style={{ flex: 1 }} />
        {onOtro && <button type="button" className="btn sec" onClick={onOtro}>Subir otro nivel</button>}
        <button type="button" className="btn pri" autoFocus onClick={onCerrar}>Ver la ficha</button>
      </footer>
    </div>
  );
}
