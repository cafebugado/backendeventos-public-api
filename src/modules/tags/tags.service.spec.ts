import type { Mocked, MockInstance } from 'vitest';
import { Logger } from '@nestjs/common';
import { ITagRepository } from './repositories/tag.repository.interface';
import { TagsService } from './tags.service';

function buildTag(
  overrides: Partial<{ id: string; nome: string; cor: string | null }> = {},
) {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    nome: 'Backend',
    cor: '#2563eb',
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    updated_at: new Date('2026-01-01T00:00:00.000Z'),
    created_by: null,
    ...overrides,
  } as never;
}

describe('TagsService', () => {
  function createService(): {
    service: TagsService;
    repo: Mocked<ITagRepository>;
  } {
    const repo: Mocked<ITagRepository> = {
      findAll: vi.fn(),
      countAll: vi.fn(),
      findEventTagsMap: vi.fn(),
      findTagsForEvento: vi.fn(),
    };
    return { service: new TagsService(repo), repo };
  }

  describe('findAll', () => {
    let warn: MockInstance;
    beforeEach(() => {
      warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
    });
    afterEach(() => {
      warn.mockRestore();
    });

    it('retorna lista vazia e total 0 sem erro quando não há tags', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([]);
      repo.countAll.mockResolvedValue(0);

      await expect(service.findAll()).resolves.toEqual({
        items: [],
        total: 0,
      });
    });

    it('mapeia cada entidade para o DTO (id/nome/cor)', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([buildTag()]);
      repo.countAll.mockResolvedValue(1);

      const { items } = await service.findAll();

      expect(items).toEqual([
        {
          id: '11111111-1111-1111-1111-111111111111',
          nome: 'Backend',
          cor: '#2563eb',
        },
      ]);
    });

    it('não vaza o campo interno created_by no DTO', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([buildTag({ id: '1' })]);
      repo.countAll.mockResolvedValue(1);

      const { items } = await service.findAll();

      expect(items[0]).not.toHaveProperty('created_by');
    });

    it('devolve o total real do repositório', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([buildTag()]);
      repo.countAll.mockResolvedValue(250);

      const { items, total } = await service.findAll();

      expect(items).toHaveLength(1);
      expect(total).toBe(250);
    });

    it('avisa no log quando o teto deixa tags de fora', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([buildTag()]);
      repo.countAll.mockResolvedValue(250);

      await service.findAll();

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('SAFE_LIST_LIMIT'),
      );
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('250'));
    });

    it('não avisa quando o total cabe no teto', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([buildTag()]);
      repo.countAll.mockResolvedValue(100);

      await service.findAll();

      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe('getEventTagsMap', () => {
    it('retorna objeto vazio quando o repositório não encontra nenhuma associação', async () => {
      const { service, repo } = createService();
      repo.findEventTagsMap.mockResolvedValue({});

      await expect(service.getEventTagsMap()).resolves.toEqual({});
    });

    it('mapeia as tags de cada evento para DTO, preservando as chaves por evento_id', async () => {
      const { service, repo } = createService();
      repo.findEventTagsMap.mockResolvedValue({
        'evento-1': [buildTag({ id: 't1', nome: 'Backend' })],
        'evento-2': [buildTag({ id: 't2', nome: 'Frontend' })],
      });

      const result = await service.getEventTagsMap();

      expect(result).toEqual({
        'evento-1': [{ id: 't1', nome: 'Backend', cor: '#2563eb' }],
        'evento-2': [{ id: 't2', nome: 'Frontend', cor: '#2563eb' }],
      });
    });
  });
});
