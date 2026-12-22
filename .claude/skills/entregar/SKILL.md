---
name: entregar
description: Cierra una parte del trabajo en este repositorio y la deja lista para publicar. Úsala al terminar cualquier cambio de código, antes de abrir o actualizar un PR, y cuando la dueña diga «publícalo», «mételo en la página» o «ponlo en Discord».
---

# Entregar una parte

## 1. Comprobar

```bash
git fetch origin main && git merge --no-edit origin/main
npm test && npm run build          # el build incluye los tipos
```

- Un fallo: arréglalo y repite **solo** ese archivo (`npx vitest run <archivo>`). La suite entera, una vez al final.
- Si toca permisos o SQL: `npm run probar:tablas`. Si toca el tablero o la sincronía: el `e2e/` de esa zona
  (`npm run test:e2e -- mesa-reacciones`).
- **Míralo en el navegador sin nube**, como DM y como jugador, sin errores en la consola. Con un personaje guardado antes del
  cambio y, si toca reglas, uno de cada edición. Guarda una captura del cambio
  (`scripts/captura.ts`, o `scripts/captura-barra.ts` para la Mesa; escala 2 si la va a ver alguien).

## 2. Escribir

1. **Novedad:** archivo nuevo `src/ui/novedades/AAAA-MM-DD-HHMM.ts`, contado para quien juega. El id no puede existir en `main`.
2. **Diario:** entrada arriba en `docs/hoja-de-ruta/ESTADO-MESA.md` (tablero) o `ESTADO-COFRE.md` (lo demás): fecha, qué se hizo y en qué
   archivos, qué falta, rama, y si hay SQL esperando.
3. **Hoja de ruta:** marca lo hecho en `docs/HOJA-DE-RUTA.md`.
4. **Reglas:** si ha cambiado una costumbre o ha aparecido una trampa que costó encontrar, en `AGENTS.md` o en `.claude/rules/`.

## 3. PR

- Commit y PR en español. El título dice qué cambia para la mesa. El cuerpo: qué cambia, cómo se ha probado, qué falta y, en la
  primera línea, si necesita SQL.
- Repasa el diff entero antes de subir: nada de códigos de campaña, correos, rutas personales ni archivos de prueba.
- Sigue el PR hasta que las comprobaciones estén en verde. Si otra parte depende de esta, su rama sale de esta.

## 4. Publicar (solo con el sí de la dueña)

1. Fusiona con *merge commit*. En un par de minutos está en la web de los jugadores.
2. SQL, si lo hay y tiene su propio sí: aplícalo ya en `main`, con el nombre del archivo, y apúntalo en `ESTADO-COFRE.md` › Servidor.
3. Comprueba que la web abre.

## 5. Discord

Texto muy corto, para jugadores y desarrolladores, con una captura:

```
**🛡️ <Título corto del cambio>** · <Mesa | Cofre>
<Una o dos frases: qué se puede hacer ahora o qué ha cambiado, y dónde.>
```

Se publica cuando la mejora **entera** está en `main`, en un solo mensaje; las partes sueltas esperan. Desde el ordenador de la
dueña, que tiene el webhook en `.env.local`, leyendo antes el canal para no repetir y con una imagen por mensaje como mucho:
`npx tsx scripts/publicar-discord.ts --texto-archivo <md> --imagen <png>` (antes, con `--ensayo`). Desde la nube, deja el texto
y la captura preparados y dilo. Si cierra un bug de #bugs-y-errores: `npx tsx scripts/leer-bugs-discord.ts --arreglado <id>`.

## 6. Contarlo

El resultado primero, por lo que se ve al jugar; luego lo que falta o no se ha podido probar, y lo que tiene que decidir. Nada más.
