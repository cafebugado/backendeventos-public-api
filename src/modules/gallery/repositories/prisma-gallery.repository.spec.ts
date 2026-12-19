import { mockDeep } from 'vitest-mock-extended';
import {
  MAX_PHOTOS_PER_ALBUM,
  SAFE_LIST_LIMIT,
} from '../../../common/constants/pagination';
import { PrismaService } from '../../../prisma/prisma.service';
import { PrismaGalleryRepository } from './prisma-gallery.repository';

/** Linhas de foto mínimas, no formato cru que o Prisma devolve. */
function buildFotos(quantidade: number) {
  return Array.from({ length: quantidade }, (_, index) => ({
    id: `foto-${index}`,
    url: `https://example.com/${index}.png`,
    legenda: null,
    ordem: index,
    uploaded_by: null,
    created_at: new Date('2026-02-01T00:00:00.000Z'),
  }));
}

describe('PrismaGalleryRepository', () => {
  describe('findAlbumsPublic', () => {
    it('busca álbuns ordenados por created_at desc, com select otimizado, no máximo MAX fotos por álbum e a contagem total de fotos', async () => {
      const prisma = mockDeep<PrismaService>();
      prisma.galeriaAlbum.findMany.mockResolvedValue([]);
      const repo = new PrismaGalleryRepository(prisma);

      await repo.findAlbumsPublic();

      // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended, não chamada de método real
      expect(prisma.galeriaAlbum.findMany).toHaveBeenCalledWith({
        orderBy: { created_at: 'desc' },
        take: SAFE_LIST_LIMIT,
        select: {
          id: true,
          created_at: true,
          created_by: true,
          evento: { select: { nome: true, data_evento: true, status: true } },
          comunidade: { select: { nome: true } },
          fotos: {
            orderBy: [{ ordem: 'asc' }, { created_at: 'asc' }],
            take: MAX_PHOTOS_PER_ALBUM,
            select: {
              id: true,
              url: true,
              legenda: true,
              ordem: true,
              uploaded_by: true,
              created_at: true,
            },
          },
          _count: { select: { fotos: true } },
        },
      });
    });

    it('mantém evento quando publicado', async () => {
      const prisma = mockDeep<PrismaService>();
      const albums = [
        {
          id: '1',
          fotos: [],
          _count: { fotos: 0 },
          evento: {
            nome: 'Evento X',
            data_evento: '01/01/2030',
            status: 'publicado',
          },
        },
      ] as never;
      prisma.galeriaAlbum.findMany.mockResolvedValue(albums);
      const repo = new PrismaGalleryRepository(prisma);

      const result = await repo.findAlbumsPublic();

      expect(result[0].evento).toEqual({
        nome: 'Evento X',
        data_evento: '01/01/2030',
      });
    });

    it('zera evento quando não publicado, para não vazar nome/data de evento em moderação', async () => {
      const prisma = mockDeep<PrismaService>();
      const albums = [
        {
          id: '1',
          fotos: [],
          _count: { fotos: 0 },
          evento: {
            nome: 'Evento Rascunho',
            data_evento: '01/01/2030',
            status: 'rascunho',
          },
        },
      ] as never;
      prisma.galeriaAlbum.findMany.mockResolvedValue(albums);
      const repo = new PrismaGalleryRepository(prisma);

      const result = await repo.findAlbumsPublic();

      expect(result[0].evento).toBeNull();
    });

    it('mantém evento nulo quando o álbum não tem evento vinculado', async () => {
      const prisma = mockDeep<PrismaService>();
      const albums = [
        { id: '1', fotos: [], _count: { fotos: 0 }, evento: null },
      ] as never;
      prisma.galeriaAlbum.findMany.mockResolvedValue(albums);
      const repo = new PrismaGalleryRepository(prisma);

      const result = await repo.findAlbumsPublic();

      expect(result[0].evento).toBeNull();
    });

    it('não marca o álbum que tem exatamente MAX_PHOTOS_PER_ALBUM fotos', async () => {
      const prisma = mockDeep<PrismaService>();
      const albums = [
        {
          id: '1',
          evento: null,
          fotos: buildFotos(MAX_PHOTOS_PER_ALBUM),
          _count: { fotos: MAX_PHOTOS_PER_ALBUM },
        },
      ] as never;
      prisma.galeriaAlbum.findMany.mockResolvedValue(albums);
      const repo = new PrismaGalleryRepository(prisma);

      const [album] = await repo.findAlbumsPublic();

      expect(album.fotos).toHaveLength(MAX_PHOTOS_PER_ALBUM);
      expect(album.total_fotos).toBe(MAX_PHOTOS_PER_ALBUM);
      expect(album.fotos_truncadas).toBe(false);
    });

    it('devolve o total real e marca o álbum quando ele tem mais fotos que o limite', async () => {
      const prisma = mockDeep<PrismaService>();
      const totalReal = MAX_PHOTOS_PER_ALBUM + 15;
      const albums = [
        {
          id: '1',
          evento: null,
          fotos: buildFotos(MAX_PHOTOS_PER_ALBUM),
          _count: { fotos: totalReal },
        },
      ] as never;
      prisma.galeriaAlbum.findMany.mockResolvedValue(albums);
      const repo = new PrismaGalleryRepository(prisma);

      const [album] = await repo.findAlbumsPublic();

      expect(album.fotos).toHaveLength(MAX_PHOTOS_PER_ALBUM);
      expect(album.total_fotos).toBe(totalReal);
      expect(album.fotos_truncadas).toBe(true);
      // as fotos devolvidas são as primeiras, na ordem em que o banco entregou
      expect(album.fotos[0].id).toBe('foto-0');
    });

    it('marca só o álbum que passou do limite, não os outros', async () => {
      const prisma = mockDeep<PrismaService>();
      const albums = [
        {
          id: '1',
          evento: null,
          fotos: buildFotos(MAX_PHOTOS_PER_ALBUM),
          _count: { fotos: MAX_PHOTOS_PER_ALBUM + 1 },
        },
        { id: '2', evento: null, fotos: buildFotos(2), _count: { fotos: 2 } },
      ] as never;
      prisma.galeriaAlbum.findMany.mockResolvedValue(albums);
      const repo = new PrismaGalleryRepository(prisma);

      const result = await repo.findAlbumsPublic();

      expect(result.map((album) => album.fotos_truncadas)).toEqual([
        true,
        false,
      ]);
      expect(result.map((album) => album.total_fotos)).toEqual([
        MAX_PHOTOS_PER_ALBUM + 1,
        2,
      ]);
    });

    it('não deixa o _count cru vazar no retorno', async () => {
      const prisma = mockDeep<PrismaService>();
      const albums = [
        { id: '1', evento: null, fotos: [], _count: { fotos: 0 } },
      ] as never;
      prisma.galeriaAlbum.findMany.mockResolvedValue(albums);
      const repo = new PrismaGalleryRepository(prisma);

      const [album] = await repo.findAlbumsPublic();

      expect(album).not.toHaveProperty('_count');
    });
  });

  describe('countAlbumsPublic', () => {
    it('conta todos os álbuns, sem filtro nem teto', async () => {
      const prisma = mockDeep<PrismaService>();
      prisma.galeriaAlbum.count.mockResolvedValue(0);
      const repo = new PrismaGalleryRepository(prisma);

      await repo.countAlbumsPublic();

      // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended, não chamada de método real
      expect(prisma.galeriaAlbum.count).toHaveBeenCalledWith();
    });

    it('retorna o total resolvido pelo Prisma', async () => {
      const prisma = mockDeep<PrismaService>();
      prisma.galeriaAlbum.count.mockResolvedValue(250);
      const repo = new PrismaGalleryRepository(prisma);

      await expect(repo.countAlbumsPublic()).resolves.toBe(250);
    });
  });

  describe('findUserProfilesByIds', () => {
    it('não consulta o Prisma quando a lista de ids está vazia', async () => {
      const prisma = mockDeep<PrismaService>();
      const repo = new PrismaGalleryRepository(prisma);

      const result = await repo.findUserProfilesByIds([]);

      expect(result).toEqual([]);
      // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended, não chamada de método real
      expect(prisma.userProfile.findMany).not.toHaveBeenCalled();
    });

    it('busca perfis pelos ids informados', async () => {
      const prisma = mockDeep<PrismaService>();
      prisma.userProfile.findMany.mockResolvedValue([]);
      const repo = new PrismaGalleryRepository(prisma);

      await repo.findUserProfilesByIds(['u1', 'u2']);

      // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended, não chamada de método real
      expect(prisma.userProfile.findMany).toHaveBeenCalledWith({
        where: { user_id: { in: ['u1', 'u2'] } },
      });
    });
  });
});
