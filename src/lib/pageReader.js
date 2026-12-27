const READ = "h1,h2,h3,p,li,label,legend,summary,dt,dd,a,button,[data-read]";
const SKIP = "[data-noread],[aria-hidden=true],input,textarea,select,option,svg,script,style,.sr-only";

const languageOf = (element, fallback) => {
  const name = element.closest("[lang]")?.lang?.slice(0, 2);
  return ["en", "ta", "te"].includes(name) ? name : fallback;
};
const isShown = (element) => element.checkVisibility?.() ?? Boolean(element.offsetParent);

/** Text of one element, without private codes, typed answers or parts that are read on their own. */
function ownText(element) {
  let text = "";
  for (const node of element.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) text += node.data;
    else if (node.nodeType === Node.ELEMENT_NODE && !node.matches(SKIP) && isShown(node)) text += ` ${ownText(node)} `;
  }
  return text.replace(/\s+/g, " ").trim();
}

export function readable(element, fallback) {
  const text = ownText(element);
  return text ? { text, language: languageOf(element, fallback), element } : null;
}

/** The page as a list of things to say, in reading order. */
export function readPage(root, fallback) {
  const chosen = [];
  for (const element of root.querySelectorAll(READ)) {
    if (element.closest(SKIP) || !isShown(element) || chosen.some((parent) => parent.contains(element))) continue;
    // A wrapper with headings or paragraphs inside is read piece by piece.
    if (element.querySelector("h1,h2,h3,p,li,dt,dd,label,legend")) continue;
    chosen.push(element);
  }
  return chosen.map((element) => readable(element, fallback)).filter(Boolean);
}
