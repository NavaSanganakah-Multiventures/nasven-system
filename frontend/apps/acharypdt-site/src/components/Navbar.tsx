import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Phone, X } from 'lucide-react';
import { NAV_LINKS, SITE } from '../data/site';
import { Emblem } from './Emblem';

export default function Navbar() {
  const [open, setOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const location = useLocation();

  React.useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <div className="bg-maroon text-ivory/90">
        <div className="container-page flex h-9 items-center justify-between gap-4 text-[11px] tracking-wide">
          <p className="hidden sm:block">यज्ञ आश्रम, ब्यावरा (म.प्र.) · वैदिक ज्योतिष एवं खगोलीय गणना</p>
          <p className="sm:hidden">वैदिक ज्योतिष · खगोलीय गणित</p>
          <a href={`tel:${SITE.phoneRaw}`} className="flex items-center gap-2 transition-colors hover:text-accent-contrast">
            <Phone size={12} />
            <span>{SITE.phone}</span>
          </a>
        </div>
      </div>

      <header
        className={`sticky top-0 z-50 border-b transition-all duration-300 ${
          scrolled
            ? 'border-ink/10 bg-ivory/90 shadow-[0_10px_30px_-24px] shadow-foreground/60 backdrop-blur-xl'
            : 'border-transparent bg-ivory/70 backdrop-blur-md'
        }`}
      >
        <div className="container-page flex h-[4.5rem] items-center justify-between gap-6">
          <Link to="/" className="group flex items-center gap-3" aria-label={SITE.name}>
            <span className="text-maroon transition-transform duration-500 group-hover:rotate-6">
              <Emblem className="h-10 w-10" />
            </span>
            <span className="leading-tight">
              <span className="block font-deva text-[14px] font-medium text-ink sm:text-base">
                <span className="sm:hidden">आचार्य धीरेन्द्र त्रिपाठी</span>
                <span className="hidden sm:inline">{SITE.name}</span>
              </span>
              <span className="hidden text-[9px] font-semibold uppercase tracking-[0.22em] text-ink-soft/80 sm:block">
                Vedic Astrologer · Astronomical Mathematician
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="मुख्य मेनू">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    isActive ? 'bg-cream text-maroon' : 'text-ink-soft hover:bg-cream/70 hover:text-ink'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <Link to="/booking" className="btn-primary ml-3 px-5 py-2.5">
              परामर्श बुक करें
            </Link>
          </nav>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/15 text-ink lg:hidden"
            aria-label={open ? 'मेनू बंद करें' : 'मेनू खोलें'}
            aria-expanded={open}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {open ? (
          <div className="border-t border-ink/10 bg-ivory lg:hidden">
            <nav className="container-page flex flex-col py-4" aria-label="मोबाइल मेनू">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    `rounded-xl px-4 py-3 text-sm font-medium ${
                      isActive ? 'bg-cream text-maroon' : 'text-ink-soft'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
              <Link to="/booking" className="btn-primary mt-3 w-full">
                परामर्श बुक करें
              </Link>
            </nav>
          </div>
        ) : null}
      </header>
    </>
  );
}
