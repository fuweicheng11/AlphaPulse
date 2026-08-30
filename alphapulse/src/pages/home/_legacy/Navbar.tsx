import { useEffect, useState } from "react";

const navLinks = [
  { label: "Dashboard", href: "#dashboard" },
  { label: "Market", href: "#market" },
  { label: "StockDetail", href: "#stock-detail" },
  { label: "Macro", href: "#macro" },
  { label: "Reports", href: "#reports" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled
          ? "bg-white/80 backdrop-blur-xl border-b border-neutral-200/70"
          : "bg-transparent"
      }`}
    >
      <div className="relative px-6 md:px-10 lg:px-14 h-16 md:h-20 flex items-center justify-between">
        <div></div>

        <nav
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 hidden md:flex items-center gap-1 backdrop-blur-md rounded-full px-2 py-1.5 transition-colors ${
            scrolled
              ? "bg-[#0a0a0a]/80 border border-white/10"
              : "bg-white/10 border border-white/20"
          }`}
        >
          {navLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className={`px-4 py-1.5 text-[13px] font-medium rounded-full transition-colors whitespace-nowrap ${
                scrolled
                  ? "text-white/70 hover:text-white hover:bg-white/10"
                  : "text-white/90 hover:text-white hover:bg-white/15"
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>



        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className={`md:hidden w-10 h-10 flex items-center justify-center rounded-full transition-colors ${
            scrolled
              ? "border border-white/15 bg-[#0a0a0a]/80 text-white"
              : "border border-white/25 bg-white/10 text-white"
          }`}
          aria-label="menu"
        >
          <i className={`${menuOpen ? "ri-close-line" : "ri-menu-line"} text-lg`}></i>
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden bg-[#0a0a0a]/95 border-t border-white/10 px-6 py-4">
          {navLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="block py-3 text-sm font-medium text-white/70 border-b border-white/10 last:border-0"
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </a>
          ))}

        </div>
      )}
    </header>
  );
}