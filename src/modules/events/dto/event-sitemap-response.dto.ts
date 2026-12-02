import { ApiProperty } from '@nestjs/swagger';
import type { EventoSitemapFields } from '../repositories/evento.repository.interface';

export class EventSitemapResponseDto {
  @ApiProperty()
  slug!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updated_at!: Date;

  static fromEntity(entity: EventoSitemapFields): EventSitemapResponseDto {
    const dto = new EventSitemapResponseDto();
    dto.slug = entity.slug;
    dto.updated_at = entity.updated_at;
    return dto;
  }
}
