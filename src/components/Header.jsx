import Logo from './Logo';
import { useEffect, useState } from 'react';
import { site, services } from '../siteConfig';

export default function Header({ onBook }) {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 40);
      if (Math.abs(y - last) > 8) { setHidden(y > 500 && y > last); last = y; }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const close = () => setOpen(false);

  return (
    <header className={`header ${scrolled ? 'header--solid' : ''} ${hidden && !open ? 'header--hidden' : ''}`}>
      <div className="container header__inner">
        <a href="#top" className="logo" onClick={close}>
          <Logo />
        </a>

        <nav className={`nav ${open ? 'nav--open' : ''}`}>
          <div className="nav__item">
            <a href="#about" onClick={close}>À propos</a>
            <div className="nav__drop">
              <a href="#stylists" onClick={close}>Notre équipe</a>
              <a href="#salon" onClick={close}>Notre salon</a>
              <a href="#contact" onClick={close}>Infos &amp; contact</a>
            </div>
          </div>
          <div className="nav__item">
            <a href="#services" onClick={close}>Prestations</a>
            <div className="nav__drop">
              {services.map((s) => (
                <a key={s.id} href="#services" onClick={close}>{s.name}</a>
              ))}
            </div>
          </div>
          <a href="#contact" onClick={close}>Contact</a>
          <button className="btn btn--gold nav__cta" onClick={() => { close(); onBook(); }}>
            Prendre rendez-vous
          </button>
        </nav>

        <button className="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span /><span /><span />
        </button>
      </div>
    </header>
  );
}
