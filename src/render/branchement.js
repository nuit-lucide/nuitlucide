// Ce que voit un humain qui ouvre l'adresse « /mcp » : à quoi elle sert et comment s'y brancher.
// Navigateur et terminal lisent le même contenu.
import { esc, typo } from '../musee/visite.js';
import { page } from './page.js';
import { renderPage } from './terminal.js';

const TITRE = 'Brancher un assistant sur le musée';
const INTRO = 'Cette adresse parle MCP (Model Context Protocol) : un assistant qui s’y branche visite le musée comme toi, et ne fait rien sans ton accord.';
const MODE = 'Transport HTTP « streamable », sans compte ni clé.';
const SANS_CLIENT = 'Pas de client MCP sous la main ? Le guide du musée appelle ces outils devant toi.';

export const OUTILS_EN_CLAIR = {
  chercher_oeuvre: 'chercher des souvenirs par mots, salle ou années',
  decrire_salle: 'voir le plan du musée ou le contenu d’une salle',
  raconter_oeuvre: 'lire un cartel complet, avec sa racine réelle et sa source',
  lancer_visite: 'proposer un parcours sur un thème',
  reveiller_souvenir: 'ajouter 1 au compteur public, après ton accord',
  composer_visite_guidee: 'publier sous un code la visite que tu demandes',
  guider_visite: 't’emmener devant une œuvre à l’écran, après ton oui',
  deposer_souvenir_futur: 'accrocher un souvenir du futur au mur public, après ton oui',
};

export const INVITES_EN_CLAIR = {
  visite_guidee: 'une visite sur le thème de ton choix, les salles proposées à la saisie',
  reussite_reelle: 'derrière un souvenir imaginé, le fait réel et sa source',
  souvenir_du_futur: 'composer un souvenir du futur, accroché seulement après ton oui',
  trois_heures_du_matin: 'un souvenir s’efface dans le noir : à toi de le retenir',
};

export const RESSOURCES_EN_CLAIR = {
  'musee://plan': 'les salles et le nombre d’œuvres, en JSON',
  'musee://compteur': 'les souvenirs réveillés par les visiteurs, en JSON',
  'musee://exposition': 'le mur de la nuit, en texte',
  'musee://oeuvre/{id}': 'chaque cartel du musée, en texte',
};

export const QUESTIONS = [
  'Qu’a-t-on réussi pour l’océan ? Cite la source réelle.',
  'Compose-moi une visite de trois souvenirs sur la santé.',
  'Aide-moi à rapporter un souvenir du futur.',
];

const configuration = (site) => JSON.stringify({ mcpServers: { 'nuit-lucide': { type: 'http', url: `${site}/mcp` } } }, null, 2);
const essai = (site) => [
  `curl -s ${site}/mcp \\`,
  '  -H "Content-Type: application/json" \\',
  '  -H "Accept: application/json, text/event-stream" \\',
  `  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
];

// Les blocs larges défilent dans leur cadre, au clavier aussi.
const bloc = (nom, texte) => `<div class="tableau" tabindex="0" role="region" aria-label="${esc(nom)}"><pre><code>${esc(texte)}</code></pre></div>`;
const liste = (items) => `<ul>\n${items.join('\n')}\n</ul>`;
const nommes = (textes) => liste(Object.entries(textes).map(([nom, quoi]) => `<li><code>${esc(nom)}</code> : ${typo(quoi)}</li>`));
const enLignes = (textes) => Object.entries(textes).map(([nom, quoi]) => `${nom} : ${quoi}`);

export function pageBranchement(site) {
  return page(TITRE, `<h1>${typo(TITRE)}</h1>
<p class="chapeau">${typo(INTRO)}</p>
<p>${typo(SANS_CLIENT)} <a href="/visite#salle-guide">Parler au guide</a></p>
<h2>L’adresse</h2>
<p><code>${esc(site)}/mcp</code></p>
<p>${typo(MODE)}</p>
${bloc('Configuration du client', configuration(site))}
<h2>Essayer au terminal</h2>
${bloc('Commande d’essai', essai(site).join('\n'))}
<h2>Les huit outils</h2>
${nommes(OUTILS_EN_CLAIR)}
<h2>Les invites toutes prêtes</h2>
${nommes(INVITES_EN_CLAIR)}
<h2>Les ressources à lire</h2>
${nommes(RESSOURCES_EN_CLAIR)}
<h2>À lui demander</h2>
${liste(QUESTIONS.map((q) => `<li>${typo(q)}</li>`))}
<p><a class="bouton" href="/musee/">Entrer dans le musée</a></p>`, { url: `${site}/mcp`, description: INTRO });
}

export function texteBranchement(site) {
  return renderPage({
    titre: TITRE,
    sousTitre: INTRO,
    sections: [
      { titre: 'L’adresse', texte: `${site}/mcp\n${MODE}` },
      { titre: 'Configuration du client', brut: configuration(site).split('\n') },
      { titre: 'Essayer au terminal', brut: essai(site) },
      { titre: 'Les huit outils', liste: enLignes(OUTILS_EN_CLAIR) },
      { titre: 'Les invites toutes prêtes', liste: enLignes(INVITES_EN_CLAIR) },
      { titre: 'Les ressources à lire', liste: enLignes(RESSOURCES_EN_CLAIR) },
      { titre: 'À lui demander', liste: QUESTIONS },
      { texte: SANS_CLIENT },
    ],
    liens: [
      { label: 'Parler au guide, dans un navigateur', url: `${site}/visite#salle-guide` },
      { label: 'Entrer dans le musée', url: `${site}/musee/` },
      { label: 'Tout le musée au terminal', url: site },
    ],
  });
}
