// Storage can be blocked (private windows, strict settings), so every access is guarded.
function read(storage, key) {
  try { return window[storage].getItem(key) || ""; } catch { return ""; }
}
function write(storage, key, value) {
  try {
    if (value) window[storage].setItem(key, value);
    else window[storage].removeItem(key);
  } catch { /* nothing to do */ }
}

export const getVolunteerToken = () => read("localStorage", "sherise.volunteer");
export const setVolunteerToken = (token) => write("localStorage", "sherise.volunteer", token);
// The desk key lasts only until the tab is closed.
export const getDeskKey = () => read("sessionStorage", "sherise.desk");
export const setDeskKey = (key) => write("sessionStorage", "sherise.desk", key);
export const getLanguage = () => read("localStorage", "sherise.language");
export const saveLanguage = (language) => write("localStorage", "sherise.language", language);

/**
 * Passes words or a tracking code from one page to the next in memory only,
 * so they never land in the address bar, browser history or storage.
 */
let handoff = {};
export const setHandoff = (value) => { handoff = value; };
export const peekHandoff = () => handoff;
export const clearHandoff = () => { handoff = {}; };
