import { hours, SLOT_MINUTES, stylists } from './siteConfig';

export const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

export function pretty(t) {
  const [h, m] = t.split(':').map(Number);
  return `${String(h).padStart(2, '0')}h${String(m).padStart(2, '0')}`;
}

export function isOpen(date) {
  return !!hours.find((h) => h.day === date.getDay())?.open;
}

/**
 * Free start times for a date.
 * booked: [{ time, duration, stylist }] coming from the Sheet.
 * stylistId: a specific stylist, or '' for "any stylist" (free if at least one stylist is free).
 */
export function freeSlots(dateStr, duration, booked, stylistId) {
  const date = parseYmd(dateStr);
  const h = hours.find((x) => x.day === date.getDay());
  if (!h?.open) return [];
  const open = toMin(h.open);
  const close = toMin(h.close);
  const now = new Date();
  const isToday = ymd(now) === dateStr;
  const nowMin = now.getHours() * 60 + now.getMinutes() + 60; // at least 1h notice

  const overlaps = (start, b) => {
    const bs = toMin(b.time);
    return start < bs + Number(b.duration) && bs < start + duration;
  };

  const out = [];
  for (let t = open; t + duration <= close; t += SLOT_MINUTES) {
    if (isToday && t < nowMin) continue;
    const clashes = booked.filter((b) => overlaps(t, b));
    if (stylistId) {
      if (clashes.some((b) => b.stylist === stylistId)) continue;
    } else {
      const busy = new Set(clashes.map((b) => b.stylist));
      if (stylists.every((s) => busy.has(s.id))) continue;
    }
    out.push(toTime(t));
  }
  return out;
}
