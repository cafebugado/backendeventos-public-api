import { Inject, Injectable, Logger } from '@nestjs/common';
import { SAFE_LIST_LIMIT } from '../../common/constants/pagination';
import { ContributorResponseDto } from './dto/contributor-response.dto';
import { CONTRIBUTOR_REPOSITORY } from './repositories/contributor.repository.interface';
import type { IContributorRepository } from './repositories/contributor.repository.interface';

@Injectable()
export class ContributorsService {
  private readonly logger = new Logger(ContributorsService.name);

  constructor(
    @Inject(CONTRIBUTOR_REPOSITORY)
    private readonly contributorRepository: IContributorRepository,
  ) {}

  /**
   * Devolve os contribuintes (limitados pelo teto de segurança) e o total
   * real. O controller usa o total no header X-Total-Count.
   */
  async findAll(): Promise<{ items: ContributorResponseDto[]; total: number }> {
    const [contribuintes, total] = await Promise.all([
      this.contributorRepository.findAll(),
      this.contributorRepository.countAll(),
    ]);

    if (total > SAFE_LIST_LIMIT) {
      this.logger.warn(
        `GET /contributors truncado pelo teto SAFE_LIST_LIMIT=${SAFE_LIST_LIMIT}: retornou ${contribuintes.length} de ${total} contribuintes`,
      );
    }

    return {
      items: contribuintes.map((contribuinte) =>
        ContributorResponseDto.fromEntity(contribuinte),
      ),
      total,
    };
  }
}
