import type { Mocked } from 'vitest';
import type { Response } from 'express';
import { TagsController } from './tags.controller';
import { TagsService } from './tags.service';

describe('TagsController', () => {
  function createController(): {
    controller: TagsController;
    service: Mocked<Pick<TagsService, 'findAll' | 'getEventTagsMap'>>;
  } {
    const service: Mocked<Pick<TagsService, 'findAll' | 'getEventTagsMap'>> = {
      findAll: vi.fn(),
      getEventTagsMap: vi.fn(),
    };
    const controller = new TagsController(service as unknown as TagsService);
    return { controller, service };
  }

  function createResponse(): {
    res: Response;
    setHeader: ReturnType<typeof vi.fn>;
  } {
    const setHeader = vi.fn();
    return { res: { setHeader } as unknown as Response, setHeader };
  }

  it('retorna só a lista de tags no corpo (contrato preservado)', async () => {
    const { controller, service } = createController();
    const { res } = createResponse();
    const dtos = [{ id: '1', nome: 'Backend', cor: '#2563eb' }] as never;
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

  it('retorna o objeto resolvido pelo TagsService.getEventTagsMap', async () => {
    const { controller, service } = createController();
    const map = {
      'evento-1': [{ id: '1', nome: 'Backend', cor: '#2563eb' }],
    } as never;
    service.getEventTagsMap.mockResolvedValue(map);

    await expect(controller.getEventTagsMap()).resolves.toBe(map);
  });
});
