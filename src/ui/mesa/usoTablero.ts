// Lo que une el lienzo del tablero con la campaña (B1): qué escena ve cada uno (domain/escenas.ts) y, por el canal
// efímero (A1.6, M-1e), los pings de los demás y la cámara del Máster cuando pide «seguid mi cámara». Los punteros de
// los demás se quitaron el 2026-12-01: mandaban un aviso a cada movimiento del ratón y la web iba peor.
// Lo usa EsqueletoMesa; el lienzo en sí es TableroLienzo.

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { conCambios, escena as escenaPorId, escenaDe, escenaDelEspectador, mapaDe, type CambiosCuadricula } from '../../domain/escenas';
import { momento } from '../../domain/momentos';
import { COLOR_MASTER, colorValido, type Efimero } from '../../domain/presencia';
import { useCofre } from '../../store/cofre';
import type { OyentesLienzo } from '../../tablero/Lienzo';
import { mismaVista, vistaDeEscena } from '../../tablero/vista';
import type { ControlTablero } from './TableroLienzo';

/** Tras dejar de mover la cámara, se manda su posición final (el canal se salta los avisos demasiado seguidos). */
const CAMARA_FINAL_MS = 300;

/**
 * La escena que el Máster abrió solo para él se recuerda mientras dure la pestaña (por campaña): al ir al Cofre la Mesa
 * se desmonta y, al volver, tiene que seguir en el mapa en el que estaba, no en el del grupo.
 */
const CLAVE_PROPIA = 'mesa-escena-propia:';
function leerPropia(campanaId: string | null): string | null {
  if (!campanaId) return null;
  try { return sessionStorage.getItem(CLAVE_PROPIA + campanaId); } catch { return null; }
}
function guardarPropia(campanaId: string | null, id: string | null) {
  if (!campanaId) return;
  try {
    if (id) sessionStorage.setItem(CLAVE_PROPIA + campanaId, id);
    else sessionStorage.removeItem(CLAVE_PROPIA + campanaId);
  } catch { /* sin sessionStorage solo se pierde el recuerdo */ }
}

export function useTablero(esDm: boolean, control: MutableRefObject<ControlTablero | null>) {
  const { estado, rol, actor, sync, hacerMesa } = useCofre();
  const { efimero, escucharEfimero, yoPresente, presentes } = sync;
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : null;
  // El Máster puede abrir otra escena solo para él (para prepararla); los jugadores, la suya
  const campanaId = sync.activa?.id ?? null;
  const [propia, setPropia] = useState<string | null>(() => leerPropia(campanaId));
  // En línea la campaña puede llegar un momento después de abrirse la Mesa (al volver del Cofre o al recargar): en
  // cuanto se sabe cuál es, se vuelve a mirar qué escena tenía abierta el Máster, para no quedarse en la del grupo
  useEffect(() => { setPropia(leerPropia(campanaId)); }, [campanaId]);
  // Un espectador va solo adonde estén más personajes
  const delGrupo = rol?.tipo === 'espectador' ? escenaDelEspectador(estado) : escenaDe(estado, pjId);
  // O un momento de una escena (momentos.ts), para prepararlo sin que nadie lo vea. En cuanto se enseña, es la escena
  const fila = esDm ? momento(estado, propia) : undefined;
  const suEscena = escenaPorId(estado, fila?.momentoDe);
  const preparando = fila && suEscena && suEscena.momento !== fila.id ? { momento: fila, escena: suEscena } : null;
  const escena = preparando?.momento ?? suEscena ?? (esDm ? escenaPorId(estado, propia) : undefined) ?? delGrupo;
  const mapa = mapaDe(estado, escena);
  // La cuadrícula que el Máster está ajustando (M-1c): se ve al momento y se guarda al dejar de tocarla
  const [borrador, setBorrador] = useState<CambiosCuadricula | null>(null);
  const borradorVivo = useRef<{ escenaId: string; c: CambiosCuadricula } | null>(null);
  const guardarTras = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guardarBorrador = useCallback(() => {
    if (guardarTras.current) clearTimeout(guardarTras.current);
    guardarTras.current = null;
    const b = borradorVivo.current;
    borradorVivo.current = null;
    if (b) hacerMesa({ tipo: 'editar-escena', escenaId: b.escenaId, cambios: { cuadricula: b.c } });
    setBorrador(null);
  }, [hacerMesa]);
  const cambiarCuadricula = useCallback((c: CambiosCuadricula, ya = false) => {
    if (!escena) return;
    if (borradorVivo.current && borradorVivo.current.escenaId !== escena.id) guardarBorrador();
    const junto = { ...(borradorVivo.current?.c ?? {}), ...c };
    borradorVivo.current = { escenaId: escena.id, c: junto };
    setBorrador(junto);
    if (guardarTras.current) clearTimeout(guardarTras.current);
    if (ya) guardarBorrador();
    else guardarTras.current = setTimeout(guardarBorrador, 500);
  }, [escena, guardarBorrador]);
  useEffect(() => () => { if (guardarTras.current) clearTimeout(guardarTras.current); }, []);
  // Una cuadrícula de prueba que no se guarda (la de «Alinear con el mapa» mientras se marcan referencias)
  const [prueba, setPrueba] = useState<CambiosCuadricula | null>(null);
  useEffect(() => { setPrueba(null); }, [escena?.id]);
  const conBorrador = useMemo(() => {
    const c = borrador || prueba ? { ...(borrador ?? {}), ...(prueba ?? {}) } : null;
    return escena && c ? conCambios(escena, { cuadricula: c }, escena.actualizada) : escena;
  }, [escena, borrador, prueba]);
  const vistaNueva = useMemo(() => vistaDeEscena(conBorrador, mapa), [conBorrador, mapa]);
  // Si sale la misma de antes (abrir una puerta o tocar la niebla cambian la escena, no lo que se pinta de ella), se
  // sigue con la de antes: así el lienzo no lo repinta todo
  const vistaAntes = useRef(vistaNueva);
  const vista = useMemo(() => (mismaVista(vistaAntes.current, vistaNueva) ? vistaAntes.current : vistaNueva), [vistaNueva]);
  useEffect(() => { vistaAntes.current = vista; }, [vista]);
  const escenaId = escena?.id ?? null;
  const color = colorValido(estado.personajes.find((p) => p.id === pjId)?.color ?? COLOR_MASTER);
  const nombre = actor || (esDm ? 'Máster' : 'Alguien');

  // Opciones del Máster (solo en este navegador)
  const [comoJugador, setComoJugador] = useState(false);
  const [seguidme, setSeguidme] = useState(false);

  // Los pings y la cámara de los demás, solo los de mi escena
  const escenaVivo = useRef(escenaId);
  escenaVivo.current = escenaId;
  const esDmUsuario = useRef((u: string) => presentes.some((p) => p.usuario === u && p.rol === 'dm'));
  esDmUsuario.current = (u: string) => presentes.some((p) => p.usuario === u && p.rol === 'dm');
  useEffect(() => escucharEfimero((e: Efimero) => {
    if (e.quien === yoPresente) return;
    if (e.tipo === 'ping' && e.escena === escenaVivo.current && Number.isFinite(e.x) && Number.isFinite(e.y)) {
      control.current?.ping(e.x, e.y, colorValido(e.color));
      if (e.centrar && esDmUsuario.current(e.quien)) control.current?.mirar(e.x, e.y);
    } else if (e.tipo === 'camara' && !esDm && e.escena === escenaVivo.current && esDmUsuario.current(e.quien)
        && [e.x, e.y, e.zoom].every(Number.isFinite)) {
      control.current?.mirar(e.x, e.y, e.zoom);
    }
  }), [escucharEfimero, yoPresente, esDm, control]);

  const camaraFinal = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (camaraFinal.current) clearTimeout(camaraFinal.current); }, []);
  const oyentes = useMemo<OyentesLienzo>(() => ({
    ping: (p, centrar) => {
      const x = Math.round(p.x), y = Math.round(p.y);
      control.current?.ping(x, y, color);
      efimero({ tipo: 'ping', quien: yoPresente, nombre, color, escena: escenaId, x, y, ...(centrar && esDm ? { centrar: true } : {}) });
    },
    ...(esDm && seguidme ? {
      camara: (c) => {
        const mandar = () => efimero({ tipo: 'camara', quien: yoPresente, escena: escenaId, x: Math.round(c.x), y: Math.round(c.y), zoom: c.zoom });
        mandar();
        if (camaraFinal.current) clearTimeout(camaraFinal.current);
        camaraFinal.current = setTimeout(mandar, CAMARA_FINAL_MS);
      },
    } : {}),
  }), [efimero, yoPresente, nombre, color, escenaId, esDm, seguidme, control]);

  // El jugador al que el Máster lleva a otra escena: fundido y un letrero que se va solo
  const [letrero, setLetrero] = useState<string | null>(null);
  const antes = useRef(escenaId);
  // El reloj del letrero va aparte del efecto: si la escena cambia mientras se ve (el Máster la toca), el efecto vuelve a
  // pasar y no debe cortarlo, o el letrero se quedaba puesto (ya invisible) y en el viaje siguiente no se veía
  const quitarLetrero = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (quitarLetrero.current) clearTimeout(quitarLetrero.current); }, []);
  useEffect(() => {
    if (antes.current === escenaId) return;
    const habia = antes.current;
    antes.current = escenaId;
    if (esDm || !habia || !escena) return;
    setLetrero(escena.nombre);
    if (quitarLetrero.current) clearTimeout(quitarLetrero.current);
    quitarLetrero.current = setTimeout(() => { quitarLetrero.current = null; setLetrero(null); }, 3000);
  }, [escenaId, escena, esDm]);

  const alternarComoJugador = useCallback(() => setComoJugador((v) => !v), []);
  const alternarSeguidme = useCallback(() => setSeguidme((v) => !v), []);

  const ver = useCallback((id: string | null) => { setPropia(id); guardarPropia(campanaId, id); }, [campanaId]);
  return {
    vista, escena: conBorrador, /** Guarda ya la cuadrícula a medio ajustar: antes de cambiar de momento, o caería en el otro. */ asentar: guardarBorrador, preparando, mapa, delGrupo, ver, letrero, cambiarCuadricula, probarCuadricula: setPrueba, oyentes, comoJugador, alternarComoJugador, seguidme, alternarSeguidme,
  };
}
