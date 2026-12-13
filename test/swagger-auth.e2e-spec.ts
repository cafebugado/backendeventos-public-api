import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { SWAGGER_UI_VERSION } from '../src/app.setup';
import { createTestApp } from './test-app.helper';

const CDN = 'https://cdn.jsdelivr.net/';

function parseCsp(header: string): Record<string, string[]> {
  return Object.fromEntries(
    header
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...sources]) => [name, sources]),
  );
}

function cdnUrls(html: string, pattern: RegExp): string[] {
  return [...html.matchAll(pattern)]
    .map((match) => match[1])
    .filter((url) => url.startsWith(CDN));
}

// Regra de caminho do CSP: fonte terminada em "/" libera tudo abaixo dela;
// sem a barra, só o caminho exato.
function allowedBy(sources: string[] = [], url: string): boolean {
  return sources.some((source) =>
    source.endsWith('/') ? url.startsWith(source) : url === source,
  );
}

describe('Proteção do Swagger (/docs, /docs-json)', () => {
  describe('sem SWAGGER_USER/SWAGGER_PASSWORD configuradas', () => {
    let app: INestApplication;
    let server: Server;

    beforeAll(async () => {
      delete process.env.SWAGGER_USER;
      delete process.env.SWAGGER_PASSWORD;
      ({ app, server } = await createTestApp());
    });

    afterAll(async () => {
      await app.close();
    });

    it('permite acessar /docs-json sem autenticação', async () => {
      const response = await request(server).get('/docs-json');

      expect(response.status).toBe(200);
    });

    // Regressão: /docs carregava mas ficava em branco na Vercel porque os
    // assets estáticos do swagger-ui-dist (bundle.js/css) davam 404 — o
    // ambiente serverless não serve esses arquivos estáticos direito. Fix:
    // servir via CDN (jsdelivr) em vez de estático local. Este teste trava
    // que o HTML de /docs continua apontando pro CDN, não pra rota estática
    // local que sabemos que quebra em produção.
    it('referencia os assets do Swagger UI via CDN (jsdelivr), não estático local', async () => {
      const response = await request(server).get('/docs');

      expect(response.status).toBe(200);
      expect(response.text).toContain('cdn.jsdelivr.net/npm/swagger-ui-dist');
      expect(response.text).not.toContain('href="./swagger-ui.css"');
    });

    it('libera o CDN do swagger-ui-dist no Content-Security-Policy (script-src)', async () => {
      const response = await request(server).get('/docs');

      const csp = response.headers['content-security-policy'];
      expect(csp).toContain("script-src 'self' https://cdn.jsdelivr.net");
    });

    // Regressão: o CSP liberava `.../swagger-ui-dist@x.y.z` sem barra final.
    // Sem a barra, a fonte só casa com aquele caminho exato, e o navegador
    // bloqueava o swagger-ui-bundle.js: /docs ficava em branco em produção,
    // com "SwaggerUIBundle is not defined" no console. Aqui cada asset do CDN
    // citado no HTML precisa ser liberado pela diretiva que o carrega.
    it('o CSP libera cada asset do CDN que o HTML de /docs carrega', async () => {
      const response = await request(server).get('/docs');
      const csp = parseCsp(response.headers['content-security-policy']);

      const scripts = cdnUrls(response.text, /<script src=['"]([^'"]+)['"]/g);
      const icons = cdnUrls(
        response.text,
        /<link rel=['"]icon['"][^>]*href=['"]([^'"]+)['"]/g,
      );

      expect(scripts).toHaveLength(2);
      expect(icons).toHaveLength(1);
      for (const url of scripts) {
        expect(allowedBy(csp['script-src'], url), url).toBe(true);
      }
      for (const url of icons) {
        expect(allowedBy(csp['img-src'], url), url).toBe(true);
      }
    });

    it('usa no CDN a mesma versão do swagger-ui-dist que o @nestjs/swagger instalado', async () => {
      const response = await request(server).get('/docs');
      const req = createRequire(join(process.cwd(), 'package.json'));
      const installed = (
        req(
          req.resolve('swagger-ui-dist/package.json', {
            paths: [req.resolve('@nestjs/swagger')],
          }),
        ) as { version: string }
      ).version;

      expect(SWAGGER_UI_VERSION).toBe(installed);
      expect(response.text).toContain(`swagger-ui-dist@${installed}/`);
    });
  });

  describe('com SWAGGER_USER/SWAGGER_PASSWORD configuradas', () => {
    let app: INestApplication;
    let server: Server;
    const originalUser = process.env.SWAGGER_USER;
    const originalPassword = process.env.SWAGGER_PASSWORD;

    beforeAll(async () => {
      process.env.SWAGGER_USER = 'admin';
      process.env.SWAGGER_PASSWORD = 'senha-de-teste';
      ({ app, server } = await createTestApp());
    });

    afterAll(async () => {
      await app.close();
      if (originalUser === undefined) {
        delete process.env.SWAGGER_USER;
      } else {
        process.env.SWAGGER_USER = originalUser;
      }
      if (originalPassword === undefined) {
        delete process.env.SWAGGER_PASSWORD;
      } else {
        process.env.SWAGGER_PASSWORD = originalPassword;
      }
    });

    it('bloqueia /docs sem credenciais (401)', async () => {
      const response = await request(server).get('/docs');

      expect(response.status).toBe(401);
    });

    it('bloqueia /docs-json com credenciais erradas (401)', async () => {
      const response = await request(server)
        .get('/docs-json')
        .auth('admin', 'senha-errada');

      expect(response.status).toBe(401);
    });

    it('libera /docs-json com as credenciais corretas (200)', async () => {
      const response = await request(server)
        .get('/docs-json')
        .auth('admin', 'senha-de-teste');

      expect(response.status).toBe(200);
    });
  });
});
