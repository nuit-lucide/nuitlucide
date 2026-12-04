// @vitest-environment happy-dom
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPLI_BAIE, montrerRepliBaie } from '../../www/musee/monde/repli.js';

describe('montrerRepliBaie', () => {
  it('ajoute une seule fois l’image décrite de la baie, avec sa légende', () => {
    const conteneur = document.createElement('div');
    const f = montrerRepliBaie(conteneur, { doc: document });
    const img = f.querySelector('img');
    expect(img.getAttribute('alt')).toBe(REPLI_BAIE.alt.fr);
    expect(img.getAttribute('srcset')).toContain('baie-repli-800.webp 800w');
    expect(img.getAttribute('width')).toBe('1280');
    expect(img.getAttribute('height')).toBe('720');
    expect(f.querySelector('figcaption').textContent).toBe(REPLI_BAIE.legende.fr);
    expect(montrerRepliBaie(conteneur, { doc: document })).toBe(f);
    expect(conteneur.querySelectorAll('figure')).toHaveLength(1);
  });

  it('en anglais si demandé ; sans conteneur, rien', () => {
    const f = montrerRepliBaie(document.createElement('div'), { doc: document, langue: 'en' });
    expect(f.querySelector('img').getAttribute('alt')).toBe(REPLI_BAIE.alt.en);
    expect(f.querySelector('figcaption').textContent).toContain('the museum orbits the Earth');
    expect(montrerRepliBaie(null)).toBeNull();
  });

  it('les images existent et restent légères', () => {
    for (const nom of ['baie-repli.webp', 'baie-repli-800.webp']) {
      // chemin du dépôt (le URL de happy-dom n'est pas celui de Node)
      const chemin = path.join(process.cwd(), 'www/musee/monde', nom);
      expect(existsSync(chemin)).toBe(true);
      expect(statSync(chemin).size).toBeLessThan(60 * 1024);
    }
  });
});
