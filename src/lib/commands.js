import { findSignal, says } from "./signals.js";

// Words that open a page, most specific first ("scholarship" contains the Tamil word for "help").
const PLACES = [
  ["/my-request", ["my request", "my message", "reply", "my code", "கோரிக்கை", "பதில்", "செய்தி", "అభ్యర్థన", "జవాబు", "సందేశ"]],
  ["/volunteer", ["volunteer", "தன்னார்வ", "వాలంటీర్"]],
  ["/resources", ["scheme", "loan", "scholarship", "money", "study", "திட்ட", "கடன்", "உதவித்தொகை", "படிப்பு", "పథక", "రుణ", "లోన్", "స్కాలర్", "చదువు"]],
  ["/rights", ["right", "law", "court", "உரிமை", "சட்ட", "வழக்கறிஞ", "வக்கீல்", "హక్కు", "చట్ట", "లాయర్", "కోర్టు"]],
  ["/health", ["health", "doctor", "hospital", "pregnan", "period", "உடல்", "மருத்துவ", "டாக்டர்", "கர்ப்ப", "மாதவிடாய்", "ఆరోగ్య", "డాక్టర్", "ఆసుపత్రి", "గర్భ", "నెలసరి"]],
  ["/safety", ["safety", "police", "emergency", "ambulance", "பாதுகாப்பு", "போலீஸ்", "காவல்", "அவசர", "ஆம்புலன்ஸ்", "భద్రత", "పోలీస్", "అత్యవసర", "అంబులెన్స్"]],
  ["/account", ["sign in", "login", "log in", "account", "உள்நுழை", "லாகின்", "கணக்கு", "సైన్ ఇన్", "లాగిన్", "ఖాతా"]],
  ["/", ["home", "start page", "முகப்பு", "హోమ్"]],
  ["/get-help", ["help", "உதவி", "సహాయ", "సాయం"]]
];

/** Decides what a spoken sentence asks for. Danger always comes before opening a page. */
export function understand(text) {
  const said = text.toLowerCase();
  const signal = findSignal(said);
  const place = PLACES.find(([, words]) => words.some((word) => says(said, word)))?.[0] ?? "";
  // A long sentence is her story, not the name of a page.
  const isStory = said.trim().split(/\s+/).length > 6;
  return { urgent: signal === "danger" || signal === "crisis" ? signal : "", place: isStory ? "" : place };
}
