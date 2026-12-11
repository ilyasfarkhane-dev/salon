/**
 * Salon booking backend — Google Apps Script bound to a Google Sheet.
 *
 *  - GET  ?action=slots&date=YYYY-MM-DD  -> times already booked that day (no client data)
 *  - POST JSON booking                    -> saves a row + sends a WhatsApp alert to the SALON
 *
 * Setup steps are in apps-script/SETUP.md.
 * Secrets (API keys, phone numbers) live in Project Settings → Script properties, never in the website.
 */

// Keep these ids in sync with `stylists` in src/siteConfig.js (used to auto-assign "Any stylist").
const STYLIST_IDS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7'];

const SHEET_NAME = 'Bookings';
const HEADERS = ['ID', 'Created', 'Date', 'Time', 'Duration (min)', 'Service', 'Stylist ID', 'Stylist',
  'Client name', 'Phone', 'Email', 'Notes', 'Status', 'WhatsApp alert'];
const COL = Object.fromEntries(HEADERS.map((h, i) => [h, i]));

/* ---------------- HTTP handlers ---------------- */

function doGet(e) {
  try {
    const p = e.parameter || {};
    if (p.action === 'slots') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || '')) throw new Error('Bad date');
      return json({ ok: true, booked: bookingsOn_(p.date) });
    }
    return json({ ok: true, service: 'salon-booking' });
  } catch (err) {
    return json({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const b = JSON.parse(e.postData.contents);

    if (b.website) return json({ ok: true, id: 'OK' }); // honeypot -> silently ignore bots
    validate_(b);
    rateLimit_(b.phone);

    lock.waitLock(20000); // prevents two people grabbing the same slot at once

    const taken = bookingsOn_(b.date);
    const start = toMin_(b.time);
    const dur = Number(b.duration);
    const clash = (x) => start < toMin_(x.time) + Number(x.duration) && toMin_(x.time) < start + dur;
    const busy = new Set(taken.filter(clash).map((x) => x.stylist));

    let stylistId = String(b.stylist || '');
    let stylistName = String(b.stylistName || '');
    if (stylistId) {
      if (busy.has(stylistId)) throw new Error('Sorry, that time was just booked. Please pick another time.');
    } else {
      stylistId = STYLIST_IDS.find((id) => !busy.has(id)) || '';
      if (!stylistId) throw new Error('Sorry, that time is fully booked. Please pick another time.');
      stylistName = 'Any (assigned ' + stylistId + ')';
    }

    const id = 'BK-' + Utilities.formatDate(new Date(), tz_(), 'yyMMdd') + '-' +
      Math.random().toString(36).slice(2, 6).toUpperCase();

    const sheet = sheet_();
    const row = [];
    row[COL['ID']] = id;
    row[COL['Created']] = new Date();
    row[COL['Date']] = b.date;
    row[COL['Time']] = b.time;
    row[COL['Duration (min)']] = dur;
    row[COL['Service']] = clean_(b.service, 80);
    row[COL['Stylist ID']] = stylistId;
    row[COL['Stylist']] = clean_(stylistName, 80);
    row[COL['Client name']] = clean_(b.name, 80);
    row[COL['Phone']] = clean_(b.phone, 30);
    row[COL['Email']] = clean_(b.email, 120);
    row[COL['Notes']] = clean_(b.notes, 1000);
    row[COL['Status']] = 'Pending';
    row[COL['WhatsApp alert']] = '';
    sheet.appendRow(row.map((v) => (typeof v === 'string' ? safeCell_(v) : v)));
    const rowIndex = sheet.getLastRow();
    lock.releaseLock();

    // Notify the salon on WhatsApp (a failure here never cancels the booking)
    let alert;
    try {
      alert = sendWhatsApp_(formatMessage_(id, b, stylistName)) || 'sent';
    } catch (err) {
      alert = 'FAILED: ' + err.message;
      console.error(err);
    }
    sheet.getRange(rowIndex, COL['WhatsApp alert'] + 1).setValue(alert);

    return json({ ok: true, id: id });
  } catch (err) {
    try { lock.releaseLock(); } catch (_) {}
    return json({ ok: false, error: err.message });
  }
}

/* ---------------- WhatsApp ---------------- */

function formatMessage_(id, b, stylistName) {
  const d = new Date(b.date + 'T12:00:00');
  const day = Utilities.formatDate(d, tz_(), 'EEE, MMM d');
  return [
    '💇 New booking ' + id,
    '📅 ' + day + ' at ' + pretty_(b.time) + ' (' + b.duration + ' min)',
    '✂️ ' + b.service + ' — ' + stylistName,
    '👤 ' + b.name,
    '📞 ' + b.phone + (b.email ? '  ✉️ ' + b.email : ''),
    b.notes ? '📝 ' + String(b.notes).slice(0, 300) : '',
  ].filter(Boolean).join('\n');
}

/**
 * Script properties:
 *   WHATSAPP_PROVIDER = callmebot | cloudapi
 *   SALON_WHATSAPP    = +15125550100   (the salon's number; comma-separate for several)
 *
 * callmebot: CALLMEBOT_APIKEY            (comma-separated, same order as SALON_WHATSAPP)
 * cloudapi : WA_TOKEN, WA_PHONE_NUMBER_ID, optional WA_TEMPLATE (+ WA_TEMPLATE_LANG, default en_US)
 */
function sendWhatsApp_(text) {
  const props = PropertiesService.getScriptProperties();
  const provider = (props.getProperty('WHATSAPP_PROVIDER') || 'callmebot').toLowerCase();
  const numbers = (props.getProperty('SALON_WHATSAPP') || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!numbers.length) throw new Error('SALON_WHATSAPP not set');

  if (provider === 'callmebot') {
    const keys = (props.getProperty('CALLMEBOT_APIKEY') || '').split(',').map((s) => s.trim());
    numbers.forEach((phone, i) => {
      const url = 'https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(phone) +
        '&text=' + encodeURIComponent(text) + '&apikey=' + encodeURIComponent(keys[i] || keys[0]);
      const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      if (res.getResponseCode() >= 300) throw new Error('CallMeBot ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
    });
    return 'sent (callmebot)';
  }

  if (provider === 'cloudapi') {
    const token = props.getProperty('WA_TOKEN');
    const phoneId = props.getProperty('WA_PHONE_NUMBER_ID');
    const template = props.getProperty('WA_TEMPLATE');
    const lang = props.getProperty('WA_TEMPLATE_LANG') || 'en_US';
    if (!token || !phoneId) throw new Error('WA_TOKEN / WA_PHONE_NUMBER_ID not set');

    numbers.forEach((phone) => {
      const to = phone.replace(/[^0-9]/g, '');
      const payload = template
        ? { // Business-initiated messages need an approved template with ONE body variable {{1}}
            messaging_product: 'whatsapp', to: to, type: 'template',
            template: { name: template, language: { code: lang },
              components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\s*\n\s*/g, ' | ') }] }] },
          }
        : { messaging_product: 'whatsapp', to: to, type: 'text', text: { body: text } };
      const res = UrlFetchApp.fetch('https://graph.facebook.com/v21.0/' + phoneId + '/messages', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify(payload),
      });
      if (res.getResponseCode() >= 300) throw new Error('Cloud API ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
    });
    return 'sent (cloudapi)';
  }

  throw new Error('Unknown WHATSAPP_PROVIDER: ' + provider);
}

/* ---------------- Helpers ---------------- */

function bookingsOn_(date) {
  const values = sheet_().getDataRange().getValues().slice(1);
  return values
    .filter((r) => normDate_(r[COL['Date']]) === date && String(r[COL['Status']]).toLowerCase() !== 'cancelled')
    .map((r) => ({ time: normTime_(r[COL['Time']]), duration: Number(r[COL['Duration (min)']]) || 60, stylist: String(r[COL['Stylist ID']]) }));
}

function validate_(b) {
  const need = ['service', 'date', 'time', 'duration', 'name', 'phone'];
  need.forEach((k) => { if (!b[k]) throw new Error('Missing ' + k); });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date)) throw new Error('Bad date');
  if (!/^\d{2}:\d{2}$/.test(b.time)) throw new Error('Bad time');
  const dur = Number(b.duration);
  if (!(dur >= 15 && dur <= 480)) throw new Error('Bad duration');
  if (!/^[+0-9 ()\-]{7,25}$/.test(b.phone)) throw new Error('Please enter a valid phone number');
  if (b.stylist && STYLIST_IDS.indexOf(String(b.stylist)) === -1) throw new Error('Unknown stylist');
  const today = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  if (b.date < today) throw new Error('That date is in the past');
}

function rateLimit_(phone) {
  const cache = CacheService.getScriptCache();
  const key = 'rl_' + String(phone).replace(/\D/g, '');
  const n = Number(cache.get(key) || 0);
  if (n >= 5) throw new Error('Too many bookings from this number, please call the salon.');
  cache.put(key, String(n + 1), 3600);
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#c9a96e').setFontColor('#ffffff');
    sh.getRange('C:D').setNumberFormat('@'); // keep Date/Time as plain text
    const rule = SpreadsheetApp.newDataValidation().requireValueInList(['Pending', 'Confirmed', 'Completed', 'Cancelled', 'No-show']).build();
    sh.getRange(2, COL['Status'] + 1, 1000).setDataValidation(rule);
  }
  return sh;
}

// Stops spreadsheet formula injection (=, +, -, @ at the start of user text)
function safeCell_(v) { return /^[=+\-@]/.test(v) ? "'" + v : v; }
function clean_(v, max) { return String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max); }
function tz_() { return Session.getScriptTimeZone(); }
function toMin_(t) { const p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1]); }
function pretty_(t) { const m = toMin_(t), h = Math.floor(m / 60); return ((h + 11) % 12 + 1) + ':' + ('0' + (m % 60)).slice(-2) + (h >= 12 ? ' PM' : ' AM'); }
function normDate_(v) { return v instanceof Date ? Utilities.formatDate(v, tz_(), 'yyyy-MM-dd') : String(v).trim(); }
function normTime_(v) { return v instanceof Date ? Utilities.formatDate(v, tz_(), 'HH:mm') : String(v).trim().slice(0, 5); }
function json(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

/* ---------------- Run these manually from the editor ---------------- */

/** 1) Creates the Bookings tab with headers. */
function setup() { sheet_(); }

/** 2) Sends a test WhatsApp to the salon number(s). */
function testWhatsApp() {
  console.log(sendWhatsApp_('✅ Test from your salon booking system — WhatsApp alerts are working.'));
}
