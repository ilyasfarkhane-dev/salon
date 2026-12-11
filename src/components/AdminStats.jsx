import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { ymd, parseYmd } from '../booking';
import { services } from '../siteConfig';

const PERIODS = [
  { k: '7', l: '7 jours', days: 7 },
  { k: '30', l: '30 jours', days: 30 },
  { k: '90', l: '90 jours', days: 90 },
  { k: '365', l: '12 mois', days: 365 },
  { k: 'next', l: '30 prochains jours', days: 30, future: true },
];
const DOW = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const DOW_LONG = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const STATUS = {
  pending: ['À confirmer', '#d89a2b'],
  confirmed: ['Confirmées', '#b4623a'],
  completed: ['Terminées', '#4f8a56'],
  cancelled: ['Annulées', '#9d9088'],
  no_show: ['Absences', '#7a1f2d'],
};

const addDays = (d, n) => { const x = parseYmd(d); x.setDate(x.getDate() + n); return ymd(x); };
const dowIdx = (d) => (parseYmd(d).getDay() + 6) % 7; // Monday = 0
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const num = (n) => new Intl.NumberFormat('fr-FR').format(Math.round(n));
const priceOf = (id) => {
  const p = services.find((s) => s.id === id)?.price || '';
  const m = p.match(/(\d+(?:[.,]\d+)?)/);
  return m ? Number(m[1].replace(',', '.')) : 0;
};
const CURRENCY = (services[0]?.price || '').replace(/^.*?\d+(?:[.,]\d+)?/, '').trim() || '$';
const money = (n) => `${num(n)} ${CURRENCY}`;

function metrics(rows) {
  const live = rows.filter((r) => r.status === 'confirmed' || r.status === 'completed');
  const revenue = live.reduce((t, r) => t + priceOf(r.service_id), 0);
  const handled = rows.filter((r) => r.status !== 'pending').length;
  return {
    total: rows.length,
    live: live.length,
    revenue,
    avgTicket: live.length ? revenue / live.length : 0,
    cancelRate: pct(rows.filter((r) => r.status === 'cancelled').length, handled),
    noShowRate: pct(rows.filter((r) => r.status === 'no_show').length, handled),
    hours: live.reduce((t, r) => t + r.duration, 0) / 60,
    clients: new Set(live.map((r) => r.phone)).size,
  };
}

function Delta({ cur, prev, invert, suffix = '%' }) {
  if (prev === undefined || prev === null) return null;
  if (!prev && !cur) return <span className="st-delta">—</span>;
  const diff = prev ? Math.round(((cur - prev) / prev) * 100) : 100;
  const good = invert ? diff <= 0 : diff >= 0;
  return <span className={`st-delta ${diff === 0 ? '' : good ? 'up' : 'down'}`}>{diff > 0 ? '▲' : diff < 0 ? '▼' : '='} {Math.abs(diff)}{suffix}</span>;
}

function Kpi({ label, value, sub, children }) {
  return (
    <div className="st-kpi">
      <span>{label}</span>
      <b>{value}</b>
      <small>{sub}{children}</small>
    </div>
  );
}

function Bars({ data, fmt = num, color = 'var(--gold)' }) {
  const W = 800; const H = 230; const L = 44; const B = 28; const T = 12;
  const max = Math.max(1, ...data.map((d) => d.v));
  const top = (() => { const p = 10 ** Math.floor(Math.log10(max)); return Math.ceil(max / p) * p; })();
  const bw = (W - L) / data.length;
  const step = Math.ceil(data.length / 10);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="st-svg" role="img" aria-label="Graphique">
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const y = T + (H - B - T) * (1 - t);
        return <g key={t}><line x1={L} x2={W} y1={y} y2={y} stroke="#e8dfd2" /><text x={L - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#8b7d73">{fmt(top * t)}</text></g>;
      })}
      {data.map((d, i) => {
        const h = ((H - B - T) * d.v) / top;
        return (
          <g key={d.x}>
            <rect x={L + i * bw + bw * 0.14} y={H - B - h} width={Math.max(2, bw * 0.72)} height={h} rx="3" fill={color}><title>{`${d.label} : ${fmt(d.v)}`}</title></rect>
            {i % step === 0 && <text x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#8b7d73">{d.tick}</text>}
          </g>
        );
      })}
    </svg>
  );
}

function Heat({ cells, hours }) {
  const max = Math.max(1, ...cells.flat());
  return (
    <div className="st-heat" style={{ gridTemplateColumns: `38px repeat(${hours.length}, 1fr)` }}>
      <span />
      {hours.map((h) => <span key={h} className="st-heat__h">{h}h</span>)}
      {DOW.map((d, di) => (
        <div key={d} style={{ display: 'contents' }}>
          <span className="st-heat__d">{d}</span>
          {hours.map((h, hi) => {
            const v = cells[di][hi];
            return <span key={h} className="st-heat__c" style={{ background: v ? `rgba(180,98,58,${0.15 + (0.85 * v) / max})` : '#f3ede4', color: v / max > 0.55 ? '#fff' : '#6c5d52' }} title={`${DOW_LONG[di]} ${h}h : ${v} rdv`}>{v || ''}</span>;
          })}
        </div>
      ))}
    </div>
  );
}

function Rank({ items, fmt = num, unit }) {
  const max = Math.max(1, ...items.map((i) => i.v));
  if (!items.length) return <p className="ad-muted">Pas encore de données.</p>;
  return (
    <ul className="st-rank">
      {items.map((i) => (
        <li key={i.k}>
          <div><strong>{i.k}</strong><span>{fmt(i.v)}{unit ? ` ${unit}` : ''}{i.sub ? <em> · {i.sub}</em> : null}</span></div>
          <i style={{ width: `${(i.v / max) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}

function Donut({ parts }) {
  const total = parts.reduce((t, p) => t + p.v, 0);
  const R = 52; const C = 2 * Math.PI * R;
  let off = 0;
  return (
    <div className="st-donut">
      <svg viewBox="0 0 140 140" role="img" aria-label="Répartition des statuts">
        <circle cx="70" cy="70" r={R} fill="none" stroke="#f0e8dc" strokeWidth="22" />
        {total > 0 && parts.filter((p) => p.v).map((p) => {
          const len = (p.v / total) * C;
          const el = <circle key={p.k} cx="70" cy="70" r={R} fill="none" stroke={p.c} strokeWidth="22" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)"><title>{`${p.k} : ${p.v}`}</title></circle>;
          off += len;
          return el;
        })}
        <text x="70" y="66" textAnchor="middle" fontSize="22" fontFamily="serif" fill="#17110f">{total}</text>
        <text x="70" y="84" textAnchor="middle" fontSize="10" fill="#8b7d73">demandes</text>
      </svg>
      <ul>
        {parts.map((p) => <li key={p.k}><i style={{ background: p.c }} />{p.k}<b>{p.v}</b><span>{pct(p.v, total)}%</span></li>)}
      </ul>
    </div>
  );
}

export default function AdminStats() {
  const [all, setAll] = useState(null);
  const [err, setErr] = useState('');
  const [period, setPeriod] = useState('30');
  const [metric, setMetric] = useState('count');
  const today = ymd(new Date());

  useEffect(() => {
    const since = addDays(today, -800);
    supabase.from('reservations').select('*').gte('date', since).order('date').limit(10000)
      .then(({ data, error }) => { if (error) setErr(error.message); else setAll(data); });
  }, [today]);

  const P = PERIODS.find((p) => p.k === period);
  const range = useMemo(() => {
    if (P.future) return { from: today, to: addDays(today, P.days) };
    return { from: addDays(today, -(P.days - 1)), to: today };
  }, [P, today]);
  const prevRange = P.future ? null : { from: addDays(range.from, -P.days), to: addDays(range.from, -1) };

  const data = useMemo(() => {
    if (!all) return null;
    const inR = (r, g) => r.date >= g.from && r.date <= g.to;
    const rows = all.filter((r) => inR(r, range));
    const prevRows = prevRange ? all.filter((r) => inR(r, prevRange)) : null;
    const cur = metrics(rows);
    const prev = prevRows ? metrics(prevRows) : null;
    const live = rows.filter((r) => r.status === 'confirmed' || r.status === 'completed');

    // time series
    const days = [];
    for (let d = range.from; d <= range.to; d = addDays(d, 1)) days.push(d);
    const bucketBy = days.length > 120 ? 'month' : days.length > 45 ? 'week' : 'day';
    const buckets = new Map();
    days.forEach((d) => {
      const x = parseYmd(d);
      let key; let label; let tick;
      if (bucketBy === 'month') { key = d.slice(0, 7); label = x.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); tick = x.toLocaleDateString('fr-FR', { month: 'short' }); }
      else if (bucketBy === 'week') { const m = addDays(d, -dowIdx(d)); key = m; label = `Semaine du ${parseYmd(m).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`; tick = parseYmd(m).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); }
      else { key = d; label = x.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); tick = x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'numeric' }); }
      if (!buckets.has(key)) buckets.set(key, { x: key, label, tick, count: 0, revenue: 0 });
    });
    live.forEach((r) => {
      const d = r.date; const k = bucketBy === 'month' ? d.slice(0, 7) : bucketBy === 'week' ? addDays(d, -dowIdx(d)) : d;
      const b = buckets.get(k); if (b) { b.count += 1; b.revenue += priceOf(r.service_id); }
    });
    const series = [...buckets.values()];

    // heatmap
    const hours = []; for (let h = 8; h <= 20; h++) hours.push(h);
    const cells = DOW.map(() => hours.map(() => 0));
    live.forEach((r) => { const hi = Number(r.time.slice(0, 2)) - 8; if (hi >= 0 && hi < hours.length) cells[dowIdx(r.date)][hi] += 1; });

    // rankings
    const group = (keyFn, subFn) => {
      const m = new Map();
      live.forEach((r) => { const k = keyFn(r); const o = m.get(k) || { k, v: 0, rev: 0 }; o.v += 1; o.rev += priceOf(r.service_id); m.set(k, o); });
      return [...m.values()].sort((a, b) => b.v - a.v).map((o) => ({ ...o, sub: subFn(o) }));
    };
    const byService = group((r) => r.service_name, (o) => money(o.rev));
    const byStylist = group((r) => r.stylist_name, (o) => money(o.rev));
    const byDow = DOW.map((d, i) => ({ k: DOW_LONG[i][0].toUpperCase() + DOW_LONG[i].slice(1), v: live.filter((r) => dowIdx(r.date) === i).length }));

    // clients
    const firstSeen = new Map();
    all.filter((r) => r.status !== 'cancelled').forEach((r) => { const f = firstSeen.get(r.phone); if (!f || r.date < f) firstSeen.set(r.phone, r.date); });
    const phones = new Set(live.map((r) => r.phone));
    let fresh = 0; let back = 0;
    phones.forEach((p) => { if (firstSeen.get(p) >= range.from) fresh += 1; else back += 1; });
    const cm = new Map();
    live.forEach((r) => { const o = cm.get(r.phone) || { name: r.name, phone: r.phone, n: 0, spent: 0, last: r.date }; o.n += 1; o.spent += priceOf(r.service_id); if (r.date > o.last) o.last = r.date; cm.set(r.phone, o); });
    const topClients = [...cm.values()].sort((a, b) => b.n - a.n || b.spent - a.spent).slice(0, 8);

    // lead time + status
    const lead = rows.filter((r) => r.created_at).map((r) => (parseYmd(r.date) - new Date(r.created_at.slice(0, 10))) / 86400000).filter((n) => n >= 0);
    const avgLead = lead.length ? lead.reduce((a, b) => a + b, 0) / lead.length : 0;
    const statusParts = Object.entries(STATUS).map(([k, [l, c]]) => ({ k: l, c, v: rows.filter((r) => r.status === k).length }));
    const pendingNow = all.filter((r) => r.status === 'pending' && r.date >= today).length;

    // capacity (open hours are not known here; use sum of durations per stylist as workload)
    const workload = group((r) => r.stylist_name, () => '').map((o) => ({ k: o.k, v: Math.round(live.filter((r) => r.stylist_name === o.k).reduce((t, r) => t + r.duration, 0) / 60), sub: '' }));

    return { rows, cur, prev, series, bucketBy, hours, cells, byService, byStylist, byDow, fresh, back, topClients, avgLead, statusParts, pendingNow, workload, live };
  }, [all, range, prevRange, today]);

  const insights = useMemo(() => {
    if (!data || !data.live.length) return [];
    const out = [];
    const bd = [...data.byDow].sort((a, b) => b.v - a.v);
    if (bd[0].v) out.push(`📅 Votre jour le plus chargé est le ${bd[0].k.toLowerCase()} (${bd[0].v} rdv).`);
    const quiet = [...data.byDow].filter((d) => d.k !== 'Dimanche').sort((a, b) => a.v - b.v)[0];
    if (quiet && quiet.v < bd[0].v / 2) out.push(`💤 Le ${quiet.k.toLowerCase()} est le plus calme (${quiet.v} rdv) : idéal pour une promotion.`);
    let best = { v: 0, h: 0 };
    data.hours.forEach((h, hi) => { const s = data.cells.reduce((t, row) => t + row[hi], 0); if (s > best.v) best = { v: s, h }; });
    if (best.v) out.push(`⏰ Le créneau le plus demandé commence à ${best.h}h.`);
    if (data.byService[0]) out.push(`✂ Prestation n°1 : ${data.byService[0].k} (${pct(data.byService[0].v, data.live.length)} % des rendez-vous).`);
    if (data.cur.cancelRate >= 15) out.push(`⚠ ${data.cur.cancelRate} % d’annulations : pensez à confirmer les rendez-vous par WhatsApp la veille.`);
    if (data.cur.noShowRate >= 8) out.push(`⚠ ${data.cur.noShowRate} % d’absences : un rappel automatique ou un acompte peut aider.`);
    if (data.avgLead) out.push(`🗓 Les clientes réservent en moyenne ${data.avgLead.toFixed(1).replace('.', ',')} jour(s) à l’avance.`);
    if (data.back + data.fresh) out.push(`💛 ${pct(data.back, data.back + data.fresh)} % de clientes fidèles (déjà venues avant cette période).`);
    return out;
  }, [data]);

  const exportCsv = () => {
    const head = ['Date', 'Heure', 'Client', 'Téléphone', 'Prestation', 'Styliste', 'Durée', 'Statut', 'Réf'];
    const lines = data.rows.map((r) => [r.date, r.time.slice(0, 5), r.name, r.phone, r.service_name, r.stylist_name, r.duration, STATUS[r.status]?.[0] || r.status, r.ref]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'));
    const blob = new Blob([`﻿${[head.join(';'), ...lines].join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rendez-vous_${range.from}_${range.to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (err) return <p className="ad-err">{err}</p>;
  if (!data) return <div className="ad-skel">{[0, 1, 2].map((i) => <span key={i} />)}</div>;
  const { cur, prev } = data;
  const empty = data.rows.length === 0;

  return (
    <div className="st">
      <div className="ad-toolbar">
        <div className="ad-seg" role="tablist">
          {PERIODS.map((p) => <button key={p.k} type="button" role="tab" aria-selected={period === p.k} className={period === p.k ? 'on' : ''} onClick={() => setPeriod(p.k)}>{p.l}</button>)}
        </div>
        <span className="ad-muted st-range">{parseYmd(range.from).toLocaleDateString('fr-FR')} → {parseYmd(range.to).toLocaleDateString('fr-FR')}</span>
        <button type="button" className="ad-btn ad-btn--ghost" onClick={exportCsv} disabled={empty}>⭳ Exporter (CSV)</button>
      </div>

      <div className="st-kpis">
        <Kpi label="Rendez-vous" value={cur.live} sub={`${cur.total} demandes · `}><Delta cur={cur.live} prev={prev?.live} /></Kpi>
        <Kpi label={`Chiffre d’affaires estimé`} value={money(cur.revenue)} sub="prix « dès » · "><Delta cur={cur.revenue} prev={prev?.revenue} /></Kpi>
        <Kpi label="Panier moyen" value={money(cur.avgTicket)} sub=""><Delta cur={cur.avgTicket} prev={prev?.avgTicket} /></Kpi>
        <Kpi label="Clientes" value={cur.clients} sub={`${data.fresh} nouvelles · ${data.back} fidèles · `}><Delta cur={cur.clients} prev={prev?.clients} /></Kpi>
        <Kpi label="Heures de travail" value={`${num(cur.hours)} h`} sub=""><Delta cur={cur.hours} prev={prev?.hours} /></Kpi>
        <Kpi label="Annulations" value={`${cur.cancelRate} %`} sub=""><Delta cur={cur.cancelRate} prev={prev?.cancelRate} invert suffix=" %" /></Kpi>
        <Kpi label="Absences" value={`${cur.noShowRate} %`} sub=""><Delta cur={cur.noShowRate} prev={prev?.noShowRate} invert suffix=" %" /></Kpi>
        <Kpi label="À confirmer maintenant" value={data.pendingNow} sub="demandes en attente" />
      </div>

      {empty ? (
        <div className="ad-empty"><strong>Pas encore de données</strong><span>Aucun rendez-vous sur cette période. Les statistiques apparaîtront dès les premières réservations.</span></div>
      ) : (
        <>
          {insights.length > 0 && (
            <section className="ad-card st-insights">
              <h2>À retenir</h2>
              <ul>{insights.map((t) => <li key={t}>{t}</li>)}</ul>
            </section>
          )}

          <section className="ad-card">
            <div className="st-head">
              <h2>Évolution {data.bucketBy === 'month' ? 'par mois' : data.bucketBy === 'week' ? 'par semaine' : 'par jour'}</h2>
              <div className="ad-seg">
                <button type="button" className={metric === 'count' ? 'on' : ''} onClick={() => setMetric('count')}>Rendez-vous</button>
                <button type="button" className={metric === 'revenue' ? 'on' : ''} onClick={() => setMetric('revenue')}>Chiffre d’affaires</button>
              </div>
            </div>
            <Bars data={data.series.map((s) => ({ ...s, v: s[metric] }))} fmt={metric === 'revenue' ? money : num} />
          </section>

          <div className="st-grid">
            <section className="ad-card">
              <h2>Heures et jours les plus demandés</h2>
              <p className="ad-muted">Plus la case est foncée, plus il y a de rendez-vous.</p>
              <Heat cells={data.cells} hours={data.hours} />
            </section>
            <section className="ad-card">
              <h2>Répartition des demandes</h2>
              <Donut parts={data.statusParts} />
            </section>
            <section className="ad-card">
              <h2>Prestations</h2>
              <Rank items={data.byService.slice(0, 8)} unit="rdv" />
            </section>
            <section className="ad-card">
              <h2>Équipe</h2>
              <Rank items={data.byStylist.slice(0, 8)} unit="rdv" />
              <h3 className="st-sub">Charge de travail (heures)</h3>
              <Rank items={data.workload} unit="h" />
            </section>
            <section className="ad-card">
              <h2>Rendez-vous par jour de la semaine</h2>
              <Rank items={data.byDow} />
            </section>
            <section className="ad-card">
              <h2>Meilleures clientes</h2>
              {data.topClients.length === 0 ? <p className="ad-muted">Pas encore de données.</p> : (
                <table className="st-table">
                  <thead><tr><th>Cliente</th><th>Visites</th><th>Dépensé</th><th>Dernière</th></tr></thead>
                  <tbody>
                    {data.topClients.map((c) => (
                      <tr key={c.phone}><td><strong>{c.name}</strong><br /><small>{c.phone}</small></td><td>{c.n}</td><td>{money(c.spent)}</td><td>{parseYmd(c.last).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </>
      )}
      <p className="ad-muted st-foot">Le chiffre d’affaires est une estimation basée sur les prix affichés dans « Prestations » (confirmés + terminés). La comparaison se fait avec la période précédente de même durée.</p>
    </div>
  );
}
