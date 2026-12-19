import { Inject, Injectable, Logger } from '@nestjs/common';
import { SAFE_LIST_LIMIT } from '../../common/constants/pagination';
import { TagResponseDto } from './dto/tag-response.dto';
import { TAG_REPOSITORY } from './repositories/tag.repository.interface';
import type { ITagRepository } from './repositories/tag.repository.interface';

@Injectable()
export class TagsService {
  private readonly logger = new Logger(TagsService.name);

  constructor(
    @Inject(TAG_REPOSITORY)
    private readonly tagRepository: ITagRepository,
  ) {}

  /**
   * Devolve as tags (limitadas pelo teto de segurança) e o total real.
   * O controller usa o total no header X-Total-Count.
   */
  async findAll(): Promise<{ items: TagResponseDto[]; total: number }> {
    const [tags, total] = await Promise.all([
      this.tagRepository.findAll(),
      this.tagRepository.countAll(),
    ]);

    if (total > SAFE_LIST_LIMIT) {
      this.logger.warn(
        `GET /tags truncado pelo teto SAFE_LIST_LIMIT=${SAFE_LIST_LIMIT}: retornou ${tags.length} de ${total} tags`,
      );
    }

    return {
      items: tags.map((tag) => TagResponseDto.fromEntity(tag)),
      total,
    };
  }

  async getEventTagsMap(): Promise<Record<string, TagResponseDto[]>> {
    const map = await this.tagRepository.findEventTagsMap();
    const result: Record<string, TagResponseDto[]> = {};
    for (const [eventoId, tags] of Object.entries(map)) {
      result[eventoId] = tags.map((tag) => TagResponseDto.fromEntity(tag));
    }
    return result;
  }
}
