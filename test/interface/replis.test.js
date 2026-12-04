// @vitest-environment happy-dom
// Les replis de l'interface : navigateur sans <dialog>, focus rendu au bouton, appareils et plans incomplets.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { monterCarte } from '../../www/musee/interface/carte.js';
import { creerDidacticiel } from '../../www/musee/interface/didacticiel.js';
import { monterBoutonManette } from '../../www/musee/interface/manette.js';
import { monterPhoto } from '../../www/musee/interface/photo.js';
import { monterReprise, pointDeReprise } from '../../www/musee/interface/progression.js';
import { creerSuivi } from '../../www/musee/interface/suivi.js';

const memoire = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
// un <dialog> d'un vieux navigateur : ni showModal ni close, « open » suit l'attribut
const sansDialogue = (d) => {
  d.showModal = undefined;
  d.close = undefined;
  Object.defineProperty(d, 'open', { get: () => d.hasAttribute('open'), configurable: true });
  return d;
};

describe('les replis de l’interface', () => {
  beforeEach(() => {
    document.body.className = '';
    document.body.innerHTML = '<div class="ligne"></div>';
  });

  it('le plan s’ouvre et se ferme sans <dialog> natif', () => {
    const suivi = creerSuivi({ doc: document });
    const c = monterCarte({ doc: document, conteneur: document.querySelector('.ligne'), suivi, stockage: memoire() });
    sansDialogue(c.dialogue);
    c.dialogue.querySelector('canvas').getContext = () => null;
    expect(c.ouvrir()).toBe(true);
    expect(c.dialogue.hasAttribute('open')).toBe(true);
    expect(c.fermer()).toBe(true);
    expect(c.dialogue.hasAttribute('open')).toBe(false);
  });

  it('l’aperçu photo s’ouvre sans <dialog> natif', async () => {
    const gl = document.createElement('canvas');
    const rendu = () => ({ renderer: { domElement: gl, render() {}, getPixelRatio: () => 1, setPixelRatio() {} }, scene: {}, camera: {} });
    const p = monterPhoto({ doc: document, conteneur: document.querySelector('.ligne'), rendu, URLImpl: { createObjectURL: () => 'blob:x', revokeObjectURL() {} } });
    sansDialogue(p.apercu);
    const toile = document.createElement('canvas');
    toile.getContext = () => ({ drawImage() {}, fillRect() {}, fillText() {}, measureText: () => ({ width: 10 }) });
    toile.toBlob = (fn) => fn(new Blob(['png']));
    const creer = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((t) => (t === 'canvas' ? toile : creer(t)));
    p.entrer();
    expect(await p.prendre()).toBe(true);
    document.createElement.mockRestore();
    expect(p.apercu.hasAttribute('open')).toBe(true);
  });

  it('la fenêtre du téléphone rend le focus à son bouton, et ignore un état inchangé', () => {
    document.body.insertAdjacentHTML('beforeend', '<div id="manette"><button class="manette-ouvrir"></button></div>');
    const m = monterBoutonManette({ doc: document, conteneur: document.querySelector('.ligne'), Observateur: null });
    m.ouvrir();
    m.fenetre.querySelector('.nl-fermer').focus();
    m.fermer();
    expect(document.activeElement).toBe(m.bouton);
    const avant = m.bouton.textContent;
    m.maj();
    expect(m.bouton.textContent).toBe(avant);
  });

  it('le didacticiel se rabat sur le clavier pour un mode sans texte, et ne court pas sans durée', () => {
    const etapes = [{ id: 'courir', duree: 9, textes: { clavier: ['Maj', 'Tiens Maj pour courir'] } }];
    const d = creerDidacticiel({ doc: document, conteneur: document.body, stockage: memoire(), mode: 'tactile', etapes });
    d.demarrer();
    expect(d.element.querySelector('.nl-touche').textContent).toBe('Maj');
    // un saut de position sans temps écoulé ne compte pas comme une course
    expect(d.maj(0, 50, 50)).toBe(false);
    expect(d.maj(0, 0, 0)).toBe(false);
    // la dernière consigne passée, il n'y a plus d'étape
    d.maj(9);
    expect(d.etape).toBeNull();
  });

  it('la reprise se pose en anglais, et un plan sans salles renvoie au hall', () => {
    const r = monterReprise({ doc: document, visite: { zone: 'sante', reveillees: ['a', 'b'], visitees: [] }, nomDe: () => 'Santé', lang: 'en' });
    expect(r.dialogue.lang).toBe('en');
    expect(r.dialogue.querySelector('h2').textContent).toBe('Resume your visit?');
    expect(r.dialogue.querySelector('.nl-reprise-texte').textContent).toBe('You were in “Santé”, with 2 memories awakened. The fireflies you found stay found.');
    expect(pointDeReprise({ x: -8, z: -15, cap: 0, zone: 'sante' }, {})).toEqual({ x: 0, z: 7.2, yaw: 0 });
  });
});
