import type { Mocked, MockInstance } from 'vitest';
import { Logger } from '@nestjs/common';
import { IContributorRepository } from './repositories/contributor.repository.interface';
import { ContributorsService } from './contributors.service';

function buildContribuinte(
  overrides: Partial<{
    id: string;
    github_username: string;
    nome: string;
    avatar_url: string;
    github_url: string;
    linkedin_url: string | null;
    portfolio_url: string | null;
  }> = {},
) {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    github_username: 'alice',
    nome: 'Alice',
    avatar_url: 'https://example.com/a.png',
    github_url: 'https://github.com/alice',
    linkedin_url: 'https://linkedin.com/in/alice',
    portfolio_url: 'https://alice.dev',
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    updated_at: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  } as never;
}

describe('ContributorsService', () => {
  function createService(): {
    service: ContributorsService;
    repo: Mocked<IContributorRepository>;
  } {
    const repo: Mocked<IContributorRepository> = {
      findAll: vi.fn(),
      countAll: vi.fn(),
    };
    return { service: new ContributorsService(repo), repo };
  }

  describe('findAll', () => {
    // Silencia o Logger.warn e permite verificar se ele foi (ou não) chamado.
    let warn: MockInstance;
    beforeEach(() => {
      warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
    });
    afterEach(() => {
      warn.mockRestore();
    });

    it('retorna lista vazia e total 0 sem erro quando não há contribuintes', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([]);
      repo.countAll.mockResolvedValue(0);

      await expect(service.findAll()).resolves.toEqual({
        items: [],
        total: 0,
      });
    });

    it('mapeia cada entidade para o DTO (id/nome/avatar_url/github_url/linkedin_url/portfolio_url)', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([buildContribuinte()]);
      repo.countAll.mockResolvedValue(1);

      const { items } = await service.findAll();

      expect(items).toEqual([
        {
          id: '11111111-1111-1111-1111-111111111111',
          nome: 'Alice',
          avatar_url: 'https://example.com/a.png',
          github_url: 'https://github.com/alice',
          linkedin_url: 'https://linkedin.com/in/alice',
          portfolio_url: 'https://alice.dev',
        },
      ]);
    });

    it('preserva linkedin_url/portfolio_url como null quando o contribuinte não cadastrou', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([
        buildContribuinte({ linkedin_url: null, portfolio_url: null }),
      ]);
      repo.countAll.mockResolvedValue(1);

      const { items } = await service.findAll();

      expect(items[0].linkedin_url).toBeNull();
      expect(items[0].portfolio_url).toBeNull();
    });

    it('não vaza os campos internos github_username/created_at/updated_at no DTO', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([buildContribuinte()]);
      repo.countAll.mockResolvedValue(1);

      const { items } = await service.findAll();

      expect(items[0]).not.toHaveProperty('github_username');
      expect(items[0]).not.toHaveProperty('created_at');
      expect(items[0]).not.toHaveProperty('updated_at');
    });

    it('devolve o total real do repositório', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([buildContribuinte()]);
      repo.countAll.mockResolvedValue(250);

      const { items, total } = await service.findAll();

      expect(items).toHaveLength(1);
      expect(total).toBe(250);
    });

    it('avisa no log quando o teto deixa contribuintes de fora', async () => {
      const { service, repo } = createService();
      repo.findAll.mockResolvedValue([buildContribuinte()]);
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
      repo.findAll.mockResolvedValue([buildContribuinte()]);
      repo.countAll.mockResolvedValue(100);

      await service.findAll();

      expect(warn).not.toHaveBeenCalled();
    });
  });
});
