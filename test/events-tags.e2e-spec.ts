import type { Server } from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Evento } from '@prisma/client';
import { DeepMockProxy } from 'vitest-mock-extended';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './test-app.helper';

type ResponseBody = Record<string, unknown>;

const VALID_UUID = '11111111-1111-1111-1111-111111111111';

function buildEvento(overrides: Partial<Evento> = {}): Evento {
  return {
    id: VALID_UUID,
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
    created_by: null,
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    updated_at: new Date('2026-01-02T00:00:00.000Z'),
    ...overrides,
  };
}

function buildTag() {
  return {
    id: '55555555-5555-5555-5555-555555555555',
    nome: 'Backend',
    cor: '#2563eb',
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    updated_at: new Date('2026-01-01T00:00:00.000Z'),
    created_by: null,
  };
}

describe('GET /events/:slugOrId/tags (e2e)', () => {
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
    prisma.evento.findFirst.mockReset();
    prisma.tag.findMany.mockReset();
  });

  it('documenta a rota no Swagger (/docs-json)', async () => {
    const response = await request(server).get('/docs-json');
    const document = response.body as {
      paths?: Record<
        string,
        {
          get?: {
            parameters?: Array<{ name?: string; description?: string }>;
          };
        }
      >;
    };

    expect(document.paths).toHaveProperty('/events/{slugOrId}/tags');
    expect(
      document.paths?.['/events/{slugOrId}/tags']?.get?.parameters,
    ).toContainEqual(
      expect.objectContaining({
        name: 'slugOrId',
        description: 'Slug ou UUID de um evento publicado',
      }),
    );
  });

  it('retorna 200 e array de tags quando o evento tem tags', async () => {
    prisma.evento.findFirst.mockResolvedValue(buildEvento());
    prisma.tag.findMany.mockResolvedValue([buildTag()] as never);

    const response = await request(server).get(`/events/${VALID_UUID}/tags`);
    const body = response.body as ResponseBody[];

    expect(response.status).toBe(200);
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({ nome: 'Backend' });
  });

  it('retorna tags pelo slug e consulta o Prisma usando o UUID do evento', async () => {
    prisma.evento.findFirst.mockResolvedValue(buildEvento());
    prisma.tag.findMany.mockResolvedValue([buildTag()] as never);

    const response = await request(server).get(
      '/events/meetup-cafe-bugado/tags',
    );
    const body = response.body as ResponseBody[];

    expect(response.status).toBe(200);
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({ nome: 'Backend' });

    // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended
    expect(prisma.tag.findMany).toHaveBeenCalledWith({
      where: { eventoTags: { some: { evento_id: VALID_UUID } } },
      orderBy: { nome: 'asc' },
    });
  });

  it('retorna array vazio quando o evento existe mas não tem tags', async () => {
    prisma.evento.findFirst.mockResolvedValue(buildEvento());
    prisma.tag.findMany.mockResolvedValue([]);

    const response = await request(server).get(`/events/${VALID_UUID}/tags`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('retorna 404 quando o evento não existe/não está publicado', async () => {
    prisma.evento.findFirst.mockResolvedValue(null);

    await request(server).get(`/events/${VALID_UUID}/tags`).expect(404);
  });

  it('retorna o header Cache-Control configurado', async () => {
    prisma.evento.findFirst.mockResolvedValue(buildEvento());
    prisma.tag.findMany.mockResolvedValue([]);

    const response = await request(server).get(`/events/${VALID_UUID}/tags`);

    expect(response.headers['cache-control']).toBe(
      'public, max-age=60, stale-while-revalidate=300',
    );
  });
});
