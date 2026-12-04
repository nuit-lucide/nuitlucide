// Tests de www/musee/moteur/troisieme.js : la silhouette du Veilleur, son animation, le lancer de rayon de la caméra
// contre les boîtes de collision et la caméra à l'épaule (lissage, murs, épaule, assise, Veilleur de l'atelier).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EVEIL_VEILLEUR, LUEUR_VEILLEUR, VUE, animer, creerSilhouette, creerTroisieme, distanceLibre, partiesDe } from '../../www/musee/moteur/troisieme.js';
import { creerTorche } from '../../www/musee/moteur/torche.js';

const NOEUDS = ['torse', 'tete', 'bras_droit', 'bras_gauche', 'jambe_droite', 'jambe_gauche', 'lampe', 'foyer'];
const fauxShader = () => ({ uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <opaque_fragment>' });

describe('la silhouette de repli', () => {
  it('porte les nœuds du Veilleur, luit un peu et garde ses couleurs', () => {
    const s = creerSilhouette(creerTorche());
    expect(s.name).toBe('veilleur');
    const p = partiesDe(s);
    for (const n of NOEUDS) expect(p[n]).not.toBeNull();
    // la lanterne est une lumière pure ; le manteau prend la lampe, éveillé (jamais gris d'oubli)
    expect(p.foyer.children[0].material).toBeInstanceOf(THREE.MeshBasicMaterial);
    const manteau = p.torse.children[0].material;
    expect(manteau.emissiveIntensity).toBe(LUEUR_VEILLEUR);
    const shader = fauxShader();
    manteau.onBeforeCompile(shader);
    expect(shader.uniforms.uEveil).toBe(EVEIL_VEILLEUR);
    expect(EVEIL_VEILLEUR.value).toBe(1);
  });

  it('rend des parties nulles pour un objet sans ces nœuds', () => {
    const p = partiesDe(new THREE.Group());
    expect(Object.keys(p)).toEqual(NOEUDS);
    expect(Object.values(p).every((v) => v === null)).toBe(true);
  });
});

describe('l’animation à la main', () => {
  it('à l’arrêt, souffle seulement ; en marche, bras et jambes en opposition', () => {
    const p = partiesDe(creerSilhouette(creerTorche()));
    const st = { phase: 0 };
    animer(p, st, 0, 0.1);
    expect(p.jambe_gauche.rotation.x).toBeCloseTo(0, 9);
    expect(p.bras_droit.rotation.x).toBeCloseTo(-0.15, 9);
    st.phase = 0;
    animer(p, st, 5.2, 0.1);
    expect(st.phase).toBeGreaterThan(0.5);
    expect(Math.abs(p.jambe_gauche.rotation.x)).toBeGreaterThan(0.1);
    expect(p.jambe_gauche.rotation.x).toBeCloseTo(-p.jambe_droite.rotation.x, 9);
    expect(Math.sign(p.bras_gauche.rotation.x)).toBe(Math.sign(p.jambe_droite.rotation.x));
    expect(p.torse.rotation.x).toBeGreaterThan(0);
  });

  it('mouvement réduit : le personnage glisse sans balancer', () => {
    const p = partiesDe(creerSilhouette(creerTorche()));
    animer(p, { phase: 0 }, 5.2, 0.3, true);
    for (const n of ['bras_gauche', 'jambe_gauche', 'jambe_droite', 'lampe', 'torse']) expect(p[n].rotation.x).toBeCloseTo(0, 9);
    expect(p.tete.rotation.y).toBe(0);
  });

  it('supporte un modèle à qui il manque des nœuds', () => {
    expect(() => animer(partiesDe(new THREE.Group()), { phase: 0 }, 3, 0.1)).not.toThrow();
  });
});

describe('le lancer de rayon de la caméra', () => {
  const tete = { x: 0, z: 0 };
  const boite = (minX, maxX, minZ, maxZ) => ({ minX, maxX, minZ, maxZ });

  it('sans obstacle : toute la distance', () => {
    expect(distanceLibre(tete, { x: 0, z: 2 }, [])).toBeCloseTo(2, 9);
    expect(distanceLibre(tete, { x: 0, z: 2 }, [], 0)).toBeCloseTo(2, 9);
    expect(distanceLibre(tete, { x: 0, z: 0 }, [boite(-1, 1, -1, 1)])).toBe(0);
  });

  it('s’arrête avant la première boîte traversée, jamais dedans', () => {
    const murs = [boite(-1, 1, 1.5, 2), boite(-1, 1, 1, 1.2)];
    expect(distanceLibre(tete, { x: 0, z: 2.2 }, murs, 0)).toBeCloseTo(1, 9);
    expect(distanceLibre(tete, { x: 0, z: 2.2 }, [boite(-1, 1, 0.1, 0.2)])).toBe(0);
    // un mur juste derrière la place voulue : la caméra garde sa marge
    expect(distanceLibre(tete, { x: 0, z: 2 }, [boite(-1, 1, 2.1, 3)])).toBeCloseTo(2.1 - VUE.marge, 9);
    // en diagonale
    expect(distanceLibre(tete, { x: 2, z: 2 }, [boite(1, 3, 1, 3)], 0)).toBeCloseTo(Math.SQRT2, 9);
  });

  it('ignore les boîtes à côté, derrière, au-delà, et celles qui contiennent la tête', () => {
    const cote = boite(2, 3, 0, 2);
    const derriere = boite(-1, 1, -3, -1);
    const auDela = boite(-1, 1, 3, 4);
    const autour = boite(-0.5, 0.5, -0.5, 0.5);
    expect(distanceLibre(tete, { x: 0, z: 2 }, [cote, derriere, auDela, autour], 0)).toBeCloseTo(2, 9);
    // rayon parallèle à un axe, en dehors de la bande de la boîte
    expect(distanceLibre(tete, { x: 2, z: 0 }, [boite(0.5, 1, 0.5, 1)], 0)).toBeCloseTo(2, 9);
  });
});

describe('la caméra à l’épaule', () => {
  const preparer = (o = {}) => {
    const scene = new THREE.Scene();
    const t = creerTroisieme({ scene, torche: creerTorche(), ...o });
    const camera = new THREE.PerspectiveCamera();
    const etat = { yaw: 0, pitch: 0 };
    return { scene, t, camera, etat };
  };

  it('éteinte : la première personne, le personnage caché', () => {
    const { t, camera, etat, scene } = preparer();
    expect(t.actif).toBe(false);
    expect(t.objet.parent).toBe(scene);
    expect(t.maj(0.016, { pos: { x: 0, z: 0 }, etat, camera })).toBeNull();
    expect(t.objet.visible).toBe(false);
  });

  it('allumée : derrière la tête, centrée, au-dessus ; la lampe part de la lanterne', () => {
    const { t, camera, etat } = preparer();
    expect(t.basculer(true)).toBe(true);
    const lanterne = t.maj(0.016, { pos: { x: 0, z: 0 }, etat, camera });
    expect(t.objet.visible).toBe(true);
    expect(t.objet.rotation.y).toBeCloseTo(Math.PI, 9);
    // regard vers -z : la caméra est en +z, dans l'axe du Veilleur, au-dessus des yeux
    expect(camera.position.z).toBeCloseTo(VUE.distance, 6);
    expect(camera.position.x).toBeCloseTo(0, 6);
    expect(camera.position.y).toBeCloseTo(1.62 + VUE.hauteur, 6);
    expect(lanterne).toBeInstanceOf(THREE.Vector3);
    expect(lanterne.y).toBeGreaterThan(0.3);
    expect(lanterne.y).toBeLessThan(1.4);
    // la lanterne est dans la main droite du personnage, retourné face au regard
    expect(lanterne.x).toBeGreaterThan(0);
  });

  it('suit en douceur : la caméra garde sa propre position, même si la boucle la remet aux yeux', () => {
    const { t, camera, etat } = preparer();
    t.basculer(true);
    t.maj(0.016, { pos: { x: 0, z: 0 }, etat, camera });
    const avant = camera.position.clone();
    camera.position.set(0, 1.62, 0);
    t.maj(1 / 60, { pos: { x: 0, z: -1 }, etat, camera, vitesse: 3 });
    const ecart = avant.z - camera.position.z;
    expect(ecart).toBeGreaterThan(0.05);
    expect(ecart).toBeLessThan(0.5);
    // elle finit par rejoindre sa place
    for (let i = 0; i < 120; i++) {
      camera.position.set(0, 1.62, -1);
      t.maj(1 / 60, { pos: { x: 0, z: -1 }, etat, camera });
    }
    expect(camera.position.z).toBeCloseTo(VUE.distance - 1, 3);
  });

  it('ne traverse jamais un mur, change d’épaule, s’efface assis', () => {
    const { t, camera, etat } = preparer();
    t.basculer(true);
    const mur = { minX: -2, maxX: 2, minZ: 1, maxZ: 1.4 };
    t.maj(0.016, { pos: { x: 0, z: 0 }, etat, camera, boites: [mur] });
    expect(camera.position.z).toBeLessThan(mur.minZ);
    expect(camera.position.z).toBeGreaterThan(0.3);
    // C : centre, épaule droite, épaule gauche, centre
    expect(t.changerEpaule()).toBe(1);
    expect(t.changerEpaule()).toBe(-1);
    t.basculer(true);
    t.maj(0.016, { pos: { x: 0, z: 0 }, etat, camera });
    expect(camera.position.x).toBeCloseTo(-VUE.epaule, 6);
    expect(t.changerEpaule()).toBe(0);
    t.changerEpaule();
    t.changerEpaule();
    expect(t.maj(0.016, { pos: { x: 0, z: 0 }, etat, camera, assis: true })).toBeNull();
    expect(t.objet.visible).toBe(false);
    // de nouveau debout : la caméra se replace d'un coup, sans glisser depuis le siège
    camera.position.set(5, 5, 5);
    t.maj(0.016, { pos: { x: 0, z: 0 }, etat, camera });
    expect(camera.position.z).toBeCloseTo(VUE.distance, 6);
  });

  it('regarde vers le haut : la caméra descend derrière', () => {
    const { t, camera, etat } = preparer();
    t.basculer(true);
    etat.pitch = 0.5;
    t.maj(0.016, { pos: { x: 0, z: 0 }, etat, camera });
    expect(camera.position.y).toBeLessThan(1.62 + VUE.hauteur);
  });

  it('mouvement réduit relu à chaque image : le Veilleur cesse de balancer les bras', () => {
    let calme = false;
    const { t, camera, etat } = preparer({ calme: () => calme });
    t.basculer(true);
    t.maj(0.3, { pos: { x: 0, z: 0 }, etat, camera, vitesse: 5 });
    const bras = partiesDe(t.objet).bras_gauche;
    expect(Math.abs(bras.rotation.x)).toBeGreaterThan(0.01);
    calme = true;
    t.maj(0.3, { pos: { x: 0, z: 0 }, etat, camera, vitesse: 5 });
    expect(bras.rotation.x).toBeCloseTo(0, 9);
  });

  it('le Veilleur de l’atelier remplace la silhouette, avec ses nœuds', () => {
    const { t, camera, etat, scene } = preparer({ calme: true, epaule: -1 });
    const ancien = t.objet;
    expect(t.remplacer(null)).toBe(false);
    const nouveau = creerSilhouette(creerTorche());
    nouveau.name = 'veilleur-atelier';
    expect(t.remplacer(nouveau)).toBe(true);
    expect(ancien.parent).toBeNull();
    expect(t.objet).toBe(nouveau);
    expect(nouveau.parent).toBe(scene);
    expect(nouveau.visible).toBe(false);
    t.basculer(true);
    const lanterne = t.maj(0.016, { pos: { x: 1, z: 1 }, etat, camera, vitesse: 4 });
    expect(camera.position.x).toBeCloseTo(1 - VUE.epaule, 6);
    expect(lanterne.distanceTo(new THREE.Vector3(1, 1, 1))).toBeLessThan(1);
    // un modèle sans lanterne : la lampe part de la hanche
    t.remplacer(new THREE.Group());
    expect(t.maj(0.016, { pos: { x: 2, z: 0 }, etat, camera }).toArray()).toEqual([2, 1.1, 0]);
  });
});
