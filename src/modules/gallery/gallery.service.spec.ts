import type { Mocked, MockInstance } from 'vitest';
import { Logger } from '@nestjs/common';
import { UserProfile } from '@prisma/client';
import { GalleryService } from './gallery.service';
import {
  GaleriaAlbumWithRelations,
  IGalleryRepository,
} from './repositories/gallery.repository.interface';

function buildAlbum(
  overrides: Partial<GaleriaAlbumWithRelations> = {},
): GaleriaAlbumWithRelations {
  return {
    id: 'album-1',
    created_at: new Date('2026-02-01T00:00:00.000Z'),
    created_by: null,
    evento: { nome: 'Meetup Café Bugado', data_evento: '20/02/2026' },
    comunidade: { nome: 'Café Bugado' },
    fotos: [],
    total_fotos: 0,
    fotos_truncadas: false,
    ...overrides,
  };
}

function buildProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    user_id: 'user-1',
    nome: 'Alice',
    sobrenome: 'Souza',
    ...overrides,
  };
}

describe('GalleryService', () => {
  function createService(): {
    service: GalleryService;
    repo: Mocked<IGalleryRepository>;
  } {
    const repo: Mocked<IGalleryRepository> = {
      findAlbumsPublic: vi.fn(),
      countAlbumsPublic: vi.fn(),
      findUserProfilesByIds: vi.fn(),
    };
    return { service: new GalleryService(repo), repo };
  }

  describe('getPublicAlbums', () => {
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

    it('retorna lista vazia e total 0 sem erro quando não há álbuns', async () => {
      const { service, repo } = createService();
      repo.findAlbumsPublic.mockResolvedValue([]);
      repo.countAlbumsPublic.mockResolvedValue(0);
      repo.findUserProfilesByIds.mockResolvedValue([]);

      await expect(service.getPublicAlbums()).resolves.toEqual({
        items: [],
        total: 0,
      });
      // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest, não chamada de método real
      expect(repo.findUserProfilesByIds).toHaveBeenCalledWith([]);
    });

    it('mapeia álbum e fotos pra DTO, resolvendo evento_nome/evento_data/comunidade_nome', async () => {
      const { service, repo } = createService();
      repo.findAlbumsPublic.mockResolvedValue([
        buildAlbum({
          total_fotos: 1,
          fotos: [
            {
              id: 'foto-1',
              url: 'https://example.com/1.png',
              legenda: 'Foto 1',
              ordem: 0,
              uploaded_by: null,
              created_at: new Date('2026-02-01T00:00:00.000Z'),
            },
          ],
        }),
      ]);
      repo.countAlbumsPublic.mockResolvedValue(1);
      repo.findUserProfilesByIds.mockResolvedValue([]);

      const {
        items: [result],
      } = await service.getPublicAlbums();

      expect(result.evento_nome).toBe('Meetup Café Bugado');
      expect(result.evento_data).toBe('20/02/2026');
      expect(result.comunidade_nome).toBe('Café Bugado');
      expect(result.fotos).toHaveLength(1);
      expect(result.fotos[0].url).toBe('https://example.com/1.png');
    });

    it('resolve created_by_nome/uploaded_by_nome em uma única busca em lote, sem duplicar ids repetidos entre álbum e fotos', async () => {
      const { service, repo } = createService();
      repo.findAlbumsPublic.mockResolvedValue([
        buildAlbum({
          created_by: 'user-1',
          total_fotos: 1,
          fotos: [
            {
              id: 'foto-1',
              url: 'https://example.com/1.png',
              legenda: null,
              ordem: 0,
              uploaded_by: 'user-1',
              created_at: new Date('2026-02-01T00:00:00.000Z'),
            },
          ],
        }),
      ]);
      repo.countAlbumsPublic.mockResolvedValue(1);
      repo.findUserProfilesByIds.mockResolvedValue([buildProfile()]);

      const {
        items: [result],
      } = await service.getPublicAlbums();

      // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest, não chamada de método real
      expect(repo.findUserProfilesByIds).toHaveBeenCalledWith(['user-1']);
      expect(result.created_by_nome).toBe('Alice Souza');
      expect(result.fotos[0].uploaded_by_nome).toBe('Alice Souza');
    });

    it('retorna created_by_nome/uploaded_by_nome null quando o profile não existe', async () => {
      const { service, repo } = createService();
      repo.findAlbumsPublic.mockResolvedValue([
        buildAlbum({ created_by: 'user-sem-profile' }),
      ]);
      repo.countAlbumsPublic.mockResolvedValue(1);
      repo.findUserProfilesByIds.mockResolvedValue([]);

      const {
        items: [result],
      } = await service.getPublicAlbums();

      expect(result.created_by_nome).toBeNull();
    });

    it('não vaza evento_id/comunidade_id/created_by/uploaded_by/storage_path/fotos_truncadas no DTO', async () => {
      const { service, repo } = createService();
      repo.findAlbumsPublic.mockResolvedValue([
        buildAlbum({
          created_by: 'user-1',
          fotos_truncadas: true,
          total_fotos: 1,
          fotos: [
            {
              id: 'foto-1',
              url: 'https://example.com/1.png',
              legenda: null,
              ordem: 0,
              uploaded_by: 'user-1',
              created_at: new Date('2026-02-01T00:00:00.000Z'),
            },
          ],
        }),
      ]);
      repo.countAlbumsPublic.mockResolvedValue(1);
      repo.findUserProfilesByIds.mockResolvedValue([buildProfile()]);

      const {
        items: [result],
      } = await service.getPublicAlbums();

      expect(result).not.toHaveProperty('evento_id');
      expect(result).not.toHaveProperty('comunidade_id');
      expect(result).not.toHaveProperty('created_by');
      expect(result).not.toHaveProperty('fotos_truncadas');
      expect(result.fotos[0]).not.toHaveProperty('uploaded_by');
      expect(result.fotos[0]).not.toHaveProperty('storage_path');
    });

    it('expõe total_fotos com o total real do álbum, mesmo quando fotos foi cortado', async () => {
      const { service, repo } = createService();
      repo.findAlbumsPublic.mockResolvedValue([
        buildAlbum({
          total_fotos: 45,
          fotos_truncadas: true,
          fotos: [
            {
              id: 'foto-1',
              url: 'https://example.com/1.png',
              legenda: null,
              ordem: 0,
              uploaded_by: null,
              created_at: new Date('2026-02-01T00:00:00.000Z'),
            },
          ],
        }),
      ]);
      repo.countAlbumsPublic.mockResolvedValue(1);
      repo.findUserProfilesByIds.mockResolvedValue([]);

      const {
        items: [result],
      } = await service.getPublicAlbums();

      expect(result.fotos).toHaveLength(1);
      expect(result.total_fotos).toBe(45);
    });

    it('devolve o total real de álbuns do repositório, mesmo quando a lista é menor', async () => {
      const { service, repo } = createService();
      repo.findAlbumsPublic.mockResolvedValue([buildAlbum()]);
      repo.countAlbumsPublic.mockResolvedValue(250);
      repo.findUserProfilesByIds.mockResolvedValue([]);

      const { items, total } = await service.getPublicAlbums();

      expect(items).toHaveLength(1);
      expect(total).toBe(250);
    });

    it('avisa no log quando o teto deixa álbuns de fora', async () => {
      const { service, repo } = createService();
      repo.findAlbumsPublic.mockResolvedValue([buildAlbum()]);
      repo.countAlbumsPublic.mockResolvedValue(250);
      repo.findUserProfilesByIds.mockResolvedValue([]);

      await service.getPublicAlbums();

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('SAFE_LIST_LIMIT'),
      );
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('250'));
    });

    it('avisa no log quando algum álbum teve as fotos limitadas', async () => {
      const { service, repo } = createService();
      repo.findAlbumsPublic.mockResolvedValue([
        buildAlbum({ id: 'a1', fotos_truncadas: true }),
        buildAlbum({ id: 'a2', fotos_truncadas: true }),
        buildAlbum({ id: 'a3', fotos_truncadas: false }),
      ]);
      repo.countAlbumsPublic.mockResolvedValue(3);
      repo.findUserProfilesByIds.mockResolvedValue([]);

      await service.getPublicAlbums();

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('2 álbum'));
    });

    it('não avisa quando o total cabe no teto e nenhum álbum foi cortado', async () => {
      const { service, repo } = createService();
      repo.findAlbumsPublic.mockResolvedValue([buildAlbum()]);
      repo.countAlbumsPublic.mockResolvedValue(100);
      repo.findUserProfilesByIds.mockResolvedValue([]);

      await service.getPublicAlbums();

      expect(warn).not.toHaveBeenCalled();
    });
  });
});
