import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="border-t border-plum-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-4 text-sm text-ink-soft sm:px-6">
        <p>SheRise, built by Team Checkmates</p>
        <p className="flex gap-5">
          <Link to="/volunteer-dashboard" className="link py-2">Volunteer dashboard</Link>
          <Link to="/desk" className="link py-2">Support desk</Link>
        </p>
      </div>
    </footer>
  );
}

export default Footer;
