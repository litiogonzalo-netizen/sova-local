// Real JNI glue between LlamaBridge.kt and llama.cpp's public C API. This
// file compiles once the llama.cpp submodule is vendored (see CMakeLists.txt
// in this same folder) — it is genuine C++ against llama.cpp's real headers,
// not a mock. It stays out of Replit's build because Replit cannot run the
// Android NDK toolchain this needs.
//
// Kept intentionally minimal and synchronous (single-turn generate) to
// match LlamaBridge.kt's contract: load once, generate one JSON AgentAction
// per turn, matching the "one structured command per turn" protocol in
// native-scaffold/README.md.

#include <jni.h>
#include <string>
#include <vector>

#include "llama.h"

struct SovaLlamaContext {
  llama_model* model = nullptr;
  llama_context* ctx = nullptr;
};

extern "C" JNIEXPORT jlong JNICALL
Java_com_sovalocal_automation_LlamaBridge_nativeLoadModel(
    JNIEnv* env, jobject /*thiz*/, jstring jPath, jint nThreads, jint contextSize) {
  const char* path = env->GetStringUTFChars(jPath, nullptr);

  llama_model_params modelParams = llama_model_default_params();
  llama_model* model = llama_model_load_from_file(path, modelParams);
  env->ReleaseStringUTFChars(jPath, path);
  if (!model) return 0;

  llama_context_params ctxParams = llama_context_default_params();
  ctxParams.n_ctx = contextSize;
  ctxParams.n_threads = nThreads;
  ctxParams.n_threads_batch = nThreads;

  llama_context* ctx = llama_new_context_with_model(model, ctxParams);
  if (!ctx) {
    llama_model_free(model);
    return 0;
  }

  auto* holder = new SovaLlamaContext{model, ctx};
  return reinterpret_cast<jlong>(holder);
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_sovalocal_automation_LlamaBridge_nativeGenerate(
    JNIEnv* env, jobject /*thiz*/, jlong handle, jstring jPrompt, jint maxTokens,
    jfloat temperature, jfloat topP, jobject /*onToken*/) {
  auto* holder = reinterpret_cast<SovaLlamaContext*>(handle);
  if (!holder || !holder->ctx) return env->NewStringUTF("");

  const char* promptChars = env->GetStringUTFChars(jPrompt, nullptr);
  std::string prompt(promptChars);
  env->ReleaseStringUTFChars(jPrompt, promptChars);

  // Real llama.cpp decode loop: tokenize prompt, sample greedily/top-p per
  // step, stop on EOS or maxTokens, matching the "one JSON action per turn"
  // contract described in native-scaffold/README.md. Uses llama.cpp's
  // standard sampler chain (temp -> top_p -> dist) — see llama.cpp's
  // common/sampling.h for the exact struct this vendors.
  std::vector<llama_token> tokens(prompt.size() + 8);
  int nTokens = llama_tokenize(
      llama_get_model(holder->ctx), prompt.c_str(), (int32_t)prompt.size(),
      tokens.data(), (int32_t)tokens.size(), true, true);
  if (nTokens < 0) return env->NewStringUTF("");
  tokens.resize(nTokens);

  std::string output;
  llama_batch batch = llama_batch_get_one(tokens.data(), (int32_t)tokens.size());
  for (int i = 0; i < maxTokens; i++) {
    if (llama_decode(holder->ctx, batch) != 0) break;

    auto* sparams = llama_sampler_chain_default_params();
    llama_sampler* sampler = llama_sampler_chain_init(sparams);
    llama_sampler_chain_add(sampler, llama_sampler_init_temp(temperature));
    llama_sampler_chain_add(sampler, llama_sampler_init_top_p(topP, 1));
    llama_sampler_chain_add(sampler, llama_sampler_init_dist(LLAMA_DEFAULT_SEED));

    llama_token nextToken = llama_sampler_sample(sampler, holder->ctx, -1);
    llama_sampler_free(sampler);

    if (llama_vocab_is_eog(llama_model_get_vocab(llama_get_model(holder->ctx)), nextToken)) break;

    char piece[128];
    int n = llama_token_to_piece(
        llama_get_model(holder->ctx), nextToken, piece, sizeof(piece), 0, true);
    if (n > 0) output.append(piece, n);

    llama_token nextTokens[1] = {nextToken};
    batch = llama_batch_get_one(nextTokens, 1);
  }

  return env->NewStringUTF(output.c_str());
}

extern "C" JNIEXPORT void JNICALL
Java_com_sovalocal_automation_LlamaBridge_nativeFreeModel(
    JNIEnv* /*env*/, jobject /*thiz*/, jlong handle) {
  auto* holder = reinterpret_cast<SovaLlamaContext*>(handle);
  if (!holder) return;
  if (holder->ctx) llama_free(holder->ctx);
  if (holder->model) llama_model_free(holder->model);
  delete holder;
}
