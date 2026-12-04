// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { monterEcran, pageDuSite } from '../../www/musee/interface/ecran.js';

const demande = (href, titre = 'La machine à souvenirs') => {
  const ev = new CustomEvent('ouvrir-page', { detail: { href, titre }, cancelable: true });
  return window.dispatchEvent(ev);
};

describe('l’écran du musée', () => {
  beforeEach(() => {
    document.body.className = '';
    document.body.innerHTML = '<canvas id="scene"></canvas>';
  });

  it('ne garde que les pages du site', () => {
    expect(pageDuSite('/machine', 'https://nuitlucide.fr')).toBe('/machine');
    expect(pageDuSite('https://nuitlucide.fr/labo/?a=1#b', 'https://nuitlucide.fr')).toBe('/labo/?a=1#b');
    expect(pageDuSite('https://ailleurs.example/x', 'https://nuitlucide.fr')).toBeNull();
    expect(pageDuSite('http://[mauvais', 'https://nuitlucide.fr')).toBeNull();
  });

  it('prend la demande du jeu : la page s’ouvre dans l’écran, le jeu ne navigue pas', () => {
    const e = monterEcran({ doc: document, fenetre: window });
    expect(demande('/machine')).toBe(false);
    expect(e.ouvert).toBe(true);
    expect(e.page.getAttribute('src')).toBe('/machine');
    expect(e.dialogue.querySelector('.nl-ecran-titre').textContent).toBe('La machine à souvenirs');
    expect(e.dialogue.getAttribute('aria-modal')).toBe('true');
    // « Retour au musée » : l'écran se vide et la souris revient au jeu
    const canvas = document.querySelector('#scene');
    canvas.requestPointerLock = vi.fn(() => Promise.resolve());
    e.dialogue.querySelector('[data-retour]').click();
    expect(e.ouvert).toBe(false);
    expect(e.page.hasAttribute('src')).toBe(false);
    e.demonter();
  });

  it('laisse passer une adresse d’ailleurs, ou une demande sans adresse', () => {
    const e = monterEcran({ doc: document, fenetre: window });
    expect(demande('https://ailleurs.example/x')).toBe(true);
    expect(e.ouvert).toBe(false);
    expect(window.dispatchEvent(new CustomEvent('ouvrir-page', { detail: {}, cancelable: true }))).toBe(true);
    expect(e.fermer()).toBe(false);
    e.demonter();
  });

  it('Échap dans la page chargée referme l’écran ; en anglais, la barre parle anglais', () => {
    const e = monterEcran({ doc: document, fenetre: window, lang: 'en', tactile: true });
    expect(e.dialogue.querySelector('[data-retour]').textContent).toBe('Back to the museum · Esc');
    e.ouvrir('/labo/', '');
    expect(e.dialogue.querySelector('.nl-ecran-titre').textContent).toBe('/labo/');
    // la page chargée a son document : Échap y est écouté
    const ecouteurs = {};
    Object.defineProperty(e.page, 'contentWindow', { value: { addEventListener: (t, fn) => (ecouteurs[t] = fn) }, configurable: true });
    e.page.dispatchEvent(new Event('load'));
    ecouteurs.keydown({ key: 'a' });
    expect(e.ouvert).toBe(true);
    ecouteurs.keydown({ key: 'Escape' });
    expect(e.ouvert).toBe(false);
    // une page qui refuse qu'on l'écoute ne casse rien
    Object.defineProperty(e.page, 'contentWindow', { get: () => { throw new Error('autre origine'); }, configurable: true });
    e.page.dispatchEvent(new Event('load'));
    e.demonter();
  });

  it('un lien de la page vers le musée 3D referme l’écran au lieu d’ouvrir le jeu dans le jeu', () => {
    const e = monterEcran({ doc: document, fenetre: window, tactile: true });
    e.ouvrir('/machine', 'La machine');
    Object.defineProperty(e.page, 'contentWindow', { value: { location: { pathname: '/musee/' }, addEventListener: vi.fn() }, configurable: true });
    e.page.dispatchEvent(new Event('load'));
    expect(e.ouvert).toBe(false);
    e.demonter();
  });

  it('se replie sans <dialog> natif, et se vide quand la fenêtre se ferme d’elle-même', () => {
    const e = monterEcran({ doc: document, fenetre: window });
    e.dialogue.showModal = undefined;
    e.dialogue.close = undefined;
    Object.defineProperty(e.dialogue, 'open', { get: () => e.dialogue.hasAttribute('open'), configurable: true });
    expect(e.ouvrir('/machine')).toBe(true);
    expect(e.dialogue.hasAttribute('open')).toBe(true);
    expect(e.ouvrir('https://ailleurs.example/')).toBe(false);
    e.dialogue.dispatchEvent(new Event('close'));
    expect(e.page.hasAttribute('src')).toBe(false);
    expect(e.fermer()).toBe(true);
    e.demonter();
  });
});
