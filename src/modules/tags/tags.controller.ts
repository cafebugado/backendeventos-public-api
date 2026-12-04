import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CACHE_TTL } from '../../common/constants/cache-ttl';
import { CacheTtl } from '../../common/decorators/cache-ttl.decorator';
import { CacheControlInterceptor } from '../../common/interceptors/cache-control.interceptor';
import { TagResponseDto } from './dto/tag-response.dto';
import { TagsService } from './tags.service';
import { TagsMapQueryDto } from './dto/tags-map-query.dto';

@ApiTags('tags')
@Controller()
@UseInterceptors(CacheControlInterceptor)
@CacheTtl(CACHE_TTL.reference)
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Get('tags')
  @ApiOkResponse({ type: TagResponseDto, isArray: true })
  findAll(): Promise<TagResponseDto[]> {
    return this.tagsService.findAll();
  }

  @Get('events/tags-map')
  @ApiOkResponse({
    description:
      'Mapa de tags por evento — chave é o id do evento, valor é o array de tags. Eventos sem nenhuma tag não aparecem como chave.',
  })
  getEventTagsMap(
    @Query() query: TagsMapQueryDto,
  ): Promise<Record<string, TagResponseDto[]>> {
    return this.tagsService.getEventTagsMap(query.ids);
  }
}
