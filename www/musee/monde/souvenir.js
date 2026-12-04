// L'exposition éphémère « Ton souvenir du futur » : à la borne de la baie, le visiteur compose sa réussite rêvée
// pour 2046 en quatre choix (aucun texte libre), le guide en écrit le cartel, et le cartel rejoint le mur de la nuit.
// Les listes viennent du musée, la génération et le stockage de l'API (/api/souvenirs-futur).

import { TEXTES, remplir } from './langue.js';

export const API = '/api/souvenirs-futur';
const FR = TEXTES.fr;

const lireJson = async (envoyer, url, options) => {
  const r = await envoyer(url, options);
  if (!r.ok) {
    const e = new Error(`HTTP ${r.status}`);
    e.status = r.status;
    throw e;
  }
  return r.json();
};

// les étapes et leurs choix ; null si l'exposition n'est pas encore ouverte
export async function chargerChoix(envoyer = globalThis.fetch) {
  try {
    const d = await lireJson(envoyer, `${API}/choix`);
    const etapes = (d?.etapes ?? []).filter((e) => e?.id && ((Array.isArray(e.choix) && e.choix.length) || (e.parDomaine && typeof e.parDomaine === 'object')));
    return etapes.length ? { titre: d.titre ?? 'Ton souvenir du futur', intro: d.intro ?? '', etapes } : null;
  } catch {
    return null;
  }
}

// l'exposition : les souvenirs de la nuit (le plus récent d'abord) et le nombre de dépôts des visiteurs
export async function chargerExposition(envoyer = globalThis.fetch) {
  try {
    const d = await lireJson(envoyer, API);
    return { souvenirs: Array.isArray(d?.souvenirs) ? d.souvenirs : [], depots: Number.isInteger(d?.depots) ? d.depots : null };
  } catch {
    return { souvenirs: [], depots: null };
  }
}

// les souvenirs seuls ; [] si rien
export async function chargerSouvenirs(envoyer = globalThis.fetch) {
  return (await chargerExposition(envoyer)).souvenirs;
}

export async function deposerSouvenir(choix, envoyer = globalThis.fetch) {
  try {
    const d = await lireJson(envoyer, API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ choix }) });
    return d?.souvenir ? { ok: true, souvenir: d.souvenir } : { ok: false, code: 'erreur', erreur: FR.erreur };
  } catch (e) {
    const code = e?.status === 429 ? 'limite' : 'erreur';
    return { ok: false, code, erreur: FR[code] };
  }
}

// les choix d'une étape : sa liste, ou celle du domaine déjà choisi (parDomaine : { <domaine>: [choix] })
export function choixDeLEtape(e, choix) {
  if (Array.isArray(e?.choix)) return e.choix;
  return e?.parDomaine?.[choix.domaine] ?? [];
}

// le parcours : une étape après l'autre, retour possible, et la phrase composée
export function creerParcours(etapes) {
  const choix = {};
  let rang = 0;
  const p = {
    get rang() {
      return rang;
    },
    get etape() {
      return etapes[rang] ?? null;
    },
    get complet() {
      return rang >= etapes.length;
    },
    get choix() {
      return { ...choix };
    },
    choisir(id) {
      const e = etapes[rang];
      if (!choixDeLEtape(e, choix).some((c) => c.id === id)) return false;
      choix[e.id] = id;
      rang++;
      return true;
    },
    retour() {
      if (rang === 0) return false;
      rang--;
      delete choix[etapes[rang].id];
      return true;
    },
    // « Les océans, une classe de CM2 de Brest, ont fait repousser une forêt, en 2038 »
    phrase() {
      return etapes
        .filter((e) => choix[e.id])
        .map((e) => choixDeLEtape(e, choix).find((c) => c.id === choix[e.id])?.libelle ?? '')
        .filter(Boolean)
        .join(', ');
    },
  };
  return p;
}

const el = (doc, nom, attributs = {}, texte = null) => {
  const n = doc.createElement(nom);
  for (const [k, v] of Object.entries(attributs)) n.setAttribute(k, v);
  if (texte !== null) n.textContent = texte;
  return n;
};

// le cartel rendu, avec les classes du site (même dessin que les cartels des œuvres) ; son texte reste en français
export function elementCartel(doc, s, t = FR) {
  // écrit en français, comme tous les cartels : lang le dit au lecteur d'écran sur le site en anglais
  const c = el(doc, 'article', { class: 'cartel cartel-futur monde-cartel', 'data-etat': 'reveille', lang: 'fr' });
  c.append(
    el(doc, 'h3', { class: 'cartel-titre' }, s.titre ?? ''),
    el(doc, 'p', { class: 'cartel-qui' }, s.qui ?? ''),
    el(doc, 'p', { class: 'cartel-date' }, s.annee ? `${t.souvenirDuFutur}, ${remplir(t.vers, { annee: s.annee })}` : t.souvenirDuFutur),
    el(doc, 'p', { class: 'cartel-texte' }, s.texte ?? ''),
  );
  if (s.numero) c.append(el(doc, 'p', { class: 'cartel-mentions' }, s.numero));
  return c;
}

// le panneau de la borne, dans le calque d'interface ; rend { element, fermer, action }
// textes : ceux de la langue du site (langue.js), le français par défaut
export function monterBorne(calque, { titre = FR.titre, intro = '', etapes = [], envoyer = globalThis.fetch, surDepot = () => {}, surFermer = () => {}, doc = globalThis.document, textes: t = FR, langue = 'fr' } = {}) {
  const parcours = creerParcours(etapes);
  // lang : la langue des textes du panneau (la page peut rester marquée en français quand le site est en anglais)
  const racine = el(doc, 'section', { class: 'monde-borne', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'monde-borne-titre', lang: langue });
  const tete = el(doc, 'h2', { id: 'monde-borne-titre', class: 'monde-borne-titre' }, titre);
  const corps = el(doc, 'div', { class: 'monde-borne-corps' });
  racine.append(tete, corps);
  if (intro) {
    racine.insertBefore(el(doc, 'p', { id: 'monde-borne-intro', class: 'monde-borne-intro' }, intro), corps);
    racine.setAttribute('aria-describedby', 'monde-borne-intro');
  }
  // à la fermeture, le focus revient où il était (le jeu, ou le bouton qui a ouvert la borne)
  const avant = doc.activeElement;
  let ferme = false;
  let envoi = null;

  const boutons = () => [...corps.querySelectorAll('button')];
  const focaliser = () => (corps.querySelector('.monde-borne-choix button, .monde-borne-principal') ?? boutons()[0])?.focus?.();
  const action = (texte, rappel, classe = 'monde-borne-secondaire bouton-second') => {
    const b = el(doc, 'button', { type: 'button', class: classe }, texte);
    b.addEventListener('click', rappel);
    return b;
  };
  const fermer = () => {
    if (ferme) return;
    ferme = true;
    racine.remove();
    if (avant && avant !== doc.body && avant.isConnected) avant.focus?.({ preventScroll: true });
    surFermer();
  };

  const montrerResultat = (r) => {
    corps.replaceChildren();
    corps.removeAttribute('aria-busy');
    if (!r.ok) {
      corps.append(el(doc, 'p', { class: 'monde-borne-erreur', role: 'alert' }, t[r.code] ?? r.erreur), el(doc, 'div', { class: 'monde-borne-actions' }));
      corps.lastChild.append(action(t.reessayer, envoyer_), action(t.fermer, fermer));
      focaliser();
      return;
    }
    const cartel = elementCartel(doc, r.souvenir, t);
    cartel.id = 'monde-borne-cartel';
    corps.append(el(doc, 'p', { id: 'monde-borne-depot', class: 'monde-borne-etape' }, t.auMur), cartel, el(doc, 'div', { class: 'monde-borne-actions' }));
    // le focus va au bouton : le lecteur d'écran lit avec lui la confirmation et le cartel écrit
    const retourBaie = action(t.retournerBaie, fermer, 'monde-borne-principal bouton');
    retourBaie.setAttribute('aria-describedby', 'monde-borne-depot monde-borne-cartel');
    corps.lastChild.append(retourBaie);
    surDepot(r.souvenir);
    focaliser();
  };
  async function envoyer_() {
    corps.replaceChildren(el(doc, 'p', { class: 'monde-borne-etape', role: 'status' }, t.attente));
    corps.setAttribute('aria-busy', 'true');
    envoi = deposerSouvenir(parcours.choix, envoyer);
    const r = await envoi;
    if (!ferme) montrerResultat(r);
    return r;
  }

  const afficher = () => {
    corps.replaceChildren();
    if (parcours.complet) {
      corps.append(
        el(doc, 'p', { class: 'monde-borne-etape' }, t.tonSouvenir),
        el(doc, 'p', { id: 'monde-borne-phrase', class: 'monde-borne-phrase' }, parcours.phrase()),
        el(doc, 'div', { class: 'monde-borne-actions' }),
      );
      const ecrire = action(t.ecrire, envoyer_, 'monde-borne-principal bouton');
      ecrire.setAttribute('aria-describedby', 'monde-borne-phrase');
      corps.lastChild.append(ecrire, action(t.retour, retour));
      focaliser();
      return;
    }
    const e = parcours.etape;
    const rang = remplir(t.etape, { n: parcours.rang + 1, total: etapes.length });
    const groupe = el(doc, 'fieldset', { class: 'monde-borne-question' });
    // le lecteur d'écran entend l'étape avec la question, en entrant dans le groupe de choix
    const legende = el(doc, 'legend');
    legende.append(el(doc, 'span', { class: 'visuellement-cache' }, `${rang}${t.separateur}`), e.question ?? '');
    groupe.append(legende);
    const liste = el(doc, 'div', { class: 'monde-borne-choix' });
    for (const c of choixDeLEtape(e, parcours.choix)) liste.append(action(c.libelle, () => choisir(c.id), 'monde-borne-option bouton-second'));
    groupe.append(liste);
    corps.append(el(doc, 'p', { class: 'monde-borne-etape', 'aria-hidden': 'true' }, rang), groupe, el(doc, 'div', { class: 'monde-borne-actions' }));
    if (parcours.rang > 0) corps.lastChild.append(action(t.retour, retour));
    corps.lastChild.append(action(t.fermer, fermer));
    focaliser();
  };
  function choisir(id) {
    if (parcours.choisir(id)) afficher();
  }
  function retour() {
    parcours.retour();
    afficher();
  }

  // clavier : flèches entre les boutons, Échap ferme ; les touches ne vont pas au jeu
  racine.addEventListener('keydown', (ev) => {
    const liste = boutons();
    const i = liste.indexOf(doc.activeElement);
    if (ev.key === 'Escape') fermer();
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight') liste[(i + 1) % liste.length]?.focus();
    else if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft') liste[(i - 1 + liste.length) % liste.length]?.focus();
    // boîte modale : Tab boucle sur ses boutons, le focus ne repart pas dans la page derrière
    else if (ev.key === 'Tab' && ev.shiftKey && i <= 0) liste.at(-1)?.focus();
    else if (ev.key === 'Tab' && !ev.shiftKey && i === liste.length - 1) liste[0]?.focus();
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  });

  (calque ?? doc.body).append(racine);
  afficher();
  return {
    element: racine,
    parcours,
    fermer,
    get envoi() {
      return envoi;
    },
    // manette : suivant, precedent, valider, retour
    action(nom) {
      const liste = boutons();
      const i = liste.indexOf(doc.activeElement);
      if (nom === 'suivant') liste[(i + 1) % liste.length]?.focus();
      else if (nom === 'precedent') liste[(i - 1 + liste.length) % liste.length]?.focus();
      else if (nom === 'valider') doc.activeElement?.click?.();
      else if (nom === 'retour') (parcours.rang > 0 ? retour() : fermer());
      else return false;
      return true;
    },
  };
}
