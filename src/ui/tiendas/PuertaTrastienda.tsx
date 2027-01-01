// La puerta de la trastienda, en directo (fase 3). Cuando un jugador llama, al Máster le sale una ventanita con quién
// llama, dónde, el requisito (y si lo cumple o lo que sacó en la tirada) y tres botones: abrir, pedir la tirada o
// negarse. Si pide la tirada, al jugador le sale el botón para tirarla (va al registro, como cualquier tirada). Al abrir
// o negar, el jugador recibe el aviso. Va aparte de los tratos (TratoEnDirecto.tsx), aunque viaja como uno.
import { useEffect, useRef } from 'react';
import { NOMBRE_HAB } from '../../domain/catalogo';
import { estiloDe, tirar, type Tirada } from '../../domain/dados';
import { hoja } from '../../domain/hoja';
import { CD_TRASTIENDA, cdDeLlamada, cumpleReputacion, NOMBRE_REPUTACION, requisitoCompleto, vendedorDe, type Tienda, type Trato } from '../../domain/tiendas';
import type { Estado, Habilidad } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { UI } from '../iconos';
import { Esquinas, Icono } from '../piezas';
import '../../styles/tiendas.css';
import { Imagen } from '../Imagen';

const primero = (n?: string) => n?.split(' ')[0] ?? 'Alguien';
const nombreHab = (h?: string) => NOMBRE_HAB[h as Habilidad] ?? h ?? 'la tirada';

/** El requisito de la trastienda en palabras, y si se cumple (lo que se sabe). */
function textoRequisito(e: Parameters<typeof cumpleReputacion>[0] & Pick<Estado, 'tiendas'>, t: Tienda, x: Trato): string {
  const r = requisitoCompleto(e.tiendas ?? [], t);
  const cd = cdDeLlamada(e.tiendas ?? [], t, x);
  if (x.puerta?.paso === 'tirado') return `Ha sacado ${x.puerta.total} en ${nombreHab(x.puerta.habilidad)} (CD ${cd}): ${(x.puerta.total ?? 0) >= cd ? 'supera' : 'no llega'}`;
  if (x.puerta?.paso === 'tirada') return `Esperando su tirada de ${nombreHab(x.puerta.habilidad)} (CD ${cd})`;
  if (!r) return 'Sin requisito: lo decides tú';
  if (r.tipo === 'tirada') return `Requisito: ${nombreHab(r.habilidad)} CD ${cd}`;
  return `Requisito: reputación ${NOMBRE_REPUTACION[r.nivel]} o más · ${cumpleReputacion(e, t) ? 'la cumple' : 'no la cumple'}`;
}

export function PuertaTrastienda() {
  const { estado, rol, hacerTiendas, tirarYAnotar } = useCofre();
  const avisar = useAvisar();
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const llamadas = (estado.tratos ?? []).filter((t) => t.puerta && (esDm || t.personajeId === pjId));
  const tienda = (x: Trato) => (estado.tiendas ?? []).find((y) => y.id === x.tiendaId);

  // Al jugador: aviso cuando el Máster abre o se niega (solo lo que cambia mientras juega)
  const vistos = useRef<Map<string, string> | null>(null);
  if (!vistos.current) vistos.current = new Map(llamadas.map((x) => [x.id, x.estado]));
  useEffect(() => {
    for (const x of llamadas) {
      const antes = vistos.current!.get(x.id);
      vistos.current!.set(x.id, x.estado);
      if (esDm || antes === x.estado || x.estado === 'propuesto') continue;
      const t = tienda(x);
      const v = primero(t ? vendedorDe(estado, t)?.nombre : undefined);
      if (x.estado === 'cerrado') avisar(`${v} abre la trastienda de ${t?.nombre ?? 'la tienda'} a toda la party`);
      else if (x.estado === 'rechazado') avisar(`${v} no te deja pasar a la trastienda`);
    }
  });

  if (!rol || rol.tipo === 'espectador') return null;
  const abiertas = llamadas.filter((x) => x.estado === 'propuesto');
  // Al Máster: lo que espera su respuesta (lo que espera la tirada del jugador, también, por si quiere abrir ya)
  const x = esDm ? abiertas[0] : abiertas.find((y) => y.puerta?.paso === 'tirada');
  if (!x) return null;
  const t = tienda(x);
  if (!t) return null;
  const vendedor = vendedorDe(estado, t);
  const pj = estado.personajes.find((p) => p.id === x.personajeId);
  const responder = (respuesta: 'abrir' | 'negar' | 'tirada') => hacerTiendas({ tipo: 'responder-trastienda', tratoId: x.id, respuesta });
  const tirarYa = async () => {
    if (!pj || !x.puerta?.habilidad) return;
    const h = hoja(estado, pj);
    const mod = h.habilidades[x.puerta.habilidad as Habilidad]?.total ?? 0;
    const tr: Tirada = { id: crypto.randomUUID(), fecha: Date.now(), quien: pj.id, nombre: primero(pj.nombre), estilo: estiloDe(pj), dados: tirar({ d20: 1 }), modificador: mod, motivo: `${nombreHab(x.puerta.habilidad)} · trastienda de ${t.nombre}` };
    await tirarYAnotar(tr);
    hacerTiendas({ tipo: 'tirar-trastienda', tratoId: x.id, total: tr.dados.reduce((s, d) => s + d.valor, 0) + tr.modificador });
  };

  return (
    <Capa>
      <aside className="panel ti-directo ti-puerta" role="status" aria-label="La puerta de la trastienda">
        <Esquinas />
        <header>
          <span className="ti-directo-cara"><Imagen src={vendedor?.imagenUrl} alt="" siFalla={<Icono d={UI.cofre} />} /></span>
          <div>
            <h2>{esDm ? `${primero(pj?.nombre)} llama a la trastienda` : `${primero(vendedor?.nombre)} te pide una tirada`}</h2>
            <small>{t.nombre}{esDm && abiertas.length > 1 ? ` · y ${abiertas.length - 1} más` : ''}</small>
          </div>
        </header>
        {esDm ? (
          <>
            <p className="ti-puerta-req">{textoRequisito(estado, t, x)}</p>
            <div className="ti-botones">
              <button type="button" className="btn pri" onClick={() => responder('abrir')}>Abrir</button>
              {x.puerta?.paso !== 'tirada' && <button type="button" className="btn sec" onClick={() => responder('tirada')}>{x.puerta?.paso === 'tirado' ? 'Otra tirada' : 'Pedir tirada'}</button>}
              <button type="button" className="btn sec" onClick={() => responder('negar')}>Negarse</button>
            </div>
            {requisitoCompleto(estado.tiendas ?? [], t)?.tipo !== 'tirada' ? <small>Si pides tirada sin requisito de tirada, es de Persuasión CD {CD_TRASTIENDA}.</small> : null}
          </>
        ) : (
          <>
            <p className="ti-puerta-req">Tira {nombreHab(x.puerta?.habilidad)} para entrar.</p>
            <div className="ti-botones"><button type="button" className="btn pri" onClick={() => void tirarYa()}>Tirar {nombreHab(x.puerta?.habilidad)}</button></div>
          </>
        )}
      </aside>
    </Capa>
  );
}
