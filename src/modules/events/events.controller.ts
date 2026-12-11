import {
  Controller,
  Get,
  Param,
  Query,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CACHE_TTL } from '../../common/constants/cache-ttl';
import { CacheTtl } from '../../common/decorators/cache-ttl.decorator';
import { CacheControlInterceptor } from '../../common/interceptors/cache-control.interceptor';
import { ParseOptionalIntPipe } from '../../common/pipes/parse-optional-int.pipe';
import { EventPublicResponseDto } from './dto/event-public-response.dto';
import { EventFeaturedResponseDto } from './dto/event-featured-response.dto';
import { EventDetailResponseDto } from './dto/event-detail-response.dto';
import { EventStatsResponseDto } from './dto/event-stats-response.dto';
import { ListPublishedQueryDto } from './dto/list-published-query.dto';
import { ListFeaturedQueryDto } from './dto/list-featured-query.dto';
import { ListUpcomingQueryDto } from './dto/list-upcoming-query.dto';
import { TagResponseDto } from '../tags/dto/tag-response.dto';
import { EventsService } from './events.service';

@ApiTags('events')
@Controller('events')
@UseInterceptors(CacheControlInterceptor)
@CacheTtl(CACHE_TTL.events)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get('published')
  @ApiOkResponse({
    type: EventPublicResponseDto,
    isArray: true,
    headers: {
      'X-Total-Count': {
        description:
          'Total de eventos publicados que atendem aos filtros, ignorando limit e offset.',
        schema: { type: 'integer' },
      },
    },
  })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  async findPublished(
    @Query() query: ListPublishedQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<EventPublicResponseDto[]> {
    const { items, total } = await this.eventsService.getPublished(query);
    res.setHeader('X-Total-Count', String(total));
    return items;
  }

  @Get('upcoming')
  @ApiOkResponse({
    type: EventPublicResponseDto,
    isArray: true,
    description:
      'Eventos publicados com data de hoje em diante (fuso de Brasília), ordenados por data e horário.',
  })
  findUpcoming(
    @Query() query: ListUpcomingQueryDto,
  ): Promise<EventPublicResponseDto[]> {
    return this.eventsService.getUpcoming(query);
  }

  @Get('featured')
  @ApiOkResponse({ type: EventFeaturedResponseDto, isArray: true })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findFeatured(
    @Query() query: ListFeaturedQueryDto,
  ): Promise<EventFeaturedResponseDto[]> {
    return this.eventsService.getFeatured(query.limit);
  }

  @Get('slug/:slugOrId')
  @ApiOkResponse({ type: EventPublicResponseDto })
  @ApiNotFoundResponse({
    description: 'Evento não encontrado ou não publicado',
  })
  findBySlugOrId(
    @Param('slugOrId') slugOrId: string,
  ): Promise<EventPublicResponseDto> {
    return this.eventsService.getBySlugOrId(slugOrId);
  }

  @Get('slug/:slugOrId/detail')
  @ApiOkResponse({ type: EventDetailResponseDto })
  @ApiNotFoundResponse({
    description: 'Evento não encontrado ou não publicado',
  })
  findDetailBySlugOrId(
    @Param('slugOrId') slugOrId: string,
  ): Promise<EventDetailResponseDto> {
    return this.eventsService.getDetailBySlugOrId(slugOrId);
  }

  @Get('stats/public')
  @CacheTtl(CACHE_TTL.reference)
  @ApiOkResponse({ type: EventStatsResponseDto })
  findStats(): Promise<EventStatsResponseDto> {
    return this.eventsService.getStats();
  }

  @Get(':slugOrId/tags')
  @ApiOkResponse({ type: TagResponseDto, isArray: true })
  @ApiParam({
    name: 'slugOrId',
    description: 'Slug ou UUID de um evento publicado',
  })
  @ApiNotFoundResponse({
    description: 'Evento não encontrado ou não publicado',
  })
  findEventTags(
    @Param('slugOrId') slugOrId: string,
  ): Promise<TagResponseDto[]> {
    return this.eventsService.getEventTags(slugOrId);
  }

  @Get(':id/recommended')
  @ApiOkResponse({ type: EventFeaturedResponseDto, isArray: true })
  @ApiNotFoundResponse({
    description: 'Evento não encontrado ou não publicado',
  })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  findRecommended(
    @Param('id') id: string,
    @Query('limit', ParseOptionalIntPipe) limit?: number,
  ): Promise<EventFeaturedResponseDto[]> {
    return this.eventsService.getRecommended(id, limit);
  }
}
