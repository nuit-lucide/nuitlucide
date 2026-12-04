// La visite express : un trajet de caméra écrit en données (points, regards, durées, textes), joué d'un bout à
// l'autre en 90 secondes environ. La lampe suit le regard : les œuvres devant lesquelles on s'arrête se réveillent
// d'elles-mêmes. Le visiteur reprend la main quand il veut (un pas, un clic, Échap, la manette).

// Une étape : où aller (un point { x, z }, l'entrée d'une salle { salle }, une œuvre { oeuvre }, ou la première
// œuvre d'une salle { phare }), en combien de secondes (aller), combien de temps s'y arrêter (pause), et le texte
// du bandeau à l'arrivée. Sans regard donné, on regarde où l'on va.
export const PARCOURS_EXPRESS = [
  { x: 0, z: 7.2, yaw: 0, pitch: -0.05, pause: 2.5, texte: 'Visite express : 90 secondes, ta lampe fait le reste.' },
  { oeuvre: 'tuile-mer-2034', aller: 3, pause: 7, texte: 'Chaque souvenir dort dans le noir. La lampe le réveille.' },
  { oeuvre: 'atelier-vaccins-2031', aller: 3, pause: 5 },
  { x: 0, z: -8.5, aller: 3.5 },
  { oeuvre: 'film-trou-noir-2036', aller: 2.5, pause: 5, texte: 'La grande galerie : une salle par grand récit.' },
  // on contourne l'œuvre du milieu de la galerie
  { x: -1.8, z: -19.5, aller: 1.5 },
  { x: 0, z: -27.5, aller: 2.5 },
  { salle: 'espace', aller: 1.5 },
  { phare: 'espace', aller: 2.5, pause: 6 },
  { salle: 'espace', aller: 2 },
  { x: 0, z: -27.5, aller: 1.5 },
  { x: 0, z: -56, aller: 6, texte: 'Au bout de la galerie, vingt ans de Nuit de l’Info.' },
  { x: 0, z: -65, aller: 3, pause: 5 },
  { x: 0, z: -74, aller: 3.5 },
  { x: 0, z: -80, yaw: 0, pitch: 0.12, aller: 3, pause: 8, texte: 'La baie d’observation : la Terre, d’où viennent tous ces souvenirs.' },
  { x: 0, z: -80, yaw: 0, pitch: 0.12, aller: 0.2, pause: 5, texte: 'La visite est à toi : la lampe est dans ta main.' },
];

const TOUR = Math.PI * 2;
// l'écart d'angle le plus court, dans [-π, π]
export function ecartAngle(a, b) {
  let d = (b - a) % TOUR;
  if (d > Math.PI) d -= TOUR;
  if (d < -Math.PI) d += TOUR;
  return d;
}
export const adoucir = (t) => t * t * (3 - 2 * t);

// les étapes en points : chaque étape devient { x, z, yaw, pitch, aller, pause, texte } ; une étape introuvable
// (salle absente, œuvre non exposée) est sautée. resoudre(etape) rend { x, z, yaw?, pitch? } ou null.
export function preparerParcours(etapes, resoudre = (e) => e) {
  const points = [];
  for (const e of etapes) {
    const p = Number.isFinite(e.x) && Number.isFinite(e.z) ? e : resoudre(e);
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    const prec = points.at(-1);
    // sans regard donné : vers où l'on va (ou le regard précédent, si l'on ne bouge pas)
    const dx = prec ? p.x - prec.x : 0;
    const dz = prec ? p.z - prec.z : 0;
    const vers = Math.hypot(dx, dz) > 0.05 ? Math.atan2(-dx, -dz) : (prec?.yaw ?? 0);
    points.push({
      x: p.x,
      z: p.z,
      yaw: Number.isFinite(e.yaw) ? e.yaw : Number.isFinite(p.yaw) ? p.yaw : vers,
      pitch: Number.isFinite(e.pitch) ? e.pitch : Number.isFinite(p.pitch) ? p.pitch : 0,
      aller: points.length === 0 ? 0 : Math.max(0.2, e.aller ?? 2),
      pause: Math.max(0, e.pause ?? 0),
      texte: e.texte ?? null,
    });
  }
  return points;
}

export function dureeTotale(points) {
  return points.reduce((s, p) => s + p.aller + p.pause, 0);
}

// la pose à l'instant t : { x, z, yaw, pitch, etape (dernier point atteint), fini }
export function poseA(points, t) {
  let reste = Math.max(0, t);
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (i > 0 && reste < p.aller) {
      const a = points[i - 1];
      const k = adoucir(reste / p.aller);
      return { x: a.x + (p.x - a.x) * k, z: a.z + (p.z - a.z) * k, yaw: a.yaw + ecartAngle(a.yaw, p.yaw) * k, pitch: a.pitch + (p.pitch - a.pitch) * k, etape: i - 1, fini: false };
    }
    if (i > 0) reste -= p.aller;
    if (reste < p.pause || (i === points.length - 1 && reste <= p.pause)) return { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, etape: i, fini: false };
    reste -= p.pause;
  }
  const d = points.at(-1);
  return d ? { x: d.x, z: d.z, yaw: d.yaw, pitch: d.pitch, etape: points.length - 1, fini: true } : null;
}

// le lecteur : lancer, avancer à chaque image, s'arrêter (fin ou main reprise)
export function creerExpress({ surEtape = () => {}, surFin = () => {} } = {}) {
  const st = { points: [], t: 0, etape: -1, actif: false };
  return {
    get actif() {
      return st.actif;
    },
    get duree() {
      return dureeTotale(st.points);
    },
    get ecoule() {
      return st.t;
    },
    lancer(points) {
      if (!points?.length) return false;
      Object.assign(st, { points, t: 0, etape: -1, actif: true });
      return true;
    },
    // la main reprise (ou la fin) : on reste où l'on est
    arreter(raison = 'main') {
      if (!st.actif) return false;
      st.actif = false;
      surFin(raison);
      return true;
    },
    maj(dt) {
      if (!st.actif) return null;
      st.t += dt;
      const p = poseA(st.points, st.t);
      if (p.etape !== st.etape) {
        st.etape = p.etape;
        surEtape(st.points[p.etape], p.etape);
      }
      if (p.fini) {
        st.actif = false;
        surFin('fin');
      }
      return p;
    },
  };
}

// le bandeau de la visite : le texte de l'étape, un filet d'avancée, et « Reprendre la main »
export function monterBandeauExpress(doc = globalThis.document, reprendre = () => {}) {
  const element = doc.createElement('div');
  element.className = 'express';
  element.hidden = true;
  const p = doc.createElement('p');
  p.className = 'express-texte';
  p.setAttribute('role', 'status');
  const bouton = doc.createElement('button');
  bouton.type = 'button';
  bouton.className = 'bouton-second';
  bouton.textContent = 'Reprendre la main';
  bouton.addEventListener('click', () => reprendre());
  element.append(p, bouton);
  (doc.querySelector('.hud') ?? doc.body).append(element);
  const texte = (t) => {
    if (t) p.textContent = t;
  };
  return {
    element,
    texte,
    montrer(t) {
      texte(t);
      element.hidden = false;
    },
    avancer(k) {
      element.style.setProperty('--avance', String(Math.round(Math.min(1, Math.max(0, k)) * 100) / 100));
    },
    cacher() {
      element.hidden = true;
    },
  };
}
