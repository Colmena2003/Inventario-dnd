// Ventanas de las bolsas abiertas: cada bolsa tiene su propia rejilla, a la que se arrastra desde la rejilla
// principal y desde la que se arrastra fuera. Se pueden tener varias abiertas y moverlas por la pantalla
// arrastrando su cabecera. Lo de dentro se usa, se edita y se borra igual que en el inventario normal.

import { useCallback, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { nombreReservado, puedeVerContenido } from '../domain/contenedores';
import { cumpleFiltros, SIN_FILTROS } from '../domain/filtros';
import { CLASE_RAREZA, contenidoDe, fmtKg, nombreDe, ordenesDe, pesoContenidoCargaKg, pesoContenidoKg, primerNombre } from '../domain/reglas';
import type { Objeto } from '../domain/tipos';
import { usa } from '../domain/herramientas';
import { useCofre } from '../store/cofre';
import { useArrastre } from './arrastre';
import { useAvisar } from './avisos';
import { CtxBolsas, useBolsas, type ApiBolsas } from './bolsasCtx';
import { useDobleClic } from './Dialogos';
import { useEditor } from './editorCtx';
import { UI } from './iconos';
import { RejillaObjetos } from './interaccion';
import { ALTO, useLienzo } from './lienzo';
import { BotonMenu, type OpcionMenu } from './Menu';
import { Dinero } from './Dinero';
import { CANDADO, Esquinas, Icono, ImagenObjeto } from './piezas';

const MAX_ABIERTAS = 4;
const POR_FILA = 6;
const ANCHO = 392;

export function BolsasProvider({ children }: { children: ReactNode }) {
  const [abiertas, setAbiertas] = useState<string[]>([]);
  const api = useMemo<ApiBolsas>(() => {
    const delante = (id: string) => setAbiertas((l) => [...l.filter((x) => x !== id), id].slice(-MAX_ABIERTAS));
    return {
      abiertas,
      abrir: delante,
      traerDelante: (id) => setAbiertas((l) => (l.includes(id) && l[l.length - 1] !== id ? [...l.filter((x) => x !== id), id] : l)),
      cerrar: (id) => setAbiertas((l) => (l.includes(id) ? l.filter((x) => x !== id) : l)),
      alternar: (id) => setAbiertas((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-MAX_ABIERTAS))),
    };
  }, [abiertas]);
  return <CtxBolsas.Provider value={api}>{children}</CtxBolsas.Provider>;
}

/** Las ventanas de las bolsas abiertas. Va dentro del lienzo y de los proveedores de ficha, editor y menús. */
export function VentanasBolsas({ busqueda }: { busqueda: string }) {
  const { estado } = useCofre();
  const { abiertas } = useBolsas();
  const { ancho } = useLienzo();
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const mover = useCallback((id: string, x: number, y: number) => setPos((p) => ({ ...p, [id]: { x, y } })), []);
  const bolsas = abiertas.map((id) => estado.objetos.find((o) => o.id === id)).filter((b): b is Objeto => !!b?.contenedor);
  return (
    <>
      {bolsas.map((b, i) => {
        // Las nuevas salen escalonadas hacia el centro
        const p = pos[b.id] ?? { x: Math.round(ancho / 2 - ANCHO / 2 + 40 * (i - 1)), y: 190 + 36 * i };
        return <VentanaBolsa key={b.id} bolsa={b} x={p.x} y={p.y} z={10 + i} busqueda={busqueda} onMover={mover} />;
      })}
    </>
  );
}

function VentanaBolsa({ bolsa: b, x, y, z, busqueda, onMover }: {
  bolsa: Objeto; x: number; y: number; z: number; busqueda: string; onMover: (id: string, x: number, y: number) => void;
}) {
  const { estado, actor, validar, ordenar, vaciarBolsa, privada } = useCofre();
  const { cerrar, traerDelante } = useBolsas();
  const { arrastre } = useArrastre();
  const { escala, ancho } = useLienzo();
  const editor = useEditor();
  const avisar = useAvisar();
  const onDoble = useDobleClic();
  const [q, setQ] = useState('');
  const ref = useRef<HTMLElement>(null);

  const c = b.contenedor!;
  const ve = puedeVerContenido(estado, actor, b);
  const dentro = ve ? contenidoDe(estado, b.id) : [];
  const visibles = q.trim() ? dentro.filter((o) => cumpleFiltros(o, SIN_FILTROS, q)) : dentro;
  const real = pesoContenidoKg(estado, b.id);
  const cuenta = pesoContenidoCargaKg(estado, b);
  const valor = dentro.reduce((s, o) => s + o.valorPo * o.cantidad, 0);
  const minimo = Math.max(POR_FILA * 3, Math.ceil((c.capacidad ?? POR_FILA * 4) / POR_FILA) * POR_FILA);
  const dueno = nombreDe(estado, b.propietario);

  const destino = { propietario: b.propietario, dentroDe: b.id };
  const sobre = arrastre?.objetivo?.clave.startsWith(`bolsa:${b.id}`) ?? false;
  const v = arrastre && arrastre.objeto.dentroDe !== b.id ? validar(arrastre.objeto.id, destino) : null;

  // La cabecera arrastra la ventana (en píxeles de diseño: el lienzo está escalado)
  const arrastrarVentana = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as Element).closest('button, input')) return;
    traerDelante(b.id);
    const x0 = e.clientX, y0 = e.clientY;
    const mov = (ev: PointerEvent) => {
      const nx = Math.max(-ANCHO + 80, Math.min(ancho - 80, x + (ev.clientX - x0) / escala));
      const ny = Math.max(0, Math.min(ALTO - 60, y + (ev.clientY - y0) / escala));
      onMover(b.id, Math.round(nx), Math.round(ny));
    };
    // También al perder la ventana (soltar en otra aplicación): si no, la bolsa seguía al ratón sin botón pulsado
    const fin = () => { window.removeEventListener('pointermove', mov); window.removeEventListener('pointerup', fin); window.removeEventListener('pointercancel', fin); window.removeEventListener('blur', fin); };
    window.addEventListener('pointermove', mov);
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', fin);
    window.addEventListener('blur', fin);
  };

  const opciones: OpcionMenu[] = ve ? [
    { texto: 'Añadir objeto nuevo aquí', icono: UI.mas, onClick: () => editor.nuevo({ propietario: b.propietario, dentroDe: b.id }) },
    { titulo: 'Ordenar por' },
    ...ordenesDe(estado).map((o) => ({ texto: o.texto, icono: UI.ordenar, onClick: () => ordenar(b.propietario, o.id, b.id) })),
    'separador',
    { texto: 'Vaciar al inventario', icono: UI.flecha, desactivada: !dentro.length, onClick: () => { const m = vaciarBolsa(b.id); avisar(m ?? `${b.nombre} vaciada`, !!m); } },
    b.privadaPara
      ? { texto: 'Hacer visible para todos', icono: UI.ojo, onClick: () => { const m = privada(b.id, false); avisar(m ?? `${b.nombre}: todos ven lo que lleva`, !!m); } }
      : { texto: 'Hacer privada', icono: CANDADO, onClick: () => { const m = privada(b.id, true); avisar(m ?? `${b.nombre}: solo su jugador ve lo que lleva`, !!m); } },
    { texto: 'Editar bolsa', icono: UI.lapiz, onClick: () => editor.editar(b) },
  ] : [{ titulo: `Privada de ${nombreReservado(estado, b.privadaPara)}` }];

  return (
    <section
      ref={ref} className={`panel bolsa-ventana ${c.color ? 'con-color' : ''}`} aria-label={`Bolsa ${b.nombre}`} data-drop={`bolsa:${b.id}`}
      style={{ left: x, top: y, zIndex: z, '--bolsa': c.color ?? 'var(--oro)' } as CSSProperties}
      onPointerDown={() => traerDelante(b.id)}
    >
      <Esquinas />
      {v && (
        <>
          <div className={`marco-drop ${v.ok ? 'ok' : 'mal'} ${sobre ? 'fuerte' : ''}`} />
          {sobre && <div className={`insignia ${v.ok ? 'ok' : 'mal'}`}><Icono d={v.ok ? UI.check : UI.cruz} />{v.ok ? `Meter en ${b.nombre}` : v.motivo}</div>}
        </>
      )}
      <header className="bv-cab" onPointerDown={arrastrarVentana}>
        <span className={`slot has bolsa ${CLASE_RAREZA[b.rareza]}`} aria-hidden="true"><ImagenObjeto o={b} /></span>
        <div className="bv-titulo">
          <h2 title={b.nombre}>{b.privadaPara && <Icono d={CANDADO} size={14} />}{b.nombre}</h2>
          <span>
            {b.propietario.tipo !== 'personaje' ? nombreDe(estado, b.propietario) : primerNombre(dueno)}
            {ve ? ` · ${dentro.length}${c.capacidad ? ` / ${c.capacidad}` : ''} objeto${dentro.length === 1 ? '' : 's'}` : ' · privada'}
          </span>
        </div>
        <BotonMenu className="ibtn" etiqueta={`Opciones de ${b.nombre}`} opciones={opciones} lado="dcha"><Icono d={UI.menu} /></BotonMenu>
        <button type="button" className="ibtn" aria-label={`Cerrar ${b.nombre}`} title="Cerrar" onClick={() => cerrar(b.id)}><Icono d={UI.cruz} /></button>
      </header>

      {ve ? (
        <>
          <div className="bv-herr">
            <label className="bv-buscar">
              <Icono d={UI.lupa} size={14} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en la bolsa" aria-label={`Buscar en ${b.nombre}`} />
            </label>
            <button type="button" className="chip" title="Añadir objeto nuevo dentro" onClick={() => editor.nuevo({ propietario: b.propietario, dentroDe: b.id })}>
              <Icono d={UI.mas} size={13} />Nuevo
            </button>
          </div>
          <RejillaObjetos
            className="rejilla bv-rejilla" aria-label={`Contenido de ${b.nombre}`} objetos={visibles} dueno={b.propietario} dentroDe={b.id}
            minimo={q.trim() ? POR_FILA * 2 : minimo} porFila={POR_FILA} busqueda={busqueda} onDoble={onDoble} porCelda={!q.trim()} valido={!!v?.ok}
          />
          {!dentro.length && <p className="bv-vacia">Vacía. Arrastra objetos aquí o usa Ctrl+clic en ellos.</p>}
          <footer className="bv-pie">
            {usa(estado, 'peso') && <span title="Lo que pesa lo de dentro">
              <Icono d={UI.peso} size={14} />
              {fmtKg(real)} kg{c.magica ? <> · cuenta <b>{fmtKg(cuenta)}</b> kg</> : null}
            </span>}
            <span><Dinero k="po" cantidad={valor} /></span>
            {c.magica && <span className="bv-magica">Bolsa mágica</span>}
          </footer>
        </>
      ) : (
        <div className="bv-privada">
          <Icono d={CANDADO} size={34} />
          <p>Bolsa privada de <b>{nombreReservado(estado, b.privadaPara)}</b>: solo su jugador ve lo que hay dentro.</p>
          <p className="bv-nota">Puedes meterle cosas arrastrándolas aquí.</p>
        </div>
      )}
    </section>
  );
}
