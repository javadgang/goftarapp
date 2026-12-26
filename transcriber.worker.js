import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.2.0";

env.allowLocalModels = false;
let transcriber = null;
let loadedModel = "";

async function loadModel(language) {
  const model = language === "fa-IR"
    ? "onnx-community/whisper-tiny-fa-ONNX"
    : "onnx-community/whisper-tiny";
  if (transcriber && loadedModel === model) return transcriber;

  const options = {
    dtype: "q8",
    progress_callback: (progress) => {
      self.postMessage({ type: "progress", progress });
    },
  };

  try {
    if (navigator.gpu) {
      transcriber = await pipeline("automatic-speech-recognition", model, {
        ...options,
        device: "webgpu",
      });
    } else {
      transcriber = await pipeline("automatic-speech-recognition", model, options);
    }
  } catch (gpuError) {
    transcriber = await pipeline("automatic-speech-recognition", model, options);
  }
  loadedModel = model;
  return transcriber;
}

self.onmessage = async (event) => {
  const { audio, language } = event.data || {};
  if (!audio || !language) {
    self.postMessage({ type: "error", message: "داده صوتی معتبر دریافت نشد." });
    return;
  }
  try {
    self.postMessage({ type: "status", message: "در حال آماده‌سازی موتور تشخیص گفتار…" });
    const pipe = await loadModel(language);
    const languageName = language === "fa-IR" ? "persian" : language === "ar-SA" ? "arabic" : "english";
    self.postMessage({ type: "status", message: "مدل آماده شد؛ در حال تبدیل فایل…" });
    const result = await pipe(audio, {
      chunk_length_s: 30,
      stride_length_s: 5,
      language: languageName,
      task: "transcribe",
    });
    self.postMessage({ type: "result", text: (result.text || "").trim() });
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error?.message || "پردازش فایل صوتی ناموفق بود.",
    });
  }
};
