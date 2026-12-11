import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, SUPABASE_ON } from '../supabase';
import { ymd, parseYmd } from '../booking';
import AdminContent from './AdminContent';
import AdminStats from './AdminStats';
import Logo from './Logo';
import { site } from '../siteConfig';

const STATUS = {
  pending: { label: 'À confirmer', cls: 'warn' },
  confirmed: { label: 'Confirmée', cls: 'ok' },
  completed: { label: 'Terminée', cls: 'done' },
  cancelled: { label: 'Annulée', cls: 'off' },
  no_show: { label: 'Absente', cls: 'warn' },
};
const VIEWS = [
  ['pending', 'À confirmer'],
  ['today', 'Aujourd’hui'],
  ['upcoming', 'À venir'],
  ['past', 'Passées'],
  ['all', 'Toutes'],
];

const hhmm = (t) => t.slice(0, 5).replace(':', 'h');
const endTime = (t, dur) => {
  const m = Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) + dur;
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}h${String(m % 60).padStart(2, '0')}`;
};
const dayLabel = (d, today) => {
  const diff = Math.round((parseYmd(d) - parseYmd(today)) / 86400000);
  const long = parseYmd(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  if (diff === 0) return `Aujourd’hui · ${long}`;
  if (diff === 1) return `Demain · ${long}`;
  if (diff === -1) return `Hier · ${long}`;
  return long;
};
const waNumber = (phone) => {
  let d = String(phone).replace(/[^\d+]/g, '');
  if (d.startsWith('+')) return d.slice(1).replace(/\D/g, '');
  d = d.replace(/\D/g, '');
  if (d.startsWith('00')) return d.slice(2);
  if (d.startsWith('0') && site.phoneCountryCode) return site.phoneCountryCode + d.slice(1);
  return d;
};
const waLink = (phone, text) => `https://wa.me/${waNumber(phone)}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
const when = (r) => {
  const d = parseYmd(r.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${d} à ${hhmm(r.time)}`;
};
const askText = (r) => `Bonjour ${r.name}, ici ${site.name}. Nous avons bien reçu votre demande de rendez-vous : ${r.service_name} avec ${r.stylist_name}, ${when(r)}.\n\nPouvez-vous nous confirmer que ce créneau vous convient ? Répondez « OUI » pour confirmer. Merci ! (réf. ${r.ref})`;
const confirmText = (r) => `Bonjour ${r.name}, votre rendez-vous chez ${site.name} est confirmé : ${r.service_name} avec ${r.stylist_name}, ${when(r)}.\n\nAdresse : ${site.address}\nPour modifier ou annuler, répondez simplement à ce message. À très bientôt ! (réf. ${r.ref})`;

function Login() {
  const [f, setF] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithPassword(f);
    if (error) setErr(/invalid/i.test(error.message) ? 'E-mail ou mot de passe incorrect.' : error.message);
    setBusy(false);
  };
  return (
    <div className="ad-login">
      <form className="ad-login__card" onSubmit={submit}>
        <a className="logo ad-login__logo" href="#/"><Logo /></a>
        <h1>Espace équipe</h1>
        <p className="ad-muted">Connectez-vous pour gérer les rendez-vous et le site.</p>
        <div className="ad-field">
          <label htmlFor="em">E-mail</label>
          <input id="em" type="email" required autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </div>
        <div className="ad-field">
          <label htmlFor="pw">Mot de passe</label>
          <div className="ad-pw">
            <input id="pw" type={show ? 'text' : 'password'} required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
            <button type="button" onClick={() => setShow(!show)}>{show ? 'Masquer' : 'Afficher'}</button>
          </div>
        </div>
        {err && <p className="ad-err" role="alert">{err}</p>}
        <button className="ad-btn ad-btn--block" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
        <a className="ad-back" href="#/">← Retour au site</a>
      </form>
    </div>
  );
}

function Reservations({ notify }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [view, setView] = useState('pending');
  const [q, setQ] = useState('');
  const [fStatus, setFStatus] = useState('');
  const today = ymd(new Date());

  const load = useCallback(async () => {
    setErr('');
    const since = ymd(new Date(Date.now() - 90 * 86400000));
    const { data, error } = await supabase.from('reservations').select('*').gte('date', since).order('date').order('time').limit(1000);
    if (error) setErr(error.message); else setRows(data);
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);

  const setStatus = async (r, s) => {
    const prev = rows;
    setRows(rows.map((x) => (x.id === r.id ? { ...x, status: s } : x)));
    const { error } = await supabase.from('reservations').update({ status: s }).eq('id', r.id);
    if (error) { setRows(prev); setErr(error.message); } else notify(`${r.name} : ${STATUS[s].label.toLowerCase()}`);
  };
  const remove = async (r) => {
    if (!window.confirm(`Supprimer définitivement le rendez-vous de ${r.name} ? Cette action est irréversible.\n(Pour garder une trace, utilisez plutôt « Annuler ».)`)) return;
    const { error } = await supabase.from('reservations').delete().eq('id', r.id);
    if (error) setErr(error.message); else { setRows(rows.filter((x) => x.id !== r.id)); notify('Rendez-vous supprimé'); }
  };

  const kpi = useMemo(() => {
    const live = (rows || []).filter((r) => r.status === 'confirmed' || r.status === 'pending');
    const week = ymd(new Date(Date.now() + 7 * 86400000));
    return {
      today: live.filter((r) => r.date === today).length,
      week: live.filter((r) => r.date >= today && r.date <= week).length,
      upcoming: live.filter((r) => r.date >= today).length,
      pending: (rows || []).filter((r) => r.status === 'pending' && r.date >= today).length,
      noshow: (rows || []).filter((r) => r.status === 'no_show').length,
    };
  }, [rows, today]);

  const list = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    let l = rows.filter((r) => {
      if (view === 'pending' && r.status !== 'pending') return false;
      if (view === 'today' && r.date !== today) return false;
      if (view === 'upcoming' && r.date < today) return false;
      if (view === 'past' && r.date >= today) return false;
      if (fStatus && r.status !== fStatus) return false;
      if (needle && !`${r.name} ${r.phone} ${r.email || ''} ${r.ref} ${r.service_name}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    if (view === 'past') l = [...l].reverse();
    return l;
  }, [rows, view, q, fStatus, today]);

  const groups = useMemo(() => {
    const m = new Map();
    list.forEach((r) => { if (!m.has(r.date)) m.set(r.date, []); m.get(r.date).push(r); });
    return [...m.entries()];
  }, [list]);

  return (
    <>
      <div className="ad-kpis">
        <button type="button" className={kpi.pending ? 'alert' : ''} onClick={() => setView('pending')}><b>{kpi.pending}</b><span>À confirmer</span></button>
        <button type="button" onClick={() => setView('today')}><b>{kpi.today}</b><span>Aujourd’hui</span></button>
        <button type="button" onClick={() => setView('upcoming')}><b>{kpi.upcoming}</b><span>À venir</span></button>
        <button type="button" onClick={() => { setView('all'); setFStatus('no_show'); }}><b>{kpi.noshow}</b><span>Absences (90 j)</span></button>
      </div>

      <div className="ad-toolbar">
        <div className="ad-seg" role="tablist">
          {VIEWS.map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={view === k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>
          ))}
        </div>
        <input className="ad-search" type="search" placeholder="Rechercher : nom, téléphone, référence…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" />
        <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} aria-label="Filtrer par statut">
          <option value="">Tous les statuts</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <button type="button" className="ad-btn ad-btn--ghost" onClick={load}>↻ Actualiser</button>
      </div>

      {err && <p className="ad-err">{err}</p>}
      {rows === null && !err && <div className="ad-skel">{[0, 1, 2].map((i) => <span key={i} />)}</div>}
      {rows && groups.length === 0 && (
        <div className="ad-empty">
          <strong>Aucun rendez-vous</strong>
          <span>{q || fStatus ? 'Aucun résultat pour ces filtres.' : view === 'today' ? 'Rien de prévu aujourd’hui.' : 'Rien à afficher pour cette vue.'}</span>
          {(q || fStatus) && <button type="button" className="ad-btn ad-btn--ghost" onClick={() => { setQ(''); setFStatus(''); }}>Effacer les filtres</button>}
        </div>
      )}

      {groups.map(([d, items]) => (
        <section key={d} className="ad-day">
          <h3>{dayLabel(d, today)} <small>{items.length} rdv</small></h3>
          {items.map((r) => (
            <article key={r.id} className={`ad-res st-${r.status}`}>
              <div className="ad-res__time">
                <strong>{hhmm(r.time)}</strong>
                <small>→ {endTime(r.time, r.duration)}</small>
              </div>
              <div className="ad-res__main">
                <div className="ad-res__top">
                  <strong>{r.name}</strong>
                  <span className={`ad-badge ${STATUS[r.status]?.cls}`}>{STATUS[r.status]?.label || r.status}</span>
                </div>
                <div className="ad-res__meta">{r.service_name} · {r.stylist_name} · {r.duration} min · <span className="ad-muted">#{r.ref}</span></div>
                {r.notes && <div className="ad-res__note">« {r.notes} »</div>}
                <div className="ad-res__contact">
                  <a href={`tel:${r.phone}`}>📞 {r.phone}</a>
                  <a href={waLink(r.phone)} target="_blank" rel="noreferrer">WhatsApp</a>
                  {r.email && <a href={`mailto:${r.email}`}>✉ {r.email}</a>}
                </div>
              </div>
              <div className="ad-res__actions">
                {r.status === 'pending' && (
                  <>
                    <button type="button" className="ad-btn ad-btn--sm" onClick={() => setStatus(r, 'confirmed')}>✓ Confirmer</button>
                    <a className="ad-btn ad-btn--sm ad-btn--wa" href={waLink(r.phone, askText(r))} target="_blank" rel="noreferrer">💬 Demander confirmation</a>
                    <button type="button" className="ad-btn ad-btn--sm ad-btn--ghost" onClick={() => { if (window.confirm(`Refuser la demande de ${r.name} ?`)) setStatus(r, 'cancelled'); }}>Refuser</button>
                  </>
                )}
                {r.status === 'confirmed' && (
                  <>
                    <a className="ad-btn ad-btn--sm ad-btn--wa" href={waLink(r.phone, confirmText(r))} target="_blank" rel="noreferrer">💬 Envoyer la confirmation</a>
                    <button type="button" className="ad-btn ad-btn--sm" onClick={() => setStatus(r, 'completed')}>✓ Terminée</button>
                    <button type="button" className="ad-btn ad-btn--sm ad-btn--ghost" onClick={() => setStatus(r, 'no_show')}>Absente</button>
                    <button type="button" className="ad-btn ad-btn--sm ad-btn--ghost" onClick={() => { if (window.confirm(`Annuler le rendez-vous de ${r.name} ?`)) setStatus(r, 'cancelled'); }}>Annuler</button>
                  </>
                )}
                {(r.status === 'completed' || r.status === 'cancelled' || r.status === 'no_show') && (
                  <button type="button" className="ad-btn ad-btn--sm ad-btn--ghost" onClick={() => setStatus(r, 'confirmed')}>↺ Rétablir</button>
                )}
                <button type="button" className="ad-del" onClick={() => remove(r)} aria-label={`Supprimer le rendez-vous de ${r.name}`}>Supprimer</button>
              </div>
            </article>
          ))}
        </section>
      ))}
    </>
  );
}

export default function Admin() {
  const [session, setSession] = useState(undefined);
  const [isAdmin, setIsAdmin] = useState(null);
  const [tab, setTab] = useState('reservations');
  const [toast, setToast] = useState('');
  const [adminErr, setAdminErr] = useState('');

  useEffect(() => {
    if (!SUPABASE_ON) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setIsAdmin(null); return; }
    supabase.rpc('is_admin').then(({ data, error }) => { setAdminErr(error ? error.message : ''); setIsAdmin(Boolean(data)); });
  }, [session]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  if (!SUPABASE_ON) return <div className="ad ad--center"><p className="ad-err">Supabase n’est pas configuré (voir .env.example).</p></div>;
  if (session === undefined) return <div className="ad ad--center"><p className="ad-muted">Chargement…</p></div>;
  if (!session) return <div className="ad"><Login /></div>;
  if (isAdmin === null) return <div className="ad ad--center"><p className="ad-muted">Vérification des accès…</p></div>;

  const tabs = [['reservations', 'Rendez-vous', '📅'], ['stats', 'Statistiques', '📊'], ['content', 'Contenu du site', '✎']];

  return (
    <div className="ad">
      <aside className="ad-side">
        <a className="logo ad-side__logo" href="#/"><Logo /></a>
        <nav>
          {tabs.map(([k, l, ic]) => (
            <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><i aria-hidden="true">{ic}</i>{l}</button>
          ))}
        </nav>
        <div className="ad-side__foot">
          <a href="#/" target="_blank" rel="noreferrer">Voir le site ↗</a>
          <span className="ad-muted">{session.user.email}</span>
          <button type="button" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
        </div>
      </aside>
      <main className="ad-main">
        <header className="ad-head">
          <h1>{tab === 'reservations' ? 'Rendez-vous' : tab === 'stats' ? 'Statistiques' : 'Contenu du site'}</h1>
        </header>
        {!isAdmin ? (
          <p className="ad-err">Ce compte n’est pas dans la liste de l’équipe. Ajoutez-le à la table <code>admins</code> (voir supabase/schema.sql).{adminErr && <><br />Détail technique : {adminErr}</>}<br />Connecté en tant que {session.user.email}</p>
        ) : tab === 'reservations' ? <Reservations notify={setToast} /> : tab === 'stats' ? <AdminStats /> : <AdminContent notify={setToast} />}
      </main>
      {toast && <div className="ad-toast" role="status">{toast}</div>}
    </div>
  );
}
