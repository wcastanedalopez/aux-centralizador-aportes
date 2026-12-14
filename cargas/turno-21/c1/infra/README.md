# infra/ · Revisión de fotos con IA (AWS SAM)

Despliega **una Lambda** (`revisar-foto`) detrás de **una HTTP API** (`POST /revisar-foto`). Región: **us-east-2 (Ohio)**.
La Lambda usa **Amazon Rekognition** (siempre) y **Amazon Bedrock · Nova Lite** (opcional, apagado por defecto).
**La foto nunca se guarda ni se escribe en los registros.** Código: `src/revisar-foto.mjs` (sin dependencias empaquetadas: el SDK de AWS ya viene en el runtime de Node.js 22). Plantilla: `template.yaml`.

> La carpeta `amplify/` es otra cosa: la regla de reescritura de Amplify Hosting (`docs/DESPLIEGUE-AWS.md`, sección 3).

## Qué crea

| Recurso | Detalle |
|---|---|
| Lambda `aleya-ia-revisar-foto` | Node.js 22 · arm64 · 256 MB · 10 s. Sin `ReservedConcurrentExecutions` (las cuentas nuevas solo tienen 10 y el despliegue falla). |
| HTTP API | `POST /revisar-foto` · límite de solicitudes 2 por segundo (ráfaga 5) · CORS solo para `AllowedOrigin` (método POST, cabecera `content-type`) · **sin autorización** (ver "Seguridad"). |
| Permisos (IAM) | `rekognition:DetectLabels` y `rekognition:DetectModerationLabels`; `bedrock:InvokeModel` solo sobre el perfil `us.amazon.nova-lite-v1:0` y el modelo `amazon.nova-lite-v1:0` en us-east-1, us-east-2 y us-west-2. |
| Registros (CloudWatch) | Grupo `/aws/lambda/aleya-ia-revisar-foto`, retención de **7 días**. |
| Salida `ApiUrl` | La URL completa del POST. Es el valor de `VITE_IA_FOTO_URL`. |

Parámetros: `AllowedOrigin` (sin valor por defecto) y `UsarBedrock` (`false` por defecto). Llegan a la Lambda como las variables `ALLOWED_ORIGIN` y `USAR_BEDROCK`.

## Desplegar desde AWS CloudShell (región us-east-2)

Abre **CloudShell** en la consola de AWS con la región **us-east-2 (Ohio)** seleccionada (arriba a la derecha). No hace falta crear claves de acceso: CloudShell usa la sesión de la consola. Se asume que el repositorio ya está clonado en `~/ALEYA` y que CloudShell trae `sam` (si `sam --version` falla, instálalo con la guía oficial de AWS SAM CLI). Para actualizar y desplegar:

```bash
cd ~/ALEYA && git pull
cd infra
sam build
sam deploy --guided
```

Respuestas de `sam deploy --guided`:

| Pregunta | Respuesta |
|---|---|
| Stack Name | `aleya-ia` |
| AWS Region | `us-east-2` |
| Parameter AllowedOrigin | `https://main.dt4an6g4em682.amplifyapp.com` |
| Parameter UsarBedrock | `false` |
| Confirm changes before deploy | `Y` |
| Allow SAM CLI IAM role creation | `Y` |
| Disable rollback | el valor por defecto (Enter) |
| Aviso de que la función no tiene autorización ("… may not have authorization defined, Is this okay?") | `y` |
| Save arguments to configuration file | `Y` |
| SAM configuration file / environment | Enter (valores por defecto: `samconfig.toml`, `default`) |

SAM muestra los cambios y pregunta `Deploy this changeset? [y/N]`: responde `y`.
Al final, en **Outputs**, copia el valor de **`ApiUrl`** (termina en `/revisar-foto`).

### Después del despliegue

1. En **Amplify → Hosting → Environment variables** crea `VITE_IA_FOTO_URL` con el valor de `ApiUrl`.
2. Vuelve a desplegar la rama (**Redeploy this version**): las variables `VITE_*` se incrustan al compilar. Sin la variable, el botón "Revisar foto" no aparece y todo lo demás funciona igual.

## Probar con curl

En CloudShell (o en cualquier terminal con `curl`). Pon la URL de `ApiUrl` y una foto **JPEG o PNG** de menos de 1,5 MB:

```bash
URL="https://XXXXXXXX.execute-api.us-east-2.amazonaws.com/revisar-foto"
echo "{\"imagenBase64\":\"$(base64 -w0 foto.jpg)\"}" > cuerpo.json
curl -s -X POST "$URL" -H "content-type: application/json" --data-binary @cuerpo.json
```

Respuesta esperada (200):

```json
{"inapropiada":false,"especie":"perro","confianza":99,"sugerenciaAlt":"Foto de un perro"}
```

`confianza` va de 0 a 100; en `especie: "otro"` vale 0. Errores: **400** con un `mensaje` en español (falta la foto, pesa más de 1,5 MB, no es JPEG o PNG), **502** si Rekognition falla, **429** si se supera el límite de solicitudes.

Comprobar el CORS (debe devolver `access-control-allow-origin` con el origen de Amplify y nada para otros):

```bash
curl -si -X OPTIONS "$URL" -H "origin: https://main.dt4an6g4em682.amplifyapp.com" \
  -H "access-control-request-method: POST" -H "access-control-request-headers: content-type" | head -n 12
```

Sin el `base64 -w0` de GNU (por ejemplo en macOS), usa `base64 -i foto.jpg | tr -d '\n'`.

## Activar Bedrock después (opcional)

Con Bedrock apagado (`UsarBedrock=false`) la descripción sugerida es una plantilla ("Foto de un perro"). Para que **Nova Lite** escriba una frase en español de máximo 150 caracteres:

```bash
cd ~/ALEYA/infra
sam deploy --parameter-overrides UsarBedrock=true AllowedOrigin=https://main.dt4an6g4em682.amplifyapp.com
```

`--parameter-overrides` en la línea de comandos **reemplaza por completo** los parámetros guardados en `samconfig.toml`, por eso se pasan los dos (`AllowedOrigin` no tiene valor por defecto). Si Bedrock falla (por ejemplo, la cuenta aún no tiene acceso a **Amazon Nova Lite** en la región) o tarda más de 5 s, la Lambda devuelve la plantilla y la revisión sigue funcionando. Para apagarlo: la misma orden con `UsarBedrock=false`.

## Seguridad y costo

- **Sin autorización:** la app no tiene credenciales de AWS en el navegador, así que la API es pública. La limitan el **límite de solicitudes (2/s, ráfaga 5)**, el **tamaño máximo de 1,5 MB**, el permiso mínimo de la Lambda y que **no guarda nada**. El CORS solo impide que *otros sitios web* la usen desde un navegador; no impide llamarla con `curl`.
- **Costo:** la cuenta está en el plan gratuito de AWS (sin tarjeta de cobro activa): el uso se descuenta de los créditos de la cuenta y no genera cobros; API con throttling (2/5), Bedrock apagado por defecto y alerta de AWS Budgets de 10 USD. Ver D-080 en `docs/auditoria/DECISIONES.md`.
- **Privacidad:** la Lambda solo registra el *nombre* de un error, nunca la foto ni el cuerpo de la solicitud.
- **Quitarlo todo:** `sam delete --stack-name aleya-ia --region us-east-2` (en `infra/`).

## Pruebas en este equipo

`npm test` ejecuta `infra/tests/*.test.mjs` (Vitest): la Lambda con clientes de AWS simulados, y una revisión estática de `template.yaml`. **`sam validate` no corre aquí** (no hay AWS SAM CLI instalado): corre en CloudShell, antes de `sam build`:

```bash
cd ~/ALEYA/infra
sam validate --lint
```
