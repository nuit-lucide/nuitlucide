// Les pages écrites du site au terminal : même contenu, relu en 80 colonnes ; le navigateur ne change pas.
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { routesPagesTexte } from '../../src/render/pages-texte.js';
import { displayWidth } from '../../src/render/terminal.js';

const CURL = { Accept: '*/*', 'User-Agent': 'curl/8.9.1' };
const NAVIGATEUR = { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0' };

describe('la page du jury au terminal', () => {
  const app = createApp({ publicUrl: 'https://musee.test' });

  it('se lit avec curl, liens numérotés compris, en 80 colonnes', async () => {
    const r = await request(app).get('/jury').set(CURL);
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toContain('text/plain');
    expect(r.headers.vary).toContain('User-Agent');
    expect(r.text).toContain('POUR LE JURY');
    expect(r.text).toContain('▌ Le musée qui se réveille');
    expect(r.text).toMatch(/\[1\] Entrer dans le musée : https?:\S+\/musee\//);
    expect(r.text).toContain('Cette page dans un navigateur : ');
    expect(r.text).toContain('#le-musée-sujet-national');
    expect(r.text).not.toContain('<');
    expect(r.text.split('\n').filter((l) => displayWidth(l) > 80)).toEqual([]);
  });

  it('reste la page habituelle pour un navigateur ou un client qui ne se présente pas', async () => {
    for (const entetes of [NAVIGATEUR, {}]) {
      const r = await request(app).get('/jury').set(entetes);
      expect(r.headers['content-type']).toContain('text/html');
      expect(r.text).toContain('<main id="contenu">');
    }
  });

  it('relit aussi les crédits, la confidentialité et les mentions', async () => {
    for (const [chemin, titre, passage] of [['/sobriete', 'SOBRIÉTÉ', 'Ce que pèse une visite'], ['/credits', 'CRÉDITS', 'Auteur et licence'], ['/confidentialite', 'CONFIDENTIALITÉ', 'aucun cookie'], ['/mentions-legales', 'MENTIONS', 'ESIEA']]) {
      const r = await request(app).get(chemin).set(CURL);
      expect(r.headers['content-type'], chemin).toContain('text/plain');
      expect(r.text).toContain(titre);
      expect(r.text.replace(/\s+/g, ' ')).toContain(passage);
      expect(r.text).not.toMatch(/<[a-z/]/i);
      expect(r.text.split('\n').filter((l) => displayWidth(l) > 80), chemin).toEqual([]);
      expect((await request(app).get(chemin).set(NAVIGATEUR)).headers['content-type']).toContain('text/html');
    }
  });

  it('prévient le gestionnaire d’erreurs quand la page ne se lit pas', async () => {
    const seule = express();
    routesPagesTexte(seule, { site: 'https://musee.test', pages: { '/vide': async () => { throw new Error('illisible'); }, '/courte': async () => '<main><p>Bonjour</p></main>' } });
    seule.use((err, _req, res, _next) => res.status(500).send(err.message));
    expect((await request(seule).get('/vide').set(CURL)).text).toBe('illisible');
    expect((await request(seule).get('/courte').set(CURL)).text).toContain('NUIT LUCIDE');
  });
});
