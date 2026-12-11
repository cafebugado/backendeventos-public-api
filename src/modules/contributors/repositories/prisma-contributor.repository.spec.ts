import { mockDeep } from 'vitest-mock-extended';
import { SAFE_LIST_LIMIT } from '../../../common/constants/pagination';
import { PrismaService } from '../../../prisma/prisma.service';
import { PrismaContributorRepository } from './prisma-contributor.repository';

describe('PrismaContributorRepository', () => {
  describe('findAll', () => {
    it('busca todos os contribuintes ordenados por nome', async () => {
      const prisma = mockDeep<PrismaService>();
      prisma.contribuinte.findMany.mockResolvedValue([]);
      const repo = new PrismaContributorRepository(prisma);

      await repo.findAll();

      // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended, não chamada de método real
      expect(prisma.contribuinte.findMany).toHaveBeenCalledWith({
        orderBy: { nome: 'asc' },
        take: SAFE_LIST_LIMIT,
      });
    });

    it('retorna a lista resolvida pelo Prisma', async () => {
      const prisma = mockDeep<PrismaService>();
      const contribuintes = [{ id: '1', nome: 'Alice' }] as never;
      prisma.contribuinte.findMany.mockResolvedValue(contribuintes);
      const repo = new PrismaContributorRepository(prisma);

      await expect(repo.findAll()).resolves.toBe(contribuintes);
    });
  });

  describe('countAll', () => {
    it('conta todos os contribuintes, sem filtro nem teto', async () => {
      const prisma = mockDeep<PrismaService>();
      prisma.contribuinte.count.mockResolvedValue(0);
      const repo = new PrismaContributorRepository(prisma);

      await repo.countAll();

      // eslint-disable-next-line @typescript-eslint/unbound-method -- mock do vitest-mock-extended, não chamada de método real
      expect(prisma.contribuinte.count).toHaveBeenCalledWith();
    });

    it('retorna o total resolvido pelo Prisma', async () => {
      const prisma = mockDeep<PrismaService>();
      prisma.contribuinte.count.mockResolvedValue(250);
      const repo = new PrismaContributorRepository(prisma);

      await expect(repo.countAll()).resolves.toBe(250);
    });
  });
});
