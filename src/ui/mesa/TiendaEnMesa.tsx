// La tienda encima del tablero: al pulsar en su vendedor sale el escaparate de siempre (tiendas/Escaparate.tsx), con su
// trueque y su trastienda en la misma ventana (tiendas/VentanaTienda.tsx), sin irse al cofre. Los avisos de tratos, de la trastienda y de los trueques también salen aquí.
import { useEffect, useState } from 'react';
import { tiendasDeLista } from '../../domain/tiendas';
import { abrirTiendaMesa, cerrarTiendaMesa, useTiendaMesa } from '../../store/tiendaMesa';
import { useCofre } from '../../store/cofre';
import { CrearTienda } from '../tiendas/CrearTienda';
import { PuertaTrastienda } from '../tiendas/PuertaTrastienda';
import { AvisoTiradas } from '../tiendas/AvisoTiradas';
import { AvisoTrueque } from '../tiendas/Trueque';
import { useTiendaQueSeCierra, VentanaTienda } from '../tiendas/VentanaTienda';
import { TratoEnDirecto } from '../TratoEnDirecto';
import '../../styles/tiendas.css';

export function TiendaEnMesa() {
  const { estado } = useCofre();
  const ver = useTiendaMesa();
  const [editar, setEditar] = useState(false);
  // Si el Máster la cierra mientras se mira, al jugador le deja de llegar y la ventana se va
  const t = ver ? tiendasDeLista(estado.tiendas ?? []).find((x) => x.id === ver.id) : undefined;
  useTiendaQueSeCierra(ver?.id, t, cerrarTiendaMesa);
  useEffect(() => cerrarTiendaMesa, []);
  return (
    <>
      <TratoEnDirecto />
      <PuertaTrastienda />
      <AvisoTiradas />
      <AvisoTrueque onIr={(id) => abrirTiendaMesa(id, true)} />
      {t && editar && <CrearTienda t={t} onCerrar={() => setEditar(false)} />}
      {/* Escaparate y trueque en la misma ventana: cambiar de cara no la reinicia (tiendas/VentanaTienda.tsx) */}
      {t && !editar && <VentanaTienda key={t.id} t={t} en={ver?.trueque ? 'trueque' : 'escaparate'} onEn={(c) => abrirTiendaMesa(t.id, c === 'trueque')} onEditar={() => setEditar(true)} onCerrar={cerrarTiendaMesa} />}
    </>
  );
}
