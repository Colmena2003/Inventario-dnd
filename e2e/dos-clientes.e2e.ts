// A5.6: dos navegadores a la vez, el Máster y una jugadora, contra el Supabase de mentira de este PC (sin nube).
// Comprueba la sincronía (lo que escribe uno le llega al otro), los permisos (lo que la jugadora no puede hacer, ni
// saltándose la pantalla) y que lo secreto no llega a su navegador: ni en pantalla ni en la red (respuestas del
// servidor y mensajes del canal de tiempo real).
//   npx playwright test

import { expect, test, type Browser, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

/** En Windows, npx es un .cmd: hay que lanzarlo con la consola. */
const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
import { CLAVE_LOCAL } from '../scripts/supabase-local/servidor';
import { ANILLO, NOMBRE_CAMPANA, PARA_BLANCANIEVES, SECRETOS } from './marcas';

const SB = 'http://127.0.0.1:54329';
const copiaPrincesas = () => execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' });

/** Lo que le llega a una página desde el servidor: cuerpos de respuesta y mensajes del canal de tiempo real. */
interface Red { textos: string[] }

function espiarRed(page: Page): Red {
  const red: Red = { textos: [] };
  page.on('response', async (r) => {
    if (!r.url().startsWith(SB)) return;
    try { red.textos.push(await r.text()); } catch { /* sin cuerpo */ }
  });
  page.on('websocket', (ws) => ws.on('framereceived', (f) => {
    red.textos.push(typeof f.payload === 'string' ? f.payload : f.payload.toString('utf8'));
  }));
  return red;
}

/** Llama a una función del servidor con la sesión de esta página, saltándose la pantalla (un jugador tramposo). */
async function rpcComo(page: Page, fn: string, args: Record<string, unknown>) {
  return page.evaluate(async ({ sb, clave, fn, args }) => {
    const sesion = JSON.parse(localStorage.getItem('cofre:sesion') ?? 'null') as { access_token?: string } | null;
    const r = await fetch(`${sb}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: clave, authorization: `Bearer ${sesion?.access_token ?? clave}`, 'x-party': String(args.p_id ?? '') },
      body: JSON.stringify(args),
    });
    return { estado: r.status, cuerpo: await r.text() };
  }, { sb: SB, clave: CLAVE_LOCAL, fn, args });
}

const registroDe = (p: Page) => p.getByRole('complementary', { name: 'Registro de partida' });

const abrirRegistro = async (p: Page) => {
  const b = p.getByRole('button', { name: 'Abrir el registro de partida' });
  // Tras recargar empieza cerrado: se espera a que esté el botón (o el registro ya abierto) antes de mirar
  await expect(b.or(registroDe(p))).toBeVisible();
  if (await b.isVisible()) await b.click();
  await expect(registroDe(p)).toBeVisible();
};

const escribir = async (p: Page, texto: string, para?: string) => {
  const registro = registroDe(p);
  if (para) await registro.getByLabel('A quién va el mensaje').selectOption({ label: `Solo ${para} (privado)` });
  const caja = registro.getByLabel(/^Mensaje/);
  await caja.fill(texto);
  await caja.press('Enter');
  if (para) await registro.getByLabel('A quién va el mensaje').selectOption({ index: 0 });
};

interface Mesa { dm: Page; jug: Page; red: Red; redDm: Red; codigo: string }

/** El Máster abre la copia de princesas (se crea compartida y en tablas) y Blancanieves entra con el código. */
async function prepararMesa(browser: Browser, { recargar = true } = {}): Promise<Mesa> {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  const red = espiarRed(jug);
  const redDm = espiarRed(dm);

  await dm.goto('/');
  const elegir = dm.waitForEvent('filechooser');
  await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'prueba-blancanieves.json', mimeType: 'application/json', buffer: Buffer.from(copiaPrincesas()) });
  await expect(dm).toHaveURL(/party=/);
  const codigo = new URL(dm.url()).searchParams.get('party')!;
  expect(codigo).toMatch(/^[A-Z0-9]+$/);
  // El aviso con el código para invitar
  await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  // Como en una sesión normal, el Máster vuelve a abrir la página (la última prueba mira el caso sin recargar)
  if (recargar) {
    await dm.reload();
    await expect(dm.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
    await expect(dm.getByRole('button', { name: 'Abrir el registro de partida' })).toBeVisible();
  }

  await jug.goto(`/?party=${codigo}`);
  await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeVisible();
  await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
  await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
  return { dm, jug, red, redDm, codigo };
}

test('la jugadora tira una habilidad desde el registro con los bonos de su ficha', async ({ browser }) => {
  const { dm, jug } = await prepararMesa(browser);
  try {
    await abrirRegistro(dm);
    await abrirRegistro(jug);
    const registro = registroDe(jug);
    const habilidad = registro.getByRole('combobox', { name: 'Prueba de habilidad' });
    const tirar = registro.getByRole('button', { name: 'Tirar', exact: true });
    await expect(tirar).toBeDisabled();
    await expect(habilidad.getByRole('option')).toHaveCount(19); // 18 habilidades y la opción inicial
    await expect(registroDe(dm).getByRole('combobox', { name: 'Prueba de habilidad' })).toHaveCount(0);

    await habilidad.selectOption({ label: 'Percepción (+1)' });
    await registro.getByRole('radio', { name: 'Ventaja', exact: true }).click();
    await tirar.click();
    const tarjeta = registroDe(dm).getByRole('article').filter({ hasText: 'Percepción' });
    await expect(tarjeta).toContainText('Blancanieves', { timeout: 30_000 });
    await expect(tarjeta).toContainText(/1d20\s*\+\s*1/);
    await expect(tarjeta).toContainText('Ventaja');
    await expect(registro.getByRole('radio', { name: 'Ventaja', exact: true })).not.toBeChecked();

    await habilidad.selectOption('sigilo');
    await registro.getByTitle('Tiradas visibles para toda la party').click();
    await tirar.click();
    const privada = registro.getByRole('article').filter({ hasText: 'Sigilo' });
    await expect(privada).toContainText('Oculta', { timeout: 30_000 });
    await expect(registroDe(dm).getByRole('article').filter({ hasText: 'Sigilo' })).toHaveCount(0);
  } finally {
    await Promise.all([dm.context().close(), jug.context().close()]);
  }
});

test('Máster y jugadora: sincronía, permisos y secretos', async ({ browser }) => {
  const { dm, jug, red, codigo } = await prepararMesa(browser);
  const recibido = () => red.textos.join('\n');

  await test.step('le llega lo suyo y nada secreto', async () => {
    // Al elegir personaje se vuelve a leer la campaña: lo compartido con Blancanieves llega entonces
    await expect.poll(recibido).toContain(PARA_BLANCANIEVES);
    expect(recibido()).toContain(NOMBRE_CAMPANA);
    for (const [que, marca] of Object.entries(SECRETOS)) expect(recibido(), `le llega ${que}`).not.toContain(marca);
    for (const [que, marca] of Object.entries(SECRETOS)) await expect(jug.locator('body'), `ve ${que}`).not.toContainText(marca);
  });

  await test.step('objetos (A1.3): ve el anillo sin identificar, no el oculto ni lo de otra; el Máster lo identifica', async () => {
    expect(recibido()).not.toContain(ANILLO.verdadero);
    expect(recibido()).not.toContain(ANILLO.descripcion);
    await expect(jug.getByLabel(ANILLO.aspecto, { exact: true }).first()).toBeVisible();
    await expect(dm.getByLabel(SECRETOS.botinOculto, { exact: true }).first()).toBeVisible();
    await dm.getByLabel(ANILLO.verdadero, { exact: true }).first().click({ button: 'right' });
    await dm.getByRole('menuitem', { name: 'Identificar' }).click();
    await expect(jug.getByLabel(ANILLO.verdadero, { exact: true }).first()).toBeVisible();
    expect(recibido()).not.toContain(SECRETOS.botinOculto);
  });

  await test.step('lo que escribe uno le llega al otro', async () => {
    await abrirRegistro(dm);
    await abrirRegistro(jug);
    await escribir(dm, 'Espejito, espejito: empieza la partida');
    await expect(registroDe(jug).getByText('Espejito, espejito: empieza la partida')).toBeVisible();
    await escribir(jug, 'Blancanieves muerde la manzana');
    await expect(registroDe(dm).getByText('Blancanieves muerde la manzana')).toBeVisible();
  });

  await test.step('un mensaje privado del Máster a Cenicienta no le llega a Blancanieves', async () => {
    await escribir(dm, 'SECRETO-EN-VIVO-PARA-CENICIENTA', 'Cenicienta');
    await escribir(dm, 'Ya sigo con la partida');
    await expect(registroDe(jug).getByText('Ya sigo con la partida')).toBeVisible();
    expect(recibido()).not.toContain('SECRETO-EN-VIVO-PARA-CENICIENTA');
    await expect(jug.locator('body')).not.toContainText('SECRETO-EN-VIVO-PARA-CENICIENTA');
  });

  await test.step('una tirada solo para el Máster no le llega', async () => {
    const registro = registroDe(dm);
    await registro.getByRole('button', { name: 'Opciones del registro' }).click();
    await dm.getByRole('menuitem', { name: 'Pedir una tirada a la party' }).click();
    const dialogo = dm.getByRole('dialog', { name: 'Pedir una tirada' });
    await dialogo.getByPlaceholder(/Para qué/).fill('SECRETO-TIRADA-EN-VIVO');
    await dialogo.getByLabel('Blancanieves').check();
    for (const otra of ['Cenicienta', 'Aurora', 'Ariel']) await dialogo.getByLabel(otra).uncheck();
    await dialogo.getByLabel(/Solo para el DM/).check();
    await dialogo.getByRole('button', { name: 'Pedir a 1' }).click();
    const tarjeta = registro.locator('article').filter({ hasText: 'SECRETO-TIRADA-EN-VIVO' });
    await expect(tarjeta).toBeVisible();
    await tarjeta.getByRole('button', { name: 'Tirar', exact: true }).click();
    await expect(tarjeta.getByRole('button', { name: 'Tirar', exact: true })).toHaveCount(0);
    await escribir(dm, 'Ya está tirada');
    await expect(registroDe(jug).getByText('Ya está tirada')).toBeVisible();
    expect(recibido()).not.toContain('SECRETO-TIRADA-EN-VIVO');
    await expect(jug.locator('body')).not.toContainText('SECRETO-TIRADA-EN-VIVO');
  });

  await test.step('la jugadora no puede saltarse los permisos', async () => {
    // Las opciones del Máster no salen en su pantalla
    await expect(jug.getByRole('button', { name: 'Opciones del registro' })).toHaveCount(0);
    const cambio = (tipo: string, t: string, id: string, set: Record<string, unknown>) =>
      rpcComo(jug, 'aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo }, p_cambios: [{ t, id, v: 1, set }] });
    const intentos: [string, () => Promise<{ estado: number; cuerpo: string }>][] = [
      ['cambiar los ajustes de la campaña', () => cambio('edicion', 'party', 'ajustes', { nombre: 'Robada' })],
      ['destapar al lobo escondido', () => cambio('editar-instancia', 'instancias', 'i-lobo-2', { oculta: false })],
      ['cambiar un documento del Máster', () => cambio('guardar-documento', 'documentos', 'd-dm', { compartido: 'todos' })],
      ['tocar la ficha de Cenicienta', () => cambio('edicion', 'personajes', 'nerys', { nombre: 'Robada' })],
      ['hacerse Máster', () => rpcComo(jug, 'elegir_rol', { p_id: codigo, p_rol: 'dm', p_personaje: null })],
    ];
    for (const [que, intento] of intentos) {
      const r = await intento();
      expect(r.estado, `ha podido ${que}: ${r.cuerpo}`).toBeGreaterThanOrEqual(400);
    }
    // Lo que sí puede: volver a leer la campaña, y sigue sin secretos
    const r = await rpcComo(jug, 'leer_tablas', { p_id: codigo });
    expect(r.estado).toBe(200);
    for (const [que, marca] of Object.entries(SECRETOS)) expect(r.cuerpo, `le llega ${que}`).not.toContain(marca);
  });

  await test.step('el Máster sí lo tiene todo', async () => {
    const r = await rpcComo(dm, 'leer_tablas', { p_id: codigo });
    for (const marca of [SECRETOS.criaturaOculta, SECRETOS.instanciaOculta, SECRETOS.notaInstancia, SECRETOS.documentoDm,
      SECRETOS.mensajeAlDm, SECRETOS.tiradaParaDm, 'SECRETO-TIRADA-EN-VIVO', 'SECRETO-EN-VIVO-PARA-CENICIENTA']) {
      expect(r.cuerpo, `al Máster no le llega ${marca}`).toContain(marca);
    }
  });
});

// Hallazgo de A5.6, arreglado con A1.3 (2026-11-28): la biblioteca de objetos es de todos y guardaba la ficha de lo que
// hay dentro de una bolsa privada, así que su nombre le llegaba a cualquiera. Ahora la ficha se reserva (visibilidad.ts).
test('la biblioteca no enseña lo que hay en una bolsa privada ajena ni lo oculto', async ({ browser }) => {
  const { red } = await prepararMesa(browser);
  const todo = red.textos.join('\n');
  for (const marca of [SECRETOS.bolsaPrivada, SECRETOS.botinOculto, SECRETOS.cartaDeCenicienta, ANILLO.verdadero, ANILLO.descripcion]) expect(todo).not.toContain(marca);
});

// Arreglado el 2026-11-28 (hallazgo de A5.6): crearSala cerraba la sala de una fila después de abrir la de tablas, y
// como las dos comparten el canal `party:<código>`, el Máster se quedaba sin avisos al momento hasta recargar.
test('recién creada la campaña, los cambios se avisan al momento en los dos sentidos', async ({ browser }) => {
  const { dm, jug, red, redDm } = await prepararMesa(browser, { recargar: false });
  await abrirRegistro(dm);
  await abrirRegistro(jug);
  const antes = red.textos.length;
  await escribir(dm, 'Espejito, ¿llega al momento?');
  await expect(registroDe(jug).getByText('Espejito, ¿llega al momento?')).toBeVisible({ timeout: 4000 });
  const avisos = red.textos.slice(antes).filter((t) => t.includes('"broadcast"') && t.includes('"version"'));
  expect(avisos.length, 'no le ha llegado ningún aviso de versión nueva').toBeGreaterThan(0);
  const antesDm = redDm.textos.length;
  await escribir(jug, 'Y la respuesta, también');
  await expect(registroDe(dm).getByText('Y la respuesta, también')).toBeVisible({ timeout: 4000 });
  expect(redDm.textos.slice(antesDm).some((t) => t.includes('"broadcast"') && t.includes('"version"')), 'al Máster no le llegan avisos').toBe(true);
});
test('un corte de conexión se avisa, también en la Mesa, y lo hecho mientras tanto llega al volver', async ({ browser }) => {
  const { dm, jug } = await prepararMesa(browser);
  await abrirRegistro(dm);
  await abrirRegistro(jug);
  await jug.context().setOffline(true);
  await expect(jug.getByRole('button', { name: /^Party compartida: Sin conexión/ })).toBeVisible();
  await expect(jug.getByText(/^Sin conexión: los demás no ven/)).toBeVisible();
  await escribir(jug, 'Escrito sin red');
  await escribir(dm, 'Mientras no estabas');
  await expect(registroDe(jug).getByText('Escrito sin red')).toBeVisible();
  await jug.context().setOffline(false);
  await expect(registroDe(dm).getByText('Escrito sin red')).toBeVisible({ timeout: 30_000 });
  await expect(registroDe(jug).getByText('Mientras no estabas')).toBeVisible({ timeout: 30_000 });
  await expect(registroDe(jug).getByText('Escrito sin red')).toHaveCount(1);
  await expect(jug.getByText('Conexión recuperada')).toBeVisible();

  // En la Mesa, con el tablero a medio bajar: se dice que es la conexión y se abre solo al volver
  await jug.route(/assets\/WebGLRenderer-/, (r) => r.abort());
  await jug.evaluate(() => { location.hash = '#mesa'; });
  await expect(jug.getByText('Se ha cortado la conexión mientras se cargaba')).toBeVisible();
  await jug.unroute(/assets\/WebGLRenderer-/);
  await jug.context().setOffline(true);
  await expect(jug.getByRole('status', { name: /^Sin conexión/ })).toBeVisible();
  await expect(jug.getByText(/^Sin conexión: los demás no ven/)).toBeVisible();
  await jug.context().setOffline(false);
  await expect(jug.getByText('Conexión recuperada')).toBeVisible({ timeout: 30_000 });
  await expect(jug.getByRole('status', { name: /^Sin conexión/ })).toBeHidden();
  await expect(jug.getByText('No se pudo abrir el tablero')).toBeHidden();
  await expect(jug.locator('.mesa-tv-mapa canvas').first()).toBeVisible();
});
test('el máster guarda imágenes de rasgos y publica una sola tarjeta para sus destinatarios', async ({ browser }) => {
  const { dm, jug, red } = await prepararMesa(browser);
  try {
    await abrirRegistro(jug);
    const registro = registroDe(dm);
    const nombre = 'Escudo de cristal';
    const antiguo = 'Imposición de manos';
    const rasgos = async () => {
      await abrirRegistro(dm);
      await registro.getByRole('tab', { name: 'Rasgos' }).click();
      await registro.getByRole('radio', { name: /Blancanieves/ }).click();
    };
    const fila = (n: string) => registro.locator('li.rs-fila').filter({ has: dm.getByRole('button', { name: `Enviar ${n} al registro` }) });
    const desplegar = async (n: string) => {
      const boton = fila(n).locator('button.rs-sel');
      if (await boton.getAttribute('aria-expanded') !== 'true') await boton.click();
      return fila(n);
    };
    const editar = async (n: string) => (await desplegar(n)).getByRole('button', { name: 'Editar', exact: true }).click();
    const imagen = registro.getByRole('group', { name: 'Imagen del rasgo', exact: true });
    const cargar = async (ancho: number, alto: number, color: string) => {
      const archivo = { name: 'rasgo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}"><rect width="100%" height="100%" fill="${color}"/></svg>`) };
      await imagen.locator('input[type=file]').setInputFiles(archivo);
      const previa = imagen.getByRole('img', { name: 'Imagen del rasgo' });
      await expect.poll(() => previa.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([ancho, alto]);
      return (await previa.getAttribute('src'))!;
    };
    const guardar = async (crear = false) => {
      const cambio = dm.waitForResponse(r => r.url().endsWith('/rpc/aplicar_accion') && r.request().postDataJSON()?.p_accion?.tipo === 'guardar-habilidad');
      await registro.getByRole('button', { name: crear ? 'Añadir' : 'Guardar', exact: true }).click();
      expect((await cambio).ok()).toBe(true);
    };
    await rasgos();
    await registro.getByRole('button', { name: 'Añadir un rasgo' }).click();
    await registro.getByLabel('Nombre', { exact: true }).fill(nombre);
    await registro.getByLabel('Qué hace').fill('Levanta una coraza de cristal.');
    await registro.getByLabel('Usos (opcional)').fill('3');
    await registro.getByRole('radio', { name: /Tirada propia/ }).click();
    await registro.getByRole('textbox', { name: 'Dados', exact: true }).fill('2d6');
    await imagen.getByRole('radio', { name: 'Espada', exact: true }).click();
    const variantes = imagen.getByRole('radiogroup', { name: 'Icono concreto' });
    const variante = variantes.getByRole('radio').nth(1);
    const urlVariante = await variante.locator('img').getAttribute('src');
    await variante.click();
    await expect(imagen.getByRole('img', { name: 'Imagen del rasgo' })).toHaveAttribute('src', urlVariante!);
    const primera = await cargar(120, 60, 'purple');
    await guardar(true);
    await editar(antiguo);
    const segunda = await cargar(60, 120, 'gold');
    await guardar();
    await dm.reload();
    await rasgos();
    for (const [n, src] of [[nombre, primera], [antiguo, segunda]]) {
      await expect((await desplegar(n)).getByRole('img', { name: n, exact: true })).toHaveAttribute('src', src);
    }
    await editar(nombre);
    const sustituta = await cargar(100, 50, 'green');
    await guardar();
    await editar(antiguo);
    await imagen.getByRole('button', { name: 'Quitar imagen' }).click();
    await expect(imagen.getByRole('img', { name: 'Imagen del rasgo' })).toHaveCount(0);
    await guardar();
    await dm.reload();
    await rasgos();
    await expect((await desplegar(antiguo)).getByRole('img', { name: antiguo })).toHaveCount(0);
    await expect((await desplegar(nombre)).getByRole('img', { name: nombre })).toHaveAttribute('src', sustituta);
    await expect(fila(nombre).getByLabel('3 de 3 usos')).toBeVisible();

    const datosAlPublicar = async () => {
      const pedido = dm.waitForRequest(r => r.url().endsWith('/rpc/aplicar_accion') && r.postDataJSON()?.p_accion?.tipo === 'anotar');
      await fila(nombre).getByRole('button', { name: `Enviar ${nombre} al registro` }).click();
      const filas = (await pedido).postDataJSON().p_cambios.filter((c: { t: string }) => c.t === 'registro');
      expect(filas).toHaveLength(1);
      return { ...filas[0].set, id: filas[0].id };
    };
    await registro.getByLabel('A quién se muestra el rasgo').selectOption({ label: 'Solo Cenicienta (privado)' });
    const privada = await datosAlPublicar();
    expect(privada.rasgo.habilidad.iconoUrl).toBe(sustituta);
    expect(privada.rasgo.habilidad).not.toHaveProperty('usos');
    await registro.getByLabel('A quién se muestra el rasgo').selectOption('');
    await datosAlPublicar();
    await registro.getByRole('tab', { name: 'Registro', exact: true }).click();
    const tarjetas = (p: Page) => registroDe(p).getByRole('article').filter({ has: p.getByRole('heading', { name: nombre, exact: true }) });
    await expect(tarjetas(dm)).toHaveCount(2);
    await expect(tarjetas(dm).filter({ hasText: 'Privado para Cenicienta' })).toHaveCount(1);
    await expect(tarjetas(jug)).toHaveCount(1);
    await expect(tarjetas(jug).getByRole('img', { name: nombre })).toHaveAttribute('src', sustituta);
    await expect(tarjetas(jug).getByRole('button', { name: /Daño 2d6/ })).toBeVisible();
    await expect(tarjetas(jug)).toContainText('Levanta una coraza de cristal.');
    await jug.reload();
    await abrirRegistro(jug);
    await expect(tarjetas(jug)).toHaveCount(1);
    // La sincronización puede enviar el id como fila retirada. Ninguna tarjeta privada llega en los datos.
    expect(red.textos.some((t) => t.includes('"nombrePersonaje":"Blancanieves"'))).toBe(false);
    await rasgos();
    await registro.getByLabel('A quién se muestra el rasgo').selectOption({ label: 'Solo Blancanieves (privado)' });
    await datosAlPublicar();
    await expect(tarjetas(jug)).toHaveCount(2);
    const susurro = tarjetas(jug).filter({ hasText: 'Privado para Blancanieves' });
    await expect(susurro.getByRole('img', { name: nombre })).toHaveAttribute('src', sustituta);
    await editar(nombre);
    await imagen.getByRole('button', { name: 'Quitar imagen' }).click();
    await registro.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect((await desplegar(nombre)).getByRole('img', { name: nombre })).toHaveAttribute('src', sustituta);
    await expect(fila(nombre).getByLabel('3 de 3 usos')).toBeVisible();
  } finally {
    await Promise.all([dm.context().close(), jug.context().close()]);
  }
});
