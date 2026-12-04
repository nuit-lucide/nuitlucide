// Le module « monde » : le musée est une station en orbite, en 2046. Il se branche par l'API des modules du moteur
// (jeu.brancher) : le ciel par la verrière du hall et la vitre de la baie, la Terre de 2046 qui guérit à mesure que
// l'on réveille des souvenirs, les bancs où l'on s'assoit pour écouter le conservateur, la borne et le mur de
// l'exposition éphémère « Ton souvenir du futur », et des événements rares (aurore, cargo).
// Rien n'est alloué dans surImage. ?monde=aurore | vaisseau | lever | guerie : pour les essais et les captures.
import * as THREE from 'three';
import { amenagerBaie, bancsDeGalerie, boiteBanc, capVers, dansLaBaie, placeAssise, procheDeLaBaie, trouverBaie } from './baie.js';
import { creerCartelTerre } from './cartel-terre.js';
import { creerCiel } from './ciel.js';
import { creerDescription, decrireBaie, momentDe, regionDe } from './description.js';
import { langueVisiteur } from '../interface/textes.js';
import { actionsBorne, textesDe, traduireChoix } from './langue.js';
import { creerBancs, creerBorneSouvenir, creerFlaqueDeSoleil, creerMurSouvenirs } from './mobilier.js';
import { PHASE_JOUR, aleaCrypto, creerEvenements, creerOrbite, guerison, rapprocher } from './orbite.js';
import { chargerRepliques, creerSousTitre, creerSuite, creerVoix, indexerRepliques } from './repliques.js';
import { chargerChoix, chargerExposition, monterBorne } from './souvenir.js';

export const HAUTEUR_YEUX = 1.62;
// la borne sur la manette du téléphone : quatre gros boutons (ids de 20 caractères au plus, libellés de 24)
export const ACTIONS_BORNE = actionsBorne('fr');
// le bouton A de la manette (et E au clavier) choisit aussi
const ACTION_BORNE = { 'choix-precedent': 'precedent', 'choix-suivant': 'suivant', choisir: 'valider', a: 'valider', retour: 'retour' };
export const TOTAL_SOUVENIRS = 40;
export const INTERVALLE_MUR = 60;
// distance (m) à la baie d'où la Terre se voit encore par sa porte : la salle qui la précède, pas la galerie
export const PORTEE_TERRE = 15;
// toutes les combien de secondes la description relit la région de la Terre face à la vitre
export const RELIRE_REGION = 5;
// ?monde=… : plusieurs essais séparés par des virgules (baie, jour, nuit, lever, aurore, vaisseau, guerie)
export const lireEssais = (texte) => new Set(String(texte ?? '').split(',').map((x) => x.trim()).filter(Boolean));
// phases (radians) et rotation de la Terre pour les vues imposées
export const PHASES = {
  // midi au-dessus du Sahara, le Sahel et sa muraille verte vers le haut de la vitre
  jour: { theta: PHASE_JOUR, rotation: 0 },
  // minuit au-dessus de l'Italie : les lumières de l'Europe
  nuit: { theta: (10 * Math.PI) / 180, rotation: (185 * Math.PI) / 180 },
};
const FERMEE = { id: 'monde-borne-fermee', texte: 'L’exposition ouvre dans un instant. Le conservateur range encore les cartels.' };
const TRANSCODEUR = '/vendor/three/addons/libs/basis/';

// les textures de l'atelier pour le monde (clé `monde` du manifeste) : chargées une fois, à l'approche de la baie
// la Terre réelle (NASA, domaine public) : Blue Marble NG de jour, lumières des villes en R, terre ferme en A ;
// servie depuis le module, en attendant (ou à la place de) la clé `monde` du manifeste de l'atelier
export const TEXTURES_TERRE = {
  jour: new URL('./textures/terre-jour.webp', import.meta.url).href,
  masques: new URL('./textures/terre-masques.webp', import.meta.url).href,
};

// images ordinaires (WebP) : décodées hors du fil principal (ImageBitmap), dans le sens des textures de three
export async function chargerImagesTerre(entree, Chargeur = THREE.ImageBitmapLoader) {
  const charger = (url, srgb) =>
    new Chargeur()
      .setOptions?.({ imageOrientation: 'flipY', premultiplyAlpha: 'none' })
      .loadAsync(url)
      .then((image) => {
        const t = new THREE.Texture(image);
        t.flipY = false;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = 4;
        t.needsUpdate = true;
        return t;
      });
  const [jour, masques] = await Promise.all([charger(entree.jour, true), charger(entree.masques, false)]);
  return { jour, masques, ciel: null, retourne: false, cicatrices: false };
}

// la Voie lactée de l'atelier (ESO/S. Brunier, CC BY 4.0, assombrie) : 4096 × 2048 en KTX2, sur ordinateur
export const CIEL_ATELIER = 'https://medias.nuitlucide.fr/3d/monde/ciel-2046.22a6641e55.ktx2';
// la Terre de l'atelier, sur ordinateur : Blue Marble 4096 × 2048 (océan nuancé) et ses masques (R = Black Marble 2016,
// G = vrais nuages, A = eau), en KTX2 aux adresses immuables ; le téléphone garde les WebP de TEXTURES_TERRE
export const TERRE_ATELIER = {
  jour: 'https://medias.nuitlucide.fr/3d/monde/terre.jour.457476f101.ktx2',
  masques: 'https://medias.nuitlucide.fr/3d/monde/terre.masques.482f9fbfd2.ktx2',
  ciel: CIEL_ATELIER,
};

// une entrée du manifeste de l'atelier : une adresse, ou un objet { ktx2 | url, … }
const adresse = (v) => (typeof v === 'string' ? v : (v?.ktx2 ?? v?.url ?? null));
// la clé `monde` du manifeste ramenée à des adresses (jour, masques, ciel) ; null si elle n'a pas de Terre
export function entreeMonde(monde) {
  if (!monde) return null;
  const e = { jour: adresse(monde.jour), masques: adresse(monde.masques), ciel: adresse(monde.ciel) };
  if (!e.jour || !e.masques) return null;
  for (const k of ['cicatrices', 'nuages', 'alpha']) if (k in monde) e[k] = monde[k];
  return e;
}

async function chargeurKTX2(renderer, importer) {
  const { KTX2Loader } = await importer('three/addons/loaders/KTX2Loader.js');
  return new KTX2Loader().setTranscoderPath(TRANSCODEUR).setWorkerLimit(1).detectSupport(renderer);
}

// le panorama du ciel seul (KTX2, première ligne au nord) ; null s'il manque ou s'il échoue
export async function chargerCiel(renderer, url, importer = (s) => import(/* @vite-ignore */ s)) {
  if (!renderer || !url) return null;
  try {
    const t = await (await chargeurKTX2(renderer, importer)).loadAsync(url);
    t.colorSpace = 'srgb';
    return t;
  } catch {
    return null;
  }
}

export async function chargerTexturesMonde(renderer, entree, importer = (s) => import(/* @vite-ignore */ s)) {
  if (!renderer || !entree?.jour || !entree?.masques) return null;
  if (!/\.ktx2$/i.test(entree.jour)) {
    // la Terre en images ordinaires, et le ciel de l'atelier à côté s'il est demandé
    const [images, ciel] = await Promise.all([chargerImagesTerre(entree), chargerCiel(renderer, entree.ciel, importer)]);
    return { ...images, ciel, retourneCiel: true };
  }
  const ktx2 = await chargeurKTX2(renderer, importer);
  const [jour, masques, ciel] = await Promise.all([entree.jour, entree.masques, entree.ciel].map((u) => (u ? ktx2.loadAsync(u) : null)));
  jour.colorSpace = 'srgb';
  if (ciel) ciel.colorSpace = 'srgb';
  // KTX2 : la première ligne est le nord, sans retournement
  // convention de l'atelier : A = eau (sauf alpha: 'terre'), G = nuages, R = lumières déjà nettoyées
  return { jour, masques, ciel, retourne: true, cicatrices: Boolean(entree.cicatrices), nuages: entree.nuages !== false, alphaEau: entree.alpha !== 'terre', seuilLumieres: [0.3, 0.95] };
}

// envoie au GPU (par la file du moteur) les textures d'un objet, une seule fois chacune
export function envoyerTextures(ctx, objet, vus = new Set()) {
  if (!ctx.envoyer) return 0;
  objet.traverse((o) => {
    for (const m of [o.material].flat()) {
      for (const t of [m?.map, m?.emissiveMap]) {
        if (!t || vus.has(t)) continue;
        vus.add(t);
        ctx.envoyer(t);
      }
    }
  });
  return vus.size;
}

// pose un objet une fois ses programmes compilés (si le moteur sait compiler hors rendu), sinon tout de suite
// trace des objets une fois, hors champ (ciseaux d'un pixel sur l'image en cours, même brouillard que la scène) :
// le pilote compile ses variantes de shaders maintenant, et non quand la baie apparaît. À appeler avant le rendu.
export function chaufferHorsChamp(renderer, scene, camera, objets) {
  if (!renderer?.render || !renderer.setScissor || !objets.length) return false;
  const temp = new THREE.Scene();
  temp.fog = scene?.fog ?? null;
  const coupes = [];
  for (const o of objets) {
    temp.add(o);
    o.traverse((x) => {
      if (!x.frustumCulled) return;
      x.frustumCulled = false;
      coupes.push(x);
    });
  }
  const ciseaux = renderer.getScissorTest?.() ?? false;
  const rect = new THREE.Vector4();
  renderer.getScissor?.(rect);
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, 1, 1);
  try {
    renderer.render(temp, camera);
  } finally {
    renderer.setScissor(rect);
    renderer.setScissorTest(ciseaux);
    for (const x of coupes) x.frustumCulled = true;
    for (const o of objets) temp.remove(o);
  }
  return true;
}

export function poser(ctx, objet, ajouter) {
  if (!ctx.compiler) {
    ajouter();
    return Promise.resolve(true);
  }
  let compilation;
  try {
    compilation = Promise.resolve(ctx.compiler(objet));
  } catch (e) {
    compilation = Promise.reject(e);
  }
  return compilation
    .catch(() => {})
    .then(() => {
      if (objet.userData.retire) return false;
      ajouter();
      return true;
    });
}

export function creerModuleMonde({
  envoyer = globalThis.fetch?.bind(globalThis),
  fenetre = globalThis.window,
  doc = globalThis.document,
  alea = null,
  importer,
  feuille = new URL('./monde.css', import.meta.url).href,
} = {}) {
  let st = null;
  // pret : promesse tenue quand le ciel et le mobilier sont en scène et déjà tracés une fois (le moteur peut
  // l'attendre avant de lever le rideau : aucune image figée ensuite)
  let tenir;
  const pret = new Promise((ok) => {
    tenir = ok;
  });
  let estPret = false;
  function verifierPret() {
    if (estPret || st.ciel.etat.chauffe > 0 || !st.ciel.groupe.parent || st.aChauffer.length || st.aConstruire.length) return;
    for (let i = 0; i < st.objets.length; i++) if (!st.objets[i][1].parent) return;
    estPret = true;
    tenir(true);
  }

  // une réplique : la file de voix du moteur l'affiche elle-même ; sinon (son coupé, voix refusée) notre sous-titre
  function dire(r) {
    if (!r || !st) return;
    const montrer = () => st?.sousTitre.montrer(r);
    if (st.voix.jouer(r, { surRefus: montrer }) !== 'file') montrer();
  }

  function asseoir(ctx, banc) {
    if (!ctx.assise?.prendre || st.assis) return false;
    st.assis = banc;
    ctx.assise.prendre({
      position: placeAssise(banc),
      regard: banc.regard,
      surQuitter: () => {
        if (!st) return;
        st.assis = null;
        st.sousTitre.cacher();
        st.voix.arreter();
      },
    });
    // assis, la manette du téléphone n'offre que « Se lever » : le moteur l'ajoute de lui-même
    // le conservateur ne parle qu'une fois par banc et par visite
    if (!st.bancsDits.has(banc.id)) {
      st.bancsDits.add(banc.id);
      dire(st.suite.suivante(banc.zone === 'baie' ? 'baie' : 'galerie'));
    }
    return true;
  }

  // le réglage de lecture de l'interface
  function mouvementReduit() {
    return doc?.documentElement?.dataset?.mouvement === 'reduit';
  }

  // mouvement réduit en cours de visite : l'orbite, les nuages et l'aurore s'arrêtent là où ils sont, le cargo s'efface
  function calmer(oui) {
    if (!st || st.calme === oui) return;
    st.calme = oui;
    st.orbite.calmer(oui);
    st.evenements.calmer(oui);
  }

  // la phrase de la baie : seulement quand le moment change (lever, jour, coucher, nuit) ou qu'un événement commence ;
  // à l'arrivée, elle dit aussi ce qu'est cette Terre
  function decrire(o, ev, dt) {
    const moment = momentDe(o.theta);
    const nom = ev?.nom ?? null;
    const nouvelEvenement = nom !== null && nom !== st.evenementDecrit;
    st.evenementDecrit = nom;
    // de jour, la Terre tourne sous la baie : toutes les quelques secondes, la région face à la vitre est relue
    let nouvelleRegion = false;
    st.attenteRegion -= dt;
    if (st.momentDecrit !== null && st.attenteRegion <= 0) {
      st.attenteRegion = RELIRE_REGION;
      st.ciel.pointFaceBaie(st.point);
      nouvelleRegion = regionDe(st.point.lat, st.point.lon) !== st.regionDecrite;
    }
    if (moment === st.momentDecrit && !nouvelEvenement && !nouvelleRegion) return false;
    const arrivee = st.momentDecrit === null;
    st.momentDecrit = moment;
    st.ciel.pointFaceBaie(st.point);
    st.regionDecrite = regionDe(st.point.lat, st.point.lon);
    st.attenteRegion = RELIRE_REGION;
    const langue = langueVisiteur(doc, fenetre?.localStorage);
    return st.description.annoncer(decrireBaie({ moment, lat: st.point.lat, lon: st.point.lon, evenement: nom, arrivee, langue }), langue);
  }

  // une texture de la Terre au GPU par image ; toutes envoyées : la Terre les prend
  function envoyerUneTexture(ctx) {
    const t = st.aEnvoyer.shift();
    if (t) {
      if (ctx.renderer?.initTexture) ctx.renderer.initTexture(t);
      return;
    }
    st.ciel.textures(st.texturesPretes);
    st.texturesPretes = null;
  }

  // un objet du mobilier par image : fabriqué, ses textures envoyées, compilé, puis posé
  function construireSuivant() {
    const [zone, fabriquer, cle] = st.aConstruire.shift();
    const r = fabriquer();
    const objet = r.isObject3D ? r : (r.objet ?? r.groupe);
    st[cle] = r;
    if (cle === 'mur' && st.souvenirsMur) r.afficher(st.souvenirsMur, { depots: st.depotsMur ?? null });
    if (cle === 'cartelTerre') r.maj(st.trouvees);
    const parent = st.racine(zone);
    st.objets.push([parent, objet]);
    st.entrer(parent, objet);
  }

  // le lien direct : assis sur le banc du milieu, le Soleil se lève 8 s plus tard, la révélation est dite
  function allerALaBaie(ctx) {
    st.allerBaie = false;
    st.dejaVenu = true;
    if (!st.vueImposee) st.orbite.recaler(8);
    const bancs = st.amenagement.bancs;
    asseoir(ctx, bancs[Math.floor(bancs.length / 2)]);
  }

  // une fois, quand le mobilier compilé arrive : tracé hors champ, puis posé dans sa zone
  function poserApresChauffe(ctx) {
    const lot = st.aChauffer.splice(0);
    try {
      chaufferHorsChamp(ctx.renderer, ctx.scene, ctx.camera, lot.map(([, o]) => o));
    } catch {
      // un tracé raté ne doit pas empêcher la pose
    }
    for (const [parent, o] of lot) if (!o.userData.retire) parent.add(o);
  }

  async function ouvrirBorne(ctx) {
    if (st.panneau || st.ouverture) return st.panneau;
    st.ouverture = true;
    st.choix ??= await chargerChoix(envoyer);
    st.ouverture = false;
    if (!st.choix) {
      dire(FERMEE);
      return null;
    }
    const { borne } = st.amenagement;
    const avant = [Math.sin(borne.orientation), Math.cos(borne.orientation)];
    st.assis = { zone: 'borne' };
    // la manette du téléphone : parcourir les choix et choisir, en gros boutons (« Se lever » ferme la borne)
    ctx.assise?.prendre?.({
      actions: actionsBorne(st.langue),
      surAction: (id) => st?.panneau?.action(ACTION_BORNE[id] ?? '') ?? false,
      position: { x: borne.x + avant[0] * 0.95, y: HAUTEUR_YEUX, z: borne.z + avant[1] * 0.95 },
      regard: { yaw: capVers(-avant[0], -avant[1]), pitch: -0.42 },
      surQuitter: () => {
        if (!st) return;
        st.assis = null;
        st.panneau?.fermer();
      },
    });
    doc.exitPointerLock?.();
    dire(st.suite.suivante('souvenir-futur'));
    st.panneau = monterBorne(st.calque, {
      ...traduireChoix(st.choix, st.langue),
      textes: textesDe(st.langue),
      langue: st.langue,
      envoyer,
      doc,
      surDepot: (s) => {
        const avant = st.mur?.souvenirs ?? st.souvenirsMur ?? [];
        st.souvenirsMur = [s, ...avant.filter((x) => x.id !== s.id)];
        st.mur?.afficher(st.souvenirsMur);
        dire(st.suite.suivante('souvenir-futur-merci'));
        // le carnet de visite : « Ton souvenir au mur »
        void Promise.resolve()
          .then(() => (importer ?? ((u) => import(/* @vite-ignore */ u)))('/succes.js'))
          .then((m) => m?.succes?.debloquer?.('souvenir-depose'))
          .catch(() => {});
      },
      surFermer: () => {
        st.panneau = null;
        if (st.assis?.zone === 'borne') {
          st.assis = null;
          ctx.assise?.rendre?.();
        }
      },
    });
    return st.panneau;
  }

  // le mur se redessine seulement si la liste a changé (la toile repart au GPU à chaque dessin)
  function rafraichirMur() {
    return chargerExposition(envoyer).then(({ souvenirs: liste, depots }) => {
      if (!st || !liste.length) return liste;
      const cle = `${depots}:${liste.map((s) => s.id).join('|')}`;
      if (cle === st.cleMur && st.mur) return liste;
      st.cleMur = cle;
      st.souvenirsMur = liste;
      st.depotsMur = depots;
      st.mur?.afficher(liste, { depots });
      return liste;
    });
  }

  // la clé `monde` du manifeste de l'atelier, s'il la publie
  async function textures(ctx) {
    st.texturesDemandees = true;
    try {
      const mf = await ctx.manifeste;
      // sur téléphone : les WebP NASA, sans panorama de 4096 px. Sur ordinateur : la Terre et le ciel de l'atelier
      // (manifeste, sinon leurs adresses), et les WebP en repli si le KTX2 échoue
      const grossier = Boolean(fenetre?.matchMedia?.('(pointer: coarse)').matches) && !fenetre?.matchMedia?.('(pointer: fine)').matches;
      const repli = { ...TEXTURES_TERRE, ciel: grossier ? null : CIEL_ATELIER };
      const choix = grossier ? repli : (entreeMonde(mf?.monde) ?? TERRE_ATELIER);
      const t = (await chargerTexturesMonde(ctx.renderer, choix, importer).catch(() => null)) ?? (choix === repli ? null : await chargerTexturesMonde(ctx.renderer, repli, importer));
      // envoyées au GPU une par image (surImage), puis seulement branchées sur la Terre
      if (t && st) {
        st.aEnvoyer.push(...[t.jour, t.masques, t.ciel].filter(Boolean));
        st.texturesPretes = t;
      }
      if (!t) st?.ciel.procedural();
      return t;
    } catch {
      // pas de cartes : la Terre procédurale prend le relais
      st?.ciel.procedural();
      return null;
    }
  }

  return {
    nom: 'monde',
    zones: ['hall', 'galerie', 'baie'],
    get etat() {
      return st;
    },
    pret,

    monter(ctx) {
      const debut = globalThis.performance?.now?.() ?? 0;
      const params = new URLSearchParams(fenetre?.location?.search ?? '');
      // mouvement réduit : la préférence du système, ou le réglage de l'interface (data-mouvement sur <html>)
      const calme = Boolean(ctx.calme ?? fenetre?.matchMedia?.('(prefers-reduced-motion: reduce)').matches) || mouvementReduit();
      // la langue du site (préférence « lang ») : textes de la borne, du mur et des invites
      const langue = langueVisiteur(doc, fenetre?.localStorage);
      const textes = textesDe(langue);
      // la Terre éclairée par défaut ; la nuit et le lever seulement demandés (?monde=nuit, ?monde=lever)
      const essais = lireEssais(params.get('monde'));
      const orbite = creerOrbite({ calme, jour: !essais.has('nuit') && !essais.has('lever') });
      const baie = trouverBaie(ctx.plan);
      const amenagement = amenagerBaie(baie);
      // la Terre derrière la vitre, quel que soit le côté où le moteur l'a percée
      const ciel = creerCiel({ cap: capVers(...amenagement.repere.avant) });
      const evenements = creerEvenements({
        alea: alea ?? aleaCrypto(),
        calme,
        // l'aurore attend qu'un pôle soit tourné vers la baie et dans la nuit : de jour, seul le cargo passe
        propice: (nom) => nom !== 'aurore' || ciel.poleVisibleDeNuit(),
        permis: orbite.jour ? ['vaisseau'] : ['vaisseau', 'aurore'],
      });
      const ajouterCiel = (g) => (ctx.environnement?.ciel ? ctx.environnement.ciel(g) : ctx.scene.add(g));
      ciel.pixels(ctx.renderer?.getPixelRatio?.() ?? 1);

      const racine = (zone) => ctx.zones?.racine?.(zone) ?? ctx.scene;
      const bancsGalerie = bancsDeGalerie();
      // le mobilier est fabriqué un objet par image (surImage) : le montage ne bloque pas le fil principal
      // [zone, fabrique, clé dans l'état]
      const aConstruire = [
        ['baie', () => creerBancs(amenagement.bancs, ctx.torche), 'bancsBaie'],
        ['galerie', () => creerBancs(bancsGalerie, ctx.torche), 'bancsGalerie'],
        ['baie', () => creerBorneSouvenir(amenagement.borne, ctx.torche, { doc, titre: textes.titre }), 'borne'],
        ['baie', () => creerMurSouvenirs(amenagement.mur, ctx.torche, { doc, textes }), 'mur'],
        ['baie', () => creerCartelTerre(amenagement.cartel, ctx.torche, { doc, total: TOTAL_SOUVENIRS }), 'cartelTerre'],
        ['baie', () => creerFlaqueDeSoleil(baie), 'flaque'],
      ];
      const objets = [];
      const vus = new Set();
      const aChauffer = [];
      // textures au GPU par la file du moteur et programmes compilés hors rendu, puis seulement l'entrée en scène :
      // aucune image figée au premier regard vers la Terre
      const entrer = (parent, o) => {
        envoyerTextures(ctx, o, vus);
        // le mobilier attend l'image suivante : tracé hors champ, puis posé (le ciel, lui, chauffe en place)
        void poser(ctx, o, () => {
          if (!parent) {
            ajouterCiel(o);
            // une fois en scène : quelques images où tout le ciel est tracé, Terre comprise
            ciel.etat.chauffe = 4;
          } else if (ctx.compiler) aChauffer.push([parent, o]);
          else parent.add(o);
        });
      };
      entrer(null, ciel.groupe);

      const calque = ctx.ui ?? doc.body;
      const css = doc.createElement('link');
      css.rel = 'stylesheet';
      css.dataset.monde = '';
      if (feuille) {
        css.href = feuille;
        doc.head?.append(css);
      }

      st = {
        ctx,
        orbite,
        ciel,
        evenements,
        baie,
        amenagement,
        mur: null,
        borne: null,
        cartelTerre: null,
        flaque: null,
        objets,
        aConstruire,
        entrer,
        racine,
        trouvees: 0,
        souvenirsMur: null,
        calque,
        css,
        sousTitre: creerSousTitre(calque, { doc }),
        // la vue de la baie en mots, pour les lecteurs d'écran
        description: creerDescription(calque, { doc }),
        momentDecrit: null,
        regionDecrite: null,
        attenteRegion: 0,
        evenementDecrit: null,
        point: { lat: 0, lon: 0 },
        voix: creerVoix({ sons: ctx.sons }),
        suite: creerSuite(indexerRepliques(null)),
        assis: null,
        panneau: null,
        choix: null,
        ouverture: false,
        temps: 0,
        langue,
        // l'horloge des nuages et de l'aurore : arrêtée en mouvement réduit
        tempsCiel: 0,
        calme,
        cible: guerison(0, TOTAL_SOUVENIRS),
        dejaVenu: false,
        bancsDits: new Set(),
        // dans la baie, le mur relit l'exposition chaque minute : les souvenirs des autres visiteurs y arrivent
        prochainMur: INTERVALLE_MUR,
        cleMur: '',
        texturesDemandees: false,
        dernierEvenement: null,
        aChauffer,
        aEnvoyer: [],
        texturesPretes: null,
        evenementDit: null,
      };
      ciel.etat.guerison = st.cible;

      for (const b of [...amenagement.bancs, ...bancsGalerie]) {
        ctx.collisions?.ajouter?.(boiteBanc(b));
        ctx.interactions?.ajouter?.({ id: `monde:banc:${b.id}`, position: { x: b.x, y: 0.45, z: b.z }, rayon: 1.7, libelle: textes.sAsseoir, action: () => asseoir(ctx, b) });
      }
      const pb = amenagement.borne;
      ctx.interactions?.ajouter?.({ id: 'monde:borne', position: { x: pb.x, y: 1.1, z: pb.z }, rayon: 1.8, libelle: textes.composer, action: () => ouvrirBorne(ctx) });

      st.surReveil = (e) => {
        if (!st) return;
        const n = Number(e?.detail?.trouvees) || 0;
        st.trouvees = n;
        st.cible = guerison(n, TOTAL_SOUVENIRS);
        st.cartelTerre?.maj(n);
      };
      doc.addEventListener('souvenir-reveille', st.surReveil);
      // le réglage « Mouvement réduit » de l'interface, suivi en cours de visite
      const Observateur = fenetre?.MutationObserver ?? globalThis.MutationObserver;
      if (Observateur && doc.documentElement) {
        st.observateur = new Observateur(() => calmer(mouvementReduit()));
        st.observateur.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-mouvement'] });
      }
      void chargerRepliques(envoyer).then((index) => {
        if (st) st.suite = creerSuite(index);
      });
      void rafraichirMur();
      // les cartes de la Terre (585 Ko) dès le montage : décodées hors du fil principal, envoyées une par image
      void textures(ctx);

      // essais et captures
      for (const e of ['aurore', 'vaisseau']) if (essais.has(e)) evenements.declencher(e);
      if (essais.has('lever')) orbite.recaler(6);
      if (essais.has('guerie')) st.cible = ciel.etat.guerison = 1;
      // vues imposées pour les tournages : l'Afrique en plein jour, ou l'Europe la nuit
      st.vueImposee = PHASES[essais.has('jour') ? 'jour' : essais.has('nuit') ? 'nuit' : ''] ?? null;
      if (st.vueImposee) {
        Object.assign(orbite.etat, st.vueImposee);
        orbite.maj(0);
      }
      // lien direct pour le jury (/musee/?monde=baie) : assis au milieu de la baie dès qu'elle est prête
      st.allerBaie = essais.has('baie');
      if (fenetre) fenetre.__monde = { orbite, ciel, evenements, module: this };
      // pour ?perf=1 : ce que coûte le montage sur le fil principal
      st.dureeMontage = Math.round((globalThis.performance?.now?.() ?? 0) - debut);
      return st;
    },

    surImage(dt, ctx) {
      if (!st) return;
      st.temps += dt;
      if (st.aConstruire.length) construireSuivant();
      if (st.aChauffer.length) poserApresChauffe(ctx);
      if (st.texturesPretes) envoyerUneTexture(ctx);
      if (st.allerBaie && estPret && (!ctx.zones?.racine || ctx.zones.racine('baie'))) allerALaBaie(ctx);
      if (!estPret) verifierPret();
      const o = st.orbite.maj(dt);
      const ev = st.evenements.maj(dt);
      const pos = ctx.joueur?.position ?? ctx.camera.position;
      // la Terre est dessinée au fond du ciel : seulement dans la baie et dans la salle qui la précède, d'où l'on voit
      // la vitre par la porte. Plus loin, les salles que le moteur ne dessine pas laissent voir le fond par leurs
      // portes, et la Terre y apparaîtrait à travers les murs
      const versLaBaie = ctx.zones?.visible ? Boolean(ctx.zones.visible('baie')) : true;
      st.ciel.etat.terreVisible = dansLaBaie(pos, st.baie) || (versLaBaie && procheDeLaBaie(pos, st.baie, PORTEE_TERRE));
      st.ciel.etat.guerison = rapprocher(st.ciel.etat.guerison, st.cible, dt, 0.02);
      if (!st.calme) st.tempsCiel += dt;
      st.ciel.maj(o, ctx.camera, ev, st.tempsCiel);
      st.flaque?.maj(o);
      const dedans = dansLaBaie(pos, st.baie);
      // pour les lecteurs d'écran : la vue en mots, à l'arrivée, puis à chaque moment et à chaque événement
      if (dedans) decrire(o, ev, dt);
      else st.momentDecrit = null;
      // la première fois dans la baie : le Soleil se lève quelques secondes plus tard
      if (dedans) {
        st.prochainMur -= dt;
        if (st.prochainMur <= 0) {
          st.prochainMur = INTERVALLE_MUR;
          void rafraichirMur();
        }
      }
      if (!st.dejaVenu && dedans) {
        st.dejaVenu = true;
        st.orbite.recaler(8);
        // la révélation, sous-titrée (la voix seulement si le visiteur a mis le son) ; elle ne se répète pas
        dire(st.suite.suivante('baie'));
      }
      // assis dans la baie quand un événement commence : le conservateur le commente, une fois
      if (ev && ev !== st.dernierEvenement && st.assis?.zone === 'baie') dire(st.suite.suivante(ev.nom));
      st.dernierEvenement = ev;
    },

    demonter() {
      if (!st) return;
      const { ctx } = st;
      st.panneau?.fermer();
      st.voix.arreter();
      st.observateur?.disconnect();
      st.sousTitre.element.remove();
      st.description.element.remove();
      st.css.remove();
      doc.removeEventListener('souvenir-reveille', st.surReveil);
      st.ciel.groupe.userData.retire = true;
      st.ciel.groupe.removeFromParent();
      st.ciel.jeter();
      for (const [, o] of st.objets) {
        o.userData.retire = true;
        o.removeFromParent();
      }
      for (const id of ['monde:borne', ...[...st.amenagement.bancs, ...bancsDeGalerie()].map((b) => `monde:banc:${b.id}`)]) ctx.interactions?.retirer?.(id);
      if (fenetre?.__monde) delete fenetre.__monde;
      st = null;
    },

    // pour les essais : s'asseoir sur un banc, ouvrir la borne, rafraîchir le mur
    asseoir: (banc) => asseoir(st.ctx, banc),
    ouvrirBorne: () => ouvrirBorne(st.ctx),
    rafraichirMur,
  };
}

export default creerModuleMonde;
