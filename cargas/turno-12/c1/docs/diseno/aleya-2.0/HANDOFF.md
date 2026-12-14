# Aleya 2.0 · Handoff de diseño (v3, diseño v4 aprobado)

> Fuente de verdad visual del rediseño. Lienzo, versión 1797159441-872c (13 de diciembre de 2026). **Reemplaza por completo al handoff v2.**
> Las maquetas están en `pantallas/*.dc.html`: son 25 tableros v4, 9 pares públicos (escritorio y celular) y 7 del equipo. Son **referencia**: tienen estilos en línea y datos de ejemplo, no se ejecutan fuera del lienzo y **no se copian como código**. Se leen para sacar medidas, colores, textos y comportamiento. El JavaScript de cada tablero (`class Component extends DCLogic`) describe los estados y la interacción.
> Las fotos que usan las maquetas están en `fotos/`. Antes de usarlas, lee `fotos/LEEME.md`.

Orden de autoridad ante un conflicto:
1. Las reglas de negocio y privacidad del proyecto y la ley colombiana.
2. Este `HANDOFF.md` y `decisiones/ADR-iconos-y-fuentes-v4.md`.
3. Las maquetas `pantallas/*.dc.html`.
4. El criterio de quien implementa, solo si 1–3 no dicen nada, y anotado como "Decisión propia" en el informe.

---

## 0. Qué cambia respecto al handoff v2
- **Cambia todo lo visual:** tokens, fuentes (Bricolage Grotesque + Figtree en lugar de Manrope), íconos (Phosphor en lugar de lucide, ver el ADR), mascota, indicador de lectura ("camino a casa"), historias con fotos reales y tema noche del equipo.
- **No cambian:** las reglas de negocio, los roles, lo que no tiene backend (§10), los cortes de ancho, `ListenButton` y los no negociables (§12).
- Las maquetas v2 (`Inicio`, `Test`, `InicioEscritorio`, etc.) **ya no son referencia**. Si quedaron en `docs/diseno/aleya-2.0/pantallas/`, se borran al copiar este paquete.

---

## 1. Tokens (exactos, no aproximar)

### 1.1 Tema día (zona pública)
| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `tinta` | `#16252A` | Texto principal (nunca `#000`) | 14,9:1 sobre papel |
| `texto-2` | `#4A5759` | Texto de apoyo | 7,1:1 |
| `texto-3` | `#6B7476` | Texto terciario, metadatos | 4,5:1 sobre papel · 4,8:1 sobre blanco |
| `papel` | `#FAF8F5` | Fondo de página (nunca blanco puro como fondo) | — |
| `superficie` | `#F3EFE9` | Bloques neutros, chips, botón deshabilitado | — |
| `linea` | `#E8E2D9` | Separadores y bordes de tarjeta | — |
| `borde-input` | `#E3DCD2` | Borde de inputs (1,5 px) | — |
| `blanco` | `#FFFFFF` | Tarjetas e inputs | — |
| `laguna-900` | `#0A3D44` | Bloques oscuros destacados (fecha de la pausa, "¿Por qué en este orden?") | Texto `#BFD9DB` 8,0:1 · acento `#FFD3C2` |
| `laguna-800` | `#0C5A66` | Íconos sobre `laguna-50` | — |
| `laguna-700` | `#0F6B7A` | Acción principal, progreso, enlaces | Blanco encima 6,2:1 · sobre papel 5,8:1 |
| `laguna-hover` | `#0A4F5A` | Hover del botón principal | — |
| `laguna-100` | `#D6EBEC` | Capa duotono, pista del anillo de afinidad | — |
| `laguna-50` | `#EAF4F4` | Fondos suaves ("Por qué encajan", aviso de cédula) | `laguna-900` encima 10,6:1 |
| `durazno-500` | `#FF9F7F` | Apadrinar, "Escuchar", acento cálido | `tinta` encima 7,9:1. **Nunca texto durazno sobre fondo claro** |
| `durazno-600` | `#F2865F` | Hover del botón durazno | — |
| `durazno-100` | `#FFE3D6` | Fondo de Confirmación, "Escuchar", capa duotono | Texto `#4A3A33` 8,9:1 |
| `durazno-50` | `#FFF1EA` | "A tener en cuenta", burbujas | — |
| `salvia-100` / `salvia-700` | `#E3EEE6` / `#3F6B4F` | "Fundación verificada", salud al día | 5,2:1 |
| `violeta-50` / `-700` / punto | `#F1EDFA` / `#4F3D8F` / `#7B66C9` | "Otra forma de ayudar" (Pausa) | 7,6:1 |
| `ambar-50` / `-700` / capa | `#FFF2D9` / `#7A4B00` / `#FCE0A9` | "Esterilización programada" y avisos suaves | 6,7:1 |
| `error` | `#B3261E` | Solo error de campo (borde 2 px y mensaje con ícono) | 6,5:1 sobre blanco |
| `error-fondo` | `#FFF7F6` | Fondo del input con error | — |

- **Vidrio** (encabezados, barras fijas, riel): `background: rgba(255,255,255,0.8); backdrop-filter: blur(20px) saturate(170%)`.
- **Sombras:** `sombra-1 = 0 1px 2px rgba(22,37,42,.05), 0 8px 24px -12px rgba(22,37,42,.18)` · `sombra-2 = 0 1px 2px rgba(22,37,42,.05), 0 30px 70px -30px rgba(10,61,68,.45)`.
- **Foco:** `outline: 2px solid laguna-700; outline-offset: 3px`, con el radio del control.

### 1.2 Tema noche (fundación, curaduría y administración)
| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `noche` | `#0E1A1D` | Fondo | — |
| `noche-1` | `#14242A` | Tarjetas y paneles | — |
| `noche-2` | `#1B2F35` | Inputs, bloques internos, hover de fila | — |
| `noche-linea` | `#24393F` | Bordes (1 px por dentro) y separadores | — |
| `noche-texto` | `#EEF5F4` | Texto principal | 16:1 |
| `noche-texto-2` | `#A3B9BA` | Apoyo y etiquetas | 7,8:1 sobre `noche-1` |
| `noche-texto-3` | `#7F9799` | Metadatos | 5,2:1 |
| `laguna-clara` | `#7CC7CE` | Enlaces, progreso, interruptor encendido, firma activa | 8,3:1 |
| `noche-seleccion` | `#1F363D` + borde `#2F4A51` | Fila seleccionada | — |
| `noche-capa` | `rgba(255,255,255,0.10)` | Capa duotono de los íconos | — |
| `noche-control` | `#4A6168` (borde) · `#33494F` (interruptor apagado) | Casillas y radios sin marcar | — |
| Botón principal | Fondo `durazno-500`, texto `tinta`, hover `#FFB397` | — | 7,9:1 |

El Ingreso en modo Equipo (`IngresoV4` e `IngresoMovilV4`) usa tonos cercanos de una versión anterior (`#16272B`, `#23393E`, `#9DB5B6`). Al implementarlo, **usa los tokens de esta tabla**.

### 1.3 Semáforo (solo en la zona del equipo, tema noche)
| Estado | Fondo | Texto y punto |
|---|---|---|
| Verde | `rgba(120,200,150,0.14)` | `#93D9AE` |
| Amarillo | `rgba(242,190,90,0.14)` | `#F2C873` |
| Rojo | `rgba(255,140,120,0.14)` | `#FFA595` |

El texto siempre va con punto o ícono. **Al adoptante nunca se le muestra "Rojo" ni "rechazado"**: ve "Otra forma de ayudar", en violeta.

---

## 2. Tipografía
- **Bricolage Grotesque** 600 y 700, con `font-optical-sizing: auto`: títulos `h1`–`h3`, cifras grandes, nombres de animales, logotipo.
- **Figtree** 400, 500, 600 y 700: todo el texto, botones y etiquetas.
- **IBM Plex Mono** 500 y 600: códigos (ALY-4F7K, OTP, N.º de acta, cédula en el acta).
- `text-wrap: balance` en títulos y `text-wrap: pretty` en párrafos. Contadores con `font-variant-numeric: tabular-nums`.
- Carga y límites: ver el ADR.

| Rol | Escritorio | Celular |
|---|---|---|
| Display (hero del Inicio, Confirmación, fin del test) | 82–84 px / 0,95–0,96 / −3,4 px | 46–50 px / 0,95–0,98 / −1,8 a −2 px |
| Título de pantalla | 44 px (formularios, equipo) · 56 (Ficha, Test) · 64 (Catálogo) · 68 (Pausa) / 0,95–1,02 / −1,6 a −2,8 px | 32–44 px / 1–1,02 / −1,2 a −1,8 px |
| Título de sección | 56 px / 1 / −2,2 px (Inicio) · equipo 18–22 px | 24–26 px / 1,05 / −0,6 a −0,8 px |
| Título de tarjeta | 18–24 px, 700 | 17–22 px |
| Texto de entrada (lead) | 19–21 px / 1,55 | 16–17 px / 1,55 |
| Texto | 16–17 px / 1,5–1,65 | 15–16 px |
| Apoyo | 14–15 px | 13–14 px |
| Etiqueta / chip | 12–13 px, 600 | 12–13 px, 600 |

---

## 3. Íconos
Phosphor, según el ADR. La lista completa con su componente está en `assets/iconos-usados.md`.
- **Duotone con tinte** para conceptos (hogar, salud, apadrinar, fundación verificada…). La capa secundaria lleva el acento que indique la maqueta (`laguna-100`, `durazno-100`, `salvia-100` o `noche-capa`).
- **Regular** para controles (flechas, cerrar, editar, info, candado, copiar).
- Tamaños: 14–16 px dentro de chips · 18–22 px en filas y botones · 24–28 px en mosaicos (`tile`: cuadro de 34–56 px, radio 11–18 px).
- Nunca emojis como íconos.

---

## 4. Forma, espaciado y profundidad
- **Botones:** alto 56–58 px el principal (celular y escritorio) y 44–52 px los secundarios. Radio 18 px en tema día y 14–16 px en tema noche. **Nada de píldoras en botones**: la forma de píldora solo se usa en chips de estado y en la etiqueta "Historia real".
- **Inputs:** alto 56–58 px, radio 16 px, borde 1,5 px `borde-input` por dentro. Error: borde 2 px `error`, fondo `error-fondo` y mensaje con ícono debajo, unido con `aria-describedby`.
- **Opciones** (test, postulación, motivos): tarjeta de 64–76 px de alto mínimo, radio 18 px. Seleccionada: fondo `laguna-700` con texto blanco y marcador durazno.
- **Tarjetas:** radio 22–28 px y borde 1 px `linea`. Hover en escritorio: sube 4 px y la sombra crece. Bloques destacados: radio 32–36 px.
- **Área táctil:** mínimo 44 px, también en "Escuchar", el cierre de diálogos y los chips de filtro.
- **Contenedores:** celular de 390 px de diseño con márgenes de 20 px (se verifica también a 375). Escritorio con un máximo de 1240 px y 48 px de margen. Texto de lectura de 680 px como máximo.
- **Cortes:** celular < 768 px · tableta 768–1023 px (diseño de celular más ancho) · escritorio ≥ 1024 px · riel de lectura ≥ 1280 px. Desde 1024 px, `TopBar` reemplaza al menú inferior.

---

## 5. Movimiento
| Uso | Duración | Curva |
|---|---|---|
| Toque (el botón baja a escala 0,98) | 180 ms | `cubic-bezier(.2,0,0,1)` |
| Hover de tarjeta (sube 4 px) | 250 ms | `cubic-bezier(.2,0,0,1)` |
| Entrada de contenido (sube 14 px y aparece) | 700 ms, escalonado 50/140/240/340/440/600 ms | `cubic-bezier(.2,.8,.2,1)` |
| Cambio de paso (test, postulación, ingreso) | 450 ms, entra desde 24 px a la derecha | `cubic-bezier(.2,.8,.2,1)` |
| Hoja inferior (celular) | 500 ms, desde abajo | `cubic-bezier(.2,.8,.2,1)` |
| Perrito que avanza en el test | 550 ms | `cubic-bezier(.3,1.4,.5,1)` (rebote) |
| Historias | 6 s por historia, fundido de 700 ms, Ken Burns a escala 1,04 en 6,5 s | lineal |
| Firma que se dibuja | 1 s | `cubic-bezier(.4,0,.2,1)` |
| Carga | esqueletos de `superficie` con pulso de 1,2 s | nunca ruedas giratorias |

Con `prefers-reduced-motion: reduce` se quita toda animación y transición. Las historias quedan en pausa y sin Ken Burns, y el perrito no trota ni salta.

---

## 6. Marca y mascota (archivos en `assets/`)
| Archivo | Qué es | Reglas |
|---|---|---|
| `logo.svg` | Cuadro `laguna-700` de radio 14/48, techo en trazo durazno y corazón blanco. Palabra "aleya" en minúsculas, Bricolage 700 | En el tema noche, el mismo logo |
| `perrito.svg` | Perrito criollo propio de cuerpo entero (240 × 260): caramelo `#D9925A`, sombra `#C47A43`, claro `#F6E4CF`, orejas `#8E5631`, collar laguna y placa de corazón durazno | Cola (`.tail`) que se mueve y ojos (`.eye`) que parpadean |
| `perrito-ficha.svg` | Cabeza del perrito con partes animables | Clases `.ear-l`, `.ear-r`, `.tongue`, `.eyesN`, `.eyesH` |
| `casa-familia.svg` | Destino: casa laguna con puerta durazno y persona con los brazos abiertos | Clase `.door`, que brilla al llegar |
| `huella.svg` | Huella del camino | Laguna, rotada 180° |
| `mascota.css` | Animaciones: `wag`, `blink`, `trot`, `hop`, `heartUp`, `glow`, orejas, lengua (`pant`), `wiggle` y estados | Respeta el movimiento reducido |

Estados de la ficha del perrito: **quieto** · **en movimiento** (`.moving`: orejas y lengua) · **curioso** (`.curious`: inclinación de −16°, en el test antes de elegir) · **feliz** (`.happy`: ojos felices y lengua afuera, al elegir o al llegar) · **ánimo** (`.cheer`: meneo único, al pasar una sección) · **salto** (`.st-hop`, al llegar).
La mascota no se reemplaza por emojis, fotos de banco ni ilustraciones generadas, y sus colores no cambian.

---

## 7. Componentes (en `src/ui/v2/`)
Se mantienen los del handoff v2 (`Button`, `Field`, `ChoiceList`, `Card`, `Chip`, `BottomSheet`/`Dialog`, `ListenButton`, `SuccessScreen`, `Skeleton`, `BottomNav`, `TopBar`, `PublicShell`, `TeamShell`) **con los tokens v4**. `IconBubble` se reemplaza por `Icono` (ver el ADR). Componentes nuevos o rehechos:

- **`CaminoACasa`**, el indicador de lectura (reemplaza a `ScrollTrail`). Maqueta: `InicioV4`, `FichaV4` e `InicioMovilV4`.
  - **Riel** (≥ 1280 px): cápsula de vidrio de 60 × 400 px, fija a 24 px del borde derecho y centrada en alto, radio 30. Lleva un sendero punteado vertical (2 px, `#D4CCBF`) y 13 huellas laguna de 13 px que **aparecen detrás del perrito** a medida que avanza (escala de 0,4 a 1). Arriba va la ficha blanca del perrito (40 px, con `perrito-ficha` de 34 px) y al final la casa (42 px).
  - **Puntos de sección:** botones de 24 px con un punto de 8 px, dentro de un `nav` "Secciones de esta página". Al pasar el mouse o enfocar, el chip muestra el nombre de la sección. El clic lleva a la sección.
  - **Chip** (fondo `tinta`, texto blanco, a la izquierda del riel), solo mientras hay movimiento: "Faltan N min" · "¡Una sección más!" (900 ms al pasar un punto) · "¡Ya casi llegamos!" (> 80 %) · "¡Llegó a casa! Gracias por leer" (≥ 99,5 %).
  - **Llegada:** el perrito salta una vez, la puerta brilla y aparece un corazón encima del perrito. El trote, las orejas y la lengua solo se mueven mientras hay scroll y se detienen 900 ms después.
  - **< 1280 px y celular:** franja de huellas de 36 px bajo el encabezado, con el perrito y la casa en pequeño. Sin chip ni puntos.
  - Solo en páginas de más de dos pantallas de alto (inicio, guía, ficha y política de datos). Nunca en el test ni en formularios.
  - Accesibilidad: `role="progressbar"` con `aria-valuenow` y `aria-valuetext`. El perrito, las huellas y la casa llevan `aria-hidden`.
- **`ProgresoTest`:** pista de huellas que se encienden, el perrito avanzando hasta la casa y el contador "N/7" (`TestV4` y `TestMovilV4`). Texto accesible: "Situación N de 7".
- **`HistoriasDeHogar`:** carrusel tipo *stories* (`InicioV4` e `InicioMovilV4`). Tiene 4 segmentos que se llenan en 6 s y avanzan con `animationend`, pausa al pasar el mouse y botón de pausa/reproducir, y zonas de toque del 30 % a cada lado para ir atrás o adelante. Encima de cada foto: etiqueta "Historia real", título y "Adoptado/a · compartida por su familia". Usa `aria-roledescription="carrusel"`. **El contenido sale de `src/data/historias.ts`** (foto, `alt`, encuadre `object-position`, título y subtítulo), nunca del componente. Si no hay historias autorizadas, la sección no se muestra.
- **`AnilloAfinidad`:** anillo SVG (trazo 3–5 px, `laguna-700` sobre `laguna-100`) con la cifra en Bricolage y un "%" pequeño, con `aria-label` "N % de afinidad".
- **Equipo:** `TeamShell` v4. En escritorio, menú lateral de 256 px con la tarjeta de la organización y su sello, ítems de 44 px, indicador durazno a la izquierda y contador durazno, y una barra superior con `EstadoConexion` y la acción principal. En celular, menú inferior de 5 con "Publicar" al centro en durazno.
  - `ListaSemaforo` + `DetalleSolicitud` en patrón maestro–detalle.
  - `EstadoConexion`: "En línea · todo guardado" o "Sin conexión", en ámbar.
  - `Interruptor` (`role="switch"`).
  - `FirmaPad` reutiliza la captura de firma de la V1. Si la V1 no tiene captura de firma, se anota como pendiente y no se inventa.

---

## 8. Fotos
1. **Solo fotos reales y autorizadas.** Los animales del catálogo usan las fotos que sube su fundación. Las historias usan fotos de familias adoptantes **con autorización escrita** (Ley 1581).
2. Una foto de banco solo puede ir con la etiqueta visible **"Foto ilustrativa"**. Nunca como historia ni como animal disponible.
3. Los animales ya adoptados (Apolo, Siki, Luna y Trueno) **nunca** aparecen en el catálogo.
4. Al subir: compresión en el navegador a **WebP en 3 anchos (480, 960 y 1600 px), calidad 0,8, sin metadatos EXIF** (incluida la ubicación GPS), antes de Supabase Storage. Se guarda el encuadre (`object-position`) de cada foto. Sin conexión, las fotos quedan en cola ("En espera") y se suben solas.
5. `alt` descriptivo obligatorio: qué animal es, cómo es y qué hace. Ejemplos en las maquetas.
6. En las maquetas, los recuadros con el texto "Foto real de …" (`data-picture-slot`) marcan dónde va una foto real. No son parte del diseño.

---

## 9. Pantallas (maqueta → ruta)
| Escritorio | Celular | Ruta V2 | Quién la ve | Notas obligatorias |
|---|---|---|---|---|
| `InicioV4` | `InicioMovilV4` | `/` | Público | Un solo botón principal: "Hacer el test". Sin animales del catálogo visibles. `HistoriasDeHogar`, guía con fotos, `CaminoACasa`. Catálogo con candado hasta el test |
| `AvisoV4` | `AvisoMovilV4` | Diálogo u hoja sobre la primera pantalla | Todos, solo en la primera visita | Se puede reabrir desde "Evita estafas" en el pie |
| `IngresoV4` | `IngresoMovilV4` | `/ingresar` | Todos | "Persona" o "Equipo" **no da permisos**: el rol sale de la membresía. Equipo pasa a tema noche. OTP de 6 dígitos existente |
| `TestV4` | `TestMovilV4` | `/test` | Público | Preguntas exactas de `src/data/psychometric-test.json`. Una situación por pantalla. Desde 1024 px, opciones 2 × 2 con atajos 1–4 y Enter (solo dentro del test). "Elige una opción" mientras no haya selección. Final: "Llegaste a casa." |
| `CatalogoV4` | `CatalogoMovilV4` | `/catalogo` | Público **con el test completo** | Orden por afinidad, con "¿Por qué en este orden?". Solo animales de la ciudad elegida. Sin test, la guarda lleva al test |
| `FichaV4` | `FichaMovilV4` | `/mascota/:id` | Público con el test completo | "Por qué encajan", rasgos, "A tener en cuenta", historia, salud, apadrinar y fundación. Botones fijos abajo en celular. Con bandera de bienestar: solo "Apadrinar" |
| `PostulacionV4` | `PostulacionMovilV4` | `/postular/:petId` | Con el test completo | 3 pasos. Casillas **desmarcadas**. El botón dice cuántas faltan. Cédula: ver §10 |
| `ConfirmacionV4` | `ConfirmacionMovilV4` | Tras enviar | Postulante | Código en Plex Mono con botón para copiar. "Qué pasa ahora" en 3 pasos |
| `PausaV4` | `PausaMovilV4` | Resultado con bandera de bloqueo | Persona | Violeta "Otra forma de ayudar". La fecha y "Ya tengo el permiso" dependen de §10 |
| `FundacionV4` | `FundacionMovilV4` | `/fundacion` | Editor de la fundación (hoy) | Semáforo con filtros y detalle "Por qué este color". "Abrir acta" **no cambia el estado**. Organización pendiente: aviso y sin Escudo |
| `ActaV4` | `ActaMovilV4` | `/contrato` (ruta actual) | Editor de la fundación | Funciona sin conexión. Compromisos desmarcados. Firma de las dos partes. "Generar PDF" se activa con todo completo. PDF 90 días en el dispositivo |
| `EscudoV4` | — (en celular, desde "Escudo" en Hoy) | `/escudo` | Fundación **verificada** | Textos según el alcance real (`PROPIO` o `COMPARTIDO`). "Ver ejemplo con reporte" **solo existe en la demo** (`VITE_DATOS_FICTICIOS=1`) |
| `PublicarV4` | `PublicarMovilV4` | `/publicar` | Editor de la fundación | Vista previa que se actualiza en vivo. Sin conexión: fotos y datos en cola, "Guardar y publicar con señal" |

Siguen bloqueadas, sin maqueta v4: **Hogar, Mi proceso, Padrino y Curaduría/Admin** (§10). Cuando tengan backend, se diseñan al nivel v4 antes de implementarlas.

Textos: copiar **literalmente** los de las maquetas (español de Colombia). Los nombres, montos, fechas, códigos y números de cédula o celular de las maquetas son ejemplos ficticios: se reemplazan por datos reales. `[NOMBRE DE LA FUNDACIÓN]` viene de la organización.

---

## 10. Lo que el diseño muestra y AÚN NO tiene backend (no inventar)
- Cuenta de persona, "Mi proceso" con sesión, tareas con estado y pausa de 30 días con fecha y levantamiento por la fundación.
- Cédula en la postulación, protegida con HMAC en el servidor ("protegida" o "seudonimizada", nunca "cifrada"). Solo se agrega si el backend ya la recibe. Hoy la cédula va en el acta.
- Necesidades con meta, aportes, "Evidencia para padrinos" y bitácora de impacto.
- Roles Voluntariado, Coordinación, Curaduría por ciudad y Admin (fases P1/P2). La variante "Coordinación" de `FundacionMovilV4` corresponde a lo que hoy ve el editor de la fundación. La variante "Voluntariado" **no se implementa** hasta P2.
- Las fotos de las tareas 3-3-3 van por WhatsApp y **no se suben al servidor** (política A4). La interfaz solo muestra lo que la fundación marca.

En las fases de interfaz **no se crean tablas, RPC ni lógica falsa**. Si una pantalla depende de algo de esta lista, se implementa la parte que existe y el resto se omite o va detrás de `VITE_UI_V2_PREVIEW`, con datos marcados como demostración. Se anota en el informe.

**Textos del Escudo** (vienen de la fase A4, no se cambian sin revisión legal): "Ves solo los reportes de tu fundación." · "Compartir reportes entre fundaciones está apagado mientras se valida su base legal." · límite de 20 consultas por hora · huella del reporte por 5 años y bitácora por 365 días · "La persona no ve el motivo. Cómo informarle está en revisión legal." Si el código real dice algo distinto, gana el código y se reporta la diferencia.

---

## 11. Roles en la interfaz
- La interfaz **oculta**; la base de datos **impide**. Ninguna ruta interna va sin su guarda de membresía.
- Desde la zona pública no hay enlaces a herramientas internas, salvo "¿Eres de una fundación?" en el pie, que lleva a `/ingresar`.
- Con los roles de hoy: el editor de una organización verificada ve la zona completa. El de una organización pendiente ve el aviso de verificación y **no** ve el Escudo. Curaduría y Admin siguen en su ruta actual.
- Cada rol se prueba visitando las rutas de las otras zonas: debe ver acceso denegado **sin** que la API devuelva datos protegidos.

## 12. No negociable (además de CLAUDE.md)
- El catálogo **solo** se muestra con el test completo.
- Web primero: cada pantalla se verifica a **1366 × 768** contra su tablero de escritorio y a **390 × 844 y 375 × 812** contra el de celular.
- Botones sin forma de píldora y área táctil mínima de 44 px.
- Nunca "rechazado" ni rojo hacia el adoptante. Consentimientos desmarcados.
- Arranque < 120 KB gzip, con las zonas en carga diferida. Límites de peso del ADR.
- WCAG 2.2 AA: contraste (ver §1), foco visible, teclado, `label` en todos los campos y un `h1` por pantalla.
- Sin servicios de pago y sin SSR.
- No se tocan: `supabase/migrations/*`, RLS, RPC, `src/lib/matching-engine.ts`, `src/lib/psychometrics.ts`, `src/data/psychometric-test.json` (zona de la psicóloga) ni la lógica del Service Worker. Solo se registran las fuentes en el precache.
