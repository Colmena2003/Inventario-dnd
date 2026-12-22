# Arquitectura

Cómo está hecho el proyecto y cómo se añade cada cosa. Las reglas están en [`AGENTS.md`](../AGENTS.md); aquí no se repiten.
Comprobado contra el código el 2026-12-22. Si algo no cuadra, manda el código: corrige este documento.

## 1. De un clic a los demás jugadores

```
pantalla (src/ui) → useCofre() → área del store (src/store/areas) → b.hacer(cuerpo)
  → accion(): le pone id, fecha y quién            (domain/acciones.ts)
  → motivoAccion(): ¿puede?                        el mismo permiso en pantalla y reductor
  → aplicarAccion(): estado nuevo, puro            falla con ErrorAccion si ya no vale
  → diferencias(): qué filas y campos cambian      (domain/tablas.ts)
  → aplicar_accion en Supabase: permiso y versión  (supabase/, la última que la define)
  → tiempo real → los demás leen sus filas, filtradas por fila_para
```

- El estado se ve al momento en quien lo hace; si el servidor lo rechaza, se vuelve atrás y se avisa.
- **Tres canales:** el persistente (tablas), la presencia (quién está, con qué personaje y en qué escena) y lo efímero
  (arrastres, señales). Los dos últimos van por `store/mesa.ts` y `domain/presencia.ts`, y no se guardan.
- Sin Supabase, las campañas viven en `localStorage` (`cofre:local:<id>`).
- **Roles** (`roles.ts`), **dueños de personaje** (`propiedad.ts`) y **niveles de acceso** (`acceso.ts`: ninguno, limitado,
  observador, dueño).

## 2. Módulos por tema (`src/domain/`)

Cada archivo empieza explicando qué hace. Para encontrar uno: `head -3 src/domain/*.ts | grep -i <tema>`.

| Tema | Módulos |
|---|---|
| Modelo y acciones | `tipos`, `tipos*` · `acciones`, `accionesMesa`, `accionesTiendas`, `accionesCofres`, `accionesAtlas`, `accionesConocidos`, `accionesBiblioteca`, `accionesInvestigacion` · `deshacer` · `tablas`, `acceso`, `visibilidad` · `copia` |
| Campaña | `herramientas` (qué sistemas hay) · `reglasMesa` (gusto del Máster) · `automatismos` (qué hace la app sola) · `ediciones` · `reloj`, `calendario` |
| Ficha | `hoja` (todos los números) · `efectos` · `habilidades` (rasgo o conjuro de una ficha) · `ataques`, `desarmado`, `maestrias`, `estilosCombate` · `condiciones` · `competenciasEquipo`, `idiomas` |
| Rasgos | `rasgosAuto` (recetas: qué hace un rasgo al usarlo) · `opcionesUso` (elegir al usar) · `mecanicasRasgo`, `mecanicasRasgos` del importador · `pasivasClase`, `pasivasTexto` · `usosRaza` · `maniobras`, `disparosArcanos`, `metamagia`, `furtivo`, `marcas` · `circulosDruida`, `recetasCirculo`, `formaSalvaje`, `formasDruida` |
| Conjuros | `conjuros` (espacios) · `lanzamiento` (preparar y aplicar) · `modosConjuro` · `alcances`, `areasMesa` · `condicionesConjuro` · `transformaciones`, `polimorfar` · `conjurosOtorgados`, `conjurosRasgo`, `conjurosSubclase`, `conjurosObjeto`, `lanzadoresTercio` · `creadorConjuro` |
| Crear y subir de nivel | `creador` · `progresion` · `decisiones` (elecciones escondidas en el texto) · `subclases`, `multiclase` · `origenCaracteristicas`, `tasha` · `seleccionConjuros`, `equipoInicial` |
| Combate | `actor` (personaje o criatura, por igual) · `encuentro` (instancias) · `iniciativa*`, `turnos`, `porTurno` · `economia` · `aplicar` · `salvaciones`, `salvacionesPendientes` · `ventanaRespuesta`, `reacciones`, `atajosTirada`, `ajustesTirada`, `mejorasAtaque` · `oportunidad`, `forcejeo`, `empuje`, `esconderse` · `siguePaso` |
| Criaturas | `fichaCriatura`, `ataqueCriatura`, `lanzadorCriatura`, `plantilla` · `bestiario`, `compendioCriaturas` · `resistenciaLegendaria` |
| Tablero | `escenas`, `fichas`, `fichasVista`, `figuras` · `movimiento`, `alcanceMovimiento` · `apuntar`, `objetivos` · `niebla`, `muros`, `vision`, `visionMesa`, `explorado`, `luzMano` · `barraMano`, `costesBarra` · `hudMesa`, `insignias`, `vidaToken` |
| Objetos | `reglas` (mover, carga, sintonía) · `objetos` (y `VERSION_MODELO`) · `uso` · `habilidadesObjeto`, `poderesObjeto`, `objetosMagicos` · `contenedores` · `monedas` · `biblioteca*`, `cofres` · `tiendas*` |
| Mundo | `diario`, `recursos`, `pnj`, `conocidos`, `atlas`, `investigacion`, `tablasAleatorias` |
| Compendio | `compendio` (fichas y añadirlas) · `auditoriaCompendio` |

Pantallas grandes de la Mesa: `TableroLienzo` (mapa), `CapaFichas`, `BarraMano` (barra), `apuntarMesa` (apuntar), `CombateMesa`
(cinta y turnos), `VentanaRespuesta`, `InfoHud` (fichas informativas), `criatura/` (barra y taller de criaturas).

## 3. Recetas

**Una acción nueva**
1. Su cuerpo en `CuerpoAccion` (o en el `acciones*.ts` de su zona, y su nombre en el `tipos*.ts`).
2. Permiso en `motivoAccion` o en `SOLO_DM`.
3. Su caso en el reductor: puro; los ids nuevos salen del de la acción (`conIdsDe`) o vienen dentro.
4. `DESHACIBLES*` si un clic de más se puede deshacer.
5. Función en su área del store.
6. ¿Puede un jugador cambiar con ella algo de otro? `tablas_tocan_otros`, con SQL.
7. Prueba: lo hace, no lo hace quien no puede, y repetirla da lo mismo.

**Un rasgo que se puede usar**
1. Lee su texto en las dos ediciones (`src/data/compendio/clases.json`, `razas.json`, `dotes.json`, `opciones.json`).
2. ¿Hay una pieza que ya lo haga? `recetaDe` y sus recetas, `REGLAS_USO`, `pasivasClase`, `atajosTirada`, `reacciones`.
3. Coste, usos, recarga, dados y salvación: con esos datos sale en la barra (`esAccionDeBarra`).
4. El efecto: `prepararRasgo` tira y decide, `aplicarRasgo` lo aplica.
5. Personajes ya creados: `ajustarUsosPorNivel` los pone al día.

**Una tabla nueva `e_x`**: `NombreTabla`, `TABLAS`, `CON_ORDEN`, `repartir` y `juntar` en `tablas.ts`; `nivelFila` en `acceso.ts`; y en el
SQL la tabla, `tablas_nombres`, `nivel_fila`, `estado_de_tablas`, `pasar_a_tablas` y las reglas de `aplicar_accion`.

**Una herramienta de campaña**: `HERRAMIENTAS` con `lema`, `incluye` y `sinElla`; `ASPECTO` en `ui/Herramientas.tsx`; la pestaña en
`PESTANAS` (`ui/Marco.tsx`, Cofre) o `HERRAMIENTAS_MESA` (`ui/mesa/Mesa.tsx`); y `usa(estado, id)`.

**Una regla de mesa**: `reglasMesa.ts` (tipo, valor por defecto, opciones) y su ejemplo animado en `ui/ReglasMesa.tsx`. Sale sola en el
asistente de campaña y en Ajustes.

**Un campo guardado que cambia de forma**: sube `VERSION_MODELO` (`objetos.ts`), migra en `migrar` y prueba con un estado viejo.

## 4. Probar

| Qué | Con qué |
|---|---|
| Reglas | Vitest junto al módulo, con los JSON reales y `generar` para fijar los dados |
| Permisos del servidor | `npm run probar:tablas`: PGlite con los SQL de `supabase/` y tres usuarios |
| Dos navegadores | `npm run test:e2e -- e2e/<archivo>`: Máster y jugadora contra el servidor local |
| A ojo | la app sin nube, `scripts/captura*.ts`, o una campaña local hecha desde la consola: |

```js
const { estadoInicial } = await import('/src/data/semilla.ts');
const e = estadoInicial(); e.party = { ...e.party, nombre: 'Prueba' };
localStorage.setItem('cofre:local:prueba', JSON.stringify({ estado: e, actualizado: Date.now() }));
localStorage.setItem('cofre:campanas-locales', JSON.stringify(['prueba']));
localStorage.setItem('cofre:rol:prueba', JSON.stringify({ tipo: 'dm' }));   // o { tipo: 'jugador', personajeId: 'aldric' }
```

## 5. Peso y publicación

- Vercel construye `main`. Los trozos del código están repartidos por lo que cambia junto (`vite.config.ts`): lo nuevo de `domain/`,
  `store/` o las tablas de iconos cae solo en el suyo. Si Rollup avisa de «Circular chunk», la web puede romperse al abrir.
- Pantallas grandes, el creador y el compendio se cargan aparte con `import()`.
- Imágenes de campaña: WebP, hasta 8000 px, 200 MB por campaña con bloqueo.
