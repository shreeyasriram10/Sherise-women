// Browsers do not say whether a voice is a woman's, so the names used by Windows, Edge, Apple and Google are listed here.
const FEMALE = /\b(female|zira|heera|kalpana|neerja|pallavi|shruti|swara|aarti|ananya|kavya|saranya|venba|kani|veena|vani|geeta|lekha|sangeeta|isha|raveena|aditi|samantha|karen|moira|tessa|victoria|allison|ava|susan|serena|fiona|kate|nicky|hazel|jenny|aria|libby|sonia|natasha|clara|michelle|catherine|linda|emily|emma)\b|google (हिन्दी|us english)/i;
const MALE = /\b(male|ravi|hemant|valluvar|mohan|prabhat|madhur|aarav|kunal|rehaan|arjun|kumar|anbu|surya|rishi|daniel|david|mark|alex|fred|george|james|guy|ryan|brian|andrew|christopher|eric|roger|steffan|william|liam|thomas|oliver|aaron|gordon)\b/i;

export const soundsLike = (voice) => (FEMALE.test(voice.name) ? "female" : MALE.test(voice.name) ? "male" : "unknown");

/** The best woman's voice for a language: a woman first, then an Indian accent, then a more natural sound. */
export function pickVoice(voices, language) {
  const score = (voice) => ({ female: 4, unknown: 2, male: 0 })[soundsLike(voice)] + (/in$/i.test(voice.lang) ? 1 : 0) + (/natural|neural|enhanced|premium|google/i.test(voice.name) ? 0.5 : 0);
  return voices.filter((voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === language).sort((a, b) => score(b) - score(a))[0];
}
/** Where the device only has a man's voice for her language, it is raised so that it sounds closer to a woman's. */
export const pitchFor = (voice) => (voice && soundsLike(voice) === "male" ? 1.45 : 1.08);
