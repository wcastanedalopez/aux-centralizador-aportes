# Guía Maestra · Corte 5 (v0.5.1) · William Castañeda

```cmd
cd aux-centralizador-aportes
git fetch origin
git pull
node turno.mjs estado
```
> Fusiona siempre con **Create a merge commit** (nunca Squash/Rebase) y sin borrar ramas.

1. **Jhoksana** corre el 25 → tú apruebas y fusionas (`develop`).
2. **Adriana** corre el 26 → tú apruebas y fusionas (`develop`).
3. **Tú**: `node turno.mjs 27` → PR `release/0.5.1` → **`main`** (título: `chore(release): publicar versión 0.5.1 con corrección de la organización al publicar`). Aprueba **Jhoksana**, fusionas tú.
4. **Tú**: `node turno.mjs cierre` (alinea `develop` y publica el tag `v0.5.1`).
