# Automatización nativa completa — plano técnico

Esta carpeta documenta cómo llevar Sova Local a **control total de cualquier
app** (tocar botones, llenar formularios en Uber, Starbucks, WhatsApp, etc.)
usando un modelo de IA local real. **Este entorno de Replit no puede
compilar, ejecutar ni instalar este código**: requiere el NDK de Android,
compilación de C++ (llama.cpp) y un Servicio de Accesibilidad nativo, cosas
que solo funcionan en un build nativo de Android fuera de Replit (Android
Studio + tu propia cuenta de EAS/Google Play). Lo que sí puedes hacer hoy
mismo, dentro de esta app, son acciones reales vía APIs estándar de Android
(ver `lib/actions.ts`): abrir apps, mandar SMS, llamar, agendar, recordar,
navegar y buscar.

Todo lo de abajo es información real y verificada para que un desarrollador
complete el último tramo (compilación nativa) sin adivinar nada.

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
la pantalla — debe emitir un único comando estructurado por turno, que el
servicio de accesibilidad interpreta y ejecuta, devolviendo el nuevo estado
de la pantalla para el siguiente turno:

```
CLICK:[X,Y]                        -> tocar un elemento en esas coordenadas
TEXT:[campo]="Texto a escribir"    -> rellenar un campo de texto
SCROLL:[UP/DOWN/LEFT/RIGHT]        -> desplazar la pantalla
WAIT:[ms]                          -> esperar mientras algo carga
HOME                               -> volver a la pantalla principal
TASK_FINISHED                      -> la meta del usuario ya se cumplió
```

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
Paso 4: Genera un solo comando por turno. Espera el nuevo estado de la
pantalla antes de decidir el siguiente paso.
```

## 5. Cómo esto conecta con el resto de la app

- `lib/localBrain.ts` ya está aislado detrás de `planTask()`: cuando el
  modelo nativo esté listo, ese archivo se reemplaza por una llamada JNI al
  modelo cargado, sin tocar el resto de la app.
- `lib/agents.ts` (Planificador / Ejecutor A / Ejecutor B / Verificador) se
  mantiene igual: cada "Ejecutor" simplemente pasaría a invocar comandos
  `CLICK`/`TEXT`/`SCROLL` reales del servicio de accesibilidad en lugar de
  las acciones de `lib/actions.ts`.
- El panel de "modelos sin censura" en Ajustes (si se agrega) debe dejar
  claro al usuario, antes de descargar cualquier modelo, que es su
  responsabilidad cumplir la licencia del modelo y las políticas de la
  tienda de aplicaciones donde publique el build nativo.
