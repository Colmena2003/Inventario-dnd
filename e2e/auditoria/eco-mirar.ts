// Economía: abre al Máster y a una jugadora y saca capturas de cómo está (para explorar).
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer } from './arnes';
async function main() {
  const b = await lanzar();
  const codigo = leer<string>('codigo')!;
  const quien = (process.env.QUIEN ?? 'dm,Blancanieves').split(',');
  for (const n of quien) {
    const a = await abrirActor(b, n);
    await entrar(a.page, codigo);
    await a.page.waitForTimeout(4000);
    await captura(a.page, `mirar-${n}`);
    console.log(n, (await a.page.locator('body').innerText()).slice(0, 1500).replace(/\n+/g, ' | '));
    console.log('errores', a.errores);
    await cerrarActor(a);
  }
  await b.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
