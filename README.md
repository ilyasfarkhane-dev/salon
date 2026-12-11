# Salon website: React + Vite, Google Sheets bookings, WhatsApp alerts

A salon site laid out like blondefaithsalon.com (hero, story, services, client gallery, reviews, stylist levels, salon photos, newsletter, hours footer), with its own **online booking**:

```
Client books on the website ──► Google Apps Script ──► new row in a Google Sheet
                                         └──────────► WhatsApp message to the SALON's number
```

The client never sees the salon's API keys: they live in the Apps Script, not in the website code.

---

## 1. Run the website

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production files in dist/
```

All text, services, prices, stylists, hours, reviews and photos are in **`src/siteConfig.js`**.
Put photos in `public/images/` and reference them like `image: '/images/balayage.jpg'`. Empty `image: ''` shows a gold placeholder.

**Media included:** the hero plays a looping salon video (Pexels), and every image slot has a free stock photo (Unsplash). Both licences allow free commercial use. They're linked from those sites' CDNs. Before going live:

```bash
npm run media   # downloads all photos + the video into public/media/ and points the config at them
```

- Replace the **stylist photos** (stock models) with your real team.
- Swap in your own salon and client photos as you get them. Don't copy images or review text from another site.
- If a video or image ever fails to load, the site falls back to the poster image or a gold placeholder automatically.

---

## 2. Create the Google Sheet + booking API (about 5 min)

1. Create a new Google Sheet (e.g. "Salon Bookings").
2. **Extensions → Apps Script**. Delete the sample code and paste all of `apps-script/Code.gs`.
3. If you renamed the stylists' `id`s in `siteConfig.js`, update `STYLIST_IDS` at the top of `Code.gs`.
4. **Project Settings (⚙️)** → set **Time zone** to the salon's (e.g. `America/Chicago` for Austin).
5. In the editor, pick the function **`setup`** and press **Run**. Accept the permissions. A *Bookings* tab appears.
6. **Deploy → New deployment → type: Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Copy the **Web app URL** (ends with `/exec`).
7. In the website folder, create `.env` (copy `.env.example`):
   ```
   VITE_BOOKING_API_URL=https://script.google.com/macros/s/XXXXXXXX/exec
   ```
   Restart `npm run dev`.

> After changing `Code.gs`, use **Deploy → Manage deployments → Edit → Version: New version**, or the URL keeps running the old code.

---

## 3. WhatsApp alerts to the salon

In Apps Script: **Project Settings → Script properties → Add property**. Pick one option.

### Option A: CallMeBot (free, 2 min setup, good for testing)
1. From the **salon's WhatsApp**, save the CallMeBot number shown on https://www.callmebot.com/blog/free-api-whatsapp-messages/ and send it: `I allow callmebot to send me messages`.
2. You get a reply with your API key.
3. Script properties:

| Property | Value |
|---|---|
| `WHATSAPP_PROVIDER` | `callmebot` |
| `SALON_WHATSAPP` | `+15125550100` (salon number, with country code) |
| `CALLMEBOT_APIKEY` | the key you received |

Several phones? `SALON_WHATSAPP=+1512...,+1737...` and `CALLMEBOT_APIKEY=key1,key2` (each phone activates its own key).

⚠️ CallMeBot's free API is meant for personal use. For a business in production, use Option B.

### Option B: WhatsApp Cloud API by Meta (official)
1. Create an app at https://developers.facebook.com → add **WhatsApp**. You get a sender number, a **Phone number ID** and a token (create a **permanent System User token** in Business Settings for production).
2. Add the salon's personal WhatsApp as a recipient (test mode) or verify your business number.
3. Create a **message template** (category *Utility*), e.g. name `new_booking`, body:
   `New salon booking: {{1}}`
   Wait for approval (usually minutes).
4. Script properties:

| Property | Value |
|---|---|
| `WHATSAPP_PROVIDER` | `cloudapi` |
| `SALON_WHATSAPP` | `+15125550100` |
| `WA_TOKEN` | your access token |
| `WA_PHONE_NUMBER_ID` | the phone number ID |
| `WA_TEMPLATE` | `new_booking` |
| `WA_TEMPLATE_LANG` | `en_US` (optional) |

Without a template, WhatsApp only delivers if the salon phone messaged the business number in the last 24 h, so use the template.

### Test it
In the Apps Script editor, run **`testWhatsApp`**. The salon phone should receive a test message. Then make a real booking from the website.

Sample alert:
```
💇 New booking BK-261205-K3QZ
📅 Sat, Dec 6 at 10:30 AM (180 min)
✂️ Balayage — Stylist Three
👤 Jane Doe
📞 +1 512 555 0199
📝 Long hair, wants soft blonde
```

---

## 4. Managing bookings
- Each booking is a row in the **Bookings** tab with status `Pending`. Change it to `Confirmed`, `Completed`, `Cancelled` or `No-show`.
- **Cancelled** rows free the time slot on the website automatically.
- Double bookings are blocked server-side (with a lock). "Any stylist" bookings are auto-assigned to the first free stylist.
- Whether the WhatsApp alert worked is in the last column (`sent` or `FAILED: reason`).

## 5. Deploy the website
Any static host works (Vercel, Netlify, Cloudflare Pages, GitHub Pages):
build command `npm run build`, output folder `dist`, environment variable `VITE_BOOKING_API_URL`.

## Project structure
```
src/
  siteConfig.js            ← all content + hours + booking settings
  api.js                   ← calls to the Apps Script
  booking.js               ← time-slot logic
  components/Header.jsx
  components/Sections.jsx  ← hero, story, services, gallery, reviews, stylists, salon, newsletter, footer
  components/BookingModal.jsx
apps-script/Code.gs        ← Google Sheets + WhatsApp backend
```
