// Une page HTML simple du site (titres, paragraphes, listes, tableaux, liens) relue en 80 colonnes :
// la page reste la seule source de son contenu, le terminal ne la recopie pas.
import { rule, WIDTH, wrap } from './terminal.js';

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', hellip: '…', mdash: '—', ndash: '–', times: '×', minus: '−', copy: '©' };
const TITRES = new Set(['h2', 'h3', 'h4']);
const BLOCS = new Set(['p', 'li', 'dt', 'dd', 'tr', 'caption', 'figcaption', 'summary', 'div', 'section', 'article', 'ul', 'ol', 'dl', 'table', 'figure', 'pre', 'blockquote', 'details', 'h1', ...TITRES]);
const VIDES = new Set(['br', 'img', 'input', 'meta', 'link', 'hr', 'source', 'wbr']);

export const decoder = (texte) => texte.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, nom) => {
  if (nom[0] !== '#') return ENTITES[nom.toLowerCase()] ?? tout;
  const code = nom[1].toLowerCase() === 'x' ? Number.parseInt(nom.slice(2), 16) : Number(nom.slice(1));
  return code <= 0x10ffff ? String.fromCodePoint(code) : tout;
});

// L'ancre d'une adresse reste lisible (les accents plutôt que des %C3%A9) : elle ne part jamais au serveur.
function adresseLisible(href) {
  const diese = href.indexOf('#');
  if (diese < 0) return href;
  try {
    const ancre = decodeURIComponent(href.slice(diese));
    return /\s/.test(ancre) ? href : href.slice(0, diese) + ancre;
  } catch {
    return href;
  }
}

const attribut = (attributs, nom) => new RegExp(`\\s${nom}="([^"]*)"`).exec(attributs)?.[1];
const masque = (attributs) => /\s(hidden|data-sans-texte)(\s|=|$)/.test(attributs) || attribut(attributs, 'aria-hidden') === 'true';

/** Rend { titre, lignes, liens } à partir du contenu de <main>. */
export function lirePage(html, site) {
  const principal = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1] ?? html;
  const propre = principal.replace(/<!--[\s\S]*?-->|<(script|style|svg|template|form)\b[\s\S]*?<\/\1>/gi, ' ');
  const lignes = [];
  const liens = [];
  const blocs = [];
  const ouverts = []; // les éléments masqués : leur contenu ne se lit pas
  let titre = '';
  let texte = '';
  let lien = null;

  const vider = () => {
    const t = texte.replace(/\s+/g, ' ').trim();
    texte = '';
    if (!t) return;
    const bloc = blocs.at(-1);
    if (bloc === 'h1' && !titre) { titre = t; return; }
    if (TITRES.has(bloc)) lignes.push(`▌ ${t}`, rule('─'));
    else if (bloc === 'li') lignes.push(...wrap(t, WIDTH - 4).map((l, i) => (i ? '    ' : '  • ') + l));
    else lignes.push(...wrap(t));
    lignes.push('');
  };

  for (const [morceau, ferme, nomBrut, attributs] of propre.matchAll(/<(\/?)([a-z][a-z0-9]*)\b([^>]*)>|[^<]+|</gi)) {
    if (!nomBrut) {
      if (!ouverts.length) texte += decoder(morceau);
      continue;
    }
    const nom = nomBrut.toLowerCase();
    if (ouverts.length) {
      if (nom === ouverts.at(-1) && ferme) ouverts.pop();
      else if (nom === ouverts.at(-1) && !VIDES.has(nom)) ouverts.push(nom);
      continue;
    }
    if (!ferme && !VIDES.has(nom) && masque(attributs)) { ouverts.push(nom); continue; }
    if (nom === 'a') {
      if (!ferme) lien = { href: attribut(attributs, 'href'), debut: texte.length };
      else if (lien) {
        const label = texte.slice(lien.debut).replace(/\s+/g, ' ').trim();
        if (label && lien.href && !lien.href.startsWith('#')) {
          const url = adresseLisible(new URL(decoder(lien.href), `${site}/`).href);
          let n = liens.findIndex((l) => l.url === url) + 1;
          if (!n) n = liens.push({ label, url });
          texte += ` [${n}]`;
        }
        lien = null;
      }
    } else if (nom === 'br') texte += ' ';
    else if ((nom === 'td' || nom === 'th') && ferme) texte += ' · ';
    else if (BLOCS.has(nom)) {
      if (nom === 'tr' && ferme) texte = texte.replace(/ · \s*$/, '');
      vider();
      if (ferme) {
        const i = blocs.lastIndexOf(nom);
        if (i >= 0) blocs.length = i;
      } else blocs.push(nom);
    }
  }
  vider();
  while (lignes.at(-1) === '') lignes.pop();
  return { titre, lignes, liens };
}
