import Icon from "./Icon";

/** The coloured top of a page: a picture, a title and one line, so each page looks different at a glance. */
function Banner({ icon, colour, title, text, children, className = "" }) {
  return (
    <header className={`relative overflow-hidden rounded-[2rem] p-6 text-white shadow-lift sm:p-8 ${colour} ${className}`}>
      <span className="pointer-events-none absolute -right-10 -top-14 h-48 w-48 rounded-full bg-white/10" aria-hidden="true" />
      <span className="pointer-events-none absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-marigold-300/20" aria-hidden="true" />
      <div className="relative flex flex-col items-start gap-3 sm:flex-row sm:gap-6">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 sm:h-20 sm:w-20"><Icon name={icon} className="h-9 w-9 sm:h-12 sm:w-12" /></span>
        <div className="w-full min-w-0"><h1 className="!text-[1.7rem] !text-white sm:!text-4xl">{title}</h1>{text ? <p className="mt-2 max-w-[60ch] text-lg leading-relaxed">{text}</p> : null}{children}</div>
      </div>
    </header>
  );
}
export default Banner;
