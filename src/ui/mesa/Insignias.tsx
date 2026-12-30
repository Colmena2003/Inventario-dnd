// Las insignias de lo que afecta a alguien (domain/insignias.ts) tal como se ven en el HUD: sobre su token en el mapa, en
// la pestaña Grupo, en la franja de la barra de mano y en la iniciativa. Cada una con SU icono: el del conjuro que la
// causa, el del catálogo propio (glifos.tsx), el de la condición o, si no hay ninguno, el genérico de su tono (beneficio,
// perjuicio, neutro). Nunca las iniciales del nombre. El aro que la rodea dice su tono: verde lo que ayuda, rojo lo que
// perjudica, dorado la concentración. Al pasar el ratón, su ficha (InfoHud); con clic derecho, quitarla.

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { insigniasDe, type Insignia } from '../../domain/insignias';
import type { Actor } from '../../domain/actor';
import { useCofre } from '../../store/cofre';
import { COLOR, Glifo, glifoDe } from '../glifos';
import { imagenCondicion } from '../IconoCondicion';
import { iconoBg3DeNombre } from '../iconosBg3';
import { useMenuContextual } from '../Menu';
import { useAnimaciones } from '../preferencias';
import { UI } from '../iconos';
import { useInfoHud, type FichaInfo, type PropInfo } from './InfoHud';
import { Imagen } from '../Imagen';

/** El dibujo de una insignia, sin marco. `grande`: el de la ficha informativa. */
export function IconoInsignia({ i, tam, grande }: { i: Insignia; tam: number; grande?: boolean }) {
  if (i.tipo === 'concentracion') {
    const img = imagenCondicion('Concentración');
    // En la ficha, el conjuro que mantiene; en el token, el icono de la concentración
    if (grande && i.iconoUrl) return <Imagen src={i.iconoUrl} width={tam} height={tam} draggable={false} siFalla={<IconoInsignia i={i} tam={tam} />} />;
    return <Imagen src={img} alt="" width={tam} height={tam} draggable={false} siFalla={<Glifo id="canalizar" color={COLOR.divino} tam={tam} />} />;
  }
  if (i.iconoUrl) return <Imagen src={i.iconoUrl} width={tam} height={tam} draggable={false} siFalla={<IconoInsignia i={{ ...i, iconoUrl: undefined }} tam={tam} />} />;
  if (i.tipo === 'condicion' || i.tipo === 'agotamiento') {
    const img = imagenCondicion(i.nombre);
    if (img) return <img src={img} alt="" width={tam} height={tam} draggable={false} />;
  }
  // Un efecto que se llama como una condición (Invisible, Hechizado…): el icono propio de la condición, nunca el de BG3
  const cond = imagenCondicion(i.nombre);
  if (cond) return <img src={cond} alt="" width={tam} height={tam} draggable={false} />;
  const bg3 = iconoBg3DeNombre(i.nombre);
  if (bg3) return <img className="glifo-bg3" src={bg3} alt="" width={tam} height={tam} draggable={false} />;
  const g = glifoDe(i.nombre);
  if (g) return <Glifo id={g.glifo} color={g.color} tam={tam} />;
  return i.tono === 'bueno' ? <Glifo id="beneficio" color={COLOR.beneficio} tam={tam} />
    : i.tono === 'malo' ? <Glifo id="perjuicio" color={COLOR.perjuicio} tam={tam} />
    : <Glifo id="neutro" color={COLOR.neutro} tam={tam} />;
}

/** Quién puede quitar lo que afecta a un actor: el Máster, o el jugador lo de su personaje. */
function usePuedeQuitar(actorId: string) {
  const { rol } = useCofre();
  return rol?.tipo === 'dm' || (rol?.tipo === 'jugador' && rol.personajeId === actorId);
}

/**
 * Una fila de insignias. `max`: cuántas caben (si hay más, la última es un «+N» que, al pasar el ratón, dice cuáles).
 * `lado`: hacia dónde se abre su ficha.
 */
/**
 * Las insignias que acaban de aparecer (un efecto, una condición o una concentración nuevos), para que destellen un
 * momento: las que ya estaban al pintarse la fila no. Con las animaciones de Ajustes apagadas, ninguna.
 */
function useNuevas(claves: string[]): Set<string> {
  const animaciones = useAnimaciones();
  const vistas = useRef<Set<string> | null>(null);
  const [nuevas, setNuevas] = useState<Set<string>>(() => new Set());
  const firma = claves.join('|');
  useEffect(() => {
    if (!vistas.current) { vistas.current = new Set(claves); return; }
    const recien = claves.filter((k) => !vistas.current!.has(k));
    vistas.current = new Set(claves);
    if (!recien.length || !animaciones) return;
    setNuevas((n) => new Set([...n, ...recien]));
    // Sin limpiar al cambiar otra vez: cada tanda se apaga a su hora
    setTimeout(() => setNuevas((n) => new Set([...n].filter((k) => !recien.includes(k)))), 1300);
  }, [firma, animaciones]); // eslint-disable-line react-hooks/exhaustive-deps
  return nuevas;
}

export function FilaInsignias({ actor, max = Infinity, tam = 26, className = '', lado = 'arriba', etiqueta, sinTono, conNombre }: {
  actor: Pick<Actor, 'id' | 'nombre' | 'condiciones' | 'agotamiento' | 'efectos'>; max?: number; tam?: number; className?: string;
  lado?: 'arriba' | 'abajo' | 'derecha' | 'izquierda'; etiqueta?: string;
  /** Solo el icono, sin el aro de color ni la placa (sobre los tokens, donde taparía el dibujo). */
  sinTono?: boolean;
  /** Con su nombre al lado (en la hoja del tablero, donde hay sitio). */
  conNombre?: boolean;
}) {
  const { estado, quitarEfecto } = useCofre();
  const info = useInfoHud();
  const menu = useMenuContextual();
  const puede = usePuedeQuitar(actor.id);
  const lista = insigniasDe(estado, actor);
  const nuevas = useNuevas(lista.map((i) => i.clave));
  if (!lista.length) return null;
  const caben = lista.length <= max ? lista : lista.slice(0, Math.max(0, max - 1));
  const resto = lista.slice(caben.length);

  // Quitar: el efecto, o toda la concentración (en cada uno que lleve el conjuro que mantiene)
  const quitar = (e: MouseEvent, i: Insignia) => {
    // Ni el menú del navegador ni el de la ficha del mapa (que está debajo)
    e.preventDefault();
    e.stopPropagation();
    if (!puede) return;
    if (i.tipo === 'efecto' && i.efectoId) {
      menu(e, [{ titulo: i.nombre }, { texto: 'Quitar este efecto', icono: UI.cruz, onClick: () => quitarEfecto(actor.id, i.efectoId!) }]);
      return;
    }
    if (i.tipo === 'concentracion') {
      const mantiene = [...estado.personajes, ...(estado.instancias ?? [])].flatMap((x) => (x.efectos ?? [])
        .filter((ef) => ef.concentracion && (ef.lanzadorId ?? x.id) === actor.id).map((ef) => [x.id, ef.id] as const));
      menu(e, [{ titulo: `Concentración: ${i.conjuro ?? ''}` }, { texto: 'Dejar de concentrarse', icono: UI.cruz, onClick: () => mantiene.forEach(([x, ef]) => quitarEfecto(x, ef)) }]);
    }
  };

  return (
    <ul className={`ins-fila ${sinTono ? 'sin-tono' : ''} ${conNombre ? 'con-nombre' : ''} ${className}`} aria-label={etiqueta ?? `Lo que afecta a ${actor.nombre}`} style={{ '--ins': `${tam}px` } as CSSProperties}>
      {caben.map((i) => (
        <li key={i.clave} className={`ins ${i.tipo} ${i.tono} ${nuevas.has(i.clave) ? 'nueva' : ''}`} tabIndex={0} aria-label={i.tipo === 'concentracion' ? `Concentración: ${i.conjuro}` : i.nombre}
          {...info(() => fichaInsignia(i, { puedeQuitar: puede }), lado)} onContextMenu={(e) => quitar(e, i)}>
          <IconoInsignia i={i} tam={tam} />
          {conNombre && <span>{i.tipo === 'concentracion' ? `Concentración: ${i.conjuro}` : i.nombre}</span>}
        </li>
      ))}
      {resto.length > 0 && (
        <li className="ins mas" tabIndex={0} aria-label={`Y ${resto.length} más: ${resto.map((x) => x.nombre).join(', ')}`}
          {...info(() => ({ nombre: `${resto.length} más`, categoria: 'También le afecta', tono: 'neutro', lineas: resto.map((x) => (x.tipo === 'concentracion' ? `Concentración: ${x.conjuro}` : x.nombre)) }), lado)}>
          <b>+{resto.length}</b>
        </li>
      )}
    </ul>
  );
}

/** Una insignia de lo que afecta a alguien (concentración, efecto, condición, agotamiento). */
export function fichaInsignia(i: Insignia, o: { puedeQuitar?: boolean } = {}): FichaInfo {
  const props: PropInfo[] = [];
  if (i.duracion) props.push({ glifo: 'duracion', texto: i.duracion });
  if (i.deConcentracion) props.push({ img: imagenCondicion('Concentración') ?? undefined, texto: i.deConcentracion === 'sí' ? 'Con su concentración' : `Concentración de ${i.deConcentracion}` });
  if (i.origen && i.tipo === 'efecto') props.push({ glifo: 'conjuro', texto: `De ${i.origen}`, color: '#c9b37e' });
  const categoria = i.tipo === 'concentracion' ? 'Estado · mantiene un conjuro'
    : i.tipo === 'efecto' ? (i.tono === 'bueno' ? 'Efecto · beneficio' : i.tono === 'malo' ? 'Efecto · perjuicio' : 'Efecto')
    : i.tipo === 'agotamiento' ? 'Estado' : 'Condición';
  return {
    icono: <IconoInsignia i={i} tam={84} grande />, nombre: i.tipo === 'concentracion' && i.conjuro ? `Concentración: ${i.conjuro}` : i.nombre, categoria,
    tono: i.tipo === 'concentracion' ? 'conjuro' : i.tono, ...(i.lineas.length ? { lineas: i.lineas } : {}), props,
    ...(i.sobre?.length ? { titular: `Sobre ${i.sobre.join(', ')}` } : {}),
    ...(o.puedeQuitar && i.efectoId ? { ayuda: 'Clic derecho: quitarlo' } : o.puedeQuitar && i.tipo === 'concentracion' ? { ayuda: 'Clic derecho: dejar de concentrarse' } : {}),
  };
}
