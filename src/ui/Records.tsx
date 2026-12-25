// Récords y estadísticas de las tiradas (vista «Récords» de Estadísticas): lo más destacado de la party y,
// por personaje, sus críticos y pifias, la media de cada dado, el mayor golpe y lo que más usa.

import type { CSSProperties, ReactNode } from 'react';
import { carasDe, esEstandar, type TipoDado } from '../domain/dados';
import { masUsado, media, mediaEsperada, recordsVacios, type Marca, type RecordsPj } from '../domain/records';
import { fmtNum, primerNombre } from '../domain/reglas';
import { useCofre } from '../store/cofre';
import { UI } from './iconos';
import { DADOS } from './iconosJuego';
import { Icono, iniciales } from './piezas';
import { preguntar } from './preguntar';
import { Imagen } from './Imagen';

type Fila = { id: string; nombre: string; color: string; imagen?: string; r: RecordsPj };

const fecha = (f: number) => new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const dec = (n: number) => n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Con pocas tiradas la media no dice nada. */
const MIN_MEDIA = 5;

export function Records() {
  const { estado, rol, reiniciarRecords } = useCofre();
  const recs = estado.records ?? {};
  const filas: Fila[] = [
    ...estado.personajes.map((p) => ({ id: p.id, nombre: primerNombre(p.nombre), color: p.color, imagen: p.imagenUrl, r: recs[p.id] ?? recordsVacios() })),
    ...(recs.dm ? [{ id: 'dm', nombre: 'DM', color: '#e2c27a', r: recs.dm }] : []),
  ];
  const conTiradas = filas.filter((f) => f.r.tiradas > 0);
  /** Quién tiene el valor más alto (o más bajo) de algo. */
  const top = (valor: (f: Fila) => number | null, desc = true): { f: Fila; v: number } | undefined =>
    conTiradas.map((f) => ({ f, v: valor(f) })).filter((x): x is { f: Fila; v: number } => x.v != null && x.v > 0)
      .sort((a, b) => (desc ? b.v - a.v : a.v - b.v))[0];
  const mediaD20 = (f: Fila) => ((f.r.dados.d20?.n ?? 0) >= MIN_MEDIA ? media(f.r.dados.d20) : null);
  const golpe = conTiradas.filter((f) => f.r.mayorDano).sort((a, b) => b.r.mayorDano!.valor - a.r.mayorDano!.valor)[0];
  const objeto = filas.flatMap((f) => { const m = masUsado(f.r.objetos); return m ? [{ f, ...m }] : []; }).sort((a, b) => b.n - a.n)[0];
  const rasgo = filas.flatMap((f) => { const m = masUsado(f.r.rasgos); return m ? [{ f, ...m }] : []; }).sort((a, b) => b.n - a.n)[0];
  const criticos = top((f) => f.r.criticos);
  const pifias = top((f) => f.r.pifias);
  const suerte = top(mediaD20);
  const gafe = top(mediaD20, false);
  const tiradas = top((f) => f.r.tiradas);
  // Combate (A3.9): lo que se cuenta al aplicar el daño desde el registro
  const deTodos = (valor: (f: Fila) => number) => filas.map((f) => ({ f, v: valor(f) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v)[0];
  const hecho = deTodos((f) => f.r.combate?.hecho ?? 0);
  const abatidos = deTodos((f) => f.r.combate?.abatidos ?? 0);
  const recibido = deTodos((f) => f.r.combate?.recibido ?? 0);
  const curado = deTodos((f) => f.r.combate?.curado ?? 0);

  if (!conTiradas.length && !objeto && !rasgo && !hecho && !recibido) {
    return (
      <div className="bib-vacia rec-vacio">
        <Icono d={DADOS.d20} size={48} />
        <h2>Aún no hay récords</h2>
        <p>Se apuntan solos con cada tirada que ve la party (ataques, daño, rasgos, dados sueltos) y con cada objeto que se usa.</p>
      </div>
    );
  }

  return (
    <div className="records">
      {rol?.tipo === 'dm' && (
        <div className="rec-herr">
          <span>Los récords se apuntan solos con cada tirada que ve la party.</span>
          <button type="button" className="btn peligro-sec" onClick={async () => { if (await preguntar({ titulo: '¿Borrar los récords de toda la party?', texto: 'Las cuentas de todos vuelven a cero. No se puede deshacer.', confirmar: 'Borrar los récords', peligro: true })) reiniciarRecords(); }}>
            <Icono d={UI.papelera} size={14} />Limpiar todos los récords
          </button>
        </div>
      )}
      <section className="rec-destacados" aria-label="Lo más destacado">
        {golpe && <Destacado titulo="Mayor golpe" f={golpe} valor={golpe.r.mayorDano!.valor} nota={nota(golpe.r.mayorDano!)} icono={UI.rayo} grande />}
        {criticos && <Destacado titulo="Más críticos" f={criticos.f} valor={criticos.v} nota="20 naturales en el d20" icono={DADOS.d20} />}
        {suerte && <Destacado titulo="Mejor suerte" f={suerte.f} valor={dec(suerte.v)} nota={`media del d20 (se esperan ${dec(10.5)})`} icono={UI.estrella} />}
        {gafe && gafe.f.id !== suerte?.f.id && <Destacado titulo="Gafe de la mesa" f={gafe.f} valor={dec(gafe.v)} nota="media del d20 más baja" icono={UI.calavera} />}
        {pifias && <Destacado titulo="Más pifias" f={pifias.f} valor={pifias.v} nota="1 naturales en el d20" icono={UI.calavera} />}
        {tiradas && <Destacado titulo="Más tiradas" f={tiradas.f} valor={tiradas.v} nota="dados lanzados en la mesa" icono={DADOS.d6} />}
        {hecho && <Destacado titulo="Más daño hecho" f={hecho.f} valor={fmtNum(hecho.v)} nota="aplicado a sus objetivos" icono={UI.rayo} />}
        {abatidos && <Destacado titulo="Más abatidos" f={abatidos.f} valor={abatidos.v} nota="criaturas que dejó a 0 PV" icono={UI.calavera} />}
        {recibido && <Destacado titulo="El más castigado" f={recibido.f} valor={fmtNum(recibido.v)} nota="daño recibido" icono={UI.escudoCa} />}
        {curado && <Destacado titulo="Mejor sanador" f={curado.f} valor={fmtNum(curado.v)} nota="PV curados a otros y a sí mismo" icono={UI.corazon} />}
        {objeto && <Destacado titulo="Objeto estrella" f={objeto.f} valor={objeto.n} nota={objeto.nombre} icono={UI.cofre} />}
        {rasgo && <Destacado titulo="Rasgo favorito" f={rasgo.f} valor={rasgo.n} nota={rasgo.nombre} icono={UI.estrella} />}
      </section>

      <section className="rec-personajes" aria-label="Récords por personaje">
        {filas.map((f) => <TarjetaRecords key={f.id} f={f} />)}
      </section>

    </div>
  );
}

const nota = (m: Marca) => `${m.motivo ?? 'Tirada'} · ${fecha(m.fecha)}`;

function Retrato({ f }: { f: Fila }) {
  return <span className="rec-retrato"><Imagen src={f.imagen} alt="" siFalla={f.id === 'dm' ? 'DM' : iniciales(f.nombre)} /></span>;
}

function Destacado({ titulo, f, valor, nota: texto, icono, grande }: { titulo: string; f: Fila; valor: ReactNode; nota: string; icono: string; grande?: boolean }) {
  return (
    <article className={`rec-dest ${grande ? 'grande' : ''}`} style={{ '--c': f.color } as CSSProperties}>
      <span className="rec-dest-t"><Icono d={icono} size={14} />{titulo}</span>
      <b className="rec-dest-v">{valor}</b>
      <span className="rec-dest-quien"><Retrato f={f} />{f.nombre}</span>
      <small title={texto}>{texto}</small>
    </article>
  );
}

function TarjetaRecords({ f }: { f: Fila }) {
  const { rol, reiniciarRecords } = useCofre();
  const r = f.r;
  // Cada jugador puede limpiar los suyos; el DM, los de cualquiera
  const puede = rol?.tipo === 'dm' || (rol?.tipo === 'jugador' && rol.personajeId === f.id);
  const vacio = r.tiradas === 0 && !Object.keys(r.objetos).length && !Object.keys(r.rasgos).length;
  const d20 = r.dados.d20;
  const m20 = media(d20);
  const obj = masUsado(r.objetos);
  const ras = masUsado(r.rasgos);
  const dados = (Object.keys(r.dados) as TipoDado[]).filter((t) => r.dados[t]?.n).sort((a, b) => carasDe(a) - carasDe(b));
  return (
    <article className="rec-pj" style={{ '--c': f.color } as CSSProperties}>
      <header>
        <Retrato f={f} />
        <div><h3>{f.nombre}</h3><span>{fmtNum(r.tiradas)} tiradas · {fmtNum(r.ataques)} ataques</span></div>
        {puede && !vacio && (
          <button
            type="button" className="ibtn rec-limpiar" title={`Limpiar los récords de ${f.nombre}`} aria-label={`Limpiar los récords de ${f.nombre}`}
            onClick={async () => { if (await preguntar({ titulo: `¿Borrar los récords de ${f.nombre}?`, texto: 'Sus cuentas vuelven a cero. No se puede deshacer.', confirmar: 'Borrar los récords', peligro: true })) reiniciarRecords(f.id); }}
          >
            <Icono d={UI.papelera} size={14} />
          </button>
        )}
      </header>
      {r.tiradas === 0 && !obj && !ras && !r.combate?.recibido && !r.combate?.hecho ? <p className="rec-nada">Sin tiradas todavía.</p> : (
        <>
          <div className="rec-cifras">
            <Cifra k="Críticos" v={r.criticos} clase="bien" />
            <Cifra k="Pifias" v={r.pifias} clase="mal" />
            <Cifra k="Media d20" v={m20 == null ? '—' : dec(m20)} clase={m20 == null ? '' : m20 >= 10.5 ? 'bien' : 'mal'} />
            <Cifra k="Daño total" v={fmtNum(r.danoTotal)} />
          </div>
          <dl className="rec-lista">
            {r.mayorDano && <div><dt>Mayor golpe</dt><dd><b>{r.mayorDano.valor}</b> {nota(r.mayorDano)}</dd></div>}
            {r.mayorCuracion && <div><dt>Mayor curación</dt><dd><b>{r.mayorCuracion.valor}</b> {nota(r.mayorCuracion)}</dd></div>}
            {r.mayorTirada && <div><dt>Tirada más alta</dt><dd><b>{r.mayorTirada.valor}</b> {nota(r.mayorTirada)}</dd></div>}
            {obj && <div><dt>Objeto más usado</dt><dd><b>{obj.n}×</b> {obj.nombre}</dd></div>}
            {ras && <div><dt>Rasgo más usado</dt><dd><b>{ras.n}×</b> {ras.nombre}</dd></div>}
            {r.curacionTotal > 0 && <div><dt>Curación total</dt><dd><b>{fmtNum(r.curacionTotal)}</b> PV</dd></div>}
            {!!r.combate?.hecho && <div><dt>Daño hecho</dt><dd><b>{fmtNum(r.combate.hecho)}</b> aplicado</dd></div>}
            {!!r.combate?.abatidos && <div><dt>Abatidos</dt><dd><b>{r.combate.abatidos}</b> {r.combate.abatidos === 1 ? 'criatura' : 'criaturas'}</dd></div>}
            {!!r.combate?.recibido && <div><dt>Daño recibido</dt><dd><b>{fmtNum(r.combate.recibido)}</b></dd></div>}
            {!!r.combate?.curado && <div><dt>Ha curado</dt><dd><b>{fmtNum(r.combate.curado)}</b> PV</dd></div>}
          </dl>
          {dados.length > 0 && (
            <table className="rec-dados">
              <thead><tr><th>Dado</th><th>Tiradas</th><th>Media</th><th title="Veces que salió la cara más alta">Máximos</th><th title="Veces que salió un 1">Unos</th></tr></thead>
              <tbody>
                {dados.map((t) => <FilaDado key={t} t={t} r={r} />)}
              </tbody>
            </table>
          )}
        </>
      )}
    </article>
  );
}

function FilaDado({ t, r }: { t: TipoDado; r: RecordsPj }) {
  const d = r.dados[t]!;
  const m = media(d)!;
  const esperada = mediaEsperada(t);
  // La barra va del mínimo (1) al máximo del dado, con una marca en la media esperada
  const pos = (v: number) => `${Math.max(0, Math.min(100, ((v - 1) / (esperada * 2 - 2)) * 100))}%`;
  return (
    <tr>
      <th><span className={`tj-dado ${esEstandar(t) ? t : 'casero'}`} title={esEstandar(t) ? undefined : 'Dado casero'}><i>{t.slice(1)}</i></span></th>
      <td>{fmtNum(d.n)}</td>
      <td>
        <span className="rec-media">
          <b className={m >= esperada ? 'bien' : 'mal'}>{dec(m)}</b>
          <span className="rec-barra"><i style={{ left: pos(esperada) }} /><s style={{ width: pos(m) }} /></span>
        </span>
      </td>
      <td className="bien">{d.maximos}</td>
      <td className="mal">{d.unos}</td>
    </tr>
  );
}

function Cifra({ k, v, clase = '' }: { k: string; v: ReactNode; clase?: string }) {
  return <div className={`rec-cifra ${clase}`}><b>{v}</b><span>{k}</span></div>;
}
