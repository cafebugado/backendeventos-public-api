import { Controller, Get, Param, Query, UseInterceptors } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CACHE_TTL } from '../../common/constants/cache-ttl';
import { CacheTtl } from '../../common/decorators/cache-ttl.decorator';
import { CacheControlInterceptor } from '../../common/interceptors/cache-control.interceptor';
import { ParseOptionalIntPipe } from '../../common/pipes/parse-optional-int.pipe';
import { EventPublicResponseDto } from './dto/event-public-response.dto';
import { EventFeaturedResponseDto } from './dto/event-featured-response.dto';
import { EventDetailResponseDto } from './dto/event-detail-response.dto';
import { EventStatsResponseDto } from './dto/event-stats-response.dto';
import { EventSitemapResponseDto } from './dto/event-sitemap-response.dto';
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
  @ApiOkResponse({ type: EventPublicResponseDto, isArray: true })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  findPublished(
    @Query() query: ListPublishedQueryDto,
  ): Promise<EventPublicResponseDto[]> {
    return this.eventsService.getPublished(query);
  }

  @Get('sitemap')
  @ApiOkResponse({ type: EventSitemapResponseDto, isArray: true })
  findSitemap(): Promise<EventSitemapResponseDto[]> {
    return this.eventsService.getSitemap();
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

  @Get(':eventoId/tags')
  @ApiOkResponse({ type: TagResponseDto, isArray: true })
  @ApiNotFoundResponse({
    description: 'Evento não encontrado ou não publicado',
  })
  findEventTags(
    @Param('eventoId') eventoId: string,
  ): Promise<TagResponseDto[]> {
    return this.eventsService.getEventTags(eventoId);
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
