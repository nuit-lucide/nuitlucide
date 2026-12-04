// @vitest-environment happy-dom
// Tests de www/musee/moteur/express.js : le trajet en données (étapes résolues, regards déduits), la pose à chaque
// instant (trajets adoucis, pauses, fin), le lecteur (étapes signalées, main reprise) et le bandeau.
import { describe, expect, it, vi } from 'vitest';
import { PARCOURS_EXPRESS, adoucir, creerExpress, dureeTotale, ecartAngle, monterBandeauExpress, poseA, preparerParcours } from '../../www/musee/moteur/express.js';

describe('les outils du trajet', () => {
  it('prend le plus court chemin entre deux angles', () => {
    expect(ecartAngle(0, 1)).toBeCloseTo(1, 9);
    expect(ecartAngle(3, -3)).toBeCloseTo(2 * Math.PI - 6, 9);
    expect(ecartAngle(-3, 3)).toBeCloseTo(6 - 2 * Math.PI, 9);
    expect(ecartAngle(0, 4 * Math.PI)).toBeCloseTo(0, 9);
  });

  it('adoucit le départ et l’arrivée', () => {
    expect(adoucir(0)).toBe(0);
    expect(adoucir(1)).toBe(1);
    expect(adoucir(0.5)).toBeCloseTo(0.5, 9);
    expect(adoucir(0.1)).toBeLessThan(0.1);
  });
});

describe('le parcours en points', () => {
  it('résout salles et œuvres, saute l’introuvable, déduit le regard du chemin', () => {
    const resoudre = vi.fn((e) => (e.oeuvre === 'a' ? { x: 2, z: 0, yaw: 1, pitch: -0.1 } : e.salle === 's' ? { x: 0, z: -5 } : null));
    const pts = preparerParcours(
      [
        { x: 0, z: 0, yaw: 0.3, pause: 1, texte: 'départ' },
        { x: 0, z: -4, aller: 2 },
        { salle: 's', aller: 1 },
        { oeuvre: 'absente', aller: 3 },
        { oeuvre: 'a', aller: 2, pause: 5 },
        { x: 2, z: 0, pitch: 0.2 },
        { x: Number.NaN, z: 0 },
      ],
      resoudre,
    );
    expect(pts).toHaveLength(5);
    expect(pts[0]).toMatchObject({ x: 0, z: 0, yaw: 0.3, aller: 0, pause: 1, texte: 'départ' });
    // vers -z : regard 0 ; un point donné par la résolution garde son regard
    expect(pts[1].yaw).toBeCloseTo(0, 9);
    expect(pts[1].texte).toBeNull();
    expect(pts[2]).toMatchObject({ x: 0, z: -5, aller: 1 });
    expect(pts[3]).toMatchObject({ x: 2, z: 0, yaw: 1, pitch: -0.1, pause: 5 });
    // sur place : le regard précédent ; le tangage donné l'emporte ; durée par défaut 2 s
    expect(pts[4]).toMatchObject({ yaw: 1, pitch: 0.2, aller: 2, pause: 0 });
    expect(dureeTotale(pts)).toBe(1 + 2 + 1 + 2 + 5 + 2);
    expect(preparerParcours([{ oeuvre: 'x' }])).toEqual([]);
  });

  it('le parcours du musée dure environ une minute et demie', () => {
    const resoudre = (e) => ({ x: 1, z: 1, ...e });
    const d = dureeTotale(preparerParcours(PARCOURS_EXPRESS, resoudre));
    expect(d).toBeGreaterThan(75);
    expect(d).toBeLessThan(100);
    expect(PARCOURS_EXPRESS[0].texte).toMatch(/90 secondes/);
  });
});

describe('la pose à chaque instant', () => {
  const pts = preparerParcours([
    { x: 0, z: 0, yaw: 0, pause: 1 },
    { x: 0, z: -10, yaw: 3, aller: 2, pause: 1 },
    { x: 4, z: -10, yaw: -3, aller: 1 },
  ]);

  it('s’arrête, part en douceur, arrive, repart, finit', () => {
    expect(poseA(pts, 0.5)).toMatchObject({ x: 0, z: 0, etape: 0, fini: false });
    const milieu = poseA(pts, 2);
    expect(milieu.z).toBeCloseTo(-5, 9);
    expect(milieu.etape).toBe(0);
    expect(poseA(pts, 1.2).z).toBeGreaterThan(-0.5);
    expect(poseA(pts, 3.5)).toMatchObject({ x: 0, z: -10, yaw: 3, etape: 1 });
    // de 3 à -3 : par le plus court, à travers π
    const tour = poseA(pts, 4.5);
    expect(Math.abs(tour.yaw)).toBeGreaterThan(3);
    expect(poseA(pts, 5)).toMatchObject({ x: 4, etape: 2, fini: false });
    expect(poseA(pts, 9)).toMatchObject({ x: 4, z: -10, etape: 2, fini: true });
    expect(poseA(pts, -1)).toMatchObject({ x: 0, z: 0 });
    expect(poseA([], 1)).toBeNull();
  });
});

describe('le lecteur', () => {
  it('signale chaque étape atteinte, finit seul, et ne se relance pas sans points', () => {
    const etapes = [];
    const fins = [];
    const x = creerExpress({ surEtape: (p, i) => etapes.push([i, p.texte]), surFin: (r) => fins.push(r) });
    expect(x.lancer([])).toBe(false);
    expect(x.maj(0.1)).toBeNull();
    const pts = preparerParcours([
      { x: 0, z: 0, pause: 1, texte: 'un' },
      { x: 0, z: -2, aller: 1, texte: 'deux' },
    ]);
    expect(x.lancer(pts)).toBe(true);
    expect(x.actif).toBe(true);
    expect(x.duree).toBe(2);
    x.maj(0.5);
    x.maj(1);
    expect(x.ecoule).toBeCloseTo(1.5, 9);
    expect(x.maj(1)).toMatchObject({ z: -2, fini: true });
    expect(etapes).toEqual([
      [0, 'un'],
      [1, 'deux'],
    ]);
    expect(fins).toEqual(['fin']);
    expect(x.actif).toBe(false);
    expect(x.arreter()).toBe(false);
  });

  it('rend la main quand le visiteur la reprend', () => {
    const fins = [];
    const x = creerExpress({ surFin: (r) => fins.push(r) });
    x.lancer(preparerParcours([{ x: 0, z: 0, pause: 5 }]));
    expect(x.arreter()).toBe(true);
    expect(fins).toEqual(['main']);
    expect(x.maj(0.1)).toBeNull();
    expect(creerExpress().lancer(preparerParcours([{ x: 0, z: 0 }]))).toBe(true);
  });
});

describe('le bandeau', () => {
  it('montre le texte et l’avancée, et rend la main au bouton', () => {
    document.body.innerHTML = '<div class="hud"></div>';
    const reprendre = vi.fn();
    const b = monterBandeauExpress(document, reprendre);
    expect(b.element.parentElement.className).toBe('hud');
    expect(b.element.hidden).toBe(true);
    b.montrer('Bonsoir');
    expect(b.element.hidden).toBe(false);
    expect(b.element.textContent).toContain('Bonsoir');
    b.texte(null);
    expect(b.element.textContent).toContain('Bonsoir');
    b.texte('Plus loin');
    b.avancer(0.25);
    expect(b.element.style.getPropertyValue('--avance')).toBe('0.25');
    b.element.querySelector('button').click();
    expect(reprendre).toHaveBeenCalled();
    b.cacher();
    expect(b.element.hidden).toBe(true);
    // sans HUD : sous le corps de la page
    document.body.innerHTML = '';
    expect(monterBandeauExpress(document).element.parentElement).toBe(document.body);
  });
});
