// Les textes du monde (borne, mur, manette), en français et en anglais, selon la langue du site (la préférence
// « lang », comme l'interface). Les listes de la borne arrivent du musée en français : leur anglais est donné ici,
// par identifiant. Le cartel écrit par le conservateur reste en français, comme tous les cartels du musée.

// chaque clé : [français, anglais], une ligne par texte (comme les pages du site)
const PAIRES = {
  titre: ['Ton souvenir du futur', 'Your memory of the future'],
  etape: ['Étape {n} sur {total}', 'Step {n} of {total}'],
  // entre l'étape et la question, lues ensemble au lecteur d'écran
  separateur: [' : ', ': '],
  fermer: ['Fermer', 'Close'],
  retour: ['Retour', 'Back'],
  tonSouvenir: ['Ton souvenir', 'Your memory'],
  ecrire: ['Écrire mon souvenir', 'Write my memory'],
  auMur: ['Ton souvenir est au mur de la baie.', 'Your memory is on the wall of the observation bay.'],
  retournerBaie: ['Retourner à la baie', 'Back to the bay'],
  reessayer: ['Réessayer', 'Try again'],
  attente: ['Le conservateur écrit ton cartel.', 'The curator is writing your label.'],
  erreur: ['Ce souvenir s’est effacé. Il reviendra à la prochaine visite.', 'This memory faded away. It will come back on your next visit.'],
  limite: ['Un souvenir à la fois. Le conservateur reprend son souffle.', 'One memory at a time. The curator is catching their breath.'],
  souvenirDuFutur: ['Souvenir du futur', 'Memory of the future'],
  vers: ['vers {annee}', 'around {annee}'],
  unJour: ['un jour', 'some day'],
  sansTitre: ['Souvenir sans titre', 'Untitled memory'],
  murVide: ['Le mur attend le premier souvenir de la nuit. Compose le tien à la borne.', 'The wall is waiting for the night’s first memory. Compose yours at the kiosk.'],
  entete0: ['Exposition éphémère : les souvenirs rapportés par les visiteurs', 'Pop-up exhibition: memories brought back by visitors'],
  entete1: ['Exposition éphémère : 1 souvenir rapporté par un visiteur', 'Pop-up exhibition: 1 memory brought back by a visitor'],
  enteteN: ['Exposition éphémère : {n} souvenirs rapportés par les visiteurs', 'Pop-up exhibition: {n} memories brought back by visitors'],
  choixPrecedent: ['Choix précédent', 'Previous choice'],
  choixSuivant: ['Choix suivant', 'Next choice'],
  choisir: ['Choisir', 'Choose'],
  sAsseoir: ['s’asseoir', 'sit down'],
  composer: ['composer ton souvenir du futur', 'compose your memory of the future'],
};

export const TEXTES = { fr: {}, en: {} };
for (const [cle, [francais, anglais]] of Object.entries(PAIRES)) {
  TEXTES.fr[cle] = francais;
  TEXTES.en[cle] = anglais;
}

export const textesDe = (langue) => TEXTES[langue] ?? TEXTES.fr;

// un modèle cite ses valeurs entre accolades : « Étape {n} sur {total} »
export function remplir(modele, valeurs = {}) {
  return String(modele).replace(/\{(\w+)\}/g, (tout, cle) => (cle in valeurs ? String(valeurs[cle]) : tout));
}

// l'anglais des listes de la borne : l'intro, les questions par étape, les choix par « étape:choix »
export const CHOIX_EN = {
  intro: 'The night guard hands you a blank label. Choose: the guard writes it, in French like every label in the museum, and the museum shows it until morning.',
  questions: { domaine: 'Which field?', porteurs: 'Who achieved it?', reussite: 'What did they achieve?', annee: 'In which year?' },
  libelles: {
    'domaine:ocean': 'The oceans',
    'domaine:foret': 'The forests',
    'domaine:sante': 'Health',
    'domaine:eau': 'Fresh water',
    'domaine:energie': 'Energy',
    'domaine:savoir': 'Knowledge',
    'porteurs:cm2-brest': 'A primary class in Brest',
    'porteurs:pecheuses-senegal': 'Women fishers of Senegal',
    'porteurs:retraites-bricoleurs': 'A club of retired tinkerers',
    'porteurs:infirmieres': 'The nurses of a clinic',
    'porteurs:paysans-andes': 'Farmers of the Andes',
    'porteurs:lyceens-noumea': 'High-schoolers in Nouméa',
    'porteurs:voisins': 'The neighbours in one building',
    'porteurs:equipe-ndi': 'A Nuit de l’Info team',
    'reussite:poissons': 'brought the fish back',
    'reussite:baie': 'cleaned up a whole bay',
    'reussite:herbiers': 'replanted an underwater meadow',
    'reussite:recif': 'repaired a coral reef',
    'reussite:peche': 'fished without wasting a thing',
    'reussite:baleines': 'followed the whales to the pole',
    'reussite:filets': 'wove rugs out of fishing nets',
    'reussite:reserve': 'turned a beach into a reserve',
    'reussite:repousser': 'made a forest grow back',
    'reussite:un-arbre': 'planted one tree per person',
    'reussite:ours': 'gave a forest back to the bears',
    'reussite:feux': 'stopped wildfires before they started',
    'reussite:vieux-arbres': 'mapped every old tree',
    'reussite:abeilles': 'brought the bees back',
    'reussite:ecole-bois': 'built a school from local wood',
    'reussite:couloir': 'linked two forests with a corridor',
    'reussite:sans-hopital': 'cared for a village with no hospital',
    'reussite:maladie': 'made a disease disappear',
    'reussite:pansement': 'invented a dressing that warns',
    'reussite:secours': 'taught everyone first aid',
    'reussite:vue': 'gave sight back to hundreds',
    'reussite:medecin': 'brought a doctor to every valley',
    'reussite:lunettes': 'made glasses for one euro',
    'reussite:vaccins': 'carried vaccines to the islands',
    'reussite:potable': 'brought clean water to a village',
    'reussite:riviere': 'brought a river back',
    'reussite:pluie': 'harvested rain on every roof',
    'reussite:fuites': 'fixed the leaks of a whole town',
    'reussite:brouillard': 'turned fog into water',
    'reussite:fleuve': 'cleaned a river down to the sea',
    'reussite:nappe': 'refilled a drying aquifer',
    'reussite:desert': 'made a patch of desert bloom',
    'reussite:ecole-nuit': 'lit up a school all night',
    'reussite:chauffage': 'heated a district with the sun',
    'reussite:vent': 'ran a village on the wind',
    'reussite:batteries': 'stored the sun in batteries',
    'reussite:isolation': 'insulated every house in town',
    'reussite:bus': 'ran the buses on sunshine',
    'reussite:moulin': 'restarted an old water mill',
    'reussite:surplus': 'produced more than they use',
    'reussite:lire': 'taught a whole district to read',
    'reussite:traduire': 'translated a book into 100 languages',
    'reussite:langue': 'saved a dying language',
    'reussite:bibliotheque': 'opened a library without walls',
    'reussite:ordinateurs': 'repaired the school’s computers',
    'reussite:chants': 'recorded the elders’ songs',
    'reussite:lisible': 'made a website readable by all',
    'reussite:cartes': 'drew the map of their neighbourhood',
  },
};

// les choix de la borne dans la langue du site (mêmes identifiants : l'API reçoit toujours les mêmes choix) ;
// un texte inconnu reste en français
export function traduireChoix(choix, langue = 'fr') {
  if (langue !== 'en' || !choix) return choix;
  const traduire = (etape, c) => ({ ...c, libelle: CHOIX_EN.libelles[`${etape}:${c.id}`] ?? c.libelle });
  const etapes = (choix.etapes ?? []).map((e) => {
    const t = { ...e, question: CHOIX_EN.questions[e.id] ?? e.question };
    if (Array.isArray(e.choix)) t.choix = e.choix.map((c) => traduire(e.id, c));
    if (e.parDomaine && typeof e.parDomaine === 'object') {
      t.parDomaine = Object.fromEntries(Object.entries(e.parDomaine).map(([d, liste]) => [d, (liste ?? []).map((c) => traduire(e.id, c))]));
    }
    return t;
  });
  return { ...choix, titre: TEXTES.en.titre, intro: choix.intro ? CHOIX_EN.intro : '', etapes };
}

// les boutons de la borne sur la manette du téléphone (libellés de 24 caractères au plus)
export function actionsBorne(langue = 'fr') {
  const t = textesDe(langue);
  return [
    { id: 'choix-precedent', libelle: t.choixPrecedent },
    { id: 'choix-suivant', libelle: t.choixSuivant },
    { id: 'choisir', libelle: t.choisir, style: 'principal' },
    { id: 'retour', libelle: t.retour },
  ];
}
