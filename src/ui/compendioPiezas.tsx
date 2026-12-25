// Piezas que comparten la portada, la lista y la ficha del compendio.

import icoClase from '../assets/compendio/clase.webp';
import icoConjuro from '../assets/compendio/conjuro.webp';
import icoDote from '../assets/compendio/dote.webp';
import icoRaza from '../assets/compendio/raza.webp';
import icoCondicion from '../assets/compendio/condicion.webp';
import icoMagico from '../assets/compendio/magico.webp';
import icoObjeto from '../assets/compendio/objeto.webp';
import icoTrasfondo from '../assets/compendio/trasfondo.webp';
import { EMBLEMA_LOCAL } from './emblemasLocales';
import { esObjeto, type CategoriaCompendio, type EntradaCompendio } from '../domain/compendio';
import { UI } from './iconos';
import { Icono, IconoObjeto } from './piezas';
import { imagenCondicion } from './IconoCondicion';
import { Imagen } from './Imagen';

export const ICONO_CATEGORIA: Record<CategoriaCompendio, string> = {
  conjuro: icoConjuro, dote: icoDote, raza: icoRaza, clase: icoClase, objeto: icoObjeto, magico: icoMagico, trasfondo: icoTrasfondo, condicion: icoCondicion, opcion: icoClase,
};
export const UNO: Record<CategoriaCompendio, string> = { conjuro: 'Conjuro', dote: 'Dote', raza: 'Raza', clase: 'Clase', objeto: 'Objeto', magico: 'Objeto mágico', trasfondo: 'Trasfondo', condicion: 'Condición', opcion: 'Opción de clase' };

/** El dibujo de la entrada: su icono o, si aún no está, el de la app. */
export function Dibujo({ x }: { x: EntradaCompendio }) {
  if (x.iconoUrl) return <Imagen src={x.iconoUrl} loading="lazy" siFalla={<Dibujo x={{ ...x, iconoUrl: undefined }} />} />;
  if (x.categoria === 'clase' && EMBLEMA_LOCAL[x.nombre]) return <img src={EMBLEMA_LOCAL[x.nombre]} alt="" />;
  if (x.categoria === 'condicion') { const img = imagenCondicion(x.nombre); if (img) return <img src={img} alt="" />; }
  if (x.categoria === 'trasfondo' || x.categoria === 'condicion') return <img src={ICONO_CATEGORIA[x.categoria]} alt="" />;
  return <IconoObjeto icono={esObjeto(x) ? x.objeto.icono : x.categoria === 'conjuro' ? 'scroll' : x.categoria === 'dote' || x.categoria === 'opcion' ? 'book' : 'gem'} />;
}

export function BotonFijar({ x, fijada, onFijar, conTexto }: { x: EntradaCompendio; fijada: boolean; onFijar: (id: string) => void; conTexto?: boolean }) {
  const texto = fijada ? `Quitar ${x.nombre} de fijados` : `Fijar ${x.nombre}`;
  return (
    <button type="button" className={`comp-fijar ${fijada ? 'on' : ''} ${conTexto ? 'largo' : ''}`} aria-pressed={fijada} aria-label={texto} title={texto} onClick={() => onFijar(x.id)}>
      <Icono d={UI.chincheta} size={conTexto ? 16 : 18} />{conTexto && (fijada ? 'Fijada' : 'Fijar')}
    </button>
  );
}

/** «15 PO», «5 PP», «2 PC»: el valor en la moneda más alta que quede entera. */
export function fmtValor(po: number): string {
  if (!po) return '—';
  if (po >= 1) return `${+po.toFixed(2)} PO`;
  if (po * 10 >= 1 && Number.isInteger(+(po * 10).toFixed(4))) return `${+(po * 10).toFixed(2)} PP`;
  return `${+(po * 100).toFixed(2)} PC`;
}

export const fmtKg = (kg: number) => (kg ? `${String(kg).replace('.', ',')} kg` : '—');
