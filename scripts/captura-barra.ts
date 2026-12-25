// Captura de la barra de mano de la Mesa con la party de ejemplo (nombres de princesas Disney), para revisar a ojo un
// cambio de la barra sin servidor. Necesita la web en marcha sin Supabase (la configuración «cofre-local», puerto 5174).
//
//   npx tsx scripts/captura-barra.ts --pj 0 --salida /tmp/barra.png
//   npx tsx scripts/captura-barra.ts --pj 0 --vacio --ancho 1280       (un guerrero de nivel 1 sin nada, como uno recién hecho)
//
// Opciones: --lobo x,y (su casilla; la party empieza en 6,4), --lobo2 x,y (otro lobo, ahí), --heroica (lleva Inspiración heroica), --pulsa "texto" (con --registro, un botón de la última tarjeta), --pj N (personaje, como jugador), --ligero (sin sus objetos, agotamiento ni hambre: nada que le dé desventaja), --vacio (le quita armas, rasgos y conjuros y lo deja Guerrero 1),
// --combate (empieza un encuentro y le toca), --ancho/--alto (ventana), --escala N, --salida RUTA.
// --tablero (una escena con las fichas de la party y un lobo; la captura es entera), --golpe N (tras cargar le cambia la
// vida al personaje: -7 hace 7 de daño, 5 cura 5; la captura sale a mitad de la animación), --dom (lista los iconos).
// --clase clase:cleric-2024 --sub subclase:cleric-light-2024 --nivel 6 (el personaje pasa a ser ese, con todos sus rasgos del
// compendio y como los deja el creador), --dm (entra como Máster), --usar "Warding Flare" (pulsa ese botón de la barra) y
// --raza raza:tortle-mpmm (con --clase: esa raza, con sus rasgos separados), --mejora "Animal Enhancement=Nimble Climber, Acid Spit" (lo que elige de ella) y
// --rasgos "Sentinel,Interception" (dotes, opciones o rasgos sueltos del compendio que se le ponen), --ataque da|falla|aliado|espera (el
// lobo acaba de golpearle, fallarle o golpear a un aliado; «espera»: el golpe al aliado aún se puede responder) y
// --bicho "Adult Black Dragon@2014" (con --tablero y --dm, el lobo pasa a ser esa criatura del compendio y es la que se maneja),
// --golpea 19 (con --tablero, el lobo le ataca de verdad con ese d20), --marca "Maldición del filo" (se la pone al lobo), --responde "Armor of Hexes" (pulsa ese botón del aviso),
// --objetos "Potion of Speed@2024,Potion of Flying" (esos objetos del compendio en la mochila; sin año, los de 2014; --usar los usa con doble clic; con «*» detrás, puesto: un arma, en la mano como espada larga; «--usar arma» ataca con ella),
// --conjuros "Fire Bolt,Bless" (se los pone preparados), --sobre 4 (después pulsa esa ficha del mapa; varias, 0,1,1, con --pausa ms entre ellas), --quieto (no la pulsa: solo
// se pone encima), --luego "Witch Bolt" (otro botón después, sobre la misma ficha), --elige "Bestial Spirit (Land)" (la criatura que trae), --forma "Contra un techo" (cómo lanzarlo, si pregunta), --bajo (todos los dados sacan un 1), --maximo (todos sacan el máximo), --y-jugador RUTA (al final, otra captura con lo que ve el jugador), --lanzar (confirma los que van a uno mismo) y --registro (y abre el registro para ver su tarjeta).

import { existsSync } from 'node:fs';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opcion = (k: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const hay = (k: string) => args.includes(`--${k}`);
const pj = Number(opcion('pj') ?? 0);
const salida = opcion('salida') ?? '/tmp/barra.png';
const URL_APP = `http://localhost:${opcion('puerto') ?? 5174}/`;

const navegador = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
try {
  const ctx = await navegador.newContext({ viewport: { width: Number(opcion('ancho') ?? 1600), height: Number(opcion('alto') ?? 900) }, deviceScaleFactor: Number(opcion('escala') ?? 1) });
  // tsx envuelve las funciones con nombre en __name, que no existe dentro de la página
  await ctx.addInitScript('globalThis.__name = (f) => f');
  // 119 deja el máximo en cualquier dado de D&D (120 es múltiplo de 4, 6, 8, 10, 12 y 20)
  if (hay('maximo')) await ctx.addInitScript('Math.random = () => 0.9999; crypto.getRandomValues = ((f) => (a) => (a instanceof Uint32Array && a.length === 1 ? a.fill(119) : f(a)))(crypto.getRandomValues.bind(crypto));');
  if (hay('bajo')) await ctx.addInitScript('Math.random = () => 0; crypto.getRandomValues = ((f) => (a) => (a instanceof Uint32Array && a.length === 1 ? a.fill(0) : f(a)))(crypto.getRandomValues.bind(crypto));');
  const pagina = await ctx.newPage();
  pagina.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) console.error('Consola:', m.text().slice(0, 300)); });
  pagina.on('pageerror', (e) => console.error('Error en la página:', e.message));
  await pagina.goto(URL_APP, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await pagina.evaluate(async ({ pj, vacio, combate, tablero, hayLejos, lobo, clase, sub, nivel, dm, conjuros, rasgos, ataque, heroica, golpea, marca, bicho, raza, mejora, objetos, lobo2, ligero }) => {
    localStorage.clear();
    const { estadoInicial } = await import('/src/data/semilla.ts');
    const { crearLocal, guardarRol } = await import('/src/store/campanas.ts');
    const e = estadoInicial();
    const princesas = ['Rapunzel', 'Mulán', 'Tiana', 'Mérida'];
    e.party = { ...e.party, nombre: 'Prueba Rapunzel' };
    e.personajes = e.personajes.map((p, i) => ({ ...p, nombre: princesas[i] ?? p.nombre }));
    const p = e.personajes[pj];
    if (vacio) {
      Object.assign(p, { clases: [{ clase: 'Guerrero', nivel: 1 }], habilidades: [], pvActual: 10, pvMax: 10 });
      e.objetos = e.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === p.id));
    }
    if (ligero) Object.assign(p, { agotamiento: 0, saciedad: 7 });
    if (ligero) e.objetos = e.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === p.id));
    if (objetos.length) {
      const todos = (await Promise.all(['objetos', 'magicos'].map(async (f) => (await fetch(`/src/data/compendio/${f}.json`)).json()))).flat();
      e.objetos = e.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === p.id && o.tipo === 'pocion'));
      e.objetos.push(...objetos.map((n: string, i: number) => {
        const puesto = n.endsWith('*'), [nombre, version = '2014'] = n.replace('*', '').split('@'), x = todos.find((y: { nombre: string; version: string }) => y.nombre === nombre && y.version === version);
        return { ...x.objeto, descripcion: x.descripcion, edicion: version, id: `captura-${i}`, cantidad: 2, propietario: { tipo: 'personaje' as const, id: p.id }, equipadoEn: null, ...(x.objeto.cargasMax ? { cargas: x.objeto.cargasMax } : {}),
          ...(puesto ? { sintonizado: true, cantidad: 1 } : {}),
          ...(puesto && x.objeto.tipo === 'arma' ? { tipoArma: 'cuerpo a cuerpo', dado: '1d8', tipoDano: 'cortante', ranuraEquipo: 'cuerpoACuerpo', equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 }, ...(x.objeto.dado ? x.objeto : {}) } : puesto ? { funcionaSinEquipar: true } : {}) };
      }));
      if (e.objetos.some((o) => o.id.startsWith('captura-') && o.equipadoEn)) e.objetos = e.objetos.map((o) => (o.propietario.tipo === 'personaje' && o.propietario.id === p.id && o.equipadoEn?.ranura === 'cuerpoACuerpo' && !o.id.startsWith('captura-') ? { ...o, equipadoEn: null } : o));
    }
    if (clase) {
      const clases = await (await fetch('/src/data/compendio/clases.json')).json();
      const { conSubclase } = await import('/src/domain/subclases.ts');
      const { idRasgoClase } = await import('/src/domain/progresion.ts');
      const c = clases.find((x: { id: string }) => x.id === clase), s = c.subclases?.find((x: { id: string }) => x.id === sub);
      let k = 0;
      const base = { ...p, edicion: c.version, clases: [{ clase: c.nombre, nivel }], fue: 14, des: 14, con: 14, int: 16, sab: 16, car: 16, condiciones: [], efectos: [], habilidades: c.rasgos.filter((r: { nivel: number; deSubclase?: boolean }) => r.nivel <= nivel && !r.deSubclase)
        .map((r: { nombre: string; descripcion: string }) => ({ id: `r${k++}`, nombre: r.nombre, tipo: 'clase', compendioId: idRasgoClase(c, r.nombre), mecanica: 'texto', descripcion: r.descripcion })) };
      Object.assign(p, s ? conSubclase(base as never, 0, s, () => `s${k++}`) : base);
      // Los conjuros que le da su clase, como al abrir la ficha
      const { conConjurosDeSubclase } = await import('/src/domain/conjurosSubclase.ts');
      const hechizos = (await (await fetch('/src/data/compendio/hechizos.json')).json()).filter((x: { version: string }) => x.version === c.version);
      Object.assign(p, conConjurosDeSubclase({ edicion: c.version, clases, conjuros: hechizos }, p, () => `k${k++}`));
    }
    if (conjuros.length) {
      const lista = await (await fetch('/src/data/compendio/hechizos.json')).json();
      const { rasgoDeEntrada } = await import('/src/domain/compendio.ts');
      const v = p.edicion ?? '2024';
      p.habilidades = [...(p.habilidades ?? []), ...conjuros.map((n: string, i: number) => ({ ...rasgoDeEntrada(lista.find((x: { nombre: string; version: string }) => x.nombre === n && x.version === v), `c${i}`), preparado: true }))];
    }
    if (rasgos.length) {
      const listas = (await Promise.all(['dotes', 'opciones', 'razas'].map(async (n) => (await fetch(`/src/data/compendio/${n}.json`)).json()))).flat() as { nombre: string; version?: string; descripcion: string }[];
      p.habilidades = [...(p.habilidades ?? []), ...rasgos.map((n: string, i: number) => ({ ...(listas.find((x) => x.nombre === n && x.version === (p.edicion ?? '2024')) ?? listas.find((x) => x.nombre === n) ?? { descripcion: '' }), id: `x${i}`, nombre: n, tipo: listas.some((x) => x.nombre === n && (x as { categoria?: string }).categoria === 'raza') ? 'raza' : n.includes(': ') ? 'subclase' : 'dote',
        // «Greataxe (Cleave)»: una maestría elegida; «Presa del cazador: Horde Breaker»: la opción de una subclase
        ...(/ \((?:Cleave|Graze|Nick|Push|Sap|Slow|Topple|Vex)\)$/.test(n) ? { tipo: 'clase', compendioId: `maestria:${n.replace(/ \(.*/, '').toLowerCase().replace(/ /g, '-')}` } : {}) }))] as never;
    }
    if (raza) {
      const r = (await (await fetch('/src/data/compendio/razas.json')).json()).find((x: { id: string }) => x.id === raza);
      const { ajustarUsosPorNivel } = await import('/src/domain/rasgosAuto.ts');
      Object.assign(p, { raza: r.nombre, edicion: r.version, velocidad: r.velocidad, habilidades: [...(p.habilidades ?? []).filter((h) => h.tipo !== 'raza'), { id: 'raza', nombre: r.nombre, tipo: 'raza', compendioId: r.id, descripcion: r.descripcion, modificadores: r.modificadores }] });
      Object.assign(p, ajustarUsosPorNivel(e, p.id).personajes[pj]);
      if (mejora) p.habilidades = p.habilidades!.map((h) => (h.nombre === mejora.split('=')[0] ? { ...h, opcionElegida: mejora.split('=')[1] } : h));
    }
    if (heroica) {
      const { efectoHeroica } = await import('/src/domain/inspiracionHeroica.ts');
      p.efectos = [...(p.efectos ?? []), { ...efectoHeroica(), id: 'ef-heroica' }] as never;
    }
    if (tablero) {
      e.escenas = [{ id: 'esc-prado', nombre: 'Prado de la torre', visible: true, cuadricula: { px: 70 }, creada: 1, actualizada: 1 }] as never;
      e.mesa = { activa: 'esc-prado' } as never;
      e.bestiario = [...(e.bestiario ?? []), { id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, habilidades: [], botin: [], creada: 1, actualizada: 1 }] as never;
      e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo', nombre: 'Lobo 1', numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 }] as never;
      const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1 });
      e.fichas = [...e.personajes.map((q, i) => f(`ficha-${q.id}`, q.id, 6 + i, 4)), f('ficha-lobo', 'lobo-1', lobo?.[0] ?? (hayLejos ? 13 : 8), lobo?.[1] ?? (hayLejos ? 9 : 6))] as never;
      if (lobo2) {
        e.instancias = [...e.instancias!, { ...e.instancias![0], id: 'lobo-2', nombre: 'Lobo 2', numero: 2 }];
        e.fichas = [...e.fichas!, f('ficha-lobo-2', 'lobo-2', lobo2[0], lobo2[1])] as never;
      }
      // Un Rayo de luna puesto sobre el lobo y Tiana (con --area se pasa el ratón por su asa)
      p.efectos = [...(p.efectos ?? []), { id: 'ef-luna', nombre: 'Moonbeam', modificadores: [], duracion: { tipo: 'tiempo', segundos: 60 }, concentracion: true, lanzadorId: p.id,
        area: { escenaId: 'esc-prado', plantilla: { forma: 'circulo', c: { x: 8.5, y: 5.5 }, r: 1.5 }, forma: { forma: 'cilindro', pies: 5, alto: 40 }, color: '#cfe8ff', alcancePies: 120 } }] as never;
    }
    if (bicho) {
      const [n, ed] = bicho.split('@');
      const x = (await Promise.all(['manual', 'bestias', 'conjuradas', 'companeros'].map(async (b) => (await fetch(`/src/data/criaturas/${b}.json`)).json()))).flat().find((q: { ficha: { nombre: string }; edicion: string }) => q.ficha.nombre === n && q.edicion === ed);
      e.bestiario = [{ ...x.ficha, id: 'c-lobo', edicion: ed, creada: 1, actualizada: 1 }] as never;
      e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo', nombre: n, numero: 1, pvActual: x.ficha.pv, pvMax: x.ficha.pv, condiciones: [], creada: 1 }] as never;
    }
    if (ataque) {
      const { quienesPueden } = await import('/src/domain/ventanaRespuesta.ts');
      const aQuien = ataque === 'aliado' || ataque === 'espera' ? e.personajes.find((q) => q.id !== p.id)! : p;
      // Los dos junto al lobo
      e.fichas = (e.fichas ?? []).map((q) => (q.actorId === p.id ? { ...q, x: 7, y: 6 } : q.actorId === aQuien.id ? { ...q, x: 7, y: 5 } : q)) as never;
      const detalle = [{ actorId: aQuien.id, ataque: { total: 19, nat: 14, ca: 15, distancia: false }, impacta: true, impacto: [{ base: 11, n: 11, tipo: 'perforante' }], otro: [] }];
      e.registro = [{ id: 'ata', fecha: Date.now() + 5000, autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: {
        habilidadId: 'm', nombre: 'Mordisco', tipo: 'dano', nivel: 0, nivelEspacio: 0, criatura: 'lobo-1', tiradas: [], objetivos: [{ personajeId: aQuien.id, nombre: aQuien.nombre, cambios: [] }],
        ataques: [{ actorId: aQuien.id, impacta: ataque !== 'falla', cac: true }],
        ...(ataque === 'espera' ? { espera: { hasta: Date.now() + 25_000, quienes: quienesPueden(e, detalle), respuestas: {}, atacanteId: 'lobo-1', detalle, estados: [], curas: [] } } : {}),
      } }, ...(e.registro ?? [])] as never;
    }
    if (golpea) {
      // El lobo le ataca de verdad, con ese d20 y un 3 en los demás dados: la ventana es la que saldría en la mesa
      const { prepararAtaqueCriatura } = await import('/src/domain/ataqueCriatura.ts');
      const { quienesPueden } = await import('/src/domain/ventanaRespuesta.ts');
      const { ajustarUsosPorNivel } = await import('/src/domain/rasgosAuto.ts');
      const { crearEntrada } = await import('/src/domain/registro.ts');
      const l = e.bestiario!.find((x) => x.id === 'c-lobo')!;
      Object.assign(l, { caracteristicas: { fue: 18, des: 12, con: 12, int: 3, sab: 8, car: 6 }, desafio: '3', habilidades: [{ id: 'mordisco', tipo: 'accion', nombre: 'Mordisco', gasto: 'accion', ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: 2, caras: 6, car: 'fue', tipo: 'perforante' }] } }] });
      e.fichas = (e.fichas ?? []).map((q) => (q.actorId === p.id ? { ...q, x: 7, y: 6 } : q.actorId === e.personajes.find((y) => y.id !== p.id)!.id ? { ...q, x: 9, y: 7 } : q)) as never;
      if (marca) e.instancias = e.instancias!.map((i) => ({ ...i, efectos: [{ id: 'mm', nombre: marca, lanzadorId: p.id, duracion: { tipo: 'indefinida' }, modificadores: [] }] })) as never;
      const listo = ajustarUsosPorNivel(e, p.id);
      e.personajes = listo.personajes;
      const r = prepararAtaqueCriatura(e, { instanciaId: 'lobo-1', habilidadId: 'mordisco', objetivos: [p.id] }, (c: number) => (c === 20 ? golpea : 3));
      if (!r.ok) throw new Error(r.motivo);
      const x = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: { ...r.plan.tarjeta, golpes: undefined } }) as { fecha: number; lanzamiento: object };
      const quienes = quienesPueden(e, r.plan.detalle);
      e.registro = [{ ...x, fecha: Date.now() + 5000, lanzamiento: { ...x.lanzamiento, ...(quienes.length ? { espera: { hasta: Date.now() + 60_000, quienes, respuestas: {}, atacanteId: 'lobo-1', detalle: r.plan.detalle, estados: [], curas: [] } } : {}) } }, ...(e.registro ?? [])] as never;
    }
    if (combate) {
      e.encuentro = { activo: true, ronda: 1, turno: p.id, turnoDesde: 1, orden: [...(bicho ? [{ id: 'lobo-1', iniciativa: 25 }] : []), ...e.personajes.map((x, i) => ({ id: x.id, tipo: 'personaje', iniciativa: 20 - i }))] } as never;
      if (bicho) e.encuentro!.turno = 'lobo-1';
    }
    const cid = crearLocal(e);
    localStorage.setItem('captura-cid', JSON.stringify(cid));
    guardarRol(cid, dm ? { tipo: 'dm' } : { tipo: 'jugador', personajeId: p.id });
  }, { pj, objetos: (opcion('objetos') ?? '').split(',').filter(Boolean), vacio: hay('vacio'), ligero: hay('ligero'), combate: hay('combate'), tablero: hay('tablero'), hayLejos: hay('haz'), lobo: opcion('lobo')?.split(',').map(Number), lobo2: opcion('lobo2')?.split(',').map(Number), clase: opcion('clase'), sub: opcion('sub'), nivel: Number(opcion('nivel') ?? 6), dm: hay('dm'), conjuros: (opcion('conjuros') ?? '').split(',').filter(Boolean), rasgos: (opcion('rasgos') ?? '').split(',').filter(Boolean), ataque: opcion('ataque'), heroica: hay('heroica'), golpea: Number(opcion('golpea') ?? 0), marca: opcion('marca'), bicho: opcion('bicho'), raza: opcion('raza'), mejora: opcion('mejora') });
  await pagina.goto(`${URL_APP}#mesa`, { waitUntil: 'domcontentloaded' });
  await pagina.locator('button', { hasText: 'Prueba Rapunzel' }).first().click({ timeout: 20000 }).catch(() => {});
  await pagina.getByRole('button', { name: /^Entrar$/ }).first().click({ timeout: 4000 }).catch(() => {});
  await pagina.waitForTimeout(1500);
  if (!pagina.url().includes('#mesa')) { await pagina.goto(`${URL_APP}#mesa`); await pagina.waitForTimeout(1500); }
  await pagina.locator('.bm').first().waitFor({ timeout: 15000 });
  await pagina.waitForTimeout(1200);
  // El Máster lleva en la barra la ficha que elige en el mapa
  if (hay('dm') && hay('tablero')) { await pagina.locator('.mf').nth(opcion('bicho') ? 4 : pj).click({ timeout: 5000 }); await pagina.waitForTimeout(500); }
  if (opcion('usar')) {
    await pagina.locator(opcion('usar') === 'arma' ? '.bm-casilla.arma' : `.bm [aria-label^="${opcion('usar')}"]`).first().click({ timeout: 5000, clickCount: opcion('objetos') && !opcion('objetos')!.includes('*') ? 2 : 1 });
    await pagina.waitForTimeout(900);
    if (opcion('forma')) { await pagina.locator('.lz button, .lz label', { hasText: opcion('forma')! }).first().click({ timeout: 5000 }); await pagina.waitForTimeout(400); }
    if (opcion('sobre') && !opcion('elige')) {
      for (const n of opcion('sobre')!.split(',')) { const f = pagina.locator('.mf').nth(Number(n)); await (hay('quieto') ? f.hover() : f.click()); await pagina.waitForTimeout(Number(opcion('pausa') ?? 500)); }
      await pagina.waitForTimeout(700);
    }
    // Los que van a uno mismo piden confirmar (Searing Smite)
    if (hay('lanzar')) { await pagina.getByRole('button', { name: /^Lanzar$/ }).last().click(); await pagina.waitForTimeout(500); }
    // La criatura que trae un conjuro (Summon Beast) o un rasgo (Primal Companion), elegida en su diálogo; con --quieto, sin llegar a lanzarlo
    if (opcion('elige')) {
      await pagina.locator('.fs-bestia', { hasText: opcion('elige')! }).first().click({ timeout: 15000 });
      await pagina.waitForTimeout(300);
      if (!hay('quieto')) { await pagina.getByRole('button', { name: /^(Lanzar|Usar)$/ }).last().click(); await pagina.waitForTimeout(1500); }
    }
    // Un muro, de una casilla a otra: --muro 1,3:6,3
    if (opcion('muro')) {
      const b = (await pagina.locator('.mf').nth(pj).boundingBox())!;
      for (const q of opcion('muro')!.split(':')) {
        const [dx, dy] = q.split(',').map(Number), en = { x: b.x + b.width / 2 + dx * b.width, y: b.y + b.height / 2 + dy * b.width };
        await pagina.mouse.move(en.x, en.y, { steps: 4 });
        await pagina.waitForTimeout(200);
        await pagina.mouse.click(en.x, en.y);
        await pagina.waitForTimeout(500);
      }
    }
    // La casilla a la que se teletransporta, en casillas desde su ficha: --salta 3,2 (con --quieto, sin pulsar)
    if (opcion('salta')) {
      const [dx, dy] = opcion('salta')!.split(',').map(Number), b = (await pagina.locator('.mf').nth(pj).boundingBox())!;
      const en = { x: b.x + b.width / 2 + dx * b.width, y: b.y + b.height / 2 + dy * b.width };
      await pagina.waitForTimeout(500);
      await pagina.mouse.move(en.x, en.y, { steps: 4 });
      if (!hay('quieto')) await pagina.mouse.click(en.x, en.y);
      await pagina.waitForTimeout(900);
    }
    // Botones de lo que se ha abierto, uno tras otro: --clic "Sudario necrótico" (con «|» entre varios; «@Nombre» vuelve a la barra; «.clase», ese elemento; «4000ms», esperar)
    for (const b of (opcion('clic') ?? '').split('|').filter(Boolean)) {
      if (/^\d+ms$/.test(b)) await pagina.waitForTimeout(parseInt(b, 10));
      else if (b.startsWith('@')) { await pagina.waitForTimeout(4000); await pagina.locator(`.bm [aria-label^="${b.slice(1)}"]`).first().click({ timeout: 5000 }); }
      else if (b.startsWith('.')) await pagina.locator(b).last().click({ timeout: 5000 });
      else await pagina.locator('button:visible', { hasText: b }).last().click({ timeout: 5000 });
      await pagina.waitForTimeout(900);
    }
    // Dónde se apunta un área, en casillas desde su ficha: --apunta 0,2 (con --quieto, sin confirmarla)
    if (opcion('apunta')) {
      const [dx, dy] = opcion('apunta')!.split(',').map(Number), b = (await pagina.locator('.mf').nth(pj).boundingBox())!;
      const en = { x: b.x + b.width / 2 + dx * b.width, y: b.y + b.height / 2 + dy * b.width };
      await pagina.mouse.move(en.x, en.y, { steps: 6 });
      await pagina.waitForTimeout(500);
      if (!hay('quieto')) { await pagina.mouse.click(en.x, en.y); await pagina.waitForTimeout(2500); }
    }
    // Lo que pregunte al fijar el área, --confirma "Radiante|Lanzar"; y andar con las flechas después: --anda "ArrowRight,ArrowRight"; y el botón de lo pendiente, o si no el del registro: --cobra "Tirar daño"
    for (const b of (opcion('confirma') ?? '').split('|').filter(Boolean)) { await pagina.locator(`button:visible:has-text("${b}"), button:visible[aria-label="${b}"]`).last().click({ timeout: 5000 }); await pagina.waitForTimeout(700); }
    if (opcion('anda')) {
      await pagina.locator('.mf').nth(pj).click();
      for (const t of opcion('anda')!.split(',')) { await pagina.keyboard.press(t); await pagina.waitForTimeout(500); }
    }
    if (opcion('cobra')) { const t = opcion('cobra')!, pend = pagina.locator('.mesa-tv-pend button', { hasText: t }); await ((await pend.count()) ? pend.first() : pagina.locator('button:visible', { hasText: t }).last()).click({ timeout: 8000 }); await pagina.waitForTimeout(4000); }
    // Lo que deja hacer lo que se acaba de usar (Witch Bolt: Mantener el arco), sobre la misma ficha
    if (opcion('luego')) {
      await pagina.waitForTimeout(4500);
      await pagina.locator(`.bm [aria-label^="${opcion('luego')}"]`).first().click({ timeout: 5000 });
      await pagina.waitForTimeout(500);
      if (opcion('sobre')) await pagina.locator('.mf').nth(Number(opcion('sobre')!.split(',')[0])).click();
      await pagina.waitForTimeout(1500);
    }
    if (hay('registro')) { await pagina.waitForTimeout(Number(opcion('espera') ?? 0)); await pagina.locator('.chat-pestana').first().click(); await pagina.waitForTimeout(700); }
    // Un botón de la última tarjeta del registro: --pulsa "Inspiración heroica"
    if (opcion('pulsa')) { await pagina.getByRole('button', { name: opcion('pulsa')! }).last().click({ timeout: 8000 }); await pagina.waitForTimeout(4500); }
  }
  // Varios avisos seguidos: --responde "Nada,Shield"
  for (const b of (opcion('responde') ?? '').split(',').filter(Boolean)) { await pagina.locator('.mesa-ventana button', { hasText: b }).first().click({ timeout: 8000 }); await pagina.waitForTimeout(Number(opcion('espera') ?? 5000)); }
  if (opcion('responde') && hay('registro')) { await pagina.locator('.chat-pestana').first().click(); await pagina.waitForTimeout(700); }
  if (opcion('golpe')) {
    // Solo para mirar: busca el almacén de la app en el árbol de React y le cambia la vida al personaje
    const n = Number(opcion('golpe'));
    await pagina.evaluate((n) => {
      const el = document.querySelector('.bm') as unknown as Record<string, unknown>;
      let f = el[Object.keys(el).find((k) => k.startsWith('__reactFiber'))!] as { return?: unknown; memoizedProps?: { value?: Record<string, unknown> } } | undefined;
      while (f && typeof f.memoizedProps?.value?.cambiarPvActor !== 'function') f = f.return as typeof f;
      const v = f!.memoizedProps!.value! as { cambiarPvActor: (id: string, d: number) => unknown; rol: { personajeId: string } };
      v.cambiarPvActor(v.rol.personajeId, n);
    }, n);
    await pagina.waitForTimeout(Number(opcion('espera') ?? 250));
  }
  if (hay('deshacer')) {
    const pv = () => pagina.locator('.bm-quien .token').first().getAttribute('aria-label');
    console.log('antes de Ctrl+Z:', await pv());
    await pagina.locator('.mesa-tv-mapa, .bm').first().click({ position: { x: 5, y: 5 } }).catch(() => {});
    await pagina.keyboard.press('Control+z');
    await pagina.waitForTimeout(400);
    console.log('tras Ctrl+Z:', await pv());
  }
  if (hay('area')) { await pagina.locator('.area-asa-boton').first().hover(); await pagina.waitForTimeout(400); }
  if (hay('haz')) {
    // Solo para mirar: un Rayo de fuego de la jugadora al lobo (lejos)
    await pagina.evaluate((hayCritico) => {
      const el = document.querySelector('.bm') as unknown as Record<string, unknown>;
      let f = el[Object.keys(el).find((k) => k.startsWith('__reactFiber'))!] as { return?: unknown; memoizedProps?: { value?: Record<string, unknown> } } | undefined;
      while (f && typeof f.memoizedProps?.value?.escribir !== 'function') f = f.return as typeof f;
      const v = f!.memoizedProps!.value! as { escribir: (d: unknown) => unknown };
      v.escribir({ tipo: 'lanzamiento', lanzamiento: {
        habilidadId: 'h-rayo', nombre: 'Rayo de fuego', tipo: 'dano', nivel: 0, nivelEspacio: 0, lanzamientoId: 'l-rayo',
        tiradas: [{ tipo: 'dano', etiqueta: 'fuego', tirada: { id: 't1', quien: 'x', nombre: 'x', dados: [], modificador: 0, fecha: 0 } }],
        objetivos: [{ personajeId: 'lobo-1', nombre: 'Lobo 1', cambios: hayCritico ? ['¡Crítico! (24 contra CA 13)'] : [] }],
      } });
    }, hay('critico'));
    await pagina.waitForTimeout(Number(opcion('espera') ?? 300));
    if (hay('dom')) console.log('haces:', await pagina.evaluate(() => [...document.querySelectorAll('.haces-conjuro line')].map((l) => { const c = getComputedStyle(l); const b = l.getBoundingClientRect(); return `${l.getAttribute('x1')},${l.getAttribute('y1')}→${l.getAttribute('x2')},${l.getAttribute('y2')} stroke=${c.stroke} w=${c.strokeWidth} op=${c.opacity} off=${c.strokeDashoffset} box=${Math.round(b.width)}x${Math.round(b.height)}@${Math.round(b.x)},${Math.round(b.y)}`; }).join('\n')));
  }
  if (hay('estallido')) {
    // Solo para mirar: una tarjeta de Bola de fuego en el registro con su estallido sobre la escena del tablero
    await pagina.evaluate(() => {
      const el = document.querySelector('.bm') as unknown as Record<string, unknown>;
      let f = el[Object.keys(el).find((k) => k.startsWith('__reactFiber'))!] as { return?: unknown; memoizedProps?: { value?: Record<string, unknown> } } | undefined;
      while (f && typeof f.memoizedProps?.value?.escribir !== 'function') f = f.return as typeof f;
      const v = f!.memoizedProps!.value! as { escribir: (d: unknown) => unknown };
      v.escribir({ tipo: 'lanzamiento', lanzamiento: {
        habilidadId: 'h-bola', nombre: 'Bola de fuego', tipo: 'dano', nivel: 3, nivelEspacio: 3, tiradas: [], lanzamientoId: 'l-prueba',
        objetivos: [
          { personajeId: 'lobo-1', nombre: 'Lobo 1', cambios: [], salvacion: { car: 'des', cd: 15, total: 9, supera: false } },
          ...(document.querySelector('[data-actor]') ? [...document.querySelectorAll('.mf[data-actor]')].slice(0, 1).map((x) => ({ personajeId: x.getAttribute('data-actor'), nombre: 'X', cambios: [], salvacion: { car: 'des', cd: 15, total: 18, supera: true } })) : []),
        ],
        estallido: { escenaId: 'esc-prado', plantilla: { forma: 'circulo', c: { x: 8, y: 5 }, r: 4 }, color: '#e8642c' },
      } });
    });
    await pagina.waitForTimeout(Number(opcion('espera') ?? 300));
  }
  const caja = hay('tablero') || opcion('usar') ? null : await pagina.locator('.bm').first().boundingBox();
  const alto = Number(opcion('alto') ?? 900);
  const y = hay('tablero') || opcion('usar') ? 0 : Math.max(0, (caja?.y ?? alto - 260) - 120);
  await pagina.screenshot({ path: salida, clip: { x: 0, y, width: Number(opcion('ancho') ?? 1600), height: alto - y } });
  if (hay('dom')) {
    console.log(await pagina.evaluate(() => [...document.querySelectorAll('.bm .bm-ic, .bm .bm-clase')].map((el) => {
      const img = el.querySelector('img:not(.bm-costes img)') as HTMLImageElement | null;
      return `${el.getAttribute('aria-label') ?? el.querySelector('button')?.getAttribute('aria-label')} → ${img ? `${img.src.split('/').pop()} (${img.naturalWidth}px)` : el.querySelector('svg') ? 'dibujo' : '?'}`;
    }).join('\n')));
  }
  console.log(`Captura: ${salida}`);
  if (opcion('y-jugador')) {
    await pagina.evaluate(async (pj) => {
      const { guardarRol } = await import('/src/store/campanas.ts');
      const { estadoInicial } = await import('/src/data/semilla.ts');
      guardarRol(JSON.parse(localStorage.getItem('captura-cid')!), { tipo: 'jugador', personajeId: estadoInicial().personajes[pj].id });
    }, pj);
    await pagina.reload();
    await pagina.locator('.bm').first().waitFor({ timeout: 15000 });
    await pagina.waitForTimeout(1500);
    await pagina.screenshot({ path: opcion('y-jugador')! });
  }
} finally {
  await navegador.close();
}
