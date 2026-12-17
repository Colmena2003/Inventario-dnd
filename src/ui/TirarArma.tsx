// El bono de ataque y el daño de un arma equipada se tiran con un clic en la mesa 3D, con el color del
// personaje. Clic derecho: ventaja o desventaja en el ataque; crítico o daños condicionales en el daño.
// Tras un crítico en el ataque, el siguiente clic en el daño de esa arma ya sale doblado. Todo sale en el
// registro de partida: el mensaje del ataque lleva un botón para tirar su daño (Chat.tsx), y el daño que se
// tire poco después con esa arma se cuelga de ese mismo mensaje.

import type { DOMAttributes, MouseEvent, ReactNode } from 'react';
import { extrasCondicionales, tiradaAtaque, tiradaDano, type PreparadaArma } from '../domain/ataques';
import { crearTirada, criticoDe, estiloDe, textoCritico, type Modo } from '../domain/dados';
import { reglasMesaDe } from '../domain/reglasMesa';
import { ID_DESARMADO } from '../domain/desarmado';
import { PREFIJO_NATURAL } from '../domain/mecanicasRasgo';
import { efectosParaTarjeta } from '../domain/efectosAtaque';
import { bonosDeHoja } from '../domain/lanzamiento';
import { ataqueDeObjeto, hoja, type AtaqueArma } from '../domain/hoja';
import { primerNombre } from '../domain/reglas';
import type { Estado, Personaje, RefAtaque } from '../domain/tipos';
import { useCofre, type ExtraTirada } from '../store/cofre';
import { useAvisar } from './avisos';
import { tituloAtaque } from './desglose';
import { DADOS } from './iconosJuego';
import { useMenuContextual, type OpcionMenu } from './Menu';

/** Arma (personaje + objeto) → cuándo sacó crítico en su último ataque. */
const criticos = new Map<string, number>();
/** Un crítico vale para el daño durante este rato. */
const VIGENCIA_CRITICO = 2 * 60_000;
/** Arma → el mensaje de su último ataque en el registro, para colgarle el daño. */
const ultimoAtaque = new Map<string, { id: string; fecha: number }>();
const clave = (p: Personaje, a: AtaqueArma) => `${p.id}:${a.objeto.id}:${a.indice}`;

export const refDe = (p: Personaje, a: AtaqueArma): RefAtaque => ({ personajeId: p.id, objetoId: a.objeto.id, ranura: a.ranura, indice: a.indice });

/** El ataque de un arma a partir de lo que guarda el registro (el arma puede haberse desequipado desde entonces). */
export function ataqueDeRef(e: Estado, r: RefAtaque): { p: Personaje; a: AtaqueArma } | null {
  const p = e.personajes.find((x) => x.id === r.personajeId);
  if (p && r.objetoId === ID_DESARMADO) return { p, a: hoja(e, p).desarmado };
  // Las armas de los rasgos (garras, Cuchilla psíquica) no son objetos: se buscan en la hoja por su id
  if (p && r.objetoId.startsWith(PREFIJO_NATURAL)) {
    const a = hoja(e, p).naturales.find((x) => x.objeto.id === r.objetoId);
    return a ? { p, a } : null;
  }
  const o = e.objetos.find((x) => x.id === r.objetoId);
  if (!p || !o) return null;
  const a = hoja(e, p).ataques.find((x) => x.objeto.id === o.id && x.ranura === r.ranura && x.indice === r.indice) ?? ataqueDeObjeto(e, p, o);
  return a ? { p, a } : null;
}

/** Tirar el ataque o el daño de un arma: dados 3D con el color del personaje y mensaje en el registro. */
export function useTirarArma() {
  const { estado, tirarYAnotar, atacarConArma, gastarRecurso } = useCofre();
  const avisar = useAvisar();
  const tirada = (p: Personaje, prep: PreparadaArma) => crearTirada({ quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), ...prep });
  return {
    /** `extra`: el objetivo y su cobertura cuando se apunta en el tablero (ui/mesa/apuntarMesa.tsx). Devuelve su mensaje. */
    atacar: (p: Personaje, a: AtaqueArma, modo?: Modo | null, extra: Pick<ExtraTirada, 'objetivos' | 'cobertura'> = {}, reaccion = false) => {
      const t = tirada(p, tiradaAtaque(a, modo));
      const k = clave(p, a);
      criticos.delete(k);
      ultimoAtaque.delete(k);
      // Los efectos van copiados en el mensaje, con la CD de conjuros ya fijada
      const efectos = efectosParaTarjeta(a.efectos, bonosDeHoja(hoja(estado, p)));
      // En combate, el primer ataque del turno gasta la acción de Atacar (los del Ataque extra van dentro); uno de oportunidad, la reacción
      if (reaccion) gastarRecurso(p.id, 'reaccion', true);
      else atacarConArma(p.id, a.objeto.nombre);
      return tirarYAnotar(t, { ataque: refDe(p, a), objeto: a.objeto.nombre, ...(efectos ? { efectos } : {}), ...(a.alcance ? { alcance: a.alcance } : {}), ...extra }).then((x) => {
        if (!x || x.tipo !== 'tirada') return x;
        ultimoAtaque.set(k, { id: x.id, fecha: Date.now() });
        // El crítico se mira en lo que de verdad se tiró (el modo elegido en el registro puede haber cambiado los d20)
        if (criticoDe(x.tirada) === 'exito') criticos.set(k, Date.now());
        return x;
      });
    },
    /** Sin `respondeA`, se cuelga del último ataque de esa arma si es reciente. Devuelve false si no hay dados. */
    danar: (p: Personaje, a: AtaqueArma, opciones: { critico?: boolean; condicionales?: number[]; respondeA?: string } = {}) => {
      const prep = tiradaDano(a, { ...opciones, mesa: reglasMesaDe(estado).critico });
      if (!prep) { avisar(`${a.objeto.nombre} hace un daño fijo de ${a.dano}`); return false; }
      const k = clave(p, a);
      const previo = ultimoAtaque.get(k);
      const respondeA = opciones.respondeA ?? (previo && Date.now() - previo.fecha < VIGENCIA_CRITICO ? previo.id : undefined);
      criticos.delete(k);
      ultimoAtaque.delete(k);
      // El dibujo del arma sale en el mensaje (el golpe desarmado no tiene)
      void tirarYAnotar(tirada(p, prep), { ...(respondeA ? { respondeA } : {}), ...(a.objeto.id !== ID_DESARMADO && !a.objeto.id.startsWith(PREFIJO_NATURAL) ? { objetoId: a.objeto.id } : {}) });
      return true;
    },
  };
}

/**
 * `eventos`: los de la ficha informativa del tablero (InfoHud), que entonces sustituye al title del navegador.
 * `alAtacar`: en el tablero, atacar pasa por apuntar (elegir objetivo, alcance, cobertura) en vez de tirar sin más.
 */
export function TiroAtaque({ p, a, className = '', children, eventos, alAtacar, onDerecho }: {
  p: Personaje; a: AtaqueArma; className?: string; children: ReactNode; eventos?: DOMAttributes<HTMLButtonElement>; alAtacar?: (modo?: Modo | null) => void;
  /** Otro clic derecho (en el tablero: la ficha del arma, que ya trae atacar con ventaja o desventaja). */
  onDerecho?: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  const arma = useTirarArma();
  const menu = useMenuContextual();
  const atacar = (modo?: Modo | null) => { if (alAtacar) alAtacar(modo); else void arma.atacar(p, a, modo); };
  const opciones = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (onDerecho) { onDerecho(e); return; }
    menu(e, [
      { titulo: `Atacar con ${a.objeto.nombre}` },
      { texto: 'Tirada normal', icono: DADOS.d20, onClick: () => atacar(null) },
      { texto: 'Con ventaja', icono: DADOS.d20, onClick: () => atacar('ventaja') },
      { texto: 'Con desventaja', icono: DADOS.d20, onClick: () => atacar('desventaja') },
    ]);
  };
  return (
    <button
      type="button" className={`tiro ${className}`} onClick={() => atacar()} onContextMenu={opciones}
      title={eventos ? undefined : `${tituloAtaque(a)}\n\nClic: tirar el ataque · clic derecho: ventaja o desventaja`}
      aria-label={`Tirar ataque con ${a.objeto.nombre}`} {...eventos}
    >
      {children}
    </button>
  );
}

export function TiroDano({ p, a, className = '', children }: { p: Personaje; a: AtaqueArma; className?: string; children: ReactNode }) {
  const { estado } = useCofre();
  const arma = useTirarArma();
  const menu = useMenuContextual();
  const condicionales = extrasCondicionales(a);

  const danar = (opciones: { critico?: boolean; condicionales?: number[] }) => { arma.danar(p, a, opciones); };
  // Si el último ataque con esta arma fue crítico, el daño sale doblado sin pedirlo
  const clic = () => {
    const cuando = criticos.get(clave(p, a));
    danar({ critico: !!cuando && Date.now() - cuando < VIGENCIA_CRITICO });
  };
  const opciones = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const lista: OpcionMenu[] = [
      { titulo: `Daño de ${a.objeto.nombre}` },
      { texto: 'Daño normal', icono: DADOS.d6, onClick: () => danar({}) },
      // Un daño fijo no tiene dados que doblar
      ...(/^\d+$/.test(a.dado) && !a.extras.length ? [] : [{ texto: `Crítico (${textoCritico(a.critDano, reglasMesaDe(estado).critico)})`, icono: DADOS.d6, onClick: () => danar({ critico: true }) }]),
    ];
    condicionales.forEach((x, i) => {
      lista.push({ texto: `+ ${x.dado}${x.tipo ? ` ${x.tipo}` : ''} (${x.condicion})`, icono: DADOS.d6, onClick: () => danar({ condicionales: [i] }) });
    });
    menu(e, lista);
  };
  return (
    <button
      type="button" className={`tiro ${className}`} onClick={clic} onContextMenu={opciones}
      title={`${tituloAtaque(a)}\n\nClic: tirar el daño · clic derecho: crítico${condicionales.length ? ' o daño extra' : ''}`}
      aria-label={`Tirar daño de ${a.objeto.nombre}`}
    >
      {children}
    </button>
  );
}
