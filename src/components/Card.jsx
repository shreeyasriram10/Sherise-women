function Card({ title, icon, description, children, className = "", onClick }) {
  const isInteractive = typeof onClick === "function";

  return (
    <section
      className={`soft-panel rounded-2xl border border-white/60 p-6 shadow-lg transition duration-300 hover:scale-105 hover:shadow-soft ${
        isInteractive ? "focus:outline-none focus:ring-2 focus:ring-sherise-berry/50" : ""
      } ${className}`}
      onClick={onClick}
      onKeyDown={(event) => {
        if (!isInteractive) {
          return;
        }

        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
        }
      }}
      role={isInteractive ? "button" : undefined}
      tabIndex={isInteractive ? 0 : undefined}
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="text-2xl" aria-hidden="true">
          {icon}
        </span>
        <h3 className="text-xl font-bold text-slate-800">{title}</h3>
      </div>
      {description ? <p className="mb-4 text-sm leading-relaxed text-slate-600">{description}</p> : null}
      {children}
    </section>
  );
}

export default Card;