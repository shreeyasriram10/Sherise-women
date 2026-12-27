// Simple line pictures, drawn for SheRise, so a page can be used without reading.
const PATHS = {
  home: "M4 11.5 12 5l8 6.5M6.5 10v9h11v-9M10.5 19v-5h3v5",
  hand: "M8 12V6.5a1.3 1.3 0 0 1 2.6 0V11m0-5.5a1.3 1.3 0 0 1 2.6 0V11m0-4.6a1.3 1.3 0 0 1 2.6 0V12m0-3a1.3 1.3 0 0 1 2.6 0v5.5c0 3.4-2.3 5.5-5.6 5.5-2.7 0-4-1-5.3-3.2L5 13.6c-.8-1.4 1-2.6 2-1.4l1 1.3",
  phone: "M6.5 4h3l1.3 4-2 1.5a11 11 0 0 0 5.7 5.7l1.5-2 4 1.3v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4.5 6.200A2 2 0 0 1 6.5 4Z",
  mail: "M4 6.500h16v11H9l-4 3v-3H4zM8 10.500h8M8 13.500h5",
  heart: "M12 19.500S4.5 15 4.5 9.700A4 4 0 0 1 12 7.600a4 4 0 0 1 7.5 2.100C19.5 15 12 19.5 12 19.500ZM12 10v4.500M9.750 12.250h4.5",
  scale: "M12 4v16M8 20h8M5 7.500h14M5 7.500l-2.5 6h5zM19 7.500l-2.5 6h5zM2.5 13.500a2.5 2.5 0 0 0 5 0M16.5 13.500a2.5 2.5 0 0 0 5 0",
  building: "M4 9.5 12 5l8 4.500zM5 19.500h14M6.5 9.500v8M10.2 9.500v8M13.8 9.500v8M17.5 9.500v8",
  shield: "M12 4l7 2.500v5c0 4.5-3 7.2-7 8.5-4-1.3-7-4-7-8.500v-5zM9 12l2.2 2.200L15.3 10",
  people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.5 19c0-3.3 2.3-5.5 5.5-5.500s5.5 2.2 5.5 5.500M16 11.500a2.5 2.5 0 1 0-.8-4.900M17 14c2.2.4 3.5 2.3 3.5 5",
  person: "M12 11.500a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5 20c0-4 2.8-6.3 7-6.300s7 2.3 7 6.3",
  speaker: "M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM15 9a4.2 4.2 0 0 1 0 6M17.5 6.500a8 8 0 0 1 0 11",
  stop: "M7 7h10v10H7z",
  mic: "M12 14.500a3 3 0 0 0 3-3v-4a3 3 0 0 0-6 0v4a3 3 0 0 0 3 3ZM6 11.500a6 6 0 0 0 12 0M12 17.500v3M9 20.500h6",
  house: "M4 11.5 12 5l8 6.500M6.5 10v9h11v-9M12 10.500v3.500M12 16.600v.1",
  eye: "M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6ZM12 14.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  rupee: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9 8h6M9 11h6M9 8c4.5 0 4.5 5.5 0 5.500l4.5 4",
  cloud: "M7 15.500a3.5 3.5 0 0 1 .3-7 5 5 0 0 1 9.5 1.2 3 3 0 0 1-.3 5.800zM9 18v1.500M12 18v2.500M15 18v1.5",
  book: "M12 7c-2-1.6-4.7-2-8-2v13c3.3 0 6 .4 8 2 2-1.6 4.7-2 8-2V5c-3.3 0-6 .4-8 2ZM12 7v13",
  bag: "M4 8.500h16v10.500H4zM9 8.500V6h6v2.500M4 13h16M12 12v2",
  micoff: "M9 9v2.5a3 3 0 0 0 4.6 2.500M15 11V7.500a3 3 0 0 0-5.8-1.100M6 11.500a6 6 0 0 0 9.5 4.900M18 11.500a6 6 0 0 1-.6 2.600M12 17.500v3M9 20.500h6M4.5 4.500l15 15",
  again: "M5 12a7 7 0 1 0 2.2-5.100M5 4.500V8.500h4",
  up: "M6 14.500l6-6 6 6", down: "M6 9.500l6 6 6-6", close: "M6.5 6.500l11 11M17.5 6.500l-11 11",
  dots: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 12h.01M12 12h.01M16 12h.01"
};
export const CATEGORY_LOOK = {
  "Violence or abuse at home": ["house", "bg-[#b3261e]"], "Harassment or stalking": ["eye", "bg-[#a84a0c]"], "Dowry pressure": ["rupee", "bg-[#8a4b1f]"],
  "Health or pregnancy": ["heart", "bg-[#b4235a]"], "Emotional support": ["cloud", "bg-[#4a3fa3]"], "Legal help": ["scale", "bg-[#1f5fa8]"], "Education": ["book", "bg-[#2b6e3f]"],
  "Career support": ["bag", "bg-[#0b6b73]"], "Government schemes": ["building", "bg-[#6f2f5e]"], "Something else": ["dots", "bg-[#5c5047]"]
};
function Icon({ name, className = "h-6 w-6" }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}
export default Icon;
