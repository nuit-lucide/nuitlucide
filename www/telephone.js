// Manette, côté téléphone : page /m/<code> (www/manette.html).
// Un stick pour marcher, un stick pour regarder et des boutons : le téléphone n'a jamais besoin de
// bouger. L'écran répond par des vibrations.
import { urlSocket } from './manette.js';

export const codeDepuisChemin = (chemin) => (/^\/m\/([a-z0-9]{4})\/?$/i.exec(chemin ?? '')?.[1] ?? '').toUpperCase();

const ERREURS = {
  'salon-inconnu': 'Ce code ne correspond à aucun écran ouvert. Vérifie-le sur l’ordinateur.',
  'salon-plein': 'Quatre téléphones pilotent déjà cet écran.',
  'code-invalide': 'Le code fait 4 caractères, lettres et chiffres.',
};

// Sous ce rayon, le pouce se repose : le stick vaut zéro.
const ZONE_MORTE = 0.12;
// Envois par seconde et par stick : deux sticks et les boutons restent sous la limite du relais (60).
const CADENCE = 20;
// Le repos est répété une fois : un message perdu ne doit pas laisser le visiteur courir sans fin.
const RAPPEL_REPOS = 150;
// Après une coupure en pleine visite, délai avant de reprendre le même code.
const DELAI_REPRISE = 1000;

// Position du doigt par rapport au centre du stick → x et y dans le disque unité, au centième.
export function vecteurJoystickTel(dx, dy, rayon) {
  let x = dx / (rayon || 1);
  let y = dy / (rayon || 1);
  const l = Math.hypot(x, y);
  if (l < ZONE_MORTE) return { x: 0, y: 0 };
  if (l > 1) {
    x /= l;
    y /= l;
  }
  const c = (n) => Math.round(n * 100) / 100 + 0;
  return { x: c(x), y: c(y) };
}

// Envoie au plus `frequence` fois par seconde, sans jamais perdre la dernière valeur proposée.
export function cadencer(envoyer, { frequence = CADENCE, horloge = globalThis } = {}) {
  const periode = 1000 / frequence;
  let dernier = -Infinity;
  let attente = null;
  let valeur;
  const partir = () => {
    attente = null;
    dernier = horloge.Date.now();
    envoyer(valeur);
  };
  return {
    proposer(v) {
      valeur = v;
      if (attente !== null) return;
      const reste = dernier + periode - horloge.Date.now();
      if (reste <= 0) partir();
      else attente = horloge.setTimeout(partir, reste);
    },
    imposer(v) {
      if (attente !== null) horloge.clearTimeout(attente);
      valeur = v;
      partir();
    },
  };
}

const FLECHES = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

// Un stick suit un seul doigt à la fois : l'autre pouce pilote l'autre stick. Au clavier, les flèches
// le poussent, deux à la fois pour la diagonale.
export function brancherStick(element, envoyer, { horloge = globalThis } = {}) {
  const cadence = cadencer(envoyer, { horloge });
  const tenues = new Set();
  let doigt = null;
  let rappel = null;
  const montrer = ({ x, y }) => {
    element.style.setProperty('--jx', String(x));
    element.style.setProperty('--jy', String(y));
  };
  const pousser = (v) => {
    horloge.clearTimeout(rappel);
    montrer(v);
    cadence.proposer(v);
  };
  const reposer = () => {
    const repos = { x: 0, y: 0 };
    montrer(repos);
    cadence.imposer(repos);
    rappel = horloge.setTimeout(() => envoyer(repos), RAPPEL_REPOS);
  };
  const suivre = (e) => {
    const r = element.getBoundingClientRect();
    const rayon = (r.width || 1) / 2;
    pousser(vecteurJoystickTel(e.clientX - (r.left + rayon), e.clientY - (r.top + rayon), rayon));
  };
  const auClavier = () => {
    let x = 0;
    let y = 0;
    for (const fleche of tenues) {
      x += FLECHES[fleche][0];
      y += FLECHES[fleche][1];
    }
    pousser(vecteurJoystickTel(x, y, 1));
  };
  const relacher = () => {
    if (doigt === null && tenues.size === 0) return;
    doigt = null;
    tenues.clear();
    reposer();
  };
  element.addEventListener('pointerdown', (e) => {
    if (doigt !== null) return;
    e.preventDefault();
    tenues.clear();
    doigt = e.pointerId;
    suivre(e);
    element.setPointerCapture?.(e.pointerId); // le doigt peut sortir du stick sans le lâcher
  });
  element.addEventListener('pointermove', (e) => {
    if (e.pointerId === doigt) suivre(e);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(type, (e) => {
      if (e.pointerId === doigt) relacher();
    });
  }
  element.addEventListener('keydown', (e) => {
    if (!Object.hasOwn(FLECHES, e.key)) return;
    e.preventDefault(); // la page ne défile pas pendant qu'on marche
    if (doigt !== null || tenues.has(e.key)) return;
    tenues.add(e.key);
    auClavier();
  });
  element.addEventListener('keyup', (e) => {
    if (!tenues.delete(e.key)) return;
    if (tenues.size) auClavier();
    else reposer();
  });
  element.addEventListener('blur', relacher);
  return { relacher };
}

// Un bouton dit quand il est pressé et quand il est lâché (« courir » se garde enfoncé), au doigt
// comme au clavier. Un doigt qui glisse hors du bouton le lâche. `vibrer` répond sous le pouce.
export function brancherBouton(bouton, envoyer, { vibrer } = {}) {
  const id = bouton.dataset.bouton;
  let appuye = false;
  const changer = (appui) => {
    if (appui === appuye) return;
    appuye = appui;
    bouton.toggleAttribute('data-appui', appui);
    if (appui) vibrer?.();
    envoyer({ t: 'b', id, appui });
  };
  bouton.addEventListener('pointerdown', () => changer(true));
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) bouton.addEventListener(type, () => changer(false));
  for (const type of ['keydown', 'keyup']) {
    bouton.addEventListener(type, (e) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      changer(type === 'keydown');
    });
  }
  return { relacher: () => changer(false) };
}

const ACTION = /^[a-z0-9-]{1,20}$/;

// Ce que le jeu propose selon l'endroit. En marche (ou sans rien à proposer), la manette garde ses
// boutons ; ailleurs (table, machine, banc, question), le jeu donne les siens.
export function lireContexte(m) {
  const actions = (Array.isArray(m?.actions) ? m.actions : [])
    .filter((a) => typeof a?.id === 'string' && ACTION.test(a.id) && typeof a.libelle === 'string' && a.libelle)
    .slice(0, 8);
  const titre = typeof m?.titre === 'string' ? m.titre.slice(0, 40) : '';
  return { marche: !actions.length || m.mode === 'libre' || m.mode === 'marche', titre, actions };
}

// Remplace « Lampe, A, Courir » par les actions reçues, et les rend au retour de la marche.
// `lacher` relâche les boutons qu'on cache. `appliquer` rend vrai quand le mode a changé.
export function brancherContexte(doc, envoyer, { vibrer, lacher } = {}) {
  const commandes = doc.querySelector('#commandes');
  const titre = doc.querySelector('#contexte-titre');
  const marche = doc.querySelector('#actions-marche');
  const proposees = doc.querySelector('#actions-contexte');
  let boutons = [];
  let mode = 'libre';
  const relacher = () => {
    for (const b of boutons) b.relacher();
  };
  const appliquer = (m) => {
    const c = lireContexte(m);
    // Un bouton encore pressé se relâche avant de disparaître : rien ne reste enfoncé dans le jeu.
    relacher();
    if (!c.marche) lacher?.();
    const vise = doc.activeElement?.parentElement === proposees ? doc.activeElement.dataset.bouton : null;
    boutons = [];
    proposees.replaceChildren(...(c.marche ? [] : c.actions).map((a) => {
      const el = doc.createElement('button');
      el.type = 'button';
      el.dataset.bouton = a.id;
      if (a.style === 'principal') el.dataset.style = a.style;
      el.textContent = a.libelle;
      boutons.push(brancherBouton(el, envoyer, { vibrer }));
      return el;
    }));
    if (vise) proposees.querySelector(`[data-bouton="${vise}"]`)?.focus();
    // En marche, une œuvre à portée s'annonce : le bouton A reste à sa place.
    const invite = c.marche ? c.actions.find((a) => a.id === 'a') : null;
    titre.textContent = invite && c.titre ? `${c.titre} · A : ${invite.libelle}` : c.titre;
    titre.hidden = !titre.textContent;
    proposees.hidden = c.marche;
    marche.hidden = !c.marche;
    commandes.toggleAttribute('data-contexte', !c.marche);
    const nouveau = c.marche ? 'libre' : String(m.mode);
    const change = nouveau !== mode;
    mode = nouveau;
    return change;
  };
  return { appliquer, relacher };
}

// La même échelle que le relais : de 0,3 (posé) à 3 (vif).
const SENSIBILITE = { min: 0.3, max: 3, defaut: 1 };

const bornerSensibilite = (valeur) => {
  const n = Number(valeur);
  if (!(n > 0)) return SENSIBILITE.defaut;
  return Math.min(SENSIBILITE.max, Math.max(SENSIBILITE.min, Math.round(n * 100) / 100));
};

// La sensibilité du regard : le curseur dit sa valeur, l'écran la reçoit quand on le lâche.
export function brancherSensibilite(curseur, envoyer) {
  const sortie = curseur.ownerDocument.querySelector(`output[for="${curseur.id}"]`);
  const montrer = () => {
    sortie.textContent = `× ${bornerSensibilite(curseur.value).toFixed(1).replace('.', ',')}`;
  };
  curseur.addEventListener('input', montrer);
  curseur.addEventListener('change', () => {
    montrer();
    envoyer({ t: 'r', sens: bornerSensibilite(curseur.value) });
  });
  montrer();
}

// Le plein écran, là où le navigateur le permet (sur iPhone, le bouton reste caché). Rend le débranchement.
export function brancherPleinEcran(bouton, doc = globalThis.document) {
  const racine = doc.documentElement;
  if (!bouton || !racine.requestFullscreen || doc.fullscreenEnabled === false) return () => {};
  bouton.hidden = false;
  const suivre = () => bouton.setAttribute('aria-pressed', String(Boolean(doc.fullscreenElement)));
  bouton.addEventListener('click', () => {
    const demande = doc.fullscreenElement ? doc.exitFullscreen() : racine.requestFullscreen({ navigationUI: 'hide' });
    Promise.resolve(demande).catch(() => {}); // refusé par le navigateur : la manette reste telle quelle
  });
  doc.addEventListener('fullscreenchange', suivre);
  suivre();
  return () => doc.removeEventListener('fullscreenchange', suivre);
}

export function demarrerTelephone(doc = globalThis.document, { fenetre = globalThis.window, WebSocketImpl = globalThis.WebSocket, url = urlSocket(fenetre.location), horloge = globalThis } = {}) {
  const formulaire = doc.querySelector('#rejoindre');
  const champ = doc.querySelector('#code');
  const etat = doc.querySelector('#etat');
  const commandes = doc.querySelector('#commandes');
  champ.value = codeDepuisChemin(fenetre.location.pathname);
  let ws = null;

  const envoyer = (m) => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(m));
  };
  const dire = (texte) => {
    etat.textContent = texte;
  };

  // « j » : marcher (au bord, courir) ; « p » : regarder, en vitesse de rotation.
  const sticks = [...doc.querySelectorAll('[data-stick]')].map((el) => brancherStick(el, (v) => envoyer({ t: el.dataset.stick, ...v }), { horloge }));

  const vibrer = () => fenetre.navigator.vibrate?.(12);
  const desMarche = [];
  const boutons = [...doc.querySelectorAll('[data-bouton]')].map((el) => {
    const bouton = brancherBouton(el, envoyer, { vibrer });
    if (el.closest('#actions-marche')) desMarche.push(bouton);
    return bouton;
  });
  const contexte = brancherContexte(doc, envoyer, { vibrer, lacher: () => desMarche.forEach((b) => b.relacher()) });
  brancherSensibilite(doc.querySelector('#sensibilite'), envoyer);
  const debrancherPleinEcran = brancherPleinEcran(doc.querySelector('#plein-ecran'), doc);
  const toutLacher = () => {
    for (const c of [...sticks, ...boutons, contexte]) c.relacher();
  };
  // Un appui long ouvrirait le menu du téléphone au milieu d'une course.
  commandes.addEventListener('contextmenu', (e) => e.preventDefault());
  const garderAllume = () => {
    fenetre.navigator.wakeLock?.request('screen').catch(() => {}); // refusé (batterie faible) : tant pis
  };

  let reprise = null; // essai programmé après une coupure
  let coupee = false; // coupure survenue page cachée : on reprendra au retour
  const rejoindre = () => {
    horloge.clearTimeout(reprise);
    coupee = false;
    const code = champ.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) return dire(ERREURS['code-invalide']);
    garderAllume(); // l'écran du téléphone reste allumé
    const liaison = new WebSocketImpl(`${url}?role=telephone&code=${code}`);
    ws = liaison;
    let expliquee = false; // l'écran ou le relais a déjà dit pourquoi ça s'arrête
    dire('Connexion…');
    liaison.addEventListener('message', (ev) => {
      if (liaison !== ws) return;
      let m;
      try {
        m = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (m.t === 'pret') {
        formulaire.hidden = true;
        commandes.hidden = false;
        doc.body.classList.add('en-jeu'); // la manette prend tout l'écran
        dire('Connecté. À gauche tu marches, à droite tu regardes.');
        fenetre.navigator.vibrate?.(30);
      } else if (m.t === 'v') {
        fenetre.navigator.vibrate?.(m.ms);
      } else if (m.t === 'ctx') {
        if (contexte.appliquer(m)) fenetre.navigator.vibrate?.(30);
      } else if (m.t === 'fin') {
        expliquee = true;
        dire('L’écran s’est fermé. Scanne un nouveau QR pour recommencer.');
      } else if (m.t === 'erreur') {
        expliquee = true;
        dire(ERREURS[m.raison] ?? 'Connexion refusée.');
      }
    });
    liaison.addEventListener('close', () => {
      if (liaison !== ws) return; // une liaison plus récente a pris la suite
      const enJeu = !commandes.hidden;
      toutLacher();
      contexte.appliquer({ mode: 'libre' }); // la prochaine liaison repart en marche
      commandes.hidden = true;
      formulaire.hidden = false;
      doc.body.classList.remove('en-jeu');
      if (expliquee) return;
      if (!enJeu) return dire('Connexion impossible. Vérifie le réseau, puis réessaie.');
      dire('Liaison coupée, je la reprends…');
      if (doc.visibilityState === 'hidden') coupee = true;
      else reprise = horloge.setTimeout(rejoindre, DELAI_REPRISE);
    });
  };
  formulaire.addEventListener('submit', (e) => {
    e.preventDefault();
    rejoindre();
  });

  // Appel entrant, autre application, écran éteint : plus aucun doigt n'est posé. Au retour, la
  // liaison tombée est reprise et l'écran reste de nouveau allumé.
  const auChangement = () => {
    if (doc.visibilityState === 'hidden') return toutLacher();
    if (coupee) rejoindre();
    else if (!commandes.hidden) garderAllume();
  };
  doc.addEventListener('visibilitychange', auChangement);
  fenetre.addEventListener?.('blur', toutLacher);
  const arreter = () => {
    horloge.clearTimeout(reprise);
    debrancherPleinEcran();
    doc.removeEventListener('visibilitychange', auChangement);
    fenetre.removeEventListener?.('blur', toutLacher);
  };

  return { envoyer, socket: () => ws, arreter };
}
