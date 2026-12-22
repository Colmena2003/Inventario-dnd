---
paths:
  - "src/data/compendio/**"
  - "src/data/criaturas/**"
  - "scripts/5etools/**"
  - "scripts/importar-*.ts"
  - "scripts/auditoria.ts"
  - "src/domain/compendio*.ts"
  - "src/domain/auditoriaCompendio*"
  - "src/ui/creador/**"
---
# Compendio, importadores y creador

- Usa la skill `automatizar-reglas`: es obligatoria aquí.
- `src/data/compendio/*.json` y `src/data/criaturas/*.json` son **generados**. Un arreglo va en `scripts/5etools/` (los `curado*.ts` para
  lo que 5etools no trae estructurado) y se regenera, o en el dominio si se puede leer del texto al usarlo.
- Los datos de 5etools no están en git (texto que no es SRD). Se bajan aparte, **siempre en este commit**, para que lo
  generado no cambie por otra cosa:
  ```bash
  git clone --filter=blob:none --sparse https://github.com/5etools-mirror-3/5etools-src.git fuentes/5etools
  git -C fuentes/5etools sparse-checkout set data js
  git -C fuentes/5etools checkout 87471edde497ae786404282fdeabcea168752670
  ```
  Actualizar esa versión es un encargo aparte y se avisa.
- Qué libros entran lo decide `scripts/5etools/fuentes.ts` (`fuenteAdmitida`), en un solo sitio.
- `auditoriaCompendio.test.ts` es un **trinquete**: los huecos solo pueden bajar. `docs/creador/PENDIENTE-AUTOMATIZAR.md` lo
  escribe la auditoría, no se edita.
- La auditoría cuenta **elecciones sin menú**. Que dé pocos huecos no quiere decir que los rasgos se puedan usar: eso es la
  fase 1 de la hoja de ruta.
- Una elección vale igual al crear, al subir de nivel, en multiclase y al añadirla desde el compendio.
