# Cofre de la Compañía

Un tablero virtual en español para jugar a **D&D 5e (2014) y 5.5e (2024)** con amigos, con el ritmo de un videojuego. Empezó
como el inventario compartido de una party y hoy lleva la campaña entera: fichas que se calculan solas, creador de
personajes, conjuros, tiendas, mapas, combate, visión y luz. Se juega en el navegador y sin cuentas.

- **El Cofre** es la web de la party: inventario, ficha, creador y subida de nivel, compendio, diario, personajes conocidos,
  tiendas, Atlas, tablero de investigación y estadísticas.
- **La Mesa** (`#mesa`) es el tablero: mapas, fichas, iniciativa, barra de acciones, áreas, reacciones, niebla, muros y luz,
  con las herramientas del Máster.

Las reglas son las de los manuales de las dos ediciones. La forma de jugar se inspira en la interfaz de Baldur's Gate 3, no en
sus cambios de reglas.

## Arrancar

Hace falta Node 22 o 24.

```bash
npm ci
VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npm run dev   # sin nube: las campañas se guardan en tu navegador
npm test
npm run build
```

En PowerShell: `$env:VITE_SUPABASE_URL=''; $env:VITE_SUPABASE_ANON_KEY=''; npm run dev`.
**`npm run dev` a secas se conecta a las campañas reales de los jugadores**: no lo uses para probar.

## Documentos

| Documento | Para qué |
|---|---|
| [AGENTS.md](AGENTS.md) | Las reglas del proyecto. Lo primero que lee cualquier agente, y vale igual para personas |
| [docs/HOJA-DE-RUTA.md](docs/HOJA-DE-RUTA.md) | Qué falta y en qué orden |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | Cómo está hecho y cómo se añade cada cosa |
| [DECISIONES.md](DECISIONES.md) | Por qué se decidió algo |
| [docs/hoja-de-ruta/](docs/hoja-de-ruta/) | Los diarios de lo hecho (`ESTADO-*.md`) y el diseño de algunos módulos |
| [src/ui/novedades/](src/ui/novedades/) | Los cambios, contados a los jugadores |

## Pedir un cambio

Si le pides a una IA que te escriba el encargo, pégale `AGENTS.md`. Un buen encargo dice:

1. **Dónde va:** Cofre o Mesa.
2. **Qué se ve al jugar:** qué aparece, dónde y qué pasa al pulsar, para el Máster y para el jugador. No cómo programarlo.
3. **Un ejemplo** o una captura. El arreglo se hará en todos los casos del mismo tipo.
4. **Un solo tema.** Varias cosas sin relación son varios encargos.

Lo demás (ediciones, pruebas, estética, novedades, Discord) ya está en las instrucciones y no hace falta repetirlo.

## Licencia

El código está bajo licencia [MIT](LICENSE). Los recursos de terceros conservan la suya: los iconos de game-icons.net son CC BY
3.0 (el crédito sale también en la configuración de la app); los dígitos son de [Eczar](https://github.com/rosettatype/eczar), con licencia
OFL 1.1 (`src/styles/fuentes/OFL-Eczar.txt`); los iconos de Baldur's Gate 3 son de Larian Studios y se usan solo
en privado; los textos de reglas de D&D pertenecen a sus titulares. Para abrir la app al público solo valdría el SRD 5.1 y 5.2
(CC BY 4.0) y habría que cambiar esos iconos.
