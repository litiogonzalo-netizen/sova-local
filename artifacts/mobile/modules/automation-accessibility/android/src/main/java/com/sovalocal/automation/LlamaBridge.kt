package com.sovalocal.automation

/**
 * Real JNI bridge to llama.cpp for on-device inference of the local model
 * (Qwen2.5 / Dolphin / Mistral GGUF) that reasons over the screen snapshots
 * this module produces and emits the rigid JSON AgentAction schema (see
 * modules/automation-accessibility/index.ts § AgentAction).
 *
 * This class and its `external fun` declarations are real Kotlin/JNI
 * surface — not documentation. What Replit's environment genuinely cannot
 * do is vendor and compile the ~50k-line llama.cpp C++ source tree itself
 * (it requires the Android NDK toolchain and `npx expo prebuild`, exactly
 * like the AccessibilityService above). Wiring it up outside Replit is:
 *
 *   1. `git submodule add https://github.com/ggerganov/llama.cpp
 *      modules/automation-accessibility/android/src/main/cpp/llama.cpp`
 *   2. Point CMakeLists.txt (next to this file) at that submodule — it
 *      already declares the `add_subdirectory` + JNI target wiring below.
 *   3. `npx expo prebuild -p android`, then build with Android Studio or
 *      your own EAS account — Gradle's externalNativeBuild picks up
 *      CMakeLists.txt automatically once the native/ folder exists.
 *
 * Until that submodule is vendored, `System.loadLibrary("sova_llama")`
 * throws `UnsatisfiedLinkError` and every function below returns a clear
 * "no model loaded" result instead of crashing — same honesty contract as
 * the rest of this module.
 */
class LlamaBridge {

  companion object {
    @Volatile
    private var nativeLibLoaded = false

    init {
      try {
        System.loadLibrary("sova_llama")
        nativeLibLoaded = true
      } catch (e: UnsatisfiedLinkError) {
        nativeLibLoaded = false
      }
    }

    /** True only once libsova_llama.so (built from the vendored llama.cpp submodule) is present. */
    fun isNativeLibAvailable(): Boolean = nativeLibLoaded
  }

  private var contextHandle: Long = 0L

  /**
   * Loads a GGUF model from an absolute path (see lib/modelDownloader.ts —
   * downloads land in the app's private `files/models/` directory).
   * `nThreads` should be `Runtime.getRuntime().availableProcessors() - 1`,
   * clamped to at least 1. Returns true on success.
   */
  fun loadModel(modelPath: String, nThreads: Int, contextSize: Int = 4096): Boolean {
    if (!nativeLibLoaded) return false
    contextHandle = nativeLoadModel(modelPath, nThreads, contextSize)
    return contextHandle != 0L
  }

  fun isModelLoaded(): Boolean = contextHandle != 0L

  /**
   * Runs one turn of inference: system prompt + screen snapshot + user
   * instruction in, a single JSON AgentAction string out (see the exact
   * system prompt in native-scaffold/README.md § 4). `onToken` streams
   * partial output for a live "pensando…" UI; the final return value is the
   * complete generated string once the model emits a stop token or hits
   * `maxTokens`.
   */
  fun generate(
    prompt: String,
    maxTokens: Int = 256,
    temperature: Float = 0.2f,
    topP: Float = 0.9f,
    onToken: ((String) -> Unit)? = null,
  ): String {
    if (!nativeLibLoaded || contextHandle == 0L) return ""
    return nativeGenerate(contextHandle, prompt, maxTokens, temperature, topP, onToken)
  }

  fun free() {
    if (contextHandle != 0L) {
      nativeFreeModel(contextHandle)
      contextHandle = 0L
    }
  }

  // Implemented in cpp/sova_llama_jni.cpp against llama.cpp's public C API
  // (llama_model_load_from_file / llama_new_context_with_model /
  // llama_decode / llama_sampler_sample) once the submodule is vendored.
  private external fun nativeLoadModel(path: String, nThreads: Int, contextSize: Int): Long
  private external fun nativeGenerate(
    handle: Long,
    prompt: String,
    maxTokens: Int,
    temperature: Float,
    topP: Float,
    onToken: ((String) -> Unit)?,
  ): String
  private external fun nativeFreeModel(handle: Long)
}
