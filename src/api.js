import { BOOKING_API_URL } from './siteConfig';
import { supabase, SUPABASE_ON } from './supabase';

export const BACKEND_READY = SUPABASE_ON || Boolean(BOOKING_API_URL);

export async function fetchBookedSlots(date) {
  if (SUPABASE_ON) {
    const { data, error } = await supabase.rpc('booked_slots', { p_date: date });
    if (error) throw new Error(error.message);
    return data || []; // [{ time: "10:00", duration: 60, stylist: "s1" | null }]
  }
  if (!BOOKING_API_URL) return [];
  const url = new URL(BOOKING_API_URL);
  url.searchParams.set('action', 'slots');
  url.searchParams.set('date', date);
  const res = await fetch(url.toString());
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Could not load availability');
  return data.booked || [];
}

export async function createBooking(b) {
  if (b.website) throw new Error('Booking failed'); // honeypot
  if (SUPABASE_ON) {
    const { data, error } = await supabase.rpc('create_reservation', {
      p_service_id: b.serviceId, p_service_name: b.service, p_duration: b.duration,
      p_stylist_id: b.stylist || null, p_stylist_name: b.stylistName,
      p_date: b.date, p_time: b.time,
      p_name: b.name, p_phone: b.phone, p_email: b.email || null, p_notes: b.notes || null,
    });
    if (error) throw new Error(error.message);
    return { ok: true, id: data };
  }
  if (!BOOKING_API_URL) throw new Error('Booking is not connected yet (see README).');
  const res = await fetch(BOOKING_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(b),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Booking failed');
  return data;
}

// Overlay editable content from Supabase onto the static defaults in siteConfig.js.
// Arrays are replaced in place, objects are merged, so every importer sees the update.
export async function loadSiteContent(targets) {
  if (!SUPABASE_ON) return;
  try {
    const { data, error } = await Promise.race([
      supabase.from('site_content').select('key,value'),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000)),
    ]);
    if (error || !data) return;
    for (const { key, value } of data) {
      const t = targets[key];
      if (!t) continue;
      if (Array.isArray(t) && Array.isArray(value)) t.splice(0, t.length, ...value);
      else if (!Array.isArray(t) && value && typeof value === 'object') Object.assign(t, value);
    }
  } catch { /* keep defaults */ }
}
