# Auditoría jugable, segunda vuelta · 2026-12-31

Sobre `main` 3de1d45f (con las mejoras de la tienda, PR #258). Mismo método que la primera (`../2026-12-26/README.md`):
Máster y jugadoras en navegadores separados contra el Supabase local, campañas de princesas. Rama `cofre/auditoria-2`.

| Documento | Área |
|---|---|
| `matriz-combate.md`, `registro-combate.md` | Reacciones, muerte y curación, conjuros y concentración, condiciones, defensas, puertas, encuentros, descansos (campaña «Prueba Jasmine», nivel 5) |
| `matriz-ficha.md`, `registro-ficha.md` | Creador 2014/2024, multiclase, subidas 1→5, números de la ficha, recursos, tiradas, herramientas, copia |
| `matriz-cofre.md`, `registro-cofre.md` | Tienda mejorada, cofres, suelo del mapa, inventario, Atlas, investigación, Diario, PNJ, espectadora |

Coordinación: campaña de tres sesiones repetida sobre `main` (bien), memoria tras 30 cambios de mapa (jugadora estable en
~25 MB) y, al integrar, 3971 pruebas, tipos y e2e.

Fallos corregidos: 18 (5 de ficha/creador, 4 de combate, 8 del Cofre y el nombre del vendedor). Dudas de diseño y
propuestas sin aplicar, en cada registro. Pendiente de decidir: corregir el escudo en la mano del arma de las clérigas y
paladines de 2024 ya creados, y qué documento manda sobre lo secreto del Atlas y del tablero de investigación.
