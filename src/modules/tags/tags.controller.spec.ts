import { TagsController } from './tags.controller';
import { TagsService } from './tags.service';
import { describe, it, expect, vi, type Mocked } from 'vitest';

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

  it('retorna o array resolvido pelo TagsService.findAll', async () => {
    const { controller, service } = createController();
    const dtos = [{ id: '1', nome: 'Backend', cor: '#2563eb' }] as never;
    service.findAll.mockResolvedValue(dtos);

    await expect(controller.findAll()).resolves.toBe(dtos);
  });

  it('retorna o objeto resolvido pelo TagsService.getEventTagsMap', async () => {
    const { controller, service } = createController();
    const map = {
      'evento-1': [{ id: '1', nome: 'Backend', cor: '#2563eb' }],
    } as never;
    service.getEventTagsMap.mockResolvedValue(map);

    await expect(controller.getEventTagsMap({ ids: undefined })).resolves.toBe(
      map,
    );
  });

  it('retorna o objeto resolvido pelo TagsService.getEventTagsMap', async () => {
    const { controller, service } = createController();
    const map = {
      'evento-1': [{ id: '1', nome: 'Backend', cor: '#2563eb' }],
    } as never;
    service.getEventTagsMap.mockResolvedValue(map);

    await expect(controller.getEventTagsMap({ ids: undefined })).resolves.toBe(
      map,
    );

    expect(service.getEventTagsMap).toHaveBeenCalledWith(undefined);
  });

  it('encaminha os IDs recebidos na query para o TagsService', async () => {
    const { controller, service } = createController();

    const ids = [
      '550e8400-e29b-41d4-a716-446655440000',
      '6ba7b810-9dad-41d1-80b4-00c04fd430c8',
    ];

    const map = {} as never;
    service.getEventTagsMap.mockResolvedValue(map);

    await expect(controller.getEventTagsMap({ ids })).resolves.toBe(map);

    expect(service.getEventTagsMap).toHaveBeenCalledOnce();
    expect(service.getEventTagsMap).toHaveBeenCalledWith(ids);
  });
});
