import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { isStill, saveStill } from "./session";

const MotionContext = createContext({ still: true });
const asksForLess = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export function MotionProvider({ children }) {
  const [still, setStill] = useState(() => isStill() || asksForLess());
  useEffect(() => { document.documentElement.classList.toggle("still", still); }, [still]);
  const value = useMemo(() => ({ still, setStill: (next) => { saveStill(next); setStill(next); } }), [still]);
  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}
export const useMotion = () => useContext(MotionContext);

/** Fades its content in the first time it is scrolled to. The content is always in the page for screen readers. */
export function Reveal({ as: Tag = "div", delay = 0, className = "", children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    if (!("IntersectionObserver" in window)) { element.classList.add("shown"); return undefined; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { element.classList.add("shown"); observer.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${className}`} style={delay ? { transitionDelay: `${delay}ms` } : undefined} {...rest}>{children}</Tag>;
}
