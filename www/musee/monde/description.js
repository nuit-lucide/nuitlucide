// Ce que l'on voit par la baie, en une phrase, pour les lecteurs d'écran (région « polie ») : la région de la
// Terre tournée vers la station, le jour ou la nuit, et l'événement en cours. Dite à l'arrivée dans la baie,
// puis à chaque changement de moment (lever, jour, coucher, nuit) et à chaque événement. Sans WebGL : testable.
import { RAYON_TERRE, angleNormalise } from './orbite.js';

const DEG = Math.PI / 180;

// [français, anglais, des villes ?, latitude min, max, longitude min, max] : la première boîte qui contient le
// point l'emporte (le Moyen-Orient et l'Inde avant l'Afrique et l'Asie ; l'Alaska à part, pour laisser Hawaï au Pacifique)
export const REGIONS = [
  ['Arctique', 'the Arctic', false, 66, 90, -180, 180],
  ['Antarctique', 'Antarctica', false, -90, -60, -180, 180],
  ['Europe', 'Europe', true, 36, 66, -12, 40],
  ['Moyen-Orient', 'the Middle East', true, 12, 42, 35, 62],
  ['Afrique', 'Africa', true, -35, 37, -18, 52],
  ['Inde', 'India', true, 6, 36, 62, 92],
  ['Asie', 'Asia', true, 10, 66, 40, 150],
  ['Asie du Sud-Est', 'South-East Asia', true, -11, 10, 92, 150],
  ['Australie', 'Australia', true, -45, -11, 112, 155],
  ['Amérique du Nord', 'North America', true, 50, 66, -170, -52],
  ['Amérique du Nord', 'North America', true, 13, 50, -128, -52],
  ['Amérique du Sud', 'South America', true, -56, 13, -82, -34],
];
export const OCEANS = {
  atlantique: ['océan Atlantique', 'the Atlantic Ocean', false],
  indien: ['océan Indien', 'the Indian Ocean', false],
  pacifique: ['océan Pacifique', 'the Pacific Ocean', false],
};

// la région sous un point (degrés) : [français, anglais, des villes ?]
export function regionDe(lat, lon) {
  const l = angleNormalise(lon * DEG) / DEG;
  for (const r of REGIONS) if (lat >= r[3] && lat <= r[4] && l >= r[5] && l <= r[6]) return r;
  if (l >= -70 && l <= 20) return OCEANS.atlantique;
  if (l > 20 && l <= 120 && lat < 25) return OCEANS.indien;
  return OCEANS.pacifique;
}

// le moment vu de la baie : la nuit tant que le Soleil est derrière la Terre, le lever et le coucher autour du
// limbe, le jour ailleurs
export function momentDe(theta) {
  const a = angleNormalise(theta);
  const bord = RAYON_TERRE - 4 * DEG;
  const fin = RAYON_TERRE + 20 * DEG;
  if (Math.abs(a) < bord) return 'nuit';
  if (a > 0 && a < fin) return 'lever';
  if (a < 0 && a > -fin) return 'coucher';
  return 'jour';
}

const PHRASES = {
  fr: {
    arrivee: 'Par la baie d’observation : la Terre de 2046, abîmée mais en train de guérir. ',
    jour: (r) => `La Terre, côté ${r[0]}, en plein jour.`,
    nuit: (r) => (r[2] ? `La Terre, côté ${r[0]}, de nuit : on devine les lumières des villes.` : `La Terre, côté ${r[0]}, de nuit.`),
    lever: (r) => `Le Soleil se lève sur le bord de la Terre, côté ${r[0]}.`,
    coucher: (r) => `Le Soleil se couche derrière la Terre, côté ${r[0]}.`,
    vaisseau: ' Un cargo passe devant la Terre.',
    aurore: ' Une aurore danse au-dessus du pôle.',
  },
  en: {
    arrivee: 'Through the observation window: the Earth of 2046, scarred but healing. ',
    jour: (r) => `The Earth, with ${r[1]} facing us, in full daylight.`,
    nuit: (r) => (r[2] ? `The Earth, with ${r[1]} facing us, at night: city lights glimmer here and there.` : `The Earth, with ${r[1]} facing us, at night.`),
    lever: (r) => `The Sun rises over the edge of the Earth, with ${r[1]} facing us.`,
    coucher: (r) => `The Sun sets behind the Earth, with ${r[1]} facing us.`,
    vaisseau: ' A cargo ship passes in front of the Earth.',
    aurore: ' An aurora dances above the pole.',
  },
};

// la phrase : moment (momentDe), point de la Terre tourné vers la station, événement en cours (nom ou null)
export function decrireBaie({ moment, lat, lon, evenement = null, arrivee = false, langue = 'fr' }) {
  const p = PHRASES[langue] ?? PHRASES.fr;
  const r = regionDe(lat, lon);
  return `${arrivee ? p.arrivee : ''}${(p[moment] ?? p.jour)(r)}${p[evenement] ?? ''}`;
}

// la région vivante, invisible à l'écran ; elle ne parle que si la phrase change. langue : celle de la phrase (la page
// peut rester marquée en français quand le site est en anglais)
export function creerDescription(calque, { doc = globalThis.document } = {}) {
  const el = doc.createElement('p');
  el.className = 'visuellement-cache monde-description';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  calque?.appendChild(el);
  return {
    element: el,
    annoncer(texte, langue = 'fr') {
      if (!texte || el.textContent === texte) return false;
      el.lang = langue;
      el.textContent = texte;
      return true;
    },
  };
}
