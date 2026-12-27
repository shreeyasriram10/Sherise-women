import { useEffect, useRef, useState } from "react";
import { useMotion } from "../lib/motion";

const pictures = import.meta.glob("../assets/guides/*.webp", { eager: true, import: "default" });

function canRender3D() {
  if (navigator.connection?.saveData || /(^|-)2g$/.test(navigator.connection?.effectiveType ?? "")) return false;
  if (navigator.deviceMemory && navigator.deviceMemory < 2) return false;
  try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; }
}

/**
 * One of SheRise's 3D guides. A still picture shows at once, and the moving
 * version replaces it when it has loaded, if this device can run it. It only
 * runs while on screen. She is decoration: every page works without her.
 */
function Guide({ name = "asha", view = "full", action = "idle", enter = false, talking = false, lips = null, facing = false, className = "" }) {
  const { still } = useMotion();
  const boxRef = useRef(null);
  const guideRef = useRef(null);
  const facingRef = useRef(facing);
  facingRef.current = facing;
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "120px" });
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || still || !canRender3D()) return undefined;
    let stopped = false;
    let clean = () => {};
    // Everything else on the page loads first.
    const idle = window.requestIdleCallback ?? ((run) => setTimeout(run, 300));
    idle(async () => {
      try {
        const { createGuide } = await import("../three/guide");
        if (stopped) return;
        const canvas = document.createElement("canvas");
        canvas.className = "absolute inset-0 h-full w-full";
        canvas.setAttribute("aria-hidden", "true");
        boxRef.current.append(canvas);
        const guide = createGuide(canvas, { name, view });
        guideRef.current = guide;
        const follow = (event) => {
          // In a conversation she keeps eye contact instead of watching the pointer.
          if (facingRef.current) return guide.look(0, 0);
          const box = canvas.getBoundingClientRect();
          guide.look((event.clientX - box.left - box.width / 2) / (window.innerWidth / 2), -(event.clientY - box.top - box.height * 0.25) / (window.innerHeight / 2));
        };
        const onVisibility = () => (document.hidden ? guide.stop() : guide.start());
        const resizer = new ResizeObserver(() => guide.resize());
        resizer.observe(canvas);
        window.addEventListener("pointermove", follow, { passive: true });
        document.addEventListener("visibilitychange", onVisibility);
        const lost = () => setReady(false);
        canvas.addEventListener("webglcontextlost", lost);
        clean = () => {
          resizer.disconnect();
          window.removeEventListener("pointermove", follow);
          document.removeEventListener("visibilitychange", onVisibility);
          canvas.removeEventListener("webglcontextlost", lost);
          guide.dispose();
          canvas.remove();
          guideRef.current = null;
        };
        if (enter) guide.enter(); else guide.act(actionRef.current);
        if (lips) guide.lipsFrom(lips);
        guide.start();
        setReady(true);
      } catch { /* the still picture stays */ }
    });
    return () => { stopped = true; clean(); setReady(false); };
  }, [visible, still, name, view]);

  const actionRef = useRef(action);
  actionRef.current = action;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    guideRef.current?.act(action);
  }, [action]);
  useEffect(() => { guideRef.current?.talk(talking); }, [talking, ready]);

  return (
    <div ref={boxRef} data-guide={ready ? "3d" : "still"} className={`relative ${className}`}>
      <img src={pictures[`../assets/guides/${name}-${view === "full" ? "full" : "half"}.webp`]} alt="" className={`h-full w-full object-contain transition-opacity duration-300 ${ready ? "opacity-0" : ""}`} />
    </div>
  );
}

export default Guide;
