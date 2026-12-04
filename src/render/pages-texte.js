// « curl -sL nuitlucide.fr/jury » : les pages écrites du site, relues en texte pour le terminal.
// Le navigateur reçoit toujours la page d'origine.
import { readFile } from 'node:fs/promises';
import { chargerMusee, lireSite } from '../data/musee.js';
import { renderCredits } from '../musee/credits.js';
import { renderConfidentialite, renderMentions } from '../musee/legal.js';
import { lirePage } from './html-texte.js';
import { isTerminalClient, sendText } from './negotiate.js';
import { renderPage } from './terminal.js';

export const PAGES_ECRITES = {
  '/jury': () => readFile(new URL('../../www/jury.html', import.meta.url), 'utf8'),
  '/sobriete': () => readFile(new URL('../../www/sobriete.html', import.meta.url), 'utf8'),
  '/credits': () => renderCredits(chargerMusee()),
  '/confidentialite': () => renderConfidentialite(lireSite()),
  '/mentions-legales': () => renderMentions(lireSite()),
};

const veutLeTexte = (req) => isTerminalClient(req) && (req.query.format === 'text' || Boolean(req.headers['user-agent']));

export function texteDePage(html, { site, chemin }) {
  const { titre, lignes, liens } = lirePage(html, site);
  return renderPage({
    titre: titre || 'Nuit Lucide',
    sections: [{ brut: lignes }],
    // Les notes de la page gardent leurs numéros : les liens ajoutés viennent après.
    liens: [...liens, { label: 'Cette page dans un navigateur', url: `${site}${chemin}` }, { label: 'Tout le musée au terminal', url: site }],
  });
}

export function routesPagesTexte(app, { site, pages = PAGES_ECRITES }) {
  for (const [chemin, lire] of Object.entries(pages)) {
    app.get(chemin, async (req, res, next) => {
      if (!veutLeTexte(req)) return next();
      return sendText(res, texteDePage(await lire(), { site, chemin }));
    });
  }
}
