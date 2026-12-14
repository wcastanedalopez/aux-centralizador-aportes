# Guía Maestra Express (1 Hora) · William Castañeda

Repositorio destino del proyecto: **https://github.com/jhoksanayaneth-dev/ALEYA**

## 1. Cómo usar
Clona este repositorio o ejecuta directamente desde tu copia local:
```cmd
git clone https://github.com/wcastanedalopez/aux-centralizador-aportes.git
cd aux-centralizador-aportes
```
Para ver en vivo en qué turno va el equipo en cualquier momento:
```cmd
node turno.mjs estado
```

> ⚠️ **Regla al fusionar PRs en GitHub:** usa siempre **"Merge pull request" (`Create a merge commit`)** — nunca *Squash* ni *Rebase*, y **no** pulsen *"Delete branch"*.

---

## 2. Secuencia Completa (Turnos 9 al 16 + Cierre)

| Orden | Ejecuta | Comando | Rama → Destino PR | `Approve` | `Merge` |
|---|---|---|---|---|---|
| **1.º** | **Jhoksana** | `node turno.mjs 9` | `features/marco-etico-y-explicabilidad` → `develop` | **William** | **William** |
| **2.º** | **William** | `node turno.mjs 10` | `features/seguridad-sql-y-zona-fundacion` → `develop` | **Adriana** | **William** |
| **3.º** | **William** | `node turno.mjs 11` | `release/0.2.0` → **`main`** | **Jhoksana** | **William** |
| **4.º** | **Adriana** | `node turno.mjs 12` | `features/sistema-diseno-y-zona-publica-v2` → `develop` | **William** | **William** |
| **5.º** | **Jhoksana** | `node turno.mjs 13` | `features/test-interactivo-voz-y-pausa-v2` → `develop` | **Adriana** | **William** |
| **6.º** | **Adriana** | `node turno.mjs 14` | `features/catalogo-afinidad-y-postulacion-v2` → `develop` | **William** | **William** |
| **7.º** | **William** | `node turno.mjs 15` | `features/despliegue-aws-amplify-y-arquitectura` → `develop` | **Adriana** | **William** |
| **8.º** | **Adriana** | `node turno.mjs 16` | `release/0.3.0` → **`main`** *(CI en verde ✅)* | **William** | **William** |
| **Final** | **William** | `node turno.mjs cierre` | Alinea `develop` con `0.3.0` y sube tags `v0.1.0`..`v0.3.0` | — | — |
