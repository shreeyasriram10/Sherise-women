import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getLanguage, saveLanguage } from "./lib/session";
import en from "./locales/en";
import ta from "./locales/ta";
import te from "./locales/te";

const locales = { en, ta, te };
export const LANGUAGES = [
  { id: "en", name: "English", speech: "en-IN" },
  { id: "ta", name: "தமிழ்", speech: "ta-IN" },
  { id: "te", name: "తెలుగు", speech: "te-IN" }
];

export function translate(language, key) {
  return locales[language]?.[key] ?? en[key] ?? key;
}

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const saved = getLanguage() || navigator.language?.slice(0, 2);
    return locales[saved] ? saved : "en";
  });

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(
    () => ({
      language,
      setLanguage: (next) => { saveLanguage(next); setLanguage(next); },
      t: (key) => translate(language, key),
      // Messages from the server are in English; the common ones have translations.
      errorText: (error) => translate(language, error.status === 0 ? "error.offline" : error.status === 404 ? "error.code" : error.message)
    }),
    [language]
  );
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
