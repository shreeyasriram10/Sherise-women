import { NavLink } from "react-router-dom";

const navItems = [
  { label: "Home", to: "/" },
  { label: "Health & Voice", to: "/health" },
  { label: "Volunteer", to: "/volunteer" },
  { label: "Volunteer Register", to: "/volunteer-register" },
  { label: "Volunteer Dashboard", to: "/volunteer-dashboard" },
  { label: "Government", to: "/government" }
];

function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/60 bg-white/55 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-2 sm:px-6 lg:px-8">
        <div>
          <p className="text-xl font-extrabold tracking-tight text-purple-800">SheRise</p>
          <p className="text-xs text-gray-600">A safe support space made for women</p>
        </div>
        <nav className="hidden gap-2 md:flex">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-full px-4 py-2 text-sm font-semibold transition ${
                  isActive
                    ? "bg-purple-200 text-purple-800 shadow-[0_8px_20px_rgba(168,85,247,0.15)]"
                    : "text-purple-700 hover:bg-white/70"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
      <nav className="mx-auto flex w-full max-w-6xl gap-2 overflow-x-auto px-4 pb-2 md:hidden sm:px-6 lg:px-8">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition ${
                isActive ? "bg-purple-200 text-purple-800" : "bg-white/70 text-purple-700"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}

export default Navbar;