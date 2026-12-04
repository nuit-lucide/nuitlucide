// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { CHOIX_EN, TEXTES, actionsBorne, remplir, textesDe, traduireChoix } from '../../www/musee/monde/langue.js';
import { enteteMur, ligneDate } from '../../www/musee/monde/mur.js';
import { elementCartel, monterBorne } from '../../www/musee/monde/souvenir.js';

const CHOIX = {
  titre: 'Ton souvenir du futur',
  intro: 'Le gardien te tend un cartel vierge.',
  etapes: [
    { id: 'domaine', question: 'Dans quel domaine ?', choix: [{ id: 'ocean', libelle: 'Les océans' }, { id: 'inconnu', libelle: 'Un domaine neuf' }] },
    { id: 'reussite', question: 'Qu’ont-ils réussi ?', parDomaine: { ocean: [{ id: 'poissons', libelle: 'ont fait revenir les poissons' }], vide: null } },
    { id: 'nouvelle', question: 'Une question neuve ?', choix: [{ id: 'x', libelle: 'X' }] },
  ],
};

describe('textes', () => {
  it('les deux langues ont les mêmes clés ; une langue inconnue retombe sur le français', () => {
    expect(Object.keys(TEXTES.en).sort()).toEqual(Object.keys(TEXTES.fr).sort());
    expect(textesDe('en')).toBe(TEXTES.en);
    expect(textesDe('xx')).toBe(TEXTES.fr);
  });

  it('remplir cite les valeurs entre accolades et laisse les autres', () => {
    expect(remplir('Step {n} of {total}', { n: 2, total: 4 })).toBe('Step 2 of 4');
    expect(remplir('{n} et {rien}', { n: 1 })).toBe('1 et {rien}');
    expect(remplir('sans valeurs')).toBe('sans valeurs');
  });

  it('les boutons de la manette tiennent en 24 caractères, dans les deux langues', () => {
    for (const langue of ['fr', 'en']) for (const a of actionsBorne(langue)) expect(a.libelle.length).toBeLessThanOrEqual(24);
    expect(actionsBorne('en').map((a) => a.libelle)).toEqual(['Previous choice', 'Next choice', 'Choose', 'Back']);
    expect(actionsBorne()[0].libelle).toBe('Choix précédent');
  });

  it('chaque choix anglais tient sur un bouton (48 caractères au plus)', () => {
    for (const l of Object.values(CHOIX_EN.libelles)) expect(l.length).toBeLessThanOrEqual(48);
  });
});

describe('traduireChoix', () => {
  it('rend les listes en anglais, mêmes identifiants ; un texte inconnu reste en français', () => {
    const en = traduireChoix(CHOIX, 'en');
    expect(en.titre).toBe('Your memory of the future');
    expect(en.intro).toBe(CHOIX_EN.intro);
    expect(en.etapes[0].question).toBe('Which field?');
    expect(en.etapes[0].choix).toEqual([{ id: 'ocean', libelle: 'The oceans' }, { id: 'inconnu', libelle: 'Un domaine neuf' }]);
    expect(en.etapes[1].parDomaine.ocean).toEqual([{ id: 'poissons', libelle: 'brought the fish back' }]);
    expect(en.etapes[1].parDomaine.vide).toEqual([]);
    expect(en.etapes[2].question).toBe('Une question neuve ?');
    // l'original n'est pas touché
    expect(CHOIX.etapes[0].choix[0].libelle).toBe('Les océans');
  });

  it('en français, ou sans choix, rien ne change ; sans intro, pas d’intro', () => {
    expect(traduireChoix(CHOIX, 'fr')).toBe(CHOIX);
    expect(traduireChoix(CHOIX)).toBe(CHOIX);
    expect(traduireChoix(null, 'en')).toBeNull();
    expect(traduireChoix({ etapes: [] }, 'en').intro).toBe('');
    expect(traduireChoix({}, 'en').etapes).toEqual([]);
  });
});

describe('borne et mur en anglais', () => {
  it('la borne parle anglais, le cartel écrit garde son texte', async () => {
    const calque = document.createElement('div');
    document.body.append(calque);
    const envoyer = vi.fn(async () => ({ ok: false, status: 429, json: async () => ({}) }));
    const b = monterBorne(calque, { ...traduireChoix(CHOIX, 'en'), envoyer, doc: document, textes: TEXTES.en, langue: 'en' });
    expect(b.element.getAttribute('lang')).toBe('en');
    expect(b.element.querySelector('legend').textContent).toBe('Step 1 of 3: Which field?');
    expect([...b.element.querySelectorAll('button')].map((x) => x.textContent)).toEqual(['The oceans', 'Un domaine neuf', 'Close']);
    b.action('valider');
    expect([...b.element.querySelectorAll('button')].map((x) => x.textContent)).toEqual(['brought the fish back', 'Back', 'Close']);
    b.action('valider');
    b.action('valider');
    expect(b.element.querySelector('.monde-borne-etape').textContent).toBe('Your memory');
    b.action('valider');
    expect(b.element.querySelector('[role="status"]').textContent).toBe('The curator is writing your label.');
    await b.envoi;
    expect(b.element.querySelector('[role="alert"]').textContent).toBe('One memory at a time. The curator is catching their breath.');
    expect([...b.element.querySelectorAll('button')].map((x) => x.textContent)).toEqual(['Try again', 'Close']);
    b.fermer();
    const c = elementCartel(document, { titre: 'La forêt de Brest', annee: 2038 }, TEXTES.en);
    expect(c.querySelector('.cartel-date').textContent).toBe('Memory of the future, around 2038');
    expect(c.querySelector('.cartel-titre').textContent).toBe('La forêt de Brest');
    expect(c.getAttribute('lang')).toBe('fr');
    expect(elementCartel(document, {}, TEXTES.en).querySelector('.cartel-date').textContent).toBe('Memory of the future');
  });

  it('le mur : en-tête et date en anglais', () => {
    expect(enteteMur(0, TEXTES.en)).toBe('Pop-up exhibition: memories brought back by visitors');
    expect(enteteMur(1, TEXTES.en)).toBe('Pop-up exhibition: 1 memory brought back by a visitor');
    expect(enteteMur(12, TEXTES.en)).toBe('Pop-up exhibition: 12 memories brought back by visitors');
    expect(ligneDate({ annee: 2038, numero: 'n° 7' }, TEXTES.en)).toBe('around 2038, n° 7');
    expect(ligneDate({}, TEXTES.en)).toBe('some day');
  });
});
