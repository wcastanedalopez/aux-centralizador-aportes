# Guía Express · Corte 4 (`v0.5.0`) · William Castañeda

Repositorio destino del proyecto: **https://github.com/jhoksanayaneth-dev/ALEYA**

## 1. Actualiza tu carpeta de comandos (30 segundos)
```cmd
cd aux-centralizador-aportes
git fetch origin
git pull
node turno.mjs estado
```

> ⚠️ **Regla al fusionar PRs en GitHub:** usa siempre **"Merge pull request" (`Create a merge commit`)** — nunca *Squash* ni *Rebase*, y **no** pulsen *"Delete branch"*.

---

## 2. Secuencia Completa · Revisión de fotos con IA en AWS (Turnos 21 al 24 + Cierre)

| Orden | Ejecuta | Comando | Rama → Destino PR | `Approve` | `Merge` |
|---|---|---|---|---|---|
| **1.º (Arranque)** | **William** | `node turno.mjs 21` | `features/infra-sam-revision-foto-aws` → `develop` | **Adriana** | **William** |
| **2.º** | **Jhoksana** | `node turno.mjs 22` | `features/cliente-revision-foto-ia` → `develop` | **William** | **William** |
| **3.º** | **Adriana** | `node turno.mjs 23` | `features/interfaz-revision-foto-publicar-v2` → `develop` | **William** | **William** |
| **4.º** | **William** | `node turno.mjs 24` | `release/0.5.0` → **`main`** *(esperar CI en verde ✅)* | **Adriana** | **William** |
| **Final** | **William** | `node turno.mjs cierre` | Alinea `develop` con `0.5.0` y publica tag `v0.5.0` | — | — |

### Títulos para tus 2 Pull Requests:
- **Turno 21 (`-> develop`):** `feat(aws-ia): definir API serverless de revisión de fotos en AWS SAM`
- **Turno 24 (`-> main`):** `chore(release): publicar versión 0.5.0 con revisión de fotos mediante IA en AWS`
