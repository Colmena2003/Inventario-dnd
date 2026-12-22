@AGENTS.md

## Solo para Claude Code

- **Reglas por zona.** `.claude/rules/*.md` se carga solo al abrir archivos de su zona. Si vas a planear sin abrirlos, léelas tú.
- **Skills del repositorio:** `automatizar-reglas` (obligatoria para el creador, la subida de nivel, el compendio y los rasgos
  de la ficha), `entregar` (al cerrar cualquier parte) e `integrar-iconos` (hojas de iconos de la dueña).
- **Los `ESTADO-*.md` rondan los 90 kB.** No los leas enteros: `grep -n` por el archivo o el rasgo que toques.
- **En la nube no hay:** `.env.local` (webhook de Discord), `fuentes/5etools/` ni las imágenes del almacén de Supabase, que en
  las capturas salen rotas (unos pocos conjuros). Eso no es un fallo de la app; **muchos iconos rotos, cortados o en blanco a la vez, sí**:
  compara la captura con una de `main` antes de darla por buena.
- **Playwright:** no instales navegadores. `npm run test:e2e` y `scripts/captura*.ts` usan solos el de la nube
  (`/opt/pw-browsers/chromium`); en un script tuyo, pásalo en `executablePath`. Añade `--trace off`.
- **GitHub:** si `gh pr` falla, `gh api` (REST) hace lo mismo.
- **Pruebas:** mientras arreglas, lanza solo los archivos que fallan; la suite entera, una vez al cerrar. Los tipos, más
  rápido la segunda vez: `npx tsc --noEmit -p . --incremental --tsBuildInfoFile /tmp/tsb`.
- **Varias sesiones a la vez.** Puede haber otra trabajando en otra rama. Antes de fusionar, trae `main` y comprueba que no
  choquen el id de la novedad ni el número del SQL.
- **Memoria.** Guarda lo que no se deduzca del repositorio (preferencias y decisiones aún sin escribir aquí). Lo que ya esté
  en `AGENTS.md` no se copia: si cambian los dos, se contradicen.
- **Al compactar la conversación, conserva:** la fase y la parte en curso, la rama y el PR, lo que falta de la lista de
  «Terminado» y los permisos que haya dado la dueña, con sus palabras.
