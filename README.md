# Kit Express de Aportes · Corte 5 (Turnos 25 al 27 · v0.5.1)

Corrección de **Publicar**: el editor de una fundación publica con su organización tomada de la membresía. Destino: **https://github.com/jhoksanayaneth-dev/ALEYA**

## Antes de empezar (todos, 30 segundos)
```cmd
cd aux-centralizador-aportes
git fetch origin
git pull
node turno.mjs estado
```

## Orden de ejecución
| Orden | Ejecuta | Comando | Rama → PR | `Approve` | `Merge` |
|---|---|---|---|---|---|
| 1.º | **Jhoksana** | `node turno.mjs 25` | `features/organizacion-desde-membresia-publicar` → `develop` | William | William |
| 2.º | **Adriana** | `node turno.mjs 26` | `features/publicar-usa-organizacion-del-editor` → `develop` | William | William |
| 3.º | **William** | `node turno.mjs 27` | `release/0.5.1` → **`main`** | Jhoksana | William |
| Final | **William** | `node turno.mjs cierre` | Alinea `develop` con `0.5.1` y sube tag `v0.5.1` | — | — |

Cada uno ejecuta su turno cuando el anterior ya esté fusionado (si te adelantas, el script avisa sin dañar nada). Tras cada comando: abrir el enlace de la consola, pegar el título, **Create pull request**. Fusionar siempre con **Create a merge commit** y sin borrar ramas.

Títulos de los PR:
- **25:** `fix(publicar): elegir la organización desde la membresía del editor`
- **26:** `fix(publicar): usar la organización de la membresía en la pantalla Publicar V2`
- **27:** `chore(release): publicar versión 0.5.1 con corrección de la organización al publicar`

Cada persona solo necesita este README. Las guías individuales (`GUIA-EXPRESS-*.md`) resumen su parte.
