import { useEffect, useMemo, useState } from 'react';
import { site, services, stylists, MAX_DAYS_AHEAD } from '../siteConfig';
import { fetchBookedSlots, createBooking, BACKEND_READY } from '../api';
import { freeSlots, isOpen, ymd, parseYmd, pretty, toMin } from '../booking';
import Img from './Img';
import Logo from './Logo';

const STEPS = [
  { key: 'service', label: 'Prestation' },
  { key: 'stylist', label: 'Styliste' },
  { key: 'when', label: 'Date et heure' },
  { key: 'details', label: 'Coordonnées' },
];
const ANY = 'N’importe quel styliste';
const longDate = (d) => parseYmd(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

function downloadIcs({ service, stylist, date, time, duration, ref }) {
  const stamp = (d, t) => `${d.replaceAll('-', '')}T${t.replace(':', '')}00`;
  const end = (() => {
    const m = toMin(time) + duration;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  })();
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Salon//Reservation//FR', 'BEGIN:VEVENT',
    `UID:${ref}@salon`, `DTSTAMP:${stamp(ymd(new Date()), '00:00')}`,
    `DTSTART:${stamp(date, time)}`, `DTEND:${stamp(date, end)}`,
    `SUMMARY:${service} – ${site.name}`, `DESCRIPTION:Avec ${stylist}. Référence ${ref}.`,
    `LOCATION:${site.address}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = 'rendez-vous.ics';
  a.click();
  URL.revokeObjectURL(a.href);
}

const DIAL_CODE = '212'; // Maroc only for now
const cleanLocal = (v) => v.replace(/\D/g, '').replace(/^0+/, '');

const WEEK = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];

function Calendar({ days, date, onPick }) {
  const avail = useMemo(() => new Set(days), [days]);
  const first = parseYmd(days[0]);
  const last = parseYmd(days[days.length - 1]);
  const [view, setView] = useState(() => new Date(first.getFullYear(), first.getMonth(), 1));
  const y = view.getFullYear();
  const m = view.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const count = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const canPrev = new Date(y, m, 1) > new Date(first.getFullYear(), first.getMonth(), 1);
  const canNext = new Date(y, m + 1, 1) <= last;
  const today = ymd(new Date());
  return (
    <div className="cal">
      <div className="cal__head">
        <button type="button" onClick={() => setView(new Date(y, m - 1, 1))} disabled={!canPrev} aria-label="Mois précédent">‹</button>
        <strong>{view.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</strong>
        <button type="button" onClick={() => setView(new Date(y, m + 1, 1))} disabled={!canNext} aria-label="Mois suivant">›</button>
      </div>
      <div className="cal__grid" role="grid">
        {WEEK.map((w) => <span key={w} className="cal__dow">{w}</span>)}
        {cells.map((n, i) => {
          if (!n) return <span key={`e${i}`} />;
          const d = ymd(new Date(y, m, n));
          const ok = avail.has(d);
          return (
            <button
              type="button"
              key={d}
              disabled={!ok}
              className={`cal__day ${date === d ? 'on' : ''} ${d === today ? 'today' : ''}`}
              onClick={() => onPick(d)}
              aria-pressed={date === d}
              aria-label={longDate(d)}
            >{n}</button>
          );
        })}
      </div>
    </div>
  );
}

export default function BookingPage({ initialService, onClose }) {
  const [step, setStep] = useState(initialService ? 1 : 0);
  const [serviceId, setServiceId] = useState(initialService || '');
  const [stylistId, setStylistId] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', email: '', notes: '' });
  const [local, setLocal] = useState('');
  const setPhone = (l) => { setLocal(l); setForm((f) => ({ ...f, phone: cleanLocal(l) ? `+${DIAL_CODE}${cleanLocal(l)}` : '' })); };
  const [booked, setBooked] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [status, setStatus] = useState({ state: 'idle', msg: '' });

  const service = services.find((s) => s.id === serviceId);
  const stylist = stylists.find((s) => s.id === stylistId);
  const stylistName = stylist ? stylist.name : ANY;

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, []);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [step]);

  const days = useMemo(() => {
    const out = [];
    const d = new Date();
    for (let i = 0; i < MAX_DAYS_AHEAD; i++) {
      const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
      if (isOpen(x)) out.push(ymd(x));
    }
    return out;
  }, []);

  useEffect(() => {
    if (!date) return undefined;
    let cancel = false;
    setLoadingSlots(true);
    setTime('');
    fetchBookedSlots(date)
      .then((b) => !cancel && setBooked(b))
      .catch(() => !cancel && setBooked([]))
      .finally(() => !cancel && setLoadingSlots(false));
    return () => { cancel = true; };
  }, [date]);

  const slots = date && service ? freeSlots(date, service.duration, booked, stylistId) : [];
  const groups = [
    ['Matin', slots.filter((t) => toMin(t) < 720)],
    ['Après-midi', slots.filter((t) => toMin(t) >= 720 && toMin(t) < 1020)],
    ['Soir', slots.filter((t) => toMin(t) >= 1020)],
  ].filter(([, l]) => l.length);

  const canGo = [!!serviceId, true, !!date && !!time, true];
  const furthest = !serviceId ? 0 : !(date && time) ? 2 : 3;

  const waUrl = (ref) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(
    `🔔 Nouvelle demande de rendez-vous\n${form.name} · ${form.phone}\n${service.name} avec ${stylistName}\n${longDate(date)} à ${pretty(time)} (${service.duration} min)${form.notes ? `\nRemarque : ${form.notes}` : ''}\nRéf. ${ref}`,
  )}`;

  const submit = async (e) => {
    e.preventDefault();
    setStatus({ state: 'sending', msg: '' });
    // Open the WhatsApp tab right now (inside the click) so browsers don't block it.
    const wa = site.whatsapp ? window.open('', '_blank') : null;
    try {
      const res = await createBooking({
        service: service.name, serviceId: service.id, duration: service.duration,
        stylist: stylistId, stylistName, date, time, ...form, website: form.website || '',
      });
      if (wa) wa.location.href = waUrl(res.id);
      setStatus({ state: 'done', msg: res.id });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (wa) wa.close();
      setStatus({ state: 'error', msg: err.message });
    }
  };

  const Top = (
    <header className="bk-top">
      <a href="#/" className="logo" onClick={onClose}><Logo /></a>
      <a href="#/" className="link" onClick={onClose}>← Retour au site</a>
    </header>
  );

  if (status.state === 'done') {
    return (
      <div className="bk">
        {Top}
        <main className="bk-done">
          <div className="bk-done__icon">✓</div>
          <p className="eyebrow">Demande envoyée</p>
          <h1>Merci, <em>{form.name.split(' ')[0]}</em></h1>
          <dl className="bk-done__recap">
            <div><dt>Prestation</dt><dd>{service.name}</dd></div>
            <div><dt>Styliste</dt><dd>{stylistName}</dd></div>
            <div><dt>Date</dt><dd>{longDate(date)}</dd></div>
            <div><dt>Heure</dt><dd>{pretty(time)} · {service.duration} min</dd></div>
            <div><dt>Adresse</dt><dd>{site.address}</dd></div>
            <div><dt>Référence</dt><dd><strong>{status.msg}</strong></dd></div>
          </dl>
          <p className="muted">Votre demande est enregistrée. Le salon vous contactera pour <strong>confirmer</strong> ce rendez-vous (WhatsApp ou téléphone).</p>
          <div className="bk-done__actions">
            <button className="btn btn--dark" onClick={() => downloadIcs({ service: service.name, stylist: stylistName, date, time, duration: service.duration, ref: status.msg })}>
              Ajouter au calendrier
            </button>
            {site.whatsapp && (
              <a
                className="btn btn--gold"
                target="_blank"
                rel="noreferrer"
                href={waUrl(status.msg)}
              >
                Envoyer sur WhatsApp au salon
              </a>
            )}
            <a className="btn btn--ghost-dark" href="#/" onClick={onClose}>Retour à l’accueil</a>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="bk">
      {Top}
      <div className="bk-wrap">
        <div className="bk-intro">
          <p className="eyebrow">Réservation en ligne</p>
          <h1>Prendre <em>rendez-vous</em></h1>
        </div>

        <ol className="bk-steps" aria-label="Étapes">
          {STEPS.map((s, i) => (
            <li key={s.key} className={i === step ? 'on' : i < step ? 'past' : ''}>
              <button disabled={i > furthest} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
                <span className="bk-steps__n">{i < step ? '✓' : i + 1}</span>
                <span className="bk-steps__l">{s.label}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="bk-grid">
          <section className="bk-main" key={step}>
            {!BACKEND_READY && (
              <p className="warn">Mode démo : le système de réservation n’est pas encore connecté (voir README → VITE_SUPABASE_URL).</p>
            )}

            {step === 0 && (
              <>
                <h2>Choisissez votre prestation</h2>
                <div className="bk-cards">
                  {services.map((s) => (
                    <button key={s.id} className={`bk-card ${serviceId === s.id ? 'on' : ''}`} aria-pressed={serviceId === s.id}
                      onClick={() => { setServiceId(s.id); setTime(''); setStep(1); }}>
                      <span className="bk-card__img"><Img src={s.image} label="" /></span>
                      <span className="bk-card__body">
                        <strong>{s.name}</strong>
                        <small>{s.desc}</small>
                        <span className="bk-card__meta">{s.duration} min · {s.price}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <h2>Avec qui souhaitez-vous venir&nbsp;?</h2>
                <div className="bk-people">
                  <button className={`bk-person ${stylistId === '' ? 'on' : ''}`} aria-pressed={stylistId === ''} onClick={() => { setStylistId(''); setTime(''); setStep(2); }}>
                    <span className="bk-person__img bk-person__any">✦</span>
                    <strong>{ANY}</strong>
                    <small>Plus de créneaux disponibles</small>
                  </button>
                  {stylists.map((s) => (
                    <button key={s.id} className={`bk-person ${stylistId === s.id ? 'on' : ''}`} aria-pressed={stylistId === s.id} onClick={() => { setStylistId(s.id); setTime(''); setStep(2); }}>
                      <span className="bk-person__img"><Img src={s.image} label="" /></span>
                      <strong>{s.name}</strong>
                      <small>{s.specialty}</small>
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <h2>Choisissez le jour et l’heure</h2>
                <Calendar days={days} date={date} onPick={setDate} />

                {!date && <p className="muted bk-hint">Sélectionnez une date pour voir les horaires disponibles.</p>}
                {date && (
                  <div className="bk-slots">
                    <h3>{longDate(date)}</h3>
                    {loadingSlots ? (
                      <div className="bk-skel">{Array.from({ length: 8 }, (_, i) => <span key={i} />)}</div>
                    ) : groups.length ? groups.map(([label, list]) => (
                      <div key={label} className="bk-slots__group">
                        <h4>{label}</h4>
                        <div className="bk-slots__list">
                          {list.map((t) => (
                            <button key={t} className={`bk-slot ${time === t ? 'on' : ''}`} aria-pressed={time === t} onClick={() => setTime(t)}>{pretty(t)}</button>
                          ))}
                        </div>
                      </div>
                    )) : <p className="muted">Aucun créneau libre ce jour-là : veuillez choisir une autre date.</p>}
                  </div>
                )}
              </>
            )}

            {step === 3 && (
              <form className="bk-form" onSubmit={submit}>
                <h2>Vos coordonnées</h2>
                <div className="bk-form__row">
                  <label>Nom complet *<input required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                  <label>Téléphone (WhatsApp) *
                    <span className="bk-phone">
                      <span className="bk-phone__code">🇲🇦 +212</span>
                      <input required type="tel" inputMode="tel" autoComplete="tel-national" placeholder="6 12 34 56 78" pattern="[0-9 .\-]{6,}" value={local} onChange={(e) => setPhone(e.target.value)} />
                    </span>
                    <span className="opt">Saisissez votre numéro sans l’indicatif, par exemple 06 12 34 56 78 (Maroc).</span>
                  </label>
                </div>
                <label>E-mail <em className="opt">(facultatif)</em><input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
                <label>Remarques <em className="opt">(facultatif)</em><textarea rows="3" placeholder="Longueur, inspiration, allergies…" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
                <input className="hp" tabIndex="-1" autoComplete="off" aria-hidden="true" onChange={(e) => setForm({ ...form, website: e.target.value })} />
                {status.state === 'error' && <p className="err" role="alert">{status.msg}</p>}
                <button className="btn btn--gold btn--block" disabled={status.state === 'sending'}>
                  {status.state === 'sending' ? 'Envoi…' : 'Envoyer ma demande'}
                </button>
                <p className="bk-form__note">Aucun paiement en ligne : vous réglez au salon. Annulation ou changement possible en nous contactant.</p>
              </form>
            )}

            <div className="bk-nav">
              {step > 0 ? <button className="link" onClick={() => setStep(step - 1)}>← Retour</button> : <span />}
              {step < 3 && step > 0 && (
                <button className="btn btn--dark" disabled={!canGo[step]} onClick={() => setStep(step + 1)}>Continuer</button>
              )}
            </div>
          </section>

          <aside className="bk-sum" aria-label="Récapitulatif">
            <h3>Votre rendez-vous</h3>
            <div className="bk-sum__img">{service ? <Img src={service.image} label="" /> : <span>✦</span>}</div>
            <dl>
              <div><dt>Prestation</dt><dd>{service ? <>{service.name}<small>{service.duration} min · {service.price}</small></> : <i>À choisir</i>}</dd>{serviceId && <button className="link" onClick={() => setStep(0)}>Modifier</button>}</div>
              <div><dt>Styliste</dt><dd>{serviceId && step > 0 ? stylistName : <i>À choisir</i>}</dd>{serviceId && <button className="link" onClick={() => setStep(1)}>Modifier</button>}</div>
              <div><dt>Date et heure</dt><dd>{date && time ? <>{longDate(date)}<small>{pretty(time)}</small></> : <i>À choisir</i>}</dd>{date && <button className="link" onClick={() => setStep(2)}>Modifier</button>}</div>
            </dl>
            <p className="bk-sum__addr">{site.address}</p>
          </aside>
        </div>
      </div>
    </div>
  );
}
