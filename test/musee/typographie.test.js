// La typographie française des pages du musée : une espace insécable, jamais une espace
// ordinaire, devant « : ; ! ? » et à l'intérieur des guillemets, dans le texte visible
// (hors scripts, styles et code). Sinon, un deux-points peut partir seul à la ligne.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { chargerMusee, lireEditions, lireSite } from '../../src/data/musee.js';
import { renderCredits } from '../../src/musee/credits.js';
import { renderConfidentialite, renderMentions } from '../../src/musee/legal.js';
import { renderVisite } from '../../src/musee/visite.js';

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const lire = (...p) => readFileSync(path.join(racine, ...p), 'utf8');

export function fautesTypo(html) {
  const texte = html.replace(/<(script|style|code|pre|kbd)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  return texte.split(/<[^>]+>/).flatMap((m) => [...m.matchAll(/.{0,25}( [:;!?]|« | »).{0,10}/g)].map((f) => f[0].trim()));
}

// Les chaînes d'une donnée qui gardent une espace ordinaire devant « : ; ! ? » ou dans les guillemets.
// La visite guidée, les cartels 3D, curl et MCP lisent les données sans passer par le rendu des pages.
export function fautesDonnees(valeur, chemin = '') {
  if (typeof valeur === 'string') return / [:;!?]|« | »/.test(valeur) ? [`${chemin} → ${valeur.slice(0, 60)}`] : [];
  if (valeur && typeof valeur === 'object') {
    return Object.entries(valeur).flatMap(([cle, v]) => fautesDonnees(v, `${chemin}/${cle}`));
  }
  return [];
}

const donnees = (nom) => JSON.parse(lire('src', 'data', `${nom}.json`));

describe('la typographie française des données', () => {
  it('repère une chaîne fautive où qu’elle soit', () => {
    expect(fautesDonnees({ a: [{ b: 'Oui !' }, 'Non !'], c: 3 })).toEqual(['/a/0/b → Oui !']);
  });

  it('pose une espace insécable dans les transitions de la visite guidée', () => {
    expect(fautesDonnees(donnees('visites'))).toEqual([]);
  });

  it('pose une espace insécable dans les descriptions des salles', () => {
    expect(fautesDonnees(donnees('salles'))).toEqual([]);
  });

  it('pose une espace insécable dans les questions de l’exposition', () => {
    expect(fautesDonnees(donnees('souvenir-futur'))).toEqual([]);
  });

  it('pose une espace insécable dans les textes des cartels', () => {
    expect(fautesDonnees(donnees('oeuvres').map((o) => o.texte))).toEqual([]);
  });

  it('pose une espace insécable dans les racines des œuvres', () => {
    expect(fautesDonnees(donnees('oeuvres').map((o) => o.racine ?? {}))).toEqual([]);
  });
});

describe('la typographie française des pages', () => {
  it('repère une espace ordinaire avant la ponctuation haute et dans les guillemets', () => {
    expect(fautesTypo('<p>Bonjour ! « Oui »</p><code>a ? b : c</code>')).toEqual(['Bonjour ! « Oui »']);
    expect(fautesTypo('<p>Bonjour ! « Oui »</p>')).toEqual([]);
  });

  it('pose une espace insécable partout dans le texte visible du musée', () => {
    const musee = chargerMusee();
    const site = lireSite();
    const pages = {
      accueil: lire('www', 'index.html'),
      machine: lire('www', 'machine.html'),
      planche: lire('www', 'planche.html'),
      visite: renderVisite(musee, lireEditions()),
      credits: renderCredits(musee),
      mentions: renderMentions(site),
      confidentialite: renderConfidentialite(site),
    };
    for (const [nom, html] of Object.entries(pages)) expect(fautesTypo(html), nom).toEqual([]);
  });
});
