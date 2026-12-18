import type { Mocked } from 'vitest';
import type { Response } from 'express';
import { ContributorsController } from './contributors.controller';
import { ContributorsService } from './contributors.service';

describe('ContributorsController', () => {
  function createController(): {
    controller: ContributorsController;
    service: Mocked<Pick<ContributorsService, 'findAll'>>;
  } {
    const service: Mocked<Pick<ContributorsService, 'findAll'>> = {
      findAll: vi.fn(),
    };
    const controller = new ContributorsController(
      service as unknown as ContributorsService,
    );
    return { controller, service };
  }

  function createResponse(): {
    res: Response;
    setHeader: ReturnType<typeof vi.fn>;
  } {
    const setHeader = vi.fn();
    return { res: { setHeader } as unknown as Response, setHeader };
  }

  it('retorna só a lista de contribuintes no corpo (contrato preservado)', async () => {
    const { controller, service } = createController();
    const { res } = createResponse();
    const dtos = [
      {
        id: '1',
        nome: 'Alice',
        avatar_url: 'https://example.com/a.png',
        github_url: 'https://github.com/alice',
        linkedin_url: null,
        portfolio_url: null,
      },
    ] as never;
    service.findAll.mockResolvedValue({ items: dtos, total: 1 });

    await expect(controller.findAll(res)).resolves.toBe(dtos);
  });

  it('define o header X-Total-Count com o total real', async () => {
    const { controller, service } = createController();
    const { res, setHeader } = createResponse();
    service.findAll.mockResolvedValue({ items: [] as never, total: 250 });

    await controller.findAll(res);

    expect(setHeader).toHaveBeenCalledWith('X-Total-Count', '250');
  });
});
