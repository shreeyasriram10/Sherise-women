import { useEffect, useMemo, useRef, useState } from "react";

const sensitiveKeywords = ["abuse", "harassment", "violence", "dowry", "hurt", "unsafe"];

const languageMap = {
  English: "en-IN",
  Tamil: "ta-IN",
  Telugu: "te-IN"
};

const languageLabels = {
  English: {
    welcome: "Welcome. You can speak in English, Tamil, or Telugu. I am here to listen and support you.",
    safety: "It's okay. You're safe here. Do you want help?",
    normal: "Thank you for sharing. I'm here to support you. Tell me more."
  },
  Tamil: {
    welcome: "வரவேற்கிறேன். நீங்கள் தமிழ், ஆங்கிலம், அல்லது தெலுங்கில் பேசலாம். நான் உங்களை கேட்டு ஆதரிக்க இருக்கிறேன்.",
    safety: "பரவாயில்லை. நீங்கள் இங்கே பாதுகாப்பாக இருக்கிறீர்கள். உதவி வேண்டுமா?",
    normal: "பகிர்ந்ததற்கு நன்றி. நான் உங்களுக்கு ஆதரவாக இருக்கிறேன். மேலும் சொல்லுங்கள்."
  },
  Telugu: {
    welcome: "స్వాగతం. మీరు తెలుగు, ఇంగ్లీష్ లేదా తమిళంలో మాట్లాడవచ్చు. నేను మీ మాట వినడానికి, మద్దతు ఇవ్వడానికి ఇక్కడ ఉన్నాను.",
    safety: "పర్లేదు. మీరు ఇక్కడ సురక్షితంగా ఉన్నారు. మీకు సహాయం కావాలా?",
    normal: "పంచుకున్నందుకు ధన్యవాదాలు. నేను మీకు తోడుగా ఉన్నాను. ఇంకా చెప్పండి."
  }
};

function hasSensitiveSignal(text) {
  const normalized = text.toLowerCase();
  return sensitiveKeywords.some((word) => normalized.includes(word));
}

function detectMessageLanguage(text, selectedLanguage) {
  if (/[\u0B80-\u0BFF]/.test(text)) {
    return "Tamil";
  }

  if (/[\u0C00-\u0C7F]/.test(text)) {
    return "Telugu";
  }

  return selectedLanguage;
}

function getAiResponse(text, responseLanguage) {
  const selectedResponses = languageLabels[responseLanguage] || languageLabels.English;

  if (hasSensitiveSignal(text)) {
    return selectedResponses.safety;
  }

  return selectedResponses.normal;
}

function VoiceInput({ onSensitiveSignal }) {
  const [language, setLanguage] = useState("English");
  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: "ai",
      lang: "English",
      text: languageLabels.English.welcome
    }
  ]);
  const [showHelpActions, setShowHelpActions] = useState(false);
  const [error, setError] = useState("");
  const [voiceReady, setVoiceReady] = useState(false);
  const recognitionRef = useRef(null);
  const audioRef = useRef(null);
  const messageCounterRef = useRef(2);
  const lastAiReplyRef = useRef(messages[0].text);
  const lastAiLanguageRef = useRef("English");

  const speechSupported = useMemo(() => {
    return typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
  }, []);

  useEffect(() => {
    if (!("speechSynthesis" in window)) {
      return undefined;
    }

    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setVoiceReady(true);
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const getBestVoiceForLanguage = (preferredLang) => {
    const availableVoices = window.speechSynthesis.getVoices();
    if (!availableVoices.length) {
      return null;
    }

    const baseLang = preferredLang.slice(0, 2).toLowerCase();
    const languageNameMap = {
      ta: "tamil",
      te: "telugu",
      en: "english"
    };
    const languageName = languageNameMap[baseLang] || "";

    return (
      availableVoices.find((voice) => voice.lang === preferredLang) ||
      availableVoices.find((voice) => voice.lang.toLowerCase() === baseLang) ||
      availableVoices.find((voice) =>
        languageName ? voice.name.toLowerCase().includes(languageName) : false
      ) ||
      availableVoices.find((voice) => voice.lang.startsWith(preferredLang.slice(0, 2))) ||
      availableVoices.find((voice) => voice.default) ||
      availableVoices[0]
    );
  };

  const hasNativeVoiceForLanguage = (preferredLang) => {
    const availableVoices = window.speechSynthesis.getVoices();
    if (!availableVoices.length) {
      return false;
    }

    const baseLang = preferredLang.slice(0, 2).toLowerCase();
    const languageNameMap = {
      ta: "tamil",
      te: "telugu",
      en: "english"
    };
    const languageName = languageNameMap[baseLang] || "";

    return availableVoices.some((voice) => {
      const voiceLang = voice.lang.toLowerCase();
      const voiceName = voice.name.toLowerCase();

      return (
        voiceLang === preferredLang.toLowerCase() ||
        voiceLang.startsWith(baseLang) ||
        (languageName ? voiceName.includes(languageName) : false)
      );
    });
  };

  const playWebFallbackTts = (textToSpeak, langCode) => {
    if (!textToSpeak) {
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const textChunks = textToSpeak.match(/.{1,180}/g) || [textToSpeak];
    const queue = [...textChunks];

    const playNextChunk = () => {
      if (!queue.length) {
        return;
      }

      const chunk = queue.shift();
      const audio = new Audio(
        `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${langCode}&q=${encodeURIComponent(chunk)}`
      );
      audioRef.current = audio;
      audio.volume = 1;

      audio.onended = () => playNextChunk();
      audio.onerror = () => {
        setError("Tamil voice fallback could not play. Please check internet connection and try again.");
      };

      audio.play().catch(() => {
        setError("Audio playback was blocked. Click Play Voice again to allow sound.");
      });
    };

    playNextChunk();
  };

  const speakResponse = (textToSpeak, voiceLanguage = language, retryCount = 0) => {
    if (!("speechSynthesis" in window) || !textToSpeak) {
      return;
    }

    if (!voiceReady && retryCount < 2) {
      setTimeout(() => speakResponse(textToSpeak, voiceLanguage, retryCount + 1), 200);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    const preferredLang = languageMap[voiceLanguage] || languageMap.English;
    const baseLang = preferredLang.slice(0, 2).toLowerCase();
    const hasNativeVoice = hasNativeVoiceForLanguage(preferredLang);

    if (!hasNativeVoice && (baseLang === "ta" || baseLang === "te")) {
      window.speechSynthesis.cancel();
      playWebFallbackTts(textToSpeak, baseLang);
      return;
    }

    const matchedVoice = getBestVoiceForLanguage(preferredLang);

    utterance.lang = matchedVoice?.lang || preferredLang || "en-IN";
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.rate = 0.95;
    utterance.pitch = 1;
    utterance.volume = 1;
    utterance.onerror = () => {
      setError("Voice playback failed. Please check browser sound permissions and try replay.");
    };

    window.speechSynthesis.resume();
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);

    if (!matchedVoice && preferredLang === "ta-IN") {
      setError("Tamil voice pack is not available in this browser. Using fallback Tamil voice.");
    }
  };

  const startListening = () => {
    setError("");

    if (!speechSupported) {
      const supportMessage = "Voice input is not supported in this browser. Please use Chrome.";
      setError(supportMessage);
      window.alert(supportMessage);
      return;
    }

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    const RecognitionApi = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new RecognitionApi();
    recognitionRef.current = recognition;
    recognition.lang = languageMap[language];
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setListening(true);

    recognition.onresult = (event) => {
      const spokenText = event.results[0][0].transcript;
      const userMessage = {
        id: messageCounterRef.current,
        role: "user",
        text: spokenText
      };
      messageCounterRef.current += 1;

      const responseLanguage = detectMessageLanguage(spokenText, language);
      const aiText = getAiResponse(spokenText, responseLanguage);
      const aiMessage = {
        id: messageCounterRef.current,
        role: "ai",
        lang: responseLanguage,
        text: aiText
      };
      messageCounterRef.current += 1;
      lastAiReplyRef.current = aiText;
      lastAiLanguageRef.current = responseLanguage;

      setMessages((prev) => [...prev, userMessage, aiMessage]);
      const sensitive = hasSensitiveSignal(spokenText);
      setShowHelpActions(sensitive);

      if (sensitive && typeof onSensitiveSignal === "function") {
        onSensitiveSignal(spokenText);
      }

      if (autoSpeak) {
        speakResponse(aiText, responseLanguage);
      }
    };

    recognition.onerror = () => {
      setError("We could not capture your voice. Please try again in a quiet place.");
      setListening(false);
    };

    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleHelpAction = (action) => {
    console.log(`[Health Voice Support] ${action}`);
  };

  return (
    <div className="space-y-4">
      {/* LANGUAGE SELECTION */}
      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <p className="text-sm font-semibold text-blue-900">🌐 Select your language</p>
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-bold text-blue-900 shadow-sm">
            {language === "English" && "🇬🇧"}
            {language === "Tamil" && "🇮🇳"}
            {language === "Telugu" && "🇮🇳"}
            {language}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 mb-3">
          {Object.keys(languageMap).map((item) => (
            <button
              key={item}
              onClick={() => setLanguage(item)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                language === item 
                  ? "bg-blue-600 text-white shadow-md scale-105" 
                  : "bg-white text-blue-700 border border-blue-200 hover:bg-blue-100"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        <p className="text-xs font-semibold text-blue-800">
          💬 AI Voice will respond in your selected language ({language})
        </p>
      </div>

      {/* SPEAK BUTTON */}
      <button
        onClick={startListening}
        className="w-full rounded-full bg-sherise-berry px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:scale-105 active:scale-95"
        disabled={listening}
      >
        {listening ? "🎤 Listening... Speak now" : "🎙️ Tap and speak freely"}
      </button>

      {/* VOICE CONTROLS */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setAutoSpeak((prev) => !prev)}
          className={`rounded-full px-5 py-2 text-sm font-semibold shadow transition ${
            autoSpeak ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200" : "bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {autoSpeak ? "🔊 Voice On" : "🔇 Voice Off"}
        </button>

        <button
          onClick={() => speakResponse(lastAiReplyRef.current, lastAiLanguageRef.current)}
          className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-700 shadow transition hover:bg-slate-50"
        >
          🔊 Play Voice
        </button>
      </div>

      {/* ERROR MESSAGE */}
      {error ? <p className="rounded-lg bg-red-50 p-3 text-sm font-medium text-rose-700 border border-red-200">{error}</p> : null}

      {/* CHAT DISPLAY */}
      <div className="rounded-3xl border border-white/70 bg-white/70 p-4 shadow-inner backdrop-blur-md">
        <p className="mb-3 text-xs uppercase tracking-wide text-slate-500">Health Voice Chat</p>
        <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`fade-up flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm md:max-w-[70%] ${
                  message.role === "user"
                    ? "rounded-br-md bg-rose-100 text-rose-900"
                    : "rounded-bl-md bg-sky-100 text-slate-800"
                }`}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wide opacity-70">
                  {message.role === "user" ? "You said" : "SheRise Support"}
                  {message.role === "ai" && message.lang && ` (${message.lang})`}
                </p>
                <p className="mt-1 leading-relaxed">{message.text}</p>
                {message.role === "ai" ? (
                  <button
                    onClick={() => speakResponse(message.text, message.lang || "English")}
                    className="mt-3 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-white"
                  >
                    🔊 Play Voice
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* HELP ACTIONS */}
      {showHelpActions ? (
        <div className="fade-up rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <p className="font-semibold text-rose-800">{lastAiReplyRef.current}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              onClick={() => handleHelpAction("Talk to Volunteer")}
              className="rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-95"
            >
              Talk to Volunteer
            </button>
            <button
              onClick={() => handleHelpAction("Emergency Support")}
              className="rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-95"
            >
              Emergency Support
            </button>
            <button
              onClick={() => handleHelpAction("File Complaint")}
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              File Complaint
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default VoiceInput;