import { useEffect, useId, useState } from 'react';
import { supabase } from '../supabase';
import * as cfg from '../siteConfig';

// ---- What can be edited, and how. ---------------------------------------
const SECTIONS = [
  {
    key: 'site', label: 'Informations du salon', hint: 'Nom, coordonnées, réseaux et images principales.',
    fields: [
      { k: 'name', l: 'Nom du salon' },
      { k: 'tagline', l: 'Slogan' },
      { k: 'address', l: 'Adresse' },
      { k: 'mapsUrl', l: 'Lien Google Maps', type: 'url' },
      { k: 'whatsapp', l: 'Numéro WhatsApp du salon', type: 'tel', help: 'Chiffres avec l’indicatif pays, sans + ni espaces, ex. 212600000000. Les demandes de rendez-vous seront envoyées à ce numéro.' },
      { k: 'phoneCountryCode', l: 'Indicatif pays des clientes', help: 'ex. 212. Sert à écrire aux clientes sur WhatsApp quand elles saisissent un numéro local (06…).' },
      { k: 'phone', l: 'Téléphone affiché sur le site', type: 'tel', help: 'Affiché dans le pied de page, ex. +212 6 00 00 00 00' },
      { k: 'email', l: 'E-mail', type: 'email' },
      { k: 'instagram', l: 'Instagram', type: 'url' },
      { k: 'facebook', l: 'Facebook', type: 'url' },
      { k: 'logo', l: 'Logo', type: 'image' },
      { k: 'heroImage', l: 'Image d’accueil (si pas de vidéo)', type: 'image' },
      { k: 'storyImage', l: 'Image « Notre histoire »', type: 'image' },
      { k: 'ctaImage', l: 'Image de fin de page', type: 'image' },
    ],
  },
  {
    key: 'hero', label: 'Titre d’accueil', hint: 'Le grand titre en haut de la page.',
    fields: [
      { k: 'title', l: 'Titre' },
      { k: 'highlight', l: 'Mots en couleur', help: 'Affichés en italique, à la suite du titre.' },
    ],
  },
  {
    key: 'story', label: 'Notre histoire', hint: 'La section de présentation.',
    fields: [
      { k: 'eyebrow', l: 'Sur-titre' },
      { k: 'title', l: 'Titre' },
      { k: 'text', l: 'Texte', type: 'textarea' },
      { k: 'stats', l: 'Chiffres clés', type: 'list', itemLabel: 'Chiffre', blank: () => ({ value: '', label: '' }),
        fields: [{ k: 'value', l: 'Valeur', help: 'ex. 13+' }, { k: 'label', l: 'Légende' }] },
    ],
  },
  {
    key: 'services', label: 'Prestations', hint: 'Ce que les clientes peuvent réserver.', list: true, itemLabel: 'Prestation',
    title: (i) => i.name, blank: () => ({ id: '', name: '', desc: '', duration: 60, price: '', image: '' }),
    fields: [
      { k: 'name', l: 'Nom' },
      { k: 'desc', l: 'Description', type: 'textarea' },
      { k: 'duration', l: 'Durée (minutes)', type: 'number', step: 5 },
      { k: 'price', l: 'Prix affiché', help: 'ex. dès 55 $' },
      { k: 'image', l: 'Photo', type: 'image' },
    ],
  },
  {
    key: 'stylists', label: 'Équipe', hint: 'Les stylistes proposées à la réservation.', list: true, itemLabel: 'Styliste',
    title: (i) => i.name, blank: () => ({ id: '', name: '', level: 1, specialty: '', image: '' }),
    fields: [
      { k: 'name', l: 'Nom' },
      { k: 'level', l: 'Niveau', type: 'level' },
      { k: 'specialty', l: 'Spécialité' },
      { k: 'image', l: 'Photo', type: 'image' },
    ],
  },
  { key: 'hours', label: 'Horaires', hint: 'Les jours et heures d’ouverture. Les créneaux de réservation en dépendent.', custom: 'hours' },
  { key: 'clientPhotos', label: 'Galerie clientes', hint: 'Photos de réalisations (8 recommandées).', photos: true },
  {
    key: 'salonPhotos', label: 'Photos du salon', hint: 'Le carrousel « Notre salon ».', list: true, itemLabel: 'Photo',
    title: (i) => i.label, blank: () => ({ label: '', image: '' }),
    fields: [{ k: 'label', l: 'Légende' }, { k: 'image', l: 'Photo', type: 'image' }],
  },
];

const clone = (v) => JSON.parse(JSON.stringify(v));
const slug = (s) => (s || 'item').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

// ---- Image upload (Supabase Storage bucket "site-images") ---------------
async function shrink(file, max = 1800) {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') return file;
  const bmp = await createImageBitmap(file);
  const r = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const keepAlpha = file.type === 'image/png';
  const blob = await new Promise((res) => c.toBlob(res, keepAlpha ? 'image/png' : 'image/jpeg', 0.85));
  return blob && blob.size < file.size ? blob : file;
}

async function uploadImage(file) {
  if (file.size > 15 * 1024 * 1024) throw new Error('Image trop lourde (15 Mo maximum).');
  const blob = await shrink(file);
  const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop() || 'img').toLowerCase();
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from('site-images').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) throw new Error(/bucket/i.test(error.message) ? 'Le dossier de stockage « site-images » est introuvable : exécutez le script SQL (supabase/schema.sql).' : error.message);
  return supabase.storage.from('site-images').getPublicUrl(path).data.publicUrl;
}

function ImageInput({ id, value, onChange, compact }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true); setErr('');
    try { onChange(await uploadImage(file)); } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <div className={`ad-up ${compact ? 'ad-up--c' : ''}`}>
      <div className="ad-up__thumb">{value ? <img src={value} alt="" /> : <span>Aucune image</span>}</div>
      <div className="ad-up__side">
        <label className={`ad-btn ad-btn--sm ad-btn--ghost ad-up__btn ${busy ? 'busy' : ''}`}>
          {busy ? 'Envoi en cours…' : value ? 'Remplacer l’image' : 'Choisir une image'}
          <input id={id} type="file" accept="image/*" onChange={pick} disabled={busy} />
        </label>
        {value && !busy && <button type="button" className="ad-del" onClick={() => onChange('')}>Retirer</button>}
        {err && <small className="ad-up__err">{err}</small>}
      </div>
    </div>
  );
}

// ---- Field renderers ----------------------------------------------------
function Field({ f, value, onChange }) {
  const id = useId();
  let input;
  if (f.type === 'textarea') {
    input = <textarea id={id} rows={4} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  } else if (f.type === 'level') {
    input = (
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {cfg.levels.map((n, i) => <option key={n} value={i + 1}>Niveau {i + 1} · {n}</option>)}
      </select>
    );
  } else if (f.type === 'image') {
    input = <ImageInput id={id} value={value} onChange={onChange} />;
  } else {
    input = (
      <input
        id={id}
        type={f.type || 'text'}
        step={f.step}
        value={value ?? ''}
        onChange={(e) => onChange(f.type === 'number' ? Number(e.target.value) : e.target.value)}
      />
    );
  }
  return (
    <div className="ad-field">
      <label htmlFor={id}>{f.l}</label>
      {input}
      {f.help && <small>{f.help}</small>}
    </div>
  );
}

function Fields({ fields, value, onChange }) {
  return fields.map((f) => (f.type === 'list' ? (
    <ListEditor key={f.k} spec={f} items={value[f.k] || []} onChange={(v) => onChange({ ...value, [f.k]: v })} />
  ) : (
    <Field key={f.k} f={f} value={value[f.k]} onChange={(v) => onChange({ ...value, [f.k]: v })} />
  )));
}

function ListEditor({ spec, items, onChange }) {
  const [open, setOpen] = useState(spec.list ? -1 : 0);
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
    setOpen(j);
  };
  const remove = (i) => {
    if (!window.confirm('Supprimer cet élément ?')) return;
    onChange(items.filter((_, x) => x !== i));
    setOpen(-1);
  };
  const add = () => { onChange([...items, spec.blank()]); setOpen(items.length); };
  const ttl = (it, i) => (spec.title && spec.title(it)) || `${spec.itemLabel} ${i + 1}`;

  return (
    <div className="ad-list">
      {spec.l && <h4>{spec.l}</h4>}
      {items.map((it, i) => (
        <div key={i} className={`ad-item ${open === i ? 'open' : ''}`}>
          <div className="ad-item__head">
            <button type="button" className="ad-item__toggle" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
              {it.image && <img src={it.image} alt="" />}
              <span>{ttl(it, i)}</span>
              <i aria-hidden="true">{open === i ? '–' : '+'}</i>
            </button>
            <div className="ad-item__tools">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Monter">↑</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Descendre">↓</button>
              <button type="button" className="danger" onClick={() => remove(i)} aria-label="Supprimer">✕</button>
            </div>
          </div>
          {open === i && (
            <div className="ad-item__body">
              <Fields fields={spec.fields} value={it} onChange={(v) => onChange(items.map((x, n) => (n === i ? v : x)))} />
            </div>
          )}
        </div>
      ))}
      {items.length === 0 && <p className="ad-muted">Rien pour l’instant.</p>}
      <button type="button" className="ad-btn ad-btn--ghost" onClick={add}>+ Ajouter : {spec.itemLabel.toLowerCase()}</button>
    </div>
  );
}

function PhotosEditor({ items, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const addMany = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setBusy(true); setErr('');
    const urls = [];
    for (const f of files) {
      try { urls.push(await uploadImage(f)); } catch (x) { setErr(x.message); break; }
    }
    if (urls.length) onChange([...items, ...urls]);
    setBusy(false);
  };
  return (
    <div className="ad-photos">
      <div className="ad-photos__grid">
        {items.map((src, i) => (
          <div key={i} className="ad-photo">
            {src ? <img src={src} alt="" /> : <span>Vide</span>}
            <button type="button" className="danger" onClick={() => onChange(items.filter((_, n) => n !== i))} aria-label="Supprimer cette photo">✕</button>
          </div>
        ))}
      </div>
      <label className={`ad-btn ad-btn--ghost ad-up__btn ${busy ? 'busy' : ''}`}>
        {busy ? 'Envoi en cours…' : '+ Ajouter des photos'}
        <input type="file" accept="image/*" multiple onChange={addMany} disabled={busy} />
      </label>
      {err && <p className="ad-err">{err}</p>}
    </div>
  );
}

function HoursEditor({ items, onChange }) {
  const byDay = (d) => items.find((h) => h.day === d) || { day: d, label: DAYS[d], open: null, close: null };
  const set = (d, patch) => {
    const next = DAYS.map((_, n) => (n === d ? { ...byDay(n), ...patch } : byDay(n)));
    onChange(next.map((h) => ({ ...h, label: DAYS[h.day] })));
  };
  // Show Monday first for readability.
  return (
    <div className="ad-hours">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const h = byDay(d);
        const isOpen = Boolean(h.open);
        return (
          <div key={d} className={`ad-hours__row ${isOpen ? '' : 'closed'}`}>
            <strong>{DAYS[d]}</strong>
            <label className="ad-switch">
              <input type="checkbox" checked={isOpen} onChange={(e) => set(d, e.target.checked ? { open: '09:00', close: '18:00' } : { open: null, close: null })} />
              <span>{isOpen ? 'Ouvert' : 'Fermé'}</span>
            </label>
            {isOpen ? (
              <div className="ad-hours__t">
                <input type="time" step="1800" value={h.open} onChange={(e) => set(d, { open: e.target.value })} />
                <span>à</span>
                <input type="time" step="1800" value={h.close} onChange={(e) => set(d, { close: e.target.value })} />
              </div>
            ) : <span className="ad-muted">—</span>}
          </div>
        );
      })}
    </div>
  );
}

// ---- Editor for one section --------------------------------------------
function SectionEditor({ spec, onDirty, notify }) {
  const [saved, setSaved] = useState(null);
  const [value, setValue] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const dirty = value !== null && JSON.stringify(value) !== JSON.stringify(saved);

  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);

  useEffect(() => {
    let off = false;
    supabase.from('site_content').select('value').eq('key', spec.key).maybeSingle().then(({ data, error }) => {
      if (off) return;
      if (error) setErr(error.message);
      const v = clone(data ? data.value : cfg[spec.key]);
      setSaved(v); setValue(clone(v));
    });
    return () => { off = true; };
  }, [spec.key]);

  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  if (value === null) return <p className="ad-muted">{err || 'Chargement…'}</p>;

  const save = async () => {
    // New services/stylists need a stable id (used by reservations).
    let v = value;
    if (spec.list && v.length && 'id' in v[0]) {
      const used = new Set(v.map((x) => x.id).filter(Boolean));
      v = v.map((x) => {
        if (x.id) return x;
        let id = slug(x.name) || 'item'; let n = 2;
        while (used.has(id)) id = `${slug(x.name) || 'item'}-${n++}`;
        used.add(id);
        return { ...x, id };
      });
    }
    setBusy(true); setErr('');
    const { error } = await supabase.from('site_content').upsert({ key: spec.key, value: v, updated_at: new Date().toISOString() });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setSaved(clone(v)); setValue(clone(v));
    notify('Modifications enregistrées. Rechargez le site pour les voir.');
  };
  const reset = async () => {
    if (!window.confirm('Revenir au contenu d’origine pour cette section ? Vos modifications enregistrées seront perdues.')) return;
    const { error } = await supabase.from('site_content').delete().eq('key', spec.key);
    if (error) { setErr(error.message); return; }
    window.location.reload();
  };

  let body;
  if (spec.custom === 'hours') body = <HoursEditor items={value} onChange={setValue} />;
  else if (spec.photos) body = <PhotosEditor items={value} onChange={setValue} />;
  else if (spec.list) body = <ListEditor spec={spec} items={value} onChange={setValue} />;
  else body = <div className="ad-form"><Fields fields={spec.fields} value={value} onChange={setValue} /></div>;

  return (
    <>
      {body}
      {err && <p className="ad-err">{err}</p>}
      <div className={`ad-savebar ${dirty ? 'on' : ''}`}>
        <span>{dirty ? 'Modifications non enregistrées' : 'Tout est enregistré'}</span>
        <button type="button" className="ad-btn ad-btn--ghost" onClick={reset}>Contenu d’origine</button>
        <button type="button" className="ad-btn ad-btn--ghost" onClick={() => setValue(clone(saved))} disabled={!dirty}>Annuler</button>
        <button type="button" className="ad-btn" onClick={save} disabled={!dirty || busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </>
  );
}

export default function AdminContent({ notify }) {
  const [key, setKey] = useState(SECTIONS[0].key);
  const [dirty, setDirty] = useState(false);
  const spec = SECTIONS.find((s) => s.key === key);

  const go = (k) => {
    if (k === key) return;
    if (dirty && !window.confirm('Vous avez des modifications non enregistrées. Quitter sans enregistrer ?')) return;
    setDirty(false);
    setKey(k);
  };

  return (
    <div className="ad-content">
      <nav className="ad-subnav" aria-label="Sections du site">
        {SECTIONS.map((s) => (
          <button key={s.key} type="button" className={s.key === key ? 'on' : ''} onClick={() => go(s.key)}>{s.label}</button>
        ))}
      </nav>
      <section className="ad-card">
        <h2>{spec.label}</h2>
        <p className="ad-muted">{spec.hint}</p>
        <SectionEditor key={spec.key} spec={spec} onDirty={setDirty} notify={notify} />
      </section>
    </div>
  );
}
