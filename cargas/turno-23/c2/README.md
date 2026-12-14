# Aleya · Adopción responsable de perros y gatos

> **No elijas por la foto.** Aleya conecta a cada persona con el animal que encaja con su vida real y ayuda a las fundaciones a decidir mejor, con el objetivo de reducir las devoluciones.

**Demo en línea:** [PENDIENTE · URL DE AMPLIFY] · **Video (≤ 5 min):** [PENDIENTE · URL DE YOUTUBE] · **Ciudades piloto:** Riohacha (La Guajira) y Armenia (Quindío), Colombia

![Arquitectura de Aleya](docs/arquitectura-aleya.png)

*El diagrama muestra la arquitectura objetivo. En el repositorio existen el navegador (PWA), Supabase, la preparación del despliegue en AWS Amplify Hosting y la revisión de fotos con IA (`infra/`: API Gateway, Lambda y Rekognition, con Bedrock opcional, definidos con AWS SAM). Falta **desplegar** esa API desde CloudShell (paso de William, `infra/README.md`) y conectar la URL en Amplify; ver la tabla "Cómo usamos AWS". Versión vectorial: [`docs/arquitectura-aleya.svg`](docs/arquitectura-aleya.svg).*

---

## El problema
Muchas adopciones se deciden por una foto. Cuando el animal no encaja con la rutina, la vivienda o el presupuesto de la familia, termina devuelto o abandonado. Las fundaciones, con voluntarios y poco tiempo, suelen revisar las solicitudes a mano y por WhatsApp, a menudo sin señal.

## La solución
Aleya es una aplicación web instalable (PWA), pensada para celulares de gama media y conexiones débiles. Opera **solo** en Riohacha y Armenia.

**Para quien quiere adoptar**
- **Test de 7 situaciones cotidianas**, de redacción y criterio psicológicos (los textos y la lógica los define y valida la Psicóloga del equipo). Dura unos 2 minutos. En la interfaz nueva se puede escuchar en voz alta, si el navegador tiene voz.
- **Catálogo que solo se abre después del test**, ordenado por afinidad y con el porqué de cada porcentaje. Así no se elige por la foto.
- **Postulación en 3 pasos** (interfaz nueva), con las casillas legales siempre desmarcadas al empezar. **[PENDIENTE]** Hoy la postulación necesita conexión: si falla el envío, la app lo dice y deja escribir por WhatsApp. Guardarla en el celular y enviarla sola al volver la señal no existe todavía.
- **Bienestar primero:** si las respuestas muestran un riesgo para el animal, la persona no recibe un "rechazado" sino **otra forma de ayudar**, como apadrinar.

**Para las fundaciones**
- **Semáforo de solicitudes** (verde, amarillo y rojo) con el porqué de cada color. El servidor lo recalcula desde las respuestas: no confía en el celular.
- **Acta de adopción con firma en pantalla**, que se genera y se sella en el celular **sin conexión**, con opción de enviar el radicado por WhatsApp.
- **Escudo:** consulta de reportes **de la propia fundación** por cédula o celular. El identificador se guarda seudonimizado (HMAC-SHA256 calculado en el servidor); la base no guarda la cédula en texto plano.
- **Seguimiento 3-3-3** (días 3, 15, 30 y 90) después de la adopción.
- **Publicar un animal sin conexión:** hasta 3 fotos recodificadas en el celular (WebP, o JPEG si el navegador no codifica WebP; objetivo de 38 KB cada una) que se guardan en una bandeja y se sincronizan al volver la señal.
- **Revisión de la foto con IA (interfaz nueva, opcional):** el botón "Revisar foto", junto a la portada de Publicar, dice si se ve un perro o un gato ("Se ve un perro (99 %)"), avisa si la imagen es inapropiada (esa foto no puede quedar de portada) y sugiere una descripción editable para copiar. Aparece solo si el despliegue define `VITE_IA_FOTO_URL`; la foto se envía a AWS únicamente cuando se toca el botón y no se guarda. Es una ayuda: si la revisión falla, publicar sigue funcionando. **[PENDIENTE · William]** desplegar la API desde CloudShell y cargar esa variable en Amplify.

## Cómo usamos AWS
| Servicio | Para qué | Estado |
|---|---|---|
| **AWS Amplify Hosting** | Publica la PWA con CDN y HTTPS, y aplica las cabeceras de seguridad (CSP) y la reescritura para la SPA, desde `amplify.yml`, `customHttp.yml` y `infra/amplify/`. | Preparado en el repositorio (`docs/DESPLIEGUE-AWS.md`). **[PENDIENTE · Adriana]** crear la app en la consola, cargar las variables y conectar la rama. |
| **Amazon API Gateway (HTTP API)** | Punto de entrada de la revisión de fotos (`POST /revisar-foto`), con límite de solicitudes contra abuso (2 por segundo, ráfaga de 5) y CORS solo al dominio de Aleya. Sin autorización: la limitan ese tope, el tamaño máximo de 1,5 MB y los permisos mínimos. | Definida en `infra/template.yaml` (`infra/README.md`). **[PENDIENTE · William]** desplegarla desde CloudShell. |
| **AWS Lambda** | Función `revisar-foto` (Node.js 22, arm64): recibe la foto ya comprimida, la analiza y no la guarda ni la escribe en los registros. | Código y pruebas en `infra/`. **[PENDIENTE · William]** desplegarla. |
| **Amazon Rekognition** | Detecta si la foto muestra un perro o un gato (`DetectLabels`) y marca las imágenes inapropiadas (`DetectModerationLabels`); la interfaz impide que una foto inapropiada quede de portada. | Llamado desde la Lambda; entra en funcionamiento al desplegarla. |
| **Amazon Bedrock (Amazon Nova Lite)** | Opcional, se activa con `UsarBedrock`: escribe en español una descripción de la foto (máx. 150 caracteres) que la fundación edita. Apagado por defecto; sin él, la descripción es una plantilla ("Foto de un perro"). | Opcional, se activa con `UsarBedrock` (`infra/README.md`). |
| **Amazon CloudWatch** | Registros y métricas de la función. | **[PENDIENTE AWS-IA]** (depende de la Lambda) |
| **AWS Budgets** | Alerta de costo sobre el gasto de la cuenta. | **[PENDIENTE · Adriana]** (paso 1 de `docs/DEMO-CHECKLIST.md`) |
| **AWS SAM + AWS CloudShell** | Infraestructura como código (`infra/template.yaml`), desplegada desde CloudShell, sin claves de acceso en equipos personales. | Plantilla, código y guía listos en `infra/`. **[PENDIENTE · William]** ejecutar `sam deploy` en CloudShell. |

La base de datos es **Supabase** (Postgres administrado; proyecto `aleya-demo` en *East US (North Virginia)*, **[PENDIENTE · Adriana]** por crear con `docs/DEMO-CHECKLIST.md`), con seguridad por filas (RLS), funciones RPC protegidas e ingreso con código por correo, sin contraseñas. La región de las funciones de AWS es `us-east-2` (Ohio) (`infra/README.md`; la CSP ya la permite).

## Seguridad y privacidad
- Nada personal es legible de forma anónima. El catálogo sale de una función (`get_catalog`) que devuelve solo columnas públicas.
- La cédula y el celular del Escudo se guardan **seudonimizados** (HMAC-SHA256 con un secreto que vive en la base y no sale de ella).
- Límites de tasa en las escrituras sensibles y campo trampa anti-bots (honeypot) en la postulación.
- Ningún secreto en el código. Solo se publica la clave pública (*anon*) de Supabase.
- Los datos de la demo son **100 % ficticios**. Las fotos de "Historias de hogar" son de perros ya adoptados y se publican con autorización escrita de cada familia (Ley 1581), sin EXIF ni GPS.

## Accesibilidad
Objetivo WCAG 2.2 AA: contraste verificado, foco visible, navegación con teclado, lectura en voz alta del test (interfaz nueva), áreas táctiles de 44 px y respeto por "reducir movimiento". Las pantallas de la interfaz nueva se revisan con axe (etiquetas `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` y `wcag22aa`) en pruebas automáticas, junto con comprobaciones de teclado y foco visible en las pantallas principales.

## Calidad
- **491 pruebas unitarias** (Vitest, incluidas las de `infra/`) y **158 comprobaciones de seguridad SQL** (RLS y RPC, sobre PostgreSQL real con PGlite).
- **166 pruebas de extremo a extremo** con Playwright (accesibilidad incluida); 2 se omiten a propósito (capturas solo del proyecto móvil).
- **Peso (JS de arranque, gzip):** la interfaz actual (V1) en el build de demostración pesa 103,92 KB (CSS: 7,46 KB). **El presupuesto de 120 KB del proyecto no se cumple todavía** en el build estricto, que incluye el SDK de Supabase: 162,80 KB con la V1 y 158,40 KB con la interfaz nueva (`VITE_UI_V2=1`). La primera pantalla de la V2 pesa más de 120 KB si se suman sus partes compartidas (≈ 132 KB en el Inicio, medido en S6). Queda registrado para la fase de rendimiento.
- `npm run revisar-todo` (lint, pruebas, SQL, build y verificaciones) debe estar en verde antes de terminar cualquier tarea.

## Cómo correrlo
```bash
npm ci
npm run dev        # abre http://localhost:5173
```
Sin `.env.local`, todo funciona en el navegador en **Modo Demo**, con datos ficticios: haz el test → postúlate → mira tu solicitud en el Semáforo (`/panel`) → apruébala → firma el acta. Para usar una base de datos, copia `.env.example` a `.env.local` y completa las variables.
- **Interfaz nueva (Aleya 2.0):** `VITE_UI_V2=1` (PowerShell: `$env:VITE_UI_V2 = "1"; npm run dev`). Apagada por omisión: sin la variable, es la interfaz actual.
- **Verlo en el celular** dentro de la misma red Wi-Fi: `npm run ver`. Por HTTP de red local el navegador desactiva algunas APIs seguras (como el sello SHA-256 del acta); para probarlo todo usa la URL HTTPS del despliegue.
- **Base de datos de la demo:** `supabase/demo/aplicar-demo.sql` aplica las migraciones 0001 a 0006 y los datos ficticios (pasos en `docs/DEMO-CHECKLIST.md`).
- **Despliegue en AWS Amplify:** `docs/DESPLIEGUE-AWS.md` (variables de entorno, regla de reescritura y verificación).
- **Revisión de fotos con IA:** `infra/README.md` (AWS SAM en CloudShell) y la sección 7 de `docs/DESPLIEGUE-AWS.md`. En local, el botón "Revisar foto" solo aparece con `VITE_UI_V2=1` y `VITE_IA_FOTO_URL` (URL `https` de la API).

| Para… | Ejecuta |
|---|---|
| Revisar todo antes de subir | `npm run revisar-todo` |
| Validar el test después de editarlo (Psicóloga) | `npm run validar:test` |
| Pruebas del motor 5D y psicometría | `npm test` |
| Ataques de seguridad al esquema SQL | `npm run test:sql` |
| Build estricto (necesita `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`) | `npm run build` |
| Prueba de humo del build (Playwright) | `npm run smoke:audit` |
| Verificar un sitio ya desplegado | `npm run verificar:despliegue -- <URL>` |
| Regenerar las fotos de las historias (WebP sin EXIF) | `npm run historias:convertir` · `npm run historias:verificar` |

## Documentación
- Despliegue en AWS Amplify Hosting: [`docs/DESPLIEGUE-AWS.md`](docs/DESPLIEGUE-AWS.md).
- Lista de verificación y datos ficticios de la demo: [`docs/DEMO-CHECKLIST.md`](docs/DEMO-CHECKLIST.md).
- Diagrama vectorial de arquitectura: [`docs/arquitectura-aleya.svg`](docs/arquitectura-aleya.svg).
- Bitácora de versiones del proyecto: [`CHANGELOG.md`](CHANGELOG.md).

## Qué hay en la app
| Pantalla | Ruta | Para quién |
|---|---|---|
| Test de compatibilidad (7 situaciones) | `/test` | Adoptantes y padrinos |
| Catálogo ordenado por afinidad, con puente entre ciudades | `/catalogo` | Después del test |
| Ficha, postulación y tarjeta para estados de WhatsApp | `/mascota/:id` | Después del test |
| Publicar un rescatado (sin señal, fotos < 38 KB) | `/publicar` | Fundaciones |
| Semáforo de solicitudes | `/panel` | Fundaciones y curaduría |
| Acta de adopción con firma táctil y sello SHA-256 | `/contrato` | Fundaciones |
| Seguimiento 3-3-3 (días 3, 15, 30 y 90) | `/seguimiento` | Adoptantes |
| Escudo anti-maltrato (HMAC en servidor, reportes propios) | `/escudo` | Organizaciones verificadas |
| Ingreso con código por correo | `/ingresar` | Equipo |
| Política de datos y borrado local | `/privacidad` | Todos |

## Equipo
| Integrante | Rol |
|---|---|
| **Adriana Castañeda** | Producto, diseño de experiencia y coordinación |
| **William Castañeda** | Ingeniería e infraestructura en AWS |
| **Jhoksana Herrera** | Psicología: diseño y validación del test y del lenguaje hacia las personas |

## Uso de inteligencia artificial
Usamos asistentes de IA (Claude y Gemini) como herramientas de apoyo para diseño, código y pruebas. La idea, las decisiones de producto, la arquitectura, el criterio psicológico y la revisión de cada cambio son del equipo.

## Licencia
**[PENDIENTE · Adriana]** Elegir licencia (MIT u otra). Mientras no haya un archivo `LICENSE`, todos los derechos están reservados.
