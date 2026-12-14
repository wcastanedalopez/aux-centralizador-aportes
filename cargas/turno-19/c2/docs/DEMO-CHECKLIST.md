# Checklist de la demo de Aleya · v3 (13-dic-2026, sesión S3 · actualizado en S4, S5, S6, PREP-AWS y S7)

**Para:** el equipo. **Qué es:** lista operativa de configuración externa (AWS, Supabase remoto, GitHub y verificación) para dejar la demo pública funcionando con datos ficticios.
**Entorno:** un solo proyecto de Supabase, **`aleya-demo`**, y **AWS Amplify Hosting**. No hay producción ni datos reales.
**Tiempo estimado:** ≈ 2 h la primera vez.

> **Novedades de S2:** el paquete trae la migración **0006** (DOM-02: con una bandera de bienestar solo se puede apadrinar), `verificar-demo.sql` ahora termina en **`7/7`**, y el catálogo y las fichas **solo se ven después del test** (también en la V1).
> **Novedades de S3:** nada nuevo que configurar: S3 solo planeó el rediseño (Aleya 2.0) y no cambió la app. Dos cosas para ti:
> - ~~**Aviso en el guion del adoptante (punto 4):**~~ **corregido en S4** (`DECISIONES.md` D-021): la ficha ya no muestra el porcentaje en rojo ni los textos pensados para la fundación. Ya puedes mostrarla en público.
> - ~~**Nueva tarea (sin fecha):** pide la autorización escrita de las familias de Apolo, Siki, Luna y Trueno para usar sus fotos.~~ **Resuelta en PREP-AWS** (`DECISIONES.md` D-063): Adriana confirmó por escrito que las 4 familias autorizan. Guarda el documento firmado **fuera** del repositorio.
>
> **Novedades de PREP-AWS (13-dic-2026):** el despliegue quedó preparado en el repositorio (rama `deploy/amplify`) y hay una guía propia: **`docs/DESPLIEGUE-AWS.md`** (variables de entorno de Amplify, regla de reescritura y verificación). Para ti cambia poco:
> - **Paso 9:** la variable `VITE_UI_V2` ya está documentada. Es **opcional**: con `1` la demo muestra la interfaz nueva (Aleya 2.0); sin ella, la V1. La lista de verificación completa para encenderla (con plan de reversa) llega en D5.
> - **Autorización de las familias: resuelta** (`DECISIONES.md` D-063). Las fotos y las 4 historias de Apolo, Siki, Luna y Trueno ya están en la app: con `VITE_UI_V2=1` el Inicio muestra "Historias de hogar" y el panel del Ingreso lleva la foto de Luna. Con la V1 no se ven.
> - ⚠️ **Tu `.env.local` todavía trae `VITE_UI_V2`** (lo vimos en este equipo, D-068). Bórrala de ese archivo: con ella, `npm run revisar-todo` y `npm run build:demo` compilan la V2 sin que lo pidas.
> - **Revisión antes de publicar:** sin secretos ni datos reales en el árbol ni en el historial.
>
> **Novedades de S6:** nada nuevo que configurar. El flujo de adopción de Aleya 2.0 (Test, Pausa, Catálogo, Ficha, Postulación y Confirmación) ya existe, pero **sigue apagado** en la demo (la V1 es la predeterminada). Mírala solo en tu computador ("Ver la V2 en tu computador"). Ojo: tu archivo local `.env.local` ya **no** debe llevar `VITE_UI_V2=1` (D-053); la V2 se enciende solo con la variable de la terminal.
>
> **Novedades de S5:** nada nuevo que configurar. La zona pública de Aleya 2.0 (Inicio, aviso antiestafa, ingreso, Guía 3-3-3, Privacidad y 404) ya existe, pero **sigue apagada** en la demo: la V1 es la predeterminada. Para mirarla **en tu computador** (nunca en Amplify todavía), ver "Ver la V2 en tu computador" al final del guion.
>
> **Si ya habías corrido el paquete de S1:** vuelve a correr **todo** el paso 4 con el `aplicar-demo.sql` nuevo. Es re-ejecutable: agrega la 0006, deja a Pedro como apadrinamiento y no duplica nada.

> **Reglas de oro**
> - Hazlo **en orden**: presupuesto → Supabase → GitHub → Amplify → verificación.
> - Las claves y la URL de Supabase **nunca** van en un archivo del repositorio, ni en un chat, ni en un correo. Solo en la consola de Amplify y en tu gestor de contraseñas.
> - La clave `service_role` / *secret* **no se usa en ningún lado**.
> - Si un paso falla, **no improvises**. Registra el mensaje exacto en la bitácora y revísalo con ingeniería.

Marca cada casilla cuando el paso cumpla su **"Listo cuando"**.

---

## Parte 1 · Cuentas y base de datos

### ☐ 1. Alerta de presupuesto en AWS (10 min) · PRIMERO
1. Consola de AWS → **Billing and Cost Management** → **Budgets** → **Create budget**.
2. **Customize (advanced)** → **Cost budget**.
3. Nombre `aleya-demo-alertas` · **Monthly** · **Recurring** · **20 USD**.
4. **Excluye los créditos.** En *Budget scope* → *Advanced options* (o *Filters* → *Charge type*), deja **fuera** el tipo de cargo **Credit** (y **Refund**, si aparece).
   - Por qué: con los créditos incluidos, el gasto neto se queda en 0 y la alerta **nunca suena**.
5. Configura dos alertas: **Actual** de **5 USD** y **Actual** de **20 USD**, las dos a tu correo. Opcional: una **Forecasted** de 20 USD.
6. **Create budget** → abre el correo de AWS y **confirma la suscripción**.

**Listo cuando:** el presupuesto aparece en *Budgets* con el filtro de créditos excluido y ya confirmaste el correo.
**Si falla:** si no encuentras la opción de excluir créditos, crea el presupuesto igual, anótalo aquí y avísale al Ingeniero.

### ☐ 2. Proyecto de Supabase `aleya-demo` (15 min)
1. supabase.com → **New project**.
   - Nombre: **`aleya-demo`**.
   - Región: **East US (North Virginia)**.
   - Guarda la contraseña de la base **solo** en tu gestor de contraseñas.
2. **Authentication → Sign In / Providers → Email:** déjalo activo y **desactiva "Allow new users to sign up"**. Nadie se registra solo: las cuentas las creas tú.
3. **Authentication → Emails → Magic Link:** cambia el cuerpo del correo a
   `Tu código de acceso a Aleya es: {{ .Token }}`
   La app pide un código de 6 dígitos, no un enlace.

**Listo cuando:** el proyecto está creado, el registro libre está apagado y la plantilla muestra `{{ .Token }}`.

### ☐ 3. Cuentas de prueba (10 min)
En **Authentication → Users → Add user → Create new user**, crea 3 usuarios con **Auto Confirm User** marcado. Usa alias de tu Gmail para que los códigos lleguen a tu bandeja:

| Rol en la demo | Correo sugerido | Qué puede hacer |
|---|---|---|
| Curaduría (CURADOR) | `tucorreo+curaduria@gmail.com` | Triaje y publicación en Riohacha y Armenia |
| Fundación verificada (ORG_EDITOR) | `tucorreo+fundacion@gmail.com` | Publica y gestiona "[DEMO] Fundación Huellas del Desierto" (Riohacha) |
| Fundación pendiente (ORG_EDITOR) | `tucorreo+pendiente@gmail.com` | Su animal (Chispa) **no** sale en el catálogo hasta verificarla |
| Adoptante | **sin cuenta** | Hace el test y se postula desde una ventana privada con un celular ficticio `399…` |

- El formulario pide una contraseña: pon una larga cualquiera y guárdala en tu gestor. La app no la usa, porque entra con un código por correo.

**Listo cuando:** los 3 usuarios aparecen en la lista como confirmados.
**Si los códigos no llegan** (lo verás en el paso 11):
1. Revisa spam y la pestaña "Promociones".
2. El correo integrado de Supabase envía pocos mensajes por hora y puede limitar a qué direcciones envía. Si no llega ninguno, configura un SMTP propio gratuito sin tarjeta en **Authentication → Emails → SMTP Settings**, por ejemplo Gmail con una *contraseña de aplicación*.
3. Anótalo en la bitácora.

### ☐ 4. Base de datos y datos ficticios en un solo paso (10 min)
1. Abre `supabase/demo/aplicar-demo.sql` en tu PC.
2. Cambia **solo** los 3 correos del bloque **"CUENTAS DE PRUEBA (cámbialas)"**, cerca del inicio, por los del paso 3.
3. Supabase (**aleya-demo**) → **SQL Editor** → **New query** → pega **todo** el archivo → **Run**.
4. Debe salir una fila con:
   - `organizaciones = 3`
   - `animales_en_catalogo = 8`
   - `cuentas_con_rol = 3`
   - `solicitudes = Ana Ficticia → FILTRO_AMARILLO · Laura Ficticia → FILTRO_VERDE · Pedro Ficticio → FILTRO_ROJO`
     (Pedro tiene banderas de bienestar: desde S2 su solicitud es de **apadrinamiento**, y sigue en Rojo)
   - `escudo_compartido = false`
   - Huella de la migración nueva, dentro del archivo: `MIGRACIÓN 0006_solo_apadrinar_bienestar.sql` · `sha256 (LF): 1df220ca72088120a8073635a2aab512026940eb74c4d0384186b6c20f1610ef`.
5. Nueva consulta → pega **todo** `supabase/demo/verificar-demo.sql` → **Run**.
   - Lo correcto es un **error a propósito** que empieza por **`TODO_VERIFICADO · 7/7`**: así se deshace todo y no quedan datos de prueba.
   - Debe incluir `A5_VERIFICADO · 5/5` (la 0006) y `DEMO_VERIFICADO · 6/6`.

**Listo cuando:** viste la fila del punto 4 y el mensaje `TODO_VERIFICADO · 7/7`. Copia ese mensaje, con la fecha, en la bitácora.
**Si falla:**
- `NO_ES_PROYECTO_DEMO`: **detente**. Estás en un proyecto que no es `aleya-demo`.
- `FALTAN_CUENTAS: … <correos>`: esos correos no existen en *Authentication → Users*, o el bloque tiene un error de tecleo. Corrige y vuelve a correr `aplicar-demo.sql`: es re-ejecutable y no duplica nada.
- `TODO_FALLO · …`: registra el mensaje completo para revisión técnica y no sigas con la demo. Si solo falla `A5` (y `ESTRUCTURA` dice que falta `private.triage_welfare_options()`), corriste un `aplicar-demo.sql` viejo: usa el de S2.
- **Alternativa por terminal con psql** (si en el equipo existe la variable `SUPABASE_DEMO_DB_URL`, con la *Session pooler connection string* de aleya-demo):
  ```
  psql "$SUPABASE_DEMO_DB_URL" -v ON_ERROR_STOP=1 -f supabase/demo/aplicar-demo.sql
  psql "$SUPABASE_DEMO_DB_URL" -v ON_ERROR_STOP=1 -f supabase/demo/verificar-demo.sql
  ```
  El segundo sale con código 3 por el error a propósito; lee el mensaje. Las sesiones S1 y S2 **no** lo aplicaron: la variable no existía en este equipo.

### ☐ 5. El esquema `private` no está expuesto (1 min · SEG-12)
Supabase → **Project Settings → API → Exposed schemas**: solo deben aparecer `public` (y `graphql_public`, si está). **Nunca** `private`.
**Listo cuando:** `private` no está en la lista.

### ☐ 6. Copia la URL y la clave pública
**Project Settings → API:**
- copia la **Project URL**;
- copia la clave **anon / publishable** (es pública por diseño; la seguridad vive en la base de datos).

Guárdalas solo para el paso 9.

---

## Parte 2 · Código y hosting

### ☐ 7. Repositorio privado en GitHub y push (10 min)
1. En GitHub → **New repository** → nombre `aleya` → **Private** → sin README ni .gitignore (el proyecto ya los trae).
2. En tu equipo, desde la carpeta raíz del proyecto:
   ```
   git remote add origin https://github.com/<tu-usuario>/aleya.git
   git push -u origin main
   ```
   **La rama de la demo es `main`**: ya contiene A1–A4, A5 (S2) y el paquete de demo.

**Listo cuando:** en GitHub ves la carpeta `supabase/demo/` y el último commit coincide con el de `git log -1` en tu PC.

### ☐ 8. App en **Amplify Hosting** (15 min)
1. Consola de AWS → **AWS Amplify** → crear o desplegar una app → **GitHub** → autoriza → repositorio `aleya` → rama **`main`**.
2. **Comprueba que es Amplify Hosting:** en el menú deben existir **Hosting → Build settings**, **Rewrites and redirects** y **Custom headers**, y Amplify debe detectar `amplify.yml`.
   - Si en cambio te pide un `amplify.jsonc` y no ves esas opciones, es el **"nuevo AWS Amplify"**: **detente**. Ahí no se aplican la CSP ni el caché de `customHttp.yml`.
3. **Build settings:** debe mostrar `amplify.yml`. No lo edites en la consola.

### ☐ 9. Variables de entorno (5 min)
**Hosting → Environment variables → Manage variables**, para la rama `main`:

| Variable | Valor |
|---|---|
| `VITE_SUPABASE_URL` | Project URL de **aleya-demo** (paso 6) |
| `VITE_SUPABASE_ANON_KEY` | Clave **anon / publishable** de aleya-demo (paso 6) |
| `VITE_DATOS_FICTICIOS` | `1` |
| ~~`VITE_MODO_DEMO`~~ | **No la crees**: con las dos primeras, el build falla si existe |
| `VITE_ESCUDO_COMPARTIDO` | **No la crees** (Escudo: solo reportes propios, riesgo aceptado) |
| `VITE_UI_V2` | **Opcional.** `1` enciende la interfaz nueva Aleya 2.0 (hoy: zona pública y flujo de adopción; `/publicar`, `/panel`, `/contrato` y `/escudo` siguen siendo la V1 hasta D4). Sin ella, V1. Solo acepta `1` o `0`; otro valor hace fallar el build. Detalle y reversa en `docs/DESPLIEGUE-AWS.md` |
| `VITE_UI_V2_PREVIEW` | **No la crees** (muestra piezas "Demostración" sin backend) |

**Si el build falla:**
- con `[aleya-entorno] Build de producción con datos del responsable… pendientes`: falta `VITE_DATOS_FICTICIOS=1`;
- con `… sin VITE_SUPABASE_URL`: faltan las variables de Supabase.

Esos errores son **intencionales**. Corrige y vuelve a desplegar.

### ☐ 10. Reescritura de rutas (5 min)
**Hosting → Rewrites and redirects → Manage redirects → editor JSON:**
1. **Borra** la regla por defecto `/<*>` → `/index.html` (404-200).
2. Pega **exactamente** el contenido de `infra/amplify/reescrituras-spa.json`.
3. Guarda.

En **Custom headers** no edites nada: manda `customHttp.yml`.

### ☐ 11. Primer despliegue y URL del sitio en Supabase (10 min)
1. Lanza el build (o espera a que arranque solo). En el registro de **preBuild** debe salir `v22.14.0`.
   - Si `nvm` falla: *Build image settings* → *Live package updates* → **Node.js version = 22.14.0** (el número exacto, no `latest`).
2. Copia la URL final: `https://main.<id>.amplifyapp.com`.
3. Supabase (aleya-demo) → **Authentication → URL Configuration → Site URL** = esa URL.

**Listo cuando:** el build está en verde y la URL abre la app **sin** la franja "Modo demo", porque ya está conectada a aleya-demo. Si encendiste `VITE_UI_V2`, comprueba también las rutas de la V2 con el paso 5 de `docs/DESPLIEGUE-AWS.md`.

---

## Parte 3 · Verificación

### ☐ 12. Verificador automático (5 min)
Desde tu PC, en la carpeta del proyecto:
```
npm run verificar:despliegue -- https://main.<id>.amplifyapp.com
```
**Listo cuando:** termina en `N/N comprobaciones superadas` y la línea **INFO** del proyecto de Supabase dice **aleya-demo**.
**Si falla:** registra las líneas `FAIL` en la bitácora para revisión de ingeniería.

### ☐ 13. Prueba en modo avión (10 min · Chrome en Android)
1. Abre la URL con señal y espera **10 segundos** en Inicio.
2. Con señal, **haz el test** hasta "Ver animales compatibles conmigo" (desde S2 el catálogo y las fichas solo se ven después del test).
3. Cierra la pestaña y activa el **modo avión**.
4. Vuelve a abrir la URL. Prueba **"Soy fundación: publicar"**, **/contrato**, **/escudo** y **una ficha** del catálogo.

**Listo cuando:** ninguna de esas pantallas queda en blanco ni da error (puede pedir ingreso: eso es correcto). Anota el resultado con la fecha en la bitácora.

### ☐ 14. (Opcional) Que la demo no se pause
Supabase pausa un proyecto gratuito tras 7 días sin uso.
1. Si quieres evitarlo, en GitHub → *Settings → Secrets and variables → Actions* agrega:
   - `DEMO_SUPABASE_URL`: la URL de aleya-demo;
   - `DEMO_SUPABASE_ANON_KEY`: la clave anon de aleya-demo.
2. En **Actions → "Supabase keep-alive (anti-pausa)"** → *Run workflow* → debe quedar en verde.

---

## Guion de la demo por rol (≈ 15 min)

Prepara dos ventanas:
- una **normal**, para el equipo;
- una **privada** (incógnito), para el adoptante.

**1 · Adoptante** (ventana privada, sin cuenta)
1. **Catálogo solo tras el test:** toca **Catálogo** en el menú (o abre el enlace de una ficha): la app lleva al test con el aviso **"Primero, conozcámonos"** y no muestra ningún animal.
2. Responde el test. Al terminar, la app vuelve a donde ibas (el catálogo o esa ficha).
3. Elige un animal (por ejemplo **Tinto**, en Armenia) → postúlate:
   - celular ficticio **`399 000 0500`** (el prefijo 399 no existe en Colombia);
   - las casillas de autorización empiezan **desmarcadas**: márcalas tú.
4. **Solo apadrinar (DOM-02):** en otra ventana privada, haz el test eligiendo *"Lo quiero principalmente para que cuide el patio o un lote…"* (o *"No quiero que esté esterilizado…"*). En la ficha solo aparece **"💛 Apadrinar"**, con el texto **"Tu forma de ayudar hoy: apadrinar"**. Sin "rechazado".
   - ✅ **Corregido en S4 (D-021):** la insignia "N% compatible" ya no es roja ni rosa y la ficha solo muestra los mensajes escritos para la persona (por ejemplo *"Las fundaciones entregan animales esterilizados…"*), nunca los de la fundación (*"Rechaza la esterilización…"*). Esos siguen en el panel de la fundación. Ya puedes mostrar esta ficha en público.
   - Si la única dificultad es el permiso de vivienda (*"Vivo en arriendo y aún no le he preguntado al dueño…"*), todo sigue como antes: Adoptar queda bloqueado y **Hogar de paso** sí se puede.

**2 · Fundación verificada** (`tucorreo+fundacion@gmail.com`)
1. **Acceso fundaciones** → correo → código de 6 dígitos.
2. **Publicar** un rescatado con foto (Riohacha) → vuelve al catálogo de la ventana privada (recarga): aparece.
3. Panel de solicitudes: ve las de **sus** animales, por ejemplo **Laura Ficticia → Verde** para Brisa.
4. **Escudo:**
   - registra un reporte ficticio sobre el celular `399 000 0777`;
   - luego verifícalo: **sí** lo ve, porque es un reporte de su propia organización.

**3 · Fundación pendiente** (`tucorreo+pendiente@gmail.com`)
1. Entra y muestra su animal **Chispa**.
2. En la ventana privada, **Chispa no aparece** en el catálogo: la organización aún no está verificada.

**4 · Curaduría** (`tucorreo+curaduria@gmail.com`)
1. **Semáforo** con las 3 solicitudes ficticias: **Laura → Verde**, **Ana → Amarillo**, **Pedro → Rojo** (Pedro es un **apadrinamiento**: con sus respuestas, el servidor no acepta adopción ni hogar de paso). El servidor recalcula el semáforo: no confía en el celular.
2. **Escudo:**
   - verifica el mismo `399 000 0777`: la curaduría **no** ve el reporte de la fundación;
   - **no hay cruce** de reportes entre organizaciones (riesgo aceptado, en revisión legal);
   - la curaduría no puede registrar reportes desde la interfaz (SEG-05, abierto).
3. **/privacidad:** muestra el aviso "Datos del responsable pendientes" (lo llena Adriana en `src/config/responsable.ts`).

**Para ver el catálogo desde la ventana del equipo** (fundación o curaduría), también hay que hacer el test en ese navegador: la guarda es igual para todos.

**Cierre:** recuerda que todo es ficticio (`[DEMO]`, `399…`). Para reiniciar los datos, vuelve a correr `aplicar-demo.sql`: no duplica nada. Lo creado durante la demo se queda.

---

## Ver la V2 en tu computador (S5, S6 y S7 · sin encenderla en la demo)

La bandera **no** se enciende en el código ni en Amplify: solo en la terminal, para esa sesión.

1. En la carpeta del proyecto (PowerShell): `$env:VITE_UI_V2 = "1"; npm run dev`. Abre la dirección que muestra (por lo general `http://localhost:5173`). Sin `.env.local`, entra en Modo Demo.
2. **Qué mirar:**
   - `/`: Inicio nuevo. El aviso "Adoptar en Aleya es gratis." sale **solo la primera vez**; luego, desde "Evita estafas", arriba o en el pie.
   - `/seguimiento`, `/privacidad` y cualquier ruta inexistente (404).
   - `/ingresar`: en Modo Demo dice "Modo demo · Ir al Semáforo", como hoy.
   - **S6 · D3, el flujo de adopción:** `/test` (con "Antes de empezar", las 7 situaciones y "Llegaste a casa."; con una bandera de bienestar, la Pausa "Hoy tu mejor forma de ayudar es otra."), `/catalogo` y `/catalogo?modo=apadrinar` (primero pide el test), `/mascota/<id>` (la Ficha; en celular lleva su barra fija) y, desde la Ficha, la postulación de 3 pasos y la confirmación "<nombre> ya sabe de ti.". Todo en Modo Demo: la solicitud queda en el Semáforo de este navegador y no se envía nada real (WhatsApp se abre en el selector de contactos).
   - En el test: con la pantalla de 1024 px o más, las teclas **1–4** eligen una opción y **Enter** continúa (solo ahí). "Escuchar" no aparece si el navegador no tiene voz.
   - **PREP-AWS:** en `/` ahora ves **"Historias de hogar"** (4 historias reales con foto), la tarjeta "Adoptar" y la guía "La regla 3-3-3" con foto; en `/ingresar`, el panel lleva la foto de Luna.
   - **S7 · D4, la zona del equipo (tema noche):** en Modo Demo entras como curaduría, así que `/panel` ya es la V2:
     - `/panel` (**Hoy** y **Solicitudes**): "Solicitudes nuevas" y "Animales por subir" con cifras reales, el semáforo con sus filtros (Todas · Verde · Amarillo · Rojo · Gestionados), el detalle de cada solicitud ("Por qué este color", WhatsApp, Archivar, Detalle con las barras 5D y el 3-3-3) y "Abrir acta" (que **no** cambia el estado). En celular el detalle se abre en una hoja.
     - `/contrato?solicitud=<id>` (el **acta**): firma con el dedo o el mouse, las 3 autorizaciones desmarcadas, "Firmar y sellar el acta" → "Guardar PDF / imprimir", "Confirmar firma por WhatsApp" y "Enviar radicado al adoptante". Funciona sin conexión; si recargas, "Acta reabierta desde este celular" con la huella verificada.
     - `/escudo`: consulta por celular o cédula y "Registrar un caso comprobado" (3 gravedades). En Modo Demo prueba la cédula `1000000001`. Con `VITE_DATOS_FICTICIOS=1` aparece "Ver ejemplo con reporte".
     - `/publicar`: expediente en 45 segundos con vista previa en vivo; sin conexión (modo avión de DevTools) el botón dice "Guardar y publicar con señal" y el animal queda en "En espera" hasta que vuelva la señal.
     - **"Salir"** (arriba a la derecha en celular, abajo del menú en escritorio) vuelve a la portada. El menú muestra solo lo que le corresponde al rol; una organización **pendiente de verificación** ve un aviso y no tiene Escudo (se prueba con el Supabase real de `aleya-demo` y la cuenta de esa organización, no en Modo Demo).
3. **Opcional, la tarjeta "Persona" de demostración:** `$env:VITE_UI_V2 = "1"; $env:VITE_UI_V2_PREVIEW = "1"; npm run dev`. "Mi proceso" del menú inferior lleva a `/ingresar`. Con PREVIEW, la confirmación de la postulación muestra además, marcados **Demostración**, un código de ejemplo (`ALY-XXXX`), "Copiar", "Ir a Mi proceso" y "Qué pasa ahora" (todavía no hay seguimiento por código en el backend).
4. **Volver a la V1:** cierra la terminal (o `Remove-Item Env:VITE_UI_V2, Env:VITE_UI_V2_PREVIEW`) y vuelve a correr `npm run dev`.
5. **Para ver el aviso otra vez como primera visita:** `/privacidad` → "Borrar todo de este celular".

Listo cuando: ves el Inicio nuevo con la bandera y la V1 de siempre sin ella.

---

## Bitácora
| Fecha | Paso | Resultado / mensaje | Quién |
|---|---|---|---|
| | | | |
