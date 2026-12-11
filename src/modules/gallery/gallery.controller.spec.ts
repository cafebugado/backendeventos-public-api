import type { Mocked } from 'vitest';
import type { Response } from 'express';
import { GalleryController } from './gallery.controller';
import { GalleryService } from './gallery.service';

describe('GalleryController', () => {
  function createController(): {
    controller: GalleryController;
    service: Mocked<Pick<GalleryService, 'getPublicAlbums'>>;
  } {
    const service: Mocked<Pick<GalleryService, 'getPublicAlbums'>> = {
      getPublicAlbums: vi.fn(),
    };
    const controller = new GalleryController(
      service as unknown as GalleryService,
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

  it('retorna só a lista de álbuns no corpo (contrato preservado)', async () => {
    const { controller, service } = createController();
    const { res } = createResponse();
    const dtos = [{ id: '1', fotos: [] }] as never;
    service.getPublicAlbums.mockResolvedValue({ items: dtos, total: 1 });

    await expect(controller.findPublicAlbums(res)).resolves.toBe(dtos);
  });

  it('define o header X-Total-Count com o total real de álbuns', async () => {
    const { controller, service } = createController();
    const { res, setHeader } = createResponse();
    service.getPublicAlbums.mockResolvedValue({
      items: [] as never,
      total: 250,
    });

    await controller.findPublicAlbums(res);

    expect(setHeader).toHaveBeenCalledWith('X-Total-Count', '250');
  });
});
