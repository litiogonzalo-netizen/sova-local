/**
 * Catalog of free, local (offline-capable) GGUF language models that can be
 * downloaded directly into the app's private storage — no API keys, no
 * usage limits, no cloud calls of any kind. Real HTTP GET to Hugging Face,
 * quantized Q4_K_M for phone-sized RAM (roughly 1–4.5 GB each).
 *
 * IMPORTANT — what "instalar" really does today: the download itself is
 * 100% real (see lib/modelDownloader.ts): real bytes, real progress, real
 * file on disk in the app's private folder. Running inference on the
 * downloaded file (actually "thinking" with it) requires a native
 * llama.cpp/JNI bridge that Expo Go cannot execute — see
 * native-scaffold/README.md. Sova Local is honest about this in the UI:
 * it never pretends a downloaded model is answering when it isn't.
 */

export type ModelInfo = {
  id: string;
  name: string;
  origin: string;
  sizeLabel: string;
  downloadUrl: string;
  filename: string;
  uncensored?: boolean;
};

export const FREE_MODELS: ModelInfo[] = [
  {
    id: "qwen2.5-1.5b",
    name: "Qwen2.5 1.5B Instruct",
    origin: "Alibaba (China) — gratis, local",
    sizeLabel: "~1.0 GB",
    downloadUrl:
      "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf",
    filename: "qwen2.5-1.5b-instruct-q4_k_m.gguf",
  },
  {
    id: "qwen2.5-7b",
    name: "Qwen2.5 7B Instruct",
    origin: "Alibaba (China) — gratis, local",
    sizeLabel: "~4.4 GB",
    downloadUrl:
      "https://huggingface.co/Qwen/Qwen2.5-7B-Instruct-GGUF/resolve/main/qwen2.5-7b-instruct-q4_k_m.gguf",
    filename: "qwen2.5-7b-instruct-q4_k_m.gguf",
  },
  {
    id: "mistral-7b-v0.3",
    name: "Mistral 7B Instruct v0.3",
    origin: "Mistral AI (Francia) — gratis, local",
    sizeLabel: "~4.4 GB",
    downloadUrl:
      "https://huggingface.co/MaziyarPanahi/Mistral-7B-Instruct-v0.3-GGUF/resolve/main/Mistral-7B-Instruct-v0.3.Q4_K_M.gguf",
    filename: "mistral-7b-instruct-v0.3.q4_k_m.gguf",
  },
  {
    id: "deepseek-r1-qwen-1.5b",
    name: "DeepSeek-R1 Distill Qwen 1.5B",
    origin: "DeepSeek (China) — gratis, local",
    sizeLabel: "~1.1 GB",
    downloadUrl:
      "https://huggingface.co/unsloth/DeepSeek-R1-Distill-Qwen-1.5B-GGUF/resolve/main/DeepSeek-R1-Distill-Qwen-1.5B-Q4_K_M.gguf",
    filename: "deepseek-r1-distill-qwen-1.5b.q4_k_m.gguf",
  },
  {
    id: "deepseek-r1-qwen-7b",
    name: "DeepSeek-R1 Distill Qwen 7B",
    origin: "DeepSeek (China) — gratis, local",
    sizeLabel: "~4.7 GB",
    downloadUrl:
      "https://huggingface.co/unsloth/DeepSeek-R1-Distill-Qwen-7B-GGUF/resolve/main/DeepSeek-R1-Distill-Qwen-7B-Q4_K_M.gguf",
    filename: "deepseek-r1-distill-qwen-7b.q4_k_m.gguf",
  },
  {
    id: "yi-1.5-6b",
    name: "Yi 1.5 6B Chat",
    origin: "01.AI (China) — gratis, local",
    sizeLabel: "~3.7 GB",
    downloadUrl:
      "https://huggingface.co/MaziyarPanahi/Yi-1.5-6B-Chat-GGUF/resolve/main/Yi-1.5-6B-Chat-Q4_K_M.gguf",
    filename: "yi-1.5-6b-chat.q4_k_m.gguf",
  },
  {
    id: "baichuan2-7b",
    name: "Baichuan2 7B Chat",
    origin: "Baichuan (China) — gratis, local",
    sizeLabel: "~4.7 GB",
    downloadUrl:
      "https://huggingface.co/TheBloke/Baichuan2-7B-Chat-GGUF/resolve/main/baichuan2-7b-chat.Q4_K_M.gguf",
    filename: "baichuan2-7b-chat.q4_k_m.gguf",
  },
  {
    id: "chatglm3-6b",
    name: "ChatGLM3 6B",
    origin: "Zhipu AI (China) — gratis, local",
    sizeLabel: "~3.8 GB",
    downloadUrl:
      "https://huggingface.co/TheBloke/chatglm3-6b-GGUF/resolve/main/chatglm3-6b.Q4_K_M.gguf",
    filename: "chatglm3-6b.q4_k_m.gguf",
  },
  {
    id: "internlm2-7b",
    name: "InternLM2 Chat 7B",
    origin: "Shanghai AI Lab (China) — gratis, local",
    sizeLabel: "~4.5 GB",
    downloadUrl:
      "https://huggingface.co/TheBloke/InternLM2-Chat-7B-GGUF/resolve/main/internlm2-chat-7b.Q4_K_M.gguf",
    filename: "internlm2-chat-7b.q4_k_m.gguf",
  },
  {
    id: "solar-10.7b",
    name: "SOLAR 10.7B Instruct",
    origin: "Upstage (Corea del Sur) — gratis, local",
    sizeLabel: "~6.5 GB",
    downloadUrl:
      "https://huggingface.co/TheBloke/SOLAR-10.7B-Instruct-v1.0-GGUF/resolve/main/solar-10.7b-instruct-v1.0.Q4_K_M.gguf",
    filename: "solar-10.7b-instruct-v1.0.q4_k_m.gguf",
  },
];

export const UNCENSORED_MODELS: ModelInfo[] = [
  {
    id: "dolphin-2.9.3-mistral-7b",
    name: "Dolphin 2.9.3 Mistral 7B 32K",
    origin: "Comunidad (Cognitive Computations) — sin filtros de contenido",
    sizeLabel: "~4.4 GB",
    downloadUrl:
      "https://huggingface.co/macadeliccc/dolphin-2.9.3-mistral-7B-32K-GGUF/resolve/main/dolphin-2.9.3-mistral-7b-32k-Q4_K_M.gguf",
    filename: "dolphin-2.9.3-mistral-7b-32k.q4_k_m.gguf",
    uncensored: true,
  },
  {
    id: "nous-hermes-2-mistral-7b-dpo",
    name: "Nous Hermes 2 Mistral 7B DPO",
    origin: "NousResearch — sin filtros de contenido",
    sizeLabel: "~4.4 GB",
    downloadUrl:
      "https://huggingface.co/NousResearch/Nous-Hermes-2-Mistral-7B-DPO-GGUF/resolve/main/Nous-Hermes-2-Mistral-7B-DPO.Q4_K_M.gguf",
    filename: "nous-hermes-2-mistral-7b-dpo.q4_k_m.gguf",
    uncensored: true,
  },
  {
    id: "mistral-7b-v0.2-uncensored",
    name: "Mistral 7B Instruct v0.2 Uncensored",
    origin: "Comunidad (variante sin filtros de Mistral AI)",
    sizeLabel: "~4.4 GB",
    downloadUrl:
      "https://huggingface.co/TheBloke/Mistral-7B-Instruct-v0.2-Uncensored-GGUF/resolve/main/mistral-7b-instruct-v0.2-uncensored.Q4_K_M.gguf",
    filename: "mistral-7b-instruct-v0.2-uncensored.q4_k_m.gguf",
    uncensored: true,
  },
  {
    id: "wizardlm-13b-uncensored",
    name: "WizardLM 13B Uncensored",
    origin: "Comunidad (Eric Hartford) — sin filtros de contenido",
    sizeLabel: "~7.9 GB",
    downloadUrl:
      "https://huggingface.co/TheBloke/WizardLM-13B-Uncensored-GGUF/resolve/main/WizardLM-13B-Uncensored.Q4_K_M.gguf",
    filename: "wizardlm-13b-uncensored.q4_k_m.gguf",
    uncensored: true,
  },
];

export function findModelById(id: string): ModelInfo | undefined {
  return [...FREE_MODELS, ...UNCENSORED_MODELS].find((m) => m.id === id);
}
