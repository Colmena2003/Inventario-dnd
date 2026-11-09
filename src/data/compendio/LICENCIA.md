# Licencia de los datos del compendio

Los JSON de esta carpeta (`hechizos`, `objetos`, `dotes`, `razas`, `clases`) los genera `scripts/importar-5etools.ts` a
partir de los datos de [5etools](https://5e.tools/), que recogen los libros oficiales de D&D (© Wizards of the Coast). Cada
entrada lleva en `wiki` la página de 5etools de la que sale. Lo que aún viene de [bg3.wiki](https://bg3.wiki/) (los iconos y
algunos efectos adaptados) sigue estas condiciones:

- **Textos:** contribuciones de la comunidad de bg3.wiki, publicadas bajo CC BY-NC-SA 4.0 o CC BY-SA 4.0
  (según su página de [derechos de autor](https://bg3.wiki/wiki/bg3wiki:Copyrights)). Se usan sin ánimo de lucro, con
  atribución, y bajo esas mismas condiciones. Los efectos en `modificadores` son una adaptación de esos textos.
- **Iconos:** arte de *Baldur's Gate 3*, © Larian Studios. No están en este repositorio: se guardan en el bucket de
  Supabase de la mesa (`imagenes/compendio/`) y esta licencia **no** los cubre. Su uso aquí es de una herramienta privada y sin
  ánimo de lucro; si se publica la app para otros, hay que revisarlo.
- **Iconos de acción** (`src/assets/accion/`): los de acción, acción adicional y reacción de bg3.wiki, también arte de
  *Baldur's Gate 3*, © Larian Studios, y con la misma salvedad; estos sí van en el repositorio porque los usa toda la app.
- *Dungeons & Dragons* es marca de Wizards of the Coast. Este proyecto no está afiliado a Larian, a Wizards ni a bg3.wiki.
