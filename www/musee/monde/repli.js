// La baie sans WebGL : la vue des bancs (la Terre de 2046 en plein jour), en image décrite, pour la page d'entrée
// du musée quand la 3D ne peut pas s'ouvrir. 22 Ko (8 Ko sur téléphone), aucune ressource tierce.
// Appel : import('/musee/monde/repli.js').then((m) => m.montrerRepliBaie(conteneur, { langue }))

export const REPLI_BAIE = {
  src: new URL('./baie-repli.webp', import.meta.url).href,
  srcPetit: new URL('./baie-repli-800.webp', import.meta.url).href,
  largeur: 1280,
  hauteur: 720,
  alt: {
    fr: 'La baie d’observation du musée : derrière la vitre, la Terre de 2046 en plein jour, l’Afrique sous les nuages, et une station voisine parmi les étoiles.',
    en: 'The museum’s observation bay: behind the glass, the Earth of 2046 in full daylight, Africa under the clouds, and a neighbouring station among the stars.',
  },
  legende: {
    fr: 'En 2046, le musée tourne autour de la Terre. Voici la vue depuis les bancs de la baie d’observation.',
    en: 'In 2046, the museum orbits the Earth. This is the view from the benches of the observation bay.',
  },
};

// la figure (image et légende) ajoutée au conteneur, une seule fois ; rend la figure
export function montrerRepliBaie(conteneur, { doc = globalThis.document, langue = 'fr' } = {}) {
  if (!conteneur) return null;
  const deja = conteneur.querySelector?.('.monde-repli');
  if (deja) return deja;
  const l = langue === 'en' ? 'en' : 'fr';
  const figure = doc.createElement('figure');
  figure.className = 'monde-repli';
  const img = doc.createElement('img');
  img.src = REPLI_BAIE.src;
  img.srcset = `${REPLI_BAIE.srcPetit} 800w, ${REPLI_BAIE.src} ${REPLI_BAIE.largeur}w`;
  // la largeur vient de la page qui l'accueille : au plus celle de l'écran
  img.sizes = '100vw';
  img.width = REPLI_BAIE.largeur;
  img.height = REPLI_BAIE.hauteur;
  img.alt = REPLI_BAIE.alt[l];
  img.decoding = 'async';
  img.style.maxWidth = '100%';
  img.style.height = 'auto';
  const legende = doc.createElement('figcaption');
  legende.textContent = REPLI_BAIE.legende[l];
  figure.append(img, legende);
  conteneur.append(figure);
  return figure;
}
