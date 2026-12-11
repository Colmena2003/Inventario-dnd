// Publica la update de una tarea en el canal #updates de Discord: el texto corto y su captura.
// La URL del webhook sale de .env.local (DISCORD_WEBHOOK_UPDATES), que no se sube a git.
//
//   npx tsx scripts/publicar-discord.ts --texto-archivo fuentes/capturas/discord/2026-12-10-tarea.md --imagen fuentes/capturas/discord/2026-12-10-tarea.png
//   npx tsx scripts/publicar-discord.ts --texto "**🛡️ Título** · Mesa\nQué ha cambiado." --imagen captura.png
//   npx tsx scripts/publicar-discord.ts --comprobar     ← mira que el webhook existe, sin publicar nada
//   npx tsx scripts/publicar-discord.ts --ensayo ...     ← enseña lo que mandaría, sin publicar nada
//
// Solo se lanza cuando la usuaria ha dicho que sí a meter la tarea en la página (memoria: publicar-sin-preguntar).

import { existsSync, readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';

const args = process.argv.slice(2);
const valor = (nombre: string): string | undefined => {
  const i = args.indexOf(nombre);
  return i >= 0 ? args[i + 1] : undefined;
};
const marca = (nombre: string): boolean => args.includes(nombre);

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const webhook = process.env.DISCORD_WEBHOOK_UPDATES;
if (!webhook || !/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(webhook)) {
  console.error('Falta DISCORD_WEBHOOK_UPDATES en .env.local (la URL del webhook del canal #updates).');
  process.exit(1);
}

if (marca('--comprobar')) {
  // GET al webhook: devuelve su nombre y canal, no publica nada.
  const r = await fetch(webhook);
  if (!r.ok) {
    console.error(`El webhook no responde bien: ${r.status} ${r.statusText}`);
    process.exit(1);
  }
  const datos = (await r.json()) as { name?: string; channel_id?: string };
  console.log(`Webhook correcto: «${datos.name}» (canal ${datos.channel_id}).`);
  process.exit(0);
}

const archivoTexto = valor('--texto-archivo');
// En Windows, npx corta los argumentos en el primer salto de línea: en --texto los saltos se escriben como \n.
const texto = (archivoTexto ? readFileSync(archivoTexto, 'utf8') : valor('--texto')?.replace(/\\n/g, '\n'))?.trim();
if (!texto) {
  console.error('Falta el texto: --texto "..." o --texto-archivo RUTA.');
  process.exit(1);
}
if (texto.length > 2000) {
  console.error(`El texto tiene ${texto.length} caracteres; Discord admite 2000 como mucho.`);
  process.exit(1);
}

const imagen = valor('--imagen');
if (imagen && !existsSync(imagen)) {
  console.error(`No encuentro la imagen: ${imagen}`);
  process.exit(1);
}

if (marca('--ensayo')) {
  console.log('Ensayo, no se publica nada.\n--- texto ---\n' + texto + '\n--- imagen ---\n' + (imagen ?? '(ninguna)'));
  process.exit(0);
}

const tipos: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };
const cuerpo = new FormData();
// allowed_mentions vacío: el texto nunca hace ping a @everyone ni a nadie.
cuerpo.append('payload_json', JSON.stringify({ content: texto, allowed_mentions: { parse: [] } }));
if (imagen) {
  const tipo = tipos[extname(imagen).toLowerCase()] ?? 'application/octet-stream';
  cuerpo.append('files[0]', new Blob([readFileSync(imagen)], { type: tipo }), basename(imagen));
}

const r = await fetch(`${webhook}?wait=true`, { method: 'POST', body: cuerpo });
if (!r.ok) {
  console.error(`Discord ha rechazado el mensaje: ${r.status} ${await r.text()}`);
  process.exit(1);
}
const mensaje = (await r.json()) as { id: string };
console.log(`Publicado en #updates (mensaje ${mensaje.id}).`);
