import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Accion } from '../domain/acciones';
import type { Estado } from '../domain/tipos';

/** Una tabla `parties` de mentira: guarda solo si la versión coincide, como la de verdad. */
function tablaFalsa() {
  const fila = { estado: { party: { nombre: 'x' }, personajes: [], n: 0 } as unknown as Estado, version: 1 };
  const guardados: Estado[] = [];
  let fallar = false;
  /** Cuántas veces se ha pedido cada lista de columnas, y los bytes de estado bajados. */
  const lecturas: Record<string, number> = {};
  let bytesBajados = 0;
  /** Los canales abiertos: lo que uno difunde les llega a los demás, no a él (`self: false`, como de verdad). */
  const canales: CanalFalso[] = [];
  const avisos: unknown[] = [];
  const escuchas: string[] = [];
  const archivos: { id: string; name: string; created_at: string }[] = [];
  const borrados: string[] = [];
  /** Las funciones por código de supabase/04-funciones-por-codigo.sql. */
  const existentes = new Set<string>(['ABC']);
  const borradas: string[] = [];
  const clientes: unknown[][] = [];
  const rpc = async (nombre: string, args: Record<string, unknown>) => {
    if (fallar) return { data: null, error: { message: 'red' } };
    switch (nombre) {
      case 'leer_party':
        // Se cuenta con la misma clave que antes: 'estado, version' = descargas del estado entero
        lecturas['estado, version'] = (lecturas['estado, version'] ?? 0) + 1;
        bytesBajados += JSON.stringify(fila.estado).length;
        return { data: [{ ...fila }], error: null };
      case 'version_party':
        lecturas.version = (lecturas.version ?? 0) + 1;
        return { data: fila.version, error: null };
      case 'guardar_party':
        // Una regla de la base de datos: un estado marcado como malo se rechaza siempre (no es un fallo de red)
        if ((args.p_estado as { malo?: boolean }).malo) return { data: null, error: { code: '23514', message: 'check violation' } };
        if (args.p_version !== fila.version) return { data: null, error: null };
        fila.estado = args.p_estado as Estado; fila.version = fila.version + 1; guardados.push(fila.estado);
        return { data: fila.version, error: null };
      case 'crear_party':
        if (existentes.has(args.p_id as string)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        return { data: null, error: null };
      case 'borrar_party':
        borradas.push(args.p_id as string);
        return { data: existentes.delete(args.p_id as string), error: null };
    }
    return { data: null, error: { message: 'función desconocida' } };
  };
  const channel = () => {
    const canal: CanalFalso = {
      state: 'joined',
      oyentes: {},
      on(tipo, filtro, f) { escuchas.push(tipo); canal.oyentes[`${tipo}:${filtro.event}`] = f; return canal; },
      subscribe(f) { canal.alSuscribir = f; return canal; },
      async send(m) {
        if (m.event === 'version') avisos.push(m.payload);
        for (const otro of canales) if (otro !== canal) otro.oyentes[`broadcast:${m.event}`]?.({ payload: m.payload });
      },
    };
    canales.push(canal);
    return canal;
  };
  const almacen = {
    list: async () => ({ data: archivos, error: null }),
    remove: async (rutas: string[]) => { borrados.push(...rutas); return { error: null }; },
  };
  return {
    fila, guardados, lecturas, existentes, borradas, clientes, canales, avisos, escuchas, archivos, borrados,
    bytesBajados: () => bytesBajados,
    fallar: (si: boolean) => { fallar = si; },
    cliente: { rpc, channel, removeChannel: async () => {}, storage: { from: () => almacen } },
  };
}

interface CanalFalso {
  state: string;
  oyentes: Record<string, (m: { payload: unknown }) => void>;
  alSuscribir?: (estado: string) => void;
  on(tipo: string, filtro: { event: string }, f: (m: { payload: unknown }) => void): CanalFalso;
  subscribe(f: (estado: string) => void): CanalFalso;
  send(m: { event: string; payload: unknown }): Promise<void>;
}

const suma = (n: number) => (e: Estado) => ({ ...e, n: (e as unknown as { n: number }).n + n }) as unknown as Estado;

/**
 * En estas pruebas la Sala no usa el reductor de verdad (acciones.ts tiene los suyos): cada acción de prueba lleva la
 * función que aplica, y una que lanza un error se trata como una acción que ya no vale.
 */
type Prueba = { id: string; tipo: 'prueba'; fecha: number; quien: { rol: null; actor: string } };
let siguienteId = 0;
const funciones = new Map<string, (e: Estado) => Estado>();
const op = (f: (e: Estado) => Estado) => {
  const id = `p${siguienteId++}`;
  funciones.set(id, f);
  return { id, tipo: 'prueba', fecha: 0, quien: { rol: null, actor: '' } } as unknown as Accion;
};
function reductorFalso() {
  class ErrorAccion extends Error { constructor(m: string, readonly permiso = false) { super(m); } }
  const f = (a: Prueba) => funciones.get(a.id) ?? (() => { throw new Error('acción desconocida'); });
  const aplicarAccion = (e: Estado, a: Prueba) => {
    try { return f(a)(e); } catch (err) { throw new ErrorAccion((err as Error).message, (err as Error).message.startsWith('permiso')); }
  };
  return {
    ErrorAccion, aplicarAccion,
    probarAccion: (e: Estado, a: Prueba) => { try { return f(a)(e); } catch { return e; } },
    // Lo que se guarda en el navegador pierde la función: al leerlo, la prueba la recupera por su id
    esAccion: (x: unknown) => !!x && typeof x === 'object',
  };
}
const n = (e: Estado) => (e as unknown as { n: number }).n;

/** localStorage de mentira (en las pruebas no hay navegador). */
const almacenLocal = (() => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(), claves: () => [...m.keys()],
  };
})();

describe('Sala', () => {
  let t: ReturnType<typeof tablaFalsa>;
  const escuchadores: Record<string, () => void> = {};

  beforeEach(() => {
    vi.resetModules();
    t = tablaFalsa();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://falso.test');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'clave');
    vi.doMock('@supabase/supabase-js', () => ({ createClient: (...a: unknown[]) => { t.clientes.push(a); return t.cliente; } }));
    vi.doMock('../domain/acciones', reductorFalso);
    vi.stubGlobal('localStorage', almacenLocal);
    almacenLocal.clear();
    vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {}, visibilityState: 'visible' });
    vi.stubGlobal('window', { addEventListener: (k: string, f: () => void) => { escuchadores[k] = f; }, removeEventListener: () => {} });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  const abrir = async (emitir: (e: Estado, c: string, d?: true | string) => void = () => {}) => {
    const { Sala } = await import('./sincro');
    return (await Sala.abrir('ABC', emitir, (e) => e))!;
  };
  const esperarQue = async (si: () => boolean) => { for (let i = 0; i < 2000 && !si(); i++) await new Promise((ok) => setTimeout(ok, 1)); };

  it('junta en un guardado lo que se pulsa mientras otro está en camino', async () => {
    const s = await abrir();
    for (let i = 0; i < 10; i++) s.aplicar(op(suma(1)));
    await esperarQue(() => n(t.fila.estado) === 10);
    expect(n(t.fila.estado)).toBe(10);
    expect(t.guardados.length).toBeLessThanOrEqual(2);
    s.cerrar();
  });

  it('un cambio que ya no vale se descarta sin perder los demás', async () => {
    const descartes: boolean[] = [];
    const s = await abrir((_e, _c, d) => { if (d) descartes.push(true); });
    s.aplicar(op(suma(1)));
    s.aplicar(op(() => { throw new Error('ya no vale'); }));
    s.aplicar(op(suma(2)));
    await esperarQue(() => n(t.fila.estado) === 3);
    expect(n(t.fila.estado)).toBe(3);
    expect(descartes.length).toBe(1);
    s.cerrar();
  });

  it('una acción sin permiso se descarta diciendo por qué', async () => {
    const motivos: (true | string)[] = [];
    const s = await abrir((_e, _c, d) => { if (d) motivos.push(d); });
    s.aplicar(op(suma(1)));
    s.aplicar(op(() => { throw new Error('permiso: solo el DM'); }));
    await esperarQue(() => n(t.fila.estado) === 1 && !s.porEnviar);
    expect(motivos).toEqual(['permiso: solo el DM']);
    s.cerrar();
  });

  it('las acciones pendientes se guardan en el navegador y se envían al volver a abrir la campaña', async () => {
    t.fallar(true);
    const s = await abrir().catch(() => null);
    // Sin red ni siquiera se abre: se abre con red y se corta después
    expect(s).toBeNull();
    t.fallar(false);
    const s1 = await abrir();
    t.fallar(true);
    s1.aplicar(op(suma(4)));
    s1.aplicar(op(suma(1)));
    await esperarQue(() => almacenLocal.claves().includes('cofre:pendientes:ABC'));
    expect(JSON.parse(almacenLocal.getItem('cofre:pendientes:ABC')!)).toHaveLength(2);
    // Se cierra la pestaña sin haber podido guardar
    s1.cerrar();
    expect(n(t.fila.estado)).toBe(0);
    // Al volver (con red), la campaña se abre con lo pendiente encima y se guarda
    t.fallar(false);
    let visto = -1;
    const s2 = await abrir((e) => { visto = n(e); });
    expect(visto).toBe(5);
    await esperarQue(() => n(t.fila.estado) === 5 && !s2.porEnviar);
    expect(n(t.fila.estado)).toBe(5);
    expect(almacenLocal.getItem('cofre:pendientes:ABC')).toBeNull();
    s2.cerrar();
  });

  it('dos ventanas del mismo navegador no se borran una a otra lo que tienen sin enviar (dos pantallas)', async () => {
    const mesa = await abrir(), cofre = await abrir();
    t.fallar(true);
    mesa.aplicar(op(suma(4)));
    cofre.aplicar(op(suma(1)));
    const cola = () => JSON.parse(almacenLocal.getItem('cofre:pendientes:ABC') ?? '[]') as unknown[];
    expect(cola()).toHaveLength(2);
    // Se cierra el tablero sin conexión: lo suyo sigue a salvo aunque el cofre guarde lo propio
    mesa.cerrar();
    t.fallar(false);
    await esperarQue(() => n(t.fila.estado) === 1 && !cofre.porEnviar);
    expect(cola()).toHaveLength(1);
    cofre.cerrar();
    const despues = await abrir();
    await esperarQue(() => n(t.fila.estado) === 5 && !despues.porEnviar);
    expect(almacenLocal.getItem('cofre:pendientes:ABC')).toBeNull();
    despues.cerrar();
  }, 15000);

  it('un cambio que el servidor rechaza se descarta con su motivo, sin reintentar sin fin ni perder los demás', async () => {
    const motivos: (true | string)[] = [];
    const s = await abrir((_e, _c, d) => { if (d) motivos.push(d); });
    s.aplicar(op(suma(1)));
    s.aplicar(op((e) => ({ ...e, malo: true }) as unknown as Estado));
    s.aplicar(op(suma(2)));
    await esperarQue(() => n(t.fila.estado) === 3);
    expect(n(t.fila.estado)).toBe(3);
    expect((t.fila.estado as unknown as { malo?: boolean }).malo).toBeUndefined();
    expect(motivos).toHaveLength(1);
    expect(motivos[0]).toMatch(/regla/);
    s.cerrar();
  });

  it('si otro guarda antes, repite sus cambios sobre lo nuevo', async () => {
    const s = await abrir();
    t.fila.estado = suma(100)(t.fila.estado);
    t.fila.version = 5;
    s.aplicar(op(suma(1)));
    await esperarQue(() => n(t.fila.estado) === 101);
    expect(n(t.fila.estado)).toBe(101);
    expect(t.fila.version).toBe(6);
    s.cerrar();
  });

  it('un cambio que no cambia nada no gasta un guardado', async () => {
    const s = await abrir();
    s.aplicar(op((e) => e));
    await new Promise((ok) => setTimeout(ok, 5));
    expect(t.guardados).toHaveLength(0);
    expect(t.fila.version).toBe(1);
    s.cerrar();
  });

  it('un cambio sin red sigue pendiente y sale una sola vez al volver', async () => {
    const s = await abrir();
    t.fallar(true);
    s.aplicar(op(suma(1)));
    await new Promise((ok) => setTimeout(ok, 5));
    expect(t.guardados).toHaveLength(0);
    t.fallar(false);
    escuchadores.online();
    // Lo que estuviera esperando el reintento de 3 s no se envía dos veces
    await new Promise((ok) => setTimeout(ok, 3300));
    expect(n(t.fila.estado)).toBe(1);
    expect(t.guardados).toHaveLength(1);
    s.cerrar();
  }, 10_000);

  describe('acceso por código', () => {
    it('guardar con conflicto descarga lo nuevo y no pisa (la función devuelve null)', async () => {
      const s = await abrir();
      t.fila.version = 9; // otro guardó antes
      s.aplicar(op(suma(1)));
      await esperarQue(() => t.fila.version === 10);
      expect(t.fila.version).toBe(10);
      expect(t.guardados).toHaveLength(1);
      s.cerrar();
    });

    it('crear con un código repetido (23505) prueba con otro', async () => {
      const { Sala } = await import('./sincro');
      let intentos = 0;
      const original = t.cliente.rpc;
      t.cliente.rpc = async (nombre: string, args: Record<string, unknown>) =>
        nombre === 'crear_party' && intentos++ < 2 ? { data: null, error: { code: '23505', message: 'duplicate key' } } : original(nombre, args);
      const s = await Sala.crear(t.fila.estado, () => {}, (e) => e);
      expect(intentos).toBe(3);
      expect(s.codigo).toHaveLength(6);
      s.cerrar();
    });

    it('crear con otro error lo propaga', async () => {
      const { Sala } = await import('./sincro');
      t.fallar(true);
      await expect(Sala.crear(t.fila.estado, () => {}, (e) => e)).rejects.toMatchObject({ message: 'red' });
    });

    it('abrir una campaña que no existe da null', async () => {
      const { Sala } = await import('./sincro');
      t.cliente.rpc = async () => ({ data: [], error: null });
      expect(await Sala.abrir('NOEXIS', () => {}, (e) => e)).toBeNull();
    });

    it('cada party usa un cliente con su código en la cabecera x-party', async () => {
      const s = await abrir();
      const opciones = t.clientes.find((a) => (a[2] as { global?: { headers?: Record<string, string> } }).global?.headers?.['x-party'] === 'ABC');
      expect(opciones).toBeTruthy();
      s.cerrar();
    });

    it('borrarParty llama a borrar_party y falla si no borró nada', async () => {
      const { borrarParty, SIN_PERMISO_BORRAR } = await import('./sincro');
      await borrarParty('ABC');
      expect(t.borradas).toEqual(['ABC']);
      await expect(borrarParty('ABC')).rejects.toThrow(SIN_PERMISO_BORRAR);
    });
  });

  describe('aviso de versión', () => {
    const descargas = () => t.lecturas['estado, version'] ?? 0;
    const pausa = (ms = 5) => new Promise((ok) => setTimeout(ok, ms));

    it('no escucha la fila entera: solo avisos de versión, tiradas y cambios de miembros', async () => {
      const s = await abrir();
      expect(t.escuchas).not.toContain('postgres_changes');
      expect(Object.keys(t.canales[0].oyentes).sort()).toEqual(['broadcast:miembros', 'broadcast:tirada', 'broadcast:version']);
      s.cerrar();
    });

    it('al guardar difunde solo el número de versión, sin el estado', async () => {
      const s = await abrir();
      s.aplicar(op(suma(1)));
      await esperarQue(() => t.avisos.length === 1);
      expect(t.avisos).toEqual([{ version: 2 }]);
      s.cerrar();
    });

    it('sin canal unido no difunde (no se cae al envío por REST), y el cambio se guarda igual', async () => {
      const s = await abrir();
      t.canales[0].state = 'joining';
      s.aplicar(op(suma(1)));
      await esperarQue(() => t.guardados.length === 1);
      await pausa();
      expect(t.guardados).toHaveLength(1);
      expect(t.avisos).toEqual([]);
      s.cerrar();
    });

    it('cada cambio baja el estado una sola vez en los demás y ninguna en quien guarda', async () => {
      const recibido: number[] = [];
      const a = await abrir();
      const b = await abrir((e) => recibido.push(n(e)));
      const antes = descargas();
      const bytesAntes = t.bytesBajados();
      a.aplicar(op(suma(7)));
      await esperarQue(() => recibido.includes(7));
      await pausa();
      expect(recibido).toContain(7);
      expect(descargas() - antes).toBe(1);
      expect(t.bytesBajados() - bytesAntes).toBe(JSON.stringify(t.fila.estado).length);
      a.cerrar(); b.cerrar();
    });

    it('un aviso que no es un número, o de una versión que ya se tiene, no baja nada', async () => {
      const s = await abrir();
      const antes = descargas();
      const avisar = t.canales[0].oyentes['broadcast:version'];
      for (const payload of [null, {}, { version: '9' }, { version: 1.5 }, { version: Infinity }, { version: 1 }, { version: 0 }]) avisar({ payload });
      await pausa();
      expect(descargas()).toBe(antes);
      s.cerrar();
    });

    it('un aviso de una versión que no existe baja el estado una vez y no se queda repitiendo', async () => {
      const s = await abrir();
      const antes = descargas();
      t.canales[0].oyentes['broadcast:version']({ payload: { version: 999 } });
      await pausa(30);
      expect(descargas() - antes).toBe(1);
      s.cerrar();
    });

    it('al volver a conectar el canal mira la versión sin bajar el estado si no hay nada nuevo', async () => {
      const s = await abrir();
      const antes = descargas();
      t.canales[0].alSuscribir?.('SUBSCRIBED');
      await esperarQue(() => (t.lecturas.version ?? 0) === 1);
      await pausa();
      expect(t.lecturas.version).toBe(1);
      expect(descargas()).toBe(antes);
      s.cerrar();
    });

    it('sin novedades la pantalla no se vuelve a pintar', async () => {
      const emitidos: unknown[] = [];
      const s = await abrir((e) => emitidos.push(e));
      const antes = emitidos.length;
      t.canales[0].alSuscribir?.('SUBSCRIBED');
      await esperarQue(() => (t.lecturas.version ?? 0) === 1);
      await pausa();
      expect(emitidos).toHaveLength(antes);
      s.cerrar();
    });
  });

  describe('comprobación periódica', () => {
    const descargas = () => t.lecturas['estado, version'] ?? 0;
    const CADA = 15_000;
    /** Solo se falsea el intervalo: el resto de esperas de la sala siguen siendo de verdad. */
    beforeEach(() => { vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }); });
    afterEach(() => { vi.useRealTimers(); });

    it('recoge lo que guarda un cliente de la versión anterior, que no avisa', async () => {
      const recibido: number[] = [];
      const s = await abrir((e) => recibido.push(n(e)));
      t.fila.estado = suma(5)(t.fila.estado);
      t.fila.version = 2;
      vi.advanceTimersByTime(CADA);
      await esperarQue(() => recibido.includes(5));
      expect(recibido).toContain(5);
      s.cerrar();
    });

    it('sin novedades solo pregunta por la versión', async () => {
      const s = await abrir();
      const antes = descargas();
      for (let i = 0; i < 3; i++) {
        vi.advanceTimersByTime(CADA);
        await new Promise((ok) => setTimeout(ok, 2));
      }
      expect(t.lecturas.version).toBe(3);
      expect(descargas()).toBe(antes);
      s.cerrar();
    });

    it('con la pestaña oculta no pregunta', async () => {
      vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {}, visibilityState: 'hidden' });
      const s = await abrir();
      vi.advanceTimersByTime(CADA);
      await new Promise((ok) => setTimeout(ok, 2));
      expect(t.lecturas.version).toBeUndefined();
      s.cerrar();
    });

    it('al cerrar la sala deja de preguntar', async () => {
      const s = await abrir();
      s.cerrar();
      vi.advanceTimersByTime(CADA * 2);
      await new Promise((ok) => setTimeout(ok, 2));
      expect(t.lecturas.version).toBeUndefined();
    });

    it('si falla la red lo dice y, al volver, recupera el «sincronizado» sin bajar el estado', async () => {
      const conexiones: string[] = [];
      const s = await abrir((_e, c) => conexiones.push(c));
      const antes = descargas();
      t.fallar(true);
      vi.advanceTimersByTime(CADA);
      await esperarQue(() => conexiones.includes('sin-conexion'));
      expect(conexiones).toContain('sin-conexion');
      t.fallar(false);
      // Lo recoge el reintento de `recargar`, tras la espera de 3 s de `hayVersionNueva` y sus 5 s
      for (let i = 0; i < 90 && conexiones.at(-1) !== 'sincronizado'; i++) await new Promise((ok) => setTimeout(ok, 100));
      expect(conexiones.at(-1)).toBe('sincronizado');
      expect(descargas()).toBe(antes);
      s.cerrar();
    }, 15_000);
  });

  describe('limpieza de imágenes', () => {
    type ConLimpieza = { limpiarImagenes(): Promise<void> };
    const vieja = new Date(Date.now() - 2 * 3600_000).toISOString();
    // Limpia el navegador del Máster (sesion.ts le pone puedeLimpiar)
    const abrirDm = async () => { const s = await abrir(); s.puedeLimpiar = () => true; return s; };

    it('si todas siguen en uso no baja el estado', async () => {
      const s = await abrirDm();
      s.aplicar(op((e) => ({ ...e, retrato: 'en-uso.webp' }) as unknown as Estado));
      await esperarQue(() => t.guardados.length === 1);
      const antes = t.lecturas['estado, version'];
      t.archivos.push({ id: '1', name: 'en-uso.webp', created_at: vieja });
      await (s as unknown as ConLimpieza).limpiarImagenes();
      expect(t.lecturas['estado, version']).toBe(antes);
      expect(t.borrados).toEqual([]);
      s.cerrar();
    });

    it('antes de borrar mira lo guardado: respeta la que otro acaba de volver a poner', async () => {
      const s = await abrirDm();
      t.archivos.push({ id: '1', name: 'de-otro.webp', created_at: vieja }, { id: '2', name: 'sobra.webp', created_at: vieja });
      t.fila.estado = { ...t.fila.estado, retrato: 'de-otro.webp' } as unknown as Estado;
      const antes = t.lecturas['estado, version'];
      await (s as unknown as ConLimpieza).limpiarImagenes();
      expect(t.lecturas['estado, version']).toBe(antes + 1);
      expect(t.borrados).toEqual(['ABC/sobra.webp']);
      s.cerrar();
    });

    it('no toca las de menos de una hora', async () => {
      const s = await abrirDm();
      const antes = t.lecturas['estado, version'];
      t.archivos.push({ id: '1', name: 'reciente.webp', created_at: new Date().toISOString() });
      await (s as unknown as ConLimpieza).limpiarImagenes();
      expect(t.lecturas['estado, version']).toBe(antes);
      expect(t.borrados).toEqual([]);
      s.cerrar();
    });

    it('la hace solo el Máster y una vez por sesión', async () => {
      t.archivos.push({ id: '2', name: 'sobra.webp', created_at: vieja });
      const jug = await abrir();
      jug.puedeLimpiar = () => false;
      await (jug as unknown as ConLimpieza).limpiarImagenes();
      expect(t.borrados).toEqual([]);
      jug.cerrar();
      const dm = await abrirDm();
      await (dm as unknown as ConLimpieza).limpiarImagenes();
      expect(t.borrados).toEqual(['ABC/sobra.webp']);
      t.archivos.push({ id: '3', name: 'otra.webp', created_at: vieja });
      await (dm as unknown as ConLimpieza).limpiarImagenes();
      expect(t.borrados).toEqual(['ABC/sobra.webp']);
      dm.cerrar();
    });
  });
});

describe('errores al guardar', () => {
  it('distingue los que no se arreglan reintentando de los de red', async () => {
    const { esErrorPermanente } = await import('./sincro');
    expect(esErrorPermanente({ code: '23514' })).toBe(true);
    expect(esErrorPermanente({ code: '42501' })).toBe(true);
    expect(esErrorPermanente({ code: '54000' })).toBe(true);
    expect(esErrorPermanente({ code: 'PGRST202' })).toBe(true);
    expect(esErrorPermanente({ status: 413 })).toBe(true);
    expect(esErrorPermanente({ message: 'Failed to fetch' })).toBe(false);
    expect(esErrorPermanente({ code: '57014' })).toBe(false);
    expect(esErrorPermanente({ code: '40001' })).toBe(false);
    expect(esErrorPermanente({ code: 'PGRST301' })).toBe(false);
  });
});

describe('miembros y sesión anónima', () => {
  /** Supabase de mentira con sesión: `con06` dice si el servidor tiene supabase/06-miembros.sql. */
  function servidor(con06: boolean) {
    let sesion: { access_token: string } | null = null;
    let entradas = 0;
    const llamadas: string[] = [];
    const rpc = async (nombre: string, args: Record<string, unknown>) => {
      llamadas.push(nombre);
      switch (nombre) {
        case 'mi_rol':
          if (!con06) return { data: null, error: { code: 'PGRST202', message: 'no existe' } };
          if (!sesion) return { data: null, error: { code: '42501', message: 'permission denied' } };
          return { data: [{ es_dm: null, rol: null, personaje_id: null, nombre: null, hay_dm: true }], error: null };
        case 'elegir_rol':
          if (args.p_rol === 'dm') return { data: null, error: { code: '42501', message: 'solo un DM de la campaña puede nombrarte DM' } };
          return { data: false, error: null };
        case 'miembros_party':
          return { data: [{ usuario: 'u1', es_dm: true, rol: 'jugador', personaje_id: 'pj1', nombre: null, actualizado: '2026-11-21T10:00:00Z', soy_yo: true }], error: null };
      }
      return { data: null, error: { message: 'función desconocida' } };
    };
    const auth = {
      getSession: async () => ({ data: { session: sesion }, error: null }),
      signInAnonymously: async () => { entradas++; sesion = { access_token: 'tok' }; return { data: {}, error: null }; },
    };
    return { cliente: { rpc, auth }, llamadas, entradas: () => entradas };
  }

  const cargar = async (s: ReturnType<typeof servidor>) => {
    vi.resetModules();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://falso.test');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'clave');
    vi.doMock('@supabase/supabase-js', () => ({ createClient: () => s.cliente }));
    return import('./sincro');
  };
  afterEach(() => { vi.unstubAllEnvs(); vi.doUnmock('@supabase/supabase-js'); });

  it('sin las funciones de miembros en el servidor no abre sesión: todo sigue como antes', async () => {
    const s = servidor(false);
    const m = await cargar(s);
    expect(await m.asegurarSesion()).toBe(false);
    expect(s.entradas()).toBe(0);
    expect(await m.leerMiRol('ABC')).toBeNull();
  });

  it('con ellas abre una sesión anónima una sola vez y lee el rol', async () => {
    const s = servidor(true);
    const m = await cargar(s);
    expect(await m.asegurarSesion()).toBe(true);
    expect(await m.asegurarSesion()).toBe(true);
    expect(s.entradas()).toBe(1);
    expect(await m.leerMiRol('ABC')).toEqual({ esDm: false, rol: null, hayDm: true, nombre: null });
  });

  it('pedir ser DM sin el permiso devuelve el motivo del servidor', async () => {
    const m = await cargar(servidor(true));
    expect(await m.elegirRolServidor('ABC', { tipo: 'dm' })).toEqual({ motivo: 'Solo un DM de la campaña puede nombrarte DM' });
    expect(await m.elegirRolServidor('ABC', { tipo: 'jugador', personajeId: 'pj1' })).toEqual({ esDm: false });
  });

  it('lista los miembros con su rol', async () => {
    const m = await cargar(servidor(true));
    expect(await m.listarMiembros('ABC')).toEqual([
      { usuario: 'u1', esDm: true, rol: { tipo: 'jugador', personajeId: 'pj1' }, nombre: null, actualizado: '2026-11-21T10:00:00Z', soyYo: true },
    ]);
  });
});
