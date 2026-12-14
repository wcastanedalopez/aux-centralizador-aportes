# Guía Maestra Express · Corte 3 (`v0.4.0`) · William Castañeda

Repositorio destino del proyecto: **https://github.com/jhoksanayaneth-dev/ALEYA**

## 1. Cómo traer los nuevos ajustes
En tu carpeta local `aux-centralizador-aportes`:
```cmd
cd aux-centralizador-aportes
git fetch origin
git pull
node turno.mjs estado
```

> ⚠️ **Regla al fusionar PRs en GitHub:** usa siempre **"Merge pull request" (`Create a merge commit`)** — nunca *Squash* ni *Rebase*, y **no** pulsen *"Delete branch"*.

---

## 2. Secuencia Completa · Zona Fundación Aleya 2.0 (Turnos 17 al 20 + Cierre)

| Orden | Ejecuta | Comando | Rama → Destino PR | `Approve` | `Merge` |
|---|---|---|---|---|---|
| **1.º** | **Jhoksana** | `node turno.mjs 17` | `features/motor-triaje-compartido-y-permisos` → `develop` | **William** | **William** |
| **2.º** | **Adriana** | `node turno.mjs 18` | `features/firma-tactil-y-armazon-nocturno-v2` → `develop` | **William** | **William** |
| **3.º** | **William** | `node turno.mjs 19` | `features/zona-fundacion-tema-noche-v2` → `develop` | **Adriana** | **William** |
| **4.º** | **William** | `node turno.mjs 20` | `release/0.4.0` → **`main`** *(esperar CI en verde ✅)* | **Adriana** | **William** |
| **Final** | **William** | `node turno.mjs cierre` | Alinea `develop` con `0.4.0` y publica tag `v0.4.0` | — | — |

### Títulos para tus 2 Pull Requests:
- **Turno 19 (`-> develop`):** `feat(v2-fundacion): zona operativa del equipo en tema noche (Semáforo, Acta, Escudo y Publicar)`
- **Turno 20 (`-> main`):** `chore(release): publicar versión 0.4.0 con zona de fundación en tema noche de Aleya 2.0`
