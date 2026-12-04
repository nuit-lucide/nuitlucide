// La machine à souvenirs au terminal : « curl -sL nuitlucide.fr/tirage » tire trois cartels.
// Aucun jeton ni gain ici, seulement le hasard (celui du serveur) et trois souvenirs à aller voir.
import { randomInt } from 'node:crypto';
import { isTerminalClient, sendText } from './negotiate.js';
import { renderPage } from './terminal.js';

/** `n` œuvres différentes, dans l'ordre du tirage. */
export function tirer(oeuvres, n = 3, hasard = randomInt) {
  const reste = [...oeuvres];
  const sorties = [];
  while (sorties.length < n && reste.length) sorties.push(...reste.splice(hasard(reste.length), 1));
  return sorties;
}

export function texteMachine(musee, { site, hasard }) {
  const rouleaux = tirer(musee.oeuvres, 3, hasard).map((o, i) => ({
    cadre: {
      titre: `Rouleau ${i + 1} · ${musee.nomSalle(o.salle)}`,
      lignes: [`${o.titre}${o.annee ? ` (${o.annee})` : ''}`, ...(o.resume ? [o.resume] : []), `curl -sL ${site}/oeuvre/${encodeURIComponent(o.id)}`],
    },
  }));
  return renderPage({
    titre: 'La machine à souvenirs',
    sousTitre: 'Les trois rouleaux s’arrêtent sur trois souvenirs du futur, imaginés pour le musée. Relance la commande pour tirer à nouveau.',
    sections: rouleaux.length ? rouleaux : [{ texte: 'Les rouleaux sont vides : les collections sont encore dans le noir.' }],
    liens: [
      { label: 'La machine dans un navigateur, avec ses jetons', url: `${site}/machine` },
      { label: 'Tout le musée au terminal', url: site },
    ],
  });
}

export function routesMachine(app, { musee, site }) {
  // Le navigateur a mieux : la machine elle-même, avec ses jetons.
  app.get('/tirage', (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!isTerminalClient(req)) return res.set('Vary', 'Accept, User-Agent').redirect(302, '/machine');
    return sendText(res, texteMachine(musee, { site }));
  });
}
