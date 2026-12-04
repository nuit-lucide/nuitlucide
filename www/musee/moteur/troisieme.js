// La vue à la troisième personne : le Veilleur (GLB de l'atelier, ou une silhouette de repli aux mêmes nœuds),
// animé à la main (attente, marche, course), une caméra à l'épaule qui suit en douceur sans traverser les murs, et la
// lampe qui part de la lanterne. Touche V, bouton « vue » de la manette, ou le réglage « vue » de l'interface.
import * as THREE from 'three';
import { installerTorche } from './torche.js';

export const VUE = { distance: 2.2, hauteur: 0.45, epaule: 0.55, lissage: 10, marge: 0.3 };
// le Veilleur garde ses vraies couleurs (pas d'oubli) et luit un peu : on le voit de dos, dans le noir
export const EVEIL_VEILLEUR = { value: 1 };
export const LUEUR_VEILLEUR = 0.28;
const YEUX = 1.62;

// la silhouette de repli : blocs aux mêmes pivots que le Veilleur de l'atelier (avant +Z, pieds en 0)
export function creerSilhouette(torche) {
  const mat = (color, brillance = [10, 0.05]) =>
    installerTorche(new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: LUEUR_VEILLEUR }), torche, { brillance, eveil: EVEIL_VEILLEUR });
  const manteau = mat(0x1f2a3a);
  const peau = mat(0xc9a27e);
  const laiton = mat(0xa8874a, [40, 0.6]);
  const bloc = (l, h, p, m, x, y, z) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(l, h, p).translate(x, y, z), m);
    return b;
  };
  const racine = new THREE.Group();
  racine.name = 'veilleur';
  const pivot = (nom, x, y, z, parent = racine) => {
    const g = new THREE.Group();
    g.name = nom;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const torse = pivot('torse', 0, 0.8, 0);
  torse.add(bloc(0.5, 0.6, 0.3, manteau, 0, 0.3, 0));
  const tete = pivot('tete', 0, 0.62, 0, torse);
  tete.add(bloc(0.26, 0.28, 0.26, peau, 0, 0.14, 0), bloc(0.3, 0.07, 0.3, manteau, 0, 0.3, 0.02));
  const brasD = pivot('bras_droit', -0.29, 0.57, 0, torse);
  brasD.add(bloc(0.12, 0.55, 0.12, manteau, 0, -0.27, 0));
  const brasG = pivot('bras_gauche', 0.29, 0.57, 0, torse);
  brasG.add(bloc(0.12, 0.55, 0.12, manteau, 0, -0.27, 0));
  const jambeD = pivot('jambe_droite', -0.1, 0.8, 0);
  jambeD.add(bloc(0.16, 0.8, 0.16, manteau, 0, -0.4, 0));
  const jambeG = pivot('jambe_gauche', 0.1, 0.8, 0);
  jambeG.add(bloc(0.16, 0.8, 0.16, manteau, 0, -0.4, 0));
  const lampe = pivot('lampe', 0, -0.58, 0.04, brasD);
  lampe.add(bloc(0.14, 0.2, 0.14, laiton, 0, -0.12, 0));
  const foyer = pivot('foyer', 0, -0.17, 0, lampe);
  foyer.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd49a })));
  return racine;
}

// les parties à animer d'un Veilleur (GLB ou repli), par leurs noms de nœuds
export function partiesDe(racine) {
  const p = {};
  for (const nom of ['torse', 'tete', 'bras_droit', 'bras_gauche', 'jambe_droite', 'jambe_gauche', 'lampe', 'foyer']) p[nom] = racine.getObjectByName(nom) ?? null;
  return p;
}

// animation à la main : attente (souffle), marche et course (bras, jambes, lanterne qui balance)
export function animer(parties, st, vitesse, dt, calme = false) {
  const allure = Math.min(1, vitesse / 5.2);
  st.phase += dt * (2 + vitesse * 1.6);
  const s = Math.sin(st.phase);
  const amp = calme ? 0 : allure;
  if (parties.bras_gauche) parties.bras_gauche.rotation.x = s * 0.6 * amp;
  if (parties.bras_droit) parties.bras_droit.rotation.x = -s * 0.35 * amp - 0.15;
  if (parties.jambe_gauche) parties.jambe_gauche.rotation.x = -s * 0.5 * amp;
  if (parties.jambe_droite) parties.jambe_droite.rotation.x = s * 0.5 * amp;
  if (parties.lampe) parties.lampe.rotation.x = calme ? 0 : Math.sin(st.phase * 0.5 + 1) * 0.12 * (0.3 + amp);
  if (parties.torse) parties.torse.rotation.x = calme ? 0 : 0.06 * allure + Math.sin(st.phase * 0.25) * 0.015 * (1 - allure);
  if (parties.tete) parties.tete.rotation.y = calme ? 0 : Math.sin(st.phase * 0.15) * 0.08 * (1 - allure);
}

// distance libre de la tête vers la caméra souhaitée, dans le plan (x, z) : la caméra reste à `marge` de la première
// boîte de collision (le rayon est prolongé de la marge, pour ne pas coller un mur juste derrière la place voulue)
export function distanceLibre(depart, arrivee, boites, marge = VUE.marge) {
  const d0 = Math.hypot(arrivee.x - depart.x, arrivee.z - depart.z);
  if (d0 < 1e-6) return d0;
  const d = d0 + marge;
  const dx = ((arrivee.x - depart.x) * d) / d0;
  const dz = ((arrivee.z - depart.z) * d) / d0;
  let tMin = 1;
  for (const b of boites) {
    // une boîte qui contient déjà la tête (un socle bas, une zone de module) ne retient pas la caméra
    if (depart.x > b.minX && depart.x < b.maxX && depart.z > b.minZ && depart.z < b.maxZ) continue;
    let t0 = 0;
    let t1 = 1;
    for (const [p, v, min, max] of [
      [depart.x, dx, b.minX, b.maxX],
      [depart.z, dz, b.minZ, b.maxZ],
    ]) {
      if (Math.abs(v) < 1e-9) {
        if (p < min || p > max) {
          t0 = 2;
          break;
        }
        continue;
      }
      let a = (min - p) / v;
      let c = (max - p) / v;
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
    }
    if (t0 <= t1 && t0 >= 0 && t0 < tMin) tMin = t0;
  }
  return Math.min(d0, Math.max(0, tMin * d - marge));
}

// le gestionnaire : le personnage dans la scène, la caméra à l'épaule, la position de la lanterne
// calme : un booléen, ou une fonction relue à chaque image (le réglage « mouvement réduit » change à chaud)
// epaule : 0 centré derrière le Veilleur (par défaut), 1 à droite, -1 à gauche ; C passe de l'un à l'autre
export function creerTroisieme({ scene, torche, calme = false, epaule = 0 }) {
  const estCalme = typeof calme === 'function' ? calme : () => calme;
  const st = { actif: false, phase: 0, epaule, pret: false };
  let racine = creerSilhouette(torche);
  let parties = partiesDe(racine);
  racine.visible = false;
  scene.add(racine);
  const cible = new THREE.Vector3();
  // la position lissée de la caméra, tenue ici : la boucle remet la caméra aux yeux à chaque image
  const lissee = new THREE.Vector3();
  const tete = new THREE.Vector3();
  const avant = new THREE.Vector3();
  const droite = new THREE.Vector3();
  const lanterne = new THREE.Vector3();
  return {
    get actif() {
      return st.actif;
    },
    get objet() {
      return racine;
    },
    basculer(v = !st.actif) {
      st.actif = Boolean(v);
      racine.visible = st.actif;
      st.pret = false;
      return st.actif;
    },
    changerEpaule() {
      st.epaule = st.epaule === 0 ? 1 : st.epaule === 1 ? -1 : 0;
      return st.epaule;
    },
    // le Veilleur de l'atelier remplace la silhouette (mêmes nœuds)
    remplacer(nouveau) {
      if (!nouveau) return false;
      nouveau.visible = st.actif;
      scene.remove(racine);
      racine = nouveau;
      parties = partiesDe(racine);
      scene.add(racine);
      return true;
    },
    // place le personnage et la caméra ; rend la position de la lanterne (ou null en première personne)
    maj(dt, { pos, etat, camera, vitesse = 0, boites = [], assis = false }) {
      // assis, on regarde avec ses propres yeux : le personnage s'efface
      racine.visible = st.actif && !assis;
      if (!st.actif || assis) {
        st.pret = false;
        return null;
      }
      racine.position.set(pos.x, 0, pos.z);
      racine.rotation.y = etat.yaw + Math.PI;
      animer(parties, st, vitesse, dt, estCalme());
      const c = Math.cos(etat.pitch);
      avant.set(-Math.sin(etat.yaw) * c, Math.sin(etat.pitch), -Math.cos(etat.yaw) * c);
      droite.set(Math.cos(etat.yaw), 0, -Math.sin(etat.yaw));
      tete.set(pos.x, YEUX, pos.z);
      cible
        .copy(tete)
        .addScaledVector(avant, -VUE.distance)
        .addScaledVector(droite, VUE.epaule * st.epaule)
        .add({ x: 0, y: VUE.hauteur, z: 0 });
      // jamais à travers un mur : la caméra s'arrête avant la première boîte
      const voulu = Math.hypot(cible.x - tete.x, cible.z - tete.z);
      const libre = distanceLibre(tete, cible, boites);
      if (libre < voulu && voulu > 1e-6) {
        const k = libre / voulu;
        cible.x = tete.x + (cible.x - tete.x) * k;
        cible.z = tete.z + (cible.z - tete.z) * k;
      }
      if (st.pret) lissee.lerp(cible, 1 - Math.exp(-VUE.lissage * dt));
      else {
        lissee.copy(cible);
        st.pret = true;
      }
      camera.position.copy(lissee);
      racine.updateMatrixWorld(true);
      if (parties.foyer) parties.foyer.getWorldPosition(lanterne);
      else lanterne.set(pos.x, 1.1, pos.z);
      return lanterne;
    },
  };
}
