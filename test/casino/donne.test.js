// La donne des cartes : elles glissent du sabot à leur place, ou y apparaissent quand le mouvement est réduit.
import { describe, expect, it } from 'vitest';
import { creerDonne, DUREE_CARTE, enRoute } from '../../www/musee/casino/donne.js';
import { HAUTEUR_TABLE } from '../../www/musee/casino/disposition.js';

const DEPART = { x: 0, z: 0 };
const fausseSalle = () => {
  const poses = [];
  return { poses, poserCartes: (liste, debut, fin) => poses.push({ liste: liste.map((c) => ({ ...c })), debut, fin }) };
};
const entree = (cle, x) => ({ cle, carte: 3, x, y: HAUTEUR_TABLE + 0.002, z: 1, rot: 0 });

describe('la donne des cartes', () => {
  it('en route : un petit saut au-dessus de la table, puis la place exacte', () => {
    const l = {};
    enRoute(l, DEPART, { x: 2, y: 1, z: 2 }, 0.5);
    expect(l.x).toBeCloseTo(1.5);
    expect(l.y).toBeCloseTo(HAUTEUR_TABLE + 0.08);
    enRoute(l, DEPART, { x: 2, y: 1, z: 2 }, 1);
    expect(l).toEqual({ x: 2, y: 1, z: 2 });
  });

  it('les cartes glissent une à une, et la carte posée n’est annoncée qu’une fois', () => {
    const salle = fausseSalle();
    const posees = [];
    const d = creerDonne({ salle, debut: 0, fin: 4, depart: DEPART, quandPosee: (c) => posees.push(c.cle) });
    d.viser([entree('a', 1), entree('b', 2)], 0);
    expect(d.nombre).toBe(2);
    expect(d.poser(DUREE_CARTE / 2)).toBe(true);
    expect(salle.poses.at(-1).liste[0].x).toBeGreaterThan(0);
    expect(salle.poses.at(-1).liste[0].x).toBeLessThan(1);
    expect(d.poser(5)).toBe(false);
    expect(salle.poses.at(-1).liste.map((c) => c.x)).toEqual([1, 2]);
    d.poser(6);
    expect(posees).toEqual(['a', 'b']);
    d.vider();
    expect(d.nombre).toBe(0);
    expect(salle.poses.at(-1)).toMatchObject({ liste: [], debut: 0, fin: 4 });
  });

  it('mouvement réduit : chaque carte apparaît à sa place, à son tour, sans glisser ni sauter', () => {
    const salle = fausseSalle();
    const d = creerDonne({ salle, debut: 0, fin: 4, depart: DEPART, reduit: true, ecart: 0.15 });
    d.viser([entree('a', 1), entree('b', 2)], 0);
    // vrai tant qu'une carte attend son tour, pour que la scène continue d'être redessinée
    expect(d.poser(0.01)).toBe(true);
    const [a, b] = salle.poses.at(-1).liste;
    expect(a).toMatchObject({ x: 1, z: 1 });
    // la seconde attend son tour au sabot, puis arrive d'un coup
    expect(b).toMatchObject({ x: 0, z: 0 });
    expect(d.poser(0.15)).toBe(false);
    expect(salle.poses.at(-1).liste[1]).toMatchObject({ x: 2, z: 1 });
  });
});
