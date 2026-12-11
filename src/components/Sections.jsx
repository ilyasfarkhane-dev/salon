import { useEffect, useRef, useState } from 'react';
import Img from './Img';
import {
  site, hero, story, services, stylists, levels,
  clientPhotos, salonPhotos, hours,
} from '../siteConfig';

const LEVEL_CLASS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'emerald', 'ruby'];

export function Hero({ onBook }) {
  const [videoFailed, setVideoFailed] = useState(false);
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return (
    <section className="hero" id="top">
      {site.heroVideo && !videoFailed && !reduceMotion ? (
        <video
          className="hero__media"
          src={site.heroVideo}
          poster={site.heroImage || undefined}
          autoPlay muted loop playsInline preload="auto"
          onError={() => setVideoFailed(true)}
        />
      ) : site.heroImage ? (
        <img className="hero__media" src={site.heroImage} alt="" />
      ) : (
        <div className="hero__media hero__media--ph" />
      )}
      <div className="hero__overlay" />
      <div className="container hero__content">
        <p className="eyebrow eyebrow--light">{site.tagline}</p>
        <h1 aria-label={`${hero.title} ${hero.highlight}`}>
          {hero.title.split(' ').map((w, i) => (
            <span className="w" aria-hidden="true" key={`t${i}`}><span style={{ '--i': i }}>{w}&nbsp;</span></span>
          ))}
          <em>
            {hero.highlight.split(' ').map((w, i) => (
              <span className="w" aria-hidden="true" key={`h${i}`}>
                <span style={{ '--i': hero.title.split(' ').length + i }}>{w}&nbsp;</span>
              </span>
            ))}
          </em>
        </h1>
        <div className="hero__actions">
          <button className="btn btn--gold" onClick={onBook}>Réserver en ligne</button>
          <a className="btn btn--ghost" href="#services">Découvrir nos prestations</a>
        </div>
      </div>
      <span className="hero__side" aria-hidden="true">{site.tagline}</span>
      <button className="hero__badge" onClick={onBook} aria-label="Réserver en ligne">
        <svg viewBox="0 0 140 140" aria-hidden="true">
          <defs><path id="circ" d="M70,70 m-55,0 a55,55 0 1,1 110,0 a55,55 0 1,1 -110,0" /></defs>
          <text><textPath href="#circ" textLength="338" lengthAdjust="spacing">Prenez rendez-vous ·</textPath></text>
        </svg>
        <b>→</b>
      </button>
      <a href="#about" className="hero__scroll" aria-label="Découvrir">Défiler<i /></a>
    </section>
  );
}

export function Marquee() {
  const items = [...services, ...services].map((s) => s.name);
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee__track">
        {[...items, ...items].map((n, i) => <span key={i}>{n}</span>)}
      </div>
    </div>
  );
}

// Image inside a clipped frame that drifts as you scroll.
function Frame({ src, label, ar, speed = 0.08, className = '' }) {
  return (
    <div className={`frame ${className}`} style={ar ? { '--ar': ar } : undefined}>
      <div className="frame__in" data-parallax={speed}>
        <Img src={src} label={label} />
      </div>
    </div>
  );
}

export function Story() {
  return (
    <section className="section" id="about">
      <div className="container split">
        <div data-stagger="up">
          <p className="eyebrow">{story.eyebrow}</p>
          <h2>{story.title}</h2>
          <p className="lead">{story.text}</p>
          <div className="stats">
            {story.stats.map((s) => (
              <div key={s.label} className="stat">
                <strong data-count={s.value}>{s.value}</strong>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="split__media" data-reveal="right">
          <Frame src={site.storyImage} label="Notre salon" ar="4/5" speed={0.1} className="split__img" />
        </div>
      </div>
    </section>
  );
}

const pad = (n) => String(n).padStart(2, '0');

export function Services({ onBook }) {
  const [active, setActive] = useState(0);
  const items = useRef([]);

  // On scroll, the service crossing the middle of the screen becomes the active one.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (en.isIntersecting) setActive(Number(en.target.dataset.i));
      }),
      { rootMargin: '-45% 0px -45% 0px' },
    );
    items.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section className="section section--cream" id="services">
      <div className="container">
        <div className="section__head" data-stagger="up">
          <p className="eyebrow">Notre savoir-faire</p>
          <h2>Un art pour <em>chaque</em> chevelure</h2>
        </div>
        <div className="showcase">
          <div className="showcase__media" aria-hidden="true">
            <div className="showcase__frame">
              {services.map((s, i) => (
                <div key={s.id} className={`showcase__img ${i === active ? 'on' : ''}`}>
                  <Img src={s.image} label="" />
                </div>
              ))}
              <span className="showcase__count"><b>{pad(active + 1)}</b> / {pad(services.length)}</span>
            </div>
          </div>
          <ol className="showcase__list" data-stagger="up">
            {services.map((s, i) => (
              <li
                key={s.id}
                data-i={i}
                ref={(el) => { items.current[i] = el; }}
                data-active={i === active}
                onMouseEnter={() => setActive(i)}
              >
                <div className="showcase__thumb"><Img src={s.image} label={s.name} /></div>
                <span className="showcase__n">{pad(i + 1)}</span>
                <div className="showcase__body">
                  <h3>{s.name}</h3>
                  <p>{s.desc}</p>
                  <div className="showcase__meta">
                    <span>{s.price} · {s.duration} min</span>
                    <button className="link" onClick={() => onBook(s.id)}>Réserver →</button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export function Gallery() {
  return (
    <section className="section">
      <div className="container">
        <div className="section__head section__head--row" data-stagger="up">
          <h2>Nous coupons les cheveux, <em>pas les coins.</em></h2>
          <a href="#services" className="link">En savoir plus →</a>
        </div>
        <div className="gallery" data-stagger="mask">
          {clientPhotos.map((src, i) => (
            <Frame key={i} src={src} label={`Cliente ${i + 1}`} speed={i % 2 ? 0.14 : 0.06} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function Stylists() {
  return (
    <section className="section section--cream" id="stylists">
      <div className="container">
        <div className="section__head" data-stagger="up">
          <p className="eyebrow">Faites connaissance avec nos stylistes</p>
          <h2>Un savoir-faire spécialisé à chaque niveau</h2>
          <p className="lead">
            Notre équipe est organisée en {levels.length} niveaux, des jeunes stylistes talentueux aux
            maîtres coloristes, pour répondre à chaque prestation et à chaque budget.
          </p>
        </div>
        <div className="stylists" data-stagger="up">
          {stylists.map((s) => (
            <article key={s.id} className="stylist">
              <Frame src={s.image} label={s.name} ar="3/4" speed={0.05} />
              <span className={`badge badge--${LEVEL_CLASS[s.level - 1]}`}>
                Niveau {s.level} · {levels[s.level - 1]}
              </span>
              <h3>{s.name}</h3>
              <p>{s.specialty}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Salon() {
  return (
    <section className="section" id="salon">
      <div className="container">
        <div className="section__head" data-stagger="up">
          <p className="eyebrow">Notre salon</p>
          <h2>Entrez, <em>installez-vous</em></h2>
        </div>
        <div className="grid grid--3" data-stagger="zoom">
          {salonPhotos.map((p) => (
            <Frame key={p.label} src={p.image} label={p.label} ar="4/3" speed={0.07} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function Newsletter() {
  const [done, setDone] = useState(false);
  return (
    <section className="section section--gold">
      <div className="container narrow center" data-stagger="up">
        <h2>Restez <em>informé(e)</em></h2>
        <p>Tendances, promotions et conseils de coiffage, directement dans votre boîte mail.</p>
        {done ? (
          <p className="ok">Merci ! Vous êtes bien inscrit(e).</p>
        ) : (
          <form className="newsletter" onSubmit={(e) => { e.preventDefault(); setDone(true); }}>
            <input type="email" required placeholder="Votre e-mail" aria-label="E-mail" />
            <button className="btn btn--dark">S’inscrire</button>
            <label className="consent">
              <input type="checkbox" required /> J’accepte de recevoir des e-mails.
            </label>
          </form>
        )}
      </div>
    </section>
  );
}

export function ClosingCta({ onBook }) {
  return (
    <section
      className="cta"
      style={site.ctaImage ? { backgroundImage: `linear-gradient(rgba(28,25,23,.78), rgba(28,25,23,.78)), url(${site.ctaImage})` } : undefined}
    >
      <div className="container cta__inner" data-stagger="up">
        <h2>{hero.title} <em>{hero.highlight}</em></h2>
        <button className="btn btn--gold" onClick={onBook}>Réserver en ligne</button>
      </div>
    </section>
  );
}

const fmt = (t) => {
  const [h, m] = t.split(':').map(Number);
  return `${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}`;
};

function openStatus() {
  const now = new Date();
  const h = hours.find((x) => x.day === now.getDay());
  const cur = now.getHours() * 60 + now.getMinutes();
  const mins = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
  if (h && h.open && cur >= mins(h.open) && cur < mins(h.close)) return { open: true, text: `Ouvert · ferme à ${fmt(h.close)}` };
  return { open: false, text: 'Fermé actuellement' };
}

export function Footer({ onBook }) {
  const today = new Date().getDay();
  const status = openStatus();
  return (
    <footer className="footer" id="contact">
      <div className="container footer__grid">
        <div>
          <h4>Horaires du salon</h4>
          <p className={`status ${status.open ? 'status--open' : ''}`}><i />{status.text}</p>
          <ul className="hours">
            {hours.map((h) => (
              <li key={h.day} className={h.day === today ? 'today' : undefined}>
                <span>{h.label}</span>
                <span>{h.open ? `${fmt(h.open)} – ${fmt(h.close)}` : 'Fermé'}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">Les horaires peuvent varier sur rendez-vous. Demandez-nous des créneaux plus tôt ou plus tard.</p>
        </div>
        <div>
          <h4>Menu</h4>
          <ul className="links">
            <li><a href="#about">À propos</a></li>
            <li><a href="#services">Prestations</a></li>
            <li><a href="#stylists">Notre équipe</a></li>
          </ul>
        </div>
        <div>
          <h4>Réservation 24h/24</h4>
          <button className="btn btn--gold" onClick={onBook}>Réserver en ligne</button>
          <h4 className="mt">Nous rendre visite</h4>
          <p>{site.address}</p>
          <a className="link" href={site.mapsUrl} target="_blank" rel="noreferrer">Itinéraire →</a>
          {site.phone && <p><a className="footer__tel" href={`tel:${site.phone}`}>{site.phone}</a></p>}
        </div>
        <div>
          <h4>Suivez-nous</h4>
          <ul className="links">
            <li><a href={site.instagram} target="_blank" rel="noreferrer">Instagram</a></li>
            <li><a href={site.facebook} target="_blank" rel="noreferrer">Facebook</a></li>
          </ul>
        </div>
      </div>
      <img className="footer__logo" src="/brand/logo.png" alt={site.name} width="260" />
      <div className="container footer__bottom">
        <span>© {new Date().getFullYear()} {site.name}</span>
        <button type="button" className="totop" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Haut de page ↑</button>
      </div>
    </footer>
  );
}
