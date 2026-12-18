import type { Server } from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Evento } from '@prisma/client';
import { DeepMockProxy } from 'vitest-mock-extended';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './test-app.helper';

type EventResponseBody = Record<string, unknown>;

function buildEvento(overrides: Partial<Evento> = {}): Evento {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    nome: 'Meetup Café Bugado',
    slug: 'meetup-cafe-bugado',
    descricao: 'Um encontro mensal da comunidade',
    data_evento: '10/03/2026',
    horario: '19:00',
    dia_semana: 'Terça-feira',
    periodo: 'Noturno',
    link: 'https://cafebugado.com.br',
    imagem: null,
    modalidade: 'Online',
    endereco: null,
    cidade: 'São Paulo',
    estado: 'SP',
    status: 'publicado',
    motivo_recusa: null,
    created_by: '22222222-2222-2222-2222-222222222222',
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    updated_at: new Date('2026-01-02T00:00:00.000Z'),
    ...overrides,
  };
}

describe('GET /events/published (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let prisma: DeepMockProxy<PrismaService>;

  beforeAll(async () => {
    ({ app, server, prisma } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    prisma.evento.findMany.mockReset();
    prisma.evento.count.mockReset();
    prisma.evento.count.mockResolvedValue(0);
  });

  it('documenta GET /events/published no Swagger (/docs-json)', async () => {
    const response = await request(server).get('/docs-json');
    const document = response.body as { paths?: Record<string, unknown> };

    expect(response.status).toBe(200);
    expect(document.paths).toHaveProperty('/events/published');
  });

  it('retorna 200, application/json e um array', async () => {
    prisma.evento.findMany.mockResolvedValue([buildEvento()]);

    const response = await request(server).get('/events/published');
    const body = response.body as EventResponseBody[];

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(Array.isArray(body)).toBe(true);
  });

  it('retorna o header Cache-Control configurado', async () => {
    prisma.evento.findMany.mockResolvedValue([buildEvento()]);

    const response = await request(server).get('/events/published');

    expect(response.headers['cache-control']).toBe(
      'public, max-age=60, stale-while-revalidate=300',
    );
  });

  it('repassa ?limit=2 para a query do repositório (no máximo 2 itens)', async () => {
    prisma.evento.findMany.mockResolvedValue([
      buildEvento(),
      buildEvento({ id: '33333333-3333-3333-3333-333333333333' }),
    ]);

    const response = await request(server).get('/events/published?limit=2');
    const body = response.body as EventResponseBody[];

    expect(response.status).toBe(200);
    expect(body.length).toBeLessThanOrEqual(2);
    // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended
    expect(prisma.evento.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 2, skip: 0 }),
    );
  });

  it('rejeita limit fora do intervalo 1-100 com 400', async () => {
    await request(server).get('/events/published?limit=0').expect(400);
    await request(server).get('/events/published?limit=101').expect(400);
  });

  it('filtra por cidade repassando o where correto ao Prisma', async () => {
    prisma.evento.findMany.mockResolvedValue([buildEvento()]);

    await request(server)
      .get('/events/published?cidade=S%C3%A3o%20Paulo')
      .expect(200);

    // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended
    expect(prisma.evento.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'publicado',
          cidade: { equals: 'São Paulo', mode: 'insensitive' },
        },
      }),
    );
  });

  it('filtra por modalidade repassando o where correto ao Prisma', async () => {
    prisma.evento.findMany.mockResolvedValue([buildEvento()]);

    await request(server)
      .get('/events/published?modalidade=Online')
      .expect(200);

    // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended
    expect(prisma.evento.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'publicado',
          modalidade: { equals: 'Online', mode: 'insensitive' },
        },
      }),
    );
  });

  it('combina cidade, modalidade, limit e offset na mesma requisição', async () => {
    prisma.evento.findMany.mockResolvedValue([buildEvento()]);

    await request(server)
      .get(
        '/events/published?cidade=S%C3%A3o%20Paulo&modalidade=Presencial&limit=5&offset=10',
      )
      .expect(200);

    // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended
    expect(prisma.evento.findMany).toHaveBeenCalledWith({
      where: {
        status: 'publicado',
        cidade: { equals: 'São Paulo', mode: 'insensitive' },
        modalidade: { equals: 'Presencial', mode: 'insensitive' },
      },
      orderBy: { created_at: 'desc' },
      take: 5,
      skip: 10,
    });
  });

  it('rejeita cidade acima de 120 caracteres com 400', async () => {
    await request(server)
      .get(`/events/published?cidade=${'a'.repeat(121)}`)
      .expect(400);
  });

  it('nunca inclui status, created_by ou motivo_recusa no payload', async () => {
    prisma.evento.findMany.mockResolvedValue([buildEvento()]);

    const response = await request(server).get('/events/published');
    const [firstEvent] = response.body as EventResponseBody[];

    expect(firstEvent).not.toHaveProperty('status');
    expect(firstEvent).not.toHaveProperty('created_by');
    expect(firstEvent).not.toHaveProperty('motivo_recusa');
  });

  it('bloqueia CORS para uma origem não listada em CORS_ORIGINS', async () => {
    prisma.evento.findMany.mockResolvedValue([]);

    const response = await request(server)
      .get('/events/published')
      .set('Origin', 'http://evil.example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('libera CORS para uma origem configurada em CORS_ORIGINS', async () => {
    prisma.evento.findMany.mockResolvedValue([]);

    const response = await request(server)
      .get('/events/published')
      .set('Origin', 'http://localhost:3000');

    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
  });

  it('devolve X-Total-Count com o total real, mesmo com limit menor', async () => {
    prisma.evento.findMany.mockResolvedValue([buildEvento()]);
    prisma.evento.count.mockResolvedValue(663);

    const response = await request(server).get('/events/published?limit=1');
    const body = response.body as EventResponseBody[];

    expect(response.status).toBe(200);
    expect(response.headers['x-total-count']).toBe('663');
    expect(body).toHaveLength(1);
  });

  it('conta o total com os mesmos filtros da listagem', async () => {
    prisma.evento.findMany.mockResolvedValue([buildEvento()]);
    prisma.evento.count.mockResolvedValue(6);

    await request(server)
      .get('/events/published?cidade=S%C3%A3o%20Paulo&limit=1&offset=3')
      .expect(200);

    // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended
    expect(prisma.evento.count).toHaveBeenCalledWith({
      where: {
        status: 'publicado',
        cidade: { equals: 'São Paulo', mode: 'insensitive' },
      },
    });
  });

  it('expõe X-Total-Count no CORS para o navegador conseguir ler', async () => {
    prisma.evento.findMany.mockResolvedValue([]);

    const response = await request(server)
      .get('/events/published')
      .set('Origin', 'http://localhost:3000');

    expect(response.headers['access-control-expose-headers']).toContain(
      'X-Total-Count',
    );
  });
});
