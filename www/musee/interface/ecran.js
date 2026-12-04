// L'écran du musée : les pages du site (la machine à souvenirs, le labo…) s'ouvrent dans le jeu, sur un écran posé
// par-dessus la visite, au lieu de la quitter. Le moteur annonce la page par l'événement « ouvrir-page » (annulable) ;
// l'interface l'ouvre ici et l'annule. Échap, ou « Retour au musée », rend la visite là où on l'avait laissée.
import { tr } from './textes.js';

// seulement les pages du site (même origine) : une adresse ailleurs garde son comportement ordinaire
export function pageDuSite(href, origine = globalThis.location?.origin) {
  try {
    const u = new URL(href, origine);
    return u.origin === origine ? u.pathname + u.search + u.hash : null;
  } catch {
    return null;
  }
}

export function monterEcran({
  doc = globalThis.document,
  fenetre = globalThis.window,
  lang = 'fr',
  tactile = Boolean(doc?.body?.classList?.contains('tactile')),
  canvasJeu = doc?.querySelector?.('#scene'),
} = {}) {
  const T = (phrase, v) => tr(lang, phrase, v);
  const d = doc.createElement('dialog');
  d.className = 'nl-dialogue nl-ecran';
  d.setAttribute('aria-labelledby', 'nl-ecran-titre');
  d.setAttribute('aria-modal', 'true');
  if (lang === 'en') d.lang = 'en';
  d.innerHTML = `<div class="nl-ecran-barre">
      <h2 id="nl-ecran-titre" class="nl-ecran-titre"></h2>
      <button type="button" class="bouton" data-retour>${T('Retour au musée · Échap')}</button>
    </div>
    <iframe class="nl-ecran-page" title=""></iframe>`;
  doc.body.append(d);
  const titre = d.querySelector('.nl-ecran-titre');
  const page = d.querySelector('iframe');

  const ouvert = () => Boolean(d.open);
  const reprendreSouris = () => {
    if (tactile) return;
    try {
      canvasJeu?.requestPointerLock?.()?.catch?.(() => {});
    } catch {
      // un clic sur la scène la reprendra
    }
  };
  const fermer = ({ souris = false } = {}) => {
    if (!ouvert()) return false;
    if (typeof d.close === 'function') d.close();
    else d.removeAttribute('open');
    // la page s'arrête (sons, minuteries) : l'écran est vidé
    page.removeAttribute('src');
    if (souris) reprendreSouris();
    return true;
  };
  const ouvrir = (href, nom = '') => {
    const chemin = pageDuSite(href, fenetre?.location?.origin);
    if (!chemin) return false;
    titre.textContent = nom || chemin;
    page.title = nom || chemin;
    page.src = chemin;
    if (doc.pointerLockElement) doc.exitPointerLock?.();
    if (!ouvert()) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
    d.querySelector('[data-retour]').focus?.();
    return true;
  };
  // Échap dans la page chargée : elle a son propre document, on l'écoute à chaque chargement
  page.addEventListener('load', () => {
    try {
      // un lien de la page vers le musée 3D : pas de jeu dans le jeu, on revient simplement à la visite
      if (/^\/musee\/?/.test(page.contentWindow?.location?.pathname ?? '')) {
        fermer();
        return;
      }
      page.contentWindow?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') fermer();
      });
    } catch {
      // une page d'une autre origine : Échap reste au bouton
    }
  });
  d.querySelector('[data-retour]').addEventListener('click', () => fermer({ souris: true }));
  // fermé par Échap (fenêtre native) : la page s'arrête aussi
  d.addEventListener('close', () => page.removeAttribute('src'));
  d.addEventListener('keydown', (e) => e.stopPropagation());
  // la demande du moteur : on la prend si c'est une page du site
  const surPage = (e) => {
    const href = e?.detail?.href;
    if (href && ouvrir(href, e.detail.titre)) e.preventDefault?.();
  };
  fenetre?.addEventListener?.('ouvrir-page', surPage);

  return {
    dialogue: d,
    page,
    ouvrir,
    fermer,
    get ouvert() {
      return ouvert();
    },
    demonter() {
      fenetre?.removeEventListener?.('ouvrir-page', surPage);
      fermer();
      d.remove();
    },
  };
}
