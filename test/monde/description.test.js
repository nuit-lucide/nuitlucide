// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { OCEANS, REGIONS, creerDescription, decrireBaie, momentDe, regionDe } from '../../www/musee/monde/description.js';
import { RAYON_TERRE } from '../../www/musee/monde/orbite.js';

const DEG = Math.PI / 180;

describe('regionDe', () => {
  it('nomme les continents, le Moyen-Orient et l’Inde avant l’Afrique et l’Asie', () => {
    expect(regionDe(48, 2)[0]).toBe('Europe');
    expect(regionDe(15, 10)[0]).toBe('Afrique');
    expect(regionDe(25, 45)[0]).toBe('Moyen-Orient');
    expect(regionDe(20, 78)[0]).toBe('Inde');
    expect(regionDe(40, 110)[0]).toBe('Asie');
    expect(regionDe(0, 110)[0]).toBe('Asie du Sud-Est');
    expect(regionDe(-25, 134)[0]).toBe('Australie');
    expect(regionDe(40, -100)[0]).toBe('Amérique du Nord');
    expect(regionDe(-10, -60)[0]).toBe('Amérique du Sud');
    expect(regionDe(80, 0)[0]).toBe('Arctique');
    expect(regionDe(-80, 0)[0]).toBe('Antarctique');
    // l'Alaska est en Amérique, Hawaï dans le Pacifique
    expect(regionDe(58, -155)[0]).toBe('Amérique du Nord');
    expect(regionDe(20, -157)).toBe(OCEANS.pacifique);
  });

  it('ailleurs, l’océan selon la longitude (ramenée dans ]−180, 180])', () => {
    expect(regionDe(0, -30)).toBe(OCEANS.atlantique);
    expect(regionDe(-20, 75)).toBe(OCEANS.indien);
    expect(regionDe(0, -150)).toBe(OCEANS.pacifique);
    expect(regionDe(0, 210)).toBe(OCEANS.pacifique);
    expect(regionDe(48, 362)[0]).toBe('Europe');
  });

  it('chaque région a ses deux langues et dit si on y voit des villes', () => {
    for (const r of [...REGIONS, ...Object.values(OCEANS)]) {
      expect(r[0]).toBeTruthy();
      expect(r[1]).toBeTruthy();
      expect(typeof r[2]).toBe('boolean');
    }
  });
});

describe('momentDe', () => {
  it('nuit derrière la Terre, lever puis jour, coucher de l’autre côté', () => {
    expect(momentDe(0)).toBe('nuit');
    expect(momentDe(RAYON_TERRE)).toBe('lever');
    expect(momentDe(RAYON_TERRE + 10 * DEG)).toBe('lever');
    expect(momentDe(120 * DEG)).toBe('jour');
    expect(momentDe(Math.PI)).toBe('jour');
    expect(momentDe(-RAYON_TERRE)).toBe('coucher');
    expect(momentDe(2 * Math.PI - RAYON_TERRE)).toBe('coucher');
  });
});

describe('decrireBaie', () => {
  it('dit la région, le moment et l’événement, en français par défaut', () => {
    expect(decrireBaie({ moment: 'jour', lat: 15, lon: 10 })).toBe('La Terre, côté Afrique, en plein jour.');
    expect(decrireBaie({ moment: 'nuit', lat: 48, lon: 2 })).toBe('La Terre, côté Europe, de nuit : on devine les lumières des villes.');
    expect(decrireBaie({ moment: 'nuit', lat: 0, lon: -150 })).toBe('La Terre, côté océan Pacifique, de nuit.');
    expect(decrireBaie({ moment: 'nuit', lat: -80, lon: 0 })).toBe('La Terre, côté Antarctique, de nuit.');
    expect(decrireBaie({ moment: 'lever', lat: 48, lon: 2, evenement: 'vaisseau' })).toBe('Le Soleil se lève sur le bord de la Terre, côté Europe. Un cargo passe devant la Terre.');
    expect(decrireBaie({ moment: 'coucher', lat: 80, lon: 0, evenement: 'aurore' })).toContain('se couche derrière la Terre, côté Arctique. Une aurore');
  });

  it('à l’arrivée, présente la Terre de 2046 ; en anglais si le site est en anglais', () => {
    expect(decrireBaie({ moment: 'jour', lat: 15, lon: 10, arrivee: true })).toMatch(/^Par la baie d’observation : la Terre de 2046, abîmée mais en train de guérir\. La Terre, côté Afrique/);
    expect(decrireBaie({ moment: 'jour', lat: 15, lon: 10, arrivee: true, langue: 'en' })).toBe('Through the observation window: the Earth of 2046, scarred but healing. The Earth, with Africa facing us, in full daylight.');
    expect(decrireBaie({ moment: 'nuit', lat: 48, lon: 2, langue: 'en' })).toContain('at night: city lights');
    expect(decrireBaie({ moment: 'inconnu', lat: 15, lon: 10, langue: 'xx', evenement: 'rien' })).toBe('La Terre, côté Afrique, en plein jour.');
  });
});

describe('creerDescription', () => {
  it('une région vivante polie, cachée à l’écran, qui ne parle que si la phrase change', () => {
    const calque = document.createElement('div');
    const d = creerDescription(calque, { doc: document });
    expect(d.element.parentNode).toBe(calque);
    expect(d.element.getAttribute('aria-live')).toBe('polite');
    expect(d.element.getAttribute('role')).toBe('status');
    expect(d.element.classList.contains('visuellement-cache')).toBe(true);
    expect(d.annoncer('La Terre, côté Afrique, en plein jour.')).toBe(true);
    expect(d.annoncer('La Terre, côté Afrique, en plein jour.')).toBe(false);
    expect(d.annoncer('')).toBe(false);
    expect(d.element.textContent).toBe('La Terre, côté Afrique, en plein jour.');
    expect(d.element.lang).toBe('fr');
    expect(d.annoncer('The Earth, with Africa facing us, in full daylight.', 'en')).toBe(true);
    expect(d.element.lang).toBe('en');
  });
});
