import { useSearchParams } from "react-router-dom";

/** Tabs that live in the address, so the Back button and links such as ?tab=updates work. */
export function useTab(names) {
  const [params, setParams] = useSearchParams();
  const wanted = params.get("tab");
  const open = params.get("open") ?? "";
  return { tab: names.includes(wanted) ? wanted : names[0], open, go: (tab, id) => setParams(id ? { tab, open: id } : { tab }) };
}
function Tabs({ tabs, current, onChange, label }) {
  return (
    <nav aria-label={label} className="glass sticky top-[66px] z-20 flex gap-1 overflow-x-auto !rounded-full p-1.5">
      {tabs.map(([id, name, count]) => (
        <button key={id} type="button" aria-current={current === id ? "page" : undefined} onClick={() => onChange(id)}
          className={`flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full px-4 font-semibold transition ${current === id ? "bg-plum-700 text-white" : "text-plum-800 hover:bg-plum-100"}`}>
          {name}
          {count ? <span className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-sm ${current === id ? "bg-white text-plum-800" : "bg-alert-600 text-white"}`}>{count}</span> : null}
        </button>
      ))}
    </nav>
  );
}
export default Tabs;
