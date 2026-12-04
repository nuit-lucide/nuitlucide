// La machine à souvenirs au terminal : trois cartels différents, en 80 colonnes ; le navigateur garde la sienne.
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { texteMachine, tirer } from '../../src/render/machine.js';
import { displayWidth } from '../../src/render/terminal.js';
import { appMcp, musee } from './outils.js';

const CURL = { Accept: '*/*', 'User-Agent': 'curl/8.9.1' };

describe('la machine à souvenirs au terminal', () => {
  it('tire des œuvres différentes avec le hasard qu’on lui donne', () => {
    const oeuvres = ['a', 'b', 'c', 'd'];
    expect(tirer(oeuvres, 3, () => 0)).toEqual(['a', 'b', 'c']);
    expect(tirer(oeuvres, 3, (n) => n - 1)).toEqual(['d', 'c', 'b']);
    expect(new Set(tirer(oeuvres)).size).toBe(3);
    expect(tirer(['seule'])).toEqual(['seule']);
    expect(oeuvres).toHaveLength(4);
  });

  it('montre trois rouleaux, chacun avec la commande qui ouvre son cartel', async () => {
    const { app } = appMcp();
    const r = await request(app).get('/tirage').set(CURL);
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toContain('text/plain');
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.text).toContain('LA MACHINE À SOUVENIRS');
    expect(r.text.match(/┌─ Rouleau \d/g)).toHaveLength(3);
    const commandes = [...r.text.matchAll(/curl -sL https:\/\/musee\.test(\/oeuvre\/\S+)/g)].map((m) => m[1]);
    expect(new Set(commandes).size).toBe(3);
    expect((await request(app).get(commandes[0]).set(CURL)).status).toBe(200);
    for (const l of r.text.split('\n')) expect(displayWidth(l)).toBeLessThanOrEqual(80);
  });

  it('montre aussi un souvenir sans année ni résumé, sans trou dans le cadre', () => {
    const nu = { oeuvres: [{ id: 'nu', titre: 'Un souvenir nu', salle: 'x' }], nomSalle: () => 'Réserve' };
    const texte = texteMachine(nu, { site: 'https://musee.test' });
    expect(texte).toContain('Un souvenir nu');
    expect(texte).not.toMatch(/undefined|\(\)/);
    expect(texte).toContain('curl -sL https://musee.test/oeuvre/nu');
  });

  it('envoie le navigateur à la machine, et le dit quand les collections sont vides', async () => {
    const { app } = appMcp();
    const r = await request(app).get('/tirage').set({ Accept: 'text/html', 'User-Agent': 'Mozilla/5.0' });
    expect([r.status, r.headers.location]).toEqual([302, '/machine']);
    expect(texteMachine({ ...musee(), oeuvres: [] }, { site: 'https://musee.test' })).toContain('Les rouleaux sont vides');
  });
});
