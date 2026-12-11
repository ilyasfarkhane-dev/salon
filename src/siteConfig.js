// ---------------------------------------------------------------
//  All the salon's content lives here. Edit this file to change
//  text, services, stylists, hours, photos and reviews.
//  Photos: put files in /public/images and reference them as
//  "/images/your-photo.jpg". Leave image: "" to show a styled placeholder.
// ---------------------------------------------------------------
//  Stock media: free-licence photos from Unsplash and video from Pexels,
//  linked from their CDNs. For production, download them into
//  /public/images and /public/videos and use local paths (faster, no hotlinking).
//  ⚠️ Stylist photos are stock models: replace them with your real team.
// ---------------------------------------------------------------

const u = (id, w = 900) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

export const site = {
  name: 'LA REGINA',
  tagline: 'Salon de beauté',
  address: '10526 W Parmer Ln Suite 417, Austin, TX 78717',
  mapsUrl: 'https://maps.google.com/?q=10526+W+Parmer+Ln+Suite+417,+Austin,+TX+78717',
  whatsapp: '', // salon WhatsApp number, digits with country code, e.g. '212600000000' (used by the booking page)
  phoneCountryCode: '', // e.g. '212': lets the admin turn local numbers (06…) into WhatsApp links
  phone: '', // e.g. '+1 512 555 0100' (shown in footer if filled)
  email: '',
  instagram: 'https://www.instagram.com/',
  facebook: 'https://www.facebook.com/',
  logo: '/brand/monogram.png', // e.g. '/images/logo.png' — falls back to the salon name in serif type
  heroVideo: '/videos/hero.mp4', // looping background video (public/videos/hero.mp4)
  heroImage: 'https://images.pexels.com/videos/29575894/female-hairdresser-hairdresser-29575894.jpeg?auto=compress&w=1920', // poster / fallback
  storyImage: u('1781450090585-1a511b7066d9', 1100),
  ctaImage: u('1774660810725-fb04e002003d', 1600),
};

// Google Apps Script web-app URL (see apps-script/README in the project root).
// You can also set it in a .env file as VITE_BOOKING_API_URL=...
export const BOOKING_API_URL = import.meta.env.VITE_BOOKING_API_URL || '';

export const hero = {
  title: 'Votre expérience capillaire',
  highlight: 'sur mesure.',
};

export const story = {
  eyebrow: 'Notre histoire · Austin, TX',
  title: 'Un lieu de transformation et de bien-être',
  text: 'Niché dans le quartier d’Avery Ranch, sur Parmer Lane, notre salon est l’endroit où l’on ralentit, où l’on se détend et d’où l’on repart en se sentant la meilleure version de soi-même. Chaque visite commence par une vraie conversation sur vos cheveux, votre routine et le style dont vous rêvez.',
  stats: [
    { value: '13+', label: 'Ans d’expérience' },
    { value: '100%', label: 'Vos complices cheveux' },
  ],
};

export const services = [
  { id: 'haircut', name: 'Coupes', desc: 'Coupes précises, mise en forme et finitions adaptées à votre visage et à votre style de vie.', duration: 60, price: 'dès 55 $', image: u('1634449571010-02389ed0f9b0') },
  { id: 'color', name: 'Coloration', desc: 'Couleur complète, retouches de racines, gloss et corrections de couleur.', duration: 120, price: 'dès 95 $', image: u('1554519934-e32b1629d9ee') },
  { id: 'highlights', name: 'Mèches', desc: 'Mèches partielles ou complètes pour plus d’éclat et de dimension.', duration: 150, price: 'dès 130 $', image: u('1605980766335-d3a41c7332a1') },
  { id: 'balayage', name: 'Balayage', desc: 'Une couleur peinte à la main, douce et naturelle, qui pousse en beauté.', duration: 180, price: 'dès 180 $', image: u('1785456283212-338f5bc44d50') },
  { id: 'extensions', name: 'Extensions', desc: 'Longueur et volume grâce à des méthodes invisibles et naturelles.', duration: 180, price: 'sur consultation', image: u('1785456439444-5132a64f0dd7') },
  { id: 'treatments', name: 'Soins capillaires', desc: 'Reconstruction des liaisons, soins profonds et soins du cuir chevelu.', duration: 45, price: 'dès 40 $', image: u('1560869713-7d0a29430803') },
  { id: 'styling', name: 'Coiffage', desc: 'Brushings, boucles et chignons pour vos événements ou simplement pour le plaisir.', duration: 60, price: 'dès 50 $', image: u('1580618672591-eb180b1a973f') },
];

// Stylist levels. Replace the names with your team.
export const levels = ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant', 'Émeraude', 'Rubis'];

export const stylists = [
  { id: 's1', name: 'Styliste Un', level: 1, specialty: 'Coupes & coiffage', image: u('1580489944761-15a19d654956', 600) },
  { id: 's2', name: 'Styliste Deux', level: 2, specialty: 'Couleur & mèches', image: u('1563170446-9c3c0622d8a9', 600) },
  { id: 's3', name: 'Styliste Trois', level: 3, specialty: 'Balayage', image: u('1440589473619-3cde28941638', 600) },
  { id: 's4', name: 'Styliste Quatre', level: 4, specialty: 'Extensions', image: u('1502823403499-6ccfcf4fb453', 600) },
  { id: 's5', name: 'Styliste Cinq', level: 5, specialty: 'Corrections de couleur', image: u('1558730234-d8b2281b0d00', 600) },
  { id: 's6', name: 'Styliste Six', level: 6, specialty: 'Blonds naturels', image: u('1768247695735-e10baa73e917', 600) },
  { id: 's7', name: 'Styliste Sept', level: 7, specialty: 'Maître coloriste', image: u('1521146764736-56c929d59c83', 600) },
];

// Paste REAL client reviews here (with permission). Leave the array empty to hide the section.
export const testimonials = [
  { name: 'Client name', text: '[Replace with a real client review.]' },
  { name: 'Client name', text: '[Replace with a real client review.]' },
  { name: 'Client name', text: '[Replace with a real client review.]' },
];

// Client photos for the "We cut hair, not corners" grid (8 recommended).
export const clientPhotos = [
  u('1554519515-242161756769', 600),
  u('1605980625600-88b46abafa8d', 600),
  u('1524504388940-b1c1722653e1', 600),
  u('1497433550656-7fb185be365e', 600),
  u('1522664101602-c1e70bcc9996', 600),
  u('1633382148761-d56d55cee3cd', 600),
  u('1634510979979-4be6881d31bb', 600),
  u('1674553048338-03f6a90a68df', 600),
];

export const salonPhotos = [
  { label: 'Espace d’attente', image: u('1633681926022-84c23e8cb2d6') },
  { label: 'Accueil', image: u('1781450090585-1a511b7066d9') },
  { label: 'Fauteuil de coiffure', image: u('1600948836101-f9ffda59d250') },
  { label: 'Postes de lavage', image: u('1773904215697-e6c21fc27ac2') },
  { label: 'Bar beauté', image: u('1595475884562-073c30d45670') },
  { label: 'Intérieur', image: u('1761839256791-6a93f89fb8b0') },
];

// Opening hours. day: 0 = Sunday … 6 = Saturday. null = closed. Times are 24h "HH:MM".
export const hours = [
  { day: 0, label: 'Dimanche', open: null, close: null },
  { day: 1, label: 'Lundi', open: '08:00', close: '18:00' },
  { day: 2, label: 'Mardi', open: '08:00', close: '20:00' },
  { day: 3, label: 'Mercredi', open: '08:00', close: '20:00' },
  { day: 4, label: 'Jeudi', open: '08:00', close: '20:00' },
  { day: 5, label: 'Vendredi', open: '08:00', close: '19:00' },
  { day: 6, label: 'Samedi', open: '08:00', close: '17:00' },
];

export const SLOT_MINUTES = 30; // booking grid
export const MAX_DAYS_AHEAD = 60;
