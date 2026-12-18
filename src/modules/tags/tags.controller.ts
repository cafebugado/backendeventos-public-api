import { Controller, Get, Res, UseInterceptors } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CACHE_TTL } from '../../common/constants/cache-ttl';
import { CacheTtl } from '../../common/decorators/cache-ttl.decorator';
import { CacheControlInterceptor } from '../../common/interceptors/cache-control.interceptor';
import { TagResponseDto } from './dto/tag-response.dto';
import { TagsService } from './tags.service';

@ApiTags('tags')
@Controller()
@UseInterceptors(CacheControlInterceptor)
@CacheTtl(CACHE_TTL.reference)
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Get('tags')
  @ApiOkResponse({
    type: TagResponseDto,
    isArray: true,
    headers: {
      'X-Total-Count': {
        description: 'Total real de tags cadastradas.',
        schema: { type: 'integer' },
      },
    },
  })
  async findAll(
    @Res({ passthrough: true }) res: Response,
  ): Promise<TagResponseDto[]> {
    const { items, total } = await this.tagsService.findAll();
    res.setHeader('X-Total-Count', String(total));
    return items;
  }

  @Get('events/tags-map')
  @ApiOkResponse({
    description:
      'Mapa de tags por evento — chave é o id do evento, valor é o array de tags. Eventos sem nenhuma tag não aparecem como chave.',
  })
  getEventTagsMap(): Promise<Record<string, TagResponseDto[]>> {
    return this.tagsService.getEventTagsMap();
  }
}
