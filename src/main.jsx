import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource/hind-madurai/400.css";
import "@fontsource/hind-madurai/600.css";
import "@fontsource/hind-guntur/400.css";
import "@fontsource/hind-guntur/600.css";
import App from "./App";
import { LanguageProvider } from "./i18n";
import { AccountProvider } from "./lib/account";
import { MotionProvider } from "./lib/motion";
import { VoiceProvider } from "./lib/voice";
import { CompanionProvider } from "./companion/CompanionContext";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <LanguageProvider>
      <MotionProvider>
        <AccountProvider>
          <BrowserRouter><VoiceProvider><CompanionProvider><App /></CompanionProvider></VoiceProvider></BrowserRouter>
        </AccountProvider>
      </MotionProvider>
    </LanguageProvider>
  </React.StrictMode>
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
