// @vitest-environment happy-dom
// Le module de bout en bout, comme le monte le moteur : plan, photo, didacticiel et reprise, en français et en anglais.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerInterface } from '../../www/musee/interface/interface.js';
import { CLE as CLE_VISITE } from '../../www/musee/interface/progression.js';

const memoire = (depart = {}) => {
  const m = new Map(Object.entries(depart));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};
const sante = { id: 'sante', nom: 'Santé', x0: -17, x1: -3, z0: -21, z1: -10, porte: { x: -3, z: -15.5, axe: 'z' } };
const plan = { places: [sante], exposition: [{ salle: sante, oeuvres: [{ id: 'a' }] }], phares: [], lucioles: [] };
// le rendu du moteur, sans WebGL
const rendu = () => {
  const gl = document.createElement('canvas');
  return { domElement: gl, render: vi.fn(), getPixelRatio: () => 1, setPixelRatio: vi.fn() };
};
// une toile 2D qui accepte tout (créée par la fonction d'origine : le test remplace createElement)
const creerOrigine = document.createElement.bind(document);
const toile = () => {
  const t = creerOrigine('canvas');
  t.getContext = () => ({ drawImage() {}, fillRect() {}, fillText() {}, measureText: () => ({ width: 10 }), setTransform() {}, strokeRect() {}, beginPath() {}, arc() {}, fill() {}, moveTo() {}, closePath() {} });
  t.toBlob = (fn) => fn(new Blob(['png']));
  return t;
};

describe('le module de bout en bout', () => {
  let ctx;
  afterEach(() => vi.restoreAllMocks());
  beforeEach(() => {
    document.body.className = '';
    document.body.innerHTML = '<div id="voile" class="voile leve"></div><canvas id="scene"></canvas><div class="calque-modules"></div>';
    globalThis.URL.createObjectURL = () => 'blob:photo';
    globalThis.URL.revokeObjectURL = () => {};
    ctx = {
      ui: document.querySelector('.calque-modules'),
      joueur: { position: { x: -8, z: -15 }, cap: 0 },
      planActuel: () => plan,
      aller: vi.fn(),
      torche: { allumee: true },
      renderer: rendu(),
      scene: {},
      camera: {},
    };
  });

  it('la photo porte le nom de la salle où l’on est', async () => {
    const i = creerInterface({ doc: document, fenetre: window, stockage: memoire({ 'nl-didacticiel': '1' }) });
    i.monter(ctx);
    i.surImage(1, ctx);
    expect(i.suivi.zone).toBe('sante');
    vi.spyOn(document, 'createElement').mockImplementation((t) => (t === 'canvas' ? toile() : creerOrigine(t)));
    i.photo.entrer();
    expect(await i.photo.prendre()).toBe(true);
    expect(i.photo.apercu.querySelector('[data-telecharger]').download).toBe('nuit-lucide-2046-sante.png');
    i.demonter();
  });

  it('l’étape du plan passe quand le plan s’ouvre, par la touche M', () => {
    const i = creerInterface({ doc: document, fenetre: window, stockage: memoire() });
    i.monter(ctx);
    i.didacticiel.demarrer();
    // lampe, œuvre, course : passées par le temps
    for (let k = 0; k < 3; k++) i.surImage(10, ctx);
    expect(i.didacticiel.etape).toBe('plan');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
    i.surImage(0.1, ctx);
    expect(i.didacticiel.etape).toBe('aide');
    i.demonter();
  });

  it('la progression s’écrit à la demande et en quittant la page', () => {
    const stockage = memoire({ 'nl-didacticiel': '1' });
    const i = creerInterface({ doc: document, fenetre: window, stockage });
    i.monter(ctx);
    i.surImage(1, ctx);
    expect(i.progression.ecrire()).toBe(true);
    expect(JSON.parse(stockage.getItem(CLE_VISITE))).toMatchObject({ zone: 'sante', x: -8, z: -15 });
    i.demonter();
  });

  it('en anglais, la reprise parle anglais et garde le nom français de la salle', () => {
    const visite = JSON.stringify({ v: 1, quand: Date.now(), x: -8, z: -15, cap: 0, zone: 'sante', visitees: ['hall', 'sante'], reveillees: ['a'] });
    const i = creerInterface({ doc: document, fenetre: window, stockage: memoire({ lang: 'en', [CLE_VISITE]: visite, 'nl-didacticiel': '1' }) });
    i.monter(ctx);
    i.surImage(0.1, ctx);
    const texte = i.reprise.dialogue.querySelector('.nl-reprise-texte').textContent;
    expect(texte).toBe('You were in “Santé”, with 1 memory awakened. The fireflies you found stay found.');
    i.reprise.dialogue.querySelector('[data-reprendre]').click();
    expect(ctx.aller).toHaveBeenCalledWith({ x: -8, z: -15, yaw: 0 });
    i.demonter();
  });

  it('pendant la visite express, la reprise attend : aucune question posée', () => {
    const visite = JSON.stringify({ v: 1, quand: Date.now(), x: -8, z: -15, cap: 0, zone: 'sante', visitees: ['hall', 'sante'], reveillees: ['a'] });
    document.body.classList.add('visite-express');
    const i = creerInterface({ doc: document, fenetre: window, stockage: memoire({ [CLE_VISITE]: visite, 'nl-didacticiel': '1' }) });
    i.monter(ctx);
    i.surImage(0.1, ctx);
    expect(document.querySelector('.nl-reprise')).toBeNull();
    document.body.classList.remove('visite-express');
    i.demonter();
  });

  it('le plan en anglais emmène dans une salle visitée par l’API du moteur', () => {
    const i = creerInterface({ doc: document, fenetre: window, stockage: memoire({ lang: 'en', 'nl-didacticiel': '1' }) });
    i.monter(ctx);
    i.surImage(1, ctx);
    ctx.joueur.position.x = 0;
    ctx.joueur.position.z = -30;
    i.surImage(1, ctx);
    i.carte.ouvrir();
    const sante = i.carte.dialogue.querySelector('button[data-zone="sante"]');
    expect(sante.textContent).toBe('Santé · 0 / 1 memories');
    sante.click();
    return vi.waitFor(() => {
      expect(ctx.aller).toHaveBeenCalledWith(expect.objectContaining({ z: -15.5 }));
      i.demonter();
    });
  });
});
