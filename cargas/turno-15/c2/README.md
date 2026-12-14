# Aleya · Adopción responsable de perros y gatos

> **No elijas por la foto.** Aleya conecta a cada persona con el animal que encaja con su vida real y ayuda a las fundaciones a decidir mejor, con el objetivo de reducir las devoluciones.

**Demo en línea:** [PENDIENTE · URL DE AMPLIFY] · **Video (≤ 5 min):** [PENDIENTE · URL DE YOUTUBE] · **Ciudades piloto:** Riohacha (La Guajira) y Armenia (Quindío), Colombia

![Arquitectura de Aleya](docs/arquitectura-aleya.png)

*El diagrama muestra la arquitectura objetivo. Hoy existen el navegador (PWA), Supabase y la preparación del despliegue en AWS Amplify Hosting; lo demás de AWS (API Gateway, Lambda, Rekognition, Bedrock, SAM y CloudShell) está **[PENDIENTE AWS-IA]**, como indica la tabla "Cómo usamos AWS". Versión vectorial: [`docs/arquitectura-aleya.svg`](docs/arquitectura-aleya.svg).*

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
- **Publicar un animal sin conexión:** hasta 3 fotos comprimidas en el celular (WebP, menos de 38 KB cada una, sin EXIF) que se guardan en una bandeja y se sincronizan al volver la señal.
- **[PENDIENTE AWS-IA]** Revisión automática de la foto en AWS (que sea un perro o un gato y bloquear imágenes inapropiadas) y texto alternativo sugerido. Todavía no está construida.

## Cómo usamos AWS
| Servicio | Para qué | Estado |
|---|---|---|
| **AWS Amplify Hosting** | Publica la PWA con CDN y HTTPS, y aplica las cabeceras de seguridad (CSP) y la reescritura para la SPA, desde `amplify.yml`, `customHttp.yml` y `infra/amplify/`. | Preparado en el repositorio (`docs/DESPLIEGUE-AWS.md`). **[PENDIENTE · Adriana]** crear la app en la consola, cargar las variables y conectar la rama. |
| **Amazon API Gateway (HTTP API)** | Punto de entrada de la revisión de fotos, con límite de solicitudes contra abuso y CORS solo al dominio de Aleya. | **[PENDIENTE AWS-IA]** (la CSP ya permite `https://*.execute-api.us-east-2.amazonaws.com`) |
| **AWS Lambda** | Función `revisar-foto`: recibe la foto ya comprimida, la analiza y no la guarda. | **[PENDIENTE AWS-IA]** |
| **Amazon Rekognition** | Confirma que la foto muestra un perro o un gato y bloquea imágenes inapropiadas antes de publicar. | **[PENDIENTE AWS-IA]** |
| **Amazon Bedrock (Amazon Nova Lite)** | Sugiere un texto alternativo en español para la foto, que la fundación edita antes de guardar. | **[PENDIENTE AWS-IA]** (dejar la fila solo si queda activo; si no, quitarla) |
| **Amazon CloudWatch** | Registros y métricas de la función. | **[PENDIENTE AWS-IA]** (depende de la Lambda) |
| **AWS Budgets** | Alerta de costo sobre el gasto de la cuenta. | **[PENDIENTE · Adriana]** (paso 1 de `docs/DEMO-CHECKLIST.md`) |
| **AWS SAM + AWS CloudShell** | Infraestructura como código, desplegada desde CloudShell, sin claves de acceso en equipos personales. | **[PENDIENTE AWS-IA]** (hoy `infra/` solo trae la regla de reescritura de Amplify) |

La base de datos es **Supabase** (Postgres administrado; proyecto `aleya-demo` en *East US (North Virginia)*, **[PENDIENTE · Adriana]** por crear con `docs/DEMO-CHECKLIST.md`), con seguridad por filas (RLS), funciones RPC protegidas e ingreso con código por correo, sin contraseñas. La región de las funciones de AWS será `us-east-2` (Ohio) **[PENDIENTE AWS-IA]**.

## Seguridad y privacidad
- Nada personal es legible de forma anónima. El catálogo sale de una función (`get_catalog`) que devuelve solo columnas públicas.
- La cédula y el celular del Escudo se guardan **seudonimizados** (HMAC-SHA256 con un secreto que vive en la base y no sale de ella).
- Límites de tasa en las escrituras sensibles y campo trampa anti-bots (honeypot) en la postulación.
- Ningún secreto en el código. Solo se publica la clave pública (*anon*) de Supabase.
- Los datos de la demo son **100 % ficticios**. Las fotos de "Historias de hogar" son de perros ya adoptados y se publican con autorización escrita de cada familia (Ley 1581), sin EXIF ni GPS.

## Accesibilidad
Objetivo WCAG 2.2 AA: contraste verificado, foco visible, navegación con teclado, lectura en voz alta del test (interfaz nueva), áreas táctiles de 44 px y respeto por "reducir movimiento". Las pantallas de la interfaz nueva se revisan con axe (etiquetas `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` y `wcag22aa`) en pruebas automáticas, junto con comprobaciones de teclado y foco visible en las pantallas principales.

## Calidad
- **343 pruebas unitarias** (Vitest) y **158 comprobaciones de seguridad SQL** (RLS y RPC, sobre PostgreSQL real con PGlite).
- **134 pruebas de extremo a extremo** con Playwright (accesibilidad incluida); 2 se omiten a propósito (capturas solo del proyecto móvil).
- **Peso (JS de arranque, gzip):** la interfaz actual (V1) en el build de demostración pesa 103,92 KB (CSS: 7,46 KB). **El presupuesto de 120 KB del proyecto no se cumple todavía** en el build estricto, que incluye el SDK de Supabase: 162,81 KB con la V1 y 158,32 KB con la interfaz nueva (`VITE_UI_V2=1`). La primera pantalla de la V2 pesa más de 120 KB si se suman sus partes compartidas (≈ 132 KB en el Inicio, medido en S6). Queda registrado para la fase de rendimiento.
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
