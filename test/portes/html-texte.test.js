// La relecture en texte d'une page HTML du site : titres, listes, tableaux et liens numérotés.
import { describe, expect, it } from 'vitest';
import { decoder, lirePage } from '../../src/render/html-texte.js';
import { displayWidth } from '../../src/render/terminal.js';

const PAGE = `<!doctype html><html><head><title>x</title></head><body><a class="skip" href="#contenu">Aller au contenu</a>
<main id="contenu">
  <!-- commentaire -->
  <h1>Pour le&nbsp;jury</h1>
  <p class="chapeau">Un musée, <strong>six visites</strong>&nbsp;: ${'très '.repeat(30)}courtes.</p>
  <ol>
    <li><p>Sujet national</p><h2>Le musée</h2>
      <p><a href="/musee/">Entrer</a> <a href="/musee/?final=1&amp;son=0">Le final</a> <a href="#ici">ici</a> <a href="/musee/">Revenir</a></p></li>
  </ol>
  <ul><li>Une puce ${'longue '.repeat(20)}fin</li></ul>
  <table><tr><th>Outil</th><th>Rôle</th></tr><tr><td>lampe</td><td>réveiller<br>les souvenirs</td></tr></table>
  <p hidden>caché <span>aussi</span></p>
  <div aria-hidden="true"><div>décor</div> encore</div>
  <script>alert('non')</script><style>.x{}</style><svg><text>dessin</text></svg>
  <p>&#233;t&#xE9; &inconnue; &#99999999;<img src="a" alt=""></p>
</main><footer><p>pied</p></footer></body></html>`;

describe('une page du site relue au terminal', () => {
  const { titre, lignes, liens } = lirePage(PAGE, 'https://musee.test');
  const texte = lignes.join('\n');

  it('garde le titre, les rubriques, les puces et les tableaux en 80 colonnes', () => {
    expect(titre).toBe('Pour le jury');
    expect(texte).toContain('▌ Le musée\n────');
    expect(texte).toContain('  • Une puce longue');
    expect(texte).toMatch(/\n    longue/);
    expect(texte).toContain('Outil · Rôle');
    expect(texte).toContain('lampe · réveiller les souvenirs');
    expect(texte).toContain('Un musée, six visites :');
    for (const l of lignes) expect(displayWidth(l)).toBeLessThanOrEqual(80);
  });

  it('numérote les liens sans les répéter ni suivre les ancres', () => {
    expect(liens).toEqual([
      { label: 'Entrer', url: 'https://musee.test/musee/' },
      { label: 'Le final', url: 'https://musee.test/musee/?final=1&son=0' },
    ]);
    expect(texte).toContain('Entrer [1] Le final [2] ici Revenir [1]');
  });

  it('laisse les ancres lisibles, sauf quand les décoder casserait l’adresse', () => {
    const ancres = lirePage('<main><a href="https://ex.test/#donn%C3%A9es">a</a> <a href="/x#deux%20mots">b</a> <a href="/y#%E9">c</a></main>', 'https://musee.test').liens;
    expect(ancres.map((l) => l.url)).toEqual(['https://ex.test/#données', 'https://musee.test/x#deux%20mots', 'https://musee.test/y#%E9']);
  });

  it('ne lit ni ce qui est masqué ni ce qui n’est pas du texte', () => {
    for (const absent of ['caché', 'aussi', 'décor', 'encore', 'alert', 'dessin', 'commentaire', 'pied', 'Aller au contenu']) expect(texte).not.toContain(absent);
    expect(texte).toContain('été &inconnue; &#99999999;');
    expect(decoder('A &amp;lt; B')).toBe('A &lt; B');
    expect(lirePage('<p>sans main</p>', 'https://musee.test')).toEqual({ titre: '', lignes: ['sans main'], liens: [] });
  });

  it('garde masqué un bloc qui en contient un pareil, et supporte une fermeture orpheline', () => {
    const page = '<main><div hidden><div>dedans</div> toujours dedans</div></ul><p>dehors</p></main>';
    expect(lirePage(page, 'https://musee.test').lignes.join(' ').trim()).toBe('dehors');
  });
});
