// Simple word matching, not a diagnosis. It only decides which options to show first.
const SIGNALS = {
  crisis: ["suicide", "kill myself", "want to die", "end my life", "hurt myself", "hurting myself", "cut myself", "killing myself", "wish i was dead", "wish i were dead", "better off dead", "want to live anymore", "not want to live", "don't want to live", "dont want to live", "no reason to live", "தற்கொலை", "சாக வேண்டும்", "சாகணும்", "செத்துப்", "செத்து போ", "உயிரை விட", "உயிரை மாய்", "வாழப் பிடிக்க", "வாழ பிடிக்க", "வாழ விருப்பம் இல்லை", "ఆత్మహత్య", "చనిపోవాలని", "చావాలని", "చచ్చిపో", "బతకాలని లేదు", "ప్రాణం తీసుకో", "आत्महत्या", "मरना चाहत", "जान दे", "मर जाना", "मर जाऊँ", "मर जाऊं", "जीना नहीं", "खुदकुशी"],
  danger: [
    "abuse", "harass", "violence", "dowry", "hurt me", "hurting me", "unsafe", "beat", "hit me", "hits me", "threat", "afraid", "scared", "stalk", "danger", "raped", "molest", "kidnap", "locked me",
    "அடிக்க", "அடித்த", "துன்புறுத்த", "வன்முறை", "வரதட்சணை", "ஆபத்து", "பயமாக", "மிரட்ட", "காப்பாற்ற",
    "కొట్ట", "కొడుతు", "వేధి", "హింస", "కట్నం", "ప్రమాదం", "భయంగా", "బెదిరి", "కాపాడ",
    "मारता", "मारते", "पीटता", "पीटते", "हिंसा", "दहेज", "खतरे", "खतरा", "डर लग", "धमकी", "बचाओ"
  ],
  pregnancy: ["pregnan", "baby", "கர்ப்ப", "గర్భ"],
  period: ["period", "cramp", "menstru", "மாதவிடாய்", "నెలసరి", "పీరియడ్"],
  mind: ["sad ", "sadness", "feel sad", "crying", "stress", "lonely", "anxious", "depress", "மன அழுத்த", "கவலை", "சோக", "ఒత్తిడి", "బాధ", "ఆందోళన"]
};

// English words must start a word, so that "ambassador" is not "sad" and "heartbeat" is not "beat".
export function says(text, word) {
  const at = /^[a-z]/.test(word) ? ` ${text}`.search(new RegExp(`[^a-z]${word}`)) : text.indexOf(word);
  return at >= 0;
}
const tidy = (text) => `${text.toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?;:]+/g, " ").replace(/\s+/g, " ").trim()} `;

export function findSignal(text) {
  const said = tidy(text);
  const found = Object.keys(SIGNALS).find((name) => SIGNALS[name].some((word) => says(said, word)));
  // A bare cry for help is urgent. "Help me with a loan" is not.
  if (found !== "crisis" && /^(please )?(someone )?help( me)?( please| now)? $/.test(said) && /me|now|someone|please/.test(said)) return "danger";
  return found ?? "none";
}

export function detectLanguage(text, fallback) {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return fallback;
}
