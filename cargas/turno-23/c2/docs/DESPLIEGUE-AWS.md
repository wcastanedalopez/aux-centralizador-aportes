# Despliegue en AWS Amplify Hosting · Aleya

**Para:** Adriana (consola de AWS) y el Ingeniero (revisión). **Entorno:** un solo proyecto de Supabase (`aleya-demo`, datos ficticios) y **AWS Amplify Hosting** (no el "nuevo AWS Amplify": ahí no se aplican `customHttp.yml` ni la reescritura). No hay producción ni datos reales.
**Rama:** `deploy/amplify` (se fusiona a `main`; el push y la consola de AWS los hace Adriana, ver `docs/DEMO-CHECKLIST.md`, partes 1 y 2).
**Región:** la de la consola de Amplify es la que Adriana elija; la función de IA (sesión AWS-IA, carpeta `infra/`) se despliega en `us-east-2` y la CSP ya la permite.

## 1 · Qué lee Amplify del repositorio
| Archivo | Para qué |
|---|---|
| `amplify.yml` | Build: Node de `.node-version` (22.14.0), `npm ci --engine-strict`, **`npm run build`** (el build estricto, el mismo de `docs/DEMO-CHECKLIST.md`, paso 9), artefactos en `dist/`, caché de npm en `.npm/` (`--cache .npm`: Amplify solo guarda rutas dentro del repositorio, por eso no se usa `~/.npm`). |
| `customHttp.yml` | Cabeceras de seguridad y CSP en todas las rutas, y la política de caché por tipo de archivo. **No edites "Custom headers" en la consola**: manda este archivo. |
| `infra/amplify/reescrituras-spa.json` | La regla de reescritura de la SPA (sección 3). **Se pega a mano en la consola.** |

El código sigue con la interfaz nueva (V2) **apagada por omisión**. La demo la enciende **solo** la variable `VITE_UI_V2` de la consola; ningún archivo del repositorio la define.

## 2 · Variables de entorno de Amplify
**Hosting → Environment variables → Manage variables**, para la rama que se despliega. Solo nombres y qué valor va; **nunca** pegues valores en el repositorio, en un chat ni en un correo.

| Variable | ¿Va? | Qué valor |
|---|---|---|
| `VITE_SUPABASE_URL` | **Sí, obligatoria** | *Project URL* del proyecto **`aleya-demo`** (Supabase → Project Settings → API). |
| `VITE_SUPABASE_ANON_KEY` | **Sí, obligatoria** | Clave **anon / publishable** de `aleya-demo` (pública por diseño; la seguridad vive en RLS + RPC). **Nunca** la `service_role` / *secret*. |
| `VITE_DATOS_FICTICIOS` | **Sí (solo en la demo)** | `1`. Sin ella el build **falla** mientras `src/config/responsable.ts` tenga `[PENDIENTE]`. En producción real, nunca la definas. |
| `VITE_UI_V2` | **Sí (enciende la interfaz Aleya 2.0)** | `1`. Sin ella o con `0`, la app es la V1. Solo acepta `1` o `0`: otro valor hace fallar el build. |
| `VITE_UI_V2_PREVIEW` | No | No la crees. Muestra, marcadas "Demostración", piezas que aún no tienen backend. Solo vale con `VITE_UI_V2` en `1`. |
| `VITE_ESCUDO_COMPARTIDO` | No | No la crees (Escudo: solo reportes propios, riesgo aceptado; en revisión legal). |
| `VITE_MODO_DEMO` | No | No la crees: con las dos variables de Supabase, el build **falla** si existe. |
| `VITE_IA_FOTO_URL` | No (solo con `VITE_UI_V2` en `1`) | La salida **`ApiUrl`** del stack `aleya-ia` (sección 7): la URL completa del POST, `https://….execute-api.us-east-2.amazonaws.com/revisar-foto`. Sin ella, el botón "Revisar foto" de Publicar no aparece. Solo se acepta `https`. La CSP ya permite ese dominio. |

Reglas útiles:
- Las variables `VITE_*` se **incrustan al compilar**: cambiar una exige **volver a desplegar** (Redeploy this version).
- Si falta alguna de las dos de Supabase, el build falla **a propósito** (SEG-04): es mejor que publicar la app en Modo Demo con acceso de curaduría.
- Con `VITE_UI_V2` en `1` el JS de arranque pesa ≈ 158 KB gzip (en la V1, ≈ 104 KB); con la bandera apagada la V2 ni siquiera entra al paquete. Ver D-061 en `docs/auditoria/DECISIONES.md`.
- **Para volver a la V1:** borra `VITE_UI_V2` (o ponla en `0`) y redespliega. No hace falta tocar el código.

## 3 · Regla de reescritura para la SPA
Sin ella, recargar `/catalogo`, `/seguimiento` o cualquier ruta interna da **404** (Amplify solo conoce `/index.html`).

**Hosting → Rewrites and redirects → Manage redirects → Open text editor:**
1. **Borra** la regla por defecto `/<*>` → `/index.html` (404-200).
2. Pega **exactamente** esto (es el contenido de `infra/amplify/reescrituras-spa.json`):

```json
[
  {
    "source": "</^[^.]+$|\\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>",
    "status": "200",
    "target": "/index.html",
    "condition": null
  }
]
```
3. Guarda.

La regla manda a `/index.html` (con HTTP **200**) toda ruta sin punto y toda ruta cuya extensión no sea de un archivo estático real. Los archivos reales (`/sw.js`, `/manifest.json`, `/icons/*`, `/assets/*`, `/historias/*`, `robots.txt`) **no** se reescriben. Una prueba automática (`tests/despliegue/amplify.test.ts`) la verifica contra las rutas de `App.tsx` y contra `public/`.

## 4 · Primer despliegue
Sigue `docs/DEMO-CHECKLIST.md`, partes 1 y 2 (presupuesto, Supabase `aleya-demo`, GitHub, Amplify, variables, reescritura). En el registro de **preBuild** debe salir `v22.14.0`. Si `nvm` falla: *Build image settings* → *Live package updates* → **Node.js version = 22.14.0**.
Nota de tiempo: `sharp` (solo para convertir fotos) es una devDependency; `npm ci` la descarga junto con las demás y el build **no** la usa.

## 5 · Verificación después de desplegar
Con `URL` = `https://main.<id>.amplifyapp.com` (la que te da Amplify).

**5.1 Automática (desde tu computador, en la carpeta del proyecto)**
```
npm run verificar:despliegue -- URL
node tests/smoke/scripts/rutas-vista-previa.mjs URL
```
- La primera comprueba en vivo las cabeceras y la CSP, la reescritura de rutas profundas (200 con `index.html`), que `sw.js`, `manifest.json`, íconos y `assets` sean los archivos reales con su caché, que un archivo inexistente dé 404 y a qué Supabase apunta el build (debe ser `aleya-demo`); debe terminar en `N/N comprobaciones superadas`.
- La segunda (necesita Chrome y `npm ci` dentro de `tests/smoke`) abre cada ruta de la V2 **recargándola** y debe terminar en `Todas las rutas de la V2 cargan, también al recargar`.

**5.2 Rutas internas recargando la página** (celular y computador)
1. Abre `URL/seguimiento`, `URL/privacidad`, `URL/test`, `URL/catalogo` y `URL/ingresar` **directamente** y luego recarga con F5 (o jala hacia abajo en el celular). Ninguna debe dar 404 de Amplify ni quedar en blanco.
2. Abre `URL/una/ruta/que/no/existe`: debe verse **"Esta página no existe"** de la app (con la V2 encendida), no una página de error de AWS.
3. En `/` (Inicio, V2) debe verse la sección **"Historias de hogar"** con 4 historias (Apolo, Siki, Luna, Trueno y Apolo), la tarjeta "Adoptar" con foto y la guía "La regla 3-3-3" con foto.
4. Pestaña *Network* del navegador: `/historias/*.webp` responde `Cache-Control: public, max-age=604800`; `/assets/*` responde `immutable`; `/sw.js` responde `no-cache`.

**5.3 Ingreso**
1. `URL/ingresar` (en la V2: "Correo de tu invitación", panel con la foto de Luna).
2. Escribe un correo de las cuentas de prueba (`docs/DEMO-CHECKLIST.md`, paso 3) → llega un **código de 6 dígitos** → entra a `/panel` con el rol correcto (curaduría, fundación verificada o pendiente).
3. Si no llega el código: revisa spam, la plantilla `{{ .Token }}` y el paso 3 del checklist. Si entra directo a "Modo demo · Ir al Semáforo", **las variables de Supabase no llegaron al build**: revísalas y redespliega.
4. En Supabase (aleya-demo) → *Authentication → URL Configuration → Site URL* debe ser la URL de Amplify.

**5.4 Modo demo (datos ficticios)**
- Con `VITE_DATOS_FICTICIOS=1` y las variables de Supabase, la app habla con `aleya-demo`: **no** aparece la franja "Modo demo · datos ficticios guardados solo en este navegador" (esa franja es solo de la demo local sin base de datos).
- `/privacidad` muestra "Datos del responsable pendientes" (los llena Adriana en `src/config/responsable.ts`).
- El catálogo (después del test) trae los animales de las fundaciones `[DEMO]` y los celulares de prueba empiezan por `399…`.
- Recorrido completo por rol: "Guion de la demo por rol" en `docs/DEMO-CHECKLIST.md`.

**5.5 Instalación de la PWA y sin conexión**
1. Chrome en **Android**, con señal: abre `URL`, espera 10 segundos en el Inicio y toca el botón **Instalar** de la app (aparece solo si el navegador lo permite) o el menú ⋮ → *Instalar app*. Debe quedar el ícono de Aleya y abrir a pantalla completa (`display: standalone`).
2. **iPhone (Safari):** botón Compartir → *Agregar a pantalla de inicio* (la app muestra la ayuda "Instalar").
3. En el computador: DevTools → *Application* → *Manifest* (sin errores) y *Service Workers* (activo). En *Cache Storage*, `aleya-shell-<build>` **no** debe listar `/historias/…` (las fotos no van al precache).
4. Modo avión: vuelve a abrir la app; Inicio, test y las pantallas ya visitadas deben abrir sin error (`docs/DEMO-CHECKLIST.md`, paso 13). Las fotos de las historias pueden no verse sin conexión: es esperado (no se precachean; el navegador solo las reutiliza de su caché HTTP si ya las vio); el resto del Inicio sí.

## 6 · Si algo falla
| Síntoma | Causa probable |
|---|---|
| El build falla con `[aleya-entorno] … sin VITE_SUPABASE_URL` | Faltan las variables de Supabase en la consola. |
| El build falla con `… datos del responsable … pendientes` | Falta `VITE_DATOS_FICTICIOS` en `1`. |
| El build falla con `VITE_UI_V2 vale "…"` | El valor no es `1` ni `0`. |
| 404 al recargar una ruta | La regla de la sección 3 no está pegada, o quedó la regla por defecto. |
| Sin cabeceras ni CSP | Es el "nuevo AWS Amplify", o la rama desplegada no tiene `customHttp.yml`. |
| El celular sigue en una versión vieja | `/sw.js` no responde `no-cache`; revisa `customHttp.yml`. |
| Las fotos no cargan | La CSP no se aplicó (`img-src 'self'`) o la carpeta `public/historias/` no llegó a `dist/`. |
| La app muestra el botón "Revisar foto" pero siempre dice "No pudimos revisar la foto" | `VITE_IA_FOTO_URL` mal copiada (falta `/revisar-foto`), `AllowedOrigin` distinto a la URL de Amplify (error de CORS) o la API no está desplegada. Ver la sección 7. |

## 7 · Revisión de fotos con IA (AWS-IA · opcional, solo con `VITE_UI_V2=1`)
Una Lambda (`revisar-foto`) detrás de una HTTP API de AWS, en **us-east-2**, con Amazon Rekognition (y Bedrock solo si se activa). Se despliega con **AWS SAM desde AWS CloudShell**: no hay claves de acceso en ningún computador. La foto nunca se guarda. Todo el detalle (qué crea, permisos, `curl` de prueba, Bedrock, costo) está en [`infra/README.md`](../infra/README.md).

**Paso en CloudShell** (consola de AWS, región **us-east-2**; el repositorio ya clonado en `~/ALEYA`):
```bash
cd ~/ALEYA && git pull
cd infra
sam build
sam deploy --guided
```
En el asistente: stack `aleya-ia`, región `us-east-2`, `AllowedOrigin` = la URL de Amplify **sin barra final** (`https://main.dt4an6g4em682.amplifyapp.com`), `UsarBedrock` = `false`, y `Y` / `Y` / `y` / `Y` para confirmar cambios, permitir roles IAM, aceptar que la API no tenga autorización y guardar `samconfig.toml`. Las respuestas completas están en `infra/README.md`.

**Después de desplegar:**
1. Copia la salida **`ApiUrl`** (termina en `/revisar-foto`).
2. Amplify → **Environment variables** → crea **`VITE_IA_FOTO_URL`** con ese valor (la URL completa del POST).
3. **Redeploy this version** (las variables `VITE_*` se incrustan al compilar).
4. Comprueba en `/publicar` (con `VITE_UI_V2=1`): agrega una foto de un perro o un gato y toca **Revisar foto**; debe decir "Se ve un perro (…) %". Si prefieres comprobar la API sola, usa el `curl` de `infra/README.md`.

**Para apagarlo:** borra `VITE_IA_FOTO_URL` y redespliega (el botón desaparece; todo lo demás sigue igual). Para quitar la API: `sam delete --stack-name aleya-ia --region us-east-2`.
