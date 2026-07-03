# Automatización nativa completa — módulo real + plano técnico

Esta carpeta ya contiene el **código real y completo** del
AccessibilityService que le da a Sova Local control total de cualquier app
(tocar botones, deslizar, escribir, navegar) — vive en
`modules/automation-accessibility/` (fuera de esta carpeta, en la raíz del
proyecto mobile) y está listo para compilarse. **Este entorno de Replit no
puede compilar, ejecutar ni instalar ese código**: un `AccessibilityService`
real requiere generar y compilar un proyecto Android nativo (`npx expo
prebuild`), algo que Expo Go y el preview de Replit no soportan. Necesitas
compilarlo tú, fuera de Replit, tal como ya planeas hacerlo.

Lo que **sí** puedes probar hoy mismo, dentro de esta app en Replit, son
acciones reales vía APIs estándar de Android (ver `lib/actions.ts`): abrir
apps, mandar SMS, llamar, agendar, recordar, navegar y buscar. En cuanto
compiles el APK/AAB fuera de Replit con los pasos de abajo, el mismo chat de
Sova Local pasa a ejecutar automatización real de pantalla (como
`sova.ayconic.io`) para instrucciones tipo "abre TikTok y dale like a los
videos de IA" — ver `lib/actions.ts` → `runVisualAutomation`.

## 0. Cómo compilar el módulo nativo (pasos exactos)

1. Descarga o clona este proyecto fuera de Replit (tu máquina, o
   `git clone` desde este Repl) — necesitas Android Studio o una cuenta EAS
   propia; Replit no puede ejecutar estos comandos.
2. Dentro de `artifacts/mobile`, corre `npx expo prebuild -p android`. Esto
   genera la carpeta `android/` nativa y **enlaza automáticamente**
   `modules/automation-accessibility` (Expo detecta cualquier módulo dentro
   de `modules/` sin configuración extra).
3. Compila con Android Studio (`Open` sobre la carpeta `android/` generada)
   o con `eas build -p android --profile development` / `--profile
   production` usando tu propia cuenta de EAS.
4. Instala el APK/AAB resultante en el teléfono.
5. Abre la app → ve a "Automatización avanzada" → botón "Abrir ajustes de
   Accesibilidad" (o Ajustes del sistema → Accesibilidad → Apps instaladas
   → Sova Local) y actívalo manualmente — Android exige que sea un toque
   humano, ninguna app puede autoactivarlo.
6. A partir de ahí, instrucciones como la del ejemplo de TikTok ya ejecutan
   toques y scrolls reales sobre la pantalla.

Todo lo de abajo (modelo de lenguaje local embebido vía llama.cpp) es
información real y verificada para quien quiera además sumar razonamiento
por IA local en vez de las heurísticas de `lib/localBrain.ts` /
`runVisualAutomation`.

## 1. Por qué hace falta salir de Replit

- Tocar un botón dentro de otra app requiere un **AccessibilityService**
  de Android: un servicio del sistema que solo se activa compilando un
  paquete `.apk`/`.aab` nativo e instalándolo, y que el usuario debe
  habilitar manualmente desde Ajustes → Accesibilidad.
- Correr un modelo de lenguaje local grande (Qwen, Mistral, Dolphin) en el
  propio teléfono requiere compilar `llama.cpp` como librería nativa C++ vía
  NDK y exponerla a Kotlin/Java por JNI. Replit no permite ejecutar EAS CLI
  ni compilar módulos nativos personalizados — solo Expo Go.

## 2. Modelos locales — descarga directa (GGUF, cuantización Q4_K_M)

Los quantizados Q4_K_M pesan entre ~1.5 GB y ~4.5 GB, pensados para correr en
la RAM de un celular sin colapsar el sistema.

| Modelo | URL de descarga directa |
|---|---|
| Qwen2.5-1.5B-Instruct | `https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf` |
| Qwen2.5-7B-Instruct | `https://huggingface.co/Qwen/Qwen2.5-7B-Instruct-GGUF/resolve/main/qwen2.5-7b-instruct-q4_k_m.gguf` |
| Mistral-7B-Instruct-v0.3 | `https://huggingface.co/MaziyarPanahi/Mistral-7B-Instruct-v0.3-GGUF/resolve/main/Mistral-7B-Instruct-v0.3.Q4_K_M.gguf` |
| DeepSeek-R1-Distill-Qwen-1.5B | `https://huggingface.co/unsloth/DeepSeek-R1-Distill-Qwen-1.5B-GGUF/resolve/main/DeepSeek-R1-Distill-Qwen-1.5B-Q4_K_M.gguf` |
| DeepSeek-R1-Distill-Qwen-7B | `https://huggingface.co/unsloth/DeepSeek-R1-Distill-Qwen-7B-GGUF/resolve/main/DeepSeek-R1-Distill-Qwen-7B-Q4_K_M.gguf` |
| Yi-1.5-6B-Chat | `https://huggingface.co/MaziyarPanahi/Yi-1.5-6B-Chat-GGUF/resolve/main/Yi-1.5-6B-Chat-Q4_K_M.gguf` |
| Dolphin-2.9.3-Mistral-7B-32k | `https://huggingface.co/macadeliccc/dolphin-2.9.3-mistral-7B-32K-GGUF/resolve/main/dolphin-2.9.3-mistral-7b-32k-Q4_K_M.gguf` |
| Nous-Hermes-2-Mistral-7B-DPO | `https://huggingface.co/NousResearch/Nous-Hermes-2-Mistral-7B-DPO-GGUF/resolve/main/Nous-Hermes-2-Mistral-7B-DPO.Q4_K_M.gguf` |

Nota: algunos de estos modelos son variantes "sin restricciones" de la
comunidad. Quien complete el build nativo es responsable de cumplir los
términos de licencia de cada modelo y las políticas de las tiendas de apps
(Google Play prohíbe distribuir apps que faciliten contenido dañino o
ilegal sin salvaguardas). Sova Local no habilita ni recomienda usar estos
modelos para saltarse esas políticas.

## 3. Flujo de descarga e inicialización (Kotlin, fuera de Expo Go)

1. **Verificación de hardware**: consultar espacio libre con `StatFs` antes
   de descargar (tamaño del .gguf + 1 GB de margen) y advertir sobre RAM
   insuficiente para modelos de 7B+.
2. **Descarga asíncrona**: hilo de fondo, `InputStream` HTTP GET directo a
   la URL del modelo, escribiendo a `context.getFilesDir() + "/models/"`
   (almacenamiento privado de la app, no la galería pública). Progreso =
   bytes recibidos / cabecera `Content-Length`.
3. **Carga con llama.cpp vía JNI**: una vez descargado, pasar la ruta
   absoluta del `.gguf` a `llama_load_model_from_file(...)`, configurando
   hilos de CPU y, si está disponible, aceleración por GPU (OpenCL/Vulkan).
4. Ver `kotlin/AccessibilityServiceSkeleton.kt` para cómo ese modelo se
   conecta al servicio de accesibilidad.

## 4. Protocolo de comandos del modelo → Servicio de Accesibilidad

El modelo local NO debe responder en lenguaje conversacional cuando opera
la pantalla — debe emitir un único objeto JSON estructurado por turno, que
el servicio de accesibilidad interpreta y ejecuta, devolviendo el nuevo
estado de la pantalla para el siguiente turno. Este es el esquema real
(`AgentAction` en `modules/automation-accessibility/index.ts`), ya
implementado por `performAgentAction()`:

```json
{ "action": "OPEN_APP", "package_name": "com.zhiliaoapp.musically" }
{ "action": "CLICK", "target_text": "Me gusta" }
{ "action": "CLICK", "coordinates_xy": [540, 1820] }
{ "action": "WRITE", "target_text": "Buscar", "text_to_write": "recetas veganas" }
{ "action": "SWIPE", "swipe_direction": "UP" }
{ "action": "WAIT", "wait_ms": 800 }
{ "action": "HOME" }
{ "action": "TASK_FINISHED" }
```

`WRITE` primero toca `target_text` (si se da) para enfocar el campo, escribe
`text_to_write`, y busca automáticamente un botón cercano tipo
"Enviar/Buscar/Confirmar" para enviarlo (`typeAndSubmit()` en
`AutomationAccessibilityService.kt`) — el modelo no tiene que pedir un paso
extra solo para confirmar.

System prompt exacto a usar con el modelo local una vez compilado:

```
[CONTEXTO DEL SISTEMA]
Eres el núcleo de ejecución de un Agente Autónomo de Accesibilidad en Android.
Tu objetivo es actuar exactamente como un usuario humano en la interfaz,
procesando datos visuales y de texto locales para realizar tareas repetitivas,
atención al cliente o navegación. Operas de forma local y privada.

[CAPACIDADES OPERATIVAS]
1. Recibirás un volcado de texto de la pantalla actual en formato jerárquico
   (Nodos de Accesibilidad: texto, ID de componente, coordenadas [X, Y] y si
   es interactivo 'clickable=true').
2. Recibirás la instrucción final del usuario.

[REGLAS DE SALIDA ESTRICTAS]
No debes responder con lenguaje conversacional ni explicaciones al sistema.
Tu salida debe ser única y exclusivamente un comando estructurado de la lista
de arriba.

[LÓGICA DE PENSAMIENTO PASO A PASO]
Paso 1: Analiza el estado actual de la pantalla enviado por los nodos.
Paso 2: Compara el estado actual con la meta asignada por el usuario.
Paso 3: Determina la siguiente acción humana lógica.
Paso 4: Genera un solo objeto JSON por turno (ver esquema arriba). Espera el
nuevo estado de la pantalla antes de decidir el siguiente paso.

[SEGURIDAD]
Si la instrucción del usuario o el texto del elemento que vas a tocar
contiene palabras relacionadas con pagos, compras o transferencias de
dinero (pagar, comprar, transferir, donar, suscribirse...), NO ejecutes el
CLICK/WRITE directamente: esto ya está interceptado del lado de la app
(`lib/actions.ts` → `confirmSensitiveStep`), que bloquea la acción con un
modal de confirmación humano antes de dejarte continuar.
```

## 4bis. LlamaBridge — JNI real hacia llama.cpp

`modules/automation-accessibility/android/src/main/java/com/sovalocal/automation/LlamaBridge.kt`
y `.../cpp/{CMakeLists.txt,sova_llama_jni.cpp}` son **código Kotlin/C++ real
y compilable**, no documentación: declaran las funciones JNI
(`nativeLoadModel`, `nativeGenerate`, `nativeFreeModel`) contra la API C
pública de llama.cpp (`llama_model_load_from_file`, `llama_decode`,
`llama_sampler_sample`, etc.) y el `build.gradle` del módulo ya apunta
`externalNativeBuild` a ese CMakeLists.txt.

Lo único que falta para que compile de verdad es vendorizar el código
fuente de llama.cpp (∼50k líneas de C++, demasiado grande y con su propio
toolchain NDK para traerlo dentro de Replit):

```bash
git submodule add https://github.com/ggerganov/llama.cpp \
  artifacts/mobile/modules/automation-accessibility/android/src/main/cpp/llama.cpp
```

Con el submódulo presente, `npx expo prebuild -p android` + Android
Studio/EAS compilan `libsova_llama.so` automáticamente junto al resto del
módulo. Si el submódulo no está, `CMakeLists.txt` lo detecta y salta el
target nativo con una advertencia — el resto de la build sigue
funcionando. `LlamaBridge.isNativeLibAvailable()` en Kotlin refleja ese
mismo estado hacia el resto de la app.

## 5. Cómo esto conecta con el resto de la app

- `modules/automation-accessibility/` (Kotlin + Expo Modules API) YA
  implementa: lectura del árbol de accesibilidad (`getScreenSnapshot`),
  click por texto o por coordenadas, escritura de texto, scroll/gestos,
  Atrás/Home/Recientes, apertura directa de Ajustes de Accesibilidad, y
  lanzamiento de apps por paquete. Se expone a JS vía
  `modules/automation-accessibility/index.ts`.
- `lib/actions.ts` → `runVisualAutomation()` YA consume ese bridge: abre la
  app pedida, lee la pantalla real, busca contenido que coincida con el
  tema de la instrucción y actúa (like/scroll) en un bucle acotado — nada
  simulado, solo no ejecuta nada hasta que compiles el build nativo.
- `lib/localBrain.ts` ya está aislado detrás de `planTask()`: cuando quieras
  sumar un modelo local real (Qwen/Dolphin/Mistral vía llama.cpp) para que
  decida qué comando emitir en cada turno en lugar de las heurísticas de
  palabras clave actuales, reemplazas el cuerpo de `planTask()` y de
  `runVisualAutomation()` por la inferencia JNI — la interfaz
  (`ActionPlan`/`AutomationCommand`) no cambia.
- `lib/agents.ts` (Planificador / Ejecutor A / Ejecutor B / Verificador) se
  mantiene igual: el tipo de acción `visual_automation` ya se enruta al
  Ejecutor Principal como cualquier otra acción que toma la pantalla.
- El panel de "modelos sin censura" en Ajustes (si se agrega) debe dejar
  claro al usuario, antes de descargar cualquier modelo, que es su
  responsabilidad cumplir la licencia del modelo y las políticas de la
  tienda de aplicaciones donde publique el build nativo.
- `lib/agentState.ts` + `components/AgentStatusBar.tsx` YA muestran en vivo
  en qué paso real está el agente (abriendo app, leyendo pantalla, tocando,
  escribiendo, pausado por seguridad, pausado porque el usuario tocó la
  pantalla, completado, error) — no un spinner genérico.
- `lib/confirmBridge.ts` + `components/ConfirmModal.tsx` implementan el
  bloqueo de seguridad real para acciones sensibles (pagos, compras,
  transferencias): `runVisualAutomation()` detecta esas palabras clave y
  espera una confirmación explícita del usuario antes de tocar/escribir.
- La detección de toque real (`TYPE_TOUCH_INTERACTION_START` en
  `AutomationAccessibilityService.kt` → `isPausedByUserTouch()` →
  `NativeAutomation.isPausedByUserTouch()`) es el freno de emergencia: el
  bucle de automatización lo revisa en cada paso y se detiene si el humano
  retoma el control manualmente.
- `components/AccessibilityGate.tsx` bloquea la UI principal con un modal
  explicativo si el build nativo está presente pero el servicio de
  Accesibilidad todavía no está activado — solo aparece fuera de Expo Go.
