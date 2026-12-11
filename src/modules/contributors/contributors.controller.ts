import { Controller, Get, Res, UseInterceptors } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CACHE_TTL } from '../../common/constants/cache-ttl';
import { CacheTtl } from '../../common/decorators/cache-ttl.decorator';
import { CacheControlInterceptor } from '../../common/interceptors/cache-control.interceptor';
import { ContributorResponseDto } from './dto/contributor-response.dto';
import { ContributorsService } from './contributors.service';

@ApiTags('contributors')
@Controller('contributors')
@UseInterceptors(CacheControlInterceptor)
@CacheTtl(CACHE_TTL.reference)
export class ContributorsController {
  constructor(private readonly contributorsService: ContributorsService) {}

  @Get()
  @ApiOkResponse({
    type: ContributorResponseDto,
    isArray: true,
    headers: {
      'X-Total-Count': {
        description: 'Total real de contribuintes cadastrados.',
        schema: { type: 'integer' },
      },
    },
  })
  async findAll(
    @Res({ passthrough: true }) res: Response,
  ): Promise<ContributorResponseDto[]> {
    const { items, total } = await this.contributorsService.findAll();
    res.setHeader('X-Total-Count', String(total));
    return items;
  }
}
