// Piezas que comparten la vista grupal y la individual: interacción de ranuras (clic, doble clic, menú,
// arrastre, tooltip y atenuado por búsqueda y filtros), rejilla de objetos, ranuras de equipo y silueta.

import { useRef, type HTMLAttributes } from 'react';
import { cuantos } from '../domain/texto';
import { bolsaDe, nombreReservado, puedeVerContenido, puedeVerOculto } from '../domain/contenedores';
import { esAjeno, soloMirar } from '../domain/roles';
import { enSuelo, sitioDeActor } from '../domain/cosasMapa';
import { escenaDe } from '../domain/escenas';
import { cuantosFiltros, cumpleFiltros } from '../domain/filtros';
import { contenidoDe, equipadoEn, mismoPropietario, NOMBRE_RANURA, nombreDe, personajeDelJugador, primerNombre, ranuraDe, rejilla } from '../domain/reglas';
import { estaCargada } from '../domain/municion';
import { usable } from '../domain/uso';
import type { Objeto, Personaje, Propietario, TipoRanura } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { CALIDAD_IMAGEN, formatoGuardado, tamanoSeguro, type FormatoImagen } from '../domain/imagenes';
import { baseDe, celdaDe, useArrastre } from './arrastre';
import { avisarUso, useAvisar } from './avisos';
import { useDetalle } from './detalleCtx';
import { useSintonia } from './Dialogos';
import { useEditor } from './editorCtx';
import { useFiltros } from './filtrosCtx';
import { UI, type ClaveIcono } from './iconos';
import { useMenuContextual, type OpcionMenu } from './Menu';
import { useBolsas } from './bolsasCtx';
import { bajoRaton, Contador } from './Contador';
import { CANDADO, type InfoBolsa, Ranura } from './piezas';
import { useTooltip } from './Tooltip';
import { esFlecha, irACasilla } from './flechasCasillas';

/** Espera para distinguir un clic (abre la ficha) del primero de un doble clic. */
const ESPERA_DOBLE = 230;

/** Opciones del clic derecho en un objeto: ver, editar, usar, sintonizar, dárselo a otro o eliminarlo. */
function useMenuObjeto() {
  const { estado, actor, rol, mover, pedir, usar, eliminarObjeto, vaciarBolsa, privada, ocultar, visibilidad, guardarObjeto, cargarMunicion } = useCofre();
  const abrir = useMenuContextual();
  const editor = useEditor();
  const detalle = useDetalle();
  const sintonia = useSintonia();
  const avisar = useAvisar();
  const bolsas = useBolsas();
  return (e: { clientX: number; clientY: number }, o: Objeto) => {
    const dar = (p: Propietario) => {
      const v = mover(o.id, { propietario: p }, undefined, o.propietario);
      avisar(v.ok ? `${o.nombre} → ${nombreDe(estado, p)}` : v.motivo, !v.ok);
    };
    const meter = (b: Objeto) => {
      const v = mover(o.id, { propietario: b.propietario, dentroDe: b.id }, undefined, o.propietario);
      avisar(v.ok ? `${o.nombre} → ${b.nombre}` : v.motivo, !v.ok);
    };
    const resultado = (motivo: string | null, ok: string) => avisar(motivo ?? ok, !!motivo);
    const dentro = bolsaDe(estado, o);
    const ve = !o.contenedor || puedeVerContenido(estado, actor, o);
    const n = o.contenedor ? contenidoDe(estado, o.id).length : 0;
    // Bolsas en las que puede entrar: primero las de su dueño
    const candidatas = o.contenedor ? [] : estado.objetos
      .filter((b) => b.contenedor && b.id !== o.dentroDe && !b.dentroDe)
      .sort((a, b) => Number(!mismoPropietario(a.propietario, o.propietario)) - Number(!mismoPropietario(b.propietario, o.propietario)))
      .slice(0, 8);
    const otros: Propietario[] = [
      ...estado.personajes.filter((p) => !(o.propietario.tipo === 'personaje' && o.propietario.id === p.id)).map((p) => ({ tipo: 'personaje' as const, id: p.id })),
      ...(o.propietario.tipo === 'alijo' ? [] : [{ tipo: 'alijo' as const }]),
    ];
    // En el suelo, a los pies de quien lo lleva (lo del alijo no está en ningún sitio del mapa): cosasMapa.ts
    const suelo = o.propietario.tipo === 'personaje' ? sitioDeActor(estado, escenaDe(estado, o.propietario.id)?.id, o.propietario.id) : null;
    const opciones: OpcionMenu[] = [];
    if (o.contenedor) {
      const abierta = bolsas.abiertas.includes(o.id);
      opciones.push({ texto: abierta ? 'Cerrar bolsa' : 'Abrir bolsa', icono: UI.cofre, onClick: () => bolsas.alternar(o.id) });
    }
    // Un espectador solo mira; lo de otro personaje solo se ve o se pide
    if (soloMirar(rol) || esAjeno(rol, o)) {
      opciones.push({ texto: 'Ver ficha', icono: UI.lupa, onClick: () => detalle.verObjeto(o) });
      if (rol?.tipo === 'jugador' && o.propietario.tipo === 'personaje') {
        const dueno = estado.personajes.find((p) => p.id === (o.propietario as { id: string }).id);
        opciones.push({
          texto: `Pedírselo a ${primerNombre(dueno?.nombre ?? 'su dueño')}`, icono: UI.mano,
          onClick: () => {
            const m = pedir(o.id, { propietario: { tipo: 'personaje', id: rol.personajeId } });
            avisar(m ?? `Has pedido ${o.nombre}: le llega un aviso a su jugador`, !!m);
          },
        });
      }
      if (soloMirar(rol)) opciones.push({ titulo: 'Modo espectador: solo mirar' });
      abrir(e, opciones);
      return;
    }
    // Lo que aún no han identificado (A1.3) se mueve y se da, pero no se edita: no saben lo que es
    const sinIdentificar = o.acceso === 'limitado' && rol?.tipo !== 'dm';
    opciones.push({ texto: 'Ver ficha', icono: UI.lupa, onClick: () => detalle.verObjeto(o) });
    if (sinIdentificar) opciones.push({ titulo: 'Sin identificar: el DM os dirá lo que es' });
    else opciones.push({ texto: 'Editar objeto', icono: UI.lapiz, onClick: () => editor.editar(o) });
    // Sumar o quitar unidades sin abrir el editor (las bolsas son siempre una)
    if (!o.contenedor) opciones.push({ nodo: <Contador objetoId={o.id} /> });
    if (dentro) opciones.push({ texto: `Sacar de ${dentro.nombre}`, icono: UI.flecha, onClick: () => dar(dentro.propietario) });
    if (o.contenedor && ve) {
      opciones.push({ texto: `Vaciar bolsa${n ? ` (${n})` : ''}`, icono: UI.flecha, desactivada: !n, onClick: () => resultado(vaciarBolsa(o.id), `${o.nombre} vaciada`) });
    }
    if (o.contenedor) {
      opciones.push(o.privadaPara
        ? { texto: 'Hacer visible para todos', icono: UI.ojo, desactivada: !ve, onClick: () => resultado(privada(o.id, false), `${o.nombre}: todos ven lo que lleva`) }
        : { texto: 'Hacer privada', icono: CANDADO, onClick: () => resultado(privada(o.id, true), `${o.nombre}: ahora solo su jugador ve lo que lleva`) });
    }
    if (usable(o)) {
      opciones.push({
        texto: o.categoria === 'Comida' ? 'Comer' : o.cargasMax ? `Usar · ${o.cargas ?? 0}/${o.cargasMax} cargas` : 'Usar',
        icono: UI.rayo,
        desactivada: !!o.cargasMax && (o.cargas ?? 0) < 1,
        onClick: () => {
          // Lo del alijo lo usa quien maneja la app
          const yo = personajeDelJugador(estado, actor);
          avisarUso(avisar, usar(o.id, yo?.id));
        },
      });
    }
    if (o.tipo === 'municion' && o.propietario.tipo === 'personaje') {
      const ya = estaCargada(estado, o);
      opciones.push({ texto: ya ? 'Descargar' : 'Cargar para disparar', icono: UI.check, onClick: () => { const m = cargarMunicion(o.id, !ya); avisar(m ?? (ya ? `${o.nombre}: descargada` : `${o.nombre}: cada disparo gasta una`), !!m); } });
    }
    if (o.requiereSintonizacion && o.propietario.tipo === 'personaje') {
      opciones.push({ texto: o.sintonizado ? 'Quitar sintonización' : 'Sintonizar', icono: UI.check, onClick: () => sintonia(o) });
    }
    // Maldecir lo puede cualquiera con permiso sobre el objeto; levantarla de algo equipado, solo el DM
    if (!sinIdentificar && (rol?.tipo === 'dm' || !o.maldito || !o.equipadoEn)) {
      opciones.push(o.maldito
        ? { texto: 'Levantar la maldición', icono: UI.calavera, onClick: () => { const m = guardarObjeto({ ...o, maldito: undefined }, false); avisar(m ?? `${o.nombre} ya no está maldito`, !!m); } }
        : { texto: 'Maldecir', icono: UI.calavera, onClick: () => { const m = guardarObjeto({ ...o, maldito: true }, false); avisar(m ?? `${o.nombre} está maldito: equipado no se podrá quitar`, !!m); } });
    }
    if (candidatas.length) {
      opciones.push({ titulo: 'Meter en' }, ...candidatas.map((b) => ({
        texto: mismoPropietario(b.propietario, o.propietario) ? b.nombre : `${b.nombre} · ${primerNombre(nombreDe(estado, b.propietario))}`,
        icono: UI.cofre, onClick: () => meter(b),
      })));
    }
    if (otros.length) {
      opciones.push({ titulo: 'Dar a' }, ...otros.map((p) => ({ texto: nombreDe(estado, p), icono: p.tipo === 'alijo' ? UI.cofre : UI.persona, onClick: () => dar(p) })));
    }
    if (suelo) opciones.push({ texto: 'Dejar en el suelo', icono: UI.flecha, onClick: () => dar(enSuelo(suelo)) });
    const ficha = (estado.biblioteca ?? []).find((f) => f.id === o.fichaId);
    if (ficha && !sinIdentificar) {
      opciones.push(ficha.ocultaPara
        ? { texto: 'Mostrar en la biblioteca', icono: UI.ojo, desactivada: !puedeVerOculto(estado, actor, ficha.ocultaPara), onClick: () => resultado(ocultar({ objetoId: o.id }, false), `${o.nombre} vuelve a verse en la biblioteca`) }
        : { texto: 'Ocultar en la biblioteca', icono: UI.ojo, onClick: () => resultado(ocultar({ objetoId: o.id }, true), `${o.nombre}: oculto en la biblioteca para los demás`) });
    }
    // Lo que ve la party de este objeto (A1.3): solo el DM lo decide
    if (rol?.tipo === 'dm') {
      const poner = (v: Parameters<typeof visibilidad>[1], hecho: string) => resultado(visibilidad(o.id, v), hecho);
      const loVen = o.loVen ?? null;
      opciones.push({ titulo: o.acceso === 'ninguno' ? 'Oculto a la party' : o.acceso === 'limitado' ? `La party ve «${o.aspecto?.nombre ?? 'Objeto desconocido'}»` : 'Para la party' });
      if (o.acceso === 'limitado') opciones.push({ texto: 'Identificar', icono: UI.lupa, onClick: () => poner('identificar', `${o.nombre}: la party ya sabe lo que es`) });
      if (o.acceso) opciones.push({ texto: 'Dejar a la vista', icono: UI.ojo, onClick: () => poner({ acceso: null, loVen }, `${o.nombre}: a la vista de la party`) });
      if (o.acceso !== 'limitado') opciones.push({ texto: 'Dejar sin identificar', icono: UI.lupa, onClick: () => poner({ acceso: 'limitado', loVen }, `${o.nombre}: la party no sabe lo que es`) });
      if (o.acceso !== 'ninguno') opciones.push({ texto: 'Ocultar a la party', icono: UI.ojo, onClick: () => poner({ acceso: 'ninguno', loVen }, `${o.nombre}: solo lo ves tú`) });
      opciones.push({ texto: 'Quién lo ve y cómo…', icono: UI.lapiz, onClick: () => editor.editar(o) });
    }
    const borrar = (contenido?: 'vaciar' | 'borrar') => { eliminarObjeto(o.id, contenido); bolsas.cerrar(o.id); avisar(`${o.nombre} eliminado`); };
    opciones.push('separador', {
      texto: o.contenedor ? 'Eliminar bolsa' : 'Eliminar objeto', icono: UI.papelera, peligro: true,
      desactivada: !ve,
      onClick: () => abrir(e, o.contenedor && n ? [
        { titulo: `${o.nombre} lleva ${cuantos(n, 'objeto', 'objetos')} dentro` },
        { texto: 'Sacarlos al inventario y eliminar la bolsa', icono: UI.flecha, onClick: () => borrar('vaciar') },
        { texto: 'Eliminar la bolsa con todo lo de dentro', icono: UI.papelera, peligro: true, onClick: () => borrar('borrar') },
        { texto: 'Cancelar', onClick: () => {} },
      ] : [
        { titulo: `¿Eliminar ${o.nombre} para siempre?` },
        { texto: 'Sí, eliminar', icono: UI.papelera, peligro: true, onClick: () => borrar() },
        { texto: 'Cancelar', onClick: () => {} },
      ]),
    });
    if (!ve) opciones.push({ titulo: `Privada: solo ${nombreReservado(estado, o.privadaPara)} la abre` });
    abrir(e, opciones);
  };
}

/**
 * Arrastre, tooltip, clic (abre la ficha, o `alTocar` si se da), doble clic, clic derecho (menú) y atenuado
 * por búsqueda y filtros.
 */
export function useInteraccion(busqueda: string, onDoble?: (o: Objeto) => void, alTocar?: (o: Objeto) => void) {
  const { arrastre, empezar } = useArrastre();
  const { mostrar, ocultar, salir } = useTooltip();
  const { filtros } = useFiltros();
  const { estado, actor, mover } = useCofre();
  const detalle = useDetalle();
  const menu = useMenuObjeto();
  // La maldición se ve al llevarlo equipado; el DM la ve siempre
  // Y lo que la party no ve, no ha identificado o solo ven algunos (A1.3; a un jugador solo le llega lo segundo)
  const marcaMaldito = (o: Objeto) => (o.maldito ? ' maldito' : '')
    + (o.acceso === 'ninguno' ? ' oculto-party' : o.acceso === 'limitado' ? ' sin-identificar' : '') + (o.loVen?.length ? ' solo-algunos' : '');
  const bolsas = useBolsas();
  const avisar = useAvisar();
  const espera = useRef(0);
  const filtrando = !!busqueda.trim() || cuantosFiltros(filtros) > 0;

  /** Ctrl+clic (⌘+clic): saca de la bolsa, o mete en la última bolsa abierta. */
  const rapido = (o: Objeto) => {
    const dentro = bolsaDe(estado, o);
    if (dentro) {
      const v = mover(o.id, { propietario: dentro.propietario }, undefined, o.propietario);
      avisar(v.ok ? `${o.nombre} fuera de ${dentro.nombre}` : v.motivo, !v.ok);
      return;
    }
    if (o.contenedor) { bolsas.alternar(o.id); return; }
    const abiertas = bolsas.abiertas.map((id) => estado.objetos.find((x) => x.id === id)).filter((b): b is Objeto => !!b);
    const b = [...abiertas].reverse().find((x) => mismoPropietario(x.propietario, o.propietario)) ?? abiertas[abiertas.length - 1];
    if (!b) { avisar('Abre una bolsa para meter cosas con Ctrl+clic', true); return; }
    const v = mover(o.id, { propietario: b.propietario, dentroDe: b.id }, undefined, o.propietario);
    avisar(v.ok ? `${o.nombre} → ${b.nombre}` : v.motivo, !v.ok);
  };

  /** Lo que enseña la casilla de una bolsa; con búsqueda o filtros, si algo de dentro cumple. */
  const info = (o: Objeto): InfoBolsa | undefined => {
    if (!o.contenedor) return undefined;
    const ve = puedeVerContenido(estado, actor, o);
    const dentro = ve ? contenidoDe(estado, o.id) : [];
    return {
      n: ve ? dentro.length : null,
      privada: !!o.privadaPara,
      coincide: filtrando && dentro.some((x) => cumpleFiltros(x, filtros, busqueda)),
    };
  };

  const tocar = (o: Objeto) => (alTocar ? alTocar(o) : o.contenedor ? bolsas.alternar(o.id) : detalle.verObjeto(o));

  return {
    arrastre,
    info,
    props: (o: Objeto) => ({
      // Con el teclado: Intro o espacio hacen lo del clic, las flechas van a la casilla de al lado y la tecla de menú abre el suyo
      tabIndex: 0,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey || !e.currentTarget.matches(':focus-visible')) return;
        if (e.key === 'Enter' || e.key === ' ') { ocultar(); tocar(o); } else if (esFlecha(e.key)) irACasilla(e.currentTarget, e.key); else return;
        e.preventDefault(); e.stopPropagation();
      },
      onFocus: (e: React.FocusEvent) => { if (!e.currentTarget.matches(':focus-visible')) return; bajoRaton.id = o.id; bajoRaton.el = e.currentTarget; mostrar(o, e.currentTarget); },
      onBlur: () => { if (bajoRaton.id === o.id) { bajoRaton.id = null; bajoRaton.el = null; } salir(); },
      onPointerDown: (e: React.PointerEvent) => {
        ocultar();
        if (e.button === 0 && (e.ctrlKey || e.metaKey)) { e.preventDefault(); rapido(o); return; }
        empezar(e, o, () => {
          window.clearTimeout(espera.current);
          if (onDoble) espera.current = window.setTimeout(() => tocar(o), ESPERA_DOBLE);
          else tocar(o);
        });
      },
      onPointerEnter: (e: React.PointerEvent) => { bajoRaton.id = o.id; bajoRaton.el = e.currentTarget; if (!arrastre) mostrar(o, e.currentTarget); },
      onPointerLeave: () => { if (bajoRaton.id === o.id) { bajoRaton.id = null; bajoRaton.el = null; } salir(); },
      onDoubleClick: onDoble ? () => { window.clearTimeout(espera.current); onDoble(o); } : undefined,
      onContextMenu: (e: React.MouseEvent) => {
        e.preventDefault(); e.stopPropagation(); ocultar();
        // En Mac, Ctrl+clic llega como clic derecho: ya lo ha hecho onPointerDown
        if (e.ctrlKey && e.button === 0) return;
        menu(e, o);
      },
    }),
    clase: (o: Objeto) => {
      if (arrastre?.objeto.id === o.id) return 'origin';
      if (cumpleFiltros(o, filtros, busqueda)) return marcaMaldito(o);
      return (info(o)?.coincide ? '' : 'no') + marcaMaldito(o);
    },
  };
}

/** Rellena con ranuras vacías hasta completar filas, sin respetar posiciones (vistas filtradas). */
export function celdas(objetos: Objeto[], minimo: number, porFila: number) {
  const total = Math.max(minimo, Math.ceil((objetos.length + 1) / porFila) * porFila);
  return Array.from({ length: total }, (_, i) => objetos[i]);
}

export const claveDe = (p: Propietario) => (p.tipo === 'alijo' ? 'alijo' : p.tipo === 'suelo' ? `suelo:${p.escenaId}:${p.x},${p.y}` : `pj:${p.id}`);

/**
 * Rejilla de inventario. Con `porCelda` cada objeto ocupa su celda y se puede soltar en una concreta (para
 * colocarlo o intercambiarlo); sin él (vista filtrada), se compacta. Ilumina dónde caería lo que se arrastra.
 */
export function RejillaObjetos({ objetos, dueno, dentroDe, minimo, porFila, busqueda, onDoble, porCelda, valido, ...resto }: {
  objetos: Objeto[];
  dueno: Propietario;
  /** La rejilla de esta bolsa en lugar de la principal del dueño. */
  dentroDe?: string;
  minimo: number;
  porFila: number;
  busqueda: string;
  onDoble?: (o: Objeto) => void;
  porCelda: boolean;
  /** Si lo que se arrastra puede llegar a este dueño (carga). */
  valido: boolean;
} & HTMLAttributes<HTMLDivElement>) {
  const { validar } = useCofre();
  const { arrastre, props, clase, info } = useInteraccion(busqueda, onDoble);
  const base = dentroDe ? `bolsa:${dentroDe}` : claveDe(dueno);
  const lista = porCelda ? rejilla(objetos, minimo, porFila) : celdas(objetos, minimo, porFila);

  // El tabulador para una vez en cada rejilla; dentro se va con las flechas
  const primera = lista.findIndex(Boolean);

  let destacada = -1;
  const objetivo = arrastre?.objetivo;
  if (arrastre && objetivo && baseDe(objetivo.clave) === base) {
    const celda = celdaDe(objetivo.clave);
    const mismoSitio = mismoPropietario(arrastre.objeto.propietario, dueno) && (arrastre.objeto.dentroDe ?? undefined) === dentroDe;
    if (porCelda && celda !== undefined) destacada = celda;
    else if (!(mismoSitio && !arrastre.objeto.equipadoEn)) {
      const a = arrastre.objeto;
      const pila = lista.findIndex((o) => o && o.id !== a.id && o.nombre === a.nombre && o.rareza === a.rareza && o.icono === a.icono && !o.sintonizado && !o.equipadoEn);
      destacada = pila >= 0 ? pila : lista.findIndex((o) => !o);
    }
  }
  const marca = valido ? 'drop-ok' : 'drop-no';

  // Soltar algo encima de una bolsa lo mete dentro (salvo otra bolsa, que se coloca o se intercambia)
  const aBolsa = (o: Objeto) => !!arrastre && !!o.contenedor && arrastre.objeto.id !== o.id && !arrastre.objeto.contenedor;

  return (
    <div data-drop={base} role="list" {...resto}>
      {lista.map((o, i) => {
        const celda = porCelda ? `${base}#${i}` : undefined;
        if (!o) return <Ranura key={`v${i}`} role="listitem" data-drop={celda} extra={i === destacada ? marca : ''} />;
        const meter = aBolsa(o);
        const drop = meter ? `bolsa:${o.id}` : celda;
        const m = meter
          ? (objetivo?.clave === drop ? (validar(arrastre!.objeto.id, { propietario: o.propietario, dentroDe: o.id }).ok ? 'drop-ok' : 'drop-no') : 'meter')
          : i === destacada ? marca : '';
        return <Ranura key={o.id} role="listitem" data-drop={drop} objeto={o} bolsa={info(o)} extra={`${clase(o)} ${m}`} {...props(o)} tabIndex={i === primera ? 0 : -1} />;
      })}
    </div>
  );
}

export const IZQ: [TipoRanura, ClaveIcono][] = [['cabeza', 'helm'], ['capa', 'cloak'], ['armadura', 'armor'], ['guantes', 'gloves'], ['botas', 'boots']];
export const DCHA: [TipoRanura, number, ClaveIcono][] = [['amuleto', 0, 'amulet'], ['brazales', 0, 'gloves'], ['anillo', 0, 'ring'], ['anillo', 1, 'ring']];

export const nombreRanura = (r: TipoRanura) => NOMBRE_RANURA[r];

/** Ranura de equipo: destino de arrastre que se ilumina si el objeto que se arrastra encaja. */
export function RanuraEquipo({ p, ranura, indice, fantasma, etiqueta, busqueda, extra = '', onDoble }: {
  p: Personaje;
  ranura: TipoRanura;
  indice: number;
  fantasma: ClaveIcono;
  etiqueta?: string;
  busqueda: string;
  extra?: string;
  onDoble?: (o: Objeto) => void;
}) {
  const { estado, validar } = useCofre();
  const { arrastre, props, clase, info } = useInteraccion(busqueda, onDoble);
  const o = equipadoEn(estado, p.id, ranura, indice);
  const k = `pj:${p.id}:${ranura}:${indice}`;
  let marca = '';
  if (arrastre) {
    const compatible = ranuraDe(arrastre.objeto) === ranura;
    if (arrastre.objetivo?.clave === k) {
      marca = compatible && validar(arrastre.objeto.id, { propietario: { tipo: 'personaje', id: p.id }, equipar: { ranura, indice } }).ok ? 'drop-ok' : 'drop-no';
    } else if (!compatible) marca = 'no';
  }
  if (o) return <Ranura role="button" data-drop={k} objeto={o} bolsa={info(o)} extra={`${extra} ${clase(o)} ${marca}`} {...props(o)} />;
  return <Ranura data-drop={k} fantasma={fantasma} etiqueta={`${etiqueta ?? nombreRanura(ranura)}: vacío`} extra={`${extra} ${marca}`} />;
}

export const SILUETA_ARMA: Partial<Record<ClaveIcono, string>> = {
  sword: 'M150 190L182 60M176 84l14 4',
  staff: 'M146 360L150 60M150 60a8 8 0 1 1 0.1 0',
  hammer: 'M52 230L30 120M22 112l18-10 6 14-18 10z',
  bow: 'M40 200c-24-40-20-110 10-150M40 200L12 60',
};

/** Silueta de relleno mientras el jugador no sube una imagen. */
export function Silueta({ tinte, id, arma, className, aura = true }: { tinte: string; id: string; arma?: string; className?: string; aura?: boolean }) {
  return (
    <svg viewBox="0 0 200 400" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`fg-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tinte} stopOpacity=".95" />
          <stop offset=".6" stopColor={tinte} stopOpacity=".35" />
          <stop offset="1" stopColor="#0c0a08" stopOpacity=".9" />
        </linearGradient>
        <radialGradient id={`aura-${id}`} cx=".5" cy=".45" r=".55">
          <stop offset="0" stopColor={tinte} stopOpacity=".28" />
          <stop offset="1" stopColor={tinte} stopOpacity="0" />
        </radialGradient>
      </defs>
      {aura && <rect x="-40" y="0" width="280" height="400" fill={`url(#aura-${id})`} />}
      <ellipse cx="100" cy="374" rx="78" ry="13" fill="none" stroke={tinte} strokeOpacity=".45" strokeWidth="1.2" />
      <ellipse cx="100" cy="374" rx="58" ry="8" fill={tinte} opacity=".18" />
      <path d="M28 362c30-14 120-16 150 2M40 352c40-8 90-8 124 4" fill="none" stroke={tinte} strokeOpacity=".3" strokeWidth="1" />
      <path d="M68 98L38 360l40-14 12 24 10-20 10 20 12-24 40 14L132 98z" fill="#090706" opacity=".9" />
      {arma && <path d={arma} fill="none" stroke="#d8d0c0" strokeOpacity=".55" strokeWidth="2.5" strokeLinecap="round" />}
      <path
        d="M100 30c14 0 24 10 24 25s-10 26-24 26-24-11-24-26 10-25 24-25zM78 88h44l20 10 12 78-14 6-10-52-6 62 8 118h-28l-10-104-10 104H66l8-118-6-62-10 52-14-6 12-78z"
        fill={`url(#fg-${id})`} stroke={tinte} strokeOpacity=".6" strokeWidth="1"
      />
    </svg>
  );
}

/** Lado mayor de cualquier imagen subida (retratos, objetos, criaturas): la misma calidad se suba desde donde se suba, porque todas se ven en grande en su ficha. */
export const LADO_IMAGEN = 900;

/** Dibuja la imagen del archivo a su tamaño de guardado (tamanoSeguro: lado mayor y tope de píxeles) en un lienzo. */
function lienzoDe(f: File, lado: number): Promise<HTMLCanvasElement> {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => {
      const t = tamanoSeguro(img.naturalWidth, img.naturalHeight, lado);
      const c = document.createElement('canvas');
      c.width = t.ancho;
      c.height = t.alto;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c);
    };
    img.onerror = () => { URL.revokeObjectURL(img.src); mal(new Error('No es una imagen')); };
    img.src = URL.createObjectURL(f);
  });
}

let sabeWebp: boolean | undefined;
/** En qué se guarda ese lienzo: Safari (y el iPad entero) no sabe hacer WebP y devuelve un PNG que pesa diez veces más. */
function formatoDe(c: HTMLCanvasElement): FormatoImagen {
  if (sabeWebp === undefined) {
    const uno = document.createElement('canvas');
    uno.width = uno.height = 1;
    sabeWebp = uno.toDataURL('image/webp').startsWith('data:image/webp');
  }
  if (sabeWebp) return 'image/webp';
  // Los huecos transparentes se buscan en una copia pequeña: basta para distinguir un token recortado de una foto
  const m = document.createElement('canvas');
  m.width = m.height = 64;
  const ctx = m.getContext('2d')!;
  ctx.drawImage(c, 0, 0, 64, 64);
  return formatoGuardado(false, ctx.getImageData(0, 0, 64, 64).data);
}

/** Reduce la imagen subida para que quepa en el almacenamiento local (WebP si el navegador sabe, como texto). */
export async function reducirImagen(f: File, lado: number, calidad = CALIDAD_IMAGEN): Promise<string> {
  const c = await lienzoDe(f, lado);
  return c.toDataURL(formatoDe(c), calidad);
}

/** La imagen convertida en el navegador (A1.10; a WebP si sabe), lista para subir, con lo que mide de verdad. */
export async function convertirImagen(f: File, lado: number, calidad = CALIDAD_IMAGEN): Promise<{ blob: Blob; ancho: number; alto: number }> {
  const c = await lienzoDe(f, lado);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, formatoDe(c), calidad));
  if (!blob) throw new Error('El navegador no ha podido convertir la imagen');
  return { blob, ancho: c.width, alto: c.height };
}
