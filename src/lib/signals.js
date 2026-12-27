// Simple word matching, not a diagnosis. It only decides which options to show first.
const SIGNALS = {
  crisis: ["suicide", "kill myself", "want to die", "end my life", "hurt myself", "தற்கொலை", "சாக வேண்டும்", "ఆత్మహత్య", "చనిపోవాలని", "आत्महत्या", "मरना चाहत", "जान दे"],
  danger: [
    "abuse", "harass", "violence", "dowry", "hurt me", "hurting me", "unsafe", "beat", "hit me", "hits me", "threat", "afraid", "scared", "stalk", "danger", "help me",
    "அடிக்க", "அடித்த", "துன்புறுத்த", "வன்முறை", "வரதட்சணை", "ஆபத்து", "பயமாக", "மிரட்ட", "காப்பாற்ற",
    "కొట్ట", "కొడుతు", "వేధి", "హింస", "కట్నం", "ప్రమాదం", "భయంగా", "బెదిరి", "కాపాడ",
    "मारता", "मारते", "पीटता", "पीटते", "हिंसा", "दहेज", "खतरे", "खतरा", "डर लग", "धमकी", "बचाओ"
  ],
  pregnancy: ["pregnan", "baby", "கர்ப்ப", "గర్భ"],
  period: ["period", "cramp", "menstru", "மாதவிடாய்", "నెలసరి", "పీరియడ్"],
  mind: ["sad", "stress", "lonely", "anxious", "depress", "மன அழுத்த", "கவலை", "சோக", "ఒత్తిడి", "బాధ", "ఆందోళన"]
};

export function findSignal(text) {
  const normalized = text.toLowerCase();
  return Object.keys(SIGNALS).find((name) => SIGNALS[name].some((word) => normalized.includes(word))) ?? "none";
}

export function detectLanguage(text, fallback) {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return fallback;
}
